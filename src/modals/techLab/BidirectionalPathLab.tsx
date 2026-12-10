import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Flag, Navigation, Play, Square } from 'lucide-react';
import {
  GridPoint,
  GridPresetId,
  LAB_GRID_COLS,
  LAB_GRID_ROWS,
  PathAlgoMode,
  buildLabGridPreset,
  compareGridAlgorithms
} from '../../tech/bidirectionalAStar';
import { computePathBarrierFrames, computeSpatialGridMetrics } from '../../tech/equations';

type BrushMode = 'wall' | 'erase' | 'start' | 'goal';

export function BidirectionalPathLab() {
  const initial = useMemo(() => buildLabGridPreset('islands'), []);
  const [preset, setPreset] = useState<GridPresetId>('islands');
  const [algo, setAlgo] = useState<PathAlgoMode>('bidirectional');
  const [brush, setBrush] = useState<BrushMode>('wall');
  const [showSpatialGrid, setShowSpatialGrid] = useState(true);
  const [spatialCellSize, setSpatialCellSize] = useState(4);
  const [workers, setWorkers] = useState(4);
  const [unitCount, setUnitCount] = useState(400);

  const [grid, setGrid] = useState<number[][]>(() => initial.grid.map((r) => [...r]));
  const [start, setStart] = useState<GridPoint>(initial.start);
  const [goal, setGoal] = useState<GridPoint>(initial.goal);
  const [animStep, setAnimStep] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const comparison = useMemo(
    () => compareGridAlgorithms(grid, start, goal, algo),
    [grid, start, goal, algo]
  );

  const spatialMetrics = useMemo(
    () => computeSpatialGridMetrics(LAB_GRID_COLS, LAB_GRID_ROWS, spatialCellSize, unitCount),
    [spatialCellSize, unitCount]
  );

  const barrierFrames = useMemo(
    () => computePathBarrierFrames(unitCount, comparison.active.exploredTotal, workers),
    [unitCount, comparison.active.exploredTotal, workers]
  );

  useEffect(() => {
    if (animStep === null) return;
    if (animStep >= comparison.active.order.length) {
      setAnimStep(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setAnimStep((prev) => (prev === null ? null : prev + Math.max(2, workers)));
    }, 28);
    return () => window.clearTimeout(timer);
  }, [animStep, comparison.active.order.length, workers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cw = w / LAB_GRID_COLS;
    const ch = h / LAB_GRID_ROWS;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c1214';
    ctx.fillRect(0, 0, w, h);

    const visibleFwd = new Set<string>();
    const visibleBwd = new Set<string>();
    const isAnimating = animStep !== null;

    if (isAnimating) {
      const limit = Math.min(animStep, comparison.active.order.length);
      for (let i = 0; i < limit; i++) {
        const item = comparison.active.order[i];
        if (item.side === 'fwd') visibleFwd.add(item.key);
        else visibleBwd.add(item.key);
      }
    } else {
      comparison.active.exploredFwd.forEach((k) => visibleFwd.add(k));
      comparison.active.exploredBwd.forEach((k) => visibleBwd.add(k));
    }

    for (let y = 0; y < LAB_GRID_ROWS; y++) {
      for (let x = 0; x < LAB_GRID_COLS; x++) {
        const px = x * cw;
        const py = y * ch;
        const key = `${x},${y}`;
        if (grid[y][x] === 1) {
          ctx.fillStyle = '#38515c';
          ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
        } else {
          if (visibleFwd.has(key)) {
            ctx.fillStyle = 'rgba(99, 199, 214, 0.28)';
            ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
          }
          if (visibleBwd.has(key)) {
            ctx.fillStyle = 'rgba(135, 214, 155, 0.28)';
            ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
          }
        }
        ctx.strokeStyle = 'rgba(33, 49, 56, 0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, cw, ch);
      }
    }

    if (showSpatialGrid) {
      ctx.strokeStyle = 'rgba(232, 185, 84, 0.45)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x <= LAB_GRID_COLS; x += spatialCellSize) {
        ctx.beginPath();
        ctx.moveTo(x * cw, 0);
        ctx.lineTo(x * cw, h);
        ctx.stroke();
      }
      for (let y = 0; y <= LAB_GRID_ROWS; y += spatialCellSize) {
        ctx.beginPath();
        ctx.moveTo(0, y * ch);
        ctx.lineTo(w, y * ch);
        ctx.stroke();
      }
    }

    if (!isAnimating && comparison.active.path.length > 0) {
      ctx.strokeStyle = '#e8b954';
      ctx.lineWidth = 3;
      ctx.beginPath();
      comparison.active.path.forEach((pt, idx) => {
        const cx = (pt.x + 0.5) * cw;
        const cy = (pt.y + 0.5) * ch;
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      if (comparison.active.meetingKey) {
        const [mx, my] = comparison.active.meetingKey.split(',').map(Number);
        ctx.fillStyle = '#e8b954';
        ctx.beginPath();
        ctx.arc((mx + 0.5) * cw, (my + 0.5) * ch, Math.min(cw, ch) * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = '#63c7d6';
    ctx.fillRect(start.x * cw + 3, start.y * ch + 3, cw - 6, ch - 6);
    ctx.fillStyle = '#f27474';
    ctx.fillRect(goal.x * cw + 3, goal.y * ch + 3, cw - 6, ch - 6);
  }, [grid, start, goal, comparison, animStep, showSpatialGrid, spatialCellSize]);

  const applyPreset = (nextPreset: GridPresetId) => {
    const built = buildLabGridPreset(nextPreset);
    setPreset(nextPreset);
    setAnimStep(null);
    setGrid(built.grid.map((r) => [...r]));
    setStart(built.start);
    setGoal(built.goal);
  };

  const handleCanvasEdit = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const gx = Math.max(0, Math.min(LAB_GRID_COLS - 1, Math.floor(((e.clientX - rect.left) / rect.width) * LAB_GRID_COLS)));
    const gy = Math.max(0, Math.min(LAB_GRID_ROWS - 1, Math.floor(((e.clientY - rect.top) / rect.height) * LAB_GRID_ROWS)));
    setAnimStep(null);
    if (brush === 'start') {
      if (grid[gy][gx] === 0) setStart({ x: gx, y: gy });
      return;
    }
    if (brush === 'goal') {
      if (grid[gy][gx] === 0) setGoal({ x: gx, y: gy });
      return;
    }
    if ((gx === start.x && gy === start.y) || (gx === goal.x && gy === goal.y)) return;
    setGrid((prev) => {
      const next = prev.map((r) => [...r]);
      next[gy][gx] = brush === 'wall' ? 1 : 0;
      return next;
    });
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['islands', 'جزر وممرات'],
                  ['chokepoint', 'ممر ضيق'],
                  ['maze', 'متاهة'],
                  ['blocked', 'مغلق']
                ] as const
              ).map(([pid, label]) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => applyPreset(pid)}
                  className={`min-h-[34px] px-2.5 rounded-md border ${
                    preset === pid
                      ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                      : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                dir="ltr"
                onClick={() => {
                  setAnimStep(null);
                  setAlgo(algo === 'bidirectional' ? 'unidirectional' : 'bidirectional');
                }}
                className="min-h-[34px] px-2.5 rounded-md bg-[#163840] border border-[#63c7d6] text-[#c7f0f7] font-semibold"
              >
                {algo === 'bidirectional' ? 'Bidirectional A*' : 'Standard A*'}
              </button>
              <button
                type="button"
                onClick={() => setAnimStep(0)}
                className="min-h-[34px] px-2.5 rounded-md bg-[#1c2a30] hover:bg-[#24363e] border border-[#38515c] text-[#87d69b] inline-flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>تتبع موجي</span>
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={672}
            height={360}
            onMouseDown={(e) => {
              drawingRef.current = true;
              handleCanvasEdit(e);
            }}
            onMouseMove={(e) => {
              if (drawingRef.current) handleCanvasEdit(e);
            }}
            onMouseUp={() => {
              drawingRef.current = false;
            }}
            onMouseLeave={() => {
              drawingRef.current = false;
            }}
            className="w-full h-[270px] rounded-md border border-[#38515c] cursor-crosshair bg-[#0c1214]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['wall', 'رسم جدار', Square],
                  ['erase', 'مسح', Eraser],
                  ['start', 'البداية', Navigation],
                  ['goal', 'الهدف', Flag]
                ] as const
              ).map(([bMode, label, Icon]) => (
                <button
                  key={bMode}
                  type="button"
                  onClick={() => setBrush(bMode)}
                  className={`min-h-[34px] px-2.5 rounded-md border inline-flex items-center gap-1 ${
                    brush === bMode
                      ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                      : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 bg-[#152024] border border-[#213138] rounded-md px-2.5 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showSpatialGrid}
                onChange={(e) => setShowSpatialGrid(e.target.checked)}
                className="accent-[#e8b954]"
              />
              <span>إظهار شبكة SpatialGrid</span>
            </label>
          </div>
        </div>

        <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-3">
          <div className="font-semibold text-[#edf3f5]">قياسات الخوارزمية والفهرسة المكانية</div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#152024] border border-[#213138] rounded-md p-2">
              <div className="text-[10px] text-[#94a8b0]">عقد Bidirectional</div>
              <div dir="ltr" className="font-mono text-base font-bold text-[#63c7d6]">
                {comparison.bidirectionalExplored}
              </div>
            </div>
            <div className="bg-[#152024] border border-[#213138] rounded-md p-2">
              <div className="text-[10px] text-[#94a8b0]">
                عقد <bdi dir="ltr">Standard A*</bdi>
              </div>
              <div dir="ltr" className="font-mono text-base font-bold text-[#94a8b0]">
                {comparison.unidirectionalExplored}
              </div>
            </div>
            <div className="bg-[#152024] border border-[#213138] rounded-md p-2">
              <div className="text-[10px] text-[#94a8b0]">الوفر في الاستكشاف</div>
              <div dir="ltr" className={`font-mono text-base font-bold ${comparison.explorationSavingPct >= 0 ? 'text-[#87d69b]' : 'text-[#e8b954]'}`}>
                {comparison.explorationSavingPct}%
              </div>
            </div>
            <div className="bg-[#152024] border border-[#213138] rounded-md p-2">
              <div className="text-[10px] text-[#94a8b0]">طول المسار</div>
              <div dir="ltr" className="font-mono text-base font-bold text-[#e8b954]">
                {comparison.active.path.length > 0 ? `${comparison.active.path.length} خطوة` : 'مغلق'}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#213138] pt-2.5">
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">حجم خلية SpatialGrid</span>
                <span dir="ltr" className="font-mono text-[#e8b954]">{spatialCellSize}x{spatialCellSize}</span>
              </div>
              <input type="range" min={2} max={8} value={spatialCellSize} onChange={(e) => setSpatialCellSize(Number(e.target.value))} className="w-full accent-[#e8b954]" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">عدد الوحدات N</span>
                <span dir="ltr" className="font-mono text-[#63c7d6]">{unitCount}</span>
              </div>
              <input type="range" min={50} max={1000} step={50} value={unitCount} onChange={(e) => setUnitCount(Number(e.target.value))} className="w-full accent-[#63c7d6]" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">خيوط المسارات (Workers)</span>
                <span dir="ltr" className="font-mono text-[#87d69b]">{workers}</span>
              </div>
              <input type="range" min={1} max={8} value={workers} onChange={(e) => setWorkers(Number(e.target.value))} className="w-full accent-[#87d69b]" />
            </label>
          </div>

          <div className="bg-[#0c1214] border border-[#213138] rounded-md p-2.5 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#94a8b0]">تسريع SpatialGrid عن <bdi dir="ltr">O(N²)</bdi>:</span>
              <span dir="ltr" className="font-mono font-bold text-[#87d69b]">{spatialMetrics.speedup}x</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a8b0]">عمليات الشبكة vs القوة الغاشمة:</span>
              <span dir="ltr" className="font-mono text-[#edf3f5]">
                {spatialMetrics.spatialOps} / {spatialMetrics.bruteForceOps}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a8b0]">إطارات حاجز المسارات (Barrier):</span>
              <span dir="ltr" className="font-mono text-[#e8b954]">{barrierFrames} إطار</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
