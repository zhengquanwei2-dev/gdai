import React from 'react';
import { X } from 'lucide-react';
import { useToast } from '../core/store';
import { Button } from './Primitives';

export function ToastStack() {
  const { toasts, dismiss } = useToast();
  if (!toasts.length) return null;

  return (
    <div className="ms-toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className="ms-toast" data-tone={t.tone} data-closing={t.closing} inert={t.closing}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
              {t.title}
            </div>
            {t.description && (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                {t.description}
              </div>
            )}
            {t.actionLabel && t.onAction && (
              <Button
                variant="ghost"
                size="sm"
                style={{ marginTop: 6, paddingInline: 6 }}
                onClick={() => {
                  t.onAction?.();
                  dismiss(t.id);
                }}
              >
                {t.actionLabel}
              </Button>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={() => dismiss(t.id)} aria-label="关闭通知">
            <X size={15} />
          </Button>
        </div>
      ))}
    </div>
  );
}
