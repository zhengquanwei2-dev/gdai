import { getOrbPrefs, subscribeOrbPrefs, updateOrbPrefs } from '../orb/orbPrefs';

export { registerMediaElement, speakText, stopSpeech, type SpeechOptions } from './audio';

export function isSoundEnabled() {
  return getOrbPrefs().soundEnabled;
}

export function setSoundEnabledState(soundEnabled: boolean) {
  updateOrbPrefs({ soundEnabled });
}

// Each note is [fundamental in Hz, delay, decay] in seconds. A short, softer
// overtone above the octave gives the six cues the same ceramic timbre.
type Note = [frequency: number, delay: number, decay: number];
const cues = {
  create: [[392, 0, .13], [587.33, .075, .23]],
  complete: [[523.25, 0, .14], [659.25, .055, .16], [783.99, .12, .25]],
  reminder: [[698.46, 0, .19], [698.46, .205, .24]],
  favorite: [[880, 0, .08], [1174.66, .045, .15]],
  error: [[349.23, 0, .12], [293.66, .09, .22]],
  delivery: [[440, 0, .17], [659.25, .075, .19], [880, .15, .28], [987.77, .24, .32]],
  click: [[640, 0, .055]],
  switch: [[520, 0, .06], [780, .04, .08]],
  pop: [[740, 0, .07], [1040, .045, .09]],
} satisfies Record<string, Note[]>;

export type Chime = keyof typeof cues | 'success';
let output: GainNode | undefined;
let lastCue = -Infinity;

function getOutput() {
  if (output) return output;
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  const ctx = new Ctor();
  const master = ctx.createGain();
  master.gain.value = getOrbPrefs().soundVolume;
  master.connect(ctx.destination);
  subscribeOrbPrefs(({ soundVolume, soundEnabled }) => {
    master.gain.setTargetAtTime(soundEnabled ? soundVolume : 0, ctx.currentTime, .008);
  });
  output = master;
  return master;
}

export function playChime(kind: Chime = 'click') {
  const { soundEnabled, soundVolume } = getOrbPrefs();
  if (!soundEnabled || !soundVolume || typeof window === 'undefined') return;
  // A task event and its toast can describe the same action.
  const now = performance.now();
  if (now - lastCue < 160) return;
  try {
    const master = getOutput();
    if (!master) return;
    const ctx = master.context as AudioContext;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    lastCue = now;
    const start = ctx.currentTime;
    for (const [frequency, delay, decay] of cues[kind === 'success' ? 'complete' : kind]) {
      const strike = start + delay;
      const tone = (hz: number, duration: number, peak: number) => {
        const osc = ctx.createOscillator();
        const envelope = ctx.createGain();
        osc.frequency.value = hz;
        envelope.gain.setValueAtTime(0, strike);
        envelope.gain.linearRampToValueAtTime(peak, strike + .009);
        envelope.gain.exponentialRampToValueAtTime(.0001, strike + duration);
        osc.connect(envelope).connect(master);
        osc.start(strike);
        osc.stop(strike + duration + .01);
      };
      tone(frequency, decay, .052);
      tone(frequency * 2.027, decay * .58, .009);
    }
  } catch {
    // System audio can be unavailable, including when the context limit is reached.
  }
}
