import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTabMotion } from '../core/motion';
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
  RefreshCw,
  Share2,
  Workflow,
} from 'lucide-react';
import { clearDraftText, readDraftText, writeDraftText } from '../core/draftStore';
import { api, invalidateApiCache } from '../core/api';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { useSseStatus, useSseStream } from '../core/sse';
import { useRouter } from '../core/router';
import { useActiveTasks, useBilling, useProjects, useToast } from '../core/store';
import type { ProjectDetail, StudioKind, TaskItem } from '../core/types';
import { Button, EmptyState } from '../ui/Primitives';
import { CloverStarLoader } from '../ui/CloverStarLoader';
import { Modal } from '../ui/Modal';
import { orbAgentDone, orbAgentError, orbPlay, orbSay } from '../orb/orbBridge';
import {
  STUDIO_LABELS,
  StudioBackgroundRail,
  classifyTaskStudio,
  isTaskActive,
  isTaskFailedState,
  taskProgressPercent,
  taskStatusLabel,
} from './StudioTaskMonitor';
import { ProjectAssetsStudio } from './files/ProjectAssetsStudio';
import { studioPath } from './studioHandoff';
import { StudioRefinementBar } from './StudioRefinementBar';
import './studioWorkspace.css';
import './studioMotion.css';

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
const STUDIO_ICONS = { chat: MessageSquare, image: ImageIcon, code: Code2, speech: Mic, workflow: Workflow, canvas: LayoutDashboard, files: FolderOpen };
const SHORT_LABELS = { chat: '对话', image: '图像', code: '编程', speech: '配音', workflow: '工作流', canvas: '白板', files: '资产' };

const ChatStudio = lazyWithRetry(loadChatStudio, 'studio-chat');
const CodeStudio = lazyWithRetry(loadCodeStudio, 'studio-code');
const ImageStudio = lazyWithRetry(loadImageStudio, 'studio-image');
const SpeechStudio = lazyWithRetry(loadSpeechStudio, 'studio-speech');
const WorkflowStudio = lazyWithRetry(loadWorkflowStudio, 'studio-workflow');
const CanvasStudio = lazyWithRetry(loadCanvasStudio, 'studio-canvas');
const STUDIO_PANELS = {
  chat: ChatStudio,
  image: ImageStudio,
  code: CodeStudio,
  speech: SpeechStudio,
  workflow: WorkflowStudio,
  canvas: CanvasStudio,
  files: ProjectAssetsStudio,
};

interface StudioWorkspaceProps {
  projectId: string;
  studio: StudioKind;
}

export function StudioWorkspace(props: StudioWorkspaceProps) {
  return <ProjectStudios key={props.projectId} {...props} />;
}

function ProjectStudios({ projectId, studio }: StudioWorkspaceProps) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { projects } = useProjects();
  const { refreshTasks } = useActiveTasks();
  const { refreshBilling } = useBilling();
  const connection = useSseStatus();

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
  const eventsDuringLoad = useRef(new Map<string, TaskItem>());
  const latestSequences = useRef(new Map<string, number>());
  const reloadTimerRef = useRef<number | null>(null);
  const refreshGlobalRef = useRef(false);
  const studioTabs = useTabMotion(project ? studio : '');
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
      navigate(studioPath(projectId, next));
    },
    [navigate, projectId],
  );

  // Alt+1 through Alt+7 direct studio tab switcher
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('[role="dialog"]')) return;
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
        orbAgentDone();
        orbSay(`${STUDIO_LABELS[kind]}已完成`, { durationMs: 3000, action: 'success', speak: false });
        if (studioRef.current !== kind) {
          setReadyTabs((prev) => new Set(prev).add(kind));
          notify({
            tone: 'success',
            title: `${STUDIO_LABELS[kind]}任务已完成`,
            description: message || '新产物已自动归档至项目工作区。',
            actionLabel: `前往${STUDIO_LABELS[kind]}`,
            onAction: () => navigate(studioPath(projectId, kind)),
          });
        }
      } else if (isTaskFailedState(state) && state !== 'stopped') {
        orbAgentError();
        if (studioRef.current !== kind) {
          notify({
            tone: 'error',
            title: `${STUDIO_LABELS[kind]}任务${taskStatusLabel({ state })}`,
            description: message || '请核对任务记录与积分明细。',
            actionLabel: '查看详情',
            onAction: () => navigate(studioPath(projectId, kind)),
          });
        }
      }
    },
    [navigate, notify, projectId],
  );

  const loadAbortRef = useRef<AbortController | null>(null);

  const loadProject = useCallback(async () => {
    loadAbortRef.current?.abort();
    const ctrl = new AbortController();
    loadAbortRef.current = ctrl;
    eventsDuringLoad.current.clear();
    try {
      const data = await api.getProject(projectId, undefined, ctrl.signal);
      if (ctrl.signal.aborted) return;
      // The snapshot can be older than events received while its request was in flight.
      const patches = eventsDuringLoad.current;
      if (patches.size) {
        const tasks = new Map(data.tasks.map((task) => [task.id, task]));
        for (const task of patches.values()) {
          const snapshot = tasks.get(task.id);
          if (!snapshot || snapshot.updatedAt <= task.updatedAt) tasks.set(task.id, task);
        }
        data.tasks = [...tasks.values()];
      }
      setProject(data);
      setError('');
      setSyncSeq((s) => s + 1);

      // Track task & speech completion transitions reliably (deduplicated against live SSE transitions)
      const prevMap = prevTaskStatesRef.current;
      for (const t of data.tasks || []) {
        if (isTaskActive(prevMap.get(t.id)) && !isTaskActive(t.state)) {
          handleTransitionFeedback(classifyTaskStudio(t), t.state, t.message);
        }
        prevMap.set(t.id, t.state);
      }

      const prevSp = prevSpeechStatesRef.current;
      let speechFinished = false;
      for (const st of data.speechTasks || []) {
        if (isTaskActive(prevSp.get(st.id)) && !isTaskActive(st.state)) {
          speechFinished = true;
          handleTransitionFeedback('speech', st.state, st.message);
        }
        prevSp.set(st.id, st.state);
      }
      if (speechFinished) {
        invalidateApiCache('/api/billing');
        void refreshBilling();
      }
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setError((err as Error).message || '无法加载项目');
    } finally {
      if (!ctrl.signal.aborted) {
        loadAbortRef.current = null;
        eventsDuringLoad.current.clear();
        setLoading(false);
      }
    }
  }, [projectId, handleTransitionFeedback, refreshBilling]);

  const scheduleProjectReload = useCallback(
    (delayMs = 180, refreshGlobal = false) => {
      refreshGlobalRef.current ||= refreshGlobal;
      if (reloadTimerRef.current !== null) return;
      reloadTimerRef.current = window.setTimeout(() => {
        reloadTimerRef.current = null;
        loadProject();
        if (refreshGlobalRef.current) {
          refreshGlobalRef.current = false;
          invalidateApiCache('/api/billing');
          refreshTasks();
          refreshBilling();
        }
      }, delayMs);
    },
    [loadProject, refreshTasks, refreshBilling],
  );

  useEffect(() => {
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

  useEffect(() => {
    if (!error && connection === 'connected') return;
    const recover = () => {
      if (document.hidden || !navigator.onLine || loadAbortRef.current) return;
      scheduleProjectReload(120, true);
    };
    window.addEventListener('online', recover);
    document.addEventListener('visibilitychange', recover);
    const timer = window.setInterval(recover, 12_000);
    return () => {
      window.removeEventListener('online', recover);
      document.removeEventListener('visibilitychange', recover);
      window.clearInterval(timer);
    };
  }, [connection, error, scheduleProjectReload]);

  useSseStream(
    projectId ? `/api/projects/${encodeURIComponent(projectId)}/events` : null,
    (ev) => {
      if (ev.projectId && ev.projectId !== projectId) return;
      if (ev.kind === 'snapshot' || (ev.kind === 'task' && !ev.task)) {
        scheduleProjectReload(320);
        return;
      }
      if (ev.kind !== 'task' || !ev.task || typeof ev.task !== 'object') return;
      const incoming = ev.task as TaskItem;
      if (!incoming.id || !incoming.state || (incoming.projectId && incoming.projectId !== projectId)) return;
      if (typeof ev.seq === 'number') {
        if (ev.seq <= (latestSequences.current.get(incoming.id) ?? -1)) return;
        latestSequences.current.set(incoming.id, ev.seq);
      }
      if (loadAbortRef.current) eventsDuringLoad.current.set(incoming.id, incoming);
      const prevState = prevTaskStatesRef.current.get(incoming.id);
      const transitioned = Boolean(prevState && prevState !== incoming.state);
      const finished = !isTaskActive(incoming.state);

      if (isTaskActive(prevState) && finished) {
        handleTransitionFeedback(classifyTaskStudio(incoming), incoming.state, incoming.message);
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
    const list: React.ComponentProps<typeof StudioBackgroundRail>['tasks'] = [];
    for (const t of project.tasks || []) {
      if (!isTaskActive(t.state)) continue;
      const target = classifyTaskStudio(t);
      if (target !== studio) {
        const pct = taskProgressPercent(t.progress);
        const message = t.progress?.label || t.message || taskStatusLabel(t);
        list.push({
          id: t.id, studio: target, createdAt: t.createdAt, stopping: t.stopping,
          message: pct === undefined ? message : `${pct}% · ${message}`,
        });
      }
    }
    if (studio !== 'speech') {
      for (const st of project.speechTasks || []) {
        if (isTaskActive(st.state)) {
          list.push({ id: st.id, studio: 'speech', message: st.message || taskStatusLabel(st), createdAt: st.createdAt, isSpeech: true, stopping: st.phase === 'stopping' });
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

  if (!project) {
    return (
      <div className="ms-page">
        <EmptyState
          title="暂时无法打开此项目"
          description={error || '项目可能已被移动或你没有访问权限。'}
          action={
            <div className="ms-studio-task-actions">
              <Button onClick={() => navigate({ page: 'projects' })}>返回项目库</Button>
              <Button variant="primary" onClick={loadProject}><RefreshCw size={14} /> 重新加载</Button>
            </div>
          }
        />
      </div>
    );
  }

  function openRequirements() {
    setMoreOpen(false);
    setReqText(readDraftText(`req:${projectId}`) || project?.requirements || '');
    setReqOpen(true);
  }

  return (
    <div className="ms-studio-root" data-studio={studio}>
      <h1 className="visually-hidden">
        {project.title} · {STUDIO_LABELS[studio]}
      </h1>
      <div className="ms-studio-bar">
        <div className="ms-studio-bar-lead">
          {switcherProjects.length > 0 && (
            <select
              className="ms-select ms-studio-project-select"
              aria-label="快速切换项目"
              title="快速切换到其他项目（保持当前工坊）"
              value={project.id}
              onChange={(e) => {
                const nextId = e.target.value;
                if (nextId && nextId !== project.id) {
                  navigate(studioPath(nextId, studio));
                }
              }}
            >
              {switcherProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          <div ref={studioTabs} className="ms-studio-switcher" role="tablist" aria-label="切换项目创作工坊">
            {STUDIO_ORDER.map((kind, index) => {
              const Icon = STUDIO_ICONS[kind];
              const count = studioActiveCounts[kind];
              const preload = () => STUDIO_PRELOADERS[kind]?.().catch(() => {});
              return (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  id={`studio-tab-${kind}`}
                  title={`${STUDIO_LABELS[kind]} · Alt+${index + 1}`}
                  aria-keyshortcuts={`Alt+${index + 1}`}
                  aria-label={STUDIO_LABELS[kind]}
                  aria-selected={studio === kind}
                  aria-controls={visitedStudios.has(kind) ? `studio-panel-${kind}` : undefined}
                  tabIndex={studio === kind ? 0 : -1}
                  onMouseEnter={preload}
                  onFocus={preload}
                  onClick={() => switchStudio(kind)}
                  onKeyDown={(e) => {
                    const length = STUDIO_ORDER.length;
                    const keys: Record<string, number> = { Home: 0, End: length - 1, ArrowLeft: (index + length - 1) % length, ArrowRight: (index + 1) % length };
                    const next = STUDIO_ORDER[keys[e.key]];
                    if (!next) return;
                    e.preventDefault();
                    document.getElementById(`studio-tab-${next}`)?.focus();
                    switchStudio(next);
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="ms-studio-label">{STUDIO_LABELS[kind]}</span>
                  <span className="ms-studio-short">{SHORT_LABELS[kind]}</span>
                  {count > 0 ? <span className="ms-studio-count" title={`${count} 项运行中`}>{count}</span>
                    : readyTabs.has(kind) && <span className="ms-tab-ready-dot" title="有新结果" />}
                  {kind === 'files' && <span className="ms-studio-asset-count">{project.assets.length}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="ms-studio-actions-desktop">
          <Button size="sm" variant="secondary" onClick={openRequirements}>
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
          title="项目操作与导出"
          onClick={() => setMoreOpen(true)}
        >
          <MoreHorizontal size={16} />
          <span className="ms-studio-short">更多</span>
        </Button>
      </div>

      <StudioRefinementBar project={project} />
      {error && (
        <div className="ms-studio-reconnect" role="status">
          <span>{connection === 'offline' ? '已离线，联网后同步任务。' : `项目同步失败，正在重试。${error}`}</span>
          <Button size="sm" onClick={loadProject}><RefreshCw size={14} /> 刷新</Button>
        </div>
      )}
      {backgroundTasks.length > 0 && (
        <StudioBackgroundRail
          tasks={backgroundTasks}
          onJump={switchStudio}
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

      <div className="ms-studio-body">
        {STUDIO_ORDER.map((kind) => {
          const active = studio === kind;
          if (!active && !visitedStudios.has(kind)) return null;
          const Panel = STUDIO_PANELS[kind];
          return (
            <div key={kind} id={`studio-panel-${kind}`} role="tabpanel" aria-labelledby={`studio-tab-${kind}`} className="ms-studio-pane" hidden={!active}>
              <Suspense fallback={<div className="ms-studio-loading" role="status">正在打开{STUDIO_LABELS[kind]}…</div>}>
                <Panel project={project} onRefresh={loadProject} syncSeq={syncSeq} active={active} />
              </Suspense>
            </div>
          );
        })}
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
                    navigate(studioPath(nextId, studio));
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
          <Button variant="secondary" onClick={openRequirements}>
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
