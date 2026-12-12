import { useExitPresence } from '../core/motion';
import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  Download,
  Monitor,
  Music,
  Smartphone,
  Sparkles,
  Tablet,
  User as UserIcon,
  Wand2,
} from 'lucide-react';
import { api } from '../core/api';
import { copyText } from '../core/clipboard';
import { useRouter } from '../core/router';
import { useAuth, useProjects, useToast } from '../core/store';
import type { StudioKind } from '../core/types';
import { Badge, Button, EmptyState } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { CloverStarLoader } from '../ui/CloverStarLoader';

interface ShareImageItem {
  id?: string;
  name?: string;
  url: string;
  thumbUrl?: string;
  mime?: string;
}

interface ShareAudioItem {
  id?: string;
  name?: string;
  title?: string;
  url: string;
  durationSec?: number;
  mime?: string;
}

interface PublicShareViewData {
  share?: {
    slug: string;
    title: string;
    viewCount: number;
    authorName?: string;
  };
  project?: {
    id?: string;
    title: string;
    description: string;
    previewUrl: string | null;
    authorName?: string;
    images?: ShareImageItem[];
    audio?: ShareAudioItem[];
  };
  authorName?: string;
  images?: ShareImageItem[];
  audio?: ShareAudioItem[];
  files?: Array<{ id: string; name: string; mime: string; url: string }>;
}

const VALID_STUDIOS = new Set<StudioKind>(['chat', 'image', 'speech', 'code', 'workflow', 'canvas', 'files']);

export function PublicSharePage({ slug }: { slug: string }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { refreshProjects } = useProjects();
  const { notify } = useToast();
  const [viewport, setViewport] = useState<'full' | 'tablet' | 'mobile'>('full');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [submittingPasscode, setSubmittingPasscode] = useState(false);
  const [remixing, setRemixing] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<ShareImageItem | null>(null);
  const visibleImg = useExitPresence(lightboxImg);
  const unlockedPasscodeRef = useRef<string>('');
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);
  const [data, setData] = useState<PublicShareViewData | null>(null);

  const focusPasscodeInput = () => {
    window.requestAnimationFrame(() => {
      passcodeInputRef.current?.focus();
      passcodeInputRef.current?.select();
    });
  };

  const load = async (code?: string) => {
    const isUnlockAttempt = typeof code === 'string';
    if (isUnlockAttempt) {
      setSubmittingPasscode(true);
      setPasscodeError('');
    } else {
      setLoading(true);
      setError('');
      setPasscodeError('');
    }
    try {
      const res = await api.getPublicShare(slug, code);
      setLocked(res.locked);
      if (!res.locked) {
        if (typeof code === 'string') unlockedPasscodeRef.current = code;
        setData(res);
        setPasscodeError('');
      } else if (isUnlockAttempt) {
        setPasscodeError('访问口令不正确，请重新输入');
        focusPasscodeInput();
      }
    } catch (err) {
      const msg = (err as Error).message || '分享链接已失效';
      if (isUnlockAttempt) {
        setLocked(true);
        setPasscodeError(msg);
        focusPasscodeInput();
      } else {
        setError(msg);
      }
    } finally {
      if (isUnlockAttempt) {
        setSubmittingPasscode(false);
      } else {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (!data?.share?.title) return;
    const prevTitle = document.title;
    document.title = `${data.share.title} · 果冻AI 作品分享`;
    return () => {
      document.title = prevTitle;
    };
  }, [data?.share?.title]);

  const authorName = data?.share?.authorName || data?.project?.authorName || data?.authorName || '';
  const previewUrl = data?.project?.previewUrl || null;
  const images = data?.project?.images || data?.images || [];
  const audioTracks = data?.project?.audio || data?.audio || [];
  const files = data?.files || [];
  const hasRichContent = Boolean(previewUrl || images.length > 0 || audioTracks.length > 0 || files.length > 0);

  const handleRemixShare = async () => {
    if (remixing) return;
    if (!user) {
      try {
        sessionStorage.setItem(
          'gdai:pending-remix-share',
          JSON.stringify({ slug, passcode: unlockedPasscodeRef.current || '' }),
        );
      } catch {}
      notify({
        tone: 'info',
        title: '请先登录或注册账号',
        description: '登录后将自动把该同款作品复刻到你的创作空间',
      });
      navigate({ page: 'auth' });
      return;
    }
    setRemixing(true);
    try {
      const res = await api.remixPublicShare(slug, unlockedPasscodeRef.current || undefined);
      await refreshProjects();
      const targetStudio: StudioKind =
        res.studio && VALID_STUDIOS.has(res.studio as StudioKind) ? (res.studio as StudioKind) : 'chat';
      notify({ tone: 'success', title: `已复刻「${res.project.title}」到你的空间` });
      navigate({ page: 'studio', projectId: res.project.id, studio: targetStudio });
    } catch (err) {
      notify({ tone: 'error', title: '复刻作品失败', description: (err as Error).message });
    } finally {
      setRemixing(false);
    }
  };

  return (
    <div className="gd-public-share" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
      <header className="ms-topbar" style={{ height: 'auto', minHeight: 'var(--topbar-h)', paddingBlock: 8, flexWrap: 'wrap', gap: 8 }}>
        <div className="ms-topbar-left" style={{ flexWrap: 'wrap', minWidth: 0 }}>
          <img src="/brand.svg" width={28} height={28} alt="果冻AI Logo" />
          <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60vw' }}>
            {data?.share?.title || '果冻AI 作品公开预览'}
          </strong>
          {authorName && (
            <Badge tone="neutral">
              <UserIcon size={12} aria-hidden="true" /> 创作者：{authorName}
            </Badge>
          )}
          {data?.share && <Badge tone="brand">只读浏览 · {data.share.viewCount} 次访问</Badge>}
        </div>
        <div className="ms-topbar-right" style={{ flexWrap: 'wrap', maxWidth: '100%' }}>
          {previewUrl && (
            <div className="ms-admin-chip-row" role="group" aria-label="预览视口切换">
              <button type="button" aria-pressed={viewport === 'full'} className={`ms-admin-chip ${viewport === 'full' ? 'is-active' : ''}`} onClick={() => setViewport('full')} aria-label="桌面全宽预览">
                <Monitor size={13} />
              </button>
              <button type="button" aria-pressed={viewport === 'tablet'} className={`ms-admin-chip ${viewport === 'tablet' ? 'is-active' : ''}`} onClick={() => setViewport('tablet')} aria-label="平板 768px 预览">
                <Tablet size={13} />
              </button>
              <button type="button" aria-pressed={viewport === 'mobile'} className={`ms-admin-chip ${viewport === 'mobile' ? 'is-active' : ''}`} onClick={() => setViewport('mobile')} aria-label="手机 390px 预览">
                <Smartphone size={13} />
              </button>
            </div>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const ok = await copyText(window.location.href);
              notify({ tone: ok ? 'success' : 'error', title: ok ? '分享链接已复制' : '复制失败' });
            }}
          >
            <Copy size={13} /> 复制链接
          </Button>
          {previewUrl && (
            <a className="ms-btn ms-btn-secondary ms-btn-sm" href={previewUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} /> 全屏打开
            </a>
          )}
          {!locked && !error && data && (
            <Button size="sm" variant="primary" disabled={remixing} onClick={handleRemixShare}>
              <Wand2 size={14} /> {remixing ? '正在复刻…' : '✨ 一键复刻同款到我的空间'}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'home' })}>
            <Sparkles size={14} /> 进入果冻AI
          </Button>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 20 }}>
        {!locked && (
          <h1 className="visually-hidden">{data?.share?.title || '果冻AI 作品公开预览'}</h1>
        )}
        {loading ? (
          <div style={{ margin: 'auto' }}>
            <CloverStarLoader size="lg" scene="share" label="正在核验分享链接…" />
          </div>
        ) : error ? (
          <div style={{ margin: 'auto', maxWidth: 460 }}>
            <EmptyState
              title="无法查看此分享"
              description={error}
              action={
                <Button variant="primary" onClick={() => load()}>
                  重试核验
                </Button>
              }
            />
          </div>
        ) : locked ? (
          <form
            className="ms-card ms-card-pad"
            style={{ margin: 'auto', width: 'min(400px, 100%)', display: 'flex', flexDirection: 'column', gap: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!passcode.trim() || submittingPasscode) return;
              load(passcode.trim());
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, paddingTop: 4 }}>
              <InlineOrbAvatar size={76} elevated initialAction="wink" label="果冻AI 分享验证形象" />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={18} style={{ color: 'var(--brand)' }} />
                <h1 style={{ margin: 0, fontSize: '1.1rem' }}>此作品受访问口令保护</h1>
              </div>
            </div>
            <input
              ref={passcodeInputRef}
              className="ms-input"
              type="password"
              required
              autoFocus
              aria-invalid={Boolean(passcodeError)}
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                if (passcodeError) setPasscodeError('');
              }}
              placeholder="请输入作者提供的访问口令"
              aria-label="访问口令"
            />
            {passcodeError && (
              <div
                role="alert"
                style={{
                  fontSize: '0.84rem',
                  color: 'var(--danger)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--danger)',
                  borderRadius: 8,
                  padding: '8px 10px',
                }}
              >
                {passcodeError}
              </div>
            )}
            <Button type="submit" variant="primary" disabled={!passcode.trim() || submittingPasscode}>
              {submittingPasscode ? '核验口令中…' : '解锁查看'}
            </Button>
          </form>
        ) : hasRichContent ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: previewUrl ? '100%' : 1080, width: '100%', margin: '0 auto', flex: 1 }}>
            {data?.project?.description && (
              <div className="ms-card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                  {data.project.description}
                </p>
                {authorName && <span className="ms-hint">创作者：{authorName}</span>}
              </div>
            )}

            {previewUrl && (
              <iframe
                title={data?.project?.title || '网页预览'}
                src={previewUrl}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                style={{
                  flex: 1,
                  width: viewport === 'mobile' ? 'min(390px, 100%)' : viewport === 'tablet' ? 'min(768px, 100%)' : '100%',
                  margin: '0 auto',
                  minHeight: '76dvh',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 16,
                  transition: 'width 240ms var(--ease-out)',
                  background: '#ffffff',
                }}
              />
            )}

            {images.length > 0 && (
              <section aria-label="视觉作品画廊" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <ImageIcon size={17} style={{ color: 'var(--brand)' }} /> 视觉作品画廊（{images.length} 张）
                  </h2>
                  <span className="ms-hint">点击任意作品放大欣赏</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 14 }}>
                  {images.map((img, idx) => (
                    <button
                      key={img.id || `${img.url}-${idx}`}
                      type="button"
                      className="ms-card ms-card-interactive"
                      onClick={() => setLightboxImg(img)}
                      style={{
                        padding: 0,
                        overflow: 'hidden',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <div style={{ aspectRatio: '4 / 3', width: '100%', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                        <img
                          src={img.thumbUrl || img.url}
                          alt={img.name || `分享作品 ${idx + 1}`}
                          loading={idx < 6 ? 'eager' : 'lazy'}
                          decoding="async"
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                      {img.name && (
                        <div style={{ padding: '8px 12px', fontSize: '0.82rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {img.name}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {audioTracks.length > 0 && (
              <section aria-label="配音与有声作品" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Music size={17} style={{ color: 'var(--brand)' }} /> 配音与音频作品（{audioTracks.length} 条）
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 12 }}>
                  {audioTracks.map((tr, idx) => (
                    <div key={tr.id || `${tr.url}-${idx}`} className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tr.title || tr.name || `音频轨道 ${idx + 1}`}
                        </strong>
                        {typeof tr.durationSec === 'number' && tr.durationSec > 0 && (
                          <Badge tone="neutral">{Math.round(tr.durationSec)}s</Badge>
                        )}
                      </div>
                      <audio controls preload="metadata" src={tr.url} style={{ width: '100%' }} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {files.length > 0 && (
              <section aria-label="下载已分享作品" style={{ display: 'grid', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>下载作品</h2>
                {files.map((file) => (
                  <a key={file.id} className="ms-btn ms-btn-secondary" href={file.url} download={file.name}>
                    <Download size={16} /> {file.name}
                  </a>
                ))}
              </section>
            )}
          </div>
        ) : (
          <div style={{ margin: 'auto', maxWidth: 480 }}>
            <EmptyState
              title={data?.project?.title || '已分享项目'}
              description={data?.project?.description || '该项目当前没有可展示的预览作品，你可以直接复刻到自己的空间继续创作。'}
              action={
                <Button variant="primary" disabled={remixing} onClick={handleRemixShare}>
                  <Wand2 size={14} /> {remixing ? '正在复刻…' : '✨ 一键复刻同款到我的空间'}
                </Button>
              }
            />
          </div>
        )}
      </main>

      <Modal
        open={Boolean(lightboxImg)}
        onOpenChange={(v) => {
          if (!v) setLightboxImg(null);
        }}
        title={visibleImg?.name || '作品高清预览'}
        wide
      >
        {visibleImg && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
            <img
              src={visibleImg.url}
              alt={visibleImg.name || '高清预览'}
              style={{ maxWidth: '100%', maxHeight: '72dvh', objectFit: 'contain', borderRadius: 12 }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <a className="ms-btn ms-btn-secondary ms-btn-sm" href={visibleImg.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={14} /> 在新标签查看原图
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
