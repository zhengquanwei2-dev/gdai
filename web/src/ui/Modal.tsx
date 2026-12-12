import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from './Primitives';

// These controlled dialogs have no Radix Trigger. Return to the opener after
// exit unless an action already moved focus (e.g. applying text to the editor).
function useOpener(open: boolean, onOpenChange: (value: boolean) => void) {
  const content = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    // During an exit Radix still owns the top layer. A second Escape should
    // reach the next visible dialog instead of re-closing the outgoing one.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
      const layers = Array.from(document.querySelectorAll('[role="dialog"][data-state]'));
      if (layers.at(-1)?.getAttribute('data-state') !== 'closed') return;
      if (layers.filter(layer => layer.getAttribute('data-state') === 'open').at(-1) !== content.current) return;
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onOpenChange]);
  const trigger = React.useRef<HTMLElement | null>(null);
  return {
    ref: content,
    onOpenAutoFocus() {
      trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      const focused = document.activeElement;
      if (!focused || focused === document.body || focused.closest('[data-state="closed"]')) {
        if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      }
    },
  };
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  wide = false,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  wide?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const restoreFocus = useOpener(open, onOpenChange);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ms-dialog-overlay" />
        <Dialog.Content {...restoreFocus} className={`ms-dialog-content ${wide ? 'ms-dialog-wide' : ''}`}>
          <div className="ms-dialog-head">
            <div>
              <Dialog.Title className="ms-dialog-title">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="ms-dialog-desc">{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="关闭弹窗">
                <X size={18} />
              </Button>
            </Dialog.Close>
          </div>
          {children}
          {footer && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-hairline)', flexWrap: 'wrap' }}>
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确认',
  danger = false,
  busy = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
        <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
          取消
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          disabled={busy}
          onClick={async () => {
            await onConfirm();
            onOpenChange(false);
          }}
        >
          {busy ? '处理中…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function RightSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const restoreFocus = useOpener(open, onOpenChange);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ms-dialog-overlay" />
        <Dialog.Content {...restoreFocus} className="ms-sheet-right">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '14px 18px',
              borderBottom: '1px solid var(--border-hairline)',
            }}
          >
            <div>
              <Dialog.Title className="ms-dialog-title" style={{ fontSize: '1rem' }}>
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="ms-dialog-desc">{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="关闭侧边抽屉">
                <X size={18} />
              </Button>
            </Dialog.Close>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 18 }}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
