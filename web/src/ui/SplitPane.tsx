import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SplitPaneProps {
  storageKey: string;
  defaultRatio?: number;
  minLeft?: number;
  minRight?: number;
  left: React.ReactNode;
  right: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

function readStoredRatio(storageKey: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(`moshu:split:${storageKey}`);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= 0.18 && parsed <= 0.82) return parsed;
  } catch {}
  return fallback;
}

/**
 * Desktop-grade resizable horizontal SplitPane with localStorage persistence,
 * double-click reset, keyboard separator controls, and iframe pointer-capture protection.
 */
export function SplitPane({
  storageKey,
  defaultRatio = 0.52,
  minLeft = 280,
  minRight = 280,
  left,
  right,
  className = '',
  ariaLabel = '拖动调节左右分栏宽度',
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ratio, setRatio] = useState<number>(() => readStoredRatio(storageKey, defaultRatio));
  const [dragging, setDragging] = useState(false);

  const persistRatio = useCallback(
    (next: number) => {
      try {
        window.localStorage.setItem(`moshu:split:${storageKey}`, next.toFixed(4));
      } catch {}
    },
    [storageKey],
  );

  const clampRatio = useCallback(
    (rawRatio: number): number => {
      const el = containerRef.current;
      if (!el) return Math.min(0.8, Math.max(0.2, rawRatio));
      const w = el.clientWidth;
      if (w <= minLeft + minRight) return 0.5;
      const minR = Math.max(0.18, minLeft / w);
      const maxR = Math.min(0.82, 1 - minRight / w);
      return Math.min(maxR, Math.max(minR, rawRatio));
    },
    [minLeft, minRight],
  );

  useEffect(() => {
    if (!dragging) return;
    document.documentElement.dataset.splitDragging = 'true';
    return () => {
      delete document.documentElement.dataset.splitDragging;
    };
  }, [dragging]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = clampRatio((e.clientX - rect.left) / rect.width);
    setRatio(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    setDragging(false);
    persistRatio(ratio);
  };

  const resetRatio = () => {
    const next = clampRatio(defaultRatio);
    setRatio(next);
    persistRatio(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = clampRatio(ratio - 0.03);
      setRatio(next);
      persistRatio(next);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = clampRatio(ratio + 0.03);
      setRatio(next);
      persistRatio(next);
    } else if (e.key === 'Home' || e.key === 'Enter') {
      e.preventDefault();
      resetRatio();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`ms-split-pane ${dragging ? 'is-dragging' : ''} ${className}`.trim()}
      style={{ '--ms-split-left': `${(ratio * 100).toFixed(2)}%` } as React.CSSProperties}
    >
      <div className="ms-split-col ms-split-col-left">{left}</div>
      <div
        role="separator"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-orientation="vertical"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(ratio * 100)}
        title="拖动调节比例，双击恢复默认"
        className="ms-split-divider"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={resetRatio}
        onKeyDown={handleKeyDown}
      >
        <span className="ms-split-divider-grip" aria-hidden="true" />
      </div>
      <div className="ms-split-col ms-split-col-right">{right}</div>
    </div>
  );
}
