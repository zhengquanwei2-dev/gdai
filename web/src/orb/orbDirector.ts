import {
  getAutonomousMood,
  getLastOrbActivityAt,
  isOrbHardBusy,
  markOrbUserActivity,
  orbPlay,
  orbWhisper,
  setAutonomousMood,
} from './orbBridge';
import { getOrbPrefs } from './orbPrefs';
import type { OrbActionId } from './orbTypes';

export type OrbSceneKind =
  | 'home'
  | 'chat'
  | 'code'
  | 'image'
  | 'speech'
  | 'workflow'
  | 'canvas'
  | 'files'
  | 'projects'
  | 'resources'
  | 'marketplace'
  | 'capabilities'
  | 'billing'
  | 'support'
  | 'settings'
  | 'admin'
  | 'auth'
  | 'download';

const SCENE_AUTONOMOUS_POOLS: Record<OrbSceneKind, OrbActionId[]> = {
  home: ['wink', 'sparkle', 'magic', 'love', 'curious', 'celebrate'],
  marketplace: ['celebrate', 'search', 'sparkle', 'wink', 'love', 'magic'],
  chat: ['sparkle', 'mail', 'curious', 'wink', 'laugh', 'magic'],
  support: ['mail', 'notify', 'wink', 'curious', 'shy'],
  code: ['code', 'cool', 'sparkle', 'curious', 'magic'],
  capabilities: ['magic', 'code', 'cool', 'sparkle', 'search'],
  admin: ['notify', 'cool', 'search', 'curious', 'wink'],
  image: ['paint', 'sparkle', 'magic', 'celebrate', 'love'],
  canvas: ['paint', 'sparkle', 'magic', 'curious', 'laugh'],
  resources: ['search', 'upload', 'curious', 'sparkle', 'cool'],
  workflow: ['code', 'magic', 'sparkle', 'cool', 'curious'],
  speech: ['music', 'wink', 'laugh', 'love', 'celebrate'],
  files: ['upload', 'search', 'curious', 'wink', 'cool'],
  projects: ['search', 'wink', 'sparkle', 'curious', 'celebrate'],
  billing: ['notify', 'cool', 'celebrate', 'wink', 'love'],
  settings: ['wink', 'sparkle', 'shy', 'cool'],
  auth: ['wink', 'sparkle', 'love', 'magic', 'shy'],
  download: ['upload', 'celebrate', 'cool', 'wink', 'magic'],
};

const RESTLESS_POOL: OrbActionId[] = ['curious', 'sneeze', 'shy', 'magic', 'music'];

let currentScene: OrbSceneKind = 'home';
let subscriberCount = 0;
let tickTimer: number | null = null;
let wakeBowTimer: number | null = null;
let lastAutonomousAt = 0;
let lastPointerMoveAt = 0;
const recentHistory: OrbActionId[] = [];

function isReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function isUserTyping(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement;
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest('.cm-editor'));
}

function pickFreshAction(pool: OrbActionId[]): OrbActionId {
  const candidates = pool.filter((a) => !recentHistory.includes(a));
  const source = candidates.length > 0 ? candidates : pool;
  const chosen = source[Math.floor(Math.random() * source.length)] || 'wink';
  recentHistory.push(chosen);
  if (recentHistory.length > 3) recentHistory.shift();
  return chosen;
}

function scheduleNextTick(delayMs: number): void {
  if (tickTimer !== null) window.clearTimeout(tickTimer);
  if (subscriberCount <= 0) return;
  tickTimer = window.setTimeout(runAutonomousTick, delayMs);
}

function runAutonomousTick(): void {
  tickTimer = null;
  if (subscriberCount <= 0) return;

  const activityLevel = getOrbPrefs().activity;
  if (
    typeof document === 'undefined' ||
    document.visibilityState === 'hidden' ||
    isReducedMotion() ||
    activityLevel === 'quiet' ||
    isOrbHardBusy() ||
    isUserTyping()
  ) {
    scheduleNextTick(6000);
    return;
  }

  const now = Date.now();
  const idleMs = now - getLastOrbActivityAt();
  const sinceLastAuto = now - lastAutonomousAt;
  const mood = getAutonomousMood();
  const isCalm = activityLevel === 'calm';
  const stage1Start = isCalm ? 26_000 : 11_000;
  const stage1Gap = isCalm ? 26_000 : 11_500;
  const stage2Start = isCalm ? 65_000 : 36_000;
  const stage3Start = isCalm ? 120_000 : 88_000;

  // Stage 3: gentle sleep until user returns
  if (idleMs >= stage3Start) {
    if (mood !== 'sleep') {
      setAutonomousMood('sleep');
      lastAutonomousAt = now;
      orbPlay('sleep', { fromDirector: true });
    }
    scheduleNextTick(10_000);
    return;
  }

  // Stage 2: gentle bored / shape-wait / ponder
  if (idleMs >= stage2Start) {
    if (sinceLastAuto >= (isCalm ? 24_000 : 16_000)) {
      const action = mood !== 'bored' ? 'bored' : pickFreshAction(RESTLESS_POOL);
      setAutonomousMood('bored');
      lastAutonomousAt = now;
      orbPlay(action, { fromDirector: true });
    }
    scheduleNextTick((isCalm ? 26_000 : 18_000) + Math.floor(Math.random() * 6000));
    return;
  }

  // Stage 1: lively contextual micro-expressions
  if (idleMs >= stage1Start && sinceLastAuto >= stage1Gap) {
    const pool = SCENE_AUTONOMOUS_POOLS[currentScene] || SCENE_AUTONOMOUS_POOLS.home;
    const action = pickFreshAction(pool);
    setAutonomousMood('normal');
    lastAutonomousAt = now;
    orbPlay(action, { fromDirector: true });
    scheduleNextTick((isCalm ? 26_000 : 13_000) + Math.floor(Math.random() * 7000));
    return;
  }

  scheduleNextTick(4500);
}

function handleUserReturn(): void {
  const prevMood = getAutonomousMood();
  markOrbUserActivity();
  if (isOrbHardBusy() || isReducedMotion()) return;

  if (prevMood === 'sleep') {
    setAutonomousMood('normal');
    lastAutonomousAt = Date.now();
    orbPlay('surprise', { fromDirector: true });
    orbWhisper('刚打了个盹，随时开工', 2200);
    if (wakeBowTimer !== null) window.clearTimeout(wakeBowTimer);
    wakeBowTimer = window.setTimeout(() => {
      wakeBowTimer = null;
      if (!isOrbHardBusy()) orbPlay('bow', { fromDirector: true });
    }, 1150);
  } else if (prevMood === 'bored') {
    setAutonomousMood('normal');
    lastAutonomousAt = Date.now();
    orbPlay('wink', { fromDirector: true });
  }
}

const onPointerDown = () => handleUserReturn();
const onKeyDown = () => handleUserReturn();
const onPointerMove = () => {
  const now = Date.now();
  if (now - lastPointerMoveAt < 1200) return;
  lastPointerMoveAt = now;
  const prevMood = getAutonomousMood();
  if (prevMood === 'sleep' || prevMood === 'bored') {
    handleUserReturn();
  }
};
const onVisChange = () => {
  if (document.visibilityState === 'visible' && subscriberCount > 0) {
    markOrbUserActivity();
    if (getAutonomousMood() === 'sleep') {
      setAutonomousMood('normal');
      orbPlay('bow', { fromDirector: true });
    }
    scheduleNextTick(12_000);
  }
};

export function setOrbScene(scene: OrbSceneKind): void {
  currentScene = scene;
  setAutonomousMood('normal');
  markOrbUserActivity();
}

export function attachOrbDirector(): () => void {
  subscriberCount += 1;
  if (subscriberCount === 1 && typeof window !== 'undefined') {
    markOrbUserActivity();
    lastAutonomousAt = Date.now() - 4000;
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);
    scheduleNextTick(12_000);
  }

  return () => {
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0 && typeof window !== 'undefined') {
      if (tickTimer !== null) {
        window.clearTimeout(tickTimer);
        tickTimer = null;
      }
      if (wakeBowTimer !== null) {
        window.clearTimeout(wakeBowTimer);
        wakeBowTimer = null;
      }
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisChange);
    }
  };
}
