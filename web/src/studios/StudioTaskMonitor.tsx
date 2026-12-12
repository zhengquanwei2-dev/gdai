import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RefreshCw,
  Settings,
  Square,
  X,
} from 'lucide-react';
import { CreditReceipt } from '../core/billing';
import type { StudioKind, TaskItem } from '../core/types';
import { Badge, Button } from '../ui/Primitives';

export const STUDIO_LABELS: Record<StudioKind, string> = {
  chat: '对话',
  image: '图像暗房',
  code: '编程 IDE',
  speech: '配音台',
  workflow: '工作流',
  canvas: '灵感白板',
  files: '项目资产',
};

export function classifyTaskStudio(task: TaskItem): StudioKind {
  if (task.sourceStudio) return task.sourceStudio;
  if (task.imageBatch) return 'image';
  const mode = (task.requestedMode || task.kind || '').toLowerCase();
  // Tasks initiated from ChatStudio in auto or chat mode belong to ChatStudio even when planning dispatches image/code/speech
  if (mode === 'auto' || mode === 'chat') return 'chat';
  const step = (task.step || '').toLowerCase();
  if (mode === 'image' || step === 'image') return 'image';
  if (mode === 'code' || step === 'code' || task.versionId || (task.changedFiles && task.changedFiles.length > 0)) return 'code';
  if (mode === 'comfy' || step === 'comfy') return 'workflow';
  if (mode === 'speech' || step === 'speech') return 'speech';
  return 'chat';
}

export function isStudioDispatchedTask(task?: TaskItem | null): boolean {
  if (!task) return false;
  if (task.sourceStudio && task.sourceStudio !== 'chat') return true;
  if (task.imageBatch) return true;
  if ((task.requestedMode || '').toLowerCase() === 'comfy') return true;
  return false;
}

export function isTaskActive(state?: string): boolean {
  return state === 'running' || state === 'queued';
}

export function isTaskFailedState(state?: string): boolean {
  return state === 'failed' || state === 'stopped' || state === 'uncertain' || state === 'interrupted' || state === 'missing';
}

export function taskStatusLabel(task: { state: string; stopping?: boolean; phase?: string }) {
  if (isTaskActive(task.state) && (task.stopping || task.phase === 'stopping')) return '正在停止…';
  switch (task.state) {
    case 'queued': return '排队中';
    case 'running': return '执行中';
    case 'done': return '已完成';
    case 'stopped': return '已停止';
    case 'uncertain': return '待核对结果';
    case 'interrupted': return '执行中断';
    case 'missing': return '任务暂不可用';
    case 'failed': return '执行失败';
    default: return '正在同步';
  }
}

export function taskProgressPercent(progress: TaskItem['progress']) {
  if (!progress) return undefined;
  const { percent, completedNodes, totalNodes, current, total } = progress;
  let value = percent;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    if (typeof completedNodes === 'number' && totalNodes && totalNodes > 0) {
      value = (completedNodes / totalNodes) * 100;
    } else if (typeof current === 'number' && total && total > 0) {
      value = (current / total) * 100;
    }
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatStepClock(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function useElapsedSeconds(active: boolean, startedIso?: string): number {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!active) {
      setSec(0);
      return;
    }
    const base = startedIso && Number.isFinite(Date.parse(startedIso)) ? Date.parse(startedIso) : Date.now();
    const update = () => setSec(Math.max(1, Math.floor((Date.now() - base) / 1000)));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [active, startedIso]);
  return sec;
}

export function StudioTaskMonitor({
  task,
  studioLabel,
  onStop,
  onRetry,
  onOpenSettings,
  onDismiss,
  onPrimaryAction,
  primaryActionLabel,
  compact = false,
}: {
  task: TaskItem;
  studioLabel: string;
  onStop?: (taskId: string) => void | Promise<void>;
  onRetry?: (taskId: string) => void | Promise<void>;
  onOpenSettings?: () => void;
  onDismiss?: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  compact?: boolean;
}) {
  const active = isTaskActive(task.state);
  const done = task.state === 'done';
  const failed = isTaskFailedState(task.state);
  const uncertain = task.state === 'uncertain' || task.state === 'missing';
  const elapsed = useElapsedSeconds(active, task.createdAt);
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setStepsExpanded(false);
    setActionError('');
  }, [task.id]);

  async function runAction(action: (id: string) => void | Promise<void>) {
    if (pending) return;
    setPending(true);
    setActionError('');
    try {
      await action(task.id);
    } catch (err) {
      setActionError((err as Error).message || '操作失败，请稍后重试');
    } finally {
      setPending(false);
    }
  }

  const steps = Array.isArray(task.steps) ? task.steps : [];
  const visibleSteps = stepsExpanded ? steps : steps.slice(-3);
  const pct = taskProgressPercent(task.progress);

  const statusTone = done ? 'success' : failed ? (uncertain ? 'warning' : 'danger') : 'brand';
  const statusText = taskStatusLabel(task);

  return (
    <div
      className={`ms-task-monitor ${done ? 'is-done' : failed ? (uncertain ? 'is-warning' : 'is-failed') : ''}`}
      role={failed ? 'alert' : 'status'}
      aria-live="polite"
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 200px' }}>
          <Badge tone={statusTone}>
            {active ? (
              <Loader2 size={12} className="ms-spin-icon" aria-hidden="true" />
            ) : done ? (
              <CheckCircle2 size={12} aria-hidden="true" />
            ) : (
              <AlertTriangle size={12} aria-hidden="true" />
            )}
            {studioLabel} · {statusText}
          </Badge>
          <span className="ms-studio-task-message" title={task.message}>
            {(active && task.progress?.label) || task.message}
          </span>
        </div>

        <div className="ms-studio-task-actions">
          {active && (
            <span
              className="ms-hint"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontVariantNumeric: 'tabular-nums',
                fontSize: '0.76rem',
              }}
            >
              <Clock size={12} aria-hidden="true" />
              {pct !== undefined ? `${task.progress?.estimated ? '约 ' : ''}${pct}% · ` : ''}
              {elapsed}s
            </span>
          )}
          {steps.length > 0 && !compact && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setStepsExpanded((v) => !v)}
              aria-expanded={stepsExpanded}
            >
              {stepsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              过程 ({steps.length})
            </Button>
          )}
          {active && onStop && (
            <Button size="sm" variant="danger" disabled={task.stopping || pending} onClick={() => runAction(onStop)}>
              <Square size={12} /> {task.stopping ? '停止中…' : '停止'}
            </Button>
          )}
          {done && onPrimaryAction && primaryActionLabel && (
            <Button size="sm" variant="primary" onClick={onPrimaryAction}>
              {primaryActionLabel} <ArrowRight size={13} />
            </Button>
          )}
          {failed && onRetry && !uncertain && (
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => runAction(onRetry)}>
              <RefreshCw size={13} /> {pending ? '提交中…' : '重新尝试'}
            </Button>
          )}
          {failed && onOpenSettings && (
            <Button size="sm" variant="primary" onClick={onOpenSettings}>
              <Settings size={13} /> 检查模型配置
            </Button>
          )}
          {(done || failed) && onDismiss && (
            <Button size="icon" variant="ghost" aria-label="收起任务提示" onClick={onDismiss}>
              <X size={14} />
            </Button>
          )}
        </div>
      </div>

      {active && (
        <progress
          className="ms-progress"
          aria-label={`${studioLabel}任务进度`}
          max={100}
          value={pct}
        />
      )}

      {actionError && <div role="alert" className="ms-hint">{actionError}</div>}
      {task.state === 'uncertain' && <div className="ms-hint">请求可能已送达。请先核对项目资产与积分明细，以免重复扣费。</div>}
      {task.state === 'missing' && <div className="ms-hint">请刷新项目，核对结果和积分明细。</div>}
      {(failed || done) && <CreditReceipt taskId={task.id} state={task.state} />}

      {!compact && visibleSteps.length > 0 && (active || stepsExpanded) && (
        <div className="ms-step-timeline" role="group" aria-label="任务执行步骤时间线">
          {visibleSteps.map((s, idx) => {
            const isLast = idx === visibleSteps.length - 1;
            return (
              <div key={`${s.time}-${idx}`} className={`ms-step-row ${isLast && active ? 'is-current' : ''}`}>
                <span className="ms-step-row-label">
                  <span className="ms-step-dot" aria-hidden="true" />
                  <span>{s.label}</span>
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                  {formatStepClock(s.time)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudioBackgroundRail({
  tasks,
  onJump,
  onStop,
}: {
  tasks: Array<{ id: string; studio: StudioKind; message: string; createdAt?: string; isSpeech?: boolean; stopping?: boolean }>;
  onJump: (studio: StudioKind) => void;
  onStop: (id: string, isSpeech?: boolean) => void | Promise<void>;
}) {
  const [selected, setSelected] = useState('');
  const [pending, setPending] = useState(false);
  const first = tasks.find((t) => t.id === selected) || tasks[0];
  const elapsed = useElapsedSeconds(Boolean(first), first?.createdAt);
  if (!first) return null;

  return (
    <div className="ms-studio-bg-rail" role="status" aria-live="polite">
      <div className="ms-studio-bg-summary">
        <span className="ms-tab-live-dot" aria-hidden="true" />
        {tasks.length > 1 ? (
          <select className="ms-select" aria-label={`查看后台任务，共 ${tasks.length} 项`} value={first.id} onChange={(e) => setSelected(e.target.value)}>
            {tasks.map((t, i) => <option key={t.id} value={t.id}>{i + 1}/{tasks.length} · {STUDIO_LABELS[t.studio]} · {t.message}</option>)}
          </select>
        ) : (
          <span className="ms-studio-task-message" title={first.message}>后台 · {STUDIO_LABELS[first.studio]} · {first.message}</span>
        )}
        <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
          {elapsed}s
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <Button size="sm" variant="primary" aria-label={`前往${STUDIO_LABELS[first.studio]}查看`} onClick={() => onJump(first.studio)}>
          查看 <ArrowRight size={13} />
        </Button>
        <Button size="sm" variant="ghost" disabled={pending || first.stopping} onClick={async () => {
          setPending(true);
          try {
            await onStop(first.id, first.isSpeech);
          } finally {
            setPending(false);
          }
        }}>
          <Square size={12} /> 停止
        </Button>
      </div>
    </div>
  );
}
