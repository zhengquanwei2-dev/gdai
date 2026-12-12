import { useSyncExternalStore } from 'react';
import { isBrandStorageKey, readBrandStorage, writeBrandStorage } from '../core/storage';
import type { OrbMouthStyle } from './orbTypes';

export type OrbFrequency = 'off' | 'low' | 'medium' | 'high';
export type OrbAppearance = 'home' | Exclude<OrbFrequency, 'off'>;
export type OrbAmplitude = 'gentle' | 'medium' | 'lively';

export interface OrbPreferences {
  mouth: OrbMouthStyle;
  appearanceFrequency: OrbAppearance;
  expressionFrequency: OrbFrequency;
  actionFrequency: OrbFrequency;
  amplitude: OrbAmplitude;
  whispers: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  voiceEnabled: boolean;
  voiceRate: number;
  voiceName: string;
}

export const DEFAULT_ORB_PREFS: OrbPreferences = {
  mouth: 'minimal',
  appearanceFrequency: 'medium',
  expressionFrequency: 'medium',
  actionFrequency: 'medium',
  amplitude: 'medium',
  whispers: true,
  soundEnabled: false,
  soundVolume: 0.5,
  voiceEnabled: false,
  voiceRate: 1,
  voiceName: '',
};

export const EXPRESSION_SECONDS: Record<OrbFrequency, number> = {
  off: Infinity, low: 60, medium: 30, high: 15,
};

function option<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? value as T : fallback;
}

function bounded(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value)) : fallback;
}

const frequencies = ['off', 'low', 'medium', 'high'] as const;

export function normalizeOrbPrefs(raw: unknown): OrbPreferences {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const legacy = value.activity === 'quiet' ? 'off' : value.activity === 'calm' ? 'low'
    : value.activity === 'lively' ? 'high' : 'medium';
  return {
    mouth: option(value.mouth, ['minimal', 'cute', 'wave', 'none'], 'minimal'),
    appearanceFrequency: option(value.appearanceFrequency, ['home', 'low', 'medium', 'high'], 'medium'),
    expressionFrequency: option(value.expressionFrequency, frequencies, legacy),
    actionFrequency: option(value.actionFrequency, frequencies, legacy),
    amplitude: option(value.amplitude, ['gentle', 'medium', 'lively'], 'medium'),
    whispers: value.whispers !== false,
    soundEnabled: value.soundEnabled === true,
    soundVolume: bounded(value.soundVolume, 0, 1, DEFAULT_ORB_PREFS.soundVolume),
    voiceEnabled: value.voiceEnabled === true,
    voiceRate: bounded(value.voiceRate, 0.5, 2, 1),
    voiceName: typeof value.voiceName === 'string' ? value.voiceName.slice(0, 256) : '',
  };
}

const keys = Object.keys(DEFAULT_ORB_PREFS) as (keyof OrbPreferences)[];
const guestKey = 'orb-prefs:v2:guest';
let storageKey = guestKey;
const listeners = new Set<(next: OrbPreferences) => void>();

function readLocal(key: string) {
  try {
    const data = JSON.parse(readBrandStorage(key) || 'null');
    if (data && typeof data === 'object') return data as Record<string, unknown>;
  } catch {}
  return null;
}

function readGuestPrefs() {
  const guest = readLocal(guestKey);
  if (guest) return normalizeOrbPrefs(guest);
  return normalizeOrbPrefs({ ...readLocal('orb-prefs:v1'), soundEnabled: readBrandStorage('sound') === '1' });
}

let currentPrefs = readGuestPrefs();
let pending: Partial<OrbPreferences> = {};
let onLocalChange: (() => void) | undefined;

function publish(prefs: OrbPreferences, persist = true) {
  if (persist) writeBrandStorage(storageKey, JSON.stringify({ ...prefs, pending }));
  if (keys.every(key => currentPrefs[key] === prefs[key])) return;
  currentPrefs = prefs;
  for (const fn of listeners) fn(prefs);
}

export function getOrbPrefs(): OrbPreferences {
  return currentPrefs;
}

export function updateOrbPrefs(patch: Partial<OrbPreferences>): OrbPreferences {
  const next = normalizeOrbPrefs({ ...currentPrefs, ...patch });
  const changed = keys.filter(key => next[key] !== currentPrefs[key]);
  if (!changed.length) return currentPrefs;
  if (storageKey !== guestKey) {
    pending = { ...pending, ...Object.fromEntries(changed.map(key => [key, next[key]])) };
  }
  publish(next);
  onLocalChange?.();
  return next;
}

export function subscribeOrbPrefs(fn: (next: OrbPreferences) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function useOrbPrefs(): [OrbPreferences, typeof updateOrbPrefs] {
  return [useSyncExternalStore(subscribeOrbPrefs, getOrbPrefs, getOrbPrefs), updateOrbPrefs];
}

function readPending(data: Record<string, unknown> | null, prefs: OrbPreferences): Partial<OrbPreferences> {
  const patch = data?.pending;
  if (!patch || typeof patch !== 'object') return {};
  return Object.fromEntries(keys.filter(key => key in patch).map(key => [key, prefs[key]]));
}

/** Keep unsent edits scoped to the signed-in account across refreshes and offline sessions. */
export function selectOrbAccount(
  userId: string | undefined,
  scheduleSave?: () => void,
  onSiblingEdit?: (hasEdits: boolean) => void,
) {
  storageKey = userId ? `orb-prefs:v2:user:${userId}` : guestKey;
  const local = readLocal(storageKey);
  const prefs = local ? normalizeOrbPrefs(local) : readGuestPrefs();
  pending = userId ? readPending(local, prefs) : {};
  onLocalChange = scheduleSave;
  publish(prefs);
  // Apply settings from sibling tabs without echoing writes or clearing unsent local edits.
  const onStorage = (event: StorageEvent) => {
    if (!isBrandStorageKey(event.key, storageKey) || !event.newValue) return;
    const latest = readLocal(storageKey);
    if (!latest) return;
    const incoming = normalizeOrbPrefs(latest);
    if (userId) {
      // Another tab can close before its debounced save. Carry its unsent fields
      // into the next refresh and retire matching fields when it acknowledges them.
      const localEdits = keys.filter(key => key in pending && pending[key] !== incoming[key]);
      pending = {
        ...Object.fromEntries(localEdits.map(key => [key, pending[key]])),
        ...readPending(latest, incoming),
      };
      onSiblingEdit?.(Object.keys(pending).length > 0);
    }
    publish({ ...incoming, ...pending }, false);
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    onLocalChange = undefined;
  };
}

export function getPendingOrbPrefs() {
  return pending;
}

export function mergeRemoteOrbPrefs(remote: unknown, saved?: Partial<OrbPreferences>) {
  if (saved) {
    pending = Object.fromEntries(keys.filter(key => key in pending && saved[key] !== pending[key])
      .map(key => [key, pending[key]]));
  }
  publish({ ...normalizeOrbPrefs(remote), ...pending });
}
