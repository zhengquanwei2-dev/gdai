import { useCallback, useEffect, useRef, useState } from 'react';

const DRAFT_PREFIX = 'moshu:v2:draft:';
const MAX_DRAFT_CHARS = 32_000;

export function readDraftText(scope: string): string {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + scope);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { v?: number; text?: string; ts?: number };
    if (parsed && parsed.v === 1 && typeof parsed.text === 'string') {
      return parsed.text;
    }
    return '';
  } catch {
    return '';
  }
}

export function writeDraftText(scope: string, text: string): void {
  try {
    const trimmed = text.slice(0, MAX_DRAFT_CHARS);
    if (!trimmed.trim()) {
      localStorage.removeItem(DRAFT_PREFIX + scope);
      return;
    }
    localStorage.setItem(
      DRAFT_PREFIX + scope,
      JSON.stringify({ v: 1, text: trimmed, ts: Date.now() }),
    );
  } catch {
    // Gracefully evict oldest drafts on QuotaExceededError
    try {
      const entries: Array<{ key: string; ts: number }> = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(DRAFT_PREFIX)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || '{}') as { ts?: number };
          entries.push({ key: k, ts: Number(parsed.ts || 0) });
        } catch {
          entries.push({ key: k, ts: 0 });
        }
      }
      entries.sort((a, b) => a.ts - b.ts);
      for (const old of entries.slice(0, 5)) localStorage.removeItem(old.key);
      localStorage.setItem(
        DRAFT_PREFIX + scope,
        JSON.stringify({ v: 1, text: text.slice(0, MAX_DRAFT_CHARS), ts: Date.now() }),
      );
    } catch {
      // ignore if storage unavailable
    }
  }
}

export function clearDraftText(scope: string): void {
  try {
    localStorage.removeItem(DRAFT_PREFIX + scope);
  } catch {
    // ignore
  }
}

/**
 * Persistent draft state backed by versioned localStorage with 350ms debounce.
 * Prevents losing long prompts, scripts, or requirements on accidental refresh or 401.
 */
export function usePersistentDraft(scope: string, initialFallback = '') {
  const [value, setValue] = useState<string>(() => readDraftText(scope) || initialFallback);
  const [restored, setRestored] = useState<boolean>(() => Boolean(readDraftText(scope)));
  const timerRef = useRef<number | null>(null);
  const pendingWriteRef = useRef<{ scope: string; text: string } | null>(null);

  const flushPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingWriteRef.current) {
      const { scope: targetScope, text } = pendingWriteRef.current;
      pendingWriteRef.current = null;
      writeDraftText(targetScope, text);
    }
  }, []);

  useEffect(() => {
    flushPending();
    const next = readDraftText(scope);
    if (next) {
      setValue(next);
      setRestored(true);
    } else {
      setValue(initialFallback);
      setRestored(false);
    }
  }, [scope, initialFallback, flushPending]);

  const update = useCallback(
    (next: string | ((prev: string) => string)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        pendingWriteRef.current = { scope, text: resolved };
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          pendingWriteRef.current = null;
          writeDraftText(scope, resolved);
        }, 350);
        return resolved;
      });
    },
    [scope],
  );

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingWriteRef.current = null;
    clearDraftText(scope);
    setValue('');
    setRestored(false);
  }, [scope]);

  useEffect(() => {
    const onBeforeUnload = () => flushPending();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushPending();
    };
  }, [flushPending]);

  return { value, setValue: update, clear, restored };
}
