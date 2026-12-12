import type {
  OrbActionId,
  OrbAgentBridge,
  OrbAvatarGlobal,
  OrbAvatarInstance,
  OrbMouthStyle,
  OrbWaitingStyle,
} from './orbTypes';
import { getOrbPrefs } from './orbPrefs';

export const ORB_AVATAR_SDK_URL =
  '/orb-avatar/sdk/orb-avatar-lite.umd.js?v=clover2';

export interface InlineOrbElement extends HTMLElement {
  play?: (action: OrbActionId) => void;
  startWaiting?: (style?: OrbWaitingStyle) => void;
  startListening?: () => void;
  connectAgent?: () => OrbAgentBridge;
}

interface InlineOrbTarget {
  el: InlineOrbElement;
  agent: OrbAgentBridge | null;
}

let sdkPromise: Promise<OrbAvatarGlobal> | null = null;
let activeBot: OrbAvatarInstance | null = null;
let activeAgent: OrbAgentBridge | null = null;
let lastListenAt = 0;
let listenResetTimer: number | null = null;
let inlineOrbCount = 0;
let hardBusyState: 'none' | 'listening' | 'waiting' | 'speaking' = 'none';
let lastUserActivityAt = Date.now();
let currentAutonomousMood: 'normal' | 'bored' | 'sleep' = 'normal';

const inlineTargets = new Set<InlineOrbTarget>();
const POKE_SEQUENCE: Array<{ action: OrbActionId; whisper: string }> = [
  { action: 'wink', whisper: '嗨，随时待命～' },
  { action: 'sparkle', whisper: '灵光一闪！' },
  { action: 'love', whisper: '收到满满灵感' },
  { action: 'laugh', whisper: '哈哈哈好痒～' },
  { action: 'magic', whisper: '星环时空跃迁！' },
  { action: 'shy', whisper: '哎呀别老戳我 ///' },
  { action: 'celebrate', whisper: '灵感烟花绽放！' },
];
let pokeCount = 0;
let pokeResetTimer: number | null = null;

type WhisperListener = (payload: { text: string; durationMs: number; seq: number }) => void;
const whisperListeners = new Set<WhisperListener>();
let whisperSeq = 0;

export function subscribeOrbWhisper(fn: WhisperListener): () => void {
  whisperListeners.add(fn);
  return () => {
    whisperListeners.delete(fn);
  };
}

export function orbWhisper(text: string, durationMs = 2400): void {
  const clean = text.trim();
  if (!clean || !getOrbPrefs().whispers) return;
  whisperSeq += 1;
  const payload = { text: clean, durationMs, seq: whisperSeq };
  for (const fn of whisperListeners) {
    try {
      fn(payload);
    } catch {}
  }
}

export function orbSetMouth(mouth: OrbMouthStyle): void {
  for (const t of inlineTargets) {
    try {
      t.el.setAttribute('mouth', mouth);
    } catch {}
  }
  try {
    activeBot?.setMouth(mouth);
  } catch {}
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function getVisibleInlineTargets(): InlineOrbTarget[] {
  const out: InlineOrbTarget[] = [];
  for (const t of inlineTargets) {
    if (isElementVisible(t.el)) out.push(t);
  }
  return out;
}

function syncFloatingVisibility(): void {
  if (!activeBot) return;
  const apply = () => {
    try {
      if (inlineOrbCount > 0) {
        activeBot?.hide();
      } else {
        activeBot?.show();
      }
    } catch {}
  };
  apply();
  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(apply);
  }
}

export function orbOpenQuickChat(): void {
  if (!activeBot) return;
  try {
    activeBot.show();
    activeBot.expand();
    activeBot.openChat();
  } catch {}
}

export function registerInlineOrb(): () => void {
  inlineOrbCount += 1;
  syncFloatingVisibility();
  return () => {
    inlineOrbCount = Math.max(0, inlineOrbCount - 1);
    syncFloatingVisibility();
  };
}

export function registerInlineOrbTarget(el: InlineOrbElement): () => void {
  let agent: OrbAgentBridge | null = null;
  try {
    agent = el.connectAgent?.() ?? null;
  } catch {}
  const target: InlineOrbTarget = { el, agent };
  inlineTargets.add(target);
  return () => {
    inlineTargets.delete(target);
    try {
      target.agent?.disconnect?.();
    } catch {}
  };
}

export function hasInlineOrb(): boolean {
  return inlineOrbCount > 0;
}

export function isOrbHardBusy(): boolean {
  return hardBusyState !== 'none';
}

export function getLastOrbActivityAt(): number {
  return lastUserActivityAt;
}

export function getAutonomousMood(): 'normal' | 'bored' | 'sleep' {
  return currentAutonomousMood;
}

export function setAutonomousMood(mood: 'normal' | 'bored' | 'sleep'): void {
  currentAutonomousMood = mood;
}

export function markOrbUserActivity(): void {
  lastUserActivityAt = Date.now();
}

/**
 * Idempotent UMD script loader for OrbAvatar.
 * Prevents duplicate <script> tags across React StrictMode double-mount and Vite HMR.
 */
export function loadOrbAvatarSdk(): Promise<OrbAvatarGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OrbAvatar requires a browser environment'));
  }
  if (window.OrbAvatar && typeof window.OrbAvatar.mount === 'function') {
    return Promise.resolve(window.OrbAvatar);
  }
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<OrbAvatarGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-orb-avatar-sdk="1"]');
    const script = existing ?? document.createElement('script');
    const onReady = () => {
      if (window.OrbAvatar && typeof window.OrbAvatar.mount === 'function') {
        resolve(window.OrbAvatar);
      } else {
        script.remove();
        reject(new Error('OrbAvatar SDK loaded without window.OrbAvatar.mount'));
      }
    };
    const onError = () => {
      script.remove();
      reject(new Error('Failed to load OrbAvatar SDK'));
    };

    if (script.dataset.orbLoaded === '1') {
      onReady();
      return;
    }
    script.addEventListener('load', () => {
      script.dataset.orbLoaded = '1';
      onReady();
    }, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (!existing) {
      script.src = ORB_AVATAR_SDK_URL;
      script.async = true;
      script.dataset.orbAvatarSdk = '1';
      document.head.appendChild(script);
    }
  }).catch(error => {
    sdkPromise = null;
    throw error;
  });

  return sdkPromise;
}

export function registerOrbInstance(bot: OrbAvatarInstance, agent: OrbAgentBridge): void {
  if (activeBot && activeBot !== bot) {
    try {
      activeBot.destroy();
    } catch {}
  }
  activeBot = bot;
  activeAgent = agent;
  syncFloatingVisibility();
}

export function unregisterOrbInstance(bot: OrbAvatarInstance): void {
  if (activeBot === bot) {
    activeBot = null;
    activeAgent = null;
  }
}

export function getOrbBot(): OrbAvatarInstance | null {
  return activeBot;
}

export function getOrbAgent(): OrbAgentBridge | null {
  return activeAgent;
}

// ======================== Broadcast Action & Lifecycle Helpers ========================

export function orbPlay(action: OrbActionId, opts?: { fromDirector?: boolean }): void {
  if (!opts?.fromDirector) {
    markOrbUserActivity();
    currentAutonomousMood = 'normal';
    if (action === 'idle') hardBusyState = 'none';
    else if (action === 'speaking') hardBusyState = 'speaking';
  }
  for (const t of getVisibleInlineTargets()) {
    try {
      t.el.play?.(action);
    } catch {}
  }
  try {
    activeBot?.play(action);
  } catch {}
}

export function orbPoke(targetEl?: InlineOrbElement | null): OrbActionId {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  const step = POKE_SEQUENCE[Math.min(pokeCount, POKE_SEQUENCE.length - 1)];
  const action = step.action;
  pokeCount = (pokeCount + 1) % POKE_SEQUENCE.length;
  if (pokeResetTimer !== null) window.clearTimeout(pokeResetTimer);
  pokeResetTimer = window.setTimeout(() => {
    pokeCount = 0;
    pokeResetTimer = null;
  }, 3400);

  if (targetEl) {
    try {
      targetEl.play?.(action);
    } catch {}
  } else {
    orbPlay(action);
  }
  orbWhisper(step.whisper, 2100);
  return action;
}

export function orbStartWaiting(style: OrbWaitingStyle = 'bloom'): void {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'waiting';
  for (const t of getVisibleInlineTargets()) {
    try {
      t.el.startWaiting?.(style);
    } catch {}
  }
  try {
    activeBot?.startWaiting(style);
  } catch {}
}

export function orbStartListening(throttleMs = 1800): void {
  const now = Date.now();
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  if (hardBusyState === 'waiting') return;
  hardBusyState = 'listening';
  if (listenResetTimer !== null) window.clearTimeout(listenResetTimer);
  listenResetTimer = window.setTimeout(() => {
    listenResetTimer = null;
    if (hardBusyState === 'listening') {
      hardBusyState = 'none';
      orbPlay('idle', { fromDirector: true });
    }
  }, 2600);

  if (now - lastListenAt < throttleMs) return;
  lastListenAt = now;
  for (const t of getVisibleInlineTargets()) {
    try {
      t.el.startListening?.();
    } catch {}
  }
  try {
    activeBot?.startListening();
  } catch {}
}

export function orbSay(
  text: string,
  opts?: { durationMs?: number; action?: OrbActionId; speak?: boolean },
): void {
  if (opts?.action) {
    orbPlay(opts.action);
  }
  try {
    activeBot?.say(text, opts);
  } catch {}
}

export function orbAgentThinking(waitStyle: OrbWaitingStyle = 'bloom'): void {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'waiting';
  for (const t of getVisibleInlineTargets()) {
    try {
      if (waitStyle !== 'bloom') {
        t.el.startWaiting?.(waitStyle);
      } else if (t.agent) {
        t.agent.set('thinking');
      } else {
        t.el.startWaiting?.(waitStyle);
      }
    } catch {}
  }
  try {
    if (waitStyle !== 'bloom') {
      activeBot?.startWaiting(waitStyle);
    } else if (activeAgent) {
      activeAgent.set('thinking');
    } else {
      activeBot?.startWaiting(waitStyle);
    }
  } catch {}
}

export function orbAgentTool(): void {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'waiting';
  for (const t of getVisibleInlineTargets()) {
    try {
      if (t.agent) t.agent.set('tool');
      else t.el.play?.('waiting-wave');
    } catch {}
  }
  try {
    if (activeAgent) activeAgent.set('tool');
    else activeBot?.play('waiting-wave');
  } catch {}
}

export function orbAgentFeed(chunk: string): void {
  if (!chunk) return;
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'speaking';
  for (const t of getVisibleInlineTargets()) {
    try {
      t.agent?.feed(chunk);
    } catch {}
  }
  try {
    activeAgent?.feed(chunk);
  } catch {}
}

export function orbAgentDone(): void {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'none';
  for (const t of getVisibleInlineTargets()) {
    try {
      if (t.agent) t.agent.set('done');
      else t.el.play?.('success');
    } catch {}
  }
  try {
    if (activeAgent) activeAgent.set('done');
    else activeBot?.play('success');
  } catch {}
}

export function orbAgentError(severe = false): void {
  markOrbUserActivity();
  currentAutonomousMood = 'normal';
  hardBusyState = 'none';
  const fallbackAction: OrbActionId = severe ? 'angry' : 'refuse';
  for (const t of getVisibleInlineTargets()) {
    try {
      if (severe) t.el.play?.('angry');
      else if (t.agent) t.agent.set('error');
      else t.el.play?.(fallbackAction);
    } catch {}
  }
  try {
    if (severe) activeBot?.play('angry');
    else if (activeAgent) activeAgent.set('error');
    else activeBot?.play(fallbackAction);
  } catch {}
}
