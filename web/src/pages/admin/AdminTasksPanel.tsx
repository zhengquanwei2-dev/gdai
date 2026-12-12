import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ExternalLink,
  RefreshCw,
  Square,
} from 'lucide-react';
import { api } from '../../core/api';
import { useRouter } from '../../core/router';
import { useToast } from '../../core/store';
import type { AdminOpsTaskItem, AdminOpsTasksResponse } from '../../core/types';
import {
  Badge,
  Button,
  EmptyState,
  KpiCard,
  Switch,
  formatShortDateTime,
} from '../../ui/Primitives';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

const STATE_LABELS: Record<string, { label: string; tone: 'brand' | 'success' | 'danger' | 'neutral' | 'bronze' }> = {
  running: { label: '运行中', tone: 'brand' },
  queued: { label: '排队中', tone: 'bronze' },
  done: { label: '已完成', tone: 'success' },
  failed: { label: '失败', tone: 'danger' },
  stopped: { label: '已终止', tone: 'neutral' },
  cancelled: { label: '已取消', tone: 'neutral' },
};

const STUDIO_LABELS: Record<string, string> = {
  chat: '对话',
  image: '图像暗房',
  code: '编程 IDE',
  speech: '配音台',
  workflow: '工作流',
};

export function AdminTasksPanel({ refreshVersion }: { refreshVersion: number }) {
  const { navigate } = useRouter();
  const { notify } = useToast();

  const [data, setData] = useState<AdminOpsTasksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [stateFilter, setStateFilter] = useState('all');
  const [studioFilter, setStudioFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [stopTarget, setStopTarget] = useState<AdminOpsTaskItem | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 240);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const res = await api.adminOpsTasks({
        state: stateFilter,
        studio: studioFilter,
        q: debouncedSearch,
        limit: 180,
      });
      setData(res);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [stateFilter, studioFilter, debouncedSearch, notify]);

  useEffect(() => {
    load();
  }, [load, refreshVersion]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      load();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  const summary = data?.summary;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ms-kpi-grid">
        <KpiCard label="近 500 条任务样本" value={summary?.total ?? 0} sub="涵盖对话/生图/编程/配音/工作流" />
        <KpiCard
          label="运行中 / 排队中"
          value={`${summary?.running ?? 0} / ${summary?.queued ?? 0}`}
          sub="支持一键强制终止异常卡死任务"
        />
        <KpiCard
          label="任务执行成功率"
          value={`${summary?.successRate ?? 100}%`}
          sub={`已完成 ${summary?.done ?? 0} 次`}
        />
        <KpiCard
          label="异常失败 / 已终止"
          value={`${summary?.failed ?? 0} / ${summary?.stopped ?? 0}`}
          sub="可按工作台快速定位报错原因"
        />
      </div>

      {/* Studio Breakdown Bar */}
      {data && data.byStudio.length > 0 && (
        <div className="ms-admin-studio-strip">
          {data.byStudio.map((s) => {
            const failRate = s.count > 0 ? Math.round((s.failed / s.count) * 100) : 0;
            return (
              <button
                key={s.studio}
                type="button"
                className={`ms-admin-studio-pill ${studioFilter === s.studio ? 'is-active' : ''}`}
                onClick={() => setStudioFilter(studioFilter === s.studio ? 'all' : s.studio)}
              >
                <span style={{ fontWeight: 600 }}>{STUDIO_LABELS[s.studio] || s.studio}</span>
                <span className="ms-tabular" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {s.count} 次{s.failed > 0 ? ` · 失败 ${s.failed} (${failRate}%)` : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="ms-admin-chip-row" role="group" aria-label="按任务状态筛选">
            {[
              { id: 'all', label: '全部状态' },
              { id: 'active', label: '运行与排队' },
              { id: 'done', label: '已完成' },
              { id: 'failed', label: '仅异常失败' },
              { id: 'stopped', label: '已终止' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`ms-admin-chip ${stateFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setStateFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Switch label="10 秒自动轮询" checked={autoRefresh} onCheckedChange={setAutoRefresh} />
            <Button size="sm" variant="secondary" onClick={load}>
              <RefreshCw size={14} /> 刷新队列
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="ms-input"
            style={{ maxWidth: 380 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索项目名、用户、提示词、模型 ID 或错误信息…"
            aria-label="搜索全站任务"
          />
          {studioFilter !== 'all' && (
            <Button size="sm" variant="ghost" onClick={() => setStudioFilter('all')}>
              清除工作台筛选（{STUDIO_LABELS[studioFilter] || studioFilter}）
            </Button>
          )}
        </div>
      </div>

      {/* Unified Task Queue Table */}
      {!loading && (!data || data.items.length === 0) ? (
        <EmptyState
          icon={<Activity size={32} />}
          title="当前筛选条件下暂无任务记录"
          description="切换状态或清空搜索关键词后即可查看全站实时任务轨迹。"
        />
      ) : (
        <div className="ms-table-wrap" role="region" aria-label="全站任务监控列表">
          <table className="ms-table ms-table-responsive">
            <thead>
              <tr>
                <th scope="col">工作台 / 状态</th>
                <th scope="col">归属用户 / 项目</th>
                <th scope="col">任务摘要与模型</th>
                <th scope="col">阶段 / 诊断信息</th>
                <th scope="col">更新时间</th>
                <th scope="col">管理操作</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items || []).map((t) => {
                const st = STATE_LABELS[t.state] || { label: t.state, tone: 'neutral' as const };
                const canStop = t.state === 'running' || t.state === 'queued';
                return (
                  <tr key={`${t.kind}-${t.id}`} className="ms-content-auto">
                    <td data-label="工作台 / 状态">
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <Badge>{STUDIO_LABELS[t.studio] || t.studio}</Badge>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                    </td>
                    <td data-label="归属用户 / 项目">
                      <strong>{t.projectTitle}</strong>
                      <div className="ms-hint">@{t.ownerUsername}</div>
                    </td>
                    <td data-label="任务摘要与模型" style={{ maxWidth: 320 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={t.previewText}>
                        {t.previewText || '—'}
                      </div>
                      {t.modelId && <div className="ms-hint">{t.modelId}</div>}
                    </td>
                    <td data-label="阶段 / 诊断信息" style={{ maxWidth: 260 }}>
                      <div
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: t.state === 'failed' ? 'var(--status-danger)' : undefined,
                        }}
                        title={t.message || t.step}
                      >
                        {t.message || t.step || '—'}
                      </div>
                    </td>
                    <td data-label="更新时间" className="ms-tabular">
                      {formatShortDateTime(t.updatedAt)}
                    </td>
                    <td data-label="管理操作">
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            navigate({
                              page: 'studio',
                              projectId: t.projectId,
                              studio: t.studio === 'speech' ? 'speech' : t.studio === 'image' ? 'image' : t.studio === 'code' ? 'code' : t.studio === 'workflow' ? 'workflow' : 'chat',
                            })
                          }
                        >
                          <ExternalLink size={12} /> 进入
                        </Button>
                        {canStop && (
                          <Button size="sm" variant="danger" onClick={() => setStopTarget(t)}>
                            <Square size={12} /> 强停
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(stopTarget)}
        onOpenChange={(v) => { if (!v) setStopTarget(null); }}
        title="强制终止正在执行的任务？"
        description={`确定立即终止 @${stopTarget?.ownerUsername || ''} 在项目「${stopTarget?.projectTitle || ''}」中的 ${STUDIO_LABELS[stopTarget?.studio || ''] || '创作'}任务吗？`}
        confirmLabel="强制终止"
        danger
        onConfirm={async () => {
          if (!stopTarget) return;
          await api.adminOpsStopTask(stopTarget.kind, stopTarget.projectId, stopTarget.id);
          notify({ tone: 'success', title: '任务已由管理员强制终止' });
          setStopTarget(null);
          await load();
        }}
      />
    </div>
  );
}
