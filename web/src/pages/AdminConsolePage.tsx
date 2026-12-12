import { TemplateReviews } from './admin/TemplateReviews';
import { ShowcaseStats } from './admin/ShowcaseStats';
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Coins,
  Cpu,
  CreditCard,
  Download,
  Eye,
  FolderClosed,
  Gift,
  HelpCircle,
  KeyRound,
  Layers,
  ListChecks,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { api } from '../core/api';
import { copyText } from '../core/clipboard';
import { useAuth, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { parseReadableDevice } from '../core/uaParser';
import type {
  AdminMetricsSeriesPoint,
  AdminOpsSystem,
  AdminOverview,
  AuditLogEntry,
  ProjectModelSelection,
  ProviderConfig,
  SessionItem,
  SupportTicket,
  TicketMessage,
  User,
} from '../core/types';
import {
  Badge,
  Button,
  EmptyState,
  SegmentedTabs,
  Switch,
  formatShortDateTime,
} from '../ui/Primitives';
import { ConfirmModal, Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { CardGridSkeleton } from '../ui/Skeleton';
import './admin/console.css';
import './admin/consoleMotion.css';

const AdminModelsPanel = lazyWithRetry(() => import('./AdminModelsPanel').then((m) => ({ default: m.AdminModelsPanel })), 'admin-models');
const AdminOverviewPanel = lazyWithRetry(() => import('./admin/AdminOverviewPanel').then((m) => ({ default: m.AdminOverviewPanel })), 'admin-overview');
const AdminTasksPanel = lazyWithRetry(() => import('./admin/AdminTasksPanel').then((m) => ({ default: m.AdminTasksPanel })), 'admin-tasks');
const AdminFinancePanel = lazyWithRetry(() => import('./admin/AdminFinancePanel').then((m) => ({ default: m.AdminFinancePanel })), 'admin-finance');
const AdminContentPanel = lazyWithRetry(() => import('./admin/AdminContentPanel').then((m) => ({ default: m.AdminContentPanel })), 'admin-content');
const AdminUserDetailSheet = lazyWithRetry(() => import('./admin/AdminUserDetailSheet').then((m) => ({ default: m.AdminUserDetailSheet })), 'admin-user-sheet');
const AdminPlansPanel = lazyWithRetry(() => import('./admin/AdminPlansPanel').then((m) => ({ default: m.AdminPlansPanel })), 'admin-plans');
const AdminMaintenancePanel = lazyWithRetry(() => import('./admin/AdminMaintenancePanel').then((m) => ({ default: m.AdminMaintenancePanel })), 'admin-maintenance');
const AdminSessionsPanel = lazyWithRetry(() => import('./admin/AdminSessionsPanel').then((m) => ({ default: m.AdminSessionsPanel })), 'admin-sessions');

const PLAN_LABELS: Record<string, string> = {
  free: '探索版',
  pro: '专业创作者',
  studio: '工作室版',
  enterprise: '企业定制',
};

const ADMIN_TICKET_STATUS: Record<string, string> = {
  open: '待处理',
  in_progress: '处理中',
  answered: '已回复',
  resolved: '已解决',
  closed: '已关闭',
};

const ADMIN_TICKET_CAT: Record<string, string> = {
  bug: '异常反馈',
  feature: '功能建议',
  billing: '账单方案',
  account: '账号问题',
  other: '其他',
};

const REPLY_TEMPLATES = [
  '您好，已定位到您反馈的情况并纳入本次迭代修复，进度更新后会第一时间通知您。',
  '您好，为更快帮您排查，请补充一下出现该问题时所使用的模型接口或浏览器截图。',
  '您好，该问题已完成修复并上线，请刷新页面后重试体验，如仍有异常欢迎随时追问。',
];

const ADMIN_GROUPS = [
  {
    label: '运营监控',
    items: [
      { value: 'overview', label: '运营大盘', icon: Activity, keywords: '概览 数据 趋势 注册 公告 广播 模板审核' },
      { value: 'tasks', label: '任务监控', icon: ListChecks, keywords: '队列 工作台 失败' },
      { value: 'models', label: '模型集群', icon: Cpu, keywords: '上游 中转站 服务商 API 巡检 默认模型' },
    ],
  },
  {
    label: '用户计费',
    items: [
      { value: 'users', label: '用户与配额', icon: Users, keywords: '成员 账号 权限 积分' },
      { value: 'finance', label: '财务账本', icon: Wallet, keywords: '积分 流水 消耗 退款' },
      { value: 'plans', label: '方案定价', icon: CreditCard, keywords: '订阅 套餐 价格 会员' },
      { value: 'codes', label: '兑换/邀请码', icon: Gift, keywords: '兑换码 邀请码 注册' },
    ],
  },
  {
    label: '内容支持',
    items: [
      { value: 'content', label: '内容治理', icon: Layers, keywords: '模板 分享 外链 市场 存储' },
      { value: 'projects', label: '全站项目', icon: FolderClosed, keywords: '项目库 空项目 作品' },
      { value: 'tickets', label: '工单受理', icon: HelpCircle, keywords: '反馈 回复 客服 帮助' },
    ],
  },
  {
    label: '安全运维',
    items: [
      { value: 'sessions', label: '在线会话', icon: Monitor, keywords: '登录 设备 IP' },
      { value: 'maintenance', label: '运维工具箱', icon: Wrench, keywords: '维护 清理 诊断 数据库' },
      { value: 'audit', label: '安全审计', icon: Shield, keywords: '日志 操作记录' },
    ],
  },
] as const;

type AdminItem = typeof ADMIN_GROUPS[number]['items'][number];
type AdminTab = AdminItem['value'];
const ADMIN_ITEMS = ADMIN_GROUPS.flatMap<AdminItem>((group) => group.items);

const SELF_LOADING_TABS = new Set<AdminTab>(['tasks', 'finance', 'plans', 'content', 'maintenance']);
type LoadState = { ready: boolean; loading: boolean; error?: string };
type BillingCodes = Awaited<ReturnType<typeof api.adminListBillingCodes>>;
type AdminProject = Awaited<ReturnType<typeof api.adminListProjects>>['projects'][number];

function codeStatus(code: BillingCodes['inviteCodes'][number] | BillingCodes['redemptionCodes'][number]) {
  if (code.disabled) return '已停用';
  if (code.expiresAt && Date.parse(code.expiresAt) <= Date.now()) return '已过期';
  if (code.usedCount >= code.maxUses) return '已用完';
  return '可用';
}

const AUDIT_FILTERS = {
  all: { label: '全部日志', pattern: /.*/ },
  auth: { label: '登录认证', pattern: /login|logout|register|password|session/i },
  admin: { label: '管理员操作', pattern: /^admin\./i },
  credits: { label: '积分财务', pattern: /credit|billing|redeem|plan/i },
  broadcast: { label: '公告与广播', pattern: /broadcast|config|share|marketplace/i },
};

function AdminNavigation({ tab, onSelect }: { tab: AdminTab; onSelect: (next: AdminTab) => void }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const groups = ADMIN_GROUPS.map((group) => ({
    label: group.label,
    items: group.items.filter((item) =>
      `${group.label} ${item.label} ${item.value} ${item.keywords}`.toLowerCase().includes(query),
    ),
  })).filter((group) => group.items.length);
  const matches = groups.flatMap((group) => group.items);
  const focusTab = matches.find((item) => item.value === tab) ?? matches[0];
  const activeTab = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!query && window.matchMedia('(max-width: 820px)').matches) {
      activeTab.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }, [tab, query]);

  function choose(next: AdminTab) {
    setSearch('');
    if (tab !== next) onSelect(next);
  }

  return (
    <nav className="admin-directory" aria-label="管理员后台功能导航">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={44} elevated initialAction="cool" clickAction="notify" openQuickChat label="运营后台 AI 巡检助手" />
          <h1>企业运营与多租户管理后台</h1>
        </div>
        <label className="admin-directory-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="ms-input"
            aria-label="搜索后台分区"
            placeholder="搜索分区或功能"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Escape') setSearch('');
              if (event.key === 'Enter' && query && matches.length) choose(matches[0].value);
            }}
          />
        </label>
      </div>
      {matches.length ? (
        <div
          className="admin-groups"
          role="tablist"
          aria-label="后台分区"
          onKeyDown={(event) => {
            const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
            if (!keys.includes(event.key)) return;
            event.preventDefault();
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
            const index = buttons.indexOf(event.target as HTMLButtonElement);
            const step = event.key === 'ArrowRight' ? 1 : -1;
            let next = (index + buttons.length + step) % buttons.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = buttons.length - 1;
            buttons[next]?.focus();
          }}
        >
          {groups.map((group) => (
            <div key={group.label} className="admin-group" role="presentation">
              <span className="admin-group-label">{group.label}</span>
              <div className="admin-group-items" role="presentation">
                {group.items.map(({ value, icon: Icon, label }) => (
                  <button
                    key={value}
                    ref={tab === value ? activeTab : undefined}
                    type="button"
                    role="tab"
                    aria-selected={tab === value}
                    aria-controls="admin-panel"
                    tabIndex={focusTab.value === value ? 0 : -1}
                    onClick={() => choose(value)}
                  >
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div role="status" className="admin-result-row">
          找不到匹配的后台分区
          <Button size="sm" variant="secondary" onClick={() => setSearch('')}>显示全部分区</Button>
        </div>
      )}
    </nav>
  );
}

export function AdminConsolePage({ section }: { section: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { notify } = useToast();

  const activeItem = ADMIN_ITEMS.find((item) => item.value === section) ?? ADMIN_ITEMS[0];
  const tab = activeItem.value;
  const selectTab = (next: string) => navigate({ page: 'admin', section: next }, { replace: true });
  const requests = useRef<Partial<Record<AdminTab, number>>>({});
  const [loads, setLoads] = useState<Partial<Record<AdminTab, LoadState>>>({});
  const [refreshVersion, setRefreshVersion] = useState(0);
  const loadState = loads[tab];
  const panelReady = SELF_LOADING_TABS.has(tab) || loadState?.ready;

  // State per tab
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [opsSystem, setOpsSystem] = useState<AdminOpsSystem | null>(null);
  const [metricsHours, setMetricsHours] = useState<number>(48);
  const [series, setSeries] = useState<AdminMetricsSeriesPoint[]>([]);
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const closeUser = useCallback(() => setInspectUserId(null), []);
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [userPlanFilter, setUserPlanFilter] = useState<string>('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [projectOnlyEmpty, setProjectOnlyEmpty] = useState(false);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<{ id: string; title: string; ownerUsername?: string } | null>(null);
  const [auditCatFilter, setAuditCatFilter] = useState<keyof typeof AUDIT_FILTERS>('all');
  const [inspectAudit, setInspectAudit] = useState<AuditLogEntry | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedUserSearch(userSearch.trim()), 220);
    return () => window.clearTimeout(t);
  }, [userSearch]);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [cuName, setCuName] = useState('');
  const [cuDisplay, setCuDisplay] = useState('');
  const [cuPass, setCuPass] = useState('');
  const [cuRole, setCuRole] = useState<'user' | 'admin'>('user');

  const [resetPwUser, setResetPwUser] = useState<User | null>(null);
  const [resetPwVal, setResetPwVal] = useState('');
  const [creditUser, setCreditUser] = useState<User | null>(null);
  const [creditDelta, setCreditDelta] = useState(500);
  const [creditPlan, setCreditPlan] = useState('pro');
  const [creditReason, setCreditReason] = useState('管理员发放公测积分');
  const [deleteUserTarget, setDeleteUserTarget] = useState<User | null>(null);

  const [codes, setCodes] = useState<BillingCodes>({ redemptionCodes: [], inviteCodes: [] });
  const [codeSearch, setCodeSearch] = useState('');
  const [codeFilter, setCodeFilter] = useState('all');
  const [rcCount, setRcCount] = useState(3);
  const [rcCredits, setRcCredits] = useState(1000);
  const [rcPlan, setRcPlan] = useState<string>('pro');
  const [rcMaxUses, setRcMaxUses] = useState(1);
  const [rcDays, setRcDays] = useState(30);
  const [rcNote, setRcNote] = useState('公测体验包');
  const [invCount, setInvCount] = useState(5);
  const [invBonus, setInvBonus] = useState(500);
  const [invMaxUses, setInvMaxUses] = useState(1);
  const [invNote, setInvNote] = useState('公测邀请');

  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [modelDefaults, setModelDefaults] = useState<ProjectModelSelection>({});
  const [pendingKickSession, setPendingKickSession] = useState<SessionItem | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'answered' | 'resolved'>('all');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [mobileTicketDetail, setMobileTicketDetail] = useState(false);
  const [ticketDetail, setTicketDetail] = useState<{ ticket: SupportTicket; messages: TicketMessage[] } | null>(null);
  const [ticketError, setTicketError] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [allProjects, setAllProjects] = useState<AdminProject[]>([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  const ticketQuery = ticketSearch.trim().toLowerCase();
  const visibleTickets = tickets.filter((ticket) => {
    if (ticketFilter === 'open' && ticket.status !== 'open' && ticket.status !== 'in_progress') return false;
    if (ticketFilter === 'answered' && ticket.status !== 'answered') return false;
    if (ticketFilter === 'resolved' && ticket.status !== 'resolved' && ticket.status !== 'closed') return false;
    return [ticket.subject, ticket.username, ticket.displayName, ADMIN_TICKET_CAT[ticket.category], ticket.id]
      .join(' ').toLowerCase().includes(ticketQuery);
  });
  const activeTicket = visibleTickets.find((ticket) => ticket.id === selectedTicketId) ?? visibleTickets[0];
  const activeTicketId = activeTicket?.id;
  const adminReplyText = activeTicketId ? replyDrafts[activeTicketId] || '' : '';
  const setAdminReplyText = (text: string) => {
    if (activeTicketId) setReplyDrafts((previous) => ({ ...previous, [activeTicketId]: text }));
  };

  const loadTab = useCallback(async (target: AdminTab) => {
    if (SELF_LOADING_TABS.has(target)) return;
    const requestId = (requests.current[target] ?? 0) + 1;
    requests.current[target] = requestId;
    const isLatest = () => requests.current[target] === requestId;
    setLoads((prev) => ({ ...prev, [target]: { ready: !!prev[target]?.ready, loading: true } }));
    try {
      if (target === 'overview') {
        const [ov, met, sys] = await Promise.all([
          api.adminOverview(),
          api.adminMetrics(metricsHours),
          api.adminOpsSystem().catch(() => null),
        ]);
        if (!isLatest()) return;
        setOverview(ov);
        setSeries(met.series || []);
        setOpsSystem(sys);
      } else if (target === 'users') {
        const res = await api.adminListUsers(debouncedUserSearch);
        if (!isLatest()) return;
        setUsers(res.users || []);
      } else if (target === 'codes') {
        const res = await api.adminListBillingCodes();
        if (!isLatest()) return;
        setCodes(res);
      } else if (target === 'models') {
        const [res, defaults] = await Promise.all([api.listProviders(), api.getModelDefaults()]);
        if (!isLatest()) return;
        setProviders(res.providers || []);
        setModelDefaults(defaults || {});
      } else if (target === 'tickets') {
        const res = await api.adminListTickets();
        if (!isLatest()) return;
        setTickets(res.tickets || []);
      } else if (target === 'sessions') {
        const res = await api.adminListSessions();
        if (!isLatest()) return;
        setSessions(res.sessions || []);
      } else if (target === 'projects') {
        const res = await api.adminListProjects();
        if (!isLatest()) return;
        setAllProjects(res.projects || []);
      } else if (target === 'audit') {
        const res = await api.adminAuditLogs(200);
        if (!isLatest()) return;
        setAuditLogs(res.logs || []);
      }
      setLoads((prev) => ({ ...prev, [target]: { ready: true, loading: false } }));
    } catch (err) {
      if (!isLatest()) return;
      const error = (err as Error).message || '数据加载失败';
      setLoads((prev) => ({ ...prev, [target]: { ready: !!prev[target]?.ready, loading: false, error } }));
    }
  }, [debouncedUserSearch, metricsHours]);

  useEffect(() => {
    if (user?.role === 'admin') loadTab(tab);
  }, [user?.role, tab, loadTab]);

  // Load full ticket thread whenever admin selects a ticket in the 2-column Ticket Workbench
  useEffect(() => {
    setTicketDetail(null);
    setTicketError('');
    if (tab !== 'tickets' || !activeTicketId) return;
    let alive = true;
    api
      .getTicketDetail(activeTicketId)
      .then((res) => {
        if (alive) setTicketDetail(res);
      })
      .catch((err) => {
        if (alive) setTicketError(err.message || '工单详情读取失败');
      });
    return () => {
      alive = false;
    };
  }, [tab, activeTicketId, tickets]);

  if (user?.role !== 'admin') {
    return (
      <div className="ms-page">
        <EmptyState
          icon={<Shield size={34} />}
          title="仅管理员可访问企业运营后台"
          description="当前账号不具备管理员权限，如需调整权限请联系站点管理员。"
          action={<Button variant="primary" onClick={() => navigate({ page: 'home' })}>返回首页</Button>}
        />
      </div>
    );
  }

  const userQueryPending = userSearch.trim() !== debouncedUserSearch || Boolean(loadState?.loading || loadState?.error);
  const visibleUsers = users.filter((entry) =>
    (userRoleFilter === 'all' || entry.role === userRoleFilter) &&
    (userPlanFilter === 'all' || entry.planId === userPlanFilter) &&
    (userStatusFilter === 'all' || entry.status === userStatusFilter),
  );
  const selectedIds = new Set(selectedUserIds);
  const checkedUsers = visibleUsers.filter((entry) => selectedIds.has(entry.id)).map((entry) => entry.id);
  const projectQuery = projectSearch.trim().toLowerCase();
  const visibleProjects = allProjects.filter((project) => {
    if (projectOnlyEmpty && (project.messageCount || project.taskCount || project.assetCount)) return false;
    return [project.title, project.ownerUsername, project.ownerDisplayName, project.category, project.id]
      .join(' ').toLowerCase().includes(projectQuery);
  });
  const auditQuery = auditSearch.trim().toLowerCase();
  const visibleLogs = auditLogs.filter((log) =>
    AUDIT_FILTERS[auditCatFilter].pattern.test(log.action) &&
    [log.actorName, log.action, log.target, log.detail, log.ip].join(' ').toLowerCase().includes(auditQuery),
  );
  const codeQuery = codeSearch.trim().toLowerCase();
  const matchesCode = (code: BillingCodes['inviteCodes'][number] | BillingCodes['redemptionCodes'][number]) =>
    (codeFilter === 'all' || codeStatus(code) === codeFilter) &&
    [code.code, code.note].join(' ').toLowerCase().includes(codeQuery);
  const redemptionCodes = codes.redemptionCodes.filter(matchesCode);
  const inviteCodes = codes.inviteCodes.filter(matchesCode);

  return (
    <div className="ms-page admin-console">
      <AdminNavigation tab={tab} onSelect={selectTab} />
      <section id="admin-panel" className="admin-panel" role="tabpanel" aria-labelledby="admin-section-title" aria-busy={loadState?.loading}>
        <header className="admin-section-head">
          <h2 key={tab} id="admin-section-title"><activeItem.icon size={19} />{activeItem.label}</h2>
          <Button
            size="sm"
            variant="secondary"
            disabled={loadState?.loading}
            onClick={() => {
              setRefreshVersion((value) => value + 1);
              if (!SELF_LOADING_TABS.has(tab)) void loadTab(tab);
            }}
          >
            <RefreshCw key={refreshVersion} className="admin-refresh" size={14} /> {loadState?.loading ? '正在刷新' : '刷新数据'}
          </Button>
        </header>
        {loadState?.error && (
          <div role="alert" className="admin-load-error">
            {activeItem.label}加载失败，{loadState.error}
            {loadState.ready && '。下方显示上次读取的数据。'}
          </div>
        )}
        {!panelReady && !loadState?.error && <CardGridSkeleton count={4} />}
        {panelReady && (
          <Suspense fallback={<CardGridSkeleton count={4} />}>
            {tab === 'overview' && overview && (
              <>
                <AdminOverviewPanel
                  overview={overview}
                  system={opsSystem}
                  series={series}
                  hours={metricsHours}
                  refreshVersion={refreshVersion}
                  onChangeHours={setMetricsHours}
                  onJumpTab={selectTab}
                  onReload={() => loadTab('overview')}
                >
                  <div className="admin-showcase">
                    <ShowcaseStats refreshVersion={refreshVersion} />
                    <TemplateReviews refreshVersion={refreshVersion} />
                  </div>
                </AdminOverviewPanel>
              </>
            )}
            {tab === 'tasks' && <AdminTasksPanel refreshVersion={refreshVersion} />}
            {tab === 'finance' && <AdminFinancePanel refreshVersion={refreshVersion} onInspectUser={setInspectUserId} />}
            {tab === 'plans' && <AdminPlansPanel refreshVersion={refreshVersion} />}
            {tab === 'content' && <AdminContentPanel refreshVersion={refreshVersion} />}
            {tab === 'maintenance' && <AdminMaintenancePanel refreshVersion={refreshVersion} />}

      {/* 2. USERS */}
      {tab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="admin-filters admin-users-filters" onChange={() => setSelectedUserIds([])}>
              <input className="ms-input" type="search" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="搜索用户名、昵称或邮箱" aria-label="搜索用户" />
              <select className="ms-select" style={{ width: 'auto' }} aria-label="按角色筛选" value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value as 'all' | 'admin' | 'user')}>
                <option value="all">全部角色</option>
                <option value="admin">仅管理员</option>
                <option value="user">仅普通成员</option>
              </select>
              <select className="ms-select" style={{ width: 'auto' }} aria-label="按订阅方案筛选" value={userPlanFilter} onChange={(e) => setUserPlanFilter(e.target.value)}>
                <option value="all">全部方案</option>
                <option value="free">探索版</option>
                <option value="pro">专业创作者</option>
                <option value="studio">工作室版</option>
                <option value="enterprise">企业定制</option>
              </select>
              <select className="ms-select" aria-label="按账号状态筛选" value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)}>
                <option value="all">全部状态</option>
                <option value="active">已启用</option>
                <option value="disabled">已停用</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="secondary"
                disabled={userQueryPending || !visibleUsers.length}
                onClick={() => {
                  const header = ['username', 'displayName', 'email', 'role', 'status', 'planId', 'creditBalance', 'projectCount', 'lastLoginAt'];
                  const rows = visibleUsers.map((u) =>
                    [u.username, u.displayName, u.email || '', u.role, u.status, u.planId, u.creditBalance ?? 0, u.projectCount ?? 0, u.lastLoginAt || '']
                      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                      .join(','),
                  );
                  const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `gdai-users-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  notify({ tone: 'success', title: `已导出 ${visibleUsers.length} 条用户档案 CSV` });
                }}
              >
                <Download size={14} /> 导出 CSV
              </Button>
              <Button variant="primary" onClick={() => setCreateUserOpen(true)}>
                <Plus size={15} /> 创建新账号
              </Button>
            </div>
          </div>

          <div className="admin-result-row">
            <label className="admin-select-all">
              <input
                type="checkbox"
                aria-label="全选当前用户列表"
                disabled={userQueryPending || !visibleUsers.length}
                checked={visibleUsers.length > 0 && checkedUsers.length === visibleUsers.length}
                ref={(input) => {
                  if (input) input.indeterminate = checkedUsers.length > 0 && checkedUsers.length < visibleUsers.length;
                }}
                onChange={(e) => setSelectedUserIds(e.target.checked ? visibleUsers.map((u) => u.id) : [])}
              />
              全选当前结果
            </label>
            <span role="status"><span className="admin-match" key={userQueryPending ? 'pending' : visibleUsers.length}>{userQueryPending && !loadState?.error ? '查询中…' : `共 ${visibleUsers.length} 名用户`}</span></span>
          </div>
          {checkedUsers.length > 0 && !userQueryPending && (
            <div className="ms-card" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: 'var(--brand-soft)', borderColor: 'var(--brand)' }}>
              <strong className="admin-match" key={checkedUsers.length} style={{ fontSize: '0.88rem' }}>已勾选 {checkedUsers.length} 名用户</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const res = await api.adminOpsBatchCredits({
                      cohort: 'selected',
                      userIds: checkedUsers,
                      delta: 500,
                      reason: '管理员批量发放 500 积分激励',
                      notify: true,
                    });
                    notify({ tone: 'success', title: `已为 ${res.affected} 名勾选用户发放 +500 积分` });
                    setSelectedUserIds([]);
                    await loadTab('users');
                  }}
                >
                  <Coins size={13} /> 批量发 +500 积分
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const res = await api.adminOpsBatchUsersAction({ action: 'enable', userIds: checkedUsers });
                    notify({ tone: 'success', title: `已批量启用 ${res.affected} 个账号` });
                    setSelectedUserIds([]);
                    await loadTab('users');
                  }}
                >
                  批量启用
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    const res = await api.adminOpsBatchUsersAction({ action: 'disable', userIds: checkedUsers });
                    notify({ tone: 'success', title: `已批量停用 ${res.affected} 个账号（已跳过当前管理员）` });
                    setSelectedUserIds([]);
                    await loadTab('users');
                  }}
                >
                  批量停用
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedUserIds([])}>取消选择</Button>
              </div>
            </div>
          )}

          <div className="ms-table-wrap" role="region" aria-label="成员管理列表">
            <table className="ms-table ms-table-responsive ms-admin-table">
              <thead>
                <tr>
                  <th scope="col">选择</th>
                  <th scope="col">用户</th>
                  <th scope="col">角色 / 状态</th>
                  <th scope="col">方案 / 积分</th>
                  <th scope="col">项目 / 会话</th>
                  <th scope="col">最近登录</th>
                  <th scope="col">管理操作</th>
                </tr>
              </thead>
              <tbody>
                {!visibleUsers.length && <tr><td colSpan={7} className="admin-empty-row">没有符合条件的用户</td></tr>}
                {visibleUsers.map((u) => {
                  const isSelf = u.id === user.id;
                  const checked = selectedIds.has(u.id);
                  return (
                    <tr key={u.id} className="ms-content-auto">
                      <td data-label="选择">
                        <input
                          type="checkbox"
                          aria-label={`选择用户 ${u.username}`}
                          disabled={userQueryPending}
                          checked={checked}
                          onChange={(e) =>
                            setSelectedUserIds((prev) =>
                              e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id),
                            )
                          }
                        />
                      </td>
                      <td data-label="用户">
                        <div>
                        <button type="button" className="ms-link-btn" onClick={() => setInspectUserId(u.id)}>
                          <strong>{u.displayName}</strong>
                        </button>
                        <div className="ms-hint">@{u.username} {u.email ? `· ${u.email}` : ''}</div>
                        </div>
                      </td>
                      <td data-label="角色 / 状态">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Badge tone={u.role === 'admin' ? 'bronze' : 'neutral'}>{u.role === 'admin' ? '管理员' : '成员'}</Badge>
                          {u.status !== 'active' && <Badge tone="danger">已停用</Badge>}
                        </div>
                      </td>
                      <td data-label="方案 / 积分">
                        <span className="ms-tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Badge tone="brand">{PLAN_LABELS[u.planId] || u.planId}</Badge> · <strong>{(u.creditBalance ?? 0).toLocaleString()}</strong>
                        </span>
                      </td>
                      <td data-label="项目 / 会话" className="ms-tabular">{u.projectCount ?? 0} 项目 · {u.activeSessions ?? 0} 在线</td>
                      <td data-label="最近登录" className="ms-tabular">{formatShortDateTime(u.lastLoginAt)}</td>
                      <td data-label="管理操作" data-actions="true">
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <Button size="sm" variant="secondary" onClick={() => setInspectUserId(u.id)}>
                            <Eye size={13} /> 档案
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => { setCreditUser(u); setCreditPlan(u.planId || 'free'); }}>
                            <Coins size={13} /> 积分/方案
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => { setResetPwUser(u); setResetPwVal(''); }}>
                            <KeyRound size={13} /> 改密
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isSelf}
                            title={isSelf ? '不能调整自己的角色' : undefined}
                            onClick={async () => {
                              const nextRole = u.role === 'admin' ? 'user' : 'admin';
                              await api.adminUpdateUser(u.id, { role: nextRole });
                              notify({ tone: 'success', title: `已将 @${u.username} 调整为${nextRole === 'admin' ? '管理员' : '普通成员'}` });
                              loadTab('users');
                            }}
                          >
                            {u.role === 'admin' ? '降为成员' : '设为管理'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isSelf}
                            title={isSelf ? '不能停用当前登录的管理员自己' : undefined}
                            onClick={async () => {
                              await api.adminUpdateUser(u.id, { status: u.status === 'active' ? 'disabled' : 'active' });
                              loadTab('users');
                            }}
                          >
                            {u.status === 'active' ? '停用' : '启用'}
                          </Button>
                          {!isSelf && (
                            <Button size="sm" variant="danger" onClick={() => setDeleteUserTarget(u)}>
                              删除
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. CODES (Custom Batch Generator + Revoke/Enable Toggles) */}
      {tab === 'codes' && (
        <>
        <div className="admin-filters">
          <input
            className="ms-input"
            type="search"
            value={codeSearch}
            onChange={(event) => setCodeSearch(event.target.value)}
            aria-label="搜索兑换码或邀请码"
            placeholder="搜索兑换码、邀请码或备注"
          />
          <select className="ms-select" aria-label="按使用状态筛选" value={codeFilter} onChange={(event) => setCodeFilter(event.target.value)}>
            <option value="all">全部状态</option>
            {['可用', '已用完', '已过期', '已停用'].map((option) => <option key={option}>{option}</option>)}
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 16 }}>
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>积分 / 套餐兑换码 ({redemptionCodes.length})</h2>
            <form
              className="ms-card"
              style={{ padding: 12, background: 'var(--bg-subtle)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, alignItems: 'end' }}
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api.adminCreateRedemptionCode({
                  count: rcCount,
                  credits: rcCredits,
                  planId: rcPlan || null,
                  maxUses: rcMaxUses,
                  expiresInDays: rcDays || undefined,
                  note: rcNote,
                });
                notify({ tone: 'success', title: `已生成 ${res.created.length} 枚自定义兑换码` });
                loadTab('codes');
              }}
            >
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-cnt">数量</label>
                <input id="rc-cnt" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={1} max={50} value={rcCount} onChange={(e) => setRcCount(Number(e.target.value) || 1)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-cred">积分面额</label>
                <input id="rc-cred" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={0} step={100} value={rcCredits} onChange={(e) => setRcCredits(Number(e.target.value) || 0)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-plan">附加升级方案</label>
                <select id="rc-plan" className="ms-select" style={{ minBlockSize: 34 }} value={rcPlan} onChange={(e) => setRcPlan(e.target.value)}>
                  <option value="">仅发放积分</option>
                  <option value="pro">升级专业版</option>
                  <option value="studio">升级工作室版</option>
                  <option value="enterprise">升级企业版</option>
                </select>
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-uses">可用次数</label>
                <input id="rc-uses" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={1} max={1000} value={rcMaxUses} onChange={(e) => setRcMaxUses(Number(e.target.value) || 1)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-days">有效天数</label>
                <input id="rc-days" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={0} max={365} value={rcDays} onChange={(e) => setRcDays(Number(e.target.value) || 0)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="rc-note">备注</label>
                <input id="rc-note" className="ms-input" style={{ minBlockSize: 34 }} value={rcNote} onChange={(e) => setRcNote(e.target.value)} />
              </div>
              <Button type="submit" size="sm" variant="primary" style={{ gridColumn: '1 / -1' }}>
                <Plus size={14} /> 生成自定义兑换码
              </Button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
              {!redemptionCodes.length && <span className="ms-hint" role="status">{codes.redemptionCodes.length ? '没有匹配的兑换码' : '暂无兑换码'}</span>}
              {redemptionCodes.map((c) => (
                <div key={c.code} className="admin-code-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>{c.code}</strong>
                      <Badge tone={codeStatus(c) === '可用' ? 'success' : 'neutral'}>{codeStatus(c)}</Badge>
                      {c.note && <Badge>{c.note}</Badge>}
                    </div>
                    <div className="ms-hint">
                      +{c.credits} 积分 {c.planId ? `· 升 ${PLAN_LABELS[c.planId] || c.planId}` : ''} · 已领 {c.usedCount}/{c.maxUses}
                      {c.expiresAt && ` · ${formatShortDateTime(c.expiresAt)} 到期`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const ok = await copyText(c.code);
                        notify(ok ? { tone: 'success', title: '已复制兑换码' } : { tone: 'warning', title: '复制失败，请手动选中复制' });
                      }}
                    >
                      复制
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await api.adminToggleRedemptionCode(c.code, { disabled: !c.disabled });
                        notify({ tone: 'info', title: c.disabled ? '已恢复该兑换码' : '已作废该兑换码' });
                        loadTab('codes');
                      }}
                    >
                      <Ban size={13} /> {c.disabled ? '启用' : '作废'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>注册邀请码 ({inviteCodes.length})</h2>
            <form
              className="ms-card"
              style={{ padding: 12, background: 'var(--bg-subtle)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, alignItems: 'end' }}
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api.adminCreateInviteCode({
                  count: invCount,
                  maxUses: invMaxUses,
                  bonusCredits: invBonus,
                  note: invNote,
                });
                notify({ tone: 'success', title: `已生成 ${res.created.length} 枚注册邀请码` });
                loadTab('codes');
              }}
            >
              <div className="ms-field">
                <label className="ms-hint" htmlFor="inv-cnt">数量</label>
                <input id="inv-cnt" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={1} max={50} value={invCount} onChange={(e) => setInvCount(Number(e.target.value) || 1)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="inv-bon">附赠积分</label>
                <input id="inv-bon" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={0} step={100} value={invBonus} onChange={(e) => setInvBonus(Number(e.target.value) || 0)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="inv-uses">可用人数</label>
                <input id="inv-uses" className="ms-input" style={{ minBlockSize: 34 }} type="number" min={1} max={1000} value={invMaxUses} onChange={(e) => setInvMaxUses(Number(e.target.value) || 1)} />
              </div>
              <div className="ms-field">
                <label className="ms-hint" htmlFor="inv-note">渠道备注</label>
                <input id="inv-note" className="ms-input" style={{ minBlockSize: 34 }} value={invNote} onChange={(e) => setInvNote(e.target.value)} />
              </div>
              <Button type="submit" size="sm" variant="primary" style={{ gridColumn: '1 / -1' }}>
                <Plus size={14} /> 生成注册邀请码
              </Button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
              {!inviteCodes.length && <span className="ms-hint" role="status">{codes.inviteCodes.length ? '没有匹配的邀请码' : '暂无邀请码'}</span>}
              {inviteCodes.map((c) => (
                <div key={c.code} className="admin-code-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>{c.code}</strong>
                      <Badge tone={codeStatus(c) === '可用' ? 'success' : 'neutral'}>{codeStatus(c)}</Badge>
                      {c.note && <Badge>{c.note}</Badge>}
                    </div>
                    <div className="ms-hint">
                      附赠 +{c.bonusCredits} 积分 · 已用 {c.usedCount}/{c.maxUses}
                      {c.expiresAt && ` · ${formatShortDateTime(c.expiresAt)} 到期`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const ok = await copyText(c.code);
                        notify(ok ? { tone: 'success', title: '已复制邀请码' } : { tone: 'warning', title: '复制失败，请手动选中复制' });
                      }}
                    >
                      复制
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await api.adminToggleInviteCode(c.code, { disabled: !c.disabled });
                        notify({ tone: 'info', title: c.disabled ? '已恢复该邀请码' : '已停用该邀请码' });
                        loadTab('codes');
                      }}
                    >
                      <Ban size={13} /> {c.disabled ? '启用' : '停用'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </>
      )}

      {/* 4. MODELS CENTER — 2 Panels: Upstream Relays & Web Studio Routing */}
      {tab === 'models' && (
        <Suspense fallback={<CardGridSkeleton count={4} />}>
          <AdminModelsPanel
            providers={providers}
            modelDefaults={modelDefaults}
            onReload={() => loadTab('models')}
          />
        </Suspense>
      )}

      {/* 5. TICKETS — Full 2-Column Workbench (Read full body + thread + custom reply + templates!) */}
      {tab === 'tickets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="admin-filters">
          <SegmentedTabs
            ariaLabel="按状态筛选工单"
            value={ticketFilter}
            onChange={(filter) => {
              setTicketFilter(filter);
              setMobileTicketDetail(false);
            }}
            options={[
              { value: 'all', label: '全部工单', count: tickets.length },
              { value: 'open', label: '待处理', count: tickets.filter((x) => x.status === 'open' || x.status === 'in_progress').length },
              { value: 'answered', label: '已回复', count: tickets.filter((x) => x.status === 'answered').length },
              { value: 'resolved', label: '已解决', count: tickets.filter((x) => x.status === 'resolved' || x.status === 'closed').length },
            ]}
          />
          <input
            className="ms-input"
            type="search"
            value={ticketSearch}
            onChange={(event) => {
              setTicketSearch(event.target.value);
              setMobileTicketDetail(false);
            }}
            aria-label="搜索工单"
            placeholder="搜索工单主题、用户或分类"
          />
          </div>
          {tickets.length === 0 ? (
            <EmptyState title="暂无待处理工单" description="所有用户反馈的工单会在此按优先级排队处理。" />
          ) : !visibleTickets.length ? (
            <div role="status" className="admin-result-row">
              没有符合条件的工单
              <Button size="sm" variant="secondary" onClick={() => {
                setTicketFilter('all');
                setTicketSearch('');
                setMobileTicketDetail(false);
              }}>清除筛选</Button>
            </div>
          ) : (
            <div className={`ms-master-detail ${mobileTicketDetail ? 'has-selection' : ''}`}>
              {/* Left Ticket Queue */}
              <div className="ms-card ms-master-pane" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 620, overflowY: 'auto' }}>
                {visibleTickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={activeTicketId === t.id}
                      className="ms-card ms-card-interactive"
                      style={{
                        padding: 12,
                        textAlign: 'left',
                        borderColor: t.id === activeTicketId ? 'var(--brand)' : 'var(--border-hairline)',
                        background: t.id === activeTicketId ? 'var(--brand-soft)' : 'var(--bg-surface)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                      onClick={() => {
                        setSelectedTicketId(t.id);
                        setMobileTicketDetail(true);
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <Badge tone={t.status === 'open' ? 'warning' : t.status === 'resolved' ? 'success' : 'brand'}>
                            {ADMIN_TICKET_STATUS[t.status] || t.status}
                          </Badge>
                          <Badge>{ADMIN_TICKET_CAT[t.category] || t.category}</Badge>
                        </div>
                        <span className="ms-hint" style={{ fontSize: '0.74rem' }}>{formatShortDateTime(t.updatedAt)}</span>
                      </div>
                      <strong style={{ fontSize: '0.92rem' }}>{t.subject}</strong>
                      <div className="ms-hint" style={{ fontSize: '0.76rem' }}>
                        @{t.username || '用户'} · {t.messageCount || 1} 条对话
                      </div>
                    </button>
                  ))}
              </div>

              {/* Right Ticket Detail & Custom Reply Composer */}
              <div className="ms-card ms-card-pad ms-detail-pane" style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 420 }}>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ms-master-detail-back"
                      onClick={() => setMobileTicketDetail(false)}
                    >
                      <ArrowLeft size={14} /> 返回工单队列
                    </Button>
                {ticketDetail && ticketDetail.ticket.id === activeTicketId ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, borderBottom: '1px solid var(--border-hairline)', paddingBottom: 12 }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                          <Badge tone={ticketDetail.ticket.status === 'resolved' ? 'success' : 'warning'}>
                            {ADMIN_TICKET_STATUS[ticketDetail.ticket.status] || ticketDetail.ticket.status}
                          </Badge>
                          <Badge>{ADMIN_TICKET_CAT[ticketDetail.ticket.category] || ticketDetail.ticket.category}</Badge>
                          <span className="ms-hint">提交时间：{formatShortDateTime(ticketDetail.ticket.createdAt)}</span>
                        </div>
                        <h2 className="admin-ticket-subject" key={ticketDetail.ticket.id} style={{ margin: 0, fontSize: '1.08rem' }}>{ticketDetail.ticket.subject}</h2>
                      </div>
                      <Button
                        size="sm"
                        variant={ticketDetail.ticket.status === 'resolved' ? 'secondary' : 'primary'}
                        onClick={async () => {
                          const nextSt = ticketDetail.ticket.status === 'resolved' ? 'open' : 'resolved';
                          await api.adminUpdateTicket(ticketDetail.ticket.id, { status: nextSt });
                          notify({ tone: 'success', title: nextSt === 'resolved' ? '工单已标记解决' : '工单已重新打开' });
                          setMobileTicketDetail(false);
                          await loadTab('tickets');
                        }}
                      >
                        <CheckCircle2 size={14} /> {ticketDetail.ticket.status === 'resolved' ? '重新打开' : '标记已解决'}
                      </Button>
                    </div>

                    {ticketDetail.ticket.diagnostics && Object.keys(ticketDetail.ticket.diagnostics).length > 0 && (
                      <details style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>查看脱敏环境诊断信息</summary>
                        <pre style={{ margin: '6px 0 0', padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', overflow: 'auto', fontSize: '0.72rem' }}>
                          {JSON.stringify(ticketDetail.ticket.diagnostics, null, 2)}
                        </pre>
                      </details>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 300, overflowY: 'auto' }}>
                      {ticketDetail.messages.map((m) => (
                        <div
                          key={m.id}
                          className="ms-card"
                          style={{
                            padding: 12,
                            background: m.authorRole === 'admin' ? 'var(--brand-soft)' : 'var(--bg-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
                            <strong>{m.authorName} {m.authorRole === 'admin' ? '(官方回复)' : '(用户)'}</strong>
                            <span>{formatShortDateTime(m.createdAt)}</span>
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.88rem', lineHeight: 1.6 }}>{m.body}</div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!adminReplyText.trim() || sendingAdminReply) return;
                        setSendingAdminReply(true);
                        try {
                          await api.replyTicket(ticketDetail.ticket.id, adminReplyText.trim());
                          setAdminReplyText('');
                          notify({ tone: 'success', title: '定制回复已发送并推送通知给用户' });
                          loadTab('tickets');
                        } catch (err) {
                          notify({ tone: 'error', title: (err as Error).message });
                        } finally {
                          setSendingAdminReply(false);
                        }
                      }}
                      style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--border-hairline)', paddingTop: 12 }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <span className="ms-hint" style={{ fontSize: '0.74rem' }}>快捷填充模板：</span>
                        {REPLY_TEMPLATES.map((tpl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className="ms-chip"
                            onClick={() => setAdminReplyText(tpl)}
                          >
                            模板 {idx + 1}
                          </button>
                        ))}
                      </div>
                      <textarea
                        className="ms-textarea"
                        rows={3}
                        value={adminReplyText}
                        disabled={sendingAdminReply}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        placeholder="阅读上方完整工单正文后，输入针对性回复内容…"
                        aria-label="管理员自定义工单回复"
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button type="submit" variant="primary" disabled={!adminReplyText.trim() || sendingAdminReply}>
                          <Send size={14} /> {sendingAdminReply ? '发送中…' : '发送定制回复'}
                        </Button>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="ms-hint" role="status" style={{ margin: 'auto', textAlign: 'center' }}>
                    {ticketError || '正在读取工单…'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. SESSIONS (Grouped by User Account + Flat Toggle + Pagination) */}
      {tab === 'sessions' && (
        <Suspense fallback={<CardGridSkeleton count={4} />}>
          <AdminSessionsPanel
            sessions={sessions}
            onReload={() => loadTab('sessions')}
            onKickSession={(s) => setPendingKickSession(s)}
            onInspectUser={(uid) => setInspectUserId(uid)}
          />
        </Suspense>
      )}

      {/* 7. ALL PROJECTS */}
      {tab === 'projects' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <input
              className="ms-input"
              type="search"
              style={{ maxWidth: 360 }}
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
              placeholder="按项目名称、归属用户或分类筛选…"
              aria-label="筛选全站项目"
            />
            <Switch label="仅看零内容空项目" checked={projectOnlyEmpty} onCheckedChange={setProjectOnlyEmpty} />
            <span role="status" className="ms-hint"><span className="admin-match" key={visibleProjects.length}>{visibleProjects.length} / {allProjects.length} 个项目</span></span>
          </div>
        <div className="ms-table-wrap" role="region" aria-label="全站项目列表">
          <table className="ms-table ms-table-responsive">
            <thead>
              <tr>
                <th scope="col">项目名称</th>
                <th scope="col">归属用户</th>
                <th scope="col">分类</th>
                <th scope="col">对话 / 任务 / 作品</th>
                <th scope="col">最近更新</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {!visibleProjects.length && <tr><td colSpan={6} className="admin-empty-row">{allProjects.length ? '没有符合条件的项目' : '暂无项目'}</td></tr>}
              {visibleProjects.map((p) => (
                <tr key={p.id}>
                  <td data-label="项目名称"><strong>{p.title}</strong></td>
                  <td data-label="归属用户">{p.ownerUsername ? `@${p.ownerUsername}` : p.ownerDisplayName || '—'}</td>
                  <td data-label="分类"><Badge>{p.category || '默认分类'}</Badge></td>
                  <td data-label="对话 / 任务 / 作品" className="ms-tabular">{p.messageCount} / {p.taskCount} / {p.assetCount}</td>
                  <td data-label="最近更新" className="ms-tabular">{formatShortDateTime(p.updatedAt)}</td>
                  <td data-label="操作">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId: p.id, studio: 'chat' })}>
                        查看
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => setDeleteProjectTarget(p)}>
                        <Trash2 size={12} /> 删除
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {/* 8. AUDIT LOGS */}
      {tab === 'audit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div className="ms-admin-chip-row" role="group" aria-label="按审计分类筛选">
              {(Object.keys(AUDIT_FILTERS) as Array<keyof typeof AUDIT_FILTERS>).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={auditCatFilter === id}
                  className={`ms-admin-chip ${auditCatFilter === id ? 'is-active' : ''}`}
                  onClick={() => setAuditCatFilter(id)}
                >
                  {AUDIT_FILTERS[id].label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="ms-input"
                type="search"
                style={{ width: 240 }}
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="筛选操作者、动作、目标或 IP…"
                aria-label="筛选审计日志"
              />
              <a className="ms-btn ms-btn-secondary ms-btn-sm" href="/api/admin/audit/export?format=csv">
                <Download size={14} /> 导出全部 CSV
              </a>
              <a className="ms-btn ms-btn-secondary ms-btn-sm" href="/api/admin/audit/export?format=json">
                <Download size={14} /> 导出全部 JSON
              </a>
            </div>
          </div>
          <span role="status" className="ms-hint">最近 {auditLogs.length} 条日志中匹配 <span className="admin-match" key={visibleLogs.length}>{visibleLogs.length}</span> 条</span>
          <div className="ms-table-wrap" role="region" aria-label="安全审计日志">
            <table className="ms-table ms-table-responsive">
              <thead>
                <tr>
                  <th scope="col">时间</th>
                  <th scope="col">操作者</th>
                  <th scope="col">动作</th>
                  <th scope="col">目标</th>
                  <th scope="col">详情</th>
                  <th scope="col">IP</th>
                </tr>
              </thead>
              <tbody>
                {!visibleLogs.length && <tr><td colSpan={6} className="admin-empty-row">{auditLogs.length ? '没有符合条件的日志' : '暂无审计日志'}</td></tr>}
                {visibleLogs.map((l) => (
                  <tr key={l.id} style={{ cursor: 'pointer' }} onClick={() => setInspectAudit(l)}>
                    <td data-label="时间" className="ms-tabular">{formatShortDateTime(l.createdAt)}</td>
                    <td data-label="操作者">@{l.actorName}</td>
                    <td data-label="动作"><Badge>{l.action}</Badge></td>
                    <td data-label="目标">{l.target}</td>
                    <td data-label="详情" style={{ maxWidth: 320 }}>
                      <button className="ms-link-btn admin-audit-detail" type="button" onClick={() => setInspectAudit(l)} aria-label={`查看审计详情 ${l.id}`}>
                        <Eye size={14} /><span>{l.detail || '查看详情'}</span>
                      </button>
                    </td>
                    <td data-label="IP" className="ms-tabular">{l.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

          </Suspense>
        )}
      </section>

      {/* 360° User Inspector Drawer */}
      {inspectUserId && (
        <Suspense fallback={null}>
          <AdminUserDetailSheet
            userId={inspectUserId}
            onClose={closeUser}
            onOpenCredits={(u) => {
              setCreditUser(u as unknown as User);
              setCreditPlan(u.planId || 'free');
            }}
            onOpenResetPw={(u) => {
              setResetPwUser(u as unknown as User);
              setResetPwVal('');
            }}
            onRefreshUsers={() => loadTab('users')}
          />
        </Suspense>
      )}

      {/* Audit Event Inspector Modal */}
      <Modal
        open={Boolean(inspectAudit)}
        onOpenChange={(v) => { if (!v) setInspectAudit(null); }}
        title={`审计事件 #${inspectAudit?.id ?? ''}`}
        description={inspectAudit ? `${inspectAudit.action} · ${formatShortDateTime(inspectAudit.createdAt)}` : undefined}
      >
        {inspectAudit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="ms-admin-kv-grid">
              <div><span className="ms-hint">操作账号</span><strong>@{inspectAudit.actorName}</strong></div>
              <div><span className="ms-hint">来源 IP</span><strong className="ms-tabular">{inspectAudit.ip || '—'}</strong></div>
              <div><span className="ms-hint">操作动作</span><strong>{inspectAudit.action}</strong></div>
              <div><span className="ms-hint">作用目标</span><strong>{inspectAudit.target || '—'}</strong></div>
            </div>
            <div className="ms-field">
              <span className="ms-label">完整审计详情</span>
              <pre style={{ margin: 0, padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', border: '1px solid var(--border-hairline)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.82rem' }}>
                {inspectAudit.detail || '（无附加参数）'}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      {/* Create User Modal */}
      <Modal open={createUserOpen} onOpenChange={setCreateUserOpen} title="创建新用户账号">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.adminCreateUser({ username: cuName, displayName: cuDisplay || undefined, password: cuPass, role: cuRole });
              setCreateUserOpen(false);
              setCuName('');
              setCuDisplay('');
              setCuPass('');
              notify({ tone: 'success', title: '新账号已创建并初始化配额空间' });
              loadTab('users');
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field"><label className="ms-label" htmlFor="cu-u">用户名</label><input id="cu-u" className="ms-input" required minLength={3} value={cuName} onChange={(e) => setCuName(e.target.value)} /></div>
          <div className="ms-field"><label className="ms-label" htmlFor="cu-n">昵称</label><input id="cu-n" className="ms-input" value={cuDisplay} onChange={(e) => setCuDisplay(e.target.value)} /></div>
          <div className="ms-field"><label className="ms-label" htmlFor="cu-p">初始密码</label><input id="cu-p" className="ms-input" type="password" required minLength={6} value={cuPass} onChange={(e) => setCuPass(e.target.value)} /></div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="cu-r">角色</label>
            <select id="cu-r" className="ms-select" value={cuRole} onChange={(e) => setCuRole(e.target.value as 'user' | 'admin')}>
              <option value="user">普通成员</option>
              <option value="admin">管理员</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setCreateUserOpen(false)}>取消</Button>
            <Button type="submit" variant="primary">创建账号</Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Radix Modal (Replaces native window.prompt!) */}
      <Modal open={Boolean(resetPwUser)} onOpenChange={(v) => !v && setResetPwUser(null)} title={`重置「${resetPwUser?.username}」登录密码`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resetPwUser) return;
            try {
              await api.adminResetPassword(resetPwUser.id, resetPwVal);
              setResetPwUser(null);
              notify({ tone: 'success', title: '密码已重置，旧会话全部失效' });
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="rp-val">新密码（至少 6 位）</label>
            <input id="rp-val" className="ms-input" type="password" required minLength={6} value={resetPwVal} onChange={(e) => setResetPwVal(e.target.value)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setResetPwUser(null)}>取消</Button>
            <Button type="submit" variant="primary">确认重置</Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Credits & Plan Modal */}
      <Modal open={Boolean(creditUser)} onOpenChange={(v) => !v && setCreditUser(null)} title={`调整「${creditUser?.username}」积分与订阅方案`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!creditUser) return;
            try {
              await api.adminAdjustCredits(creditUser.id, { delta: creditDelta, planId: creditPlan, reason: creditReason });
              setCreditUser(null);
              notify({ tone: 'success', title: '用户积分与方案已原子更新' });
              loadTab('users');
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="ac-plan">订阅方案</label>
            <select id="ac-plan" className="ms-select" value={creditPlan} onChange={(e) => setCreditPlan(e.target.value)}>
              <option value="free">探索版 (free)</option>
              <option value="pro">专业创作者 (pro)</option>
              <option value="studio">工作室版 (studio)</option>
              <option value="enterprise">企业定制 (enterprise)</option>
            </select>
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ac-delta">积分增减（正数发放，负数扣减，0 不变）</label>
            <input id="ac-delta" className="ms-input" type="number" value={creditDelta} onChange={(e) => setCreditDelta(Number(e.target.value))} />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ac-reason">流水备注</label>
            <input id="ac-reason" className="ms-input" value={creditReason} onChange={(e) => setCreditReason(e.target.value)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setCreditUser(null)}>取消</Button>
            <Button type="submit" variant="primary">确认生效</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        onOpenChange={(v) => !v && setDeleteUserTarget(null)}
        title={`彻底删除账号「${deleteUserTarget?.username}」？`}
        description="该操作会立刻清除该账号与登录会话，请谨慎确认。"
        confirmLabel="彻底删除"
        danger
        onConfirm={async () => {
          if (!deleteUserTarget) return;
          await api.adminDeleteUser(deleteUserTarget.id);
          notify({ tone: 'success', title: '账号已删除' });
          loadTab('users');
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingKickSession)}
        onOpenChange={(v) => { if (!v) setPendingKickSession(null); }}
        title="确认强制下线会话"
        description={`确定立即终止 @${pendingKickSession?.username || ''} 在「${parseReadableDevice(pendingKickSession?.userAgent).label}」上的登录会话吗？`}
        confirmLabel="强制下线"
        danger
        onConfirm={async () => {
          if (!pendingKickSession) return;
          await api.adminKickSession(pendingKickSession.id);
          notify({ tone: 'success', title: '会话已强制下线' });
          setPendingKickSession(null);
          await loadTab('sessions');
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        onOpenChange={(v) => { if (!v) setDeleteProjectTarget(null); }}
        title={`彻底删除项目「${deleteProjectTarget?.title || ''}」？`}
        description={`将永久移除 @${deleteProjectTarget?.ownerUsername || 'admin'} 的该项目及全部对话、资产与外链，操作会记入安全审计日志。`}
        confirmLabel="彻底删除"
        danger
        onConfirm={async () => {
          if (!deleteProjectTarget) return;
          await api.adminOpsDeleteProject(deleteProjectTarget.id);
          notify({ tone: 'success', title: '项目已彻底删除并清理存储目录' });
          setDeleteProjectTarget(null);
          await loadTab('projects');
        }}
      />
    </div>
  );
}
