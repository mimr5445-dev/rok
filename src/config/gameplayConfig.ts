/**
 * إعدادات اللعب المركزية (حركة/فيزياء/قتال).
 * ─────────────────────────────────────────────
 * عدّل القيم في ملفات JSON داخل content/config/ وليس هنا.
 * هذا الملف يقرأها ويصدّرها للمحرّك مع قيم افتراضية آمنة عند النقص.
 */

import movementJson from '../../content/config/movement.json';
import combatJson from '../../content/config/combat.json';

// ---------- Movement ----------

export interface MovementConfig {
  tick: { rate: number };
  mapSpeedScaling: {
    enabledWhenUnitScaleMultiplierBelow: number;
    minFactor: number;
    maxFactor: number;
  };
  acceleration: { byKind: Record<string, number> };
  air: {
    takeoffAltitudeLerpRate: number;
    landingDescentRate: number;
    cruiseAltitude: number;
    landingApproachDistance: number;
    landingMinAltitude: number;
    bankMaxRad: number;
    bankTurnFactor: number;
    bankLerpRate: number;
    bankDecayRate: number;
    sharpTurnDiffThresholdRad: number;
    sharpTurnDistanceThreshold: number;
    sharpTurnMinThrottle: number;
    sharpTurnCosClamp: number;
    sharpTurnCosMultiplier: number;
  };
  groundTurn: {
    sharpTurnDiffThresholdRad: number;
    minThrottleSharp: number;
    minThrottleNormal: number;
    cosClamp: number;
  };
  pathFollowing: {
    airTurnAdvanceRadius: number;
    groundTurnAdvanceMinTickMultiplier: number;
    groundTurnAdvanceMaxCellMultiplier: number;
    groundTurnAdvanceMaxAbs: number;
    directMoveDistanceThreshold: number;
    headingBlendFar: number;
    headingBlendNear: number;
    headingBlendNearDistance: number;
    blockedHeadingCorrectionRate: number;
    repathHeadingCorrectionRate: number;
  };
  repath: { cooldownMinTicks: number; cooldownSeconds: number };
  obstacleSlide: {
    stepMin: number;
    stepFactor: number;
    probeAnglesRad: number[];
    angleCorrectionRate: number;
  };
  kamikazeDive: {
    startDistanceMax: number;
    startDistanceRadiusMultiplier: number;
    startDistanceMin: number;
    minDiveProgress: number;
    minAltitudeDuringDive: number;
    diveAltitudeFactor: number;
    impactDistance: number;
  };
  airstrike: {
    bombDropDistanceRadiusFactor: number;
    bombDropDistanceMin: number;
    bombDropDistanceMax: number;
    bombFlightDurationSec: number;
    flyPastDistance: number;
    turnWingSideOffset: number;
    turnWingBackOffset: number;
    mapEdgeClampMargin: number;
  };
}

const DEFAULT_MOVEMENT: MovementConfig = {
  tick: { rate: 60 },
  mapSpeedScaling: { enabledWhenUnitScaleMultiplierBelow: 0.9, minFactor: 0.58, maxFactor: 1.0 },
  acceleration: { byKind: { person: 2.2, vehicle: 0.85, ship: 0.45, air: 1.15, building: 0.0 } },
  air: {
    takeoffAltitudeLerpRate: 3.2,
    landingDescentRate: 2.2,
    cruiseAltitude: 1.0,
    landingApproachDistance: 48,
    landingMinAltitude: 0.15,
    bankMaxRad: 0.42,
    bankTurnFactor: 0.65,
    bankLerpRate: 5.0,
    bankDecayRate: 4.8,
    sharpTurnDiffThresholdRad: 0.65,
    sharpTurnDistanceThreshold: 130,
    sharpTurnMinThrottle: 0.55,
    sharpTurnCosClamp: 1.3194689,
    sharpTurnCosMultiplier: 0.7
  },
  groundTurn: {
    sharpTurnDiffThresholdRad: 1.25,
    minThrottleSharp: 0.18,
    minThrottleNormal: 0.34,
    cosClamp: 1.4137167
  },
  pathFollowing: {
    airTurnAdvanceRadius: 20,
    groundTurnAdvanceMinTickMultiplier: 1.35,
    groundTurnAdvanceMaxCellMultiplier: 1.15,
    groundTurnAdvanceMaxAbs: 7,
    directMoveDistanceThreshold: 14,
    headingBlendFar: 0.38,
    headingBlendNear: 0.68,
    headingBlendNearDistance: 55,
    blockedHeadingCorrectionRate: 7.0,
    repathHeadingCorrectionRate: 8.0
  },
  repath: { cooldownMinTicks: 3, cooldownSeconds: 0.1 },
  obstacleSlide: {
    stepMin: 0.65,
    stepFactor: 0.85,
    probeAnglesRad: [0.35, 0.7, 1.05, 1.4, 1.85],
    angleCorrectionRate: 6.0
  },
  kamikazeDive: {
    startDistanceMax: 115,
    startDistanceRadiusMultiplier: 1.4,
    startDistanceMin: 58,
    minDiveProgress: 0.15,
    minAltitudeDuringDive: 0.08,
    diveAltitudeFactor: 0.92,
    impactDistance: 22
  },
  airstrike: {
    bombDropDistanceRadiusFactor: 0.5,
    bombDropDistanceMin: 28,
    bombDropDistanceMax: 44,
    bombFlightDurationSec: 0.78,
    flyPastDistance: 72,
    turnWingSideOffset: 96,
    turnWingBackOffset: 28,
    mapEdgeClampMargin: 28
  }
};

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function mergeMovement(raw: unknown): MovementConfig {
  const r = isObj(raw) ? raw : {};
  const d = DEFAULT_MOVEMENT;
  const tick = isObj(r.tick) ? r.tick : {};
  const mss = isObj(r.mapSpeedScaling) ? r.mapSpeedScaling : {};
  const acc = isObj(r.acceleration) ? r.acceleration : {};
  const byKindRaw = isObj(acc.byKind) ? acc.byKind : {};
  const air = isObj(r.air) ? r.air : {};
  const gt = isObj(r.groundTurn) ? r.groundTurn : {};
  const pf = isObj(r.pathFollowing) ? r.pathFollowing : {};
  const rp = isObj(r.repath) ? r.repath : {};
  const os = isObj(r.obstacleSlide) ? r.obstacleSlide : {};
  const kd = isObj(r.kamikazeDive) ? r.kamikazeDive : {};
  const as = isObj(r.airstrike) ? r.airstrike : {};
  const byKind: Record<string, number> = { ...d.acceleration.byKind };
  for (const [k, v] of Object.entries(byKindRaw)) {
    if (typeof v === 'number' && Number.isFinite(v)) byKind[k] = v;
  }
  const probeAngles = Array.isArray(os.probeAnglesRad)
    ? os.probeAnglesRad.filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
    : d.obstacleSlide.probeAnglesRad;
  return {
    tick: { rate: num(tick.rate, d.tick.rate) },
    mapSpeedScaling: {
      enabledWhenUnitScaleMultiplierBelow: num(mss.enabledWhenUnitScaleMultiplierBelow, d.mapSpeedScaling.enabledWhenUnitScaleMultiplierBelow),
      minFactor: num(mss.minFactor, d.mapSpeedScaling.minFactor),
      maxFactor: num(mss.maxFactor, d.mapSpeedScaling.maxFactor)
    },
    acceleration: { byKind },
    air: {
      takeoffAltitudeLerpRate: num(air.takeoffAltitudeLerpRate, d.air.takeoffAltitudeLerpRate),
      landingDescentRate: num(air.landingDescentRate, d.air.landingDescentRate),
      cruiseAltitude: num(air.cruiseAltitude, d.air.cruiseAltitude),
      landingApproachDistance: num(air.landingApproachDistance, d.air.landingApproachDistance),
      landingMinAltitude: num(air.landingMinAltitude, d.air.landingMinAltitude),
      bankMaxRad: num(air.bankMaxRad, d.air.bankMaxRad),
      bankTurnFactor: num(air.bankTurnFactor, d.air.bankTurnFactor),
      bankLerpRate: num(air.bankLerpRate, d.air.bankLerpRate),
      bankDecayRate: num(air.bankDecayRate, d.air.bankDecayRate),
      sharpTurnDiffThresholdRad: num(air.sharpTurnDiffThresholdRad, d.air.sharpTurnDiffThresholdRad),
      sharpTurnDistanceThreshold: num(air.sharpTurnDistanceThreshold, d.air.sharpTurnDistanceThreshold),
      sharpTurnMinThrottle: num(air.sharpTurnMinThrottle, d.air.sharpTurnMinThrottle),
      sharpTurnCosClamp: num(air.sharpTurnCosClamp, d.air.sharpTurnCosClamp),
      sharpTurnCosMultiplier: num(air.sharpTurnCosMultiplier, d.air.sharpTurnCosMultiplier)
    },
    groundTurn: {
      sharpTurnDiffThresholdRad: num(gt.sharpTurnDiffThresholdRad, d.groundTurn.sharpTurnDiffThresholdRad),
      minThrottleSharp: num(gt.minThrottleSharp, d.groundTurn.minThrottleSharp),
      minThrottleNormal: num(gt.minThrottleNormal, d.groundTurn.minThrottleNormal),
      cosClamp: num(gt.cosClamp, d.groundTurn.cosClamp)
    },
    pathFollowing: {
      airTurnAdvanceRadius: num(pf.airTurnAdvanceRadius, d.pathFollowing.airTurnAdvanceRadius),
      groundTurnAdvanceMinTickMultiplier: num(pf.groundTurnAdvanceMinTickMultiplier, d.pathFollowing.groundTurnAdvanceMinTickMultiplier),
      groundTurnAdvanceMaxCellMultiplier: num(pf.groundTurnAdvanceMaxCellMultiplier, d.pathFollowing.groundTurnAdvanceMaxCellMultiplier),
      groundTurnAdvanceMaxAbs: num(pf.groundTurnAdvanceMaxAbs, d.pathFollowing.groundTurnAdvanceMaxAbs),
      directMoveDistanceThreshold: num(pf.directMoveDistanceThreshold, d.pathFollowing.directMoveDistanceThreshold),
      headingBlendFar: num(pf.headingBlendFar, d.pathFollowing.headingBlendFar),
      headingBlendNear: num(pf.headingBlendNear, d.pathFollowing.headingBlendNear),
      headingBlendNearDistance: num(pf.headingBlendNearDistance, d.pathFollowing.headingBlendNearDistance),
      blockedHeadingCorrectionRate: num(pf.blockedHeadingCorrectionRate, d.pathFollowing.blockedHeadingCorrectionRate),
      repathHeadingCorrectionRate: num(pf.repathHeadingCorrectionRate, d.pathFollowing.repathHeadingCorrectionRate)
    },
    repath: {
      cooldownMinTicks: num(rp.cooldownMinTicks, d.repath.cooldownMinTicks),
      cooldownSeconds: num(rp.cooldownSeconds, d.repath.cooldownSeconds)
    },
    obstacleSlide: {
      stepMin: num(os.stepMin, d.obstacleSlide.stepMin),
      stepFactor: num(os.stepFactor, d.obstacleSlide.stepFactor),
      probeAnglesRad: probeAngles.length > 0 ? probeAngles : d.obstacleSlide.probeAnglesRad,
      angleCorrectionRate: num(os.angleCorrectionRate, d.obstacleSlide.angleCorrectionRate)
    },
    kamikazeDive: {
      startDistanceMax: num(kd.startDistanceMax, d.kamikazeDive.startDistanceMax),
      startDistanceRadiusMultiplier: num(kd.startDistanceRadiusMultiplier, d.kamikazeDive.startDistanceRadiusMultiplier),
      startDistanceMin: num(kd.startDistanceMin, d.kamikazeDive.startDistanceMin),
      minDiveProgress: num(kd.minDiveProgress, d.kamikazeDive.minDiveProgress),
      minAltitudeDuringDive: num(kd.minAltitudeDuringDive, d.kamikazeDive.minAltitudeDuringDive),
      diveAltitudeFactor: num(kd.diveAltitudeFactor, d.kamikazeDive.diveAltitudeFactor),
      impactDistance: num(kd.impactDistance, d.kamikazeDive.impactDistance)
    },
    airstrike: {
      bombDropDistanceRadiusFactor: num(as.bombDropDistanceRadiusFactor, d.airstrike.bombDropDistanceRadiusFactor),
      bombDropDistanceMin: num(as.bombDropDistanceMin, d.airstrike.bombDropDistanceMin),
      bombDropDistanceMax: num(as.bombDropDistanceMax, d.airstrike.bombDropDistanceMax),
      bombFlightDurationSec: num(as.bombFlightDurationSec, d.airstrike.bombFlightDurationSec),
      flyPastDistance: num(as.flyPastDistance, d.airstrike.flyPastDistance),
      turnWingSideOffset: num(as.turnWingSideOffset, d.airstrike.turnWingSideOffset),
      turnWingBackOffset: num(as.turnWingBackOffset, d.airstrike.turnWingBackOffset),
      mapEdgeClampMargin: num(as.mapEdgeClampMargin, d.airstrike.mapEdgeClampMargin)
    }
  };
}

export const MOVEMENT_CONFIG: MovementConfig = mergeMovement(movementJson);

// ---------- Combat ----------

export interface ProjectileDurationBand {
  min: number;
  max: number;
  distDivisor: number;
}

export interface ProjectileDurationMode {
  normal: ProjectileDurationBand;
  strategic: ProjectileDurationBand;
}

export interface CombatConfig {
  strategicMapThreshold: { unitScaleMultiplierBelow: number };
  defaultsByMode: Record<string, { radius: number; color: string }>;
  projectileDuration: Record<string, ProjectileDurationMode>;
  bullet: {
    fireAnimDurationSec: number;
    muzzleDistanceRadiusFactor: number;
    muzzleDistanceMax: number;
    muzzleFlashColor: string;
    defaultBurstCount: number;
    defaultDelayStepSec: number;
    defaultJitter: number;
    cramBurstCount: number;
    cramDelayStepSec: number;
    cramJitter: number;
    cramActorId: string;
    projectileAltitude: number;
  };
  shell: { muzzleDistanceRadiusFactor: number; muzzleDistanceMax: number; muzzleFlashColor: string; projectileAltitude: number };
  artillery: { muzzleDistanceRadiusFactor: number; muzzleDistanceMax: number; muzzleFlashColor: string; projectileAltitude: number };
  torpedo: { projectileAltitude: number };
  interceptor: { projectileAltitude: number; muzzleFlashColor: string };
  missile: { projectileAltitude: number; muzzleFlashColor: string };
  carrierAirstrike: {
    bowDistanceRadiusFactor: number;
    bowDistanceMax: number;
    muzzleFlashColor: string;
    projectileAltitude: number;
    defaultExplosionProfileId: string;
  };
  explosions: {
    craterLifeShellSec: number;
    craterLifeDefaultSec: number;
    craterRadiusMin: number;
    craterRadiusMax: number;
    craterRadiusFactorShell: number;
    craterRadiusFactorDefault: number;
    pulseRadiusMultiplier: number;
    maxCraters: number;
    progressRate: { bullet: number; shell: number; missile: number; default: number };
  };
  muzzleFlash: { progressRateBullet: number; progressRateDefault: number };
  pulse: { progressRate: number };
  scan: { targetPulseRadiusFactor: number; minDistanceForTargetPulse: number };
}

const DEFAULT_COMBAT: CombatConfig = {
  strategicMapThreshold: { unitScaleMultiplierBelow: 0.6 },
  defaultsByMode: {
    missile: { radius: 82, color: '#ef4444' },
    airstrike: { radius: 68, color: '#38bdf8' },
    artillery: { radius: 58, color: '#fb923c' },
    torpedo: { radius: 52, color: '#22d3ee' },
    interceptor: { radius: 42, color: '#38bdf8' },
    shell: { radius: 36, color: '#f97316' },
    scan: { radius: 110, color: '#38bdf8' },
    bullet: { radius: 18, color: '#facc15' }
  },
  projectileDuration: {
    carrier_airstrike: { normal: { min: 1.5, max: 3.8, distDivisor: 145 }, strategic: { min: 2.0, max: 4.6, distDivisor: 105 } },
    bullet:            { normal: { min: 0.26, max: 0.78, distDivisor: 430 }, strategic: { min: 0.38, max: 1.1, distDivisor: 260 } },
    shell:             { normal: { min: 0.45, max: 1.45, distDivisor: 295 }, strategic: { min: 0.7, max: 1.95, distDivisor: 185 } },
    artillery:         { normal: { min: 1.25, max: 3.6, distDivisor: 150 }, strategic: { min: 1.75, max: 4.4, distDivisor: 105 } },
    torpedo:           { normal: { min: 1.2, max: 4.2, distDivisor: 115 }, strategic: { min: 1.65, max: 5.0, distDivisor: 82 } },
    interceptor:       { normal: { min: 0.68, max: 2.2, distDivisor: 245 }, strategic: { min: 0.95, max: 2.8, distDivisor: 165 } },
    missile:           { normal: { min: 1.5, max: 4.2, distDivisor: 180 }, strategic: { min: 2.1, max: 5.2, distDivisor: 112 } },
    bomb_default:      { normal: { min: 0.95, max: 2.3, distDivisor: 165 }, strategic: { min: 1.3, max: 2.8, distDivisor: 120 } }
  },
  bullet: {
    fireAnimDurationSec: 0.55,
    muzzleDistanceRadiusFactor: 0.85,
    muzzleDistanceMax: 28,
    muzzleFlashColor: '0xfef08a',
    defaultBurstCount: 5,
    defaultDelayStepSec: 0.082,
    defaultJitter: 6,
    cramBurstCount: 8,
    cramDelayStepSec: 0.052,
    cramJitter: 8,
    cramActorId: 'cram_phalanx',
    projectileAltitude: 0.04
  },
  shell: { muzzleDistanceRadiusFactor: 1.05, muzzleDistanceMax: 34, muzzleFlashColor: '0xf97316', projectileAltitude: 0.08 },
  artillery: { muzzleDistanceRadiusFactor: 1.05, muzzleDistanceMax: 34, muzzleFlashColor: '0xfb923c', projectileAltitude: 0.1 },
  torpedo: { projectileAltitude: 0.0 },
  interceptor: { projectileAltitude: 0.1, muzzleFlashColor: '0x38bdf8' },
  missile: { projectileAltitude: 0.1, muzzleFlashColor: '0xf97316' },
  carrierAirstrike: {
    bowDistanceRadiusFactor: 0.72,
    bowDistanceMax: 44,
    muzzleFlashColor: '0xe0f2fe',
    projectileAltitude: 0.18,
    defaultExplosionProfileId: 'carrier_water_detonation'
  },
  explosions: {
    craterLifeShellSec: 5.0,
    craterLifeDefaultSec: 7.5,
    craterRadiusMin: 6,
    craterRadiusMax: 28,
    craterRadiusFactorShell: 0.25,
    craterRadiusFactorDefault: 0.34,
    pulseRadiusMultiplier: 1.25,
    maxCraters: 60,
    progressRate: { bullet: 2.1, shell: 1.2, missile: 0.78, default: 0.92 }
  },
  muzzleFlash: { progressRateBullet: 5.5, progressRateDefault: 4.0 },
  pulse: { progressRate: 0.9 },
  scan: { targetPulseRadiusFactor: 0.65, minDistanceForTargetPulse: 12 }
};

function mergeDurationBand(raw: unknown, fallback: ProjectileDurationBand): ProjectileDurationBand {
  const r = isObj(raw) ? raw : {};
  return { min: num(r.min, fallback.min), max: num(r.max, fallback.max), distDivisor: num(r.distDivisor, fallback.distDivisor) };
}

function mergeDurationMode(raw: unknown, fallback: ProjectileDurationMode): ProjectileDurationMode {
  const r = isObj(raw) ? raw : {};
  return {
    normal: mergeDurationBand(r.normal, fallback.normal),
    strategic: mergeDurationBand(r.strategic, fallback.strategic)
  };
}

function mergeCombat(raw: unknown): CombatConfig {
  const r = isObj(raw) ? raw : {};
  const d = DEFAULT_COMBAT;
  const strat = isObj(r.strategicMapThreshold) ? r.strategicMapThreshold : {};
  const defsRaw = isObj(r.defaultsByMode) ? r.defaultsByMode : {};
  const defaultsByMode: CombatConfig['defaultsByMode'] = { ...d.defaultsByMode };
  for (const [k, v] of Object.entries(defsRaw)) {
    if (isObj(v)) {
      const prev = defaultsByMode[k] ?? { radius: 20, color: '#ffffff' };
      defaultsByMode[k] = { radius: num(v.radius, prev.radius), color: typeof v.color === 'string' ? v.color : prev.color };
    }
  }
  const durRaw = isObj(r.projectileDuration) ? r.projectileDuration : {};
  const projectileDuration: CombatConfig['projectileDuration'] = { ...d.projectileDuration };
  for (const [k, v] of Object.entries(durRaw)) {
    const fb = projectileDuration[k] ?? d.projectileDuration.bomb_default;
    projectileDuration[k] = mergeDurationMode(v, fb);
  }
  const bullet = isObj(r.bullet) ? r.bullet : {};
  const shell = isObj(r.shell) ? r.shell : {};
  const artillery = isObj(r.artillery) ? r.artillery : {};
  const torpedo = isObj(r.torpedo) ? r.torpedo : {};
  const interceptor = isObj(r.interceptor) ? r.interceptor : {};
  const missile = isObj(r.missile) ? r.missile : {};
  const carrier = isObj(r.carrierAirstrike) ? r.carrierAirstrike : {};
  const ex = isObj(r.explosions) ? r.explosions : {};
  const exRate = isObj(ex.progressRate) ? ex.progressRate : {};
  const mf = isObj(r.muzzleFlash) ? r.muzzleFlash : {};
  const pulse = isObj(r.pulse) ? r.pulse : {};
  const scan = isObj(r.scan) ? r.scan : {};

  return {
    strategicMapThreshold: { unitScaleMultiplierBelow: num(strat.unitScaleMultiplierBelow, d.strategicMapThreshold.unitScaleMultiplierBelow) },
    defaultsByMode,
    projectileDuration,
    bullet: {
      fireAnimDurationSec: num(bullet.fireAnimDurationSec, d.bullet.fireAnimDurationSec),
      muzzleDistanceRadiusFactor: num(bullet.muzzleDistanceRadiusFactor, d.bullet.muzzleDistanceRadiusFactor),
      muzzleDistanceMax: num(bullet.muzzleDistanceMax, d.bullet.muzzleDistanceMax),
      muzzleFlashColor: typeof bullet.muzzleFlashColor === 'string' ? bullet.muzzleFlashColor : d.bullet.muzzleFlashColor,
      defaultBurstCount: num(bullet.defaultBurstCount, d.bullet.defaultBurstCount),
      defaultDelayStepSec: num(bullet.defaultDelayStepSec, d.bullet.defaultDelayStepSec),
      defaultJitter: num(bullet.defaultJitter, d.bullet.defaultJitter),
      cramBurstCount: num(bullet.cramBurstCount, d.bullet.cramBurstCount),
      cramDelayStepSec: num(bullet.cramDelayStepSec, d.bullet.cramDelayStepSec),
      cramJitter: num(bullet.cramJitter, d.bullet.cramJitter),
      cramActorId: typeof bullet.cramActorId === 'string' ? bullet.cramActorId : d.bullet.cramActorId,
      projectileAltitude: num(bullet.projectileAltitude, d.bullet.projectileAltitude)
    },
    shell: {
      muzzleDistanceRadiusFactor: num(shell.muzzleDistanceRadiusFactor, d.shell.muzzleDistanceRadiusFactor),
      muzzleDistanceMax: num(shell.muzzleDistanceMax, d.shell.muzzleDistanceMax),
      muzzleFlashColor: typeof shell.muzzleFlashColor === 'string' ? shell.muzzleFlashColor : d.shell.muzzleFlashColor,
      projectileAltitude: num(shell.projectileAltitude, d.shell.projectileAltitude)
    },
    artillery: {
      muzzleDistanceRadiusFactor: num(artillery.muzzleDistanceRadiusFactor, d.artillery.muzzleDistanceRadiusFactor),
      muzzleDistanceMax: num(artillery.muzzleDistanceMax, d.artillery.muzzleDistanceMax),
      muzzleFlashColor: typeof artillery.muzzleFlashColor === 'string' ? artillery.muzzleFlashColor : d.artillery.muzzleFlashColor,
      projectileAltitude: num(artillery.projectileAltitude, d.artillery.projectileAltitude)
    },
    torpedo: { projectileAltitude: num(torpedo.projectileAltitude, d.torpedo.projectileAltitude) },
    interceptor: {
      projectileAltitude: num(interceptor.projectileAltitude, d.interceptor.projectileAltitude),
      muzzleFlashColor: typeof interceptor.muzzleFlashColor === 'string' ? interceptor.muzzleFlashColor : d.interceptor.muzzleFlashColor
    },
    missile: {
      projectileAltitude: num(missile.projectileAltitude, d.missile.projectileAltitude),
      muzzleFlashColor: typeof missile.muzzleFlashColor === 'string' ? missile.muzzleFlashColor : d.missile.muzzleFlashColor
    },
    carrierAirstrike: {
      bowDistanceRadiusFactor: num(carrier.bowDistanceRadiusFactor, d.carrierAirstrike.bowDistanceRadiusFactor),
      bowDistanceMax: num(carrier.bowDistanceMax, d.carrierAirstrike.bowDistanceMax),
      muzzleFlashColor: typeof carrier.muzzleFlashColor === 'string' ? carrier.muzzleFlashColor : d.carrierAirstrike.muzzleFlashColor,
      projectileAltitude: num(carrier.projectileAltitude, d.carrierAirstrike.projectileAltitude),
      defaultExplosionProfileId: typeof carrier.defaultExplosionProfileId === 'string' ? carrier.defaultExplosionProfileId : d.carrierAirstrike.defaultExplosionProfileId
    },
    explosions: {
      craterLifeShellSec: num(ex.craterLifeShellSec, d.explosions.craterLifeShellSec),
      craterLifeDefaultSec: num(ex.craterLifeDefaultSec, d.explosions.craterLifeDefaultSec),
      craterRadiusMin: num(ex.craterRadiusMin, d.explosions.craterRadiusMin),
      craterRadiusMax: num(ex.craterRadiusMax, d.explosions.craterRadiusMax),
      craterRadiusFactorShell: num(ex.craterRadiusFactorShell, d.explosions.craterRadiusFactorShell),
      craterRadiusFactorDefault: num(ex.craterRadiusFactorDefault, d.explosions.craterRadiusFactorDefault),
      pulseRadiusMultiplier: num(ex.pulseRadiusMultiplier, d.explosions.pulseRadiusMultiplier),
      maxCraters: num(ex.maxCraters, d.explosions.maxCraters),
      progressRate: {
        bullet: num(exRate.bullet, d.explosions.progressRate.bullet),
        shell: num(exRate.shell, d.explosions.progressRate.shell),
        missile: num(exRate.missile, d.explosions.progressRate.missile),
        default: num(exRate.default, d.explosions.progressRate.default)
      }
    },
    muzzleFlash: {
      progressRateBullet: num(mf.progressRateBullet, d.muzzleFlash.progressRateBullet),
      progressRateDefault: num(mf.progressRateDefault, d.muzzleFlash.progressRateDefault)
    },
    pulse: { progressRate: num(pulse.progressRate, d.pulse.progressRate) },
    scan: {
      targetPulseRadiusFactor: num(scan.targetPulseRadiusFactor, d.scan.targetPulseRadiusFactor),
      minDistanceForTargetPulse: num(scan.minDistanceForTargetPulse, d.scan.minDistanceForTargetPulse)
    }
  };
}

export const COMBAT_CONFIG: CombatConfig = mergeCombat(combatJson);

// ---------- Helpers ----------

export function colorHex(value: string, fallback: number): number {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
      const n = Number.parseInt(trimmed, 16);
      return Number.isFinite(n) ? n : fallback;
    }
    if (trimmed.startsWith('#')) {
      const n = Number.parseInt(trimmed.slice(1), 16);
      return Number.isFinite(n) ? n : fallback;
    }
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : fallback;
  }
  if (typeof (value as unknown) === 'number' && Number.isFinite(value as unknown as number)) {
    return value as unknown as number;
  }
  return fallback;
}

export function durationForDistance(
  modeKey: string,
  distance: number,
  strategic: boolean
): number {
  const mode = COMBAT_CONFIG.projectileDuration[modeKey] ?? COMBAT_CONFIG.projectileDuration.bomb_default;
  const band = strategic ? mode.strategic : mode.normal;
  const divisor = band.distDivisor > 0 ? band.distDivisor : 1;
  return Math.max(band.min, Math.min(band.max, distance / divisor));
}

export function isStrategicScale(unitScaleMultiplier: number | undefined, threshold = COMBAT_CONFIG.strategicMapThreshold.unitScaleMultiplierBelow): boolean {
  return typeof unitScaleMultiplier === 'number' && unitScaleMultiplier < threshold;
}
