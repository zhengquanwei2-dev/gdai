/**
 * Zero-dependency Web Audio API porcelain micro-chime synthesizer.
 * Generates subtle, organic acoustic feedback when user opts into UI sound effects.
 */
import { readBrandStorage, writeBrandStorage } from './storage';

let audioCtx: AudioContext | null = null;
let enabled = readBrandStorage('sound') === '1';

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabledState(next: boolean): void {
  enabled = next;
  writeBrandStorage('sound', next ? '1' : '0');
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playChime(kind: 'click' | 'switch' | 'success' | 'pop' = 'click'): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const tone = (freq: number, start: number, dur: number, gainPeak: number, type: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  if (kind === 'click') {
    tone(640, t, 0.055, 0.035, 'triangle');
  } else if (kind === 'switch') {
    tone(520, t, 0.06, 0.03, 'sine');
    tone(780, t + 0.04, 0.08, 0.03, 'sine');
  } else if (kind === 'pop') {
    tone(740, t, 0.07, 0.04, 'sine');
    tone(1040, t + 0.045, 0.09, 0.03, 'sine');
  } else if (kind === 'success') {
    // Gentle pentatonic celadon chord (C5 -> E5 -> G5 -> C6)
    tone(523.25, t, 0.14, 0.038, 'sine');
    tone(659.25, t + 0.06, 0.16, 0.034, 'sine');
    tone(783.99, t + 0.12, 0.22, 0.032, 'sine');
    tone(1046.5, t + 0.18, 0.26, 0.026, 'sine');
  }
}
