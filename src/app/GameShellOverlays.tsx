import React from 'react';
import { Box, Cpu, Flag, Play, RotateCcw, Home } from 'lucide-react';
import { EngineTelemetrySnapshot } from '../core/types';
import { GameLifecycleState, RunSummarySnapshot } from '../tech/gameStateMachine';
import { StudioHudState } from './studioAppTypes';

interface GameShellOverlaysProps {
  lifecycleState: GameLifecycleState;
  summarySnapshot: RunSummarySnapshot | null;
  hudState: StudioHudState;
  telemetry: EngineTelemetrySnapshot | null;
  onStartGame: () => void;
  onResumeGame: () => void;
  onRestartRun: () => void;
  onFinishRun: () => void;
  onReturnToTitle: () => void;
  onOpenTechLab: () => void;
  onOpen3DStudio: () => void;
}

export function GameShellOverlays({
  lifecycleState,
  summarySnapshot,
  hudState,
  telemetry,
  onStartGame,
  onResumeGame,
  onRestartRun,
  onFinishRun,
  onReturnToTitle,
  onOpenTechLab,
  onOpen3DStudio
}: GameShellOverlaysProps) {
  if (lifecycleState === 'TITLE_MENU') {
    return (
      <div
        id="titleScreenOverlay"
        role="region"
        aria-label="شاشة البداية"
        className="fixed inset-0 z-40 flex flex-col justify-between p-6 sm:p-10 bg-[#060a10]/78 text-[#edf3f5]"
      >
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-xl bg-[#0c1214]/94 border border-[#38515c] rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center gap-5">
            <svg
              viewBox="0 0 120 120"
              className="w-20 h-20 shrink-0"
              aria-hidden="true"
            >
              <circle cx="60" cy="60" r="52" fill="#111a1e" stroke="#38515c" strokeWidth="2" />
              <circle cx="60" cy="60" r="36" fill="none" stroke="#63c7d6" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx="60" cy="60" r="18" fill="none" stroke="#87d69b" strokeOpacity="0.6" strokeWidth="1.5" />
              <line x1="60" y1="8" x2="60" y2="112" stroke="#213138" strokeWidth="1.5" />
              <line x1="8" y1="60" x2="112" y2="60" stroke="#213138" strokeWidth="1.5" />
              <polygon points="60,24 72,56 60,50 48,56" fill="#63c7d6" />
              <circle cx="82" cy="42" r="4" fill="#e8b954" />
              <circle cx="38" cy="76" r="4" fill="#87d69b" />
            </svg>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#edf3f5]">
                غرفة العمليات الاستراتيجية
              </h1>
              <p className="text-sm text-[#94a8b0] max-w-md mx-auto leading-relaxed">
                محاكي تكتيكي فائق الدقة بحلقة حتمية من 14 خطوة، ملاحة ثنائية الاتجاه، وعرض 120 إطاراً في الثانية.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 w-full pt-1">
              <button
                type="button"
                id="titleStartBtn"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartGame();
                }}
                className="min-h-[46px] px-7 rounded-xl bg-[#63c7d6] hover:bg-[#7ad4e2] text-[#081214] font-bold text-sm inline-flex items-center gap-2 shadow-lg transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>بدء المحاكاة</span>
              </button>

              <button
                type="button"
                id="title3DStudioBtn"
                onClick={() => onOpen3DStudio()}
                className="min-h-[46px] px-5 rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Box className="w-4 h-4 text-[#87d69b]" />
                <span>المشهد ثلاثي الأبعاد 3D</span>
              </button>

              <button
                type="button"
                id="titleTechLabBtn"
                onClick={() => onOpenTechLab()}
                className="min-h-[46px] px-5 rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Cpu className="w-4 h-4 text-[#63c7d6]" />
                <span>مختبر التقنيات والمعادلات</span>
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-[#94a8b0] select-none">
          Enter أو Space للبدء · النقر لتحديد الوحدات وتوجيهها · P أو Esc للإيقاف المؤقت
        </p>
      </div>
    );
  }

  if (lifecycleState === 'PAUSED') {
    return (
      <div
        id="pauseModalOverlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pauseModalTitle"
        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05090e]/82 text-[#edf3f5]"
      >
        <div className="w-full max-w-md bg-[#0c1214] border border-[#38515c] rounded-2xl p-6 shadow-2xl space-y-5 text-center">
          <div className="space-y-1">
            <h2 id="pauseModalTitle" className="text-xl font-bold text-[#63c7d6]">
              المحاكاة متوقفة مؤقتاً
            </h2>
            <p className="text-xs text-[#94a8b0]">
              تم تجميد التحديث المنطقي وحفظ الحالة الحالية بدقة التكة.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-[#111a1e] border border-[#213138] rounded-xl p-3">
            <div>
              <div className="text-[10px] text-[#94a8b0]">الزمن</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#edf3f5]">
                {Math.round(hudState.simTimeSec)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94a8b0]">التكة</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#63c7d6]">
                {hudState.tick}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94a8b0]">الوحدات</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#87d69b]">
                {hudState.entityCount}
              </div>
            </div>
          </div>

          {telemetry && (
            <div className="text-[11px] font-mono text-[#94a8b0] bg-[#152024] border border-[#213138] rounded-lg px-3 py-1.5 flex items-center justify-between">
              <span dir="ltr">FNV-1a Checksum:</span>
              <span dir="ltr" className="text-[#e8b954] font-bold">{telemetry.checksumHex}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              id="resumeGameBtn"
              onClick={(e) => {
                e.currentTarget.blur();
                onResumeGame();
              }}
              className="min-h-[44px] w-full rounded-xl bg-[#63c7d6] hover:bg-[#7ad4e2] text-[#081214] font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>متابعة المحاكاة</span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                id="pauseRestartBtn"
                onClick={() => onRestartRun()}
                className="min-h-[42px] rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#e8b954]" />
                <span>إعادة فورية</span>
              </button>
              <button
                type="button"
                id="pause3DStudioBtn"
                onClick={() => onOpen3DStudio()}
                className="min-h-[42px] rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Box className="w-3.5 h-3.5 text-[#87d69b]" />
                <span>المشهد 3D</span>
              </button>
              <button
                type="button"
                id="pauseTechLabBtn"
                onClick={() => onOpenTechLab()}
                className="min-h-[42px] rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Cpu className="w-3.5 h-3.5 text-[#63c7d6]" />
                <span>المختبر</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                id="finishRunSummaryBtn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFinishRun();
                }}
                className="min-h-[40px] rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#213138] text-[#94a8b0] hover:text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5 text-[#87d69b]" />
                <span>ملخص الجولة</span>
              </button>
              <button
                type="button"
                id="returnTitleBtn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReturnToTitle();
                }}
                className="min-h-[40px] rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#213138] text-[#94a8b0] hover:text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Home className="w-3.5 h-3.5" />
                <span>القائمة الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (lifecycleState === 'ROUND_SUMMARY' || lifecycleState === 'GAME_OVER') {
    const snap = summarySnapshot ?? {
      outcome: 'summary',
      simTimeSec: hudState.simTimeSec,
      tick: hudState.tick,
      entityCount: hudState.entityCount,
      executedSteps: hudState.executedSteps,
      totalSteps: hudState.totalSteps,
      checksumHex: telemetry?.checksumHex ?? '0x00000000'
    };

    return (
      <div
        id="summaryModalOverlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summaryModalTitle"
        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05090e]/85 text-[#edf3f5]"
      >
        <div className="w-full max-w-md bg-[#0c1214] border border-[#38515c] rounded-2xl p-6 shadow-2xl space-y-5 text-center">
          <div className="space-y-1">
            <h2 id="summaryModalTitle" className="text-xl font-bold text-[#87d69b]">
              {snap.outcome === 'defeat' ? 'انتهت المواجهة' : 'ملخص الجولة التكتيكية'}
            </h2>
            <p className="text-xs text-[#94a8b0]">
              تقرير الجلسة الحتمي وبصمة الحالة المسجلة عند الإنهاء.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-[#111a1e] border border-[#213138] rounded-xl p-3">
            <div>
              <div className="text-[10px] text-[#94a8b0]">المدة</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#edf3f5]">
                {Math.round(snap.simTimeSec)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94a8b0]">الوحدات</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#63c7d6]">
                {snap.entityCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94a8b0]">الخطوات</div>
              <div dir="ltr" className="font-mono tabular-nums text-base font-bold text-[#87d69b]">
                {snap.executedSteps}/{snap.totalSteps}
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-[#94a8b0] bg-[#152024] border border-[#213138] rounded-lg px-3 py-2 flex items-center justify-between">
            <span dir="ltr">Final Checksum (T={snap.tick}):</span>
            <span dir="ltr" className="text-[#e8b954] font-bold">{snap.checksumHex}</span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              id="summaryPlayAgainBtn"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestartRun();
              }}
              className="min-h-[44px] w-full rounded-xl bg-[#63c7d6] hover:bg-[#7ad4e2] text-[#081214] font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>جولة جديدة</span>
            </button>
            <button
              type="button"
              id="summaryReturnTitleBtn"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnToTitle();
              }}
              className="min-h-[40px] w-full rounded-xl bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] font-semibold text-xs inline-flex items-center justify-center gap-2"
            >
              <Home className="w-3.5 h-3.5" />
              <span>القائمة الرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
