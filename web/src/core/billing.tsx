import { useBilling } from './store';
import type { BillingOverview, CreditLedgerEntry } from './types';

type CostSource = Pick<BillingOverview, 'costs'> | null | undefined;
type LedgerSource = Pick<BillingOverview, 'ledger'> | null | undefined;

const KIND_NAMES: Record<string, string> = {
  chat: '对话',
  auto: '智能调度',
  image: '生图',
  comfy: '工作流出图',
  code: '编程',
  speech: '配音',
  'speech-batch': '批量配音',
  'workflow-assistant': '工作流助手',
  grant: '额度发放',
  charge: '创作消耗',
  usage: '创作消耗',
  refund: '退回积分',
  redeem: '兑换码',
  invite_bonus: '邀请奖励',
  adjust: '积分调整',
  reserve: '任务预占',
  sandbox_purchase: '测试订单',
};

export function creditKindName(kind: string): string {
  return KIND_NAMES[kind] || kind;
}

// The overview carries the same rates as /api/billing/quote, including zero rates.
export function estimateCredits(billing: CostSource, kind: string, quantity = 1): number | null {
  if (!Number.isSafeInteger(quantity) || quantity < 0) return null;
  if (kind === 'free' || quantity === 0) return 0;
  const unit = billing?.costs?.[kind];
  if (unit == null || !Number.isSafeInteger(unit) || unit < 0) return null;
  const total = unit * quantity;
  return Number.isSafeInteger(total) ? total : null;
}

export function useCreditQuote(kind: string, quantity = 1) {
  const { billing, billingError } = useBilling();
  const current = billingError ? null : billing;
  const unit = estimateCredits(current, kind);
  const total = estimateCredits(current, kind, quantity);
  const available = current?.account.availableCredits ?? null;
  const insufficient = total != null && available != null && total > available;
  const dailyExceeded = !!current && total != null && total > 0 &&
    current.account.dailyUsedCredits + current.account.reservedCredits + total > current.plan.dailyCreditCap;

  let label = !billing && !billingError ? '报价加载中…' : '报价暂不可用';
  if (total != null) label = total === 0 ? '免费' : `预计 ${total.toLocaleString()} 积分`;
  return { unit, total, available, insufficient, dailyExceeded, label };
}

export function CreditQuote({ kind, quantity = 1, compact, className }: {
  kind: string;
  quantity?: number;
  compact?: boolean;
  className?: string;
}) {
  const { label, total, available, insufficient, dailyExceeded } = useCreditQuote(kind, quantity);
  const warning = insufficient ? '余额不足' : dailyExceeded ? '超出今日额度' : '';
  return (
    <span
      className={className}
      style={{ color: warning ? 'var(--warning)' : undefined, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
    >
      {label}
      {!compact && total !== 0 && available != null && ` · 可用 ${available.toLocaleString()} 积分`}
      {warning && ` · ${warning}`}
    </span>
  );
}

function ledgerEstimate(row: CreditLedgerEntry): number | null {
  const estimate = row.metadata?.estimatedCredits;
  if (typeof estimate === 'number' && Number.isSafeInteger(estimate) && estimate >= 0) return estimate;
  return row.status === 'reserved' ? Math.abs(row.amount) : null;
}

function ledgerStatus(row: CreditLedgerEntry, taskState = row.taskState) {
  if (row.status === 'released') return '已退回';
  if (row.status === 'settled') return row.kind === 'usage' || row.kind === 'charge' ? '已结算' : '已入账';
  if (row.status === 'reserved' && (!taskState || taskState === 'running' || taskState === 'queued')) {
    return '预占中';
  }
  return '待核对';
}

export function ledgerDetails(row: CreditLedgerEntry, state?: string) {
  const status = ledgerStatus(row, state);
  const estimate = ledgerEstimate(row);
  const paid = status === '已退回' ? 0 : status === '已结算' ? Math.abs(row.amount) : null;
  const returned = estimate != null && paid != null && estimate > paid ? estimate - paid : null;
  return { status, estimate, paid, returned };
}

export function creditReceipt(billing: LedgerSource, taskId: string, state?: string): string {
  if (!taskId) return '';
  // The ledger is newest first. A retry can have several holds for the same task.
  const row = billing?.ledger.find((entry) => entry.taskId === taskId);
  if (!row) {
    if (state === 'uncertain') return '待核对';
    if (state === 'running' || state === 'queued') return '等待入账';
    return billing ? '暂无个人流水' : '账单待核对';
  }
  const { status, estimate, paid, returned } = ledgerDetails(row, state);
  if (paid != null) {
    const paidLabel = `实付 ${paid.toLocaleString()} 积分`;
    if (returned != null) return `已退回 ${returned.toLocaleString()} 积分 · ${paidLabel}`;
    return status === '已退回' ? `已退回 · ${paidLabel}` : paidLabel;
  }
  if (estimate == null) return status;
  return `预占 ${estimate.toLocaleString()} 积分${status === '待核对' ? ' · 待核对' : ''}`;
}

export function CreditReceipt({ taskId, state, className }: { taskId: string; state?: string; className?: string }) {
  const { billing } = useBilling();
  const receipt = creditReceipt(billing, taskId, state);
  if (!receipt) return null;
  return <span className={className} style={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{receipt}</span>;
}
