import { useEffect, useState } from 'react';
import type { OrbMouthStyle } from './orbTypes';

export type OrbActivityLevel = 'lively' | 'calm' | 'quiet';

export interface OrbPreferences {
  mouth: OrbMouthStyle;
  activity: OrbActivityLevel;
  whispers: boolean;
}

const STORAGE_KEY = 'moshu:orb-prefs:v1';

const DEFAULT_PREFS: OrbPreferences = {
  mouth: 'minimal',
  activity: 'lively',
  whispers: true,
};

const VALID_MOUTHS = new Set<OrbMouthStyle>(['minimal', 'cute', 'wave', 'none']);
const VALID_ACTIVITY = new Set<OrbActivityLevel>(['lively', 'calm', 'quiet']);

function readStoredPrefs(): OrbPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<OrbPreferences>;
    return {
      mouth: parsed.mouth && VALID_MOUTHS.has(parsed.mouth) ? parsed.mouth : DEFAULT_PREFS.mouth,
      activity: parsed.activity && VALID_ACTIVITY.has(parsed.activity) ? parsed.activity : DEFAULT_PREFS.activity,
      whispers: typeof parsed.whispers === 'boolean' ? parsed.whispers : DEFAULT_PREFS.whispers,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

let currentPrefs: OrbPreferences = readStoredPrefs();
const listeners = new Set<(next: OrbPreferences) => void>();

export function getOrbPrefs(): OrbPreferences {
  return currentPrefs;
}

export function updateOrbPrefs(patch: Partial<OrbPreferences>): OrbPreferences {
  currentPrefs = { ...currentPrefs, ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentPrefs));
  } catch {}
  for (const fn of listeners) {
    try {
      fn(currentPrefs);
    } catch {}
  }
  return currentPrefs;
}

export function subscribeOrbPrefs(fn: (next: OrbPreferences) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useOrbPrefs(): [OrbPreferences, (patch: Partial<OrbPreferences>) => void] {
  const [prefs, setPrefs] = useState<OrbPreferences>(() => currentPrefs);
  useEffect(() => subscribeOrbPrefs(setPrefs), []);
  return [prefs, updateOrbPrefs];
}
