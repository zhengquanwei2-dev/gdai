import React, { useEffect, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Copy, Image as ImageIcon, LayoutDashboard, MessageSquare,
  Mic, Palette, Play, Star, Trash2, Workflow, ZoomIn, ZoomOut,
} from 'lucide-react';
import { api } from '../../core/api';
import { copyText } from '../../core/clipboard';
import { useRouter } from '../../core/router';
import { useAudioControl, useToast } from '../../core/store';
import type { Asset, ResourceItem } from '../../core/types';
import { extractImagePalette } from '../../ui/InteractiveFX';
import { Modal } from '../../ui/Modal';
import { Button, formatBytes, formatRelativeTime } from '../../ui/Primitives';
import { pinAssetToProjectCanvas, setStudioHandoff, studioPath } from '../studioHandoff';
import { AssetPreview, DownloadFile } from './AssetPreview';
import { assetKind, assetLabels } from './assetMedia';
import type { useAssetActions } from './AssetActions';

type FileItem = Asset | ResourceItem;

export function AssetReuse({ file, close, compact = false, onCover }: {
  file: FileItem;
  close?: () => void;
  compact?: boolean;
  onCover?: () => Promise<unknown>;
}) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const { projectId } = file;
  if (!projectId || ('available' in file && !file.available)) return null;
  const kind = assetKind(file);
  const go = (target: 'image' | 'chat' | 'workflow' | 'speech' | 'canvas') => {
    close?.();
    if (target !== 'speech' && target !== 'canvas') {
      setStudioHandoff({ projectId, source: 'files', target, assetId: file.id });
    }
    navigate(studioPath(projectId, target));
  };
  const pin = async () => {
    setBusy(true);
    try {
      await pinAssetToProjectCanvas(projectId, { ...file, projectId });
      notify({ tone: 'success', title: `已将「${file.name}」贴入灵感白板`, actionLabel: '前往白板', onAction: () => go('canvas') });
    } catch (err) {
      notify({ tone: 'error', title: '贴入白板失败', description: (err as Error).message });
    } finally { setBusy(false); }
  };
  const cover = async () => {
    setBusy(true);
    try {
      await api.updateProject(projectId, { coverAssetId: file.id });
      await onCover?.();
      notify({ tone: 'success', title: '已设为项目封面' });
    } catch (err) {
      notify({ tone: 'error', title: '设置封面失败', description: (err as Error).message });
    } finally { setBusy(false); }
  };
  return <>
    {kind === 'image' && <>
      <Button variant="secondary" size="sm" onClick={() => go('image')}><ImageIcon size={14} />暗房精修</Button>
      <Button variant="secondary" size="sm" disabled={busy} onClick={pin}><LayoutDashboard size={14} />贴入白板</Button>
      {!compact && <Button variant="secondary" size="sm" onClick={() => go('workflow')}><Workflow size={14} />工作流引用</Button>}
      {onCover && <Button variant="secondary" size="sm" disabled={busy} onClick={cover}><Star size={14} />设为封面</Button>}
    </>}
    {kind === 'audio' && <Button variant="secondary" size="sm" onClick={() => go('speech')}><Mic size={14} />配音台</Button>}
    {(!compact || kind !== 'image') && <Button variant="secondary" size="sm" onClick={() => go('chat')}><MessageSquare size={14} />对话引用</Button>}
  </>;
}

function ImageInspector({ file, images, change }: {
  file: FileItem;
  images: FileItem[];
  change: (id: string) => void;
}) {
  const { notify } = useToast();
  const [zoom, setZoom] = useState(1);
  const [palette, setPalette] = useState<string[]>([]);
  const index = images.findIndex((item) => item.id === file.id);
  const prev = images[index - 1];
  const next = images[index + 1];
  useEffect(() => {
    let alive = true;
    extractImagePalette(file.url, 5).then((colors) => { if (alive) setPalette(colors); }).catch(() => {});
    return () => { alive = false; };
  }, [file.url]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ArrowLeft' && prev) change(prev.id);
      else if (event.key === 'ArrowRight' && next) change(next.id);
      else if (['+', '='].includes(event.key)) setZoom((z) => Math.min(3, z + .25));
      else if (event.key === '-') setZoom((z) => Math.max(.5, z - .25));
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [change, prev, next]);
  const copyColor = async (hex: string) => {
    const copied = await copyText(hex);
    notify({ tone: copied ? 'success' : 'error', title: copied ? `已复制色值 ${hex}` : `复制失败，请手动复制 ${hex}` });
  };
  return <>
    <div className="gd-file-lightbox">
      <div style={{ width: `${zoom * 100}%`, marginInline: 'auto' }}>
        <AssetPreview file={file} />
      </div>
    </div>
    <div className="gd-file-actions">
      <Button size="sm" variant="secondary" disabled={!prev} onClick={() => change(prev.id)}><ChevronLeft size={14} />上一张</Button>
      <Button size="sm" variant="secondary" disabled={!next} onClick={() => change(next.id)}>下一张<ChevronRight size={14} /></Button>
      <Button size="icon" variant="ghost" aria-label="缩小" disabled={zoom <= .5} onClick={() => setZoom(zoom - .25)}><ZoomOut size={16} /></Button>
      <Button size="sm" variant="ghost" aria-label="重置缩放" onClick={() => setZoom(1)}>{zoom * 100}%</Button>
      <Button size="icon" variant="ghost" aria-label="放大" disabled={zoom >= 3} onClick={() => setZoom(zoom + .25)}><ZoomIn size={16} /></Button>
    </div>
    {palette.length > 0 && <div className="gd-file-actions">
      <Palette size={15} aria-label="主色卡" />
      {palette.map((hex) => <button key={hex} type="button" className="ms-swatch-btn" onClick={() => copyColor(hex)}>
        <span className="ms-swatch-dot" style={{ background: hex }} aria-hidden="true" />{hex}
      </button>)}
    </div>}
  </>;
}

export function AssetInspector({ file, files, projectFiles, change, actions, onCover }: {
  file: FileItem;
  files: FileItem[];
  projectFiles?: Asset[];
  change: (id: string) => void;
  actions: Pick<ReturnType<typeof useAssetActions>, 'openCopy' | 'setRemove'>;
  onCover?: () => Promise<unknown>;
}) {
  const { playTrack } = useAudioControl();
  const [related, setRelated] = useState<Asset[]>();
  const [relatedError, setRelatedError] = useState(false);
  const [retry, setRetry] = useState(0);
  const kind = assetKind(file);
  const available = !('available' in file && !file.available);
  const close = () => change('');
  const description = [assetLabels[kind], 'projectTitle' in file && file.projectTitle,
    'bytes' in file && formatBytes(file.bytes), formatRelativeTime(file.createdAt)].filter(Boolean).join(' · ');
  useEffect(() => {
    if (projectFiles || !file.projectId || (kind !== 'video' && kind !== 'audio')) return;
    // A filtered or paginated gallery may omit this project's poster and subtitle files.
    const controller = new AbortController();
    setRelatedError(false);
    api.getProject(file.projectId, { messageLimit: 1 }, controller.signal).then((project) => {
      if (!controller.signal.aborted) setRelated(project.assets);
    }).catch(() => { if (!controller.signal.aborted) setRelatedError(true); });
    return () => controller.abort();
  }, [file.projectId, projectFiles, kind, retry]);
  return (
    <Modal open title={file.name} description={description} wide onOpenChange={(open) => { if (!open) close(); }}>
      <div className="gd-file-stack">
        {kind === 'image'
          ? <ImageInspector key={file.id} file={file} images={files.filter((item) => assetKind(item) === 'image')} change={change} />
          : <AssetPreview file={file} files={projectFiles || related || files} />}
        {relatedError && <div role="alert" className="gd-file-retry">封面与字幕列表加载失败
          <Button size="sm" variant="secondary" onClick={() => setRetry((count) => count + 1)}>重试</Button>
        </div>}
        <div className="gd-file-actions">
          {kind === 'audio' && available && <Button size="sm" variant="secondary" onClick={() => {
            close();
            playTrack({ id: file.id, title: file.name, src: file.url });
          }}><Play size={14} />在全局播放器试听</Button>}
          <AssetReuse file={file} close={close} onCover={onCover} />
          <DownloadFile file={file} />
          {file.projectId && available && <Button size="sm" variant="secondary" onClick={() => { close(); actions.openCopy([file]); }}>
            <Copy size={14} />复制到其他项目
          </Button>}
          {file.projectId && <Button size="sm" variant="danger" onClick={() => { close(); actions.setRemove([file]); }}>
            <Trash2 size={14} />删除
          </Button>}
        </div>
        <details className="gd-file-description">
          <summary>文件信息</summary>
          <p className="ms-hint">{file.mime} · {new Date(file.createdAt).toLocaleString()}</p>
          {file.metadata && Object.keys(file.metadata).length > 0 && <pre className="gd-file-text">{JSON.stringify(file.metadata, null, 2)}</pre>}
        </details>
      </div>
    </Modal>
  );
}
