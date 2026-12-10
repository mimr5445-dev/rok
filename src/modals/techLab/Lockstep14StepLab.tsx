import React, { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, Play, Pause, RotateCcw, ShieldAlert, StepForward } from 'lucide-react';
import { EngineTelemetrySnapshot } from '../../core/types';
import {
  TECH_PIPELINE_STEPS_14,
  computeEngineChecksum,
  formatChecksumHex
} from '../../tech/equations';

interface PeerUnit {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  angle: number;
}

interface SimCommand {
  seq: number;
  issuedTick: number;
  execTick: number;
  tx: number;
  ty: number;
}

interface PeerState {
  tick: number;
  units: PeerUnit[];
  queue: SimCommand[];
  lastChecksum: string;
  desynced: boolean;
}

function makeInitialPeer(): PeerState {
  return {
    tick: 0,
    units: [
      { id: 'tank_01', x: 56, y: 105, tx: 56, ty: 105, hp: 100, angle: 0 },
      { id: 'tank_02', x: 112, y: 155, tx: 112, ty: 155, hp: 100, angle: 0 }
    ],
    queue: [],
    lastChecksum: '0x811C9DC5',
    desynced: false
  };
}

function hashPeer(peer: PeerState): string {
  const entities = peer.units.map((u) => ({
    id: u.id,
    actorId: 'tank',
    kind: 'vehicle' as const,
    domain: 'land' as const,
    faction: 'blue' as const,
    x: u.x,
    y: u.y,
    prevX: u.x,
    prevY: u.y,
    angle: u.angle,
    prevAngle: u.angle,
    currentSpeed: 0,
    altitude: 0,
    prevAltitude: 0,
    bankAngle: 0,
    prevBankAngle: 0,
    path: [],
    speed: 90,
    turnRate: 4,
    scale: 24,
    scaleMul: 1,
    radius: 10,
    buildProgress: 1,
    prevBuildProgress: 1,
    buildRate: 1,
    isMoving: Math.hypot(u.tx - u.x, u.ty - u.y) > 1,
    arrivedTick: null,
    builtTick: null,
    homeX: u.x,
    homeY: u.y,
    pendingStrike: null,
    hp: u.hp
  }));
  return formatChecksumHex(computeEngineChecksum(peer.tick, entities, []));
}

function stepPeer(peer: PeerState, dt: number): void {
  peer.tick += 1;
  const due: SimCommand[] = [];
  const rest: SimCommand[] = [];
  for (let i = 0; i < peer.queue.length; i++) {
    if (peer.queue[i].execTick <= peer.tick) due.push(peer.queue[i]);
    else rest.push(peer.queue[i]);
  }
  peer.queue = rest;
  due.sort((a, b) => a.execTick - b.execTick || a.seq - b.seq);
  for (let i = 0; i < due.length; i++) {
    const cmd = due[i];
    const lead = peer.units[i % peer.units.length];
    if (lead) {
      lead.tx = cmd.tx;
      lead.ty = cmd.ty;
    }
  }
  for (let i = 0; i < peer.units.length; i++) {
    const u = peer.units[i];
    const dx = u.tx - u.x;
    const dy = u.ty - u.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1.5) {
      const stepDist = Math.min(dist, 92 * dt);
      u.angle = Math.atan2(dy, dx);
      u.x += (dx / dist) * stepDist;
      u.y += (dy / dist) * stepDist;
    }
  }
  if (peer.tick % 30 === 0 || peer.tick % 300 === 0) {
    peer.lastChecksum = hashPeer(peer);
  }
}

export function Lockstep14StepLab({ telemetry }: { telemetry: EngineTelemetrySnapshot | null }) {
  const [running, setRunning] = useState(true);
  const [lookaheadQ, setLookaheadQ] = useState(6);
  const [latencyMs, setLatencyMs] = useState(80);
  const [speedMult, setSpeedMult] = useState(1);
  const [stalled, setStalled] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [logLines, setLogLines] = useState<string[]>([
    '[Lockstep] تهيئة القرينين A و B بنفس البذرة والـ CommandBus.',
    '[Checksum] جاهز للتحقق عبر FNV-1a كل 300 تكة.'
  ]);
  const [hudStats, setHudStats] = useState({
    tickA: 0,
    tickB: 0,
    hashA: '0x811C9DC5',
    hashB: '0x811C9DC5',
    desync: false,
    pendingCount: 0
  });

  const peerARef = useRef<PeerState>(makeInitialPeer());
  const peerBRef = useRef<PeerState>(makeInitialPeer());
  const seqRef = useRef(0);
  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);
  const stallRef = useRef(false);
  const runningRef = useRef(true);
  const speedRef = useRef(1);

  useEffect(() => {
    stallRef.current = stalled;
  }, [stalled]);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  useEffect(() => {
    speedRef.current = speedMult;
  }, [speedMult]);

  const appendLog = (msg: string) => {
    setLogLines((prev) => [msg, ...prev].slice(0, 14));
  };

  const drawPeerCanvas = (canvas: HTMLCanvasElement | null, peer: PeerState, accent: string, label: string) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c1214';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 81, 92, 0.25)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    for (let i = 0; i < peer.units.length; i++) {
      const u = peer.units[i];
      if (Math.hypot(u.tx - u.x, u.ty - u.y) > 2) {
        ctx.strokeStyle = 'rgba(232, 185, 84, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(u.tx, u.ty);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(u.angle);
      ctx.fillStyle = peer.desynced ? '#f27474' : accent;
      ctx.fillRect(-10, -7, 20, 14);
      ctx.fillStyle = '#edf3f5';
      ctx.fillRect(2, -2, 11, 4);
      ctx.restore();
    }

    ctx.fillStyle = '#94a8b0';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${label} · T:${peer.tick}`, 10, 18);
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      if (runningRef.current && !stallRef.current) {
        const steps = Math.max(1, Math.round(speedRef.current));
        for (let s = 0; s < steps; s++) {
          stepPeer(peerARef.current, 1 / 30);
          stepPeer(peerBRef.current, 1 / 30);
        }
        setActiveStepIdx((prev) => (prev + 1) % TECH_PIPELINE_STEPS_14.length);
      }
      const pA = peerARef.current;
      const pB = peerBRef.current;
      const desync = pA.lastChecksum !== pB.lastChecksum;
      pA.desynced = desync;
      pB.desynced = desync;
      drawPeerCanvas(canvasARef.current, pA, '#63c7d6', 'Peer A');
      drawPeerCanvas(canvasBRef.current, pB, '#87d69b', 'Peer B');
      setHudStats({
        tickA: pA.tick,
        tickB: pB.tick,
        hashA: pA.lastChecksum,
        hashB: pB.lastChecksum,
        desync,
        pendingCount: pA.queue.length
      });
    }, 33);
    return () => window.clearInterval(id);
  }, []);

  const handleDispatchMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const tx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const ty = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const seq = ++seqRef.current;
    const issuedTick = peerARef.current.tick;
    const execTick = issuedTick + lookaheadQ;
    const cmd: SimCommand = { seq, issuedTick, execTick, tx: Math.round(tx), ty: Math.round(ty) };

    peerARef.current.queue.push(cmd);
    window.setTimeout(() => {
      peerBRef.current.queue.push({ ...cmd });
    }, latencyMs);
    appendLog(`[T+${lookaheadQ}] أمر #${seq}: صدر عند T=${issuedTick} -> سينفذ عند T=${execTick}`);
  };

  const handleInjectDesync = () => {
    peerBRef.current.units[0].x += 12.4;
    peerBRef.current.lastChecksum = hashPeer(peerBRef.current);
    peerBRef.current.desynced = true;
    appendLog(`⚠️ حقن خلل Desync عند T=${peerBRef.current.tick}: اختلاف البصمة FNV-1a!`);
  };

  const handleResync = () => {
    peerARef.current = makeInitialPeer();
    peerBRef.current = makeInitialPeer();
    setStalled(false);
    appendLog('✓ إعادة المزامنة الكاملة من الحالة الصفرية الموحدة.');
  };

  const activeStep = TECH_PIPELINE_STEPS_14[activeStepIdx];

  return (
    <div className="space-y-4 text-xs">
      {telemetry && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-[#111a1e] border border-[#213138] rounded-lg p-2.5">
          <div>
            <div className="text-[10px] text-[#94a8b0]">تكة المحرك الحي</div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-[#63c7d6]">{telemetry.tick}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a8b0]">بصمة FNV-1a</div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-[#87d69b]">{telemetry.checksumHex}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a8b0]">أوامر CommandBus</div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-[#edf3f5]">
              {telemetry.executedCommands} / {telemetry.pendingCommands} معلق
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a8b0]">خلايا SpatialGrid</div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-[#e8b954]">
              {telemetry.spatialGridOccupiedCells} خلية (max {telemetry.spatialGridMaxBucket})
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a8b0]">تقييمات Logic AST</div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-[#edf3f5]">
              {telemetry.autoTriggerEvaluations} ({telemetry.autoTriggerHits} تطابق)
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#94a8b0]">بوابة Lockstep</div>
            <div className={`font-bold ${telemetry.lockstepBlocked ? 'text-[#f27474]' : 'text-[#87d69b]'}`}>
              {telemetry.lockstepBlocked ? 'متوقفة بانتظار حزمة' : 'مفتوحة ومتزامنة'}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#edf3f5]">انقر داخل أي ساحة لإصدار أمر تحريك مجدول (T + {lookaheadQ})</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="min-h-[36px] px-2.5 rounded-md bg-[#163840] hover:bg-[#1e4c57] text-[#c7f0f7] border border-[#38515c] inline-flex items-center gap-1.5 font-semibold"
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? 'إيقاف' : 'تشغيل'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStalled((s) => !s);
                  appendLog(!stalled ? '⏸ تفعيل عائق Lockstep (نفاد حزم Q).' : '▶ فك عائق Lockstep.');
                }}
                className={`min-h-[36px] px-2.5 rounded-md border inline-flex items-center gap-1.5 font-semibold ${
                  stalled
                    ? 'bg-[#f27474]/20 border-[#f27474] text-[#f27474]'
                    : 'bg-[#1c2a30] hover:bg-[#24363e] border-[#38515c] text-[#edf3f5]'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{stalled ? 'فك الحجب' : 'محاكاة حجب الشبكة'}</span>
              </button>
              <button
                type="button"
                onClick={handleInjectDesync}
                className="min-h-[36px] px-2.5 rounded-md bg-[#e8b954]/15 hover:bg-[#e8b954]/25 border border-[#e8b954]/60 text-[#e8b954] inline-flex items-center gap-1.5 font-semibold"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>حقن Desync</span>
              </button>
              <button
                type="button"
                onClick={handleResync}
                className="min-h-[36px] px-2.5 rounded-md bg-[#1c2a30] hover:bg-[#24363e] border border-[#38515c] text-[#edf3f5] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مزامنة</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#94a8b0]">
                <span>القرين A (المحلي)</span>
                <span dir="ltr" className="font-mono tabular-nums text-[#63c7d6]">{hudStats.hashA}</span>
              </div>
              <canvas
                ref={canvasARef}
                width={320}
                height={190}
                onClick={handleDispatchMove}
                className="w-full h-[180px] rounded-md border border-[#38515c] cursor-crosshair bg-[#0c1214]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#94a8b0]">
                <span>القرين B (المتزامن)</span>
                <span
                  dir="ltr"
                  className={`font-mono tabular-nums ${hudStats.desync ? 'text-[#f27474]' : 'text-[#87d69b]'}`}
                >
                  {hudStats.hashB}
                </span>
              </div>
              <canvas
                ref={canvasBRef}
                width={320}
                height={190}
                onClick={handleDispatchMove}
                className="w-full h-[180px] rounded-md border border-[#38515c] cursor-crosshair bg-[#0c1214]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">نافذة التنبؤ Q (تكة)</span>
                <span dir="ltr" className="font-mono tabular-nums text-[#63c7d6]">{lookaheadQ}</span>
              </div>
              <input
                type="range"
                min={1}
                max={14}
                value={lookaheadQ}
                onChange={(e) => setLookaheadQ(Number(e.target.value))}
                className="accent-[#63c7d6]"
              />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">تأخير الشبكة (ms)</span>
                <span dir="ltr" className="font-mono tabular-nums text-[#e8b954]">{latencyMs} ms</span>
              </div>
              <input
                type="range"
                min={0}
                max={240}
                step={20}
                value={latencyMs}
                onChange={(e) => setLatencyMs(Number(e.target.value))}
                className="accent-[#e8b954]"
              />
            </label>
            <label className="bg-[#152024] border border-[#213138] rounded-md p-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="text-[#94a8b0]">مضاعف السرعة bt</span>
                <span dir="ltr" className="font-mono tabular-nums text-[#87d69b]">{speedMult}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={speedMult}
                onChange={(e) => setSpeedMult(Number(e.target.value))}
                className="accent-[#87d69b]"
              />
            </label>
          </div>
        </div>

        <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 flex flex-col justify-between gap-2">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-[#edf3f5] inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#63c7d6]" />
                <span>الحالة الحتمية وسجل الأوامر</span>
              </span>
              <span className="font-mono text-[10px] text-[#94a8b0]">T_A={hudStats.tickA} · T_B={hudStats.tickB}</span>
            </div>
            <div className="bg-[#0c1214] border border-[#213138] rounded-md p-2 h-[220px] overflow-y-auto space-y-1 font-mono text-[11px]">
              {logLines.map((line, idx) => (
                <div key={idx} className="text-[#94a8b0] border-b border-[#213138]/50 pb-1 last:border-0">
                  {line}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#152024] border border-[#38515c] rounded-md p-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#63c7d6]">
                خطوة {activeStep.id}: {activeStep.nameAr}
              </span>
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => (i + 1) % TECH_PIPELINE_STEPS_14.length)}
                className="px-2 py-1 rounded bg-[#1c2a30] hover:bg-[#24363e] text-[#edf3f5] inline-flex items-center gap-1 text-[10px]"
              >
                <StepForward className="w-3 h-3" />
                <span>تقدم خطوة</span>
              </button>
            </div>
            <code dir="ltr" className="block font-mono text-[11px] text-[#87d69b]">
              {activeStep.equation}
            </code>
            <p className="text-[11px] text-[#94a8b0]">{activeStep.detailAr}</p>
          </div>
        </div>
      </div>

      <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3">
        <div className="font-semibold text-[#edf3f5] mb-2">مسار التحديث الحتمي المكوّن من 14 خطوة داخل المحرك</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {TECH_PIPELINE_STEPS_14.map((s, idx) => {
            const isSelected = idx === activeStepIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`p-2.5 rounded-md border text-right transition-colors ${
                  isSelected
                    ? 'bg-[#163840] border-[#63c7d6] text-[#edf3f5]'
                    : 'bg-[#152024] hover:bg-[#1c2a30] border-[#213138] text-[#94a8b0]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono mb-1">
                  <span className="text-[#63c7d6] font-bold shrink-0">{s.id}</span>
                  <span dir="ltr" className="text-left break-all leading-tight">{s.engineRef}</span>
                </div>
                <div className="text-[11px] font-semibold leading-snug text-[#edf3f5]">{s.nameAr}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
