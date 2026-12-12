import React, { useCallback, useEffect, useState } from 'react';
import {
  Coins,
  Download,
  Gift,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import type { AdminOpsFinanceResponse } from '../../core/types';
import {
  Badge,
  Button,
  EmptyState,
  KpiCard,
  Switch,
  formatShortDateTime,
} from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';

const KIND_LABELS: Record<string, { label: string; tone: 'brand' | 'success' | 'danger' | 'neutral' | 'bronze' }> = {
  usage: { label: '创作消耗', tone: 'neutral' },
  grant: { label: '积分发放', tone: 'success' },
  redeem: { label: '兑换码核销', tone: 'brand' },
  adjust: { label: '人工调整', tone: 'bronze' },
  refund: { label: '异常退回', tone: 'success' },
};

const PLAN_LABELS: Record<string, string> = {
  free: '探索版',
  pro: '专业创作者',
  studio: '工作室版',
  enterprise: '企业定制',
};

export function AdminFinancePanel({
  refreshVersion,
  onInspectUser,
}: {
  refreshVersion: number;
  onInspectUser: (userId: string) => void;
}) {
  const { notify } = useToast();
  const [data, setData] = useState<AdminOpsFinanceResponse | null>(null);
  const [kindFilter, setKindFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Batch credit modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchCohort, setBatchCohort] = useState<'all' | 'free' | 'pro' | 'studio' | 'enterprise'>('all');
  const [batchDelta, setBatchDelta] = useState(300);
  const [batchReason, setBatchReason] = useState('运营活动全员积分回馈');
  const [batchNotify, setBatchNotify] = useState(true);
  const [batchBusy, setBatchBusy] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 220);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const res = await api.adminOpsFinance({
        kind: kindFilter,
        q: debouncedSearch,
        limit: 180,
      });
      setData(res);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  }, [kindFilter, debouncedSearch, notify]);

  useEffect(() => {
    load();
  }, [load, refreshVersion]);

  const s = data?.summary;
  const maxPlanUsers = Math.max(1, ...(data?.planBreakdown || []).map((p) => p.userCount));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Finance KPI Strip */}
      <div className="ms-kpi-grid ms-admin-kpi-6">
        <KpiCard label="全站账户总余额" value={(s?.totalBalance ?? 0).toLocaleString()} sub={`预占中 ${(s?.totalReserved ?? 0).toLocaleString()}`} />
        <KpiCard label="历史累计发放" value={(s?.totalIssued ?? 0).toLocaleString()} sub={`含兑换码核销 ${(s?.totalRedeemed ?? 0).toLocaleString()}`} />
        <KpiCard label="历史累计消耗" value={(s?.totalConsumed ?? 0).toLocaleString()} sub={`本月消耗 ${(s?.totalMonthlyUsed ?? 0).toLocaleString()}`} />
        <KpiCard label="异常自动退回" value={(s?.totalRefunded ?? 0).toLocaleString()} sub="失败任务原子退款保障" />
        <KpiCard label="付费方案会员" value={s?.activePaidUsers ?? 0} sub="专业版 / 工作室 / 企业版" />
        <KpiCard label="兑换核销 / 流水数" value={`${s?.redemptionClaims ?? 0} / ${s?.totalEntries ?? 0}`} sub="全站可审计账本" />
      </div>

      {/* Plan Distribution & Top 10 Consumers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16 }}>
        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1rem' }}>订阅方案分布与积分池</h2>
            </div>
            <Button size="sm" variant="primary" onClick={() => setBatchOpen(true)}>
              <Gift size={13} /> 批量发积分
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(data?.planBreakdown || []).map((p) => {
              const pct = Math.round((p.userCount / maxPlanUsers) * 100);
              return (
                <div key={p.planId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.86rem', marginBottom: 4 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <strong>{p.name}</strong>
                      <Badge tone={p.planId === 'free' ? 'neutral' : 'brand'}>{p.userCount} 人</Badge>
                    </span>
                    <span className="ms-hint ms-tabular">
                      余额 {p.totalCredits.toLocaleString()} · 月耗 {p.monthlyUsed.toLocaleString()}
                    </span>
                  </div>
                  <div className="ms-admin-meter">
                    <div className="ms-admin-meter-fill" style={{ width: `${Math.max(p.userCount > 0 ? 5 : 0, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={17} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1rem' }}>积分使用前 10 名</h2>
          </div>
          {!data || data.topConsumers.length === 0 ? (
            <div className="ms-hint">暂无消费记录</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {data.topConsumers.map((c, idx) => (
                <button
                  key={c.userId}
                  type="button"
                  className="ms-admin-rank-row"
                  onClick={() => onInspectUser(c.userId)}
                >
                  <span className="ms-admin-rank-num ms-tabular">{idx + 1}</span>
                  <span className="admin-rank-identity">
                    <strong>{c.displayName}</strong>{' '}
                    <span className="ms-hint">@{c.username}</span>
                  </span>
                  <Badge tone={c.planId === 'free' ? 'neutral' : 'brand'}>
                    {PLAN_LABELS[c.planId] || c.planId}
                  </Badge>
                  <span className="ms-tabular" style={{ fontSize: '0.83rem', minWidth: 96, textAlign: 'right' }}>
                    已耗 <strong>{c.totalSpent.toLocaleString()}</strong>
                  </span>
                  <span className="ms-hint ms-tabular" style={{ fontSize: '0.8rem', minWidth: 82, textAlign: 'right' }}>
                    余 {c.creditBalance.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Global Credit Ledger Table */}
      <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Coins size={17} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1rem' }}>全站积分明细</h2>
          </div>
          <a className="ms-btn ms-btn-secondary ms-btn-sm" href="/api/admin/ops/finance/export">
            <Download size={14} /> 导出完整账本 CSV
          </a>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="ms-admin-chip-row" role="group" aria-label="按账本类型筛选">
            {[
              { id: 'all', label: '全部流水' },
              { id: 'usage', label: '创作消耗' },
              { id: 'grant', label: '系统发放' },
              { id: 'redeem', label: '兑换核销' },
              { id: 'adjust', label: '人工调整' },
              { id: 'refund', label: '异常退回' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`ms-admin-chip ${kindFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setKindFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <input
            className="ms-input"
            style={{ maxWidth: 300 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索用户名或流水备注…"
            aria-label="搜索积分账本"
          />
        </div>

        {!data || data.ledger.length === 0 ? (
          <EmptyState icon={<Coins size={30} />} title="暂无匹配的积分流水" description="尝试切换筛选类型或清空关键字。" />
        ) : (
          <div className="ms-table-wrap" role="region" aria-label="全站积分流水表">
            <table className="ms-table ms-table-responsive">
              <thead>
                <tr>
                  <th scope="col">时间</th>
                  <th scope="col">用户</th>
                  <th scope="col">类型</th>
                  <th scope="col">变动额</th>
                  <th scope="col">结余</th>
                  <th scope="col">流水说明</th>
                </tr>
              </thead>
              <tbody>
                {data.ledger.map((row) => {
                  const k = KIND_LABELS[row.kind] || { label: row.kind, tone: 'neutral' as const };
                  const positive = row.amount > 0;
                  return (
                    <tr key={row.id} className="ms-content-auto">
                      <td data-label="时间" className="ms-tabular">{formatShortDateTime(row.createdAt)}</td>
                      <td data-label="用户">
                        <button
                          type="button"
                          className="ms-link-btn"
                          onClick={() => onInspectUser(row.userId)}
                        >
                          <strong>{row.displayName}</strong> <span className="ms-hint">@{row.username}</span>
                        </button>
                      </td>
                      <td data-label="类型"><Badge tone={k.tone}>{k.label}</Badge></td>
                      <td
                        data-label="变动额"
                        className="ms-tabular"
                        style={{
                          fontWeight: 700,
                          color: positive ? 'var(--status-ok)' : row.amount < 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {positive ? `+${row.amount.toLocaleString()}` : row.amount.toLocaleString()}
                      </td>
                      <td data-label="结余" className="ms-tabular">{row.balanceAfter.toLocaleString()}</td>
                      <td data-label="流水说明">{row.reason || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Batch Credit Grant Modal */}
      <Modal
        open={batchOpen}
        onOpenChange={setBatchOpen}
        title="按方案人群批量发放积分"
        description="原子写入每位目标用户的积分账本，并可选同步推送站内信通知。"
      >
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBatchBusy(true);
            try {
              const res = await api.adminOpsBatchCredits({
                cohort: batchCohort,
                delta: batchDelta,
                reason: batchReason.trim() || '运营活动批量积分发放',
                notify: batchNotify,
              });
              setBatchOpen(false);
              notify({ tone: 'success', title: `已为 ${res.affected} 位用户发放 ${res.delta > 0 ? `+${res.delta}` : res.delta} 积分` });
              await load();
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            } finally {
              setBatchBusy(false);
            }
          }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="bc-cohort">目标人群</label>
            <select
              id="bc-cohort"
              className="ms-select"
              value={batchCohort}
              onChange={(e) => setBatchCohort(e.target.value as 'all' | 'free' | 'pro' | 'studio' | 'enterprise')}
            >
              <option value="all">全站所有启用用户</option>
              <option value="free">仅探索版 (free)</option>
              <option value="pro">仅专业创作者 (pro)</option>
              <option value="studio">仅工作室版 (studio)</option>
              <option value="enterprise">仅企业定制 (enterprise)</option>
            </select>
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="bc-delta">每人增减积分数（正数为发放，负数为扣减）</label>
            <input
              id="bc-delta"
              className="ms-input"
              type="number"
              required
              value={batchDelta}
              onChange={(e) => setBatchDelta(Number(e.target.value))}
            />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="bc-reason">账本备注与站内信说明</label>
            <input
              id="bc-reason"
              className="ms-input"
              required
              value={batchReason}
              onChange={(e) => setBatchReason(e.target.value)}
            />
          </div>
          <Switch label="同步向受影响用户推送站内信提醒" checked={batchNotify} onCheckedChange={setBatchNotify} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <Button variant="secondary" onClick={() => setBatchOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={batchBusy || batchDelta === 0}>
              {batchBusy ? '执行中…' : '确认批量生效'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
