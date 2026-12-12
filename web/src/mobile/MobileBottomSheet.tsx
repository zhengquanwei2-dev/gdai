import { useExitPresence } from '../core/motion';
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export function MobileBottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const visible = useExitPresence(open || null);
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      startYRef.current = null;
      setDragY(0);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, onClose]);

  if (!visible) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0]?.clientY ?? null;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const dy = (e.touches[0]?.clientY ?? 0) - startYRef.current;
    setDragY(Math.max(0, Math.min(dy, 260)));
  };
  const handleTouchEnd = () => {
    startYRef.current = null;
    setDragY(0);
    if (dragY > 75) onClose();
  };
  const cancelDrag = () => {
    startYRef.current = null;
    setDragY(0);
  };

  return (
    <div
      className="m-sheet-scrim"
      data-state={open ? "open" : "closed"}
      inert={!open}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="m-sheet"
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none', animation: 'none' }
            : undefined
        }
      >
        <div
          className="m-sheet-drag-zone"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={cancelDrag}
        >
          <div className="m-sheet-handle" aria-hidden="true" />
        </div>
        <div
          className="m-sheet-head"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={cancelDrag}
        >
          <h2>{title}</h2>
          <button type="button" className="m-icon-btn" aria-label="关闭弹窗" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="m-sheet-body">{children}</div>
      </div>
    </div>
  );
}
