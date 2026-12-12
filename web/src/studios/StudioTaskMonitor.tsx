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
  return state === 'failed' || state === 'stopped' || state === 'uncertain' || state === 'interrupted';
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
  const uncertain = task.state === 'uncertain';
  const elapsed = useElapsedSeconds(active, task.createdAt);
  const [stepsExpanded, setStepsExpanded] = useState(false);

  const steps = Array.isArray(task.steps) ? task.steps : [];
  const visibleSteps = stepsExpanded ? steps : steps.slice(-3);
  const pct =
    typeof task.progress?.percent === 'number' && Number.isFinite(task.progress.percent)
      ? Math.max(0, Math.min(100, Math.round(task.progress.percent)))
      : typeof task.progress?.completedNodes === 'number' &&
          typeof task.progress?.totalNodes === 'number' &&
          task.progress.totalNodes > 0
        ? Math.max(0, Math.min(100, Math.round((task.progress.completedNodes / task.progress.totalNodes) * 100)))
        : undefined;

  const statusTone = done ? 'success' : failed ? (uncertain ? 'warning' : 'danger') : 'brand';
  const statusText =
    task.state === 'queued'
      ? '排队中'
      : task.state === 'running'
        ? task.stopping
          ? '正在停止…'
          : '执行中'
        : task.state === 'done'
          ? '已完成并同步'
          : task.state === 'stopped'
            ? '已手动停止'
            : task.state === 'uncertain'
              ? '待核对结果'
              : '执行失败';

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
          <span
            style={{
              fontSize: '0.84rem',
              fontWeight: 600,
              color: 'var(--ink-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={task.message}
          >
            {task.message || (active ? '正在连接算力与调度模型…' : '')}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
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
              {pct !== undefined ? `${pct}% · ` : ''}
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
            <Button size="sm" variant="danger" disabled={task.stopping} onClick={() => onStop(task.id)}>
              <Square size={12} /> {task.stopping ? '停止中…' : '停止'}
            </Button>
          )}
          {done && onPrimaryAction && primaryActionLabel && (
            <Button size="sm" variant="primary" onClick={onPrimaryAction}>
              {primaryActionLabel} <ArrowRight size={13} />
            </Button>
          )}
          {failed && onRetry && !uncertain && (
            <Button size="sm" variant="secondary" onClick={() => onRetry(task.id)}>
              <RefreshCw size={13} /> 重新尝试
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

      {failed && (
        <div className="ms-hint" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
          {uncertain
            ? '任务中断时可能已向上游提交请求，系统未自动重发以防重复扣费；请先检查项目资产或上游记录。'
            : '本次未完成任务的预占积分已自动全额退回，您的提示词与参数均已保留。'}
        </div>
      )}

      {!compact && visibleSteps.length > 0 && (active || stepsExpanded) && (
        <div className="ms-step-timeline" aria-label="任务执行步骤时间线">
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
  tasks: Array<{ id: string; studio: StudioKind; message: string; createdAt?: string; isSpeech?: boolean }>;
  onJump: (studio: StudioKind) => void;
  onStop: (id: string, isSpeech?: boolean) => void;
}) {
  const first = tasks[0];
  const elapsed = useElapsedSeconds(Boolean(first), first?.createdAt);
  if (!first) return null;

  return (
    <div className="ms-studio-bg-rail" role="status" aria-live="polite">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 220px' }}>
        <span className="ms-tab-live-dot" aria-hidden="true" />
        <strong style={{ flexShrink: 0 }}>
          后台运行中（{tasks.length} 项）
        </strong>
        <span style={{ color: 'var(--ink-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {STUDIO_LABELS[first.studio]}：{first.message || '正在处理…'}
        </span>
        <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
          {elapsed}s
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <Button size="sm" variant="primary" onClick={() => onJump(first.studio)}>
          前往{STUDIO_LABELS[first.studio]}查看 <ArrowRight size={13} />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onStop(first.id, first.isSpeech)}>
          <Square size={12} /> 停止
        </Button>
      </div>
    </div>
  );
}
