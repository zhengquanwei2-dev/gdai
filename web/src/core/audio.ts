import { getOrbPrefs, subscribeOrbPrefs } from '../orb/orbPrefs';

export interface AudioTrack {
  id: string;
  title: string;
  subtitle?: string;
  src: string;
}

interface PlayerState {
  track: AudioTrack | null;
  kind: 'media' | 'speech' | 'case';
  playing: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
}

interface Foreground {
  media?: Set<HTMLMediaElement>;
  group?: string;
  addMedia?: (media: HTMLMediaElement) => void;
  removeMedia?: (media: HTMLMediaElement) => void;
  frame?: HTMLIFrameElement;
  automatic?: boolean;
  toggle?: () => void;
  seek?: (seconds: number) => void;
  setRate?: (rate: number) => void;
  dispose: () => void;
}

const idle: PlayerState = {
  track: null, kind: 'media', playing: false, currentTime: 0, duration: 0, playbackRate: 1,
};
let state = idle;
let active: Foreground | null = null;
let warn: ((message: string) => void) | undefined;
const listeners = new Set<() => void>();
const mediaTracks = new WeakMap<HTMLMediaElement, AudioTrack>();

export function getPlayerState() {
  return state;
}

export function subscribePlayer(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(changes: Partial<PlayerState>) {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}

function select(next: Foreground | null, initial: Partial<PlayerState>) {
  const previous = active;
  active = next;
  previous?.dispose();
  publish({ ...idle, ...initial });
}

export function closePlayer() {
  if (active) select(null, idle);
}

export function togglePlay() {
  active?.toggle?.();
}

export function seek(seconds: number) {
  if (!Number.isFinite(seconds)) return;
  active?.seek?.(Math.max(0, Math.min(seconds, state.duration || seconds)));
}

export function setPlaybackRate(rate: number) {
  if (Number.isFinite(rate)) active?.setRate?.(Math.max(.5, Math.min(2, rate)));
}

function mediaInfo(element: HTMLMediaElement): AudioTrack {
  const src = element.currentSrc || element.src;
  const fallback = element instanceof HTMLVideoElement ? '视频预览' : '音频试听';
  return mediaTracks.get(element) ?? {
    id: element.id || src,
    title: element.dataset.audioTitle || element.getAttribute('aria-label') || element.title || fallback,
    src,
  };
}

// Inline controls, detached WaveSurfer media and library tracks share the actual
// playback element. Only tracks explicitly in the same editor group may overlap.
function selectMedia(first: HTMLMediaElement, ownedTrack?: AudioTrack) {
  if (active?.media?.has(first)) return;
  const group = first.closest<HTMLElement>('[data-audio-group]')?.dataset.audioGroup;
  if (group && active?.group === group) {
    active.addMedia?.(first);
    return;
  }

  const members = new Set<HTMLMediaElement>();
  const connected = new Set<HTMLMediaElement>();
  const observer = new MutationObserver(() => {
    for (const media of connected) {
      if (!media.isConnected) removeMedia(media);
    }
  });
  function sync() {
    if (active !== source) return;
    const all = Array.from(members);
    const lead = all.find((media) => !media.paused) || all[0];
    if (!lead) return;
    publish({
      playing: !lead.paused && !lead.ended,
      currentTime: lead.currentTime || 0,
      duration: Number.isFinite(lead.duration) ? lead.duration : 0,
      playbackRate: lead.playbackRate,
    });
  }
  function fail(media: HTMLMediaElement) {
    if (active !== source || !members.has(media)) return;
    removeMedia(media);
    warn?.('音频或视频暂时无法播放，请稍后重试。');
  }
  function onError(event: Event) {
    fail(event.currentTarget as HTMLMediaElement);
  }
  function onEmptied(event: Event) {
    removeMedia(event.currentTarget as HTMLMediaElement);
  }
  function play(media: HTMLMediaElement) {
    void media.play().catch((error: DOMException) => {
      if (error.name !== 'AbortError') fail(media);
    });
  }
  const events = ['timeupdate', 'durationchange', 'play', 'pause', 'ended', 'ratechange', 'seeked'];
  function addMedia(media: HTMLMediaElement) {
    members.add(media);
    if (media.isConnected) {
      connected.add(media);
      observer.observe(document.body, { childList: true, subtree: true });
    }
    for (const event of events) media.addEventListener(event, sync);
    media.addEventListener('error', onError);
    media.addEventListener('emptied', onEmptied);
    sync();
  }
  function removeMedia(media: HTMLMediaElement) {
    if (!members.delete(media)) return;
    connected.delete(media);
    for (const event of events) media.removeEventListener(event, sync);
    media.removeEventListener('error', onError);
    media.removeEventListener('emptied', onEmptied);
    media.pause();
    if (active !== source) return;
    if (!members.size) closePlayer();
    else sync();
  }
  const source: Foreground = {
    media: members, group, addMedia, removeMedia,
    toggle() {
      const pause = Array.from(members).some((media) => !media.paused);
      for (const media of members) {
        if (pause) media.pause();
        else play(media);
      }
      sync();
    },
    seek(seconds) {
      for (const media of members) media.currentTime = Math.min(seconds, media.duration || seconds);
      sync();
    },
    setRate(rate) {
      for (const media of members) media.playbackRate = rate;
      sync();
    },
    dispose() {
      observer.disconnect();
      for (const media of members) removeMedia(media);
      if (ownedTrack) {
        first.removeAttribute('src');
        first.load();
      }
    },
  };
  select(source, { track: ownedTrack ?? mediaInfo(first) });
  addMedia(first);
}

export function playTrack(track: AudioTrack, startSeconds?: number) {
  if (!track.src) return;
  if (!active?.media || state.track?.id !== track.id || state.track.src !== track.src) {
    selectMedia(new Audio(track.src), track);
  } else if (state.track.title !== track.title || state.track.subtitle !== track.subtitle) {
    publish({ track });
  }
  if (startSeconds !== undefined) seek(startSeconds);
  if (!state.playing) togglePlay();
}

function onMediaPlay(event: Event) {
  const media = event.target;
  if (media instanceof HTMLMediaElement && !media.paused) selectMedia(media);
}

export function registerMediaElement(media: HTMLMediaElement, track: AudioTrack) {
  mediaTracks.set(media, track);
  media.addEventListener('play', onMediaPlay);
  if (!media.paused) selectMedia(media);
  return () => {
    mediaTracks.delete(media);
    media.removeEventListener('play', onMediaPlay);
    active?.removeMedia?.(media);
  };
}

export interface SpeechOptions {
  id?: string;
  title?: string;
  rate?: number;
  pitch?: number;
  lang?: string;
  voiceName?: string;
  automatic?: boolean;
  onEnd?: () => void;
  onError?: () => void;
  onStop?: () => void;
}

export function stopSpeech(id?: string) {
  if (state.kind === 'speech' && (!id || id === state.track?.id)) closePlayer();
}

export function speakText(input: string, options: SpeechOptions = {}): boolean {
  const prefs = getOrbPrefs();
  const text = input.trim();
  if (!text || (options.automatic && (!prefs.voiceEnabled || state.playing))) return false;
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    options.onError?.();
    return false;
  }
  const synth = window.speechSynthesis;
  const voiceName = options.voiceName ?? prefs.voiceName;
  const voice = synth.getVoices().find((item) => item.name === voiceName || item.voiceURI === voiceName);
  const rate = Math.min(2, Math.max(.5, options.rate || prefs.voiceRate));
  let utterance: SpeechSynthesisUtterance | undefined;
  let clock: number | undefined;
  let offset = 0;
  let done = false;

  function cancelUtterance() {
    window.clearInterval(clock);
    if (!utterance) return;
    utterance = undefined;
    synth.cancel();
  }
  function finish(error: boolean) {
    if (active !== source) return;
    done = true;
    utterance = undefined;
    closePlayer();
    if (error) {
      if (options.onError) options.onError();
      else warn?.('当前语音无法朗读，请切换系统声音后重试。');
    } else options.onEnd?.();
  }
  function read() {
    cancelUtterance();
    // Native synthesis exposes character boundaries, never a media duration.
    // Limit each utterance so long passages can also be resumed or re-timed.
    const start = offset;
    const part = text.slice(start, start + 160);
    const split = part.length === 160 ? part.search(/[。！？.!?\n][^。！？.!?\n]*$/) + 1 : 0;
    const chunk = split ? part.slice(0, split) : part;
    const next = new SpeechSynthesisUtterance(chunk);
    utterance = next;
    next.lang = options.lang || voice?.lang || 'zh-CN';
    if (voice) next.voice = voice;
    next.pitch = Math.max(0, Math.min(2, options.pitch ?? 1));
    next.rate = state.playbackRate;
    next.onstart = () => {
      if (utterance !== next) return;
      // Some voices do not emit boundary events. Show an approximate position
      // until the first real word boundary arrives, without advancing the queue.
      const began = performance.now();
      const charsPerSec = /[\u3400-\u9fff]/.test(chunk) ? 4.4 : 13;
      clock = window.setInterval(() => {
        if (utterance !== next) return;
        const chars = Math.floor((performance.now() - began) / 1000 * charsPerSec * next.rate);
        offset = start + Math.min(chunk.length - 1, chars);
        publish({ currentTime: offset });
      }, 240);
    };
    next.onboundary = (event) => {
      if (utterance !== next) return;
      if (event.charIndex > 0) window.clearInterval(clock);
      offset = start + event.charIndex;
      publish({ currentTime: offset });
    };
    next.onend = () => {
      if (utterance !== next) return;
      window.clearInterval(clock);
      utterance = undefined;
      offset = start + chunk.length;
      if (offset < text.length) read();
      else finish(false);
    };
    next.onerror = () => { if (utterance === next) finish(true); };
    publish({ playing: true, currentTime: offset });
    try {
      synth.speak(next);
    } catch {
      finish(true);
    }
  }
  const source: Foreground = {
    automatic: options.automatic,
    toggle() {
      if (state.playing) {
        cancelUtterance();
        publish({ playing: false });
      } else read();
    },
    seek(position) {
      offset = Math.min(Math.floor(position), text.length - 1);
      if (state.playing) read();
      else publish({ currentTime: offset });
    },
    setRate(playbackRate) {
      publish({ playbackRate });
      if (state.playing) read();
    },
    dispose() {
      cancelUtterance();
      if (!done) options.onStop?.();
    },
  };
  select(source, {
    kind: 'speech',
    track: { id: options.id || 'speech', title: options.title || text.slice(0, 40), src: '' },
    duration: text.length,
    playbackRate: rate,
  });
  read();
  return !done;
}

function onCaseAudio(event: MessageEvent) {
  if (event.data?.type !== 'gdai:case-audio' || !event.source) return;
  // Sandboxed srcDoc frames have opaque origins. Match the actual window of a
  // marked preview instead of trusting all messages from a "null" origin.
  const frames = document.querySelectorAll<HTMLIFrameElement>('iframe[data-case-audio="true"]');
  const frame = Array.from(frames).find((item) => item.contentWindow === event.source);
  if (!frame) return;
  const { state: phase, currentTime, duration, playbackRate, title } = event.data;
  const progress: Partial<PlayerState> = {};
  if (Number.isFinite(duration) && duration > 0) progress.duration = duration;
  if (Number.isFinite(currentTime) && currentTime >= 0) progress.currentTime = currentTime;
  if (Number.isFinite(playbackRate) && playbackRate > 0) progress.playbackRate = playbackRate;
  if (active?.frame === frame) {
    if (phase === 'end' || phase === 'stop' || (phase === 'pause' && !state.duration)) {
      // A stop sent back to a frame that already finished could cancel the next clip.
      active.frame = undefined;
      closePlayer();
    } else if (phase === 'time') publish(progress);
    else if (phase === 'pause' || phase === 'play') publish({ ...progress, playing: phase === 'play' });
    return;
  }
  if (phase !== 'play') return;
  function onUnload() {
    const foreground = active;
    if (!foreground || foreground.frame !== frame) return;
    foreground.frame = undefined;
    closePlayer();
  }
  const observer = new MutationObserver(() => {
    if (!frame.isConnected) onUnload();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  frame.addEventListener('load', onUnload);
  const label = typeof title === 'string' && title || frame.title || '案例试听';
  const command = (action: string, value?: number) => {
    frame.contentWindow?.postMessage({ type: 'gdai:case-control', action, value }, '*');
  };
  select({
    frame,
    toggle() { command(state.playing ? 'pause' : 'play'); },
    seek(value) { command('seek', value); },
    setRate(value) { command('rate', value); },
    dispose() {
      observer.disconnect();
      frame.removeEventListener('load', onUnload);
      this.frame?.contentWindow?.postMessage({ type: 'gdai:case-stop' }, '*');
    },
  }, { kind: 'case', track: { id: 'case', title: label, src: '' }, playing: true, ...progress });
}

export function installAudioController(onWarning: (message: string) => void) {
  warn = onWarning;
  document.addEventListener('play', onMediaPlay, true);
  window.addEventListener('message', onCaseAudio);
  window.addEventListener('pagehide', closePlayer);
  const unsubscribe = subscribeOrbPrefs(({ voiceEnabled }) => {
    if (active?.automatic && !voiceEnabled) closePlayer();
  });
  return () => {
    document.removeEventListener('play', onMediaPlay, true);
    window.removeEventListener('message', onCaseAudio);
    window.removeEventListener('pagehide', closePlayer);
    unsubscribe();
    warn = undefined;
    closePlayer();
  };
}
