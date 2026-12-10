import React, { useEffect, useRef, useState } from 'react';
import {
  EasingMode,
  TeamColorShaderMode,
  applyEasing,
  applyTeamColorToRgba,
  getEasingFormulaText,
  lerp
} from '../../tech/equations';

const TEAM_SWATCHES = ['#63c7d6', '#f27474', '#87d69b', '#e8b954', '#a855f7'];

function buildTankSpriteBuffer(teamHex: string, mode: TeamColorShaderMode): ImageData {
  const size = 48;
  const data = new Uint8ClampedArray(size * size * 4);
  const putPixel = (px: number, py: number, r: number, g: number, b: number, a = 255) => {
    if (px < 0 || py < 0 || px >= size || py >= size) return;
    const idx = (py * size + px) * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = a;
  };
  for (let y = 12; y <= 35; y++) {
    for (let x = 8; x <= 39; x++) {
      const isTrack = y <= 16 || y >= 31;
      const isMaskBand = !isTrack && x >= 13 && x <= 31 && y >= 18 && y <= 29;
      if (isTrack) putPixel(x, y, 42, 54, 62);
      else if (isMaskBand) putPixel(x, y, 18, 225, 28);
      else putPixel(x, y, 92, 108, 118);
    }
  }
  for (let y = 22; y <= 25; y++) {
    for (let x = 28; x <= 45; x++) {
      putPixel(x, y, 145, 165, 178);
    }
  }
  applyTeamColorToRgba(data, teamHex, mode);
  return new ImageData(data, size, size);
}

export function DoubleBufferAnimLab() {
  const [tickRate, setTickRate] = useState<15 | 30 | 60>(30);
  const [easing, setEasing] = useState<EasingMode>('easeOut');
  const [teamColor, setTeamColor] = useState('#63c7d6');
  const [shaderMode, setShaderMode] = useState<TeamColorShaderMode>('pureGreenTeamColor');
  const [alphaVal, setAlphaVal] = useState(0);

  const laneCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const curveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = 48;
    off.height = 48;
    const octx = off.getContext('2d');
    if (octx) {
      octx.putImageData(buildTankSpriteBuffer(teamColor, shaderMode), 0, 0);
      spriteCanvasRef.current = off;
    }
  }, [teamColor, shaderMode]);

  useEffect(() => {
    const c = curveCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c1214';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#213138';
    ctx.strokeRect(14, 10, w - 28, h - 20);

    ctx.strokeStyle = '#63c7d6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const y = applyEasing(t, easing);
      const px = 14 + t * (w - 28);
      const py = h - 10 - y * (h - 20);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }, [easing]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let prevX = 40;
    let currX = 40;
    let dir = 1;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fixedDt = 1 / tickRate;
      acc += rawDt;
      while (acc >= fixedDt) {
        acc -= fixedDt;
        prevX = currX;
        currX += dir * 135 * fixedDt;
        if (currX > 520) {
          currX = 520;
          dir = -1;
        } else if (currX < 40) {
          currX = 40;
          dir = 1;
        }
      }
      const alpha = acc / fixedDt;
      const easedAlpha = applyEasing(alpha, easing);
      setAlphaVal(Number(easedAlpha.toFixed(2)));

      const c = laneCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          const w = c.width;
          const h = c.height;
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#0c1214';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = '#213138';
          ctx.beginPath();
          ctx.moveTo(16, h / 2);
          ctx.lineTo(w - 16, h / 2);
          ctx.stroke();

          ctx.fillStyle = '#87d69b';
          ctx.font = '11px monospace';
          ctx.fillText(`Double Buffer + Easing (120 FPS) · alpha=${easedAlpha.toFixed(2)}`, 16, 22);
          ctx.fillStyle = '#f27474';
          ctx.fillText(`Raw Tick Without Interpolation (${tickRate} Hz)`, 16, h / 2 + 22);

          const interpX = lerp(prevX, currX, easedAlpha);
          const sprite = spriteCanvasRef.current;
          if (sprite) {
            ctx.save();
            ctx.translate(interpX, 60);
            if (dir < 0) ctx.scale(-1, 1);
            ctx.drawImage(sprite, -22, -22, 44, 44);
            ctx.restore();

            ctx.save();
            ctx.translate(currX, h / 2 + 56);
            if (dir < 0) ctx.scale(-1, 1);
            ctx.drawImage(sprite, -22, -22, 44, 44);
            ctx.restore();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [tickRate, easing]);

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#edf3f5]">مقارنة المخزن المزدوج (120 FPS) مقابل تحديث المنطق الخام</span>
            <div className="flex items-center gap-1.5">
              {([15, 30, 60] as const).map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => setTickRate(hz)}
                  className={`min-h-[34px] px-2.5 rounded-md font-mono border ${
                    tickRate === hz
                      ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                      : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={laneCanvasRef}
            width={580}
            height={210}
            className="w-full h-[200px] rounded-md border border-[#38515c] bg-[#0c1214]"
          />

          <div className="bg-[#152024] border border-[#213138] rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2">
            <code dir="ltr" className="font-mono text-[#63c7d6]">
              renderX = prevX + (currX - prevX) * alpha ({alphaVal.toFixed(2)})
            </code>
            <code dir="ltr" className="font-mono text-[#87d69b]">
              {getEasingFormulaText(easing)}
            </code>
          </div>
        </div>

        <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-3">
          <div>
            <div className="font-semibold text-[#edf3f5] mb-1.5">دالة التنعيم (Easing Curve)</div>
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              {(['linear', 'easeIn', 'easeOut', 'easeInOut'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setEasing(m)}
                  className={`min-h-[34px] px-2 rounded-md border font-mono text-[11px] ${
                    easing === m
                      ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                      : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <canvas
              ref={curveCanvasRef}
              width={260}
              height={95}
              className="w-full h-[90px] rounded-md border border-[#213138]"
            />
          </div>

          <div className="border-t border-[#213138] pt-2.5 space-y-2">
            <div className="font-semibold text-[#edf3f5]">مظلل صبغ الفرق (Team Color Shader)</div>
            <div className="flex items-center gap-2">
              {TEAM_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`لون الفصيل ${hex}`}
                  onClick={() => setTeamColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-7 h-7 rounded-md border-2 ${
                    teamColor === hex ? 'border-white scale-110' : 'border-[#213138]'
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['pureGreenTeamColor', 'hueShiftTeamColor', 'hueAddTeamColor', 'plain'] as const).map((sm) => (
                <button
                  key={sm}
                  type="button"
                  onClick={() => setShaderMode(sm)}
                  className={`min-h-[34px] px-2 rounded-md border font-mono text-[10px] truncate ${
                    shaderMode === sm
                      ? 'bg-[#163840] border-[#87d69b] text-[#87d69b]'
                      : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                  }`}
                >
                  {sm}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
