import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Primitives';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确认执行',
  cancelLabel = '取消',
  tone,
  danger,
  busy = false,
  onConfirm,
}: ConfirmDialogProps) {
  const resolvedTone = tone ?? (danger === false ? 'primary' : 'danger');
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            background: resolvedTone === 'danger' ? 'var(--danger-soft)' : 'var(--bg-subtle)',
            border: `1px solid ${resolvedTone === 'danger' ? 'rgba(180, 35, 24, 0.25)' : 'var(--border-hairline)'}`,
          }}
        >
          {resolvedTone === 'danger' && (
            <AlertTriangle size={18} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          )}
          <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.6, color: 'var(--ink-primary)' }}>
            {description}
          </p>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="secondary" disabled={busy} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant={resolvedTone === 'danger' ? 'danger' : 'primary'}
            disabled={busy}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            {busy ? '处理中…' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
