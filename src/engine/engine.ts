import { findPath } from './pathfinding';
import {
  ActorPack,
  ArrowState,
  CalloutState,
  CameraTarget,
  CraterDecal,
  EngineTelemetrySnapshot,
  EntityState,
  ExplosionState,
  Faction,
  MapPack,
  MuzzleFlashState,
  Order,
  ProjectileState,
  PulseState,
  ScenarioFile,
  SoundEventMeta,
  SoundId,
  ZoneVisualState
} from '../core/types';
import { CommandBus, CommandSource } from '../tech/commandBus';
import { computeEngineChecksum, formatChecksumHex } from '../tech/equations';
import { LogicAstNode, compileLogicBoolean, evaluateLogicBooleanFast } from '../tech/logicBooleanAst';
import { SpatialGrid } from '../tech/spatialGrid';
import { CombatContext, processStrikeOrder, stepCombatAndEffects, triggerExplosionEffect } from './engineCombat';
import { stepEntitiesMovement } from './engineMovement';
import { DT, TICK_RATE, normalizeAngleDiff, parseSec, parseStrictSec } from './engineTime';
import { collectReservedExplicitIds, createCameraTarget, executeScenarioStep } from './engineTimeline';

export { DT, TICK_RATE, normalizeAngleDiff, parseSec, parseStrictSec };

export class StudioEngine {
  public tick = 0;
  public entities = new Map<string, EntityState>();
  public arrows = new Map<string, ArrowState>();
  public zones = new Map<string, ZoneVisualState>();
  public callouts = new Map<string, CalloutState>();
  public pulses: PulseState[] = [];
  public projectiles: ProjectileState[] = [];
  public muzzleFlashes: MuzzleFlashState[] = [];
  public explosions: ExplosionState[] = [];
  public craters: CraterDecal[] = [];
  public caption = '';
  public cameraTarget: CameraTarget | null = null;
  public commandBus = new CommandBus(0);
  public spatialGrid: SpatialGrid;
  public lastChecksum = 0;
  public checksumTick = 0;
  public autoTriggerEvaluations = 0;
  public autoTriggerHits = 0;
  public factionEntityCounts: Record<Faction, number> = { blue: 0, red: 0, neutral: 0 };

  private executedSteps = new Set<number>();
  private timelinePlan: Array<
    | { kind: 'at'; atSec: number }
    | { kind: 'after'; entityId: string; event: string }
    | null
  > = [];
  private compiledTriggers = new Map<string, LogicAstNode>();
  private soundListeners: Array<(id: SoundId, meta?: SoundEventMeta) => void> = [];
  private blockedListeners: Array<(entity: EntityState) => void> = [];
  private autoCounter = 0;
  private constructAutoSeq = 0;
  private reservedExplicitIds = new Set<string>();
  private usedAutoIds = new Set<string>();
  private repathCooldownTick = new Map<string, number>();
  private silent = false;

  constructor(
    public map: MapPack,
    public actors: Record<string, ActorPack>,
    public scenario: ScenarioFile
  ) {
    this.spatialGrid = new SpatialGrid(map.width, map.height, Math.max(32, map.cellSize * 8));
    this.reset();
  }

  onSound(cb: (id: SoundId, meta?: SoundEventMeta) => void): () => void {
    this.soundListeners.push(cb);
    return () => {
      this.soundListeners = this.soundListeners.filter((l) => l !== cb);
    };
  }

  onMoveBlocked(cb: (entity: EntityState) => void): () => void {
    this.blockedListeners.push(cb);
    return () => {
      this.blockedListeners = this.blockedListeners.filter((l) => l !== cb);
    };
  }

  private emitSound(id: SoundId, meta?: SoundEventMeta): void {
    if (this.silent) return;
    this.soundListeners.forEach((cb) => cb(id, meta));
  }

  private nextAutoId = (prefix: string): string => `${prefix}_${++this.autoCounter}`;

  get executedStepCount(): number {
    return this.executedSteps.size;
  }

  get totalStepCount(): number {
    return Array.isArray(this.scenario.timeline) ? this.scenario.timeline.length : 0;
  }

  estimateDurationSec(): number {
    const hint = parseStrictSec(this.scenario.meta?.duration_hint);
    let maxAt = Math.max(18, hint ?? 18);
    const steps = Array.isArray(this.scenario.timeline) ? this.scenario.timeline : [];
    for (const st of steps) {
      if (st?.at !== undefined) {
        const atSec = parseStrictSec(st.at);
        if (atSec !== null) maxAt = Math.max(maxAt, atSec + 8);
      }
    }
    return maxAt;
  }

  seekToTick(targetTick: number): void {
    const clamped = Math.max(0, Math.floor(targetTick));
    const prevSilent = this.silent;
    this.silent = true;
    try {
      if (clamped < this.tick) this.reset();
      while (this.tick < clamped) this.step();
    } finally {
      this.silent = prevSilent;
    }
  }

  reset(): void {
    this.tick = 0;
    this.entities.clear();
    this.arrows.clear();
    this.zones.clear();
    this.callouts.clear();
    this.pulses = [];
    this.projectiles = [];
    this.muzzleFlashes = [];
    this.explosions = [];
    this.craters = [];
    this.executedSteps.clear();
    this.commandBus.reset(this.commandBus.lookaheadQ);
    this.spatialGrid = new SpatialGrid(this.map.width, this.map.height, Math.max(32, this.map.cellSize * 8));
    this.compiledTriggers.clear();
    this.lastChecksum = 0;
    this.checksumTick = 0;
    this.autoTriggerEvaluations = 0;
    this.autoTriggerHits = 0;
    this.factionEntityCounts = { blue: 0, red: 0, neutral: 0 };
    this.caption = '';
    this.cameraTarget = null;
    this.autoCounter = 0;
    this.constructAutoSeq = 0;
    this.usedAutoIds.clear();
    this.repathCooldownTick.clear();
    this.reservedExplicitIds = collectReservedExplicitIds(this.scenario);
    this.buildTimelinePlan();
    for (const z of Object.values(this.map.zones)) {
      this.zones.set(z.id, { id: z.id, color: '#3b82f6', targetOpacity: 0, opacity: 0, prevOpacity: 0, rate: 0 });
    }
    this.evaluateTimeline();
    this.processOrders();
    this.updateFactionFlags();
    this.spatialGrid.rebuild(this.entities.values());
    this.computeChecksumNow();
  }

  dispatchOrder(order: Order, delayTicks = 0, source: CommandSource = 'player'): void {
    this.commandBus.dispatch(order, this.tick, { delayTicks, source });
  }

  flushOrders(): void {
    const due = this.commandBus.drainDueCommands(Number.MAX_SAFE_INTEGER);
    for (let i = 0; i < due.length; i++) {
      this.executeOrder(due[i].order);
    }
    this.spatialGrid.rebuild(this.entities.values());
    this.updateFactionFlags();
  }

  computeChecksumNow(): number {
    this.lastChecksum = computeEngineChecksum(this.tick, this.entities.values(), this.projectiles);
    this.checksumTick = this.tick;
    return this.lastChecksum;
  }

  getTelemetrySnapshot(): EngineTelemetrySnapshot {
    const bus = this.commandBus.getSnapshot(this.tick);
    const gridStats = this.spatialGrid.getStats();
    return {
      tick: this.tick,
      checksum: this.lastChecksum,
      checksumHex: formatChecksumHex(this.lastChecksum),
      checksumTick: this.checksumTick,
      entityCount: this.entities.size,
      pendingCommands: bus.pendingCount,
      executedCommands: bus.totalExecuted,
      lockstepBlocked: bus.lockstepBlocked,
      spatialGridOccupiedCells: gridStats.occupiedCells,
      spatialGridMaxBucket: gridStats.maxBucketSize,
      autoTriggerEvaluations: this.autoTriggerEvaluations,
      autoTriggerHits: this.autoTriggerHits
    };
  }

  private removeEntityWithCallouts = (entityId: string): void => {
    this.entities.delete(entityId);
    for (const [cid, c] of this.callouts) {
      if (c.target === entityId && !this.map.anchors[c.target]) {
        this.callouts.delete(cid);
      }
    }
  };

  private createCombatContext(): CombatContext {
    const engine = this;
    return {
      map: this.map,
      actors: this.actors,
      entities: this.entities,
      spatialGrid: this.spatialGrid,
      arrows: this.arrows,
      zones: this.zones,
      callouts: this.callouts,
      pulses: this.pulses,
      get projectiles() {
        return engine.projectiles;
      },
      set projectiles(val) {
        engine.projectiles = val;
      },
      get muzzleFlashes() {
        return engine.muzzleFlashes;
      },
      set muzzleFlashes(val) {
        engine.muzzleFlashes = val;
      },
      get explosions() {
        return engine.explosions;
      },
      set explosions(val) {
        engine.explosions = val;
      },
      get craters() {
        return engine.craters;
      },
      set craters(val) {
        engine.craters = val;
      },
      nextAutoId: this.nextAutoId,
      emitSound: (id, meta) => this.emitSound(id, meta),
      removeEntityWithCallouts: this.removeEntityWithCallouts
    };
  }

  private updateFactionFlags(): void {
    this.factionEntityCounts.blue = 0;
    this.factionEntityCounts.red = 0;
    this.factionEntityCounts.neutral = 0;
    for (const ent of this.entities.values()) {
      this.factionEntityCounts[ent.faction]++;
    }
  }

  private evaluateAutoTriggers(): void {
    for (const ent of this.entities.values()) {
      if (ent.autoTriggerCooldown && ent.autoTriggerCooldown > 0) {
        ent.autoTriggerCooldown = Math.max(0, ent.autoTriggerCooldown - DT);
      }
      if (!ent.autoTriggerExpr) continue;
      let ast = this.compiledTriggers.get(ent.autoTriggerExpr);
      if (!ast) {
        try {
          ast = compileLogicBoolean(ent.autoTriggerExpr);
          this.compiledTriggers.set(ent.autoTriggerExpr, ast);
        } catch {
          continue;
        }
      }
      this.autoTriggerEvaluations++;
      const triggered = Boolean(
        evaluateLogicBooleanFast(ast, {
          selfHp: ent.hp ?? 100,
          selfMaxHp: ent.maxHp ?? 100,
          selfEnergy: ent.energy ?? 25,
          selfIsMoving: ent.isMoving,
          memory: ent.memory ?? {}
        })
      );
      if (triggered) {
        this.autoTriggerHits++;
        if (ent.memory) {
          ent.memory.lastTriggeredTick = this.tick;
        }
      }
    }
  }

  step(): void {
    // 01-02: بوابة المزامنة Lockstep Gate (تقدم الحاجز يحدث هنا فقط)
    this.commandBus.updateFrontier(this.tick);
    if (!this.commandBus.canAdvance(this.tick)) {
      return;
    }

    // 06: تحديث عداد الإطار المنطقي
    this.tick++;

    // 07: تصفير وتحديث أعلام الفصائل
    this.updateFactionFlags();

    // 03-05 & 08: تقييم الجدول الزمني وتنفيذ طابور CommandBus المجدول
    this.evaluateTimeline();
    this.processOrders();

    // 09-10: حركة الوحدات واكتمال الإنشاءات
    const combatCtx = this.createCombatContext();
    stepEntitiesMovement({
      map: this.map,
      tick: this.tick,
      entities: this.entities,
      projectiles: this.projectiles,
      repathCooldownTick: this.repathCooldownTick,
      nextAutoId: this.nextAutoId,
      emitSound: (id, meta) => this.emitSound(id, meta),
      triggerExplosionEffect: (x, y, maxRadius, kind, color, attackerFaction, dealDamage, source) =>
        triggerExplosionEffect(combatCtx, x, y, maxRadius, kind, color, attackerFaction, dealDamage, source),
      removeEntityWithCallouts: this.removeEntityWithCallouts
    });

    // 11: إعادة بناء الفهرس المكاني SpatialGrid
    this.spatialGrid.rebuild(this.entities.values());

    // 12: تحديث المقذوفات والانفجارات واستعلامات SpatialGrid
    stepCombatAndEffects(this.createCombatContext());

    // 13: تقييم شروط LogicBoolean AST والمؤقتات
    this.evaluateAutoTriggers();

    // 14: الفحص الدوري لبصمة الحالة FNV-1a كل 300 تكة
    if (this.tick % 300 === 0) {
      this.computeChecksumNow();
    }
  }

  /**
   * Parses timeline trigger conditions once per reset instead of on every tick.
   * Invalid steps keep a plan entry with no trigger, so they simply never fire.
   */
  private buildTimelinePlan(): void {
    const steps = Array.isArray(this.scenario.timeline) ? this.scenario.timeline : [];
    this.timelinePlan = steps.map((st) => {
      if (!st) return null;
      if (st.at !== undefined) {
        const atSec = parseStrictSec(st.at);
        return atSec === null ? null : { kind: 'at' as const, atSec };
      }
      if (typeof st.after === 'string') {
        const dotIdx = st.after.indexOf('.');
        if (dotIdx <= 0) return null;
        return {
          kind: 'after' as const,
          entityId: st.after.slice(0, dotIdx),
          event: st.after.slice(dotIdx + 1)
        };
      }
      return null;
    });
  }

  private evaluateTimeline(): void {
    const timeSec = this.tick * DT;
    const steps = Array.isArray(this.scenario.timeline) ? this.scenario.timeline : [];
    const plan = this.timelinePlan;

    for (let idx = 0; idx < steps.length; idx++) {
      const st = steps[idx];
      const trigger = plan[idx];
      if (!st || !trigger || this.executedSteps.has(idx)) continue;
      let ready = false;

      if (trigger.kind === 'at') {
        ready = timeSec >= trigger.atSec;
      } else {
        const ent = this.entities.get(trigger.entityId);
        if (trigger.event === 'arrived' && ent && ent.arrivedTick !== null && !ent.isMoving) {
          ready = true;
        } else if (trigger.event === 'built' && ent && ent.builtTick !== null && ent.buildProgress >= 1) {
          ready = true;
        }
      }

      if (ready) {
        this.executedSteps.add(idx);
        executeScenarioStep(
          {
            map: this.map,
            actors: this.actors,
            entities: this.entities,
            arrows: this.arrows,
            zones: this.zones,
            callouts: this.callouts,
            pulses: this.pulses,
            reservedExplicitIds: this.reservedExplicitIds,
            usedAutoIds: this.usedAutoIds,
            nextConstructId: () => {
              let constructId: string;
              do {
                constructId = `bld_${++this.constructAutoSeq}`;
              } while (
                this.reservedExplicitIds.has(constructId) ||
                this.entities.has(constructId) ||
                this.usedAutoIds.has(constructId)
              );
              this.usedAutoIds.add(constructId);
              return constructId;
            },
            setCaption: (caption) => {
              this.caption = caption;
            },
            advanceCameraTarget: (x, y, zoom, durationSec) => {
              this.cameraTarget = createCameraTarget(this.cameraTarget, x, y, zoom, durationSec);
            },
            dispatchOrder: (order) => this.dispatchOrder(order),
            emitSound: (id, meta) => this.emitSound(id, meta)
          },
          st
        );
      }
    }
  }

  private processOrders(): void {
    const due = this.commandBus.drainDueCommands(this.tick);
    for (let i = 0; i < due.length; i++) {
      this.executeOrder(due[i].order);
    }
  }

  private executeOrder(ord: Order): void {
    if (ord.type === 'spawn') {
      if (!ord.id || typeof ord.id !== 'string' || !ord.id.trim() || this.entities.has(ord.id)) return;
      const act = this.actors[ord.actorId];
      if (!act) return;
      this.entities.set(ord.id, {
        id: ord.id,
        actorId: ord.actorId,
        kind: act.kind,
        domain: act.domain,
        faction: ord.faction,
        x: ord.at.x,
        y: ord.at.y,
        prevX: ord.at.x,
        prevY: ord.at.y,
        angle: 0,
        prevAngle: 0,
        currentSpeed: 0,
        altitude: 0,
        prevAltitude: 0,
        bankAngle: 0,
        prevBankAngle: 0,
        fireAnimTimer: 0,
        diveProgress: 0,
        path: [],
        speed: act.speed,
        turnRate: act.turnRate,
        scale: act.scale,
        scaleMul: ord.scale !== undefined ? Math.max(0.25, Math.min(3.5, ord.scale)) : 1,
        radius: act.radius,
        buildProgress: 1,
        prevBuildProgress: 1,
        buildRate: 1,
        isMoving: false,
        arrivedTick: null,
        builtTick: null,
        homeX: ord.at.x,
        homeY: ord.at.y,
        pendingStrike: null,
        hp: 100,
        maxHp: 100,
        energy: 25,
        memory: { ammo: 2, level: 1 }
      });
      this.emitSound('spawn_pop', { actorId: ord.actorId, eventKind: 'spawn' });
    } else if (ord.type === 'construct') {
      if (!ord.id || typeof ord.id !== 'string' || !ord.id.trim() || this.entities.has(ord.id)) return;
      const act = this.actors[ord.actorId];
      if (!act) return;
      this.entities.set(ord.id, {
        id: ord.id,
        actorId: ord.actorId,
        kind: 'building',
        domain: 'land',
        faction: ord.faction,
        x: ord.at.x,
        y: ord.at.y,
        prevX: ord.at.x,
        prevY: ord.at.y,
        angle: 0,
        prevAngle: 0,
        currentSpeed: 0,
        altitude: 0,
        prevAltitude: 0,
        bankAngle: 0,
        prevBankAngle: 0,
        fireAnimTimer: 0,
        diveProgress: 0,
        path: [],
        speed: 0,
        turnRate: 0,
        scale: act.scale,
        scaleMul: ord.scale !== undefined ? Math.max(0.25, Math.min(3.5, ord.scale)) : 1,
        radius: act.radius,
        buildProgress: 0,
        prevBuildProgress: 0,
        buildRate: 1 / Math.max(0.2, ord.durationSec),
        isMoving: false,
        arrivedTick: null,
        builtTick: null,
        homeX: ord.at.x,
        homeY: ord.at.y,
        pendingStrike: null,
        hp: 250,
        maxHp: 250,
        energy: 50,
        memory: { level: 1 }
      });
    } else if (ord.type === 'resize') {
      const ent = this.entities.get(ord.entityId);
      if (ent && Number.isFinite(ord.scale)) {
        ent.scaleMul = Math.max(0.25, Math.min(3.5, ord.scale));
      }
    } else if (ord.type === 'move') {
      const ent = this.entities.get(ord.entityId);
      if (!ent || ent.kind === 'building') return;
      const path = findPath(this.map, { x: ent.x, y: ent.y }, ord.to, ent.domain);
      if (path.length === 0) {
        if (!this.silent) this.blockedListeners.forEach((cb) => cb(ent));
        return;
      }
      ent.arrivedTick = null;
      ent.pendingStrike = null;
      ent.path = path;
      if (ent.kind === 'air') {
        ent.homeX = ord.to.x;
        ent.homeY = ord.to.y;
        this.emitSound('jet_takeoff', { actorId: ent.actorId, eventKind: 'move' });
      } else if (ent.kind === 'ship') this.emitSound('ship_horn', { actorId: ent.actorId, eventKind: 'move' });
      else this.emitSound('move_order', { actorId: ent.actorId, eventKind: 'move' });
    } else if (ord.type === 'strike') {
      processStrikeOrder(this.createCombatContext(), ord);
    } else if (ord.type === 'remove') {
      this.removeEntityWithCallouts(ord.entityId);
    }
  }
}
