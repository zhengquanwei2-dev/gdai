import { useEffect, useLayoutEffect, useMemo } from 'react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import { readBrandStorage, removeBrandStorage, writeBrandStorage } from '../core/storage';
import { useAuth, useProjects } from '../core/store';
import { setProjectLocations, studioLabels, type ProjectLocation } from './projectRoute';

const prefix = 'resume:';

function isLocation(value: unknown): value is ProjectLocation {
  if (!value || typeof value !== 'object') return false;
  const { studio, at } = value as Partial<ProjectLocation>;
  return typeof studio === 'string' && (studio === 'produce' || Object.hasOwn(studioLabels, studio))
    && typeof at === 'number' && Number.isFinite(at) && at > 0;
}

function accountLocations(userId: string) {
  const storageKey = `pending-locations:${userId}`;
  const locations = new Map<string, ProjectLocation>();
  const pending = new Map<string, ProjectLocation>();
  let active = false;
  let saving = false;

  function persistPending() {
    if (pending.size) writeBrandStorage(storageKey, JSON.stringify(Object.fromEntries(pending)));
    else removeBrandStorage(storageKey);
  }

  function merge(studioPrefs: Record<string, unknown>) {
    if (!active) return;
    let changed = false;
    for (const [key, value] of Object.entries(studioPrefs)) {
      if (!key.startsWith(prefix) || !isLocation(value)) continue;
      const id = key.slice(prefix.length);
      if (value.at >= (pending.get(id)?.at ?? Infinity)) pending.delete(id);
      if (value.at <= (locations.get(id)?.at ?? 0)) continue;
      locations.set(id, value);
      changed = true;
    }
    if (changed) setProjectLocations(new Map(locations));
    persistPending();
  }

  // The server merges studioPrefs one level deep. Send just the changed projects,
  // so updates from another device and unrelated studio settings survive the write.
  async function flush() {
    if (saving || !active || !pending.size || !navigator.onLine) return;
    saving = true;
    try {
      while (active && pending.size) {
        const batch = [...pending];
        const studioPrefs = Object.fromEntries(batch.map(([id, value]) => [prefix + id, value]));
        await api.savePreferences({ studioPrefs });
        if (!active) return;
        for (const [id, value] of batch) {
          if (pending.get(id) === value) pending.delete(id);
        }
        persistPending();
      }
    } catch {
      // Pending writes are retried on reconnect or when this device becomes visible again.
    } finally {
      saving = false;
    }
  }

  return {
    start() {
      active = true;
      try {
        const stored = JSON.parse(readBrandStorage(storageKey) || '{}');
        for (const [id, value] of Object.entries(stored)) {
          if (!isLocation(value)) continue;
          pending.set(id, value);
          locations.set(id, value);
        }
      } catch {
        removeBrandStorage(storageKey);
      }
      setProjectLocations(new Map(locations));
      return () => {
        active = false;
        setProjectLocations(new Map());
      };
    },
    hydrate(studioPrefs: Record<string, unknown>) {
      merge(studioPrefs);
      void flush();
    },
    visit(id: string, studio: ProjectLocation['studio']) {
      const value = { studio, at: Date.now() };
      locations.set(id, value);
      setProjectLocations(new Map(locations));
      pending.set(id, value);
      persistPending();
      void flush();
    },
  };
}

export function ProjectLocationSync() {
  const { user, preferences, booting } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const { route } = useRouter();
  const userId = user?.id;
  const sync = useMemo(() => userId ? accountLocations(userId) : null, [userId]);
  const projectId = route.page === 'studio' || route.page === 'produce' ? route.projectId : undefined;
  const studio = route.page === 'studio' ? route.studio : 'produce';
  const knownProject = !!projectId && projects.some((p) => p.id === projectId);

  useLayoutEffect(() => sync?.start(), [sync]);
  useLayoutEffect(() => {
    if (preferences) sync?.hydrate(preferences.studioPrefs || {});
  }, [sync, preferences?.studioPrefs]);

  useEffect(() => {
    if (!booting && knownProject && projectId) sync?.visit(projectId, studio);
  }, [sync, booting, knownProject, projectId, studio]);

  useEffect(() => {
    if (!sync) return;
    const refresh = () => {
      if (document.hidden || !navigator.onLine) return;
      void api.getPreferences().then((prefs) => sync.hydrate(prefs.studioPrefs || {})).catch(() => {});
      void refreshProjects();
    };
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [sync, refreshProjects]);

  return null;
}
