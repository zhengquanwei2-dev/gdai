import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Code2,
  FolderClosed,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import { api } from '../core/api';
import { usePersistentDraft } from '../core/draftStore';
import { useRouter } from '../core/router';
import { useActiveTasks, useAuth, useCapabilities, useProjects, useToast } from '../core/store';
import type { MarketplaceItem, StudioKind } from '../core/types';
import { CreativeInsightsPanel } from '../ui/CreativeInsightsPanel';
import { Badge, Button, formatRelativeTime } from '../ui/Primitives';
import { PromptCraftModal } from '../ui/PromptCraftModal';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbAgentThinking, orbPlay, orbStartListening, orbWhisper } from '../orb/orbBridge';
import type { OrbActionId } from '../orb/orbTypes';
import { setStudioHandoff } from '../studios/studioHandoff';

type HomeLaunchMode = 'suite' | 'auto' | 'chat' | 'image' | 'code' | 'speech';

const HOME_MODE_COSTS: Record<HomeLaunchMode, number> = {
  suite: 0,
  auto: 3,
  chat: 2,
  code: 8,
  image: 15,
  speech: 3,
};

const JELLY_TOYS: Array<{ id: OrbActionId; label: string; whisper: string }> = [
  { id: 'wink', label: '眨眼', whisper: '嗨～今天也一起出大片！' },
  { id: 'sparkle', label: '灵光', whisper: '灵光一闪，好点子来了！' },
  { id: 'love', label: '心动', whisper: '收到你的喜欢啦 ♡' },
  { id: 'cool', label: '墨镜', whisper: '墨镜一戴，专业开干！' },
  { id: 'magic', label: '星环', whisper: '星环展开，全套加速中！' },
  { id: 'celebrate', label: '派对', whisper: '礼花绽放，预祝大作爆火！' },
];

const INSPIRATIONS = [
  {
    title: '果冻美学产品主视觉',
    studio: 'image' as StudioKind,
    prompt: '一枚通透微光青瓷质感极简艺术品，置于柔雾白石台面，清晨侧逆光勾勒半透明果冻高光边缘，上方大片留白便于商业排版，电影级静物摄影。',
  },
  {
    title: '极简番茄钟交互网页',
    studio: 'code' as StudioKind,
    prompt: '帮我制作一个极简清雅美学的网页番茄钟应用，含 SVG 环形倒计时、专注/短休切换、今日待办列表与明暗双主题切换。',
  },
  {
    title: '品牌发布 60 秒旁白',
    studio: 'speech' as StudioKind,
    prompt: '将果冻AI 新品发布开场白润色为富有空间感与节奏停顿的双角色旁白剧本，并给出每段语速与情绪建议。',
  },
  {
    title: '公测方案与验收拆解',
    studio: 'chat' as StudioKind,
    prompt: '帮我拆解一场面向创作者的公测发布方案，输出阶段里程碑、核心亮点、风险应对与量化验收清单。',
  },
];

const STUDIO_CARDS: Array<{
  studio: StudioKind;
  title: string;
  subtitle: string;
  tag: string;
  accent: string;
  icon: React.ReactNode;
}> = [
  {
    studio: 'chat',
    title: '深度对话',
    subtitle: '长文推理、分叉对比与右侧分屏实时预览',
    tag: '最常用',
    accent: '#0c6b53',
    icon: <MessageSquare size={19} />,
  },
  {
    studio: 'image',
    title: '图像暗房',
    subtitle: '商业出图、胶片调色、前后对比与重绘精修',
    tag: '视觉出片',
    accent: '#c2410c',
    icon: <ImageIcon size={19} />,
  },
  {
    studio: 'code',
    title: '编程 IDE',
    subtitle: '完整网页与小工具源码编辑、桌面手机实时预览',
    tag: '互动网页',
    accent: '#2563eb',
    icon: <Code2 size={19} />,
  },
  {
    studio: 'speech',
    title: '多轨配音台',
    subtitle: '分角色台词、音色试听、字幕导出与混音成品',
    tag: '有声旁白',
    accent: '#7c3aed',
    icon: <Mic size={19} />,
  },
  {
    studio: 'workflow',
    title: '智能工作流',
    subtitle: '把文案、配图与网页串成一键批量生产线',
    tag: '批量自动化',
    accent: '#0891b2',
    icon: <Workflow size={19} />,
  },
  {
    studio: 'canvas',
    title: '灵感白板',
    subtitle: '无限自由画布、参考图拼贴与品牌配色整理',
    tag: '创意收纳',
    accent: '#b45309',
    icon: <LayoutDashboard size={19} />,
  },
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return '夜深了';
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 18) return '下午好';
  return '晚上好';
}

export function HomePage() {
  const { user } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const { activeTasks } = useActiveTasks();
  const { capabilitiesHealth } = useCapabilities();
  const { navigate } = useRouter();
  const { notify } = useToast();

  const { value: prompt, setValue: setPrompt, clear: clearPrompt, restored } = usePersistentDraft('home-omnibox');
  const [mode, setMode] = useState<HomeLaunchMode>('auto');
  const [activeToy, setActiveToy] = useState<OrbActionId | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [featuredTemplates, setFeaturedTemplates] = useState<MarketplaceItem[]>([]);
  const [craftOpen, setCraftOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const attachFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const incoming = Array.from(files).slice(0, 4);
    if (!incoming.length) return;
    setPendingFiles((prev) => [...prev, ...incoming].slice(0, 4));
    orbPlay('upload');
  };

  useEffect(() => {
    api
      .listMarketplace()
      .then((res) => setFeaturedTemplates(res.items.filter((i) => i.featured).slice(0, 4)))
      .catch(() => {});
  }, []);

  const runningTasks = useMemo(
    () => activeTasks.filter((t) => t.state === 'running' || t.state === 'queued'),
    [activeTasks],
  );

  const recentProjects = useMemo(
    () =>
      projects
        .filter((p) => !p.archived)
        .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''))
        .slice(0, 6),
    [projects],
  );

  const handleLaunch = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    const text = prompt.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    orbAgentThinking(mode === 'image' ? 'cross' : mode === 'code' ? 'spin' : mode === 'suite' ? 'wrap' : 'bloom');
    try {
      const title = text.slice(0, 24) + (text.length > 24 ? '…' : '');
      const created = await api.createProject({
        title,
        category:
          mode === 'suite'
            ? '全套出品'
            : mode === 'image'
              ? '商业视觉'
              : mode === 'code'
                ? '网页产品'
                : '综合创作',
      });
      const uploadedIds: string[] = [];
      const failedUploads: string[] = [];
      for (const f of pendingFiles) {
        try {
          const asset = await api.uploadAsset(created.id, f);
          uploadedIds.push(asset.id);
        } catch (err) {
          failedUploads.push(`${f.name}（${(err as Error)?.message || '上传失败'}）`);
        }
      }
      if (failedUploads.length > 0) {
        notify({
          tone: 'warning',
          title: `有 ${failedUploads.length} 份附件上传失败`,
          description: failedUploads.slice(0, 2).join('；'),
        });
      }

      if (mode === 'suite') {
        sessionStorage.setItem('gdai:production:'+created.id, JSON.stringify({ title, prompt: text, attachments:uploadedIds }));
        await refreshProjects();
        clearPrompt();
        setPendingFiles([]);
        navigate({ page:'produce', projectId:created.id });
        return;
      }

      const targetStudio: StudioKind =
        mode === 'image' ? 'image' : mode === 'code' ? 'code' : mode === 'speech' ? 'speech' : 'chat';
      if (targetStudio === 'speech') {
        setStudioHandoff({ projectId: created.id, target: 'speech', prompt: text });
      } else if (targetStudio === 'image') {
        setStudioHandoff({ projectId: created.id, target: 'image', prompt: text });
        if (capabilitiesHealth?.imageReady !== false) {
          try {
            await api.sendMessage(created.id, {
              content: text,
              mode: 'image',
              options: { imageEditor: true, sourceStudio: 'image' },
              ...(uploadedIds.length ? { assetIds: uploadedIds } : {}),
            });
          } catch (err) {
            notify({
              tone: 'warning',
              title: '项目已创建，配置生图模型后即可直接出图',
              description: (err as Error).message,
            });
          }
        }
      } else if ((targetStudio === 'chat' || targetStudio === 'code') && capabilitiesHealth?.chatReady !== false) {
        try {
          await api.sendMessage(created.id, {
            content: text,
            mode: mode === 'auto' ? 'auto' : mode,
            ...(uploadedIds.length ? { assetIds: uploadedIds } : {}),
          });
        } catch (err) {
          notify({
            tone: 'warning',
            title: '项目已创建，配置 AI 模型后即可继续生成',
            description: (err as Error).message,
          });
        }
      } else if (targetStudio === 'chat' || targetStudio === 'code') {
        setStudioHandoff({ projectId: created.id, target: targetStudio, prompt: text });
      }
      await refreshProjects();
      clearPrompt();
      setPendingFiles([]);
      navigate({ page: 'studio', projectId: created.id, studio: targetStudio });
    } catch (err) {
      notify({ tone: 'error', title: '启动创作失败', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const quickOpenStudio = async (studio: StudioKind) => {
    try {
      const names: Record<StudioKind, string> = {
        chat: '新对话项目',
        image: '图像创作作品',
        speech: '多轨配音剧本',
        code: '网页编程作品',
        workflow: '工作流编排项目',
        canvas: '灵感白板情绪板',
        files: '素材项目',
      };
      const p = await api.createProject({ title: names[studio] });
      await refreshProjects();
      navigate({ page: 'studio', projectId: p.id, studio });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleRemix = async (tpl: MarketplaceItem) => {
    try {
      const res = await api.remixMarketplaceItem(tpl.id);
      const targetStudio: StudioKind = (res.studio as StudioKind) || 'chat';
      const tplPrompt = typeof tpl.payload?.prompt === 'string' ? tpl.payload.prompt.trim() : '';
      if (tplPrompt && (targetStudio === 'chat' || targetStudio === 'image' || targetStudio === 'code' || targetStudio === 'speech')) {
        setStudioHandoff({ projectId: res.project.id, target: targetStudio, prompt: tplPrompt });
      }
      await refreshProjects();
      notify({ tone: 'success', title: `已基于「${tpl.title}」创建项目` });
      navigate({
        page: 'studio',
        projectId: res.project.id,
        studio: targetStudio,
      });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const leadTask = runningTasks[0];
  const latestProject = recentProjects[0];

  return (
    <div className="ms-home-workspace">
      {/* 1. Flagship Luminous Hero Command Card with 3D Jelly Toy Bar & Omnibox */}
      <section className="ms-home-hero-card" aria-label="果冻AI 创作指挥台">
        <header className="ms-home-head">
          <div className="ms-home-head-lockup">
            <InlineOrbAvatar
              size={92}
              elevated
              waiting={runningTasks.length > 0}
              initialAction="wink"
              clickAction="sparkle"
              openQuickChat
              label="果冻AI 工作台形象"
            />
            <div>
              <h1 className="ms-home-greeting">
                {getGreeting()}，{user?.displayName || user?.username || '创作者'}
              </h1>
              <p className="ms-home-sub">
                把一个想法做成文案、海报、配音和互动页面。
              </p>
              <p style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>
                <Button size="sm" variant="primary" onClick={()=>navigate({page:'produce'})}>超级创作</Button>
                <Button size="sm" variant="ghost" onClick={()=>navigate({page:'discover'})}>逛案例库</Button>
              </p>
              <div className="ms-jelly-toy-bar" role="group" aria-label="小果冻互动表情栏">
                <span className="ms-jelly-toy-label">逗逗小果冻：</span>
                {JELLY_TOYS.map((toy) => (
                  <button
                    key={toy.id}
                    type="button"
                    aria-pressed={activeToy === toy.id}
                    className={`ms-jelly-toy-btn ${activeToy === toy.id ? 'is-active' : ''}`}
                    onClick={() => {
                      setActiveToy(toy.id);
                      orbPlay(toy.id);
                      orbWhisper(toy.whisper);
                      window.setTimeout(() => setActiveToy((cur) => (cur === toy.id ? null : cur)), 2000);
                    }}
                  >
                    {toy.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {leadTask && (
            <button
              type="button"
              className="ms-home-live-pill"
              onClick={() =>
                navigate({
                  page: 'studio',
                  projectId: leadTask.projectId,
                  studio:
                    leadTask.kind === 'image'
                      ? 'image'
                      : leadTask.kind === 'code'
                        ? 'code'
                        : leadTask.kind === 'speech'
                          ? 'speech'
                          : 'chat',
                })
              }
            >
              <span className="ms-live-dot" aria-hidden="true" />
              <span>{leadTask.title || leadTask.message || '后台任务进行中…'}</span>
              {runningTasks.length > 1 && (
                <span style={{ color: 'var(--brand)', fontVariantNumeric: 'tabular-nums' }}>
                  +{runningTasks.length - 1}
                </span>
              )}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </header>

        {/* 2. Unified Frosted Omnibox with One-Click Full Suite Mode */}
        <div className="ms-omnibox-zone" aria-label="快速发起创作">
          <form
            onSubmit={handleLaunch}
            className={`ms-omnibox ${dragOver ? 'is-drag-over' : ''} ${mode === 'suite' ? 'is-suite-mode' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              attachFiles(e.dataTransfer.files);
            }}
          >
            {mode === 'suite' && (
              <div className="ms-suite-banner">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                  <Layers size={15} style={{ color: 'var(--brand)' }} aria-hidden="true" />
                  先核对品牌、日期和价格，免费排版。使用 AI 前会单独确认费用。
                </span>
                <Badge tone="brand">新功能</Badge>
              </div>
            )}
            {pendingFiles.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                {pendingFiles.map((f, idx) => (
                  <span key={`${f.name}-${idx}`} className="ms-badge ms-badge-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Paperclip size={11} />
                    <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                    <button
                      type="button"
                      aria-label={`移除附件 ${f.name}`}
                      onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <textarea
              className="ms-omnibox-textarea"
              rows={2}
              style={{ minBlockSize: 62 }}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (e.target.value.trim().length > 0) orbStartListening();
              }}
              onPaste={(e) => {
                const items = Array.from(e.clipboardData?.files || []);
                if (items.length > 0) {
                  attachFiles(items);
                }
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleLaunch();
                }
              }}
              placeholder={
                mode === 'suite'
                  ? '输入一个主题（例如：一款青瓷质感手工冷萃茶新品发布），小果冻一次帮你配齐文案、海报和官网…'
                  : '描述你想做的网页、画面、配音或方案… 支持拖入/粘贴参考图（Enter 发送，Shift+Enter 换行）'
              }
              aria-label="输入创作想法"
            />
            <div className="ms-omnibox-footer">
              <div className="ms-chip-rail" style={{ flex: 1, minWidth: 220 }}>
                <button
                  type="button"
                  className={`ms-chip ms-chip-suite ${mode === 'suite' ? 'is-active' : ''}`}
                  aria-pressed={mode === 'suite'}
                  onClick={() => {
                    setMode('suite');
                    orbPlay('magic');
                  }}
                >
                  <Layers size={14} />
                  <span>全套出品</span>
                </button>
                {[
                  { id: 'auto' as const, label: '智能调度', icon: <Sparkles size={14} /> },
                  { id: 'chat' as const, label: '深度对话', icon: <MessageSquare size={14} /> },
                  { id: 'code' as const, label: '网页编程', icon: <Code2 size={14} /> },
                  { id: 'image' as const, label: '商业生图', icon: <ImageIcon size={14} /> },
                  { id: 'speech' as const, label: '旁白配音', icon: <Mic size={14} /> },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`ms-chip ${mode === m.id ? 'is-active' : ''}`}
                    aria-pressed={mode === m.id}
                    onClick={() => setMode(m.id)}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
              <div className="ms-omnibox-actions">
                {restored && prompt.trim() && <span className="ms-draft-badge">已恢复草稿</span>}
                <label className="ms-btn ms-btn-ghost ms-btn-sm" style={{ cursor: 'pointer' }}>
                  <Paperclip size={14} /> 附件
                  <input
                    type="file"
                    multiple
                    hidden
                    onChange={(e) => {
                      attachFiles(e.target.files);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                <span className="ms-hint ms-tabular" style={{ fontSize: '0.76rem' }}>
                  {mode==='suite' ? '排版免费' : '约 '+HOME_MODE_COSTS[mode]+' 积分'}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    orbPlay('think');
                    setCraftOpen(true);
                  }}
                >
                  <Wand2 size={14} /> 灵感增幅
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={!prompt.trim() || submitting} style={{ borderRadius: 999, paddingInline: 16 }}>
                  <Send size={14} /> {submitting ? '正在创建…' : mode === 'suite' ? '核对创作单' : '开始创作'}
                </Button>
              </div>
            </div>
          </form>

          <div className="ms-prompt-row" aria-label="快捷示例提示词">
            <span className="ms-prompt-label">试试：</span>
            {INSPIRATIONS.map((ins) => (
              <button
                key={ins.title}
                type="button"
                className="ms-prompt-chip"
                onClick={() => {
                  setPrompt(ins.prompt);
                  if (ins.studio === 'chat' || ins.studio === 'image' || ins.studio === 'code' || ins.studio === 'speech') {
                    setMode(ins.studio);
                  }
                }}
              >
                {ins.title}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2.5 Continue Last Creation Spotlight Card */}
      {latestProject && (
        <section className="ms-home-spotlight" aria-label="继续上次创作">
          <div className="ms-home-spotlight-main">
            <span className="ms-home-spotlight-eyebrow">
              <Sparkles size={13} aria-hidden="true" />
              接着上次继续 · {formatRelativeTime(latestProject.updatedAt)}
            </span>
            <h2 className="ms-home-spotlight-title">{latestProject.title}</h2>
            <p className="ms-project-snippet">
              {latestProject.latestMessage || latestProject.description || `已完成 ${latestProject.taskCount} 次创作 · ${latestProject.assetCount} 份作品沉淀`}
            </p>
          </div>
          <div className="ms-home-spotlight-pills">
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate({ page: 'studio', projectId: latestProject.id, studio: 'chat' })}
            >
              <MessageSquare size={14} /> 继续对话
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate({ page: 'studio', projectId: latestProject.id, studio: 'image' })}
            >
              <ImageIcon size={14} /> 图像暗房
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate({ page: 'studio', projectId: latestProject.id, studio: 'code' })}
            >
              <Code2 size={14} /> 编程 IDE
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate({ page: 'studio', projectId: latestProject.id, studio: 'speech' })}
            >
              <Mic size={14} /> 配音台
            </Button>
          </div>
        </section>
      )}

      {/* 3. Recent Projects — Immediately Above the Fold! */}
      {recentProjects.length > 0 && (
        <section className="ms-home-section" aria-label="继续最近项目">
          <div className="ms-section-head">
            <h2 className="ms-section-title">近期项目</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate({ page: 'projects' })}>
              全部项目 ({projects.length}) <ArrowRight size={14} />
            </Button>
          </div>
          <div className="ms-project-grid">
            {recentProjects.map((p) => {
              const snippet =
                p.latestMessage && p.latestMessage.trim() !== p.title.trim()
                  ? p.latestMessage
                  : p.description?.trim()
                    ? p.description
                    : p.assetCount > 0
                      ? `已沉淀 ${p.assetCount} 份作品 · 最近更新于 ${formatRelativeTime(p.updatedAt)}`
                      : p.taskCount > 0
                        ? `已完成 ${p.taskCount} 次创作任务 · 最近更新于 ${formatRelativeTime(p.updatedAt)}`
                        : `${p.category || '综合创作'}项目 · 创建于 ${formatRelativeTime(p.updatedAt)}`;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="ms-project-card ms-content-auto"
                  onClick={() => navigate(p.category==='全套出品'?{page:'produce',projectId:p.id}:{ page:'studio',projectId:p.id,studio:'chat' })}
                >
                  <div className="ms-project-card-top">
                    <span className="ms-project-name">
                      <FolderClosed size={15} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                      <span className="ms-project-name-text">{p.title}</span>
                    </span>
                    <Badge>{p.category || '默认'}</Badge>
                  </div>
                  <p className="ms-project-snippet">{snippet}</p>
                  <div className="ms-project-meta">
                    {p.taskCount} 次任务 · {p.assetCount} 份作品 · {formatRelativeTime(p.updatedAt)}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Flagship 6-Studio Visual Bento Grid */}
      <section className="ms-home-section" aria-label="直达创作工坊">
        <div className="ms-section-head">
          <h2 className="ms-section-title">六大专业创作工坊</h2>
          <span className="ms-hint" style={{ fontSize: '0.8rem' }}>点任一卡片立即新建并进入对应工坊</span>
        </div>
        <div className="ms-bento-grid">
          {STUDIO_CARDS.map((card) => (
            <button
              key={card.studio}
              type="button"
              className="ms-bento-card"
              style={{ ['--studio-accent' as string]: card.accent }}
              onClick={() => quickOpenStudio(card.studio)}
            >
              <div className="ms-bento-head">
                <span className="ms-bento-icon" aria-hidden="true">
                  {card.icon}
                </span>
                <span className="ms-bento-tag">{card.tag}</span>
              </div>
              <span className="ms-bento-title">
                <span>{card.title}</span>
                <ArrowRight size={15} style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              </span>
              <span className="ms-bento-sub">{card.subtitle}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Featured Templates */}
      {featuredTemplates.length > 0 && (
        <section className="ms-home-section" aria-label="精选模板一键复刻">
          <div className="ms-section-head">
            <h2 className="ms-section-title">精选模板</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate({ page: 'marketplace' })}>
              模板市场 <ArrowRight size={14} />
            </Button>
          </div>
          <div className="ms-template-grid">
            {featuredTemplates.map((tpl) => (
              <article key={tpl.id} className="ms-project-card ms-content-auto">
                <div className="ms-project-card-top">
                  <Badge tone="brand">{tpl.category}</Badge>
                  <span className="ms-project-meta">{tpl.remixCount} 次复刻</span>
                </div>
                <strong style={{ fontSize: '0.94rem', color: 'var(--ink-primary)' }}>{tpl.title}</strong>
                <p className="ms-project-snippet" style={{ whiteSpace: 'normal', flex: 1 }}>
                  {tpl.summary}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/marketplace?q=${encodeURIComponent(tpl.title)}`)}
                  >
                    试玩预览
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => handleRemix(tpl)}>
                    <Sparkles size={14} /> 一键复刻
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 6. Activity Insights cleanly below the fold */}
      <CreativeInsightsPanel />

      <PromptCraftModal
        open={craftOpen}
        onOpenChange={setCraftOpen}
        initialPrompt={prompt}
        mode={mode === 'suite' ? 'auto' : mode}
        onApply={(crafted) => {
          setPrompt(crafted);
          notify({ tone: 'success', title: '已填入增幅后的专业提示词' });
        }}
      />
    </div>
  );
}
