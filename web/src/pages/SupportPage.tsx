import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronDown, MessageSquare, Plus, RefreshCw, Search, Send } from 'lucide-react';
import { api } from '../core/api';
import { usePersistentDraft } from '../core/draftStore';
import { routeToPath, useRouter } from '../core/router';
import { useAuth, useNotifications, useToast } from '../core/store';
import type { SupportTicket, TicketMessage } from '../core/types';
import { orbPlay } from '../orb/orbBridge';
import { Modal } from '../ui/Modal';
import { Badge, Button, formatRelativeTime } from '../ui/Primitives';
import questions from '../../../server/public/questions.json';
import './support.css';
import './accountMotion.css';

const statuses = {
  open: '待处理',
  in_progress: '处理中',
  answered: '已回复',
  resolved: '已解决',
  closed: '已关闭',
} satisfies Record<SupportTicket['status'], string>;

const categories = {
  bug: '故障反馈',
  feature: '功能建议',
  billing: '积分与方案',
  account: '账号安全',
  other: '其他咨询',
} satisfies Record<SupportTicket['category'], string>;

const priorities = {
  low: '低',
  normal: '普通',
  high: '高',
  urgent: '紧急',
} satisfies Record<SupportTicket['priority'], string>;

function matches(text: string, query: string) {
  const content = text.toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every((word) => content.includes(word));
}

export function SupportPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') || '');
  const [expanded, setExpanded] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const results = questions.filter(({ question, answer, keywords }) => matches(`${question} ${answer} ${keywords}`, query));
  const searching = Boolean(query.trim());
  const showAll = searching || expanded || !user;

  function signIn() {
    const url = new URL(location.href);
    if (query.trim()) url.searchParams.set('q', query.trim());
    else url.searchParams.delete('q');
    navigate('/auth?returnTo=' + encodeURIComponent(url.pathname + url.search + url.hash));
  }

  const content = (
    <>
      {!user && (
        <nav className="gd-help-nav" aria-label="返回创作">
          <a href={routeToPath({ page: 'home' })}><img src="/brand.svg" width={32} height={32} alt="" />果冻 AI</a>
          <a href={routeToPath({ page: 'discover' })}>发现</a>
        </nav>
      )}
      <header className="ms-page-head">
        <h1>{user ? '工单帮助' : '帮助中心'}</h1>
        {user ? (
          <Button variant="primary" onClick={() => setCreateOpen(true)}><Plus size={17} /> 提交新工单</Button>
        ) : (
          <Button variant="primary" onClick={signIn}><MessageSquare size={17} /> 登录查看工单</Button>
        )}
      </header>
      <section aria-label="常见问题" className="gd-help-faq">
        <label className="gd-help-search">
          <Search size={19} aria-hidden="true" />
          <input
            className="ms-input" type="search" aria-label="检索常见问题" placeholder="搜索常见问题，如草稿、积分、分享"
            value={query} onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {searching && (
          <div className="gd-help-results" role="status">
            <span key={results.length}>{results.length ? `找到 ${results.length} 个问题` : '未找到相关问题，试试其他关键词或提交工单。'}</span>
            <Button size="sm" variant="ghost" onClick={() => setQuery('')}>清空搜索</Button>
          </div>
        )}
        <div className="gd-help-questions">
          {(showAll ? results : results.slice(0, 4)).map(({ question, answer }) => (
            <details key={question}>
              <summary>{question}<ChevronDown size={16} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        {!searching && user && (
          <Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起更多问题' : '查看全部常见问题'}
          </Button>
        )}
      </section>
      {user ? (
        <TicketInbox key={user.id} userId={user.id} createOpen={createOpen} setCreateOpen={setCreateOpen} />
      ) : (
        <p className="gd-help-contact">遇到登录问题？<a href="mailto:811665429@qq.com">邮件联系客服</a></p>
      )}
    </>
  );
  return user
    ? <div className="ms-page gd-help">{content}</div>
    : <main className="ms-page gd-help gd-help-public">{content}</main>;
}

function TicketInbox({ userId, createOpen, setCreateOpen }: {
  userId: string;
  createOpen: boolean;
  setCreateOpen: (open: boolean) => void;
}) {
  const { notifications } = useNotifications();
  const latestNotice = notifications.find((item) => item.kind === 'ticket')?.id;
  const [query, setQuery] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState('');
  const [mobileDetail, setMobileDetail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const detailRef = useRef<HTMLDivElement>(null);
  const matchesQuery = tickets.filter((ticket) => matches(
    `${ticket.subject} ${categories[ticket.category]} ${statuses[ticket.status]} ${ticket.id}`, query,
  ));
  const active = matchesQuery.find((ticket) => ticket.id === selected) ?? matchesQuery[0];

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    api.listTickets()
      .then((result) => {
        if (current) setTickets(result.tickets);
      })
      .catch((err) => {
        if (current) setError(err.message || '暂时无法读取工单。');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [revision, latestNotice]);

  function select(id: string) {
    setSelected(id);
    setMobileDetail(true);
    requestAnimationFrame(() => {
      detailRef.current?.focus({ preventScroll: true });
      detailRef.current?.scrollIntoView({ block: 'nearest' });
    });
  }

  function update(ticket: SupportTicket) {
    setTickets((previous) => [ticket, ...previous.filter((item) => item.id !== ticket.id)]);
    setRevision((version) => version + 1);
  }

  return (
    <section className="gd-tickets" aria-labelledby="gd-ticket-heading">
      <div className="gd-tickets-head">
        <h2 id="gd-ticket-heading">我的工单</h2>
        <Button
          variant="ghost" size="sm" disabled={loading} aria-label="刷新工单进度"
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={15} aria-hidden="true" /> {loading ? '更新中…' : '刷新进度'}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !tickets.length && <p className="gd-tickets-empty">还没有工单。提交后可以在这里查看进度和回复。</p>}
      {tickets.length > 0 && (
        <div className={`ms-master-detail${mobileDetail && active ? ' has-selection' : ''}`}>
          <div className="ms-master-pane">
            <input
              className="ms-input" type="search" aria-label="搜索我的工单" placeholder="搜索主题、分类或状态"
              value={query} onChange={(event) => { setQuery(event.target.value); setMobileDetail(false); }}
            />
            {!matchesQuery.length && <p role="status">没有符合条件的工单。</p>}
            <div className="gd-ticket-list">
              {matchesQuery.map((ticket) => (
                <button key={ticket.id} type="button" onClick={() => select(ticket.id)} aria-current={ticket.id === active?.id}>
                  <strong>{ticket.subject}</strong>
                  <span>
                    <Badge tone={ticket.status === 'answered' ? 'success' : ticket.status === 'closed' ? 'neutral' : 'brand'}>
                      {statuses[ticket.status]}
                    </Badge>
                    <time dateTime={ticket.updatedAt}>{formatRelativeTime(ticket.updatedAt)}</time>
                  </span>
                </button>
              ))}
            </div>
          </div>
          {active && (
            <div className="ms-detail-pane" tabIndex={-1} ref={detailRef}>
              <Button className="ms-master-detail-back" variant="ghost" size="sm" onClick={() => setMobileDetail(false)}>
                <ArrowLeft size={16} /> 返回工单列表
              </Button>
              <TicketDetail key={active.id} ticket={active} revision={revision} update={update} />
            </div>
          )}
        </div>
      )}
      <CreateTicket
        userId={userId} open={createOpen} setOpen={setCreateOpen}
        onCreated={(ticket) => {
          setQuery('');
          update(ticket);
          select(ticket.id);
        }}
      />
    </section>
  );
}

function TicketDetail({ ticket, revision, update }: {
  ticket: SupportTicket;
  revision: number;
  update: (ticket: SupportTicket) => void;
}) {
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [sending, setSending] = useState(false);
  const { value: reply, setValue: setReply, clear } = usePersistentDraft(`support:${ticket.userId}:reply:${ticket.id}`);
  const list = useRef<HTMLDivElement>(null);
  const { notify } = useToast();
  const finished = ticket.status === 'closed' || ticket.status === 'resolved';
  const steps: SupportTicket['status'][] = ['open', 'in_progress', 'answered', ticket.status === 'closed' ? 'closed' : 'resolved'];

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    api.getTicketDetail(ticket.id)
      .then((result) => {
        if (current) setMessages(result.messages);
      })
      .catch((err) => {
        if (current) setError(err.message || '暂时无法读取沟通记录。');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [ticket.id, ticket.updatedAt, revision, retry]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !reply.trim()) return;
    setSending(true);
    try {
      const { message } = await api.replyTicket(ticket.id, reply.trim());
      clear();
      setMessages((previous) => [...previous, message]);
      update({ ...ticket, status: 'open', updatedAt: message.createdAt });
      orbPlay('mail');
    } catch (err) {
      notify({ tone: 'error', title: '回复发送失败', description: (err as Error).message });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div>
        <h3>{ticket.subject}</h3>
        <p className="gd-ticket-meta">{categories[ticket.category]}　优先级 {priorities[ticket.priority]}　{formatRelativeTime(ticket.updatedAt)}更新</p>
      </div>
      <ol className="gd-ticket-progress" aria-label="工单处理进度">
        {steps.map((step) => (
          <li key={step} aria-current={step === ticket.status ? 'step' : undefined}>{statuses[step]}</li>
        ))}
      </ol>
      {error && (
        <div className="gd-help-results" role="alert">
          {error}
          <Button size="sm" onClick={() => setRetry((value) => value + 1)}>重新加载</Button>
        </div>
      )}
      {loading && messages.length === 0 && <p role="status">正在读取沟通记录…</p>}
      <div ref={list} className="gd-ticket-messages" role="log" aria-label="工单沟通记录" aria-busy={loading}>
        {messages.map((message) => {
          const support = message.authorId !== ticket.userId && message.authorRole === 'admin';
          return (
            <article key={message.id} className={support ? 'is-support' : undefined}>
              <header>
                <strong>{support ? `官方支持 · ${message.authorName}` : message.authorName}</strong>
                <time dateTime={message.createdAt} title={new Date(message.createdAt).toLocaleString()}>{formatRelativeTime(message.createdAt)}</time>
              </header>
              <p>{message.body}</p>
            </article>
          );
        })}
      </div>
      <form className="gd-ticket-reply" onSubmit={send} aria-busy={sending}>
        <textarea
          className="ms-textarea" rows={2} maxLength={6000} required disabled={sending} value={reply}
          onChange={(event) => setReply(event.target.value)} placeholder="补充说明或回复支持人员" aria-label="回复工单"
        />
        <Button type="submit" variant="primary" disabled={!reply.trim() || sending}>
          <Send size={15} /> {sending ? '发送中…' : finished ? '重新打开并回复' : '发送'}
        </Button>
      </form>
    </>
  );
}

function CreateTicket({ userId, open, setOpen, onCreated }: {
  userId: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  onCreated: (ticket: SupportTicket) => void;
}) {
  const { notify } = useToast();
  const { value: subject, setValue: setSubject, clear: clearSubject } = usePersistentDraft(`support:${userId}:subject`);
  const { value: body, setValue: setBody, clear: clearBody } = usePersistentDraft(`support:${userId}:ticket-body`);
  const [category, setCategory] = useState<SupportTicket['category']>('bug');
  const [priority, setPriority] = useState<SupportTicket['priority']>('normal');
  const [includeDiag, setIncludeDiag] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting || !subject.trim() || !body.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const { ticket } = await api.createTicket({
        subject: subject.trim(),
        body: body.trim(),
        category,
        priority,
        diagnostics: includeDiag ? {
          userAgent: navigator.userAgent,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          url: location.pathname,
          theme: document.documentElement.dataset.theme,
        } : undefined,
      });
      clearSubject();
      clearBody();
      setCategory('bug');
      setPriority('normal');
      setIncludeDiag(false);
      setOpen(false);
      onCreated(ticket);
      orbPlay('mail');
      notify({ tone: 'success', title: '工单已提交' });
    } catch (err) {
      setError((err as Error).message || '提交失败，请重试。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open} onOpenChange={(next) => { if (!submitting) setOpen(next); }}
      title="提交支持工单" description="请写下遇到的问题或建议。"
    >
      <form className="gd-ticket-form" onSubmit={submit} aria-busy={submitting}>
        <fieldset disabled={submitting}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tk-sub">工单主题</label>
            <input
              id="tk-sub" className="ms-input" required maxLength={140} value={subject}
              onChange={(event) => setSubject(event.target.value)} placeholder="用一句话描述问题"
            />
          </div>
          <div className="ms-form-grid-2">
            <div className="ms-field">
              <label className="ms-label" htmlFor="tk-cat">分类</label>
              <select id="tk-cat" className="ms-select" value={category} onChange={(event) => setCategory(event.target.value as SupportTicket['category'])}>
                {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tk-pri">优先级</label>
              <select id="tk-pri" className="ms-select" value={priority} onChange={(event) => setPriority(event.target.value as SupportTicket['priority'])}>
                {Object.entries(priorities).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tk-body">详细描述</label>
            <textarea
              id="tk-body" className="ms-textarea" rows={5} required maxLength={6000} value={body}
              onChange={(event) => setBody(event.target.value)} placeholder="操作步骤、预期结果和实际表现"
            />
          </div>
          <label className="gd-ticket-diag">
            <input type="checkbox" checked={includeDiag} onChange={(event) => setIncludeDiag(event.target.checked)} />
            附带浏览器信息、窗口尺寸、页面路径和主题
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="gd-ticket-actions">
            <Button onClick={() => setOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={!subject.trim() || !body.trim()}>{submitting ? '提交中…' : '提交工单'}</Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
