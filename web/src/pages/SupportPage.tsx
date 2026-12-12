import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, HelpCircle, MessageSquare, Plus, Search, Send } from 'lucide-react';
import { api } from '../core/api';
import { usePersistentDraft } from '../core/draftStore';
import { useToast } from '../core/store';
import type { SupportTicket, TicketMessage } from '../core/types';
import { Badge, Button, EmptyState, formatRelativeTime } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { orbPlay } from '../orb/orbBridge';

const TICKET_STATUS_LABEL: Record<string, string> = {
  open: '待处理',
  in_progress: '处理中',
  answered: '已回复',
  resolved: '已解决',
  closed: '已关闭',
};

const TICKET_CAT_LABEL: Record<string, string> = {
  bug: '异常反馈',
  feature: '功能建议',
  billing: '账单方案',
  account: '账号问题',
  other: '其他咨询',
};

const TICKET_PRI_LABEL: Record<string, string> = {
  low: '低优先级',
  normal: '普通',
  high: '高优先级',
  urgent: '紧急',
};

const SUPPORT_FAQS = [
  {
    q: 'AI 提示模型服务未配置或调用超时怎么办？',
    a: '可前往「偏好设置 → 个人 API Key (BYOK)」填写您自己的中转站密钥，或联系管理员在「运营后台 → 模型集群」一键巡检并绑定可用模型。',
  },
  {
    q: '任务生成失败或手动停止后，扣除的积分会退回吗？',
    a: '会。系统采用原子预占机制，任务异常失败或未完成停止时，预占积分会自动原路退回，可在「积分与方案 → 账本流水」中随时核对。',
  },
  {
    q: '如何把对话生成的网页或图片快速导入其他工坊？',
    a: '在智能对话中生成 HTML/代码后点击代码块右上角「导入编程 IDE」；生成的图像会自动收纳进项目资产库，可在灵感白板与云端资产中直接复用。',
  },
  {
    q: '如何导出对话记录、配音字幕或个人账单？',
    a: '对话工坊支持导出 Markdown；配音台支持导出音频与 .srt 字幕；积分与方案页支持一键导出个人 CSV 账单。',
  },
];

const TICKET_STEPS: Array<{ id: string; label: string }> = [
  { id: 'open', label: '已提交' },
  { id: 'in_progress', label: '处理中' },
  { id: 'answered', label: '已回复' },
  { id: 'resolved', label: '已解决' },
];

function ticketStepIndex(status: string): number {
  if (status === 'resolved' || status === 'closed') return 3;
  if (status === 'answered') return 2;
  if (status === 'in_progress') return 1;
  return 0;
}

export function SupportPage() {
  const { notify } = useToast();
  const [faqQuery, setFaqQuery] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [subject, setSubject] = useState('');
  const { value: body, setValue: setBody, clear: clearBodyDraft } = usePersistentDraft('support:ticket-body');
  const [category, setCategory] = useState<SupportTicket['category']>('bug');
  const [priority, setPriority] = useState<SupportTicket['priority']>('normal');
  const [includeDiag, setIncludeDiag] = useState(true);

  const loadList = useCallback(async () => {
    try {
      const res = await api.listTickets();
      const list = res.tickets || [];
      setTickets(list);
      setActiveId((prev) => (prev && list.some((x) => x.id === prev) ? prev : list[0]?.id || ''));
    } catch {}
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!activeId) return;
    api
      .getTicketDetail(activeId)
      .then((res) => setMessages(res.messages || []))
      .catch(() => {});
  }, [activeId]);

  const handleCreate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    try {
      const res = await api.createTicket({
        subject: subject.trim(),
        body: body.trim(),
        category,
        priority,
        diagnostics: includeDiag
          ? {
              userAgent: navigator.userAgent,
              viewport: `${window.innerWidth}x${window.innerHeight}`,
              url: window.location.pathname,
              theme: document.documentElement.dataset.theme,
            }
          : undefined,
      });
      setCreateOpen(false);
      setSubject('');
      clearBodyDraft();
      orbPlay('mail');
      notify({ tone: 'success', title: '工单已提交，支持团队会尽快回复' });
      await loadList();
      setActiveId(res.ticket.id);
      setMessages(res.messages || []);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleReply = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!activeId || !reply.trim()) return;
    try {
      const res = await api.replyTicket(activeId, reply.trim());
      setReply('');
      orbPlay('mail');
      setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const activeTicket = tickets.find((t) => t.id === activeId);

  return (
    <div className="ms-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={68} elevated initialAction="mail" clickAction="wink" openQuickChat label="支持中心 AI 顾问" />
          <div>
            <h1>工单帮助</h1>
            <p>遇到问题或有新功能建议？随时提交附带基础运行环境信息的工单，或点击左侧星瓣先做自助排查。</p>
          </div>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> 提交新工单
        </Button>
      </div>

      {/* Self-Service FAQ Quick Triage */}
      <section className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: '0.96rem' }}>高频自助排查指南</strong>
          <div style={{ position: 'relative', width: 'min(260px, 100%)' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
            <input
              className="ms-input"
              style={{ paddingLeft: 30, paddingBlock: 6, fontSize: '0.84rem' }}
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="检索常见问题…"
              aria-label="检索常见问题"
            />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 8 }}>
          {SUPPORT_FAQS.filter((f) => {
            const q = faqQuery.trim().toLowerCase();
            return !q || `${f.q} ${f.a}`.toLowerCase().includes(q);
          }).map((f) => (
            <details key={f.q} className="ms-faq-item">
              <summary>{f.q}</summary>
              <p className="ms-hint" style={{ margin: '8px 0 0', lineHeight: 1.6 }}>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {tickets.length === 0 ? (
        <div className="ms-card ms-card-pad" style={{ maxWidth: 560, width: '100%', margin: '12px auto' }}>
          <EmptyState
            icon={<HelpCircle size={32} />}
            title="暂无提交记录"
            description="遇到使用问题、积分疑问或有新功能想法？提交工单后，支持团队会第一时间跟进回复。"
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus size={16} /> 提交新工单
              </Button>
            }
          />
        </div>
      ) : (
        <div className={`ms-master-detail ${mobileDetailOpen ? 'has-selection' : ''}`}>
          <div className="ms-card ms-master-pane" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>我的工单（{tickets.length}）</strong>
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                className="ms-card ms-card-interactive"
                style={{
                  padding: 12,
                  textAlign: 'left',
                  borderColor: t.id === activeId ? 'var(--brand)' : 'var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
                onClick={() => {
                  setActiveId(t.id);
                  setMobileDetailOpen(true);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <Badge tone={t.status === 'answered' || t.status === 'resolved' ? 'success' : t.status === 'closed' ? 'neutral' : 'brand'}>
                    {TICKET_STATUS_LABEL[t.status] || t.status}
                  </Badge>
                  <span className="ms-hint">{formatRelativeTime(t.updatedAt)}</span>
                </div>
                <strong style={{ fontSize: '0.92rem' }}>{t.subject}</strong>
              </button>
            ))}
          </div>

          <div className="ms-card ms-card-pad ms-detail-pane" style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 360 }}>
            {activeTicket ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ms-master-detail-back"
                  onClick={() => setMobileDetailOpen(false)}
                >
                  <ArrowLeft size={14} /> 返回工单列表
                </Button>
                <div style={{ borderBottom: '1px solid var(--border-hairline)', paddingBottom: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Badge tone="brand">{TICKET_CAT_LABEL[activeTicket.category] || activeTicket.category}</Badge>
                    <Badge>{TICKET_PRI_LABEL[activeTicket.priority] || activeTicket.priority}</Badge>
                    <Badge tone="info">{TICKET_STATUS_LABEL[activeTicket.status] || activeTicket.status}</Badge>
                  </div>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{activeTicket.subject}</h2>
                  <ol className="ms-ticket-stepper" aria-label="工单处理进度">
                    {TICKET_STEPS.map((st, idx) => {
                      const activeStep = ticketStepIndex(activeTicket.status);
                      const done = idx <= activeStep;
                      return (
                        <li key={st.id} className={done ? 'is-done' : ''}>
                          <span className="ms-step-dot" aria-hidden="true">
                            {done ? <CheckCircle2 size={12} /> : idx + 1}
                          </span>
                          <span>{st.label}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="ms-card"
                      style={{
                        padding: 12,
                        background: m.authorRole === 'admin' ? 'var(--brand-soft)' : 'var(--bg-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
                        <strong>{m.authorName} {m.authorRole === 'admin' ? '(官方支持)' : ''}</strong>
                        <span>{formatRelativeTime(m.createdAt)}</span>
                      </div>
                      <div style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>{m.body}</div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleReply} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="ms-input"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="补充说明或回复支持人员…"
                    aria-label="回复工单"
                  />
                  <Button type="submit" variant="primary" disabled={!reply.trim()}>
                    <Send size={15} /> 发送
                  </Button>
                </form>
              </>
            ) : (
              <EmptyState
                icon={<MessageSquare size={28} />}
                title="选择左侧工单查看沟通记录"
                description="每条工单支持多轮沟通，并可附带基础运行环境信息帮助快速定位问题。"
              />
            )}
          </div>
        </div>
      )}

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="提交支持工单">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tk-sub">问题或建议主题</label>
            <input id="tk-sub" className="ms-input" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="一句话描述遇到的现象" />
          </div>
          <div className="ms-form-grid-2">
            <div className="ms-field">
              <label className="ms-label" htmlFor="tk-cat">分类</label>
              <select id="tk-cat" className="ms-select" value={category} onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}>
                <option value="bug">故障反馈</option>
                <option value="feature">功能建议</option>
                <option value="billing">积分与方案</option>
                <option value="account">账号安全</option>
                <option value="other">其他</option>
              </select>
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tk-pri">优先级</label>
              <select id="tk-pri" className="ms-select" value={priority} onChange={(e) => setPriority(e.target.value as SupportTicket['priority'])}>
                <option value="low">低</option>
                <option value="normal">普通</option>
                <option value="high">高</option>
                <option value="urgent">紧急</option>
              </select>
            </div>
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tk-body">详细描述</label>
            <textarea id="tk-body" className="ms-textarea" required value={body} onChange={(e) => setBody(e.target.value)} placeholder="请描述操作步骤、预期结果与实际表现…" />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem' }}>
            <input type="checkbox" checked={includeDiag} onChange={(e) => setIncludeDiag(e.target.checked)} />
            附带基础运行环境信息（浏览器视口与页面路径，不含任何密钥）
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button type="submit" variant="primary">提交工单</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
