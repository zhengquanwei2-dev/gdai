import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowLeft,
  Bell,
  Blocks,
  Coins,
  Copy,
  CreditCard,
  Download,
  Edit3,
  FolderClosed,
  HelpCircle,
  Home,
  Keyboard,
  Layers,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Pin,
  PinOff,
  Play,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  useActiveTasks,
  useAudioControl,
  useAudioProgress,
  useAuth,
  useBilling,
  useCapabilities,
  useNotifications,
  useProjects,
  useTheme,
  useToast,
} from '../core/store';
import { isPlainLeftClick, routeToPath, useRouter, type AppRoute } from '../core/router';
import { useI18n } from '../core/i18n';
import { useGlobalShortcuts } from '../core/shortcuts';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { preloadRoute } from '../core/routePreload';
import { Badge, Button } from '../ui/Primitives';
import { EqualizerBars } from '../ui/InteractiveFX';
import {
  FocusPomodoroModal,
  FocusPomodoroTopbarChip,
  FocusPomodoroTrigger,
  usePomodoroController,
} from '../ui/FocusPomodoroPopover';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { RowActionMenu } from '../ui/RowActionMenu';
import { Tooltip } from '../ui/Tooltip';
import { OrbAvatarHost } from '../orb/OrbAvatarHost';
import { orbPlay } from '../orb/orbBridge';
import { api } from '../core/api';
import { useSseStatus } from '../core/sse';

const CommandPalette = lazyWithRetry(
  () => import('./CommandPalette').then((m) => ({ default: m.CommandPalette })),
  'command-palette',
);
const NotificationDrawer = lazyWithRetry(
  () => import('./NotificationDrawer').then((m) => ({ default: m.NotificationDrawer })),
  'notification-drawer',
);
const TaskCenterDrawer = lazyWithRetry(
  () => import('./TaskCenterDrawer').then((m) => ({ default: m.TaskCenterDrawer })),
  'task-center-drawer',
);
const DiagnosticsModal = lazyWithRetry(
  () => import('../ui/DiagnosticsModal').then((m) => ({ default: m.DiagnosticsModal })),
  'diagnostics-modal',
);

function MiniAudioProgress({ seek }: { seek: (sec: number) => void }) {
  const { currentTime, duration } = useAudioProgress();
  return (
    <>
      <input
        type="range"
        aria-label="音频播放进度"
        min={0}
        max={duration || 1}
        step={0.1}
        value={currentTime}
        onChange={(e) => seek(Number(e.target.value))}
        style={{ width: '100%' }}
      />
      <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {Math.floor(currentTime)}s / {Math.floor(duration)}s
      </span>
    </>
  );
}

export function AppShell({
  children,
  crumb,
  topbarTools,
}: {
  children: React.ReactNode;
  crumb?: React.ReactNode;
  topbarTools?: React.ReactNode;
}) {
  const { user, authConfig, logout } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const { billing } = useBilling();
  const { online } = useCapabilities();
  const { activeTasks } = useActiveTasks();
  const { unreadNotifications } = useNotifications();
  const { resolvedTheme, toggleTheme, zenMode, toggleZenMode } = useTheme();
  const { track, playing, togglePlay, seek, closePlayer } = useAudioControl();
  const { route, navigate } = useRouter();

  useEffect(() => {
    if (!track) return;
    orbPlay(playing ? 'speaking' : 'idle');
  }, [track, playing]);

  const prevUnreadRef = useRef(unreadNotifications);
  useEffect(() => {
    if (unreadNotifications > prevUnreadRef.current) {
      orbPlay('notify');
    }
    prevUnreadRef.current = unreadNotifications;
  }, [unreadNotifications]);

  const { t } = useI18n();
  const { notify } = useToast();
  const pomodoro = usePomodoroController();

  const [collapsed, setCollapsed] = useState(false);
  const [manualCollapse, setManualCollapse] = useState<boolean | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const [announceDismissed, setAnnounceDismissed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<{ id: string; title: string } | null>(null);
  const toolboxRef = useRef<HTMLDivElement>(null);

  const sidebarProjects = useMemo(() => {
    return projects
      .filter((p) => !p.archived)
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 6);
  }, [projects]);

  // Close toolbox popover on outside click, Escape, or route change
  useEffect(() => {
    setToolboxOpen(false);
  }, [route]);

  useEffect(() => {
    if (!toolboxOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (toolboxRef.current && !toolboxRef.current.contains(e.target as Node)) {
        setToolboxOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolboxOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [toolboxOpen]);

  // Auto-collapse main navigation into compact icon rail inside creative studios on desktop 961..1440px
  useEffect(() => {
    if (manualCollapse !== null) return;
    if (
      route.page === 'studio' &&
      typeof window !== 'undefined' &&
      window.innerWidth > 960 &&
      window.innerWidth <= 1440
    ) {
      setCollapsed(true);
    } else if (route.page !== 'studio' || (typeof window !== 'undefined' && window.innerWidth <= 960)) {
      setCollapsed(false);
    }
  }, [route.page, manualCollapse]);

  const toggleSidebarCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      setManualCollapse(next);
      return next;
    });
  };

  const runningCount = useMemo(
    () => activeTasks.filter((item) => item.state === 'running' || item.state === 'queued').length,
    [activeTasks],
  );

  const handleCreateProject = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await api.createProject({ title: '新创作项目' });
      await refreshProjects();
      setMobileMenuOpen(false);
      navigate({ page: 'studio', projectId: created.id, studio: 'chat' });
    } catch (err) {
      notify({ tone: 'error', title: '新建项目失败', description: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  useGlobalShortcuts([
    { id: 'cmd', combo: 'mod+k', label: '打开全局命令面板', category: '导航', handler: () => setCmdOpen((v) => !v) },
    { id: 'sidebar', combo: 'mod+b', label: '折叠 / 展开左侧导航栏', category: '界面', handler: toggleSidebarCollapsed },
    { id: 'new-proj', combo: 'mod+shift+n', label: '新建创作项目', category: '创作', handler: handleCreateProject },
    { id: 'help', combo: '?', label: '查看键盘快捷键', category: '界面', handler: () => setShortcutsOpen(true) },
    { id: 'go-home', combo: 'g h', label: '前往工作台', category: '导航', handler: () => go({ page: 'home' }) },
    { id: 'go-projects', combo: 'g p', label: '前往项目库', category: '导航', handler: () => go({ page: 'projects' }) },
    { id: 'go-resources', combo: 'g r', label: '前往云端资产', category: '导航', handler: () => go({ page: 'resources' }) },
    { id: 'go-market', combo: 'g m', label: '前往模板市场', category: '导航', handler: () => go({ page: 'marketplace' }) },
    { id: 'go-settings', combo: 'g s', label: '前往偏好设置', category: '导航', handler: () => go({ page: 'settings', section: 'account' }) },
  ]);

  const navPrimary = [
    { id: 'home', label: t('nav.home'), icon: <Home size={17} />, to: { page: 'home' as const } },
    { id: 'projects', label: t('nav.projects'), icon: <FolderClosed size={17} />, to: { page: 'projects' as const } },
    { id: 'resources', label: t('nav.resources'), icon: <Layers size={17} />, to: { page: 'resources' as const } },
    { id: 'marketplace', label: t('nav.marketplace'), icon: <Sparkles size={17} />, to: { page: 'marketplace' as const } },
    { id: 'capabilities', label: t('nav.capabilities'), icon: <Blocks size={17} />, to: { page: 'capabilities' as const } },
  ];

  const navSecondary = [
    { id: 'download', label: t('nav.download'), icon: <Download size={17} />, to: { page: 'download' as const } },
    { id: 'billing', label: t('nav.billing'), icon: <CreditCard size={17} />, to: { page: 'billing' as const } },
    { id: 'support', label: t('nav.support'), icon: <HelpCircle size={17} />, to: { page: 'support' as const } },
  ];

  const go = (to: Parameters<typeof navigate>[0]) => {
    setMobileMenuOpen(false);
    setToolboxOpen(false);
    navigate(to);
  };

  const onNavLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, to: AppRoute) => {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    go(to);
  };

  const sseStatus = useSseStatus();

  // Dynamic browser tab title badge when background AI tasks are running
  useEffect(() => {
    const baseTitle = document.title.replace(/^⏳ \(\d+\) 运行中 · /, '');
    if (runningCount > 0) {
      document.title = `⏳ (${runningCount}) 运行中 · ${baseTitle}`;
    } else if (document.title !== baseTitle) {
      document.title = baseTitle;
    }
  }, [runningCount, route]);

  const isStudioRoute = route.page === 'studio';

  return (
    <div className={`ms-shell ${collapsed ? 'is-collapsed' : ''} ${zenMode ? 'is-zen' : ''} ${track ? 'has-mini-audio' : ''} ${isStudioRoute ? 'is-studio-route' : ''}`}>
      <a className="skip-link visually-hidden" href="#ms-main-content">
        跳到主要内容
      </a>

      {mobileMenuOpen && (
        <div
          className="ms-drawer-scrim"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`ms-sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="主工作区导航"
      >
        <div className="ms-sidebar-head">
          <a
            href={routeToPath({ page: 'home' })}
            className="ms-brand-link"
            aria-label={collapsed ? '果冻AI 首页' : undefined}
            title="果冻AI 首页"
            onClick={(e) => onNavLinkClick(e, { page: 'home' })}
          >
            <img src="/brand.svg" width={28} height={28} alt="" aria-hidden="true" />
            {!collapsed && (
              <span className="ms-brand-text">
                <strong>果冻AI</strong>
                <small>JELLY AI · GDAI</small>
              </span>
            )}
          </a>
          <Button
            variant="ghost"
            size="icon"
            className="ms-desktop-only"
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
            onClick={toggleSidebarCollapsed}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="ms-mobile-only"
            aria-label="关闭侧栏"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </Button>
        </div>

        <Button
          variant="primary"
          size={collapsed ? 'icon' : 'md'}
          style={{ width: '100%' }}
          disabled={creating}
          onClick={handleCreateProject}
          aria-label={creating ? '正在创建…' : t('action.newProject')}
        >
          <Plus size={17} />
          {!collapsed && <span>{creating ? '正在创建…' : t('action.newProject')}</span>}
        </Button>

        <div className="ms-sidebar-scroll">
          <nav aria-label="核心工作区">
            {!collapsed && <div className="ms-nav-group-label">工作空间</div>}
            <ul className="ms-nav-list">
              {navPrimary.map((item) => (
                <li key={item.id}>
                  <a
                    href={routeToPath(item.to)}
                    className={`ms-nav-item ${route.page === item.id ? 'is-active' : ''}`}
                    aria-current={route.page === item.id ? 'page' : undefined}
                    aria-label={item.label}
                    title={collapsed ? item.label : undefined}
                    onMouseEnter={() => preloadRoute(item.to.page)}
                    onFocus={() => preloadRoute(item.to.page)}
                    onClick={(e) => onNavLinkClick(e, item.to)}
                  >
                    {item.icon}
                    {!collapsed && <span className="ms-nav-item-label">{item.label}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {!collapsed && sidebarProjects.length > 0 && (
            <nav aria-label="最近项目">
              <div className="ms-nav-group-label">
                <span>最近项目</span>
                <a
                  href={routeToPath({ page: 'projects' })}
                  style={{ color: 'var(--brand)', fontWeight: 700, fontSize: '0.74rem' }}
                  onClick={(e) => onNavLinkClick(e, { page: 'projects' })}
                >
                  全部
                </a>
              </div>
              <ul className="ms-nav-list">
                {sidebarProjects.map((p) => {
                  const active = route.page === 'studio' && route.projectId === p.id;
                  return (
                    <li key={p.id}>
                      <div className={`ms-nav-row ${active ? 'is-active' : ''}`}>
                        <a
                          href={routeToPath({ page: 'studio', projectId: p.id, studio: 'chat' })}
                          className={`ms-nav-item ${active ? 'is-active' : ''}`}
                          onMouseEnter={() => preloadRoute('studio')}
                          onFocus={() => preloadRoute('studio')}
                          onClick={(e) => onNavLinkClick(e, { page: 'studio', projectId: p.id, studio: 'chat' })}
                        >
                          {Boolean(p.pinned) ? (
                            <Pin size={13} style={{ flexShrink: 0, color: 'var(--brand)' }} aria-hidden="true" />
                          ) : (
                            <FolderClosed size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
                          )}
                          <span className="ms-nav-item-label">{p.title}</span>
                        </a>
                        <RowActionMenu
                          ariaLabel={`更多项目操作：${p.title}`}
                          actions={[
                            {
                              id: 'pin',
                              label: p.pinned ? '取消置顶' : '置顶项目',
                              icon: p.pinned ? <PinOff size={14} /> : <Pin size={14} />,
                              onSelect: async () => {
                                try {
                                  await api.updateProjectFlags(p.id, { pinned: !p.pinned });
                                  await refreshProjects();
                                  notify({ tone: 'info', title: p.pinned ? '已取消置顶' : `已置顶「${p.title}」` });
                                } catch (err) {
                                  notify({ tone: 'error', title: (err as Error).message });
                                }
                              },
                            },
                            {
                              id: 'rename',
                              label: '重命名',
                              icon: <Edit3 size={14} />,
                              onSelect: () => {
                                setRenameTarget({ id: p.id, title: p.title });
                                setRenameTitle(p.title);
                              },
                            },
                            {
                              id: 'clone',
                              label: '复制项目',
                              icon: <Copy size={14} />,
                              onSelect: async () => {
                                try {
                                  const { project: cloned } = await api.duplicateProject(p.id);
                                  await refreshProjects();
                                  notify({
                                    tone: 'success',
                                    title: `已复制项目「${cloned.title}」`,
                                    actionLabel: '打开新项目',
                                    onAction: () => navigate({ page: 'studio', projectId: cloned.id, studio: 'chat' }),
                                  });
                                } catch (err) {
                                  notify({ tone: 'error', title: (err as Error).message });
                                }
                              },
                            },
                            {
                              id: 'archive',
                              label: '归档项目',
                              icon: <Archive size={14} />,
                              onSelect: async () => {
                                try {
                                  await api.updateProjectFlags(p.id, { archived: true });
                                  await refreshProjects();
                                  notify({ tone: 'info', title: `已归档「${p.title}」` });
                                  if (route.page === 'studio' && route.projectId === p.id) {
                                    navigate({ page: 'projects' });
                                  }
                                } catch (err) {
                                  notify({ tone: 'error', title: (err as Error).message });
                                }
                              },
                            },
                            {
                              id: 'delete',
                              label: '删除项目',
                              icon: <Trash2 size={14} />,
                              danger: true,
                              dividerBefore: true,
                              onSelect: () => setDeleteProjectTarget({ id: p.id, title: p.title }),
                            },
                          ]}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}

          <nav aria-label="服务与支持">
            {!collapsed && <div className="ms-nav-group-label">服务</div>}
            <ul className="ms-nav-list">
              {navSecondary.map((item) => (
                <li key={item.id}>
                  <a
                    href={routeToPath(item.to)}
                    className={`ms-nav-item ${route.page === item.id ? 'is-active' : ''}`}
                    aria-current={route.page === item.id ? 'page' : undefined}
                    aria-label={item.label}
                    title={collapsed ? item.label : undefined}
                    onMouseEnter={() => preloadRoute(item.to.page)}
                    onFocus={() => preloadRoute(item.to.page)}
                    onClick={(e) => onNavLinkClick(e, item.to)}
                  >
                    {item.icon}
                    {!collapsed && <span className="ms-nav-item-label">{item.label}</span>}
                  </a>
                </li>
              ))}
              {user?.role === 'admin' && (
                <li>
                  <a
                    href={routeToPath({ page: 'admin', section: 'overview' })}
                    className={`ms-nav-item ${route.page === 'admin' ? 'is-active' : ''}`}
                    aria-current={route.page === 'admin' ? 'page' : undefined}
                    aria-label={t('nav.admin')}
                    title={collapsed ? t('nav.admin') : undefined}
                    onMouseEnter={() => preloadRoute('admin')}
                    onFocus={() => preloadRoute('admin')}
                    onClick={(e) => onNavLinkClick(e, { page: 'admin', section: 'overview' })}
                  >
                    <Shield size={17} />
                    {!collapsed && <span className="ms-nav-item-label">{t('nav.admin')}</span>}
                  </a>
                </li>
              )}
            </ul>
          </nav>
        </div>

        <div className="ms-sidebar-foot">
          {!collapsed && billing && (
            <a
              href={routeToPath({ page: 'billing' })}
              className="ms-credit-pill"
              onClick={(e) => onNavLinkClick(e, { page: 'billing' })}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontVariantNumeric: 'tabular-nums' }}>
                <Coins size={15} style={{ color: 'var(--brand)' }} />
                <span>{billing.account.availableCredits.toLocaleString()} 积分</span>
              </span>
              <Badge tone="brand">{billing.plan.name}</Badge>
            </a>
          )}

          <div className="ms-sidebar-foot-actions" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <a
              href={routeToPath({ page: 'settings', section: 'account' })}
              className={`ms-nav-item ${route.page === 'settings' ? 'is-active' : ''}`}
              style={{ flex: 1 }}
              aria-label={t('nav.settings')}
              title={collapsed ? t('nav.settings') : undefined}
              onClick={(e) => onNavLinkClick(e, { page: 'settings', section: 'account' })}
            >
              <Settings size={17} />
              {!collapsed && <span className="ms-nav-item-label">{t('nav.settings')}</span>}
            </a>
            <Tooltip content={resolvedTheme === 'dark' ? '切换瓷釉浅色主题' : '切换曜石深色主题'} side="right">
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => toggleTheme(e)}
                aria-label={resolvedTheme === 'dark' ? '切换为瓷釉浅色主题' : '切换为曜石深色主题'}
              >
                {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </Button>
            </Tooltip>
          </div>

          {user && !collapsed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <a
                href={routeToPath({ page: 'settings', section: 'account' })}
                className="ms-user-row"
                style={{ flex: 1, minWidth: 0 }}
                onClick={(e) => onNavLinkClick(e, { page: 'settings', section: 'account' })}
              >
                <span className="ms-avatar">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" width={32} height={32} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    (user.displayName || user.username).slice(0, 1).toUpperCase()
                  )}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong
                    style={{
                      display: 'block',
                      fontSize: '0.84rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user.displayName}
                  </strong>
                  <small className="ms-hint" style={{ display: 'block' }}>
                    @{user.username} · {user.role === 'admin' ? '管理员' : '成员'}
                  </small>
                </span>
              </a>
              <Button variant="ghost" size="icon" aria-label="退出登录" onClick={logout}>
                <LogOut size={16} />
              </Button>
            </div>
          )}
        </div>
      </aside>

      <div className="ms-main-wrap">
        {/* Quiet, high-craft single-row Topbar — secondary gadgets tucked into Toolbox popover */}
        <header className="ms-topbar">
          <div className="ms-topbar-left">
            <Button
              variant="ghost"
              size="icon"
              className="ms-mobile-only"
              aria-label="打开导航抽屉"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={20} />
            </Button>
            {isStudioRoute && (
              <Button
                variant="ghost"
                size="icon"
                className="ms-mobile-only"
                aria-label="返回项目库"
                onClick={() => navigate({ page: 'projects' })}
              >
                <ArrowLeft size={18} />
              </Button>
            )}
            <div className="ms-crumb">{crumb || '果冻AI 工作台'}</div>
          </div>

          <div className="ms-topbar-right">
            {sseStatus !== 'connected' && (
              <span
                className={`ms-sse-pill ${sseStatus === 'offline' ? 'is-offline' : ''}`}
                role="status"
                aria-live="polite"
              >
                <WifiOff size={13} aria-hidden="true" />
                {sseStatus === 'offline' ? '网络已断开' : '实时同步重连中…'}
              </span>
            )}
            {topbarTools}
            <FocusPomodoroTopbarChip ctrl={pomodoro} />
            <button
              type="button"
              className="ms-cmd-trigger"
              onClick={() => {
                orbPlay('search');
                setCmdOpen(true);
              }}
              aria-label={`${t('action.search')} Ctrl K`}
            >
              <Search size={15} />
              <span className="ms-desktop-only">{t('action.search')}</span>
              <kbd className="ms-kbd ms-desktop-only">Ctrl K</kbd>
            </button>

            <Button
              variant={runningCount > 0 ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setTasksOpen(true)}
              aria-label={runningCount > 0 ? `${t('action.tasks')} (${runningCount})` : t('action.tasks')}
            >
              <Activity size={15} />
              <span className="ms-desktop-only">{t('action.tasks')}</span>
              {runningCount > 0 && <span style={{ fontVariantNumeric: 'tabular-nums' }}>({runningCount})</span>}
            </Button>

            <Tooltip content="通知中心" side="bottom">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`打开通知中心（${unreadNotifications} 条未读）`}
                onClick={() => {
                  orbPlay('notify');
                  setNotifOpen(true);
                }}
                style={{ position: 'relative' }}
              >
                <Bell size={17} />
                {unreadNotifications > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      insetBlockStart: 6,
                      insetInlineEnd: 6,
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: 'var(--danger)',
                    }}
                  />
                )}
              </Button>
            </Tooltip>

            {/* Single quiet Workspace Toolbox menu (replaces Lv.4 + Pomodoro + Zen + Shortcuts bar clutter) */}
            <div className="ms-toolbox-wrap ms-desktop-only" ref={toolboxRef}>
              <Button
                variant={toolboxOpen ? 'secondary' : 'ghost'}
                size="icon"
                aria-label="更多工作台工具"
                aria-expanded={toolboxOpen}
                aria-haspopup="menu"
                onClick={() => setToolboxOpen((v) => !v)}
              >
                <MoreHorizontal size={18} />
              </Button>
              {toolboxOpen && (
                <div className="ms-toolbox-menu" role="menu" aria-label="工作台工具箱">
                  <div className="ms-toolbox-group">专注与显示</div>
                  {route.page === 'studio' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="ms-toolbox-item"
                      onClick={() => {
                        toggleZenMode();
                        setToolboxOpen(false);
                      }}
                    >
                      <span className="ms-toolbox-item-left">
                        {zenMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                        <span>{zenMode ? '退出专注禅模式' : '开启专注禅模式'}</span>
                      </span>
                    </button>
                  )}
                  <div className="ms-toolbox-pomodoro">
                    <span style={{ fontSize: '0.84rem', fontWeight: 550, color: 'var(--ink-primary)' }}>专注番茄钟</span>
                    <FocusPomodoroTrigger ctrl={pomodoro} onOpen={() => setToolboxOpen(false)} />
                  </div>

                  <div className="ms-toolbox-divider" />
                  <div className="ms-toolbox-group">快捷与客户端</div>
                  <button
                    type="button"
                    role="menuitem"
                    className="ms-toolbox-item"
                    onClick={() => {
                      setShortcutsOpen(true);
                      setToolboxOpen(false);
                    }}
                  >
                    <span className="ms-toolbox-item-left">
                      <Keyboard size={15} />
                      <span>键盘快捷键</span>
                    </span>
                    <kbd className="ms-kbd">?</kbd>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="ms-toolbox-item"
                    onClick={() => {
                      setDiagnosticsOpen(true);
                      setToolboxOpen(false);
                    }}
                  >
                    <span className="ms-toolbox-item-left">
                      <Activity size={15} />
                      <span>服务状态与排障</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="ms-toolbox-item"
                    onClick={() => go({ page: 'download' })}
                  >
                    <span className="ms-toolbox-item-left">
                      <Download size={15} />
                      <span>客户端下载</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {!online && (
          <div className="ms-announce-bar" role="alert" style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <WifiOff size={16} /> 当前网络已断开，本地草稿将自动缓存在浏览器中，恢复连接后可继续提交。
            </span>
          </div>
        )}

        {authConfig.announcement && !announceDismissed && (
          <div className="ms-announce-bar" role="status">
            <span>系统公告：{authConfig.announcement}</span>
            <Button size="sm" variant="ghost" onClick={() => setAnnounceDismissed(true)}>
              知道了
            </Button>
          </div>
        )}

        <main id="ms-main-content" className="ms-main-content" tabIndex={-1}>
          <div className="ms-scroll-progress" aria-hidden="true" />
          <div className="ms-page-enter" style={{ display: 'contents' }}>
            {children}
          </div>
        </main>

        {track && (
          <div className="ms-mini-audio" role="region" aria-label="全局音频播放器">
            <Button variant="primary" size="icon" aria-label={playing ? '暂停播放' : '继续播放'} onClick={togglePlay}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </Button>
            <EqualizerBars active={playing} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {track.title}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <MiniAudioProgress seek={seek} />
              </div>
            </div>
            <Button variant="ghost" size="icon" aria-label="关闭播放器" onClick={closePlayer}>
              <X size={16} />
            </Button>
          </div>
        )}
      </div>

      {!isStudioRoute && (
        <nav className="ms-mobile-tabbar" aria-label="移动端快捷导航">
          {[
            { id: 'home', label: '开始', icon: <Home size={19} />, to: { page: 'home' as const } },
            { id: 'projects', label: '项目', icon: <FolderClosed size={19} />, to: { page: 'projects' as const } },
            { id: 'marketplace', label: '市场', icon: <Sparkles size={19} />, to: { page: 'marketplace' as const } },
            { id: 'resources', label: '资产', icon: <Layers size={19} />, to: { page: 'resources' as const } },
            { id: 'settings', label: '我的', icon: <Settings size={19} />, to: { page: 'settings' as const, section: 'account' } },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`ms-mobile-tab ${route.page === tab.id ? 'is-active' : ''}`}
              aria-current={route.page === tab.id ? 'page' : undefined}
              onClick={() => go(tab.to)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      )}

      <OrbAvatarHost />

      {cmdOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            onOpenDiagnostics={() => setDiagnosticsOpen(true)}
            onOpenTasks={() => setTasksOpen(true)}
          />
        </Suspense>
      )}
      {notifOpen && (
        <Suspense fallback={null}>
          <NotificationDrawer open={notifOpen} onOpenChange={setNotifOpen} />
        </Suspense>
      )}
      {tasksOpen && (
        <Suspense fallback={null}>
          <TaskCenterDrawer open={tasksOpen} onOpenChange={setTasksOpen} />
        </Suspense>
      )}
      {diagnosticsOpen && (
        <Suspense fallback={null}>
          <DiagnosticsModal open={diagnosticsOpen} onOpenChange={setDiagnosticsOpen} />
        </Suspense>
      )}

      <Modal
        open={Boolean(renameTarget)}
        onOpenChange={(v) => {
          if (!v) setRenameTarget(null);
        }}
        title="重命名项目"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!renameTarget || !renameTitle.trim()) return;
            try {
              await api.updateProject(renameTarget.id, { title: renameTitle.trim() });
              await refreshProjects();
              notify({ tone: 'success', title: '项目名称已更新' });
              setRenameTarget(null);
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="sidebar-rename-proj">新项目名称</label>
            <input
              id="sidebar-rename-proj"
              className="ms-input"
              required
              autoFocus
              maxLength={80}
              value={renameTitle}
              onChange={(e) => setRenameTitle(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>取消</Button>
            <Button type="submit" variant="primary">保存</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteProjectTarget(null);
        }}
        title="确认删除项目"
        description={`确定删除项目「${deleteProjectTarget?.title || ''}」及其全部对话与资产吗？系统会自动保留一份恢复快照。`}
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!deleteProjectTarget) return;
          const delId = deleteProjectTarget.id;
          try {
            await api.deleteProject(delId);
            setDeleteProjectTarget(null);
            await refreshProjects();
            notify({ tone: 'success', title: '项目已删除' });
            if (route.page === 'studio' && route.projectId === delId) {
              navigate({ page: 'projects' });
            }
          } catch (err) {
            notify({ tone: 'error', title: (err as Error).message });
          }
        }}
      />

      <FocusPomodoroModal ctrl={pomodoro} />

      <Modal open={shortcutsOpen} onOpenChange={setShortcutsOpen} title="全局键盘快捷键" description="提升 PC 端多工坊创作效率">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['Ctrl / Cmd + K', '打开超级命令面板与全局检索'],
            ['Ctrl / Cmd + B', '收起 / 展开左侧工作区导航栏'],
            ['Ctrl / Cmd + Shift + N', '快速新建创作项目'],
            ['Alt + 1 ～ 7', '在项目内一键切换 7 大创作工坊'],
            ['G → H / P / R / M / S', '两键直达工作台 / 项目库 / 资产 / 市场 / 设置'],
            ['?', '随时呼出快捷键速查表'],
            ['Esc', '关闭当前弹窗、抽屉或命令面板'],
          ].map(([keys, desc]) => (
            <div key={keys} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-hairline)' }}>
              <span style={{ fontSize: '0.88rem' }}>{desc}</span>
              <kbd className="ms-kbd">{keys}</kbd>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
