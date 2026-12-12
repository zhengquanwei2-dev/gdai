import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Calculator, Check, Gift, Headphones, RefreshCw, Send } from 'lucide-react';
import { api, invalidateApiCache } from '../core/api';
import { creditKindName, estimateCredits } from '../core/billing';
import { playChime } from '../core/sound';
import { useBilling, useToast } from '../core/store';
import { useRouter } from '../core/router';
import type { BillingOverview, Plan } from '../core/types';
import { Badge, Button, KpiCard, TrendChart, formatBytes } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { PageSkeleton } from '../ui/Skeleton';
import { fireConfetti } from '../ui/InteractiveFX';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { BillingLedger } from './BillingLedger';
import './billing.css';
import './accountMotion.css';

const RATE_UNITS: Record<string, string> = { speech: '段', image: '张' };

function planPrice(plan: Plan) {
  if (plan.priceCents === 0) return '免费';
  return `¥${(plan.priceCents / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} / 月`;
}

function planFeature(feature: string) {
  return feature
    .replace(/个人\s*BYOK\s*加密密钥直连|个人\s*BYOK/gi, '自带个人接口直连')
    .replace(/\bBYOK\b/gi, '自带个人接口')
    .replace(/ComfyUI\s*工作流|\bComfyUI\b/gi, '自动化出图流程')
    .replace(/\bRBAC\b/gi, '多角色权限管理')
    .replace(/\bSLA\b/gi, '专属服务保障')
    .replace(/模枢/g, '果冻AI');
}

function CostEstimator({ billing }: { billing: BillingOverview }) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const rates = Object.keys(billing.costs).map((kind) => {
    const quantity = quantities[kind] ?? '';
    return {
      kind,
      quantity,
      unit: estimateCredits(billing, kind),
      total: estimateCredits(billing, kind, Number(quantity)),
    };
  });
  const complete = rates.length > 0 && rates.every((rate) => rate.total != null);
  const sum = rates.reduce((total, rate) => total + (rate.total ?? 0), 0);
  const total = complete && Number.isSafeInteger(sum) ? sum : null;
  const coveringPlan = billing.plans
    .filter((plan) => total != null && plan.monthlyCredits >= total)
    .sort((a, b) => a.priceCents - b.priceCents || a.monthlyCredits - b.monthlyCredits)[0];
  let comparison = '';
  if (total != null && total > 0) {
    if (total <= billing.plan.monthlyCredits) comparison = '当前方案的月额度可覆盖';
    else if (coveringPlan) comparison = `「${coveringPlan.name}」的月额度可覆盖`;
    else comparison = '超出在售方案的月额度';
  }

  return (
    <section className="billing-section" aria-labelledby="billing-estimator">
      <div className="billing-heading">
        <h2 id="billing-estimator"><Calculator size={18} /> 计费标准与月度测算</h2>
        <Button variant="ghost" size="sm" onClick={() => setQuantities({})} disabled={!Object.keys(quantities).length}>
          清空用量
        </Button>
      </div>
      <p className="ms-hint">浏览案例、编辑内容、播放和下载已有作品免费。生成任务按项目所有者的账户计费。</p>
      <div className="billing-rates">
        {rates.map(({ kind, unit, quantity, total: subtotal }) => {
          const name = creditKindName(kind);
          const measure = RATE_UNITS[kind] || '次';
          return (
            <label key={kind} className="billing-rate">
              <span>
                <strong>{name}</strong>
                <small>{unit == null ? '报价待核对' : unit === 0 ? '免费' : `${unit.toLocaleString()} 积分 / ${measure}`}</small>
              </span>
              <input
                className="ms-input" type="number" inputMode="numeric" min={0} step={1}
                placeholder="0" value={quantity} aria-label={`${name}每月用量（${measure}）`}
                aria-invalid={subtotal == null}
                onChange={(event) => setQuantities({ ...quantities, [kind]: event.target.value })}
              />
            </label>
          );
        })}
        <output className="billing-total" aria-live="polite">
          <span>预计月消耗</span>
          <strong key={total ?? 'pending'}>{total == null ? '待核对' : `${total.toLocaleString()} 积分`}</strong>
          {comparison && <small>{comparison}</small>}
        </output>
      </div>
      {total == null && <p className="ms-hint">{rates.length ? '请核对单价，用量需填写非负整数。' : '暂时无法获取报价，请刷新账单。'}</p>}
    </section>
  );
}

function ActivationDialog({ plan, onClose, onRedeem }: {
  plan: Plan;
  onClose: () => void;
  onRedeem: () => void;
}) {
  const { navigate } = useRouter();
  const [message, setMessage] = useState(`申请人工开通「${plan.name}」方案，请告知开通方式和有效期。`);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || sent || !message.trim()) return;
    setSending(true);
    setError('');
    try {
      await api.createTicket({
        subject: `申请人工开通「${plan.name}」`,
        body: message.trim(),
        category: 'billing',
        priority: 'normal',
      });
      setSent(true);
    } catch (err) {
      setError((err as Error).message || '工单提交失败，请稍后重试');
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open onOpenChange={(open) => { if (!open && !sending) onClose(); }}
      title={sent ? '开通工单已提交' : `申请人工开通「${plan.name}」`}
      description={sent ? '管理员将在工单中回复，方案以实际开通结果为准。' : `参考价 ${planPrice(plan)}，每月额度 ${plan.monthlyCredits.toLocaleString()} 积分。`}
    >
      {sent ? (
        <div className="billing-actions">
          <Button onClick={onClose}>关闭</Button>
          <Button variant="primary" onClick={() => navigate({ page: 'support' })}>查看工单</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="billing-section">
          <label className="ms-field">
            <span className="ms-label">申请内容</span>
            <textarea
              className="ms-textarea" value={message} disabled={sending} required rows={4}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          {error && <p role="alert" className="billing-error">{error}</p>}
          <div className="billing-actions">
            <Button onClick={onRedeem} disabled={sending}><Gift size={15} /> 使用兑换码</Button>
            <Button type="submit" variant="primary" disabled={sending || !message.trim()}>
              <Send size={15} /> {sending ? '正在提交…' : '提交开通工单'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function BillingPage() {
  const { billing, billingError, refreshBilling } = useBilling();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const redeemInput = useRef<HTMLInputElement>(null);
  const reload = useCallback(async () => {
    setRefreshing(true);
    invalidateApiCache('/api/billing');
    try {
      return await refreshBilling();
    } finally {
      setRefreshing(false);
    }
  }, [refreshBilling]);

  useEffect(() => { void reload(); }, [reload]);

  async function handleRedeem(event: React.FormEvent) {
    event.preventDefault();
    if (!code.trim() || redeeming) return;
    setRedeeming(true);
    try {
      const result = await api.redeemCode(code.trim());
      setCode('');
      const updated = await reload();
      const plan = billing?.plans.find((item) => item.id === result.planId);
      const details = [
        result.creditsAdded > 0 && `+${result.creditsAdded.toLocaleString()} 积分`,
        result.planId && (plan ? `已开通「${plan.name}」` : '方案已更新'),
      ].filter(Boolean).join(' · ');
      playChime('success');
      fireConfetti();
      notify({
        tone: 'success', title: details ? `兑换成功 · ${details}` : '兑换成功',
        description: updated ? undefined : '账单同步中，请稍后刷新核对。',
      });
    } catch (err) {
      notify({ tone: 'error', title: '兑换失败', description: (err as Error).message });
    } finally {
      setRedeeming(false);
    }
  }

  if (!billing) {
    if (!billingError || refreshing) return <PageSkeleton variant="workspace" label="正在加载积分账本…" />;
    return (
      <div className="ms-page">
        <strong>加载积分与方案信息失败</strong>
        <span className="ms-hint" role="alert">{billingError}</span>
        <Button variant="primary" onClick={reload}>重新加载</Button>
      </div>
    );
  }

  const { account, plan, storage } = billing;
  const dailyAvailable = Math.max(0, plan.dailyCreditCap - account.dailyUsedCredits - account.reservedCredits);
  return (
    <div className="ms-page billing-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={56} elevated initialAction="sparkle" clickAction="celebrate" openQuickChat label="积分方案 AI 顾问" />
          <div>
            <h1>积分额度与订阅方案</h1>
            <p>当前方案 · {plan.name}　每月额度 {plan.monthlyCredits.toLocaleString()} 积分</p>
          </div>
        </div>
        <Button size="sm" onClick={reload} disabled={refreshing || redeeming}>
          <RefreshCw size={14} /> {refreshing ? '刷新中…' : '刷新账单'}
        </Button>
      </div>
      {billingError && <p role="alert" className="billing-error">刷新失败，当前显示上次账单。{billingError}</p>}

      <div className="ms-kpi-grid">
        <KpiCard label="当前可用积分" value={account.availableCredits.toLocaleString()}
          sub={`总余额 ${account.creditBalance.toLocaleString()} · 预占中 ${account.reservedCredits.toLocaleString()}`} />
        <KpiCard label="今日已用积分" value={account.dailyUsedCredits.toLocaleString()}
          sub={`每日上限 ${plan.dailyCreditCap.toLocaleString()} · 剩余 ${dailyAvailable.toLocaleString()}`} />
        <KpiCard label="本月实付积分" value={account.monthlyUsedCredits.toLocaleString()}
          sub={`并发任务上限 ${account.maxConcurrentTasks.toLocaleString()} 路`} />
        <KpiCard label="云端存储占用" value={formatBytes(storage.totalBytes)}
          sub={`上限 ${formatBytes(storage.limitBytes)}${storage.submissionBytes ? ` · 投稿占用 ${formatBytes(storage.submissionBytes)}` : ''}`} />
      </div>

      <div className="billing-tools">
        <section className="ms-card ms-card-pad billing-section" aria-label="兑换码与人工开通">
          <h2><Gift size={18} /> 兑换积分或开通方案</h2>
          <p className="ms-hint">兑换码可增加积分或开通指定方案。人工开通由管理员通过工单处理。</p>
          <form onSubmit={handleRedeem} className="billing-actions">
            <input
              ref={redeemInput} className="ms-input" value={code} maxLength={64} disabled={redeeming}
              autoComplete="off" spellCheck={false} onChange={(event) => setCode(event.target.value)}
              placeholder="输入积分或方案兑换码" aria-label="输入兑换码"
            />
            <Button type="submit" variant="primary" disabled={!code.trim() || redeeming || refreshing}>
              {redeeming ? '核验中…' : '立即兑换'}
            </Button>
          </form>
          <div className="billing-actions billing-contact">
            <Button size="sm" onClick={() => document.getElementById('billing-plans')?.focus()}>
              <Headphones size={15} /> 申请人工开通
            </Button>
            <Button size="sm" variant="ghost" onClick={() => navigate({ page: 'support' })}>我的工单</Button>
          </div>
        </section>
        <TrendChart title="近 14 日实付积分" unit=" 积分"
          points={billing.dailyTrend.map((day) => ({ label: day.day, value: day.used }))} />
      </div>

      <CostEstimator billing={billing} />
      <BillingLedger ledger={billing.ledger} />

      <section aria-label="订阅方案对比" className="billing-section">
        <h2 id="billing-plans" tabIndex={-1}>方案对比与人工开通</h2>
        <p className="ms-hint">下列价格为月度参考价。每月初系统按方案额度补足积分，已有余额超过额度时保留余额。</p>
        <div className="billing-plans">
          {billing.plans.map((item) => {
            const current = item.id === plan.id;
            const included = plan.id === 'enterprise' || item.monthlyCredits < plan.monthlyCredits ||
              (item.monthlyCredits === plan.monthlyCredits && item.priceCents <= plan.priceCents);
            return (
              <article key={item.id} className={`ms-card ms-card-pad billing-section${current ? ' is-current' : ''}`}>
                <div className="billing-heading"><h3>{item.name}</h3>{current && <Badge tone="brand">当前使用</Badge>}</div>
                <strong className="billing-price">{planPrice(item)}</strong>
                <p className="ms-hint">月额度 {item.monthlyCredits.toLocaleString()} · 每日上限 {item.dailyCreditCap.toLocaleString()}</p>
                <ul>{item.features.map((feature) => <li key={feature}><Check size={15} /> {planFeature(feature)}</li>)}</ul>
                {current || included ? (
                  <Button disabled>{current ? '当前生效方案' : '当前方案已包含全部权益'}</Button>
                ) : (
                  <Button onClick={() => setSelectedPlan(item)} aria-label={`申请人工开通「${item.name}」`}>
                    <Headphones size={15} /> 申请人工开通
                  </Button>
                )}
              </article>
            );
          })}
        </div>
      </section>
      {selectedPlan && (
        <ActivationDialog plan={selectedPlan} onClose={() => setSelectedPlan(null)} onRedeem={() => {
          setSelectedPlan(null);
          window.requestAnimationFrame(() => redeemInput.current?.focus());
        }} />
      )}
    </div>
  );
}
