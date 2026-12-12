import { TeamPanel } from '../ui/TeamPanel';
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ProjectShareDialog } from '../ui/ProjectShareDialog';
import {
  Archive,
  ArrowRight,
  CheckSquare,
  Copy,
  Edit3,
  FolderClosed,
  HardDrive,
  History,
  Kanban,
  LayoutGrid,
  List,
  Pin,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { api } from '../core/api';
import { useProjects, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { projectRoute, projectRouteLabel, useProjectLocations } from '../navigation/projectRoute';
import type { ProjectSummary, RecoverySnapshot } from '../core/types';
import {
  Badge,
  Button,
  EmptyState,
  SegmentedTabs,
  formatBytes,
  formatRelativeTime,
} from '../ui/Primitives';
import { ConfirmModal, Modal, RightSheet } from '../ui/Modal';
import { RowActionMenu } from '../ui/RowActionMenu';
import { CardGridSkeleton } from '../ui/Skeleton';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbPlay } from '../orb/orbBridge';
import './libraryMotion.css';

export function ProjectsPage() {
  const { projects, projectsError, refreshProjects } = useProjects();
  useProjectLocations();
  const { navigate } = useRouter();
  const { notify } = useToast();

  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(projects.length === 0);
  const [failedCoverIds, setFailedCoverIds] = useState<Set<string>>(() => new Set());

  const reloadProjects = async () => {
    setLoadError('');
    setRefreshing(true);
    try {
      const ok = await refreshProjects();
      if (!ok) {
        setLoadError('项目列表加载失败，请稍后重试');
      }
    } catch (err) {
      setLoadError((err as Error)?.message || '项目列表加载失败，请稍后重试');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let alive = true;
    refreshProjects()
      .then((ok) => {
        if (alive && !ok) setLoadError('项目列表加载失败，请稍后重试');
      })
      .finally(() => {
        if (alive) setRefreshing(false);
      });
    return () => {
      alive = false;
    };
  }, [refreshProjects]);

  const handleDuplicateProject = async (p: ProjectSummary) => {
    try {
      const { project: cloned } = await api.duplicateProject(p.id);
      await refreshProjects();
      notify({
        tone: 'success',
        title: `已复制项目「${cloned.title}」`,
        actionLabel: '打开新项目',
        onAction: () => navigate(projectRoute(cloned)),
      });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const initQuery = useMemo(() => new URLSearchParams(window.location.search), []);
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'board'>(() => {
    const v = initQuery.get('view');
    return v === 'list' || v === 'board' ? v : 'grid';
  });
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>(() => {
    const s = initQuery.get('status');
    return s === 'archived' || s === 'all' ? s : 'active';
  });
  const [categoryFilter, setCategoryFilter] = useState<string>(() => initQuery.get('cat') || 'all');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'assets'>(() => {
    const o = initQuery.get('sort');
    return o === 'title' || o === 'assets' ? o : 'updated';
  });
  const [search, setSearch] = useState(() => initQuery.get('q') || '');
  const deferredSearch = useDeferredValue(search);

  // Persist filters into URL query string so Back / Refresh preserves state
  useEffect(() => {
    const qs = new URLSearchParams();
    if (viewMode !== 'grid') qs.set('view', viewMode);
    if (statusFilter !== 'active') qs.set('status', statusFilter);
    if (categoryFilter !== 'all') qs.set('cat', categoryFilter);
    if (sortBy !== 'updated') qs.set('sort', sortBy);
    if (search.trim()) qs.set('q', search.trim());
    const next = qs.toString() ? `${window.location.pathname}?${qs.toString()}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [viewMode, statusFilter, categoryFilter, sortBy, search]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals & Drawers
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [editTarget, setEditTarget] = useState<ProjectSummary | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(() => new Set());
  const pendingDeleteTimersRef = useRef<Map<string, number>>(new Map());

  // Commit any scheduled project deletes immediately if the user leaves within the 8s undo window
  useEffect(() => {
    const flushPendingDeletes = (useKeepalive: boolean) => {
      if (pendingDeleteTimersRef.current.size === 0) return;
      const entries = Array.from(pendingDeleteTimersRef.current.entries());
      pendingDeleteTimersRef.current.clear();
      for (const [id, timer] of entries) {
        window.clearTimeout(timer);
        if (useKeepalive && typeof fetch === 'function') {
          fetch(`/api/projects/${encodeURIComponent(id)}/record`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' },
            body: JSON.stringify({ confirm: id }),
            keepalive: true,
          }).catch(() => {});
        } else {
          api.deleteProject(id).catch(() => {});
        }
      }
    };
    const onBeforeUnload = () => flushPendingDeletes(true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushPendingDeletes(false);
    };
  }, []);

  const [shareProject, setShareProject] = useState<ProjectSummary | null>(null);

  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<RecoverySnapshot[]>([]);
  const [storageInfo, setStorageInfo] = useState<{ projects: Array<{ id: string; title: string; bytes: number }>; recoveryBytes: number } | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) set.add(p.category?.trim() || '默认分类');
    return ['all', ...Array.from(set)];
  }, [projects]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (pendingDeleteIds.has(p.id)) return false;
        const isArch = Boolean(p.archived);
        if (statusFilter === 'active' && isArch) return false;
        if (statusFilter === 'archived' && !isArch) return false;
        const cat = p.category?.trim() || '默认分类';
        if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
        if (q) {
          const hay = `${p.title} ${cat} ${p.description || ''} ${(p.tags || []).join(' ')} ${p.latestMessage || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN');
        if (sortBy === 'assets') return (b.assetCount || 0) - (a.assetCount || 0);
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [projects, pendingDeleteIds, statusFilter, categoryFilter, deferredSearch, sortBy]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const p = await api.createProject({
        title: newTitle.trim(),
        category: newCategory.trim() || '默认分类',
        description: newDesc.trim(),
      });
      await refreshProjects();
      setCreateOpen(false);
      setNewTitle('');
      setNewCategory('');
      setNewDesc('');
      notify({ tone: 'success', title: `已创建项目「${p.title}」` });
      navigate(projectRoute(p));
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const openEdit = (p: ProjectSummary) => {
    setEditTarget(p);
    setEditTitle(p.title);
    setEditCategory(p.category || '');
    setEditDesc(p.description || '');
    setEditTags((p.tags || []).join(', '));
  };

  const saveEdit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!editTarget) return;
    try {
      await api.updateProject(editTarget.id, {
        title: editTitle.trim(),
        category: editCategory.trim(),
        description: editDesc.trim(),
        tags: editTags
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await refreshProjects();
      setEditTarget(null);
      notify({ tone: 'success', title: '项目信息已更新' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const openShare = (project: ProjectSummary) => setShareProject(project);

  const openRecovery = async () => {
    setRecoveryOpen(true);
    try {
      const [rec, sto] = await Promise.all([api.listRecovery(), api.getStorageReport()]);
      setSnapshots(rec.snapshots || []);
      setStorageInfo(sto);
    } catch {}
  };

  const handleBatchArchive = async (archived: boolean) => {
    const ids = Array.from(selectedIds);
    const settled = await Promise.allSettled(ids.map((id) => api.updateProjectFlags(id, { archived })));
    const okCount = settled.filter((r) => r.status === 'fulfilled').length;
    const failCount = settled.length - okCount;
    setSelectedIds(new Set());
    await refreshProjects();
    if (failCount === 0) {
      notify({ tone: 'success', title: archived ? `已归档 ${okCount} 个项目` : `已恢复 ${okCount} 个项目` });
    } else if (okCount > 0) {
      notify({ tone: 'warning', title: `成功 ${okCount} 个，${failCount} 个操作失败` });
    } else {
      notify({ tone: 'error', title: '批量操作失败，请稍后重试' });
    }
  };

  return (
    <div className="ms-page gd-projects">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={68} elevated initialAction="search" clickAction="wink" openQuickChat label="项目库 AI 助手" />
          <div>
            <h1>项目库</h1>
            <p>在同一项目中串联对话、图像暗房、网页编程、配音与工作流，支持分类标签、只读分享与 30 天时光机恢复。</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <TeamPanel/>
          <Button variant="secondary" onClick={openRecovery}>
            <History size={16} /> 时光机回收站
          </Button>
          <Button variant="secondary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> 新建项目
          </Button>
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="ms-filter-bar">
        <div className="ms-filter-row">
          <div className="ms-search-field">
            <Search size={16} className="ms-search-icon" aria-hidden="true" />
            <input
              className="ms-input ms-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索项目名称、分类、标签或最近对话…"
              aria-label="搜索项目"
            />
          </div>

          <SegmentedTabs
            ariaLabel="项目状态筛选"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'active', label: '使用中', count: projects.filter((p) => !p.archived).length },
              { value: 'archived', label: '已归档', count: projects.filter((p) => Boolean(p.archived)).length },
              { value: 'all', label: '全部', count: projects.length },
            ]}
          />

          <select
            className="ms-select"
            style={{ width: 'auto', minWidth: 132 }}
            aria-label="项目排序方式"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'title' | 'assets')}
          >
            <option value="updated">按最近更新</option>
            <option value="title">按名称排序</option>
            <option value="assets">按作品数量</option>
          </select>

          <SegmentedTabs
            ariaLabel="项目视图切换"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: '网格', icon: <LayoutGrid size={14} /> },
              { value: 'list', label: '列表', icon: <List size={14} /> },
              { value: 'board', label: '看板', icon: <Kanban size={14} /> },
            ]}
          />
        </div>

        {/* Category Filter Rail (ZERO raw "未定义"!) */}
        <div className="ms-chip-rail" role="group" aria-label="按分类筛选">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`ms-chip ${categoryFilter === cat ? 'is-active' : ''}`}
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
            >
              <span>{cat === 'all' ? '全部分类' : cat}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Batch Toolbar */}
      {selectedIds.size > 0 && (
        <div className="ms-batch-bar">
          <strong style={{ fontSize: '0.88rem' }}>已选择 {selectedIds.size} 个项目</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" variant="secondary" onClick={() => handleBatchArchive(true)}>
              <Archive size={14} /> 批量归档
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleBatchArchive(false)}>
              恢复使用
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              取消选择
            </Button>
          </div>
        </div>
      )}

      {/* Content */}
      {(loadError || projectsError) && filtered.length === 0 ? (
        <EmptyState
          icon={<FolderClosed size={34} />}
          title="项目列表加载失败"
          description={loadError || projectsError}
          action={
            <Button variant="primary" onClick={reloadProjects}>
              重新加载项目
            </Button>
          }
        />
      ) : refreshing && filtered.length === 0 ? (
        <CardGridSkeleton count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderClosed size={34} />}
          title="这里还没有符合条件的项目"
          description="新建一个项目开始创作，或者前往模板市场一键复刻精选作品集与海报配方。"
          action={
            <div style={{ display: 'flex', gap: 10 }}>
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus size={15} /> 新建项目
              </Button>
              <Button variant="secondary" onClick={() => navigate({ page: 'marketplace' })}>
                浏览模板市场
              </Button>
            </div>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="gd-library-results" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
          {filtered.map((p) => {
            const cat = p.category?.trim() || '默认分类';
            const checked = selectedIds.has(p.id);
            const hasCover = Boolean(p.thumbnail && !failedCoverIds.has(p.id));
            const rawSub = (p.latestMessage || p.description || '').trim();
            const subtitle = rawSub && rawSub !== p.title.trim() ? rawSub : '';
            return (
              <article key={p.id} className="ms-card ms-card-interactive ms-cv-card"
                data-selected={checked || undefined} data-removing={deleteTarget?.id === p.id || undefined}
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div
                  className="gd-project-cover"
                  style={{
                    height: hasCover ? 136 : 92,
                    background: 'linear-gradient(135deg, var(--brand-soft), var(--bg-subtle))',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                  }}
                  onClick={() => navigate(projectRoute(p))}
                >
                  {hasCover ? (
                    <img
                      src={`/api/projects/${encodeURIComponent(p.id)}/assets/${encodeURIComponent(p.thumbnail!)}/thumb?w=480`}
                      alt={p.title}
                      width={480}
                      height={270}
                      loading="lazy"
                      decoding="async"
                      onError={() => {
                        setFailedCoverIds((prev) => {
                          if (prev.has(p.id)) return prev;
                          const next = new Set(prev);
                          next.add(p.id);
                          return next;
                        });
                      }}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--brand)',
                        opacity: 0.55,
                      }}
                    >
                      <FolderClosed size={26} />
                    </div>
                  )}
                  <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6 }}>
                    <Badge tone="brand">{cat}</Badge>
                    {Boolean(p.pinned) && <Badge tone="bronze">已置顶</Badge>}
                  </div>
                  <button
                    type="button"
                    aria-pressed={checked}
                    aria-label={checked ? `取消选择 ${p.title}` : `选择 ${p.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(p.id);
                    }}
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: checked ? 'var(--brand)' : 'var(--bg-glass)',
                      color: checked ? 'var(--ink-on-brand)' : 'var(--ink-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <CheckSquare size={15} />
                  </button>
                </div>

                <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <button
                    type="button"
                    style={{ textAlign: 'left', fontWeight: 750, fontSize: '0.98rem' }}
                    onClick={() => navigate(projectRoute(p))}
                  >
                    {p.title}
                  </button>
                  {subtitle && (
                    <p className="ms-hint" style={{ margin: 0 }}>
                      {subtitle}
                    </p>
                  )}
                  <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    <span>
                      {p.taskCount} 任务 · {p.assetCount} 作品
                    </span>
                    <span>{formatRelativeTime(p.updatedAt)}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      style={{ flex: 1 }}
                      onClick={() => navigate(projectRoute(p))}
                    >
                      继续{projectRouteLabel(p)} <ArrowRight size={14} />
                    </Button>
                    <RowActionMenu
                      ariaLabel={`项目更多操作：${p.title}`}
                      actions={[
                        {
                          id: 'pin',
                          label: p.pinned ? '取消置顶' : '置顶项目',
                          icon: <Pin size={14} />,
                          onSelect: async () => {
                            try {
                              await api.updateProjectFlags(p.id, { pinned: !p.pinned });
                              await refreshProjects();
                              notify({ tone: 'info', title: p.pinned ? '已取消置顶' : `已置顶「${p.title}」` });
                            } catch (err) {
                              notify({ tone: 'error', title: '更新置顶状态失败', description: (err as Error).message });
                            }
                          },
                        },
                        {
                          id: 'edit',
                          label: '编辑信息与标签',
                          icon: <Edit3 size={14} />,
                          onSelect: () => openEdit(p),
                        },
                        {
                          id: 'share',
                          label: '公开只读分享',
                          icon: <Share2 size={14} />,
                          onSelect: () => openShare(p),
                        },
                        {
                          id: 'clone',
                          label: '复制项目副本',
                          icon: <Copy size={14} />,
                          onSelect: () => handleDuplicateProject(p),
                        },
                        {
                          id: 'snapshot',
                          label: '创建快照备份',
                          icon: <History size={14} />,
                          onSelect: async () => {
                            try {
                              await api.backupProject(p.id);
                              notify({ tone: 'success', title: `已为「${p.title}」创建完整快照备份` });
                            } catch (err) {
                              notify({ tone: 'error', title: (err as Error).message });
                            }
                          },
                        },
                        {
                          id: 'delete',
                          label: '移入回收站',
                          icon: <Trash2 size={14} />,
                          danger: true,
                          dividerBefore: true,
                          onSelect: () => setDeleteTarget(p),
                        },
                      ]}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : viewMode === 'list' ? (
        <div className="ms-table-wrap" role="region" aria-label="项目列表">
          <table className="ms-table ms-table-responsive">
            <thead>
              <tr>
                <th scope="col">项目名称</th>
                <th scope="col">分类</th>
                <th scope="col">任务 / 作品</th>
                <th scope="col">最近更新</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody className="gd-library-results">
              {filtered.map((p) => (
                <tr key={p.id} data-removing={deleteTarget?.id === p.id || undefined}>
                  <td data-label="项目名称">
                    <button
                      type="button"
                      style={{ fontWeight: 700, textAlign: 'left' }}
                      onClick={() => navigate(projectRoute(p))}
                    >
                      {p.title}
                    </button>
                  </td>
                  <td data-label="分类">
                    <Badge>{p.category?.trim() || '默认分类'}</Badge>
                  </td>
                  <td data-label="任务 / 作品">
                    {p.taskCount} / {p.assetCount}
                  </td>
                  <td data-label="最近更新">{formatRelativeTime(p.updatedAt)}</td>
                  <td data-label="操作">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button size="sm" variant="secondary" onClick={() => navigate(projectRoute(p))}>
                        继续{projectRouteLabel(p)}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => openShare(p)}>
                        分享
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => setDeleteTarget(p)}>
                        删除
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Kanban Board grouped by category */
        <div className="gd-library-results" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16, alignItems: 'start' }}>
          {categories
            .filter((c) => c !== 'all')
            .map((cat) => {
              const items = filtered.filter((p) => (p.category?.trim() || '默认分类') === cat);
              return (
                <div key={cat} className="ms-card" style={{ padding: 14, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{cat}</strong>
                    <Badge>{items.length}</Badge>
                  </div>
                  {items.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="ms-card ms-card-interactive"
                      style={{ padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }}
                      onClick={() => navigate(projectRoute(p))}
                    >
                      <strong style={{ fontSize: '0.88rem' }}>{p.title}</strong>
                      <span className="ms-hint">
                        {projectRouteLabel(p)} · {p.assetCount} 作品 · {formatRelativeTime(p.updatedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal open={createOpen} onOpenChange={setCreateOpen} title="新建创作项目" description="在同一项目内打通多工坊素材与对话">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="np-title">项目名称</label>
            <input id="np-title" className="ms-input" required maxLength={100} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="例如：2026 春季新品品牌站" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="np-cat">所属分类</label>
            <input id="np-cat" className="ms-input" maxLength={40} value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="例如：商业视觉、网页产品、品牌配音" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="np-desc">项目简介（选填）</label>
            <textarea id="np-desc" className="ms-textarea" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="记录目标受众、风格调性或交付要求" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button type="submit" variant="primary">创建并进入工作台</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Metadata Modal */}
      <Modal open={Boolean(editTarget)} onOpenChange={(v) => !v && setEditTarget(null)} title="编辑项目信息">
        <form onSubmit={saveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ep-title">名称</label>
            <input id="ep-title" className="ms-input" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ep-cat">分类</label>
            <input id="ep-cat" className="ms-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} placeholder="默认分类" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ep-desc">项目简介</label>
            <textarea
              id="ep-desc"
              className="ms-textarea"
              maxLength={300}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="补充项目目标、风格调性或交付说明"
            />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="ep-tags">标签（逗号分隔）</label>
            <input id="ep-tags" className="ms-input" value={editTags} onChange={(e) => setEditTags(e.target.value)} placeholder="海报, 响应式, 客户提案" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button variant="secondary" onClick={() => setEditTarget(null)}>取消</Button>
            <Button type="submit" variant="primary">保存更改</Button>
          </div>
        </form>
      </Modal>

      <ProjectShareDialog project={shareProject} onClose={() => setShareProject(null)} />

      {/* Delete Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`将「${deleteTarget?.title}」移入 30 天回收站？`}
        description="系统会自动打包生成校验快照并保留 30 天，期间可随时无损恢复全部对话、源码与素材。"
        confirmLabel="移入回收站"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          setPendingDeleteIds((prev) => new Set(prev).add(target.id));
          const timer = window.setTimeout(async () => {
            pendingDeleteTimersRef.current.delete(target.id);
            try {
              await api.deleteProject(target.id);
              await refreshProjects();
            } catch (err) {
              setPendingDeleteIds((prev) => {
                const next = new Set(prev);
                next.delete(target.id);
                return next;
              });
              notify({ tone: 'error', title: (err as Error).message });
            }
          }, 8000);
          pendingDeleteTimersRef.current.set(target.id, timer);
          orbPlay('ponder');
          notify({
            tone: 'info',
            title: `已移入回收站：${target.title}`,
            description: '8 秒内可随时撤销，之后自动保留在 30 天回收站。',
            actionLabel: '撤销',
            durationMs: 8000,
            onAction: () => {
              const t = pendingDeleteTimersRef.current.get(target.id);
              if (t) window.clearTimeout(t);
              pendingDeleteTimersRef.current.delete(target.id);
              setPendingDeleteIds((prev) => {
                const next = new Set(prev);
                next.delete(target.id);
                return next;
              });
              notify({ tone: 'success', title: `已撤销删除「${target.title}」` });
            },
          });
        }}
      />

      {/* Recovery & Storage Drawer */}
      <RightSheet
        open={recoveryOpen}
        onOpenChange={setRecoveryOpen}
        title="30 天回收站与存储空间"
        description="查看当前个人空间的存储分布，并一键恢复项目或误删作品"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {storageInfo && (
            <div className="ms-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <HardDrive size={16} style={{ color: 'var(--brand)' }} /> 存储概览
              </div>
              <div className="ms-hint">
                活跃项目（{storageInfo.projects.length}）：
                {formatBytes(storageInfo.projects.reduce((s, p) => s + p.bytes, 0))} · 回收站快照：
                {formatBytes(storageInfo.recoveryBytes)}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.9rem' }}>可恢复快照（{snapshots.length}）</strong>
            {snapshots.length === 0 ? (
              <div className="ms-hint">暂无可恢复的快照记录</div>
            ) : (
              snapshots.map((snap) => (
                <div key={snap.id} className="ms-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{snap.title}</div>
                    <div className="ms-hint">
                      {snap.kind === 'asset' ? '素材快照' : snap.kind === 'trash' ? '回收站项目' : '手动备份'} · {formatBytes(snap.bytes)} · {formatRelativeTime(snap.createdAt)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await api.restoreSnapshot(snap.id);
                        await refreshProjects();
                        notify({ tone: 'success', title: `已成功恢复「${snap.title}」` });
                      } catch (err) {
                        notify({ tone: 'error', title: (err as Error).message });
                      }
                    }}
                  >
                    恢复
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </RightSheet>
    </div>
  );
}
