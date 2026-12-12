import { useExitPresence } from '../core/motion';
import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, AudioLines, ChevronDown, ChevronRight, Clock3, Compass,
  FileText, FolderOpen, GalleryHorizontalEnd, Headphones, Image as ImageIcon, ImagePlus,
  Layers3, LayoutPanelTop, LoaderCircle, Menu, Moon, PanelTop, Sparkles, Sun, X,
} from 'lucide-react';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { isPlainLeftClick, routeToPath, useRouter, type AppRoute } from '../core/router';
import { useAuth, useProjects, useTheme, useToast } from '../core/store';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbStartListening, orbPlay } from '../orb/orbBridge';
import { projectRoute, projectRouteLabel, useRecentProjects } from '../navigation/projectRoute';
import { readQuickDraft, type QuickMode } from '../production/quickDraft';
import { trackQuick } from '../core/showcaseMetrics';
import { showcaseCases, showcaseCategories, type ShowcaseKind } from '../showcase/catalog';
import { readLaunch, readLaunchImage, storeLaunch, studioOptions } from './homeStudio';
import './home.css';

const QuickCreate = lazyWithRetry(() => import('../production/QuickCreate'));
const HomeAssistant = lazyWithRetry(() => import('./HomeAssistant'));
const StudioLauncher = lazyWithRetry(() => import('./StudioLauncher'));

const modes = [
  { key: 'suite', label: '整套作品', icon: Layers3, example: '一趟海边旅行，做成游记、封面和有声网页' },
  { key: 'poster', label: '做海报', icon: ImageIcon, example: '周六下午三点，湖边的春日音乐会' },
  { key: 'text', label: '写图文', icon: FileText, example: '记录加班回家后，给自己做的一碗热汤面' },
  { key: 'speech', label: '配声音', icon: AudioLines, example: '夜色慢慢沉下来，海风里有一封远方的来信。' },
  { key: 'page', label: '做网页', icon: PanelTop, example: '一封送给朋友的生日邀请函，周日晚上七点见' },
] as const;

const featuredIds = [
  'coastal-diary', 'opening-invite', 'book-cover', 'guyu-tea',
  'song-kitchen', 'city-audio-guide', 'studio-card', 'lantern-pair',
];
const featured = featuredIds.flatMap(id => showcaseCases.filter(item => item.id === id));

function HomeLink({ to, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: AppRoute }) {
  const { navigate } = useRouter();
  return <a {...rest} href={routeToPath(to)} onClick={event => {
    if (isPlainLeftClick(event)) {
      event.preventDefault();
      navigate(to);
    }
  }}>{children}</a>;
}

function Inspiration() {
  const [kind, setKind] = useState<ShowcaseKind | 'all'>('all');
  const cards = kind === 'all' ? featured : showcaseCases.filter(item => item.kind === kind);
  return (
    <section className="gd-inspiration" aria-labelledby="gd-featured-title">
      <div className="gd-gallery-tools">
        <h2 id="gd-featured-title">灵感精选</h2>
        <div className="gd-filters" role="group" aria-label="筛选精选作品">
          <button aria-pressed={kind === 'all'} onClick={() => setKind('all')}>推荐</button>
          {showcaseCategories.map(item => (
            <button key={item.id} aria-pressed={item.id === kind} onClick={() => setKind(item.id)}>{item.label}</button>
          ))}
        </div>
        <HomeLink to={{ page: 'discover' }}>全部作品<ChevronRight size={16} /></HomeLink>
      </div>
      <div className="gd-cover-grid">
        {cards.map((item, index) => (
          <HomeLink key={item.id} to={{ page: 'discover', caseId: item.id }} className="gd-example">
            <div className="gd-print" key={kind} style={{ backgroundColor: item.palette[0] }}>
              <img src={item.cover} loading={index < 4 ? 'eager' : 'lazy'} width="620" height="420" alt="" />
              {item.kind === 'audio' && <span className="gd-listen"><Headphones size={18} />试听</span>}
            </div>
            <div className="gd-example-title"><strong>{item.title}</strong><ArrowUpRight size={18} /></div>
            <span className="gd-example-kind">{item.action}</span>
          </HomeLink>
        ))}
      </div>
    </section>
  );
}

function Attachment({ file, remove }: { file: File; remove: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="gd-attachment">
    {src && <img src={src} alt="参考图" />}<span>{file.name}</span>
    <button type="button" aria-label="移除参考图" onClick={remove}><X size={15} /></button>
  </div>;
}

type Trial = { mode: QuickMode; prompt: string; image: File | null; example?: boolean; trialId?: string };

export function HomePage() {
  const { user, booting } = useAuth();
  const { projects } = useProjects();
  const recent = useRecentProjects(projects);
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { navigate, route } = useRouter();
  const [initial] = useState(readLaunch);
  const [mode, setMode] = useState<QuickMode>(initial.mode);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [image, setImage] = useState<File | null>(initial.image);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [draft, setDraft] = useState(readQuickDraft);
  const [panel, setPanel] = useState<'assistant' | 'studios' | 'account' | null>(initial.studio ? 'studios' : null);
  const visiblePanel = useExitPresence(panel);
  const visibleTrial = useExitPresence(trial);
  const [dragging, setDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const jelly = useRef<HTMLDivElement>(null);
  const mascotSlot = useRef<HTMLDivElement>(null);
  const brandSlot = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const selected = modes.find(item => item.key === mode) || modes[0];
  const hasContent = !!(prompt.trim() || image);

  useEffect(() => {
    const refresh = () => setDraft(readQuickDraft());
    window.addEventListener('gdai:quick-draft', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('gdai:quick-draft', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    if (!initial.studio) return;
    const url = new URL(location.href);
    url.searchParams.delete('studio');
    url.searchParams.delete('resume');
    history.replaceState(history.state, '', url);
  }, [initial]);

  useEffect(() => {
    if (!initial.resumeId) return;
    let live = true;
    readLaunchImage(initial.resumeId).then(file => {
      if (!live) return;
      if (file) setImage(file);
      else notify({ tone: 'warning', title: '参考图暂存时间已过，请重新上传' });
      const url = new URL(location.href);
      url.searchParams.delete('resume');
      history.replaceState(history.state, '', url);
    }).catch(() => {
      if (live) notify({ tone: 'warning', title: '参考图恢复失败，请重新上传' });
    });
    return () => { live = false; };
  }, [initial.resumeId, notify]);

  useLayoutEffect(() => {
    const host = root.current;
    const avatar = jelly.current;
    const origin = mascotSlot.current;
    const brand = brandSlot.current;
    if (route.page !== 'home' || !host || !avatar || !origin || !brand) return;
    let frame = 0;
    let docked: boolean | undefined;
    let lastTransform = '';
    const update = () => {
      frame = 0;
      const source = origin.getBoundingClientRect();
      const target = brand.getBoundingClientRect();
      // Switch just before the title slides under the header. A small dead band
      // keeps a trackpad resting near the edge from reversing the trip repeatedly.
      const next = source.top <= target.bottom + (docked ? 22 : 14);
      if (docked !== next) {
        if (docked !== undefined && document.documentElement.dataset.motion !== 'reduced' &&
          window.matchMedia('(prefers-reduced-motion: no-preference)').matches) avatar.dataset.moving = 'true';
        docked = next;
        host.dataset.docked = String(docked);
      }
      const anchor = docked ? target : source;
      const x = anchor.left + anchor.width / 2 - 38;
      const y = anchor.top + anchor.height / 2 - 38;
      const transform = `translate3d(${x}px, ${y}px, 0) scale(${anchor.width / 76})`;
      if (lastTransform !== transform) {
        avatar.style.transform = transform;
        lastTransform = transform;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const settle = (event: TransitionEvent) => {
      if (event.target === avatar && event.propertyName === 'transform') delete avatar.dataset.moving;
    };
    update();
    const observer = new ResizeObserver(schedule);
    for (const element of [host, origin, brand]) observer.observe(element);
    avatar.addEventListener('transitionend', settle);
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      avatar.removeEventListener('transitionend', settle);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [route]);

  function selectImage(file?: File) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type) || file.size > 20 * 1024 * 1024) {
      notify({ tone: 'warning', title: '请选择 20 MB 内的 JPG、PNG、WebP、GIF 或 AVIF 图片' });
      return;
    }
    setImage(file);
    orbPlay('upload');
    input.current?.focus();
  }

  function tryNow() {
    const trialId = crypto.randomUUID();
    trackQuick('quick_start', trialId);
    if (!prompt.trim() && !image) {
      setPrompt(selected.example);
      setTrial({ prompt: selected.example, image: null, mode, example: true, trialId });
      return;
    }
    setTrial({ prompt: prompt.trim(), image, mode, trialId });
  }

  async function signIn() {
    try {
      const returnTo = await storeLaunch({ prompt, image, mode });
      navigate(`/auth?returnTo=${encodeURIComponent(returnTo)}&cancelTo=${encodeURIComponent(returnTo)}`);
    } catch {
      notify({ tone: 'warning', title: '浏览器无法暂存这份素材，请先免费试做并下载' });
    }
  }

  return (
    <div className="gd-home" ref={root}>
      <a className="skip-link visually-hidden" href="#ms-main-content">跳到创作区</a>
      <header className="gd-masthead">
        <div className="gd-toprow">
          <a className="gd-wordmark" href="/" onClick={event => {
            if (!isPlainLeftClick(event)) return;
            event.preventDefault();
            root.current?.scrollIntoView({ block: 'start' });
          }}><span ref={brandSlot}><img src="/brand.svg" width="37" height="37" alt="" /></span>果冻 AI</a>
          <nav className="gd-home-links" aria-label="主导航">
            <a href="#ms-main-content" aria-current="page">创作</a>
            <HomeLink to={{ page: 'discover' }}>发现</HomeLink>
            <HomeLink to={{ page: 'projects' }}>我的作品</HomeLink>
            <button onClick={() => setPanel('studios')}>创作工具<ChevronDown size={15} /></button>
            <a href="/tutorials">教程</a>
          </nav>
          <div className="gd-utilities">
            <button className="gd-icon" onClick={toggleTheme} aria-label="切换明暗主题" title="切换明暗主题">
              {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {user ? (
              <button className="gd-profile" onClick={() => setPanel('account')} aria-label="打开个人菜单">
                <span>{(user.displayName || user.username).slice(0, 1)}</span><ChevronDown size={15} />
              </button>
            ) : <button className="gd-enter" disabled={booting} onClick={signIn}>登录 / 注册</button>}
            <button className="gd-icon gd-compact-menu" onClick={() => setPanel('studios')} aria-label="创作工具"><Menu size={20} /></button>
          </div>
        </div>
      </header>
      <div className="gd-home-jelly" ref={jelly}>
        <InlineOrbAvatar scene="home" size={76} label="小果冻创作助手与形象设置" onClick={() => setPanel('assistant')} />
      </div>
      <main id="ms-main-content" tabIndex={-1}>
        <section className="gd-create" aria-labelledby="gd-home-title">
          <div className="gd-hello"><div ref={mascotSlot} className="gd-jelly-slot" /><h1 id="gd-home-title">今天想做点什么？</h1></div>
          <form className="gd-composer" data-dragging={dragging} data-ready={hasContent} onSubmit={e => { e.preventDefault(); tryNow(); }}
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={e => { e.preventDefault(); setDragging(false); selectImage(e.dataTransfer.files[0]); }}>
            {image && <Attachment file={image} remove={() => setImage(null)} />}
            <textarea ref={input} value={prompt} maxLength={4000} aria-label="输入创作内容"
              placeholder={dragging ? '松开添加图片' : `试试写下「${selected.example}」`}
              onChange={e => { setPrompt(e.target.value); if (e.target.value) orbStartListening(); }}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                  e.preventDefault(); tryNow();
                }
              }}
              onPaste={e => {
                const photo = Array.from(e.clipboardData.files).find(file => file.type.startsWith('image/'));
                if (photo) { e.preventDefault(); selectImage(photo); }
              }} />
            <div className="gd-composer-bar">
              <input hidden type="file" ref={chooser} accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={e => { selectImage(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" aria-label={image ? '更换图片' : '上传图片'} onClick={() => chooser.current?.click()}>
                <ImagePlus size={19} /><span>{image ? '更换图片' : '上传图片'}</span>
              </button>
              <button type="button" aria-label="小果冻帮我改" onClick={() => setPanel('assistant')}>
                <Sparkles size={18} /><span>帮我改</span>
              </button>
              <button type="submit" className="gd-create-btn"><span key={String(hasContent)}>{hasContent ? '免费试做' : '试试示例'}</span> <ArrowRight size={18} /></button>
            </div>
          </form>
          <div className="gd-modes" role="group" aria-label="作品类型">
            {modes.map(({ key, label, icon: Icon }) => (
              <button key={key} aria-pressed={mode === key} onClick={() => { setMode(key); orbPlay('affirm'); }}>
                <Icon size={18} /><span>{label}</span>
              </button>
            ))}
          </div>
          <div className="gd-resume">
            {draft && <button onClick={() => setTrial({ prompt: '', image: null, mode: draft.mode })}>
              <Clock3 size={16} />本机草稿<strong>{draft.brief.title || '未命名作品'}</strong>继续编辑<ChevronRight size={15} />
            </button>}
            {user && recent[0] && <HomeLink to={projectRoute(recent[0])}>
              <FolderOpen size={16} />上次做到<strong>{recent[0].title}</strong>{projectRouteLabel(recent[0])}<ChevronRight size={15} />
            </HomeLink>}
          </div>
        </section>
        <Inspiration />
        <section className="gd-home-tools" aria-label="快捷入口">
          <button onClick={() => setPanel('studios')}><LayoutPanelTop size={19} />专业工作室</button>
          <HomeLink to={{ page: 'produce' }}><GalleryHorizontalEnd size={19} />超级创作</HomeLink>
          <a href="/topics"><Compass size={19} />创作专题</a>
          <a href="/tools">全部工具<ArrowUpRight size={16} /></a>
        </section>
      </main>
      <footer className="gd-home-foot">
        <span>果冻 AI</span><a href="/pricing">方案与积分</a><a href="/download">客户端下载</a><a href="/support">帮助</a>
        <a href="/terms">使用条款</a><a href="/privacy">隐私说明</a><a href="/ai-disclaimer">AI 声明</a>
      </footer>
      <Suspense fallback={<div role="status" className="gd-home-loading"><LoaderCircle size={17} />正在打开…</div>}>
        {visibleTrial && <QuickCreate {...visibleTrial} open={!!trial} onClose={() => { setTrial(null); setDraft(readQuickDraft()); }} />}
        {visiblePanel === 'assistant' && <HomeAssistant open={!!panel} prompt={prompt} hasImage={!!image} mode={mode}
          onClose={() => setPanel(null)} onApply={value => { setPrompt(value); setPanel(null); requestAnimationFrame(() => input.current?.focus()); }} />}
        {(visiblePanel === 'studios' || visiblePanel === 'account') && <StudioLauncher open={!!panel} key={visiblePanel} account={visiblePanel === 'account'}
          input={{ prompt, mode, image }} selected={initial.studio && studioOptions.find(studio => studio.id === initial.studio)?.id}
          onClose={() => setPanel(null)} openAssistant={() => setPanel('assistant')} />}
      </Suspense>
    </div>
  );
}
