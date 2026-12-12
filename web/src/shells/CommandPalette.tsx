import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readBrandStorage, removeBrandStorage, writeBrandStorage } from '../core/storage';
import {
  Activity,
  Blocks,
  Compass,
  CreditCard,
  FolderClosed,
  Home,
  HelpCircle,
  Layers,
  Maximize2,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { type AccentPalette, useAuth, useProjects, useTheme, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { api } from '../core/api';
import { projectRoute, projectRouteLabel, useRecentProjects } from '../navigation/projectRoute';
import { studioOptions } from '../navigation/studioOptions';
import { orbOpenQuickChat, orbPoke } from '../orb/orbBridge';

interface CmdItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onOpenDiagnostics,
  onOpenTasks,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onOpenDiagnostics?: () => void;
  onOpenTasks?: () => void;
}) {
  const { user } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const recentProjects = useRecentProjects(projects);
  const { notify } = useToast();
  const {
    resolvedTheme,
    toggleTheme,
    setAccent,
    zenMode,
    toggleZenMode,
    soundEnabled,
    setSoundEnabled,
  } = useTheme();
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [templates, setTemplates] = useState<Array<{ id: string; title: string; category: string; kind: string }>>([]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || templates.length > 0) return;
    api
      .listMarketplace()
      .then((res) =>
        setTemplates(
          (res.items || []).slice(0, 18).map((t) => ({
            id: t.id,
            title: t.title,
            category: t.category,
            kind: t.kind,
          })),
        ),
      )
      .catch(() => {});
  }, [open, templates.length]);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(readBrandStorage('cmd-recent') || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  });

  const recordRecent = (id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 5);
      try {
        writeBrandStorage('cmd-recent', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearRecents = () => {
    setRecentIds([]);
    try {
      removeBrandStorage('cmd-recent');
    } catch {}
  };

  const items = useMemo<CmdItem[]>(() => {
    const go = (to: Parameters<typeof navigate>[0]) => {
      onOpenChange(false);
      navigate(to);
    };
    const base: CmdItem[] = [
      {
        id: 'new-proj',
        group: '快速操作',
        label: '新建创作项目',
        hint: 'Ctrl+Shift+N',
        icon: <Plus size={16} />,
        run: async () => {
          onOpenChange(false);
          try {
            const p = await api.createProject({ title: '未命名创作项目' });
            await refreshProjects();
            navigate(projectRoute(p));
          } catch (err) {
            notify({ tone: 'error', title: '创建项目失败', description: (err as Error).message });
          }
        },
      },
      {
        id: 'toggle-theme',
        group: '快速操作',
        label: resolvedTheme === 'dark' ? '切换到瓷釉浅色主题' : '切换到曜石深色主题',
        icon: resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        run: () => {
          toggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: 'toggle-zen',
        group: '快速操作',
        label: zenMode ? '退出专注禅模式（恢复侧栏）' : '开启专注禅模式（隐藏侧栏）',
        icon: <Maximize2 size={16} />,
        run: () => {
          toggleZenMode();
          onOpenChange(false);
        },
      },
      {
        id: 'toggle-sound',
        group: '快速操作',
        label: soundEnabled ? '关闭陶瓷微音效' : '开启陶瓷微音效（Web Audio）',
        icon: <Volume2 size={16} />,
        run: () => {
          setSoundEnabled(!soundEnabled);
          onOpenChange(false);
        },
      },
      ...(onOpenTasks
        ? [
            {
              id: 'open-tasks',
              group: '快速操作',
              label: '打开全局创作任务中心',
              hint: '进度 / 重试',
              icon: <Activity size={16} />,
              run: () => {
                onOpenChange(false);
                onOpenTasks();
              },
            },
          ]
        : []),
      ...(onOpenDiagnostics
        ? [
            {
              id: 'open-diagnostics',
              group: '快速操作',
              label: '打开服务状态与自助排障',
              hint: '健康检测 / 请求编号',
              icon: <Activity size={16} />,
              run: () => {
                onOpenChange(false);
                onOpenDiagnostics();
              },
            },
          ]
        : []),
      {
        id: 'orb-open-chat',
        group: 'AI 形象',
        label: '打开悬浮 AI 快捷对话窗',
        icon: <Sparkles size={16} />,
        run: () => {
          onOpenChange(false);
          orbOpenQuickChat();
        },
      },
      {
        id: 'orb-poke',
        group: 'AI 形象',
        label: '逗一逗当前页面 AI 形象（随机彩蛋表情）',
        icon: <Sparkles size={16} />,
        run: () => {
          onOpenChange(false);
          orbPoke();
        },
      },
      {
        id: 'orb-prefs',
        group: 'AI 形象',
        label: '调整小果冻的出现频率、表情、动作和嘴型',
        icon: <Palette size={16} />,
        run: () => go({ page: 'settings', section: 'mascot' }),
      },
      {
        id: 'quick-produce',
        group: '直达新建工坊',
        label: '新建全套出品',
        icon: <Sparkles size={16} />,
        run: () => go({ page: 'produce' }),
      },
      ...studioOptions.map(({ studio, label, icon: Icon }) => ({
        id: `quick-${studio}`,
        group: '直达新建工坊',
        label: `新建${label}项目`,
        icon: <Icon size={16} />,
        run: async () => {
          onOpenChange(false);
          try {
            const p = await api.createProject({ title: `新${label}项目`, category: label });
            await refreshProjects();
            navigate({ page: 'studio', projectId: p.id, studio });
          } catch (err) {
            notify({ tone: 'error', title: '创建工坊项目失败', description: (err as Error).message });
          }
        },
      })),
      ...(
        [
          ['celadon', '主题色：宋瓷青绿'],
          ['indigo', '主题色：靛蓝远山'],
          ['amber', '主题色：琥珀赤金'],
          ['plum', '主题色：紫檀墨梅'],
          ['cinnabar', '主题色：朱砂印泥'],
        ] as Array<[AccentPalette, string]>
      ).map(([id, label]) => ({
        id: `accent-${id}`,
        group: '东方色系切换',
        label,
        icon: <Palette size={16} />,
        run: () => {
          setAccent(id);
          onOpenChange(false);
        },
      })),
      { id: 'nav-home', group: '工作空间导航', label: '工作台', hint: 'G H', icon: <Home size={16} />, run: () => go({ page: 'home' }) },
      { id: 'nav-discover', group: '工作空间导航', label: '发现作品', hint: 'G D', icon: <Compass size={16} />, run: () => go({ page: 'discover' }) },
      { id: 'nav-projects', group: '工作空间导航', label: '项目库', hint: 'G P', icon: <FolderClosed size={16} />, run: () => go({ page: 'projects' }) },
      { id: 'nav-resources', group: '工作空间导航', label: '云端资产', hint: 'G R', icon: <Layers size={16} />, run: () => go({ page: 'resources' }) },
      { id: 'nav-marketplace', group: '工作空间导航', label: '模板市场', hint: 'G M', icon: <Sparkles size={16} />, run: () => go({ page: 'marketplace' }) },
      { id: 'nav-capabilities', group: '工作空间导航', label: '能力扩展', icon: <Blocks size={16} />, run: () => go({ page: 'capabilities' }) },
      { id: 'nav-billing', group: '工作空间导航', label: '积分与方案', icon: <CreditCard size={16} />, run: () => go({ page: 'billing' }) },
      { id: 'nav-support', group: '工作空间导航', label: '支持工单', icon: <HelpCircle size={16} />, run: () => go({ page: 'support' }) },
      { id: 'nav-settings', group: '工作空间导航', label: '偏好设置', hint: 'G S', icon: <Settings size={16} />, run: () => go({ page: 'settings', section: 'account' }) },
    ];
    if (user?.role === 'admin') {
      const adminModules: Array<{ section: string; label: string; hint: string }> = [
        { section: 'overview', label: '运营后台 · 运营大盘', hint: '指标 / 遥测 / 站内信广播' },
        { section: 'users', label: '运营后台 · 用户与配额', hint: '批量积分 / 档案抽屉' },
        { section: 'tasks', label: '运营后台 · 任务监控', hint: '实时队列 / 强停卡死任务' },
        { section: 'finance', label: '运营后台 · 财务账本', hint: '积分经济 / 流水导出' },
        { section: 'plans', label: '运营后台 · 方案定价', hint: '套餐价格 / 存量配额同步' },
        { section: 'content', label: '运营后台 · 内容治理', hint: '外链审计 / 官方模板' },
        { section: 'models', label: '运营后台 · 模型集群', hint: '中转站 / 定时巡检' },
        { section: 'codes', label: '运营后台 · 兑换/邀请码', hint: '批量生成 / 启停' },
        { section: 'tickets', label: '运营后台 · 工单受理', hint: '客服回复' },
        { section: 'sessions', label: '运营后台 · 在线会话', hint: '按账号聚合 / 多 IP 预警' },
        { section: 'projects', label: '运营后台 · 全站项目', hint: '空项目排查' },
        { section: 'maintenance', label: '运营后台 · 运维工具箱', hint: 'WAL 收缩 / 过期清理' },
        { section: 'audit', label: '运营后台 · 安全审计', hint: '合规日志导出' },
      ];
      for (const m of adminModules) {
        base.push({
          id: `nav-admin-${m.section}`,
          group: '管理员后台',
          label: m.label,
          hint: m.hint,
          icon: <Shield size={16} />,
          run: () => go({ page: 'admin', section: m.section }),
        });
      }
    }
    for (const p of recentProjects.slice(0, 12)) {
      base.push({
        id: `proj-${p.id}`,
        group: '最近项目',
        label: p.title,
        hint: projectRouteLabel(p),
        icon: <FolderClosed size={16} />,
        run: () => go(projectRoute(p)),
      });
    }
    for (const t of templates) {
      base.push({
        id: `tpl-${t.id}`,
        group: '创意模板',
        label: t.title,
        hint: `${t.category} · ${t.kind}`,
        icon: <Sparkles size={16} />,
        run: () => go({ page: 'marketplace' }),
      });
    }
    return base;
  }, [user, recentProjects, templates, resolvedTheme, toggleTheme, zenMode, toggleZenMode, soundEnabled, setSoundEnabled, setAccent, navigate, onOpenChange, onOpenDiagnostics, onOpenTasks, refreshProjects, notify]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recents = recentIds
        .map((rid) => items.find((i) => i.id === rid))
        .filter((x): x is CmdItem => Boolean(x))
        .map((x) => ({ ...x, id: `recent:${x.id}`, group: '最近使用', _origId: x.id }));
      return [...recents, ...items];
    }
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        (i.hint && i.hint.toLowerCase().includes(q)),
    );
  }, [items, query, recentIds]);

  const safeIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [safeIdx]);

  const executeItem = (item: CmdItem & { _origId?: string }) => {
    recordRecent(item._origId || item.id);
    item.run();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setQuery('');
          setActiveIdx(0);
        }
        onOpenChange(v);
      }}
      title="命令面板与全局搜索"
      description="输入项目名称、页面或操作，回车直达"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              insetInlineStart: 12,
              insetBlockStart: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            className="ms-input"
            style={{ paddingInlineStart: 36 }}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[safeIdx]) {
                e.preventDefault();
                executeItem(filtered[safeIdx]);
              }
            }}
            placeholder="搜索项目、工坊、设置或命令…"
            aria-label="搜索命令或项目"
          />
        </div>

        <div
          ref={listRef}
          role="listbox"
          aria-label="搜索结果"
          style={{ maxHeight: 380, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}
        >
          {filtered.length === 0 ? (
            <div className="ms-hint" style={{ padding: '24px 0', textAlign: 'center' }}>
              没有找到匹配的命令或项目
            </div>
          ) : (
            filtered.map((item, idx) => {
              const showGroup = idx === 0 || filtered[idx - 1].group !== item.group;
              return (
                <React.Fragment key={item.id}>
                  {showGroup && (
                    <div className="ms-cmd-group-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{item.group}</span>
                      {item.group === '最近使用' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearRecents();
                          }}
                          style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        >
                          <Trash2 size={11} /> 清空
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === safeIdx}
                    className={`ms-nav-item ${idx === safeIdx ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => executeItem(item)}
                  >
                    {item.icon}
                    <span className="ms-nav-item-label">{item.label}</span>
                    {item.hint && <span className="ms-kbd">{item.hint}</span>}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
