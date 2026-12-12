import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Coins,
  ExternalLink,
  KeyRound,
  LogOut,
  Send,
} from 'lucide-react';
import { api } from '../../core/api';
import { useRouter } from '../../core/router';
import { useToast } from '../../core/store';
import { parseReadableDevice } from '../../core/uaParser';
import type { AdminUserDetailResponse } from '../../core/types';
import { Badge, Button, formatShortDateTime } from '../../ui/Primitives';
import { RightSheet } from '../../ui/Modal';

export function AdminUserDetailSheet({
  userId,
  onClose,
  onOpenCredits,
  onOpenResetPw,
  onRefreshUsers,
}: {
  userId: string | null;
  onClose: () => void;
  onOpenCredits: (user: { id: string; username: string; planId: string }) => void;
  onOpenResetPw: (user: { id: string; username: string }) => void;
  onRefreshUsers: () => Promise<void>;
}) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [subTab, setSubTab] = useState<'projects' | 'ledger' | 'sessions' | 'tickets' | 'audits'>('projects');
  const [dmOpen, setDmOpen] = useState(false);
  const [dmTitle, setDmTitle] = useState('');
  const [dmBody, setDmBody] = useState('');
  const [sendingDm, setSendingDm] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await api.adminOpsUserDetail(userId);
      setDetail(res);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
      onClose();
    } finally {
      setLoading(false);
    }
  }, [userId, notify, onClose]);

  useEffect(() => {
    if (userId) {
      setSubTab('projects');
      setDmOpen(false);
      load();
    } else {
      setDetail(null);
    }
  }, [userId, load]);

  return (
    <RightSheet
      open={Boolean(userId)}
      onOpenChange={(v) => { if (!v) onClose(); }}
      title={detail ? `${detail.user.displayName} (@${detail.user.username})` : '用户全景档案'}
      description={detail ? `${detail.user.planName} · 注册于 ${formatShortDateTime(detail.user.createdAt)}` : '正在加载用户数据…'}
    >
      {loading && !detail ? (
        <div className="ms-hint" style={{ padding: 20 }}>正在读取账号全量档案…</div>
      ) : detail ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Identity & Status */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge tone={detail.user.role === 'admin' ? 'bronze' : 'neutral'}>
              {detail.user.role === 'admin' ? '管理员' : '普通成员'}
            </Badge>
            <Badge tone={detail.user.status === 'active' ? 'success' : 'danger'}>
              {detail.user.status === 'active' ? '账号正常' : '已停用'}
            </Badge>
            <Badge tone="brand">{detail.quota.planName}</Badge>
            {detail.user.email && <span className="ms-hint">{detail.user.email}</span>}
          </div>

          {/* 4 Quota Stat Mini-Boxes */}
          <div className="ms-admin-kv-grid">
            <div>
              <span className="ms-hint">可用积分余额</span>
              <strong className="ms-tabular">{detail.quota.creditBalance.toLocaleString()}</strong>
            </div>
            <div>
              <span className="ms-hint">任务预占积分</span>
              <strong className="ms-tabular">{detail.quota.reservedCredits.toLocaleString()}</strong>
            </div>
            <div>
              <span className="ms-hint">今日 / 本月已耗</span>
              <strong className="ms-tabular">
                {detail.quota.dailyUsedCredits.toLocaleString()} / {detail.quota.monthlyUsedCredits.toLocaleString()}
              </strong>
            </div>
            <div>
              <span className="ms-hint">最近登录</span>
              <strong className="ms-tabular">{formatShortDateTime(detail.user.lastLoginAt)}</strong>
            </div>
          </div>

          {/* Quick Operations */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                onOpenCredits({
                  id: detail.user.id,
                  username: detail.user.username,
                  planId: detail.quota.planId,
                })
              }
            >
              <Coins size={13} /> 调整积分/方案
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setDmOpen((v) => !v)}>
              <Bell size={13} /> 直发站内信
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpenResetPw({ id: detail.user.id, username: detail.user.username })}
            >
              <KeyRound size={13} /> 重置密码
            </Button>
            {detail.sessions.length > 0 && (
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  const res = await api.adminRevokeSessions(detail.user.id);
                  notify({ tone: 'success', title: `已强制下线 ${res.revoked} 个活跃会话` });
                  await load();
                  await onRefreshUsers();
                }}
              >
                <LogOut size={13} /> 踢出全部会话
              </Button>
            )}
          </div>

          {/* Direct Message Inline Composer */}
          {dmOpen && (
            <form
              className="ms-card"
              style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-subtle)' }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!dmTitle.trim()) return;
                setSendingDm(true);
                try {
                  await api.adminOpsBroadcast({
                    target: 'user',
                    targetUserId: detail.user.id,
                    kind: 'info',
                    title: dmTitle.trim(),
                    body: dmBody.trim(),
                  });
                  setDmTitle('');
                  setDmBody('');
                  setDmOpen(false);
                  notify({ tone: 'success', title: `已向 @${detail.user.username} 推送定向站内信` });
                } catch (err) {
                  notify({ tone: 'error', title: (err as Error).message });
                } finally {
                  setSendingDm(false);
                }
              }}
            >
              <strong style={{ fontSize: '0.86rem' }}>定向推送站内信给 @{detail.user.username}</strong>
              <input
                className="ms-input"
                required
                value={dmTitle}
                onChange={(e) => setDmTitle(e.target.value)}
                placeholder="通知标题…"
                aria-label="定向站内信标题"
              />
              <textarea
                className="ms-textarea"
                rows={2}
                value={dmBody}
                onChange={(e) => setDmBody(e.target.value)}
                placeholder="通知正文（可选）…"
                aria-label="定向站内信正文"
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <Button size="sm" variant="ghost" onClick={() => setDmOpen(false)}>取消</Button>
                <Button size="sm" type="submit" variant="primary" disabled={sendingDm || !dmTitle.trim()}>
                  <Send size={12} /> 立即发送
                </Button>
              </div>
            </form>
          )}

          {/* Sub-section Tabs */}
          <div className="ms-admin-chip-row" role="tablist" aria-label="用户档案明细模块">
            {[
              { id: 'projects' as const, label: `项目 (${detail.projects.length})` },
              { id: 'ledger' as const, label: `积分流水 (${detail.ledger.length})` },
              { id: 'sessions' as const, label: `设备 (${detail.sessions.length})` },
              { id: 'tickets' as const, label: `工单 (${detail.tickets.length})` },
              { id: 'audits' as const, label: `操作日志 (${detail.audits.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={subTab === t.id}
                className={`ms-admin-chip ${subTab === t.id ? 'is-active' : ''}`}
                onClick={() => setSubTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'projects' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.projects.length === 0 ? (
                <div className="ms-hint">该用户暂未创建项目</div>
              ) : (
                detail.projects.map((p) => (
                  <div key={p.id} className="ms-admin-patrol-row">
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: '0.88rem' }}>{p.title}</strong>
                      <div className="ms-hint">
                        {p.messageCount} 消息 · {p.taskCount} 任务 · {p.assetCount} 资产 · {formatShortDateTime(p.updatedAt)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        onClose();
                        navigate({ page: 'studio', projectId: p.id, studio: 'chat' });
                      }}
                    >
                      <ExternalLink size={12} /> 打开
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'ledger' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.ledger.length === 0 ? (
                <div className="ms-hint">暂无积分流水</div>
              ) : (
                detail.ledger.map((l) => (
                  <div key={l.id} className="ms-admin-patrol-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.86rem' }}>{l.reason || l.kind}</div>
                      <div className="ms-hint">{formatShortDateTime(l.createdAt)} · 结余 {l.balanceAfter.toLocaleString()}</div>
                    </div>
                    <strong
                      className="ms-tabular"
                      style={{ color: l.amount > 0 ? 'var(--status-ok)' : 'var(--text-primary)', flexShrink: 0 }}
                    >
                      {l.amount > 0 ? `+${l.amount.toLocaleString()}` : l.amount.toLocaleString()}
                    </strong>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'sessions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.sessions.length === 0 ? (
                <div className="ms-hint">当前无在线设备会话</div>
              ) : (
                detail.sessions.map((s) => (
                  <div key={s.id} className="ms-admin-patrol-row">
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: '0.86rem' }}>{parseReadableDevice(s.userAgent).label}</strong>
                      <div className="ms-hint">IP: {s.ip || '—'} · 活跃于 {formatShortDateTime(s.lastUsedAt)}</div>
                    </div>
                    <Badge tone="brand">在线</Badge>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'tickets' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.tickets.length === 0 ? (
                <div className="ms-hint">暂无历史工单</div>
              ) : (
                detail.tickets.map((t) => (
                  <div key={t.id} className="ms-admin-patrol-row">
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: '0.86rem' }}>{t.subject}</strong>
                      <div className="ms-hint">{formatShortDateTime(t.updatedAt)}</div>
                    </div>
                    <Badge tone={t.status === 'open' ? 'danger' : 'neutral'}>{t.status}</Badge>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'audits' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.audits.length === 0 ? (
                <div className="ms-hint">暂无审计轨迹</div>
              ) : (
                detail.audits.map((a) => (
                  <div key={a.id} className="ms-admin-patrol-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Badge>{a.action}</Badge>
                        <span style={{ fontSize: '0.84rem' }}>{a.target}</span>
                      </div>
                      <div className="ms-hint">{a.detail || a.ip || '—'} · {formatShortDateTime(a.createdAt)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : null}
    </RightSheet>
  );
}
