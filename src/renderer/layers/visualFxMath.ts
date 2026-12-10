import { StrikeLockPhase } from '../../core/targetingLock';
import { Domain, ExplosionState, ProjectileState, UnitKind } from '../../core/types';

export const SLOW_SMOKE_SPEED_THRESHOLD = 92;

export interface SmokeEmissionSample {
  shouldEmit: boolean;
  emissionRatePerSec: number;
  slownessRatio: number;
  offsetDist: number;
  vx: number;
  vy: number;
  riseSpeed: number;
  swirlAmp: number;
  swirlFreq: number;
  life: number;
  startRadius: number;
  endRadius: number;
  startAlpha: number;
  color: number;
  highlightColor: number;
}

export interface SmokeEmissionInput {
  kind: UnitKind;
  domain: Domain;
  actorId: string;
  isMoving: boolean;
  actualSpeed: number;
  maxSpeed: number;
  altitude: number;
  angle: number;
  radius: number;
  entityScale: number;
  worldRotation: number;
  randA: number;
  randB: number;
  randC: number;
}

export interface GroundLightLayerSpec {
  rx: number;
  ry: number;
  color: number;
  alpha: number;
}

export interface GroundLightProfile {
  visible: boolean;
  x: number;
  y: number;
  headingRad: number;
  altitude: number;
  flicker: number;
  beamColor: number;
  beamAlpha: number;
  beamWidth: number;
  layers: GroundLightLayerSpec[];
}

export interface ExplosionGroundGlowSpec {
  visible: boolean;
  outerRadius: number;
  innerRadius: number;
  outerColor: number;
  innerColor: number;
  emberColor: number;
  outerAlpha: number;
  innerAlpha: number;
  emberAlpha: number;
  scorchAlpha: number;
}

export interface ExplosionShockwaveSpec {
  visible: boolean;
  leadRadius: number;
  leadStrokeWidth: number;
  leadColor: number;
  leadAlpha: number;
  bandRadius: number;
  bandStrokeWidth: number;
  bandColor: number;
  bandAlpha: number;
  secondaryRadius: number;
  secondaryStrokeWidth: number;
  secondaryColor: number;
  secondaryAlpha: number;
}

export interface StrikeFlashEffect {
  id: string;
  x: number;
  y: number;
  attackerX?: number;
  attackerY?: number;
  radius: number;
  color: number;
  coreColor: number;
  locked: boolean;
  ageSec: number;
  durationSec: number;
}

export interface StrikeFlashVisuals {
  progress: number;
  flashAlpha: number;
  coreRadius: number;
  haloRadius: number;
  haloAlpha: number;
  ring1Radius: number;
  ring1Alpha: number;
  ring2Radius: number;
  ring2Alpha: number;
  rayInnerRadius: number;
  rayOuterRadius: number;
  rayAlpha: number;
  attackerRingRadius: number;
  attackerRingAlpha: number;
}

export interface EngineGlowInput {
  actorId: string;
  kind: UnitKind;
  domain: Domain;
  isMoving: boolean;
  thrustLevel: number;
  altitude: number;
  angle: number;
  radius: number;
  entityScale: number;
  timeSec: number;
}

export interface EngineGlowEmitter {
  xOffset: number;
  yOffset: number;
  plumeLength: number;
  plumeWidth: number;
  outerRx: number;
  outerRy: number;
  innerRx: number;
  innerRy: number;
}

export interface EngineGlowProfile {
  visible: boolean;
  thrust: number;
  headingRad: number;
  flicker: number;
  outerColor: number;
  midColor: number;
  coreColor: number;
  outerAlpha: number;
  midAlpha: number;
  coreAlpha: number;
  emitters: EngineGlowEmitter[];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes screen-up vector in world coordinates given the camera's worldRotation.
 * Mirrors rendererEntities screenLift convention: (-sin(R), -cos(R)) maps to screen (0, -1).
 */
export function getScreenUpWorldVector(worldRotation: number): { ux: number; uy: number } {
  return {
    ux: -Math.sin(worldRotation),
    uy: -Math.cos(worldRotation)
  };
}

export function getScreenRightWorldVector(worldRotation: number): { rx: number; ry: number } {
  return {
    rx: Math.cos(worldRotation),
    ry: -Math.sin(worldRotation)
  };
}

export function evaluateSlowUnitSmokeEmission(input: SmokeEmissionInput): SmokeEmissionSample {
  const empty: SmokeEmissionSample = {
    shouldEmit: false,
    emissionRatePerSec: 0,
    slownessRatio: 0,
    offsetDist: 0,
    vx: 0,
    vy: 0,
    riseSpeed: 0,
    swirlAmp: 0,
    swirlFreq: 0,
    life: 0,
    startRadius: 0,
    endRadius: 0,
    startAlpha: 0,
    color: 0x94a3b8,
    highlightColor: 0xe2e8f0
  };

  if (!input.isMoving || input.kind === 'building') {
    return empty;
  }

  const speed = Math.max(0, Number.isFinite(input.actualSpeed) ? input.actualSpeed : 0);
  if (speed < 1.5) {
    return empty;
  }

  // High-altitude cruising aircraft leave contrails, not slow ground/exhaust rising smoke.
  if (input.kind === 'air' && input.altitude >= 0.45 && speed > SLOW_SMOKE_SPEED_THRESHOLD) {
    return empty;
  }

  if (speed > SLOW_SMOKE_SPEED_THRESHOLD) {
    return empty;
  }

  const slownessRatio = clamp01(1 - speed / SLOW_SMOKE_SPEED_THRESHOLD);
  const scale = Math.max(0.4, input.entityScale);
  const emissionRatePerSec =
    input.kind === 'ship'
      ? 10 + slownessRatio * 8
      : input.kind === 'vehicle'
        ? 11 + slownessRatio * 9
        : input.kind === 'person'
          ? 6 + slownessRatio * 5
          : 8 + slownessRatio * 6;

  const up = getScreenUpWorldVector(input.worldRotation);
  const right = getScreenRightWorldVector(input.worldRotation);
  const rearAngle = input.angle + Math.PI;
  const offsetDist =
    input.kind === 'person'
      ? input.radius * 0.25 * scale
      : input.kind === 'ship'
        ? input.radius * 0.35 * scale
        : input.radius * 0.65 * scale;

  const driftLat = (input.randA - 0.5) * (8 + slownessRatio * 6) * scale;
  const exhaustKick = input.kind === 'person' ? 3 : 10 * (0.4 + 0.6 * slownessRatio);
  const riseSpeed =
    (input.kind === 'ship' ? 28 : input.kind === 'person' ? 16 : 23) *
    (0.85 + input.randB * 0.4) *
    Math.min(1.5, 0.8 + scale * 0.3);

  const vx = Math.cos(rearAngle) * exhaustKick + right.rx * driftLat + up.ux * riseSpeed * 0.32;
  const vy = Math.sin(rearAngle) * exhaustKick + right.ry * driftLat + up.uy * riseSpeed * 0.32;

  const baseRadius =
    input.kind === 'ship'
      ? 5.6
      : input.kind === 'vehicle'
        ? 4.4
        : input.kind === 'person'
          ? 3.2
          : 3.6;

  const startRadius = baseRadius * (0.85 + input.randC * 0.35) * scale;
  const endRadius = startRadius * (input.kind === 'ship' ? 3.1 : 2.7);
  const life =
    (input.kind === 'ship' ? 2.05 : input.kind === 'person' ? 1.25 : 1.6) *
    (0.85 + input.randB * 0.35);

  let color = 0x94a3b8;
  let highlightColor = 0xe2e8f0;
  if (input.domain === 'sea') {
    color = input.randA < 0.5 ? 0x94a3b8 : 0xcbd5e1;
    highlightColor = 0xf8fafc;
  } else if (input.actorId === 'technical_pickup' || input.kind === 'vehicle') {
    color = input.randA < 0.45 ? 0x78716c : input.randA < 0.8 ? 0xa89f91 : 0x57534e;
    highlightColor = 0xe7dfd0;
  } else if (input.kind === 'person') {
    color = 0xcbd5e1;
    highlightColor = 0xf8fafc;
  } else {
    color = 0x94a3b8;
    highlightColor = 0xf1f5f9;
  }

  const startAlpha =
    input.kind === 'person'
      ? 0.44 + slownessRatio * 0.16
      : input.kind === 'ship'
        ? 0.52 + slownessRatio * 0.2
        : 0.46 + slownessRatio * 0.18;

  return {
    shouldEmit: true,
    emissionRatePerSec,
    slownessRatio,
    offsetDist,
    vx,
    vy,
    riseSpeed,
    swirlAmp: (6 + input.randC * 7) * scale,
    swirlFreq: 2.4 + input.randA * 2.2,
    life,
    startRadius,
    endRadius,
    startAlpha,
    color,
    highlightColor
  };
}

export function computeSmokePuffState(
  life: number,
  maxLife: number,
  startRadius: number,
  endRadius: number,
  startAlpha: number
): { t: number; radius: number; alpha: number } {
  const safeMax = Math.max(0.01, maxLife);
  const t = clamp01(1 - life / safeMax);
  const radius = lerp(startRadius, endRadius, Math.pow(t, 0.78));
  // Smooth fade-in over first 14% of life, gradual fade-out afterwards
  const fadeIn = clamp01(t / 0.14);
  const fadeOut = Math.pow(1 - t, 1.35);
  const alpha = startAlpha * fadeIn * fadeOut;
  return { t, radius, alpha };
}

function buildFeatheredGlowLayers(
  baseRx: number,
  baseRy: number,
  altAtten: number,
  flicker: number,
  palette: Array<{ frac: number; color: number; alpha: number }>
): GroundLightLayerSpec[] {
  return palette.map((step) => ({
    rx: baseRx * step.frac,
    ry: baseRy * step.frac,
    color: step.color,
    alpha: step.alpha * altAtten * flicker
  }));
}

export function computeGroundLightProfile(
  p: Pick<
    ProjectileState,
    'mode' | 'actorId' | 'startX' | 'startY' | 'targetX' | 'targetY' | 'x' | 'y' | 'prevX' | 'prevY' | 'altitude' | 'prevAltitude' | 'delaySec'
  >,
  timeSec: number,
  alpha = 1
): GroundLightProfile {
  if (p.delaySec && p.delaySec > 0) {
    return {
      visible: false,
      x: p.x,
      y: p.y,
      headingRad: 0,
      altitude: 0,
      flicker: 1,
      beamColor: 0xf97316,
      beamAlpha: 0,
      beamWidth: 0,
      layers: []
    };
  }

  const gx = lerp(p.prevX, p.x, alpha);
  const gy = lerp(p.prevY, p.y, alpha);
  const smoothAlt = Math.max(0, lerp(p.prevAltitude, p.altitude, alpha));
  const headingRad = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);

  const isMissile = p.mode === 'missile';
  const isInterceptor = p.mode === 'interceptor';
  const isCarrierSortie = p.mode === 'bomb' && p.actorId === 'nimitz_carrier';
  const isArtillery = p.mode === 'artillery';
  const isShell = p.mode === 'shell';
  const isTorpedo = p.mode === 'torpedo';
  const isBomb = p.mode === 'bomb' && !isCarrierSortie;

  if (!isMissile && !isInterceptor && !isCarrierSortie && !isArtillery && !isShell && !isTorpedo && !isBomb) {
    return {
      visible: false,
      x: gx,
      y: gy,
      headingRad,
      altitude: smoothAlt,
      flicker: 1,
      beamColor: 0xfacc15,
      beamAlpha: 0,
      beamWidth: 0,
      layers: []
    };
  }

  // Realistic organic rocket/afterburner flicker
  const seedPhase = (p.startX * 0.13 + p.startY * 0.29) % (Math.PI * 2);
  const flickerWave =
    0.5 * Math.sin(timeSec * 41 + seedPhase) + 0.5 * Math.cos(timeSec * 27 + seedPhase * 1.7);
  const flicker = 0.88 + 0.14 * flickerWave;

  // Offset light center slightly toward the tail exhaust behind the projectile nose
  const exhaustBack = isMissile ? 9 : isCarrierSortie ? 7 : isInterceptor ? 7 : 4;
  const lx = gx - Math.cos(headingRad) * exhaustBack;
  const ly = gy - Math.sin(headingRad) * exhaustBack;

  if (isTorpedo) {
    return {
      visible: true,
      x: lx,
      y: ly,
      headingRad,
      altitude: 0,
      flicker,
      beamColor: 0x22d3ee,
      beamAlpha: 0,
      beamWidth: 0,
      layers: [
        { rx: 14, ry: 7, color: 0x0891b2, alpha: 0.08 * flicker },
        { rx: 9, ry: 4.5, color: 0x06b6d4, alpha: 0.11 * flicker },
        { rx: 5, ry: 2.6, color: 0x67e8f9, alpha: 0.15 * flicker }
      ]
    };
  }

  // Inverse-distance attenuation + natural cone spread as altitude increases
  const altAtten = 1 / (1 + smoothAlt * 0.85);
  const spreadMul = 1 + smoothAlt * 0.45;

  if (isMissile) {
    const baseRx = 26 * spreadMul;
    const baseRy = 18 * spreadMul;
    return {
      visible: true,
      x: lx,
      y: ly,
      headingRad,
      altitude: smoothAlt,
      flicker,
      beamColor: 0xfb923c,
      beamAlpha: 0.095 * altAtten * flicker,
      beamWidth: 6.5 * spreadMul,
      layers: buildFeatheredGlowLayers(baseRx, baseRy, altAtten, flicker, [
        { frac: 1.45, color: 0xc2410c, alpha: 0.04 },
        { frac: 1.22, color: 0xea580c, alpha: 0.055 },
        { frac: 1.0, color: 0xf97316, alpha: 0.07 },
        { frac: 0.8, color: 0xfb923c, alpha: 0.085 },
        { frac: 0.62, color: 0xf59e0b, alpha: 0.1 },
        { frac: 0.45, color: 0xfbbf24, alpha: 0.12 },
        { frac: 0.3, color: 0xfde047, alpha: 0.14 },
        { frac: 0.16, color: 0xfef9c3, alpha: 0.18 }
      ])
    };
  }

  if (isInterceptor) {
    const baseRx = 18 * spreadMul;
    const baseRy = 13 * spreadMul;
    return {
      visible: true,
      x: lx,
      y: ly,
      headingRad,
      altitude: smoothAlt,
      flicker,
      beamColor: 0x38bdf8,
      beamAlpha: 0.075 * altAtten * flicker,
      beamWidth: 5 * spreadMul,
      layers: buildFeatheredGlowLayers(baseRx, baseRy, altAtten, flicker, [
        { frac: 1.35, color: 0x0369a1, alpha: 0.04 },
        { frac: 1.05, color: 0x0284c7, alpha: 0.06 },
        { frac: 0.78, color: 0x38bdf8, alpha: 0.085 },
        { frac: 0.52, color: 0x7dd3fc, alpha: 0.11 },
        { frac: 0.28, color: 0xe0f2fe, alpha: 0.15 }
      ])
    };
  }

  if (isCarrierSortie) {
    const baseRx = 21 * spreadMul;
    const baseRy = 15 * spreadMul;
    return {
      visible: true,
      x: lx,
      y: ly,
      headingRad,
      altitude: smoothAlt,
      flicker,
      beamColor: 0xf97316,
      beamAlpha: 0.075 * altAtten * flicker,
      beamWidth: 5.5 * spreadMul,
      layers: buildFeatheredGlowLayers(baseRx, baseRy, altAtten, flicker, [
        { frac: 1.35, color: 0xc2410c, alpha: 0.038 },
        { frac: 1.05, color: 0xea580c, alpha: 0.055 },
        { frac: 0.76, color: 0xf97316, alpha: 0.08 },
        { frac: 0.48, color: 0xfbbf24, alpha: 0.11 },
        { frac: 0.24, color: 0xfef08a, alpha: 0.15 }
      ])
    };
  }

  // Artillery / shell / bomb tracer light on the ground
  const baseRx = (isArtillery ? 17 : 13) * spreadMul;
  const baseRy = (isArtillery ? 12 : 9) * spreadMul;
  return {
    visible: true,
    x: lx,
    y: ly,
    headingRad,
    altitude: smoothAlt,
    flicker,
    beamColor: 0xfb923c,
    beamAlpha: 0.055 * altAtten * flicker,
    beamWidth: 4.5 * spreadMul,
    layers: buildFeatheredGlowLayers(baseRx, baseRy, altAtten, flicker, [
      { frac: 1.25, color: 0xc2410c, alpha: 0.04 },
      { frac: 0.9, color: 0xea580c, alpha: 0.065 },
      { frac: 0.58, color: 0xfbbf24, alpha: 0.09 },
      { frac: 0.28, color: 0xfef08a, alpha: 0.13 }
    ])
  };
}

export function computeExplosionGroundGlow(
  ex: Pick<ExplosionState, 'kind' | 'surface'>,
  size: number,
  progress: number
): ExplosionGroundGlowSpec {
  const p = clamp01(progress);
  if (ex.kind === 'bullet') {
    const flash = Math.exp(-p * 14);
    return {
      visible: flash > 0.04,
      outerRadius: size * 1.25,
      innerRadius: size * 0.55,
      outerColor: 0xf59e0b,
      innerColor: 0xfef08a,
      emberColor: 0xea580c,
      outerAlpha: flash * 0.28,
      innerAlpha: flash * 0.45,
      emberAlpha: 0,
      scorchAlpha: 0
    };
  }

  const isWater = ex.surface === 'water' || ex.kind === 'torpedo';
  const isAir = ex.surface === 'air' || ex.kind === 'interceptor';
  const expansion = 1 - Math.pow(1 - p, 2.4);
  const flash = Math.exp(-p * 7.5);
  const fireFade = clamp01(1 - Math.max(0, p - 0.14) / 0.56);
  const emberFade = clamp01(1 - Math.max(0, p - 0.12) / 0.78);

  const outerColor = isWater ? 0x0284c7 : isAir ? 0x38bdf8 : 0xea580c;
  const innerColor = isWater ? 0x7dd3fc : isAir ? 0xe0f2fe : 0xfef08a;
  const emberColor = isWater ? 0x38bdf8 : isAir ? 0x7dd3fc : 0xf97316;

  return {
    visible: p < 0.96,
    outerRadius: size * (0.95 + expansion * 1.45),
    innerRadius: size * (0.42 + expansion * 0.65),
    outerColor,
    innerColor,
    emberColor,
    outerAlpha: (0.28 * fireFade + 0.3 * flash) * (isWater ? 0.85 : 1),
    innerAlpha: (0.36 * fireFade + 0.48 * flash) * (isWater ? 0.9 : 1),
    emberAlpha: isWater ? 0 : 0.34 * emberFade,
    scorchAlpha: isWater || isAir ? 0 : 0.36 * Math.sin(clamp01(p * 1.25) * Math.PI * 0.6) * (1 - p * 0.65)
  };
}

export function computeExplosionShockwave(
  ex: Pick<ExplosionState, 'kind' | 'surface' | 'explosionProfileId'>,
  size: number,
  progress: number
): ExplosionShockwaveSpec {
  const p = clamp01(progress);
  if (ex.kind === 'bullet' || ex.explosionProfileId === 'ak762_impact') {
    return {
      visible: false,
      leadRadius: 0,
      leadStrokeWidth: 0,
      leadColor: 0xffffff,
      leadAlpha: 0,
      bandRadius: 0,
      bandStrokeWidth: 0,
      bandColor: 0xffffff,
      bandAlpha: 0,
      secondaryRadius: 0,
      secondaryStrokeWidth: 0,
      secondaryColor: 0xffffff,
      secondaryAlpha: 0
    };
  }

  const waveT = clamp01(p / 0.58);
  const secondaryWaveT = clamp01(p / 0.72);
  if (waveT >= 0.999 && secondaryWaveT >= 0.999) {
    return {
      visible: false,
      leadRadius: 0,
      leadStrokeWidth: 0,
      leadColor: 0xffffff,
      leadAlpha: 0,
      bandRadius: 0,
      bandStrokeWidth: 0,
      bandColor: 0xffffff,
      bandAlpha: 0,
      secondaryRadius: 0,
      secondaryStrokeWidth: 0,
      secondaryColor: 0xffffff,
      secondaryAlpha: 0
    };
  }

  const isHeavy =
    ex.kind === 'airstrike' ||
    ex.kind === 'missile' ||
    ex.explosionProfileId === 'vulcan_he_frag' ||
    ex.explosionProfileId === 'carrier_water_detonation';
  const maxRadius = size * (isHeavy ? 2.28 : 1.78);
  const minLead = size * 0.24;

  const exp = 1 - Math.pow(1 - waveT, 3.2);
  const leadFade = Math.pow(1 - waveT, 1.65);
  const leadRadius = minLead + (maxRadius - minLead) * exp;
  const leadStrokeWidth = Math.max(1.2, size * (isHeavy ? 0.075 : 0.06) * (1 - waveT * 0.65));

  const bandRadius = Math.max(size * 0.14, leadRadius - size * 0.095 * (1 - waveT * 0.35));
  const bandStrokeWidth = Math.max(2.4, size * (isHeavy ? 0.27 : 0.2) * (1 - waveT * 0.55));

  const secExp = 1 - Math.pow(1 - secondaryWaveT, 2.5);
  const secFade = Math.pow(1 - secondaryWaveT, 1.8);
  const secMax = maxRadius * 0.72;
  const secMin = size * 0.16;
  const secondaryRadius = secMin + (secMax - secMin) * secExp;
  const secondaryStrokeWidth = Math.max(1.0, size * 0.048 * (1 - secondaryWaveT * 0.6));

  const isWater = ex.surface === 'water' || ex.kind === 'torpedo';
  const isAir = ex.surface === 'air' || ex.kind === 'interceptor';

  const leadColor = isWater ? 0xf0f9ff : isAir ? 0xffffff : 0xfff7ed;
  const bandColor = isWater ? 0x7dd3fc : isAir ? 0xbae6fd : 0xfed7aa;
  const secondaryColor = isWater ? 0x38bdf8 : isAir ? 0x38bdf8 : 0xf97316;

  return {
    visible: leadFade > 0.01 || secFade > 0.01,
    leadRadius,
    leadStrokeWidth,
    leadColor,
    leadAlpha: leadFade * (isHeavy ? 0.86 : 0.74),
    bandRadius,
    bandStrokeWidth,
    bandColor,
    bandAlpha: leadFade * (isHeavy ? 0.22 : 0.17),
    secondaryRadius,
    secondaryStrokeWidth,
    secondaryColor,
    secondaryAlpha: secFade * (isHeavy ? 0.56 : 0.44)
  };
}

export function parseHexColorToNumber(hex: string | undefined, fallback = 0x38bdf8): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
}

export function createStrikeFlashEffect(params: {
  id: string;
  x: number;
  y: number;
  attackerX?: number;
  attackerY?: number;
  radius: number;
  accentColor: string;
  lockPhase: StrikeLockPhase;
}): StrikeFlashEffect {
  const locked = params.lockPhase === 'locked';
  const color = locked ? 0xff1e42 : parseHexColorToNumber(params.accentColor, 0x38bdf8);
  const coreColor = locked ? 0xfef08a : 0xffffff;
  return {
    id: params.id,
    x: params.x,
    y: params.y,
    attackerX: params.attackerX,
    attackerY: params.attackerY,
    radius: Math.max(22, params.radius),
    color,
    coreColor,
    locked,
    ageSec: 0,
    durationSec: locked ? 0.72 : 0.56
  };
}

export function computeStrikeFlashVisuals(flash: StrikeFlashEffect): StrikeFlashVisuals {
  const progress = clamp01(flash.ageSec / Math.max(0.05, flash.durationSec));
  const easeOut = 1 - Math.pow(1 - progress, 2.8);
  const fastFade = Math.pow(1 - progress, 2.0);
  const slowFade = Math.pow(1 - progress, 1.4);

  const lockBoost = flash.locked ? 1.28 : 1.0;
  return {
    progress,
    flashAlpha: fastFade * (flash.locked ? 0.98 : 0.94),
    coreRadius: flash.radius * (0.42 + easeOut * 0.36) * lockBoost,
    haloRadius: flash.radius * (0.65 + easeOut * 0.95) * lockBoost,
    haloAlpha: slowFade * (flash.locked ? 0.55 : 0.42),
    ring1Radius: flash.radius * (0.28 + easeOut * 1.15) * lockBoost,
    ring1Alpha: fastFade * 0.85,
    ring2Radius: flash.radius * (0.16 + easeOut * 0.68) * lockBoost,
    ring2Alpha: fastFade * 0.78,
    rayInnerRadius: flash.radius * (0.08 + easeOut * 0.22),
    rayOuterRadius: flash.radius * (0.52 + easeOut * 0.92) * lockBoost,
    rayAlpha: fastFade * 0.95,
    attackerRingRadius: 16 + easeOut * 34 * lockBoost,
    attackerRingAlpha: fastFade * 0.86
  };
}

export function stepUnitEngineThrust(
  prevThrust: number,
  isMoving: boolean,
  actualSpeed: number,
  maxSpeed: number,
  dt: number
): number {
  const safePrev = clamp01(Number.isFinite(prevThrust) ? prevThrust : 0);
  const safeDt = Math.max(0.0001, Math.min(0.1, Number.isFinite(dt) ? dt : 1 / 60));
  const speedRatio = clamp01(actualSpeed / Math.max(1, maxSpeed));
  const target = isMoving && actualSpeed > 1.2 ? Math.max(0.28, speedRatio) : 0;
  const rate = target > safePrev ? 3.8 : 6.8;
  const k = 1 - Math.exp(-rate * safeDt);
  const next = safePrev + (target - safePrev) * k;
  return next < 0.015 && target === 0 ? 0 : clamp01(next);
}

export function computeUnitEngineGlow(input: EngineGlowInput): EngineGlowProfile {
  const thrust = clamp01(Number.isFinite(input.thrustLevel) ? input.thrustLevel : 0);
  const empty: EngineGlowProfile = {
    visible: false,
    thrust: 0,
    headingRad: input.angle,
    flicker: 1,
    outerColor: 0xf97316,
    midColor: 0xfbbf24,
    coreColor: 0xfef3c7,
    outerAlpha: 0,
    midAlpha: 0,
    coreAlpha: 0,
    emitters: []
  };

  if (input.kind !== 'air' && input.kind !== 'ship' && input.kind !== 'vehicle') {
    return empty;
  }
  if (!input.isMoving && thrust <= 0.02) {
    return empty;
  }
  if (thrust <= 0.02) {
    return empty;
  }

  const scale = Math.max(0.35, input.entityScale);
  const r = Math.max(8, input.radius) * scale;
  const rearAngle = input.angle + Math.PI;
  const cosBack = Math.cos(rearAngle);
  const sinBack = Math.sin(rearAngle);
  const perpX = -sinBack;
  const perpY = cosBack;

  let seed = 0;
  for (let i = 0; i < input.actorId.length; i++) {
    seed += input.actorId.charCodeAt(i) * (i + 1);
  }
  const phase = (seed % 97) * 0.17;
  const flickerWave =
    0.55 * Math.sin(input.timeSec * 36 + phase) + 0.45 * Math.cos(input.timeSec * 23 + phase * 1.4);
  const flicker = 0.9 + 0.1 * flickerWave;

  // Smooth engine spool curve gives gentle progression from startup warmth to full cruise thrust
  const spool = 0.35 + 0.65 * Math.pow(thrust, 0.85);

  if (input.kind === 'air') {
    const backDist = r * 0.62;
    const altAtten = 1 / (1 + Math.max(0, input.altitude) * 0.32);
    const plumeLength = r * (0.48 + 0.92 * thrust);
    const plumeWidth = r * (0.16 + 0.14 * thrust);
    return {
      visible: true,
      thrust,
      headingRad: input.angle,
      flicker,
      outerColor: 0xf97316,
      midColor: 0xfbbf24,
      coreColor: 0xfef3c7,
      outerAlpha: 0.2 * spool * altAtten * flicker,
      midAlpha: 0.3 * spool * altAtten * flicker,
      coreAlpha: 0.42 * spool * altAtten * flicker,
      emitters: [
        {
          xOffset: cosBack * backDist,
          yOffset: sinBack * backDist,
          plumeLength,
          plumeWidth,
          outerRx: r * (0.48 + 0.24 * thrust),
          outerRy: r * (0.28 + 0.14 * thrust),
          innerRx: r * (0.24 + 0.12 * thrust),
          innerRy: r * (0.15 + 0.08 * thrust)
        }
      ]
    };
  }

  if (input.kind === 'ship') {
    const isTwinProp = input.actorId === 'nimitz_carrier' || r >= 10;
    const backDist = r * 0.72;
    const lateralOffsets = isTwinProp ? [-r * 0.17, r * 0.17] : [0];
    const plumeLength = r * (0.34 + 0.65 * thrust);
    const plumeWidth = r * (0.13 + 0.1 * thrust);
    return {
      visible: true,
      thrust,
      headingRad: input.angle,
      flicker,
      outerColor: 0x0284c7,
      midColor: 0x38bdf8,
      coreColor: 0xbae6fd,
      outerAlpha: 0.15 * spool * flicker,
      midAlpha: 0.23 * spool * flicker,
      coreAlpha: 0.32 * spool * flicker,
      emitters: lateralOffsets.map((lat) => ({
        xOffset: cosBack * backDist + perpX * lat,
        yOffset: sinBack * backDist + perpY * lat,
        plumeLength,
        plumeWidth,
        outerRx: r * (0.34 + 0.18 * thrust),
        outerRy: r * (0.2 + 0.1 * thrust),
        innerRx: r * (0.17 + 0.09 * thrust),
        innerRy: r * (0.11 + 0.05 * thrust)
      }))
    };
  }

  // Ground vehicle: light under-chassis / rear exhaust thermal glow
  const backDist = r * 0.56;
  return {
    visible: true,
    thrust,
    headingRad: input.angle,
    flicker,
    outerColor: 0xea580c,
    midColor: 0xf97316,
    coreColor: 0xfdba74,
    outerAlpha: 0.14 * spool * flicker,
    midAlpha: 0.21 * spool * flicker,
    coreAlpha: 0.28 * spool * flicker,
    emitters: [
      {
        xOffset: cosBack * backDist,
        yOffset: sinBack * backDist,
        plumeLength: r * (0.28 + 0.52 * thrust),
        plumeWidth: r * (0.14 + 0.09 * thrust),
        outerRx: r * (0.38 + 0.18 * thrust),
        outerRy: r * (0.22 + 0.11 * thrust),
        innerRx: r * (0.18 + 0.09 * thrust),
        innerRy: r * (0.11 + 0.06 * thrust)
      }
    ]
  };
}
