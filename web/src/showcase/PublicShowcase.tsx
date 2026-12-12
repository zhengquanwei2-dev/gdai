import { api, request } from '../core/api';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Bookmark,
  Check,
  ChevronRight,
  Download,
  Gamepad2,
  Image,
  Layers3,
  Menu,
  Search,
  Sparkles,
  SquareCode,
  X,
} from 'lucide-react';
import {
  trackShowcase,
  getShowcaseCase,
  showcaseCases,
  showcaseCategories,
  type ShowcaseCase,
  type ShowcaseKind,
  type ShowcaseSeed,
} from './catalog';
import { buildShowcaseHtml } from './render';
import campaignPhoto from './guyu-campaign.webp';
import openingPhoto from './opening.webp';
import welcomeAudio from './opening.mp3?inline';
import { init, paint, loadImg } from '../production/art';
import './showcase.css';

export { buildShowcaseHtml, getShowcaseCase, showcaseCases };
export type { ShowcaseSeed };

interface PublicShowcaseProps {
  onStart: (seed: ShowcaseSeed) => void;
  onLogin: () => void;
  discover?: boolean;
  signedIn?: boolean;
  onWorkspace: () => void;
}

const keys = { favorites: 'gdai:showcase:favorites', drafts: 'gdai:showcase:drafts' };
const tea = showcaseCases[0];
const curated = new Set([
  'guyu-tea',
  'flower-class',
  'ink-posters',
  'opening-invite',
  'porcelain-portfolio',
  'dew-garden',
]);
const categoryIcons = {
  campaign: Layers3,
  social: Sparkles,
  design: Image,
  audio: AudioLines,
  site: SquareCode,
  game: Gamepad2,
};
const categoryNames = Object.fromEntries(showcaseCategories.map((category) => [category.id, category.label]));

function stored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The editor also works when storage is unavailable.
  }
}

function editeableSeed(sample: ShowcaseCase, input?: Partial<ShowcaseSeed>): ShowcaseSeed {
  return {
    ...sample.seed,
    title: input?.title ?? sample.title,
    brand: input?.brand ?? sample.seed.brand,
    date: input?.date ?? sample.seed.date,
    price: input?.price ?? sample.seed.price,
    caseIntro: input?.caseIntro ?? sample.description,
    items: sample.copy.map((text, index) => input?.items?.[index] ?? text),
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

function ShowcaseCard({
  item,
  saved,
  onSave,
  onOpen,
}: {
  item: ShowcaseCase;
  saved: boolean;
  onSave: () => void;
  onOpen: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const Icon = categoryIcons[item.kind];
  return (
    <article
      className="gd-showcase-card"
      style={{ '--case-paper': item.palette[0], '--case-ink': item.palette[1] } as CSSProperties}
    >
      <button
        type="button"
        className="gd-showcase-card-button"
        onClick={onOpen}
        aria-label={`试用${item.title}`}
      >
        <div className={`gd-showcase-card-art gd-art-${item.kind}`}>
          {item.id === tea.id || item.id === 'opening-invite' ? (
            <img src={item.id === tea.id ? campaignPhoto : openingPhoto} alt="" loading="lazy" />
          ) : (
            <>
              <span className="gd-showcase-card-motif" aria-hidden="true">
                {item.motif}
              </span>
              <span className="gd-showcase-card-art-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={1.6} />
              </span>
            </>
          )}
          <span className="gd-showcase-card-tag">{categoryNames[item.kind]}</span>
        </div>
        <div className="gd-showcase-card-copy">
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <span>
            {item.action}
            <ChevronRight size={17} strokeWidth={1.8} />
          </span>
        </div>
      </button>
      <button
        type="button"
        className="gd-showcase-save"
        onClick={onSave}
        aria-pressed={saved}
        aria-label={`${saved ? '取消收藏' : '收藏'}${item.title}`}
      >
        <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} strokeWidth={1.8} />
      </button>
    </article>
  );
}

function CaseDialog({
  item,
  signedIn,
  onStart,
  onClose,
  liked,
  onLike,
}: {
  liked: boolean;
  onLike: () => void;
  item: ShowcaseCase;
  signedIn: boolean;
  onStart: (seed: ShowcaseSeed) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [reporting, setReporting] = useState(false);
  async function report() {
    setReporting(true);
    try {
      await api.createTicket({
        subject: '案例举报 · ' + item.title,
        body: item.id + ' · ' + reason.trim(),
        category: 'other',
        priority: 'normal',
      });
      setReason('');
      setMessage('举报已提交，可在工单帮助查看处理进度。');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setReporting(false);
    }
  }
  const [draft, setDraft] = useState(() =>
    editeableSeed(item, stored<Record<string, Partial<ShowcaseSeed>>>(keys.drafts, {})?.[item.id]),
  );
  const [published, setPublished] = useState(draft);
  const [message, setMessage] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string>();
  const html = useMemo(
    () => buildShowcaseHtml(published, { imageDataUrl, welcomeAudio }),
    [published, imageDataUrl],
  );
  const [view, setView] = useState('活动页');
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLElement>(null);
  const canCompare = [tea.id, 'flower-class', 'opening-invite'].includes(item.id);
  const price = /^\d+(\.\d+)?$/.test(published.price || '') ? published.price + ' 元' : published.price;
  const social = [
    [published.brand, published.title].filter(Boolean).join(' · '),
    published.caseIntro,
    [published.date, price].filter(Boolean).join(' ｜ '),
  ]
    .filter(Boolean)
    .join('\n');
  useEffect(() => {
    const target = canvas.current;
    if (view !== '竖版海报' || !target) return;
    const brief = init({ ...published, price });
    paint(target, brief, 'story');
    let active = true;
    if (imageDataUrl)
      void loadImg(imageDataUrl)
        .then((img) => {
          if (active) paint(target, brief, 'story', img);
        })
        .catch(() => setMessage('图片加载失败，已显示文字版海报。'));
    return () => {
      active = false;
    };
  }, [published, price, imageDataUrl, view]);

  function preview(next: ShowcaseSeed) {
    trackShowcase(item.id, 'edit');
    setPublished(next);
    setMessage(canCompare ? '活动页、海报和短文已同步更新' : '已更新预览');
    stage.current?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => {
      if (modal?.open) modal.close();
    };
  }, []);

  useEffect(() => {
    if (item.id !== tea.id && item.id !== 'opening-invite') return;
    const controller = new AbortController();
    void fetch(item.id === tea.id ? campaignPhoto : openingPhoto, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const image = await response.blob();
        if (controller.signal.aborted) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (!controller.signal.aborted && typeof reader.result === 'string') setImageDataUrl(reader.result);
        };
        reader.readAsDataURL(image);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [item.id]);

  useEffect(() => {
    const all = stored<Record<string, ShowcaseSeed>>(keys.drafts, {});
    store(keys.drafts, { ...all, [item.id]: draft });
  }, [draft, item.id]);

  function update(field: 'title' | 'brand' | 'price' | 'date' | 'caseIntro', value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setMessage('');
  }

  function updateLine(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      items: item.copy.map((text, n) => (n === index ? value : (current.items?.[n] ?? text))),
    }));
    setMessage('');
  }

  function exportCurrent() {
    const next = buildShowcaseHtml(draft, { imageDataUrl, welcomeAudio });
    if (next) {
      trackShowcase(item.id, 'download');
      saveHtml(draft, next);
      setMessage('已请求下载当前网页');
    }
  }

  return (
    <dialog
      ref={dialog}
      className="gd-showcase-dialog"
      aria-labelledby="gd-case-title"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="gd-showcase-dialog-shell">
        <header className="gd-showcase-dialog-top">
          <div>
            <p>{categoryNames[item.kind]}</p>
            <h2 id="gd-case-title">{item.title}</h2>
          </div>
          <button
            type="button"
            className="gd-showcase-icon"
            aria-label="关闭案例"
            onClick={onClose}
            autoFocus
          >
            <X size={24} />
          </button>
        </header>
        <div className="gd-showcase-dialog-grid">
          <section ref={stage} className="gd-showcase-stage" aria-label="可操作的案例预览">
            {canCompare ? (
              <div className="gd-preview-choices">
                {['活动页', '竖版海报', '朋友圈短文'].map((label) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={view === label}
                    onClick={() => setView(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="gd-showcase-stage-top">
                <span></span>
                <span></span>
                <span></span>
                <strong>互动预览</strong>
              </div>
            )}
            {view === '活动页' && html && (
              <iframe title={item.title + '可交互预览'} sandbox="allow-scripts" srcDoc={html} />
            )}
            {view === '竖版海报' && <canvas ref={canvas} aria-label={social} />}
            {view === '朋友圈短文' && (
              <div className="gd-social-preview">
                <p>{social}</p>
                <button
                  type="button"
                  className="gd-showcase-btn gd-showcase-btn-light"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(social);
                      setMessage('已复制短文');
                    } catch {
                      setMessage('请选中短文手动复制');
                    }
                  }}
                >
                  复制短文
                </button>
              </div>
            )}
          </section>
          <form
            className="gd-showcase-editor"
            onSubmit={(event) => {
              event.preventDefault();
              preview(draft);
            }}
          >
            <h3>试试改成你的版本</h3>
            {item.id === 'flower-class' && (
              <button
                type="button"
                className="gd-showcase-btn gd-showcase-btn-light"
                onClick={() => {
                  const day = draft.date?.startsWith('周日') ? '周六' : '周日';
                  const next = {
                    ...draft,
                    date: day + ' ' + (draft.date?.match(/\d{1,2}:\d{2}/)?.[0] || '14:00'),
                  };
                  setDraft(next);
                  preview(next);
                }}
              >
                改到{draft.date?.startsWith('周日') ? '周六' : '周日'}
              </button>
            )}
            <label>
              作品标题
              <input
                value={draft.title}
                maxLength={64}
                required
                onChange={(event) => update('title', event.target.value)}
              />
            </label>
            <label>
              品牌名
              <input
                value={draft.brand || ''}
                maxLength={48}
                onChange={(event) => update('brand', event.target.value)}
              />
            </label>
            {(item.seed.price !== undefined || item.seed.date) && (
              <div className="gd-showcase-field-row">
                {item.seed.price && (
                  <label>
                    参考价
                    <input
                      value={draft.price || ''}
                      maxLength={12}
                      inputMode="decimal"
                      onChange={(event) => update('price', event.target.value)}
                    />
                  </label>
                )}
                {item.seed.date && (
                  <label>
                    日期
                    <input
                      value={draft.date || ''}
                      maxLength={24}
                      onChange={(event) => update('date', event.target.value)}
                    />
                  </label>
                )}
              </div>
            )}
            <label>
              简短介绍
              <textarea
                value={draft.caseIntro || ''}
                maxLength={320}
                rows={2}
                onChange={(event) => update('caseIntro', event.target.value)}
              />
            </label>
            {item.kind !== 'game' && item.id !== 'porcelain-portfolio' && (
              <details className="gd-showcase-lines">
                <summary>编辑示例内容</summary>
                {draft.items?.map((text, index) => (
                  <label key={index}>
                    内容 {index + 1}
                    <textarea
                      value={text}
                      maxLength={240}
                      rows={2}
                      onChange={(event) => updateLine(index, event.target.value)}
                    />
                  </label>
                ))}
              </details>
            )}
            <div className="gd-showcase-editor-actions">
              <button type="submit" className="gd-showcase-btn gd-showcase-btn-light">
                更新预览
              </button>
              <button
                type="button"
                className="gd-showcase-text-btn"
                onClick={() => {
                  const original = editeableSeed(item);
                  setDraft(original);
                  setPublished(original);
                  setMessage('已恢复案例原样');
                }}
              >
                恢复示例
              </button>
            </div>
            <p className="gd-showcase-local">试玩与改样例会保存在当前浏览器。</p>
            <div className="gd-showcase-editor-final">
              <button
                type="button"
                className="gd-showcase-btn gd-showcase-btn-primary"
                disabled={!draft.title.trim()}
                onClick={() =>
                  onStart({
                    ...draft,
                    prompt: '制作可编辑的' + categoryNames[item.kind] + '作品。' + item.action,
                  })
                }
              >
                {signedIn ? '复刻到工作台' : '用这个样例创作'} <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="gd-showcase-btn gd-showcase-btn-light"
                onClick={exportCurrent}
                aria-label="下载当前网页样品"
              >
                <Download size={17} /> HTML
              </button>
            </div>
            <div className="gd-showcase-editor-actions">
              <button type="button" className="gd-showcase-text-btn" aria-pressed={liked} onClick={onLike}>
                {liked ? '已点赞' : '点赞'}
              </button>
              {signedIn ? (
                <details>
                  <summary>举报案例</summary>
                  <label>
                    说明
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="gd-showcase-text-btn"
                    disabled={reporting || reason.trim().length < 3}
                    onClick={report}
                  >
                    提交举报
                  </button>
                </details>
              ) : (
                <a href="/auth" className="gd-showcase-text-btn">
                  登录后举报
                </a>
              )}
            </div>
            <p className="gd-showcase-feedback" role="status">
              {message}
            </p>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export default function PublicShowcase({
  onStart,
  onLogin,
  discover = false,
  signedIn = false,
  onWorkspace,
}: PublicShowcaseProps) {
  const [category, setCategory] = useState<ShowcaseKind | 'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState(() => {
    const saved = signedIn ? [] : stored<unknown>(keys.favorites, []);
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  });
  const [selected, setSelected] = useState<ShowcaseCase | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const needle = query.trim().toLocaleLowerCase();
  const results = showcaseCases.filter((item) => {
    if (category === 'saved' && !favorites.includes(item.id)) return false;
    if (category !== 'all' && category !== 'saved' && item.kind !== category) return false;
    if (!discover && category === 'all' && !needle && !curated.has(item.id)) return false;
    return (
      !needle ||
      [item.title, item.description, item.seed.brand, categoryNames[item.kind]]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle)
    );
  });

  const [likes, setLikes] = useState<string[]>(() => (signedIn ? [] : stored('gdai:showcase:likes', [])));
  const [notice, setNotice] = useState('');
  const [sync, setSync] = useState(false);
  type Reactions = { like: string[]; favorite: string[] };
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    setSync(true);
    request<Reactions>('/api/showcase/reactions')
      .then((r) => {
        if (live) {
          setFavorites(r.favorite);
          setLikes(r.like);
        }
      })
      .catch(() => {
        if (live) setNotice('未能读取账号收藏，请刷新后重试。');
      })
      .finally(() => {
        if (live) setSync(false);
      });
    return () => {
      live = false;
    };
  }, [signedIn]);
  async function reactTo(kind: 'favorite' | 'like', templateId: string) {
    if (sync) return;
    const items = kind === 'favorite' ? favorites : likes;
    const active = !items.includes(templateId);
    const next = active ? [...items, templateId] : items.filter((id) => id !== templateId);
    if (!signedIn) {
      if (kind === 'favorite') {
        setFavorites(next);
        store(keys.favorites, next);
      } else {
        setLikes(next);
        store('gdai:showcase:likes', next);
      }
      return;
    }
    setSync(true);
    setNotice('');
    try {
      const r = await request<Reactions>('/api/showcase/reactions', {
        method: 'POST',
        body: { kind, templateId, active },
      });
      setFavorites(r.favorite);
      setLikes(r.like);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setSync(false);
    }
  }

  function openCase(item: ShowcaseCase, event: MouseEvent<HTMLButtonElement>) {
    lastTrigger.current = event.currentTarget;
    trackShowcase(item.id, 'view');
    setSelected(item);
  }

  function closeCase() {
    setSelected(null);
    const target = lastTrigger.current;
    window.requestAnimationFrame(() => target?.focus());
  }

  return (
    <div className="gd-showcase">
      <a className="gd-showcase-skip" href="#gd-showcase-main">
        跳到主要内容
      </a>
      <header className="gd-showcase-nav">
        <div className="gd-showcase-wrap gd-showcase-nav-row">
          <a className="gd-showcase-brand" href="/" aria-label="果冻 AI 首页">
            <img src="/favicon-jelly.svg" alt="" width="33" height="33" />
            <span>果冻 AI</span>
          </a>
          <nav
            className={mobileNav ? 'gd-showcase-navlinks active' : 'gd-showcase-navlinks'}
            aria-label="主导航"
          >
            <a href="/discover" aria-current={discover ? 'page' : undefined}>
              案例库
            </a>
            <a href="/download">客户端下载</a>
            <a href="/billing">方案与积分</a>
          </nav>
          <div className="gd-showcase-head-actions">
            <button
              type="button"
              className="gd-showcase-btn gd-showcase-btn-light"
              onClick={signedIn ? onWorkspace : onLogin}
            >
              {signedIn ? '进入工作台' : '登录'}
            </button>
            <button
              type="button"
              className="gd-showcase-icon gd-showcase-mobile-toggle"
              aria-label={mobileNav ? '关闭导航' : '打开导航'}
              aria-expanded={mobileNav}
              onClick={() => setMobileNav((value) => !value)}
            >
              {mobileNav ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <main id="gd-showcase-main">
        {discover ? (
          <section className="gd-showcase-discover-hero gd-showcase-wrap">
            <a href="/">首页</a>
            <ChevronRight size={15} aria-hidden="true" />
            <span>案例库</span>
            <h1>每个案例，都能动手试。</h1>
            <p>选一个主题，先试玩或试听，再换成自己的名字和内容。</p>
          </section>
        ) : (
          <section className="gd-showcase-hero gd-showcase-wrap" aria-labelledby="gd-showcase-hero-title">
            <div className="gd-showcase-hero-text">
              <h1 id="gd-showcase-hero-title">
                这周上新，
                <br />
                一次做齐。
              </h1>
              <p>填一次店名、价格和日期，做出文案、海报和活动页。临时改价，三处一起更新。</p>
              <div className="gd-showcase-hero-actions">
                <button
                  className="gd-showcase-btn gd-showcase-btn-primary"
                  type="button"
                  onClick={(event) => openCase(tea, event)}
                >
                  试做新品发布 <ArrowRight size={19} />
                </button>
                <a className="gd-showcase-btn gd-showcase-btn-text" href="#gd-showcase-cases">
                  先逛案例 <ArrowDown size={17} />
                </a>
              </div>
              <div className="gd-showcase-hero-details">
                <Check size={17} aria-hidden="true" /> 试玩可直接打开，无需登录
              </div>
            </div>
            <button
              className="gd-showcase-hero-photo"
              type="button"
              aria-label="试用谷雨冷萃案例"
              onClick={(event) => openCase(tea, event)}
            >
              <img
                src={campaignPhoto}
                alt="日光下的磨砂茶瓶和一杯琥珀色冷萃茶"
                width="1260"
                height="840"
                fetchPriority="high"
              />
              <span className="gd-showcase-hero-caption">
                <span>
                  <small>品牌发布样板</small>
                  <strong>谷雨冷萃</strong>
                </span>
                <i>
                  <ArrowRight size={22} />
                </i>
              </span>
            </button>
          </section>
        )}
        <section
          id="gd-showcase-cases"
          className="gd-showcase-shelf"
          aria-labelledby="gd-showcase-cases-title"
        >
          <div className="gd-showcase-wrap">
            <div className="gd-showcase-shelf-heading">
              <div>
                <h2 id="gd-showcase-cases-title">{discover ? '全部案例' : '找一个喜欢的样例'}</h2>
                <p>
                  {discover
                    ? '按场景选案例，也可以按名称搜索。'
                    : '文案、画面、声音和网页都可预览，改完就能接着创作。'}
                </p>
              </div>
              {!discover && (
                <a className="gd-showcase-btn gd-showcase-btn-light" href="/discover">
                  查看全部 {showcaseCases.length} 个案例 <ArrowRight size={17} />
                </a>
              )}
            </div>
            <div className="gd-showcase-toolbar">
              <div className="gd-showcase-filters" role="group" aria-label="按类别筛选案例">
                <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
                  {discover ? '全部' : '精选'}
                </button>
                {showcaseCategories.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-pressed={category === item.id}
                    onClick={() => setCategory(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={category === 'saved'}
                  onClick={() => setCategory('saved')}
                >
                  <Bookmark size={15} /> 收藏{favorites.length ? ` (${favorites.length})` : ''}
                </button>
              </div>
              <label className="gd-showcase-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="搜索案例"
                  placeholder="搜索案例"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>
            <span className="gd-showcase-sr" role="status">
              {results.length} 个案例
            </span>
            {results.length ? (
              <div className="gd-showcase-cards">
                {notice && <p role="status">{notice}</p>}
                {results.map((item) => (
                  <ShowcaseCard
                    key={item.id}
                    item={item}
                    saved={favorites.includes(item.id)}
                    onOpen={(event) => openCase(item, event)}
                    onSave={() => reactTo('favorite', item.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="gd-showcase-empty">
                <h3>{category === 'saved' && !needle ? '还没有收藏案例' : '没有找到符合条件的案例'}</h3>
                <p>
                  {category === 'saved' && !needle
                    ? '点击卡片右上角的书签，把想尝试的案例留下来。'
                    : '换一个关键词或查看全部案例。'}
                </p>
                <button
                  type="button"
                  className="gd-showcase-btn gd-showcase-btn-light"
                  onClick={() => {
                    setCategory('all');
                    setQuery('');
                  }}
                >
                  清除筛选
                </button>
              </div>
            )}
          </div>
        </section>
        {!discover && (
          <section className="gd-showcase-wrap gd-showcase-next">
            <div>
              <h2>有自己的素材？</h2>
              <p>打开工作台，把参考图、文案或手头的草稿放进一个新项目。</p>
            </div>
            <button
              type="button"
              className="gd-showcase-btn gd-showcase-btn-primary"
              onClick={signedIn ? onWorkspace : onLogin}
            >
              {signedIn ? '进入工作台' : '登录后创建项目'} <ArrowRight size={19} />
            </button>
          </section>
        )}
      </main>
      <footer className="gd-showcase-footer">
        <div className="gd-showcase-wrap gd-showcase-footer-row">
          <a className="gd-showcase-brand" href="/">
            <img src="/favicon-jelly.svg" alt="" width="28" height="28" />
            <span>果冻 AI</span>
          </a>
          <nav aria-label="页脚导航">
            <a href="/terms">服务条款</a>
            <a href="/privacy">隐私说明</a>
            <a href="/ai-disclaimer">AI 使用说明</a>
          </nav>
        </div>
      </footer>
      {selected && (
        <CaseDialog
          key={selected.id}
          item={selected}
          signedIn={signedIn}
          liked={likes.includes(selected.id)}
          onLike={() => reactTo('like', selected.id)}
          onStart={(seed) => {
            trackShowcase(seed.templateId, 'start');
            closeCase();
            onStart(seed);
          }}
          onClose={closeCase}
        />
      )}
    </div>
  );
}
