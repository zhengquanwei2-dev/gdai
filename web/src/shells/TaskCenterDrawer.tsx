import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronUp, ExternalLink, Maximize2, Minimize2, RefreshCw, Square } from 'lucide-react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import { useActiveTasks, useToast } from '../core/store';
import { Modal, RightSheet } from '../ui/Modal';
import { Badge, Button, EmptyState, SegmentedTabs, formatRelativeTime } from '../ui/Primitives';

const STATE_TONE: Record<string, 'brand' | 'success' | 'danger' | 'warning' | 'neutral'> = {
  running: 'brand',
  queued: 'warning',
  done: 'success',
  failed: 'danger',
  stopped: 'neutral',
  cancelled: 'neutral',
  uncertain: 'warning',
  unknown: 'warning',
  timeout: 'danger',
};

const STATE_LABEL: Record<string, string> = {
  running: '执行中',
  queued: '排队中',
  done: '已完成',
  failed: '失败',
  stopped: '已停止',
  cancelled: '已取消',
  uncertain: '待核对',
  unknown: '状态待确认',
  timeout: '执行超时',
};

const KIND_LABEL: Record<string, string> = {
  chat: '深度对话',
  auto: '智能调度',
  code: '网页编程',
  image: '图像创作',
  comfy: '节点工作流',
  speech: '多轨配音',
};

export function TaskCenterDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { activeTasks, refreshTasks } = useActiveTasks();
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'failed'>('all');
  const [loading, setLoading] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [wideMode, setWideMode] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const filtered = activeTasks.filter((t) => {
    if (filter === 'active') return t.state === 'running' || t.state === 'queued';
    if (filter === 'done') return t.state === 'done';
    if (filter === 'failed') {
      return ['failed', 'stopped', 'cancelled', 'uncertain', 'unknown', 'timeout'].includes(t.state);
    }
    return true;
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const body = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <SegmentedTabs
          ariaLabel="筛选任务状态"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: '全部', count: activeTasks.length },
            {
              value: 'active',
              label: '进行中',
              count: activeTasks.filter((t) => t.state === 'running' || t.state === 'queued').length,
            },
            { value: 'done', label: '完成' },
            { value: 'failed', label: '异常' },
          ]}
        />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Button
            size="sm"
            variant="ghost"
            className="ms-desktop-only"
            aria-label={wideMode ? '切换为右侧抽屉视图' : '展开为宽屏任务视图'}
            onClick={() => setWideMode((w) => !w)}
          >
            {wideMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{wideMode ? '收起抽屉' : '宽屏视图'}</span>
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="刷新任务队列"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              setRefreshError('');
              try {
                await api.listGlobalTasks({ limit: 30 });
                await refreshTasks();
              } catch (err) {
                setRefreshError((err as Error)?.message || '任务列表同步失败，请稍后重试');
              } finally {
                setLoading(false);
              }
            }}
          >
            <RefreshCw size={15} />
          </Button>
        </div>
      </div>

      {refreshError && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--danger-soft)',
            color: 'var(--danger)',
            fontSize: '0.84rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span>{refreshError}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              setLoading(true);
              setRefreshError('');
              try {
                await api.listGlobalTasks({ limit: 30 });
                await refreshTasks();
              } catch (err) {
                setRefreshError((err as Error)?.message || '任务列表同步失败');
              } finally {
                setLoading(false);
              }
            }}
          >
            重试
          </Button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Activity size={26} />}
          title="当前筛选下暂无任务"
          description="在任意工坊提交创作后，这里会实时展示步骤进度、改动文件与一键重试。"
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: wideMode ? 'repeat(auto-fill, minmax(340px, 1fr))' : 'minmax(0, 1fr)',
            gap: 10,
          }}
        >
          {filtered.map((t) => {
            const hasSteps = Array.isArray(t.steps) && t.steps.length > 0;
            const hasFiles = Array.isArray(t.changedFiles) && t.changedFiles.length > 0;
            const expanded = expandedIds.has(t.id);
            return (
              <div key={t.id} className="ms-task-card ms-content-auto">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Badge tone={STATE_TONE[t.state] || 'neutral'}>{STATE_LABEL[t.state] || t.state}</Badge>
                  <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatRelativeTime(t.updatedAt)}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
                  {t.title || t.message}
                </div>
                {t.message && t.message !== t.title && (
                  <div className="ms-hint" style={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                    {t.message}
                  </div>
                )}
                {(t.state === 'running' || t.state === 'queued') && (
                  <progress
                    className="ms-progress"
                    aria-label={`${t.title || '创作任务'}执行进度`}
                    max={100}
                    value={
                      typeof t.progress?.percent === 'number'
                        ? Math.max(0, Math.min(100, t.progress.percent))
                        : undefined
                    }
                  />
                )}
                <div className="ms-hint" style={{ fontSize: '0.78rem' }}>
                  项目：{t.projectTitle || t.projectId.slice(0, 8)} · 类型：
                  {KIND_LABEL[t.kind || t.requestedMode || 'chat'] || t.kind || t.requestedMode || '深度对话'}
                </div>

                {expanded && hasSteps && (
                  <div className="ms-task-steps" role="group" aria-label="任务步骤时间线">
                    {t.steps!.slice(-6).map((s, idx) => (
                      <div key={idx} className="ms-task-step-row">
                        <span>{s.label}</span>
                        <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatRelativeTime(s.time)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {expanded && hasFiles && (
                  <div className="ms-hint" style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>
                    改动文件：{t.changedFiles!.slice(0, 6).join(', ')}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      onOpenChange(false);
                      const rawKind = t.kind || t.requestedMode || 'chat';
                      const studio =
                        rawKind === 'image'
                          ? 'image'
                          : rawKind === 'speech'
                            ? 'speech'
                            : rawKind === 'code'
                              ? 'code'
                              : rawKind === 'comfy'
                                ? 'workflow'
                                : 'chat';
                      navigate({ page: 'studio', projectId: t.projectId, studio });
                    }}
                  >
                    <ExternalLink size={14} /> 前往工坊
                  </Button>
                  {(hasSteps || hasFiles) && (
                    <Button size="sm" variant="ghost" onClick={() => toggleExpand(t.id)}>
                      {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      <span>{expanded ? '收起过程' : '过程详情'}</span>
                    </Button>
                  )}
                  {(t.state === 'running' || t.state === 'queued') && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        try {
                          if (t.kind === 'speech') await api.stopSpeech(t.projectId, t.id);
                          else await api.stopTask(t.projectId, t.id);
                          notify({ tone: 'info', title: '已发送停止指令' });
                          await refreshTasks();
                        } catch (err) {
                          notify({ tone: 'error', title: (err as Error).message });
                        }
                      }}
                    >
                      <Square size={13} /> 停止
                    </Button>
                  )}
                  {['failed', 'stopped', 'cancelled', 'uncertain', 'unknown', 'timeout'].includes(t.state) && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={async () => {
                        try {
                          if (t.kind === 'speech') await api.retrySpeech(t.projectId, t.id);
                          else await api.retryTask(t.projectId, t.id);
                          notify({ tone: 'info', title: '已重新提交该任务' });
                          await refreshTasks();
                        } catch (err) {
                          notify({ tone: 'error', title: (err as Error).message });
                        }
                      }}
                    >
                      <RefreshCw size={13} /> 重新尝试
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (wideMode) {
    return (
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title="全局创作任务中心"
        description="宽屏监控跨项目对话、生图、编程、配音与工作流进度"
        wide
      >
        {body}
      </Modal>
    );
  }

  return (
    <RightSheet
      open={open}
      onOpenChange={onOpenChange}
      title="全局创作任务中心"
      description="实时查看任务步骤、改动文件与一键重试"
    >
      {body}
    </RightSheet>
  );
}
