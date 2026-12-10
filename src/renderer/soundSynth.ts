import { LoadedSounds, resolveSoundEvent } from '../content/soundResolver';
import {
  SoundBindingTarget,
  SoundConfigState,
  SoundEventMeta,
  SoundId,
  StoredAudioClip
} from '../core/types';

// مصدر أصوات مضمّنة (من محمّل المحتوى). لا يستورد SoundSynth أي شيء من Vite مباشرة، ليبقى قابلاً للاختبار في Node.
export interface BundledSoundSource {
  sounds: LoadedSounds | null;
  urlFor(relativeFile: string): string | null;
}

export interface SoundCatalogItem {
  id: SoundId;
  labelAr: string;
  category: 'weapon' | 'unit' | 'system';
}

export const SOUND_EVENT_CATALOG: SoundCatalogItem[] = [
  { id: 'explosion', labelAr: 'انفجار وتدمير', category: 'weapon' },
  { id: 'missile_launch', labelAr: 'إطلاق صاروخ', category: 'weapon' },
  { id: 'jet_takeoff', labelAr: 'إقلاع / تحليق طائرة', category: 'unit' },
  { id: 'cannon_fire', labelAr: 'دوي مدفع دبابة', category: 'weapon' },
  { id: 'gunfire_burst', labelAr: 'رشقة رصاص سريعة', category: 'weapon' },
  { id: 'artillery_fire', labelAr: 'قصف مدفعي بعيد', category: 'weapon' },
  { id: 'torpedo_launch', labelAr: 'إطلاق طوربيد بحري', category: 'weapon' },
  { id: 'ship_horn', labelAr: 'بوق سفينة / حاملة', category: 'unit' },
  { id: 'radar_ping', labelAr: 'نبضة رادار ومسح', category: 'system' },
  { id: 'spawn_pop', labelAr: 'إنزال وحدة جديدة', category: 'unit' },
  { id: 'move_order', labelAr: 'أمر تحرك بري', category: 'unit' },
  { id: 'build_complete', labelAr: 'اكتمال بناء منشأة', category: 'unit' },
  { id: 'alert_ping', labelAr: 'تنبيه تكتيكي', category: 'system' }
];

export const DEFAULT_SOUND_CONFIG: SoundConfigState = {
  masterVolume: 1.0,
  eventBindings: {},
  actorBindings: {}
};

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

interface DecodedClipEntry {
  buffer: AudioBuffer;
  offsetSec: number;
}

function computeLeadingSilenceOffset(buf: AudioBuffer): number {
  try {
    const chCount = buf.numberOfChannels;
    if (chCount <= 0 || buf.length <= 0) return 0;
    const channels: Float32Array[] = [];
    for (let c = 0; c < chCount; c++) {
      channels.push(buf.getChannelData(c));
    }
    const threshold = 0.014;
    const maxTrimSamples = Math.max(0, buf.length - Math.floor(buf.sampleRate * 0.06));
    let firstActive = -1;
    for (let i = 0; i < maxTrimSamples; i++) {
      for (let c = 0; c < chCount; c++) {
        if (Math.abs(channels[c][i]) >= threshold) {
          firstActive = i;
          break;
        }
      }
      if (firstActive !== -1) break;
    }
    if (firstActive <= 64) return 0;
    const backOff = Math.floor(buf.sampleRate * 0.003);
    return Math.max(0, (firstActive - backOff) / buf.sampleRate);
  } catch {
    return 0;
  }
}

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private soundConfig: SoundConfigState = {
    masterVolume: 1.0,
    eventBindings: {},
    actorBindings: {}
  };
  private clips = new Map<string, StoredAudioClip>();
  private decodedBuffers = new Map<string, DecodedClipEntry>();
  private decodingPromises = new Map<string, Promise<DecodedClipEntry | null>>();
  private bundled: BundledSoundSource | null = null;
  private bundledBuffers = new Map<string, DecodedClipEntry>();
  private bundledPending = new Map<string, Promise<DecodedClipEntry | null>>();
  private bundledPreloaded = false;
  private warnedBundled = new Set<string>();
  public muted = false;

  setSoundConfig(cfg?: SoundConfigState | null): void {
    this.soundConfig = cfg
      ? {
          masterVolume: typeof cfg.masterVolume === 'number' && Number.isFinite(cfg.masterVolume) ? Math.max(0, Math.min(1.5, cfg.masterVolume)) : 1.0,
          eventBindings: { ...(cfg.eventBindings ?? {}) },
          actorBindings: { ...(cfg.actorBindings ?? {}) }
        }
      : { masterVolume: 1.0, eventBindings: {}, actorBindings: {} };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.soundConfig.masterVolume, this.ctx.currentTime);
    }
  }

  getSoundConfig(): SoundConfigState {
    return this.soundConfig;
  }

  setClips(clipList: StoredAudioClip[]): void {
    const nextIds = new Set(clipList.map((c) => c.id));
    for (const key of this.decodedBuffers.keys()) {
      if (!nextIds.has(key)) this.decodedBuffers.delete(key);
    }
    this.clips.clear();
    for (const clip of clipList) {
      this.clips.set(clip.id, clip);
    }
  }

  ensureReady(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.soundConfig.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.recordDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.recordDest);
      }
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.bundledPreloaded && this.bundled?.sounds) {
      this.preloadBundled(this.ctx);
    }
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.preloadBundled(ctx);
  }

  isSuspendedOrUninitialized(): boolean {
    return !this.ctx || this.ctx.state === 'suspended';
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.65 + last * 1.4;
    }
    return buf;
  }

  private connectOutput(ctx: AudioContext, node: AudioNode): void {
    if (this.masterGain) {
      node.connect(this.masterGain);
    } else {
      node.connect(ctx.destination);
      if (this.recordDest) node.connect(this.recordDest);
    }
  }

  getAudioStream(): MediaStream | null {
    this.ensureReady();
    return this.recordDest?.stream ?? null;
  }

  private async decodeClipBuffer(ctx: AudioContext, clip: StoredAudioClip): Promise<DecodedClipEntry | null> {
    const cached = this.decodedBuffers.get(clip.id);
    if (cached) return cached;
    const inflight = this.decodingPromises.get(clip.id);
    if (inflight) return inflight;

    const task = (async () => {
      try {
        const ab = dataUrlToArrayBuffer(clip.dataUrl);
        if (!ab) return null;
        const decoded = await ctx.decodeAudioData(ab.slice(0));
        const entry: DecodedClipEntry = {
          buffer: decoded,
          offsetSec: computeLeadingSilenceOffset(decoded)
        };
        this.decodedBuffers.set(clip.id, entry);
        return entry;
      } catch {
        return null;
      } finally {
        this.decodingPromises.delete(clip.id);
      }
    })();

    this.decodingPromises.set(clip.id, task);
    return task;
  }

  private playClipBuffer(ctx: AudioContext, clip: StoredAudioClip, volume = 1, pitch = 1): void {
    const safeVol = Math.max(0, Math.min(1.5, volume));
    const safePitch = Math.max(0.4, Math.min(2.2, pitch));
    const cached = this.decodedBuffers.get(clip.id);
    if (cached) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = cached.buffer;
        src.playbackRate.value = safePitch;
        const g = ctx.createGain();
        g.gain.setValueAtTime(safeVol, ctx.currentTime);
        src.connect(g);
        this.connectOutput(ctx, g);
        src.start(ctx.currentTime, cached.offsetSec);
      } catch {
        // Ignore playback failure
      }
      return;
    }

    void this.decodeClipBuffer(ctx, clip).then((decoded) => {
      if (!decoded || this.muted || !this.ctx) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = decoded.buffer;
        src.playbackRate.value = safePitch;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(safeVol, this.ctx.currentTime);
        src.connect(g);
        this.connectOutput(this.ctx, g);
        src.start(this.ctx.currentTime, decoded.offsetSec);
      } catch {
        // Ignore playback failure
      }
    });
  }

  previewClip(clipId: string, volume = 1, pitch = 1): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const clip = this.clips.get(clipId);
    if (clip) {
      this.playClipBuffer(ctx, clip, volume, pitch);
    }
  }

  previewBinding(binding: SoundBindingTarget | undefined, fallbackId: SoundId): void {
    if (!binding) {
      this.playSynth(fallbackId, 1);
      return;
    }
    if (!binding.enabled) return;
    const ctx = this.ensureReady();
    if (!ctx) return;
    if (binding.source === 'clip' && binding.clipId) {
      const clip = this.clips.get(binding.clipId);
      if (clip) {
        this.playClipBuffer(ctx, clip, binding.volume, binding.pitch);
        return;
      }
    }
    this.playSynth(binding.synthId ?? fallbackId, binding.volume);
  }

  playLockTone(locked: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = locked ? 'sawtooth' : 'triangle';
      if (locked) {
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.setValueAtTime(1480, now + 0.055);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        this.connectOutput(ctx, gain);
        osc.start(now);
        osc.stop(now + 0.17);
      } else {
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.075);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(gain);
        this.connectOutput(ctx, gain);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {
      // Ignore audio errors
    }
  }

  play(id: SoundId, meta?: SoundEventMeta): void {
    const actorMap = meta?.actorId ? this.soundConfig.actorBindings[meta.actorId] : undefined;
    const actorKey =
      meta?.eventKind === 'spawn' ||
      meta?.eventKind === 'move' ||
      meta?.eventKind === 'strike' ||
      meta?.eventKind === 'build'
        ? meta.eventKind
        : undefined;
    const actorBinding = actorKey ? actorMap?.[actorKey] : undefined;
    const binding = actorBinding ?? this.soundConfig.eventBindings[id];

    if (binding) {
      if (!binding.enabled) return;
      const ctx = this.ensureReady();
      if (!ctx) return;
      if (binding.source === 'clip' && binding.clipId) {
        const clip = this.clips.get(binding.clipId);
        if (clip) {
          this.playClipBuffer(ctx, clip, binding.volume, binding.pitch);
          return;
        }
      }
      this.playSynth(binding.synthId ?? id, binding.volume, meta);
      return;
    }

    if (meta?.actorId) {
      const unitEvent =
        meta.eventKind === 'move'
          ? `unit_${meta.actorId}_move`
          : meta.eventKind === 'strike'
            ? `unit_${meta.actorId}_fire`
            : meta.eventKind === 'explosion' || meta.eventKind === 'impact'
              ? `unit_${meta.actorId}_impact`
              : meta.eventKind === 'spawn'
                ? `unit_${meta.actorId}_spawn`
                : null;
      if (unitEvent && this.playBundled(unitEvent, id)) return;
    }

    if (this.playBundled(id, id)) return;
    this.playSynth(id, 1.0, meta);
  }

  setBundledSounds(source: BundledSoundSource | null): void {
    this.bundled = source;
    this.bundledPreloaded = false;
    if (source?.sounds && this.ctx) {
      this.preloadBundled(this.ctx);
    }
  }

  private preloadBundled(ctx: AudioContext): void {
    if (this.bundledPreloaded || !this.bundled?.sounds) return;
    this.bundledPreloaded = true;
    const urls = new Set<string>();
    for (const fileList of Object.values(this.bundled.sounds.resolvedFiles)) {
      for (const rel of fileList) {
        const u = this.bundled.urlFor(rel);
        if (u) urls.add(u);
      }
    }
    for (const u of urls) {
      if (!this.bundledBuffers.has(u)) {
        this.decodeBundled(ctx, u);
      }
    }
  }

  // يشغّل ملفاً مضمّناً إن كان الحدث موجوداً في المانيفست أو مكتشفاً في مجلدات الوحدات.
  // يعطي أولوية للنسخ المفكوكة مسبقاً دون تأخير، مع تشذيب أي صمت ابتدائي.
  private playBundled(eventName: string, fallbackId: SoundId = 'alert_ping'): boolean {
    const src = this.bundled;
    if (!src || !src.sounds) return false;
    const picked = resolveSoundEvent(src.sounds, eventName, undefined, fallbackId, Math.floor(Math.random() * 1000));
    if (picked.source !== 'manifest') return false;
    const url = src.urlFor(picked.chosenFile);
    if (!url) {
      if (!this.warnedBundled.has(picked.chosenFile)) {
        this.warnedBundled.add(picked.chosenFile);
        console.warn(`[sound] ملف غير موجود للحدث "${eventName}": ${picked.chosenFile}`);
      }
      return false;
    }
    const ctx = this.ensureReady();
    if (!ctx) return false;
    let entry = this.bundledBuffers.get(url);
    if (!entry) {
      this.decodeBundled(ctx, url);
      // تحقّق إن كانت هناك نسخة بديلة لنفس الحدث مفكوكة مسبقاً لتشغيل فوري دون أي انتظار
      const variants = src.sounds.resolvedFiles[eventName] ?? [];
      for (const rel of variants) {
        const altUrl = src.urlFor(rel);
        const altEntry = altUrl ? this.bundledBuffers.get(altUrl) : undefined;
        if (altEntry) {
          entry = altEntry;
          break;
        }
      }
    }
    if (!entry) return false;
    const source = ctx.createBufferSource();
    source.buffer = entry.buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(picked.volume, ctx.currentTime);
    source.connect(gain);
    this.connectOutput(ctx, gain);
    source.start(ctx.currentTime, entry.offsetSec);
    return true;
  }

  private decodeBundled(ctx: AudioContext, url: string): void {
    if (this.bundledPending.has(url) || this.bundledBuffers.has(url)) return;
    const task = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => {
        const entry: DecodedClipEntry = {
          buffer: buf,
          offsetSec: computeLeadingSilenceOffset(buf)
        };
        this.bundledBuffers.set(url, entry);
        return entry;
      })
      .catch(() => {
        if (!this.warnedBundled.has(url)) {
          this.warnedBundled.add(url);
          console.warn(`[sound] تعذّر تحميل الملف: ${url}`);
        }
        return null;
      })
      .finally(() => {
        this.bundledPending.delete(url);
      });
    this.bundledPending.set(url, task);
  }

  playSynth(id: SoundId, gainMul = 1.0, meta?: SoundEventMeta): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const safeMul = Math.max(0, Math.min(1.5, gainMul));
    const connectScaled = (c: AudioContext, node: AudioNode) => {
      if (Math.abs(safeMul - 1.0) < 0.01) {
        this.connectOutput(c, node);
        return;
      }
      const g = c.createGain();
      g.gain.setValueAtTime(safeMul, c.currentTime);
      node.connect(g);
      this.connectOutput(c, g);
    };
    const origConnect = this.connectOutput.bind(this);
    this.connectOutput = connectScaled;
    try {
      const now = ctx.currentTime;

      if (id === 'explosion') {
        const isWaterCarrier = meta?.explosionProfileId === 'carrier_water_detonation' || meta?.actorId === 'nimitz_carrier';
        const isVulcanHe = meta?.explosionProfileId === 'vulcan_he_frag' || meta?.actorId === 'vulcan_drone';
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(isVulcanHe ? 155 : isWaterCarrier ? 105 : 125, now);
        subOsc.frequency.exponentialRampToValueAtTime(isVulcanHe ? 24 : 26, now + (isVulcanHe ? 0.68 : 0.55));
        subGain.gain.setValueAtTime(isVulcanHe ? 0.36 : 0.32, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + (isVulcanHe ? 0.78 : 0.65));
        subOsc.connect(subGain);
        this.connectOutput(ctx, subGain);
        subOsc.start(now);
        subOsc.stop(now + (isVulcanHe ? 0.8 : 0.66));

        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = isWaterCarrier ? 'bandpass' : 'lowpass';
          filter.frequency.setValueAtTime(isWaterCarrier ? 950 : isVulcanHe ? 2200 : 1400, now);
          filter.frequency.exponentialRampToValueAtTime(isWaterCarrier ? 240 : 140, now + 0.88);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(isVulcanHe ? 0.34 : 0.28, now);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.94);
          noise.connect(filter);
          filter.connect(nGain);
          this.connectOutput(ctx, nGain);
          noise.start(now);
          noise.stop(now + 0.96);
        }
        return;
      }

      if (id === 'jet_takeoff') {
        const isVulcan = meta?.actorId === 'vulcan_drone';
        if (isVulcan) {
          const prop = ctx.createOscillator();
          const pg = ctx.createGain();
          prop.type = 'sawtooth';
          prop.frequency.setValueAtTime(340, now);
          prop.frequency.exponentialRampToValueAtTime(590, now + 0.35);
          prop.frequency.exponentialRampToValueAtTime(240, now + 0.82);
          pg.gain.setValueAtTime(0.02, now);
          pg.gain.linearRampToValueAtTime(0.11, now + 0.03);
          pg.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
          prop.connect(pg);
          this.connectOutput(ctx, pg);
          prop.start(now);
          prop.stop(now + 0.85);
          return;
        }
        // زئير محرك نفاث متصاعد / بخار مقلاع الحاملة
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 1.6;
          bp.frequency.setValueAtTime(320, now);
          bp.frequency.exponentialRampToValueAtTime(1250, now + 0.35);
          bp.frequency.exponentialRampToValueAtTime(420, now + 0.88);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.04, now);
          g.gain.linearRampToValueAtTime(0.18, now + 0.035);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
          noise.connect(bp);
          bp.connect(g);
          this.connectOutput(ctx, g);
          noise.start(now);
          noise.stop(now + 0.96);
        }
        return;
      }

      if (id === 'missile_launch') {
        // انطلاق صاروخ باليستي: ضغط إشعال + اندفاع تصاعدي
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.Q.value = 0.9;
          hp.frequency.setValueAtTime(500, now);
          hp.frequency.exponentialRampToValueAtTime(2100, now + 0.55);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.22, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          noise.connect(hp);
          hp.connect(g);
          this.connectOutput(ctx, g);
          noise.start(now);
          noise.stop(now + 0.66);
        }
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.4);
        og.gain.setValueAtTime(0.1, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(og);
        this.connectOutput(ctx, og);
        osc.start(now);
        osc.stop(now + 0.43);
        return;
      }

      if (id === 'ship_horn') {
        // بوق سفينة/حاملة عميق
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        const g = ctx.createGain();
        o1.type = 'sawtooth';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(112, now);
        o2.frequency.setValueAtTime(148, now);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 380;
        g.gain.setValueAtTime(0.02, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        o1.connect(lp);
        o2.connect(lp);
        lp.connect(g);
        this.connectOutput(ctx, g);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 0.56);
        o2.stop(now + 0.56);
        return;
      }

      if (id === 'cannon_fire') {
        // دوي مدفع دبابة ثقيل: صدمة معدنية حادة + ضغط منخفض سريع
        const punch = ctx.createOscillator();
        const pGain = ctx.createGain();
        punch.type = 'triangle';
        punch.frequency.setValueAtTime(195, now);
        punch.frequency.exponentialRampToValueAtTime(38, now + 0.19);
        pGain.gain.setValueAtTime(0.36, now);
        pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        punch.connect(pGain);
        this.connectOutput(ctx, pGain);
        punch.start(now);
        punch.stop(now + 0.25);

        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.85;
          bp.frequency.setValueAtTime(1950, now);
          bp.frequency.exponentialRampToValueAtTime(220, now + 0.28);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.34, now);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          noise.connect(bp);
          bp.connect(nGain);
          this.connectOutput(ctx, nGain);
          noise.start(now);
          noise.stop(now + 0.32);
        }
        return;
      }

      if (id === 'gunfire_burst') {
        const isHeavyHmg = meta?.actorId === 'technical_pickup';
        const cadence = isHeavyHmg ? 0.095 : 0.068;
        const baseFreq = isHeavyHmg ? 165 : 340;
        const endFreq = isHeavyHmg ? 44 : 65;
        // رشقة 12.7مم ثقيلة للشاص أو 7.62مم سريعة للمقاتل
        for (let i = 0; i < 5; i++) {
          const t = now + i * cadence;
          const snapOsc = ctx.createOscillator();
          const snapGain = ctx.createGain();
          snapOsc.type = isHeavyHmg ? 'triangle' : 'sawtooth';
          snapOsc.frequency.setValueAtTime(baseFreq + (i % 2) * (isHeavyHmg ? 18 : 35), t);
          snapOsc.frequency.exponentialRampToValueAtTime(endFreq, t + (isHeavyHmg ? 0.075 : 0.045));
          snapGain.gain.setValueAtTime(isHeavyHmg ? 0.24 : 0.16, t);
          snapGain.gain.exponentialRampToValueAtTime(0.001, t + (isHeavyHmg ? 0.082 : 0.052));
          snapOsc.connect(snapGain);
          this.connectOutput(ctx, snapGain);
          snapOsc.start(t);
          snapOsc.stop(t + (isHeavyHmg ? 0.088 : 0.055));

          if (this.noiseBuffer) {
            const crack = ctx.createBufferSource();
            crack.buffer = this.noiseBuffer;
            const hp = ctx.createBiquadFilter();
            hp.type = 'bandpass';
            hp.Q.value = isHeavyHmg ? 0.85 : 1.1;
            hp.frequency.setValueAtTime((isHeavyHmg ? 1500 : 2600) + (i % 3) * 240, t);
            hp.frequency.exponentialRampToValueAtTime(isHeavyHmg ? 380 : 750, t + 0.065);
            const cGain = ctx.createGain();
            cGain.gain.setValueAtTime(isHeavyHmg ? 0.34 : 0.28, t);
            cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
            crack.connect(hp);
            hp.connect(cGain);
            this.connectOutput(ctx, cGain);
            crack.start(t, (i * 0.13) % 0.6, 0.08);
          }
        }
        return;
      }

      if (id === 'artillery_fire') {
        // دوي مدفع هاوتزر عميق مع ارتداد بعيد
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(145, now);
        sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
        sg.gain.setValueAtTime(0.38, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
        sub.connect(sg);
        this.connectOutput(ctx, sg);
        sub.start(now);
        sub.stop(now + 0.48);

        if (this.noiseBuffer) {
          const blast = ctx.createBufferSource();
          blast.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1600, now);
          lp.frequency.exponentialRampToValueAtTime(180, now + 0.55);
          const bg = ctx.createGain();
          bg.gain.setValueAtTime(0.32, now);
          bg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
          blast.connect(lp);
          lp.connect(bg);
          this.connectOutput(ctx, bg);
          blast.start(now);
          blast.stop(now + 0.6);
        }
        return;
      }

      if (id === 'torpedo_launch') {
        // اندفاع طوربيد تحت الماء
        if (this.noiseBuffer) {
          const bubble = ctx.createBufferSource();
          bubble.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'bandpass';
          lp.Q.value = 2.2;
          lp.frequency.setValueAtTime(420, now);
          lp.frequency.exponentialRampToValueAtTime(980, now + 0.25);
          lp.frequency.exponentialRampToValueAtTime(280, now + 0.55);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.2, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
          bubble.connect(lp);
          lp.connect(g);
          this.connectOutput(ctx, g);
          bubble.start(now);
          bubble.stop(now + 0.6);
        }
        return;
      }

      if (id === 'radar_ping') {
        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'sine';
        ping.frequency.setValueAtTime(1180, now);
        ping.frequency.exponentialRampToValueAtTime(880, now + 0.26);
        pg.gain.setValueAtTime(0.11, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        ping.connect(pg);
        this.connectOutput(ctx, pg);
        ping.start(now);
        ping.stop(now + 0.35);
        return;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      this.connectOutput(ctx, gain);

      if (id === 'spawn_pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (id === 'move_order') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (id === 'build_complete') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (id === 'alert_ping') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    } catch {
      // Ignore audio errors in restricted headless environments
    } finally {
      this.connectOutput = origConnect;
    }
  }
}
