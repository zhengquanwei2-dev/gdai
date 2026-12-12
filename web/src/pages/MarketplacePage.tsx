import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Eye, Heart, Monitor, Pencil, Plus, Search, Smartphone, Sparkles, Square, Trash2, Undo2, Volume2 } from 'lucide-react';
import { api, request } from '../core/api';
import { copyText } from '../core/clipboard';
import { playChime, speakText, stopSpeech } from '../core/sound';
import { useShowcaseReactions } from '../showcase/useShowcaseReactions';
import { useAuth, useProjects, useToast } from '../core/store';
import { useRouter } from '../core/router';
import type { MarketplaceItem, PublicMarketplaceItem, StudioKind } from '../core/types';
import { licenseNames, SubmissionDialog, SubmissionFiles, type Submission } from '../ui/SubmissionDialog';
import { Badge, Button, EmptyState, SegmentedTabs } from '../ui/Primitives';
import { CardGridSkeleton } from '../ui/Skeleton';
import { TemplateCover } from '../ui/TemplateCover';
import { ConfirmModal, Modal } from '../ui/Modal';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbPlay } from '../orb/orbBridge';
import { setStudioHandoff } from '../studios/studioHandoff';
import './libraryMotion.css';

type Entry = PublicMarketplaceItem | Submission;
const statusNames = { private: '仅自己可见', pending: '待审核', approve: '已公开', reject: '已退回', withdrawn: '已撤回' };

function sanitizeBrandText(text: string): string {
  return text.replace(/模枢\s*AI|模枢工坊|模枢/g, '果冻AI');
}

function extractSpeechLines(tpl: MarketplaceItem): Array<{ speaker: string; text: string }> {
  const payload = (tpl.payload || {}) as Record<string, unknown>;
  const rawParas = Array.isArray(payload.paragraphs) ? payload.paragraphs : Array.isArray(payload.lines) ? payload.lines : null;
  if (rawParas?.length) {
    return rawParas
      .map((item, idx) => {
        const obj = (item || {}) as Record<string, unknown>;
        const txt = sanitizeBrandText(String(obj.text || obj.content || '').trim());
        const spk = sanitizeBrandText(String(obj.speaker || obj.role || (idx % 2 === 0 ? '旁白' : '主讲人')));
        return txt ? { speaker: spk, text: txt } : null;
      })
      .filter((x): x is { speaker: string; text: string } => Boolean(x));
  }
  const rawPrompt = sanitizeBrandText(String(payload.prompt || payload.script || tpl.summary || '').trim());
  if (!rawPrompt) return [];
  return rawPrompt
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const m = line.match(/^([^：:]{1,10})[：:]\s*(.+)$/);
      return m ? { speaker: m[1].trim(), text: m[2].trim() } : { speaker: idx % 2 === 0 ? '旁白' : '主讲人', text: line };
    });
}

function buildTemplatePreviewHtml(tpl: MarketplaceItem): string | null {
  const files = tpl.payload?.starterFiles as Record<string, string> | undefined;
  if (!files || !files['index.html']) return null;
  let html = files['index.html'];
  if (files['style.css']) {
    html = html.replace(/<link[^>]+style\.css[^>]*>/i, `<style>${files['style.css']}</style>`);
  }
  if (files['app.js']) {
    html = html.replace(/<script[^>]+app\.js[^>]*><\/script>/i, `<script>${files['app.js']}<\/script>`);
  }
  return sanitizeBrandText(html);
}

export function MarketplacePage() {
  const { user } = useAuth();
  const { refreshProjects } = useProjects();
  const { navigate } = useRouter();
  const { notify } = useToast();

  const initQuery = useMemo(() => new URLSearchParams(window.location.search), []);
  const [items, setItems] = useState<Entry[]>([]);
  const [kind, setKind] = useState<'all' | 'chat' | 'image' | 'code' | 'speech' | 'workflow'>(() => {
    const k = initQuery.get('kind');
    return k === 'chat' || k === 'image' || k === 'code' || k === 'speech' || k === 'workflow' ? k : 'all';
  });
  const [categoryFilter, setCategoryFilter] = useState<string>(() => initQuery.get('cat') || 'all');
  const [sortBy, setSortBy] = useState<'featured' | 'popular' | 'newest'>('featured');
  const [mineOnly, setMineOnly] = useState(() => initQuery.get('mine') === '1');
  const [search, setSearch] = useState(() => initQuery.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => (initQuery.get('q') || '').trim());
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 220);
    return () => window.clearTimeout(t);
  }, [search]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Submission | 'new' | null>(() => initQuery.get('publish') === '1' ? 'new' : null);
  const [deleting, setDeleting] = useState<Submission | null>(null);
  const [previewItem, setPreviewItem] = useState<Entry | null>(null);
  const [revision, setRevision] = useState(0);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [auditionPlaying, setAuditionPlaying] = useState(false);

  const stopAudition = useCallback(() => {
    stopSpeech('marketplace');
    setAuditionPlaying(false);
  }, []);

  useEffect(() => {
    if (!previewItem) {
      stopAudition();
      setPreviewViewport('desktop');
    }
  }, [previewItem, stopAudition]);

  useEffect(() => () => stopAudition(), [stopAudition]);
  const [favOnly, setFavOnly] = useState(() => initQuery.get('fav') === '1' || initQuery.get('fav') === 'true');
  const { favorites, toggleFavorite, busy, notice } = useShowcaseReactions(user?.id);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (kind !== 'all') qs.set('kind', kind);
    if (categoryFilter !== 'all') qs.set('cat', categoryFilter);
    if (search.trim()) qs.set('q', search.trim());
    if (favOnly) qs.set('fav', '1');
    if (mineOnly) qs.set('mine', '1');
    const next = qs.toString() ? `${window.location.pathname}?${qs.toString()}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [kind, categoryFilter, search, favOnly, mineOnly]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const c = item.category?.trim();
      if (c) set.add(c);
    }
    return ['all', ...Array.from(set)];
  }, [items]);

  useEffect(() => {
    if (categoryFilter !== 'all' && items.length > 0 && !categories.includes(categoryFilter)) {
      setCategoryFilter('all');
    }
  }, [categories, categoryFilter, items.length]);

  const visibleItems = useMemo(() => {
    const filtered = items.filter((i) => {
      if (favOnly && !favorites.includes(i.id)) return false;
      if (categoryFilter !== 'all' && (i.category?.trim() || '') !== categoryFilter) return false;
      return true;
    });
    const sorted = [...filtered];
    if (sortBy === 'popular') {
      sorted.sort((a, b) => (b.remixCount || 0) - (a.remixCount || 0));
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
    } else {
      sorted.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.remixCount || 0) - (a.remixCount || 0));
    }
    return sorted;
  }, [items, favOnly, favorites, categoryFilter, sortBy]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const query = new URLSearchParams();
    if (kind !== 'all') query.set('kind', kind);
    if (debouncedSearch) query.set('q', debouncedSearch);
    if (mineOnly) query.set('mine', '1');
    setLoading(true);
    setItems([]);
    request<{ items: Entry[] }>(`/api/marketplace?${query}`, { signal })
      .then((res) => { if (!signal.aborted) setItems(res.items); })
      .catch((err) => { if (!signal.aborted) notify({ tone: 'error', title: err.message }); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, debouncedSearch, mineOnly, notify, revision, user?.id]);

  const reload = () => setRevision((value) => value + 1);
  const withdraw = async (item: Submission) => {
    try {
      await request(`/api/marketplace/${item.id}/withdraw`, {
        method: 'POST', body: { reviewRevision: item.reviewRevision },
      });
      notify({ tone: 'success', title: '投稿已撤回，原稿已保留' });
      reload();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleRemix = async (tpl: MarketplaceItem, _ev?: React.MouseEvent) => {
    try {
      const res = await api.remixMarketplaceItem(tpl.id, { original: 'reviewState' in tpl });
      const targetStudio: StudioKind = (res.studio as StudioKind) || 'chat';
      const tplPrompt = typeof res.template.payload?.prompt === 'string' ? res.template.payload.prompt.trim() : '';
      if (tplPrompt && (targetStudio === 'chat' || targetStudio === 'image' || targetStudio === 'code' || targetStudio === 'speech')) {
        setStudioHandoff({ projectId: res.project.id, target: targetStudio, prompt: tplPrompt });
      }
      await refreshProjects();
      orbPlay('bounce');
      playChime('create');
      notify({ tone: 'success', title: `已一键复刻「${tpl.title}」` });
      navigate({
        page: 'studio',
        projectId: res.project.id,
        studio: targetStudio,
      });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  return (
    <div className="ms-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={68} elevated initialAction="celebrate" clickAction="sparkle" openQuickChat label="模板市场 AI 向导" />
          <div>
            <h1>灵感与模板市场</h1>
            <p>网页、海报、配音剧本和工作流</p>
          </div>
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <Plus size={16} /> 新建模板或投稿
        </Button>
      </div>

      <div className="ms-filter-bar">
        <div className="ms-filter-row">
          <div className="ms-search-field">
            <Search size={16} className="ms-search-icon" aria-hidden="true" />
            <input
              className="ms-input ms-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索模板标题、标签或用途…"
              aria-label="搜索模板"
            />
          </div>
          <SegmentedTabs
            ariaLabel="筛选模板类型"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: '全部' },
              { value: 'code', label: '网页' },
              { value: 'image', label: '生图' },
              { value: 'speech', label: '配音' },
              { value: 'chat', label: '策划' },
              { value: 'workflow', label: '工作流' },
            ]}
          />
          <select
            className="ms-select"
            style={{ width: 'auto' }}
            aria-label="模板排序方式"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'popular' | 'newest')}
          >
            <option value="featured">官方精选优先</option>
            <option value="popular">按复用热度</option>
            <option value="newest">按最新发布</option>
          </select>
          <Button
            variant={favOnly ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={favOnly}
            onClick={() => { setFavOnly((v) => !v); setMineOnly(false); }}
          >
            <Heart size={14} /> 我的收藏
          </Button>
          <Button
            variant={mineOnly ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={mineOnly}
            onClick={() => { setMineOnly((v) => !v); setCategoryFilter('all'); setFavOnly(false); }}
          >
            <Pencil size={14} /> 我的创作
          </Button>
        </div>
        {notice && <p role="status">{notice}</p>}

        {(categories.length > 1 || mineOnly) && (
          <div className="ms-chip-rail" role="group" aria-label="按分类筛选">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`ms-chip ${categoryFilter === cat ? 'is-active' : ''}`}
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
              >
                <span>{cat === 'all' ? '全部分类' : cat}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && visibleItems.length === 0 ? (
        <CardGridSkeleton count={8} height={240} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={32} />}
          title="暂无匹配模板"
          description={mineOnly ? '新建个人模板或从项目交付清单投稿。' : '可调整分类或搜索词。'}
        />
      ) : (
        <div className="gd-library-results gd-market-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
          {visibleItems.map((item) => {
            const isFav = favorites.includes(item.id);
            const own = 'reviewState' in item ? item : null;
            const active = own?.reviewState === 'approve' || own?.reviewState === 'pending';
            return (
            <article key={item.id} data-removing={deleting?.id === item.id || undefined}
              className="ms-card ms-card-interactive ms-content-auto" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, overflowWrap: 'anywhere', minWidth: 0 }}>
              {item.coverUrl.startsWith('/api/') ? (
                <img loading="lazy" src={item.coverUrl} alt={item.title} style={{ width: '100%', height: 150, objectFit: 'contain' }} />
              ) : <TemplateCover item={item} />}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
                  <Badge tone="brand">{item.category}</Badge>
                  {item.featured && <Badge tone="bronze">精选</Badge>}
                  {own && <Badge tone={item.visibility === 'public' ? 'success' : 'neutral'}>{item.visibility === 'hidden' ? '已下架' : statusNames[own.reviewState]}</Badge>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {!own && item.canRemix && <span className="ms-hint">{item.remixCount} 次复刻</span>}
                  {!own && <Button
                    size="icon"
                    variant="ghost"
                    aria-label={isFav ? `取消收藏 ${item.title}` : `收藏 ${item.title}`}
                    aria-pressed={isFav}
                    disabled={busy}
                    onClick={() => toggleFavorite(item.id)}
                  >
                    <Heart className="gd-market-heart" size={14} style={{ color: isFav ? 'var(--danger)' : undefined, fill: isFav ? 'var(--danger)' : 'transparent' }} />
                  </Button>}
                </div>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{item.title}</h2>
              <p className="ms-hint" style={{ margin: 0, flex: 1 }}>{item.summary}</p>
              {item.tags.length > 0 && (
                <div
                  className="ms-hint"
                  style={{
                    fontSize: '0.76rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="ms-hint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.authorName}{!item.official && (!own || active) && ` · ${licenseNames[item.license]}`}
                  </span>
                  {own && active && <Button size="sm" variant="ghost" onClick={() => withdraw(own)}><Undo2 size={14} /> 撤回投稿</Button>}
                  {own && !active && <Button size="icon" variant="ghost" aria-label="删除原稿" title="删除原稿" onClick={() => setDeleting(own)}><Trash2 size={14} /></Button>}
                </div>
                {own && <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Button size="sm" onClick={() => setEditing(own)}><Pencil size={14} /> {active ? '编辑并重审' : '编辑或投稿'}</Button>
                  {own.visibility === 'public' && <a href={`/discover/${own.id}`}>查看公开页</a>}
                </div>}
                <div style={{ display: 'grid', gridTemplateColumns: item.canRemix ? '1fr 1fr' : '1fr', gap: 8 }}>
                  <Button size="sm" variant="secondary" onClick={() => setPreviewItem(item)} style={{ width: '100%' }}>
                    <Eye size={14} /> {own ? '查看原稿' : '预览作品'}
                  </Button>
                  {item.canRemix && <Button size="sm" variant="primary" onClick={(e) => handleRemix(item, e)} style={{ width: '100%' }}>
                    <Sparkles size={14} /> 一键复刻
                  </Button>}
                </div>
              </div>
            </article>
          );})}
        </div>
      )}

      {/* Live Template Sandbox Preview Modal */}
      <Modal
        open={Boolean(previewItem)}
        onOpenChange={(v) => {
          if (!v) {
            stopAudition();
            setPreviewItem(null);
          }
        }}
        title={previewItem ? sanitizeBrandText(previewItem.title) : '模板实时试玩'}
        description={previewItem ? `${previewItem.category} · 作者 ${sanitizeBrandText(previewItem.authorName)} · ${previewItem.remixCount} 次复刻` : ''}
        wide
        footer={
          previewItem?.canRemix && (
            <>
              {typeof previewItem.payload?.prompt === 'string' && (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    const ok = await copyText(sanitizeBrandText(String(previewItem.payload.prompt)));
                    notify({
                      tone: ok ? 'success' : 'error',
                      title: ok ? '已复制模板提示词' : '复制失败，请手动复制提示词',
                    });
                  }}
                >
                  <Copy size={14} /> 复制提示词
                </Button>
              )}
              <Button
                variant="primary"
                onClick={(e) => {
                  const target = previewItem;
                  stopAudition();
                  setPreviewItem(null);
                  handleRemix(target, e);
                }}
              >
                <Sparkles size={14} /> 一键复刻到我的空间
              </Button>
            </>
          )
        }
      >
        {previewItem && (() => {
          const liveHtml = buildTemplatePreviewHtml(previewItem);
          const speechLines = previewItem.kind === 'speech' ? extractSpeechLines(previewItem) : [];
          const cleanPrompt =
            typeof previewItem.payload?.prompt === 'string'
              ? sanitizeBrandText(previewItem.payload.prompt)
              : '';
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                {sanitizeBrandText(previewItem.summary)}
              </p>
              <SubmissionFiles files={previewItem.files} />
              {liveHtml ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Badge tone="brand">可交互网页实时试玩</Badge>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <Button
                        size="sm"
                        variant={previewViewport === 'desktop' ? 'primary' : 'secondary'}
                        aria-pressed={previewViewport === 'desktop'}
                        onClick={() => setPreviewViewport('desktop')}
                      >
                        <Monitor size={13} /> 桌面视图
                      </Button>
                      <Button
                        size="sm"
                        variant={previewViewport === 'mobile' ? 'primary' : 'secondary'}
                        aria-pressed={previewViewport === 'mobile'}
                        onClick={() => setPreviewViewport('mobile')}
                      >
                        <Smartphone size={13} /> 手机视图
                      </Button>
                    </div>
                  </div>
                  <div
                    className="gd-market-viewport"
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      padding: previewViewport === 'mobile' ? 14 : 0,
                      borderRadius: 'var(--radius-md)',
                      background: previewViewport === 'mobile' ? 'var(--bg-subtle)' : 'transparent',
                    }}
                  >
                    <iframe
                      title={`${previewItem.title} 实时试玩`}
                      sandbox="allow-scripts"
                      srcDoc={liveHtml}
                      style={{
                        width: previewViewport === 'mobile' ? 390 : '100%',
                        maxWidth: '100%',
                        height: 360,
                        border: previewViewport === 'mobile' ? '5px solid var(--ink-primary)' : '1px solid var(--border-default)',
                        borderRadius: previewViewport === 'mobile' ? 22 : 'var(--radius-md)',
                        background: '#ffffff',
                      }}
                    />
                  </div>
                </div>
              ) : previewItem.kind === 'speech' && speechLines.length > 0 ? (
                <div className="ms-card gd-market-audio" data-playing={auditionPlaying || undefined}
                  style={{ padding: 16, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <Badge tone="brand">多角色配音台本 · 支持即时试听</Badge>
                    <Button
                      size="sm"
                      variant={auditionPlaying ? 'danger' : 'primary'}
                      onClick={() => {
                        if (auditionPlaying) {
                          stopAudition();
                          return;
                        }
                        const fullText = speechLines.map((l) => l.text).join('。');
                        if (!fullText) return;
                        const reset = () => setAuditionPlaying(false);
                        const playing = speakText(fullText, {
                          id: 'marketplace', title: previewItem.title, onEnd: reset, onStop: reset,
                          onError: () => { reset(); notify({ tone: 'warning', title: '暂时无法朗读，请稍后重试' }); },
                        });
                        setAuditionPlaying(playing);
                      }}
                    >
                      {auditionPlaying ? <><Square size={13} /> 停止试听</> : <><Volume2 size={14} /> 免费试听本模板旁白</>}
                    </Button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                    {speechLines.map((line, idx) => (
                      <div key={idx} className="ms-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        <Badge tone={idx % 2 === 0 ? 'brand' : 'bronze'}>{line.speaker}</Badge>
                        <span style={{ fontSize: '0.88rem', lineHeight: 1.6, color: 'var(--ink-primary)' }}>{line.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : previewItem.official || 'reviewState' in previewItem ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-hairline)', maxHeight: 200 }}>
                    <TemplateCover item={previewItem} />
                  </div>
                  <div
                    className="ms-card"
                    style={{ padding: 16, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <Badge tone="brand">
                      {previewItem.kind === 'image'
                        ? '推荐画面描述（复刻后直接填入暗房）'
                        : previewItem.kind === 'workflow'
                          ? '自动化流程简介（复刻后一键运行）'
                          : '精选对话提示词（复刻后即刻开始）'}
                    </Badge>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.88rem', lineHeight: 1.65, color: 'var(--ink-primary)', maxHeight: 220, overflowY: 'auto' }}>
                      {cleanPrompt || sanitizeBrandText(previewItem.summary) || '点击下方「一键复刻到我的空间」即可立即体验完整流程。'}
                    </p>
                  </div>
                  <details style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>查看详细配置信息（选看）</summary>
                    <pre
                      tabIndex={0}
                      style={{
                        margin: '8px 0 0',
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-subtle)',
                        whiteSpace: 'pre-wrap',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.75rem',
                        maxHeight: 180,
                        overflowY: 'auto',
                      }}
                    >
                      {sanitizeBrandText(JSON.stringify(previewItem.payload, null, 2))}
                    </pre>
                  </details>
                </div>
              ) : cleanPrompt ? <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{cleanPrompt}</p> : null}
            </div>
          );
        })()}
      </Modal>

      {editing && (
        <SubmissionDialog
          item={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setMineOnly(true);
            setKind('all');
            setCategoryFilter('all');
            setFavOnly(false);
            setSearch('');
            setDebouncedSearch('');
            setSortBy('newest');
            reload();
          }}
        />
      )}
      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`删除原稿「${deleting?.title || ''}」？`}
        description="将永久删除这份模板及其投稿副本。"
        confirmLabel="删除原稿"
        danger
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await api.deleteMarketplaceItem(deleting.id);
            notify({ tone: 'success', title: '原稿已删除' });
            reload();
          } catch (err) {
            notify({ tone: 'error', title: (err as Error).message });
          }
        }}
      />
    </div>
  );
}
