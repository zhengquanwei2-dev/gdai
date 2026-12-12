import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FolderOpen,
  GitBranch,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  List,
  Loader2,
  Mic,
  Monitor,
  PanelLeft,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../../core/api';
import { AiContentNotice } from '../../ui/AiContentNotice';
import { copyText } from '../../core/clipboard';
import { useActiveTasks, useAudioControl, useAuth, useCapabilities, useToast } from '../../core/store';
import { useRouter } from '../../core/router';
import type { ProjectDetail } from '../../core/types';
import { Badge, Button, formatRelativeTime } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { RowActionMenu } from '../../ui/RowActionMenu';
import { MarkdownView, type ExtractedArtifact } from '../../ui/MarkdownView';
import { PromptCraftModal } from '../../ui/PromptCraftModal';
import { isStudioDispatchedTask } from '../StudioTaskMonitor';
import { StudioModelPicker } from '../StudioModelPicker';
import { usePersistentDraft, writeDraftText } from '../../core/draftStore';
import { consumeStudioHandoff, pinAssetToProjectCanvas, setStudioHandoff } from '../studioHandoff';
import {
  orbAgentDone,
  orbAgentError,
  orbAgentFeed,
  orbAgentThinking,
  orbAgentTool,
  orbPlay,
  orbStartListening,
  orbWhisper,
} from '../../orb/orbBridge';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';
import { JellyMascotMark } from '../../ui/JellyMascotMark';
import { ChatLiveResponseCard } from './ChatLiveResponseCard';

const PERSONA_PRESETS = [
  { id: 'architect', label: '全栈架构师', prompt: '你现在担任首席全栈架构师：输出高内聚、可扩展的技术方案与清洁代码，重点指出边界风险与性能优化点。' },
  { id: 'visual', label: '首席视觉总监', prompt: '你现在担任东方美学与商业视觉总监：强调留白秩序、材质光影、色彩对比与可直接用于生图和排版的细节。' },
  { id: 'product', label: '产品规划师', prompt: '你现在担任资深 SaaS 产品总监：擅长第一性原理拆解需求、用户旅程、MVP 范围与量化验收指标。' },
  { id: 'director', label: '配音导演', prompt: '你现在担任电影级声音与旁白导演：擅长节奏停顿、多角色台词张力、情绪起伏与声景氛围设计。' },
  { id: 'reviewer', label: '严格代码评审', prompt: '你现在担任严苛的代码审计专家：直击安全漏洞、无障碍隐患、竞态条件与性能瓶颈，只给高价值可执行修复。' },
];

const SLASH_PROMPTS = [
  { cmd: '/prd', label: '结构化需求与验收清单', text: '请帮我整理当前项目的核心需求、用户旅程、边界情况与量化验收清单。' },
  { cmd: '/polish', label: '文案深度润色', text: '请保留核心事实与品牌调性，帮我把以下文案润色得更加自然有力：\n' },
  { cmd: '/review', label: '代码与架构审查', text: '请审阅当前项目的源码与结构，按 P0/P1/P2 列出具体改进建议与最小修复方案。' },
  { cmd: '/storyboard', label: '视觉海报与分镜脚本', text: '请为本项目设计 4 个连贯视觉分镜，每个分镜给出构图、光线、景别与生图提示词。' },
];

const QUICK_PROMPT_TEMPLATES = [
  {
    id: 'breakdown',
    label: '结构化拆解方案',
    text: '请按「核心目标、分步实施路径、关键里程碑与验收标准」结构化拆解以下方案：\n',
  },
  {
    id: 'polish',
    label: '润色并精简文案',
    text: '请保留核心事实与品牌调性，将以下文案润色得更凝练自然、更有说服力：\n',
  },
  {
    id: 'code',
    label: '生成可执行代码',
    text: '请给出完整、可直接运行且兼顾边界情况与无障碍规范的实现代码，并简述关键设计：\n',
  },
  {
    id: 'critique',
    label: '挑刺与风险审查',
    text: '请以严苛评审视角指出以下内容的逻辑漏洞、边界风险与遗漏项，并给出最小可行改进建议：\n',
  },
];

const CONTINUE_GENERATION_PROMPT = '请接着上面的内容继续输出，不要重复已写部分。';

function getConvTitlesStorageKey(projectId: string): string {
  return `moshu:conv-titles:${projectId}`;
}

function readCustomConvTitles(projectId: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getConvTitlesStorageKey(projectId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) out[k] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

function writeCustomConvTitles(projectId: string, titles: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    if (Object.keys(titles).length === 0) {
      window.localStorage.removeItem(getConvTitlesStorageKey(projectId));
    } else {
      window.localStorage.setItem(getConvTitlesStorageKey(projectId), JSON.stringify(titles));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function ChatStudio({
  project,
  onRefresh,
  active = true,
}: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
  active?: boolean;
}) {
  const { notify } = useToast();
  const { playTrack } = useAudioControl();
  const { user } = useAuth();
  const { capabilitiesHealth } = useCapabilities();
  const { refreshTasks } = useActiveTasks();
  const { navigate } = useRouter();
  const [activeConvId, setActiveConvId] = useState<string>(
    () => project.conversations.find((c) => !c.archived)?.id || project.id,
  );
  const [showSidebar, setShowSidebar] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) return false;
    const initConvId = project.conversations.find((c) => !c.archived)?.id || project.id;
    const initMsgs = project.messages.filter((m) => {
      if ((m.conversationId || project.id) !== initConvId) return false;
      const linked = m.taskId ? project.tasks.find((t) => t.id === m.taskId) : null;
      return !isStudioDispatchedTask(linked);
    });
    if (project.conversations.length <= 1 && initMsgs.length === 0) return false;
    return true;
  });
  const [showArchivedConvs, setShowArchivedConvs] = useState(false);
  const [pendingDeleteConv, setPendingDeleteConv] = useState<{ id: string; title: string } | null>(null);
  const [customConvTitles, setCustomConvTitles] = useState<Record<string, string>>(() =>
    readCustomConvTitles(project.id),
  );
  const [renamingConv, setRenamingConv] = useState<{ id: string; fallbackTitle: string } | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [convFlagOverrides, setConvFlagOverrides] = useState<
    Record<string, { pinned?: boolean; archived?: boolean }>
  >({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  useEffect(() => {
    setCustomConvTitles(readCustomConvTitles(project.id));
    setConvFlagOverrides({});
    setRenamingConv(null);
    setEditingMsgId(null);
    setEditingDraft('');
  }, [project.id]);

  useEffect(() => {
    setEditingMsgId(null);
    setEditingDraft('');
  }, [activeConvId]);

  const getConvTitle = (conv?: { id: string; title: string } | null): string => {
    if (!conv) return '项目对话';
    return customConvTitles[conv.id] || conv.title || '项目对话';
  };

  const effectiveConversations = useMemo(
    () =>
      project.conversations.map((c) => {
        const ov = convFlagOverrides[c.id];
        if (!ov) return c;
        return {
          ...c,
          pinned: ov.pinned !== undefined ? ov.pinned : c.pinned,
          archived: ov.archived !== undefined ? ov.archived : c.archived,
        };
      }),
    [project.conversations, convFlagOverrides],
  );

  const sortedConversations = useMemo(() => {
    const list = effectiveConversations.filter((c) => (showArchivedConvs ? true : !c.archived));
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }, [effectiveConversations, showArchivedConvs]);

  const archivedConvCount = useMemo(
    () => effectiveConversations.filter((c) => Boolean(c.archived)).length,
    [effectiveConversations],
  );
  const { value: input, setValue: setInput, clear: clearInputDraft } = usePersistentDraft(
    `chat:${project.id}:${activeConvId}`,
  );
  const [mode, setMode] = useState<'auto' | 'chat' | 'code' | 'image'>('auto');
  const [attachedIds, setAttachedIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);
  const [showStudioEvents, setShowStudioEvents] = useState(false);
  const [artifact, setArtifact] = useState<ExtractedArtifact | null>(null);
  const [craftOpen, setCraftOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [activePersona, setActivePersona] = useState<string>('');
  const [artifactTab, setArtifactTab] = useState<'preview' | 'code'>('preview');
  const [artifactViewport, setArtifactViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [msgFilter, setMsgFilter] = useState('');
  const [preservedPartial, setPreservedPartial] = useState<{ taskId: string; convId: string; text: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Consume cross-studio handoff whenever ChatStudio mounts OR becomes active again
  useEffect(() => {
    if (!active) return;
    const handoff = consumeStudioHandoff(project.id, 'chat');
    if (handoff?.assetId) {
      setAttachedIds((prev) => (prev.includes(handoff.assetId!) ? prev : [...prev, handoff.assetId!]));
      notify({ tone: 'info', title: '已将该资产自动附加到当前对话输入框' });
    }
    if (handoff?.prompt) {
      setInput((prev) => prev || handoff.prompt!);
    }
  }, [project.id, active, notify]);

  const taskById = useMemo(() => {
    const map = new Map(project.tasks.map((t) => [t.id, t]));
    return map;
  }, [project.tasks]);

  const { convMessages, hiddenStudioCount } = useMemo(() => {
    const q = msgFilter.trim().toLowerCase();
    let hidden = 0;
    const list = project.messages.filter((m) => {
      if ((m.conversationId || project.id) !== activeConvId) return false;
      const linked = m.taskId ? taskById.get(m.taskId) : null;
      if (!showStudioEvents && isStudioDispatchedTask(linked)) {
        hidden += 1;
        return false;
      }
      if (q && !m.content.toLowerCase().includes(q)) return false;
      return true;
    });
    return { convMessages: list, hiddenStudioCount: hidden };
  }, [project.messages, project.id, activeConvId, msgFilter, taskById, showStudioEvents]);

  const runningTask = useMemo(
    () =>
      project.tasks.find(
        (t) =>
          (t.state === 'running' || t.state === 'queued') &&
          (t.conversationId || project.id) === activeConvId &&
          !isStudioDispatchedTask(t),
      ),
    [project.tasks, project.id, activeConvId],
  );

  const latestConvTask = useMemo(() => {
    const convTasks = project.tasks
      .filter((t) => (t.conversationId || project.id) === activeConvId && !isStudioDispatchedTask(t))
      .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt));
    return convTasks[0] || null;
  }, [project.tasks, project.id, activeConvId]);

  // Surface ONLY Chat-owned failed/stopped tasks inline (never hijack Chat with Image/Code/Workflow studio errors!)
  const latestFailedTask = useMemo(() => {
    const latest = latestConvTask;
    if (!latest) return null;
    if (!['failed', 'stopped', 'uncertain', 'interrupted'].includes(latest.state)) return null;
    if (dismissedTaskId === latest.id) return null;
    const hasAssistantReply = project.messages.some((m) => m.taskId === latest.id && m.role === 'assistant');
    return hasAssistantReply ? null : latest;
  }, [latestConvTask, project.messages, dismissedTaskId]);

  // Preserve streaming partial output so stopping/interrupting never loses already-generated text
  useEffect(() => {
    if (runningTask?.partial && runningTask.partial.trim()) {
      setPreservedPartial({
        taskId: runningTask.id,
        convId: activeConvId,
        text: runningTask.partial,
      });
    }
  }, [runningTask?.id, runningTask?.partial, activeConvId]);

  useEffect(() => {
    if (latestConvTask?.state === 'done' && preservedPartial && preservedPartial.convId === activeConvId) {
      setPreservedPartial(null);
    }
  }, [latestConvTask?.id, latestConvTask?.state, preservedPartial, activeConvId]);

  const preservedPartialForFailed = useMemo(() => {
    if (!latestFailedTask) return '';
    if (latestFailedTask.partial && latestFailedTask.partial.trim()) return latestFailedTask.partial;
    if (preservedPartial && preservedPartial.taskId === latestFailedTask.id && preservedPartial.text.trim()) {
      return preservedPartial.text;
    }
    return '';
  }, [latestFailedTask, preservedPartial]);

  useEffect(() => {
    if (!sending && !runningTask) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.floor((Date.now() - started) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [sending, runningTask?.id]);

  const chatModelUnconfigured = capabilitiesHealth !== null && !capabilitiesHealth.chatReady;
  const openModelSettings = () => {
    if (user?.role === 'admin') navigate({ page: 'admin', section: 'models' });
    else navigate({ page: 'settings', section: 'byok' });
  };

  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string>('');
  const [chatDragOver, setChatDragOver] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const stickToBottomRef = useRef(true);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const dragDepthRef = useRef(0);
  const outlineWrapRef = useRef<HTMLDivElement | null>(null);
  const msgRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const userTurns = useMemo(
    () => convMessages.filter((m) => m.role === 'user'),
    [convMessages],
  );

  useEffect(() => {
    setOutlineOpen(false);
  }, [activeConvId, project.id]);

  useEffect(() => {
    if (!outlineOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (outlineWrapRef.current && !outlineWrapRef.current.contains(ev.target as Node)) {
        setOutlineOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOutlineOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [outlineOpen]);

  const scrollToMessage = (msgId: string) => {
    setOutlineOpen(false);
    stickToBottomRef.current = false;
    const el = msgRowRefs.current.get(msgId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const attachUploadedFiles = async (files: File[], sourceLabel: string) => {
    if (!files.length) return;
    orbPlay('observe');
    try {
      for (const f of files) {
        const uploaded = await api.uploadAsset(project.id, f);
        setAttachedIds((prev) => (prev.includes(uploaded.id) ? prev : [...prev, uploaded.id]));
      }
      await onRefresh();
      orbPlay('affirm');
      orbWhisper(`已挂载${sourceLabel}`, 2000);
      notify({ tone: 'success', title: `已添加 ${files.length} 份${sourceLabel}` });
    } catch (err) {
      notify({ tone: 'error', title: '上传附件失败', description: (err as Error).message });
    }
  };

  const handleChatScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = dist < 84;
    stickToBottomRef.current = nearBottom;
    setShowJumpBottom(!nearBottom && el.scrollHeight > el.clientHeight + 140);
  };

  useEffect(() => {
    if (!stickToBottomRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'auto' });
  }, [convMessages.length, runningTask?.partial?.length]);

  const orbTaskIdRef = useRef<string | null>(null);
  const orbFedLenRef = useRef<number>(0);
  const orbToolSignaledRef = useRef<boolean>(false);

  // Sync live chat streaming lifecycle directly into OrbAvatar's connectAgent() bridge
  useEffect(() => {
    if (runningTask) {
      if (orbTaskIdRef.current !== runningTask.id) {
        orbTaskIdRef.current = runningTask.id;
        orbFedLenRef.current = 0;
        orbToolSignaledRef.current = false;
        orbAgentThinking('bloom');
      }
      if (
        !orbToolSignaledRef.current &&
        (runningTask.steps || []).some((s) => /工具|检索|代码|生图|tool/i.test(s.label || ''))
      ) {
        orbToolSignaledRef.current = true;
        orbAgentTool();
      }
      const partial = runningTask.partial || '';
      if (partial.length > orbFedLenRef.current) {
        orbAgentFeed(partial.slice(orbFedLenRef.current));
        orbFedLenRef.current = partial.length;
      }
    } else if (orbTaskIdRef.current) {
      const finished = project.tasks.find((t) => t.id === orbTaskIdRef.current);
      orbTaskIdRef.current = null;
      orbFedLenRef.current = 0;
      orbToolSignaledRef.current = false;
      if (finished && ['failed', 'stopped', 'uncertain', 'interrupted'].includes(finished.state)) {
        orbAgentError();
      } else {
        orbAgentDone();
      }
    }
  }, [runningTask, project.tasks]);

  const showSlash = input.startsWith('/') && !input.includes(' ');

  const downloadMarkdownFile = (filename: string, body: string, toastTitle: string) => {
    const safeName = filename.replace(/[\\/:*?"<>|]+/g, '-');
    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify({ tone: 'success', title: toastTitle, description: safeName });
  };

  const handleExportConversationMarkdown = () => {
    const exportable = convMessages.filter((m) => m.role === 'user' || m.role === 'assistant');
    if (exportable.length === 0) return;
    const convTitle = getConvTitle(effectiveConversations.find((c) => c.id === activeConvId));
    const exportedAt = new Date().toLocaleString('zh-CN', { hour12: false });
    const sections = exportable
      .map((m) => {
        const speaker = m.role === 'user' ? '用户' : '小果冻';
        const ts = m.createdAt ? new Date(m.createdAt).toLocaleString('zh-CN', { hour12: false }) : '';
        return `## ${speaker}${ts ? `（${ts}）` : ''}\n\n${m.content.trim()}\n`;
      })
      .join('\n---\n\n');
    const doc = `# 果冻AI · ${project.title} · ${convTitle}\n\n> 导出时间：${exportedAt} · 共 ${exportable.length} 条对话消息\n\n---\n\n${sections}`;
    downloadMarkdownFile(`${project.title}-对话记录.md`, doc, '已导出当前对话为 Markdown 文档');
  };

  const sendPromptContent = async (rawContent: string, clearComposer: boolean) => {
    const content = rawContent.trim();
    if (!content || sending) return;
    setSending(true);
    orbAgentThinking('bloom');
    try {
      setDismissedTaskId(null);
      await api.sendMessage(project.id, {
        content,
        mode,
        conversationId: activeConvId,
        assetIds: clearComposer ? attachedIds : [],
        options: { sourceStudio: 'chat' },
      });
      if (clearComposer) {
        clearInputDraft();
        setAttachedIds([]);
      }
      setPreservedPartial(null);
      await Promise.all([onRefresh(), refreshTasks()]);
      window.setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 80);
    } catch (err) {
      orbAgentError();
      notify({ tone: 'error', title: '发送失败', description: (err as Error).message });
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    await sendPromptContent(input, true);
  };

  const handleContinueGeneration = async () => {
    await sendPromptContent(CONTINUE_GENERATION_PROMPT, false);
  };

  const handleInsertQuickTemplate = (tplText: string) => {
    const hadInput = input.trim().length > 0;
    setInput((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return tplText;
      if (trimmed.includes(tplText.trim())) return prev;
      return `${trimmed}\n\n${tplText}`;
    });
    if (hadInput) {
      notify({ tone: 'info', title: '已追加快捷模板至输入框末尾（原有内容已保留）' });
    }
    window.setTimeout(() => composerRef.current?.focus(), 20);
  };

  const handleForkBranch = async (sourceContent: string) => {
    try {
      const conv = await api.createConversation(project.id, `分支 · ${sourceContent.slice(0, 14)}`);
      await onRefresh();
      writeDraftText(`chat:${project.id}:${conv.id}`, sourceContent);
      setActiveConvId(conv.id);
      setInput(sourceContent);
      notify({ tone: 'info', title: '已创建平行对话分支，可修改提示词对比结果' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleApplyArtifactToCode = async (openInIde = false) => {
    if (!artifact) return;
    const filename = artifact.language === 'html' ? 'index.html' : artifact.language === 'svg' ? 'artwork.svg' : `snippet.${artifact.language}`;
    try {
      await api.writeSourceFile(project.id, filename, artifact.code);
      notify({
        tone: 'success',
        title: `已写入项目源码 ${filename}`,
        actionLabel: openInIde ? undefined : '打开编程 IDE',
        onAction: openInIde
          ? undefined
          : () => {
              setStudioHandoff({ projectId: project.id, target: 'code', filePath: filename });
              navigate({ page: 'studio', projectId: project.id, studio: 'code' });
            },
      });
      await onRefresh();
      if (openInIde) {
        setStudioHandoff({ projectId: project.id, target: 'code', filePath: filename });
        navigate({ page: 'studio', projectId: project.id, studio: 'code' });
      }
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleToggleConvFlag = async (
    convId: string,
    field: 'pinned' | 'archived',
    nextVal: boolean,
  ) => {
    const prevOverride = convFlagOverrides[convId];
    setConvFlagOverrides((prev) => ({
      ...prev,
      [convId]: { ...prev[convId], [field]: nextVal },
    }));
    try {
      await api.updateConversation(project.id, convId, { [field]: nextVal });
      notify({
        tone: 'info',
        title:
          field === 'pinned'
            ? nextVal
              ? '已置顶该对话'
              : '已取消置顶'
            : nextVal
              ? '已归档该对话'
              : '已恢复该对话',
      });
      await onRefresh();
      setConvFlagOverrides((prev) => {
        const cur = prev[convId];
        if (!cur) return prev;
        const nextEntry = { ...cur };
        delete nextEntry[field];
        const next = { ...prev };
        if (nextEntry.pinned === undefined && nextEntry.archived === undefined) {
          delete next[convId];
        } else {
          next[convId] = nextEntry;
        }
        return next;
      });
    } catch (err) {
      setConvFlagOverrides((prev) => {
        const next = { ...prev };
        if (prevOverride) next[convId] = prevOverride;
        else delete next[convId];
        return next;
      });
      notify({
        tone: 'error',
        title: field === 'pinned' ? '置顶状态更新失败' : '归档状态更新失败',
        description: (err as Error).message,
      });
    }
  };

  const handleSaveConvRename = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (!renamingConv) return;
    const target = renamingConv;
    const cleaned = renameDraft.trim();
    if (!cleaned) return;
    setCustomConvTitles((prev) => {
      const next = { ...prev, [target.id]: cleaned };
      writeCustomConvTitles(project.id, next);
      return next;
    });
    setRenamingConv(null);
    setRenameDraft('');
    try {
      await api.updateConversation(project.id, target.id, { title: cleaned });
      await onRefresh();
      setCustomConvTitles((prev) => {
        if (prev[target.id] !== cleaned) return prev;
        const next = { ...prev };
        delete next[target.id];
        writeCustomConvTitles(project.id, next);
        return next;
      });
      notify({ tone: 'success', title: '线程名称已同步更新', description: cleaned });
    } catch (err) {
      notify({
        tone: 'warning',
        title: '线程名称已本地保存，云端同步稍后重试',
        description: (err as Error).message,
      });
    }
  };

  const handleResetConvRename = async () => {
    if (!renamingConv) return;
    const target = renamingConv;
    setCustomConvTitles((prev) => {
      const next = { ...prev };
      delete next[target.id];
      writeCustomConvTitles(project.id, next);
      return next;
    });
    setRenamingConv(null);
    setRenameDraft('');
    try {
      if (target.fallbackTitle) {
        await api.updateConversation(project.id, target.id, { title: target.fallbackTitle });
        await onRefresh();
      }
      notify({ tone: 'info', title: '已恢复默认线程名称' });
    } catch {
      notify({ tone: 'info', title: '已恢复默认线程名称' });
    }
  };

  const handleSubmitInlineEdit = async () => {
    const edited = editingDraft.trim();
    if (!edited || sending) return;
    setEditingMsgId(null);
    setEditingDraft('');
    await sendPromptContent(edited, false);
  };

  const handleSendCodeToIde = async (lang: string, code: string) => {
    const normalized = (lang || '').toLowerCase().trim();
    const fileMap: Record<string, string> = {
      html: 'index.html',
      css: 'styles.css',
      js: 'app.js',
      javascript: 'app.js',
      ts: 'app.ts',
      typescript: 'app.ts',
      tsx: 'App.tsx',
      jsx: 'App.jsx',
      svg: 'artwork.svg',
    };
    const filename = fileMap[normalized] || `snippet.${normalized || 'txt'}`;
    try {
      await api.writeSourceFile(project.id, filename, code);
      await onRefresh();
      setStudioHandoff({
        projectId: project.id,
        target: 'code',
        filePath: filename,
      });
      notify({ tone: 'success', title: `已导入 ${filename} 并跳转编程 IDE` });
      navigate({ page: 'studio', projectId: project.id, studio: 'code' });
    } catch (err) {
      notify({ tone: 'error', title: '导入编程 IDE 失败', description: (err as Error).message });
    }
  };

  const gridClass = [
    'ms-chat-grid',
    !showSidebar ? 'no-sidebar' : '',
    artifact ? 'has-artifact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={gridClass}>
      {/* Left Multi-Conversation & Branch Sidebar */}
      {showSidebar && (
        <>
          <div className="ms-chat-sidebar-scrim" aria-hidden="true" onClick={() => setShowSidebar(false)} />
          <aside className="ms-chat-sidebar" aria-label="对话线程列表">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <strong style={{ fontSize: '0.88rem' }}>对话线程 ({project.conversations.length})</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const c = await api.createConversation(project.id, `新对话 ${project.conversations.length + 1}`);
                    await onRefresh();
                    setActiveConvId(c.id);
                    if (window.innerWidth <= 960) setShowSidebar(false);
                  }}
                >
                  <Plus size={14} /> 新建
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="ms-studio-actions-mobile"
                  aria-label="关闭对话侧栏"
                  onClick={() => setShowSidebar(false)}
                >
                  <X size={16} />
                </Button>
              </div>
            </div>
          <input
            className="ms-input"
            style={{ minBlockSize: 34, fontSize: '0.82rem' }}
            value={msgFilter}
            onChange={(e) => setMsgFilter(e.target.value)}
            placeholder="筛选当前对话消息…"
            aria-label="筛选当前对话消息"
          />
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {sortedConversations.map((c) => {
              const isActive = c.id === activeConvId;
              const displayTitle = getConvTitle(c);
              return (
                <div key={c.id} className={`ms-nav-row ${isActive ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    className={`ms-nav-item ${isActive ? 'is-active' : ''}`}
                    style={{ minBlockSize: 36 }}
                    onClick={() => {
                      setActiveConvId(c.id);
                      if (window.innerWidth <= 960) setShowSidebar(false);
                    }}
                  >
                    {Boolean(c.pinned) && (
                      <Pin size={12} aria-hidden="true" style={{ color: 'var(--brand)', flexShrink: 0 }} />
                    )}
                    <span className="ms-nav-item-label">
                      {displayTitle}
                      {Boolean(c.archived) && '（已归档）'}
                    </span>
                  </button>
                  <RowActionMenu
                    ariaLabel={`更多对话操作：${displayTitle}`}
                    actions={[
                      {
                        id: 'rename',
                        label: '重命名线程',
                        icon: <Pencil size={14} />,
                        onSelect: () => {
                          setRenamingConv({ id: c.id, fallbackTitle: c.title });
                          setRenameDraft(displayTitle);
                        },
                      },
                      {
                        id: 'pin',
                        label: c.pinned ? '取消置顶' : '置顶对话',
                        icon: c.pinned ? <PinOff size={14} /> : <Pin size={14} />,
                        onSelect: () => void handleToggleConvFlag(c.id, 'pinned', !c.pinned),
                      },
                      {
                        id: 'archive',
                        label: c.archived ? '取消归档' : '归档对话',
                        icon: <Archive size={14} />,
                        onSelect: () => void handleToggleConvFlag(c.id, 'archived', !c.archived),
                      },
                      {
                        id: 'delete',
                        label: '删除对话',
                        icon: <Trash2 size={14} />,
                        danger: true,
                        dividerBefore: true,
                        onSelect: () => setPendingDeleteConv({ id: c.id, title: displayTitle }),
                      },
                    ]}
                  />
                </div>
              );
            })}
            {archivedConvCount > 0 && (
              <button
                type="button"
                className="ms-hint"
                style={{ fontSize: '0.75rem', padding: '6px 8px', textAlign: 'left', marginTop: 4 }}
                onClick={() => setShowArchivedConvs((v) => !v)}
              >
                {showArchivedConvs ? '隐藏已归档对话' : `查看已归档对话 (${archivedConvCount})`}
              </button>
            )}
          </div>
        </aside>
        </>
      )}

      {/* Center Message Thread + Composer */}
      <section
        className="ms-chat-main"
        aria-label="对话消息流"
        style={{ position: 'relative' }}
        onDragEnter={(e) => {
          if (!e.dataTransfer?.types?.includes('Files')) return;
          e.preventDefault();
          dragDepthRef.current += 1;
          if (!chatDragOver) {
            setChatDragOver(true);
            orbPlay('observe');
          }
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer?.types?.includes('Files')) return;
          e.preventDefault();
        }}
        onDragLeave={() => {
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setChatDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragDepthRef.current = 0;
          setChatDragOver(false);
          const dropped = Array.from(e.dataTransfer?.files || []);
          if (dropped.length) attachUploadedFiles(dropped, '拖拽素材');
        }}
      >
        {chatDragOver && (
          <div className="ms-chat-dropzone" aria-hidden="true">
            <div className="ms-chat-dropzone-card">
              <Paperclip size={24} style={{ color: 'var(--brand)' }} />
              <strong>松手即可上传并挂载为当前对话附件</strong>
              <span className="ms-hint">支持图片、音频与文档，自动归档至本项目资产库</span>
            </div>
          </div>
        )}
        <div className="ms-chat-header">
          <div className="ms-chat-header-left">
            <Button size="icon" variant="ghost" aria-label="切换对话侧栏" onClick={() => setShowSidebar((v) => !v)}>
              <PanelLeft size={16} />
            </Button>
            {convMessages.length > 0 && !sending && !runningTask && (
              <InlineOrbAvatar
                size={46}
                elevated
                scene="chat"
                waiting={false}
                initialAction="wink"
                openQuickChat
                label="对话实时 AI 形象"
              />
            )}
            <strong className="ms-chat-title">
              {getConvTitle(effectiveConversations.find((c) => c.id === activeConvId))}
            </strong>
            <span className="ms-studio-hide-xs"><Badge>{convMessages.length} 条消息</Badge></span>
          </div>
          <div className="ms-chat-header-right">
            <StudioModelPicker role="chat" project={project} onChanged={onRefresh} compact />
            {(hiddenStudioCount > 0 || showStudioEvents) && (
              <Button
                size="sm"
                variant={showStudioEvents ? 'secondary' : 'ghost'}
                onClick={() => setShowStudioEvents((v) => !v)}
                title="显示或隐藏来自图像暗房、编程 IDE 与工作流的调用记录"
              >
                <Eye size={13} /> {showStudioEvents ? '隐藏工坊记录' : `工坊记录 (${hiddenStudioCount})`}
              </Button>
            )}
            <select
              className="ms-select"
              style={{ width: 'auto', minBlockSize: 30, padding: '3px 8px', fontSize: '0.78rem' }}
              aria-label="切换小果冻专家角色"
              value={activePersona}
              onChange={async (e) => {
                const pid = e.target.value;
                setActivePersona(pid);
                const preset = PERSONA_PRESETS.find((x) => x.id === pid);
                if (preset) {
                  await api.updateRequirements(project.id, preset.prompt);
                  notify({ tone: 'success', title: `小果冻已切换为「${preset.label}」专家角色` });
                  await onRefresh();
                }
              }}
            >
              <option value="">默认小果冻助手</option>
              {PERSONA_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  角色：{p.label}
                </option>
              ))}
            </select>
            {userTurns.length >= 4 && (
              <div ref={outlineWrapRef} style={{ position: 'relative' }}>
                <Button
                  size="sm"
                  variant={outlineOpen ? 'secondary' : 'ghost'}
                  aria-expanded={outlineOpen}
                  aria-haspopup="true"
                  title="查看本对话所有提问大纲并快速跳转"
                  onClick={() => setOutlineOpen((v) => !v)}
                >
                  <List size={14} /> 大纲 ({userTurns.length})
                </Button>
                {outlineOpen && (
                  <div
                    role="dialog"
                    aria-label="对话大纲导航"
                    style={{
                      position: 'absolute',
                      insetBlockStart: 'calc(100% + 6px)',
                      insetInlineEnd: 0,
                      zIndex: 45,
                      width: 'min(320px, 84vw)',
                      maxHeight: 340,
                      overflowY: 'auto',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      boxShadow: 'var(--shadow-lg)',
                      padding: 8,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '4px 6px 6px',
                        borderBottom: '1px solid var(--border-hairline)',
                      }}
                    >
                      <strong style={{ fontSize: '0.8rem' }}>提问大纲（{userTurns.length} 轮）</strong>
                      <button
                        type="button"
                        aria-label="关闭对话大纲"
                        onClick={() => setOutlineOpen(false)}
                        style={{ color: 'var(--ink-muted)', display: 'inline-flex', padding: 2 }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    {userTurns.map((turn, idx) => {
                      const preview = turn.content.replace(/\s+/g, ' ').trim();
                      return (
                        <button
                          key={turn.id}
                          type="button"
                          onClick={() => scrollToMessage(turn.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                            width: '100%',
                            textAlign: 'left',
                            padding: '6px 8px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-subtle)',
                            color: 'var(--ink-primary)',
                            border: '1px solid transparent',
                            fontSize: '0.78rem',
                            lineHeight: 1.4,
                            cursor: 'pointer',
                          }}
                        >
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: 'var(--brand)',
                              flexShrink: 0,
                              minWidth: 22,
                            }}
                          >
                            #{idx + 1}
                          </span>
                          <span
                            style={{
                              flex: 1,
                              minWidth: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                            }}
                          >
                            {preview || '（空消息）'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setGalleryOpen(true)}
              title="查看本对话历史生成的代码与交互作品"
            >
              <Layers size={14} /> 作品集
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={convMessages.filter((m) => m.role === 'user' || m.role === 'assistant').length === 0}
              title="导出当前对话为 Markdown 文档"
              aria-label="导出 Markdown 对话记录"
              onClick={handleExportConversationMarkdown}
            >
              <Download size={14} /> 导出<span className="ms-studio-hide-xs"> Markdown</span>
            </Button>
          </div>
        </div>

        {chatModelUnconfigured && (
          <div role="status" className="ms-studio-notice">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <AlertTriangle size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} aria-hidden="true" />
              <span>
                <strong>对话模型未接入 API 密钥</strong> — 配置后即可体验多轮对话、代码生成与智能调度（未成功执行不扣积分）。
              </span>
            </span>
            <Button size="sm" variant="primary" onClick={openModelSettings}>
              <Settings size={13} /> {user?.role === 'admin' ? '前往模型中心配置' : '配置个人 API Key'}
            </Button>
          </div>
        )}

        <div ref={scrollRef} className="ms-chat-scroll" onScroll={handleChatScroll}>
          {convMessages.length === 0 && !sending && !runningTask ? (
            <div className="ms-chat-hero">
              <InlineOrbAvatar
                size={104}
                elevated
                initialAction="sparkle"
                clickAction="wink"
                openQuickChat
                waiting={sending || Boolean(runningTask)}
                label="果冻AI 对话形象"
              />
              <h2 className="ms-chat-hero-title">你好，今天想和小果冻一起创作什么？</h2>
              <p className="ms-chat-hero-sub">
                输入 <code>/</code> 呼出快捷指令，支持多轮上下文、思考过程折叠、右侧分屏实时预览网页作品，还能随时一键转去生图、写代码或配音。
              </p>
              <div className="ms-chat-starter-grid">
                {[
                  {
                    cmd: '/prd',
                    title: '梳理需求与行动清单',
                    desc: '把零散想法快速拆成清晰步骤、亮点和验收标准',
                    icon: <Sparkles size={17} />,
                    text: SLASH_PROMPTS[0].text,
                  },
                  {
                    cmd: '/polish',
                    title: '深度润色与改写文案',
                    desc: '保留核心意思，让表达更自然高级、更有感染力',
                    icon: <Wand2 size={17} />,
                    text: SLASH_PROMPTS[1].text,
                  },
                  {
                    cmd: '/code',
                    title: '生成可交互网页作品',
                    desc: '写出完整页面并在右侧直接分屏预览、一键同步去 IDE',
                    icon: <Code2 size={17} />,
                    text: '帮我设计并写出一个高级感极简个人作品集单页 HTML，包含果冻质感磨砂卡片、作品筛选与明暗双主题切换。',
                  },
                  {
                    cmd: '/storyboard',
                    title: '规划视觉海报与分镜',
                    desc: '输出 4 组连贯画面构图、光影氛围与生图描述词',
                    icon: <ImageIcon size={17} />,
                    text: SLASH_PROMPTS[3].text,
                  },
                ].map((card) => (
                  <button
                    key={card.cmd}
                    type="button"
                    className="ms-chat-starter-card"
                    onClick={() => {
                      setInput(card.text);
                      orbPlay('sparkle');
                      composerRef.current?.focus();
                    }}
                  >
                    <span className="ms-chat-starter-icon" aria-hidden="true">
                      {card.icon}
                    </span>
                    <span className="ms-chat-starter-body">
                      <strong>{card.title}</strong>
                      <span>{card.desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            convMessages.map((msg, msgIdx) => {
              const linkedTask = msg.taskId ? project.tasks.find((t) => t.id === msg.taskId) : null;
              const isLastInterruptedAssistant =
                !sending &&
                !runningTask &&
                msgIdx === convMessages.length - 1 &&
                msg.role === 'assistant' &&
                Boolean(linkedTask && ['stopped', 'failed', 'uncertain', 'interrupted'].includes(linkedTask.state));
              return (
                <div
                  key={msg.id}
                  ref={(el) => {
                    if (el) msgRowRefs.current.set(msg.id, el);
                    else msgRowRefs.current.delete(msg.id);
                  }}
                  className={`ms-msg-row ${msg.role === 'user' ? 'is-user' : ''}`}
                >
                  <div className="ms-msg-meta">
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      {msg.role !== 'user' && <JellyMascotMark size={18} mood="idle" />}
                      {msg.role === 'user' ? '你' : '小果冻'}
                    </strong>
                    <span>{formatRelativeTime(msg.createdAt)}</span>
                    <span className="ms-msg-actions">
                      <button
                        type="button"
                        aria-label="复制此条消息"
                        onClick={async () => {
                          const ok = await copyText(msg.content);
                          if (ok) {
                            setCopiedMsgId(msg.id);
                            orbPlay('affirm');
                            window.setTimeout(() => setCopiedMsgId((cur) => (cur === msg.id ? '' : cur)), 1600);
                          } else {
                            notify({ tone: 'warning', title: '复制失败，请手动选中消息文本复制' });
                          }
                        }}
                      >
                        {copiedMsgId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedMsgId === msg.id ? '已复制' : '复制'}
                      </button>
                      <button
                        type="button"
                        aria-label="引用此条消息到输入框"
                        onClick={() => {
                          const quote = msg.content.replace(/\s+/g, ' ').trim().slice(0, 140);
                          setInput((prev) => `> ${quote}${msg.content.length > 140 ? '…' : ''}\n\n${prev}`);
                          orbPlay('think');
                          composerRef.current?.focus();
                        }}
                      >
                        <Quote size={12} /> 引用
                      </button>
                      {msg.role === 'user' && (
                        <button
                          type="button"
                          aria-label="编辑并重发此条消息"
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setEditingDraft(msg.content);
                          }}
                        >
                          <Pencil size={12} /> 编辑
                        </button>
                      )}
                      {msg.role === 'assistant' && (
                        <button
                          type="button"
                          aria-label="导出此条回复为 Markdown"
                          onClick={() =>
                            downloadMarkdownFile(
                              `${project.title}-回复-${msg.id.slice(0, 6)}.md`,
                              `# ${project.title} · 小果冻回复\n\n${msg.content.trim()}\n`,
                              '已导出该条回复为 Markdown',
                            )
                          }
                        >
                          <Download size={12} /> 导出 MD
                        </button>
                      )}
                    </span>
                    {msg.role === 'user' && (
                      <button
                        type="button"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--brand)' }}
                        onClick={() => handleForkBranch(msg.content)}
                      >
                        <GitBranch size={12} /> 分叉对比
                      </button>
                    )}
                    {msg.role === 'assistant' && msg.content.trim().length > 12 && (
                      <button
                        type="button"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--brand)' }}
                        onClick={() => {
                          const plain = msg.content.replace(/```[\s\S]*?```/g, '').replace(/[#*_>`]/g, '').trim();
                          setStudioHandoff({ projectId: project.id, target: 'speech', prompt: plain.slice(0, 3000) });
                          navigate({ page: 'studio', projectId: project.id, studio: 'speech' });
                        }}
                      >
                        <Mic size={12} /> 转配音台
                      </button>
                    )}
                    {linkedTask && linkedTask.state === 'failed' && (
                      <button
                        type="button"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--danger)' }}
                        onClick={() => api.retryTask(project.id, linkedTask.id).then(onRefresh)}
                      >
                        <RefreshCw size={12} /> 重试
                      </button>
                    )}
                  </div>
                  <div className="ms-msg-bubble">
                    {msg.role === 'user' && editingMsgId === msg.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 'min(420px, 72vw)' }}>
                        <textarea
                          className="ms-textarea"
                          rows={3}
                          autoFocus
                          value={editingDraft}
                          onChange={(e) => setEditingDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                              e.preventDefault();
                              void handleSubmitInlineEdit();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingMsgId(null);
                              setEditingDraft('');
                            }
                          }}
                          aria-label="编辑用户消息"
                          style={{ minBlockSize: 72, fontSize: '0.88rem' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <span className="ms-hint" style={{ fontSize: '0.73rem' }}>
                            Ctrl+Enter 保存并重发 · Esc 取消
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEditingMsgId(null);
                                setEditingDraft('');
                              }}
                            >
                              取消
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={!editingDraft.trim() || sending}
                              onClick={() => void handleSubmitInlineEdit()}
                            >
                              <Send size={12} /> 保存并重发
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <MarkdownView
                        content={msg.content}
                        onOpenArtifact={(a) => setArtifact(a)}
                        onSendToCode={handleSendCodeToIde}
                      />
                    )}
                    {msg.assetIds?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
                        {msg.assetIds.map((aid) => {
                          const asset = project.assets.find((x) => x.id === aid);
                          if (!asset) return null;
                          return asset.mime.startsWith('image/') ? (
                            <div
                              key={aid}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                padding: 6,
                                borderRadius: 12,
                                border: '1px solid var(--border-hairline)',
                                background: 'var(--bg-subtle)',
                              }}
                            >
                              <img
                                src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(aid)}/thumb?w=360`}
                                alt={asset.name}
                                style={{ maxHeight: 168, borderRadius: 8, display: 'block' }}
                              />
                              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setStudioHandoff({ projectId: project.id, target: 'image', assetId: asset.id });
                                    navigate({ page: 'studio', projectId: project.id, studio: 'image' });
                                  }}
                                >
                                  <ImageIcon size={12} /> 暗房精修
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={async () => {
                                    try {
                                      await pinAssetToProjectCanvas(project.id, asset);
                                      notify({
                                        tone: 'success',
                                        title: '已贴入灵感白板',
                                        actionLabel: '前往白板',
                                        onAction: () => navigate({ page: 'studio', projectId: project.id, studio: 'canvas' }),
                                      });
                                    } catch (err) {
                                      notify({ tone: 'error', title: '贴入白板失败', description: (err as Error).message });
                                    }
                                  }}
                                >
                                  <LayoutDashboard size={12} /> 贴入白板
                                </Button>
                              </div>
                            </div>
                          ) : asset.mime.startsWith('audio/') ? (
                            <div
                              key={aid}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                padding: 10,
                                borderRadius: 12,
                                border: '1px solid var(--border-hairline)',
                                background: 'var(--bg-subtle)',
                                width: 'min(320px, 100%)',
                                minWidth: 0,
                                maxWidth: '100%',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  <Mic size={13} style={{ color: 'var(--brand)', flexShrink: 0 }} /> {asset.name}
                                </span>
                              </div>
                              <audio controls preload="none" src={asset.url} style={{ width: '100%', height: 32 }} />
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => playTrack({ id: asset.id, title: asset.name, src: asset.url })}
                                >
                                  <Play size={12} /> 全局播放
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => navigate({ page: 'studio', projectId: project.id, studio: 'speech' })}
                                >
                                  <Mic size={12} /> 去配音台
                                </Button>
                                <a className="ms-btn ms-btn-ghost ms-btn-sm" href={asset.url} download={asset.name}>
                                  <Download size={12} /> 下载
                                </a>
                              </div>
                            </div>
                          ) : (
                            <Badge key={aid}>{asset.name}</Badge>
                          );
                        })}
                      </div>
                    )}
                    {msg.role === 'assistant' &&
                      linkedTask?.speechTask?.audioUrl &&
                      !(msg.assetIds || []).some((aid) => project.assets.find((x) => x.id === aid)?.mime.startsWith('audio/')) && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: 10,
                            borderRadius: 12,
                            border: '1px solid var(--brand-border)',
                            background: 'var(--bg-subtle)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            maxWidth: 340,
                          }}
                        >
                          <audio controls preload="none" src={linkedTask.speechTask.audioUrl} style={{ width: '100%', height: 32 }} />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                playTrack({
                                  id: linkedTask.speechTask!.id || linkedTask.id,
                                  title: '小果冻语音回复',
                                  src: linkedTask.speechTask!.audioUrl!,
                                })
                              }
                            >
                              <Play size={12} /> 全局播放
                            </Button>
                            <a
                              className="ms-btn ms-btn-ghost ms-btn-sm"
                              href={linkedTask.speechTask.audioUrl}
                              download={`chat-speech-${(linkedTask.speechTask.id || linkedTask.id).slice(0, 8)}.mp3`}
                            >
                              <Download size={12} /> 下载
                            </a>
                          </div>
                        </div>
                      )}
                    {isLastInterruptedAssistant && (
                      <div
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: '1px dashed var(--border-default)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <span className="ms-hint" style={{ fontSize: '0.78rem' }}>
                          {linkedTask?.state === 'stopped' ? '生成已手动停止，已保留以上内容' : '生成曾意外中断，可接着当前内容继续'}
                        </span>
                        <Button size="sm" variant="primary" disabled={sending} onClick={handleContinueGeneration}>
                          <Play size={12} /> 继续生成
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {(sending || runningTask) && (
            <ChatLiveResponseCard
              runningTask={runningTask || null}
              mode={mode}
              elapsedSec={elapsedSec}
              onStop={() => {
                if (runningTask) api.stopTask(project.id, runningTask.id).then(onRefresh);
              }}
              onOpenModelSettings={openModelSettings}
              onOpenArtifact={(a) => setArtifact(a)}
            />
          )}

          {!sending && !runningTask && latestFailedTask && (
            <div className="ms-msg-row" role="alert">
              <div
                className="ms-msg-bubble"
                style={{
                  borderColor:
                    latestFailedTask.state === 'stopped'
                      ? 'color-mix(in srgb, var(--warning) 44%, transparent)'
                      : 'color-mix(in srgb, var(--danger) 42%, transparent)',
                  background: latestFailedTask.state === 'stopped' ? 'var(--warning-soft)' : 'var(--danger-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 700,
                      color: latestFailedTask.state === 'stopped' ? 'var(--warning)' : 'var(--danger)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <AlertTriangle size={15} />{' '}
                    {latestFailedTask.state === 'stopped'
                      ? '已停止生成（可从当前断点继续输出）'
                      : '本次回复未能完成（预占积分已自动退回）'}
                  </span>
                  <button
                    type="button"
                    aria-label="忽略此错误提示"
                    onClick={() => {
                      setDismissedTaskId(latestFailedTask.id);
                      setPreservedPartial(null);
                    }}
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X size={14} />
                  </button>
                </div>
                {preservedPartialForFailed && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <Badge tone="brand">已保留部分输出</Badge>
                      <button
                        type="button"
                        className="ms-btn ms-btn-ghost ms-btn-sm"
                        aria-label="复制已保留的部分输出"
                        onClick={async () => {
                          const ok = await copyText(preservedPartialForFailed);
                          if (ok) {
                            notify({ tone: 'info', title: '已复制已生成的部分内容' });
                          } else {
                            notify({ tone: 'warning', title: '复制失败，请手动选中内容复制' });
                          }
                        }}
                      >
                        <Copy size={12} /> 复制
                      </button>
                    </div>
                    <MarkdownView
                      content={preservedPartialForFailed}
                      onOpenArtifact={(a) => setArtifact(a)}
                      onSendToCode={handleSendCodeToIde}
                    />
                  </div>
                )}
                <div style={{ fontSize: '0.85rem', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
                  {latestFailedTask.message ||
                    (latestFailedTask.state === 'stopped'
                      ? '你已停止本次回复，点击「继续生成」可让小果冻接着输出剩余内容。'
                      : '模型服务暂时不可用或未填写 API 密钥。')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <Button size="sm" variant="primary" disabled={sending} onClick={handleContinueGeneration}>
                    <Play size={13} /> 继续生成
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      setDismissedTaskId(null);
                      await api.retryTask(project.id, latestFailedTask.id);
                      await Promise.all([onRefresh(), refreshTasks()]);
                    }}
                  >
                    <RefreshCw size={13} /> 重新尝试
                  </Button>
                  <Button size="sm" variant="ghost" onClick={openModelSettings}>
                    <Settings size={13} /> 检查模型接口配置
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {showJumpBottom && (
          <div style={{ position: 'relative', height: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
            <button
              type="button"
              className="ms-btn ms-btn-secondary ms-btn-sm"
              style={{
                position: 'absolute',
                bottom: 10,
                pointerEvents: 'auto',
                boxShadow: 'var(--shadow-sm)',
                borderRadius: 99,
              }}
              onClick={() => {
                stickToBottomRef.current = true;
                setShowJumpBottom(false);
                scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
              }}
            >
              回到最新消息 ↓
            </button>
          </div>
        )}

        {/* Floating Frosted Glass Composer */}
        <form className="ms-chat-composer" onSubmit={handleSend}>
          <div className="ms-chat-composer-shell">
            {showSlash && (
              <div className="ms-card" style={{ padding: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SLASH_PROMPTS.map((sp) => (
                  <Button key={sp.cmd} size="sm" variant="ghost" onClick={() => setInput(sp.text)}>
                    <code>{sp.cmd}</code> {sp.label}
                  </Button>
                ))}
              </div>
            )}

            {attachedIds.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {attachedIds.map((id) => {
                  const a = project.assets.find((x) => x.id === id);
                  return (
                    <Badge key={id} tone="brand">
                      {a?.name || id.slice(0, 6)}
                      <button type="button" aria-label="移除附件" onClick={() => setAttachedIds((prev) => prev.filter((x) => x !== id))}>
                        <X size={12} />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            )}

            {convMessages.length > 0 && (
              <div
                className="ms-chip-rail"
                role="group"
                aria-label="快捷提示词模板"
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <span className="ms-hint" style={{ fontSize: '0.73rem', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} style={{ color: 'var(--brand)' }} aria-hidden="true" /> 快捷模板：
                </span>
                {QUICK_PROMPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="ms-chip"
                    style={{ minBlockSize: 26, fontSize: '0.75rem', padding: '0 10px', flexShrink: 0 }}
                    title={`插入或追加「${tpl.label}」模板（不覆盖已有内容）`}
                    onClick={() => handleInsertQuickTemplate(tpl.text)}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              ref={composerRef}
              className="ms-chat-composer-input"
              rows={2}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (e.target.value.trim().length > 0) orbStartListening();
              }}
              onPaste={(e) => {
                const items = Array.from(e.clipboardData?.items || []);
                let pastedImages = items
                  .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
                  .map((it) => it.getAsFile())
                  .filter((f): f is File => Boolean(f));
                if (pastedImages.length === 0) {
                  pastedImages = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'));
                }
                if (pastedImages.length > 0) {
                  e.preventDefault();
                  void attachUploadedFiles(pastedImages, '剪贴板图片');
                }
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'ArrowUp' && !input) {
                  const lastUserMsg = [...convMessages].reverse().find((m) => m.role === 'user' && m.content.trim());
                  if (lastUserMsg) {
                    e.preventDefault();
                    setInput(lastUserMsg.content);
                  }
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="输入想法，支持直接粘贴截图或键入 / 选用模板…（Enter 发送，Shift+Enter 换行）"
              aria-label="输入对话内容"
            />
            <div className="ms-chat-composer-bar">
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, minWidth: 0, maxWidth: '100%' }}>
                <label className="ms-btn ms-btn-ghost ms-btn-sm" style={{ cursor: 'pointer' }}>
                  <Paperclip size={15} /> 附件
                  <input
                    type="file"
                    multiple
                    hidden
                    onChange={async (e) => {
                      const files = e.target.files ? Array.from(e.target.files) : [];
                      e.currentTarget.value = '';
                      if (!files.length) return;
                      await attachUploadedFiles(files, '上传附件');
                    }}
                  />
                </label>
                {project.assets.length > 0 && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAssetPickerOpen(true)}>
                    <FolderOpen size={14} /> 引用资产
                  </Button>
                )}
                <select
                  className="ms-select"
                  style={{ width: 'auto', minBlockSize: 32, padding: '4px 28px 4px 12px', fontSize: '0.82rem', borderRadius: 999 }}
                  aria-label="选择任务执行模式"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'auto' | 'chat' | 'code' | 'image')}
                >
                  <option value="auto">智能调度 (~3 积分)</option>
                  <option value="chat">纯对话 (~2 积分)</option>
                  <option value="code">网页编程 (~8 积分)</option>
                  <option value="image">生成图片 (~15 积分)</option>
                </select>
                <Button type="button" size="sm" variant="ghost" onClick={() => setCraftOpen(true)}>
                  <Wand2 size={14} /> 灵感增幅
                </Button>
                <span className="ms-hint ms-desktop-only" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem' }}>
                  {input.length} 字
                </span>
              </div>

              <Button type="submit" variant="primary" disabled={!input.trim() || sending} style={{ borderRadius: 999, paddingInline: 18 }}>
                <Send size={15} /> {sending ? '发送中…' : '发送'}
              </Button>
            </div>
          </div>
          <AiContentNotice />
        </form>

        <PromptCraftModal
          open={craftOpen}
          onOpenChange={setCraftOpen}
          initialPrompt={input}
          mode={mode}
          onApply={(crafted) => setInput(crafted)}
        />

        <Modal
          open={assetPickerOpen}
          onOpenChange={setAssetPickerOpen}
          title="引用本项目已有资产"
          description="勾选或点选项目内已有的图片、音频与文档，无需重复上传"
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
            {project.assets.map((a) => {
              const picked = attachedIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  className="ms-card ms-card-interactive"
                  style={{
                    padding: 8,
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    borderColor: picked ? 'var(--brand)' : undefined,
                    background: picked ? 'var(--brand-soft)' : undefined,
                  }}
                  onClick={() =>
                    setAttachedIds((prev) => (prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]))
                  }
                >
                  {a.mime.startsWith('image/') ? (
                    <img
                      src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(a.id)}/thumb?w=240`}
                      alt={a.name}
                      style={{ height: 84, width: '100%', objectFit: 'cover', borderRadius: 6 }}
                    />
                  ) : (
                    <div style={{ height: 84, display: 'grid', placeItems: 'center', background: 'var(--bg-subtle)', borderRadius: 6 }}>
                      <FolderOpen size={22} />
                    </div>
                  )}
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {picked ? '✓ ' : ''}
                    {a.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Modal>

        <Modal
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          title="对话历史互动作品集"
          description="自动汇总本会话中所有 HTML / SVG / 代码块，一键唤回右侧分屏预览"
        >
          {(() => {
            const collected: Array<{ title: string; language: string; code: string; at: string }> = [];
            for (const m of convMessages) {
              if (m.role !== 'assistant') continue;
              for (const match of m.content.matchAll(/```(\w+)\n([\s\S]*?)```/g)) {
                const lang = match[1].toLowerCase();
                if (['html', 'svg', 'css', 'js', 'javascript', 'tsx', 'ts'].includes(lang)) {
                  collected.push({
                    title: `${lang.toUpperCase()} 片段 #${collected.length + 1}`,
                    language: lang,
                    code: match[2].trim(),
                    at: m.createdAt,
                  });
                }
              }
            }
            if (!collected.length) {
              return (
                <div className="ms-hint" style={{ padding: '16px 0', textAlign: 'center' }}>
                  当前对话尚未产出 HTML / SVG / 代码作品。向小果冻发送网页或组件需求后，会自动收纳于此。
                </div>
              );
            }
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {collected.map((item, idx) => (
                  <div key={idx} className="ms-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Badge tone="brand">{item.language.toUpperCase()}</Badge>
                        <strong style={{ fontSize: '0.88rem' }}>{item.title}</strong>
                      </div>
                      <div className="ms-hint" style={{ fontSize: '0.74rem', marginTop: 3 }}>
                        {item.code.split('\n').length} 行 · {formatRelativeTime(item.at)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setArtifact({ id: `art-${idx}`, title: item.title, language: item.language, code: item.code });
                        setGalleryOpen(false);
                      }}
                    >
                      <UserCheck size={13} /> 打开预览
                    </Button>
                  </div>
                ))}
              </div>
            );
          })()}
        </Modal>
      </section>

      {/* Right Live Artifact Preview / Code Split Pane */}
      {artifact && (
        <aside className="ms-artifact-pane" aria-label="互动作品实时预览">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 14px', borderBottom: '1px solid var(--border-hairline)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <Sparkles size={15} style={{ color: 'var(--brand)', flexShrink: 0 }} /> {artifact.title}
              </strong>
              <Button size="icon" variant="ghost" aria-label="关闭预览作品面板" onClick={() => setArtifact(null)}>
                <X size={16} />
              </Button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button size="sm" variant={artifactTab === 'preview' ? 'primary' : 'ghost'} onClick={() => setArtifactTab('preview')}>
                实时渲染
              </Button>
              <Button size="sm" variant={artifactTab === 'code' ? 'primary' : 'ghost'} onClick={() => setArtifactTab('code')}>
                <Code2 size={14} /> 源码
              </Button>
              {artifactTab === 'preview' && (artifact.language === 'html' || artifact.language === 'svg') && (
                <div style={{ display: 'inline-flex', gap: 4, marginInlineStart: 'auto' }}>
                  <Button
                    size="sm"
                    variant={artifactViewport === 'desktop' ? 'secondary' : 'ghost'}
                    aria-label="桌面端视图"
                    onClick={() => setArtifactViewport('desktop')}
                  >
                    <Monitor size={13} /> 桌面
                  </Button>
                  <Button
                    size="sm"
                    variant={artifactViewport === 'mobile' ? 'secondary' : 'ghost'}
                    aria-label="手机端视图"
                    onClick={() => setArtifactViewport('mobile')}
                  >
                    <Smartphone size={13} /> 手机
                  </Button>
                </div>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  const ok = await copyText(artifact.code);
                  if (ok) {
                    orbPlay('affirm');
                    notify({ tone: 'success', title: '已复制作品代码' });
                  }
                }}
              >
                <Copy size={13} /> 复制
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleApplyArtifactToCode(false)}>
                写入项目
              </Button>
              <Button size="sm" variant="primary" onClick={() => handleApplyArtifactToCode(true)}>
                <Code2 size={13} /> 写入并去 IDE
              </Button>
            </div>
          </div>

          {artifactTab === 'preview' && (artifact.language === 'html' || artifact.language === 'svg') ? (
            <div className={`ms-artifact-stage ${artifactViewport === 'mobile' ? 'is-mobile' : ''}`}>
              <iframe
                title={artifact.title}
                sandbox="allow-scripts"
                className="ms-artifact-frame"
                srcDoc={
                  artifact.language === 'svg'
                    ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f5f7f5">${artifact.code}</body></html>`
                    : artifact.code
                }
              />
            </div>
          ) : (
            <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
              <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: '0.83rem', whiteSpace: 'pre-wrap' }}>
                {artifact.code}
              </pre>
            </div>
          )}
        </aside>
      )}

      <Modal
        open={Boolean(renamingConv)}
        onOpenChange={(v) => {
          if (!v) {
            setRenamingConv(null);
            setRenameDraft('');
          }
        }}
        title="重命名对话线程"
        description="自定义名称会立即显示在侧栏与顶部标题栏中，方便区分多个并行会话。"
      >
        <form onSubmit={handleSaveConvRename} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
          <input
            className="ms-input"
            autoFocus
            maxLength={60}
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            placeholder="输入新的线程名称…"
            aria-label="新的线程名称"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              {renamingConv && customConvTitles[renamingConv.id] && (
                <Button type="button" size="sm" variant="ghost" onClick={handleResetConvRename}>
                  恢复默认名称
                </Button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setRenamingConv(null);
                  setRenameDraft('');
                }}
              >
                取消
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={!renameDraft.trim()}>
                保存名称
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDeleteConv)}
        onOpenChange={(v) => {
          if (!v) setPendingDeleteConv(null);
        }}
        title="确认删除对话线程"
        description={`确定删除对话「${pendingDeleteConv?.title || ''}」及其聊天记录吗？删除后将无法恢复（项目资产文件不受影响）。`}
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!pendingDeleteConv) return;
          const delId = pendingDeleteConv.id;
          try {
            await api.deleteConversation(project.id, delId);
            setCustomConvTitles((prev) => {
              if (!prev[delId]) return prev;
              const next = { ...prev };
              delete next[delId];
              writeCustomConvTitles(project.id, next);
              return next;
            });
            setPendingDeleteConv(null);
            notify({ tone: 'success', title: '对话已删除' });
            await onRefresh();
            if (activeConvId === delId) {
              const fallback = effectiveConversations.find((c) => c.id !== delId && !c.archived);
              setActiveConvId(fallback?.id || project.id);
            }
          } catch (err) {
            notify({ tone: 'error', title: (err as Error).message });
          }
        }}
      />
    </div>
  );
}
