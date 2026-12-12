import React, { useEffect, useMemo, useState } from 'react';
import { diffLines } from 'diff';
import { Download, ExternalLink, RotateCcw, Share2 } from 'lucide-react';
import { api, request } from '../../core/api';
import type { ProjectSourceFile, ProjectVersion } from '../../core/types';
import { Modal } from '../../ui/Modal';
import { Button, formatRelativeTime } from '../../ui/Primitives';

type Version = ProjectVersion & { files?: string[]; changedFiles?: string[] };

export function compareLines(before: string, after: string) {
  const changes = diffLines(before, after, { timeout: 60, stripTrailingCr: true });
  let added = 0;
  let removed = 0;
  for (const change of changes || []) {
    if (change.added) added += change.count;
    if (change.removed) removed += change.count;
  }
  return { added, removed, changes };
}

export function LineChanges({ diff }: { diff: ReturnType<typeof compareLines> }) {
  if (!diff.changes) return <p className="ms-hint">文件差异较大，请下载源码查看。</p>;
  if (!diff.added && !diff.removed) return <p className="ms-hint">两个版本的文件内容一致。</p>;
  let before = 1;
  let after = 1;
  return (
    <>
      <div className="gd-diff-summary"><span>新增 {diff.added} 行</span><span>移除 {diff.removed} 行</span></div>
      <div className="gd-diff-source" role="region" tabIndex={0} aria-label="代码逐行差异对比列表">
        {diff.changes.map((chunk, i) => {
          const oldStart = before;
          const newStart = after;
          if (!chunk.added) before += chunk.count;
          if (!chunk.removed) after += chunk.count;
          const lines = chunk.value.replace(/\n$/, '').split('\n');
          const limit = chunk.added || chunk.removed ? 400 : 8;
          const rest = Math.max(0, lines.length - limit);
          const displayed = rest ? [...lines.slice(0, limit / 2), ...lines.slice(-limit / 2)] : lines;
          return <React.Fragment key={i}>
            {displayed.map((line, j) => {
              const index = j >= limit / 2 ? j + rest : j;
              return <React.Fragment key={index}>
                {rest > 0 && j === limit / 2 && <div className="gd-diff-gap">省略 {rest} 行{limit === 8 ? '相同内容' : '改动'}</div>}
                <div className={chunk.added ? 'is-add' : chunk.removed ? 'is-del' : ''}>
                  <span>{chunk.added ? '' : oldStart + index}</span>
                  <span>{chunk.removed ? '' : newStart + index}</span>
                  <span>{chunk.added ? '+' : chunk.removed ? '−' : ''}</span>
                  <code>{line}</code>
                </div>
              </React.Fragment>;
            })}
          </React.Fragment>;
        })}
      </div>
    </>
  );
}

function versionPath(projectId: string, id: string) {
  return `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(id)}/source`;
}

export function VersionCompare({ projectId, files, activePath, dirtyCount, read, restore, share, close }: {
  projectId: string;
  files: ProjectSourceFile[];
  activePath: string;
  dirtyCount: number;
  read: (path: string) => Promise<string>;
  restore: (version: ProjectVersion) => Promise<void>;
  share: (version: ProjectVersion) => void;
  close: () => void;
}) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');
  const [path, setPath] = useState(activePath);
  const [error, setError] = useState('');
  const [diff, setDiff] = useState<ReturnType<typeof compareLines> | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const left = versions.find((v) => v.id === leftId);
  const right = versions.find((v) => v.id === rightId);
  const local = useMemo(() => files.map((file) => file.path), [files]);
  const paths = Array.from(new Set([...(left?.files || []), ...(right?.files || local)]));
  const current = paths.includes(path) ? path : paths[0];

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    api.listVersions(projectId).then(async ({ versions }) => {
      const items = await Promise.all(versions.map(async (version: Version) => {
        if (version.files) return version;
        const result = await request<{ files: ProjectSourceFile[] }>(versionPath(projectId, version.id));
        return { ...version, files: result.files.map((file) => file.path) };
      }));
      if (!alive) return;
      setVersions(items);
      setLeftId(items[0]?.id || '');
    }).catch((err) => {
      if (alive) setError((err as Error).message);
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [projectId, retry]);

  useEffect(() => {
    if (!left || !current) return;
    let alive = true;
    setDiff(null);
    setError('');
    const load = async (version: Version | undefined) => {
      if (!(version?.files || local).includes(current)) return '';
      if (!version) return read(current);
      const url = versionPath(projectId, version.id) + '/' + current.split('/').map(encodeURIComponent).join('/');
      return (await request<{ content: string }>(url)).content;
    };
    Promise.all([load(left), load(right)]).then(([from, to]) => {
      if (alive) setDiff(compareLines(from, to));
    }).catch((err) => { if (alive) setError((err as Error).message); });
    return () => { alive = false; };
  }, [left, right, current, projectId, local, read]);

  const versionLabel = (version: Version) => `v${version.number} · ${formatRelativeTime(version.createdAt)} · ${(version.summary || version.entry || '快照').slice(0, 50)}`;
  const restoreSelected = async () => {
    if (!left || busy) return;
    setBusy(true);
    try {
      await restore(left);
      close();
    } catch (err) {
      setError((err as Error).message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(open) => { if (!open && !busy) close(); }} title="版本对比" wide>
      {loading ? <p role="status">正在读取历史版本…</p> : !left ? (
        <div className="gd-version-empty">
          <p role="status">{error || '保存网页或完成一次生成后，可在这里查看版本。'}</p>
          {error && <Button size="sm" onClick={() => setRetry((v) => v + 1)}>重试</Button>}
        </div>
      ) : confirm ? (
        <div className="gd-version-confirm">
          <p>恢复 v{left.number} 会替换项目全部源码，并生成一次新的历史记录。{dirtyCount > 0 && `当前 ${dirtyCount} 个未保存的文件将丢失本地修改。`}</p>
          <div className="gd-version-actions">
            <Button disabled={busy} onClick={() => setConfirm(false)}>取消</Button>
            <Button disabled={busy} variant="danger" onClick={restoreSelected}>{busy ? '正在恢复…' : `确认恢复 v${left.number}`}</Button>
          </div>
        </div>
      ) : <div className="gd-versions">
        <div className="gd-version-pickers">
          <label>基准版本<select className="ms-input" value={leftId} onChange={(e) => {
            setLeftId(e.target.value);
            if (rightId === e.target.value) setRightId('');
          }}>
            {versions.map((v) => <option key={v.id} value={v.id}>{versionLabel(v)}</option>)}
          </select></label>
          <label>对比版本<select className="ms-input" value={rightId} onChange={(e) => setRightId(e.target.value)}>
            <option value="">当前工作区{dirtyCount ? `（${dirtyCount} 个草稿）` : ''}</option>
            {versions.filter((v) => v !== left).map((v) => <option key={v.id} value={v.id}>{versionLabel(v)}</option>)}
          </select></label>
        </div>
        <div className="gd-version-actions">
          {left.previewUrl && <a className="ms-btn ms-btn-secondary ms-btn-sm" target="_blank" rel="noopener noreferrer" href={left.previewUrl}><ExternalLink size={14} />预览 v{left.number}</a>}
          {left.downloadUrl && <a className="ms-btn ms-btn-ghost ms-btn-sm" href={left.downloadUrl}><Download size={14} />下载</a>}
          {left.entry && <Button size="sm" variant="ghost" onClick={() => share(left)}><Share2 size={14} />分享 v{left.number}</Button>}
          <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}><RotateCcw size={14} />恢复 v{left.number}</Button>
        </div>
        <label>对比文件<select className="ms-input" value={current} onChange={(e) => setPath(e.target.value)}>
          {paths.map((item) => {
            const status = !left.files?.includes(item) ? '（新增）' : !(right?.files || local).includes(item) ? '（删除）' : '';
            return <option key={item} value={item}>{item}{status}</option>;
          })}
        </select></label>
        {error ? <p role="alert" className="gd-page-warning">{error}</p> : diff ? <LineChanges diff={diff} /> : <p role="status">正在对比文件…</p>}
      </div>}
    </Modal>
  );
}
