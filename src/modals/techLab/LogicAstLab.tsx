import React, { useMemo, useState } from 'react';
import {
  LOGIC_BOOLEAN_PRESETS,
  LogicEvaluationTrace,
  compileLogicBoolean,
  countLogicAstNodes,
  evaluateLogicBooleanTrace
} from '../../tech/logicBooleanAst';

function AstTraceTree({ node, depth = 0 }: { node: LogicEvaluationTrace; depth?: number }) {
  const isTrue = node.valueType === 'bool' && Boolean(node.value);
  const badgeColor =
    node.valueType === 'bool'
      ? isTrue
        ? 'text-[#87d69b] bg-[#87d69b]/15 border-[#87d69b]/40'
        : 'text-[#f27474] bg-[#f27474]/15 border-[#f27474]/40'
      : 'text-[#e8b954] bg-[#e8b954]/15 border-[#e8b954]/40';

  return (
    <div style={{ marginInlineStart: `${depth * 14}px` }} className="space-y-1 my-1">
      <div className="flex items-center justify-between gap-2 bg-[#152024] border border-[#213138] rounded px-2 py-1 font-mono text-[11px]">
        <span dir="ltr" className="text-[#edf3f5] truncate">{node.title}</span>
        <span dir="ltr" className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeColor}`}>
          {String(node.value)}
        </span>
      </div>
      {node.children.map((child, idx) => (
        <AstTraceTree key={idx} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export function LogicAstLab() {
  const [expr, setExpr] = useState(LOGIC_BOOLEAN_PRESETS.retreat.expr);
  const [selfHp, setSelfHp] = useState(280);
  const [selfMaxHp, setSelfMaxHp] = useState(1000);
  const [selfEnergy, setSelfEnergy] = useState(30);
  const [ammo, setAmmo] = useState(0);
  const [level, setLevel] = useState(2);
  const [enemyBuilders, setEnemyBuilders] = useState(2);
  const [targetLevel, setTargetLevel] = useState(1);
  const [isMoving, setIsMoving] = useState(false);
  const [overheated, setOverheated] = useState(false);

  const compiledResult = useMemo(() => {
    try {
      const ast = compileLogicBoolean(expr);
      const trace = evaluateLogicBooleanTrace(ast, {
        selfHp,
        selfMaxHp,
        selfEnergy,
        selfIsMoving: isMoving,
        memory: { ammo, level, overheated },
        enemyBuilders,
        targetMemory: { level: targetLevel }
      });
      return { ok: true as const, trace, nodes: countLogicAstNodes(trace) };
    } catch (err) {
      return { ok: false as const, error: (err as Error).message };
    }
  }, [expr, selfHp, selfMaxHp, selfEnergy, isMoving, ammo, level, overheated, enemyBuilders, targetLevel]);

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(LOGIC_BOOLEAN_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => setExpr(preset.expr)}
                className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-semibold ${
                  expr === preset.expr
                    ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                    : 'bg-[#152024] hover:bg-[#1c2a30] border-[#213138] text-[#94a8b0]'
                }`}
              >
                {preset.labelAr}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="logicExprInput" className="block text-[#94a8b0] mb-1">
              تعبير <code dir="ltr" className="text-[#63c7d6]">autoTrigger / LogicBoolean</code> (يُترجم مرة واحدة إلى شجرة AST)
            </label>
            <textarea
              id="logicExprInput"
              dir="ltr"
              rows={2}
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="w-full rounded-md bg-[#0c1214] border border-[#38515c] p-2.5 font-mono text-xs text-[#c7f0f7]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">self.hp</span>
                <span dir="ltr" className="font-mono text-[#63c7d6]">{selfHp}</span>
              </div>
              <input type="range" min={0} max={1000} step={20} value={selfHp} onChange={(e) => setSelfHp(Number(e.target.value))} className="accent-[#63c7d6]" />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">self.maxHp</span>
                <span dir="ltr" className="font-mono text-[#63c7d6]">{selfMaxHp}</span>
              </div>
              <input type="range" min={200} max={2000} step={100} value={selfMaxHp} onChange={(e) => setSelfMaxHp(Number(e.target.value))} className="accent-[#63c7d6]" />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">self.energy</span>
                <span dir="ltr" className="font-mono text-[#87d69b]">{selfEnergy}</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={selfEnergy} onChange={(e) => setSelfEnergy(Number(e.target.value))} className="accent-[#87d69b]" />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">memory.ammo</span>
                <span dir="ltr" className="font-mono text-[#e8b954]">{ammo}</span>
              </div>
              <input type="range" min={0} max={10} value={ammo} onChange={(e) => setAmmo(Number(e.target.value))} className="accent-[#e8b954]" />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">memory.level</span>
                <span dir="ltr" className="font-mono text-[#e8b954]">{level}</span>
              </div>
              <input type="range" min={1} max={5} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="accent-[#e8b954]" />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span dir="ltr" className="font-mono text-[#94a8b0]">enemyBuilders</span>
                <span dir="ltr" className="font-mono text-[#f08c70]">{enemyBuilders}</span>
              </div>
              <input type="range" min={0} max={8} value={enemyBuilders} onChange={(e) => setEnemyBuilders(Number(e.target.value))} className="accent-[#f08c70]" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 bg-[#152024] border border-[#213138] rounded-md px-3 py-1.5 cursor-pointer">
              <input type="checkbox" checked={isMoving} onChange={(e) => setIsMoving(e.target.checked)} className="accent-[#63c7d6]" />
              <span dir="ltr" className="font-mono">self.isMoving = {String(isMoving)}</span>
            </label>
            <label className="inline-flex items-center gap-2 bg-[#152024] border border-[#213138] rounded-md px-3 py-1.5 cursor-pointer">
              <input type="checkbox" checked={overheated} onChange={(e) => setOverheated(e.target.checked)} className="accent-[#f27474]" />
              <span dir="ltr" className="font-mono">memory.overheated = {String(overheated)}</span>
            </label>
            <label className="inline-flex items-center gap-2 bg-[#152024] border border-[#213138] rounded-md px-3 py-1.5">
              <span dir="ltr" className="font-mono text-[#94a8b0]">target.level:</span>
              <input
                type="number"
                min={0}
                max={5}
                value={targetLevel}
                onChange={(e) => setTargetLevel(Number(e.target.value))}
                className="w-12 bg-[#0c1214] border border-[#38515c] rounded px-1 text-center font-mono"
              />
            </label>
          </div>
        </div>

        <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#edf3f5]">شجرة التقييم (AST Execution)</span>
            {compiledResult.ok && (
              <span
                className={`px-2 py-0.5 rounded font-mono font-bold ${
                  Boolean(compiledResult.trace.value)
                    ? 'bg-[#87d69b]/20 text-[#87d69b] border border-[#87d69b]/50'
                    : 'bg-[#f27474]/20 text-[#f27474] border border-[#f27474]/50'
                }`}
              >
                {Boolean(compiledResult.trace.value) ? 'TRIGGER = TRUE' : 'TRIGGER = FALSE'}
              </span>
            )}
          </div>
          {compiledResult.ok ? (
            <>
              <div className="text-[11px] text-[#94a8b0] font-mono">
                العقد المقيّمة: {compiledResult.nodes} عقدة (زمن O(nodes))
              </div>
              <div className="bg-[#0c1214] border border-[#213138] rounded-md p-2 max-h-[260px] overflow-y-auto">
                <AstTraceTree node={compiledResult.trace} />
              </div>
            </>
          ) : (
            <div className="bg-[#f27474]/15 border border-[#f27474] text-[#f27474] rounded-md p-3 font-mono">
              خطأ في التركيب النحوي: {compiledResult.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
