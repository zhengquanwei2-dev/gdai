import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Image as ImageIcon, MessageSquare, Mic, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { api } from '../core/api';
import { usePersistentDraft } from '../core/draftStore';
import { useRouter } from '../core/router';
import { useActiveTasks, useAuth, useCapabilities, useProjects, useToast } from '../core/store';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbPlay, orbStartListening, orbWhisper } from '../orb/orbBridge';
import type { OrbActionId } from '../orb/orbTypes';
import { setStudioHandoff } from '../studios/studioHandoff';
import { formatRelativeTime } from '../ui/Primitives';

type MobileCreateMode = 'chat' | 'image' | 'speech';

const MODE_ORDER: MobileCreateMode[] = ['chat', 'image', 'speech'];
const MODE_COST: Record<MobileCreateMode, number> = {
  chat: 2,
  image: 15,
  speech: 3,
};

const QUICK_TOYS: Array<{ id: OrbActionId; label: string; whisper: string }> = [
  { id: 'wink', label: '眨眼', whisper: '嗨～随时待命！' },
  { id: 'sparkle', label: '灵光', whisper: '灵光一闪，好点子来啦！' },
  { id: 'celebrate', label: '派对', whisper: '祝你今天作品爆火！' },
];

const MOBILE_INSPIRATIONS: Array<{
  mode: MobileCreateMode;
  tag: string;
  accent: string;
  title: string;
  desc: string;
  prompt: string;
  icon: React.ReactNode;
}> = [
  {
    mode: 'chat',
    tag: '对话',
    accent: '#0c6b53',
    title: '润色爆款文案',
    desc: '把随手想法改成自然种草文',
    prompt: '请帮我把下面这段介绍润色成适合朋友圈和小红书发布的自然种草文案，分 3 个风格版本：\n',
    icon: <MessageSquare size={15} />,
  },
  {
    mode: 'image',
    tag: '画图',
    accent: '#c2410c',
    title: '随手画高级海报',
    desc: '青瓷果冻质感，清晨柔光',
    prompt: '一枚通透微光青瓷质感极简艺术品，置于柔雾白石台面，清晨侧逆光，电影级静物摄影，顶部留白。',
    icon: <ImageIcon size={15} />,
  },
  {
    mode: 'speech',
    tag: '配音',
    accent: '#7c3aed',
    title: '配一段短视频旁白',
    desc: '支持免费试听与高清合成',
    prompt: '欢迎来到果冻AI 轻享创作空间。在这里，一句话就能聊出好方案、画出好海报、配出有温度的好声音。',
    icon: <Mic size={15} />,
  },
];

function greetingText(): string {
  const h = new Date().getHours();
  if (h < 6) return '夜深了';
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 18) return '下午好';
  return '晚上好';
}

export function MobileHomeView({ bottomNav }: { bottomNav?: React.ReactNode }) {
  const { user } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const { activeTasks } = useActiveTasks();
  const { capabilitiesHealth } = useCapabilities();
  const { navigate } = useRouter();
  const { notify } = useToast();

  const { value: prompt, setValue: setPrompt, clear: clearPrompt } = usePersistentDraft('mobile-home-composer');
  const [mode, setMode] = useState<MobileCreateMode>('chat');
  const [activeToy, setActiveToy] = useState<OrbActionId | null>(null);
  const [bouncing, setBouncing] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow composer textarea smoothly up to 104px without showing a stray vertical scrollbar
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.min(104, Math.max(36, el.scrollHeight));
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 104 ? 'auto' : 'hidden';
  }, [prompt]);

  const runningCount = useMemo(
    () => activeTasks.filter((t) => t.state === 'running' || t.state === 'queued').length,
    [activeTasks],
  );

  const recentTwo = useMemo(
    () =>
      projects
        .filter((p) => !p.archived)
        .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''))
        .slice(0, 2),
    [projects],
  );

  const triggerJellyBounce = (toy: { id: OrbActionId; whisper: string }) => {
    setActiveToy(toy.id);
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));
    orbPlay(toy.id);
    orbWhisper(toy.whisper);
    window.setTimeout(() => setBouncing(false), 500);
    window.setTimeout(() => setActiveToy((cur) => (cur === toy.id ? null : cur)), 1800);
  };

  const handleLaunch = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    const text = prompt.trim();
    if (!text || submitting) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSubmitting(true);
    try {
      const title = text.slice(0, 20) + (text.length > 20 ? '…' : '');
      const created = await api.createProject({
        title,
        category: mode === 'image' ? '商业视觉' : mode === 'speech' ? '配音旁白' : '日常对话',
      });

      const uploadedIds: string[] = [];
      for (const f of pendingFiles) {
        try {
          const uploaded = await api.uploadAsset(created.id, f);
          uploadedIds.push(uploaded.id);
        } catch (err) {
          notify({ tone: 'warning', title: `附件「${f.name}」上传未成功`, description: (err as Error).message });
        }
      }

      if (mode === 'speech') {
        setStudioHandoff({ projectId: created.id, target: 'speech', prompt: text });
      } else if (mode === 'image') {
        setStudioHandoff({ projectId: created.id, target: 'image', prompt: text });
        if (capabilitiesHealth?.imageReady !== false) {
          await api
            .sendMessage(created.id, {
              content: text,
              mode: 'image',
              options: { imageEditor: true, sourceStudio: 'image' },
              ...(uploadedIds.length ? { assetIds: uploadedIds } : {}),
            })
            .catch((err) => notify({ tone: 'warning', title: '项目已建好，请检查生图通道', description: (err as Error).message }));
        }
      } else if (capabilitiesHealth?.chatReady !== false) {
        await api
          .sendMessage(created.id, {
            content: text,
            mode: 'auto',
            ...(uploadedIds.length ? { assetIds: uploadedIds } : {}),
          })
          .catch((err) => notify({ tone: 'warning', title: '项目已建好，请检查对话通道', description: (err as Error).message }));
      } else {
        setStudioHandoff({ projectId: created.id, target: 'chat', prompt: text });
      }

      await refreshProjects();
      clearPrompt();
      setPendingFiles([]);
      navigate({ page: 'studio', projectId: created.id, studio: mode });
    } catch (err) {
      notify({ tone: 'error', title: '发起创作失败', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const modeIdx = MODE_ORDER.indexOf(mode);

  return (
    <>
      {/* Independent Scrollable Stage — NEVER overlapped by composer or tab bar! */}
      <main className="m-stage">
        <div className="m-body">
          {/* Open, Airy, Compact Hero — proportioned for real phone browsers */}
          <section className="m-home-hero" aria-label="果冻AI 轻享首页">
            <div className={`m-jelly-stage ${bouncing ? 'is-bouncing' : ''}`}>
              <InlineOrbAvatar
                size={60}
                elevated
                waiting={runningCount > 0}
                initialAction="wink"
                clickAction="sparkle"
                label="小果冻互动形象"
              />
            </div>
            <h1 className="m-home-greeting">
              {greetingText()}，{user?.displayName || user?.username || '创作者'}
            </h1>
            <p className="m-home-sub">随时聊方案、画海报、配旁白，云端同步</p>
            <div style={{display:'flex',gap:10,justifyContent:'center',margin:'10px 0'}}>
              <button className="m-toy-pill" style={{color:'var(--brand)',fontWeight:700,minHeight:40}} onClick={()=>navigate({page:'produce'})}>超级创作</button>
              <button className="m-toy-pill" style={{minHeight:40}} onClick={()=>navigate({page:'discover'})}>逛案例库</button>
            </div>
            <div className="m-toy-row"  role="group" aria-label="和小果冻互动">
              {QUICK_TOYS.map((toy) => (
                <button
                  key={toy.id}
                  type="button"
                  aria-pressed={activeToy === toy.id}
                  className={`m-toy-pill ${activeToy === toy.id ? 'is-active' : ''}`}
                  onClick={() => triggerJellyBounce(toy)}
                >
                  {toy.label}
                </button>
              ))}
            </div>
          </section>

          {/* Compact Jewel-Tinted Inspiration Strip */}
          <section aria-label="精选灵感起步" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 750, color: 'var(--ink-secondary)' }}>快速开始</h2>
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>轻点即用</span>
            </div>
            <div className="m-hscroll">
              {MOBILE_INSPIRATIONS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  className="m-inspire-card"
                  style={{ ['--tile-accent' as string]: item.accent }}
                  onClick={() => {
                    setMode(item.mode);
                    setPrompt(item.prompt);
                    orbPlay('sparkle');
                    textareaRef.current?.focus();
                  }}
                >
                  <div className="m-inspire-head">
                    <span className="m-inspire-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="m-inspire-tag">{item.tag}</span>
                  </div>
                  <span className="m-inspire-title">{item.title}</span>
                  <span className="m-inspire-desc">{item.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Recent 2 Projects Quick Resume */}
          {recentTwo.length > 0 && (
            <section aria-label="最近继续" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 750, color: 'var(--ink-secondary)' }}>接着上次继续</h2>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'projects' })}
                  style={{ fontSize: '0.78rem', fontWeight: 650, color: 'var(--brand)' }}
                >
                  全部作品
                </button>
              </div>
              <div className="m-list-group">
                {recentTwo.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="m-list-row"
                    onClick={() => navigate(p.category==='全套出品'?{page:'produce',projectId:p.id}:{ page:'studio',projectId:p.id,studio:'chat' })}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.9rem' }}>
                        {p.title}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 500, marginTop: 1 }}>
                        {formatRelativeTime(p.updatedAt)} · {p.assetCount} 份作品
                      </div>
                    </div>
                    <ArrowRight size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Unified Docked Bottom Zone: Composer cleanly stacked ABOVE 3-Tab Bar (Zero overlap!) */}
      <div className="m-bottom-region">
        <form className="m-docked-composer" onSubmit={handleLaunch}>
          {pendingFiles.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {pendingFiles.map((f, i) => (
                <span
                  key={`${f.name}-${i}`}
                  className="ms-badge ms-badge-brand"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                  <button
                    type="button"
                    aria-label="移除图片"
                    onClick={() => setPendingFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    style={{ color: 'inherit', display: 'inline-flex' }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="m-composer-modes">
            <div className="m-mode-pills" role="tablist" aria-label="选择创作模式">
              <span
                className="m-mode-thumb"
                aria-hidden="true"
                style={{ transform: `translateX(${modeIdx * 100}%)` }}
              />
              {(
                [
                  { id: 'chat' as const, label: '对话', icon: <MessageSquare size={12} /> },
                  { id: 'image' as const, label: '画图', icon: <ImageIcon size={12} /> },
                  { id: 'speech' as const, label: '配音', icon: <Mic size={12} /> },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.id}
                  className={`m-mode-pill ${mode === m.id ? 'is-active' : ''}`}
                  onClick={() => setMode(m.id)}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', fontVariantNumeric: 'tabular-nums' }}>
              约 {MODE_COST[mode]} 积分
            </span>
          </div>

          <div className="m-composer-pill-box">
            {mode !== 'speech' && (
              <label className="m-icon-btn" title="上传参考图片" style={{ cursor: 'pointer', border: 0, background: 'transparent' }}>
                <Paperclip size={18} aria-hidden="true" />
                <span className="m-sr-only">上传参考图片</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files).slice(0, 3) : [];
                    e.currentTarget.value = '';
                    if (files.length) setPendingFiles((prev) => [...prev, ...files].slice(0, 3));
                  }}
                />
              </label>
            )}
            <textarea
              ref={textareaRef}
              className="m-composer-input"
              rows={1}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (e.target.value.trim()) orbStartListening();
              }}
              placeholder={
                mode === 'image'
                  ? '描述你想画的画面…'
                  : mode === 'speech'
                    ? '输入或粘贴配音台词…'
                    : '问小果冻任何问题…'
              }
              aria-label="输入创作内容"
            />
            <button
              type="submit"
              className="m-send-btn"
              aria-label="发送创作"
              disabled={!prompt.trim() || submitting}
            >
              {submitting ? <Sparkles size={16} /> : <Send size={16} />}
            </button>
          </div>
        </form>

        {/* Render the 3-Tab Bar directly inside this same clean docked footer! */}
        {bottomNav && (
          <div style={{ background: 'transparent' }}>
            {bottomNav}
          </div>
        )}
      </div>
    </>
  );
}
