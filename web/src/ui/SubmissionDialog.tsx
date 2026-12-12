import { useState, type FormEvent } from 'react';
import { Lock, Send } from 'lucide-react';
import { request } from '../core/api';
import { useAuth, useToast } from '../core/store';
import { playChime } from '../core/sound';
import type { PublicMarketplaceItem } from '../core/types';
import { Modal } from './Modal';
import { Button } from './Primitives';

type FileInfo = PublicMarketplaceItem['files'][number];
type License = PublicMarketplaceItem['license'];
type Delivery = {
  projectId: string;
  revision: number;
  files: Omit<FileInfo, 'url'>[];
  title?: string;
};

export interface Submission extends PublicMarketplaceItem {
  reviewRevision: number;
  reviewState: 'private' | 'pending' | 'approve' | 'reject' | 'withdrawn';
  attribution: 'anonymous' | 'profile' | 'alias';
  publishPrompt: boolean;
  publicFileIds: string[];
}

export const licenseNames = {
  display: '仅展示',
  remix: '允许站内复刻和修改提示词',
  assets: '允许站内复刻公开成品和公开提示词',
};

export const studioNames = {
  chat: '对话策划', image: '图像创作', code: '网页编程', speech: '多轨配音', workflow: '工作流',
};

export function SubmissionFiles({ files }: { files: FileInfo[] }) {
  return files.map((file) => (
    <details key={file.id} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <summary style={{ cursor: 'pointer' }}>{file.name}</summary>
      {file.mime.startsWith('image/') ? (
        <img src={file.url} loading="lazy" alt={file.name} style={{ maxWidth: '100%', maxHeight: 420 }} />
      ) : file.mime.startsWith('audio/') ? (
        <audio src={file.url} data-audio-title={file.name} controls preload="none" style={{ width: '100%' }} />
      ) : (
        <iframe title={file.name} loading="lazy" src={file.url} sandbox="" style={{ width: '100%', height: 260, border: 0, background: 'white' }} />
      )}
    </details>
  ));
}

export function DeliverySubmission(delivery: Delivery) {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}><Send size={16} /> 自愿投稿到发现页</button>
      {open && <SubmissionDialog delivery={delivery} onSaved={() => setSubmitted(true)} onClose={() => setOpen(false)} />}
      {submitted && <a href="/marketplace?mine=1">查看投稿进度或撤回</a>}
    </>
  );
}

export function SubmissionDialog({ item, delivery, onClose, onSaved }: {
  item?: Submission;
  delivery?: Delivery;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const { notify } = useToast();
  const active = item?.reviewState === 'pending' || item?.reviewState === 'approve';
  const [submitting, setSubmitting] = useState(Boolean(delivery) || active);
  const [title, setTitle] = useState(item?.title || delivery?.title || '');
  const [summary, setSummary] = useState(item?.summary || '');
  const [category, setCategory] = useState(item?.category || '个人创作');
  const [tags, setTags] = useState(item?.tags.join('，') || '');
  const [kind, setKind] = useState(item?.kind || (delivery?.files.some((file) => file.mime.startsWith('image/')) ? 'image' : 'chat'));
  const [prompt, setPrompt] = useState(String(item?.payload.prompt || ''));
  const [attribution, setAttribution] = useState<Submission['attribution']>(item?.attribution || 'anonymous');
  const [alias, setAlias] = useState(item?.attribution === 'alias' ? item.authorName : '');
  const [publishPrompt, setPublishPrompt] = useState(item?.publishPrompt || false);
  const [license, setLicense] = useState<License>(active ? item.license : 'display');
  const [allowIndexing, setAllowIndexing] = useState(active && item.allowIndexing);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>(item?.publicFileIds || []);
  const files = item?.files || delivery?.files.map((file) => ({ ...file, url: `/api/projects/${delivery.projectId}/assets/${file.id}` })) || [];
  const sharingPrompt = publishPrompt && Boolean(prompt.trim());
  const selectedLicense = (license === 'assets' && !selected.length) || (license === 'remix' && !sharingPrompt) ? 'display' : license;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request(item ? `/api/marketplace/${item.id}` : '/api/marketplace', {
        method: item ? 'PATCH' : 'POST',
        body: {
          title, summary, category, kind, tags: tags.split(/[,，\s]+/),
          visibility: submitting ? 'public' : 'private',
          payload: { ...item?.payload, studio: kind, prompt },
          reviewRevision: item?.reviewRevision,
          ...(delivery ? { projectId: delivery.projectId, sourceRevision: delivery.revision, assetIds: selected } : { fileIds: selected }),
          ...(submitting && { attribution, alias, publishPrompt: sharingPrompt, license: selectedLicense, allowIndexing, rightsConfirmed: confirmed }),
        },
      });
      playChime(submitting ? 'delivery' : 'create');
      notify({ tone: 'success', title: submitting ? '已送审，可在「我的创作」查看或撤回' : '已保存私人原稿' });
      onSaved();
      onClose();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(open) => !open && !busy && onClose()} title={delivery ? `投稿第 ${delivery.revision} 版成品` : item ? '编辑我的创作' : '新建个人模板'}
      description={active ? '提交修改后，旧版将下架。新版审核通过后公开。' : '投稿经审核通过后公开，可随时撤回。'}>
      <form onSubmit={save} style={{ display: 'grid', gap: 14, minWidth: 0 }}>
        {!delivery && (
          <label className="ms-field">可见范围
            <select className="ms-select" value={submitting ? 'public' : 'private'} onChange={(event) => { setSubmitting(event.target.value === 'public'); setConfirmed(false); }}>
              <option value="private">仅自己可见</option>
              <option value="public">自愿投稿到发现页</option>
            </select>
          </label>
        )}
        <label className="ms-field">作品名称
          <input className="ms-input" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className="ms-form-grid-2">
          <label className="ms-field">适用工坊
            <select className="ms-select" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
              {Object.entries(studioNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <label className="ms-field">分类
            <input className="ms-input" value={category} maxLength={32} onChange={(event) => setCategory(event.target.value)} />
          </label>
        </div>
        <label className="ms-field">标签（逗号分隔，最多 8 个）
          <input className="ms-input" value={tags} maxLength={200} onChange={(event) => setTags(event.target.value)} />
        </label>
        <label className="ms-field">{submitting ? '公开简介' : '简介'}
          <input className="ms-input" maxLength={300} value={summary} onChange={(event) => setSummary(event.target.value)} />
        </label>
        <label className="ms-field">提示词或脚本（选填）
          <textarea className="ms-textarea" rows={3} maxLength={12000} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
        </label>
        {submitting && <>
          <label><input type="checkbox" checked={publishPrompt} onChange={(event) => setPublishPrompt(event.target.checked)} /> 公开提示词或脚本</label>
          {files.length > 0 && (
            <fieldset style={{ minWidth: 0, display: 'grid', gap: 8, border: '1px solid var(--border-default)', borderRadius: 8 }}>
              <legend>公开成品（已选 {selected.length} 项）</legend>
              {files.map((file) => (
                <label key={file.id} style={{ overflowWrap: 'anywhere' }}>
                  <input type="checkbox" checked={selected.includes(file.id)} onChange={(event) => {
                    const checked = event.target.checked;
                    setSelected((prev) => checked ? [...prev, file.id] : prev.filter((id) => id !== file.id));
                  }} /> {file.name}
                </label>
              ))}
              <SubmissionFiles files={files.filter((file) => selected.includes(file.id))} />
            </fieldset>
          )}
          <label className="ms-field">公开署名
            <select className="ms-select" value={attribution} onChange={(event) => setAttribution(event.target.value as Submission['attribution'])}>
              <option value="anonymous">匿名创作者</option>
              <option value="profile">{user?.displayName || user?.username}（账号昵称）</option>
              <option value="alias">自定义署名</option>
            </select>
          </label>
          {attribution === 'alias' && <input aria-label="自定义署名" className="ms-input" required maxLength={32} value={alias} onChange={(event) => setAlias(event.target.value)} />}
          <label className="ms-field">复刻范围
            <select className="ms-select" value={selectedLicense} onChange={(event) => setLicense(event.target.value as License)}>
              <option value="display">{licenseNames.display}</option>
              {sharingPrompt && <option value="remix">{licenseNames.remix}</option>}
              {selected.length > 0 && <option value="assets">{licenseNames.assets}</option>}
            </select>
          </label>
          <label><input type="checkbox" checked={allowIndexing} onChange={(event) => setAllowIndexing(event.target.checked)} /> 允许搜索引擎收录公开作品页</label>
          <label><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> 我有权公开作品名称、分类、标签、简介及勾选内容，并同意以上授权范围。</label>
        </>}
        {error && <p role="alert" style={{ color: 'var(--danger)', margin: 0 }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Button onClick={onClose} disabled={busy}>取消</Button>
          <Button type="submit" variant="primary" disabled={busy || !title.trim() || (submitting && (!confirmed || Boolean(delivery && !selected.length)))}>
            {submitting ? <Send size={15} /> : <Lock size={15} />}
            {busy ? '正在保存…' : submitting ? active ? '提交重新审核' : '提交审核' : active ? '撤回并保存私人原稿' : '保存私人模板'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
