import {
  getAutonomousMood,
  getLastOrbActivityAt,
  isOrbHardBusy,
  markOrbUserActivity,
  orbPlay,
  orbWhisper,
  resetOrbActivity,
  setAutonomousMood,
} from './orbBridge';
import { EXPRESSION_SECONDS, getOrbPrefs, subscribeOrbPrefs } from './orbPrefs';
import { isOrbPaused, isOrbReduced } from './orbMotion';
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

const EXPRESSIONS: OrbActionId[] = ['wink', 'love', 'curious', 'cool', 'shy', 'laugh', 'smug', 'observe'];
const MOVEMENTS: OrbActionId[] = ['bounce', 'bow', 'sneeze', 'smug-bounce', 'music', 'magic', 'sparkle'];

let currentScene: OrbSceneKind = 'home';
let subscriberCount = 0;
let tickTimer: number | null = null;
let wakeBowTimer: number | null = null;
let lastExpressionAt = 0;
let lastMovementAt = 0;
let detachPrefs: (() => void) | undefined;
let lastPointerMoveAt = 0;
const recentHistory: OrbActionId[] = [];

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

  const { expressionFrequency, actionFrequency } = getOrbPrefs();
  if (expressionFrequency === 'off' && actionFrequency === 'off') return;
  if (isOrbPaused() || isOrbReduced() || isOrbHardBusy()) {
    markOrbUserActivity();
    scheduleNextTick(2000);
    return;
  }

  const now = Date.now();
  const lastInput = getLastOrbActivityAt();
  const expressionGap = EXPRESSION_SECONDS[expressionFrequency] * 1000;
  const movementGap = EXPRESSION_SECONDS[actionFrequency] * 2000;
  const expressionDue = Math.max(lastExpressionAt, lastInput) + expressionGap;
  const movementDue = Math.max(lastMovementAt, lastInput) + movementGap;
  const next = Math.min(expressionDue, movementDue);
  if (now < next) {
    scheduleNextTick(next - now);
    return;
  }
  const pool = SCENE_AUTONOMOUS_POOLS[currentScene];
  if (movementDue <= expressionDue) {
    const movements = pool.filter(action => !EXPRESSIONS.includes(action));
    lastMovementAt = now;
    orbPlay(pickFreshAction([...movements, ...MOVEMENTS]), { fromDirector: true });
  } else {
    const idleMs = now - lastInput;
    lastExpressionAt = now;
    if (idleMs >= expressionGap * 6) {
      setAutonomousMood('sleep');
      orbPlay('sleep', { fromDirector: true });
    } else if (idleMs >= expressionGap * 3 && getAutonomousMood() !== 'bored') {
      setAutonomousMood('bored');
      orbPlay('bored', { fromDirector: true });
    } else {
      const expressions = pool.filter(action => EXPRESSIONS.includes(action));
      orbPlay(pickFreshAction([...expressions, ...EXPRESSIONS]), { fromDirector: true });
    }
  }
  scheduleNextTick(2800);
}

function handleUserReturn(): void {
  const prevMood = getAutonomousMood();
  markOrbUserActivity();
  if (isOrbHardBusy() || isOrbReduced() || isOrbPaused()) return;
  if (getOrbPrefs().expressionFrequency === 'off') return;

  if (prevMood === 'sleep') {
    setAutonomousMood('normal');
    orbPlay('surprise', { fromDirector: true });
    orbWhisper('刚打了个盹，随时开工', 2200);
    if (wakeBowTimer !== null) window.clearTimeout(wakeBowTimer);
    wakeBowTimer = window.setTimeout(() => {
      wakeBowTimer = null;
      if (!isOrbHardBusy() && !isOrbReduced() && !isOrbPaused() && getOrbPrefs().actionFrequency !== 'off') {
        orbPlay('bow', { fromDirector: true });
      }
    }, 1150);
  } else if (prevMood === 'bored') {
    setAutonomousMood('normal');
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
    setAutonomousMood('normal');
    scheduleNextTick(0);
  }
};

export function setOrbScene(scene: OrbSceneKind): void {
  if (scene !== currentScene) resetOrbActivity();
  currentScene = scene;
  setAutonomousMood('normal');
  markOrbUserActivity();
}

export function attachOrbDirector(): () => void {
  subscriberCount += 1;
  if (subscriberCount === 1 && typeof window !== 'undefined') {
    markOrbUserActivity();
    detachPrefs = subscribeOrbPrefs(() => {
      markOrbUserActivity();
      setAutonomousMood('normal');
      scheduleNextTick(0);
    });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);
    document.addEventListener('focusout', markOrbUserActivity);
    scheduleNextTick(0);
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
      document.removeEventListener('focusout', markOrbUserActivity);
      detachPrefs?.();
    }
  };
}
