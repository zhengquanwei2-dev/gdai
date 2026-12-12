import { randomUUID, createHash } from 'node:crypto';
import { db, id, now, fail, projectDir, single, touch, tx } from './store.mjs';
import { captureModelSelection, taskSettings, redactSecrets } from './provider-registry.mjs';
import { scheduleResource, cancelQueuedResource } from './resource-queue.mjs';
import { notifyProject } from './task-events.mjs';
import { body, json } from './http.mjs';
import { applyWorkflowAssistant, assistantApplication } from './workflow-assistant-apply.mjs';
import {
  TASK_CREDIT_COSTS,
  ensureQuotaAccount,
  releaseCredits,
  reserveCredits,
  settleCredits,
} from './domains/billing.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS workflow_assistant_tasks(
  id TEXT PRIMARY KEY, projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
  requestId TEXT NOT NULL, fingerprint TEXT NOT NULL, state TEXT NOT NULL, phase TEXT NOT NULL,
  message TEXT NOT NULL, params TEXT NOT NULL, draft TEXT NOT NULL, result TEXT,
  createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, UNIQUE(projectId,requestId));
CREATE TABLE IF NOT EXISTS workflow_assistant_events(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
  taskId TEXT NOT NULL REFERENCES workflow_assistant_tasks ON DELETE CASCADE,
  document TEXT NOT NULL, createdAt TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS assistant_project_history ON workflow_assistant_tasks(projectId,createdAt DESC,id DESC);
CREATE INDEX IF NOT EXISTS assistant_event_history ON workflow_assistant_events(taskId,seq);`);

const active = new Map(), watchers = new Map();
const terminal = new Set(['done', 'failed', 'stopped', 'interrupted']);
let runner;
export function setWorkflowAssistantRunner(value) { runner = value; }
function raw(projectId, taskId) {
  projectDir(projectId);
  const task = db.prepare('SELECT * FROM workflow_assistant_tasks WHERE projectId=? AND id=?').get(projectId, taskId);
  if (!task) fail('工作流助手任务不存在', 404);
  return task;
}
export function publicWorkflowAssistantTask(task) {
  const { params, fingerprint, draft, result, ...item } = task;
  const input = JSON.parse(params);
  const seq = db.prepare('SELECT max(seq) AS seq FROM workflow_assistant_events WHERE taskId=?').get(task.id).seq || 0;
  return { ...item, kind: 'workflow-assistant', request: input.request,
    modelSelection: { chat: input.providerSnapshot.chat }, baseRevision: input.baseRevision ?? null,
    workflowId: input.workflowId || null, draft: JSON.parse(draft), result: result ? JSON.parse(result) : null, lastEventId: seq,
    application: assistantApplication(task.id) };
}
export function workflowAssistantTask(projectId, taskId) { return publicWorkflowAssistantTask(raw(projectId, taskId)); }
export function listWorkflowAssistantTasks(projectId, requestId) {
  projectDir(projectId);
  return db.prepare('SELECT * FROM workflow_assistant_tasks WHERE projectId=?' + (requestId ? ' AND requestId=?' : '') + ' ORDER BY createdAt DESC,id DESC LIMIT 100')
    .all(projectId, ...(requestId ? [requestId] : [])).map(publicWorkflowAssistantTask);
}
function append(task, event) {
  const time = now();
  const draft = JSON.parse(raw(task.projectId, task.id).draft);
  if (event.type === 'header') draft.name = event.name;
  if (event.type === 'node') { draft.graph[event.id] = event.node; if (event.binding) draft.bindings[event.id] = event.binding; }
  if (event.type === 'finish') Object.assign(draft, { requirements: event.requirements, summary: event.summary, issues: event.issues, notes: event.notes });
  let seq;
  tx(() => {
    if (event.type === 'phase') db.prepare("UPDATE workflow_assistant_tasks SET phase='planning',message=? WHERE id=?").run(event.message, task.id);
    db.prepare('UPDATE workflow_assistant_tasks SET draft=?,updatedAt=? WHERE id=?').run(JSON.stringify(draft), time, task.id);
    seq = Number(db.prepare('INSERT INTO workflow_assistant_events(projectId,taskId,document,createdAt) VALUES(?,?,?,?)').run(task.projectId, task.id, JSON.stringify(event), time).lastInsertRowid);
  });
  const value = { ...event, taskId: task.id, seq, createdAt: time };
  for (const listener of watchers.get(task.id) || []) listener(value);
  notifyProject(task.projectId);
  return value;
}
function change(task, state, phase, message, result) {
  db.prepare('UPDATE workflow_assistant_tasks SET state=?,phase=?,message=?,result=coalesce(?,result),updatedAt=? WHERE id=?')
    .run(state, phase, message, result ? JSON.stringify(result) : null, now(), task.id);
  append(task, { type: 'status', state, phase, message });
}
export function submitWorkflowAssistant(projectId, value) {
  projectDir(projectId);
  const request = typeof value.request === 'string' ? value.request.trim() : '';
  if (!request || request.length > 3200) fail('请填写 1 至 3200 字的工作流需求');
  const requestId = value.requestId || randomUUID();
  if (typeof requestId !== 'string' || !/^[\w-]{8,128}$/.test(requestId)) fail('请求标识无效');
  const requested = { request, currentGraph: value.currentGraph || null, modelSelection: value.modelSelection || null,
    baseRevision: value.baseRevision ?? null, workflowId: value.workflowId || null };
  const fingerprint = createHash('sha256').update(JSON.stringify(requested)).digest('hex');
  const previous = db.prepare('SELECT * FROM workflow_assistant_tasks WHERE projectId=? AND requestId=?').get(projectId, requestId);
  if (previous) { if (previous.fingerprint !== fingerprint) fail('同一请求标识对应不同需求，请使用新的请求标识', 409); return publicWorkflowAssistantTask(previous); }
  if (db.prepare("SELECT count(*) AS n FROM workflow_assistant_tasks WHERE projectId=? AND state IN ('queued','running')").get(projectId).n >= 8) fail('工作流助手等待任务过多，请完成或取消部分任务', 429);
  const providerSnapshot = captureModelSelection(projectId, value.modelSelection, 'chat');
  const config = taskSettings(providerSnapshot);
  if (!config.chat.baseUrl || !config.chat.model) fail('请先配置可用的对话模型', 422);
  const assets = db.prepare("SELECT id,name FROM assets WHERE projectId=? AND mime IN ('image/png','image/jpeg','image/webp') ORDER BY createdAt DESC,id DESC LIMIT 40").all(projectId);
  const key = id(), time = now();
  const ownerUserId = single('projects', projectId)?.ownerUserId || null;
  let ledgerHold = null;
  if (ownerUserId && process.env.MOSHU_BILLING_ENFORCE !== '0') {
    ledgerHold = reserveCredits({
      userId: ownerUserId,
      projectId,
      taskId: key,
      amount: TASK_CREDIT_COSTS['workflow-assistant'] ?? 6,
      reason: '工作流 AI 助手搭建',
      idempotencyKey: `wf-assistant:${projectId}:${requestId}`,
      metadata: { studio: 'workflow-assistant' },
    });
  }
  const storedParams = {
    ...requested,
    providerSnapshot,
    assets,
    ...(ledgerHold?.ledgerId
      ? { creditLedgerId: ledgerHold.ledgerId, reservedCredits: ledgerHold.amount }
      : {}),
  };
  try {
    db.prepare('INSERT INTO workflow_assistant_tasks VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(key, projectId, requestId, fingerprint,
      'queued', 'queued', '等待空闲执行位置', JSON.stringify(storedParams), JSON.stringify({ name: '', graph: {}, bindings: {} }), null, time, time);
  } catch (err) {
    if (ledgerHold?.ledgerId) {
      try { releaseCredits({ ledgerId: ledgerHold.ledgerId, reason: '工作流助手任务创建失败，自动退回预占积分' }); } catch {}
    }
    throw err;
  }
  touch(projectId); notifyProject(projectId); enqueue(key);
  return workflowAssistantTask(projectId, key);
}
function enqueue(taskId) {
  const task = db.prepare('SELECT * FROM workflow_assistant_tasks WHERE id=?').get(taskId);
  if (!task || task.state !== 'queued') return;
  const ownerUserId = single('projects', task.projectId)?.ownerUserId || '';
  const acct = ownerUserId ? ensureQuotaAccount(ownerUserId) : null;
  const userLimit = Number(acct?.maxConcurrentTasks || 0);
  void scheduleResource('workflow-assistant:' + task.id, ['workflow-assistant-project:' + task.projectId], () => execute(task.id), ({ position, reason }) => {
    const current = db.prepare('SELECT state,message FROM workflow_assistant_tasks WHERE id=?').get(task.id);
    const message = reason + '（第 ' + position + ' 位）';
    if (current?.state === 'queued' && current.message !== message) change(task, 'queued', 'queued', message);
  }, { userId: ownerUserId, userLimit }).catch(error => {
    const current = db.prepare('SELECT state FROM workflow_assistant_tasks WHERE id=?').get(task.id);
    if (current && !terminal.has(current.state)) change(task, 'failed', 'failed', redactSecrets(error.message));
  });
}
async function execute(taskId) {
  const task = db.prepare('SELECT * FROM workflow_assistant_tasks WHERE id=?').get(taskId);
  if (!task || task.state !== 'queued') return;
  const controller = new AbortController(); active.set(task.id, controller);
  let config;
  let creditLedgerId = null;
  try {
    const input = JSON.parse(task.params);
    creditLedgerId = input.creditLedgerId || null;
    config = taskSettings(input.providerSnapshot);
    change(task, 'running', 'planning', '正在规划工作流');
    if (!runner) throw Error('工作流助手执行器尚未就绪');
    const result = await runner({ input, config, signal: controller.signal, emit: event => {
      if (!controller.signal.aborted) append(task, event);
    } });
    if (controller.signal.aborted) throw Error('已停止');
    if (creditLedgerId) {
      try { settleCredits({ ledgerId: creditLedgerId, metadata: { workflowAssistantTaskId: task.id } }); } catch {}
    }
    change(task, 'done', 'done', '工作流设计已完成，请检查资源后保存或运行。', result);
  } catch (error) {
    const stopped = controller.signal.aborted;
    if (creditLedgerId) {
      try {
        releaseCredits({
          ledgerId: creditLedgerId,
          reason: stopped ? '工作流助手已停止，退回预占积分' : '工作流助手执行失败，自动退回预占积分',
        });
      } catch {}
    }
    const message = stopped ? '已停止，已生成的草稿仍可查看。' : redactSecrets(error.message, [config?.chat?.apiKey], 500);
    append(task, { type: 'error', message });
    change(task, stopped ? 'stopped' : 'failed', stopped ? 'stopped' : 'failed', message);
  } finally { active.delete(task.id); }
}
export function stopWorkflowAssistant(projectId, taskId) {
  const task = raw(projectId, taskId);
  if (task.state === 'queued') {
    try {
      const p = JSON.parse(task.params);
      if (p.creditLedgerId) releaseCredits({ ledgerId: p.creditLedgerId, reason: '排队工作流助手已取消，退回预占积分' });
    } catch {}
    change(task, 'stopped', 'stopped', '已取消排队，尚未请求模型。');
    cancelQueuedResource('workflow-assistant:' + taskId);
  }
  else if (task.state === 'running') {
    active.get(task.id)?.abort();
    change(task, 'running', 'stopping', '正在停止，草稿会保留。');
  }
  return workflowAssistantTask(projectId, taskId);
}
export function recoverWorkflowAssistants() {
  for (const task of db.prepare("SELECT * FROM workflow_assistant_tasks WHERE state='running'").all()) {
    try {
      const p = JSON.parse(task.params);
      if (p.creditLedgerId) releaseCredits({ ledgerId: p.creditLedgerId, reason: '应用重启中断工作流助手，自动退回预占积分' });
    } catch {}
    change(task, 'interrupted', 'interrupted', '应用中断了这次搭建，已保留草稿；不会自动再次请求模型。');
  }
  for (const task of db.prepare("SELECT id FROM workflow_assistant_tasks WHERE state='queued' ORDER BY createdAt,id").all()) enqueue(task.id);
}
export function workflowAssistantEvents(projectId, taskId, after = 0) {
  raw(projectId, taskId);
  if (!Number.isSafeInteger(after) || after < 0) fail('事件位置无效');
  return db.prepare('SELECT * FROM workflow_assistant_events WHERE taskId=? AND seq>? ORDER BY seq').all(taskId, after)
    .map(({ seq, document, createdAt }) => ({ ...JSON.parse(document), seq, taskId, createdAt }));
}
function stream(req, res, task, after = 0) {
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  const write = event => {
    if (res.destroyed || res.writableEnded) return;
    if (res.writableLength > 1024 * 1024) return res.destroy();
    res.write(JSON.stringify(event) + '\n');
  };
  write({ type: 'task', taskId: task.id, requestId: task.requestId });
  for (const event of workflowAssistantEvents(task.projectId, task.id, after)) write(event);
  if (terminal.has(raw(task.projectId, task.id).state)) { res.end(); return; }
  const group = watchers.get(task.id) || new Set();
  const listener = event => { write(event); if (event.type === 'status' && terminal.has(event.state)) res.end(); };
  group.add(listener); watchers.set(task.id, group);
  const heartbeat = setInterval(() => write({ type: 'heartbeat', taskId: task.id }), 15000);
  res.once('close', () => { clearInterval(heartbeat); group.delete(listener); if (!group.size) watchers.delete(task.id); });
  // Closing a view only unsubscribes. Cancellation is an explicit task operation.
}
export async function handleWorkflowAssistantJobs(req, res, projectId, rest, validate) {
  const url = new URL(req.url, 'http://localhost');
  const match = /^workflow-assistant\/tasks(?:\/([a-f\d-]{36})(?:\/(events|stop|apply))?)?$/.exec(rest);
  if (rest === 'workflow-assistant' && req.method === 'POST') {
    const input = await body(req, 512 * 1024); validate(input);
    const task = submitWorkflowAssistant(projectId, input); stream(req, res, task); return true;
  }
  if (!match) return false;
  const [, taskId, action] = match;
  if (!taskId && req.method === 'POST') {
    const input = await body(req, 512 * 1024); validate(input);
    json(res, submitWorkflowAssistant(projectId, input), 202); return true;
  }
  if (!taskId && req.method === 'GET') { json(res, { tasks: listWorkflowAssistantTasks(projectId, url.searchParams.get('requestId')) }); return true; }
  if (taskId && !action && req.method === 'GET') { json(res, workflowAssistantTask(projectId, taskId)); return true; }
  if (taskId && action === 'stop' && req.method === 'POST') { json(res, stopWorkflowAssistant(projectId, taskId)); return true; }
  if (taskId && action === 'apply' && req.method === 'POST') { json(res, applyWorkflowAssistant(projectId, taskId)); return true; }
  if (taskId && action === 'events' && req.method === 'GET') {
    const after = Number(url.searchParams.get('after') || 0);
    if (!Number.isSafeInteger(after) || after < 0) fail('事件位置无效');
    stream(req, res, workflowAssistantTask(projectId, taskId), after); return true;
  }
  return false;
}
