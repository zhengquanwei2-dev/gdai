import React, { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Coins,
  Cpu,
  Database,
  FolderClosed,
  HardDrive,
  Megaphone,
  Play,
  RefreshCw,
  Send,
  Server,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../../core/api';
import { useAuth, useToast } from '../../core/store';
import type { AdminMetricsSeriesPoint, AdminOpsSystem, AdminOverview } from '../../core/types';
import {
  Badge,
  Button,
  KpiCard,
  Switch,
  TrendChart,
  formatShortDateTime,
} from '../../ui/Primitives';

const STUDIO_LABELS: Record<string, string> = {
  chat: '智能对话',
  image: '图像暗房',
  code: '编程 IDE',
  speech: '多轨配音',
  workflow: '可视化工作流',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatUptime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} 天 ${h} 小时`;
  if (h > 0) return `${h} 小时 ${m} 分钟`;
  return `${m} 分钟`;
}

type AdminOverviewPanelProps = PropsWithChildren<{
  overview: AdminOverview;
  system: AdminOpsSystem | null;
  series: AdminMetricsSeriesPoint[];
  hours: number;
  refreshVersion: number;
  onChangeHours: (h: number) => void;
  onJumpTab: (tab: string) => void;
  onReload: () => Promise<void>;
}>;

export function AdminOverviewPanel({
  children,
  overview,
  system,
  series,
  hours,
  refreshVersion,
  onChangeHours,
  onJumpTab,
  onReload,
}: AdminOverviewPanelProps) {
  const { refreshAll } = useAuth();
  const { notify } = useToast();

  // Site policy & banner form
  const [allowReg, setAllowReg] = useState(overview.config.allowRegistration);
  const [reqInvite, setReqInvite] = useState(overview.config.requireInviteCode);
  const [inviteCode, setInviteCode] = useState(overview.config.inviteCode || '');
  const [announcement, setAnnouncement] = useState(overview.config.announcement || '');
  const [savingPolicy, setSavingPolicy] = useState(false);

  // In-app broadcast composer
  const [bcTarget, setBcTarget] = useState<'all' | 'paid' | 'admins'>('all');
  const [bcKind, setBcKind] = useState<'info' | 'success' | 'warning' | 'billing'>('info');
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcUrl, setBcUrl] = useState('');
  const [sendingBc, setSendingBc] = useState(false);
  const [bcHistory, setBcHistory] = useState<
    Array<{ id: number; actorName: string; target: string; detail: string; createdAt: string }>
  >([]);
  const [runningPatrol, setRunningPatrol] = useState(false);

  useEffect(() => {
    setAllowReg(overview.config.allowRegistration);
    setReqInvite(overview.config.requireInviteCode);
    setInviteCode(overview.config.inviteCode || '');
    setAnnouncement(overview.config.announcement || '');
  }, [overview.config]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.adminOpsBroadcastHistory();
      setBcHistory(res.history || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshVersion]);

  const totalStudioCount = Math.max(
    1,
    (system?.studioMix || []).reduce((acc, s) => acc + s.count, 0),
  );
  const osMemUsedPct = system?.runtime.osTotalMemMb
    ? Math.min(
        100,
        Math.round(
          ((system.runtime.osTotalMemMb - system.runtime.osFreeMemMb) /
            system.runtime.osTotalMemMb) *
            100,
        ),
      )
    : 0;
  const heapUsedPct = system?.runtime.heapTotalMb
    ? Math.min(100, Math.round((system.runtime.heapUsedMb / system.runtime.heapTotalMb) * 100))
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Executive 6-KPI Grid */}
      <div className="ms-kpi-grid ms-admin-kpi-6">
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('users')}>
          <KpiCard
            label="注册用户（启用）"
            value={`${overview.stats.totalUsers} / ${overview.stats.activeUsers}`}
            sub={`近 7 天新增 +${system?.counters.newUsers7d ?? 0} · 24h 活跃 ${system?.counters.activeUsers24h ?? 0}`}
          />
        </button>
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('sessions')}>
          <KpiCard
            label="在线会话 / 付费会员"
            value={`${overview.stats.activeSessions} / ${system?.counters.paidUsers ?? 0}`}
            sub={`管理员 ${overview.stats.adminUsers} 人`}
          />
        </button>
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('tasks')}>
          <KpiCard
            label="全站创作任务"
            value={overview.stats.tasks + overview.stats.speechTasks}
            sub={`运行中 ${system?.counters.runningTasks ?? 0} · 24h 异常 ${system?.counters.failed24h ?? 0}`}
          />
        </button>
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('finance')}>
          <KpiCard
            label="全站流通积分"
            value={(system?.counters.totalCreditBalance ?? 0).toLocaleString()}
            sub={`任务预占 ${(system?.counters.totalReservedCredits ?? 0).toLocaleString()}`}
          />
        </button>
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('tickets')}>
          <KpiCard
            label="待受理支持工单"
            value={system?.counters.openTickets ?? 0}
            sub={`未读站内信 ${system?.counters.unreadNotifications ?? 0} 条`}
          />
        </button>
        <button type="button" className="ms-admin-kpi-btn" onClick={() => onJumpTab('content')}>
          <KpiCard
            label="全站项目 / 资产"
            value={`${overview.stats.projects} / ${overview.stats.assets}`}
            sub={`生效外链 ${system?.counters.activeShares ?? 0} · 市场模板 ${system?.counters.marketplaceCount ?? 0}`}
          />
        </button>
      </div>

      {/* Time-Range Bar + Dual Trend Charts */}
      <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={17} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>全站流量与算力趋势</h2>
          </div>
          <div className="ms-admin-chip-row" role="group" aria-label="统计时间窗口">
            {[
              { h: 24, label: '24 小时' },
              { h: 48, label: '48 小时' },
              { h: 168, label: '近 7 天' },
              { h: 720, label: '近 30 天' },
            ].map((opt) => (
              <button
                key={opt.h}
                type="button"
                className={`ms-admin-chip ${hours === opt.h ? 'is-active' : ''}`}
                onClick={() => onChangeHours(opt.h)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
          <TrendChart
            title={`API 请求趋势（近 ${hours >= 168 ? `${Math.round(hours / 24)} 天` : `${hours} 小时`}）`}
            points={series.map((s) => ({ label: s.bucket.slice(5, 16), value: s.requests }))}
          />
          <TrendChart
            title="创作任务与积分消耗走势"
            points={series.map((s) => ({ label: s.bucket.slice(5, 16), value: s.tasksCreated }))}
          />
        </div>
      </div>

      {/* Runtime Telemetry + Model Patrol Health + Studio Mix */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
        {/* Server Runtime & Storage */}
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1rem' }}>运行节点与存储遥测</h2>
            </div>
            <Badge tone="brand">{system?.runtime.nodeVersion || overview.system.nodeVersion}</Badge>
          </div>

          <div className="ms-admin-kv-grid">
            <div>
              <span className="ms-hint">连续运行时长</span>
              <strong className="ms-tabular">{formatUptime(system?.runtime.uptimeSeconds ?? overview.system.uptimeSeconds)}</strong>
            </div>
            <div>
              <span className="ms-hint">CPU 核心 / 1m 负载</span>
              <strong className="ms-tabular">
                {system?.runtime.cpuCount ?? 1} vCPU · {system?.runtime.loadAvg1m ?? 0}
              </strong>
            </div>
            <div>
              <span className="ms-hint">SQLite 数据库体积</span>
              <strong className="ms-tabular">{formatBytes(system?.storage.dbBytes ?? 0)}</strong>
            </div>
            <div>
              <span className="ms-hint">项目文件总存储</span>
              <strong className="ms-tabular">{formatBytes(system?.storage.projectsBytes ?? 0)}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span className="ms-hint">Node 堆内存 ({system?.runtime.heapUsedMb ?? 0} / {system?.runtime.heapTotalMb ?? 0} MB · RSS {system?.runtime.rssMb ?? overview.system.memoryRssMb} MB)</span>
                <strong className="ms-tabular">{heapUsedPct}%</strong>
              </div>
              <div className="ms-admin-meter">
                <div className="ms-admin-meter-fill" style={{ width: `${heapUsedPct}%` }} />
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span className="ms-hint">宿主系统内存占用</span>
                <strong className="ms-tabular">{osMemUsedPct}%</strong>
              </div>
              <div className="ms-admin-meter">
                <div
                  className={`ms-admin-meter-fill ${osMemUsedPct > 85 ? 'is-danger' : osMemUsedPct > 70 ? 'is-warn' : ''}`}
                  style={{ width: `${osMemUsedPct}%` }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 4, borderTop: '1px solid var(--border-hairline)', fontSize: '0.82rem' }}>
            <span className="ms-hint"><Database size={12} style={{ verticalAlign: -2 }} /> 消息 {system?.storage.messagesCount ?? 0}</span>
            <span className="ms-hint"><FolderClosed size={12} style={{ verticalAlign: -2 }} /> 对话线程 {system?.storage.conversationsCount ?? 0}</span>
            <span className="ms-hint"><HardDrive size={12} style={{ verticalAlign: -2 }} /> 资产 {system?.storage.assetsCount ?? 0}</span>
          </div>
        </section>

        {/* Live Model Patrol Health Board */}
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cpu size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1rem' }}>模型集群巡检健康</h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button
                size="sm"
                variant="secondary"
                disabled={runningPatrol}
                onClick={async () => {
                  setRunningPatrol(true);
                  try {
                    await api.runModelPatrol();
                    await onReload();
                    notify({ tone: 'success', title: '模型集群全量巡检完成' });
                  } catch (err) {
                    notify({ tone: 'error', title: (err as Error).message });
                  } finally {
                    setRunningPatrol(false);
                  }
                }}
              >
                <Play size={12} /> {runningPatrol ? '巡检中…' : '立即巡检'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onJumpTab('models')}>
                配置集群
              </Button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(system?.patrol?.items || []).map((item) => {
              const ok = item.status === 'ok';
              const err = item.status === 'error';
              return (
                <div key={item.role} className="ms-admin-patrol-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {ok ? (
                        <CheckCircle2 size={14} style={{ color: 'var(--status-ok)', flexShrink: 0 }} />
                      ) : err ? (
                        <AlertTriangle size={14} style={{ color: 'var(--status-danger)', flexShrink: 0 }} />
                      ) : (
                        <ShieldCheck size={14} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                      )}
                      <strong style={{ fontSize: '0.88rem' }}>{item.roleLabel}</strong>
                    </div>
                    <div className="ms-hint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.modelId ? `${item.providerName} · ${item.modelId}` : '尚未绑定默认模型'}
                      {err && item.error ? ` — ${item.error}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {item.latencyMs > 0 && <span className="ms-hint ms-tabular">{item.latencyMs}ms</span>}
                    <Badge tone={ok ? 'success' : err ? 'danger' : 'neutral'}>
                      {ok ? '健康' : err ? '异常' : item.status === 'unconfigured' ? '未配置' : '待检'}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
          {system?.patrol?.lastRunAt && (
            <div className="ms-hint" style={{ fontSize: '0.78rem' }}>
              上次巡检：{formatShortDateTime(system.patrol.lastRunAt)} · 自动间隔 {system.patrol.config.intervalMinutes} 分钟
            </div>
          )}
        </section>

        {/* Studio Activity Mix */}
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Share2 size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1rem' }}>各创作工作台任务占比</h2>
            </div>
            <Button size="sm" variant="ghost" onClick={() => onJumpTab('tasks')}>
              查看队列
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(system?.studioMix || []).map((row) => {
              const pct = Math.round((row.count / totalStudioCount) * 100);
              return (
                <div key={row.studio}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 4 }}>
                    <span>{STUDIO_LABELS[row.studio] || row.studio}</span>
                    <strong className="ms-tabular">{row.count} 次 ({pct}%)</strong>
                  </div>
                  <div className="ms-admin-meter">
                    <div className="ms-admin-meter-fill" style={{ width: `${Math.max(row.count > 0 ? 4 : 0, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}>
            <Button size="sm" variant="secondary" onClick={() => onJumpTab('users')}>
              <Users size={13} /> 用户配额
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onJumpTab('finance')}>
              <Coins size={13} /> 积分账本
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onJumpTab('audit')}>
              <RefreshCw size={13} /> 审计追踪
            </Button>
          </div>
        </section>
      </div>

      {/* Dual Operations Control Row: Policy + Live Broadcast Composer */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 16 }}>
        {/* Left: Registration Policy & Global Top Banner */}
        <form
          className="ms-card ms-card-pad"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingPolicy(true);
            try {
              await api.adminUpdateConfig({
                allowRegistration: allowReg,
                requireInviteCode: reqInvite,
                inviteCode,
                announcement,
              });
              await refreshAll();
              notify({ tone: 'success', title: '注册准入策略与全站横幅公告已生效' });
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            } finally {
              setSavingPolicy(false);
            }
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Megaphone size={17} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>注册准入策略与全站顶部横幅</h2>
          </div>
          <Switch
            label="允许新用户自主注册"
            description="关闭后仅管理员可在「用户与配额」中手动创建账号。"
            checked={allowReg}
            onCheckedChange={setAllowReg}
          />
          <Switch
            label="注册强制校验邀请码"
            description="支持校验下方通用邀请码或「兑换码/邀请码」池中的一次性邀请码。"
            checked={reqInvite}
            onCheckedChange={setReqInvite}
          />
          <div className="ms-field">
            <label className="ms-label" htmlFor="adm-inv">通用注册邀请码</label>
            <input
              id="adm-inv"
              className="ms-input"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="开启邀请码注册时可填"
            />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="adm-ann">全站顶部公告横幅（留空则隐藏）</label>
            <input
              id="adm-ann"
              className="ms-input"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="例如：今晚 23:00 模型节点维护升级…"
            />
          </div>
          {announcement.trim() && (
            <div className="ms-admin-banner-preview" role="group" aria-label="横幅实时预览">
              <Megaphone size={13} /> 预览：{announcement}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto' }}>
            <Button type="submit" variant="primary" disabled={savingPolicy}>
              {savingPolicy ? '保存中…' : '保存系统策略'}
            </Button>
          </div>
        </form>

        {/* Right: Real-time In-App Notification Broadcast Studio */}
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>站内信即时广播台</h2>
            </div>
            <Badge tone="brand">SSE 实时触达</Badge>
          </div>

          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!bcTitle.trim()) return;
              setSendingBc(true);
              try {
                const res = await api.adminOpsBroadcast({
                  target: bcTarget,
                  kind: bcKind,
                  title: bcTitle.trim(),
                  body: bcBody.trim(),
                  actionUrl: bcUrl.trim(),
                });
                setBcTitle('');
                setBcBody('');
                setBcUrl('');
                notify({ tone: 'success', title: `站内信已推送给 ${res.sentCount} 位在线/启用用户` });
                await loadHistory();
                await onReload();
              } catch (err) {
                notify({ tone: 'error', title: (err as Error).message });
              } finally {
                setSendingBc(false);
              }
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="ms-field">
                <label className="ms-label" htmlFor="bc-target">接收人群</label>
                <select
                  id="bc-target"
                  className="ms-select"
                  value={bcTarget}
                  onChange={(e) => setBcTarget(e.target.value as 'all' | 'paid' | 'admins')}
                >
                  <option value="all">全站启用用户</option>
                  <option value="paid">仅付费方案会员</option>
                  <option value="admins">仅管理员团队</option>
                </select>
              </div>
              <div className="ms-field">
                <label className="ms-label" htmlFor="bc-kind">通知类型</label>
                <select
                  id="bc-kind"
                  className="ms-select"
                  value={bcKind}
                  onChange={(e) => setBcKind(e.target.value as 'info' | 'success' | 'warning' | 'billing')}
                >
                  <option value="info">系统公告</option>
                  <option value="success">版本更新</option>
                  <option value="warning">维护预警</option>
                  <option value="billing">积分福利</option>
                </select>
              </div>
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="bc-title">通知标题</label>
              <input
                id="bc-title"
                className="ms-input"
                required
                maxLength={120}
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="例如：全新多轨配音波形工作台已上线"
              />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="bc-body">正文内容（可选）</label>
              <textarea
                id="bc-body"
                className="ms-textarea"
                rows={2}
                maxLength={400}
                value={bcBody}
                onChange={(e) => setBcBody(e.target.value)}
                placeholder="补充本次更新亮点、维护时间窗口或领取方式…"
              />
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="ms-field" style={{ flex: '1 1 180px' }}>
                <label className="ms-label" htmlFor="bc-url">跳转路由（可选）</label>
                <input
                  id="bc-url"
                  className="ms-input"
                  value={bcUrl}
                  onChange={(e) => setBcUrl(e.target.value)}
                  placeholder="例如 /marketplace 或 /billing"
                />
              </div>
              <Button type="submit" variant="primary" disabled={sendingBc || !bcTitle.trim()}>
                <Send size={14} /> {sendingBc ? '推送中…' : '立即推送'}
              </Button>
            </div>
          </form>

          {bcHistory.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              <div className="ms-hint" style={{ fontSize: '0.78rem', marginBottom: 6 }}>最近广播记录</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 132, overflowY: 'auto' }}>
                {bcHistory.slice(0, 4).map((h) => (
                  <div key={h.id} className="ms-admin-mini-row">
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <Badge>{h.target}</Badge> {h.detail}
                    </span>
                    <span className="ms-hint ms-tabular" style={{ flexShrink: 0 }}>
                      {formatShortDateTime(h.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
      {children}
    </div>
  );
}
