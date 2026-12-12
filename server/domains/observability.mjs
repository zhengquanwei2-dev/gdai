import { db, now, fail } from '../store.mjs';
import { json } from '../http.mjs';
import { runMigrations, getMigrationStatus } from '../db/migrations.mjs';
import { isAdmin } from '../security/tenant.mjs';

const userWatchers = new Map();
const MAX_SSE_PER_USER = 8;

function safeSseWrite(res, chunk) {
  if (!res || res.destroyed || res.writableEnded) return false;
  if (res.writableLength > 512 * 1024) {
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

export function notifyUser(userId, event) {
  const group = userWatchers.get(userId);
  if (!group?.size) return;
  const payload = `data: ${JSON.stringify({ ...event, ts: now() })}\n\n`;
  for (const res of [...group]) {
    if (!safeSseWrite(res, payload)) {
      group.delete(res);
    }
  }
  if (!group.size) userWatchers.delete(userId);
}

function subscribeUserEvents(req, res, userId) {
  req.socket?.setTimeout?.(0);
  res.setTimeout?.(0);
  req.socket?.setNoDelay?.(true);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  const group = userWatchers.get(userId) || new Set();
  while (group.size >= MAX_SSE_PER_USER) {
    const oldest = group.values().next().value;
    if (!oldest) break;
    group.delete(oldest);
    try { oldest.end(); } catch {}
  }
  group.add(res);
  userWatchers.set(userId, group);
  safeSseWrite(res, `data: ${JSON.stringify({ kind: 'connected', ts: now() })}\n\n`);
  const timer = setInterval(() => {
    if (!safeSseWrite(res, ': keep-alive\n\n')) cleanup();
  }, 25000);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(timer);
    group.delete(res);
    if (!group.size) userWatchers.delete(userId);
  };
  res.on('close', cleanup);
  res.on('error', cleanup);
}

function hourBucket() {
  return new Date().toISOString().slice(0, 13) + ':00:00Z';
}

const pendingCounters = {
  requests: 0,
  errors: 0,
  tasksCreated: 0,
  tasksDone: 0,
  tasksFailed: 0,
  creditsSettled: 0,
  activeUsers: new Set(),
};

let flushScheduled = false;

function flushMetrics() {
  flushScheduled = false;
  try {
    runMigrations();
    const bucket = hourBucket();
    const existing = db.prepare('SELECT * FROM metrics_hourly WHERE bucket=?').get(bucket);
    const mergedUsers = new Set(JSON.parse(existing?.activeUsersJson || '[]'));
    for (const u of pendingCounters.activeUsers) mergedUsers.add(u);
    const ts = now();

    db.prepare(
      `INSERT INTO metrics_hourly(bucket, requests, errors, tasksCreated, tasksDone, tasksFailed, creditsSettled, activeUsersJson, updatedAt)
       VALUES(?,?,?,?,?,?,?,?,?)
       ON CONFLICT(bucket) DO UPDATE SET
         requests = requests + excluded.requests,
         errors = errors + excluded.errors,
         tasksCreated = tasksCreated + excluded.tasksCreated,
         tasksDone = tasksDone + excluded.tasksDone,
         tasksFailed = tasksFailed + excluded.tasksFailed,
         creditsSettled = creditsSettled + excluded.creditsSettled,
         activeUsersJson = excluded.activeUsersJson,
         updatedAt = excluded.updatedAt`,
    ).run(
      bucket,
      pendingCounters.requests,
      pendingCounters.errors,
      pendingCounters.tasksCreated,
      pendingCounters.tasksDone,
      pendingCounters.tasksFailed,
      pendingCounters.creditsSettled,
      JSON.stringify([...mergedUsers].slice(0, 5000)),
      ts,
    );

    pendingCounters.requests = 0;
    pendingCounters.errors = 0;
    pendingCounters.tasksCreated = 0;
    pendingCounters.tasksDone = 0;
    pendingCounters.tasksFailed = 0;
    pendingCounters.creditsSettled = 0;
    pendingCounters.activeUsers.clear();
  } catch {}
}

export function recordMetric({
  request = false,
  error = false,
  taskCreated = false,
  taskDone = false,
  taskFailed = false,
  credits = 0,
  userId = null,
}) {
  if (request) pendingCounters.requests++;
  if (error) pendingCounters.errors++;
  if (taskCreated) pendingCounters.tasksCreated++;
  if (taskDone) pendingCounters.tasksDone++;
  if (taskFailed) pendingCounters.tasksFailed++;
  if (credits > 0) pendingCounters.creditsSettled += Math.floor(credits);
  if (userId) pendingCounters.activeUsers.add(userId);
  if (!flushScheduled) {
    flushScheduled = true;
    setTimeout(flushMetrics, 2500).unref?.();
  }
}

function csvEscape(value) {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function handleObservabilityApi(req, res, url, auth) {
  const path = url.pathname;
  const method = req.method;

  // Public health endpoint (safe minimal details for reverse proxy probes)
  if (path === '/api/health' && method === 'GET') {
    const dbOk = Boolean(db.prepare('SELECT 1 AS ok').get()?.ok);
    const payload = {
      ok: dbOk,
      service: 'moshu-studio',
      timestamp: now(),
      uptimeSeconds: Math.floor(process.uptime()),
      ...(isAdmin(auth?.user)
        ? {
            nodeVersion: process.version,
            memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
            migrations: getMigrationStatus().length,
          }
        : {}),
    };
    json(res, payload, dbOk ? 200 : 503);
    return true;
  }

  if (!auth?.user) return false;

  // Authenticated per-user SSE stream (notifications, quota updates)
  if (path === '/api/events/user' && method === 'GET') {
    subscribeUserEvents(req, res, auth.user.id);
    return true;
  }

  // Admin hourly metrics & operational trends
  if (path === '/api/admin/metrics' && method === 'GET') {
    if (!isAdmin(auth.user)) fail('仅管理员可查看监控指标', 403);
    flushMetrics();
    const hours = Math.min(720, Math.max(12, Number(url.searchParams.get('hours') || 48)));
    const rows = db
      .prepare('SELECT * FROM metrics_hourly ORDER BY bucket DESC LIMIT ?')
      .all(hours)
      .reverse()
      .map((r) => ({
        bucket: r.bucket,
        requests: Number(r.requests || 0),
        errors: Number(r.errors || 0),
        tasksCreated: Number(r.tasksCreated || 0),
        tasksDone: Number(r.tasksDone || 0),
        tasksFailed: Number(r.tasksFailed || 0),
        creditsSettled: Number(r.creditsSettled || 0),
        activeUsers: JSON.parse(r.activeUsersJson || '[]').length,
      }));
    const mem = process.memoryUsage();
    json(res, {
      series: rows,
      runtime: {
        uptimeSeconds: Math.floor(process.uptime()),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
        nodeVersion: process.version,
        platform: process.platform,
        migrations: getMigrationStatus(),
      },
    });
    return true;
  }

  // Admin audit export (CSV or JSON)
  if (path === '/api/admin/audit/export' && method === 'GET') {
    if (!isAdmin(auth.user)) fail('仅管理员可导出审计日志', 403);
    const fmt = (url.searchParams.get('format') || 'csv').toLowerCase();
    const limit = Math.min(5000, Math.max(10, Number(url.searchParams.get('limit') || 1000)));
    const rows = db
      .prepare('SELECT id, actorId, actorName, action, target, detail, ip, createdAt FROM audit_logs ORDER BY id DESC LIMIT ?')
      .all(limit);

    if (fmt === 'json') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="gdai-audit-logs.json"',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ exportedAt: now(), count: rows.length, logs: rows }, null, 2));
      return true;
    }

    const header = ['id', 'createdAt', 'actorName', 'action', 'target', 'detail', 'ip'];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push(header.map((k) => csvEscape(r[k])).join(','));
    }
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="gdai-audit-logs.csv"',
      'Cache-Control': 'no-store',
    });
    res.end('\uFEFF' + lines.join('\r\n'));
    return true;
  }

  return false;
}
