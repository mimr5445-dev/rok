import { Graphics } from 'pixi.js';
import {
  StrikeLockPhase,
  StrikeModeConfig,
  TargetingLockCandidate,
  computeLockedStrikeRadius,
  computeTargetingLockProgress,
  getAggressiveLockStyle
} from '../../core/targetingLock';
import { Point } from '../../core/types';
import { StudioEngine } from '../../engine/engine';
import { lerp } from './rendererUtils';
import {
  StrikeFlashEffect,
  computeStrikeFlashVisuals,
  parseHexColorToNumber
} from './visualFxMath';

export interface TargetingRenderInput {
  engine: StudioEngine;
  alpha: number;
  timeSec: number;
  camZoom: number;
  hideUIHelpers: boolean;
  strikeModeConfig: StrikeModeConfig | null;
  lockCandidate: TargetingLockCandidate | null;
  hoverWorldPt: Point | null;
  targetingGraphics: Graphics;
  onStrikeLockChange?: (phase: StrikeLockPhase, targetPt?: Point, targetEntityId?: string | null) => void;
}

export function renderTargetingLock(input: TargetingRenderInput): TargetingLockCandidate | null {
  const {
    engine,
    alpha,
    timeSec,
    camZoom,
    hideUIHelpers,
    strikeModeConfig,
    hoverWorldPt,
    targetingGraphics,
    onStrikeLockChange
  } = input;
  let lockCandidate = input.lockCandidate;

  targetingGraphics.clear();
  if (strikeModeConfig && !hideUIHelpers) {
    const cfg = strikeModeConfig;
    const attackerEnt = engine.entities.get(cfg.entityId);
    const baseColor = parseHexColorToNumber(cfg.accentColor, 0x38bdf8);
    const invZ = 1 / Math.max(0.35, camZoom);

    if (attackerEnt) {
      const ax = lerp(attackerEnt.prevX, attackerEnt.x, alpha);
      const ay = lerp(attackerEnt.prevY, attackerEnt.y, alpha);
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
      const readyR = Math.max(18, attackerEnt.radius * 1.18) + pulse * 4 * invZ;
      targetingGraphics
        .circle(ax, ay, readyR)
        .stroke({ width: 1.5 * invZ, color: baseColor, alpha: 0.45 + pulse * 0.35 })
        .circle(ax, ay, readyR * 1.28)
        .stroke({ width: 1.0 * invZ, color: 0xfef08a, alpha: 0.22 + pulse * 0.18 });
    }

    if (lockCandidate) {
      if (lockCandidate.targetEntityId) {
        const lockedTarget = engine.entities.get(lockCandidate.targetEntityId);
        if (lockedTarget) {
          lockCandidate.worldPt = {
            x: lerp(lockedTarget.prevX, lockedTarget.x, alpha),
            y: lerp(lockedTarget.prevY, lockedTarget.y, alpha)
          };
        } else {
          lockCandidate.targetEntityId = null;
        }
      }

      const holdMs = performance.now() - lockCandidate.startedAtMs;
      const { phase, progress } = computeTargetingLockProgress(holdMs);
      if (phase !== lockCandidate.lastPhase) {
        lockCandidate.lastPhase = phase;
        onStrikeLockChange?.(phase, lockCandidate.worldPt, lockCandidate.targetEntityId ?? undefined);
      }

      const tx = lockCandidate.worldPt.x;
      const ty = lockCandidate.worldPt.y;
      const style = getAggressiveLockStyle(phase, progress, baseColor);
      const strikeR = computeLockedStrikeRadius(cfg.radius, phase);

      if (phase === 'idle') {
        const r = 14 * invZ;
        targetingGraphics
          .circle(tx, ty, r)
          .stroke({ width: 1.6 * invZ, color: style.primaryColor, alpha: 0.78 })
          .circle(tx, ty, 2.5 * invZ)
          .fill({ color: style.innerColor, alpha: 0.9 });
      } else {
        if (attackerEnt) {
          const ax = lerp(attackerEnt.prevX, attackerEnt.x, alpha);
          const ay = lerp(attackerEnt.prevY, attackerEnt.y, alpha);
          const dx = tx - ax;
          const dy = ty - ay;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const ux = dx / dist;
            const uy = dy / dist;
            const dashLen = 10 * invZ;
            const gapLen = 7 * invZ;
            const step = dashLen + gapLen;
            const offset = (timeSec * 90 * invZ) % step;
            for (let d = offset; d < dist; d += step) {
              const d2 = Math.min(dist, d + dashLen);
              targetingGraphics
                .moveTo(ax + ux * d, ay + uy * d)
                .lineTo(ax + ux * d2, ay + uy * d2);
            }
            targetingGraphics.stroke({
              width: (phase === 'locked' ? 2.4 : 1.7) * invZ,
              color: style.primaryColor,
              alpha: phase === 'locked' ? 0.92 : 0.72
            });
          }
        }

        const pulseWave = phase === 'locked' ? 0.5 + 0.5 * Math.sin(timeSec * 14) : progress * 0.5;
        targetingGraphics
          .circle(tx, ty, strikeR)
          .fill({ color: style.glowColor, alpha: phase === 'locked' ? 0.14 + pulseWave * 0.12 : 0.06 + progress * 0.08 })
          .stroke({
            width: (phase === 'locked' ? 2.4 : 1.5) * invZ,
            color: style.primaryColor,
            alpha: phase === 'locked' ? 0.92 : 0.65
          });

        if (phase === 'locked') {
          const outerPulseR = strikeR * (1.06 + 0.12 * Math.sin(timeSec * 11));
          targetingGraphics
            .circle(tx, ty, outerPulseR)
            .stroke({ width: 1.4 * invZ, color: style.innerColor, alpha: 0.45 + 0.35 * pulseWave });
        }

        const ringR = Math.max(16 * invZ, Math.min(strikeR * 0.78, 34 * invZ));
        if (progress > 0.02) {
          const startAng = -Math.PI / 2;
          const endAng = startAng + Math.PI * 2 * progress;
          targetingGraphics
            .moveTo(tx + Math.cos(startAng) * ringR, ty + Math.sin(startAng) * ringR)
            .arc(tx, ty, ringR, startAng, endAng)
            .stroke({ width: style.lineWidth * invZ, color: style.primaryColor, alpha: 0.96 });
        }

        const rot = timeSec * style.rotationSpeed;
        const bDist = ringR * 1.15 * style.bracketScale;
        const bArm = Math.max(5 * invZ, bDist * 0.42);
        const chevDist = ringR * 1.45 * style.chevronSpread;
        const chevSize = 5.5 * invZ;

        for (let q = 0; q < 4; q++) {
          const a = rot + q * (Math.PI / 2);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const ba = a + Math.PI / 4;
          const bca = Math.cos(ba);
          const bsa = Math.sin(ba);
          const cx = tx + bca * bDist;
          const cy = ty + bsa * bDist;
          const t1x = -bsa;
          const t1y = bca;
          targetingGraphics
            .moveTo(cx + t1x * bArm - bca * (bArm * 0.2), cy + t1y * bArm - bsa * (bArm * 0.2))
            .lineTo(cx, cy)
            .lineTo(cx - t1x * bArm - bca * (bArm * 0.2), cy - t1y * bArm - bsa * (bArm * 0.2))
            .stroke({ width: style.lineWidth * invZ, color: style.primaryColor, alpha: 0.95 });

          const tipX = tx + ca * (chevDist - chevSize);
          const tipY = ty + sa * (chevDist - chevSize);
          const baseX = tx + ca * (chevDist + chevSize * 0.7);
          const baseY = ty + sa * (chevDist + chevSize * 0.7);
          const perpX = -sa * chevSize * 0.65;
          const perpY = ca * chevSize * 0.65;
          targetingGraphics
            .poly([tipX, tipY, baseX + perpX, baseY + perpY, baseX - perpX, baseY - perpY])
            .fill({ color: phase === 'locked' ? style.innerColor : style.primaryColor, alpha: 0.92 });
        }

        targetingGraphics
          .circle(tx, ty, (phase === 'locked' ? 3.5 : 2.5) * invZ)
          .fill({ color: style.innerColor, alpha: 0.98 });
      }
    } else if (hoverWorldPt) {
      const hx = hoverWorldPt.x;
      const hy = hoverWorldPt.y;
      if (attackerEnt) {
        const ax = lerp(attackerEnt.prevX, attackerEnt.x, alpha);
        const ay = lerp(attackerEnt.prevY, attackerEnt.y, alpha);
        const dx = hx - ax;
        const dy = hy - ay;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          const ux = dx / dist;
          const uy = dy / dist;
          const dashLen = 8 * invZ;
          const gapLen = 8 * invZ;
          const step = dashLen + gapLen;
          const offset = (timeSec * 45 * invZ) % step;
          for (let d = offset; d < dist; d += step) {
            const d2 = Math.min(dist, d + dashLen);
            targetingGraphics.moveTo(ax + ux * d, ay + uy * d).lineTo(ax + ux * d2, ay + uy * d2);
          }
          targetingGraphics.stroke({ width: 1.15 * invZ, color: baseColor, alpha: 0.38 });
        }
      }

      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 7.5);
      const blastR = Math.max(16 * invZ, cfg.radius);
      const reticleR = Math.min(blastR * 0.65, 24 * invZ);
      const cross = 9 * invZ;
      targetingGraphics
        .circle(hx, hy, blastR)
        .fill({ color: baseColor, alpha: 0.06 + pulse * 0.04 })
        .stroke({ width: 1.25 * invZ, color: baseColor, alpha: 0.48 + pulse * 0.2 })
        .circle(hx, hy, reticleR)
        .stroke({ width: 1.5 * invZ, color: 0xf8fafc, alpha: 0.65 })
        .moveTo(hx - cross, hy).lineTo(hx + cross, hy)
        .moveTo(hx, hy - cross).lineTo(hx, hy + cross)
        .stroke({ width: 1.3 * invZ, color: 0xf8fafc, alpha: 0.85 })
        .circle(hx, hy, 2.4 * invZ)
        .fill({ color: baseColor, alpha: 0.95 });
    }
  } else if (lockCandidate) {
    if (lockCandidate.lastPhase !== 'idle') {
      onStrikeLockChange?.('idle');
    }
    lockCandidate = null;
  }

  return lockCandidate;
}

export interface StrikeFlashesRenderInput {
  safeDt: number;
  isPlaying: boolean;
  strikeFlashes: StrikeFlashEffect[];
  strikeFlashGraphics: Graphics;
}

export function renderStrikeFlashes(input: StrikeFlashesRenderInput): void {
  const { safeDt, isPlaying, strikeFlashes, strikeFlashGraphics } = input;
  strikeFlashGraphics.clear();

  for (let i = strikeFlashes.length - 1; i >= 0; i--) {
    const flash = strikeFlashes[i];
    if (isPlaying) {
      flash.ageSec += safeDt;
    }
    if (flash.ageSec >= flash.durationSec) {
      strikeFlashes.splice(i, 1);
      continue;
    }

    const v = computeStrikeFlashVisuals(flash);
    if (v.haloAlpha > 0.01) {
      strikeFlashGraphics
        .circle(flash.x, flash.y, v.haloRadius)
        .fill({ color: flash.color, alpha: v.haloAlpha * 0.24 })
        .circle(flash.x, flash.y, v.haloRadius * 0.72)
        .fill({ color: flash.color, alpha: v.haloAlpha * 0.42 })
        .circle(flash.x, flash.y, v.haloRadius * 0.45)
        .fill({ color: 0xfef08a, alpha: v.haloAlpha * 0.56 });
    }
    if (v.ring1Alpha > 0.02) {
      strikeFlashGraphics
        .circle(flash.x, flash.y, v.ring1Radius)
        .stroke({ width: Math.max(1.8, 4.5 * (1 - v.progress)), color: flash.color, alpha: v.ring1Alpha * 0.65 });
    }
    if (v.ring2Alpha > 0.02) {
      strikeFlashGraphics
        .circle(flash.x, flash.y, v.ring2Radius)
        .stroke({ width: Math.max(1.2, 2.8 * (1 - v.progress)), color: 0xfef08a, alpha: v.ring2Alpha * 0.78 });
    }
    if (v.rayAlpha > 0.02) {
      const rays = 12;
      for (let r = 0; r < rays; r++) {
        const ang = (r / rays) * Math.PI * 2 + v.progress * 0.25;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const px = -sin;
        const py = cos;
        const inner = v.rayInnerRadius * (r % 2 === 0 ? 0.75 : 1.05);
        const outer = v.rayOuterRadius * (r % 2 === 0 ? 1.05 : 0.74);
        const halfBase = (r % 2 === 0 ? 4.2 : 2.6) * (1 - v.progress * 0.65);
        strikeFlashGraphics
          .poly([
            flash.x + cos * inner + px * halfBase,
            flash.y + sin * inner + py * halfBase,
            flash.x + cos * outer,
            flash.y + sin * outer,
            flash.x + cos * inner - px * halfBase,
            flash.y + sin * inner - py * halfBase
          ])
          .fill({
            color: r % 2 === 0 ? 0xfef08a : flash.color,
            alpha: v.rayAlpha * (r % 2 === 0 ? 0.86 : 0.68)
          });
      }
    }
    if (v.flashAlpha > 0.02) {
      strikeFlashGraphics
        .circle(flash.x, flash.y, v.coreRadius * 0.85)
        .fill({ color: 0xfef08a, alpha: v.flashAlpha * 0.75 })
        .circle(flash.x, flash.y, v.coreRadius * 0.48)
        .fill({ color: 0xffffff, alpha: v.flashAlpha * 0.96 });
    }
    if (flash.attackerX !== undefined && flash.attackerY !== undefined && v.attackerRingAlpha > 0.02) {
      strikeFlashGraphics
        .circle(flash.attackerX, flash.attackerY, v.attackerRingRadius)
        .stroke({ width: 2.6 * (1 - v.progress), color: flash.color, alpha: v.attackerRingAlpha * 0.8 })
        .circle(flash.attackerX, flash.attackerY, v.attackerRingRadius * 0.55)
        .fill({ color: 0xfef08a, alpha: v.attackerRingAlpha * 0.35 });
    }
  }
}
