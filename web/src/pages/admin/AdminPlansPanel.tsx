import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Edit3,
  RefreshCw,
  Sliders,
  Users,
} from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import type { AdminOpsPlanItem } from '../../core/types';
import { Badge, Button, KpiCard, Switch } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';

const COST_LABELS: Record<string, string> = {
  chat: '智能对话单次',
  auto: '智能自动路由',
  code: '编程 IDE 生成',
  image: '图像暗房生图',
  comfy: '工作流生图执行',
  speech: '多轨配音合成',
  'workflow-assistant': '工作流 AI 编排助手',
};

function formatStorageGb(bytes: number): string {
  const mb = Math.round(bytes / (1024 * 1024));
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  return `${mb} MB`;
}

export function AdminPlansPanel({ refreshVersion }: { refreshVersion: number }) {
  const { notify } = useToast();
  const [plans, setPlans] = useState<AdminOpsPlanItem[]>([]);
  const [costs, setCosts] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<AdminOpsPlanItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states for active plan modal
  const [fName, setFName] = useState('');
  const [fPriceYuan, setFPriceYuan] = useState(0);
  const [fMonthlyCredits, setFMonthlyCredits] = useState(500);
  const [fDailyCap, setFDailyCap] = useState(200);
  const [fMaxConcurrent, setFMaxConcurrent] = useState(2);
  const [fStorageMb, setFStorageMb] = useState(512);
  const [fByok, setFByok] = useState(false);
  const [fActive, setFActive] = useState(true);
  const [fFeatures, setFFeatures] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.adminOpsPlans();
      setPlans(res.plans || []);
      setCosts(res.costs || {});
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load, refreshVersion]);

  const openEditor = (p: AdminOpsPlanItem) => {
    setEditing(p);
    setFName(p.name);
    setFPriceYuan(Math.round((p.priceCents || 0) / 100));
    setFMonthlyCredits(p.monthlyCredits);
    setFDailyCap(p.dailyCreditCap);
    setFMaxConcurrent(p.maxConcurrentTasks);
    setFStorageMb(Math.max(64, Math.round(p.maxStorageBytes / (1024 * 1024))));
    setFByok(p.allowByok);
    setFActive(p.active);
    setFFeatures((p.features || []).join('\n'));
  };

  const totalMembers = plans.reduce((acc, p) => acc + p.userCount, 0);
  const estMrrYuan = plans.reduce((acc, p) => acc + Math.round((p.priceCents * p.userCount) / 100), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ms-kpi-grid">
        <KpiCard label="已配置订阅方案" value={plans.length} sub="支持实时调整额度、并发与存储上限" />
        <KpiCard label="已纳管配额账户" value={totalMembers} sub="新用户注册自动初始化配额" />
        <KpiCard label="估算月度订阅规模" value={`¥${estMrrYuan.toLocaleString()}`} sub="按方案标价与当前人数测算" />
        <KpiCard label="开放 BYOK 方案数" value={plans.filter((p) => p.allowByok).length} sub="允许创作者接入个人中转站密钥" />
      </div>

      {/* Plan Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: 14 }}>
        {plans.map((p) => (
          <article key={p.id} className="ms-card ms-card-pad admin-plan" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.04rem' }}>{p.name}</h2>
                  <Badge tone={p.active ? 'brand' : 'neutral'}>{p.id}</Badge>
                </div>
                <div className="ms-tabular" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 6 }}>
                  {p.priceCents > 0 ? `¥${(p.priceCents / 100).toLocaleString()}` : '免费'}
                  <span className="ms-hint" style={{ fontSize: '0.8rem', fontWeight: 400 }}> / 月</span>
                </div>
              </div>
              <Badge tone="bronze">
                <Users size={11} /> {p.userCount} 人
              </Badge>
            </div>

            <div className="ms-admin-kv-grid">
              <div>
                <span className="ms-hint">月度积分</span>
                <strong className="ms-tabular">{p.monthlyCredits.toLocaleString()}</strong>
              </div>
              <div>
                <span className="ms-hint">单日上限</span>
                <strong className="ms-tabular">{p.dailyCreditCap.toLocaleString()}</strong>
              </div>
              <div>
                <span className="ms-hint">并发任务</span>
                <strong className="ms-tabular">{p.maxConcurrentTasks} 路</strong>
              </div>
              <div>
                <span className="ms-hint">存储空间</span>
                <strong className="ms-tabular">{formatStorageGb(p.maxStorageBytes)}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Badge tone={p.allowByok ? 'success' : 'neutral'}>
                {p.allowByok ? '支持个人 BYOK' : '仅用平台集群'}
              </Badge>
              <Badge tone={p.active ? 'success' : 'danger'}>
                {p.active ? '公开在售' : '已隐藏停售'}
              </Badge>
            </div>

            {p.features.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {p.features.slice(0, 5).map((feat, idx) => (
                  <li key={idx}>{feat}</li>
                ))}
              </ul>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-hairline)', flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={() => openEditor(p)}>
                <Edit3 size={13} /> 编辑配置
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  try {
                    const res = await api.adminOpsSyncPlanQuotas(p.id);
                    notify({ tone: 'success', title: `已将 ${res.affected} 位「${p.name}」成员同步至最新并发与存储上限` });
                  } catch (err) {
                    notify({ tone: 'error', title: (err as Error).message });
                  }
                }}
              >
                <RefreshCw size={13} /> 同步存量配额
              </Button>
            </div>
          </article>
        ))}
      </div>

      {/* Studio Action Unit Economics Reference */}
      <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Coins size={17} style={{ color: 'var(--brand)' }} />
          <h2 style={{ margin: 0, fontSize: '1rem' }}>各创作能力标准积分消耗阶梯</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
          {Object.entries(costs).map(([key, val]) => (
            <div key={key} className="ms-admin-patrol-row">
              <div>
                <strong style={{ fontSize: '0.86rem' }}>{COST_LABELS[key] || key}</strong>
                <div className="ms-hint">{key}</div>
              </div>
              <Badge tone="brand">
                <span className="ms-tabular">{val} 积分</span>
              </Badge>
            </div>
          ))}
        </div>
      </section>

      {/* Plan Editor Modal */}
      <Modal
        open={Boolean(editing)}
        onOpenChange={(v) => { if (!v) setEditing(null); }}
        title={`编辑订阅方案「${editing?.name || ''}」`}
        description="修改立即写入数据库并同步生效于套餐展示页与新开通账户；老用户可通过「同步存量配额」一键对齐。"
      >
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editing) return;
            setSaving(true);
            try {
              await api.adminOpsUpdatePlan(editing.id, {
                name: fName.trim() || editing.name,
                priceCents: Math.max(0, Math.round(fPriceYuan * 100)),
                monthlyCredits: fMonthlyCredits,
                dailyCreditCap: fDailyCap,
                maxConcurrentTasks: fMaxConcurrent,
                maxStorageBytes: Math.max(64, fStorageMb) * 1024 * 1024,
                allowByok: fByok,
                active: fActive,
                features: fFeatures.split('\n').map((s) => s.trim()).filter(Boolean),
              });
              setEditing(null);
              notify({ tone: 'success', title: `方案「${fName}」配置已更新` });
              await load();
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            } finally {
              setSaving(false);
            }
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-name">方案名称</label>
              <input id="pl-name" className="ms-input" required value={fName} onChange={(e) => setFName(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-price">月费标价（元）</label>
              <input id="pl-price" className="ms-input" type="number" min={0} value={fPriceYuan} onChange={(e) => setFPriceYuan(Number(e.target.value))} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-mc">月度初始积分</label>
              <input id="pl-mc" className="ms-input" type="number" min={0} value={fMonthlyCredits} onChange={(e) => setFMonthlyCredits(Number(e.target.value))} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-dc">单日消耗上限</label>
              <input id="pl-dc" className="ms-input" type="number" min={0} value={fDailyCap} onChange={(e) => setFDailyCap(Number(e.target.value))} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-cc">最大并发任务数</label>
              <input id="pl-cc" className="ms-input" type="number" min={1} max={64} value={fMaxConcurrent} onChange={(e) => setFMaxConcurrent(Number(e.target.value))} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="pl-st">存储上限（MB）</label>
              <input id="pl-st" className="ms-input" type="number" min={64} value={fStorageMb} onChange={(e) => setFStorageMb(Number(e.target.value))} />
            </div>
          </div>
          <Switch label="允许配置个人 API Key（BYOK）" checked={fByok} onCheckedChange={setFByok} />
          <Switch label="在前端方案与订阅页公开展示" checked={fActive} onCheckedChange={setFActive} />
          <div className="ms-field">
            <label className="ms-label" htmlFor="pl-feat">方案权益亮点（每行一条）</label>
            <textarea id="pl-feat" className="ms-textarea" rows={4} value={fFeatures} onChange={(e) => setFFeatures(e.target.value)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setEditing(null)}>取消</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              <CheckCircle2 size={14} /> {saving ? '保存中…' : '保存方案配置'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
