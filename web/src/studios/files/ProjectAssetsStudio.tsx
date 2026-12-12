import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Maximize2,
  MessageSquare,
  Mic,
  Music,
  Play,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../core/api';
import { useRouter } from '../../core/router';
import { useAudioControl, useToast } from '../../core/store';
import type { Asset, ProjectDetail } from '../../core/types';
import { Badge, Button, EmptyState, SegmentedTabs, formatRelativeTime } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { pinAssetToProjectCanvas, setStudioHandoff } from '../studioHandoff';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';

type AssetFilter = 'all' | 'image' | 'audio' | 'doc';

function assetCategory(mime: string): 'image' | 'audio' | 'doc' {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  return 'doc';
}

export function ProjectAssetsStudio({
  project,
  onRefresh,
}: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
}) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { playTrack } = useAudioControl();

  const [filter, setFilter] = useState<AssetFilter>('all');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Asset | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(() => new Set());
  const pendingDeleteTimersRef = React.useRef<Map<string, number>>(new Map());
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const counts = useMemo(() => {
    let image = 0;
    let audio = 0;
    let doc = 0;
    for (const a of project.assets) {
      const cat = assetCategory(a.mime || '');
      if (cat === 'image') image++;
      else if (cat === 'audio') audio++;
      else doc++;
    }
    return { all: project.assets.length, image, audio, doc };
  }, [project.assets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...project.assets]
      .reverse()
      .filter((a) => {
        if (pendingDeleteIds.has(a.id)) return false;
        if (filter !== 'all' && assetCategory(a.mime || '') !== filter) return false;
        if (q && !a.name.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [project.assets, filter, query, pendingDeleteIds]);

  const selectedFilteredAssets = useMemo(
    () => filtered.filter((a) => selectedIds.has(a.id)),
    [filtered, selectedIds],
  );
  const allFilteredSelected = filtered.length > 0 && selectedFilteredAssets.length === filtered.length;

  const toggleSelectAsset = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const a of filtered) next.delete(a.id);
      } else {
        for (const a of filtered) next.add(a.id);
      }
      return next;
    });
  };

  const handleBatchDownload = () => {
    if (selectedFilteredAssets.length === 0) return;
    selectedFilteredAssets.forEach((asset, idx) => {
      window.setTimeout(() => {
        const a = document.createElement('a');
        a.href = asset.url;
        a.download = asset.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 220);
    });
    notify({
      tone: 'success',
      title: `已开始批量下载 ${selectedFilteredAssets.length} 份项目资产`,
      description: '浏览器将依次保存所选文件。',
    });
  };

  const uploadFiles = async (list: FileList | File[] | null) => {
    const files = list ? Array.from(list) : [];
    if (!files.length || uploading) return;
    setUploading(true);
    try {
      for (const f of files) {
        await api.uploadAsset(project.id, f);
      }
      notify({ tone: 'success', title: `已上传 ${files.length} 份素材至本项目资产库` });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '上传失败', description: (err as Error).message });
    } finally {
      setUploading(false);
    }
  };

  const openInImageStudio = (asset: Asset) => {
    setStudioHandoff({ projectId: project.id, target: 'image', assetId: asset.id });
    navigate({ page: 'studio', projectId: project.id, studio: 'image' });
  };

  const sendToChat = (asset: Asset) => {
    setStudioHandoff({ projectId: project.id, target: 'chat', assetId: asset.id });
    navigate({ page: 'studio', projectId: project.id, studio: 'chat' });
  };

  const pinToCanvas = async (asset: Asset) => {
    if (pinningId) return;
    setPinningId(asset.id);
    try {
      await pinAssetToProjectCanvas(project.id, asset);
      notify({
        tone: 'success',
        title: `已将「${asset.name}」贴入灵感白板`,
        actionLabel: '前往白板',
        onAction: () => navigate({ page: 'studio', projectId: project.id, studio: 'canvas' }),
      });
    } catch (err) {
      notify({ tone: 'error', title: '贴入白板失败', description: (err as Error).message });
    } finally {
      setPinningId(null);
    }
  };

  const setAsCover = async (asset: Asset) => {
    try {
      await api.updateProject(project.id, { coverAssetId: asset.id });
      notify({ tone: 'success', title: '已设为项目封面' });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  return (
    <div className="ms-page" style={{ overflowY: 'auto', flex: 1, minWidth: 0 }}>
      {project.assets.length === 0 ? (
        <div
          className={`ms-assets-dropzone ${dragOver ? 'is-dragover' : ''}`}
          style={{
            margin: 'auto',
            width: '100%',
            maxWidth: 680,
            padding: '36px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 14,
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            uploadFiles(e.dataTransfer.files);
          }}
        >
          <InlineOrbAvatar
            size={72}
            elevated
            scene="files"
            initialAction="upload"
            waiting={uploading}
            openQuickChat
            label="项目资产 AI 管家"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 460 }}>
            <h2 style={{ margin: 0, fontSize: '1.14rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <FolderOpen size={18} style={{ color: 'var(--brand)' }} aria-hidden="true" />
              项目资产中枢
            </h2>
            <p className="ms-hint" style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.6 }}>
              拖放本地图片、音频或参考文档到此处上传；在对话、图像暗房、配音台或工作流中生成的成品也会自动归档于此。
            </p>
          </div>
          <label className="ms-btn ms-btn-primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> {uploading ? '正在上传…' : '上传本地素材'}
            <input
              type="file"
              multiple
              hidden
              disabled={uploading}
              onChange={(e) => {
                uploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
            <span className="ms-hint" style={{ fontSize: '0.76rem' }}>或前往工坊创作：</span>
            <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId: project.id, studio: 'image' })}>
              <ImageIcon size={13} /> 图像暗房
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId: project.id, studio: 'speech' })}>
              <Mic size={13} /> 配音台
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId: project.id, studio: 'canvas' })}>
              <LayoutDashboard size={13} /> 灵感白板
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div
            className={`ms-assets-dropzone ${dragOver ? 'is-dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              uploadFiles(e.dataTransfer.files);
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                <InlineOrbAvatar
                  size={60}
                  elevated
                  scene="files"
                  initialAction="upload"
                  waiting={uploading}
                  openQuickChat
                  label="项目资产 AI 管家"
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                  <h2 style={{ margin: 0, fontSize: '1.12rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <FolderOpen size={18} style={{ color: 'var(--brand)' }} aria-hidden="true" />
                    项目资产中枢（{project.assets.length}）
                  </h2>
                  <span className="ms-hint" style={{ fontSize: '0.8rem' }}>
                    拖放本地图片、音频或参考文档到此处上传；任意成品均可一键送入图像暗房、灵感白板或对话继续精修。
                  </span>
                </div>
              </div>
              <label className="ms-btn ms-btn-primary ms-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> {uploading ? '正在上传…' : '上传本地素材'}
                <input
                  type="file"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={(e) => {
                    uploadFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Filter, Search & Batch Selection Bar */}
          <div className="ms-assets-toolbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <SegmentedTabs
              ariaLabel="筛选项目资产类型"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: '全部', count: counts.all },
                { value: 'image', label: '图片', count: counts.image, icon: <ImageIcon size={13} /> },
                { value: 'audio', label: '音频', count: counts.audio, icon: <Music size={13} /> },
                { value: 'doc', label: '文档', count: counts.doc, icon: <FileText size={13} /> },
              ]}
            />
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, maxWidth: '100%' }}>
              {filtered.length > 0 && (
                <>
                  <Button
                    size="sm"
                    variant={allFilteredSelected ? 'secondary' : 'ghost'}
                    onClick={toggleSelectAllFiltered}
                    aria-pressed={allFilteredSelected}
                  >
                    {allFilteredSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                    {allFilteredSelected ? '取消全选' : `全选 (${filtered.length})`}
                  </Button>
                  {selectedFilteredAssets.length > 0 && (
                    <>
                      <Button size="sm" variant="primary" onClick={handleBatchDownload}>
                        <Download size={14} /> 批量下载 ({selectedFilteredAssets.length})
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
                        清空选择
                      </Button>
                    </>
                  )}
                </>
              )}
              <div style={{ position: 'relative', flex: '0 0 auto', width: 'min(240px, 100%)', minWidth: 0 }}>
                <Search
                  size={14}
                  aria-hidden="true"
                  style={{ position: 'absolute', insetInlineStart: 10, insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
                />
                <input
                  className="ms-input"
                  style={{ paddingInlineStart: 32, paddingInlineEnd: query ? 28 : 10, minBlockSize: 36, fontSize: '0.84rem' }}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索文件名…"
                  aria-label="搜索项目资产文件名"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="清空搜索词"
                    onClick={() => setQuery('')}
                    style={{
                      position: 'absolute',
                      insetInlineEnd: 8,
                      insetBlockStart: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--ink-muted)',
                      display: 'inline-flex',
                      padding: 2,
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<Sparkles size={32} />}
              title="没有符合条件的资产"
              description="尝试切换全部分类或清空搜索词。"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter('all');
                    setQuery('');
                  }}
                >
                  重置筛选
                </Button>
              }
            />
          ) : (
        <div className="ms-assets-grid">
          {filtered.map((a, idx) => {
            const cat = assetCategory(a.mime || '');
            const isCover = project.coverAssetId === a.id;
            const isSelected = selectedIds.has(a.id);
            return (
              <article
                key={a.id}
                className="ms-card"
                style={{
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  borderColor: isSelected ? 'var(--brand)' : undefined,
                  boxShadow: isSelected ? '0 0 0 2px var(--brand)' : undefined,
                }}
              >
                <div
                  style={{
                    height: 152,
                    position: 'relative',
                    background: 'var(--bg-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {cat === 'image' ? (
                    <button
                      type="button"
                      aria-label={`预览图片 ${a.name}`}
                      onClick={() => setPreviewAsset(a)}
                      style={{ width: '100%', height: '100%', padding: 0, display: 'block', cursor: 'zoom-in' }}
                    >
                      <img
                        src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(a.id)}/thumb?w=400`}
                        alt={a.name}
                        loading={idx < 8 ? 'eager' : 'lazy'}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (a.url && img.dataset.fb !== '1') {
                            img.dataset.fb = '1';
                            img.src = a.url;
                          }
                        }}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </button>
                  ) : cat === 'audio' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                      <Music size={30} style={{ color: 'var(--brand)' }} aria-hidden="true" />
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => playTrack({ id: a.id, title: a.name, subtitle: project.title, src: a.url })}
                      >
                        <Play size={13} /> 立即试听
                      </Button>
                    </div>
                  ) : (
                    <FileText size={32} style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
                  )}
                  <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 24,
                        height: 24,
                        borderRadius: 'var(--radius-sm)',
                        background: isSelected ? 'var(--brand)' : 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
                        border: '1px solid var(--border-subtle)',
                        color: isSelected ? 'var(--ink-on-brand)' : 'var(--ink-primary)',
                        cursor: 'pointer',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectAsset(a.id)}
                        aria-label={`勾选资产 ${a.name}`}
                        style={{ width: 14, height: 14, accentColor: 'var(--brand)', cursor: 'pointer' }}
                      />
                    </label>
                    <Badge>{cat === 'image' ? '图片' : cat === 'audio' ? '音频' : '文档'}</Badge>
                    {isCover && <Badge tone="brand">封面</Badge>}
                  </div>
                  {cat === 'image' && (
                    <Button
                      size="icon"
                      variant="secondary"
                      aria-label={`大图查看 ${a.name}`}
                      onClick={() => setPreviewAsset(a)}
                      style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, minBlockSize: 30 }}
                    >
                      <Maximize2 size={13} />
                    </Button>
                  )}
                </div>

                <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <div style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '0.86rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={a.name}
                    >
                      {a.name}
                    </strong>
                    <span className="ms-hint" style={{ fontSize: '0.74rem' }}>
                      {formatRelativeTime(a.createdAt)}
                      {typeof a.metadata?.engine === 'string' ? ` · ${a.metadata.engine === 'comfy' ? '工作流生成' : 'AI 创作'}` : ''}
                    </span>
                  </div>

                  {/* Direct Cross-Studio Workflow Actions */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
                    {cat === 'image' && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => openInImageStudio(a)}>
                          <ImageIcon size={12} /> 暗房精修
                        </Button>
                        <Button size="sm" variant="ghost" disabled={pinningId === a.id} onClick={() => pinToCanvas(a)}>
                          <LayoutDashboard size={12} /> 贴入白板
                        </Button>
                      </>
                    )}
                    {cat === 'audio' && (
                      <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId: project.id, studio: 'speech' })}>
                        <Mic size={12} /> 配音台
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => sendToChat(a)}>
                      <MessageSquare size={12} /> 对话引用
                    </Button>
                    {cat === 'image' && !isCover && (
                      <Button size="sm" variant="ghost" onClick={() => setAsCover(a)}>
                        <Star size={12} /> 设为封面
                      </Button>
                    )}
                    <a className="ms-btn ms-btn-ghost ms-btn-sm" href={a.url} download={a.name} aria-label={`下载 ${a.name}`}>
                      <Download size={12} /> 下载
                    </a>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`删除 ${a.name}`}
                      onClick={() => setPendingDelete(a)}
                      style={{ marginInlineStart: 'auto', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(previewAsset)}
        onOpenChange={(v) => { if (!v) setPreviewAsset(null); }}
        title={previewAsset?.name || '图片预览'}
        description={previewAsset ? `归档于 ${formatRelativeTime(previewAsset.createdAt)}` : undefined}
        wide
      >
        {previewAsset && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', padding: 12, textAlign: 'center' }}>
              <img
                src={previewAsset.url}
                alt={previewAsset.name}
                style={{ maxWidth: '100%', maxHeight: '62dvh', objectFit: 'contain', borderRadius: 8 }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
              <Button variant="secondary" onClick={() => { setPreviewAsset(null); openInImageStudio(previewAsset); }}>
                <ImageIcon size={14} /> 送入图像暗房
              </Button>
              <Button variant="secondary" onClick={() => pinToCanvas(previewAsset)}>
                <LayoutDashboard size={14} /> 贴入灵感白板
              </Button>
              <Button variant="secondary" onClick={() => { setPreviewAsset(null); sendToChat(previewAsset); }}>
                <MessageSquare size={14} /> 发到对话引用
              </Button>
              <a className="ms-btn ms-btn-primary ms-btn-sm" href={previewAsset.url} download={previewAsset.name}>
                <Download size={14} /> 下载原图
              </a>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(v) => { if (!v) setPendingDelete(null); }}
        title="确认删除项目资产"
        description={`确定将「${pendingDelete?.name || ''}」移入回收站吗？删除后可在数据恢复中找回。`}
        confirmLabel="移入回收站"
        danger
        onConfirm={async () => {
          if (!pendingDelete) return;
          const target = pendingDelete;
          setPendingDelete(null);
          setPendingDeleteIds((prev) => new Set(prev).add(target.id));
          const timer = window.setTimeout(async () => {
            pendingDeleteTimersRef.current.delete(target.id);
            try {
              await api.deleteAsset(project.id, target.id);
              await onRefresh();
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
          notify({
            tone: 'info',
            title: `已移入回收站：${target.name}`,
            description: '8 秒内可随时撤销，之后自动归档至回收站。',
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
              notify({ tone: 'success', title: `已撤销删除「${target.name}」` });
            },
          });
        }}
      />
    </div>
  );
}
