import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AudioLines, Bookmark, Gamepad2, PanelsTopLeft, Search } from 'lucide-react';
import { request } from '../core/api';
import { isPlainLeftClick, routeToPath, useRouter } from '../core/router';
import type { PublicMarketplaceItem } from '../core/types';
import { TemplateCover } from '../ui/TemplateCover';
import { showcaseCases, showcaseCategories, type ShowcaseCase, type ShowcaseKind } from './catalog';
import type { useShowcaseReactions } from './useShowcaseReactions';

export type DiscoveryItem = ShowcaseCase | PublicMarketplaceItem;
export type Reactions = ReturnType<typeof useShowcaseReactions>;
export const discoverPath = routeToPath({ page: 'discover' });

const categories = [...showcaseCategories, { id: 'workflow', label: '工作流' }] as const;
const templateKinds = { image: 'design', speech: 'audio', code: 'site', chat: 'social', workflow: 'workflow' } as const;
const templateLabels = { image: '生图', speech: '配音', code: '网页', chat: '策划', workflow: '工作流' };
const featured = ['coastal-diary', 'opening-invite', 'beat-studio', 'studio-card', 'dinner-poll', 'guyu-tea'];

function categoryOf(item: DiscoveryItem) {
  if ('seed' in item) return item.kind;
  if (item.kind === 'code' && /游戏|闯关|消除|挑战/.test(`${item.category} ${item.title} ${item.tags.join(' ')}`)) return 'game';
  return templateKinds[item.kind];
}

export function sourceOf(item: DiscoveryItem) {
  return 'seed' in item || item.official ? '果冻 AI 官方' : item.authorName || '创作者投稿';
}

export function categoryLabel(kind: ShowcaseKind | 'workflow') {
  return categories.find((category) => category.id === kind)?.label;
}

function matches(item: DiscoveryItem, term: string) {
  const details = 'seed' in item
    ? [item.seed.brand, item.description, item.action, ...item.copy]
    : [item.summary, item.category, ...item.tags, templateLabels[item.kind], item.payload.prompt];
  const text = [item.title, sourceOf(item), categoryLabel(categoryOf(item)), ...details].join(' ').toLowerCase();
  return term.split(/\s+/).every((word) => text.includes(word));
}

function gallery(templates: PublicMarketplaceItem[]) {
  const ordered: DiscoveryItem[] = [];
  const samples = [...showcaseCases].sort((a, b) => {
    const rank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
    return rank(a.id) - rank(b.id);
  });
  const submissions = templates.filter((item) => !item.official);
  const originals = templates.filter((item) => item.official);
  // Keep the first row stable while public submissions load.
  ordered.push(...samples.splice(0, 4));
  while (samples.length || submissions.length || originals.length) {
    ordered.push(...submissions.splice(0, 1), ...samples.splice(0, 3), ...originals.splice(0, 1));
  }
  return ordered;
}

function readFilters() {
  const params = new URLSearchParams(location.search);
  const kind = params.get('kind') || params.get('category') || 'all';
  const source = params.get('source');
  return {
    query: params.get('q') || '',
    kind: categories.some((item) => item.id === kind) || Object.hasOwn(templateKinds, kind) ? kind : 'all',
    category: params.get('cat') || '',
    saved: ['1', 'true'].includes(params.get('fav') || ''),
    source: source === 'official' || source === 'community' ? source : 'all',
  };
}

function Artwork({ item, priority }: { item: DiscoveryItem; priority: boolean }) {
  const image = 'seed' in item ? item.cover : item.coverUrl;
  const [broken, setBroken] = useState(false);
  const kind = categoryOf(item);
  return (
    <div className="gd-showcase-card-art" aria-hidden="true">
      {image && !broken ? (
        <img src={image} alt="" loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'} onError={() => setBroken(true)} />
      ) : 'seed' in item ? (
        <span className="gd-showcase-art-fallback" style={{ background: item.palette[0], color: item.palette[1] }}>
          {item.seed.brand}
        </span>
      ) : <TemplateCover item={item} />}
      {kind === 'audio' && <span className="gd-showcase-play"><AudioLines size={16} /> 试听</span>}
      {kind === 'game' && <span className="gd-showcase-play"><Gamepad2 size={17} /> 试玩</span>}
      {kind === 'site' && <span className="gd-showcase-play"><PanelsTopLeft size={15} /> 预览</span>}
    </div>
  );
}

export function DiscoveryGrid({ reactions, discover }: { reactions: Reactions; discover: boolean }) {
  const { navigate } = useRouter();
  const [filters, setFilters] = useState(readFilters);
  const [templates, setTemplates] = useState<PublicMarketplaceItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const section = useRef<HTMLElement>(null);
  const restored = useRef(false);
  const { favorites, busy, toggleFavorite } = reactions;
  const { query, kind, category, saved, source } = filters;

  useEffect(() => {
    if (status !== 'loading') return;
    const controller = new AbortController();
    request<{ items: PublicMarketplaceItem[] }>('/api/public/marketplace', { signal: controller.signal })
      .then(({ items }) => {
        if (controller.signal.aborted) return;
        setTemplates(items);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [status]);

  const works = useMemo(() => gallery(templates), [templates]);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return works.filter((item) => {
      const official = 'seed' in item || item.official;
      if (source !== 'all' && official !== (source === 'official')) return false;
      if (saved && !favorites.includes(item.id)) return false;
      if (kind !== 'all' && kind !== categoryOf(item) && kind !== item.kind) return false;
      if (category && (!('category' in item) || item.category !== category)) return false;
      return !term || matches(item, term);
    });
  }, [works, source, saved, favorites, kind, category, query]);

  useLayoutEffect(() => {
    if (restored.current || status === 'loading' || (saved && busy)) return;
    restored.current = true;
    const position = history.state?.gdGallery;
    const container = section.current?.closest('.gd-showcase');
    if (container && position) {
      container.scrollTop = position.top;
      document.getElementById(`gd-work-${position.id}`)?.focus({ preventScroll: true });
    }
    const selected = section.current?.querySelector<HTMLButtonElement>('.gd-showcase-filters button[aria-pressed=true]');
    if (selected && selected.parentElement) selected.parentElement.scrollLeft = selected.offsetLeft - 8;
  }, [status, busy, saved]);

  function change(next: Partial<typeof filters>) {
    const updated = { ...filters, ...next };
    const params = new URLSearchParams(location.search);
    for (const key of ['kind', 'category', 'cat', 'q', 'source', 'fav']) params.delete(key);
    if (updated.kind !== 'all') params.set('kind', updated.kind);
    if (updated.category) params.set('cat', updated.category);
    if (updated.query) params.set('q', updated.query);
    if (updated.source !== 'all') params.set('source', updated.source);
    if (updated.saved) params.set('fav', '1');
    const nextPath = location.pathname + (params.size ? `?${params}` : '');
    history.replaceState({ ...history.state, gdGallery: null }, '', nextPath);
    setFilters(updated);
  }

  function open(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    const from = location.pathname + location.search;
    const top = section.current?.closest('.gd-showcase')?.scrollTop || 0;
    history.replaceState({ ...history.state, gdGallery: { top, id } }, '');
    navigate(event.currentTarget.pathname);
    history.replaceState({ ...history.state, gdGalleryFrom: from }, '');
  }

  const count = works.filter((item) => favorites.includes(item.id)).length;
  const loading = status === 'loading' || (saved && busy);
  return (
    <section className="gd-showcase-wrap gd-showcase-shelf" ref={section} aria-labelledby="gd-gallery-title">
      <div className="gd-showcase-toolbar">
        <h1 id="gd-gallery-title">发现作品</h1>
        <label className="gd-showcase-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" aria-label="搜索作品和模板" placeholder="搜索作品、模板或创作者"
            value={query} onChange={(event) => change({ query: event.target.value })} />
        </label>
        <button className="gd-showcase-btn gd-showcase-btn-light" type="button" aria-pressed={saved}
          onClick={() => change({ saved: !saved })}>
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /> 收藏{count ? ` ${count}` : ''}
        </button>
        {!discover && <a className="gd-showcase-btn gd-showcase-btn-light" href={discoverPath}>全部作品</a>}
      </div>
      <div className="gd-showcase-filter-line">
        <div className="gd-showcase-filters" role="group" aria-label="作品类型">
          <button type="button" aria-pressed={kind === 'all' && !category}
            onClick={() => change({ kind: 'all', category: '' })}>全部</button>
          {categories.map((item) => (
            <button key={item.id} type="button" aria-pressed={kind === item.id && !category}
              onClick={() => change({ kind: item.id, category: '' })}>{item.label}</button>
          ))}
          {(category || (Object.hasOwn(templateKinds, kind) && kind !== 'workflow')) && (
            <button type="button" aria-pressed="true" onClick={() => change({ kind: 'all', category: '' })}>
              {category || templateLabels[kind as keyof typeof templateLabels]} ×
            </button>
          )}
        </div>
        <select aria-label="作品来源" value={source} onChange={(event) => change({ source: event.target.value })}>
          <option value="all">全部来源</option>
          <option value="official">官方作品</option>
          <option value="community">创作者投稿</option>
        </select>
      </div>
      {status === 'error' && (
        <p className="gd-showcase-notice" role="status">公开模板加载失败。
          <button type="button" onClick={() => setStatus('loading')}>重试</button>
        </p>
      )}
      <span className="visually-hidden" role="status">找到 {results.length} 件作品</span>
      {results.length ? (
        <div className="gd-showcase-cards">
          {results.map((item, index) => {
            const bookmarked = favorites.includes(item.id);
            return (
              <article className="gd-showcase-card" key={item.id}>
                <a id={`gd-work-${item.id}`} className="gd-showcase-card-button"
                  href={`${discoverPath}/${encodeURIComponent(item.id)}`}
                  onClick={(event) => open(event, item.id)}>
                  <Artwork key={index < 4 ? `${kind}|${category}|${source}|${saved}` : undefined} item={item} priority={index < 4} />
                  <h2>{item.title}</h2>
                  <div className="gd-showcase-card-info">
                    <span>{'seed' in item ? categoryLabel(item.kind) : item.category || templateLabels[item.kind]}</span>
                    <span>{sourceOf(item)}</span>
                  </div>
                </a>
                <button className="gd-showcase-save" type="button" onClick={() => toggleFavorite(item.id)}
                  disabled={busy} aria-pressed={bookmarked} title={bookmarked ? '取消收藏' : '收藏'}
                  aria-label={`${bookmarked ? '取消收藏' : '收藏'}${item.title}`}>
                  <Bookmark size={18} fill={bookmarked ? 'currentColor' : 'none'} />
                </button>
              </article>
            );
          })}
        </div>
      ) : loading ? (
        <p className="gd-showcase-empty" role="status">正在加载作品…</p>
      ) : (
        <div className="gd-showcase-empty">
          <h2>{saved && !count ? '还没有收藏作品' : '没有找到符合条件的作品'}</h2>
          <button className="gd-showcase-btn gd-showcase-btn-light" type="button"
            onClick={() => change({ query: '', kind: 'all', saved: false, source: 'all', category: '' })}>
            查看全部作品
          </button>
        </div>
      )}
    </section>
  );
}
