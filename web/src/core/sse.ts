import { useEffect, useRef, useState } from 'react';
import { notifyAuthExpired } from './api';

export type SseConnectionState = 'connected' | 'reconnecting' | 'offline';

const sseStateRegistry = new Map<number, SseConnectionState>();
const sseStateListeners = new Set<(state: SseConnectionState) => void>();
let nextSseId = 1;

function computeAggregateSseState(): SseConnectionState {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  let hasReconnecting = false;
  for (const s of sseStateRegistry.values()) {
    if (s === 'offline') return 'offline';
    if (s === 'reconnecting') hasReconnecting = true;
  }
  return hasReconnecting ? 'reconnecting' : 'connected';
}

function broadcastSseState() {
  const agg = computeAggregateSseState();
  for (const fn of sseStateListeners) {
    try {
      fn(agg);
    } catch {}
  }
}

export function useSseStatus(): SseConnectionState {
  const [status, setStatus] = useState<SseConnectionState>(() => computeAggregateSseState());
  useEffect(() => {
    const sync = () => setStatus(computeAggregateSseState());
    sseStateListeners.add(setStatus);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
    return () => {
      sseStateListeners.delete(setStatus);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  return status;
}

export interface SseEventMessage {
  kind: string;
  seq?: number;
  projectId?: string;
  taskId?: string;
  state?: string;
  step?: string;
  message?: string;
  task?: unknown;
  notification?: unknown;
  ts?: string;
}

export class ReconnectingSse {
  private id = nextSseId++;
  private url: string;
  private onMessage: (msg: SseEventMessage) => void;
  private onReconnect?: () => void;
  private source: EventSource | null = null;
  private closed = false;
  private attempt = 0;
  private hadDisconnect = false;
  private probingAuth = false;
  private timer: number | null = null;
  private hideTimer: number | null = null;
  private onVisChange: (() => void) | null = null;
  private onPageHide: (() => void) | null = null;
  private onOnline: (() => void) | null = null;

  constructor(url: string, onMessage: (msg: SseEventMessage) => void, onReconnect?: () => void) {
    this.url = url;
    this.onMessage = onMessage;
    this.onReconnect = onReconnect;
    sseStateRegistry.set(this.id, 'connected');
    if (typeof document !== 'undefined') {
      this.onVisChange = () => {
        if (this.closed) return;
        if (document.visibilityState === 'hidden') {
          if (this.hideTimer !== null) window.clearTimeout(this.hideTimer);
          // Release HTTP/1.1 connection slot shortly after tab moves to background
          this.hideTimer = window.setTimeout(() => {
            this.hideTimer = null;
            this.disconnectStream();
          }, 1500);
        } else {
          if (this.hideTimer !== null) {
            window.clearTimeout(this.hideTimer);
            this.hideTimer = null;
          }
          if (!this.source) {
            this.attempt = 0;
            this.connect();
          }
        }
      };
      document.addEventListener('visibilitychange', this.onVisChange);
    }
    if (typeof window !== 'undefined') {
      this.onPageHide = () => {
        this.disconnectStream();
      };
      this.onOnline = () => {
        if (this.closed) return;
        this.attempt = 0;
        if (!this.source) this.connect();
      };
      window.addEventListener('pagehide', this.onPageHide);
      window.addEventListener('beforeunload', this.onPageHide);
      window.addEventListener('online', this.onOnline);
      // Defer initial SSE slightly so first-paint JS/CSS/bootstrap API calls take HTTP/1.1 priority
      this.timer = window.setTimeout(() => {
        this.timer = null;
        this.connect();
      }, 180);
    } else {
      this.connect();
    }
  }

  private disconnectStream() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.source && !this.closed) {
      this.hadDisconnect = true;
    }
    this.source?.close();
    this.source = null;
  }

  private connect() {
    if (this.closed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      this.source?.close();
      const es = new EventSource(this.url, { withCredentials: true });
      this.source = es;
      es.onopen = () => {
        const wasDown = this.hadDisconnect;
        this.attempt = 0;
        this.hadDisconnect = false;
        sseStateRegistry.set(this.id, 'connected');
        broadcastSseState();
        if (wasDown) {
          try {
            this.onReconnect?.();
          } catch {}
        }
      };
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as SseEventMessage;
          this.onMessage(data);
        } catch {}
      };
      es.onerror = () => {
        es.close();
        this.source = null;
        if (this.closed) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        this.hadDisconnect = true;
        sseStateRegistry.set(this.id, navigator.onLine === false ? 'offline' : 'reconnecting');
        broadcastSseState();
        const curAttempt = ++this.attempt;
        if (curAttempt >= 3 && !this.probingAuth && navigator.onLine !== false) {
          this.probingAuth = true;
          fetch('/api/auth/me', { credentials: 'same-origin' })
            .then(async (res) => {
              if (this.closed) return;
              if (res.status === 401) {
                this.close();
                notifyAuthExpired();
                return;
              }
              if (res.ok) {
                const body = (await res.json().catch(() => null)) as { authenticated?: boolean } | null;
                if (body && body.authenticated === false) {
                  this.close();
                  notifyAuthExpired();
                  return;
                }
              }
            })
            .catch(() => {})
            .finally(() => {
              this.probingAuth = false;
            });
        }
        const wait = Math.min(30000, 1200 * Math.pow(1.6, curAttempt - 1));
        this.timer = window.setTimeout(() => {
          this.timer = null;
          this.connect();
        }, wait);
      };
    } catch {}
  }

  close() {
    this.closed = true;
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (this.onVisChange && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisChange);
      this.onVisChange = null;
    }
    if (this.onPageHide && typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onPageHide);
      window.removeEventListener('beforeunload', this.onPageHide);
      this.onPageHide = null;
    }
    if (this.onOnline && typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      this.onOnline = null;
    }
    sseStateRegistry.delete(this.id);
    broadcastSseState();
    this.disconnectStream();
  }
}

export function useSseStream(
  url: string | null,
  handler: (msg: SseEventMessage) => void,
  onReconnect?: () => void,
) {
  const ref = useRef(handler);
  ref.current = handler;
  const reconRef = useRef(onReconnect);
  reconRef.current = onReconnect;

  useEffect(() => {
    if (!url) return;
    const conn = new ReconnectingSse(
      url,
      (msg) => ref.current(msg),
      () => reconRef.current?.(),
    );
    return () => conn.close();
  }, [url]);
}
