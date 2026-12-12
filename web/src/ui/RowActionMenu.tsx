import { useExitPresence } from '../core/motion';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export interface RowMenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  dividerBefore?: boolean;
  disabled?: boolean;
  onSelect: () => void | Promise<void>;
}

/**
 * Portal-based row overflow menu (`⋯`) for scrollable sidebars & lists.
 * Never clipped by `overflow-y: auto` containers, keyboard-accessible, Escape & outside-click safe.
 */
export function RowActionMenu({
  ariaLabel,
  actions,
}: {
  ariaLabel: string;
  actions: RowMenuAction[];
}) {
  const [open, setOpen] = useState(false);
  const visible = useExitPresence(open || null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const place = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const menuW = menuRef.current?.offsetWidth || 176;
      const estH = menuRef.current?.offsetHeight || Math.min(280, actions.length * 36 + 16);
      const spaceBelow = window.innerHeight - rect.bottom;
      const top = spaceBelow >= estH + 8 ? rect.bottom + 4 : Math.max(8, rect.top - estH - 4);
      const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, rect.right - menuW));
      setPos({ top, left });
    };
    place();
    const raf = window.requestAnimationFrame(place);
    return () => window.cancelAnimationFrame(raf);
  }, [open, actions.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = () => setOpen(false);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`ms-row-menu-trigger ${open ? 'is-open' : ''}`}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <MoreHorizontal size={15} aria-hidden="true" />
      </button>

      {visible &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className="ms-row-menu"
            inert={!open}
            role="menu"
            aria-label={ariaLabel}
            style={{ top: pos.top, left: pos.left }}
            onClick={(e) => e.stopPropagation()}
          >
            {actions.map((act) => (
              <React.Fragment key={act.id}>
                {act.dividerBefore && <div className="ms-row-menu-divider" role="separator" />}
                <button
                  type="button"
                  role="menuitem"
                  disabled={act.disabled}
                  className={`ms-row-menu-item ${act.danger ? 'is-danger' : ''}`}
                  onClick={() => {
                    triggerRef.current?.focus({ preventScroll: true });
                    setOpen(false);
                    void act.onSelect();
                  }}
                >
                  {act.icon && <span aria-hidden="true" style={{ display: 'inline-flex', flexShrink: 0 }}>{act.icon}</span>}
                  <span>{act.label}</span>
                </button>
              </React.Fragment>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
