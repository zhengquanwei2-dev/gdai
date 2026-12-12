import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ProjectShareDialog } from '../ui/ProjectShareDialog';
import {
  Download,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import { useAudioControl, useProjects, useToast } from '../core/store';
import type { ProjectSummary, ResourceItem } from '../core/types';
import { Button, formatRelativeTime } from '../ui/Primitives';
import { MobileBottomSheet } from './MobileBottomSheet';

export function MobileWorksView() {
  const { projects, refreshProjects } = useProjects();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { playTrack } = useAudioControl();

  const [subTab, setSubTab] = useState<'projects' | 'media'>('projects');
  const [query, setQuery] = useState('');
  const [media, setMedia] = useState<ResourceItem[]>([]);
  const [mediaCursor, setMediaCursor] = useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [menuProject, setMenuProject] = useState<ProjectSummary | null>(null);
  const [renameMode, setRenameMode] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [lightboxImg, setLightboxImg] = useState<ResourceItem | null>(null);

  const loadMedia = useCallback(async (cursor?: string | null) => {
    setLoadingMedia(true);
    try {
      const res = await api.listGlobalResources({ limit: 40, cursor: cursor || undefined });
      const items = res.resources || [];
      setMedia((prev) => (cursor ? [...prev, ...items] : items));
      setMediaCursor(res.nextCursor || null);
    } catch {}
    finally {
      setLoadingMedia(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'media' && media.length === 0) {
      loadMedia();
    }
  }, [subTab, media.length, loadMedia]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => !p.archived)
      .filter((p) => !q || p.title.toLowerCase().includes(q) || (p.latestMessage || '').toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
  }, [projects, query]);

  const filteredMedia = useMemo(() => {
    const q = query.trim().toLowerCase();
    return media.filter(
      (m) =>
        (m.mime.startsWith('image/') || m.mime.startsWith('audio/')) &&
        (!q || m.name.toLowerCase().includes(q) || (m.projectTitle || '').toLowerCase().includes(q)),
    );
  }, [media, query]);

  const mediaImages = useMemo(() => filteredMedia.filter((m) => m.mime.startsWith('image/')), [filteredMedia]);
  const mediaAudios = useMemo(() => filteredMedia.filter((m) => m.mime.startsWith('audio/')), [filteredMedia]);

  const handleNewChat = async () => {
    try {
      const p = await api.createProject({ title: '随手新对话' });
      await refreshProjects();
      navigate({ page: 'studio', projectId: p.id, studio: 'chat' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const [shareProject, setShareProject] = useState<ProjectSummary | null>(null);
  const handleShareProject = (project: ProjectSummary) => { setMenuProject(null); setShareProject(project); };

  const handleRenameSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!menuProject || !renameText.trim()) return;
    try {
      await api.updateProject(menuProject.id, { title: renameText.trim() });
      await refreshProjects();
      notify({ tone: 'success', title: '项目名称已更新' });
      setRenameMode(false);
      setMenuProject(null);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleDeleteProject = async (p: ProjectSummary) => {
    try {
      await api.deleteProject(p.id);
      await refreshProjects();
      notify({ tone: 'success', title: `已删除「${p.title}」` });
      setMenuProject(null);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  return (
    <div className="m-body">
      <ProjectShareDialog project={shareProject} onClose={() => setShareProject(null)} />
      {/* Top 2-Way Segmented Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          role="tablist"
          aria-label="切换作品分类"
          style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: 4, borderRadius: 999, background: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'projects'}
            onClick={() => setSubTab('projects')}
            style={{
              minHeight: 38,
              borderRadius: 999,
              fontSize: '0.88rem',
              fontWeight: 700,
              background: subTab === 'projects' ? 'var(--bg-surface)' : 'transparent',
              color: subTab === 'projects' ? 'var(--brand)' : 'var(--ink-secondary)',
              boxShadow: subTab === 'projects' ? 'var(--shadow-xs)' : 'none',
            }}
          >
            对话与项目 ({filteredProjects.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'media'}
            onClick={() => setSubTab('media')}
            style={{
              minHeight: 38,
              borderRadius: 999,
              fontSize: '0.88rem',
              fontWeight: 700,
              background: subTab === 'media' ? 'var(--bg-surface)' : 'transparent',
              color: subTab === 'media' ? 'var(--brand)' : 'var(--ink-secondary)',
              boxShadow: subTab === 'media' ? 'var(--shadow-xs)' : 'none',
            }}
          >
            图片与音频
          </button>
        </div>
        <button type="button" className="m-icon-btn" aria-label="新建对话" onClick={handleNewChat} style={{ background: 'var(--brand)', color: 'var(--ink-on-brand)', borderColor: 'transparent' }}>
          <Plus size={19} />
        </button>
      </div>

      {/* Compact Search Bar */}
      <div style={{ position: 'relative' }}>
        <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
        <input
          className="ms-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={subTab === 'projects' ? '搜索项目名称或对话内容…' : '搜索图片或音频名称…'}
          aria-label="搜索作品"
          style={{ paddingLeft: 40, borderRadius: 999, minBlockSize: 42 }}
        />
      </div>

      {subTab === 'projects' ? (
        filteredProjects.length === 0 ? (
          <div className="m-card" style={{ textAlign: 'center', padding: '32px 18px', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
            <strong>还没有创作项目</strong>
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>点下方按钮或回到首页发起你的第一次创作</span>
            <Button variant="primary" onClick={handleNewChat} style={{ borderRadius: 999 }}>
              <Plus size={15} /> 新建对话
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredProjects.map((p) => (
              <div key={p.id} className="m-card" style={{ padding: '14px 15px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => navigate(p.category === '全套出品' ? {page: 'produce', projectId: p.id} : { page: 'studio', projectId: p.id, studio: 'chat' })}
                  style={{ flex: 1, minWidth: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4 }}
                >
                  <strong style={{ fontSize: '0.96rem', color: 'var(--ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.title}
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.latestMessage || p.description || `包含 ${p.assetCount} 份作品`}
                  </span>
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {formatRelativeTime(p.updatedAt)} · {p.assetCount} 份作品
                  </span>
                </button>
                <button
                  type="button"
                  className="m-icon-btn"
                  aria-label={`操作 ${p.title}`}
                  onClick={() => { setMenuProject(p); setRenameMode(false); setRenameText(p.title); }}
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            ))}
          </div>
        )
      ) : loadingMedia && media.length === 0 ? (
        <div className="m-card" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>正在加载作品画廊…</div>
      ) : mediaImages.length === 0 && mediaAudios.length === 0 ? (
        <div className="m-card" style={{ textAlign: 'center', padding: '32px 18px', color: 'var(--ink-muted)' }}>
          还没有生成图片或音频作品，去首页试试「随手画图」或「轻量配音」吧。
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {mediaImages.length > 0 && (
            <div className="m-gallery-grid">
              {mediaImages.map((img) => (
                <button key={img.id} type="button" className="m-gallery-tile" onClick={() => setLightboxImg(img)}>
                  <img
                    src={img.projectId ? `/api/projects/${encodeURIComponent(img.projectId)}/assets/${encodeURIComponent(img.id)}/thumb?w=360` : img.url}
                    alt={img.name}
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}

          {mediaAudios.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700 }}>音频作品</h3>
              {mediaAudios.map((aud) => (
                <div key={aud.id} className="m-card" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{aud.name}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{formatRelativeTime(aud.createdAt)}</div>
                  </div>
                  <Button size="sm" variant="primary" onClick={() => playTrack({ id: aud.id, title: aud.name, src: aud.url })}>
                    <Play size={13} /> 播放
                  </Button>
                </div>
              ))}
            </div>
          )}

          {mediaCursor && (
            <Button variant="secondary" disabled={loadingMedia} onClick={() => loadMedia(mediaCursor)} style={{ borderRadius: 999 }}>
              {loadingMedia ? '正在加载…' : '加载更多作品'}
            </Button>
          )}
        </div>
      )}

      {/* Project Action Bottom Sheet */}
      <MobileBottomSheet
        open={Boolean(menuProject)}
        onClose={() => { setMenuProject(null); setRenameMode(false); }}
        title={menuProject?.title || '项目操作'}
      >
        {menuProject && (renameMode ? (
          <form onSubmit={handleRenameSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              className="ms-input"
              required
              autoFocus
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              style={{ minBlockSize: 44 }}
            />
            <Button type="submit" variant="primary" size="lg" style={{ borderRadius: 999 }}>保存新名称</Button>
          </form>
        ) : (
          <div className="m-list-group">
            <button type="button" className="m-list-row" onClick={() => { setMenuProject(null); navigate({ page: 'studio', projectId: menuProject.id, studio: 'chat' }); }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><MessageSquare size={18} style={{ color: 'var(--brand)' }} /> 继续对话</span>
            </button>
            <button type="button" className="m-list-row" onClick={() => { setMenuProject(null); navigate({ page: 'studio', projectId: menuProject.id, studio: 'image' }); }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><ImageIcon size={18} style={{ color: 'var(--brand)' }} /> 去随手出图</span>
            </button>
            <button type="button" className="m-list-row" onClick={() => { setMenuProject(null); navigate({ page: 'studio', projectId: menuProject.id, studio: 'speech' }); }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Mic size={18} style={{ color: 'var(--brand)' }} /> 去轻量配音</span>
            </button>
            <button type="button" className="m-list-row" onClick={() => handleShareProject(menuProject)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Share2 size={18} style={{ color: 'var(--brand)' }} /> 选择作品并分享</span>
            </button>
            <button type="button" className="m-list-row" onClick={() => setRenameMode(true)}>
              重命名项目
            </button>
            <button type="button" className="m-list-row" style={{ color: 'var(--danger)' }} onClick={() => handleDeleteProject(menuProject)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Trash2 size={18} /> 删除此项目</span>
            </button>
          </div>
        ))}
      </MobileBottomSheet>

      {lightboxImg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="作品大图"
          onClick={() => setLightboxImg(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.9)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 14 }}
        >
          <button
            type="button"
            className="m-lightbox-close"
            aria-label="关闭大图"
            onClick={() => setLightboxImg(null)}
          >
            <X size={20} />
          </button>
          <img src={lightboxImg.url} alt={lightboxImg.name} style={{ maxWidth: '100%', maxHeight: '76dvh', borderRadius: 14 }} onClick={(e) => e.stopPropagation()} />
          <a className="ms-btn ms-btn-primary" href={lightboxImg.url} download={lightboxImg.name} onClick={(e) => e.stopPropagation()} style={{ borderRadius: 999 }}>
            <Download size={16} /> 保存到相册
          </a>
        </div>
      )}
    </div>
  );
}
