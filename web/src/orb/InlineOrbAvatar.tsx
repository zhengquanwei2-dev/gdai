import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  loadOrbAvatarSdk,
  orbOpenQuickChat,
  orbPoke,
  registerInlineOrb,
  registerInlineOrbTarget,
  subscribeOrbWhisper,
  type InlineOrbElement,
} from './orbBridge';
import { attachOrbDirector, setOrbScene, type OrbSceneKind } from './orbDirector';
import { useOrbPrefs } from './orbPrefs';
import type { OrbActionId, OrbWaitingStyle } from './orbTypes';

interface MountedOrbEntry {
  id: number;
  size: number;
  getRect: () => DOMRect | null;
}

let nextOrbEntryId = 1;
const mountedWhisperOrbs = new Set<MountedOrbEntry>();

function isRectOnScreen(r: DOMRect | null): r is DOMRect {
  if (!r || r.width < 12 || r.height < 12) return false;
  return r.bottom > 20 && r.top < window.innerHeight - 20 && r.right > 20 && r.left < window.innerWidth - 20;
}

/** Pick a single highest-priority visible inline orb so pages with 2 orbs never spawn overlapping bubbles */
function isPrimaryWhisperOwner(entryId: number): boolean {
  let bestId = -1;
  let bestScore = -1;
  for (const e of mountedWhisperOrbs) {
    const r = e.getRect();
    if (!isRectOnScreen(r)) continue;
    const score = e.size * 1000 - Math.max(0, r.top);
    if (score > bestScore) {
      bestScore = score;
      bestId = e.id;
    }
  }
  return bestId === entryId;
}

function overlapsInteractiveOrText(
  x: number,
  y: number,
  w: number,
  h: number,
  ignoreEl: Element | null,
): boolean {
  const pad = 4;
  const x1 = x - pad;
  const y1 = y - pad;
  const x2 = x + w + pad;
  const y2 = y + h + pad;
  const nodes = document.querySelectorAll(
    'button, a, input, select, textarea, h1, h2, h3, .ms-tabs, .ms-topbar, .ms-studio-bar, .ms-badge, .ms-chip, .ms-studio-notice',
  );
  for (const el of nodes) {
    if (ignoreEl && (el === ignoreEl || ignoreEl.contains(el))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (x1 < r.right && x2 > r.left && y1 < r.bottom && y2 > r.top) return true;
  }
  return false;
}

function findTopbarDockSlot(bubbleW: number, bubbleH: number): { top: number; left: number } | null {
  const topbar = document.querySelector('.ms-topbar') as HTMLElement | null;
  const leftGroup = document.querySelector('.ms-topbar-left') as HTMLElement | null;
  const rightGroup = document.querySelector('.ms-topbar-right') as HTMLElement | null;
  if (!topbar || !leftGroup || !rightGroup) return null;
  const tb = topbar.getBoundingClientRect();
  const rg = rightGroup.getBoundingClientRect();
  // Measure actual end of visible children inside topbar-left (crumb text may have wide flex box)
  let leftOccupiedRight = tb.left + 12;
  for (const ch of Array.from(leftGroup.children)) {
    const cr = ch.getBoundingClientRect();
    if (cr.width <= 0) continue;
    if (ch.classList.contains('ms-crumb')) {
      const textLen = (ch.textContent || '').trim().length;
      leftOccupiedRight = Math.max(leftOccupiedRight, cr.left + Math.min(cr.width, textLen * 14 + 20));
    } else {
      leftOccupiedRight = Math.max(leftOccupiedRight, cr.right);
    }
  }
  const gapStart = leftOccupiedRight + 16;
  const gapEnd = rg.left - 16;
  if (gapEnd - gapStart < bubbleW + 8) return null;
  const idealCenter = (gapStart + gapEnd) / 2;
  const left = Math.max(gapStart, Math.min(gapEnd - bubbleW, idealCenter - bubbleW / 2));
  const top = Math.max(6, Math.round(tb.top + (tb.height - bubbleH) / 2));
  return { top, left };
}

function measureSafeViewportInsets() {
  let safeTop = 10;
  const topbar = document.querySelector('.ms-topbar') as HTMLElement | null;
  if (topbar) {
    const r = topbar.getBoundingClientRect();
    if (r.height > 0 && r.bottom > safeTop) safeTop = r.bottom + 6;
  }
  const studioBar = document.querySelector('.ms-studio-header, .ms-studio-tabs, .ms-studio-bar') as HTMLElement | null;
  if (studioBar) {
    const r = studioBar.getBoundingClientRect();
    if (r.height > 0 && r.top < 140 && r.bottom > safeTop) safeTop = r.bottom + 6;
  }

  let safeLeft = 10;
  const sidebar = document.querySelector('.ms-sidebar') as HTMLElement | null;
  if (sidebar && window.innerWidth > 900) {
    const r = sidebar.getBoundingClientRect();
    if (r.width > 0 && r.left >= -2 && r.right > safeLeft && r.right < window.innerWidth * 0.5) {
      safeLeft = r.right + 10;
    }
  }

  return {
    safeTop,
    safeLeft,
    safeRight: window.innerWidth - 12,
    safeBottom: window.innerHeight - 12,
  };
}

export interface InlineOrbAvatarProps {
  /** Sphere diameter in px (e.g. 38 studio bar, 52 page header, 68 home/preview, 84-92 hero) */
  size?: number;
  /** Semantic scene for autonomous idle expressions */
  scene?: OrbSceneKind;
  /** Optional one-shot expression played gently right after mount */
  initialAction?: OrbActionId;
  /** Expression played on user click (if pokeCombo is disabled) */
  clickAction?: OrbActionId;
  /** Enable 5-step rapid-click combo: wink -> bounce -> love -> smug-bounce -> dizzy */
  pokeCombo?: boolean;
  /** Live thinking/waiting state synced to real tasks */
  waiting?: boolean;
  waitingStyle?: OrbWaitingStyle;
  /** Allow double-click to open the floating OrbAvatar frosted-glass quick chat */
  openQuickChat?: boolean;
  /** Add a subtle sculptural floor shadow for large hero placements */
  elevated?: boolean;
  /** Optional accessible label */
  label?: string;
  className?: string;
  onClick?: () => void;
}

/**
 * Reusable inline embedded <orb-avatar> Web Component (Shadow DOM isolated).
 * - Subscribes to orbBridge broadcast so all AI streaming & site events drive the visible focal orb live
 * - Connects to orbDirector so the sphere autonomously plays contextual expressions, bored glances & sleep
 * - Single click plays 5-stage poke combo; double click opens frosted-glass quick chat (when enabled)
 */
export function InlineOrbAvatar({
  size = 52,
  scene,
  initialAction,
  clickAction = 'wink',
  pokeCombo = true,
  waiting = false,
  waitingStyle = 'bloom',
  openQuickChat = false,
  elevated = false,
  label = '果冻AI 形象',
  className = '',
  onClick,
}: InlineOrbAvatarProps) {
  const [prefs] = useOrbPrefs();
  const [whisper, setWhisper] = useState<string>('');
  const [whisperPos, setWhisperPos] = useState<{
    top: number;
    left: number;
    side: 'top' | 'bottom' | 'dock';
    arrowX: number;
  } | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const whisperRef = useRef<HTMLSpanElement | null>(null);
  const entryIdRef = useRef<number>(0);
  if (!entryIdRef.current) entryIdRef.current = nextOrbEntryId++;
  const [ready, setReady] = useState<boolean>(
    () => typeof window !== 'undefined' && Boolean(customElements.get('orb-avatar')),
  );
  const orbRef = useRef<InlineOrbElement | null>(null);
  const wasWaitingRef = useRef(false);

  const repositionWhisper = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (!isRectOnScreen(rect)) {
      setWhisperPos(null);
      return;
    }
    const { safeTop, safeLeft, safeRight, safeBottom } = measureSafeViewportInsets();
    const bubbleW = whisperRef.current?.offsetWidth || Math.min(240, Math.max(96, whisper.length * 13 + 30));
    const bubbleH = whisperRef.current?.offsetHeight || 32;
    const anchorCenterX = rect.left + rect.width / 2;
    const maxLeft = Math.max(safeLeft, safeRight - bubbleW);
    const alignedLeft = Math.max(safeLeft, Math.min(maxLeft, anchorCenterX - bubbleW / 2));
    const arrowX = Math.max(14, Math.min(bubbleW - 14, anchorCenterX - alignedLeft));

    // 1. Try ABOVE avatar (with 18px clearance above 3D FX like lightbulb/music) ONLY if 0 overlap with any button/text/header
    const topY = rect.top - 18 - bubbleH;
    if (topY >= safeTop && !overlapsInteractiveOrText(alignedLeft, topY, bubbleW, bubbleH, stageEl)) {
      setWhisperPos({ top: topY, left: alignedLeft, side: 'top', arrowX });
      return;
    }

    // 2. Try BELOW avatar ONLY if 0 overlap with any button/text/header
    const bottomY = rect.bottom + 12;
    if (bottomY + bubbleH <= safeBottom && !overlapsInteractiveOrText(alignedLeft, bottomY, bubbleW, bubbleH, stageEl)) {
      setWhisperPos({ top: bottomY, left: alignedLeft, side: 'bottom', arrowX });
      return;
    }

    // 3. Dock gracefully into the empty open center of the topbar (0px overlap with ANY content or button!)
    const dock = findTopbarDockSlot(bubbleW, bubbleH);
    if (dock) {
      setWhisperPos({ top: dock.top, left: dock.left, side: 'dock', arrowX: bubbleW / 2 });
      return;
    }

    // 4. Last-resort safe bottom-center dock ONLY if completely unobstructed; otherwise hide cleanly rather than covering UI
    const bcLeft = Math.max(12, Math.round((window.innerWidth - bubbleW) / 2));
    const bcTop = window.innerHeight - bubbleH - 18;
    if (!overlapsInteractiveOrText(bcLeft, bcTop, bubbleW, bubbleH, stageEl)) {
      setWhisperPos({ top: bcTop, left: bcLeft, side: 'dock', arrowX: bubbleW / 2 });
      return;
    }

    setWhisperPos(null);
  }, [whisper]);

  // Register as eligible focal whisper owner & subscribe to micro-whispers (size >= 40px)
  useEffect(() => {
    if (size < 40) return;
    const entry: MountedOrbEntry = {
      id: entryIdRef.current,
      size,
      getRect: () => stageRef.current?.getBoundingClientRect() || null,
    };
    mountedWhisperOrbs.add(entry);
    const unsub = subscribeOrbWhisper(({ text, durationMs }) => {
      if (!isPrimaryWhisperOwner(entry.id)) return;
      setWhisper(text);
      if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
      whisperTimerRef.current = window.setTimeout(() => {
        setWhisper('');
        setWhisperPos(null);
        whisperTimerRef.current = null;
      }, durationMs);
    });
    return () => {
      unsub();
      mountedWhisperOrbs.delete(entry);
    };
  }, [size]);

  useLayoutEffect(() => {
    if (!whisper || !prefs.whispers) {
      setWhisperPos(null);
      return;
    }
    repositionWhisper();
    let frameId = window.requestAnimationFrame(repositionWhisper);
    let scheduled = false;
    const onViewportChange = () => {
      if (scheduled) return;
      scheduled = true;
      frameId = window.requestAnimationFrame(() => {
        scheduled = false;
        repositionWhisper();
      });
    };
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [whisper, prefs.whispers, repositionWhisper]);

  useEffect(() => () => {
    if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
  }, []);

  // Notify floating corner widget & attach autonomous life director
  useEffect(() => {
    const unregisterCount = registerInlineOrb();
    const detachDirector = attachOrbDirector();
    return () => {
      detachDirector();
      unregisterCount();
    };
  }, []);

  useEffect(() => {
    if (scene) setOrbScene(scene);
  }, [scene]);

  useEffect(() => {
    if (ready) return;
    let alive = true;
    loadOrbAvatarSdk()
      .then(() => {
        if (alive && customElements.get('orb-avatar')) {
          setReady(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready]);

  // Register live DOM element + connectAgent() into global orbBridge broadcast
  useEffect(() => {
    if (!ready || !orbRef.current) return;
    return registerInlineOrbTarget(orbRef.current);
  }, [ready]);

  useEffect(() => {
    if (!ready || !initialAction || waiting) return;
    const t = window.setTimeout(() => {
      try {
        orbRef.current?.play?.(initialAction);
      } catch {}
    }, 260);
    return () => window.clearTimeout(t);
  }, [ready, initialAction, waiting]);

  useEffect(() => {
    if (!ready) return;
    const el = orbRef.current;
    if (!el) return;
    if (waiting) {
      wasWaitingRef.current = true;
      try {
        el.startWaiting?.(waitingStyle);
      } catch {}
    } else if (wasWaitingRef.current) {
      wasWaitingRef.current = false;
      try {
        el.play?.('success');
      } catch {}
    }
  }, [ready, waiting, waitingStyle]);

  const handleClick = () => {
    if (pokeCombo) {
      orbPoke(orbRef.current);
    } else {
      try {
        orbRef.current?.play?.(clickAction);
      } catch {}
    }
    onClick?.();
  };

  const handleDoubleClick = () => {
    if (!openQuickChat) return;
    orbOpenQuickChat();
  };

  const tooltip = openQuickChat
    ? `${label} · 单击逗它互动，双击打开快捷对话`
    : `${label} · 点击互动`;

  return (
    <div
      ref={stageRef}
      className={`ms-orb-stage ${elevated ? 'is-elevated' : ''} is-clickable ${className}`.trim()}
      style={{ width: size, height: size }}
      role="button"
      tabIndex={0}
      aria-label={tooltip}
      title={tooltip}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.shiftKey && openQuickChat) handleDoubleClick();
          else handleClick();
        } else if (e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {whisper &&
        prefs.whispers &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={whisperRef}
            className="ms-orb-whisper"
            data-side={whisperPos?.side || 'dock'}
            role="status"
            aria-live="polite"
            style={
              whisperPos
                ? ({
                    top: whisperPos.top,
                    left: whisperPos.left,
                    ['--arrow-x' as string]: `${whisperPos.arrowX}px`,
                  } as React.CSSProperties)
                : { top: -9999, left: -9999, opacity: 0 }
            }
          >
            {whisperPos?.side === 'dock' && (
              <span className="ms-orb-whisper-star" aria-hidden="true">✦</span>
            )}
            <span className="ms-orb-whisper-text">{whisper}</span>
          </span>,
          document.body,
        )}
      {ready ? (
        React.createElement('orb-avatar', {
          ref: orbRef,
          avatar: 'clover',
          preset: 'clover-ink',
          view: '3d',
          roundness: '100',
          antenna: 'false',
          'rim-edge': 'true',
          sound: 'false',
          size: String(size),
        })
      ) : (
        <span className="ms-orb-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}
