// معرّف الخريطة التفاعلية الأساسية للعالم.
// تُبقى في ملف خفيف حتى يمكن استيرادها من الواجهة والاختبارات دون تحميل محرك الرسم كاملاً.

/** الخريطة التفاعلية الأساسية الوحيدة للعالم. */
export const WORLD_LIVE_MAP_ID = 'world_live';
/** أسماء توافقية تشير إلى نفس الخريطة الأساسية. */
export const WORLD_BRIEFING_MAP_ID = WORLD_LIVE_MAP_ID;
export const WORLD_CLASSIC_MAP_ID = WORLD_LIVE_MAP_ID;

/** معرّفات الخرائط العالمية الملغاة: تُحوّل تلقائياً إلى الخريطة الأساسية. */
export const LEGACY_WORLD_MAP_IDS = new Set<string>([
  'world_pacific_briefing',
  'world_relief',
  'world_shaded_relief',
  'world_political_board'
]);

export function resolveWorldMapId(id: unknown): string {
  return typeof id === 'string' && id.trim().length > 0 && !LEGACY_WORLD_MAP_IDS.has(id)
    ? id
    : WORLD_LIVE_MAP_ID;
}
