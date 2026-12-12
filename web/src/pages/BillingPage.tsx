import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Calculator, Check, Coins, Download, Gift, Search } from 'lucide-react';
import { api } from '../core/api';
import { playChime } from '../core/sound';
import { useBilling, useToast } from '../core/store';
import { useRouter } from '../core/router';
import {
  Badge,
  Button,
  KpiCard,
  TrendChart,
  formatBytes,
  formatShortDateTime,
} from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { PageSkeleton } from '../ui/Skeleton';
import { fireConfetti } from '../ui/InteractiveFX';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';

const LEDGER_KIND_LABEL: Record<string, string> = {
  grant: '额度发放',
  charge: '创作消耗',
  refund: '退回积分',
  redeem: '兑换码充值',
  adjust: '后台调整',
  reserve: '任务预占',
};

const LEDGER_STATUS_LABEL: Record<string, string> = {
  settled: '已入账',
  released: '已退回',
  reserved: '预占中',
};

type LedgerFilterKind = 'all' | 'topup' | 'chat' | 'image' | 'speech' | 'refund';

const LEDGER_FILTER_OPTIONS: Array<{ id: LedgerFilterKind; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'topup', label: '充值' },
  { id: 'chat', label: '对话' },
  { id: 'image', label: '生图' },
  { id: 'speech', label: '配音' },
  { id: 'refund', label: '退还' },
];

function csvCell(value: string | number): string {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function humanizeLedgerReason(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '积分变动';
  if (/HTTP\s*404|not supported|model.*not found/i.test(s)) {
    return '所选模型通道暂不可用，预占积分已自动退回';
  }
  if (/HTTP\s*50[0234]|bad gateway|gateway|非 JSON 响应/i.test(s)) {
    return '上游模型通道临时波动，预占积分已自动退回';
  }
  if (/HTTP\s*429|rate limit|too many/i.test(s)) {
    return '通道当前较忙，预占积分已自动退回';
  }
  if (/timeout|timed out|ECONNREFUSED|ENOTFOUND|network|fetch failed/i.test(s)) {
    return '网络连接超时，预占积分已自动退回';
  }
  return s.replace(/模枢/g, '果冻AI');
}

function humanizePlanFeature(feat: string): string {
  return String(feat || '')
    .replace(/个人\s*BYOK\s*加密密钥直连|个人\s*BYOK/gi, '自带个人接口直连')
    .replace(/\bBYOK\b/gi, '自带个人接口')
    .replace(/ComfyUI\s*工作流/gi, '自动化出图流程')
    .replace(/\bComfyUI\b/gi, '自动化出图流程')
    .replace(/\bRBAC\b/gi, '多角色权限管理')
    .replace(/\bSLA\b/gi, '专属服务保障')
    .replace(/模枢/g, '果冻AI');
}

export function BillingPage() {
  const { billing, billingError, refreshBilling } = useBilling();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [upgradeTarget, setUpgradeTarget] = useState<{ id: string; name: string; priceCents: number } | null>(null);
  const redeemInputRef = useRef<HTMLInputElement | null>(null);
  const [estChats, setEstChats] = useState(120);
  const [estImages, setEstImages] = useState(40);
  const [estCodeAndVoice, setEstCodeAndVoice] = useState(25);
  const [ledgerType, setLedgerType] = useState<LedgerFilterKind>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);

  // Always fetch live storage & ledger on page mount so storage matches Home Insights 100%
  useEffect(() => {
    setLoadFailed(false);
    refreshBilling()
      .then((ok) => {
        if (!ok) setLoadFailed(true);
      })
      .catch(() => setLoadFailed(true));
  }, [refreshBilling]);

  const filteredLedger = useMemo(() => {
    const rows = billing?.ledger || [];
    const q = ledgerSearch.trim().toLowerCase();
    return rows.filter((row) => {
      const hay = `${row.kind} ${row.reason || ''} ${JSON.stringify(row.metadata || {})}`.toLowerCase();
      if (ledgerType === 'topup') {
        const isTopup =
          row.kind === 'redeem' ||
          row.kind === 'grant' ||
          row.kind === 'adjust' ||
          (row.amount > 0 && row.kind !== 'refund' && row.status !== 'released');
        if (!isTopup) return false;
      } else if (ledgerType === 'refund') {
        const isRefund =
          row.kind === 'refund' ||
          row.status === 'released' ||
          /退回|退还|释放|取消|refund/.test(hay);
        if (!isRefund) return false;
      } else if (ledgerType === 'chat') {
        if (!/对话|chat|策划|问答|编程|code|text|llm/.test(hay)) return false;
      } else if (ledgerType === 'image') {
        if (!/生图|图像|绘图|海报|image|img|comfy|画布|视觉/.test(hay)) return false;
      } else if (ledgerType === 'speech') {
        if (!/配音|语音|音频|speech|tts|audio/.test(hay)) return false;
      }

      if (q) {
        const kindLabel = (LEDGER_KIND_LABEL[row.kind] || row.kind).toLowerCase();
        const statusLabel = (LEDGER_STATUS_LABEL[row.status] || row.status).toLowerCase();
        const text = `${formatShortDateTime(row.createdAt)} ${kindLabel} ${row.reason || ''} ${row.amount} ${statusLabel}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [billing?.ledger, ledgerType, ledgerSearch]);

  const handleExportCsv = () => {
    if (filteredLedger.length === 0) {
      notify({ tone: 'warning', title: '当前筛选下没有可导出的流水记录' });
      return;
    }
    const header = ['时间', '类型', '说明', '变动', '余额', '状态'].map(csvCell).join(',');
    const lines = filteredLedger.map((row) =>
      [
        formatShortDateTime(row.createdAt),
        LEDGER_KIND_LABEL[row.kind] || row.kind,
        row.reason || '',
        row.amount >= 0 ? `+${row.amount}` : `${row.amount}`,
        row.balanceAfter,
        LEDGER_STATUS_LABEL[row.status] || row.status,
      ]
        .map(csvCell)
        .join(','),
    );
    const csv = `\uFEFF${[header, ...lines].join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = `gdai-credit-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify({ tone: 'success', title: `已导出 ${filteredLedger.length.toLocaleString()} 条积分账本明细` });
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const estimatedMonthlyCredits = estChats * 2 + estImages * 15 + estCodeAndVoice * 8;
  const recommendedPlanId =
    estimatedMonthlyCredits <= 500
      ? 'free'
      : estimatedMonthlyCredits <= 5000
        ? 'pro'
        : estimatedMonthlyCredits <= 25000
          ? 'studio'
          : 'enterprise';

  const handleRedeem = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!code.trim() || redeeming) return;
    setRedeeming(true);
    try {
      const res = await api.redeemCode(code.trim());
      setCode('');
      await refreshBilling();
      playChime('success');
      fireConfetti();
      notify({
        tone: 'success',
        title: `兑换成功！+${res.creditsAdded.toLocaleString()} 积分${res.planId ? ` · 已升级方案` : ''}`,
      });
    } catch (err) {
      notify({ tone: 'error', title: '兑换失败', description: (err as Error).message });
    } finally {
      setRedeeming(false);
    }
  };

  if (!billing) {
    if (loadFailed || billingError) {
      return (
        <div className="ms-page">
          <div className="ms-card ms-card-pad" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <strong>加载积分与方案信息失败</strong>
            <span className="ms-hint">{billingError || '请检查网络连接后重试'}</span>
            <Button
              variant="primary"
              onClick={() => {
                setLoadFailed(false);
                refreshBilling()
                  .then((ok) => {
                    if (!ok) setLoadFailed(true);
                  })
                  .catch(() => setLoadFailed(true));
              }}
            >
              重新加载
            </Button>
          </div>
        </div>
      );
    }
    return <PageSkeleton variant="workspace" label="正在加载积分与方案账本…" />;
  }

  const storagePct = Math.min(
    100,
    Math.round((billing.storage.totalBytes / Math.max(1, billing.storage.limitBytes)) * 100),
  );
  const dailyPct = Math.min(
    100,
    Math.round((billing.account.dailyUsedCredits / Math.max(1, billing.plan.dailyCreditCap)) * 100),
  );
  const highestMonthlyCredits = Math.max(
    billing.plan.monthlyCredits,
    ...billing.plans.map((p) => p.monthlyCredits),
  );
  const recommendedPlan = billing.plans.find((p) => p.id === recommendedPlanId);
  const currentCoversEstimate =
    billing.plan.id === 'enterprise' ||
    billing.plan.monthlyCredits >= highestMonthlyCredits ||
    (recommendedPlan ? billing.plan.monthlyCredits >= recommendedPlan.monthlyCredits : false);

  return (
    <div className="ms-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={68} elevated initialAction="sparkle" clickAction="celebrate" openQuickChat label="积分方案 AI 顾问" />
          <div>
            <h1>积分额度与订阅方案</h1>
            <p>每次调用实时计费，失败自动退回积分，每一笔消费都清晰可查。</p>
          </div>
        </div>
        <Badge tone="brand">当前方案：{billing.plan.name}</Badge>
      </div>

      <div className="ms-kpi-grid">
        <KpiCard
          label="当前可用积分"
          value={billing.account.availableCredits.toLocaleString()}
          sub={`总余额 ${billing.account.creditBalance.toLocaleString()} · 预占中 ${billing.account.reservedCredits.toLocaleString()}`}
        />
        <KpiCard
          label="今日已用额度"
          value={`${billing.account.dailyUsedCredits.toLocaleString()} / ${billing.plan.dailyCreditCap.toLocaleString()}`}
          sub={`占比 ${dailyPct}% · 每日零点重置`}
        />
        <KpiCard
          label="本月累计消耗"
          value={billing.account.monthlyUsedCredits.toLocaleString()}
          sub={`并发任务上限 ${billing.account.maxConcurrentTasks.toLocaleString()} 路`}
        />
        <KpiCard
          label="云端存储占用"
          value={formatBytes(billing.storage.totalBytes)}
          sub={`上限 ${formatBytes(billing.storage.limitBytes)} (${storagePct}%)`}
        />
      </div>

      {/* Redeem Code + 14-day Trend */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gift size={18} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>积分兑换码 / 方案升级码</h2>
          </div>
          <p className="ms-hint" style={{ margin: 0 }}>
            输入公测福利码、活动兑换码或管理员发放的升级码，兑换后积分立即到账。
          </p>
          <form onSubmit={handleRedeem} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              ref={redeemInputRef}
              className="ms-input"
              style={{ minWidth: 0, flex: '1 1 180px' }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="例如 MS-A1B2C3D4"
              aria-label="输入兑换码"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!code.trim() || redeeming}
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {redeeming ? '核验中…' : '立即兑换'}
            </Button>
          </form>
        </div>

        <TrendChart
          title="近 14 日积分消耗趋势"
          unit=" 积分"
          points={billing.dailyTrend.map((d) => ({ label: d.day, value: d.used }))}
        />
      </div>

      {/* Interactive Credit Cost Estimator Calculator */}
      <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calculator size={18} style={{ color: 'var(--brand)' }} />
            <h2 style={{ margin: 0, fontSize: '1.04rem' }}>交互式月度创作额度测算器</h2>
          </div>
          {currentCoversEstimate ? (
            <Badge tone="success">当前方案已覆盖预估用量</Badge>
          ) : (
            <Badge tone="brand">
              推荐方案：{recommendedPlan?.name || '专业创作者'}
            </Badge>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 16, alignItems: 'center' }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="est-chats">
              <span>深度对话（2 积分/次）</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{estChats.toLocaleString()} 次/月</strong>
            </label>
            <input id="est-chats" type="range" min={0} max={1000} step={20} value={estChats} onChange={(e) => setEstChats(Number(e.target.value))} />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="est-imgs">
              <span>商业生图（15 积分/张）</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{estImages.toLocaleString()} 张/月</strong>
            </label>
            <input id="est-imgs" type="range" min={0} max={500} step={10} value={estImages} onChange={(e) => setEstImages(Number(e.target.value))} />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="est-cv">
              <span>编程 / 配音（8 积分/次）</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{estCodeAndVoice.toLocaleString()} 次/月</strong>
            </label>
            <input id="est-cv" type="range" min={0} max={400} step={5} value={estCodeAndVoice} onChange={(e) => setEstCodeAndVoice(Number(e.target.value))} />
          </div>
          <div
            className="ms-card"
            style={{
              padding: 14,
              background: 'var(--bg-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="ms-hint">预计月消耗</div>
              <strong style={{ fontSize: '1.45rem', color: 'var(--brand)', fontFamily: 'var(--font-mono)' }}>
                {estimatedMonthlyCredits.toLocaleString()}
              </strong>
              <div className="ms-hint" style={{ fontSize: '0.74rem' }}>积分 / 月</div>
            </div>
            {(() => {
              const targetPlan = currentCoversEstimate ? billing.plan : (recommendedPlan || billing.plan);
              const pct = Math.min(100, Math.max(4, Math.round((estimatedMonthlyCredits / Math.max(1, targetPlan.monthlyCredits)) * 100)));
              const dashOffset = Math.round(151 * (1 - pct / 100));
              return (
                <svg width="62" height="62" viewBox="0 0 60 60" aria-hidden="true">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="var(--border-strong)" strokeWidth="5.5" />
                  <circle
                    cx="30"
                    cy="30"
                    r="24"
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray="151"
                    strokeDashoffset={String(dashOffset)}
                    transform="rotate(-90 30 30)"
                  />
                  <text x="30" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--ink-primary)">
                    {pct}%
                  </text>
                </svg>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Plans Comparison */}
      <section aria-label="订阅方案对比" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>创作者与团队方案</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 14 }}>
          {billing.plans.map((p) => {
            const current = p.id === billing.plan.id;
            const isLowerThanCurrent =
              !current &&
              (billing.plan.id === 'enterprise' ||
                p.monthlyCredits < billing.plan.monthlyCredits ||
                (p.monthlyCredits === billing.plan.monthlyCredits && p.priceCents < billing.plan.priceCents));
            return (
              <div
                key={p.id}
                className="ms-card ms-card-pad"
                style={{
                  borderColor: current ? 'var(--brand)' : 'var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{p.name}</strong>
                  {current && <Badge tone="brand">当前使用</Badge>}
                </div>
                <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>
                  {p.priceCents === 0 ? '免费' : `¥${Math.round(p.priceCents / 100).toLocaleString()}`}
                  <span className="ms-hint" style={{ fontSize: '0.82rem', fontWeight: 500 }}> / 月</span>
                </div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  {p.features.map((f) => (
                    <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      <Check size={15} style={{ color: 'var(--brand)', marginTop: 2, flexShrink: 0 }} />
                      <span>{humanizePlanFeature(f)}</span>
                    </li>
                  ))}
                </ul>
                <div style={{ paddingTop: 6 }}>
                  {current ? (
                    <Button variant="secondary" style={{ width: '100%' }} disabled>
                      当前生效方案
                    </Button>
                  ) : isLowerThanCurrent ? (
                    <Button variant="secondary" style={{ width: '100%' }} disabled>
                      当前方案已包含全部权益
                    </Button>
                  ) : p.id === 'enterprise' ? (
                    <Button
                      variant="secondary"
                      style={{ width: '100%' }}
                      onClick={() => navigate({ page: 'support' })}
                    >
                      <ArrowUpRight size={14} /> 联系企业顾问定制
                    </Button>
                  ) : (
                    <Button
                      variant={!currentCoversEstimate && p.id === recommendedPlanId ? 'primary' : 'secondary'}
                      style={{ width: '100%' }}
                      onClick={() => setUpgradeTarget({ id: p.id, name: p.name, priceCents: p.priceCents })}
                    >
                      立即升级至「{p.name}」
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <Modal
        open={Boolean(upgradeTarget)}
        onOpenChange={(v) => { if (!v) setUpgradeTarget(null); }}
        title={`开通「${upgradeTarget?.name || ''}」方案`}
        description="公测期间支持通过官方兑换码即时升级，或提交工单联系团队人工开通。"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-card" style={{ padding: 12, background: 'var(--bg-subtle)', fontSize: '0.85rem', lineHeight: 1.6 }}>
            • 方案参考价：<strong>{upgradeTarget?.priceCents === 0 ? '免费' : `¥${Math.round((upgradeTarget?.priceCents || 0) / 100).toLocaleString()} / 月`}</strong><br />
            • 已有升级兑换码：点击下方按钮聚焦兑换框，输入后 1 秒生效并实时解锁更高额度与个人 BYOK 能力。<br />
            • 尚未获取升级码：可通过工单中心联系管理员申请公测升级资格。
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setUpgradeTarget(null);
                navigate({ page: 'support' });
              }}
            >
              提交开通工单
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setUpgradeTarget(null);
                window.setTimeout(() => {
                  redeemInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  redeemInputRef.current?.focus();
                }, 60);
              }}
            >
              使用兑换码即时开通
            </Button>
          </div>
        </div>
      </Modal>

      {/* Credit Ledger Table */}
      <section aria-label="积分变动流水" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Coins size={18} style={{ color: 'var(--brand)' }} /> 积分账本明细（{filteredLedger.length.toLocaleString()} / {billing.ledger.length.toLocaleString()} 条）
          </h2>
          <Button size="sm" variant="secondary" onClick={handleExportCsv} disabled={filteredLedger.length === 0}>
            <Download size={14} /> 导出 CSV
          </Button>
        </div>

        <div className="ms-filter-bar">
          <div className="ms-filter-row">
            <div className="ms-search-field">
              <Search size={16} className="ms-search-icon" aria-hidden="true" />
              <input
                className="ms-input ms-search-input"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="搜索说明、类型或金额…"
                aria-label="搜索积分流水"
              />
            </div>
            <div className="ms-chip-rail" role="group" aria-label="按流水类型筛选">
              {LEDGER_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`ms-chip ${ledgerType === opt.id ? 'is-active' : ''}`}
                  aria-pressed={ledgerType === opt.id}
                  onClick={() => setLedgerType(opt.id)}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ms-table-wrap" role="region" aria-label="积分账本明细">
          <table className="ms-table ms-table-responsive">
            <thead>
              <tr>
                <th scope="col">时间</th>
                <th scope="col">类型</th>
                <th scope="col">说明</th>
                <th scope="col">变动</th>
                <th scope="col">余额</th>
                <th scope="col">状态</th>
              </tr>
            </thead>
            <tbody>
              {filteredLedger.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--ink-muted)' }}>
                    暂无符合当前筛选条件的积分流水记录
                  </td>
                </tr>
              ) : (
                filteredLedger.map((row) => (
                  <tr key={row.id}>
                    <td data-label="时间">{formatShortDateTime(row.createdAt)}</td>
                    <td data-label="类型"><Badge>{LEDGER_KIND_LABEL[row.kind] || row.kind}</Badge></td>
                    <td data-label="说明">{humanizeLedgerReason(row.reason)}</td>
                    <td data-label="变动" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: row.amount >= 0 ? 'var(--success)' : 'var(--ink-primary)' }}>
                      {row.amount >= 0 ? `+${row.amount.toLocaleString()}` : row.amount.toLocaleString()}
                    </td>
                    <td data-label="余额" style={{ fontVariantNumeric: 'tabular-nums' }}>{row.balanceAfter.toLocaleString()}</td>
                    <td data-label="状态">
                      <Badge tone={row.status === 'settled' ? 'success' : row.status === 'released' ? 'neutral' : 'warning'}>
                        {LEDGER_STATUS_LABEL[row.status] || row.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
