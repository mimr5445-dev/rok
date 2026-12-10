import React from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  Film,
  Globe2,
  Layers,
  Maximize2,
  Pause,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import {
  BUILT_IN_CAMERA_PRESETS,
  getCameraPresetById,
  getCinematicMoodProfile
} from '../core/cameraBehaviorRuntime';
import { CAMERA_ANGLE_PRESETS, MAX_TILT_DEG, clampTiltDeg, normalizeAngleDeg } from '../core/cameraTransform';
import { GeoRegionItem, MapPack } from '../core/types';
import { StudioRenderer } from '../renderer/studioRenderer';
import { StudioHudState } from './studioAppTypes';

export interface StudioTopHudProps {
  activeMap: MapPack;
  availableMaps: MapPack[];
  mapPickerOpen: boolean;
  onToggleMapPicker: () => void;
  onCloseMapPicker: () => void;
  onSelectMap: (mapId: string) => void;
  topHudExpanded: boolean;
  onToggleTopHud: () => void;
  cinematicCamera: boolean;
  onToggleCinematicCamera: () => void;
  cinematicPresetId: string;
  cinematicPresetsOpen: boolean;
  onToggleCinematicPresets: () => void;
  onCloseCinematicPresets: () => void;
  onSelectCinematicPreset: (presetId: string) => void;
  anglesOpen: boolean;
  onToggleAngles: () => void;
  onCloseAngles: () => void;
  cameraAngles: { bearingDeg: number; tiltDeg: number };
  selectedRegionId: string | null;
  selectedRegionObj: GeoRegionItem | undefined;
  onEnterCountryProvinces: (regionId: string) => void;
  onBackToWorld: () => void;
  hudState: StudioHudState;
  showAnchors: boolean;
  onToggleAnchors: () => void;
  onOpenTechLab: () => void;
  onOpen3DStudio: () => void;
  onTogglePause: () => void;
  geoLoadingMsg: string | null;
  toastMsg: string | null;
  rendererRef: React.MutableRefObject<StudioRenderer | null>;
}

export function StudioTopHud({
  activeMap,
  availableMaps,
  mapPickerOpen,
  onToggleMapPicker,
  onCloseMapPicker,
  onSelectMap,
  topHudExpanded,
  onToggleTopHud,
  cinematicCamera,
  onToggleCinematicCamera,
  cinematicPresetId,
  cinematicPresetsOpen,
  onToggleCinematicPresets,
  onCloseCinematicPresets,
  onSelectCinematicPreset,
  anglesOpen,
  onToggleAngles,
  onCloseAngles,
  cameraAngles,
  selectedRegionId,
  selectedRegionObj,
  onEnterCountryProvinces,
  onBackToWorld,
  hudState,
  showAnchors,
  onToggleAnchors,
  onOpenTechLab,
  onOpen3DStudio,
  onTogglePause,
  geoLoadingMsg,
  toastMsg,
  rendererRef
}: StudioTopHudProps) {
  const activePreset = getCameraPresetById(cinematicPresetId);
  const activeMood = getCinematicMoodProfile(activePreset.id);

  return (
    <div className="pointer-events-none fixed top-2 left-2 right-2 z-30 flex flex-col items-center gap-1.5">
      <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 bg-slate-950/95 border border-slate-700/90 rounded-xl px-1.5 sm:px-2 py-1 shadow-xl max-w-full">
        <button
          type="button"
          id="topHudCollapseBtn"
          aria-expanded={topHudExpanded}
          onClick={onToggleTopHud}
          className="min-h-[36px] px-1.5 sm:px-2 rounded-lg flex items-center gap-1 sm:gap-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-900 whitespace-nowrap min-w-0"
        >
          <Globe2 className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-[74px] sm:max-w-[220px]">
            {activeMap.geoLevel === 'country'
              ? activeMap.title.replace(' — المحافظات', '')
              : activeMap.geoLevel === 'world'
                ? 'خريطة العالم'
                : activeMap.title}
          </span>
          {topHudExpanded ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
        </button>

        <button
          type="button"
          id="mapSelectorBtn"
          aria-expanded={mapPickerOpen}
          aria-label="اختيار الخريطة"
          title="تبديل الخريطة التكتيكية أو العالمية"
          onClick={onToggleMapPicker}
          className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            mapPickerOpen || (activeMap.geoLevel !== 'world' && activeMap.geoLevel !== 'country')
              ? 'bg-emerald-950/90 hover:bg-emerald-900 border-emerald-400/80 text-emerald-100'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          <span className="hidden sm:inline">الخرائط</span>
          <ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
        </button>

        <button
          type="button"
          id="cinematicCamBtn"
          aria-pressed={cinematicCamera}
          aria-label="كاميرا سينمائية آلية مع الأحداث"
          title="كاميرا سينمائية آلية مع الأحداث"
          onClick={onToggleCinematicCamera}
          className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            cinematicCamera
              ? 'bg-amber-600/95 hover:bg-amber-500 border-amber-300 text-white shadow-md shadow-amber-950/50'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          <Clapperboard className={`w-3.5 h-3.5 shrink-0 ${cinematicCamera ? 'text-white' : 'text-amber-400'}`} />
          <span className="hidden sm:inline">سينمائية</span>
        </button>

        <button
          type="button"
          id="cinematicPresetBtn"
          aria-expanded={cinematicPresetsOpen}
          aria-label="قوالب الكاميرا السينمائية"
          title="قوالب الكاميرا السينمائية (أكشن، دراما، خوف، قلق)"
          onClick={onToggleCinematicPresets}
          className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            cinematicPresetsOpen || (cinematicCamera && activePreset.id !== 'preset_standard')
              ? 'bg-amber-950/90 hover:bg-amber-900 border-amber-400/80 text-amber-100'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          <Film className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span className="max-w-[50px] sm:max-w-[74px] truncate">{activeMood.shortLabel}</span>
          <ChevronDown className="w-3 h-3 shrink-0 opacity-75" />
        </button>

        <button
          type="button"
          id="cameraAngleBtn"
          aria-expanded={anglesOpen}
          aria-label="زوايا الكاميرا والمنظور"
          title="زوايا الكاميرا والمنظور"
          onClick={onToggleAngles}
          className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            anglesOpen || Math.abs(cameraAngles.bearingDeg) >= 1 || cameraAngles.tiltDeg >= 1
              ? 'bg-sky-600/95 hover:bg-sky-500 border-sky-300 text-white shadow-md shadow-sky-950/50'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">الزاوية</span>
          {(Math.abs(cameraAngles.bearingDeg) >= 1 || cameraAngles.tiltDeg >= 1) && (
            <span className="font-mono tabular-nums text-[10px] opacity-90">
              {Math.round(cameraAngles.tiltDeg)}°
            </span>
          )}
        </button>

        <button
          type="button"
          id="open3DStudioBtn"
          aria-label="المشهد ثلاثي الأبعاد"
          title="استوديو المشاهد والنماذج ثلاثية الأبعاد (PBR)"
          onClick={onOpen3DStudio}
          className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border bg-[#111a1e] hover:bg-[#163840] border-[#38515c] text-[#87d69b] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <Box className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">المشهد 3D</span>
        </button>

        <button
          type="button"
          id="openTechLabBtn"
          aria-label="مختبر التقنيات والمعادلات"
          title="مختبر التقنيات والمعادلات الهندسية"
          onClick={onOpenTechLab}
          className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border bg-[#111a1e] hover:bg-[#163840] border-[#38515c] text-[#63c7d6] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <Cpu className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">التقنيات</span>
        </button>

        <button
          type="button"
          id="hudPauseBtn"
          aria-label="إيقاف مؤقت [P]"
          title="إيقاف مؤقت (P أو Esc)"
          onClick={onTogglePause}
          className="min-h-[36px] min-w-[36px] rounded-lg text-xs font-semibold border bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 flex items-center justify-center shrink-0 transition-colors"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>

        {activeMap.geoLevel === 'world' && selectedRegionId && selectedRegionObj?.iso3 && (
          <button
            type="button"
            id="drillDownBtn"
            onClick={() => onEnterCountryProvinces(selectedRegionId)}
            className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white border border-sky-400 whitespace-nowrap shrink-0"
          >
            محافظات {selectedRegionObj.nameAr ?? selectedRegionObj.name} ↗
          </button>
        )}

        {activeMap.geoLevel === 'country' && (
          <button
            type="button"
            id="backWorldBtn"
            onClick={onBackToWorld}
            className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 whitespace-nowrap shrink-0"
          >
            ↩ خريطة العالم
          </button>
        )}
      </div>

      {mapPickerOpen && (
        <div
          id="mapSelectorPanel"
          aria-label="اختيار الخريطة"
          className={`pointer-events-auto ${
            cinematicCamera ? 'mt-12 sm:mt-2.5' : 'mt-12 sm:mt-0'
          } w-[min(390px,calc(100vw-16px))] sm:w-[440px] bg-slate-950/95 border border-slate-700/90 rounded-xl p-2.5 shadow-2xl text-xs space-y-2 overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-100">
              <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>الخرائط المتاحة ({availableMaps.length})</span>
            </div>
            <button
              type="button"
              aria-label="إغلاق قائمة الخرائط"
              onClick={onCloseMapPicker}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[55vh] overflow-y-auto">
            {availableMaps.map((m) => {
              const isActive = m.id === activeMap.id;
              const isRasterBg =
                m.svgOrUrl && (m.svgOrUrl.endsWith('.jpg') || m.svgOrUrl.endsWith('.png'));
              const kindLabel =
                m.geoLevel === 'world'
                  ? 'خريطة العالم'
                  : m.kind === 'tactical'
                    ? 'تكتيكية'
                    : 'عملياتية';
              return (
                <button
                  key={m.id}
                  type="button"
                  id={`mapOption_${m.id}`}
                  data-map-id={m.id}
                  aria-pressed={isActive}
                  onClick={() => onSelectMap(m.id)}
                  className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg border text-right transition-colors ${
                    isActive
                      ? 'bg-emerald-950/85 border-emerald-400 text-white shadow-sm'
                      : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-slate-200'
                  }`}
                >
                  <div className="w-14 h-9 rounded-md bg-slate-950 border border-slate-700/70 overflow-hidden shrink-0 flex items-center justify-center">
                    {isRasterBg ? (
                      <img
                        src={m.svgOrUrl}
                        alt={m.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Globe2 className="w-4 h-4 text-sky-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{m.title}</div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span>{kindLabel}</span>
                      <span>·</span>
                      <span dir="ltr" className="font-mono tabular-nums">
                        {m.width}×{m.height}
                      </span>
                    </div>
                  </div>
                  {isActive && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {cinematicPresetsOpen && (
        <div
          id="cinematicPresetsPanel"
          aria-label="قوالب الكاميرا السينمائية"
          className={`pointer-events-auto ${
            cinematicCamera ? 'mt-12 sm:mt-2.5' : 'mt-12 sm:mt-0'
          } w-[min(390px,calc(100vw-16px))] sm:w-[430px] bg-slate-950/95 border border-slate-700/90 rounded-xl p-2.5 shadow-2xl text-xs space-y-2 overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-100">
              <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>قوالب الكاميرا السينمائية</span>
            </div>
            <button
              type="button"
              aria-label="إغلاق قوالب السينما"
              onClick={onCloseCinematicPresets}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {BUILT_IN_CAMERA_PRESETS.map((preset) => {
              const mood = getCinematicMoodProfile(preset.id);
              const isActive = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  id={`cinematicPresetOption_${preset.id}`}
                  data-cinematic-preset={preset.id}
                  aria-pressed={isActive}
                  onClick={() => onSelectCinematicPreset(preset.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-amber-600/95 border-amber-300 text-white shadow-sm'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {mood.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-slate-300 leading-relaxed pt-0.5 border-t border-slate-800/80">
            <span className="font-semibold text-amber-300">{activePreset.name}</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span>{activePreset.description}</span>
            <div className="mt-1 flex items-center gap-3 text-[10px] font-mono tabular-nums text-slate-400">
              <span>السرعة {activePreset.settings.posSmoothing.toFixed(1)}</span>
              <span>·</span>
              <span>الميلان {Math.round(activePreset.settings.tiltDeg)}°</span>
              <span>·</span>
              <span>الارتجاج {activePreset.settings.shakeIntensity.toFixed(1)}x</span>
            </div>
          </div>
        </div>
      )}

      {anglesOpen && (
        <div
          id="cameraAnglesPanel"
          aria-label="خيارات زوايا الكاميرا"
          className={`pointer-events-auto ${
            cinematicCamera ? 'mt-2.5' : ''
          } w-[min(370px,calc(100vw-116px))] sm:w-[400px] bg-slate-950/95 border border-slate-700/90 rounded-xl p-2 sm:p-2.5 shadow-2xl text-xs space-y-2 overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-100">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>زوايا الكاميرا</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                id="resetCameraAngleBtn"
                onClick={() => rendererRef.current?.resetCameraAngles()}
                className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تصفير</span>
              </button>
              <button
                type="button"
                aria-label="إغلاق لوحة الزوايا"
                onClick={onCloseAngles}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {CAMERA_ANGLE_PRESETS.map((preset) => {
              const isActive =
                Math.abs(cameraAngles.bearingDeg - preset.bearingDeg) < 2 &&
                Math.abs(cameraAngles.tiltDeg - preset.tiltDeg) < 2;
              return (
                <button
                  key={preset.id}
                  type="button"
                  id={`anglePreset_${preset.id}`}
                  data-angle-preset={preset.id}
                  aria-pressed={isActive}
                  onClick={() => rendererRef.current?.setCameraAngles(preset.bearingDeg, preset.tiltDeg)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-600 border-sky-300 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="w-9 sm:w-12 text-[11px] text-slate-300 shrink-0">الدوران</span>
              <button
                type="button"
                aria-label="تدوير لليسار"
                onClick={() =>
                  rendererRef.current?.setCameraAngles(
                    normalizeAngleDeg(cameraAngles.bearingDeg - 15),
                    cameraAngles.tiltDeg
                  )
                }
                className="px-1 sm:px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] sm:text-[11px] font-mono shrink-0"
              >
                -15°
              </button>
              <input
                id="cameraBearingSlider"
                type="range"
                aria-label="زاوية دوران الكاميرا"
                min={-180}
                max={180}
                step={1}
                value={Math.round(cameraAngles.bearingDeg)}
                onChange={(e) =>
                  rendererRef.current?.setCameraAngles(parseFloat(e.target.value), cameraAngles.tiltDeg, true)
                }
                className="flex-1 min-w-0 accent-sky-400 cursor-pointer"
              />
              <button
                type="button"
                aria-label="تدوير لليمين"
                onClick={() =>
                  rendererRef.current?.setCameraAngles(
                    normalizeAngleDeg(cameraAngles.bearingDeg + 15),
                    cameraAngles.tiltDeg
                  )
                }
                className="px-1 sm:px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] sm:text-[11px] font-mono shrink-0"
              >
                +15°
              </button>
              <span className="w-8 sm:w-10 text-left font-mono tabular-nums text-[11px] text-sky-300 shrink-0">
                {Math.round(cameraAngles.bearingDeg)}°
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="w-9 sm:w-12 text-[11px] text-slate-300 shrink-0">الميلان</span>
              <input
                id="cameraTiltSlider"
                type="range"
                aria-label="زاوية ميلان الكاميرا"
                min={0}
                max={MAX_TILT_DEG}
                step={1}
                value={Math.round(cameraAngles.tiltDeg)}
                onChange={(e) =>
                  rendererRef.current?.setCameraAngles(
                    cameraAngles.bearingDeg,
                    clampTiltDeg(parseFloat(e.target.value)),
                    true
                  )
                }
                className="flex-1 min-w-0 accent-amber-400 cursor-pointer"
              />
              <span className="w-8 sm:w-10 text-left font-mono tabular-nums text-[11px] text-amber-300 shrink-0">
                {Math.round(cameraAngles.tiltDeg)}°
              </span>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 leading-snug">
            اللمس بإصبعين: تقريب/تبعيد • أعلى/أسفل للميلان • زر الفأرة الأيمن للدوران والميلان
          </p>
        </div>
      )}

      {topHudExpanded && (
        <div
          id="topHudControls"
          className={`pointer-events-auto ${
            cinematicCamera ? 'mt-2.5' : ''
          } max-w-[calc(100vw-116px)] sm:max-w-full flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/92 border border-slate-700/90 rounded-xl px-2.5 py-1.5 shadow-xl text-xs`}
        >
          <span className="font-mono tabular-nums text-sky-300 px-1.5">
            {hudState.simTimeSec.toFixed(1)}s
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-300 px-1">{hudState.entityCount} وحدة</span>
          <button
            type="button"
            onClick={() => rendererRef.current?.zoomBy(1.22)}
            aria-label="تكبير الخريطة"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => rendererRef.current?.zoomBy(0.82)}
            aria-label="تصغير الخريطة"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            id="fitMapBtn"
            onClick={() => rendererRef.current?.resetCamera()}
            aria-label="ملاءمة الخريطة"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAnchors}
            aria-label={showAnchors ? 'إخفاء المراسي' : 'إظهار المراسي'}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center"
          >
            {showAnchors ? <Eye className="w-4 h-4 text-amber-300" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      )}

      {geoLoadingMsg && (
        <div
          className={`pointer-events-auto ${
            cinematicCamera ? 'mt-2.5' : ''
          } max-w-[calc(100vw-116px)] sm:max-w-[80vw] bg-sky-950/95 border border-sky-400 text-sky-100 px-3 py-1 rounded-lg text-xs font-medium shadow-lg text-center`}
        >
          {geoLoadingMsg}
        </div>
      )}

      {toastMsg && (
        <div
          id="toastBar"
          role="alert"
          className={`pointer-events-none ${
            cinematicCamera ? 'mt-2.5' : ''
          } max-w-[calc(100vw-116px)] sm:max-w-[85vw] bg-slate-950/95 border border-amber-400/80 text-slate-100 px-3.5 py-1.5 rounded-lg text-xs font-medium text-center shadow-xl`}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
