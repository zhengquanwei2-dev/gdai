import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, Bookmark, Check, Flag, Heart, Link2, Menu, PencilLine, Plus, X } from 'lucide-react';
import { api, ApiError, request } from '../core/api';
import { copyText } from '../core/clipboard';
import { isPlainLeftClick, routeToPath, useRouter } from '../core/router';
import { useAuth, useToast } from '../core/store';
import type { PublicMarketplaceItem } from '../core/types';
import { getShowcaseCase, trackShowcase, type ShowcaseSeed } from './catalog';
import { DiscoveryGrid, categoryLabel, discoverPath, sourceOf, type DiscoveryItem, type Reactions } from './DiscoveryGrid';
import { ShowcaseEditor } from './ShowcaseEditor';
import { TemplatePreview } from './TemplatePreview';
import { useShowcaseReactions } from './useShowcaseReactions';
import './showcase.css';

export { getShowcaseCase, showcaseCases, type ShowcaseSeed } from './catalog';
export { buildShowcaseHtml } from './render';

interface PublicShowcaseProps {
  onStart: (seed: ShowcaseSeed) => void;
  onLogin: () => void;
  discover?: boolean;
  caseId?: string;
  signedIn?: boolean;
  onWorkspace: () => void;
}

function ReportForm({ item, onClose }: { item: DiscoveryItem; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [reporting, setReporting] = useState(false);
  const { notify } = useToast();

  async function report() {
    setReporting(true);
    try {
      await api.createTicket({
        subject: '作品举报 · ' + item.title,
        body: item.id + ' · ' + reason.trim(),
        category: 'other',
        priority: 'normal',
      });
      notify({ tone: 'success', title: '举报已提交，可在帮助中心查看处理进度。' });
      onClose();
    } catch (error) {
      notify({ tone: 'error', title: (error as Error).message });
      setReporting(false);
    }
  }

  return (
    <form className="gd-showcase-report" onSubmit={(event) => { event.preventDefault(); void report(); }}>
      <label>举报说明
        <textarea rows={2} maxLength={500} value={reason} required autoFocus onChange={(event) => setReason(event.target.value)} />
      </label>
      <button type="submit" className="gd-showcase-btn gd-showcase-btn-light" disabled={reporting || reason.trim().length < 3}>
        提交举报
      </button>
      <button type="button" className="gd-showcase-btn" onClick={onClose}>取消</button>
    </form>
  );
}

function DiscoveryDetail({ caseId, signedIn, onLogin, onStart, reactions }: {
  caseId: string;
  signedIn: boolean;
  onLogin: () => void;
  onStart: PublicShowcaseProps['onStart'];
  reactions: Reactions;
}) {
  const { navigate, goBack } = useRouter();
  const { notify } = useToast();
  const [item, setItem] = useState<DiscoveryItem | undefined>(() => getShowcaseCase(caseId));
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { likes, favorites, toggleFavorite, toggleLike, busy } = reactions;
  const from = history.state?.gdGalleryFrom;

  useEffect(() => {
    if (item || error) return;
    const controller = new AbortController();
    request<{ item: PublicMarketplaceItem }>(`/api/public/marketplace/${encodeURIComponent(caseId)}`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setItem(result.item);
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        setError(failure instanceof ApiError && failure.status === 404 ? '作品暂未公开或已撤回' : '作品加载失败，请稍后重试');
      });
    return () => controller.abort();
  }, [caseId, item, error]);

  useEffect(() => {
    if (!item) return;
    trackShowcase(item.id, 'view');
    if (from) title.current?.focus({ preventScroll: true });
  }, [item, from]);

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    if (from) goBack();
    else navigate(discoverPath, { replace: true });
  }

  async function share(id: string) {
    const copied = await copyText(`${location.origin}${discoverPath}/${encodeURIComponent(id)}`);
    notify(copied ? { tone: 'success', title: '已复制作品链接' } : { tone: 'warning', title: '请从地址栏复制作品链接' });
  }

  const saved = item && favorites.includes(item.id);
  const liked = item && likes.includes(item.id);
  return (
    <article className="gd-showcase-wrap gd-showcase-detail">
      <div className="gd-showcase-detail-nav">
        <a className="gd-showcase-btn" href={from || discoverPath} onClick={back}><ArrowLeft size={18} /> 返回发现</a>
        {item && (
          <div className="gd-showcase-tools">
            <button type="button" className="gd-showcase-btn" onClick={() => toggleLike(item.id)}
              aria-pressed={liked} aria-label={liked ? '取消点赞' : '点赞'} title={liked ? '取消点赞' : '点赞'} disabled={busy}>
              <Heart size={18} fill={liked ? 'currentColor' : 'none'} /><span>{liked ? '已点赞' : '点赞'}</span>
            </button>
            <button type="button" className="gd-showcase-btn" onClick={() => toggleFavorite(item.id)}
              aria-pressed={saved} aria-label={saved ? '取消收藏' : '收藏'} title={saved ? '取消收藏' : '收藏'} disabled={busy}>
              <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} /><span>{saved ? '已收藏' : '收藏'}</span>
            </button>
            <button type="button" className="gd-showcase-btn" onClick={() => void share(item.id)} aria-label="复制作品链接" title="复制作品链接">
              <Link2 size={18} /><span>复制链接</span>
            </button>
            <button type="button" className="gd-showcase-btn" aria-label="举报作品" title="举报作品" aria-expanded={reportOpen}
              onClick={() => signedIn ? setReportOpen(!reportOpen) : onLogin()}><Flag size={16} /></button>
          </div>
        )}
      </div>
      {!item ? (
        <div className="gd-showcase-empty" role="status">
          <h1>{error || '正在打开作品…'}</h1>
          {error && <button className="gd-showcase-btn gd-showcase-btn-light" type="button" onClick={() => setError('')}>重新加载</button>}
        </div>
      ) : (
        <>
          {reportOpen && <ReportForm item={item} onClose={() => setReportOpen(false)} />}
          <header className="gd-showcase-title">
            <div>
              <h1 ref={title} tabIndex={-1}>{item.title}</h1>
              <p>{sourceOf(item)}
                {'seed' in item ? <a href={`/topics/${item.kind}`}>{categoryLabel(item.kind)}</a> : <span>{item.category}</span>}
              </p>
            </div>
            {('seed' in item || item.canRemix) && (
              <button type="button" className="gd-showcase-btn gd-showcase-btn-primary gd-showcase-jump"
                onClick={() => document.getElementById('gd-showcase-edit')?.focus()}>
                <PencilLine size={16} /> 改同款
              </button>
            )}
          </header>
          {'seed' in item
            ? <ShowcaseEditor item={item} signedIn={signedIn} onStart={onStart} />
            : <TemplatePreview item={item} signedIn={signedIn} onLogin={onLogin} />}
        </>
      )}
    </article>
  );
}

export default function PublicShowcase({ onStart, onLogin, onWorkspace, discover = false, signedIn = false, caseId }: PublicShowcaseProps) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const reactions = useShowcaseReactions(signedIn ? user?.id : undefined);
  const [mobileNav, setMobileNav] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const marketplace = routeToPath({ page: 'marketplace' });

  useLayoutEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
    setMobileNav(false);
  }, [caseId]);

  function login(path = location.pathname + location.search) {
    try { sessionStorage.setItem('gdai:return-to', path); } catch { /* Login is still available. */ }
    onLogin();
  }

  return (
    <div className="gd-showcase" ref={pane}>
      <a className="gd-showcase-skip visually-hidden" href="#gd-showcase-main">跳到主要内容</a>
      <header className="gd-showcase-nav">
        <div className="gd-showcase-wrap gd-showcase-nav-row">
          <a className="gd-showcase-brand" href="/" aria-label="果冻 AI 首页">
            <img src="/favicon-jelly.svg" alt="" width="32" height="32" />果冻 AI
          </a>
          <nav className={mobileNav ? 'gd-showcase-navlinks active' : 'gd-showcase-navlinks'} id="gd-showcase-navlinks" aria-label="主导航">
            <a href="/">创作</a>
            <a href={discoverPath} aria-current={discover ? 'page' : undefined}>发现</a>
            <a href={routeToPath({ page: 'projects' })}>我的作品</a>
            <a href="/tools">创作工具</a>
            <a href="/tutorials">教程</a>
            {signedIn && <a href={`${marketplace}?mine=1`}>我的投稿</a>}
          </nav>
          <div className="gd-showcase-head-actions">
            <button type="button" className="gd-showcase-btn gd-showcase-submit"
              onClick={() => signedIn ? navigate(`${marketplace}?publish=1`) : login(`${marketplace}?publish=1`)}>
              <Plus size={17} />投稿
            </button>
            <button type="button" className="gd-showcase-btn gd-showcase-btn-primary" onClick={signedIn ? onWorkspace : () => login()}>
              {signedIn ? '工作台' : '登录'}
            </button>
            <button type="button" className="gd-showcase-btn gd-showcase-mobile-toggle" aria-controls="gd-showcase-navlinks"
              aria-label={mobileNav ? '关闭导航' : '打开导航'} aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}>
              {mobileNav ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>
      <main id="gd-showcase-main">
        {reactions.notice && (
          <div className="gd-showcase-notice gd-showcase-wrap" role="alert">{reactions.notice}
            <button type="button" onClick={reactions.reload}><Check size={15} />重新同步</button>
          </div>
        )}
        {caseId ? <DiscoveryDetail key={caseId} caseId={caseId} signedIn={signedIn} onStart={onStart} onLogin={() => login()} reactions={reactions} />
          : <DiscoveryGrid reactions={reactions} discover={discover} />}
      </main>
      <footer className="gd-showcase-footer gd-showcase-wrap">
        <a href="/topics">作品专题</a><a href="/pricing">方案与积分</a><a href="/download">客户端下载</a>
        <a href="/support">帮助中心</a><a href="/terms">服务条款</a><a href="/privacy">隐私说明</a>
        <a href="/ai-disclaimer">AI 使用说明</a>
      </footer>
    </div>
  );
}
