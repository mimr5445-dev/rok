import {
  ActorPack,
  ArrowState,
  CalloutState,
  CraterDecal,
  EntityState,
  ExplosionProfileId,
  ExplosionState,
  Faction,
  MapPack,
  MuzzleFlashState,
  Order,
  ProjectileState,
  PulseState,
  SoundEventMeta,
  SoundId,
  StrikeMode,
  ZoneVisualState
} from '../core/types';
import { COMBAT_CONFIG, colorHex, durationForDistance, isStrategicScale } from '../config/gameplayConfig';
import { DT } from './engineTime';
import { SpatialGrid } from '../tech/spatialGrid';

export interface CombatContext {
  map: MapPack;
  actors?: Record<string, ActorPack>;
  entities: Map<string, EntityState>;
  spatialGrid?: SpatialGrid;
  arrows: Map<string, ArrowState>;
  zones: Map<string, ZoneVisualState>;
  callouts: Map<string, CalloutState>;
  pulses: PulseState[];
  projectiles: ProjectileState[];
  muzzleFlashes: MuzzleFlashState[];
  explosions: ExplosionState[];
  craters: CraterDecal[];
  nextAutoId: (prefix: string) => string;
  emitSound: (id: SoundId, meta?: SoundEventMeta) => void;
  removeEntityWithCallouts: (entityId: string) => void;
}

export function triggerExplosionEffect(
  ctx: CombatContext,
  x: number,
  y: number,
  maxRadius: number,
  kind: ExplosionState['kind'],
  color: string,
  attackerFaction: Faction,
  dealDamage = true,
  source: { kind?: EntityState['kind']; scale?: number; actorId?: string; explosionProfileId?: ExplosionProfileId } = {}
): void {
  const cfg = COMBAT_CONFIG.explosions;
  const gx = Math.floor(x / ctx.map.cellSize);
  const gy = Math.floor(y / ctx.map.cellSize);
  const cell = gx >= 0 && gy >= 0 && gx < ctx.map.cols && gy < ctx.map.rows
    ? ctx.map.navGrid[gy * ctx.map.cols + gx]
    : 0;
  const surface: ExplosionState['surface'] =
    kind === 'interceptor' ? 'air' : kind === 'torpedo' || cell === 1 ? 'water' : 'land';
  ctx.explosions.push({
    id: ctx.nextAutoId('exp'),
    x,
    y,
    maxRadius,
    progress: 0,
    prevProgress: 0,
    color,
    kind,
    actorId: source.actorId,
    explosionProfileId: source.explosionProfileId,
    sourceKind: source.kind,
    sourceScale: source.scale,
    surface
  });

  if (kind !== 'bullet') {
    ctx.pulses.push({ x, y, color, maxRadius: maxRadius * cfg.pulseRadiusMultiplier, progress: 0, prevProgress: 0 });
  }

  if (kind !== 'bullet' && kind !== 'torpedo') {
    const craterLife = kind === 'shell' ? cfg.craterLifeShellSec : cfg.craterLifeDefaultSec;
    const radiusFactor = kind === 'shell' ? cfg.craterRadiusFactorShell : cfg.craterRadiusFactorDefault;
    ctx.craters.push({
      x,
      y,
      radius: Math.max(cfg.craterRadiusMin, Math.min(cfg.craterRadiusMax, maxRadius * radiusFactor)),
      life: craterLife,
      prevLife: craterLife,
      maxLife: craterLife
    });
    if (ctx.craters.length > cfg.maxCraters) ctx.craters.shift();
  }

  if (kind !== 'bullet') {
    ctx.emitSound('explosion', {
      actorId: source.actorId,
      eventKind: 'explosion',
      explosionProfileId: source.explosionProfileId
    });
  }

  if (!dealDamage) return;

  const hitIds: string[] = [];
  const candidates: Iterable<EntityState> =
    ctx.spatialGrid && ctx.spatialGrid.getStats().entityCount === ctx.entities.size
      ? ctx.spatialGrid.queryRadius(x, y, maxRadius, 0.6)
      : ctx.entities.values();
  for (const ent of candidates) {
    if (ent.kind === 'air' && kind !== 'interceptor' && ent.altitude > 0.35) continue;
    if (ent.faction === attackerFaction) continue;
    if (Math.hypot(ent.x - x, ent.y - y) <= maxRadius + ent.radius * 0.6) {
      hitIds.push(ent.id);
    }
  }
  for (const id of hitIds) {
    ctx.removeEntityWithCallouts(id);
  }
}

export function stepCombatAndEffects(ctx: CombatContext): void {
  const cfg = COMBAT_CONFIG;
  for (const c of ctx.craters) {
    c.prevLife = c.life;
    c.life -= DT;
  }
  ctx.craters = ctx.craters.filter((c) => c.life > 0);

  for (const mf of ctx.muzzleFlashes) {
    mf.prevProgress = mf.progress;
    mf.progress += DT * (mf.kind === 'bullet' ? cfg.muzzleFlash.progressRateBullet : cfg.muzzleFlash.progressRateDefault);
  }
  ctx.muzzleFlashes = ctx.muzzleFlashes.filter((mf) => mf.progress < 1);

  const nextProjectiles: ProjectileState[] = [];
  for (const p of ctx.projectiles) {
    if (p.delaySec && p.delaySec > 0) {
      p.delaySec = Math.max(0, p.delaySec - DT);
      nextProjectiles.push(p);
      continue;
    }
    p.prevX = p.x;
    p.prevY = p.y;
    p.prevProgress = p.progress;
    p.prevAltitude = p.altitude;
    p.progress = Math.min(1, p.progress + DT / Math.max(0.08, p.durationSec));
    p.x = p.startX + (p.targetX - p.startX) * p.progress;
    p.y = p.startY + (p.targetY - p.startY) * p.progress;

    if (p.mode === 'missile') {
      p.altitude = Math.sin(p.progress * Math.PI) * 1.65;
    } else if (p.mode === 'bomb' && p.actorId === 'nimitz_carrier') {
      p.altitude = Math.sin(p.progress * Math.PI) * 1.25;
    } else if (p.mode === 'artillery') {
      p.altitude = Math.sin(p.progress * Math.PI) * 0.95;
    } else if (p.mode === 'interceptor') {
      p.altitude = Math.sin(p.progress * Math.PI) * 0.55;
    } else if (p.mode === 'shell') {
      p.altitude = 0.08 * (1 - p.progress * 0.3);
    } else if (p.mode === 'bullet') {
      p.altitude = 0.04;
    } else if (p.mode === 'torpedo') {
      p.altitude = 0;
    } else {
      p.altitude = (1 - p.progress) * 0.9;
    }

    if (p.progress >= 1) {
      const expKind: ExplosionState['kind'] = p.mode === 'bomb' ? 'airstrike' : p.mode;
      triggerExplosionEffect(
        ctx,
        p.targetX,
        p.targetY,
        p.radius,
        expKind,
        p.color,
        p.faction,
        p.impactDamage !== false,
        {
          kind: p.sourceKind,
          scale: p.sourceScale,
          actorId: p.actorId,
          explosionProfileId: p.explosionProfileId
        }
      );
    } else {
      nextProjectiles.push(p);
    }
  }
  ctx.projectiles = nextProjectiles;

  for (const ex of ctx.explosions) {
    ex.prevProgress = ex.progress;
    const rate =
      ex.kind === 'bullet'
        ? cfg.explosions.progressRate.bullet
        : ex.kind === 'shell'
          ? cfg.explosions.progressRate.shell
          : ex.kind === 'missile'
            ? cfg.explosions.progressRate.missile
            : cfg.explosions.progressRate.default;
    ex.progress += DT * rate;
  }
  ctx.explosions = ctx.explosions.filter((ex) => ex.progress < 1);

  for (const a of ctx.arrows.values()) {
    a.prevProgress = a.progress;
    if (a.progress < 1) a.progress = Math.min(1, a.progress + a.rate * DT);
  }

  for (const z of ctx.zones.values()) {
    z.prevOpacity = z.opacity;
    if (z.opacity !== z.targetOpacity) {
      const diff = z.targetOpacity - z.opacity;
      const step = z.rate * DT;
      z.opacity = Math.abs(diff) <= step ? z.targetOpacity : z.opacity + Math.sign(diff) * step;
    }
  }

  for (const [id, c] of ctx.callouts) {
    if (c.remainingTicks !== null) {
      c.remainingTicks--;
      if (c.remainingTicks <= 0) ctx.callouts.delete(id);
    }
  }

  for (const p of ctx.pulses) {
    p.prevProgress = p.progress;
    p.progress += DT * cfg.pulse.progressRate;
  }
  ctx.pulses = ctx.pulses.filter((p) => p.progress < 1);
}

export function processStrikeOrder(ctx: CombatContext, ord: Extract<Order, { type: 'strike' }>): void {
  const cfg = COMBAT_CONFIG;
  const mode: StrikeMode = ord.mode ?? 'missile';
  const defaults = cfg.defaultsByMode[mode] ?? cfg.defaultsByMode.missile;
  const radius = ord.radius ?? defaults.radius;
  const color = ord.color ?? defaults.color;
  const attacker = ord.attackerId ? ctx.entities.get(ord.attackerId) : undefined;
  const attackerDef = attacker && ctx.actors ? ctx.actors[attacker.actorId] : undefined;
  const explosionProfileId = attackerDef?.identity?.explosionProfileId;
  const faction = ord.faction ?? attacker?.faction ?? 'blue';

  if (mode === 'scan') {
    const origin = attacker ? { x: attacker.x, y: attacker.y } : ord.to;
    ctx.pulses.push({ x: origin.x, y: origin.y, color, maxRadius: radius, progress: 0, prevProgress: 0 });
    if (Math.hypot(ord.to.x - origin.x, ord.to.y - origin.y) > cfg.scan.minDistanceForTargetPulse) {
      ctx.pulses.push({
        x: ord.to.x,
        y: ord.to.y,
        color,
        maxRadius: radius * cfg.scan.targetPulseRadiusFactor,
        progress: 0,
        prevProgress: 0
      });
    }
    ctx.emitSound('radar_ping', { actorId: attacker?.actorId, eventKind: 'strike' });
    return;
  }

  if (mode === 'airstrike' && attacker && attacker.kind === 'air') {
    if (attacker.altitude < 0.15) {
      attacker.homeX = attacker.x;
      attacker.homeY = attacker.y;
    }
    attacker.arrivedTick = null;
    const isKamikaze = attackerDef?.behavior === 'kamikaze' || attacker.actorId === 'vulcan_drone';
    attacker.pendingStrike = {
      to: { ...ord.to },
      radius,
      mode: 'airstrike',
      color,
      returnTo: { x: attacker.homeX, y: attacker.homeY },
      expendsAttacker: isKamikaze,
      explosionProfileId: explosionProfileId ?? (isKamikaze ? 'vulcan_he_frag' : undefined)
    };
    attacker.path = [{ ...ord.to }];
    ctx.emitSound('jet_takeoff', { actorId: attacker.actorId, eventKind: 'strike' });
    return;
  }

  const launchPt =
    ord.from ??
    (attacker ? { x: attacker.x, y: attacker.y } : { x: Math.max(30, ord.to.x - 160), y: Math.min(ctx.map.height - 30, ord.to.y + 110) });
  const dx = ord.to.x - launchPt.x;
  const dy = ord.to.y - launchPt.y;
  const dist = Math.hypot(dx, dy);
  const aimAng = dist > 1 ? Math.atan2(dy, dx) : attacker?.angle ?? 0;

  if (attacker && attacker.kind !== 'person' && attacker.kind !== 'building' && dist > 4) {
    attacker.angle = aimAng;
  }

  const strategic = isStrategicScale(ctx.map.unitScaleMultiplier, cfg.strategicMapThreshold.unitScaleMultiplierBelow);

  // حاملة الطائرات نيميتز: وميض بخار المقلاع وإطلاق مقاتلة F/A-18 نحو الهدف
  if (mode === 'airstrike' && attacker && attacker.kind === 'ship') {
    const bowDist = Math.min(cfg.carrierAirstrike.bowDistanceMax, attacker.radius * cfg.carrierAirstrike.bowDistanceRadiusFactor);
    const sx = launchPt.x + Math.cos(aimAng) * bowDist;
    const sy = launchPt.y + Math.sin(aimAng) * bowDist;
    const dur = durationForDistance('carrier_airstrike', dist, strategic);
    ctx.muzzleFlashes.push({
      x: sx,
      y: sy,
      angle: aimAng,
      kind: 'catapult',
      actorId: attacker.actorId,
      color: colorHex(cfg.carrierAirstrike.muzzleFlashColor, 0xe0f2fe),
      progress: 0,
      prevProgress: 0
    });
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: 'bomb',
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      startX: sx,
      startY: sy,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.carrierAirstrike.projectileAltitude,
      prevAltitude: cfg.carrierAirstrike.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker.actorId,
      explosionProfileId: (explosionProfileId ?? cfg.carrierAirstrike.defaultExplosionProfileId) as ExplosionProfileId,
      sourceKind: attacker.kind,
      sourceScale: attacker.scaleMul
    });
    ctx.emitSound('jet_takeoff', {
      actorId: attacker.actorId,
      eventKind: 'strike',
      explosionProfileId: (explosionProfileId ?? cfg.carrierAirstrike.defaultExplosionProfileId) as ExplosionProfileId
    });
    return;
  }

  if (mode === 'bullet') {
    if (attacker) {
      attacker.fireAnimTimer = cfg.bullet.fireAnimDurationSec;
    }
    const muzzleDist = attacker ? Math.min(cfg.bullet.muzzleDistanceMax, attacker.radius * cfg.bullet.muzzleDistanceRadiusFactor) : 0;
    const sx = launchPt.x + Math.cos(aimAng) * muzzleDist;
    const sy = launchPt.y + Math.sin(aimAng) * muzzleDist;
    const isCram = attacker?.actorId === cfg.bullet.cramActorId;
    const burstCount = isCram ? cfg.bullet.cramBurstCount : cfg.bullet.defaultBurstCount;
    const delayStep = isCram ? cfg.bullet.cramDelayStepSec : cfg.bullet.defaultDelayStepSec;
    const jitterMag = isCram ? cfg.bullet.cramJitter : cfg.bullet.defaultJitter;
    const bulletDur = durationForDistance('bullet', dist, strategic);
    for (let b = 0; b < burstCount; b++) {
      const jitterX = Math.sin(b * 2.3 + ord.to.x) * jitterMag;
      const jitterY = Math.cos(b * 1.9 + ord.to.y) * jitterMag;
      ctx.projectiles.push({
        id: ctx.nextAutoId('proj'),
        mode: 'bullet',
        x: sx,
        y: sy,
        prevX: sx,
        prevY: sy,
        startX: sx,
        startY: sy,
        targetX: ord.to.x + jitterX,
        targetY: ord.to.y + jitterY,
        altitude: cfg.bullet.projectileAltitude,
        prevAltitude: cfg.bullet.projectileAltitude,
        progress: 0,
        prevProgress: 0,
        delaySec: b * delayStep,
        durationSec: bulletDur,
        radius,
        color,
        faction,
        actorId: attacker?.actorId,
        explosionProfileId,
        sourceKind: attacker?.kind,
        sourceScale: attacker?.scaleMul,
        impactDamage: b === 0 || b === burstCount - 1
      });
    }
    ctx.muzzleFlashes.push({
      x: sx,
      y: sy,
      angle: aimAng,
      kind: 'bullet',
      actorId: attacker?.actorId,
      color: colorHex(cfg.bullet.muzzleFlashColor, 0xfef08a),
      progress: 0,
      prevProgress: 0
    });
    ctx.emitSound('gunfire_burst', {
      actorId: attacker?.actorId,
      eventKind: 'strike',
      explosionProfileId
    });
  } else if (mode === 'shell') {
    const muzzleDist = attacker ? Math.min(cfg.shell.muzzleDistanceMax, attacker.radius * cfg.shell.muzzleDistanceRadiusFactor) : 0;
    const sx = launchPt.x + Math.cos(aimAng) * muzzleDist;
    const sy = launchPt.y + Math.sin(aimAng) * muzzleDist;
    const dur = durationForDistance('shell', dist, strategic);
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: 'shell',
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      startX: sx,
      startY: sy,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.shell.projectileAltitude,
      prevAltitude: cfg.shell.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker?.actorId,
      explosionProfileId,
      sourceKind: attacker?.kind,
      sourceScale: attacker?.scaleMul
    });
    ctx.muzzleFlashes.push({
      x: sx,
      y: sy,
      angle: aimAng,
      kind: 'cannon',
      actorId: attacker?.actorId,
      color: colorHex(cfg.shell.muzzleFlashColor, 0xf97316),
      progress: 0,
      prevProgress: 0
    });
    ctx.emitSound('cannon_fire', { actorId: attacker?.actorId, eventKind: 'strike', explosionProfileId });
  } else if (mode === 'artillery') {
    const muzzleDist = attacker ? Math.min(cfg.artillery.muzzleDistanceMax, attacker.radius * cfg.artillery.muzzleDistanceRadiusFactor) : 0;
    const sx = launchPt.x + Math.cos(aimAng) * muzzleDist;
    const sy = launchPt.y + Math.sin(aimAng) * muzzleDist;
    const dur = durationForDistance('artillery', dist, strategic);
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: 'artillery',
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      startX: sx,
      startY: sy,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.artillery.projectileAltitude,
      prevAltitude: cfg.artillery.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker?.actorId,
      explosionProfileId,
      sourceKind: attacker?.kind,
      sourceScale: attacker?.scaleMul
    });
    ctx.muzzleFlashes.push({
      x: sx,
      y: sy,
      angle: aimAng,
      kind: 'artillery',
      actorId: attacker?.actorId,
      color: colorHex(cfg.artillery.muzzleFlashColor, 0xfb923c),
      progress: 0,
      prevProgress: 0
    });
    ctx.emitSound('artillery_fire', { actorId: attacker?.actorId, eventKind: 'strike', explosionProfileId });
  } else if (mode === 'torpedo') {
    const dur = durationForDistance('torpedo', dist, strategic);
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: 'torpedo',
      x: launchPt.x,
      y: launchPt.y,
      prevX: launchPt.x,
      prevY: launchPt.y,
      startX: launchPt.x,
      startY: launchPt.y,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.torpedo.projectileAltitude,
      prevAltitude: cfg.torpedo.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker?.actorId,
      explosionProfileId,
      sourceKind: attacker?.kind,
      sourceScale: attacker?.scaleMul
    });
    ctx.emitSound('torpedo_launch', { actorId: attacker?.actorId, eventKind: 'strike', explosionProfileId });
  } else if (mode === 'interceptor') {
    const dur = durationForDistance('interceptor', dist, strategic);
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: 'interceptor',
      x: launchPt.x,
      y: launchPt.y,
      prevX: launchPt.x,
      prevY: launchPt.y,
      startX: launchPt.x,
      startY: launchPt.y,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.interceptor.projectileAltitude,
      prevAltitude: cfg.interceptor.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker?.actorId,
      explosionProfileId,
      sourceKind: attacker?.kind,
      sourceScale: attacker?.scaleMul
    });
    ctx.muzzleFlashes.push({
      x: launchPt.x,
      y: launchPt.y,
      angle: aimAng,
      kind: 'cannon',
      actorId: attacker?.actorId,
      color: colorHex(cfg.interceptor.muzzleFlashColor, 0x38bdf8),
      progress: 0,
      prevProgress: 0
    });
    ctx.emitSound('missile_launch', { actorId: attacker?.actorId, eventKind: 'strike', explosionProfileId });
  } else {
    const dur = durationForDistance(mode === 'missile' ? 'missile' : 'bomb_default', dist, strategic);
    ctx.projectiles.push({
      id: ctx.nextAutoId('proj'),
      mode: mode === 'missile' ? 'missile' : 'bomb',
      x: launchPt.x,
      y: launchPt.y,
      prevX: launchPt.x,
      prevY: launchPt.y,
      startX: launchPt.x,
      startY: launchPt.y,
      targetX: ord.to.x,
      targetY: ord.to.y,
      altitude: cfg.missile.projectileAltitude,
      prevAltitude: cfg.missile.projectileAltitude,
      progress: 0,
      prevProgress: 0,
      durationSec: dur,
      radius,
      color,
      faction,
      actorId: attacker?.actorId,
      explosionProfileId,
      sourceKind: attacker?.kind,
      sourceScale: attacker?.scaleMul
    });
    if (mode === 'missile') {
      ctx.muzzleFlashes.push({
        x: launchPt.x,
        y: launchPt.y,
        angle: aimAng,
        kind: 'artillery',
        actorId: attacker?.actorId,
        color: colorHex(cfg.missile.muzzleFlashColor, 0xf97316),
        progress: 0,
        prevProgress: 0
      });
    }
    ctx.emitSound(mode === 'missile' ? 'missile_launch' : 'jet_takeoff', {
      actorId: attacker?.actorId,
      eventKind: 'strike',
      explosionProfileId
    });
  }
}
