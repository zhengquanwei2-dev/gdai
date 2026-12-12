import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { api } from '../core/api';
import { useAuth } from '../core/store';
import {
  DEFAULT_ORB_PREFS,
  getOrbPrefs,
  getPendingOrbPrefs,
  mergeRemoteOrbPrefs,
  normalizeOrbPrefs,
  selectOrbAccount,
} from './orbPrefs';

type SyncStatus = 'local' | 'saving' | 'synced' | 'pending';
let status: SyncStatus = 'local';
const subscribers = new Set<() => void>();

function setStatus(next: SyncStatus) {
  if (status === next) return;
  status = next;
  for (const notify of subscribers) notify();
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => { subscribers.delete(notify); };
}

export function useOrbSyncStatus() {
  return useSyncExternalStore(subscribe, () => status, () => 'local' as const);
}

/** Mount once inside AppStoreProvider, including on guest and mobile routes. */
export function OrbPreferencesSync() {
  const { user, preferences, booting } = useAuth();
  const userId = user?.id;
  const previousAccount = useRef(userId);

  useLayoutEffect(() => {
    const sameAccount = previousAccount.current === userId;
    previousAccount.current = userId;
    if (booting) return;
    if (!userId) {
      setStatus('local');
      return selectOrbAccount(undefined);
    }

    let disposed = false;
    let busy = false;
    let queued = false;
    let timer: number | undefined;

    const scheduleSave = () => {
      setStatus('saving');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { void sync(); }, 350);
    };
    const detach = selectOrbAccount(userId, scheduleSave, hasEdits => {
      if (!busy) setStatus(hasEdits ? 'pending' : 'synced');
    });

    const sync = async (initial?: Record<string, unknown>) => {
      if (busy) {
        queued = true;
        return;
      }
      busy = true;
      try {
        const remote = (initial ?? (await api.getPreferences()).studioPrefs)?.orb;
        if (disposed) return;
        const hasRemote = remote && typeof remote === 'object' && !Array.isArray(remote);
        const edits = getPendingOrbPrefs();
        const local = getOrbPrefs();
        const prefs = hasRemote ? { ...normalizeOrbPrefs(remote), ...edits } : local;
        const needsUpload = Object.keys(edits).length > 0 || (!hasRemote &&
          Object.entries(DEFAULT_ORB_PREFS).some(([key, value]) => local[key as keyof typeof local] !== value));
        if (needsUpload) {
          setStatus('saving');
          // The server merges studioPrefs one level deep. Only send the orb namespace.
          const saved = await api.savePreferences({ studioPrefs: { orb: { ...(hasRemote ? remote : {}), ...prefs } } });
          if (disposed) return;
          mergeRemoteOrbPrefs(saved.studioPrefs.orb ?? prefs, edits);
        } else if (hasRemote) {
          mergeRemoteOrbPrefs(remote);
        }
        if (!Object.keys(getPendingOrbPrefs()).length) setStatus('synced');
      } catch {
        if (!disposed) setStatus('pending');
      } finally {
        busy = false;
        if (queued && !disposed) {
          queued = false;
          scheduleSave();
        }
      }
    };

    const refresh = () => {
      if (document.visibilityState !== 'hidden') void sync();
    };
    setStatus('saving');
    // At account switch the store may still expose the previous user's preferences.
    void sync(sameAccount ? preferences?.studioPrefs : undefined);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      disposed = true;
      detach();
      window.clearTimeout(timer);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
    // Subsequent theme saves leave the bootstrap studioPrefs snapshot stale.
  }, [userId, booting]);

  return null;
}
