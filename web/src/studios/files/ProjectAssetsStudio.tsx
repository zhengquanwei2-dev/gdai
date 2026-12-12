import React, { useMemo, useState } from 'react';
import { FolderOpen, Image as ImageIcon, LayoutDashboard, Mic, Search, Trash2, Upload } from 'lucide-react';
import { useRouter } from '../../core/router';
import type { ProjectDetail } from '../../core/types';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';
import { Button, EmptyState, SegmentedTabs, formatRelativeTime } from '../../ui/Primitives';
import { studioPath } from '../studioHandoff';
import { AssetCard, useAssetActions, useAssetUpload } from './AssetActions';
import { AssetInspector, AssetReuse } from './AssetInspector';
import { DownloadFile } from './AssetPreview';
import { assetKind, assetLabels } from './assetMedia';

const types = ['image', 'video', 'audio', 'document'] as const;

export function ProjectAssetsStudio({ project, onRefresh, active = true }: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
  active?: boolean;
}) {
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<'all' | typeof types[number]>('all');
  const [query, setQuery] = useState('');
  const [previewId, setPreviewId] = useState('');
  const upload = useAssetUpload(project.id, onRefresh);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return project.assets.filter((asset) =>
      (filter === 'all' || assetKind(asset) === filter) && asset.name.toLowerCase().includes(search),
    ).reverse();
  }, [project.assets, filter, query]);
  const actions = useAssetActions(filtered, onRefresh, `${project.id}/${filter}/${query}`);
  const all = project.assets.filter((file) => !actions.pending.has(file.id));
  const visible = filtered.filter((file) => !actions.pending.has(file.id));
  const preview = visible.find((item) => item.id === previewId);
  const counts = { image: 0, video: 0, audio: 0, document: 0, workflow: 0 };
  for (const file of all) counts[assetKind(file)]++;

  return (
    <div className="ms-page gd-files-page gd-project-files" {...upload.dropHandlers}>
      {upload.dragging && <div className="ms-page-dropzone"><Upload size={30} />松开以上传至「{project.title}」</div>}
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={54} elevated scene="files" initialAction="upload" waiting={upload.uploading} openQuickChat label="项目资产 AI 管家" />
          <h2>项目资产中枢（{all.length}）</h2>
        </div>
        {upload.button}
      </div>
      {upload.status}
      {!all.length ? (
        <div className="ms-assets-dropzone gd-file-empty">
          <FolderOpen size={34} aria-hidden="true" />
          <strong>拖入图片、视频、音频或文档</strong>
          <span className="ms-hint">工作室生成的素材也会保存在这里。</span>
          <div className="gd-file-actions">
            <Button size="sm" variant="secondary" onClick={() => navigate(studioPath(project.id, 'image'))}><ImageIcon size={14} />图像暗房</Button>
            <Button size="sm" variant="secondary" onClick={() => navigate(studioPath(project.id, 'speech'))}><Mic size={14} />配音台</Button>
            <Button size="sm" variant="secondary" onClick={() => navigate(studioPath(project.id, 'canvas'))}><LayoutDashboard size={14} />灵感白板</Button>
          </div>
        </div>
      ) : <>
        <div className="ms-filter-row">
          <SegmentedTabs ariaLabel="筛选项目资产类型" value={filter} onChange={setFilter}
            options={[
              { value: 'all', label: '全部', count: all.length },
              ...types.map((value) => ({ value, label: assetLabels[value], count: counts[value] })),
            ]} />
          <div className="ms-search-field">
            <Search size={16} className="ms-search-icon" aria-hidden="true" />
            <input type="search" className="ms-input ms-search-input" placeholder="搜索文件名…" aria-label="搜索项目资产文件名"
              value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        {actions.toolbar}
        {!visible.length ? (
          <EmptyState icon={<Search size={28} />} title="没有符合条件的资产" description="切换分类或清空搜索词后再试。"
            action={<Button variant="secondary" onClick={() => { setFilter('all'); setQuery(''); }}>重置筛选</Button>} />
        ) : (
          <div className="ms-assets-grid">
            {visible.map((file) => (
              <AssetCard key={file.id} file={file} files={all} checked={actions.selected.has(file.id)} cover={project.coverAssetId === file.id}
                removing={actions.removing.has(file.id)}
                toggle={() => actions.toggle(file.id)} open={() => setPreviewId(file.id)} details={formatRelativeTime(file.createdAt)}>
                <AssetReuse file={file} compact />
                <DownloadFile file={file} label="下载" />
                <Button aria-label={`删除 ${file.name}`} size="sm" variant="ghost" onClick={() => actions.setRemove([file])}><Trash2 size={14} /></Button>
              </AssetCard>
            ))}
          </div>
        )}
      </>}
      {active && preview && <AssetInspector key={preview.id} file={preview} files={visible} projectFiles={all}
        actions={actions} change={setPreviewId} onCover={project.coverAssetId === preview.id ? undefined : onRefresh} />}
      {active && actions.dialogs}
    </div>
  );
}
