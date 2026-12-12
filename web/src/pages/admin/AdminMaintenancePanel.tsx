import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Download,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import type { AdminOpsMaintenanceResponse } from '../../core/types';
import { Badge, Button, KpiCard } from '../../ui/Primitives';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

const TABLE_LABELS: Record<string, string> = {
  users: '注册用户 (users)',
  sessions: '登录会话 (sessions)',
  projects: '创作项目 (projects)',
  conversations: '对话线程 (conversations)',
  messages: '聊天消息 (messages)',
  assets: '数字资产 (assets)',
  tasks: '创作任务 (tasks)',
  speech_tasks: '配音任务 (speech_tasks)',
  credit_ledger: '积分流水 (credit_ledger)',
  notifications: '站内通知 (notifications)',
  support_tickets: '支持工单 (support_tickets)',
  marketplace_items: '创意市场 (marketplace_items)',
  project_shares: '公开分享 (project_shares)',
  audit_logs: '安全审计 (audit_logs)',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

type MaintAction =
  | 'prune_sessions'
  | 'prune_notifications'
  | 'stop_stale_tasks'
  | 'wal_checkpoint'
  | 'kick_other_sessions';

export function AdminMaintenancePanel({ refreshVersion }: { refreshVersion: number }) {
  const { notify } = useToast();
  const [data, setData] = useState<AdminOpsMaintenanceResponse | null>(null);
  const [busyAction, setBusyAction] = useState<MaintAction | null>(null);
  const [confirmKickAll, setConfirmKickAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.adminOpsMaintenance();
      setData(res);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load, refreshVersion]);

  const runAction = async (action: MaintAction) => {
    setBusyAction(action);
    try {
      const res = await api.adminOpsRunMaintenance(action);
      notify({ tone: 'success', title: res.message });
      await load();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ms-kpi-grid">
        <KpiCard
          label="SQLite 主库 / WAL 体积"
          value={formatBytes(data?.storage.dbMainBytes ?? 0)}
          sub={`WAL 日志 ${formatBytes(data?.storage.dbWalBytes ?? 0)}`}
        />
        <KpiCard
          label="项目产物磁盘占用"
          value={formatBytes(data?.storage.projectsBytes ?? 0)}
          sub="包含图像、音频与源码快照"
        />
        <KpiCard
          label="可回收过期会话 / 旧通知"
          value={`${data?.reclaimable.expiredSessions ?? 0} / ${data?.reclaimable.oldReadNotifications ?? 0}`}
          sub="可安全一键清理释放数据库索引"
        />
        <KpiCard
          label="超时卡死任务 (>30m)"
          value={data?.reclaimable.staleTasks ?? 0}
          sub={`其他在线设备会话 ${data?.reclaimable.otherActiveSessions ?? 0} 个`}
        />
      </div>

      {/* Action Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '0.98rem' }}>常规数据清理</h2>
            </div>
            <Badge tone="success">安全无损</Badge>
          </div>
          <p className="ms-hint" style={{ margin: 0 }}>
            清理已自然过期的登录会话与超过 30 天的已读站内信，不影响任何用户创作资产与积分账本。
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => runAction('prune_sessions')}
            >
              <Trash2 size={13} /> 清理过期会话 ({data?.reclaimable.expiredSessions ?? 0})
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => runAction('prune_notifications')}
            >
              <Trash2 size={13} /> 清理旧已读通知 ({data?.reclaimable.oldReadNotifications ?? 0})
            </Button>
          </div>
        </section>

        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wrench size={16} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '0.98rem' }}>数据库与队列修复</h2>
            </div>
            <Badge tone="brand">在线执行</Badge>
          </div>
          <p className="ms-hint" style={{ margin: 0 }}>
            执行 SQLite WAL 事务日志归档收缩，或自动终止超过 30 分钟无响应的僵尸创作任务。
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <Button
              size="sm"
              variant="primary"
              disabled={busyAction !== null}
              onClick={() => runAction('wal_checkpoint')}
            >
              <Database size={13} /> WAL 收缩归档
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => runAction('stop_stale_tasks')}
            >
              <RefreshCw size={13} /> 释放超时任务 ({data?.reclaimable.staleTasks ?? 0})
            </Button>
          </div>
        </section>

        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={16} style={{ color: 'var(--status-danger)' }} />
              <h2 style={{ margin: 0, fontSize: '0.98rem' }}>安全应急与诊断导出</h2>
            </div>
            <Badge tone="bronze">脱敏导出</Badge>
          </div>
          <p className="ms-hint" style={{ margin: 0 }}>
            导出不含任何密钥与路径的站点健康诊断 JSON，或在发现异常入侵时一键踢出除自己外的所有设备会话。
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <a className="ms-btn ms-btn-secondary ms-btn-sm" href="/api/admin/ops/maintenance/diagnostics-export">
              <Download size={13} /> 导出脱敏诊断报告
            </a>
            <Button
              size="sm"
              variant="danger"
              disabled={busyAction !== null}
              onClick={() => setConfirmKickAll(true)}
            >
              应急下线其他全部会话 ({data?.reclaimable.otherActiveSessions ?? 0})
            </Button>
          </div>
        </section>
      </div>

      {/* Live SQLite Core Table Census */}
      <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HardDrive size={17} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1rem' }}>数据库核心表规模实时普查</h2>
          </div>
          <Button size="sm" variant="secondary" onClick={load}>
            <RefreshCw size={13} /> 刷新统计
          </Button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10 }}>
          {(data?.tables || []).map((t) => (
            <div key={t.name} className="ms-admin-patrol-row">
              <span style={{ fontSize: '0.84rem' }}>{TABLE_LABELS[t.name] || t.name}</span>
              <strong className="ms-tabular">{t.rows.toLocaleString()}</strong>
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={confirmKickAll}
        onOpenChange={setConfirmKickAll}
        title="应急下线除您之外的所有在线会话？"
        description="执行后全站所有其他用户和其他终端将被立即强制登出并需要重新输入密码登录，您当前正在使用的管理员会话保持在线。"
        confirmLabel="确认立即下线"
        danger
        onConfirm={async () => {
          setConfirmKickAll(false);
          await runAction('kick_other_sessions');
        }}
      />
    </div>
  );
}
