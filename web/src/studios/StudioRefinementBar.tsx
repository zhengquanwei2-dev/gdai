import { useEffect, useState } from 'react';
import { ArrowLeft, Check, FileUp, RefreshCw } from 'lucide-react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import type { ProjectDetail } from '../core/types';
import { readRefinement, returnRefinement, type RefinementCandidate } from '../production/refinement';
import { Modal } from '../ui/Modal';
import { Button, formatShortDateTime } from '../ui/Primitives';

type Target = RefinementCandidate['target'];
type Refinement = NonNullable<ReturnType<typeof readRefinement>>;

const labels: Record<Target, string> = {
  copy: '主文案', social: '社交文案', script: '口播稿', image: '图片', voice: '配音', page: '互动网页',
};

export function StudioRefinementBar({ project }: { project: ProjectDetail }) {
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  if (!new URLSearchParams(location.search).has('refinement')) return null;
  const order = readRefinement(project.id);
  return (
    <div className="ms-refine-bar">
      <Button size="sm" variant="ghost" onClick={() => navigate({ page: 'produce', projectId: project.id })}>
        <ArrowLeft size={14} /> 返回创作单
      </Button>
      {order ? (
        <>
          <span className="ms-refine-title">{order.title || project.title}</span>
          <strong>第 {order.revision} 版</strong>
          <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
            <FileUp size={14} /> 回传精修结果
          </Button>
          {open && <RefinementDialog key={order.id} project={project} order={order} onClose={() => setOpen(false)} />}
        </>
      ) : <span>精修单已失效，请从创作单重新进入。</span>}
    </div>
  );
}

function RefinementDialog({ project, order, onClose }: {
  project: ProjectDetail;
  order: Refinement;
  onClose: () => void;
}) {
  const { navigate } = useRouter();
  const [target, setTarget] = useState<Target>(order.target);
  const [text, setText] = useState('');
  const [html, setHtml] = useState('');
  const [imageId, setImageId] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [script, setScript] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const media = target === 'image' || target === 'voice';
  const audio = target === 'voice';
  const format = audio ? /^audio\/(mpeg|mp3|wav|x-wav)$/ : /^image\/(png|jpeg|webp|gif)$/;
  const assets = media ? project.assets.filter((a) => format.test(a.mime)).reverse() : [];
  const selectedId = audio ? voiceId : imageId;
  const selected = assets.find((a) => a.id === selectedId);
  const replies = project.messages.filter((m) => m.role === 'assistant' && m.content.trim()).reverse();
  const value = target === 'page' ? html : audio ? script : text;
  const limit = target === 'page' ? 3_500_000 : 4000;
  const valid = media ? !!selected && (!audio || script.length <= limit) : !!value.trim() && value.length <= limit;

  useEffect(() => {
    if (order.studio !== 'canvas') return;
    let active = true;
    api.getProjectCanvas(project.id).then(({ nodes }) => {
      if (active) setNotes(nodes.filter((n) => n.type === 'note' && n.text.trim()).map((n) => n.text).reverse());
    }).catch(() => {});
    return () => { active = false; };
  }, [order.studio, project.id]);

  async function loadPage() {
    setError('');
    setLoading(true);
    try {
      const { files, entry } = await api.listSourceFiles(project.id);
      const page = files.find((file) => file.path === entry && /\.html?$/i.test(file.path))
        || files.find((file) => /(^|\/)index\.html?$/i.test(file.path))
        || files.find((file) => /\.html?$/i.test(file.path));
      if (!page) throw Error('项目里还没有已保存的 HTML 文件。');
      const file = await api.readSourceFile(project.id, page.path);
      setHtml(file.content);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function selectVoice(assetId: string) {
    setVoiceId(assetId);
    setScript('');
    if (!assetId) return;
    setLoading(true);
    try {
      const { tasks } = await api.listSpeechTasks(project.id, 200);
      const speech = tasks.find((t) => t.assetId === assetId);
      setScript(speech?.preparedText || speech?.text || '');
    } catch {
      setError('暂时无法读取口播稿，可手动填写。');
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!valid || saving || loading) return;
    const candidate: RefinementCandidate = { target };
    if (selected) candidate.assetId = selected.id;
    if (target === 'page') candidate.html = html;
    else if (target !== 'image' && value.trim()) candidate.text = value.trim();
    setError('');
    setSaving(true);
    try {
      const path = await returnRefinement(project.id, candidate);
      onClose();
      navigate(path);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="回传精修结果"
      description={`${order.title || project.title} · 基于第 ${order.revision} 版`}
      onOpenChange={(next) => { if (!next && !saving) onClose(); }}
      footer={(
        <>
          <Button disabled={saving} onClick={onClose}>取消</Button>
          <Button variant="primary" disabled={!valid || loading || saving} onClick={submit}>
            <Check size={15} /> {saving ? '正在回传…' : '采用并保存为新版'}
          </Button>
        </>
      )}
    >
      <fieldset className="ms-refine-fields" disabled={saving || loading}>
        <label className="ms-field">
          <span className="ms-label">交付内容</span>
          <select className="ms-select" value={target} onChange={(e) => {
            setTarget(e.target.value as Target);
            setError('');
          }}>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {media && (
          <label className="ms-field">
            <span className="ms-label">项目中的{labels[target]}</span>
            <select className="ms-select" disabled={!assets.length} value={selectedId} onChange={(e) => {
              setError('');
              if (audio) void selectVoice(e.target.value);
              else setImageId(e.target.value);
            }}>
              <option value="">{assets.length ? '选择结果' : `暂无可用${labels[target]}`}</option>
              {assets.map((asset) => <option key={asset.id} value={asset.id}>{formatShortDateTime(asset.createdAt)} · {asset.name}</option>)}
            </select>
          </label>
        )}
        {selected && (audio
          ? <audio controls src={selected.url} data-audio-title={selected.name} />
          : <img src={selected.url} alt={selected.name} />)}
        {target === 'page' && <Button onClick={loadPage}><RefreshCw size={14} /> 读取项目已保存的 HTML</Button>}
        {!media && target !== 'page' && (replies.length > 0 || notes.length > 0) && (
          <select className="ms-select" aria-label="从项目中选取文字" value="" onChange={(e) => setText(e.target.value)}>
            <option value="" disabled>从项目中选取文字</option>
            {notes.map((note, i) => <option key={`note-${i}`} value={note}>白板 · {note.slice(0, 60)}</option>)}
            {replies.map((m) => <option key={m.id} value={m.content}>对话 · {m.content.slice(0, 60)}</option>)}
          </select>
        )}
        {(!media || (audio && selected)) && (
          <label className="ms-field">
            <span className="ms-label">{audio ? '同步口播稿（选填）' : target === 'page' ? '单文件 HTML' : labels[target]}</span>
            <textarea
              className="ms-textarea"
              value={value}
              rows={6}
              onChange={(e) => {
                if (target === 'page') setHtml(e.target.value);
                else if (audio) setScript(e.target.value);
                else setText(e.target.value);
              }}
            />
            <span className="ms-hint" aria-live="polite">{value.length} / {limit} 字{value.length > limit ? '，请精简后回传' : ''}</span>
          </label>
        )}
        {loading && <span role="status" className="ms-hint">正在读取…</span>}
        {error && <span role="alert">{error}</span>}
      </fieldset>
    </Modal>
  );
}
