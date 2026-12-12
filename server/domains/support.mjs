import { randomUUID } from 'node:crypto';
import { db, now, fail, tx, sealSecret, openSecret } from '../store.mjs';
import { body, json } from '../http.mjs';
import { runMigrations } from '../db/migrations.mjs';
import { checkRateLimit, isAdmin } from '../security/tenant.mjs';
import { redactSecrets } from '../secret-redaction.mjs';
import { assertSafeExternalUrl, endpoint, completion, replyText } from '../providers.mjs';
import { ensureQuotaAccount, getPlan } from './billing.mjs';
import { notifyUser } from './observability.mjs';

const BYOK_ROLES = ['chat', 'coding', 'image', 'speech', 'comfy'];

function emptyByokSlot() {
  return { enabled: false, baseUrl: '', model: '', hasKey: false, updatedAt: null };
}

export function getUserByokConfig(userId, { includeSecrets = false } = {}) {
  if (!userId) {
    return Object.fromEntries(BYOK_ROLES.map((r) => [r, emptyByokSlot()]));
  }
  const prefs = getUserPreferences(userId);
  const raw = (prefs.studioPrefs && typeof prefs.studioPrefs.byok === 'object' && prefs.studioPrefs.byok) || {};
  const result = {};
  for (const role of BYOK_ROLES) {
    const slot = raw[role] && typeof raw[role] === 'object' ? raw[role] : {};
    const hasKey = Boolean(slot.sealedKey);
    let apiKey = '';
    if (includeSecrets && hasKey) {
      try {
        apiKey = openSecret(slot.sealedKey);
      } catch {
        apiKey = '';
      }
    }
    result[role] = {
      enabled: Boolean(slot.enabled),
      baseUrl: String(slot.baseUrl || ''),
      model: String(slot.model || ''),
      hasKey,
      updatedAt: slot.updatedAt || null,
      ...(includeSecrets ? { apiKey } : {}),
    };
  }
  return result;
}

export function applyUserByokToSettings(userId, targetSettings) {
  if (!userId || !targetSettings) return [];
  const userRow = db.prepare('SELECT role FROM users WHERE id=?').get(userId);
  const userIsAdmin = userRow?.role === 'admin';
  const byok = getUserByokConfig(userId, { includeSecrets: true });
  const extraSecrets = [];
  for (const role of ['chat', 'coding', 'image']) {
    const slot = byok[role];
    if (slot?.enabled && slot.baseUrl && (slot.apiKey || (userIsAdmin && /^http:\/\/(127\.0\.0\.1|localhost)/i.test(slot.baseUrl)))) {
      try {
        assertSafeExternalUrl(slot.baseUrl, { allowLocalForAdmin: true, isAdmin: userIsAdmin });
      } catch {
        continue;
      }
      targetSettings[role] = {
        ...(targetSettings[role] || {}),
        baseUrl: slot.baseUrl,
        model: slot.model || targetSettings[role]?.model || '',
        apiKey: slot.apiKey || targetSettings[role]?.apiKey || '',
        ...(role === 'coding' ? { inherit: false } : {}),
      };
      if (slot.apiKey) extraSecrets.push(slot.apiKey);
    }
  }
  if (byok.comfy?.enabled && byok.comfy.baseUrl) {
    let safeComfy = true;
    try {
      assertSafeExternalUrl(byok.comfy.baseUrl, { allowLocalForAdmin: true, isAdmin: userIsAdmin });
    } catch {
      safeComfy = false;
    }
    if (safeComfy) {
      targetSettings.comfy = {
        ...(targetSettings.comfy || {}),
        baseUrl: byok.comfy.baseUrl,
      };
    }
  }
  return extraSecrets;
}

const DEFAULT_PREFS = Object.freeze({
  theme: 'system',
  locale: 'zh-CN',
  fontScale: 'normal',
  reducedMotion: 'system',
  sidebarCollapsed: false,
  onboarding: { completed: false, skipped: false, interests: [], step: 0 },
  studioPrefs: {},
  shortcuts: {},
});

export function getUserPreferences(userId) {
  runMigrations();
  const row = db
    .prepare('SELECT * FROM user_preferences WHERE userId=?')
    .get(userId);
  if (!row) return { ...DEFAULT_PREFS };
  return {
    theme: row.theme || 'system',
    locale: row.locale || 'zh-CN',
    fontScale: row.fontScale || 'normal',
    reducedMotion: row.reducedMotion || 'system',
    sidebarCollapsed: !!row.sidebarCollapsed,
    onboarding: JSON.parse(row.onboardingStateJson || '{"completed":false,"skipped":false,"interests":[],"step":0}'),
    studioPrefs: JSON.parse(row.studioPrefsJson || '{}'),
    shortcuts: JSON.parse(row.shortcutsJson || '{}'),
    updatedAt: row.updatedAt,
  };
}

export function saveUserPreferences(userId, patch = {}) {
  runMigrations();
  const cur = getUserPreferences(userId);
  const next = {
    theme: ['light', 'dark', 'system'].includes(patch.theme) ? patch.theme : cur.theme,
    locale: ['zh-CN', 'en-US', 'ja-JP'].includes(patch.locale) ? patch.locale : cur.locale,
    fontScale: ['normal', 'large'].includes(patch.fontScale) ? patch.fontScale : cur.fontScale,
    reducedMotion: ['system', 'reduced', 'normal'].includes(patch.reducedMotion)
      ? patch.reducedMotion
      : cur.reducedMotion,
    sidebarCollapsed:
      typeof patch.sidebarCollapsed === 'boolean'
        ? patch.sidebarCollapsed
        : cur.sidebarCollapsed,
    onboarding:
      patch.onboarding && typeof patch.onboarding === 'object'
        ? { ...cur.onboarding, ...patch.onboarding }
        : cur.onboarding,
    studioPrefs:
      patch.studioPrefs && typeof patch.studioPrefs === 'object'
        ? { ...cur.studioPrefs, ...patch.studioPrefs }
        : cur.studioPrefs,
    shortcuts:
      patch.shortcuts && typeof patch.shortcuts === 'object'
        ? { ...cur.shortcuts, ...patch.shortcuts }
        : cur.shortcuts,
  };
  const ts = now();
  db.prepare(
    `INSERT OR REPLACE INTO user_preferences(
      userId, theme, locale, fontScale, reducedMotion, sidebarCollapsed, onboardingStateJson, studioPrefsJson, shortcutsJson, updatedAt
    ) VALUES(?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    userId,
    next.theme,
    next.locale,
    next.fontScale,
    next.reducedMotion,
    next.sidebarCollapsed ? 1 : 0,
    JSON.stringify(next.onboarding),
    JSON.stringify(next.studioPrefs),
    JSON.stringify(next.shortcuts),
    ts,
  );
  return { ...next, updatedAt: ts };
}

export function pushNotification(userId, { kind = 'info', title, body: text = '', actionUrl = '' }) {
  runMigrations();
  if (!userId || !title) return null;
  const id = randomUUID();
  const ts = now();
  db.prepare(
    'INSERT INTO notifications(id, userId, kind, title, body, actionUrl, readAt, createdAt) VALUES(?,?,?,?,?,?,NULL,?)',
  ).run(
    id,
    userId,
    ['info', 'success', 'warning', 'error', 'ticket', 'billing'].includes(kind) ? kind : 'info',
    String(title).slice(0, 120),
    String(text).slice(0, 400),
    String(actionUrl).slice(0, 240),
    ts,
  );
  const item = db.prepare('SELECT * FROM notifications WHERE id=?').get(id);
  notifyUser(userId, { kind: 'notification', notification: item });
  return item;
}

function scrubDiagnostics(raw) {
  if (!raw || typeof raw !== 'object') return {};
  try {
    const clean = redactSecrets(JSON.stringify(raw).slice(0, 12000));
    return JSON.parse(clean);
  } catch {
    return {};
  }
}

export async function handleSupportAndPrefsApi(req, res, url, auth) {
  if (!auth?.user) return false;
  const path = url.pathname;
  const method = req.method;

  // --- User Preferences & Onboarding ---
  if (path === '/api/me/preferences' && method === 'GET') {
    json(res, getUserPreferences(auth.user.id));
    return true;
  }
  if (path === '/api/me/preferences' && (method === 'PUT' || method === 'PATCH')) {
    json(res, saveUserPreferences(auth.user.id, await body(req)));
    return true;
  }
  if (path === '/api/me/onboarding' && method === 'PUT') {
    const input = await body(req);
    const updated = saveUserPreferences(auth.user.id, { onboarding: input });
    json(res, { onboarding: updated.onboarding });
    return true;
  }

  // --- Personal BYOK (Bring Your Own Key, AES-256-GCM encrypted) ---
  if (path === '/api/me/byok' && method === 'GET') {
    const acct = ensureQuotaAccount(auth.user.id);
    const plan = getPlan(acct.planId);
    const allowed = Boolean(plan?.allowByok) || isAdmin(auth.user);
    json(res, {
      allowed,
      planId: plan?.id || 'free',
      planName: plan?.name || '免费体验版',
      config: getUserByokConfig(auth.user.id),
    });
    return true;
  }

  if (path === '/api/me/byok' && method === 'PUT') {
    const acct = ensureQuotaAccount(auth.user.id);
    const plan = getPlan(acct.planId);
    const allowed = Boolean(plan?.allowByok) || isAdmin(auth.user);
    if (!allowed) {
      fail('当前套餐未开放个人 API Key（BYOK）接入，请升级至专业创作版或更高方案', 403);
    }
    const input = await body(req);
    const prefs = getUserPreferences(auth.user.id);
    const prevRaw =
      (prefs.studioPrefs && typeof prefs.studioPrefs.byok === 'object' && prefs.studioPrefs.byok) || {};
    const nextRaw = { ...prevRaw };
    const ts = now();

    for (const role of BYOK_ROLES) {
      if (!Object.prototype.hasOwnProperty.call(input, role)) continue;
      const patch = input[role];
      if (!patch || typeof patch !== 'object') continue;
      const existing = prevRaw[role] && typeof prevRaw[role] === 'object' ? prevRaw[role] : {};
      const nextBaseUrl =
        patch.baseUrl !== undefined
          ? String(patch.baseUrl || '').trim()
            ? endpoint(patch.baseUrl)
            : ''
          : String(existing.baseUrl || '');
      if (nextBaseUrl) {
        assertSafeExternalUrl(nextBaseUrl, { allowLocalForAdmin: true, isAdmin: isAdmin(auth.user) });
      }
      const nextModel =
        patch.model !== undefined
          ? String(patch.model || '').trim().slice(0, 180)
          : String(existing.model || '');
      const nextEnabled =
        typeof patch.enabled === 'boolean' ? patch.enabled : Boolean(existing.enabled);
      let nextSealedKey = existing.sealedKey || '';
      if (patch.clearKey) {
        nextSealedKey = '';
      } else if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
        nextSealedKey = sealSecret(patch.apiKey.trim().slice(0, 5000));
      }
      nextRaw[role] = {
        enabled: nextEnabled,
        baseUrl: nextBaseUrl,
        model: nextModel,
        sealedKey: nextSealedKey,
        updatedAt: ts,
      };
    }

    saveUserPreferences(auth.user.id, {
      studioPrefs: { ...(prefs.studioPrefs || {}), byok: nextRaw },
    });
    json(res, {
      ok: true,
      allowed,
      planId: plan?.id || 'free',
      planName: plan?.name || '免费体验版',
      config: getUserByokConfig(auth.user.id),
    });
    return true;
  }

  if (path === '/api/me/byok/test' && method === 'POST') {
    checkRateLimit(req, 'byok-test', 15, 5 * 60 * 1000);
    const acct = ensureQuotaAccount(auth.user.id);
    const plan = getPlan(acct.planId);
    const allowed = Boolean(plan?.allowByok) || isAdmin(auth.user);
    if (!allowed) fail('当前套餐未开放个人 API Key 测试', 403);
    const input = await body(req);
    const role = BYOK_ROLES.includes(input.role) ? input.role : 'chat';
    const stored = getUserByokConfig(auth.user.id, { includeSecrets: true })[role];
    const baseUrl = String(input.baseUrl ?? stored.baseUrl ?? '').trim()
      ? endpoint(input.baseUrl ?? stored.baseUrl)
      : '';
    const apiKey =
      typeof input.apiKey === 'string' && input.apiKey.trim()
        ? input.apiKey.trim()
        : stored.apiKey || '';
    const model = String(input.model ?? stored.model ?? '').trim();
    if (!baseUrl) fail('请先填写服务接口地址（Base URL）', 422);
    assertSafeExternalUrl(baseUrl, { allowLocalForAdmin: true, isAdmin: isAdmin(auth.user) });

    try {
      if (role === 'comfy') {
        const resp = await fetch(`${baseUrl}/system_stats`, {
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        json(res, { ok: true, message: 'ComfyUI 服务连通性验证通过！' });
        return true;
      }
      if (role === 'chat' || role === 'coding') {
        if (model) {
          const out = await completion(
            { baseUrl, apiKey, model },
            { messages: [{ role: 'user', content: 'Reply with OK.' }], max_tokens: 8 },
            {},
          );
          if (!replyText(out.content).trim()) throw new Error('模型未返回有效文本');
          json(res, { ok: true, message: `已连通并完成「${model}」对话实测！` });
          return true;
        }
      }
      const resp = await fetch(`${baseUrl}/models`, {
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status} ${text.slice(0, 140)}`);
      }
      json(res, { ok: true, message: '鉴权与模型接口连通性验证通过！' });
    } catch (err) {
      const safeMsg = redactSecrets(String(err?.message || '连接失败'), apiKey ? [apiKey] : []);
      json(res, { ok: false, message: `连接失败：${safeMsg}` });
    }
    return true;
  }

  // --- Notifications ---
  if (path === '/api/notifications' && method === 'GET') {
    runMigrations();
    const limit = Math.min(100, Math.max(10, Number(url.searchParams.get('limit') || 40)));
    const items = db
      .prepare('SELECT * FROM notifications WHERE userId=? ORDER BY createdAt DESC LIMIT ?')
      .all(auth.user.id, limit);
    const unread = db
      .prepare('SELECT count(*) AS n FROM notifications WHERE userId=? AND readAt IS NULL')
      .get(auth.user.id).n;
    json(res, { notifications: items, unreadCount: Number(unread || 0) });
    return true;
  }
  if (path === '/api/notifications/read-all' && method === 'POST') {
    runMigrations();
    db.prepare('UPDATE notifications SET readAt=? WHERE userId=? AND readAt IS NULL').run(
      now(),
      auth.user.id,
    );
    json(res, { ok: true });
    return true;
  }
  const notifRead = path.match(/^\/api\/notifications\/([a-f\d-]{36})\/read$/);
  if (notifRead && method === 'POST') {
    runMigrations();
    db.prepare('UPDATE notifications SET readAt=? WHERE id=? AND userId=?').run(
      now(),
      notifRead[1],
      auth.user.id,
    );
    json(res, { ok: true });
    return true;
  }

  // --- User Support Tickets ---
  if (path === '/api/support/tickets' && method === 'GET') {
    runMigrations();
    const tickets = db
      .prepare(
        `SELECT t.*, (SELECT count(*) FROM support_ticket_messages m WHERE m.ticketId=t.id) AS messageCount
         FROM support_tickets t WHERE t.userId=? ORDER BY t.updatedAt DESC LIMIT 100`,
      )
      .all(auth.user.id)
      .map((t) => ({ ...t, diagnostics: JSON.parse(t.diagnosticsJson || '{}') }));
    json(res, { tickets });
    return true;
  }

  if (path === '/api/support/tickets' && method === 'POST') {
    checkRateLimit(req, 'support-tickets', 10, 10 * 60 * 1000);
    runMigrations();
    const input = await body(req);
    const subject = String(input.subject || '').trim().slice(0, 140);
    const content = String(input.body || input.message || '').trim().slice(0, 6000);
    if (!subject || !content) fail('请填写工单主题与详细描述');
    const category = ['bug', 'feature', 'billing', 'account', 'other'].includes(input.category)
      ? input.category
      : 'bug';
    const priority = ['low', 'normal', 'high', 'urgent'].includes(input.priority)
      ? input.priority
      : 'normal';
    const diagnostics = scrubDiagnostics(input.diagnostics);
    const ticketId = randomUUID();
    const ts = now();

    tx(() => {
      db.prepare(
        `INSERT INTO support_tickets(id, userId, category, priority, status, subject, diagnosticsJson, createdAt, updatedAt, closedAt)
         VALUES(?,?,?,?, 'open', ?,?,?,?, NULL)`,
      ).run(ticketId, auth.user.id, category, priority, subject, JSON.stringify(diagnostics), ts, ts);
      db.prepare(
        `INSERT INTO support_ticket_messages(id, ticketId, authorId, authorName, authorRole, body, createdAt)
         VALUES(?,?,?,?,?,?,?)`,
      ).run(
        randomUUID(),
        ticketId,
        auth.user.id,
        auth.user.displayName || auth.user.username,
        auth.user.role,
        content,
        ts,
      );
    });

    // Notify admins
    const admins = db
      .prepare("SELECT id FROM users WHERE role='admin' AND status='active' AND id!=?")
      .all(auth.user.id);
    for (const adm of admins) {
      pushNotification(adm.id, {
        kind: 'ticket',
        title: `新工单：${subject}`,
        body: `来自 @${auth.user.username}`,
        actionUrl: '/admin/tickets',
      });
    }

    const ticket = db.prepare('SELECT * FROM support_tickets WHERE id=?').get(ticketId);
    const messages = db
      .prepare('SELECT * FROM support_ticket_messages WHERE ticketId=? ORDER BY createdAt ASC')
      .all(ticketId);
    json(res, { ticket: { ...ticket, diagnostics }, messages }, 201);
    return true;
  }

  const ticketDetail = path.match(/^\/api\/support\/tickets\/([a-f\d-]{36})(?:\/(messages))?$/);
  if (ticketDetail) {
    runMigrations();
    const [, ticketId, sub] = ticketDetail;
    const ticket = db.prepare('SELECT * FROM support_tickets WHERE id=?').get(ticketId);
    if (!ticket) fail('工单不存在', 404);
    if (ticket.userId !== auth.user.id && !isAdmin(auth.user)) fail('无权访问此工单', 403);

    if (!sub && method === 'GET') {
      const messages = db
        .prepare('SELECT * FROM support_ticket_messages WHERE ticketId=? ORDER BY createdAt ASC')
        .all(ticketId);
      json(res, {
        ticket: { ...ticket, diagnostics: JSON.parse(ticket.diagnosticsJson || '{}') },
        messages,
      });
      return true;
    }

    if (sub === 'messages' && method === 'POST') {
      const input = await body(req);
      const content = String(input.body || input.message || '').trim().slice(0, 6000);
      if (!content) fail('回复内容不能为空');
      const ts = now();
      const msgId = randomUUID();
      tx(() => {
        db.prepare(
          `INSERT INTO support_ticket_messages(id, ticketId, authorId, authorName, authorRole, body, createdAt)
           VALUES(?,?,?,?,?,?,?)`,
        ).run(
          msgId,
          ticketId,
          auth.user.id,
          auth.user.displayName || auth.user.username,
          auth.user.role,
          content,
          ts,
        );
        const nextStatus =
          isAdmin(auth.user) && ticket.userId !== auth.user.id ? 'answered' : 'open';
        db.prepare('UPDATE support_tickets SET status=?, updatedAt=? WHERE id=?').run(
          nextStatus,
          ts,
          ticketId,
        );
      });
      if (isAdmin(auth.user) && ticket.userId !== auth.user.id) {
        pushNotification(ticket.userId, {
          kind: 'ticket',
          title: `工单收到回复：${ticket.subject}`,
          body: content.slice(0, 120),
          actionUrl: '/support',
        });
      }
      const msg = db.prepare('SELECT * FROM support_ticket_messages WHERE id=?').get(msgId);
      json(res, { message: msg }, 201);
      return true;
    }
  }

  // --- Admin Ticket Management ---
  if (path === '/api/admin/tickets' && method === 'GET') {
    if (!isAdmin(auth.user)) fail('仅管理员可访问', 403);
    runMigrations();
    const status = (url.searchParams.get('status') || '').trim();
    const rows = db
      .prepare(
        `SELECT t.*, u.username, u.displayName,
                (SELECT count(*) FROM support_ticket_messages m WHERE m.ticketId=t.id) AS messageCount
         FROM support_tickets t
         LEFT JOIN users u ON u.id=t.userId
         ${status ? 'WHERE t.status=?' : ''}
         ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'answered' THEN 2 ELSE 3 END, t.updatedAt DESC
         LIMIT 200`,
      )
      .all(...(status ? [status] : []))
      .map((t) => ({ ...t, diagnostics: JSON.parse(t.diagnosticsJson || '{}') }));
    json(res, { tickets: rows });
    return true;
  }

  const adminTicketPatch = path.match(/^\/api\/admin\/tickets\/([a-f\d-]{36})$/);
  if (adminTicketPatch && method === 'PATCH') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    runMigrations();
    const ticketId = adminTicketPatch[1];
    const ticket = db.prepare('SELECT * FROM support_tickets WHERE id=?').get(ticketId);
    if (!ticket) fail('工单不存在', 404);
    const input = await body(req);
    const status = ['open', 'in_progress', 'answered', 'resolved', 'closed'].includes(input.status)
      ? input.status
      : ticket.status;
    const priority = ['low', 'normal', 'high', 'urgent'].includes(input.priority)
      ? input.priority
      : ticket.priority;
    const ts = now();
    const closedAt = ['resolved', 'closed'].includes(status) ? ts : null;
    db.prepare(
      'UPDATE support_tickets SET status=?, priority=?, updatedAt=?, closedAt=? WHERE id=?',
    ).run(status, priority, ts, closedAt, ticketId);
    json(res, { ticket: db.prepare('SELECT * FROM support_tickets WHERE id=?').get(ticketId) });
    return true;
  }

  return false;
}
