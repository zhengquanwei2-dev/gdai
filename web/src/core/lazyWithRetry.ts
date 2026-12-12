import React, { lazy, type ComponentType } from 'react';

const RELOAD_GUARD_KEY = 'moshu:chunk_reload_at';

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|Unable to preload CSS/i.test(
    msg,
  );
}

/**
 * Resilient React.lazy wrapper with exponential retry and safe one-shot reload
 * if a rolling deployment invalidated a stale JS chunk hash.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retriesOrName: number | string = 2,
): React.LazyExoticComponent<T> {
  const retries = typeof retriesOrName === 'number' ? retriesOrName : 2;
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 280 * (attempt + 1)));
          continue;
        }
      }
    }

    // If a rolling VPS deploy replaced hashed chunks while this tab stayed open,
    // perform at most one graceful reload within a 15s window.
    if (isChunkLoadError(lastError)) {
      try {
        const prev = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
        if (!prev || Date.now() - prev > 15_000) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {}
    }

    throw lastError;
  });
}
