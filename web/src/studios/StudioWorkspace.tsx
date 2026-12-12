import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProjectShareDialog } from '../ui/ProjectShareDialog';
import {
  Code2,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Mic,
  MoreHorizontal,
  Share2,
  Workflow,
} from 'lucide-react';
import { clearDraftText, readDraftText, writeDraftText } from '../core/draftStore';
import { api } from '../core/api';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { playChime } from '../core/sound';
import { useSseStream } from '../core/sse';
import { useRouter } from '../core/router';
import { useActiveTasks, useBilling, useProjects, useToast } from '../core/store';
import type { ProjectDetail, StudioKind, TaskItem } from '../core/types';
import { Button, EmptyState, SegmentedTabs } from '../ui/Primitives';
import { CloverStarLoader } from '../ui/CloverStarLoader';
import { Modal } from '../ui/Modal';
import { orbAgentDone, orbAgentError, orbPlay, orbSay } from '../orb/orbBridge';
import {
  STUDIO_LABELS,
  StudioBackgroundRail,
  classifyTaskStudio,
  isTaskActive,
} from './StudioTaskMonitor';
import { ProjectAssetsStudio } from './files/ProjectAssetsStudio';

const loadChatStudio = () => import('./chat/ChatStudio').then((m) => ({ default: m.ChatStudio }));
const loadCodeStudio = () => import('./code/CodeStudio').then((m) => ({ default: m.CodeStudio }));
const loadImageStudio = () => import('./image/ImageStudio').then((m) => ({ default: m.ImageStudio }));
const loadSpeechStudio = () => import('./speech/SpeechStudio').then((m) => ({ default: m.SpeechStudio }));
const loadWorkflowStudio = () => import('./workflow/WorkflowStudio').then((m) => ({ default: m.WorkflowStudio }));
const loadCanvasStudio = () => import('./canvas/CanvasStudio').then((m) => ({ default: m.CanvasStudio }));

const STUDIO_PRELOADERS: Partial<Record<StudioKind, () => Promise<unknown>>> = {
  chat: loadChatStudio,
  code: loadCodeStudio,
  image: loadImageStudio,
  speech: loadSpeechStudio,
  workflow: loadWorkflowStudio,
  canvas: loadCanvasStudio,
};

const STUDIO_ORDER: StudioKind[] = ['chat', 'image', 'code', 'speech', 'workflow', 'canvas', 'files'];

const ChatStudio = lazyWithRetry(loadChatStudio, 'studio-chat');
const CodeStudio = lazyWithRetry(loadCodeStudio, 'studio-code');
const ImageStudio = lazyWithRetry(loadImageStudio, 'studio-image');
const SpeechStudio = lazyWithRetry(loadSpeechStudio, 'studio-speech');
const WorkflowStudio = lazyWithRetry(loadWorkflowStudio, 'studio-workflow');
const CanvasStudio = lazyWithRetry(loadCanvasStudio, 'studio-canvas');

export function StudioWorkspace({
  projectId,
  studio,
}: {
  projectId: string;
  studio: StudioKind;
}) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { projects } = useProjects();
  const { refreshTasks } = useActiveTasks();
  const { refreshBilling } = useBilling();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncSeq, setSyncSeq] = useState(0);
  const [readyTabs, setReadyTabs] = useState<Set<StudioKind>>(() => new Set());
  const [visitedStudios, setVisitedStudios] = useState<Set<StudioKind>>(() => new Set([studio]));
  const [reqOpen, setReqOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reqText, setReqText] = useState('');
  const [savingReq, setSavingReq] = useState(false);

  const prevTaskStatesRef = useRef<Map<string, string>>(new Map());
  const prevSpeechStatesRef = useRef<Map<string, string>>(new Map());
  const notifiedTerminalRef = useRef<Set<string>>(new Set());
  const reloadTimerRef = useRef<number | null>(null);
  const studioRef = useRef<StudioKind>(studio);
  studioRef.current = studio;

  // Track visited studios so switching tabs preserves all unsaved scripts, masks, code buffers & node graphs
  useEffect(() => {
    setVisitedStudios((prev) => {
      if (prev.has(studio)) return prev;
      const next = new Set(prev);
      next.add(studio);
      return next;
    });
  }, [studio]);

  // Clear arrival badge once user enters that studio tab
  useEffect(() => {
    setReadyTabs((prev) => {
      if (!prev.has(studio)) return prev;
      const next = new Set(prev);
      next.delete(studio);
      return next;
    });
  }, [studio]);

  const switchStudio = useCallback(
    (next: StudioKind) => {
      if (next === studioRef.current) return;
      orbPlay(
        next === 'image' || next === 'canvas'
          ? 'paint'
          : next === 'code'
            ? 'code'
            : next === 'speech'
              ? 'music'
              : next === 'files'
                ? 'upload'
                : 'magic',
      );
      navigate({ page: 'studio', projectId, studio: next });
    },
    [navigate, projectId],
  );

  // Alt+1 through Alt+7 direct studio tab switcher
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      let idx = -1;
      if (e.key >= '1' && e.key <= '7') {
        idx = Number(e.key) - 1;
      } else {
        const m = /^Digit([1-7])$/.exec(e.code);
        if (m) idx = Number(m[1]) - 1;
      }
      if (idx < 0 || idx >= STUDIO_ORDER.length) return;
      const target = STUDIO_ORDER[idx];
      if (!target) return;
      e.preventDefault();
      switchStudio(target);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [switchStudio]);

  const switcherProjects = useMemo(() => {
    const list = projects || [];
    if (!project) return list;
    if (list.some((p) => p.id === project.id)) return list;
    return [{ id: project.id, title: project.title }, ...list];
  }, [projects, project]);

  const handleTransitionFeedback = useCallback(
    (kind: StudioKind, state: string, message: string) => {
      if (state === 'done') {
        playChime('success');
        orbAgentDone();
        orbSay(`${STUDIO_LABELS[kind]}已完成`, { durationMs: 3000, action: 'success', speak: false });
        if (studioRef.current !== kind) {
          setReadyTabs((prev) => new Set(prev).add(kind));
          notify({
            tone: 'success',
            title: `${STUDIO_LABELS[kind]}任务已完成并同步`,
            description: message || '新产物已自动归档至项目工作区。',
            actionLabel: `前往${STUDIO_LABELS[kind]}`,
            onAction: () => navigate({ page: 'studio', projectId, studio: kind }),
          });
        }
      } else if (state === 'failed') {
        orbAgentError();
        if (studioRef.current !== kind) {
          notify({
            tone: 'error',
            title: `${STUDIO_LABELS[kind]}任务执行失败（预占积分已退回）`,
            description: message || '点击查看详细原因与重试。',
            actionLabel: '查看详情',
            onAction: () => navigate({ page: 'studio', projectId, studio: kind }),
          });
        }
      }
    },
    [navigate, notify, projectId],
  );

  const loadAbortRef = useRef<AbortController | null>(null);
  const loadSeqRef = useRef(0);

  const loadProject = useCallback(async () => {
    loadAbortRef.current?.abort();
    const ctrl = new AbortController();
    loadAbortRef.current = ctrl;
    const seq = ++loadSeqRef.current;
    try {
      const data = await api.getProject(projectId, undefined, ctrl.signal);
      if (seq !== loadSeqRef.current || ctrl.signal.aborted) return;
      setProject(data);
      const localReqDraft = readDraftText(`req:${projectId}`);
      setReqText(localReqDraft || data.requirements || '');
      setError('');
      setSyncSeq((s) => s + 1);

      // Track task & speech completion transitions reliably (deduplicated against live SSE transitions)
      const prevMap = prevTaskStatesRef.current;
      const initialized = prevMap.size > 0;
      for (const t of data.tasks || []) {
        const oldState = prevMap.get(t.id);
        const termKey = `task:${t.id}:${t.state}`;
        if (initialized && oldState && isTaskActive(oldState) && !isTaskActive(t.state) && !notifiedTerminalRef.current.has(termKey)) {
          notifiedTerminalRef.current.add(termKey);
          handleTransitionFeedback(classifyTaskStudio(t), t.state, t.message);
        }
        prevMap.set(t.id, t.state);
      }

      const prevSp = prevSpeechStatesRef.current;
      const spInit = prevSp.size > 0;
      for (const st of data.speechTasks || []) {
        const oldState = prevSp.get(st.id);
        const termKey = `speech:${st.id}:${st.state}`;
        if (spInit && oldState && isTaskActive(oldState) && !isTaskActive(st.state) && !notifiedTerminalRef.current.has(termKey)) {
          notifiedTerminalRef.current.add(termKey);
          handleTransitionFeedback('speech', st.state, st.message);
        }
        prevSp.set(st.id, st.state);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || seq !== loadSeqRef.current) return;
      setError((err as Error).message || '无法加载项目');
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [projectId, handleTransitionFeedback]);

  const scheduleProjectReload = useCallback(
    (delayMs = 180, refreshGlobal = false) => {
      if (reloadTimerRef.current) window.clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = window.setTimeout(() => {
        loadProject();
        if (refreshGlobal) {
          refreshTasks();
          refreshBilling();
        }
      }, delayMs);
    },
    [loadProject, refreshTasks, refreshBilling],
  );

  useEffect(() => {
    prevTaskStatesRef.current = new Map();
    prevSpeechStatesRef.current = new Map();
    notifiedTerminalRef.current = new Set();
    setVisitedStudios(new Set([studioRef.current]));
    setReadyTabs(new Set());
    setLoading(true);
    loadProject();
    const cancelScheduledReload = () => {
      if (reloadTimerRef.current) window.clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = null;
    };
    window.addEventListener('beforeunload', cancelScheduledReload);
    window.addEventListener('pagehide', cancelScheduledReload);
    return () => {
      window.removeEventListener('beforeunload', cancelScheduledReload);
      window.removeEventListener('pagehide', cancelScheduledReload);
      loadAbortRef.current?.abort();
      cancelScheduledReload();
    };
  }, [loadProject]);

  // Live project SSE subscription:
  // 1) Patch `project.tasks` immediately in 0ms for instant streaming tokens, step timelines & ComfyUI node progress!
  // 2) Update `prevTaskStatesRef` immediately so fast 2-6s tasks always fire completion feedback!
  // 3) Coalesce `loadProject()` cleanly (store.tsx already handles global `/api/events/user` task/billing refreshes — zero refetch storm!)
  useSseStream(
    projectId ? `/api/projects/${encodeURIComponent(projectId)}/events` : null,
    (ev) => {
    if (ev.kind === 'task' && ev.task && typeof ev.task === 'object') {
      const incoming = ev.task as TaskItem;
      const prevState = prevTaskStatesRef.current.get(incoming.id);
      const transitioned = Boolean(prevState && prevState !== incoming.state);
      const finished = !isTaskActive(incoming.state);

      if (prevState && isTaskActive(prevState) && finished) {
        const termKey = `task:${incoming.id}:${incoming.state}`;
        if (!notifiedTerminalRef.current.has(termKey)) {
          notifiedTerminalRef.current.add(termKey);
          handleTransitionFeedback(classifyTaskStudio(incoming), incoming.state, incoming.message);
        }
      }
      prevTaskStatesRef.current.set(incoming.id, incoming.state);

      setProject((curr) => {
        if (!curr) return curr;
        const idx = curr.tasks.findIndex((t) => t.id === incoming.id);
        const nextTasks =
          idx >= 0
            ? curr.tasks.map((t, i) => (i === idx ? incoming : t))
            : [...curr.tasks, incoming];
        return { ...curr, tasks: nextTasks };
      });

      if (finished || (incoming.assetIds && incoming.assetIds.length > 0)) {
        scheduleProjectReload(finished ? 180 : 360, false);
      } else if (transitioned) {
        scheduleProjectReload(420, false);
      }
      return;
    }
    if (ev.kind === 'snapshot') {
      scheduleProjectReload(320, false);
    }
  },
    () => scheduleProjectReload(120, true),
  );

  // Compute live per-studio active task counts & cross-tab background rail
  const studioActiveCounts = useMemo(() => {
    const counts: Record<StudioKind, number> = {
      chat: 0,
      image: 0,
      code: 0,
      speech: 0,
      workflow: 0,
      canvas: 0,
      files: 0,
    };
    if (!project) return counts;
    for (const t of project.tasks || []) {
      if (isTaskActive(t.state)) {
        counts[classifyTaskStudio(t)] += 1;
      }
    }
    for (const st of project.speechTasks || []) {
      if (isTaskActive(st.state)) {
        counts.speech += 1;
      }
    }
    return counts;
  }, [project]);

  const backgroundTasks = useMemo(() => {
    if (!project) return [];
    const list: Array<{ id: string; studio: StudioKind; message: string; createdAt?: string; isSpeech?: boolean }> = [];
    for (const t of project.tasks || []) {
      if (!isTaskActive(t.state)) continue;
      const target = classifyTaskStudio(t);
      if (target !== studio) {
        list.push({ id: t.id, studio: target, message: t.message, createdAt: t.createdAt });
      }
    }
    if (studio !== 'speech') {
      for (const st of project.speechTasks || []) {
        if (isTaskActive(st.state)) {
          list.push({ id: st.id, studio: 'speech', message: st.message, createdAt: st.createdAt, isSpeech: true });
        }
      }
    }
    return list;
  }, [project, studio]);

  if (loading && !project) {
    return (
      <div className="ms-page" style={{ minHeight: '60dvh', display: 'grid', placeItems: 'center' }}>
        <CloverStarLoader size="lg" scene="studio" label="正在载入创作工坊…" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="ms-page">
        <EmptyState
          title="暂时无法打开此项目"
          description={error || '项目可能已被移动或你没有访问权限。'}
          action={
            <Button variant="primary" onClick={() => navigate({ page: 'projects' })}>
              返回项目库
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="ms-studio-root">
      <h1 className="visually-hidden">
        {project.title} · {STUDIO_LABELS[studio]}
      </h1>
      {/* Unified Studio Switcher with Stable Anchor (never shifts horizontally across tabs) */}
      <div className="ms-studio-bar">
        <div className="ms-studio-bar-lead" style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {switcherProjects.length > 0 && (
            <select
              className="ms-select ms-studio-hide-xs"
              aria-label="快速切换项目"
              title="快速切换到其他项目（保持当前工坊）"
              value={project.id}
              onChange={(e) => {
                const nextId = e.target.value;
                if (nextId && nextId !== project.id) {
                  navigate({ page: 'studio', projectId: nextId, studio });
                }
              }}
              style={{
                width: 'auto',
                maxWidth: 168,
                minBlockSize: 32,
                padding: '3px 26px 3px 10px',
                fontSize: '0.8rem',
                fontWeight: 600,
                background: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                flexShrink: 0,
              }}
            >
              {switcherProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          <SegmentedTabs
            ariaLabel="切换项目创作工坊（Alt+1 至 Alt+7）"
            value={studio}
            onChange={(next) => switchStudio(next)}
          onPreload={(kind) => {
            STUDIO_PRELOADERS[kind]?.().catch(() => {});
          }}
          options={[
            {
              value: 'chat',
              label: '对话',
              icon: <MessageSquare size={14} />,
              live: studioActiveCounts.chat > 0,
              count: studioActiveCounts.chat > 0 ? studioActiveCounts.chat : undefined,
              dot: readyTabs.has('chat'),
            },
            {
              value: 'image',
              label: '图像暗房',
              icon: <ImageIcon size={14} />,
              live: studioActiveCounts.image > 0,
              count: studioActiveCounts.image > 0 ? studioActiveCounts.image : undefined,
              dot: readyTabs.has('image'),
            },
            {
              value: 'code',
              label: '编程 IDE',
              icon: <Code2 size={14} />,
              live: studioActiveCounts.code > 0,
              count: studioActiveCounts.code > 0 ? studioActiveCounts.code : undefined,
              dot: readyTabs.has('code'),
            },
            {
              value: 'speech',
              label: '配音台',
              icon: <Mic size={14} />,
              live: studioActiveCounts.speech > 0,
              count: studioActiveCounts.speech > 0 ? studioActiveCounts.speech : undefined,
              dot: readyTabs.has('speech'),
            },
            {
              value: 'workflow',
              label: '工作流',
              icon: <Workflow size={14} />,
              live: studioActiveCounts.workflow > 0,
              count: studioActiveCounts.workflow > 0 ? studioActiveCounts.workflow : undefined,
              dot: readyTabs.has('workflow'),
            },
            {
              value: 'canvas',
              label: '灵感白板',
              icon: <LayoutDashboard size={14} />,
              dot: readyTabs.has('canvas'),
            },
            {
              value: 'files',
              label: '项目资产',
              count: project.assets.length,
              icon: <FolderOpen size={14} />,
            },
          ]}
        />
        </div>

        <div className="ms-studio-actions-desktop">
          <Button size="sm" variant="secondary" onClick={() => setReqOpen(true)}>
            <FileText size={14} /> 项目固定要求
          </Button>
          <a
            className="ms-btn ms-btn-secondary ms-btn-sm"
            href={`/api/projects/${encodeURIComponent(project.id)}/download`}
          >
            <Download size={14} /> 导出 ZIP
          </a>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={14} /> 分享
          </Button>
        </div>
        <Button
          size="icon"
          variant="secondary"
          className="ms-studio-actions-mobile"
          aria-label="项目操作与导出"
          onClick={() => setMoreOpen(true)}
        >
          <MoreHorizontal size={16} />
        </Button>
      </div>

      {/* Slim Cross-Tab Background Task Visibility Rail */}
      {backgroundTasks.length > 0 && (
        <StudioBackgroundRail
          tasks={backgroundTasks}
          onJump={(target) => navigate({ page: 'studio', projectId: project.id, studio: target })}
          onStop={async (taskId, isSpeech) => {
            try {
              if (isSpeech) await api.stopSpeech(project.id, taskId);
              else await api.stopTask(project.id, taskId);
              notify({ tone: 'info', title: '已发送停止指令' });
              await Promise.all([loadProject(), refreshTasks()]);
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
        />
      )}

      {/* Keep-Alive Studio Panes (visited studios stay mounted so tab switches never wipe drafts, masks, scripts or node graphs) */}
      <div className="ms-studio-body">
        <Suspense
          fallback={
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-muted)' }}>
              正在启动专业工坊引擎…
            </div>
          }
        >
          {visitedStudios.has('chat') && (
            <div className="ms-studio-pane" hidden={studio !== 'chat'}>
              <ChatStudio key={project.id} project={project} onRefresh={loadProject} active={studio === 'chat'} />
            </div>
          )}
          {visitedStudios.has('code') && (
            <div className="ms-studio-pane" hidden={studio !== 'code'}>
              <CodeStudio key={project.id} project={project} onRefresh={loadProject} syncSeq={syncSeq} active={studio === 'code'} />
            </div>
          )}
          {visitedStudios.has('image') && (
            <div className="ms-studio-pane" hidden={studio !== 'image'}>
              <ImageStudio key={project.id} project={project} onRefresh={loadProject} syncSeq={syncSeq} active={studio === 'image'} />
            </div>
          )}
          {visitedStudios.has('speech') && (
            <div className="ms-studio-pane" hidden={studio !== 'speech'}>
              <SpeechStudio key={project.id} project={project} onRefresh={loadProject} syncSeq={syncSeq} active={studio === 'speech'} />
            </div>
          )}
          {visitedStudios.has('workflow') && (
            <div className="ms-studio-pane" hidden={studio !== 'workflow'}>
              <WorkflowStudio key={project.id} project={project} onRefresh={loadProject} syncSeq={syncSeq} active={studio === 'workflow'} />
            </div>
          )}
          {visitedStudios.has('canvas') && (
            <div className="ms-studio-pane" hidden={studio !== 'canvas'}>
              <CanvasStudio key={project.id} project={project} onRefresh={loadProject} syncSeq={syncSeq} active={studio === 'canvas'} />
            </div>
          )}
          {visitedStudios.has('files') && (
            <div className="ms-studio-pane" hidden={studio !== 'files'}>
              <ProjectAssetsStudio key={project.id} project={project} onRefresh={loadProject} />
            </div>
          )}
        </Suspense>
      </div>

      {/* Project Fixed Requirements Modal */}
      <Modal
        open={reqOpen}
        onOpenChange={setReqOpen}
        title="项目固定要求与创作规范"
        description="每次对话、编程或生图都会自动附带此处的品牌规范、术语约束与交付要求"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <textarea
            className="ms-textarea"
            style={{ minBlockSize: 180 }}
            maxLength={6000}
            value={reqText}
            onChange={(e) => {
              setReqText(e.target.value);
              writeDraftText(`req:${project.id}`, e.target.value);
            }}
            placeholder="例如：统一使用东方瓷釉视觉语言；所有中文文案简短克制；代码保持 TypeScript 严格模式…"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="ms-hint">{reqText.length} / 6000 字</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" onClick={() => setReqOpen(false)}>取消</Button>
              <Button
                variant="primary"
                disabled={savingReq}
                onClick={async () => {
                  setSavingReq(true);
                  try {
                    await api.updateRequirements(project.id, reqText);
                    clearDraftText(`req:${project.id}`);
                    orbPlay('affirm');
                    notify({ tone: 'success', title: '项目固定要求已保存' });
                    setReqOpen(false);
                    loadProject();
                  } catch (err) {
                    notify({ tone: 'error', title: (err as Error).message });
                  } finally {
                    setSavingReq(false);
                  }
                }}
              >
                {savingReq ? '保存中…' : '保存要求'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Mobile Project Quick Actions Sheet */}
      <Modal
        open={moreOpen}
        onOpenChange={setMoreOpen}
        title="项目设置与交付"
        description={project.title}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {switcherProjects.length > 1 && (
            <div className="ms-field">
              <label className="ms-label" htmlFor="studio-mobile-proj-switch">快速切换项目</label>
              <select
                id="studio-mobile-proj-switch"
                className="ms-select"
                value={project.id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  if (nextId && nextId !== project.id) {
                    setMoreOpen(false);
                    navigate({ page: 'studio', projectId: nextId, studio });
                  }
                }}
              >
                {switcherProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              setMoreOpen(false);
              setReqOpen(true);
            }}
          >
            <FileText size={15} /> 项目固定要求与创作规范
          </Button>
          <a
            className="ms-btn ms-btn-secondary"
            href={`/api/projects/${encodeURIComponent(project.id)}/download`}
            onClick={() => setMoreOpen(false)}
          >
            <Download size={15} /> 导出项目 ZIP 交付包
          </a>
          <Button
            variant="primary"
            onClick={() => { setMoreOpen(false); setShareOpen(true); }}
          >
            <Share2 size={15} /> 选择作品并分享
          </Button>
        </div>
      </Modal>
      <ProjectShareDialog project={shareOpen ? project : null} onClose={() => setShareOpen(false)} />
    </div>
  );
}
