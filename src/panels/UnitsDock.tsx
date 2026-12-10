import { Crosshair, FileText, Package, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActorPack, Faction, UnitCategory } from '../core/types';
import { sanitizeAssetUrl } from '../packs/packSchema';
import { getSharedUnit3DStudio } from '../renderer3d/unit3dStudio';

interface UnitsDockProps {
  open: boolean;
  onToggleOpen: () => void;
  cinematicCamera?: boolean;
  actors: ActorPack[];
  activeTool: string;
  onSelectTool: (toolId: string) => void;
  onInspectActor?: (actor: ActorPack) => void;
  sandboxFaction: Faction;
  onChangeFaction: (f: Faction) => void;
  toolScales: Record<string, number>;
  onChangeToolScale: (toolId: string, scale: number) => void;
}

const CATEGORIES: Array<{ id: 'all' | UnitCategory; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'infantry', label: 'مشاة' },
  { id: 'armor', label: 'آليات' },
  { id: 'naval', label: 'بحرية' },
  { id: 'air', label: 'جوية' },
  { id: 'building', label: 'منشآت' }
];

function actorPreviewSrc(svg: string): string {
  const safe = sanitizeAssetUrl(svg);
  if (!safe) return '';
  if (safe.startsWith('<svg')) {
    return `data:image/svg+xml;utf8,${encodeURIComponent(safe)}`;
  }
  return safe;
}

export function UnitsDock({
  open,
  onToggleOpen,
  cinematicCamera = false,
  actors,
  activeTool,
  onSelectTool,
  onInspectActor,
  sandboxFaction,
  onChangeFaction,
  toolScales,
  onChangeToolScale
}: UnitsDockProps) {
  const [category, setCategory] = useState<'all' | UnitCategory>('all');
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const thumbMapRef = useRef(thumbMap);
  thumbMapRef.current = thumbMap;

  const filteredActors = useMemo(
    () =>
      category === 'all'
        ? actors
        : actors.filter((a) => (a.ability?.category ?? 'armor') === category),
    [actors, category]
  );

  const activeActor = activeTool !== 'select' ? actors.find((a) => a.id === activeTool) : undefined;
  const activePlacementScale = activeActor ? (toolScales[activeActor.id] ?? 1.0) : 1.0;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let rafId = 0;
    const studio3D = getSharedUnit3DStudio();
    const pending = filteredActors.filter((actor) => !thumbMapRef.current[`${actor.id}|${sandboxFaction}`]);
    if (pending.length === 0) return;

    let idx = 0;
    const batchSize = studio3D.isSoftwareGl ? 1 : 3;
    const step = () => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      const end = Math.min(pending.length, idx + batchSize);
      for (; idx < end; idx++) {
        const actor = pending[idx];
        const url = studio3D.renderThumbnailDataUrl(actor.id, sandboxFaction, actor.kind);
        updates[`${actor.id}|${sandboxFaction}`] = url || actorPreviewSrc(actor.svg);
      }
      if (Object.keys(updates).length > 0) {
        setThumbMap((prev) => ({ ...prev, ...updates }));
      }
      if (idx < pending.length) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [open, filteredActors, sandboxFaction]);

  return (
    <div
      dir="ltr"
      className={`fixed left-2 ${cinematicCamera ? 'top-[64px]' : 'top-14'} z-35 flex flex-col items-start pointer-events-none transition-[top] duration-200`}
    >
      {/* زر فتح لوحة الوحدات */}
      <button
        type="button"
        id="unitsDockToggle"
        aria-label="الآليات والوحدات"
        aria-expanded={open}
        onClick={onToggleOpen}
        className={`pointer-events-auto min-h-[44px] min-w-[44px] px-3 flex items-center gap-2 rounded-xl border shadow-xl transition-colors whitespace-nowrap shrink-0 ${
          open || activeTool !== 'select'
            ? 'bg-sky-600 border-sky-400 text-white'
            : 'bg-slate-950 border-slate-700 text-slate-100 hover:bg-slate-900'
        }`}
      >
        <Package className="w-5 h-5 shrink-0" />
        <span className="text-xs font-semibold hidden sm:inline">الوحدات</span>
      </button>

      {/* لوحة الوحدات */}
      {open && (
        <section
          id="unitsDockDrawer"
          dir="rtl"
          aria-label="قائمة الوحدات"
          className={`pointer-events-auto mt-2 w-[min(352px,calc(100vw-16px))] ${
            cinematicCamera ? 'max-h-[calc(100dvh-204px)]' : 'max-h-[calc(100dvh-168px)]'
          } flex flex-col bg-slate-950 border border-slate-700 rounded-xl shadow-2xl overflow-hidden`}
        >
          <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Package className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="text-xs font-bold text-slate-100 truncate">الوحدات والآليات</h2>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {activeTool !== 'select' && (
                <button
                  type="button"
                  onClick={() => onSelectTool('select')}
                  className="px-2 py-1 text-[11px] font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 whitespace-nowrap"
                >
                  تحديد
                </button>
              )}
              <button
                type="button"
                aria-label="إغلاق قائمة الوحدات"
                onClick={onToggleOpen}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* اختيار الفصيل */}
          <div className="px-2.5 py-2 border-b border-slate-800 grid grid-cols-3 gap-1.5 shrink-0">
            {(
              [
                { id: 'blue', label: 'أزرق', cls: 'bg-sky-600 border-sky-400 text-white' },
                { id: 'red', label: 'أحمر', cls: 'bg-red-600 border-red-400 text-white' },
                { id: 'neutral', label: 'محايد', cls: 'bg-slate-600 border-slate-400 text-white' }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeFaction(f.id)}
                className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  sandboxFaction === f.id
                    ? f.cls
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* تبويبات الفئات */}
          <div className="px-2.5 py-1.5 border-b border-slate-800 flex flex-wrap items-center gap-1 shrink-0">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === c.id
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/60'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* شريط حجم الآلية قبل الإنزال */}
          {activeActor && (
            <div className="px-3 py-1.5 bg-sky-950/60 border-b border-sky-800/60 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-sky-200 truncate">
                اضغط الخريطة لوضع: <strong>{activeActor.label}</strong>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="range"
                  aria-label="حجم الآلية"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={activePlacementScale}
                  onChange={(e) => onChangeToolScale(activeActor.id, parseFloat(e.target.value))}
                  className="w-16 accent-sky-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular-nums text-sky-300 w-8 text-center">
                  {activePlacementScale.toFixed(1)}x
                </span>
              </div>
            </div>
          )}

          {/* قائمة الوحدات */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredActors.length === 0 ? (
              <div className="p-4 text-center space-y-2.5">
                <p className="text-xs text-slate-400 leading-relaxed">
                  {category === 'building'
                    ? 'لا توجد منشآت مضافة في هذا القسم حالياً، وهو مهيأ لإضافة منشآت مستقبلية.'
                    : 'لا توجد وحدات مطابقة لهذا التصنيف.'}
                </p>
                {category !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setCategory('all')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 whitespace-nowrap"
                  >
                    عرض كل الوحدات
                  </button>
                )}
              </div>
            ) : (
              filteredActors.map((actor) => {
                const selected = activeTool === actor.id;
                const preview = thumbMap[`${actor.id}|${sandboxFaction}`] ?? actorPreviewSrc(actor.svg);
                return (
                  <div
                    key={actor.id}
                    className={`w-full rounded-lg border flex items-stretch gap-1 p-1 transition-colors ${
                      selected
                        ? 'bg-sky-900/60 border-sky-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      data-actor-id={actor.id}
                      onClick={() => onSelectTool(selected ? 'select' : actor.id)}
                      className="flex-1 min-w-0 min-h-[44px] px-1.5 py-1 flex items-center gap-2.5 text-right rounded-md hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="w-10 h-9 rounded-md bg-slate-950 border border-slate-800 flex items-center justify-center p-1 shrink-0">
                        {preview ? (
                          <img src={preview} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <Crosshair className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-100 truncate">{actor.label}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {actor.identity?.codeName && (
                            <span dir="ltr" className="font-mono text-slate-300">
                              {actor.identity.codeName}
                            </span>
                          )}
                          {actor.identity?.codeName && actor.ability && (
                            <span aria-hidden="true"> · </span>
                          )}
                          {actor.ability && <span>{actor.ability.label}</span>}
                        </div>
                      </div>
                    </button>
                    {actor.identity && onInspectActor && (
                      <button
                        type="button"
                        aria-label={`بطاقة الهوية: ${actor.label}`}
                        title="عرض بطاقة الهوية"
                        onClick={() => onInspectActor(actor)}
                        className="px-2.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-sky-300 hover:text-sky-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>الهوية</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
