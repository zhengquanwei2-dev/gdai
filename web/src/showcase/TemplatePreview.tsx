import { useEffect, useState } from 'react';
import { ArrowRight, Copy, RotateCcw, Square, Volume2 } from 'lucide-react';
import { request } from '../core/api';
import { copyText } from '../core/clipboard';
import { useRouter } from '../core/router';
import { playChime, speakText, stopSpeech } from '../core/sound';
import { useProjects } from '../core/store';
import type { PublicMarketplaceItem, StudioKind } from '../core/types';
import { setStudioHandoff } from '../studios/studioHandoff';
import { TemplateCover } from '../ui/TemplateCover';
import { trackShowcase } from './catalog';

type PublicFile = PublicMarketplaceItem['files'][number];
type Remix = { project: { id: string }; studio: StudioKind; template: PublicMarketplaceItem };

function templateHtml(item: PublicMarketplaceItem) {
  const files = item.payload.starterFiles as Record<string, string> | undefined;
  if (!item.official || !files?.['index.html']) return '';
  let html = files['index.html'];
  if (files['style.css']) {
    html = html.replace(/<link[^>]+style\.css[^>]*>/i, () => `<style>${files['style.css']}</style>`);
  }
  if (files['app.js']) {
    html = html.replace(/<script[^>]+app\.js[^>]*><\/script>/i, () => `<script>${files['app.js']}</script>`);
  }
  return html.replace(/模枢\s*AI|模枢工坊|模枢/g, '果冻 AI');
}

function speechScript(item: PublicMarketplaceItem) {
  const paragraphs = item.payload.paragraphs || item.payload.lines;
  if (!Array.isArray(paragraphs)) return '';
  return paragraphs.map((line) => [line.speaker || line.role, line.text || line.content].filter(Boolean).join('：')).join('\n');
}

function SubmissionFile({ file }: { file: PublicFile }) {
  const [text, setText] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    if (file.mime !== 'text/plain' && file.mime !== 'text/markdown') return;
    const controller = new AbortController();
    request<string>(file.url, { signal: controller.signal })
      .then(setText)
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [file]);

  if (error) return <p role="alert" className="gd-showcase-empty">这份文件暂时无法打开，请刷新后重试。</p>;
  if (file.mime === 'text/html') {
    return <iframe title={file.name} data-case-audio="true" sandbox="allow-scripts" src={file.url} />;
  }
  if (file.mime.startsWith('image/')) {
    return <img className="gd-showcase-file-image" src={file.url} alt={file.name} onError={() => setError(true)} />;
  }
  if (file.mime.startsWith('audio/')) {
    return <div className="gd-social-preview">
      <p>{file.name}</p>
      <audio controls preload="metadata" data-audio-title={file.name} src={file.url} onError={() => setError(true)} />
    </div>;
  }
  return <div className="gd-social-preview"><p>{text || '正在打开文稿…'}</p></div>;
}

function ScriptPlayer({ id, title, text }: { id: string; title: string; text: string }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => stopSpeech(id), [id, text]);

  function listen() {
    if (playing) {
      stopSpeech(id);
      return;
    }
    setFailed(false);
    const started = speakText(text, {
      id, title, lang: 'zh-CN',
      onEnd: () => setPlaying(false),
      onStop: () => setPlaying(false),
      onError: () => { setFailed(true); setPlaying(false); },
    });
    setPlaying(started);
  }

  return (
    <div className="gd-social-preview">
      <button type="button" className="gd-showcase-btn gd-showcase-btn-primary" onClick={listen} disabled={!text.trim()}>
        {playing ? <><Square size={15} /> 停止试听</> : <><Volume2 size={17} /> 试听台词</>}
        {playing && <span className="gd-audio-meter" aria-hidden="true"><i /><i /><i /></span>}
      </button>
      {failed && <p role="status">设备暂时无法朗读中文，请查看下方台词。</p>}
      <p>{text}</p>
    </div>
  );
}

export function TemplatePreview({ item, signedIn, onLogin }: {
  item: PublicMarketplaceItem;
  signedIn: boolean;
  onLogin: () => void;
}) {
  const { navigate } = useRouter();
  const { refreshProjects } = useProjects();
  const [fileIndex, setFileIndex] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const file = item.files[fileIndex];
  const original = typeof item.payload.prompt === 'string' ? item.payload.prompt : '';
  const script = speechScript(item);
  const editable = item.canRemix && Boolean(original);
  const draftKey = `gdai:discover:prompt:${item.id}:${item.updatedAt}`;
  const [prompt, setPrompt] = useState(() => {
    if (!editable) return original;
    try { return sessionStorage.getItem(draftKey) ?? original; } catch { return original; }
  });
  const html = templateHtml(item);
  const text = prompt || script || item.summary;

  function edit(value: string) {
    if (prompt === original && value !== original) trackShowcase(item.id, 'edit');
    setFeedback('');
    setPrompt(value);
    try {
      if (value === original) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, value);
    } catch { /* The in-memory draft still works with storage disabled. */ }
  }

  async function remix() {
    if (saving || !item.canRemix) return;
    trackShowcase(item.id, 'start');
    if (!signedIn) {
      onLogin();
      return;
    }
    setSaving(true);
    setFeedback('');
    try {
      const result = await request<Remix>(`/api/marketplace/${encodeURIComponent(item.id)}/remix`, {
        method: 'POST', body: editable && prompt !== original ? { prompt } : {},
      });
      const { studio, project, template } = result;
      const handoff = String(template.payload.prompt || script).trim();
      if (handoff && ['chat', 'code', 'image', 'speech'].includes(studio)) {
        setStudioHandoff({ projectId: project.id, target: studio, prompt: handoff });
      }
      trackShowcase(item.id, 'continue');
      playChime('create');
      void refreshProjects().catch(() => {});
      navigate({ page: 'studio', projectId: project.id, studio });
    } catch (error) {
      setFeedback((error as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="gd-showcase-detail-grid">
      <section className="gd-showcase-stage" aria-label="作品预览">
        {item.files.length > 1 && (
          <div className="gd-preview-choices" role="group" aria-label="选择预览文件">
            {item.files.map((entry, index) => (
              <button type="button" key={entry.id} aria-pressed={index === fileIndex} onClick={() => setFileIndex(index)}>
                {entry.name}
              </button>
            ))}
          </div>
        )}
        {file ? <SubmissionFile key={file.id} file={file} />
          : html ? <iframe title={`${item.title}可交互预览`} data-case-audio="true" sandbox="allow-scripts" srcDoc={html} />
          : item.kind === 'speech' ? <ScriptPlayer id={item.id} title={item.title} text={text} />
          : <div className="gd-social-preview">
            {item.coverUrl ? <img className="gd-showcase-file-image" src={item.coverUrl} alt={item.title} />
              : <TemplateCover item={item} />}
            <p>{text}</p>
          </div>}
      </section>
      <section className="gd-showcase-editor" id="gd-showcase-edit" tabIndex={-1}>
        <h2>{item.canRemix ? '改同款' : '作品信息'}</h2>
        <p className="gd-showcase-local">{item.summary}</p>
        {!item.official && <p className="gd-showcase-license">
          {item.license === 'assets' ? '作者已授权复用公开素材' : item.canRemix ? '作者已授权改同款' : '作者仅授权展示'}
        </p>}
        {editable && (
          <label>{item.kind === 'speech' ? '配音脚本' : '提示词'}
            <textarea value={prompt} rows={7} maxLength={12000} onChange={(event) => edit(event.target.value)} />
          </label>
        )}
        {(editable || script) && item.canRemix && (
          <div className="gd-showcase-editor-actions">
            <button type="button" className="gd-showcase-btn gd-showcase-btn-light" disabled={!text.trim()}
              onClick={async () => setFeedback(await copyText(text) ? '已复制' : '请选中文字手动复制')}>
              <Copy size={16} /> {item.kind === 'speech' ? '复制脚本' : '复制提示词'}
            </button>
            {editable && <button type="button" className="gd-showcase-btn" onClick={() => edit(original)}>
              <RotateCcw size={15} /> 恢复示例
            </button>}
          </div>
        )}
        {item.canRemix && <button type="button" className="gd-showcase-btn gd-showcase-btn-primary"
          onClick={remix} disabled={saving || (editable && !prompt.trim())}>
          {saving ? '正在创建项目…' : signedIn ? '复刻到工作台' : '登录后改同款'} <ArrowRight size={16} />
        </button>}
        <p className="gd-showcase-feedback" role="status">{feedback}</p>
      </section>
    </div>
  );
}
