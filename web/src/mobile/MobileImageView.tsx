import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, Loader2, MessageSquare, Sparkles, X } from 'lucide-react';
import { api } from '../core/api';
import { usePersistentDraft } from '../core/draftStore';
import { useRouter } from '../core/router';
import { useSseStream } from '../core/sse';
import { useToast } from '../core/store';
import type { ProjectDetail } from '../core/types';
import { consumeStudioHandoff, setStudioHandoff, studioPath } from '../studios/studioHandoff';
import { useMobileGeneration } from './useMobileGeneration';
import { Button } from '../ui/Primitives';

const MOBILE_RATIOS = [
  { id: '1:1', label: '1:1 头像', w: 1024, h: 1024 },
  { id: '3:4', label: '3:4 小红书', w: 896, h: 1152 },
  { id: '9:16', label: '9:16 壁纸', w: 768, h: 1344 },
  { id: '16:9', label: '16:9 横图', w: 1344, h: 768 },
];

const MOBILE_STYLES = [
  { id: 'natural', label: '原生质感', suffix: '' },
  { id: 'celadon', label: '东方青瓷', suffix: '，东方宋瓷青绿留白美学，柔和清晨自然光' },
  { id: 'film', label: '胶片写真', suffix: '，柯达胶片柔和颗粒质感，自然肤色与电影光影' },
  { id: 'jelly3d', label: '3D 果冻', suffix: '，通透 Q 弹 3D 果冻微光材质，柔和棚拍高光' },
  { id: 'minimal', label: '极简插画', suffix: '，扁平杂志感极简插画，高级低饱和配色' },
  { id: 'studio', label: '商业棚拍', suffix: '，商业产品棚拍主视觉，干净背景与精致倒影' },
];

export function MobileImageView({ projectId }: { projectId: string }) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const generation = useMobileGeneration('image');
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [ratio, setRatio] = useState('3:4');
  const [styleId, setStyleId] = useState('natural');
  const [submitting, setSubmitting] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState('');

  const { value: prompt, setValue: setPrompt } = usePersistentDraft(`m-img:${projectId}`);

  const loadProject = useCallback(async () => {
    try {
      const p = await api.getProject(projectId);
      setProject(p);
    } catch {}
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    const handoff = consumeStudioHandoff(projectId, 'image');
    if (handoff?.prompt?.trim()) setPrompt(handoff.prompt.trim());
    if (handoff?.assetId) setSelectedId(handoff.assetId);
  }, [projectId, setPrompt]);

  useSseStream(
    `/api/projects/${encodeURIComponent(projectId)}/events`,
    (ev) => {
      if (ev.kind === 'task' || ev.kind === 'done' || ev.kind === 'asset') loadProject();
    },
    () => loadProject(),
  );

  const images = useMemo(
    () => (project?.assets || []).filter((a) => a.mime.startsWith('image/')),
    [project],
  );

  const activeImg = useMemo(
    () => images.find((i) => i.id === selectedId) || images[images.length - 1] || null,
    [images, selectedId],
  );

  const activeTask = useMemo(
    () => (project?.tasks || []).find((t) => (t.state === 'running' || t.state === 'queued') && t.kind === 'image'),
    [project],
  );

  const handleGenerate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const base = prompt.trim();
    if (!base || submitting || generation.blocked || activeTask) return;
    setSubmitting(true);
    try {
      const r = MOBILE_RATIOS.find((x) => x.id === ratio) || MOBILE_RATIOS[1];
      const st = MOBILE_STYLES.find((x) => x.id === styleId);
      const payload = {
        content: `${base}${st?.suffix || ''}`,
        mode: 'image',
        options: {
          imageEditor: true,
          sourceStudio: 'image',
          aspectRatio: r.id,
          width: r.w,
          height: r.h,
          quantity: 1,
        },
      };
      await generation.submit(payload, requestId => api.sendMessage(projectId, { ...payload, requestId }));
      notify({ tone: 'success', title: '已开始生图，成片会自动显示在上方' });
      await loadProject();
    } catch (err) {
      notify({ tone: 'error', title: '生图未能启动', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="m-studio-page">
      <header className="m-topbar">
        <div className="m-topbar-brand" style={{ flex: 1 }}>
          <button
            type="button"
            className="m-icon-btn"
            aria-label="返回"
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              navigate({ page: 'home' });
            }}
          >
            <ArrowLeft size={18} />
          </button>
          <span className="m-topbar-title">随手出图</span>
        </div>
        <Button size="sm" variant="ghost" onClick={() => {
          const style = MOBILE_STYLES.find(item => item.id === styleId);
          setStudioHandoff({
            projectId, target: 'image', source: 'image', assetId: selectedId || undefined,
            prompt: prompt.trim() ? prompt.trim() + (style?.suffix || '') : undefined,
          });
          navigate(studioPath(projectId, 'image') + '&ratio=' + encodeURIComponent(ratio));
        }}>高级编辑</Button>
        <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId, studio: 'chat' })}>
          <MessageSquare size={14} /> 去对话
        </Button>
      </header>

      <div className="m-studio-scroll">
        {/* Top Artwork Showcase */}
        <div className="m-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeImg ? (
            <>
              <button
                type="button"
                onClick={() => setLightboxUrl(activeImg.url)}
                style={{ width: '100%', borderRadius: 16, overflow: 'hidden', background: 'var(--bg-subtle)', padding: 0 }}
              >
                <img
                  src={activeImg.url}
                  alt={activeImg.name}
                  style={{ width: '100%', maxHeight: 340, objectFit: 'contain', display: 'block', margin: '0 auto' }}
                />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  轻点图片可全屏放大
                </span>
                <a className="ms-btn ms-btn-secondary ms-btn-sm" href={activeImg.url} download={activeImg.name || 'gdai-image.png'}>
                  <Download size={14} /> 保存图片
                </a>
              </div>
              {images.length > 1 && (
                <div className="m-hscroll" style={{ marginInline: 0, paddingInline: 0 }}>
                  {images.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setSelectedId(img.id)}
                      style={{
                        flex: '0 0 60px',
                        height: 60,
                        borderRadius: 12,
                        overflow: 'hidden',
                        border: activeImg.id === img.id ? '2px solid var(--brand)' : '1px solid var(--border-hairline)',
                        padding: 0,
                      }}
                    >
                      <img
                        src={`/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(img.id)}/thumb?w=180`}
                        alt={img.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div style={{ padding: '28px 12px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
              <Sparkles size={26} style={{ color: 'var(--brand)' }} />
              <strong>画布准备好了</strong>
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>在下方输入一句话、选个喜欢的比例和画风即可出片</span>
            </div>
          )}

          {activeTask && (
            <div style={{ padding: '10px 12px', borderRadius: 14, background: 'var(--brand-soft)', color: 'var(--brand)', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700 }}>
              <Loader2 size={15} className="ms-spin-icon" />
              {activeTask.message || '正在精绘画面，请稍候…'}
            </div>
          )}
        </div>

        {/* Streamlined Mobile Image Creation Card */}
        <form className="m-card" onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="m-img-prompt">画面描述</label>
            <textarea
              id="m-img-prompt"
              className="ms-textarea"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="例如：一只透明果冻质感的小猫趴在青瓷茶杯旁，窗外晨光柔和…"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div className="ms-field">
            <span className="ms-label">画面比例</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {MOBILE_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={ratio === r.id}
                  className={`ms-chip ${ratio === r.id ? 'is-active' : ''}`}
                  style={{ minBlockSize: 38, justifyContent: 'center' }}
                  onClick={() => setRatio(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ms-field">
            <span className="ms-label">画风氛围</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {MOBILE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={styleId === st.id}
                  className={`ms-chip ${styleId === st.id ? 'is-active' : ''}`}
                  style={{ minBlockSize: 36 }}
                  onClick={() => setStyleId(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {generation.price}
          <Button type="submit" variant="primary" size="lg" disabled={!prompt.trim() || submitting || generation.blocked || !!activeTask} style={{ width: '100%', borderRadius: 999 }}>
            <Sparkles size={16} /> {submitting ? '正在提交生图…' : activeTask ? '正在生成图片…' : '生成图片'}
          </Button>
        </form>
      </div>

      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="查看大图"
          onClick={() => setLightboxUrl('')}
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.9)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 14 }}
        >
          <button
            type="button"
            className="m-lightbox-close"
            aria-label="关闭大图"
            onClick={() => setLightboxUrl('')}
          >
            <X size={20} />
          </button>
          <img src={lightboxUrl} alt="作品大图预览" style={{ maxWidth: '100%', maxHeight: '78dvh', borderRadius: 14 }} onClick={(e) => e.stopPropagation()} />
          <a
            className="ms-btn ms-btn-primary"
            href={lightboxUrl}
            download="gdai-artwork.png"
            onClick={(e) => e.stopPropagation()}
            style={{ borderRadius: 999 }}
          >
            <Download size={16} /> 保存高清原图
          </a>
        </div>
      )}
    </div>
  );
}
