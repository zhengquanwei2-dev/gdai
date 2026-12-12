import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Maximize2,
  Music,
  Palette,
  Play,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api } from '../core/api';
import { copyText } from '../core/clipboard';
import { useAudioControl, useProjects, useToast } from '../core/store';
import type { ResourceItem } from '../core/types';
import {
  Badge,
  Button,
  EmptyState,
  SegmentedTabs,
  formatBytes,
  formatRelativeTime,
} from '../ui/Primitives';
import { extractImagePalette } from '../ui/InteractiveFX';
import { ConfirmModal, Modal, RightSheet } from '../ui/Modal';
import { CardGridSkeleton } from '../ui/Skeleton';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { JellyMascotMark } from '../ui/JellyMascotMark';
import { orbPlay } from '../orb/orbBridge';

export function ResourcesPage() {
  const { projects, refreshProjects } = useProjects();
  const { playTrack } = useAudioControl();
  const { notify } = useToast();

  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [failedImgIds, setFailedImgIds] = useState<Set<string>>(() => new Set());
  const initQuery = useMemo(() => new URLSearchParams(window.location.search), []);
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'audio' | 'document' | 'workflow'>(() => {
    const t = initQuery.get('type');
    return t === 'image' || t === 'audio' || t === 'document' || t === 'workflow' ? t : 'all';
  });
  const [projectFilter, setProjectFilter] = useState(() => initQuery.get('project') || '');
  const [search, setSearch] = useState(() => initQuery.get('q') || '');
  const deferredSearch = useDeferredValue(search);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(() => new Set());
  const pendingDeleteTimersRef = useRef<Map<string, { timer: number; projectId: string; id: string }>>(new Map());
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(() => (initQuery.get('view') === 'table' ? 'table' : 'grid'));

  // Commit any scheduled asset deletes immediately if the user navigates away or closes the tab
  useEffect(() => {
    const flushPendingDeletes = (useKeepalive: boolean) => {
      if (pendingDeleteTimersRef.current.size === 0) return;
      const entries = Array.from(pendingDeleteTimersRef.current.values());
      pendingDeleteTimersRef.current.clear();
      for (const entry of entries) {
        window.clearTimeout(entry.timer);
        if (useKeepalive && typeof fetch === 'function') {
          fetch(`/api/projects/${encodeURIComponent(entry.projectId)}/assets/${encodeURIComponent(entry.id)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { 'X-Moshu-Client': 'fusion-2' },
            keepalive: true,
          }).catch(() => {});
        } else {
          api.deleteAsset(entry.projectId, entry.id).catch(() => {});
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

  useEffect(() => {
    const qs = new URLSearchParams();
    if (typeFilter !== 'all') qs.set('type', typeFilter);
    if (projectFilter) qs.set('project', projectFilter);
    if (search.trim()) qs.set('q', search.trim());
    if (viewMode !== 'grid') qs.set('view', viewMode);
    const next = qs.toString() ? `${window.location.pathname}?${qs.toString()}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [typeFilter, projectFilter, search, viewMode]);
  const [uploadProjectId, setUploadProjectId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    name: string;
    pct: number;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [batchDeleteConfirmOpen, setBatchDeleteConfirmOpen] = useState(false);

  const [inspector, setInspector] = useState<ResourceItem | null>(null);
  const [lightboxItem, setLightboxItem] = useState<ResourceItem | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPalette, setLightboxPalette] = useState<string[]>([]);
  const [pageDragActive, setPageDragActive] = useState(false);

  const visibleResources = useMemo(
    () => resources.filter((r) => !pendingDeleteIds.has(r.id)),
    [resources, pendingDeleteIds],
  );
  const imageResources = useMemo(() => visibleResources.filter((r) => r.type === 'image'), [visibleResources]);

  useEffect(() => {
    if (!lightboxItem?.url) {
      setLightboxPalette([]);
      return;
    }
    setLightboxZoom(1);
    let alive = true;
    extractImagePalette(lightboxItem.url, 5).then((cols) => {
      if (alive) setLightboxPalette(cols);
    });
    return () => {
      alive = false;
    };
  }, [lightboxItem?.url]);
  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      const idx = imageResources.findIndex((x) => x.id === lightboxItem.id);
      if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        setLightboxItem(imageResources[idx - 1]);
      } else if (e.key === 'ArrowRight' && idx >= 0 && idx < imageResources.length - 1) {
        e.preventDefault();
        setLightboxItem(imageResources[idx + 1]);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setLightboxZoom((z) => Math.min(2.25, +(z + 0.25).toFixed(2)));
      } else if (e.key === '-') {
        e.preventDefault();
        setLightboxZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxItem, imageResources]);

  const [copyTargetProj, setCopyTargetProj] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ResourceItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.listGlobalResources({
        type: typeFilter === 'all' ? undefined : typeFilter,
        projectId: projectFilter || undefined,
        q: deferredSearch.trim() || undefined,
        limit: 80,
      });
      setResources(res.resources || []);
      setNextCursor(res.nextCursor || null);
    } catch (err) {
      const msg = (err as Error).message || '资产列表加载失败，请稍后重试';
      setLoadError(msg);
      notify({ tone: 'error', title: msg });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, projectFilter, deferredSearch, notify]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api.listGlobalResources({
        type: typeFilter === 'all' ? undefined : typeFilter,
        projectId: projectFilter || undefined,
        q: deferredSearch.trim() || undefined,
        limit: 80,
        cursor: nextCursor,
      });
      setResources((prev) => {
        const seen = new Set(prev.map((x) => `${x.type}-${x.id}`));
        const incoming = (res.resources || []).filter((x) => !seen.has(`${x.type}-${x.id}`));
        return [...prev, ...incoming];
      });
      setNextCursor(res.nextCursor || null);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message || '加载更多作品失败' });
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, typeFilter, projectFilter, deferredSearch, notify]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      load();
    }, deferredSearch ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [load, deferredSearch]);

  useEffect(() => {
    if (!uploadProjectId && projects.length > 0) setUploadProjectId(projects[0].id);
    if (!copyTargetProj && projects.length > 0) setCopyTargetProj(projects[0].id);
  }, [projects, uploadProjectId, copyTargetProj]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const pid = uploadProjectId || projects[0]?.id;
    if (!pid) {
      notify({ tone: 'warning', title: '请先创建一个项目再上传素材' });
      return;
    }
    const list = Array.from(files);
    setUploading(true);
    orbPlay('upload');
    try {
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        setUploadProgress({ current: i + 1, total: list.length, name: f.name, pct: 0 });
        await api.uploadAssetWithProgress(pid, f, (pct) => {
          setUploadProgress({ current: i + 1, total: list.length, name: f.name, pct });
        });
      }
      notify({ tone: 'success', title: `已上传 ${list.length} 份素材至云端资产库` });
      await load();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedItems = useMemo(
    () => visibleResources.filter((r) => selectedIds.has(r.id)),
    [visibleResources, selectedIds],
  );

  const handleBatchDownload = () => {
    const downloadable = selectedItems.filter((r) => r.url);
    if (downloadable.length === 0) {
      notify({ tone: 'warning', title: '所选资产暂无可下载链接' });
      return;
    }
    downloadable.forEach((item, idx) => {
      window.setTimeout(() => {
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name || `asset-${idx + 1}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 180);
    });
    notify({ tone: 'success', title: `已开始下载 ${downloadable.length} 份资产` });
  };

  const handleBatchDelete = async () => {
    const targets = selectedItems.filter((r) => r.projectId);
    if (targets.length === 0) {
      setBatchDeleteConfirmOpen(false);
      return;
    }
    setBatchDeleting(true);
    let okCount = 0;
    try {
      for (const item of targets) {
        try {
          await api.deleteAsset(item.projectId!, item.id);
          okCount += 1;
        } catch {}
      }
      setSelectedIds(new Set());
      setBatchDeleteConfirmOpen(false);
      notify({ tone: 'success', title: `已批量删除 ${okCount} 份云端资产` });
      await load();
    } finally {
      setBatchDeleting(false);
    }
  };

  return (
    <div
      className="ms-page"
      style={{ position: 'relative' }}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setPageDragActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setPageDragActive(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          setPageDragActive(false);
          handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {pageDragActive && (
        <div
          className="ms-page-dropzone"
          onDragLeave={() => setPageDragActive(false)}
          onClick={() => setPageDragActive(false)}
        >
          <Upload size={36} />
          <strong>松开鼠标，立即上传至当前云端资产库</strong>
          <span className="ms-hint">支持批量图片、音频、文档与工作流文件</span>
        </div>
      )}
      <div className="ms-page-head">
        <div className="ms-page-title-lockup" style={{ flex: '1 1 300px', minWidth: 0 }}>
          <InlineOrbAvatar size={68} elevated initialAction="upload" clickAction="search" openQuickChat label="云端资产 AI 助手" />
          <div style={{ minWidth: 0 }}>
            <h1>数字资产</h1>
            <p>跨项目集中管理图片、音频、文档与工作流素材，支持快速预览、在线试听与跨项目一键复用。</p>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            justifyContent: 'flex-end',
            marginLeft: 'auto',
            flexShrink: 0,
            maxWidth: '100%',
          }}
        >
          {projects.length > 0 && (
            <select
              className="ms-select"
              style={{ width: 'auto', minWidth: 132, maxWidth: 200 }}
              aria-label="选择上传归属项目"
              value={uploadProjectId}
              onChange={(e) => setUploadProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  传至：{p.title}
                </option>
              ))}
            </select>
          )}
          <label className="ms-btn ms-btn-primary" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <Upload size={15} /> {uploading ? '正在上传…' : '上传素材'}
            <input
              type="file"
              multiple
              hidden
              disabled={uploading}
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
          </label>
          <Button variant="secondary" onClick={load} disabled={loading} style={{ whiteSpace: 'nowrap' }}>
            <RefreshCw size={15} /> 刷新
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="ms-filter-bar">
        <div className="ms-filter-row">
          <div className="ms-search-field">
            <Search size={16} className="ms-search-icon" aria-hidden="true" />
            <input
              className="ms-input ms-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索素材名称或所属项目…"
              aria-label="搜索素材"
            />
          </div>

        <select
          className="ms-select"
          style={{ width: 'auto', minWidth: 150 }}
          aria-label="按所属项目筛选"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
        >
          <option value="">全部项目</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <SegmentedTabs
          ariaLabel="筛选资产类型"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: '全部' },
            { value: 'image', label: '图片' },
            { value: 'audio', label: '音频' },
            { value: 'document', label: '文档' },
            { value: 'workflow', label: '工作流' },
          ]}
        />

          <SegmentedTabs
            ariaLabel="视图模式"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: '画廊', icon: <LayoutGrid size={14} /> },
              { value: 'table', label: '明细', icon: <List size={14} /> },
            ]}
          />
        </div>
      </div>

      {/* Upload Progress Strip */}
      {uploadProgress && (
        <div
          className="ms-card"
          role="status"
          aria-live="polite"
          style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: '0.84rem' }}>
            <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              正在上传 ({uploadProgress.current}/{uploadProgress.total})：{uploadProgress.name}
            </strong>
            <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {uploadProgress.pct}%
            </span>
          </div>
          <progress className="ms-progress" max={100} value={uploadProgress.pct} aria-label="素材上传进度" />
        </div>
      )}

      {/* Batch Selection Bar */}
      {selectedItems.length > 0 && (
        <div
          className="ms-card"
          style={{
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            background: 'var(--brand-soft)',
            borderColor: 'var(--brand-border)',
          }}
        >
          <strong style={{ fontSize: '0.88rem' }}>已选中 {selectedItems.length} 份资产</strong>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" variant="secondary" onClick={() => setSelectedIds(new Set(visibleResources.map((r) => r.id)))}>
              全选当前页
            </Button>
            <Button size="sm" variant="primary" onClick={handleBatchDownload}>
              <Download size={14} /> 批量下载
            </Button>
            <Button size="sm" variant="danger" onClick={() => setBatchDeleteConfirmOpen(true)}>
              <Trash2 size={14} /> 批量删除
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              取消选择
            </Button>
          </div>
        </div>
      )}

      {loadError && visibleResources.length === 0 ? (
        <EmptyState
          icon={<Layers size={34} />}
          title="资产列表加载失败"
          description={loadError}
          action={
            <Button variant="primary" onClick={load}>
              <RefreshCw size={15} /> 重新加载
            </Button>
          }
        />
      ) : loading && visibleResources.length === 0 ? (
        <CardGridSkeleton count={8} />
      ) : visibleResources.length === 0 ? (
        <EmptyState
          icon={<Layers size={34} />}
          title="资产库还是空的"
          description="点击右上角「上传素材」或前往任意工坊生成图片与配音，作品会自动归档并生成高速缩略图。"
        />
      ) : viewMode === 'grid' ? (
        <div className="ms-resource-grid">
          {visibleResources.map((item, idx) => (
            <article
              key={`${item.type}-${item.id}`}
              className="ms-card ms-card-interactive ms-content-auto"
              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
              onClick={() => setInspector(item)}
            >
              <div
                style={{
                  height: 150,
                  background: 'var(--bg-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {item.type === 'image' && item.projectId && !failedImgIds.has(item.id) ? (
                  <img
                    src={`/api/projects/${encodeURIComponent(item.projectId)}/assets/${encodeURIComponent(item.id)}/thumb?w=400`}
                    alt={item.name}
                    width={400}
                    height={225}
                    decoding="async"
                    loading={idx < 8 ? 'eager' : 'lazy'}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (item.url && img.dataset.fallback !== '1') {
                        img.dataset.fallback = '1';
                        img.src = item.url;
                        return;
                      }
                      setFailedImgIds((prev) => {
                        if (prev.has(item.id)) return prev;
                        const next = new Set(prev);
                        next.add(item.id);
                        return next;
                      });
                    }}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : item.type === 'image' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: 'var(--ink-muted)' }}>
                    <JellyMascotMark size={48} mood="empty" />
                    <span style={{ fontSize: '0.75rem' }}>图片预览暂不可用</span>
                  </div>
                ) : item.type === 'audio' ? (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'radial-gradient(circle at 30% 25%, var(--brand-soft), var(--bg-subtle))',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <JellyMascotMark size={42} mood="happy" />
                      <Music size={24} style={{ color: 'var(--brand)' }} />
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        playTrack({ id: item.id, title: item.name, subtitle: item.projectTitle, src: item.url });
                      }}
                    >
                      <Play size={13} /> 立即播放
                    </Button>
                  </div>
                ) : item.type === 'workflow' ? (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'radial-gradient(circle at 50% 40%, var(--brand-soft), var(--bg-subtle))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    }}
                  >
                    <JellyMascotMark size={44} mood="thinking" />
                    <Workflow size={26} style={{ color: 'var(--brand)' }} />
                  </div>
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'linear-gradient(135deg, var(--bg-subtle), var(--brand-soft))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    }}
                  >
                    <JellyMascotMark size={42} mood="idle" />
                    <FileText size={24} style={{ color: 'var(--ink-muted)' }} />
                  </div>
                )}
                <Badge style={{ position: 'absolute', top: 8, left: 8 }}>
                  {item.type === 'image' ? '图片' : item.type === 'audio' ? '音频' : item.type === 'workflow' ? '工作流' : '文档'}
                </Badge>
                <button
                  type="button"
                  aria-label={selectedIds.has(item.id) ? `取消选择 ${item.name}` : `选择 ${item.name}`}
                  aria-pressed={selectedIds.has(item.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(item.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: selectedIds.has(item.id) ? 'var(--brand)' : 'var(--bg-glass)',
                    color: selectedIds.has(item.id) ? 'var(--ink-on-brand)' : 'var(--ink-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <CheckSquare size={14} />
                </button>
              </div>
              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <strong style={{ fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.name}
                </strong>
                <span className="ms-hint" style={{ fontSize: '0.76rem' }}>
                  {item.projectTitle} · {formatBytes(item.bytes)}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="ms-table-wrap" role="region" aria-label="全部云端资产列表">
          <table className="ms-table ms-table-responsive">
            <thead>
              <tr>
                <th scope="col">文件名</th>
                <th scope="col">类型</th>
                <th scope="col">归属项目</th>
                <th scope="col">体积</th>
                <th scope="col">创建时间</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleResources.map((item) => (
                <tr key={`${item.type}-${item.id}`}>
                  <td data-label="文件名">
                    <button type="button" style={{ fontWeight: 700, textAlign: 'left' }} onClick={() => setInspector(item)}>
                      {item.name}
                    </button>
                  </td>
                  <td data-label="类型">
                    <Badge>
                      {item.type === 'image' ? '图片' : item.type === 'audio' ? '音频' : item.type === 'workflow' ? '工作流' : '文档'}
                    </Badge>
                  </td>
                  <td data-label="归属项目">{item.projectTitle}</td>
                  <td data-label="体积">{formatBytes(item.bytes)}</td>
                  <td data-label="创建时间">{formatRelativeTime(item.createdAt)}</td>
                  <td data-label="操作">
                    <Button size="sm" variant="secondary" onClick={() => setInspector(item)}>
                      检查
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {nextCursor && visibleResources.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingBlock: 10 }}>
          <Button variant="secondary" disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? '正在加载更多作品…' : '加载更多作品'}
          </Button>
        </div>
      )}

      {/* Right Metadata & Preview Inspector */}
      <RightSheet
        open={Boolean(inspector)}
        onOpenChange={(v) => !v && setInspector(null)}
        title={inspector?.name || '资产详情'}
        description={inspector ? `${inspector.projectTitle} · ${formatBytes(inspector.bytes)}` : ''}
      >
        {inspector && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {inspector.type === 'image' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="ms-card" style={{ overflow: 'hidden', background: 'var(--bg-subtle)', minHeight: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {!failedImgIds.has(inspector.id) ? (
                    <img
                      src={inspector.url}
                      alt={inspector.name}
                      onError={() => {
                        setFailedImgIds((prev) => {
                          if (prev.has(inspector.id)) return prev;
                          const next = new Set(prev);
                          next.add(inspector.id);
                          return next;
                        });
                      }}
                      style={{ width: '100%', maxHeight: 340, objectFit: 'contain' }}
                    />
                  ) : (
                    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--ink-muted)' }}>
                      <ImageIcon size={34} />
                      <span className="ms-hint">该图片原文件暂不可用，可尝试重新生成或删除</span>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onClick={() => {
                      const target = inspector;
                      setInspector(null);
                      setLightboxItem(target);
                    }}
                  >
                    <Maximize2 size={14} /> 高清灯箱与色卡
                  </Button>
                  {inspector.projectId && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await api.updateProject(inspector.projectId!, { coverAssetId: inspector.id });
                          await refreshProjects();
                          notify({ tone: 'success', title: '已设为所属项目封面' });
                        } catch (err) {
                          notify({ tone: 'error', title: '设置封面失败', description: (err as Error).message });
                        }
                      }}
                    >
                      <Star size={14} /> 设为封面
                    </Button>
                  )}
                </div>
              </div>
            )}
            {inspector.type === 'audio' && (
              <Button variant="primary" onClick={() => playTrack({ id: inspector.id, title: inspector.name, src: inspector.url })}>
                <Play size={15} /> 在全局播放器试听
              </Button>
            )}
            <div className="ms-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.85rem' }}>
              <div><strong>MIME 类型：</strong>{inspector.mime}</div>
              <div><strong>所属项目：</strong>{inspector.projectTitle}</div>
              <div><strong>上传时间：</strong>{formatRelativeTime(inspector.createdAt)}</div>
              {Object.keys(inspector.metadata || {}).length > 0 && (
                <div>
                  <strong>元数据：</strong>
                  <pre tabIndex={0} style={{ margin: '6px 0 0', fontSize: '0.78rem', background: 'var(--bg-subtle)', padding: 10, borderRadius: 8, overflowX: 'auto' }}>
                    {JSON.stringify(inspector.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {inspector.type !== 'workflow' && projects.length > 0 && (
              <div className="ms-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: '0.88rem' }}>复制到其他项目</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select className="ms-select" value={copyTargetProj} onChange={(e) => setCopyTargetProj(e.target.value)} aria-label="选择目标项目">
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await api.copyResourceToProject(inspector.id, copyTargetProj);
                        notify({ tone: 'success', title: '素材已复制到目标项目' });
                        load();
                      } catch (err) {
                        notify({ tone: 'error', title: (err as Error).message });
                      }
                    }}
                  >
                    <Copy size={14} /> 复制
                  </Button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <a className="ms-btn ms-btn-secondary" href={inspector.url} download={inspector.name} style={{ flex: 1 }}>
                <Download size={15} /> 下载原文件
              </a>
              {inspector.projectId && (
                <Button variant="danger" onClick={() => setDeleteTarget(inspector)}>
                  <Trash2 size={15} /> 删除
                </Button>
              )}
            </div>
          </div>
        )}
      </RightSheet>

      {/* High-Res Image Lightbox Modal */}
      <Modal
        open={Boolean(lightboxItem)}
        onOpenChange={(v) => !v && setLightboxItem(null)}
        title={lightboxItem?.name || '高清灯箱'}
        description={lightboxItem ? `${lightboxItem.projectTitle} · ${formatBytes(lightboxItem.bytes)}` : ''}
        wide
      >
        {lightboxItem && (() => {
          const curIdx = imageResources.findIndex((x) => x.id === lightboxItem.id);
          const prevItem = curIdx > 0 ? imageResources[curIdx - 1] : null;
          const nextItem = curIdx >= 0 && curIdx < imageResources.length - 1 ? imageResources[curIdx + 1] : null;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="ms-lightbox-stage">
                <img
                  src={lightboxItem.url}
                  alt={lightboxItem.name}
                  className="ms-lightbox-img"
                  style={{ transform: `scale(${lightboxZoom})` }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Button size="sm" variant="secondary" disabled={!prevItem} onClick={() => prevItem && setLightboxItem(prevItem)}>
                    <ChevronLeft size={14} /> 上一张
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!nextItem} onClick={() => nextItem && setLightboxItem(nextItem)}>
                    下一张 <ChevronRight size={14} />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="缩小" onClick={() => setLightboxZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}>
                    <ZoomOut size={15} />
                  </Button>
                  <span className="ms-hint" style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(lightboxZoom * 100)}%</span>
                  <Button size="icon" variant="ghost" aria-label="放大" onClick={() => setLightboxZoom((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}>
                    <ZoomIn size={15} />
                  </Button>
                </div>
                {lightboxPalette.length > 0 && (
                  <div className="ms-palette-strip">
                    <span className="ms-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Palette size={13} /> 主色卡
                    </span>
                    {lightboxPalette.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className="ms-swatch-btn"
                        onClick={async () => {
                          const ok = await copyText(hex);
                          notify({
                            tone: ok ? 'success' : 'error',
                            title: ok ? `已复制色值 ${hex}` : `复制 ${hex} 失败，请手动复制`,
                          });
                        }}
                      >
                        <span className="ms-swatch-dot" style={{ background: hex }} aria-hidden="true" />
                        {hex}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`删除素材「${deleteTarget?.name}」？`}
        description="系统会自动在 30 天回收站中保留校验备份，可随时恢复。"
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!deleteTarget?.projectId) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          setInspector(null);
          setPendingDeleteIds((prev) => new Set(prev).add(target.id));
          const timer = window.setTimeout(async () => {
            pendingDeleteTimersRef.current.delete(target.id);
            try {
              await api.deleteAsset(target.projectId!, target.id);
              await load();
            } catch (err) {
              setPendingDeleteIds((prev) => {
                const next = new Set(prev);
                next.delete(target.id);
                return next;
              });
              notify({ tone: 'error', title: (err as Error).message });
            }
          }, 8000);
          pendingDeleteTimersRef.current.set(target.id, {
            timer,
            projectId: target.projectId!,
            id: target.id,
          });
          notify({
            tone: 'info',
            title: `素材已移入回收站：${target.name}`,
            description: '8 秒内可随时撤销。',
            actionLabel: '撤销',
            durationMs: 8000,
            onAction: () => {
              const entry = pendingDeleteTimersRef.current.get(target.id);
              if (entry) window.clearTimeout(entry.timer);
              pendingDeleteTimersRef.current.delete(target.id);
              setPendingDeleteIds((prev) => {
                const next = new Set(prev);
                next.delete(target.id);
                return next;
              });
              notify({ tone: 'success', title: `已撤销删除「${target.name}」` });
            },
          });
        }}
      />
      <ConfirmModal
        open={batchDeleteConfirmOpen}
        onOpenChange={(v) => !v && setBatchDeleteConfirmOpen(false)}
        title={`批量删除 ${selectedItems.length} 份云端资产？`}
        description="所选资产将从所属项目的云端存储中永久移除，无法恢复。"
        confirmLabel={batchDeleting ? '正在删除…' : '确认批量删除'}
        danger
        onConfirm={handleBatchDelete}
      />
    </div>
  );
}
