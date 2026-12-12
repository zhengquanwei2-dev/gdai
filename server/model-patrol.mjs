import { db, now } from './store.mjs';
import {
  listProviders,
  listVoices,
  modelDefaults,
  modelRoles,
  providerConfig,
  redactSecrets,
} from './provider-registry.mjs';
import { completion } from './providers.mjs';
import { providerFetch } from './provider-network.mjs';
import { pushNotification } from './domains/support.mjs';
import { body, json } from './http.mjs';
import { fail } from './store.mjs';

const ROLE_LABELS = {
  chat: '对话默认模型',
  coding: '编程 IDE 默认模型',
  image: '生图默认模型',
  speech: '配音默认模型',
};

const DEFAULT_CONFIG = {
  enabled: true,
  intervalMinutes: 10,
};

const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // Re-alert at most once per 60 minutes if continuously down

db.exec(`
CREATE TABLE IF NOT EXISTS model_patrol_state (
  role TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  providerId TEXT NOT NULL DEFAULT '',
  providerName TEXT NOT NULL DEFAULT '',
  modelId TEXT NOT NULL DEFAULT '',
  latencyMs INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  checkedAt TEXT NOT NULL,
  lastAlertAt TEXT NOT NULL DEFAULT '',
  consecutiveFailures INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS model_patrol_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);
if (!db.prepare('PRAGMA table_info(model_patrol_state)').all().some((c) => c.name === 'consecutiveFailures')) {
  db.exec('ALTER TABLE model_patrol_state ADD COLUMN consecutiveFailures INTEGER NOT NULL DEFAULT 0');
}

let patrolTimer = null;
let patrolRunning = false;
let lastRunAt = '';

export function getPatrolConfig() {
  const row = db.prepare("SELECT value FROM model_patrol_config WHERE key='settings'").get();
  if (!row) return { ...DEFAULT_CONFIG };
  try {
    const parsed = JSON.parse(row.value);
    return {
      enabled: parsed.enabled !== false,
      intervalMinutes: Math.max(1, Math.min(180, Number(parsed.intervalMinutes) || DEFAULT_CONFIG.intervalMinutes)),
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function savePatrolConfig(patch = {}) {
  const cur = getPatrolConfig();
  const next = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    intervalMinutes:
      patch.intervalMinutes !== undefined
        ? Math.max(1, Math.min(180, Math.round(Number(patch.intervalMinutes) || cur.intervalMinutes)))
        : cur.intervalMinutes,
  };
  db.prepare("INSERT OR REPLACE INTO model_patrol_config(key, value) VALUES('settings', ?)").run(JSON.stringify(next));
  rescheduleModelPatrol();
  return next;
}

export function getPatrolStatus() {
  const rows = db.prepare('SELECT * FROM model_patrol_state').all();
  const byRole = new Map(rows.map((r) => [r.role, r]));
  const defaults = modelDefaults();
  const providers = new Map(listProviders().map((p) => [p.id, p]));
  const items = modelRoles.map((role) => {
    const sel = defaults[role] || null;
    const saved = byRole.get(role) || null;
    const prov = sel?.providerId ? providers.get(sel.providerId) : null;
    if (!sel?.providerId || !sel?.modelId) {
      return {
        role,
        roleLabel: ROLE_LABELS[role],
        status: 'unconfigured',
        providerId: '',
        providerName: '',
        modelId: '',
        latencyMs: 0,
        error: '',
        checkedAt: saved?.checkedAt || '',
      };
    }
    const matchesSaved = saved && saved.providerId === sel.providerId && saved.modelId === sel.modelId;
    return {
      role,
      roleLabel: ROLE_LABELS[role],
      status: matchesSaved ? saved.status : 'pending',
      providerId: sel.providerId,
      providerName: prov?.name || saved?.providerName || sel.providerId,
      modelId: sel.modelId,
      latencyMs: matchesSaved ? saved.latencyMs : 0,
      error: matchesSaved ? saved.error : '',
      checkedAt: matchesSaved ? saved.checkedAt : '',
    };
  });
  return {
    config: getPatrolConfig(),
    running: patrolRunning,
    lastRunAt: lastRunAt || rows.map((r) => r.checkedAt).sort().pop() || '',
    items,
  };
}

function broadcastPatrolNotification({ kind, title, bodyText }) {
  const admins = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND status = 'active'")
    .all();
  let sent = 0;
  for (const adm of admins) {
    try {
      pushNotification(adm.id, {
        kind,
        title,
        body: bodyText,
        actionUrl: '/admin/models',
      });
      sent += 1;
    } catch {}
  }
  return sent;
}

async function probeSingleRole(role, sel) {
  const started = Date.now();
  const config = providerConfig(sel);
  if (config.enabled === false) {
    throw new Error('所绑定的上游中转站已被停用');
  }
  const timeoutSignal = AbortSignal.timeout(18000);

  if (role === 'speech') {
    if (config.adapter === 'fish-audio') {
      await listVoices(sel.providerId, new URLSearchParams({ pageSize: '1' }));
      return Date.now() - started;
    }
  }

  if (role === 'chat' || role === 'coding') {
    try {
      await completion(
        config,
        {
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 16,
        },
        { signal: timeoutSignal, allowFailover: false },
      );
    } catch (err) {
      const msg = String(err?.message || '');
      if (/max_completion_tokens|unsupported.{0,40}max_tokens|max_tokens.{0,40}unsupported/i.test(msg)) {
        await completion(
          config,
          {
            messages: [{ role: 'user', content: 'ping' }],
            max_completion_tokens: 16,
          },
          { signal: timeoutSignal, allowFailover: false },
        );
      } else {
        throw err;
      }
    }
    return Date.now() - started;
  }

  // For image or non-fish speech: lightweight /models auth & gateway probe (zero generation cost)
  const res = await providerFetch(config, config.baseUrl + '/models', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : {}),
    },
    redirect: 'follow',
    signal: timeoutSignal,
  });
  // Treat 404/405 on GET /models as reachable (many OpenAI-compatible relays omit /models)
  if (res.ok || res.status === 404 || res.status === 405) {
    await res.body?.cancel().catch(() => {});
    return Date.now() - started;
  }
  const txt = await res.text().catch(() => '');
  const snippet = redactSecrets(txt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), [config.apiKey]).slice(0, 160);
  throw new Error(`上游返回 HTTP ${res.status}${snippet ? `：${snippet}` : ''}`);
}

export async function runModelPatrol({ forceNotify = false } = {}) {
  if (patrolRunning) return getPatrolStatus();
  patrolRunning = true;
  const checkedAt = now();
  try {
    const defaults = modelDefaults();
    const providers = new Map(listProviders().map((p) => [p.id, p]));
    const prevRows = new Map(
      db.prepare('SELECT * FROM model_patrol_state').all().map((r) => [r.role, r]),
    );

    for (const role of modelRoles) {
      const sel = defaults[role] || null;
      const prev = prevRows.get(role) || null;
      if (!sel?.providerId || !sel?.modelId) {
        db.prepare(
          'INSERT OR REPLACE INTO model_patrol_state(role, status, providerId, providerName, modelId, latencyMs, error, checkedAt, lastAlertAt, consecutiveFailures) VALUES(?,?,?,?,?,?,?,?,?,0)',
        ).run(role, 'unconfigured', '', '', '', 0, '', checkedAt, '');
        continue;
      }

      const prov = providers.get(sel.providerId);
      const provName = prov?.name || sel.providerId;
      let status = 'healthy';
      let latencyMs = 0;
      let errMsg = '';
      const sameTarget =
        prev && prev.providerId === sel.providerId && prev.modelId === sel.modelId;
      let lastAlertAt = sameTarget ? prev?.lastAlertAt || '' : '';
      let consecutiveFailures = sameTarget ? Number(prev?.consecutiveFailures || 0) : 0;

      try {
        latencyMs = await probeSingleRole(role, sel);
      } catch (err) {
        status = 'unhealthy';
        errMsg = String(err?.message || '连接探测失败').slice(0, 280);
      }

      const wasAlerted = Boolean(sameTarget && prev?.lastAlertAt);

      if (status === 'unhealthy') {
        consecutiveFailures += 1;
        const lastAlertMs = lastAlertAt ? Date.parse(lastAlertAt) : 0;
        const cooldownExpired = !lastAlertMs || Date.now() - lastAlertMs >= ALERT_COOLDOWN_MS;
        // Require 2 consecutive failures before alerting admins (avoid 1-blip false positives)
        if ((consecutiveFailures >= 2 || forceNotify) && (!wasAlerted || cooldownExpired || forceNotify)) {
          broadcastPatrolNotification({
            kind: 'warning',
            title: `${ROLE_LABELS[role]}异常：${sel.modelId}`,
            bodyText: `定时巡查连续 ${consecutiveFailures} 次探测到上游中转站「${provName}」调用异常（${errMsg}）。请前往模型配置检查或切换备用节点。`,
          });
          lastAlertAt = checkedAt;
        }
      } else {
        if (wasAlerted) {
          broadcastPatrolNotification({
            kind: 'success',
            title: `${ROLE_LABELS[role]}已恢复正常`,
            bodyText: `上游中转站「${provName}」模型 ${sel.modelId} 巡查已恢复正常（响应 ${latencyMs}ms）。`,
          });
        }
        consecutiveFailures = 0;
        lastAlertAt = '';
      }

      db.prepare(
        'INSERT OR REPLACE INTO model_patrol_state(role, status, providerId, providerName, modelId, latencyMs, error, checkedAt, lastAlertAt, consecutiveFailures) VALUES(?,?,?,?,?,?,?,?,?,?)',
      ).run(role, status, sel.providerId, provName, sel.modelId, latencyMs, errMsg, checkedAt, lastAlertAt, consecutiveFailures);
    }
    lastRunAt = checkedAt;
  } finally {
    patrolRunning = false;
  }
  return getPatrolStatus();
}

export function rescheduleModelPatrol() {
  if (patrolTimer) {
    clearInterval(patrolTimer);
    patrolTimer = null;
  }
  if (process.env.MOSHU_TEST_NO_PATROL === '1') return;
  const cfg = getPatrolConfig();
  if (!cfg.enabled) return;
  patrolTimer = setInterval(() => {
    void runModelPatrol().catch(() => {});
  }, cfg.intervalMinutes * 60 * 1000);
  if (typeof patrolTimer.unref === 'function') patrolTimer.unref();
}

export function startModelPatrol() {
  if (process.env.MOSHU_TEST_NO_PATROL === '1') return;
  rescheduleModelPatrol();
  const cfg = getPatrolConfig();
  if (cfg.enabled) {
    const initial = setTimeout(() => {
      void runModelPatrol().catch(() => {});
    }, 20_000);
    if (typeof initial.unref === 'function') initial.unref();
  }
}

export async function handleModelPatrolApi(req, res, url, auth) {
  const path = url.pathname;
  if (!path.startsWith('/api/admin/model-patrol')) return false;
  if (!auth?.user || auth.user.role !== 'admin') fail('仅管理员可操作模型定时巡查', 403);

  if (path === '/api/admin/model-patrol' && req.method === 'GET') {
    json(res, getPatrolStatus());
    return true;
  }
  if (path === '/api/admin/model-patrol' && req.method === 'PUT') {
    const input = await body(req);
    savePatrolConfig(input || {});
    json(res, getPatrolStatus());
    return true;
  }
  if (path === '/api/admin/model-patrol/run' && req.method === 'POST') {
    const status = await runModelPatrol({ forceNotify: true });
    json(res, status);
    return true;
  }
  return false;
}
