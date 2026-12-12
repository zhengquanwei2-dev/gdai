import React, { useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { RightSheet } from '../ui/Modal';
import { Badge, Button, EmptyState, formatRelativeTime } from '../ui/Primitives';
import { useNotifications, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { api } from '../core/api';

export function NotificationDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { notifications, unreadNotifications, refreshNotifications } = useNotifications();
  const { navigate } = useRouter();
  const { notify } = useToast();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  const handleMarkAll = async () => {
    try {
      await api.markAllNotificationsRead();
      await refreshNotifications();
    } catch (err) {
      notify({ tone: 'error', title: '标记全部已读失败', description: (err as Error).message });
    }
  };

  return (
    <RightSheet
      open={open}
      onOpenChange={onOpenChange}
      title="消息与通知中心"
      description={unreadNotifications > 0 ? `${unreadNotifications} 条未读消息` : '全部消息已读'}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {unreadNotifications > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button size="sm" variant="secondary" onClick={handleMarkAll}>
              <CheckCheck size={15} /> 全部标为已读
            </Button>
          </div>
        )}

        {notifications.length === 0 ? (
          <EmptyState
            icon={<Bell size={28} />}
            title="暂时没有新通知"
            description="任务完成、积分到账、工单回复与系统公告都会实时推送到这里。"
          />
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className="ms-card"
              style={{
                padding: 14,
                borderColor: n.readAt ? 'var(--border-hairline)' : 'var(--brand-border)',
                background: n.readAt ? 'var(--bg-surface)' : 'color-mix(in srgb, var(--brand-soft) 32%, var(--bg-surface))',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>{n.title}</strong>
                {!n.readAt && <Badge tone="brand">未读</Badge>}
              </div>
              {n.body && <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{n.body}</p>}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <span className="ms-hint">{formatRelativeTime(n.createdAt)}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {!n.readAt && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await api.markNotificationRead(n.id);
                          await refreshNotifications();
                        } catch (err) {
                          notify({ tone: 'error', title: '操作失败', description: (err as Error).message });
                        }
                      }}
                    >
                      标为已读
                    </Button>
                  )}
                  {n.actionUrl && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        if (!n.readAt) {
                          api.markNotificationRead(n.id).then(() => refreshNotifications()).catch(() => {});
                        }
                        onOpenChange(false);
                        navigate(n.actionUrl);
                      }}
                    >
                      查看详情
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </RightSheet>
  );
}
