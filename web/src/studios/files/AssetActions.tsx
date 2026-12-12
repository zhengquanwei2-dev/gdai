import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, Image as ImageIcon, MessageSquare, Play, Trash2, Upload } from 'lucide-react';
import { useRouter } from '../../core/router';
import { setStudioHandoff, studioPath } from '../studioHandoff';
import { api } from '../../core/api';
import { useAudioControl, useProjects, useToast } from '../../core/store';
import type { Asset, ResourceItem } from '../../core/types';
import { Button, Badge } from '../../ui/Primitives';
import { ConfirmModal, Modal } from '../../ui/Modal';
import { orbPlay } from '../../orb/orbBridge';
import { AssetCover } from './AssetPreview';
import { assetKind, assetLabels } from './assetMedia';

type FileItem = Asset | ResourceItem;

export function useAssetUpload(projectId: string, refresh: () => Promise<void>) {
  const { notify } = useToast();
  const [progress, setProgress] = useState<{ label: string; percent: number }>();
  const [dragging, setDragging] = useState(false);
  const [failed, setFailed] = useState<File[]>([]);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => setFailed([]), [projectId]);
  const upload = async (files: File[]) => {
    if (!files.length || progress) return;
    if (!projectId) { notify({ tone: 'warning', title: '请先创建上传素材的项目' }); return; }
    const failures: File[] = [];
    setFailed([]);
    orbPlay('upload');
    let message = '';
    for (const [index, file] of files.entries()) {
      const label = `${index + 1}/${files.length} · ${file.name}`;
      setProgress({ label, percent: 0 });
      try {
        await api.uploadAssetWithProgress(projectId, file, (percent) => setProgress({ label, percent }));
      } catch (err) {
        failures.push(file);
        message ||= (err as Error).message;
      }
    }
    setFailed(failures);
    setProgress(undefined);
    notify({ tone: failures.length ? 'warning' : 'success', title: `已上传 ${files.length - failures.length} 份素材`, description: message });
    if (files.length > failures.length) await refreshRef.current();
  };
  const dropHandlers = {
    onDragOver(event: React.DragEvent) {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave(event: React.DragEvent) {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop(event: React.DragEvent) {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      setDragging(false);
      void upload(Array.from(event.dataTransfer.files));
    },
  };
  const picker = useRef<HTMLInputElement>(null);
  return {
    dropHandlers, dragging, uploading: Boolean(progress),
    button: <>
      <Button variant="primary" disabled={Boolean(progress)} onClick={() => picker.current?.click()}>
        <Upload size={15} />{progress ? '正在上传…' : '上传素材'}
      </Button>
      <input type="file" ref={picker} multiple hidden disabled={Boolean(progress)} onChange={(event) => {
        void upload(Array.from(event.target.files || []));
        event.target.value = '';
      }} />
    </>,
    status: <>
      {progress && <div className="gd-upload-progress" role="status">
        <span>{progress.label} · {progress.percent}%</span>
        <progress className="ms-progress" max={100} value={progress.percent} aria-label="素材上传进度" />
      </div>}
      {failed.length > 0 && <div role="alert" className="gd-file-actions">
        <span>{failed.length} 份上传失败</span>
        <Button variant="secondary" size="sm" onClick={() => upload(failed)}>重试上传</Button>
        <Button variant="ghost" size="sm" onClick={() => setFailed([])}>关闭</Button>
      </div>}
    </>,
  };
}

export function useAssetActions(items: FileItem[], refresh: () => Promise<void>, filterKey: string) {
  const { projects, refreshProjects } = useProjects();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [selected, setSelected] = useState(new Set<string>());
  const [remove, setRemove] = useState<FileItem[]>([]);
  const [copy, setCopy] = useState<FileItem[]>([]);
  const [destination, setDestination] = useState('');
  const [busy, setBusy] = useState(false);
  const [copyError, setCopyError] = useState('');
  const requests = useRef(new Map<string, string>());
  const [pending, setPending] = useState(new Set<string>());
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const timers = useRef(new Map<string, { timer: number; project: string }>());
  useEffect(() => {
    setSelected(new Set());
  }, [filterKey]);

  useEffect(() => {
    const flush = () => {
      for (const [id, entry] of timers.current) {
        window.clearTimeout(entry.timer);
        void fetch(`/api/projects/${encodeURIComponent(entry.project)}/assets/${encodeURIComponent(id)}`, {
          method: 'DELETE', credentials: 'same-origin', keepalive: true, headers: { 'X-Moshu-Client': 'fusion-2' },
        }).catch(() => {});
      }
      timers.current.clear();
    };
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, []);

  const selectedFiles = items.filter((item) => selected.has(item.id) && !pending.has(item.id));
  const downloadable = selectedFiles.filter((item) => item.url && !('available' in item && !item.available));
  const deletable = selectedFiles.filter((item) => item.projectId);
  const copyable = downloadable.filter((item) => item.projectId);
  const source = copyable[0]?.projectId;
  const canReuse = source && selectedFiles.length === copyable.length && copyable.every((file) => file.projectId === source);
  const reuse = (target: 'image' | 'chat') => {
    if (!source) return;
    setStudioHandoff({ projectId: source, source: 'files', target, assetIds: copyable.map((file) => file.id) });
    navigate(studioPath(source, target));
  };
  const visibleIds = items.filter((item) => !pending.has(item.id)).map((item) => item.id);
  const all = selectedFiles.length === visibleIds.length;
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const download = () => {
    downloadable.forEach((item, index) => window.setTimeout(() => {
      const link = document.createElement('a');
      link.href = item.url;
      link.download = item.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 180 * index));
  };
  const openCopy = (files: FileItem[]) => {
    setCopy(files);
    setCopyError('');
    const targets = projects.filter((project) => !project.archived && files.some((file) => file.projectId !== project.id));
    const other = targets.find((project) => files.every((file) => file.projectId !== project.id));
    setDestination(other?.id || targets[0]?.id || '');
  };
  const copyFiles = async () => {
    if (busy || !destination) return;
    setBusy(true);
    setCopyError('');
    const errors: FileItem[] = [];
    let reason = '';
    const incoming = copy.filter((file) => file.projectId !== destination);
    for (const file of incoming) {
      const key = `${destination}/${file.id}`;
      const requestId = requests.current.get(key) || `cp-${crypto.randomUUID()}`;
      requests.current.set(key, requestId);
      try {
        await api.copyResourceToProject(file.id, destination, requestId);
        requests.current.delete(key);
      } catch (err) {
        reason ||= (err as Error).message;
        errors.push(file);
      }
    }
    const completed = incoming.length - errors.length;
    setCopy(errors);
    setBusy(false);
    if (errors.length) setCopyError(`已复制 ${completed} 份，${errors.length} 份失败。${reason}`);
    else notify({ tone: 'success', title: `已复制 ${completed} 份素材到「${projects.find((p) => p.id === destination)?.title}」` });
    setSelected((current) => {
      const next = new Set(current);
      for (const file of incoming) if (!errors.includes(file)) next.delete(file.id);
      return next;
    });
    if (completed) {
      await refreshProjects();
      await refreshRef.current();
    }
  };
  const deleteFiles = async (files: FileItem[]) => {
    const failures: string[] = [];
    let reason = '';
    for (const file of files) {
      if (!file.projectId) continue;
      try { await api.deleteAsset(file.projectId, file.id); }
      catch (err) { failures.push(file.id); reason ||= (err as Error).message; }
    }
    if (failures.length) {
      notify({ tone: 'error', title: `${failures.length} 份素材删除失败`, description: reason });
      setSelected(new Set(failures));
    } else {
      setSelected((current) => {
        const next = new Set(current);
        for (const file of files) next.delete(file.id);
        return next;
      });
      notify({ tone: 'success', title: `${files.length} 份素材已移入回收站` });
    }
    await refreshRef.current();
    setPending((current) => {
      const next = new Set(current);
      files.forEach((file) => next.delete(file.id));
      return next;
    });
  };
  const confirmDelete = async () => {
    if (busy || !remove.length) return;
    const [file] = remove;
    if (remove.length > 1) {
      setBusy(true);
      try { await deleteFiles(remove); }
      finally { setBusy(false); }
      return;
    }
    if (!file.projectId) return;
    setPending((current) => new Set(current).add(file.id));
    const timer = window.setTimeout(() => {
      timers.current.delete(file.id);
      void deleteFiles([file]);
    }, 8000);
    timers.current.set(file.id, { timer, project: file.projectId });
    notify({ tone: 'info', title: `即将移入回收站 · ${file.name}`, actionLabel: '撤销', durationMs: 8000,
      onAction: () => {
        if (!timers.current.delete(file.id)) return;
        window.clearTimeout(timer);
        setPending((current) => { const next = new Set(current); next.delete(file.id); return next; });
      },
    });
  };

  return {
    selected, toggle, pending, openCopy, setRemove,
    removing: new Set(remove.map((file) => file.id)),
    toolbar: visibleIds.length > 0 && <div className={selectedFiles.length ? 'ms-batch-bar gd-file-actions' : 'gd-file-actions'}>
      <label className="gd-file-check">
        <input type="checkbox" checked={all} onChange={() => setSelected(new Set(all ? [] : visibleIds))} />
        {all ? '取消全选' : '全选已加载'} · {selectedFiles.length}/{visibleIds.length}
      </label>
      {selectedFiles.length > 0 && <>
        <Button size="sm" variant="secondary" disabled={!downloadable.length} onClick={download}><Download size={14} />批量下载 ({downloadable.length})</Button>
        <Button size="sm" variant="secondary" disabled={!copyable.length} onClick={() => openCopy(copyable)}><Copy size={14} />复制到项目 ({copyable.length})</Button>
        {canReuse && <Button size="sm" variant="secondary" onClick={() => reuse('chat')}><MessageSquare size={14} />对话引用</Button>}
        {canReuse && copyable.length <= 16 && copyable.every((item) => assetKind(item) === 'image') && (
          <Button size="sm" variant="secondary" onClick={() => reuse('image')}><ImageIcon size={14} />暗房精修</Button>
        )}
        <Button size="sm" variant="danger" disabled={!deletable.length} onClick={() => setRemove(deletable)}><Trash2 size={14} />批量删除 ({deletable.length})</Button>
        <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>清空选择</Button>
      </>}
    </div>,
    dialogs: <>
      <Modal open={copy.length > 0} title="复制到其他项目" description={`已选 ${copy.length} 份素材`}
        onOpenChange={(open) => { if (!open && !busy) setCopy([]); }}>
        <div className="gd-file-stack">
          <select aria-label="选择目标项目" className="ms-select" disabled={busy} value={destination} onChange={(event) => setDestination(event.target.value)}>
            <option value="" disabled>选择目标项目</option>
            {projects.filter((project) => !project.archived).map((project) => (
              <option key={project.id} value={project.id} disabled={copy.every((item) => item.projectId === project.id)}>{project.title}</option>
            ))}
          </select>
          {destination && copy.some((item) => item.projectId === destination) && (
            <span className="ms-hint">已在目标项目的素材将自动跳过。</span>
          )}
          {!destination && <span className="ms-hint">请选择其他项目作为目标。</span>}
          {copyError && <span role="alert">{copyError}</span>}
          <Button variant="primary" disabled={busy || !destination} onClick={copyFiles}>
            <Copy size={15} />{busy ? '正在复制…' : copyError ? '重试失败项' : '确认复制'}
          </Button>
        </div>
      </Modal>
      <ConfirmModal open={remove.length > 0} danger busy={busy} onOpenChange={(open) => { if (!open && !busy) setRemove([]); }}
        title={remove.length === 1 ? `删除「${remove[0].name}」？` : `删除 ${remove.length} 份素材？`}
        description={`${remove.slice(0, 3).map((file) => file.name).join('、')}${remove.length > 3 ? '等' : ''} 将移入回收站，可在数据恢复中找回。`}
        confirmLabel="移入回收站" onConfirm={confirmDelete} />
    </>,
  };
}

export function AssetCard({ file, files, checked, removing, toggle, open, details, cover, children }: {
  file: FileItem; files: FileItem[]; checked: boolean; toggle: () => void; open: () => void;
  details: string; cover?: boolean; removing?: boolean; children?: React.ReactNode;
}) {
  const { playTrack } = useAudioControl();
  const kind = assetKind(file);
  return (
    <article data-removing={removing || undefined} className={`ms-card gd-file-card${checked ? ' is-checked' : ''}`}>
      <div className="gd-file-visual">
        <AssetCover file={file} files={files} onOpen={open} />
        <div className="gd-file-badges"><Badge>{assetLabels[kind]}</Badge>{cover && <Badge tone="brand">封面</Badge>}</div>
        <label className="gd-file-mark">
          <input type="checkbox" aria-label={`勾选资产 ${file.name}`} checked={checked} onChange={toggle} />
        </label>
        {kind === 'audio' && !('available' in file && !file.available) && (
          <Button size="sm" variant="secondary" className="gd-audio-quick" onClick={() => playTrack({ id: file.id, title: file.name, src: file.url })}>
            <Play size={13} />立即试听
          </Button>
        )}
      </div>
      <button type="button" className="gd-file-caption" title={file.name} onClick={open}>
        <strong>{file.name}</strong><span className="ms-hint">{details}</span>
      </button>
      {children && <div className="gd-file-actions gd-card-actions">{children}</div>}
    </article>
  );
}
