import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, RotateCcw } from 'lucide-react';
import { copyText } from '../core/clipboard';
import { readBrandStorage, writeBrandStorage } from '../core/storage';
import { useTheme } from '../core/store';
import { init, loadImg, paint } from '../production/art';
import { trackShowcase, type ShowcaseCase, type ShowcaseSeed } from './catalog';
import { categoryLabel } from './DiscoveryGrid';
import { loadShowcaseMedia } from './media';
import { buildShowcaseHtml } from './render';
import welcomeAudio from './opening.mp3?inline';

type Media = Awaited<ReturnType<typeof loadShowcaseMedia>>;

function readDrafts(): Record<string, Partial<ShowcaseSeed>> {
  try {
    return JSON.parse(readBrandStorage('showcase:drafts') || '{}') || {};
  } catch {
    return {};
  }
}

function editableSeed(item: ShowcaseCase, saved?: Partial<ShowcaseSeed>): ShowcaseSeed {
  return {
    ...item.seed,
    title: saved?.title ?? item.title,
    brand: saved?.brand ?? item.seed.brand,
    price: saved?.price ?? item.seed.price,
    date: saved?.date ?? item.seed.date,
    caseIntro: saved?.caseIntro ?? item.description,
    items: item.copy.map((text, index) => saved?.items?.[index] ?? text),
  };
}

function saveHtml(seed: ShowcaseSeed, html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  const filename = (seed.title.trim() || seed.templateId).replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').slice(0, 70);
  link.href = url;
  link.download = `${filename}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Poster({ seed, photo, text }: { seed: ShowcaseSeed; photo?: string; text: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const brief = init(seed);
    paint(target, brief, 'story');
    if (!photo) return;
    let active = true;
    void loadImg(photo).then((image) => {
      if (active) paint(target, brief, 'story', image);
    }).catch(() => {});
    return () => { active = false; };
  }, [seed, photo]);
  return <canvas ref={canvas} aria-label={text} />;
}

export function ShowcaseEditor({ item, signedIn, onStart }: {
  item: ShowcaseCase;
  signedIn: boolean;
  onStart: (seed: ShowcaseSeed) => void;
}) {
  const [draft, setDraft] = useState(() => editableSeed(item, readDrafts()[item.id]));
  const [published, setPublished] = useState(draft);
  const [feedback, setFeedback] = useState('');
  const [view, setView] = useState('活动页');
  const [media, setMedia] = useState<Media>();
  const [attempt, setAttempt] = useState(0);
  const mediaIncomplete = media && (!media.imageDataUrl || media.slides?.includes('') || media.audioTracks?.includes(''));
  const stage = useRef<HTMLElement>(null);
  const multiple = ['guyu-tea', 'flower-class', 'opening-invite'].includes(item.id);
  const price = /^\d+(\.\d+)?$/.test(published.price || '') ? `${published.price} 元` : published.price;
  const social = [
    [published.brand, published.title].filter(Boolean).join(' · '),
    published.caseIntro,
    [published.date, price].filter(Boolean).join(' ｜ '),
  ].filter(Boolean).join('\n');

  useEffect(() => {
    const controller = new AbortController();
    setMedia(undefined);
    loadShowcaseMedia(item, controller.signal)
      .then((assets) => {
        if (!controller.signal.aborted) setMedia(assets);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setMedia({});
      });
    return () => controller.abort();
  }, [item, attempt]);

  const { motionPref } = useTheme();
  const html = useMemo(() => media && buildShowcaseHtml(published, {
    ...media, welcomeAudio, reducedMotion: motionPref === 'reduced',
  }), [published, media, motionPref]);

  function update(patch: Partial<ShowcaseSeed>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setFeedback('');
    writeBrandStorage('showcase:drafts', JSON.stringify({ ...readDrafts(), [item.id]: next }));
    return next;
  }

  function preview(next: ShowcaseSeed) {
    trackShowcase(item.id, 'edit');
    setPublished(next);
    setFeedback(multiple ? '活动页、海报和短文已同步更新' : '已更新预览');
    stage.current?.scrollIntoView({ block: 'nearest' });
  }

  function switchDay() {
    const day = draft.date?.startsWith('周日') ? '周六' : '周日';
    const time = draft.date?.match(/\d{1,2}:\d{2}/)?.[0] || '14:00';
    preview(update({ date: `${day} ${time}` }));
  }

  function download() {
    const current = buildShowcaseHtml(draft, { ...media, welcomeAudio });
    if (!current) return;
    trackShowcase(item.id, 'download');
    saveHtml(draft, current);
    setFeedback('已请求下载当前网页');
  }

  function start() {
    trackShowcase(item.id, 'start');
    onStart({ ...draft, prompt: `制作可编辑的${categoryLabel(item.kind)}作品。${item.action}` });
  }

  return (
    <div className="gd-showcase-detail-grid">
      <section ref={stage} className="gd-showcase-stage" aria-label="可操作的案例预览">
        {multiple && (
          <div className="gd-preview-choices" role="group" aria-label="预览版式">
            {['活动页', '竖版海报', '朋友圈短文'].map((label) => (
              <button key={label} type="button" aria-pressed={view === label} onClick={() => setView(label)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {view === '活动页' && (html ? (
          <iframe data-case-audio="true" title={`${item.title}可交互预览`} sandbox="allow-scripts" srcDoc={html} />
        ) : <p className="gd-showcase-empty" role="status">正在加载作品…</p>)}
        {view === '竖版海报' && <Poster seed={published} text={social} photo={media?.imageDataUrl} />}
        {view === '朋友圈短文' && (
          <div className="gd-social-preview">
            <p>{social}</p>
            <button type="button" className="gd-showcase-btn gd-showcase-btn-light"
              onClick={async () => setFeedback(await copyText(social) ? '已复制短文' : '请选中短文手动复制')}>
              复制短文
            </button>
          </div>
        )}
      </section>
      <form id="gd-showcase-edit" className="gd-showcase-editor" tabIndex={-1}
        onSubmit={(event) => { event.preventDefault(); preview(draft); }}>
        <h2>改同款</h2>
        <label>作品标题
          <input value={draft.title} maxLength={64} required onChange={(event) => update({ title: event.target.value })} />
        </label>
        <label>{item.kind === 'campaign' ? '品牌名' : '署名'}
          <input value={draft.brand || ''} maxLength={48} onChange={(event) => update({ brand: event.target.value })} />
        </label>
        {(item.seed.price || item.seed.date) && (
          <div className="gd-showcase-field-row">
            {item.seed.price && <label>参考价
              <input value={draft.price || ''} maxLength={12} inputMode="decimal"
                onChange={(event) => update({ price: event.target.value })} />
            </label>}
            {item.seed.date && <label>日期
              <input value={draft.date || ''} maxLength={24} onChange={(event) => update({ date: event.target.value })} />
            </label>}
          </div>
        )}
        {item.id === 'flower-class' && (
          <button type="button" className="gd-showcase-btn gd-showcase-btn-light" onClick={switchDay}>
            改到{draft.date?.startsWith('周日') ? '周六' : '周日'}
          </button>
        )}
        <label>简短介绍
          <textarea value={draft.caseIntro || ''} maxLength={320} rows={2}
            onChange={(event) => update({ caseIntro: event.target.value })} />
        </label>
        <details className="gd-showcase-lines">
          <summary>{item.kind === 'audio' ? '编辑台词' : '编辑示例内容'}</summary>
          {draft.items?.map((text, index) => (
            <label key={index}>内容 {index + 1}
              <textarea value={text} maxLength={240} rows={2}
                onChange={(event) => update({ items: draft.items?.map((line, n) => n === index ? event.target.value : line) })} />
            </label>
          ))}
        </details>
        <div className="gd-showcase-editor-actions">
          <button type="submit" className="gd-showcase-btn gd-showcase-btn-primary" disabled={!draft.title.trim()}>更新预览</button>
          <button type="button" className="gd-showcase-btn" onClick={() => {
            setPublished(update(editableSeed(item)));
            setFeedback('已恢复示例');
          }}><RotateCcw size={15} />恢复示例</button>
        </div>
        <p className="gd-showcase-local">免费试做，草稿保存在本机。{!signedIn && '登录后可保存到工作台。'}</p>
        <div className="gd-showcase-editor-actions">
          <button type="button" className="gd-showcase-btn gd-showcase-btn-light" onClick={start} disabled={!draft.title.trim()}>
            {signedIn ? '复刻到工作台' : '用这个样例创作'} <ArrowRight size={16} />
          </button>
          <button type="button" className="gd-showcase-btn" onClick={download} disabled={!media || !draft.title.trim()}
            aria-label="下载当前网页样品" title="下载当前网页样品"><Download size={16} /> HTML</button>
        </div>
        {mediaIncomplete && (
          <div className="gd-showcase-local" role="status">
            部分图片或录音加载失败，下载的网页会使用当前预览里的素材。
            <button type="button" className="gd-showcase-text-btn" onClick={() => setAttempt((value) => value + 1)}>
              重新加载素材
            </button>
          </div>
        )}
        <p className="gd-showcase-feedback" role="status">{feedback}</p>
      </form>
    </div>
  );
}
