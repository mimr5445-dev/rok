import { Faction, UnitKind } from '../core/types';

export interface Unit3DRenderKeyParams {
  actorId: string;
  faction: Faction;
  screenHeadingRad: number;
  cameraPitchDeg: number;
  bankRad: number;
  animPhaseRad: number;
  pitchRad?: number;
  recoilStep?: number;
}

export function normalizeRad(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  let r = rad % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

/**
 * Computes the 3D elevation camera pitch (degrees above horizontal ground plane).
 * Even at camTiltDeg = 0° (top-down map mode), keeps a 3/4 tactical 3D angle so
 * vehicles, aircraft, ships, and buildings reveal clear 3D depth, height, and shading.
 * As the map tilts obliquely toward 52°, the 3D camera lowers smoothly toward horizon view.
 */
export function computeUnit3DCameraPitchDeg(camTiltDeg: number, kind: UnitKind): number {
  const safeTilt = Number.isFinite(camTiltDeg) ? Math.max(0, Math.min(52, camTiltDeg)) : 0;
  const t = safeTilt / 52;
  if (kind === 'air') {
    // 44° at flat map -> 16° at max tilt
    return 44 - t * 28;
  }
  if (kind === 'building') {
    // 40° architectural isometric -> 18° at max tilt
    return 40 - t * 22;
  }
  if (kind === 'person') {
    // 34° -> 14° so soldiers/diplomats stand clearly upright
    return 34 - t * 20;
  }
  // Vehicles & ships: 42° -> 15°
  return 42 - t * 27;
}

/**
 * Converts entity heading in map space + map world rotation into screen-space heading (radians).
 * 0 = facing screen right (+X), +PI/2 = facing screen down (+Z in Three.js).
 */
export function computeUnit3DScreenHeadingRad(entityAngleRad: number, worldRotationRad: number): number {
  const e = Number.isFinite(entityAngleRad) ? entityAngleRad : 0;
  const w = Number.isFinite(worldRotationRad) ? worldRotationRad : 0;
  return normalizeRad(e + w);
}

/**
 * Quantizes pose parameters into a compact cache key so static units reuse cached 3D renders
 * and moving units stay crisp without redundant GPU draw calls.
 */
export function quantizeUnit3DRenderKey(params: Unit3DRenderKeyParams): string {
  const yawDeg = Math.round(((normalizeRad(params.screenHeadingRad) * 180) / Math.PI) / 2) * 2;
  const yawWrapped = ((yawDeg % 360) + 360) % 360;
  const pitchQ = Math.round(params.cameraPitchDeg / 2) * 2;
  const bankDeg = Number.isFinite(params.bankRad) ? (params.bankRad * 180) / Math.PI : 0;
  const bankQ = Math.max(-42, Math.min(42, Math.round(bankDeg / 3) * 3));
  const animDeg = Math.round(((normalizeRad(params.animPhaseRad) * 180) / Math.PI) / 18) * 18;
  const animQ = ((animDeg % 360) + 360) % 360;
  const noseDeg = Number.isFinite(params.pitchRad) ? ((params.pitchRad ?? 0) * 180) / Math.PI : 0;
  const noseQ = Math.max(-60, Math.min(60, Math.round(noseDeg / 4) * 4));
  const recoilQ = Number.isFinite(params.recoilStep)
    ? Math.max(0, Math.min(3, Math.round(params.recoilStep ?? 0)))
    : 0;
  const extra = `${noseQ !== 0 ? `|pt${noseQ}` : ''}${recoilQ !== 0 ? `|r${recoilQ}` : ''}`;
  return `${params.actorId}|${params.faction}|y${yawWrapped}|p${pitchQ}|b${bankQ}|a${animQ}${extra}`;
}

export function decodeQuantizedPose(params: Unit3DRenderKeyParams): {
  yawRad: number;
  pitchDeg: number;
  bankRad: number;
  animRad: number;
  pitchRad: number;
  recoilStep: number;
} {
  const yawDeg = Math.round(((normalizeRad(params.screenHeadingRad) * 180) / Math.PI) / 2) * 2;
  const pitchDeg = Math.round(params.cameraPitchDeg / 2) * 2;
  const bankDeg = Math.max(
    -42,
    Math.min(42, Math.round(((Number.isFinite(params.bankRad) ? params.bankRad : 0) * 180) / Math.PI / 3) * 3)
  );
  const animDeg = Math.round(((normalizeRad(params.animPhaseRad) * 180) / Math.PI) / 18) * 18;
  const noseDeg = Number.isFinite(params.pitchRad) ? ((params.pitchRad ?? 0) * 180) / Math.PI : 0;
  const noseQ = Math.max(-60, Math.min(60, Math.round(noseDeg / 4) * 4));
  const recoilQ = Number.isFinite(params.recoilStep)
    ? Math.max(0, Math.min(3, Math.round(params.recoilStep ?? 0)))
    : 0;
  return {
    yawRad: (yawDeg * Math.PI) / 180,
    pitchDeg,
    bankRad: (bankDeg * Math.PI) / 180,
    animRad: (animDeg * Math.PI) / 180,
    pitchRad: (noseQ * Math.PI) / 180,
    recoilStep: recoilQ
  };
}

/**
 * Computes undistorted Pixi sprite scale for a 192x192 Three.js unit texture so it matches
 * the entity's logical scale while compensating for 2.5D stage Y-foreshortening.
 */
export function computeUnit3DSpriteScale(
  entityScale: number,
  textureSizePx: number,
  tiltCompY: number,
  kind: UnitKind
): { scaleX: number; scaleY: number } {
  const safeSize = Math.max(1, textureSizePx);
  const fillBoost = kind === 'ship' ? 1.24 : kind === 'building' ? 1.18 : 1.22;
  const base = (entityScale * fillBoost) / safeSize;
  const safeComp = Number.isFinite(tiltCompY) && tiltCompY > 0 ? tiltCompY : 1;
  return {
    scaleX: base,
    scaleY: base * safeComp
  };
}
