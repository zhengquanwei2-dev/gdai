import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines, Check, CloudUpload, Copy, Download, FileText, ImageIcon, ImagePlus,
  Layers3, PanelTop, Play, Square, Trash2, X,
} from 'lucide-react';
import { copyText } from '../core/clipboard';
import { trackQuick } from '../core/showcaseMetrics';
import { getShowcaseCase } from '../showcase/catalog';
import { useRouter } from '../core/router';
import { playChime, speakText, stopSpeech } from '../core/sound';
import { useAuth, useTheme } from '../core/store';
import { basic, filled, formats, init, loadImg, names, pageSource, paint, reduced, revise, type Brief, type Ratio } from './art';
import {
  clearQuickDraft, quickImportPath, readQuickDraft, readQuickImage, saveQuickDraft,
  type QuickDraft, type QuickMode,
} from './quickDraft';
import { downloadQuick, quickKeys } from './quickOutputs';
import './quickCreate.css';

type Props = {
  prompt: string;
  image: File | null;
  mode: QuickMode;
  example?: boolean;
  trialId?: string;
  open?: boolean;
  onClose: () => void;
};

const modes = [
  ['poster', '海报', ImageIcon, '下载 PNG'],
  ['text', '文案', FileText, '下载文案'],
  ['page', '网页', PanelTop, '下载 HTML'],
  ['speech', '配音稿', AudioLines, '下载配音稿'],
  ['suite', '整套', Layers3, '打包下载'],
] as const;
const ratios: Record<Ratio, string> = { feed: '4:5', square: '1:1', story: '9:16', wide: '16:9' };
const palette = { 青瓷: '#26534b', 海蓝: '#325b83', 胭脂: '#963d51', 琥珀: '#a76329', 藤紫: '#64548c' };

const examples = {
  suite: { cover: 'coastal-diary', brief: { templateId: 'coastal-diary', title: '海边一日手记' } },
  poster: { cover: 'wild-flower-rsvp', brief: { title: '春日音乐会', place: '湖畔草地', color: '#633c64' } },
  text: { cover: 'song-kitchen', brief: {
    title: '给自己煮一碗夜宵', scene: 'social',
    copy: '回家时，整条街只剩便利店还亮着灯。烧一锅水，烫几棵青菜，把溏心蛋切成两半。\n\n吃到第一口热汤面，才发觉自己今天一直耸着肩。现在，终于可以慢慢吃了。',
  } },
  speech: { cover: 'sleep-tide', brief: {
    title: '海风来信', scene: 'story',
    copy: '夜色慢慢沉下来，海风里有一封远方的来信。拆开信封，一粒细沙落在掌心。你听，潮水正从纸的另一头涌来。',
  } },
  page: { cover: 'dinner-poll', brief: {
    title: '生日晚餐邀请函', place: '小院餐厅', templateId: 'wild-flower-rsvp', scene: 'event',
    copy: '今年的生日，想和你围坐在一张桌子旁。带一个最近最好笑的故事来，我们一起吹蜡烛。',
  } },
};

async function examplePhoto(mode: QuickMode) {
  const sample = getShowcaseCase(examples[mode].cover);
  if (!sample) return;
  const source = await loadImg(sample.cover);
  return loadImg(reduced(source));
}

function newDraft(prompt: string, image: File | null, mode: QuickMode, example?: boolean, trialId?: string): QuickDraft {
  const text = prompt.trim();
  const brief = init({ prompt: text, ...(example && mode === 'suite' ? { templateId: 'coastal-diary' } : {}) });
  if (example) Object.assign(brief, examples[mode].brief);
  const firstLine = text.replace(/^(?:请)?(?:帮我|给我)?(?:做|写|设计|生成|制作)(?:一[张个篇段份套])?/, '')
    .split(/[，。！？,!?\n]/)[0].replace(/(?:的)?(?:宣传海报|图文海报|海报|文案|网页|配音稿)$/, '');
  if (!brief.title) {
    const subject = firstLine || image?.name.replace(/\.[^.]+$/, '') || text || '我的作品';
    brief.title = Array.from(subject).slice(0, 22).join('');
  }
  if (mode === 'speech' && text) brief.script = example ? brief.copy : text;
  return { id: trialId || crypto.randomUUID(), mode, ratio: 'feed', brief: filled(brief), imageKey: '', updatedAt: 0 };
}

async function localPhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const source = await loadImg(url);
    // Keep space for both the old and replacement photo until storage succeeds.
    let data = reduced(source, 1920);
    if (data.length > 1_800_000) data = reduced(source, 1280);
    if (data.length > 1_800_000) data = reduced(source, 960);
    return await loadImg(data);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function SpeechPreview({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => () => stopSpeech('quick-preview'), [text]);
  function toggle() {
    if (playing) {
      stopSpeech('quick-preview');
      return;
    }
    const reset = () => setPlaying(false);
    const failed = () => {
      setPlaying(false);
      setError(true);
    };
    setError(false);
    setPlaying(true);
    if (!speakText(text, {
      id: 'quick-preview', title: '配音稿试听', onEnd: reset, onStop: reset, onError: failed,
    })) failed();
  }
  return (
    <>
      <button type="button" className="qc-listen" disabled={!text.trim()} onClick={toggle}>
        {playing ? <Square size={15} /> : <Play size={15} />}
        {playing ? '停止试听' : '本机试听'}
      </button>
      {error && <small role="alert">本机语音暂时不可用，可下载配音稿。</small>}
    </>
  );
}

function Preview({ piece, brief, photo }: { piece: string; brief: Brief; photo?: HTMLImageElement }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState('');
  const { motionPref } = useTheme();
  const html = useMemo(() => piece === 'page' ? pageSource(brief, photo, undefined, motionPref === 'reduced') : '',
    [piece, brief, photo, motionPref]);
  useEffect(() => {
    if (canvas.current) paint(canvas.current, brief, piece as Ratio, photo);
    setCopied('');
  }, [piece, brief, photo]);
  if (Object.hasOwn(formats, piece)) {
    return <canvas ref={canvas} aria-label={names[piece] + '预览'} />;
  }
  if (piece === 'page') {
    return <iframe title="网页预览" sandbox="allow-scripts" data-case-audio="true" srcDoc={html} />;
  }
  const text = brief[piece as 'copy' | 'social' | 'script'];
  return (
    <article className="qc-paper">
      <div className="qc-tools">
        <small>{names[piece]} · {Array.from(text).length} 字</small>
        <button type="button" disabled={!text.trim()} onClick={async () => {
          setCopied(await copyText(text) ? '已复制' : '请手动复制');
        }}>
          {copied === '已复制' ? <Check size={15} /> : <Copy size={15} />}{copied || '复制'}
        </button>
      </div>
      <h3>{brief.title}</h3>
      <p>{text}</p>
      {piece === 'script' && <SpeechPreview text={text} />}
    </article>
  );
}

export default function QuickCreate({ open = true, prompt, image, mode, example, trialId, onClose }: Props) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const [initial] = useState(() => (!prompt.trim() && !image && readQuickDraft()) || newDraft(prompt, image, mode, example, trialId));
  const [draft, setDraft] = useState(initial);
  const [photo, setPhoto] = useState<HTMLImageElement>();
  const [busy, setBusy] = useState('正在准备预览…');
  const [error, setError] = useState('');
  const [synced, setSynced] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [suitePiece, setSuitePiece] = useState<string>(initial.ratio);
  const [opener] = useState(() => document.activeElement);
  const upload = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  const { brief } = draft;
  const piece = draft.mode === 'suite' ? suitePiece : quickKeys(draft)[0];
  const poster = Object.hasOwn(formats, piece);
  const textField = piece === 'social' || piece === 'script' ? piece : 'copy';
  const canExport = !!brief.title.trim() && (poster || !!brief[textField].trim());
  const reportedPreview = useRef(false);

  useEffect(() => {
    if (busy || error || !canExport || initial.updatedAt || reportedPreview.current) return;
    reportedPreview.current = true;
    trackQuick('quick_result');
  }, [busy, error, canExport, initial]);

  function save(next: QuickDraft, imageData?: string) {
    setConfirm(false);
    setError('');
    try {
      const saved = saveQuickDraft(next, imageData ?? (synced ? undefined : photo?.src || ''));
      setDraft(saved);
      setSynced(true);
    } catch {
      setDraft(next);
      setSynced(false);
    }
  }

  useEffect(() => {
    let active = true;
    live.current = true;
    async function open() {
      try {
        const src = readQuickImage(initial);
        let hero;
        if (image) hero = await localPhoto(image);
        else if (src) hero = await loadImg(src);
        else if (example) hero = await examplePhoto(mode).catch(() => undefined);
        if (!active) return;
        setPhoto(hero);
        if (!initial.updatedAt) {
          save(initial, hero?.src || '');
          playChime('create');
        }
      } catch {
        if (!active) return;
        save(initial, '');
        setError('图片无法读取，请重新选择 JPG、PNG 或 WebP 图片。');
      } finally {
        if (active) setBusy('');
      }
    }
    void open();
    return () => {
      active = false;
      live.current = false;
    };
  }, [initial, image, example, mode]);

  function edit(patch: Partial<Brief>) {
    save({ ...draft, brief: revise(brief, patch) });
  }

  async function changeImage(file?: File) {
    setBusy('正在读取图片…');
    try {
      const next = file ? await localPhoto(file) : undefined;
      if (!live.current) return;
      setPhoto(next);
      save({ ...draft, brief: revise(brief, { cropX: '50', cropY: '50' }) }, next?.src || '');
    } catch {
      setError('图片无法读取，请换一张图片重试。');
    } finally {
      setBusy('');
    }
  }

  async function download() {
    setBusy(draft.mode === 'suite' ? '正在打包…' : '正在导出…');
    setError('');
    try {
      await downloadQuick(draft, photo);
      trackQuick('quick_download', draft.id);
      if (live.current && !draft.exported) save({ ...draft, exported: true });
      playChime('delivery');
    } catch {
      setError('导出失败，请重试或更换主图。');
    } finally {
      setBusy('');
    }
  }

  function continueToProject() {
    try {
      if (readQuickDraft()?.id !== draft.id) throw Error();
      const destination = quickImportPath(draft);
      trackQuick('quick_save');
      navigate(destination);
    } catch {
      setError('当前浏览器无法保存草稿，请先下载作品。');
    }
  }

  function clear() {
    try {
      if (readQuickDraft()?.id === draft.id) clearQuickDraft();
      onClose();
    } catch {
      setError('清除失败，请检查本机存储权限。');
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="qc-overlay" />
        <Dialog.Content className="qc-dialog" onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
        }}>
          <header className="qc-head">
            <Dialog.Title>试做作品</Dialog.Title>
            <Dialog.Description data-busy={!!busy}>
              {busy || (synced ? '草稿在本机保留 7 天' : '本机存储空间不足，请下载作品')}
            </Dialog.Description>
            {confirm ? (
              <div className="qc-tools">
                <button type="button" onClick={() => setConfirm(false)}>取消</button>
                <button type="button" className="qc-danger" onClick={clear}>确认清除</button>
              </div>
            ) : (
              <button type="button" className="qc-icon" aria-label="清除本机草稿" title="清除本机草稿"
                disabled={!!busy} onClick={() => setConfirm(true)}><Trash2 size={17} /></button>
            )}
            <Dialog.Close className="qc-icon" aria-label="关闭试做" title="关闭"><X size={20} /></Dialog.Close>
          </header>
          <div className="qc-modes" role="group" aria-label="作品类型">
            {modes.map(([key, label, Icon]) => (
              <button type="button" key={key} aria-pressed={draft.mode === key} disabled={!!busy}
                onClick={() => { setSuitePiece(draft.ratio); save({ ...draft, mode: key }); }}>
                <Icon size={17} />{label}
              </button>
            ))}
          </div>
          <div className="qc-body">
            <section className="qc-preview" aria-label="成品预览">
              <div className="qc-preview-tools">
                {draft.mode === 'suite' ? (
                  <>
                    <select aria-label="整套作品预览" value={piece} onChange={(e) => setSuitePiece(e.target.value)}>
                      {basic.map((key) => <option key={key} value={key}>{names[key]}</option>)}
                    </select>
                    <small>共 {basic.length} 份成品</small>
                  </>
                ) : draft.mode === 'poster' ? (
                  <>
                    <div className="qc-tools" role="group" aria-label="海报比例">
                      {Object.entries(ratios).map(([key, label]) => (
                        <button type="button" key={key} aria-pressed={piece === key} disabled={!!busy}
                          onClick={() => save({ ...draft, ratio: key as Ratio })}>{label}</button>
                      ))}
                    </div>
                    <small>{formats[draft.ratio].join(' × ')}</small>
                  </>
                ) : null}
              </div>
              <div className="qc-stage">
                <Preview key={piece} piece={piece} brief={brief} photo={photo} />
              </div>
            </section>
            <fieldset className="qc-edit" disabled={!!busy}>
              <label>作品标题
                <input value={brief.title} maxLength={100} placeholder="填写标题" onChange={(e) => edit({ title: e.target.value })} />
              </label>
              {!poster && (
                <label>{piece === 'script' ? '配音稿' : piece === 'social' ? '社交文案' : '正文'}
                  <textarea rows={piece === 'page' ? 4 : 7} maxLength={4000} value={brief[textField]}
                    onChange={(e) => edit({ [textField]: e.target.value })} />
                </label>
              )}
              {piece === 'page' && <label>按钮文字
                <input value={brief.action} maxLength={80} onChange={(e) => edit({ action: e.target.value })} />
              </label>}
              <label>署名或品牌
                <input value={brief.brand} maxLength={60} placeholder="选填" onChange={(e) => edit({ brand: e.target.value })} />
              </label>
              <div className="qc-pair">
                <label>日期与时间<input value={brief.date} maxLength={80} placeholder="选填" onChange={(e) => edit({ date: e.target.value })} /></label>
                <label>价格<input value={brief.price} maxLength={60} placeholder="选填" onChange={(e) => edit({ price: e.target.value })} /></label>
              </div>
              <label>地点<input value={brief.place} maxLength={100} placeholder="选填" onChange={(e) => edit({ place: e.target.value })} /></label>
              {(poster || piece === 'page') && (
                <>
                  <div className="qc-field">
                    主题色
                    <div className="qc-tools qc-colors">
                      {Object.entries(palette).map(([color, value]) => (
                        <button type="button" key={color} title={color} aria-label={color} aria-pressed={value === brief.color}
                          style={{ background: value }} onClick={() => edit({ color: value })}>
                          {value === brief.color && <Check size={16} />}
                        </button>
                      ))}
                      <input type="color" aria-label="自定主题色" title="自定主题色" value={brief.color} onChange={(e) => edit({ color: e.target.value })} />
                    </div>
                  </div>
                  <div className="qc-field">
                    主图
                    <div className="qc-photo qc-tools">
                      {photo && <img src={photo.src} alt="当前主图" />}
                      <input type="file" ref={upload} hidden accept="image/jpeg,image/png,image/webp" aria-label="选择主图"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void changeImage(file);
                        }} />
                      <button type="button" onClick={() => upload.current?.click()}>
                        <ImagePlus size={17} />{photo ? '更换图片' : '添加图片'}
                      </button>
                      {photo && <button type="button" onClick={() => changeImage()} aria-label="移除主图" title="移除主图"><X size={17} /></button>}
                    </div>
                  </div>
                  {photo && poster && <div className="qc-pair">
                    <label>水平位置<input type="range" value={brief.cropX} onChange={(e) => edit({ cropX: e.target.value })} /></label>
                    <label>垂直位置<input type="range" value={brief.cropY} onChange={(e) => edit({ cropY: e.target.value })} /></label>
                  </div>}
                </>
              )}
            </fieldset>
          </div>
          {error && <p role="alert" className="qc-error">{error}</p>}
          {draft.exported && (
            <div className="qc-feedback">
              <span key={String(!!draft.adopted)}>{draft.adopted ? '已确认使用这份作品' : '这份作品已经用上了吗？'}</span>
              <button type="button" aria-pressed={!!draft.adopted} disabled={!!busy} onClick={() => {
                trackQuick(draft.adopted ? 'quick_unadopt' : 'quick_adopt', draft.id);
                save({ ...draft, adopted: !draft.adopted });
              }}>{draft.adopted ? '撤销标记' : '已实际使用'}</button>
            </div>
          )}
          <footer className="qc-foot">
            <button type="button" disabled={!!busy || !synced || !canExport} onClick={continueToProject}>
              <CloudUpload size={17} />{user ? '保存到项目' : '登录保存到项目'}
            </button>
            <button type="button" className="qc-primary" disabled={!!busy || !canExport} onClick={download}>
              <Download size={17} /><span key={draft.mode}>{modes.find(([key]) => key === draft.mode)?.[3]}</span>
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
