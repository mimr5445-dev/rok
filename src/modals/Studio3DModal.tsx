import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCw,
  SlidersHorizontal,
  Sun,
  X
} from 'lucide-react';
import { ActorPack, Faction } from '../core/types';
import {
  Studio3DCameraPresetId,
  Studio3DLightingMood,
  Studio3DViewportController
} from '../renderer3d/Studio3DViewportController';
import { MaterialFinishPreset } from '../renderer3d/scene3dProceduralAssets';
import { STUDIO_3D_SCENES, Studio3DSceneId } from '../renderer3d/scene3dWorlds';
import { SUPPORTED_3D_ACTOR_IDS } from '../renderer3d/unit3dModels';

interface Studio3DModalProps {
  open: boolean;
  onClose: () => void;
  actors: ActorPack[];
  initialActorId?: string | null;
  initialFaction?: Faction;
}

const FINISH_OPTIONS: ReadonlyArray<{ id: MaterialFinishPreset; label: string }> = [
  { id: 'tactical', label: 'تكتيكي قياسي' },
  { id: 'brushed_steel', label: 'فولاذ مصقول' },
  { id: 'desert_camo', label: 'تمويه صحراوي' },
  { id: 'night_ops', label: 'عمليات ليلية' }
];

const LIGHTING_OPTIONS: ReadonlyArray<{ id: Studio3DLightingMood; label: string }> = [
  { id: 'daylight', label: 'نهار' },
  { id: 'golden_hour', label: 'غسق' },
  { id: 'night_ops', label: 'ليلي' }
];

const CAMERA_OPTIONS: ReadonlyArray<{ id: Studio3DCameraPresetId; label: string }> = [
  { id: 'three_quarter', label: '3/4' },
  { id: 'closeup', label: 'قريب' },
  { id: 'topdown', label: 'علوي' },
  { id: 'low_horizon', label: 'منخفض' }
];

const FACTION_OPTIONS: ReadonlyArray<{ id: Faction; label: string; swatch: string }> = [
  { id: 'blue', label: 'أزرق', swatch: '#38bdf8' },
  { id: 'red', label: 'أحمر', swatch: '#ef4444' },
  { id: 'neutral', label: 'محايد', swatch: '#94a3b8' }
];

export function Studio3DModal({
  open,
  onClose,
  actors,
  initialActorId,
  initialFaction = 'blue'
}: Studio3DModalProps) {
  const unitOptions = useMemo(
    () => actors.filter((a) => SUPPORTED_3D_ACTOR_IDS.has(a.id)),
    [actors]
  );

  const defaultActorId =
    initialActorId && SUPPORTED_3D_ACTOR_IDS.has(initialActorId)
      ? initialActorId
      : unitOptions.find((a) => a.id === 'patriot_sam')?.id ?? unitOptions[0]?.id ?? 'patriot_sam';

  const [sceneId, setSceneId] = useState<Studio3DSceneId>('desert_outpost');
  const [focusActorId, setFocusActorId] = useState<string>(defaultActorId);
  const [faction, setFaction] = useState<Faction>(initialFaction);
  const [finish, setFinish] = useState<MaterialFinishPreset>('tactical');
  const [lightingMood, setLightingMood] = useState<Studio3DLightingMood>('daylight');
  const [explodePct, setExplodePct] = useState<number>(0);
  const [animPlaying, setAnimPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [activeDockTab, setActiveDockTab] = useState<'scene' | 'pbr' | 'camera'>('scene');
  const [contextLost, setContextLost] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<Studio3DViewportController | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    if (initialActorId && SUPPORTED_3D_ACTOR_IDS.has(initialActorId)) {
      setFocusActorId(initialActorId);
      setSceneId('showcase');
    }
    setFaction(initialFaction);
    return () => {
      previousFocusRef.current?.focus?.();
    };
  }, [open, initialActorId, initialFaction]);

  useEffect(() => {
    if (!open || !canvasMountRef.current) return;

    setContextLost(false);
    const ctrl = new Studio3DViewportController(
      canvasMountRef.current,
      {
        sceneId,
        focusActorId,
        faction,
        finish,
        lightingMood,
        explodeTarget: explodePct / 100,
        animPlaying,
        autoRotate
      },
      {
        onSelectActorInScene: (actorId) => {
          setFocusActorId(actorId);
        },
        onContextLost: (lost) => {
          setContextLost(lost);
        }
      }
    );
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // Mount once per modal open; incremental config updates run below without recreating WebGLRenderer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !controllerRef.current) return;
    controllerRef.current.updateConfig({
      sceneId,
      focusActorId,
      faction,
      finish,
      lightingMood,
      explodeTarget: explodePct / 100,
      animPlaying,
      autoRotate
    });
  }, [open, sceneId, focusActorId, faction, finish, lightingMood, explodePct, animPlaying, autoRotate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.key === 'h' || e.key === 'H') && !editing) {
        e.preventDefault();
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeSceneMeta = STUDIO_3D_SCENES.find((s) => s.id === sceneId) ?? STUDIO_3D_SCENES[0];
  const activeActorMeta = unitOptions.find((a) => a.id === focusActorId) ?? unitOptions[0];

  return (
    <div
      id="studio3DModal"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio3d-modal-title"
      className="fixed inset-0 z-50 bg-[#080d11] text-[#edf3f5] overflow-hidden select-none"
    >
      {/* Dedicated isolated WebGL canvas container (zero sibling HUD nodes inside) */}
      <div
        ref={canvasMountRef}
        id="studio3DCanvasHost"
        className="absolute inset-0 w-full h-full"
        aria-label="منصة العرض ثلاثي الأبعاد التفاعلي"
      />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080d11]/95 p-6 text-center">
          <div className="max-w-md bg-[#0c1214] border border-[#38515c] rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-[#63c7d6]">تم تعليق سياق WebGL مؤقتاً</h3>
            <p className="text-xs text-[#94a8b0] leading-relaxed">
              تتم استعادة العرض ثلاثي الأبعاد تلقائياً. يمكنك إعادة فتح المشهد أو إغلاق النافذة للعودة إلى الخريطة.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-lg bg-[#63c7d6] text-[#081214] font-bold text-xs"
            >
              إغلاق العرض
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top Bar — 100% unobstructed center viewport, zero static pills */}
      <header className="pointer-events-none fixed top-3 inset-x-3 z-20 flex items-center justify-between gap-4">
        <div className="pointer-events-auto bg-[#0c1214]/90 border border-[#213138] rounded-xl px-3.5 py-2 flex items-center gap-3 min-w-0 max-w-[calc(100vw-80px)]">
          <div className="min-w-0">
            <h2
              id="studio3d-modal-title"
              className="text-sm font-bold text-[#edf3f5] truncate"
            >
              استوديو المشاهد والنماذج ثلاثية الأبعاد
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94a8b0] truncate">
              <span>{activeSceneMeta.titleAr}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#63c7d6] font-medium">
                {activeActorMeta?.label ?? focusActorId}
              </span>
              <span aria-hidden="true">·</span>
              <span>عرض PBR تفاعلي</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          id="closeStudio3DBtn"
          onClick={onClose}
          aria-label="إغلاق استوديو العرض ثلاثي الأبعاد"
          className="pointer-events-auto min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#0c1214]/92 hover:bg-[#152024] border border-[#38515c] text-[#edf3f5] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">إغلاق</span>
        </button>
      </header>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion, no backdrop-blur over WebGL) */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(940px,95vw)] flex flex-col items-center transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%+18px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          id="toggleStudio3DDockBtn"
          aria-expanded={!dockCollapsed}
          onClick={() => setDockCollapsed((v) => !v)}
          className={`min-h-[38px] px-4 rounded-t-xl border border-b-0 border-[#38515c] bg-[#0c1214]/94 hover:bg-[#152024] text-xs font-semibold text-[#edf3f5] inline-flex items-center gap-2 whitespace-nowrap transition-transform ${
            dockCollapsed ? '-translate-y-12 rounded-xl border-b shadow-xl' : ''
          }`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-4 h-4 text-[#63c7d6]" />
              <span>إظهار أدوات المشهد [H]</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4 text-[#94a8b0]" />
              <span>إخفاء التحكم [H]</span>
            </>
          )}
        </button>

        <section
          id="studio3DBottomDock"
          aria-label="أدوات التحكم في المشهد ثلاثي الأبعاد"
          className="w-full bg-[#0c1214]/94 border border-[#38515c] rounded-2xl p-3 sm:p-3.5 shadow-2xl space-y-2.5"
        >
          {/* Compact Dock Tab Switcher + Quick Animation Playback */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#213138] pb-2">
            <div className="flex items-center gap-1 bg-[#111a1e] p-1 rounded-lg border border-[#213138]">
              <button
                type="button"
                id="dockTab_scene"
                onClick={() => setActiveDockTab('scene')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeDockTab === 'scene'
                    ? 'bg-[#63c7d6] text-[#081214]'
                    : 'text-[#94a8b0] hover:text-[#edf3f5]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>المشهد والوحدات</span>
              </button>
              <button
                type="button"
                id="dockTab_pbr"
                onClick={() => setActiveDockTab('pbr')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeDockTab === 'pbr'
                    ? 'bg-[#63c7d6] text-[#081214]'
                    : 'text-[#94a8b0] hover:text-[#edf3f5]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>المواد PBR والإضاءة</span>
              </button>
              <button
                type="button"
                id="dockTab_camera"
                onClick={() => setActiveDockTab('camera')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeDockTab === 'camera'
                    ? 'bg-[#63c7d6] text-[#081214]'
                    : 'text-[#94a8b0] hover:text-[#edf3f5]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>التفكيك والكاميرا</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="studio3DAnimToggleBtn"
                aria-pressed={animPlaying}
                onClick={() => setAnimPlaying((v) => !v)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  animPlaying
                    ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                    : 'bg-[#152024] border-[#38515c] text-[#94a8b0] hover:text-[#edf3f5]'
                }`}
              >
                {animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{animPlaying ? 'إيقاف الحركة' : 'تشغيل الحركة'}</span>
              </button>

              <button
                type="button"
                id="studio3DRotateToggleBtn"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  autoRotate
                    ? 'bg-[#e8b954] border-[#e8b954] text-[#081214]'
                    : 'bg-[#152024] border-[#38515c] text-[#94a8b0] hover:text-[#edf3f5]'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>دوران آلي</span>
              </button>
            </div>
          </div>

          {/* Tab 1: Scene & Procedural Unit Selection */}
          {activeDockTab === 'scene' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="md:col-span-8 flex flex-wrap items-center gap-1.5">
                {STUDIO_3D_SCENES.map((sc) => {
                  const selected = sceneId === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      id={`scene3DOption_${sc.id}`}
                      aria-pressed={selected}
                      onClick={() => setSceneId(sc.id)}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        selected
                          ? 'bg-[#63c7d6] border-[#63c7d6] text-[#081214]'
                          : 'bg-[#152024] hover:bg-[#1c2a30] border-[#213138] text-[#edf3f5]'
                      }`}
                    >
                      {sc.titleAr}
                    </button>
                  );
                })}
              </div>

              <div className="md:col-span-4 flex items-center gap-2">
                <label htmlFor="unit3DSelector" className="text-xs text-[#94a8b0] whitespace-nowrap shrink-0">
                  النموذج:
                </label>
                <select
                  id="unit3DSelector"
                  value={focusActorId}
                  onChange={(e) => setFocusActorId(e.target.value)}
                  className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg bg-[#152024] border border-[#38515c] text-xs font-semibold text-[#edf3f5]"
                >
                  {unitOptions.map((actor) => (
                    <option key={actor.id} value={actor.id}>
                      {actor.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Tab 2: PBR Material Finishes, Faction & Studio Lighting */}
          {activeDockTab === 'pbr' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#94a8b0] ml-1">التشطيب:</span>
                {FINISH_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    id={`finish3DOption_${opt.id}`}
                    aria-pressed={finish === opt.id}
                    onClick={() => setFinish(opt.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      finish === opt.id
                        ? 'bg-[#63c7d6] border-[#63c7d6] text-[#081214]'
                        : 'bg-[#152024] hover:bg-[#1c2a30] border-[#213138] text-[#edf3f5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                  {FACTION_OPTIONS.map((fac) => (
                    <button
                      key={fac.id}
                      type="button"
                      id={`faction3DOption_${fac.id}`}
                      aria-pressed={faction === fac.id}
                      onClick={() => setFaction(fac.id)}
                      className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        faction === fac.id
                          ? 'bg-[#163840] border-[#63c7d6] text-[#edf3f5]'
                          : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: fac.swatch }}
                        aria-hidden="true"
                      />
                      <span>{fac.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  {LIGHTING_OPTIONS.map((mood) => (
                    <button
                      key={mood.id}
                      type="button"
                      id={`light3DOption_${mood.id}`}
                      aria-pressed={lightingMood === mood.id}
                      onClick={() => setLightingMood(mood.id)}
                      className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        lightingMood === mood.id
                          ? 'bg-[#e8b954] border-[#e8b954] text-[#081214]'
                          : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                      }`}
                    >
                      {mood.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Smooth Exploded View & Damped Camera Presets */}
          {activeDockTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex-1 min-w-[220px] flex items-center gap-3 bg-[#152024] border border-[#213138] rounded-lg px-3 py-2">
                <span className="text-xs font-semibold text-[#edf3f5] whitespace-nowrap">
                  التفكيك المعماري
                </span>
                <input
                  id="explode3DSlider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={explodePct}
                  onChange={(e) => setExplodePct(Number(e.target.value))}
                  aria-label="نسبة التفكيك المعماري للوحدة"
                  className="flex-1 accent-[#63c7d6] cursor-pointer"
                />
                <span dir="ltr" className="font-mono tabular-nums text-xs font-bold text-[#63c7d6] w-10 text-left">
                  {explodePct}%
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#94a8b0] inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  <span>الكاميرا:</span>
                </span>
                {CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    id={`cam3DPreset_${cam.id}`}
                    onClick={() => controllerRef.current?.setCameraPreset(cam.id, false)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-xs font-semibold text-[#edf3f5] whitespace-nowrap shrink-0 transition-colors"
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
