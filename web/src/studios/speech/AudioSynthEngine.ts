/**
 * Pure Web Audio API + OfflineAudioContext procedural soundscape synthesizer & 16-bit WAV exporter.
 * Zero external audio assets required; produces lush stereo ambient BGM & live FFT spectrum data.
 */

export type SoundscapePresetId = 'zen' | 'rain' | 'lofi' | 'pulse';

export interface SoundscapePreset {
  id: SoundscapePresetId;
  name: string;
  desc: string;
  freqs: number[];
}

export const SOUNDSCAPE_PRESETS: SoundscapePreset[] = [
  { id: 'zen', name: '禅意古琴泛音', desc: '宋式五声调式柔和和弦', freqs: [220, 293.66, 329.63, 440, 587.33] },
  { id: 'rain', name: '雨打竹林声景', desc: '温暖低通柔频雨声', freqs: [146.83, 220, 293.66] },
  { id: 'lofi', name: '黑胶暖调咖啡馆', desc: '七和弦温暖模拟合成', freqs: [196, 246.94, 293.66, 369.99] },
  { id: 'pulse', name: '科技发布会律动', desc: '现代深邃氛围脉冲', freqs: [130.81, 196, 261.63, 392] },
];

function buildGraph(
  ctx: BaseAudioContext,
  presetId: SoundscapePresetId,
  durationSec: number,
  dest: AudioNode,
  volume = 0.28,
) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, 0);
  master.gain.linearRampToValueAtTime(volume, Math.min(1.2, durationSec * 0.2));
  if (durationSec > 0 && Number.isFinite(durationSec)) {
    master.gain.setValueAtTime(volume, Math.max(1.2, durationSec - 1.2));
    master.gain.linearRampToValueAtTime(0.0001, durationSec);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = presetId === 'rain' ? 780 : presetId === 'pulse' ? 1150 : 1450;
  filter.Q.value = 0.9;
  filter.connect(master);
  master.connect(dest);

  const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === presetId) || SOUNDSCAPE_PRESETS[0];
  const nodesToStop: AudioScheduledSourceNode[] = [];

  // Harmonic pad voices
  preset.freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = presetId === 'pulse' ? 'triangle' : presetId === 'lofi' ? 'sine' : 'sine';
    osc.frequency.value = f;
    osc.detune.value = (idx % 2 === 0 ? 1 : -1) * (idx * 3.5);
    g.gain.value = (presetId === 'rain' ? 0.08 : 0.16) / preset.freqs.length;

    if (presetId === 'pulse') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 1.5;
      lfoGain.gain.value = g.gain.value * 0.55;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      lfo.start(0);
      nodesToStop.push(lfo);
    }

    osc.connect(g);
    g.connect(filter);
    osc.start(0);
    nodesToStop.push(osc);
  });

  // Filtered pink-ish noise layer for rain / vinyl warmth
  if (presetId === 'rain' || presetId === 'lofi') {
    const sampleLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(2, sampleLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < sampleLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.018) * 0.55;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = presetId === 'rain' ? 0.34 : 0.09;
    noise.connect(ng);
    ng.connect(filter);
    noise.start(0);
    nodesToStop.push(noise);
  }

  return { master, nodesToStop };
}

export class LiveSoundscapePlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stopNodes: AudioScheduledSourceNode[] = [];
  private masterGain: GainNode | null = null;

  start(presetId: SoundscapePresetId, volume = 0.3): AnalyserNode | null {
    this.stop();
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    analyser.connect(ctx.destination);

    const { master, nodesToStop } = buildGraph(ctx, presetId, 0, analyser, volume);
    this.ctx = ctx;
    this.analyser = analyser;
    this.masterGain = master;
    this.stopNodes = nodesToStop;
    return analyser;
  }

  setVolume(v: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.001, v), this.ctx.currentTime, 0.08);
    }
  }

  stop() {
    for (const n of this.stopNodes) {
      try {
        n.stop();
      } catch {}
    }
    this.stopNodes = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.masterGain = null;
  }
}

export function encodeWav(buffer: AudioBuffer): Blob {
  const numCh = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numCh * bytesPerSample;
  const dataBytes = len * blockAlign;
  const ab = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(ab);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  const channels = Array.from({ length: numCh }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

export async function renderSoundscapeWav(
  presetId: SoundscapePresetId,
  durationSec = 6,
  volume = 0.35,
): Promise<Blob> {
  const sr = 22050;
  const offline = new OfflineAudioContext(2, Math.floor(sr * durationSec), sr);
  buildGraph(offline, presetId, durationSec, offline.destination, volume);
  const rendered = await offline.startRendering();
  return encodeWav(rendered);
}
