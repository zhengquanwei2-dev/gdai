import { db, projectDir, publicTask, single } from './store.mjs';
import { notifyUser } from './domains/observability.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS task_events(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, projectId TEXT NOT NULL, taskId TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS project_task_event_seq ON task_events(projectId,seq);`);
const watchers = new Map();
const userProjectStreams = new Map();
const MAX_SSE_PER_USER = 8;

function pushUserTaskSync(projectId, payload) {
  try {
    const row = db.prepare('SELECT ownerUserId FROM projects WHERE id=?').get(projectId);
    if (row?.ownerUserId) {
      notifyUser(row.ownerUserId, { kind: 'task_sync', projectId, ...payload });
    }
  } catch {}
}

export function notifyProject(projectId) {
  const seq = Number(db.prepare('INSERT INTO task_events(projectId,taskId) VALUES(?,?)').run(projectId, '').lastInsertRowid);
  if (seq % 256 === 0) db.prepare('DELETE FROM task_events WHERE seq < ?').run(seq - 5000);
  pushUserTaskSync(projectId, { taskId: '', state: 'snapshot' });
  const group = watchers.get(projectId);
  if (!group?.size) return;
  for (const res of group) send(res, { kind: 'snapshot', seq });
}

export function notifyTask(task) {
  const seq = Number(
    db
      .prepare('INSERT INTO task_events(projectId,taskId) VALUES(?,?)')
      .run(task.projectId, task.id).lastInsertRowid,
  );
  if (seq % 256 === 0)
    db.prepare('DELETE FROM task_events WHERE seq < ?').run(seq - 5000);
  queueMicrotask(() => {
    const latest = single('tasks', task.id);
    if (latest) {
      pushUserTaskSync(task.projectId, {
        taskId: latest.id,
        state: latest.state,
        step: latest.step,
        message: latest.message,
      });
    }
    const group = watchers.get(task.projectId);
    if (
      !group?.size ||
      !db
        .prepare('SELECT seq FROM task_events WHERE seq=? AND taskId=?')
        .get(seq, task.id)
    )
      return;
    const data = {
      kind: 'task',
      seq,
      taskId: task.id,
      task: latest ? publicTask(latest) : null,
    };
    for (const res of group) send(res, data);
  });
}
function safeWrite(res, chunk) {
  if (!res || res.destroyed || res.writableEnded) return false;
  if (res.writableLength > 1024 * 1024) {
    try { res.destroy(); } catch {}
    return false;
  }
  try {
    res.write(chunk);
    return true;
  } catch {
    try { res.destroy(); } catch {}
    return false;
  }
}
function send(res, event) {
  return safeWrite(res, 'id: ' + event.seq + '\ndata: ' + JSON.stringify(event) + '\n\n');
}
export function subscribe(req, res, projectId, userId = '') {
  projectDir(projectId);
  req.socket?.setTimeout?.(0);
  res.setTimeout?.(0);
  req.socket?.setNoDelay?.(true);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  const range = db
    .prepare(
      'SELECT min(seq) AS first,max(seq) AS last FROM task_events WHERE projectId=?',
    )
    .get(projectId);
  const last = Number(req.headers['last-event-id'] || 0);
  if (last > 0 && last >= range.first && last <= range.last) {
    const missed = db
      .prepare(
        'SELECT taskId,max(seq) AS seq FROM task_events WHERE projectId=? AND seq>? GROUP BY taskId ORDER BY max(seq)',
      )
      .all(projectId, last);
    for (const row of missed) {
      const task = row.taskId && single('tasks', row.taskId);
      send(res, task
        ? { ...row, kind: 'task', task: publicTask(task) }
        : { kind: 'snapshot', seq: row.seq });
    }
  } else send(res, { kind: 'snapshot', seq: range.last || 0 });
  safeWrite(res, ': ready\n\n');
  const group = watchers.get(projectId) || new Set();
  group.add(res);
  watchers.set(projectId, group);

  const userKey = userId || `proj:${projectId}`;
  const uGroup = userProjectStreams.get(userKey) || new Set();
  while (uGroup.size >= MAX_SSE_PER_USER) {
    const oldest = uGroup.values().next().value;
    if (!oldest) break;
    uGroup.delete(oldest);
    try { oldest.end(); } catch {}
  }
  uGroup.add(res);
  userProjectStreams.set(userKey, uGroup);

  const heartbeat = setInterval(() => {
    if (!safeWrite(res, ': keep-alive\n\n')) cleanup();
  }, 20000);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    group.delete(res);
    if (!group.size) watchers.delete(projectId);
    uGroup.delete(res);
    if (!uGroup.size) userProjectStreams.delete(userKey);
  };
  res.on('close', cleanup);
  res.on('error', cleanup);
}
