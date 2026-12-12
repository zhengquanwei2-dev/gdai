import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, invalidateApiCache } from '../core/api';
import { CreditReceipt, useCreditQuote } from '../core/billing';
import { useRouter, type AppRoute } from '../core/router';
import { useActiveTasks, useAuth, useBilling, useCapabilities, useProjects } from '../core/store';
import type { TaskItem } from '../core/types';
import { classifyTaskStudio, isTaskActive, taskStatusLabel } from '../studios/StudioTaskMonitor';
import { Modal } from '../ui/Modal';
import { Button, formatRelativeTime } from '../ui/Primitives';
import { OrbFigure, useOrbSdk } from './OrbFigure';
import type { InlineOrbElement } from './orbBridge';

const projectName = '快捷对话助手';
type Turn = { prompt: string; answer: string; task: TaskItem };

export default function OrbQuickChat({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { projects, refreshProjects } = useProjects();
  const { capabilitiesHealth, online } = useCapabilities();
  const { refreshBilling } = useBilling();
  const { activeTasks, refreshTasks } = useActiveTasks();
  const { route, navigate } = useRouter();
  const { label, total, available, insufficient, dailyExceeded } = useCreditQuote('chat');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [createdId, setCreatedId] = useState('');
  const pending = useRef<{ text: string; id: string } | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const face = useRef<InlineOrbElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const ready = useOrbSdk();

  // Never write a shortcut message to an arbitrary recent or shared project.
  const owned = projects.filter(p => !p.archived && (!p.ownerUserId || p.ownerUserId === user?.id));
  const current = route.page === 'studio' ? owned.find(p => p.id === route.projectId) : null;
  const target = current ?? owned.find(p => p.title === projectName);
  const projectId = createdId || target?.id;
  const title = createdId ? projectName : target?.title || projectName;
  const text = input.trim();
  const quoteKey = JSON.stringify([projectId, total, text]);
  const confirming = confirmation === quoteKey;
  const activeCount = activeTasks.filter(t => isTaskActive(t.state)).length;
  const unavailable = !online ? '当前离线，请联网后再发送'
    : capabilitiesHealth && !capabilitiesHealth.chatReady ? '对话服务暂不可用，请检查模型设置'
    : total == null || available == null ? '暂时无法确认费用，请刷新报价'
    : insufficient ? '积分不足' : dailyExceeded ? '超出今日额度' : '';
  const canSend = user && text && !busy && !unavailable;

  useEffect(() => () => inFlight.current?.abort(), []);
  useEffect(() => {
    if (confirmation && (!confirming || unavailable)) setConfirmation('');
  }, [confirmation, confirming, unavailable]);
  useEffect(() => {
    if (!ready) return;
    if (busy) face.current?.startWaiting?.('bloom');
    else face.current?.play?.(error ? 'refuse' : turns.length ? 'success' : 'wink');
  }, [ready, busy, error, turns.length]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);

  function go(to: AppRoute) {
    onClose();
    navigate(to);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!canSend || inFlight.current) return;
    if (!confirming) {
      setConfirmation(quoteKey);
      setError('');
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    const { signal } = controller;
    setBusy(true);
    setConfirmation('');
    let submitted = false;
    try {
      if (pending.current?.text !== text) pending.current = { text, id: crypto.randomUUID() };
      const requestId = pending.current.id;
      let id = projectId;
      if (!id) {
        const project = await api.createProject({ title: projectName, category: '默认分类', requestId });
        if (signal.aborted) return;
        id = project.id;
        setCreatedId(id);
        void refreshProjects();
      }
      const previous = turns.at(-1)?.task;
      const task = await api.sendMessage(id, {
        content: text, mode: 'chat', requestId, options: { sourceStudio: 'chat' },
        conversationId: previous?.projectId === id ? previous.conversationId ?? undefined : undefined,
      });
      if (signal.aborted) return;
      submitted = true;
      pending.current = null;
      setInput('');
      void refreshTasks();
      setTurns(prev => [...prev.slice(-19), { prompt: text, answer: '正在整理回复…', task }]);
      const update = (answer: string, next: TaskItem) => {
        setTurns(prev => prev.map(t => t.task.id === task.id ? { ...t, answer, task: next } : t));
      };

      const deadline = Date.now() + 75_000;
      while (!signal.aborted && Date.now() < deadline) {
        await new Promise(resolve => window.setTimeout(resolve, 850));
        if (signal.aborted) return;
        const detail = await api.getProject(id, {
          conversationId: task.conversationId || undefined, messageLimit: 24,
        }, signal);
        if (signal.aborted) return;
        const next = detail.tasks.find(t => t.id === task.id);
        if (!next) continue;
        if (isTaskActive(next.state)) {
          if (next.partial) update(next.partial, next);
          continue;
        }
        const answer = detail.messages.find(m => m.taskId === task.id && m.role === 'assistant')?.content;
        update(next.state === 'done' ? answer || next.partial || '回复已生成，可在项目对话中查看。'
          : next.message || '任务未完成，请查看任务记录和积分明细。', next);
        if (next.state !== 'done') setError('本次对话未完成');
        return;
      }
      if (!signal.aborted) setError('任务仍在后台处理，可在项目对话中查看进度。');
    } catch (err) {
      if (!signal.aborted) setError(submitted ? '暂时无法获取回复，请前往项目查看任务进度。'
        : err instanceof Error ? err.message : '发送失败，请稍后重试。');
    } finally {
      if (!signal.aborted) {
        inFlight.current = null;
        setBusy(false);
        if (submitted) {
          invalidateApiCache('/api/billing');
          void refreshBilling();
          void refreshTasks();
        }
      }
    }
  }

  return (
    <Modal open onOpenChange={open => { if (!open) onClose(); }} title="小果冻快捷对话"
      description="查看任务和积分、调整设置都免费。发送前会请你确认本次对话费用。">
      <div className="gd-quick-orb">
        <div className="gd-quick-orb-tools">
          <OrbFigure size={52} ready={ready} elementRef={face} />
          <div>
            <strong>{activeCount ? activeCount + ' 个任务正在处理' : '当前没有进行中的任务'}</strong>
            <div>
              <button type="button" aria-expanded={tasksOpen} aria-controls="orb-recent-tasks" onClick={() => {
                if (!tasksOpen) void refreshTasks();
                setTasksOpen(!tasksOpen);
              }}>任务记录</button>
              <button type="button" onClick={() => go({ page: 'billing' })}>积分明细</button>
              <button type="button" onClick={() => go({ page: 'settings', section: 'mascot' })}>小果冻设置</button>
              {projectId && <button type="button" onClick={() => go({ page: 'studio', projectId, studio: 'chat' })}>打开项目对话</button>}
            </div>
          </div>
        </div>
        <div id="orb-recent-tasks" className="gd-quick-orb-tasks" hidden={!tasksOpen}>
          {tasksOpen && (activeTasks.length ? activeTasks.map(task => (
            <button type="button" key={task.id} onClick={() => go({
              page: 'studio', projectId: task.projectId, studio: classifyTaskStudio(task),
            })}>
              <strong>{task.projectTitle || '打开项目'} · {taskStatusLabel(task)}</strong>
              <span>{task.title || task.message}</span>
              <span className="ms-hint">{formatRelativeTime(task.updatedAt)} · <CreditReceipt taskId={task.id} state={task.state} /></span>
            </button>
          )) : <span className="ms-hint">暂无任务记录</span>)}
        </div>
        {turns.length > 0 && <div className="gd-quick-orb-history" ref={log} role="log" aria-label="快捷对话记录">
          {turns.map(({ prompt, answer, task }) => <article key={task.id}>
            <p>{prompt}</p>
            <p>{answer}</p>
            <CreditReceipt taskId={task.id} state={task.state} className="ms-hint" />
          </article>)}
        </div>}
        <form onSubmit={send}>
          <textarea className="ms-textarea" aria-label="快捷对话内容" rows={3} maxLength={32000}
            placeholder="例如，帮我把下面的介绍改成三句话…" value={input}
            readOnly={busy || confirming} onChange={e => { setConfirmation(''); setInput(e.target.value); }} />
          <span className="ms-hint">{projectId ? '对话将保存在' : '确认后会新建项目'}「{title}」</span>
          <strong role="status">{confirming && '确认本次对话费用 · '}{label}{available != null && ' · 可用 ' + available.toLocaleString() + ' 积分'}</strong>
          {(unavailable || error) && <span role="alert">{unavailable || error}</span>}
          <div className="gd-quick-orb-actions">
            {(total == null || available == null) && <Button type="button" variant="secondary" onClick={() => void refreshBilling()}>刷新报价</Button>}
            {confirming && <Button type="button" variant="secondary" onClick={() => setConfirmation('')}>取消</Button>}
            <Button type="submit" variant="primary" disabled={!canSend}
              onClick={event => { if (event.detail > 1) event.preventDefault(); }}>
              {busy ? '正在回复…' : confirming ? '确认发送' : '发送'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
