import React, { useEffect, useState } from 'react';
import { BookOpen, Cpu, GitBranch, Layers, Navigation, X } from 'lucide-react';
import { EngineTelemetrySnapshot } from '../core/types';
import { BidirectionalPathLab } from './techLab/BidirectionalPathLab';
import { DoubleBufferAnimLab } from './techLab/DoubleBufferAnimLab';
import { EquationsMatrixTab } from './techLab/EquationsMatrixTab';
import { Lockstep14StepLab } from './techLab/Lockstep14StepLab';
import { LogicAstLab } from './techLab/LogicAstLab';

export type TechLabTabId = 'lockstep' | 'animation' | 'logic' | 'pathfinding' | 'equations';

interface TechLabModalProps {
  open: boolean;
  onClose: () => void;
  getTelemetry: () => EngineTelemetrySnapshot | null;
}

const LAB_TABS: ReadonlyArray<{
  id: TechLabTabId;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'lockstep', labelAr: '1. التزامن و14 خطوة', icon: Cpu },
  { id: 'animation', labelAr: '2. الأنميشن 120 FPS والفرق', icon: Layers },
  { id: 'logic', labelAr: '3. مترجم LogicBoolean AST', icon: GitBranch },
  { id: 'pathfinding', labelAr: '4. Bidirectional A\u200E* والشبكة', icon: Navigation },
  { id: 'equations', labelAr: '5. المعادلات ومصفوفة الأدلة', icon: BookOpen }
];

export function TechLabModal({ open, onClose, getTelemetry }: TechLabModalProps) {
  const [activeTab, setActiveTab] = useState<TechLabTabId>('lockstep');
  const [telemetry, setTelemetry] = useState<EngineTelemetrySnapshot | null>(null);

  useEffect(() => {
    if (!open) return;
    setTelemetry(getTelemetry());
    const id = window.setInterval(() => {
      setTelemetry(getTelemetry());
    }, 250);
    return () => window.clearInterval(id);
  }, [open, getTelemetry]);

  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04080a]/88 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tech-lab-modal-title"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col bg-[#0c1214] border border-[#38515c] rounded-xl shadow-2xl overflow-hidden text-[#edf3f5]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-[#111a1e] border-b border-[#213138]">
          <div className="space-y-0.5">
            <h2 id="tech-lab-modal-title" className="text-base sm:text-lg font-bold text-[#63c7d6]">
              مختبر التقنيات والمعادلات الهندسية للمحرك
            </h2>
            <p className="text-[11px] text-[#94a8b0]">
              تطبيق عملي لحلقة الـ 14 خطوة، <bdi dir="ltr">T+Q CommandBus</bdi>، <bdi dir="ltr">120 FPS Double Buffer</bdi>، <bdi dir="ltr">LogicBoolean AST</bdi>، و<bdi dir="ltr">Bidirectional A*</bdi>
            </p>
          </div>
          <button
            type="button"
            id="closeTechLabBtn"
            onClick={onClose}
            aria-label="إغلاق مختبر التقنيات والمعادلات"
            className="min-h-[40px] min-w-[40px] px-3 rounded-lg bg-[#152024] hover:bg-[#1c2a30] border border-[#38515c] text-[#edf3f5] inline-flex items-center justify-center gap-1.5 text-xs font-semibold"
          >
            <X className="w-4 h-4" />
            <span>إغلاق</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="أقسام مختبر التقنيات والمعادلات"
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111a1e] border-b border-[#213138] overflow-x-auto"
        >
          {LAB_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`techTab_${tab.id}`}
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  selected
                    ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                    : 'bg-[#152024] hover:bg-[#1c2a30] border-[#213138] text-[#94a8b0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.labelAr}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-[#0c1214]">
          {activeTab === 'lockstep' && <Lockstep14StepLab telemetry={telemetry} />}
          {activeTab === 'animation' && <DoubleBufferAnimLab />}
          {activeTab === 'logic' && <LogicAstLab />}
          {activeTab === 'pathfinding' && <BidirectionalPathLab />}
          {activeTab === 'equations' && <EquationsMatrixTab />}
        </div>
      </div>
    </div>
  );
}
