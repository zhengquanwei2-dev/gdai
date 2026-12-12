import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, LayoutGrid, List, RefreshCw, Search, Upload } from 'lucide-react';
import { api } from '../core/api';
import { useProjects } from '../core/store';
import type { ResourceItem } from '../core/types';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { AssetCard, useAssetActions, useAssetUpload } from '../studios/files/AssetActions';
import { AssetInspector } from '../studios/files/AssetInspector';
import { assetKind, assetLabels } from '../studios/files/assetMedia';
import { Badge, Button, EmptyState, SegmentedTabs, formatBytes, formatRelativeTime } from '../ui/Primitives';
import { CardGridSkeleton } from '../ui/Skeleton';
import '../studios/studioMotion.css';
import './libraryMotion.css';

const types = ['image', 'video', 'audio', 'document', 'workflow'] as const;

export function ResourcesPage() {
  const { projects, refreshProjects } = useProjects();
  const query = useMemo(() => new URLSearchParams(window.location.search), []);
  const [type, setType] = useState<'all' | ResourceItem['type']>(() => types.find((value) => value === query.get('type')) || 'all');
  const [projectId, setProjectId] = useState(() => query.get('project') || '');
  const [search, setSearch] = useState(() => query.get('q') || '');
  const [view, setView] = useState<'grid' | 'table'>(() => query.get('view') === 'table' ? 'table' : 'grid');
  const [uploadProjectId, setUploadProjectId] = useState(projectId);
  const [previewId, setPreviewId] = useState('');
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState<'list' | 'more' | null>('list');
  const [error, setError] = useState<{ message: string; cursor?: string }>();
  const sequence = useRef(0);
  const activeProjects = projects.filter((item) => !item.archived);
  const destination = activeProjects.find((item) => item.id === uploadProjectId) || activeProjects[0];
  const filters = useMemo(() => ({ type: type === 'all' ? undefined : type, projectId: projectId || undefined,
    q: search.trim() || undefined, limit: 80 }), [type, projectId, search]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries({ type: filters.type, project: filters.projectId, q: filters.q, view: view === 'grid' ? '' : view })) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${params.size ? `?${params}` : ''}${window.location.hash}`);
  }, [filters, view]);

  const load = useCallback(async (cursor?: string) => {
    const request = ++sequence.current;
    setLoading(cursor ? 'more' : 'list');
    setError(undefined);
    try {
      const page = await api.listGlobalResources({ ...filters, cursor });
      if (request !== sequence.current) return;
      setResources((current) => {
        if (!cursor) return page.resources;
        const seen = new Set(current.map((file) => file.id));
        return [...current, ...page.resources.filter((file) => !seen.has(file.id))];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (request === sequence.current) setError({ message: (err as Error).message || '素材加载失败，请重试', cursor });
    } finally {
      if (request === sequence.current) setLoading(null);
    }
  }, [filters]);
  useEffect(() => {
    setResources([]);
    setNextCursor(null);
    setLoading('list');
    setError(undefined);
    const timer = window.setTimeout(() => void load(), filters.q ? 220 : 0);
    return () => {
      window.clearTimeout(timer);
      sequence.current++;
    };
  }, [load, filters.q]);

  const upload = useAssetUpload(destination?.id || '', load);
  const actions = useAssetActions(resources, load, JSON.stringify(filters));
  const visible = resources.filter((file) => !actions.pending.has(file.id));
  const preview = visible.find((file) => file.id === previewId);
  const filtered = filters.type || filters.projectId || filters.q;

  return (
    <div className="ms-page gd-files-page" {...upload.dropHandlers}>
      {upload.dragging && <div className="ms-page-dropzone"><Upload size={36} />{destination ? `松开以上传至「${destination.title}」` : '请先创建项目'}</div>}
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={60} elevated initialAction="upload" clickAction="search" openQuickChat label="云端资产 AI 助手" />
          <h1>数字资产</h1>
        </div>
        <div className="gd-file-actions">
          {destination && (
            <select className="ms-select" aria-label="选择上传归属项目" value={destination.id} disabled={upload.uploading}
              onChange={(event) => setUploadProjectId(event.target.value)}>
              {activeProjects.map((item) => <option key={item.id} value={item.id}>传至：{item.title}</option>)}
            </select>
          )}
          {upload.button}
          <Button variant="secondary" onClick={() => load()} disabled={Boolean(loading)}><RefreshCw size={15} />刷新</Button>
        </div>
      </div>
      {upload.status}
      <div className="ms-filter-bar">
        <div className="ms-filter-row">
          <div className="ms-search-field">
            <Search size={16} className="ms-search-icon" aria-hidden="true" />
            <input type="search" className="ms-input ms-search-input" value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索素材名称或所属项目…" aria-label="搜索素材" />
          </div>
          <select className="ms-select" aria-label="按所属项目筛选" value={projectId} onChange={(event) => {
            setProjectId(event.target.value);
            if (event.target.value && !upload.uploading) setUploadProjectId(event.target.value);
          }}>
            <option value="">全部项目</option>
            {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          <SegmentedTabs ariaLabel="筛选资产类型" value={type} onChange={setType}
            options={[{ value: 'all', label: '全部' }, ...types.map((value) => ({ value, label: assetLabels[value] }))]} />
          <SegmentedTabs ariaLabel="视图模式" value={view} onChange={setView} options={[
            { value: 'grid', label: '画廊', icon: <LayoutGrid size={14} /> },
            { value: 'table', label: '明细', icon: <List size={14} /> },
          ]} />
        </div>
      </div>
      {actions.toolbar}
      {error && <div className="gd-file-retry" role="alert">{error.message}
        <Button variant="secondary" onClick={() => load(error.cursor)}><RefreshCw size={14} />重新加载</Button>
      </div>}
      {!visible.length ? loading ? <CardGridSkeleton count={8} /> : !error && (
        <EmptyState icon={<Layers size={34} />} title={filtered ? '没有符合条件的资产' : '资产库还是空的'}
          description={filtered ? '清空搜索词或切换项目后再试。' : '上传图片、视频、音频、字幕或文档。工作室生成的作品也会保存在这里。'}
          action={filtered ? <Button variant="secondary" onClick={() => { setSearch(''); setType('all'); setProjectId(''); }}>重置筛选</Button> : undefined} />
      ) : view === 'grid' ? (
        <div className="ms-resource-grid gd-library-results">
          {visible.map((file) => (
            <AssetCard key={file.id} file={file} files={visible} checked={actions.selected.has(file.id)} toggle={() => actions.toggle(file.id)}
              removing={actions.removing.has(file.id)}
              open={() => setPreviewId(file.id)} details={`${file.projectTitle} · ${formatBytes(file.bytes)}`} />
          ))}
        </div>
      ) : (
        <div className="ms-table-wrap" role="region" aria-label="全部云端资产列表">
          <table className="ms-table ms-table-responsive">
            <thead><tr>{['文件名', '类型', '归属项目', '体积', '创建时间', '操作'].map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
            <tbody className="gd-library-results">
              {visible.map((file) => (
                <tr key={file.id} data-selected={actions.selected.has(file.id) || undefined} data-removing={actions.removing.has(file.id) || undefined}>
                  <td data-label="文件名">
                    <div className="gd-file-check">
                      <input type="checkbox" aria-label={`勾选资产 ${file.name}`} checked={actions.selected.has(file.id)} onChange={() => actions.toggle(file.id)} />
                      <button type="button" onClick={() => setPreviewId(file.id)}>{file.name}</button>
                    </div>
                  </td>
                  <td data-label="类型"><Badge>{assetLabels[assetKind(file)]}</Badge></td>
                  <td data-label="归属项目">{file.projectTitle}</td>
                  <td data-label="体积">{formatBytes(file.bytes)}</td>
                  <td data-label="创建时间">{formatRelativeTime(file.createdAt)}</td>
                  <td data-label="操作"><Button size="sm" variant="secondary" onClick={() => setPreviewId(file.id)}>预览</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextCursor && !error && <Button variant="secondary" disabled={Boolean(loading)} onClick={() => load(nextCursor)}>
        {loading === 'more' ? '正在加载…' : '加载更多作品'}
      </Button>}
      {preview && <AssetInspector key={preview.id} file={preview} files={visible} change={setPreviewId} actions={actions} onCover={refreshProjects} />}
      {actions.dialogs}
    </div>
  );
}
