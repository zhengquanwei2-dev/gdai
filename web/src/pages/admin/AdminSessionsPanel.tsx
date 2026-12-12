import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutList,
  LogOut,
  Monitor,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import { parseReadableDevice } from '../../core/uaParser';
import type { SessionItem } from '../../core/types';
import { Badge, Button, EmptyState, KpiCard, formatShortDateTime } from '../../ui/Primitives';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

interface UserSessionGroup {
  key: string;
  userId: string;
  username: string;
  displayName: string;
  role: string;
  sessions: SessionItem[];
  uniqueIps: string[];
  desktopCount: number;
  mobileCount: number;
  hasCurrent: boolean;
  lastUsedAt: string;
}

const GROUPS_PER_PAGE = 15;
const FLAT_PER_PAGE = 20;

export function AdminSessionsPanel({
  sessions,
  onReload,
  onKickSession,
  onInspectUser,
}: {
  sessions: SessionItem[];
  onReload: () => Promise<void>;
  onKickSession: (session: SessionItem) => void;
  onInspectUser: (userId: string) => void;
}) {
  const { notify } = useToast();

  const [viewMode, setViewMode] = useState<'grouped' | 'flat'>('grouped');
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'multi_device' | 'multi_ip' | 'mobile'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'sessions' | 'ips'>('recent');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [revokeGroupTarget, setRevokeGroupTarget] = useState<UserSessionGroup | null>(null);

  // Aggregate sessions by user account
  const allGroups = useMemo<UserSessionGroup[]>(() => {
    const map = new Map<string, UserSessionGroup>();
    for (const s of sessions) {
      const key = s.userId || s.username || s.id;
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          userId: s.userId || '',
          username: s.username || 'unknown',
          displayName: s.displayName || s.username || '未知用户',
          role: s.role || 'user',
          sessions: [],
          uniqueIps: [],
          desktopCount: 0,
          mobileCount: 0,
          hasCurrent: false,
          lastUsedAt: s.lastUsedAt,
        };
        map.set(key, g);
      }
      g.sessions.push(s);
      if (s.ip && !g.uniqueIps.includes(s.ip)) g.uniqueIps.push(s.ip);
      const dev = parseReadableDevice(s.userAgent);
      if (dev.isMobile) g.mobileCount += 1;
      else g.desktopCount += 1;
      if (s.isCurrent) g.hasCurrent = true;
      if (String(s.lastUsedAt || '') > String(g.lastUsedAt || '')) {
        g.lastUsedAt = s.lastUsedAt;
      }
    }
    return Array.from(map.values());
  }, [sessions]);

  const stats = useMemo(() => {
    const ipSet = new Set<string>();
    let multiIpUsers = 0;
    let mobileSessions = 0;
    for (const s of sessions) {
      if (s.ip) ipSet.add(s.ip);
      if (parseReadableDevice(s.userAgent).isMobile) mobileSessions += 1;
    }
    for (const g of allGroups) {
      if (g.uniqueIps.length >= 3) multiIpUsers += 1;
    }
    return {
      userCount: allGroups.length,
      sessionCount: sessions.length,
      uniqueIpCount: ipSet.size,
      multiIpUsers,
      mobileSessions,
    };
  }, [allGroups, sessions]);

  const q = search.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    let list = allGroups;
    if (quickFilter === 'multi_device') {
      list = list.filter((g) => g.sessions.length >= 2);
    } else if (quickFilter === 'multi_ip') {
      list = list.filter((g) => g.uniqueIps.length >= 3);
    } else if (quickFilter === 'mobile') {
      list = list.filter((g) => g.mobileCount > 0);
    }
    if (q) {
      list = list.filter((g) => {
        if (`${g.displayName} ${g.username} ${g.uniqueIps.join(' ')}`.toLowerCase().includes(q)) {
          return true;
        }
        return g.sessions.some((s) =>
          parseReadableDevice(s.userAgent).label.toLowerCase().includes(q),
        );
      });
    }
    const sorted = [...list];
    if (sortBy === 'sessions') {
      sorted.sort((a, b) => b.sessions.length - a.sessions.length || b.lastUsedAt.localeCompare(a.lastUsedAt));
    } else if (sortBy === 'ips') {
      sorted.sort((a, b) => b.uniqueIps.length - a.uniqueIps.length || b.lastUsedAt.localeCompare(a.lastUsedAt));
    } else {
      sorted.sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt));
    }
    return sorted;
  }, [allGroups, quickFilter, q, sortBy]);

  const filteredFlat = useMemo(() => {
    return sessions.filter((s) => {
      const dev = parseReadableDevice(s.userAgent);
      if (quickFilter === 'mobile' && !dev.isMobile) return false;
      if (!q) return true;
      return `${s.username || ''} ${s.displayName || ''} ${s.ip || ''} ${dev.label}`.toLowerCase().includes(q);
    });
  }, [sessions, quickFilter, q]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      (viewMode === 'grouped' ? filteredGroups.length : filteredFlat.length) /
        (viewMode === 'grouped' ? GROUPS_PER_PAGE : FLAT_PER_PAGE),
    ),
  );
  const safePage = Math.min(page, totalPages);

  const pagedGroups = filteredGroups.slice(
    (safePage - 1) * GROUPS_PER_PAGE,
    safePage * GROUPS_PER_PAGE,
  );
  const pagedFlat = filteredFlat.slice(
    (safePage - 1) * FLAT_PER_PAGE,
    safePage * FLAT_PER_PAGE,
  );

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* KPI Summary Bar */}
      <div className="ms-kpi-grid">
        <KpiCard label="在线独立账号" value={stats.userCount} sub={`共 ${stats.sessionCount} 条活跃会话`} />
        <KpiCard label="活跃独立 IP 数" value={stats.uniqueIpCount} sub={`移动端会话 ${stats.mobileSessions} 条`} />
        <KpiCard
          label="多 IP 登录提醒 (≥3 IP)"
          value={stats.multiIpUsers}
          sub={stats.multiIpUsers > 0 ? '建议核查高频切换节点或异常共享' : '当前无异常多 IP 账号'}
        />
        <KpiCard
          label="平均单账号设备数"
          value={stats.userCount > 0 ? (stats.sessionCount / stats.userCount).toFixed(1) : '0'}
          sub="按账号聚合折叠，便于万人规模检索"
        />
      </div>

      {/* Controls Toolbar */}
      <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flex: '1 1 300px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="ms-input"
              style={{ flex: '1 1 240px', maxWidth: 360 }}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="搜索用户名、昵称、IP 地址或设备…"
              aria-label="搜索在线会话"
            />
            {viewMode === 'grouped' && (
              <select
                className="ms-select"
                style={{ width: 'auto' }}
                aria-label="账号排序方式"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recent' | 'sessions' | 'ips')}
              >
                <option value="recent">按最近活跃排序</option>
                <option value="sessions">按在线设备数降序</option>
                <option value="ips">按独立 IP 数降序</option>
              </select>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="ms-admin-chip-row" role="group" aria-label="视图模式切换">
              <button
                type="button"
                className={`ms-admin-chip ${viewMode === 'grouped' ? 'is-active' : ''}`}
                onClick={() => {
                  setViewMode('grouped');
                  setPage(1);
                }}
              >
                <Users size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                按账号聚合 ({filteredGroups.length})
              </button>
              <button
                type="button"
                className={`ms-admin-chip ${viewMode === 'flat' ? 'is-active' : ''}`}
                onClick={() => {
                  setViewMode('flat');
                  setPage(1);
                }}
              >
                <LayoutList size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                扁平明细 ({filteredFlat.length})
              </button>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const res = await api.adminOpsRunMaintenance('prune_sessions');
                notify({ tone: 'success', title: res.message });
                await onReload();
              }}
            >
              <Trash2 size={13} /> 清理过期会话
            </Button>
          </div>
        </div>

        {/* Quick Filters + Expand/Collapse All */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="ms-admin-chip-row" role="group" aria-label="快捷筛选">
            {[
              { id: 'all' as const, label: '全部账号' },
              { id: 'multi_device' as const, label: '多设备在线 (≥2)' },
              { id: 'multi_ip' as const, label: '多 IP 预警 (≥3 IP)' },
              { id: 'mobile' as const, label: '含移动端设备' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ms-admin-chip ${quickFilter === f.id ? 'is-active' : ''}`}
                onClick={() => {
                  setQuickFilter(f.id);
                  setPage(1);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          {viewMode === 'grouped' && pagedGroups.length > 0 && (
            <div style={{ display: 'flex', gap: 6 }}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setExpandedKeys(
                    expandedKeys.size >= pagedGroups.length
                      ? new Set()
                      : new Set(pagedGroups.map((g) => g.key)),
                  )
                }
              >
                {expandedKeys.size >= pagedGroups.length ? '全部收起' : '展开本页全部'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* VIEW 1: GROUPED BY USER ACCOUNT (DEFAULT, SCALABLE) */}
      {viewMode === 'grouped' && (
        pagedGroups.length === 0 ? (
          <EmptyState
            icon={<Monitor size={32} />}
            title="当前筛选条件下暂无在线账号"
            description="尝试清空搜索词或切换回「全部账号」。"
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pagedGroups.map((g) => {
              const expanded = expandedKeys.has(g.key);
              const kickableCount = g.sessions.filter((s) => !s.isCurrent).length;
              const multiIpAlert = g.uniqueIps.length >= 3;
              return (
                <div key={g.key} className="ms-admin-session-group">
                  <div className="ms-admin-session-head">
                    <button
                      type="button"
                      className="ms-admin-session-toggle"
                      aria-expanded={expanded}
                      onClick={() => toggleExpand(g.key)}
                    >
                      <span className="ms-admin-session-chevron" aria-hidden="true">
                        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </span>
                      <span className="ms-admin-session-avatar" aria-hidden="true">
                        {(g.displayName || g.username).slice(0, 1).toUpperCase()}
                      </span>
                      <span className="ms-admin-session-identity">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong>{g.displayName}</strong>
                          <span className="ms-hint">@{g.username}</span>
                          {g.role === 'admin' && <Badge tone="bronze">管理员</Badge>}
                          {g.hasCurrent && <Badge tone="brand">含当前终端</Badge>}
                        </span>
                        <span className="ms-hint ms-tabular" style={{ fontSize: '0.8rem' }}>
                          最近活跃 {formatShortDateTime(g.lastUsedAt)} · 桌面 {g.desktopCount} / 移动 {g.mobileCount}
                          {g.uniqueIps.length > 0 ? ` · 最近 IP ${g.uniqueIps[0]}` : ''}
                        </span>
                      </span>
                    </button>

                    <div className="ms-admin-session-meta">
                      <Badge tone="brand">
                        <span className="ms-tabular">{g.sessions.length} 台在线</span>
                      </Badge>
                      <Badge tone={multiIpAlert ? 'bronze' : 'neutral'}>
                        {multiIpAlert && <AlertTriangle size={11} />}
                        <span className="ms-tabular">{g.uniqueIps.length} 个 IP</span>
                      </Badge>
                      {g.userId && (
                        <Button size="sm" variant="secondary" onClick={() => onInspectUser(g.userId)}>
                          <Eye size={13} /> 档案
                        </Button>
                      )}
                      {kickableCount > 0 && g.userId && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRevokeGroupTarget(g)}
                        >
                          <LogOut size={13} />
                          {g.hasCurrent ? `清理其余 ${kickableCount} 台` : `全部下线 (${kickableCount})`}
                        </Button>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="ms-admin-session-body">
                      <div className="ms-table-wrap" role="region" aria-label={`@${g.username} 的设备会话明细`}>
                        <table className="ms-table ms-table-responsive">
                          <thead>
                            <tr>
                              <th scope="col">设备与浏览器</th>
                              <th scope="col">IP 地址</th>
                              <th scope="col">最近活跃</th>
                              <th scope="col">会话建立</th>
                              <th scope="col">操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.sessions.map((s) => {
                              const dev = parseReadableDevice(s.userAgent);
                              return (
                                <tr key={s.id}>
                                  <td data-label="设备与浏览器" title={s.userAgent}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                      {dev.isMobile ? <Smartphone size={14} /> : <Monitor size={14} />}
                                      {dev.label}
                                    </span>
                                  </td>
                                  <td data-label="IP 地址" className="ms-tabular">{s.ip || '—'}</td>
                                  <td data-label="最近活跃" className="ms-tabular">{formatShortDateTime(s.lastUsedAt)}</td>
                                  <td data-label="会话建立" className="ms-tabular">{formatShortDateTime(s.createdAt)}</td>
                                  <td data-label="操作">
                                    {s.isCurrent ? (
                                      <Badge tone="brand">当前会话</Badge>
                                    ) : (
                                      <Button size="sm" variant="danger" onClick={() => onKickSession(s)}>
                                        强制下线
                                      </Button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* VIEW 2: FLAT TABLE WITH PAGINATION */}
      {viewMode === 'flat' && (
        pagedFlat.length === 0 ? (
          <EmptyState icon={<Monitor size={32} />} title="暂无匹配的会话记录" description="尝试清空搜索条件。" />
        ) : (
          <div className="ms-table-wrap" role="region" aria-label="在线设备会话扁平表">
            <table className="ms-table ms-table-responsive">
              <thead>
                <tr>
                  <th scope="col">用户</th>
                  <th scope="col">IP 地址</th>
                  <th scope="col">最近活跃</th>
                  <th scope="col">客户端</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedFlat.map((s) => {
                  const dev = parseReadableDevice(s.userAgent);
                  return (
                    <tr key={s.id}>
                      <td data-label="用户">
                        <strong>{s.displayName}</strong> <span className="ms-hint">@{s.username}</span>
                      </td>
                      <td data-label="IP 地址" className="ms-tabular">{s.ip || '—'}</td>
                      <td data-label="最近活跃" className="ms-tabular">{formatShortDateTime(s.lastUsedAt)}</td>
                      <td data-label="客户端" title={s.userAgent}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {dev.isMobile ? <Smartphone size={14} /> : <Monitor size={14} />}
                          {dev.label}
                        </span>
                      </td>
                      <td data-label="操作">
                        {s.isCurrent ? (
                          <Badge tone="brand">当前会话</Badge>
                        ) : (
                          <Button size="sm" variant="danger" onClick={() => onKickSession(s)}>
                            强制下线
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="ms-admin-pager">
          <span className="ms-hint ms-tabular">
            第 {safePage} / {totalPages} 页 · 共 {viewMode === 'grouped' ? `${filteredGroups.length} 个账号` : `${filteredFlat.length} 条会话`}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="sm" variant="secondary" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
              <ChevronLeft size={14} /> 上一页
            </Button>
            <Button size="sm" variant="secondary" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>
              下一页 <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}

      {/* Confirm Bulk Revoke User Sessions */}
      <ConfirmDialog
        open={Boolean(revokeGroupTarget)}
        onOpenChange={(v) => { if (!v) setRevokeGroupTarget(null); }}
        title={
          revokeGroupTarget?.hasCurrent
            ? `清理 @${revokeGroupTarget.username} 的其余全部在线设备？`
            : `强制下线 @${revokeGroupTarget?.username || ''} 的全部在线设备？`
        }
        description={
          revokeGroupTarget?.hasCurrent
            ? `将立刻终止该账号名下除您当前终端外的其余 ${revokeGroupTarget.sessions.filter((s) => !s.isCurrent).length} 个登录会话。`
            : `将立刻终止 @${revokeGroupTarget?.username || ''} 名下全部 ${revokeGroupTarget?.sessions.length ?? 0} 个登录会话，对方需重新登录。`
        }
        confirmLabel="确认执行"
        danger
        onConfirm={async () => {
          if (!revokeGroupTarget?.userId) return;
          const res = await api.adminOpsRevokeUserSessions(revokeGroupTarget.userId);
          notify({
            tone: 'success',
            title: `已下线 @${revokeGroupTarget.username} 的 ${res.revoked} 个会话${res.preservedCurrent ? '（已保留当前会话）' : ''}`,
          });
          setRevokeGroupTarget(null);
          await onReload();
        }}
      />
    </div>
  );
}
