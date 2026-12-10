import { clampTiltDeg, normalizeAngleDeg } from './cameraTransform';
import { CameraMotionSettings, CameraPresetRecord } from './types';

export const DEFAULT_CAMERA_MOTION_SETTINGS: CameraMotionSettings = {
  bearingDeg: 0,
  tiltDeg: 0,
  defaultZoom: 1.0,
  posSmoothing: 3.0,
  zoomSmoothing: 2.5,
  minZoomMul: 1.0,
  maxZoomMul: 2.25,
  aftermathHoldSec: 1.45,
  leadWeight: 0.42,
  manualPauseSec: 4.0,
  shakeIntensity: 1.0
};

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CODE_LIKE_KEYS = new Set(['evaluate', 'update', 'onInteract', 'code', 'script']);

function findDangerousKey(val: unknown, seen = new WeakSet<object>()): string | null {
  if (typeof val !== 'object' || val === null) return null;
  if (seen.has(val)) return null;
  seen.add(val);

  if (Array.isArray(val)) {
    for (const item of val) {
      const hit = findDangerousKey(item, seen);
      if (hit) return hit;
    }
    return null;
  }

  for (const key of Object.getOwnPropertyNames(val)) {
    if (DANGEROUS_KEYS.has(key)) return key;
    const hit = findDangerousKey((val as Record<string, unknown>)[key], seen);
    if (hit) return hit;
  }
  return null;
}

export function sanitizeCameraMotionSettings(
  partial?: Partial<CameraMotionSettings> | null
): CameraMotionSettings {
  const src = partial ?? {};
  const num = (v: unknown, fallback: number, min: number, max: number): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.max(min, Math.min(max, v));
  };
  const minZoomMul = num(src.minZoomMul, DEFAULT_CAMERA_MOTION_SETTINGS.minZoomMul, 0.7, 2.2);
  const maxZoomMul = Math.max(minZoomMul, num(src.maxZoomMul, DEFAULT_CAMERA_MOTION_SETTINGS.maxZoomMul, 1.0, 3.8));
  return {
    bearingDeg: normalizeAngleDeg(
      typeof src.bearingDeg === 'number' && Number.isFinite(src.bearingDeg)
        ? src.bearingDeg
        : DEFAULT_CAMERA_MOTION_SETTINGS.bearingDeg
    ),
    tiltDeg: clampTiltDeg(
      typeof src.tiltDeg === 'number' && Number.isFinite(src.tiltDeg)
        ? src.tiltDeg
        : DEFAULT_CAMERA_MOTION_SETTINGS.tiltDeg
    ),
    defaultZoom: num(src.defaultZoom, DEFAULT_CAMERA_MOTION_SETTINGS.defaultZoom, 0.35, 4.5),
    posSmoothing: num(src.posSmoothing, DEFAULT_CAMERA_MOTION_SETTINGS.posSmoothing, 0.5, 14.0),
    zoomSmoothing: num(src.zoomSmoothing, DEFAULT_CAMERA_MOTION_SETTINGS.zoomSmoothing, 0.5, 12.0),
    minZoomMul,
    maxZoomMul,
    aftermathHoldSec: num(src.aftermathHoldSec, DEFAULT_CAMERA_MOTION_SETTINGS.aftermathHoldSec, 0.2, 5.0),
    leadWeight: num(src.leadWeight, DEFAULT_CAMERA_MOTION_SETTINGS.leadWeight, 0.0, 1.0),
    manualPauseSec: num(src.manualPauseSec, DEFAULT_CAMERA_MOTION_SETTINGS.manualPauseSec, 0.5, 12.0),
    shakeIntensity: num(src.shakeIntensity, DEFAULT_CAMERA_MOTION_SETTINGS.shakeIntensity, 0.0, 2.5)
  };
}

export type CinematicMoodId = 'standard' | 'action' | 'drama' | 'fear' | 'anxiety';

export interface CinematicMoodProfile {
  id: string;
  mood: CinematicMoodId;
  shortLabel: string;
  tintColor: number;
  tintAlpha: number;
  vignetteColor: number;
  vignetteAlpha: number;
  borderHairlineColor: number;
  borderHairlineAlpha: number;
  handheldSwayAmp: number;
  handheldSwayFreq: number;
  zoomBreathAmp: number;
  pulseRate: number;
}

export const BUILT_IN_CAMERA_PRESETS: CameraPresetRecord[] = [
  {
    id: 'preset_standard',
    name: 'الوضع القياسي المتوازن',
    description: 'حركة ناعمة متوازنة بين نظرة الخريطة العامة وتتبع الأحداث.',
    source: 'builtin',
    settings: { ...DEFAULT_CAMERA_MOTION_SETTINGS },
    updatedAt: 1
  },
  {
    id: 'preset_action',
    name: 'أكشن ومطاردة',
    description: 'ملاحقة سريعة للصواريخ والاشتباكات مع ارتجاج قوي عند الانفجارات وزاوية هجومية.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      bearingDeg: 14,
      tiltDeg: 32,
      defaultZoom: 1.48,
      posSmoothing: 7.4,
      zoomSmoothing: 4.9,
      minZoomMul: 1.15,
      maxZoomMul: 2.75,
      aftermathHoldSec: 0.95,
      leadWeight: 0.68,
      manualPauseSec: 3.0,
      shakeIntensity: 1.95
    },
    updatedAt: 2
  },
  {
    id: 'preset_drama',
    name: 'دراما ملحمي',
    description: 'انسيابية بطيئة واسعة الزاوية بعمق 2.5D وتريّث مهيب بعد كل ضربة.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      bearingDeg: -22,
      tiltDeg: 44,
      defaultZoom: 1.25,
      posSmoothing: 2.05,
      zoomSmoothing: 1.65,
      minZoomMul: 1.0,
      maxZoomMul: 2.15,
      aftermathHoldSec: 2.9,
      leadWeight: 0.34,
      manualPauseSec: 4.5,
      shakeIntensity: 0.85
    },
    updatedAt: 3
  },
  {
    id: 'preset_fear',
    name: 'خوف ورعب',
    description: 'تقريب خانق مضطرب مع هالة قاتمة وارتجاف يدوي بطيء وصدمة عنيفة عند الخطر.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      bearingDeg: -12,
      tiltDeg: 39,
      defaultZoom: 1.72,
      posSmoothing: 2.45,
      zoomSmoothing: 2.1,
      minZoomMul: 1.32,
      maxZoomMul: 3.15,
      aftermathHoldSec: 2.1,
      leadWeight: 0.28,
      manualPauseSec: 3.5,
      shakeIntensity: 2.15
    },
    updatedAt: 4
  },
  {
    id: 'preset_anxiety',
    name: 'قلق وتوتر',
    description: 'ترقّب متوتر سريع التنقّل بين التهديدات مع ارتجاف عصبي وإطار مشدود.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      bearingDeg: 19,
      tiltDeg: 28,
      defaultZoom: 1.56,
      posSmoothing: 5.6,
      zoomSmoothing: 4.1,
      minZoomMul: 1.18,
      maxZoomMul: 2.65,
      aftermathHoldSec: 0.72,
      leadWeight: 0.58,
      manualPauseSec: 3.0,
      shakeIntensity: 1.5
    },
    updatedAt: 5
  },
  {
    id: 'preset_cinematic_3d',
    name: 'درامي مائل 2.5D',
    description: 'منظور تكتيكي مائل 38° مع تتبع سريع للضربات والصواريخ.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      bearingDeg: -18,
      tiltDeg: 38,
      defaultZoom: 1.4,
      posSmoothing: 4.2,
      zoomSmoothing: 3.2,
      maxZoomMul: 2.5,
      aftermathHoldSec: 1.85,
      shakeIntensity: 1.35
    },
    updatedAt: 6
  },
  {
    id: 'preset_recon_lock',
    name: 'استطلاع وملاحقة سريعة',
    description: 'استجابة فائقة لتتبع المقاتلات والصواريخ بدون اهتزاز.',
    source: 'builtin',
    settings: {
      ...DEFAULT_CAMERA_MOTION_SETTINGS,
      tiltDeg: 22,
      defaultZoom: 1.65,
      posSmoothing: 6.4,
      zoomSmoothing: 4.5,
      minZoomMul: 1.15,
      maxZoomMul: 2.8,
      aftermathHoldSec: 0.9,
      leadWeight: 0.65,
      shakeIntensity: 0.45
    },
    updatedAt: 7
  }
];

const MOOD_PROFILES: Record<string, CinematicMoodProfile> = {
  preset_standard: {
    id: 'preset_standard',
    mood: 'standard',
    shortLabel: 'قياسي',
    tintColor: 0x000000,
    tintAlpha: 0,
    vignetteColor: 0x020617,
    vignetteAlpha: 0.14,
    borderHairlineColor: 0xf59e0b,
    borderHairlineAlpha: 0.36,
    handheldSwayAmp: 0,
    handheldSwayFreq: 0,
    zoomBreathAmp: 0,
    pulseRate: 0
  },
  preset_action: {
    id: 'preset_action',
    mood: 'action',
    shortLabel: 'أكشن',
    tintColor: 0x260904,
    tintAlpha: 0.08,
    vignetteColor: 0x1a0505,
    vignetteAlpha: 0.3,
    borderHairlineColor: 0xef4444,
    borderHairlineAlpha: 0.5,
    handheldSwayAmp: 1.35,
    handheldSwayFreq: 4.4,
    zoomBreathAmp: 0.008,
    pulseRate: 0
  },
  preset_drama: {
    id: 'preset_drama',
    mood: 'drama',
    shortLabel: 'دراما',
    tintColor: 0x120c1a,
    tintAlpha: 0.1,
    vignetteColor: 0x090714,
    vignetteAlpha: 0.38,
    borderHairlineColor: 0xd97706,
    borderHairlineAlpha: 0.48,
    handheldSwayAmp: 0.35,
    handheldSwayFreq: 1.2,
    zoomBreathAmp: 0.012,
    pulseRate: 0
  },
  preset_fear: {
    id: 'preset_fear',
    mood: 'fear',
    shortLabel: 'خوف',
    tintColor: 0x020a14,
    tintAlpha: 0.2,
    vignetteColor: 0x010308,
    vignetteAlpha: 0.58,
    borderHairlineColor: 0x475569,
    borderHairlineAlpha: 0.55,
    handheldSwayAmp: 2.5,
    handheldSwayFreq: 2.3,
    zoomBreathAmp: 0.024,
    pulseRate: 1.8
  },
  preset_anxiety: {
    id: 'preset_anxiety',
    mood: 'anxiety',
    shortLabel: 'قلق',
    tintColor: 0x171103,
    tintAlpha: 0.12,
    vignetteColor: 0x0f0b02,
    vignetteAlpha: 0.42,
    borderHairlineColor: 0xeab308,
    borderHairlineAlpha: 0.52,
    handheldSwayAmp: 2.1,
    handheldSwayFreq: 6.8,
    zoomBreathAmp: 0.016,
    pulseRate: 3.6
  },
  preset_cinematic_3d: {
    id: 'preset_cinematic_3d',
    mood: 'drama',
    shortLabel: 'مائل 3D',
    tintColor: 0x100c18,
    tintAlpha: 0.07,
    vignetteColor: 0x060813,
    vignetteAlpha: 0.28,
    borderHairlineColor: 0xf59e0b,
    borderHairlineAlpha: 0.42,
    handheldSwayAmp: 0.4,
    handheldSwayFreq: 1.5,
    zoomBreathAmp: 0,
    pulseRate: 0
  },
  preset_recon_lock: {
    id: 'preset_recon_lock',
    mood: 'standard',
    shortLabel: 'استطلاع',
    tintColor: 0x03111c,
    tintAlpha: 0.06,
    vignetteColor: 0x020812,
    vignetteAlpha: 0.2,
    borderHairlineColor: 0x38bdf8,
    borderHairlineAlpha: 0.45,
    handheldSwayAmp: 0,
    handheldSwayFreq: 0,
    zoomBreathAmp: 0,
    pulseRate: 0
  }
};

export function getCameraPresetById(presetId?: string | null): CameraPresetRecord {
  const found = presetId ? BUILT_IN_CAMERA_PRESETS.find((p) => p.id === presetId) : undefined;
  return found ?? BUILT_IN_CAMERA_PRESETS[0];
}

export function getCinematicMoodProfile(presetId?: string | null): CinematicMoodProfile {
  return (presetId && MOOD_PROFILES[presetId]) || MOOD_PROFILES.preset_standard;
}

export type CameraPresetParseResult =
  | {
      ok: true;
      settings: CameraMotionSettings;
      metadata: {
        name?: string;
        description?: string;
      };
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Parses and validates camera motion preset settings from JSON only.
 * Rejects executable code payloads, prototype-pollution keys, and non-JSON input.
 */
export function parseCameraPresetJson(rawJson: string): CameraPresetParseResult {
  const trimmed = typeof rawJson === 'string' ? rawJson.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'الرجاء إدخال إعدادات الكاميرا بصيغة JSON صالحة.' };
  }
  if (trimmed.length > 24_000) {
    return { ok: false, error: 'حجم ملف الإعدادات يتجاوز الحد المسموح (24 كيلوبايت).' };
  }
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return { ok: false, error: 'يُسمح بإعدادات JSON فقط (كائن يبدأ بـ { وينتهي بـ }).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'تنسيق JSON غير صالح لإعدادات الكاميرا.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'يجب أن يكون جذر إعدادات الكاميرا كائن JSON.' };
  }

  const dangerousKey = findDangerousKey(parsed);
  if (dangerousKey) {
    return { ok: false, error: `المفتاح "${dangerousKey}" مرفوض لأسباب أمنية.` };
  }

  const obj = parsed as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (CODE_LIKE_KEYS.has(key)) {
      return { ok: false, error: `تنفيذ الشيفرات عبر "${key}" غير مدعوم؛ يُسمح بإعدادات JSON فقط.` };
    }
  }

  const settingsCandidate =
    obj.settings !== undefined ? obj.settings : obj;

  if (!settingsCandidate || typeof settingsCandidate !== 'object' || Array.isArray(settingsCandidate)) {
    return { ok: false, error: 'حقل settings يجب أن يكون كائن إعدادات JSON.' };
  }

  const settingsObj = settingsCandidate as Record<string, unknown>;
  for (const key of Object.keys(settingsObj)) {
    if (CODE_LIKE_KEYS.has(key)) {
      return { ok: false, error: `تنفيذ الشيفرات عبر "${key}" غير مدعوم؛ يُسمح بإعدادات JSON فقط.` };
    }
  }

  const settings = sanitizeCameraMotionSettings(settingsObj as Partial<CameraMotionSettings>);
  return {
    ok: true,
    settings,
    metadata: {
      name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : undefined,
      description:
        typeof obj.description === 'string' && obj.description.trim() ? obj.description.trim() : undefined
    }
  };
}
