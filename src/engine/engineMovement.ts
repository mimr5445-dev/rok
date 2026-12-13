import { findPath, hasLineOfSight, isWalkable } from './pathfinding';
import {
  Domain,
  EntityState,
  ExplosionProfileId,
  ExplosionState,
  Faction,
  MapPack,
  ProjectileState,
  SoundEventMeta,
  SoundId
} from '../core/types';
import { MOVEMENT_CONFIG } from '../config/gameplayConfig';
import { DT, TICK_RATE, normalizeAngleDiff } from './engineTime';

export interface MovementStepContext {
  map: MapPack;
  tick: number;
  entities: Map<string, EntityState>;
  projectiles: ProjectileState[];
  repathCooldownTick: Map<string, number>;
  nextAutoId: (prefix: string) => string;
  emitSound: (id: SoundId, meta?: SoundEventMeta) => void;
  triggerExplosionEffect?: (
    x: number,
    y: number,
    maxRadius: number,
    kind: ExplosionState['kind'],
    color: string,
    attackerFaction: Faction,
    dealDamage?: boolean,
    source?: { kind?: EntityState['kind']; scale?: number; actorId?: string; explosionProfileId?: ExplosionProfileId }
  ) => void;
  removeEntityWithCallouts?: (entityId: string) => void;
}

export function isWorldPointWalkable(map: MapPack, x: number, y: number, domain: Domain): boolean {
  if (domain === 'air') return true;
  const gx = Math.floor(x / map.cellSize);
  const gy = Math.floor(y / map.cellSize);
  if (gx < 0 || gy < 0 || gx >= map.cols || gy >= map.rows) return false;
  return isWalkable(map.navGrid[gy * map.cols + gx], domain);
}

function isStepCornerSafe(map: MapPack, fromX: number, fromY: number, toX: number, toY: number, domain: Domain): boolean {
  if (domain === 'air') return true;
  if (!isWorldPointWalkable(map, toX, toY, domain)) return false;
  const gx0 = Math.floor(fromX / map.cellSize);
  const gy0 = Math.floor(fromY / map.cellSize);
  const gx1 = Math.floor(toX / map.cellSize);
  const gy1 = Math.floor(toY / map.cellSize);
  if (gx0 !== gx1 && gy0 !== gy1) {
    const c1 = gx1 >= 0 && gx1 < map.cols && gy0 >= 0 && gy0 < map.rows ? isWalkable(map.navGrid[gy0 * map.cols + gx1], domain) : false;
    const c2 = gx0 >= 0 && gx0 < map.cols && gy1 >= 0 && gy1 < map.rows ? isWalkable(map.navGrid[gy1 * map.cols + gx0], domain) : false;
    return c1 && c2;
  }
  return true;
}

export function stepEntitiesMovement(ctx: MovementStepContext): void {
  const cfg = MOVEMENT_CONFIG;
  for (const e of ctx.entities.values()) {
    e.prevX = e.x;
    e.prevY = e.y;
    e.prevAngle = e.angle;
    e.prevAltitude = e.altitude;
    e.prevBankAngle = e.bankAngle;
    e.prevBuildProgress = e.buildProgress;
    if (e.fireAnimTimer && e.fireAnimTimer > 0) {
      e.fireAnimTimer = Math.max(0, e.fireAnimTimer - DT);
    }

    if (e.buildProgress < 1) {
      e.buildProgress = Math.min(1, e.buildProgress + e.buildRate * DT);
      if (e.buildProgress >= 1) {
        e.buildProgress = 1;
        e.builtTick = ctx.tick;
        ctx.emitSound('build_complete', { actorId: e.actorId, eventKind: 'build' });
      }
      continue;
    }

    if (e.path.length > 0) {
      e.isMoving = true;

      // تسارع وانسيابية واقعية حسب كتلة الوحدة ومقياس الخريطة
      const scaleMul = ctx.map.unitScaleMultiplier;
      const mapSpeedFactor =
        typeof scaleMul === 'number' && Number.isFinite(scaleMul) && scaleMul < cfg.mapSpeedScaling.enabledWhenUnitScaleMultiplierBelow
          ? Math.max(cfg.mapSpeedScaling.minFactor, Math.min(cfg.mapSpeedScaling.maxFactor, Math.sqrt(scaleMul)))
          : 1;
      const targetSpeed = e.speed * mapSpeedFactor;
      const accelFactor =
        cfg.acceleration.byKind[e.kind] ??
        (e.kind === 'ship' ? 0.45 : e.kind === 'vehicle' ? 0.85 : e.kind === 'air' ? 1.15 : 2.2);
      const accel = targetSpeed * accelFactor;
      e.currentSpeed = Math.min(targetSpeed, e.currentSpeed + accel * DT);

      // إقلاع الطائرات تدريجيًا عند التحليق
      if (e.kind === 'air') {
        const remainDist = Math.hypot(
          e.path[e.path.length - 1].x - e.x,
          e.path[e.path.length - 1].y - e.y
        );
        const wantAlt = e.pendingStrike
          ? cfg.air.cruiseAltitude
          : remainDist < cfg.air.landingApproachDistance
            ? Math.max(cfg.air.landingMinAltitude, remainDist / cfg.air.landingApproachDistance)
            : cfg.air.cruiseAltitude;
        e.altitude += (wantAlt - e.altitude) * Math.min(1, DT * cfg.air.takeoffAltitudeLerpRate);
      }

      const maxTickMove = e.currentSpeed * DT;
      // التقدم السلس عبر نقاط المسار الوسطية دون أي قفز مفاجئ في الموقع
      while (e.path.length > 1) {
        const wp = e.path[0];
        const dWp = Math.hypot(wp.x - e.x, wp.y - e.y);
        const turnAdvanceRadius =
          e.kind === 'air'
            ? cfg.pathFollowing.airTurnAdvanceRadius
            : Math.max(
                maxTickMove * cfg.pathFollowing.groundTurnAdvanceMinTickMultiplier,
                Math.min(cfg.pathFollowing.groundTurnAdvanceMaxAbs, ctx.map.cellSize * cfg.pathFollowing.groundTurnAdvanceMaxCellMultiplier)
              );
        if (dWp > turnAdvanceRadius) break;
        const canCutCorner =
          e.domain === 'air' ||
          dWp <= maxTickMove ||
          hasLineOfSight(ctx.map, { x: e.x, y: e.y }, e.path[1], e.domain);
        if (!canCutCorner) break;
        e.path.shift();
      }

      const target = e.path[0];
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const dist = Math.hypot(dx, dy);

      let turnThrottle = 1;
      if (dist > 0.0001) {
        const desiredAngle = Math.atan2(dy, dx);
        if (e.kind === 'person') {
          // المشاة والمبعوث يبقون بوضعية عمودية سليمة دون انقلاب
          e.angle = 0;
          e.bankAngle = 0;
        } else {
          const diff = normalizeAngleDiff(desiredAngle, e.angle);
          const maxTurn = e.turnRate * DT;
          const stepAngle = Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;
          e.angle += stepAngle;

          if (e.kind === 'air') {
            const desiredBank = Math.max(-cfg.air.bankMaxRad, Math.min(cfg.air.bankMaxRad, diff * cfg.air.bankTurnFactor));
            e.bankAngle += (desiredBank - e.bankAngle) * Math.min(1, DT * cfg.air.bankLerpRate);
            if (Math.abs(diff) > cfg.air.sharpTurnDiffThresholdRad && dist < cfg.air.sharpTurnDistanceThreshold) {
              turnThrottle = Math.max(
                cfg.air.sharpTurnMinThrottle,
                Math.cos(Math.min(cfg.air.sharpTurnCosClamp, Math.abs(diff) * cfg.air.sharpTurnCosMultiplier))
              );
            }
          } else {
            // السفن والمدرعات تخفف سرعتها داخل المنعطفات الحادة لتنعطف بقوس حقيقي بدون شقلبة أو انحراف نحو الشاطئ
            const absDiff = Math.abs(diff);
            const minThrottle = absDiff > cfg.groundTurn.sharpTurnDiffThresholdRad ? cfg.groundTurn.minThrottleSharp : cfg.groundTurn.minThrottleNormal;
            turnThrottle = Math.max(minThrottle, Math.cos(Math.min(cfg.groundTurn.cosClamp, absDiff)));
          }
        }
      }

      const moveDist = e.currentSpeed * turnThrottle * DT;
      const canSnapFinal =
        e.domain === 'air' ||
        isWorldPointWalkable(ctx.map, target.x, target.y, e.domain) ||
        !isWorldPointWalkable(ctx.map, e.x, e.y, e.domain);

      if (e.path.length === 1 && dist <= moveDist && canSnapFinal) {
        e.x = target.x;
        e.y = target.y;
        e.path.shift();
        e.isMoving = false;
        e.currentSpeed = 0;
        e.arrivedTick = ctx.tick;
      } else if (dist > 0.0001) {
        const stepD = Math.min(moveDist, dist);
        const ux = dx / dist;
        const uy = dy / dist;
        const curWalkable = e.domain === 'air' || isWorldPointWalkable(ctx.map, e.x, e.y, e.domain);
        const tryMoveTo = (px: number, py: number): boolean => {
          if (
            e.domain === 'air' ||
            !curWalkable ||
            isStepCornerSafe(ctx.map, e.x, e.y, px, py, e.domain)
          ) {
            e.x = px;
            e.y = py;
            return true;
          }
          return false;
        };

        let moved = false;
        if (e.kind === 'person' || dist < cfg.pathFollowing.directMoveDistanceThreshold) {
          moved = tryMoveTo(e.x + ux * stepD, e.y + uy * stepD);
        } else {
          const hx = Math.cos(e.angle);
          const hy = Math.sin(e.angle);
          const blend = dist < cfg.pathFollowing.headingBlendNearDistance ? cfg.pathFollowing.headingBlendNear : cfg.pathFollowing.headingBlendFar;
          const mx = hx * (1 - blend) + ux * blend;
          const my = hy * (1 - blend) + uy * blend;
          const mLen = Math.hypot(mx, my) || 1;
          const candX = e.x + (mx / mLen) * stepD;
          const candY = e.y + (my / mLen) * stepD;
          moved = tryMoveTo(candX, candY);
          if (!moved) {
            const desired = Math.atan2(dy, dx);
            e.angle += normalizeAngleDiff(desired, e.angle) * Math.min(1, DT * cfg.pathFollowing.blockedHeadingCorrectionRate);
            moved = tryMoveTo(e.x + ux * stepD, e.y + uy * stepD);
          }
        }

        // إذا اعترضت جزيرة أو ضفة مضيق المسار الحالي: إعادة حساب مسار A* فورًا ثم الانزلاق الساحلي الآمن
        if (!moved && e.domain !== 'air' && e.path.length > 0) {
          const cooldown = ctx.repathCooldownTick.get(e.id) ?? -1;
          if (ctx.tick >= cooldown) {
            ctx.repathCooldownTick.set(e.id, ctx.tick + Math.max(cfg.repath.cooldownMinTicks, Math.round(cfg.repath.cooldownSeconds * TICK_RATE)));
            const finalGoal = e.path[e.path.length - 1];
            const freshPath = findPath(ctx.map, { x: e.x, y: e.y }, finalGoal, e.domain);
            if (freshPath.length > 0) {
              e.path = freshPath;
              const nt = e.path[0];
              const ndx = nt.x - e.x;
              const ndy = nt.y - e.y;
              const ndist = Math.hypot(ndx, ndy);
              if (ndist > 0.0001) {
                const repathStep = Math.min(stepD, ndist);
                if (e.kind !== 'person') {
                  e.angle += normalizeAngleDiff(Math.atan2(ndy, ndx), e.angle) * Math.min(1, DT * cfg.pathFollowing.repathHeadingCorrectionRate);
                }
                moved = tryMoveTo(e.x + (ndx / ndist) * repathStep, e.y + (ndy / ndist) * repathStep);
              }
            }
          }

          if (!moved && e.path.length > 0) {
            const tNow = e.path[0];
            const tdx = tNow.x - e.x;
            const tdy = tNow.y - e.y;
            const desired = Math.atan2(tdy, tdx);
            const headingDiff = normalizeAngleDiff(desired, e.angle);
            const prefSign = headingDiff >= 0 ? 1 : -1;
            const stepSlide = Math.max(cfg.obstacleSlide.stepMin, stepD * cfg.obstacleSlide.stepFactor);
            const mags = cfg.obstacleSlide.probeAnglesRad;
            for (const mag of mags) {
              for (const sgn of [prefSign, -prefSign]) {
                const a = desired + mag * sgn;
                const sx = e.x + Math.cos(a) * stepSlide;
                const sy = e.y + Math.sin(a) * stepSlide;
                if (isStepCornerSafe(ctx.map, e.x, e.y, sx, sy, e.domain)) {
                  e.x = sx;
                  e.y = sy;
                  if (e.kind !== 'person') {
                    e.angle += normalizeAngleDiff(a, e.angle) * Math.min(1, DT * cfg.obstacleSlide.angleCorrectionRate);
                  }
                  moved = true;
                  break;
                }
              }
              if (moved) break;
            }
          }
        }
      }

      // تنفيذ الهجوم الجوي أو الانقضاض الانتحاري عند الاقتراب من الهدف
      if (e.pendingStrike) {
        const st = e.pendingStrike;
        const dStrike = Math.hypot(st.to.x - e.x, st.to.y - e.y);

        if (st.expendsAttacker) {
          const diveStartDist = Math.max(
            cfg.kamikazeDive.startDistanceMin,
            Math.min(cfg.kamikazeDive.startDistanceMax, st.radius * cfg.kamikazeDive.startDistanceRadiusMultiplier)
          );
          if (dStrike <= diveStartDist) {
            e.diveProgress = Math.max(cfg.kamikazeDive.minDiveProgress, Math.min(1, 1 - dStrike / diveStartDist));
            e.altitude = Math.max(cfg.kamikazeDive.minAltitudeDuringDive, 1 - e.diveProgress * cfg.kamikazeDive.diveAltitudeFactor);
          } else {
            e.diveProgress = 0;
          }

          if (dStrike <= cfg.kamikazeDive.impactDistance || e.path.length === 0) {
            e.pendingStrike = null;
            ctx.triggerExplosionEffect?.(st.to.x, st.to.y, st.radius, 'airstrike', st.color, e.faction, true, {
              kind: e.kind,
              scale: e.scaleMul,
              actorId: e.actorId,
              explosionProfileId: st.explosionProfileId ?? 'vulcan_he_frag'
            });
            ctx.removeEntityWithCallouts?.(e.id);
            continue;
          }
        } else if (dStrike <= Math.max(cfg.airstrike.bombDropDistanceMin, Math.min(cfg.airstrike.bombDropDistanceMax, st.radius * cfg.airstrike.bombDropDistanceRadiusFactor)) || e.path.length === 0) {
          e.pendingStrike = null;
          ctx.projectiles.push({
            id: ctx.nextAutoId('proj'),
            mode: 'bomb',
            x: e.x,
            y: e.y,
            prevX: e.x,
            prevY: e.y,
            startX: e.x,
            startY: e.y,
            targetX: st.to.x,
            targetY: st.to.y,
            altitude: e.altitude,
            prevAltitude: e.altitude,
            progress: 0,
            prevProgress: 0,
            durationSec: cfg.airstrike.bombFlightDurationSec,
            radius: st.radius,
            color: st.color,
            faction: e.faction,
            actorId: e.actorId,
            explosionProfileId: st.explosionProfileId,
            sourceKind: e.kind,
            sourceScale: e.scaleMul
          });

          // نقطة عبور بعد الهدف + قوس التفاف واسع باتجاه القاعدة ثم العودة إلى نقطة الانطلاق
          const clampX = (vx: number) => Math.max(cfg.airstrike.mapEdgeClampMargin, Math.min(ctx.map.width - cfg.airstrike.mapEdgeClampMargin, vx));
          const clampY = (vy: number) => Math.max(cfg.airstrike.mapEdgeClampMargin, Math.min(ctx.map.height - cfg.airstrike.mapEdgeClampMargin, vy));
          const flyPast = {
            x: clampX(st.to.x + Math.cos(e.angle) * cfg.airstrike.flyPastDistance),
            y: clampY(st.to.y + Math.sin(e.angle) * cfg.airstrike.flyPastDistance)
          };
          const perpLx = -Math.sin(e.angle);
          const perpLy = Math.cos(e.angle);
          const toHomeX = st.returnTo.x - flyPast.x;
          const toHomeY = st.returnTo.y - flyPast.y;
          const side = toHomeX * perpLx + toHomeY * perpLy >= 0 ? 1 : -1;
          const turnWing = {
            x: clampX(flyPast.x + perpLx * side * cfg.airstrike.turnWingSideOffset - Math.cos(e.angle) * cfg.airstrike.turnWingBackOffset),
            y: clampY(flyPast.y + perpLy * side * cfg.airstrike.turnWingSideOffset - Math.sin(e.angle) * cfg.airstrike.turnWingBackOffset)
          };
          e.path = [flyPast, turnWing, { ...st.returnTo }];
          e.isMoving = true;
        }
      }
    } else {
      e.isMoving = false;
      e.currentSpeed = 0;
      e.diveProgress = 0;
      e.bankAngle *= Math.exp(-DT * cfg.air.bankDecayRate);
      // هبوط الطائرة بسلاسة عند القاعدة بعد العودة
      if (e.kind === 'air' && e.altitude > 0) {
        e.altitude = Math.max(0, e.altitude - DT * cfg.air.landingDescentRate);
      }
    }
  }
}
