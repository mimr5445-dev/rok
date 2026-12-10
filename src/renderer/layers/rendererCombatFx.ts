import { Graphics } from 'pixi.js';
import { frameRateIndependentEase } from '../../core/cameraTransform';
import { StrikeModeConfig } from '../../core/targetingLock';
import { ExplosionState, MuzzleFlashState, ProjectileState } from '../../core/types';
import { StudioEngine } from '../../engine/engine';
import { getExplosionProfile } from '../../packs/explosions';
import { FxParticle, lerp } from './rendererUtils';
import {
  computeExplosionGroundGlow,
  computeExplosionShockwave,
  computeGroundLightProfile,
  parseHexColorToNumber
} from './visualFxMath';

function fillRotatedEllipse(
  g: Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angleRad: number,
  color: number,
  alpha: number
): void {
  if (alpha <= 0.006 || rx <= 0.2 || ry <= 0.2) return;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const pts: number[] = [];
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const lx = Math.cos(theta) * rx;
    const ly = Math.sin(theta) * ry;
    pts.push(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos);
  }
  g.poly(pts).fill({ color, alpha });
}

function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function stableRandom(seed: number, index: number): number {
  let value = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function spawnImpactParticles(ex: ExplosionState, add: (particle: FxParticle) => void): void {
  const random = seededRandom(ex.id);
  const scale = Math.max(0.65, Math.min(1.55, ex.sourceScale ?? 1));
  const profile = getExplosionProfile(ex.explosionProfileId);
  const radius = Math.max(8, (profile?.baseRadius ?? ex.maxRadius) * scale);
  const water = ex.surface === 'water' || ex.kind === 'torpedo';
  const airborne = ex.surface === 'air' || ex.kind === 'interceptor';

  if (profile?.id === 'ak762_impact') {
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 34 + random() * 88;
      const life = 0.16 + random() * 0.22;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 6.8,
        rise: -3,
        life,
        maxLife: life,
        startRadius: 1.2 + random() * 1.7,
        endRadius: 0.2,
        startAlpha: 0.96,
        color: i % 2 ? 0xfde047 : 0xfff7cc,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 10
      });
    }
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 14 + random() * 24;
      const life = 0.28 + random() * 0.22;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 4.5,
        rise: -6,
        life,
        maxLife: life,
        startRadius: 1.8,
        endRadius: 4.5,
        startAlpha: 0.42,
        color: 0x64748b,
        shape: 'dust',
        aspect: 1.25
      });
    }
    return;
  }

  if (profile?.id === 'hmg127_ballistic_spray') {
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.2 + random() * 2.4);
      const life = 0.34 + random() * 0.42;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.65 - radius * (0.35 + random() * 0.4),
        drag: 3.1,
        rise: 4,
        life,
        maxLife: life,
        startRadius: 1.4 + random() * 2.2,
        endRadius: 0.3,
        startAlpha: 0.9,
        color: i % 2 === 0 ? 0x475569 : 0x78716c,
        shape: 'debris',
        rotation: angle,
        spin: (random() - 0.5) * 14,
        aspect: 1.9 + random() * 1.8
      });
    }
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.5 + random() * 2.8);
      const life = 0.2 + random() * 0.28;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 5.5,
        rise: -2,
        life,
        maxLife: life,
        startRadius: 1.4 + random() * 2.0,
        endRadius: 0.2,
        startAlpha: 0.98,
        color: i % 3 === 0 ? 0xffffff : i % 2 ? 0xfbbf24 : 0xea580c,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 14
      });
    }
    for (let i = 0; i < 6; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 18 + random() * 28;
      const life = 0.45 + random() * 0.35;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 8,
        drag: 3.2,
        rise: -10,
        life,
        maxLife: life,
        startRadius: 3.2,
        endRadius: 10,
        startAlpha: 0.5,
        color: 0x475569,
        shape: 'dust',
        aspect: 1.35
      });
    }
    return;
  }

  if (profile?.id === 'carrier_water_detonation') {
    if (water) {
      for (let i = 0; i < 34; i++) {
        const angle = random() * Math.PI * 2;
        const speed = radius * (0.48 + random() * 1.45);
        const life = 0.78 + random() * 0.92;
        const droplet = random() > 0.24;
        add({
          x: ex.x + Math.cos(angle) * radius * 0.08,
          y: ex.y + Math.sin(angle) * radius * 0.04,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.34 - radius * (0.28 + random() * 0.48),
          drag: 2.4,
          rise: 6,
          life,
          maxLife: life,
          startRadius: (2.4 + random() * 4.2) * scale,
          endRadius: 0.5,
          startAlpha: 0.8,
          color: i % 4 === 0 ? 0xf8fafc : i % 3 === 0 ? 0x7dd3fc : 0x38bdf8,
          shape: droplet ? 'droplet' : 'smoke',
          rotation: angle,
          spin: (random() - 0.5) * 10,
          aspect: 0.65 + random() * 0.45
        });
      }
    } else {
      for (let i = 0; i < 18; i++) {
        const angle = random() * Math.PI * 2;
        const speed = 16 + random() * 28;
        const life = 1.2 + random() * 0.9;
        add({
          x: ex.x + Math.cos(angle) * radius * 0.25,
          y: ex.y + Math.sin(angle) * radius * 0.14,
          vx: Math.cos(angle) * speed,
          vy: -radius * 0.2 - random() * 22,
          drag: 1.8,
          rise: -16,
          life,
          maxLife: life,
          startRadius: 7 * scale,
          endRadius: 20 * scale,
          startAlpha: 0.5,
          color: i % 3 === 0 ? 0xcbd5e1 : 0x334155,
          shape: 'smoke',
          aspect: 1.35
        });
      }
      for (let i = 0; i < profile.debrisChunkCount; i++) {
        const angle = random() * Math.PI * 2;
        const speed = radius * (0.8 + random() * 2.0);
        const life = 0.45 + random() * 0.7;
        add({
          x: ex.x,
          y: ex.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.5 - radius * 0.4,
          drag: 2.3,
          rise: 0,
          life,
          maxLife: life,
          startRadius: 1.8 + random() * 3.2,
          endRadius: 0.3,
          startAlpha: 0.88,
          color: i % 2 ? 0x475569 : 0x1e293b,
          shape: 'debris',
          rotation: angle,
          spin: (random() - 0.5) * 16,
          aspect: 2.0 + random() * 2.2
        });
      }
      for (let i = 0; i < profile.sparkCount; i++) {
        const angle = random() * Math.PI * 2;
        const speed = radius * (1.1 + random() * 2.3);
        const life = 0.3 + random() * 0.52;
        add({
          x: ex.x,
          y: ex.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - radius * 0.25,
          drag: 4.5,
          rise: -6,
          life,
          maxLife: life,
          startRadius: 1.4 + random() * 2.2,
          endRadius: 0.15,
          startAlpha: 0.96,
          color: i % 3 === 0 ? 0xffffff : i % 2 ? 0x7dd3fc : 0xfde047,
          shape: 'spark',
          rotation: angle,
          spin: (random() - 0.5) * 14
        });
      }
    }
    return;
  }

  if (profile?.id === 'vulcan_he_frag') {
    const heSmokeColors = [0x1e293b, 0x334155, 0x44403c, 0x57534e];
    for (let i = 0; i < 26; i++) {
      const plumeT = i / 25;
      const angle = random() * Math.PI * 2;
      const radial = random() * radius * 0.42;
      const life = 1.6 + random() * 1.1;
      const puff = (8 + random() * 10) * scale;
      add({
        x: ex.x + Math.cos(angle) * radial,
        y: ex.y + Math.sin(angle) * radial * 0.4 - plumeT * radius * 0.65,
        vx: Math.cos(angle) * 16 + (random() - 0.5) * 18,
        vy: -radius * (0.18 + plumeT * 0.22) - random() * 18,
        drag: 1.7,
        rise: -19,
        life,
        maxLife: life,
        startRadius: puff * 0.5,
        endRadius: puff * 2.6,
        startAlpha: 0.52,
        color: heSmokeColors[Math.floor(random() * heSmokeColors.length)],
        shape: 'smoke',
        aspect: 1.2 + random() * 0.8
      });
    }
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (0.9 + random() * 2.2);
      const life = 0.45 + random() * 0.75;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.55 - radius * (0.3 + random() * 0.5),
        drag: 2.2,
        rise: 0,
        life,
        maxLife: life,
        startRadius: 1.8 + random() * 3.4,
        endRadius: 0.25,
        startAlpha: 0.92,
        color: i % 3 === 0 ? 0x9a3412 : i % 2 ? 0x475569 : 0x1e293b,
        shape: 'debris',
        rotation: angle,
        spin: (random() - 0.5) * 18,
        aspect: 2.1 + random() * 2.4
      });
    }
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.2 + random() * 2.6);
      const life = 0.34 + random() * 0.55;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - radius * 0.26,
        drag: 4.1,
        rise: -7,
        life,
        maxLife: life,
        startRadius: 1.5 + random() * 2.4,
        endRadius: 0.15,
        startAlpha: 0.98,
        color: i % 4 === 0 ? 0xffffff : i % 3 === 0 ? 0xfef3c7 : i % 2 ? 0xf97316 : 0xfdba74,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 16
      });
    }
    return;
  }

  if (profile?.id === 'patriot_air_intercept') {
    for (let i = 0; i < 16; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (0.45 + random() * 1.25);
      const life = 0.72 + random() * 0.75;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - radius * 0.18,
        drag: 2.6,
        rise: -11,
        life,
        maxLife: life,
        startRadius: 3.5 * scale,
        endRadius: 13 * scale,
        startAlpha: 0.54,
        color: i % 2 === 0 ? 0xe0f2fe : 0x94a3b8,
        shape: 'smoke',
        aspect: 1.3 + random() * 0.6
      });
    }
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.2 + random() * 2.5);
      const life = 0.28 + random() * 0.45;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 4.5,
        rise: -4,
        life,
        maxLife: life,
        startRadius: 1.3 + random() * 2.2,
        endRadius: 0.2,
        startAlpha: 1,
        color: i % 3 === 0 ? 0xffffff : i % 2 ? 0x38bdf8 : 0xbae6fd,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 16
      });
    }
    return;
  }

  if (profile?.id === 'himars_gmlrs_strike') {
    const gmlrsSmoke = [0x1e293b, 0x334155, 0x475569, 0x57534e];
    for (let i = 0; i < 28; i++) {
      const plumeT = i / 27;
      const angle = random() * Math.PI * 2;
      const radial = random() * radius * 0.44;
      const life = 1.7 + random() * 1.1;
      const puff = (8.5 + random() * 11) * scale;
      add({
        x: ex.x + Math.cos(angle) * radial,
        y: ex.y + Math.sin(angle) * radial * 0.42 - plumeT * radius * 0.72,
        vx: Math.cos(angle) * 18 + (random() - 0.5) * 20,
        vy: -radius * (0.2 + plumeT * 0.24) - random() * 20,
        drag: 1.68,
        rise: -20,
        life,
        maxLife: life,
        startRadius: puff * 0.52,
        endRadius: puff * 2.75,
        startAlpha: 0.55,
        color: gmlrsSmoke[Math.floor(random() * gmlrsSmoke.length)],
        shape: 'smoke',
        aspect: 1.2 + random() * 0.8
      });
    }
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (0.95 + random() * 2.3);
      const life = 0.48 + random() * 0.8;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.55 - radius * (0.35 + random() * 0.55),
        drag: 2.2,
        rise: 0,
        life,
        maxLife: life,
        startRadius: 1.8 + random() * 3.6,
        endRadius: 0.25,
        startAlpha: 0.92,
        color: i % 3 === 0 ? 0x9a3412 : i % 2 ? 0x475569 : 0x1e293b,
        shape: 'debris',
        rotation: angle,
        spin: (random() - 0.5) * 18,
        aspect: 2.0 + random() * 2.5
      });
    }
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.25 + random() * 2.7);
      const life = 0.35 + random() * 0.58;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - radius * 0.28,
        drag: 4.1,
        rise: -7,
        life,
        maxLife: life,
        startRadius: 1.5 + random() * 2.5,
        endRadius: 0.15,
        startAlpha: 0.98,
        color: i % 4 === 0 ? 0xffffff : i % 3 === 0 ? 0xfde047 : i % 2 ? 0xea580c : 0xfb923c,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 16
      });
    }
    return;
  }

  if (profile?.id === 'cram_20mm_burst') {
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.4 + random() * 2.8);
      const life = 0.18 + random() * 0.26;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 5.4,
        rise: -3,
        life,
        maxLife: life,
        startRadius: 1.4 + random() * 1.9,
        endRadius: 0.2,
        startAlpha: 0.98,
        color: i % 3 === 0 ? 0xffffff : i % 2 ? 0xfde047 : 0x38bdf8,
        shape: 'spark',
        rotation: angle,
        spin: (random() - 0.5) * 15
      });
    }
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 18 + random() * 34;
      const life = 0.38 + random() * 0.3;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        drag: 3.4,
        rise: -9,
        life,
        maxLife: life,
        startRadius: 2.8,
        endRadius: 8.5,
        startAlpha: 0.48,
        color: 0x475569,
        shape: 'dust',
        aspect: 1.3
      });
    }
    return;
  }

  if (profile?.id === 'engineer_breach_clear') {
    for (let i = 0; i < profile.debrisChunkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 22 + random() * 44;
      const life = 0.55 + random() * 0.45;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.7 - 12,
        drag: 2.8,
        rise: -6,
        life,
        maxLife: life,
        startRadius: 3.5,
        endRadius: 11,
        startAlpha: 0.55,
        color: i % 2 ? 0xc2a974 : 0x78716c,
        shape: 'dust',
        aspect: 1.4
      });
    }
    for (let i = 0; i < profile.sparkCount; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 58;
      const life = 0.25 + random() * 0.28;
      add({
        x: ex.x,
        y: ex.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 5.0,
        rise: -2,
        life,
        maxLife: life,
        startRadius: 1.4 + random() * 1.6,
        endRadius: 0.2,
        startAlpha: 0.92,
        color: i % 2 ? 0xfbbf24 : 0xd97706,
        shape: 'spark',
        rotation: angle
      });
    }
    return;
  }

  if (ex.kind === 'bullet') {
    const sparks = ex.sourceKind === 'person' ? 5 : 9;
    for (let i = 0; i < sparks; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 24 + random() * 60;
      const life = 0.18 + random() * 0.24;
      add({
        x: ex.x, y: ex.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        drag: 7, rise: -2, life, maxLife: life,
        startRadius: 1 + random() * 1.8, endRadius: 0.2,
        startAlpha: 0.9, color: i % 2 ? 0xfbbf24 : 0xfff7cc,
        shape: 'spark', rotation: angle, spin: (random() - 0.5) * 8
      });
    }
    return;
  }

  if (water) {
    const count = ex.sourceKind === 'ship' ? 34 : 26;
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (0.48 + random() * 1.45);
      const life = 0.75 + random() * 0.95;
      const droplet = random() > 0.28;
      add({
        x: ex.x + Math.cos(angle) * radius * 0.08,
        y: ex.y + Math.sin(angle) * radius * 0.04,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.34 - radius * (0.25 + random() * 0.45),
        drag: 2.5, rise: 6, life, maxLife: life,
        startRadius: (2.2 + random() * 4.2) * scale,
        endRadius: 0.5,
        startAlpha: 0.75,
        color: i % 4 === 0 ? 0xf8fafc : i % 3 === 0 ? 0x7dd3fc : 0x38bdf8,
        shape: droplet ? 'droplet' : 'smoke',
        rotation: angle, spin: (random() - 0.5) * 10,
        aspect: 0.6 + random() * 0.5
      });
    }
    return;
  }

  if (airborne) {
    const count = ex.kind === 'interceptor' ? 8 : 12;
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (0.45 + random() * 1.15);
      const life = 0.75 + random() * 0.8;
      add({
        x: ex.x, y: ex.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - radius * 0.22,
        drag: 2.8, rise: -10, life, maxLife: life,
        startRadius: 2 + random() * 3, endRadius: 10 + random() * 10,
        startAlpha: 0.48,
        color: i % 2 ? 0x94a3b8 : 0xdbeafe,
        shape: 'smoke', aspect: 1.35 + random() * 0.65
      });
    }
    for (let i = 0; i < 26; i++) {
      const angle = random() * Math.PI * 2;
      const speed = radius * (1.1 + random() * 2.2);
      const life = 0.25 + random() * 0.5;
      add({
        x: ex.x, y: ex.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        drag: 4.8, rise: -4, life, maxLife: life,
        startRadius: 1 + random() * 2.2, endRadius: 0.15,
        startAlpha: 1,
        color: i % 3 ? 0x7dd3fc : 0xffffff,
        shape: 'spark', rotation: angle, spin: (random() - 0.5) * 16
      });
    }
    return;
  }

  const airstrike = ex.kind === 'airstrike';
  const missile = ex.kind === 'missile';
  const artillery = ex.kind === 'artillery';
  const smokeCount = Math.round((airstrike ? 42 : missile ? 32 : artillery ? 25 : 18) * (ex.sourceKind === 'person' ? 0.65 : 1));
  const smokeColors = [0x26343a, 0x3b4548, 0x57534e, 0x71665b, 0x8a7b6d];
  for (let i = 0; i < smokeCount; i++) {
    const plumeT = i / Math.max(1, smokeCount - 1);
    const angle = random() * Math.PI * 2;
    const radial = random() * radius * (airstrike ? 0.32 : 0.48);
    const life = (airstrike ? 2.25 : missile ? 1.8 : artillery ? 1.45 : 1.2) + random() * (airstrike ? 1.15 : 0.75);
    const puff = (8 + random() * 12) * scale;
    add({
      x: ex.x + Math.cos(angle) * radial + (airstrike ? (random() - 0.5) * radius * 0.5 : 0),
      y: ex.y + Math.sin(angle) * radial * 0.35 - (airstrike ? plumeT * radius * 1.15 : 0),
      vx: Math.cos(angle) * (airstrike ? 8 : 16) + (random() - 0.5) * 20,
      vy: -radius * (airstrike ? 0.2 + plumeT * 0.28 : artillery ? 0.1 : 0.16) - random() * 18,
      drag: 1.65, rise: -(airstrike ? 22 : missile ? 17 : 13), life, maxLife: life,
      startRadius: puff * 0.5,
      endRadius: puff * (airstrike ? 3.0 : missile ? 2.5 : artillery ? 2.0 : 1.7),
      startAlpha: 0.42 + random() * 0.18,
      color: smokeColors[Math.floor(random() * smokeColors.length)],
      shape: artillery ? 'dust' : 'smoke',
      aspect: 1.1 + random() * 1.0
    });
  }

  const debrisCount = artillery ? 30 : airstrike ? 24 : missile ? 20 : 16;
  const debrisColors = artillery || ex.kind === 'shell'
    ? [0x5b4a3e, 0x736052, 0x302b28]
    : [0x292a29, 0x47413b, 0x9a4b22];
  for (let i = 0; i < debrisCount; i++) {
    const angle = random() * Math.PI * 2;
    const speed = radius * (0.75 + random() * 2.1);
    const life = 0.42 + random() * 0.86;
    add({
      x: ex.x, y: ex.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.55 - radius * (0.3 + random() * 0.55),
      drag: 2.3, rise: 0, life, maxLife: life,
      startRadius: 1.5 + random() * 3.6, endRadius: 0.25,
      startAlpha: 0.88,
      color: debrisColors[Math.floor(random() * debrisColors.length)],
      shape: 'debris', rotation: angle, spin: (random() - 0.5) * 16,
      aspect: 1.8 + random() * 2.7
    });
  }

  const emberCount = airstrike || missile ? 34 : artillery ? 24 : 18;
  for (let i = 0; i < emberCount; i++) {
    const angle = random() * Math.PI * 2;
    const speed = radius * (1.0 + random() * 2.3);
    const life = 0.32 + random() * 0.62;
    add({
      x: ex.x, y: ex.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - radius * 0.32,
      drag: 4.4, rise: -8, life, maxLife: life,
      startRadius: 1.2 + random() * 2.2, endRadius: 0.1,
      startAlpha: 0.96,
      color: i % 4 === 0 ? 0xffffff : i % 3 === 0 ? 0xfef08a : i % 2 ? 0xf97316 : 0xfb923c,
      shape: 'spark', rotation: angle, spin: (random() - 0.5) * 12
    });
  }
}

export interface CombatFxInput {
  engine: StudioEngine;
  alpha: number;
  timeSec: number;
  safeDt: number;
  isPlaying: boolean;
  hideUIHelpers?: boolean;
  strikeModeConfig?: StrikeModeConfig | null;
  viewportW?: number;
  viewportH?: number;
  fxParticles: FxParticle[];
  seenMuzzleFlashes: WeakSet<MuzzleFlashState>;
  seenProjectiles: WeakSet<ProjectileState>;
  seenExplosions: WeakSet<ExplosionState>;
  groundGlowGraphics: Graphics;
  projectileGraphics: Graphics;
  explosionGraphics: Graphics;
  fxParticleGraphics: Graphics;
  screenFlashGraphics?: Graphics;
}

export function renderCombatFx(input: CombatFxInput): { groundLightsCount: number; shockwavesCount: number } {
  const {
    engine,
    alpha,
    timeSec,
    safeDt,
    isPlaying,
    hideUIHelpers,
    strikeModeConfig,
    viewportW,
    viewportH,
    fxParticles,
    seenMuzzleFlashes,
    seenProjectiles,
    seenExplosions,
    groundGlowGraphics,
    projectileGraphics,
    explosionGraphics,
    fxParticleGraphics,
    screenFlashGraphics
  } = input;

  groundGlowGraphics.clear();
  projectileGraphics.clear();
  if (screenFlashGraphics) {
    screenFlashGraphics.clear();
  }

  let groundLightsCount = 0;
  let shockwavesCount = 0;
  let maxScreenFlashAlpha = 0;
  let screenFlashColor = 0xfef08a;

  // إضاءة أرضية خفيفة تحت الوحدة المسلّحة بقدرة الهجوم
  if (strikeModeConfig && !hideUIHelpers) {
    const attacker = engine.entities.get(strikeModeConfig.entityId);
    if (attacker) {
      const ax = lerp(attacker.prevX, attacker.x, alpha);
      const ay = lerp(attacker.prevY, attacker.y, alpha);
      const col = parseHexColorToNumber(strikeModeConfig.accentColor, 0x38bdf8);
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
      const r = Math.max(22, attacker.radius * 1.45);
      groundGlowGraphics
        .circle(ax, ay, r * 1.35)
        .fill({ color: col, alpha: 0.08 + pulse * 0.07 })
        .circle(ax, ay, r * 0.78)
        .fill({ color: col, alpha: 0.14 + pulse * 0.1 });
    }
  }

  // إضاءة أرضية للطائرات المنقضة (Kamikaze dive glow)
  for (const ent of engine.entities.values()) {
    if (ent.kind === 'air' && (ent.diveProgress ?? 0) > 0.1) {
      const ex = lerp(ent.prevX, ent.x, alpha);
      const ey = lerp(ent.prevY, ent.y, alpha);
      const dp = ent.diveProgress ?? 0;
      const flicker = 0.88 + 0.12 * Math.sin(timeSec * 33);
      groundGlowGraphics
        .ellipse(ex, ey, 26 * (1 + dp * 0.35), 18 * (1 + dp * 0.35))
        .fill({ color: 0xea580c, alpha: 0.14 * dp * flicker })
        .ellipse(ex, ey, 13, 9)
        .fill({ color: 0xfef08a, alpha: 0.22 * dp * flicker });
      groundLightsCount++;
    }
  }

  const spawnFxParticle = (item: FxParticle) => {
    if (fxParticles.length < 640) {
      fxParticles.push(item);
    }
  };

  // فلاش الفوهات اللحظي + دخان الإطلاق + طرد المظاريف النحاسية + بخار المقلاع
  for (const mf of engine.muzzleFlashes) {
    if (!seenMuzzleFlashes.has(mf)) {
      seenMuzzleFlashes.add(mf);
      const isCatapult = mf.kind === 'catapult';
      const isHeavyGuntruck =
        mf.actorId === 'technical_pickup' ||
        mf.actorId === 'cram_phalanx' ||
        mf.actorId === 'oshkosh_jltv';
      const puffCount = isCatapult ? 8 : isHeavyGuntruck ? 6 : mf.kind === 'bullet' ? 3 : 8;
      for (let i = 0; i < puffCount; i++) {
        const spread = (Math.random() - 0.5) * (mf.kind === 'bullet' && !isHeavyGuntruck ? 0.55 : 0.95);
        const ang = mf.angle + spread;
        const spd = (isCatapult ? 34 : isHeavyGuntruck ? 42 : mf.kind === 'bullet' ? 28 : 44) * (0.5 + Math.random() * 0.9);
        spawnFxParticle({
          x: mf.x,
          y: mf.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: isCatapult ? 2.6 : 3.4,
          rise: isCatapult ? -14 : -10,
          life: mf.kind === 'bullet' && !isHeavyGuntruck ? 0.42 : 0.9 + Math.random() * 0.45,
          maxLife: mf.kind === 'bullet' && !isHeavyGuntruck ? 0.42 : 1.35,
          startRadius: isCatapult ? 3.8 : isHeavyGuntruck ? 4.5 : mf.kind === 'bullet' ? 2.2 : 4.5,
          endRadius: isCatapult ? 14 : isHeavyGuntruck ? 15 : mf.kind === 'bullet' ? 6 : 16,
          startAlpha: isCatapult ? 0.62 : isHeavyGuntruck ? 0.65 : mf.kind === 'bullet' ? 0.45 : 0.65,
          color: isCatapult
            ? i % 2 === 0
              ? 0xf8fafc
              : 0xe0f2fe
            : isHeavyGuntruck
              ? i % 3 === 0
                ? 0x475569
                : i % 2 === 0
                  ? 0x334155
                  : 0x1e293b
              : i % 3 === 0
                ? 0x94a3b8
                : 0x475569,
          shape: 'smoke'
        });
      }

      if (mf.kind === 'bullet') {
        for (let i = 0; i < 2; i++) {
          const ejAng = mf.angle + Math.PI * 0.68 + (Math.random() - 0.5) * 0.45;
          const ejSpd = (isHeavyGuntruck ? 56 : 44) + Math.random() * 24;
          spawnFxParticle({
            x: mf.x - Math.cos(mf.angle) * 6,
            y: mf.y - Math.sin(mf.angle) * 6,
            vx: Math.cos(ejAng) * ejSpd,
            vy: Math.sin(ejAng) * ejSpd - 16,
            drag: 3.5,
            rise: 18,
            life: 0.46 + Math.random() * 0.22,
            maxLife: 0.68,
            startRadius: isHeavyGuntruck ? 2.1 : 1.7,
            endRadius: isHeavyGuntruck ? 1.8 : 1.4,
            startAlpha: 0.95,
            color: i === 0 ? 0xd99b26 : 0xfbbf24,
            shape: 'casing',
            rotation: ejAng,
            spin: 18 * (i === 0 ? 1 : -1),
            aspect: 2.2
          });
        }
      }

      const sparkN = isCatapult ? 4 : mf.kind === 'bullet' ? 4 : 7;
      for (let i = 0; i < sparkN; i++) {
        const ang = mf.angle + (Math.random() - 0.5) * 0.65;
        const spd = (mf.kind === 'bullet' ? 95 : 130) * (0.6 + Math.random() * 0.7);
        spawnFxParticle({
          x: mf.x,
          y: mf.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 5.5,
          rise: 0,
          life: 0.24 + Math.random() * 0.14,
          maxLife: 0.38,
          startRadius: 2.2,
          endRadius: 0.4,
          startAlpha: 0.95,
          color: isCatapult || mf.color === 0x38bdf8 ? 0x7dd3fc : 0xfef08a,
          shape: 'spark',
          rotation: ang
        });
      }
    }

    const mfProg = Math.max(0, Math.min(1, lerp(mf.prevProgress, mf.progress, alpha)));
    const fAlpha = Math.max(0, 1 - mfProg);
    const cos = Math.cos(mf.angle);
    const sin = Math.sin(mf.angle);
    const px = -sin;
    const py = cos;

    // إضاءة أرضية ناتجة عن وميض الفوهة أو بخار المقلاع
    if (fAlpha > 0.04) {
      const glowR = mf.kind === 'cannon' || mf.kind === 'artillery' ? 28 : mf.kind === 'catapult' ? 22 : 16;
      const glowCol = mf.kind === 'catapult' ? 0x38bdf8 : mf.color;
      groundGlowGraphics
        .circle(mf.x + cos * 6, mf.y + sin * 6, glowR)
        .fill({ color: glowCol, alpha: fAlpha * 0.18 })
        .circle(mf.x + cos * 4, mf.y + sin * 4, glowR * 0.48)
        .fill({ color: mf.kind === 'catapult' ? 0xe0f2fe : 0xfef08a, alpha: fAlpha * 0.26 });
    }

    if (mf.kind === 'catapult') {
      const steamLen = 22 * (1 - mfProg * 0.3);
      projectileGraphics
        .ellipse(mf.x + cos * steamLen * 0.4, mf.y + sin * steamLen * 0.4, steamLen * 0.5, 5.2 * (1 + mfProg * 0.5))
        .fill({ color: 0xe0f2fe, alpha: fAlpha * 0.45 })
        .moveTo(mf.x - cos * 4, mf.y - sin * 4)
        .lineTo(mf.x + cos * steamLen, mf.y + sin * steamLen)
        .stroke({ width: 3.2 * (1 - mfProg * 0.4), color: 0xf8fafc, alpha: fAlpha * 0.85 });
      continue;
    }

    const len = (mf.kind === 'cannon' || mf.kind === 'artillery' ? 24 : mf.actorId === 'technical_pickup' ? 18 : 14) * (1 - mfProg * 0.3);
    const w = mf.kind === 'bullet' ? (mf.actorId === 'technical_pickup' ? 4.0 : 3.2) : 6.4;
    projectileGraphics
      .circle(mf.x + cos * 5, mf.y + sin * 5, len * 0.72)
      .fill({ color: mf.color, alpha: fAlpha * 0.34 })
      .poly([
        mf.x + px * w,
        mf.y + py * w,
        mf.x + cos * len,
        mf.y + sin * len,
        mf.x - px * w,
        mf.y - py * w
      ])
      .fill({ color: mf.color, alpha: fAlpha * 0.94 })
      .poly([
        mf.x - px * (w * 1.45),
        mf.y - py * (w * 1.45),
        mf.x + cos * (len * 0.38),
        mf.y + sin * (len * 0.38),
        mf.x + px * (w * 1.45),
        mf.y + py * (w * 1.45),
        mf.x - cos * (len * 0.2),
        mf.y - sin * (len * 0.2)
      ])
      .fill({ color: 0xfef08a, alpha: fAlpha * 0.78 })
      .circle(mf.x + cos * 3.5, mf.y + sin * 3.5, w * 0.92)
      .fill({ color: 0xffffff, alpha: fAlpha });
  }

  for (const p of engine.projectiles) {
    if (p.delaySec && p.delaySec > 0) continue;
    const pProg = Math.max(0, Math.min(1, lerp(p.prevProgress, p.progress, alpha)));
    const gx = lerp(p.prevX, p.x, alpha);
    const gy = lerp(p.prevY, p.y, alpha);
    const smoothAlt = lerp(p.prevAltitude, p.altitude, alpha);
    const arcLift = smoothAlt * 48;
    const vy = gy - arcLift;

    // أضواء واقعية تشع على الأرض أو سطح الماء أسفل الصاروخ والطائرات المقتربة أثناء الطيران
    const groundLight = computeGroundLightProfile(p, timeSec, alpha);
    if (groundLight.visible) {
      groundLightsCount++;
      for (const layer of groundLight.layers) {
        fillRotatedEllipse(
          groundGlowGraphics,
          groundLight.x,
          groundLight.y,
          layer.rx,
          layer.ry,
          groundLight.headingRad,
          layer.color,
          layer.alpha
        );
      }
      if (groundLight.beamAlpha > 0.01 && arcLift > 3) {
        const cosH = Math.cos(groundLight.headingRad);
        const sinH = Math.sin(groundLight.headingRad);
        const pxH = -sinH;
        const pyH = cosH;
        const srcX = gx - cosH * 8;
        const srcY = vy - sinH * 8;
        const topHalfW = 2.4;
        const botHalfW = groundLight.beamWidth;
        projectileGraphics
          .poly([
            srcX + pxH * topHalfW,
            srcY + pyH * topHalfW,
            groundLight.x + pxH * botHalfW,
            groundLight.y + pyH * botHalfW,
            groundLight.x - pxH * botHalfW,
            groundLight.y - pyH * botHalfW,
            srcX - pxH * topHalfW,
            srcY - pyH * topHalfW
          ])
          .fill({ color: groundLight.beamColor, alpha: groundLight.beamAlpha });
      }
    }

    if (!seenProjectiles.has(p)) {
      seenProjectiles.add(p);
      if (p.mode === 'missile' || p.mode === 'artillery' || p.mode === 'interceptor') {
        const isInt = p.mode === 'interceptor';
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 22 + Math.random() * 30;
          spawnFxParticle({
            x: p.startX,
            y: p.startY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            drag: 2.6,
            rise: -14,
            life: 1.1 + Math.random() * 0.5,
            maxLife: 1.6,
            startRadius: 4.5,
            endRadius: 15,
            startAlpha: 0.65,
            color: isInt ? 0xe0f2fe : i % 2 === 0 ? 0x64748b : 0x94a3b8
          });
        }
      } else if (p.mode === 'torpedo') {
        for (let i = 0; i < 6; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 12 + Math.random() * 18;
          spawnFxParticle({
            x: p.startX,
            y: p.startY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            drag: 3.0,
            rise: 0,
            life: 0.8 + Math.random() * 0.3,
            maxLife: 1.1,
            startRadius: 2.5,
            endRadius: 8,
            startAlpha: 0.6,
            color: 0xe0f2fe
          });
        }
      }
    }

    if (
      isPlaying &&
      (p.mode === 'missile' || p.mode === 'artillery' || p.mode === 'interceptor') &&
      Math.random() < frameRateIndependentEase(38, safeDt)
    ) {
      const isInt = p.mode === 'interceptor';
      spawnFxParticle({
        x: gx + (Math.random() - 0.5) * 2.5,
        y: vy + (Math.random() - 0.5) * 2.5,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        drag: 2.2,
        rise: -11,
        life: p.mode === 'missile' ? 1.35 : 0.9,
        maxLife: p.mode === 'missile' ? 1.35 : 0.9,
        startRadius: p.mode === 'missile' ? 3.8 : 2.6,
        endRadius: p.mode === 'missile' ? 12 : 8,
        startAlpha: 0.52,
        color: isInt ? 0xe0f2fe : Math.random() < 0.3 ? 0xfdba74 : 0x94a3b8
      });
    }

    if (p.mode !== 'bullet') {
      const targetPulse = 0.65 + 0.35 * Math.sin(timeSec * 14);
      const tr = Math.max(9, p.radius * 0.32) * (1 - pProg * 0.4);
      projectileGraphics
        .circle(p.targetX, p.targetY, tr)
        .stroke({ width: 1.4, color: p.color, alpha: 0.6 * targetPulse })
        .moveTo(p.targetX - tr - 3, p.targetY)
        .lineTo(p.targetX - tr + 4, p.targetY)
        .moveTo(p.targetX + tr - 4, p.targetY)
        .lineTo(p.targetX + tr + 3, p.targetY)
        .stroke({ width: 1.4, color: p.color, alpha: 0.7 * targetPulse });
    }

    if (p.mode === 'missile' || p.mode === 'artillery' || p.mode === 'interceptor') {
      const arcPeak = p.mode === 'missile' ? 1.65 : p.mode === 'artillery' ? 0.95 : 0.55;
      const steps = p.mode === 'missile' ? 10 : p.mode === 'artillery' ? 7 : 6;
      for (let s = 1; s <= steps; s++) {
        const bt = Math.max(0, pProg - s * 0.028);
        const bx = p.startX + (p.targetX - p.startX) * bt;
        const bAlt = Math.sin(bt * Math.PI) * arcPeak * 48;
        const by = p.startY + (p.targetY - p.startY) * bt - bAlt;
        const trailCol =
          p.mode === 'interceptor'
            ? s <= 2
              ? 0x38bdf8
              : 0xe0f2fe
            : s <= 2
              ? 0xfbbf24
              : 0xcbd5e1;
        projectileGraphics
          .circle(bx, by, Math.max(1.2, (p.mode === 'missile' ? 4.2 : 3.0) - s * 0.32))
          .fill({ color: trailCol, alpha: Math.max(0.12, 0.72 - s * 0.07) });
      }

      const nextT = Math.min(1, pProg + 0.02);
      const nx = p.startX + (p.targetX - p.startX) * nextT;
      const ny = p.startY + (p.targetY - p.startY) * nextT - Math.sin(nextT * Math.PI) * arcPeak * 48;
      const mAng = Math.atan2(ny - vy, nx - gx);
      const cos = Math.cos(mAng);
      const sin = Math.sin(mAng);
      const px = -sin;
      const py = cos;

      if (p.mode === 'artillery') {
        projectileGraphics
          .ellipse(gx, gy, 3.5, 2)
          .fill({ color: 0x000000, alpha: 0.25 })
          .poly([
            gx - cos * 6 + px * 2,
            vy - sin * 6 + py * 2,
            gx + cos * 7,
            vy + sin * 7,
            gx - cos * 6 - px * 2,
            vy - sin * 6 - py * 2
          ])
          .fill({ color: 0xf97316 })
          .circle(gx - cos * 6, vy - sin * 6, 2.4)
          .fill({ color: 0xfef08a });
      } else {
        const isInt = p.mode === 'interceptor';
        const lenScale = isInt ? 0.72 : 1;
        projectileGraphics
          .ellipse(gx, gy, 8 * lenScale, 2.2)
          .fill({ color: 0x000000, alpha: 0.25 });

        projectileGraphics
          .circle(gx - cos * 11 * lenScale, vy - sin * 11 * lenScale, 6.5 * lenScale)
          .fill({ color: isInt ? 0x38bdf8 : 0xf97316, alpha: 0.34 })
          .poly([
            gx - cos * 9 * lenScale + px * 2,
            vy - sin * 9 * lenScale + py * 2,
            gx - cos * 18 * lenScale,
            vy - sin * 18 * lenScale,
            gx - cos * 9 * lenScale - px * 2,
            vy - sin * 9 * lenScale - py * 2
          ])
          .fill({ color: isInt ? 0x38bdf8 : 0xf97316, alpha: 0.94 })
          .circle(gx - cos * 10 * lenScale, vy - sin * 10 * lenScale, 2.2)
          .fill({ color: 0xfef08a, alpha: 0.98 });

        projectileGraphics
          .poly([
            gx - cos * 9 * lenScale + px * 2.1,
            vy - sin * 9 * lenScale + py * 2.1,
            gx + cos * 6 * lenScale + px * 2.1,
            vy + sin * 6 * lenScale + py * 2.1,
            gx + cos * 12 * lenScale,
            vy + sin * 12 * lenScale,
            gx + cos * 6 * lenScale - px * 2.1,
            vy + sin * 6 * lenScale - py * 2.1,
            gx - cos * 9 * lenScale - px * 2.1,
            vy - sin * 9 * lenScale - py * 2.1
          ])
          .fill({ color: isInt ? 0xe0f2fe : 0xf1f5f9 })
          .stroke({ width: 0.8, color: 0x334155 })
          .poly([
            gx + cos * 5 * lenScale + px * 2.1,
            vy + sin * 5 * lenScale + py * 2.1,
            gx + cos * 12 * lenScale,
            vy + sin * 12 * lenScale,
            gx + cos * 5 * lenScale - px * 2.1,
            vy + sin * 5 * lenScale - py * 2.1
          ])
          .fill({ color: isInt ? 0x0284c7 : 0xdc2626 });
      }
    } else if (p.mode === 'shell') {
      const sAng = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      const cos = Math.cos(sAng);
      const sin = Math.sin(sAng);
      const px = -sin;
      const py = cos;
      projectileGraphics
        .moveTo(gx - cos * 28, vy - sin * 28)
        .lineTo(gx, vy)
        .stroke({ width: 3.0, color: 0xf97316, alpha: 0.7 })
        .moveTo(gx - cos * 15, vy - sin * 15)
        .lineTo(gx, vy)
        .stroke({ width: 1.9, color: 0xfef08a, alpha: 0.96 })
        .poly([
          gx - cos * 4 + px * 1.9,
          vy - sin * 4 + py * 1.9,
          gx + cos * 7.5,
          vy + sin * 7.5,
          gx - cos * 4 - px * 1.9,
          vy - sin * 4 - py * 1.9
        ])
        .fill({ color: 0xffffff });
    } else if (p.mode === 'bullet') {
      const bAng = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      const cos = Math.cos(bAng);
      const sin = Math.sin(bAng);
      projectileGraphics
        .moveTo(gx - cos * 18, vy - sin * 18)
        .lineTo(gx, vy)
        .stroke({ width: 1.8, color: 0xfacc15, alpha: 0.9 })
        .circle(gx, vy, 1.8)
        .fill({ color: 0xffffff });
    } else if (p.mode === 'torpedo') {
      const tAng = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      const cos = Math.cos(tAng);
      const sin = Math.sin(tAng);
      const px = -sin;
      const py = cos;
      for (let s = 1; s <= 7; s++) {
        const bt = Math.max(0, pProg - s * 0.032);
        const bx = p.startX + (p.targetX - p.startX) * bt;
        const by = p.startY + (p.targetY - p.startY) * bt;
        projectileGraphics
          .circle(bx, by, 1.4 + s * 0.35)
          .fill({ color: 0xe0f2fe, alpha: Math.max(0.1, 0.55 - s * 0.07) });
      }
      projectileGraphics
        .poly([
          gx - cos * 6 + px * 1.6,
          gy - sin * 6 + py * 1.6,
          gx + cos * 8,
          gy + sin * 8,
          gx - cos * 6 - px * 1.6,
          gy - sin * 6 - py * 1.6
        ])
        .fill({ color: 0x22d3ee })
        .stroke({ width: 0.8, color: 0x0f172a });
    } else if (p.actorId === 'nimitz_carrier') {
      const nextT = Math.min(1, pProg + 0.025);
      const nx = p.startX + (p.targetX - p.startX) * nextT;
      const ny = p.startY + (p.targetY - p.startY) * nextT - Math.sin(nextT * Math.PI) * 1.25 * 48;
      const fAng = Math.atan2(ny - vy, nx - gx);
      const cos = Math.cos(fAng);
      const sin = Math.sin(fAng);
      const px = -sin;
      const py = cos;

      projectileGraphics.ellipse(gx, gy, 7.5, 3.2).fill({ color: 0x000000, alpha: 0.28 });

      // Twin afterburner exhaust plumes
      projectileGraphics
        .poly([
          gx - cos * 9 + px * 1.5,
          vy - sin * 9 + py * 1.5,
          gx - cos * 18,
          vy - sin * 18,
          gx - cos * 9 - px * 1.5,
          vy - sin * 9 - py * 1.5
        ])
        .fill({ color: 0xf97316, alpha: 0.9 })
        .circle(gx - cos * 9.5, vy - sin * 9.5, 2.0)
        .fill({ color: 0xfef08a, alpha: 0.96 });

      // F/A-18 swept main wings & tailplanes
      projectileGraphics
        .poly([
          gx + cos * 1 + px * 2.2,
          vy + sin * 1 + py * 2.2,
          gx - cos * 5.5 + px * 11,
          vy - sin * 5.5 + py * 11,
          gx - cos * 8 + px * 10.5,
          vy - sin * 8 + py * 10.5,
          gx - cos * 6.5 - px * 0,
          vy - sin * 6.5 - py * 0,
          gx - cos * 8 - px * 10.5,
          vy - sin * 8 - py * 10.5,
          gx - cos * 5.5 - px * 11,
          vy - sin * 5.5 - py * 11,
          gx + cos * 1 - px * 2.2,
          vy + sin * 1 - py * 2.2
        ])
        .fill({ color: 0x64748b })
        .stroke({ width: 0.9, color: 0xcbd5e1 });

      // Twin canted vertical stabilizers
      projectileGraphics
        .poly([
          gx - cos * 6 + px * 3.8,
          vy - sin * 6 + py * 3.8,
          gx - cos * 10 + px * 5.4,
          vy - sin * 10 + py * 5.4,
          gx - cos * 9 + px * 1.8,
          vy - sin * 9 + py * 1.8
        ])
        .fill({ color: 0x475569 })
        .poly([
          gx - cos * 6 - px * 3.8,
          vy - sin * 6 - py * 3.8,
          gx - cos * 10 - px * 5.4,
          vy - sin * 10 - py * 5.4,
          gx - cos * 9 - px * 1.8,
          vy - sin * 9 - py * 1.8
        ])
        .fill({ color: 0x475569 });

      // Fuselage + canopy
      projectileGraphics
        .poly([
          gx - cos * 9.5 + px * 1.7,
          vy - sin * 9.5 + py * 1.7,
          gx + cos * 5.5 + px * 1.5,
          vy + sin * 5.5 + py * 1.5,
          gx + cos * 11.5,
          vy + sin * 11.5,
          gx + cos * 5.5 - px * 1.5,
          vy + sin * 5.5 - py * 1.5,
          gx - cos * 9.5 - px * 1.7,
          vy - sin * 9.5 - py * 1.7
        ])
        .fill({ color: 0x94a3b8 })
        .stroke({ width: 0.8, color: 0xf8fafc })
        .ellipse(gx + cos * 3.8, vy + sin * 3.8, 2.8, 1.1)
        .fill({ color: 0x0f172a });
    } else {
      const dropDx = p.targetX - p.startX;
      const dropDy = p.targetY - p.startY + 55;
      const bAng = Math.atan2(dropDy, dropDx);
      const cos = Math.cos(bAng);
      const sin = Math.sin(bAng);
      const px = -sin;
      const py = cos;

      projectileGraphics.ellipse(gx, gy, 4, 2).fill({ color: 0x000000, alpha: 0.28 });
      projectileGraphics
        .poly([
          gx - cos * 6 + px * 3.5,
          vy - sin * 6 + py * 3.5,
          gx - cos * 2 + px * 1.6,
          vy - sin * 2 + py * 1.6,
          gx - cos * 2 - px * 1.6,
          vy - sin * 2 - py * 1.6,
          gx - cos * 6 - px * 3.5,
          vy - sin * 6 - py * 3.5
        ])
        .fill({ color: 0x475569 });
      projectileGraphics
        .poly([
          gx - cos * 4 + px * 1.8,
          vy - sin * 4 + py * 1.8,
          gx + cos * 3 + px * 1.8,
          vy + sin * 3 + py * 1.8,
          gx + cos * 6.5,
          vy + sin * 6.5,
          gx + cos * 3 - px * 1.8,
          vy + sin * 3 - py * 1.8,
          gx - cos * 4 - px * 1.8,
          vy - sin * 4 - py * 1.8
        ])
        .fill({ color: 0x334155 })
        .stroke({ width: 0.9, color: 0x94a3b8 });
      projectileGraphics
        .moveTo(gx + cos * 1.5 + px * 1.8, vy + sin * 1.5 + py * 1.8)
        .lineTo(gx + cos * 1.5 - px * 1.8, vy + sin * 1.5 - py * 1.8)
        .stroke({ width: 1.5, color: 0xfbbf24 });
    }
  }

  // الانفجارات السينمائية متعددة الطبقات والمرتبطة ببصمات الانفجار
  explosionGraphics.clear();
  for (const ex of engine.explosions) {
    if (!seenExplosions.has(ex)) {
      seenExplosions.add(ex);
      spawnImpactParticles(ex, spawnFxParticle);
    }

    const p = clamp01(lerp(ex.prevProgress, ex.progress, alpha));
    const seed = ex.id.split('').reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const profile = getExplosionProfile(ex.explosionProfileId);
    const platformScale = ex.sourceKind === 'air' ? 1.18 : ex.sourceKind === 'ship' ? 1.08 : ex.sourceKind === 'vehicle' ? 1.04 : ex.sourceKind === 'person' ? 0.72 : 1;
    const size = Math.max(7, (profile?.baseRadius ?? ex.maxRadius) * Math.max(0.65, Math.min(1.5, ex.sourceScale ?? 1)) * platformScale);
    const expansion = 1 - Math.pow(1 - p, 2.6);
    const isWater = ex.surface === 'water' || ex.kind === 'torpedo';
    const isAir = ex.surface === 'air' || ex.kind === 'interceptor';

    // إضاءة الانفجار وأثر الاحتراق الأرضي أسفل كل انفجار
    const exGlow = computeExplosionGroundGlow(ex, size, p);
    if (exGlow.visible) {
      if (exGlow.scorchAlpha > 0.01) {
        groundGlowGraphics
          .ellipse(ex.x, ex.y + 1, size * 0.72, size * 0.44)
          .fill({ color: 0x0f172a, alpha: exGlow.scorchAlpha });
      }
      if (exGlow.outerAlpha > 0.008) {
        groundGlowGraphics
          .ellipse(ex.x, ex.y, exGlow.outerRadius, exGlow.outerRadius * 0.7)
          .fill({ color: exGlow.outerColor, alpha: exGlow.outerAlpha });
      }
      if (exGlow.emberAlpha > 0.008) {
        groundGlowGraphics
          .ellipse(ex.x, ex.y, exGlow.outerRadius * 0.72, exGlow.outerRadius * 0.5)
          .fill({ color: exGlow.emberColor, alpha: exGlow.emberAlpha });
      }
      if (exGlow.innerAlpha > 0.008) {
        groundGlowGraphics
          .ellipse(ex.x, ex.y, exGlow.innerRadius, exGlow.innerRadius * 0.72)
          .fill({ color: exGlow.innerColor, alpha: exGlow.innerAlpha });
      }
    }

    // موجة صدمة دائرية سريعة التوسع والتلاشي عند موقع الانفجار
    const shockwave = computeExplosionShockwave(ex, size, p);
    if (shockwave.visible) {
      shockwavesCount++;
      if (shockwave.bandAlpha > 0.008) {
        explosionGraphics
          .circle(ex.x, ex.y, shockwave.bandRadius)
          .stroke({
            width: shockwave.bandStrokeWidth,
            color: shockwave.bandColor,
            alpha: shockwave.bandAlpha
          });
      }
      if (shockwave.leadAlpha > 0.01) {
        explosionGraphics
          .circle(ex.x, ex.y, shockwave.leadRadius)
          .stroke({
            width: shockwave.leadStrokeWidth,
            color: shockwave.leadColor,
            alpha: shockwave.leadAlpha
          });
      }
      if (shockwave.secondaryAlpha > 0.01) {
        explosionGraphics
          .circle(ex.x, ex.y, shockwave.secondaryRadius)
          .stroke({
            width: shockwave.secondaryStrokeWidth,
            color: shockwave.secondaryColor,
            alpha: shockwave.secondaryAlpha
          });
      }
    }

    if (
      p < 0.22 &&
      (ex.kind === 'airstrike' ||
        ex.kind === 'missile' ||
        profile?.id === 'vulcan_he_frag' ||
        profile?.id === 'carrier_water_detonation')
    ) {
      const bloom = Math.exp(-p * 14) * (ex.kind === 'airstrike' ? 0.075 : 0.052);
      if (bloom > maxScreenFlashAlpha) {
        maxScreenFlashAlpha = bloom;
        screenFlashColor = isWater ? 0x7dd3fc : 0xfef08a;
      }
    }

    if (profile?.id === 'ak762_impact') {
      const flash = Math.exp(-p * 16);
      const radius = size * (0.18 + expansion * 0.78);
      if (flash > 0.04) {
        explosionGraphics
          .circle(ex.x, ex.y, size * (0.14 + flash * 0.16))
          .fill({ color: 0xfef08a, alpha: flash * 0.88 })
          .circle(ex.x, ex.y, size * (0.06 + flash * 0.08))
          .fill({ color: 0xffffff, alpha: flash });
      }
      explosionGraphics
        .circle(ex.x, ex.y, radius)
        .stroke({ width: Math.max(0.7, size * 0.03) * (1 - p), color: 0xf59e0b, alpha: (1 - p) * 0.65 });
      for (let i = 0; i < profile.shrapnelRayCount; i++) {
        const ang = stableRandom(seed, i + 11) * Math.PI * 2;
        const len = size * (0.28 + stableRandom(seed, i + 23) * 0.65) * expansion;
        explosionGraphics
          .moveTo(ex.x + Math.cos(ang) * size * 0.08, ex.y + Math.sin(ang) * size * 0.08)
          .lineTo(ex.x + Math.cos(ang) * len, ex.y + Math.sin(ang) * len)
          .stroke({ width: 1.1 * (1 - p), color: 0xfde047, alpha: (1 - p) * 0.85 });
      }
      continue;
    }

    if (profile?.id === 'hmg127_ballistic_spray') {
      const flash = Math.exp(-p * 13);
      const shockRadius = size * (0.18 + expansion * 0.95);
      if (flash > 0.035) {
        explosionGraphics
          .circle(ex.x, ex.y, size * 0.24 * flash)
          .fill({ color: 0xea580c, alpha: flash * 0.65 })
          .circle(ex.x, ex.y, size * 0.12 * flash)
          .fill({ color: 0xfef3c7, alpha: flash * 0.95 });
      }
      explosionGraphics
        .circle(ex.x, ex.y, shockRadius)
        .stroke({ width: Math.max(1.0, size * 0.05) * (1 - p), color: 0xea580c, alpha: (1 - p) * 0.72 });
      for (let i = 0; i < profile.shrapnelRayCount; i++) {
        const ang = stableRandom(seed, i + 31) * Math.PI * 2;
        const len = size * (0.35 + stableRandom(seed, i + 43) * 0.72) * expansion;
        explosionGraphics
          .moveTo(ex.x + Math.cos(ang) * size * 0.1, ex.y + Math.sin(ang) * size * 0.1)
          .lineTo(ex.x + Math.cos(ang) * len, ex.y + Math.sin(ang) * len)
          .stroke({ width: 1.5 * (1 - p), color: i % 2 ? 0xfbbf24 : 0xea580c, alpha: (1 - p) * 0.88 });
      }
      continue;
    }

    if (profile?.id === 'carrier_water_detonation') {
      const flash = Math.exp(-p * 11);
      const ringRadius = size * (0.2 + expansion * 1.15);
      const waterFade = Math.pow(1 - p, 1.45);
      if (flash > 0.04) {
        explosionGraphics
          .circle(ex.x, ex.y, size * 0.26 * flash)
          .fill({ color: 0x38bdf8, alpha: flash * 0.52 })
          .circle(ex.x, ex.y, size * 0.13 * flash)
          .fill({ color: 0xf8fafc, alpha: flash * 0.96 });
      }
      if (isWater) {
        explosionGraphics
          .ellipse(ex.x, ex.y + size * 0.06, ringRadius * 1.24, ringRadius * 0.44)
          .stroke({ width: Math.max(1.3, size * 0.055 * (1 - p)), color: 0xe0f7ff, alpha: waterFade * 0.85 })
          .ellipse(ex.x, ex.y + size * 0.06, ringRadius * 0.88, ringRadius * 0.31)
          .stroke({ width: Math.max(1.0, size * 0.036 * (1 - p)), color: 0x7dd3fc, alpha: waterFade * 0.72 })
          .ellipse(ex.x, ex.y + size * 0.06, ringRadius * 0.54, ringRadius * 0.19)
          .stroke({ width: Math.max(0.8, size * 0.025 * (1 - p)), color: 0x38bdf8, alpha: waterFade * 0.65 });
        if (p < 0.32) {
          const column = size * (0.18 + expansion * 0.34);
          explosionGraphics
            .ellipse(ex.x, ex.y - column * 0.2, column * 0.65, column * 1.12)
            .fill({ color: 0x93e7ff, alpha: (1 - p / 0.32) * 0.34 })
            .ellipse(ex.x, ex.y - column * 0.52, column * 0.35, column * 0.72)
            .fill({ color: 0xf8fafc, alpha: (1 - p / 0.32) * 0.56 });
        }
      } else {
        for (let r = 0; r < 3; r++) {
          const mult = 1.08 - r * 0.24;
          explosionGraphics
            .circle(ex.x, ex.y, ringRadius * mult)
            .stroke({
              width: Math.max(0.9, size * 0.04 * (1 - p)),
              color: r === 0 ? 0xe0f2fe : r === 1 ? 0x7dd3fc : 0x38bdf8,
              alpha: waterFade * (0.8 - r * 0.15)
            });
        }
        for (let i = 0; i < profile.shrapnelRayCount; i++) {
          const ang = stableRandom(seed, i + 57) * Math.PI * 2;
          const len = size * (0.28 + stableRandom(seed, i + 67) * 0.62) * expansion;
          explosionGraphics
            .moveTo(ex.x + Math.cos(ang) * size * 0.08, ex.y + Math.sin(ang) * size * 0.08)
            .lineTo(ex.x + Math.cos(ang) * len, ex.y + Math.sin(ang) * len)
            .stroke({ width: 1.4 * (1 - p), color: i % 2 ? 0x7dd3fc : 0xf8fafc, alpha: (1 - p) * 0.85 });
        }
      }
      continue;
    }

    if (profile?.id === 'vulcan_he_frag') {
      const flash = Math.exp(-p * 10);
      const fireFade = clamp01(1 - Math.max(0, p - 0.16) / 0.52);
      const fireRadius = size * 0.66 * (0.2 + Math.min(1, p / 0.2) * 0.8);
      const shockBase = size * (0.2 + expansion * 1.18);
      const ringColors = [0xf97316, 0xfb923c, 0xfbbf24, 0xfef3c7];
      const ringMults = [1.14, 0.86, 0.58, 0.34];
      for (let r = 0; r < 4; r++) {
        explosionGraphics
          .circle(ex.x, ex.y, shockBase * ringMults[r])
          .stroke({
            width: Math.max(1.0, size * (0.045 - r * 0.007) * (1 - p)),
            color: ringColors[r],
            alpha: Math.pow(1 - p, 1.35) * (0.82 - r * 0.1)
          });
      }
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + stableRandom(seed, i + 17) * 0.14;
        const len = size * (0.35 + stableRandom(seed, i + 41) * 0.82) * expansion;
        explosionGraphics
          .moveTo(ex.x + Math.cos(ang) * size * 0.1, ex.y + Math.sin(ang) * size * 0.1)
          .lineTo(ex.x + Math.cos(ang) * len, ex.y + Math.sin(ang) * len)
          .stroke({
            width: 1.4 * (1 - p),
            color: i % 3 === 0 ? 0xffffff : i % 2 ? 0xfdba74 : 0xf97316,
            alpha: (1 - p) * 0.9
          });
      }
      if (flash > 0.035) {
        explosionGraphics
          .circle(ex.x, ex.y, size * 0.28 * flash)
          .fill({ color: 0xf97316, alpha: flash * 0.48 })
          .circle(ex.x, ex.y, size * 0.14 * flash)
          .fill({ color: 0xfef3c7, alpha: flash * 0.94 });
      }
      if (fireFade > 0.02) {
        for (let i = 0; i < 14; i++) {
          const ang = stableRandom(seed, i * 3 + 1) * Math.PI * 2;
          const off = fireRadius * (0.14 + stableRandom(seed, i * 3 + 2) * 0.52);
          const lRad = fireRadius * (0.18 + stableRandom(seed, i * 3 + 3) * 0.16);
          const lx = ex.x + Math.cos(ang) * off;
          const ly = ex.y + Math.sin(ang) * off * 0.82 - p * size * 0.08;
          explosionGraphics
            .circle(lx, ly, lRad * 1.38)
            .fill({ color: 0x292524, alpha: fireFade * 0.34 })
            .circle(lx, ly, lRad * 1.24)
            .fill({ color: 0x9a3412, alpha: fireFade * 0.52 })
            .circle(lx, ly, lRad)
            .fill({ color: i % 3 === 0 ? 0xfbbf24 : 0xf97316, alpha: fireFade * 0.84 });
        }
        explosionGraphics
          .circle(ex.x, ex.y - p * size * 0.04, fireRadius * 0.42)
          .fill({ color: 0xfef08a, alpha: fireFade * (0.62 + flash * 0.34) });
      }
      continue;
    }

    if (ex.kind === 'bullet') {
      const flash = Math.exp(-p * 18);
      const radius = size * (0.12 + expansion * 0.42);
      if (flash > 0.04) {
        explosionGraphics
          .circle(ex.x, ex.y, size * (0.08 + flash * 0.08))
          .fill({ color: 0xfff4c2, alpha: flash * 0.86 })
          .circle(ex.x, ex.y, size * (0.035 + flash * 0.035))
          .fill({ color: 0xffffff, alpha: flash });
      }
      explosionGraphics
        .circle(ex.x, ex.y, radius)
        .stroke({ width: Math.max(0.6, size * 0.018) * (1 - p), color: 0xffd66b, alpha: (1 - p) * 0.54 });
      continue;
    }

    if (isWater) {
      const ringRadius = size * (0.18 + expansion * 1.08);
      const waterFade = Math.pow(1 - p, 1.5);
      explosionGraphics
        .ellipse(ex.x, ex.y + size * 0.06, ringRadius * 1.22, ringRadius * 0.42)
        .stroke({ width: Math.max(1.2, size * 0.055 * (1 - p)), color: 0xe0f7ff, alpha: waterFade * 0.78 })
        .ellipse(ex.x, ex.y + size * 0.06, ringRadius * 0.78, ringRadius * 0.27)
        .stroke({ width: Math.max(0.8, size * 0.026 * (1 - p)), color: 0x38bdf8, alpha: waterFade * 0.62 });
      if (p < 0.28) {
        const column = size * (0.16 + expansion * 0.28);
        explosionGraphics
          .ellipse(ex.x, ex.y - column * 0.18, column * 0.64, column * 1.05)
          .fill({ color: 0x93e7ff, alpha: (1 - p / 0.28) * 0.28 })
          .ellipse(ex.x, ex.y - column * 0.46, column * 0.34, column * 0.68)
          .fill({ color: 0xf2fbff, alpha: (1 - p / 0.28) * 0.48 });
      }
      continue;
    }

    if (isAir) {
      const flash = Math.exp(-p * 12);
      const ringRadius = size * (0.15 + expansion * 1.02);
      explosionGraphics
        .circle(ex.x, ex.y, ringRadius)
        .stroke({ width: Math.max(1, size * 0.045 * (1 - p)), color: 0x7dd3fc, alpha: (1 - p) * 0.72 })
        .circle(ex.x, ex.y, ringRadius * 0.72)
        .stroke({ width: 1.1 * (1 - p), color: 0xe0f2fe, alpha: (1 - p) * 0.5 });
      if (flash > 0.04) {
        explosionGraphics.circle(ex.x, ex.y, size * 0.15 * flash).fill({ color: 0xf0f9ff, alpha: flash * 0.78 });
      }
      for (let i = 0; i < 7; i++) {
        const angle = stableRandom(seed, i + 71) * Math.PI * 2;
        const length = size * (0.18 + stableRandom(seed, i + 81) * 0.36) * (1 - p);
        explosionGraphics
          .moveTo(ex.x + Math.cos(angle) * size * 0.06, ex.y + Math.sin(angle) * size * 0.06)
          .lineTo(ex.x + Math.cos(angle) * length, ex.y + Math.sin(angle) * length)
          .stroke({ width: 1.5 * (1 - p), color: i % 2 ? 0x38bdf8 : 0xdbeafe, alpha: (1 - p) * 0.85 });
      }
      continue;
    }

    const airstrike = ex.kind === 'airstrike';
    const missile = ex.kind === 'missile';
    const artillery = ex.kind === 'artillery';
    const fireFade = clamp01(1 - Math.max(0, p - 0.18) / (airstrike || missile ? 0.52 : 0.36));
    const fireRadius = size * (airstrike ? 0.78 : missile ? 0.62 : artillery ? 0.44 : 0.38) * (0.18 + Math.min(1, p / 0.22) * 0.82);
    const flash = Math.exp(-p * 11);
    const shockRadius = size * (0.18 + expansion * 1.06);
    const shockAlpha = Math.pow(1 - p, 1.45);

    explosionGraphics
      .circle(ex.x, ex.y, shockRadius * 1.14)
      .stroke({ width: Math.max(0.7, size * 0.018 * (1 - p)), color: 0xffffff, alpha: shockAlpha * 0.28 })
      .circle(ex.x, ex.y, shockRadius)
      .stroke({ width: Math.max(1, size * (airstrike ? 0.045 : 0.032) * (1 - p)), color: 0xffd8a1, alpha: shockAlpha * 0.68 });
    if (flash > 0.035) {
      explosionGraphics
        .circle(ex.x, ex.y, size * (airstrike ? 0.25 : 0.16) * flash)
        .fill({ color: 0xffa33b, alpha: flash * 0.42 })
        .circle(ex.x, ex.y, size * (airstrike ? 0.12 : 0.085) * flash)
        .fill({ color: 0xfff6d4, alpha: flash * 0.92 });
    }

    if (fireFade > 0.02) {
      const lobes = airstrike || missile ? 14 : 10;
      for (let i = 0; i < lobes; i++) {
        const angle = stableRandom(seed, i * 3 + 1) * Math.PI * 2;
        const offset = fireRadius * (0.15 + stableRandom(seed, i * 3 + 2) * 0.53);
        const lobeRadius = fireRadius * (0.16 + stableRandom(seed, i * 3 + 3) * 0.18);
        const x = ex.x + Math.cos(angle) * offset;
        const y = ex.y + Math.sin(angle) * offset * 0.82 - p * size * 0.08;
        explosionGraphics
          .circle(x, y, lobeRadius * 1.45)
          .fill({ color: artillery ? 0x44403c : 0x292524, alpha: fireFade * 0.32 })
          .circle(x, y, lobeRadius * 1.25)
          .fill({ color: artillery ? 0x8a573a : 0x9e3518, alpha: fireFade * 0.52 })
          .circle(x, y, lobeRadius)
          .fill({ color: i % 3 === 0 ? 0xffbb4d : 0xf97316, alpha: fireFade * 0.8 });
      }
      explosionGraphics
        .circle(ex.x, ex.y - p * size * 0.04, fireRadius * 0.52)
        .fill({ color: 0xffad42, alpha: fireFade * 0.82 })
        .circle(ex.x, ex.y - p * size * 0.04, fireRadius * 0.25)
        .fill({ color: 0xfff0b3, alpha: fireFade * (0.72 + flash * 0.28) });
    }

    const dustFade = Math.pow(1 - p, 1.3) * (artillery || ex.kind === 'shell' ? 0.46 : 0.28);
    if (dustFade > 0.015) {
      const dustRadius = size * (0.2 + expansion * 0.92);
      for (let i = 0; i < 9; i++) {
        const angle = stableRandom(seed, i + 131) * Math.PI * 2;
        const offset = dustRadius * (0.26 + stableRandom(seed, i + 141) * 0.44);
        const puff = size * (0.12 + stableRandom(seed, i + 151) * 0.14) * (0.55 + expansion * 0.7);
        explosionGraphics
          .ellipse(ex.x + Math.cos(angle) * offset, ex.y + Math.sin(angle) * offset * 0.36, puff * 1.55, puff * 0.84)
          .fill({ color: artillery || ex.kind === 'shell' ? 0x806752 : 0x4a423c, alpha: dustFade });
      }
    }
  }

  // تحديث ورسم سحب الدخان والشرر السينمائية والمظاريف النحاسية
  fxParticleGraphics.clear();
  for (let i = fxParticles.length - 1; i >= 0; i--) {
    const fp = fxParticles[i];
    if (isPlaying) {
      const damp = Math.exp(-fp.drag * safeDt);
      fp.vx *= damp;
      fp.vy *= damp;
      fp.x += fp.vx * safeDt;
      fp.y += (fp.vy + fp.rise) * safeDt;
      fp.rotation = (fp.rotation ?? 0) + (fp.spin ?? 0) * safeDt;
      fp.life -= safeDt;
    }
    if (fp.life <= 0) {
      fxParticles.splice(i, 1);
      continue;
    }
    const t = clamp01(1 - fp.life / fp.maxLife);
    const rad = lerp(fp.startRadius, fp.endRadius, t);
    const fade = fp.startAlpha * (fp.shape === 'smoke' || fp.shape === 'dust' ? 1 - t * 0.72 : (1 - t) * (1 - t));
    if (rad > 0.2 && fade > 0.01) {
      const angle = fp.rotation ?? Math.atan2(fp.vy + fp.rise, fp.vx);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = -sin;
      const py = cos;
      if (fp.shape === 'casing') {
        const length = rad * (fp.aspect ?? 2.2);
        const halfWidth = Math.max(0.55, rad * 0.42);
        fxParticleGraphics
          .poly([
            fp.x - cos * length * 0.5 + px * halfWidth,
            fp.y - sin * length * 0.5 + py * halfWidth,
            fp.x + cos * length * 0.5 + px * halfWidth,
            fp.y + sin * length * 0.5 + py * halfWidth,
            fp.x + cos * length * 0.5 - px * halfWidth,
            fp.y + sin * length * 0.5 - py * halfWidth,
            fp.x - cos * length * 0.5 - px * halfWidth,
            fp.y - sin * length * 0.5 - py * halfWidth
          ])
          .fill({ color: fp.color, alpha: fade });
      } else if (fp.shape === 'debris') {
        const length = rad * (fp.aspect ?? 2.5);
        const halfWidth = Math.max(0.45, rad * 0.36);
        fxParticleGraphics
          .poly([
            fp.x - cos * length * 0.5 + px * halfWidth,
            fp.y - sin * length * 0.5 + py * halfWidth,
            fp.x + cos * length * 0.5 + px * halfWidth,
            fp.y + sin * length * 0.5 + py * halfWidth,
            fp.x + cos * length * 0.5 - px * halfWidth,
            fp.y + sin * length * 0.5 - py * halfWidth,
            fp.x - cos * length * 0.5 - px * halfWidth,
            fp.y - sin * length * 0.5 - py * halfWidth
          ])
          .fill({ color: fp.color, alpha: fade });
      } else if (fp.shape === 'spark') {
        fxParticleGraphics
          .moveTo(fp.x - cos * rad * 2.4, fp.y - sin * rad * 2.4)
          .lineTo(fp.x + cos * rad * 0.7, fp.y + sin * rad * 0.7)
          .stroke({ width: Math.max(0.65, rad * 0.62), color: fp.color, alpha: fade });
      } else if (fp.shape === 'droplet') {
        const length = rad * (fp.aspect ?? 0.85) * 1.5;
        fxParticleGraphics
          .poly([
            fp.x + cos * length,
            fp.y + sin * length,
            fp.x + cos * length * 0.05 + px * rad * 0.56,
            fp.y + sin * length * 0.05 + py * rad * 0.56,
            fp.x - cos * length * 0.68 + px * rad * 0.42,
            fp.y - sin * length * 0.68 + py * rad * 0.42,
            fp.x - cos * length * 0.92,
            fp.y - sin * length * 0.92,
            fp.x - cos * length * 0.68 - px * rad * 0.42,
            fp.y - sin * length * 0.68 - py * rad * 0.42,
            fp.x + cos * length * 0.05 - px * rad * 0.56,
            fp.y + sin * length * 0.05 - py * rad * 0.56
          ])
          .fill({ color: fp.color, alpha: fade });
      } else if (fp.shape === 'smoke' || fp.shape === 'dust' || fp.aspect !== undefined) {
        const aspect = fp.aspect ?? (fp.shape === 'dust' ? 1.3 : 1.5);
        fxParticleGraphics
          .ellipse(fp.x, fp.y, rad * aspect, rad * (fp.shape === 'dust' ? 0.62 : 0.78))
          .fill({ color: fp.color, alpha: fade });
      } else {
        fxParticleGraphics.circle(fp.x, fp.y, rad).fill({ color: fp.color, alpha: fade });
      }
    }
  }

  if (screenFlashGraphics && maxScreenFlashAlpha > 0.005 && viewportW && viewportH) {
    screenFlashGraphics
      .rect(0, 0, viewportW, viewportH)
      .fill({ color: screenFlashColor, alpha: maxScreenFlashAlpha });
  }

  return { groundLightsCount, shockwavesCount };
}
