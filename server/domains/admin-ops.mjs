import { existsSync, lstatSync, readdirSync, rmSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import os from 'node:os';
import { db, dataDir, fail, now } from '../store.mjs';
import { body, json } from '../http.mjs';
import { clientIp, isAdmin } from '../security/tenant.mjs';
import { runMigrations } from '../db/migrations.mjs';
import { getPatrolStatus } from '../model-patrol.mjs';
import { notifyProject } from '../task-events.mjs';
import { stopTask } from '../tasks.mjs';
import {
  TASK_CREDIT_COSTS,
  adjustCredits,
  ensureQuotaAccount,
  getPlan,
  releaseCredits,
  releaseReservedCreditsForProject,
  releaseReservedCreditsForTask,
} from './billing.mjs';
import { pushNotification } from './support.mjs';

function tableExists(name) {
  return Boolean(
    db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name),
  );
}

function recordAdminAudit(actor, action, target = '', detail = '', req = null) {
  try {
    db.prepare(
      'INSERT INTO audit_logs(actorId,actorName,action,target,detail,ip,createdAt) VALUES(?,?,?,?,?,?,?)',
    ).run(
      actor?.id || null,
      actor?.username || 'admin',
      action,
      String(target).slice(0, 120),
      String(detail).slice(0, 400),
      req ? clientIp(req) : '',
      now(),
    );
  } catch {}
}

function safeFileSize(filePath) {
  try {
    return existsSync(filePath) ? statSync(filePath).size : 0;
  } catch {
    return 0;
  }
}

function safeDirBytes(folder, maxEntries = 4000) {
  if (!existsSync(folder)) return 0;
  let total = 0;
  let seen = 0;
  const stack = [folder];
  while (stack.length && seen < maxEntries) {
    const cur = stack.pop();
    try {
      for (const entry of readdirSync(cur, { withFileTypes: true })) {
        if (++seen > maxEntries) break;
        if (entry.isSymbolicLink()) continue;
        const full = join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile()) total += lstatSync(full).size;
      }
    } catch {}
  }
  return total;
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function inferTaskStudio(paramsRaw) {
  try {
    const p = typeof paramsRaw === 'string' ? JSON.parse(paramsRaw || '{}') : paramsRaw || {};
    const mode = String(p.mode || p.studio || '').toLowerCase();
    if (mode === 'coding' || mode === 'code') return 'code';
    if (mode === 'image' || mode === 'comfy' || mode === 'model') return 'image';
    if (mode === 'workflow') return 'workflow';
    if (mode === 'speech') return 'speech';
    return 'chat';
  } catch {
    return 'chat';
  }
}

function extractTaskPreview(paramsRaw, message) {
  try {
    const p = typeof paramsRaw === 'string' ? JSON.parse(paramsRaw || '{}') : paramsRaw || {};
    const raw = p.prompt || p.text || p.instruction || p.message || message || '';
    return String(raw).replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    return String(message || '').slice(0, 160);
  }
}

function extractTaskModel(paramsRaw) {
  try {
    const p = typeof paramsRaw === 'string' ? JSON.parse(paramsRaw || '{}') : paramsRaw || {};
    return String(
      p.selection?.modelId ||
        p.model?.modelId ||
        p.modelId ||
        p.options?.model ||
        '',
    ).slice(0, 100);
  } catch {
    return '';
  }
}

export async function handleAdminOpsApi(req, res, url, auth) {
  const path = url.pathname;
  if (!path.startsWith('/api/admin/ops')) return false;
  if (!auth?.user || !isAdmin(auth.user)) {
    fail('仅管理员可访问企业运营监控接口', 403);
  }
  runMigrations();
  const method = req.method;

  // 1. System Runtime Telemetry, Storage, Patrol & Live Ops Summary
  if (path === '/api/admin/ops/system' && method === 'GET') {
    const mem = process.memoryUsage();
    const dbBytes =
      safeFileSize(join(dataDir, 'studio.sqlite')) +
      safeFileSize(join(dataDir, 'studio.sqlite-wal')) +
      safeFileSize(join(dataDir, 'studio.sqlite-shm'));
    const projectsBytes = safeDirBytes(join(dataDir, 'projects'));

    const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const since7d = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

    const taskStats = db
      .prepare(
        `SELECT
           count(*) AS total,
           sum(case when state='running' then 1 else 0 end) AS running,
           sum(case when state='queued' then 1 else 0 end) AS queued,
           sum(case when state='done' then 1 else 0 end) AS done,
           sum(case when state='failed' then 1 else 0 end) AS failed,
           sum(case when state='failed' and updatedAt >= ? then 1 else 0 end) AS failed24h
         FROM tasks`,
      )
      .get(since24h);

    const speechStats = tableExists('speech_tasks')
      ? db
          .prepare(
            `SELECT
               count(*) AS total,
               sum(case when state='running' then 1 else 0 end) AS running,
               sum(case when state='queued' then 1 else 0 end) AS queued,
               sum(case when state='done' then 1 else 0 end) AS done,
               sum(case when state='failed' then 1 else 0 end) AS failed,
               sum(case when state='failed' and updatedAt >= ? then 1 else 0 end) AS failed24h
             FROM speech_tasks`,
          )
          .get(since24h)
      : { total: 0, running: 0, queued: 0, done: 0, failed: 0, failed24h: 0 };

    const openTickets = db
      .prepare("SELECT count(*) AS n FROM support_tickets WHERE status IN ('open','in_progress')")
      .get().n;
    const activeShares = tableExists('project_shares')
      ? db
          .prepare(
            'SELECT count(*) AS n FROM project_shares WHERE revokedAt IS NULL AND (expiresAt IS NULL OR expiresAt > ?)',
          )
          .get(now()).n
      : 0;
    const marketplaceCount = tableExists('marketplace_items')
      ? db.prepare('SELECT count(*) AS n FROM marketplace_items').get().n
      : 0;
    const creditSum = db
      .prepare(
        `SELECT
           coalesce(sum(creditBalance), 0) AS totalBalance,
           coalesce(sum(reservedCredits), 0) AS totalReserved,
           sum(case when planId != 'free' then 1 else 0 end) AS paidUsers
         FROM quota_accounts`,
      )
      .get();
    const newUsers7d = db
      .prepare('SELECT count(*) AS n FROM users WHERE createdAt >= ?')
      .get(since7d).n;
    const activeUsers24h = db
      .prepare('SELECT count(DISTINCT userId) AS n FROM sessions WHERE lastUsedAt >= ?')
      .get(since24h).n;
    const unreadNotifications = db
      .prepare('SELECT count(*) AS n FROM notifications WHERE readAt IS NULL')
      .get().n;

    let patrol = null;
    try {
      patrol = getPatrolStatus();
    } catch {}

    // Studio activity mix over last 7 days
    const studioCounts = { chat: 0, image: 0, code: 0, speech: Number(speechStats?.total || 0), workflow: 0 };
    const recentTaskParams = db.prepare('SELECT params FROM tasks ORDER BY updatedAt DESC LIMIT 500').all();
    for (const r of recentTaskParams) {
      const st = inferTaskStudio(r.params);
      if (st in studioCounts) studioCounts[st] += 1;
    }

    const loadAvg = os.loadavg();
    json(res, {
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptimeSeconds: Math.floor(process.uptime()),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
        cpuCount: os.cpus().length,
        loadAvg1m: Number((loadAvg[0] || 0).toFixed(2)),
        osTotalMemMb: Math.round(os.totalmem() / (1024 * 1024)),
        osFreeMemMb: Math.round(os.freemem() / (1024 * 1024)),
      },
      storage: {
        dbBytes,
        projectsBytes,
        totalBytes: dbBytes + projectsBytes,
        assetsCount: Number(db.prepare('SELECT count(*) AS n FROM assets').get().n || 0),
        messagesCount: Number(db.prepare('SELECT count(*) AS n FROM messages').get().n || 0),
        conversationsCount: Number(db.prepare('SELECT count(*) AS n FROM conversations').get().n || 0),
      },
      counters: {
        runningTasks: Number(taskStats?.running || 0) + Number(speechStats?.running || 0),
        queuedTasks: Number(taskStats?.queued || 0) + Number(speechStats?.queued || 0),
        doneTasks: Number(taskStats?.done || 0) + Number(speechStats?.done || 0),
        failedTasks: Number(taskStats?.failed || 0) + Number(speechStats?.failed || 0),
        failed24h: Number(taskStats?.failed24h || 0) + Number(speechStats?.failed24h || 0),
        openTickets: Number(openTickets || 0),
        activeShares: Number(activeShares || 0),
        marketplaceCount: Number(marketplaceCount || 0),
        totalCreditBalance: Number(creditSum?.totalBalance || 0),
        totalReservedCredits: Number(creditSum?.totalReserved || 0),
        paidUsers: Number(creditSum?.paidUsers || 0),
        newUsers7d: Number(newUsers7d || 0),
        activeUsers24h: Number(activeUsers24h || 0),
        unreadNotifications: Number(unreadNotifications || 0),
      },
      studioMix: Object.entries(studioCounts).map(([studio, count]) => ({ studio, count })),
      patrol,
    });
    return true;
  }

  // 2. Site-Wide Unified Tasks & Speech Queue Monitor
  if (path === '/api/admin/ops/tasks' && method === 'GET') {
    const stateFilter = (url.searchParams.get('state') || 'all').trim().toLowerCase();
    const studioFilter = (url.searchParams.get('studio') || 'all').trim().toLowerCase();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const limit = Math.min(300, Math.max(20, Number(url.searchParams.get('limit') || 150)));

    const rawTasks = db
      .prepare(
        `SELECT t.id, t.projectId, t.state, t.step, t.message, t.params, t.createdAt, t.updatedAt,
                p.title AS projectTitle, u.username AS ownerUsername, u.displayName AS ownerDisplayName
         FROM tasks t
         LEFT JOIN projects p ON p.id = t.projectId
         LEFT JOIN users u ON u.id = p.ownerUserId
         ORDER BY t.updatedAt DESC LIMIT 300`,
      )
      .all()
      .map((r) => ({
        id: r.id,
        kind: 'task',
        projectId: r.projectId,
        projectTitle: r.projectTitle || '未命名项目',
        ownerUsername: r.ownerUsername || 'admin',
        ownerDisplayName: r.ownerDisplayName || r.ownerUsername || '管理员',
        studio: inferTaskStudio(r.params),
        state: r.state || 'unknown',
        step: r.step || '',
        message: r.message || '',
        previewText: extractTaskPreview(r.params, r.message),
        modelId: extractTaskModel(r.params),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }));

    const rawSpeech = tableExists('speech_tasks')
      ? db
          .prepare(
            `SELECT s.id, s.projectId, s.state, s.phase, s.message, s.params, s.createdAt, s.updatedAt,
                    p.title AS projectTitle, u.username AS ownerUsername, u.displayName AS ownerDisplayName
             FROM speech_tasks s
             LEFT JOIN projects p ON p.id = s.projectId
             LEFT JOIN users u ON u.id = p.ownerUserId
             ORDER BY s.updatedAt DESC LIMIT 200`,
          )
          .all()
          .map((r) => ({
            id: r.id,
            kind: 'speech',
            projectId: r.projectId,
            projectTitle: r.projectTitle || '未命名项目',
            ownerUsername: r.ownerUsername || 'admin',
            ownerDisplayName: r.ownerDisplayName || r.ownerUsername || '管理员',
            studio: 'speech',
            state: r.state || 'unknown',
            step: r.phase || '',
            message: r.message || '',
            previewText: extractTaskPreview(r.params, r.message),
            modelId: extractTaskModel(r.params),
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
          }))
      : [];

    const combined = [...rawTasks, ...rawSpeech].sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')),
    );

    const summary = {
      total: combined.length,
      running: 0,
      queued: 0,
      done: 0,
      failed: 0,
      stopped: 0,
      successRate: 100,
    };
    const byStudioMap = new Map();
    for (const item of combined) {
      if (item.state === 'running') summary.running += 1;
      else if (item.state === 'queued') summary.queued += 1;
      else if (item.state === 'done') summary.done += 1;
      else if (item.state === 'failed') summary.failed += 1;
      else if (item.state === 'stopped' || item.state === 'cancelled') summary.stopped += 1;

      const cur = byStudioMap.get(item.studio) || { studio: item.studio, count: 0, failed: 0 };
      cur.count += 1;
      if (item.state === 'failed') cur.failed += 1;
      byStudioMap.set(item.studio, cur);
    }
    const finished = summary.done + summary.failed;
    summary.successRate = finished > 0 ? Math.round((summary.done / finished) * 1000) / 10 : 100;

    let filtered = combined;
    if (stateFilter && stateFilter !== 'all') {
      filtered = filtered.filter((t) =>
        stateFilter === 'active'
          ? t.state === 'running' || t.state === 'queued'
          : t.state === stateFilter,
      );
    }
    if (studioFilter && studioFilter !== 'all') {
      filtered = filtered.filter((t) => t.studio === studioFilter);
    }
    if (q) {
      filtered = filtered.filter((t) =>
        `${t.projectTitle} ${t.ownerUsername} ${t.ownerDisplayName} ${t.previewText} ${t.message} ${t.modelId}`
          .toLowerCase()
          .includes(q),
      );
    }

    json(res, {
      summary,
      byStudio: Array.from(byStudioMap.values()).sort((a, b) => b.count - a.count),
      items: filtered.slice(0, limit),
    });
    return true;
  }

  // Force-stop a stuck task or speech task
  const stopMatch = path.match(/^\/api\/admin\/ops\/tasks\/(task|speech)\/([a-f\d-]{36})\/([a-f\d-]{36})\/stop$/);
  if (stopMatch && method === 'POST') {
    const [, kind, projectId, taskId] = stopMatch;
    if (kind === 'task') {
      try {
        stopTask(projectId, taskId);
      } catch {
        const row = db.prepare('SELECT checkpoint FROM tasks WHERE id=? AND projectId=?').get(taskId, projectId);
        if (row?.checkpoint) {
          try {
            const cp = JSON.parse(row.checkpoint);
            if (cp.creditLedgerId) releaseCredits({ ledgerId: cp.creditLedgerId, reason: '管理员强制终止任务，自动退回预占积分' });
          } catch {}
        }
        releaseReservedCreditsForTask(taskId, '管理员强制终止任务，自动退回预占积分');
        db.prepare(
          "UPDATE tasks SET state='stopped', message='由管理员强制终止', updatedAt=? WHERE id=? AND projectId=?",
        ).run(now(), taskId, projectId);
        notifyProject(projectId);
      }
    } else {
      const row = db.prepare('SELECT params FROM speech_tasks WHERE id=? AND projectId=?').get(taskId, projectId);
      if (row?.params) {
        try {
          const p = JSON.parse(row.params);
          if (p.creditLedgerId) releaseCredits({ ledgerId: p.creditLedgerId, reason: '管理员强制终止语音任务，自动退回预占积分' });
        } catch {}
      }
      releaseReservedCreditsForTask(taskId, '管理员强制终止语音任务，自动退回预占积分');
      db.prepare(
        "UPDATE speech_tasks SET state='stopped', message='由管理员强制终止', updatedAt=? WHERE id=? AND projectId=?",
      ).run(now(), taskId, projectId);
      notifyProject(projectId);
    }
    recordAdminAudit(auth.user, 'admin.task.stop', `${kind}:${taskId}`, `project=${projectId}`, req);
    json(res, { ok: true, id: taskId, kind });
    return true;
  }

  // 3. Site-Wide Finance & Credit Economy Center
  if (path === '/api/admin/ops/finance' && method === 'GET') {
    const kindFilter = (url.searchParams.get('kind') || 'all').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const limit = Math.min(250, Math.max(20, Number(url.searchParams.get('limit') || 150)));

    const acctSum = db
      .prepare(
        `SELECT
           coalesce(sum(creditBalance), 0) AS totalBalance,
           coalesce(sum(reservedCredits), 0) AS totalReserved,
           coalesce(sum(monthlyUsedCredits), 0) AS totalMonthlyUsed,
           sum(case when planId != 'free' then 1 else 0 end) AS activePaidUsers
         FROM quota_accounts`,
      )
      .get();

    const ledgerSum = db
      .prepare(
        `SELECT
           count(*) AS totalEntries,
           coalesce(sum(case when amount > 0 then amount else 0 end), 0) AS totalIssued,
           coalesce(sum(case when amount < 0 then abs(amount) else 0 end), 0) AS totalConsumed,
           coalesce(sum(case when kind='redeem' and amount > 0 then amount else 0 end), 0) AS totalRedeemed,
           coalesce(sum(case when kind='refund' then abs(amount) else 0 end), 0) AS totalRefunded
         FROM credit_ledger`,
      )
      .get();

    const redemptionClaims = db.prepare('SELECT count(*) AS n FROM redemption_claims').get().n;

    const planRows = db
      .prepare(
        `SELECT p.id AS planId, p.name, p.priceCents,
                count(q.userId) AS userCount,
                coalesce(sum(q.creditBalance), 0) AS totalCredits,
                coalesce(sum(q.monthlyUsedCredits), 0) AS monthlyUsed
         FROM plans p
         LEFT JOIN quota_accounts q ON q.planId = p.id
         GROUP BY p.id
         ORDER BY p.sortOrder ASC`,
      )
      .all()
      .map((r) => ({
        planId: r.planId,
        name: r.name,
        priceCents: Number(r.priceCents || 0),
        userCount: Number(r.userCount || 0),
        totalCredits: Number(r.totalCredits || 0),
        monthlyUsed: Number(r.monthlyUsed || 0),
      }));

    const topConsumers = db
      .prepare(
        `SELECT u.id AS userId, u.username, u.displayName,
                coalesce(q.planId, 'free') AS planId,
                coalesce(q.creditBalance, 0) AS creditBalance,
                coalesce(q.monthlyUsedCredits, 0) AS monthlyUsed,
                coalesce((SELECT sum(abs(l.amount)) FROM credit_ledger l WHERE l.userId=u.id AND l.amount < 0), 0) AS totalSpent,
                coalesce((SELECT count(*) FROM credit_ledger l WHERE l.userId=u.id), 0) AS txCount
         FROM users u
         LEFT JOIN quota_accounts q ON q.userId = u.id
         ORDER BY totalSpent DESC, monthlyUsed DESC, creditBalance DESC
         LIMIT 10`,
      )
      .all()
      .map((r) => ({
        userId: r.userId,
        username: r.username,
        displayName: r.displayName,
        planId: r.planId,
        creditBalance: Number(r.creditBalance || 0),
        monthlyUsed: Number(r.monthlyUsed || 0),
        totalSpent: Number(r.totalSpent || 0),
        txCount: Number(r.txCount || 0),
      }));

    let ledgerRows = db
      .prepare(
        `SELECT l.id, l.userId, l.projectId, l.taskId, l.kind, l.amount, l.balanceAfter, l.status, l.reason, l.createdAt,
                u.username, u.displayName
         FROM credit_ledger l
         LEFT JOIN users u ON u.id = l.userId
         ORDER BY l.createdAt DESC LIMIT 400`,
      )
      .all();

    if (kindFilter && kindFilter !== 'all') {
      ledgerRows = ledgerRows.filter((r) => r.kind === kindFilter);
    }
    if (q) {
      ledgerRows = ledgerRows.filter((r) =>
        `${r.username || ''} ${r.displayName || ''} ${r.reason || ''} ${r.kind || ''}`
          .toLowerCase()
          .includes(q),
      );
    }

    json(res, {
      summary: {
        totalBalance: Number(acctSum?.totalBalance || 0),
        totalReserved: Number(acctSum?.totalReserved || 0),
        totalMonthlyUsed: Number(acctSum?.totalMonthlyUsed || 0),
        activePaidUsers: Number(acctSum?.activePaidUsers || 0),
        totalIssued: Number(ledgerSum?.totalIssued || 0),
        totalConsumed: Number(ledgerSum?.totalConsumed || 0),
        totalRedeemed: Number(ledgerSum?.totalRedeemed || 0),
        totalRefunded: Number(ledgerSum?.totalRefunded || 0),
        totalEntries: Number(ledgerSum?.totalEntries || 0),
        redemptionClaims: Number(redemptionClaims || 0),
      },
      planBreakdown: planRows,
      topConsumers,
      ledger: ledgerRows.slice(0, limit).map((r) => ({
        id: r.id,
        userId: r.userId,
        username: r.username || 'unknown',
        displayName: r.displayName || r.username || '未知用户',
        kind: r.kind,
        amount: Number(r.amount || 0),
        balanceAfter: Number(r.balanceAfter || 0),
        status: r.status,
        reason: r.reason,
        projectId: r.projectId || null,
        createdAt: r.createdAt,
      })),
    });
    return true;
  }

  // Export global credit ledger as CSV
  if (path === '/api/admin/ops/finance/export' && method === 'GET') {
    const limit = Math.min(5000, Math.max(50, Number(url.searchParams.get('limit') || 1500)));
    const rows = db
      .prepare(
        `SELECT l.createdAt, u.username, u.displayName, l.kind, l.amount, l.balanceAfter, l.status, l.reason
         FROM credit_ledger l
         LEFT JOIN users u ON u.id = l.userId
         ORDER BY l.createdAt DESC LIMIT ?`,
      )
      .all(limit);
    const header = ['createdAt', 'username', 'displayName', 'kind', 'amount', 'balanceAfter', 'status', 'reason'];
    const lines = [header.join(',')];
    for (const r of rows) lines.push(header.map((k) => csvEscape(r[k])).join(','));
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="gdai-credit-ledger.csv"',
      'Cache-Control': 'no-store',
    });
    res.end('\uFEFF' + lines.join('\r\n'));
    return true;
  }

  // 4. Content, Public Shares & Marketplace Governance
  if (path === '/api/admin/ops/content' && method === 'GET') {
    const shares = tableExists('project_shares')
      ? db
          .prepare(
            `SELECT s.id, s.projectId, s.slug, s.title, s.scope, s.passcodeHash, s.expiresAt, s.viewCount, s.revokedAt, s.createdAt,
                    p.title AS projectTitle, u.username AS ownerUsername
             FROM project_shares s
             LEFT JOIN projects p ON p.id = s.projectId
             LEFT JOIN users u ON u.id = s.ownerUserId
             ORDER BY s.createdAt DESC LIMIT 120`,
          )
          .all()
          .map((s) => ({
            id: s.id,
            projectId: s.projectId,
            projectTitle: s.projectTitle || '已删除项目',
            ownerUsername: s.ownerUsername || 'admin',
            slug: s.slug,
            title: s.title || s.projectTitle || '公开分享',
            scope: s.scope,
            hasPasscode: Boolean(s.passcodeHash),
            viewCount: Number(s.viewCount || 0),
            expiresAt: s.expiresAt || null,
            revokedAt: s.revokedAt || null,
            createdAt: s.createdAt,
          }))
      : [];

    const marketplace = tableExists('marketplace_items')
      ? db
          .prepare(
            `SELECT id, kind, slug, title, summary, category, authorName, featured, remixCount, visibility, createdAt, updatedAt
             FROM marketplace_items
             ORDER BY featured DESC, remixCount DESC, updatedAt DESC LIMIT 150`,
          )
          .all()
          .map((m) => ({
            ...m,
            featured: Boolean(m.featured),
            remixCount: Number(m.remixCount || 0),
          }))
      : [];

    const storageTop = db
      .prepare(
        `SELECT p.id, p.title, p.updatedAt, u.username AS ownerUsername,
                (SELECT count(*) FROM assets a WHERE a.projectId = p.id) AS assetCount,
                (SELECT count(*) FROM messages m WHERE m.projectId = p.id) AS messageCount
         FROM projects p
         LEFT JOIN users u ON u.id = p.ownerUserId
         ORDER BY assetCount DESC, messageCount DESC, p.updatedAt DESC
         LIMIT 15`,
      )
      .all()
      .map((p) => ({
        id: p.id,
        title: p.title,
        ownerUsername: p.ownerUsername || 'admin',
        assetCount: Number(p.assetCount || 0),
        messageCount: Number(p.messageCount || 0),
        bytes: safeDirBytes(join(dataDir, 'projects', p.id), 600),
        updatedAt: p.updatedAt,
      }))
      .sort((a, b) => b.bytes - a.bytes);

    json(res, { shares, marketplace, storageTop });
    return true;
  }

  // Revoke public share
  const shareMatch = path.match(/^\/api\/admin\/ops\/shares\/([^/]+)$/);
  if (shareMatch && method === 'DELETE') {
    const shareId = decodeURIComponent(shareMatch[1]);
    const existing = db.prepare('SELECT id, slug FROM project_shares WHERE id=?').get(shareId);
    if (!existing) fail('分享链接不存在', 404);
    db.prepare('UPDATE project_shares SET revokedAt=? WHERE id=?').run(now(), shareId);
    recordAdminAudit(auth.user, 'admin.share.revoke', existing.slug, `shareId=${shareId}`, req);
    json(res, { ok: true, id: shareId });
    return true;
  }

  // Update or delete marketplace template
  const marketMatch = path.match(/^\/api\/admin\/ops\/marketplace\/([^/]+)$/);
  if (marketMatch && method === 'PATCH') {
    const itemId = decodeURIComponent(marketMatch[1]);
    const existing = db.prepare('SELECT * FROM marketplace_items WHERE id=?').get(itemId);
    if (!existing) fail('市场条目不存在', 404);
    const input = await body(req);
    const nextFeatured =
      input.featured !== undefined ? (input.featured ? 1 : 0) : existing.featured;
    const nextVisibility =
      input.visibility === 'public' || input.visibility === 'hidden'
        ? input.visibility
        : existing.visibility;
    db.prepare('UPDATE marketplace_items SET featured=?, visibility=?, updatedAt=? WHERE id=?').run(
      nextFeatured,
      nextVisibility,
      now(),
      itemId,
    );
    recordAdminAudit(
      auth.user,
      'admin.marketplace.update',
      existing.title,
      `featured=${nextFeatured}, visibility=${nextVisibility}`,
      req,
    );
    json(res, { ok: true, id: itemId, featured: Boolean(nextFeatured), visibility: nextVisibility });
    return true;
  }

  if (marketMatch && method === 'DELETE') {
    const itemId = decodeURIComponent(marketMatch[1]);
    const existing = db.prepare('SELECT id, title FROM marketplace_items WHERE id=?').get(itemId);
    if (!existing) fail('市场条目不存在', 404);
    db.prepare('DELETE FROM marketplace_items WHERE id=?').run(itemId);
    recordAdminAudit(auth.user, 'admin.marketplace.delete', existing.title, `id=${itemId}`, req);
    json(res, { ok: true, id: itemId });
    return true;
  }

  // 5. User 360° Inspector Drawer Detail
  const userDetailMatch = path.match(/^\/api\/admin\/ops\/users\/([^/]+)\/detail$/);
  if (userDetailMatch && method === 'GET') {
    const targetId = decodeURIComponent(userDetailMatch[1]);
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(targetId);
    if (!u) fail('用户不存在', 404);
    const acct = ensureQuotaAccount(targetId);
    const plan = getPlan(acct.planId);
    const ts = now();

    const projects = db
      .prepare(
        `SELECT p.id, p.title, p.category, p.updatedAt,
                (SELECT count(*) FROM messages m WHERE m.projectId=p.id) AS messageCount,
                (SELECT count(*) FROM assets a WHERE a.projectId=p.id) AS assetCount,
                (SELECT count(*) FROM tasks t WHERE t.projectId=p.id) AS taskCount
         FROM projects p
         WHERE p.ownerUserId=?
         ORDER BY p.updatedAt DESC LIMIT 20`,
      )
      .all(targetId);

    const sessions = db
      .prepare(
        'SELECT tokenHash AS id, ip, userAgent, lastUsedAt, expiresAt, createdAt FROM sessions WHERE userId=? AND expiresAt > ? ORDER BY lastUsedAt DESC',
      )
      .all(targetId, ts);

    const ledger = db
      .prepare(
        'SELECT id, kind, amount, balanceAfter, status, reason, createdAt FROM credit_ledger WHERE userId=? ORDER BY createdAt DESC LIMIT 25',
      )
      .all(targetId);

    const tickets = db
      .prepare(
        'SELECT id, subject, category, priority, status, updatedAt FROM support_tickets WHERE userId=? ORDER BY updatedAt DESC LIMIT 10',
      )
      .all(targetId);

    const audits = db
      .prepare(
        'SELECT id, action, target, detail, ip, createdAt FROM audit_logs WHERE actorId=? OR actorName=? ORDER BY id DESC LIMIT 15',
      )
      .all(targetId, u.username);

    json(res, {
      user: {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        email: u.email || '',
        role: u.role,
        status: u.status,
        planId: acct.planId,
        planName: plan?.name || acct.planId,
        quotaNote: u.quotaNote || '',
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt || null,
      },
      quota: {
        planId: acct.planId,
        planName: plan?.name || acct.planId,
        creditBalance: Number(acct.creditBalance || 0),
        reservedCredits: Number(acct.reservedCredits || 0),
        dailyUsedCredits: Number(acct.dailyUsedCredits || 0),
        monthlyUsedCredits: Number(acct.monthlyUsedCredits || 0),
        maxConcurrentTasks: Number(acct.maxConcurrentTasks || 2),
      },
      projects,
      sessions,
      ledger,
      tickets,
      audits,
    });
    return true;
  }

  // 6. Broadcast In-App Notification (All / Paid / Admins / Specific User)
  if (path === '/api/admin/ops/broadcast' && method === 'POST') {
    const input = await body(req);
    const target = ['all', 'paid', 'admins', 'user'].includes(input.target) ? input.target : 'all';
    const kind = ['info', 'success', 'warning', 'error', 'billing'].includes(input.kind)
      ? input.kind
      : 'info';
    const title = String(input.title || '').trim().slice(0, 120);
    const bodyText = String(input.body || '').trim().slice(0, 400);
    const actionUrl = String(input.actionUrl || '').trim().slice(0, 200);
    if (!title) fail('请输入站内信标题');

    let recipients = [];
    if (target === 'user') {
      const targetUserId = String(input.targetUserId || '').trim();
      if (!targetUserId) fail('请指定接收用户');
      const row = db.prepare('SELECT id, username FROM users WHERE id=?').get(targetUserId);
      if (!row) fail('接收用户不存在', 404);
      recipients = [row];
    } else if (target === 'admins') {
      recipients = db.prepare("SELECT id, username FROM users WHERE status='active' AND role='admin'").all();
    } else if (target === 'paid') {
      recipients = db
        .prepare(
          `SELECT u.id, u.username FROM users u
           JOIN quota_accounts q ON q.userId = u.id
           WHERE u.status='active' AND q.planId != 'free'`,
        )
        .all();
    } else {
      recipients = db.prepare("SELECT id, username FROM users WHERE status='active'").all();
    }

    let sentCount = 0;
    for (const r of recipients) {
      try {
        pushNotification(r.id, { kind, title, body: bodyText, actionUrl });
        sentCount += 1;
      } catch {}
    }

    recordAdminAudit(
      auth.user,
      'admin.broadcast.send',
      target === 'user' ? `@${recipients[0]?.username}` : target,
      `title=${title} · sent=${sentCount}`,
      req,
    );

    json(res, { ok: true, sentCount, target });
    return true;
  }

  if (path === '/api/admin/ops/broadcast/history' && method === 'GET') {
    const rows = db
      .prepare(
        "SELECT id, actorName, target, detail, createdAt FROM audit_logs WHERE action='admin.broadcast.send' ORDER BY id DESC LIMIT 20",
      )
      .all();
    json(res, { history: rows });
    return true;
  }

  // 7. Batch Credit Grant (Cohort or Explicit User List)
  if (path === '/api/admin/ops/users/batch-credits' && method === 'POST') {
    const input = await body(req);
    const delta = Math.trunc(Number(input.delta || 0));
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1000000) {
      fail('单次批量发放积分需为非零整数且绝对值不超过 1,000,000');
    }
    const reason = String(input.reason || '运营活动批量积分发放').trim().slice(0, 180);
    const cohort = ['all', 'free', 'pro', 'studio', 'enterprise', 'selected'].includes(input.cohort)
      ? input.cohort
      : 'all';
    const sendNotice = input.notify !== false;

    let targets = [];
    if (cohort === 'selected') {
      const ids = Array.isArray(input.userIds) ? input.userIds.map((x) => String(x)).slice(0, 200) : [];
      if (!ids.length) fail('请至少选择一名用户');
      for (const uid of ids) {
        const u = db.prepare('SELECT id, username FROM users WHERE id=?').get(uid);
        if (u) targets.push(u);
      }
    } else if (cohort === 'all') {
      targets = db.prepare("SELECT id, username FROM users WHERE status='active'").all();
    } else {
      targets = db
        .prepare(
          `SELECT u.id, u.username FROM users u
           LEFT JOIN quota_accounts q ON q.userId = u.id
           WHERE u.status='active' AND coalesce(q.planId, 'free') = ?`,
        )
        .all(cohort);
    }

    let affected = 0;
    for (const u of targets) {
      try {
        adjustCredits({
          userId: u.id,
          delta,
          kind: delta > 0 ? 'grant' : 'adjust',
          reason,
          metadata: { batchCohort: cohort, by: auth.user.username },
        });
        if (sendNotice) {
          pushNotification(u.id, {
            kind: 'billing',
            title: delta > 0 ? `已收到 ${delta} 积分奖励` : `积分账户已调整 ${delta}`,
            body: reason,
            actionUrl: '/billing',
          });
        }
        affected += 1;
      } catch {}
    }

    recordAdminAudit(
      auth.user,
      'admin.credits.batch',
      cohort,
      `delta=${delta} · affected=${affected} · reason=${reason}`,
      req,
    );

    json(res, { ok: true, affected, delta, cohort });
    return true;
  }

  // 8. Plans & Unit Economics Management
  if (path === '/api/admin/ops/plans' && method === 'GET') {
    const rows = db
      .prepare(
        `SELECT p.*,
                (SELECT count(*) FROM quota_accounts q WHERE q.planId = p.id) AS userCount
         FROM plans p
         ORDER BY p.sortOrder ASC`,
      )
      .all()
      .map((p) => ({
        id: p.id,
        name: p.name,
        tier: p.tier,
        monthlyCredits: Number(p.monthlyCredits || 0),
        dailyCreditCap: Number(p.dailyCreditCap || 0),
        maxConcurrentTasks: Number(p.maxConcurrentTasks || 2),
        maxStorageBytes: Number(p.maxStorageBytes || 0),
        allowByok: Boolean(p.allowByok),
        priceCents: Number(p.priceCents || 0),
        features: JSON.parse(p.featuresJson || '[]'),
        active: Boolean(p.active),
        sortOrder: Number(p.sortOrder || 0),
        userCount: Number(p.userCount || 0),
      }));
    json(res, { plans: rows, costs: TASK_CREDIT_COSTS });
    return true;
  }

  const planSyncMatch = path.match(/^\/api\/admin\/ops\/plans\/([^/]+)\/sync-quotas$/);
  if (planSyncMatch && method === 'POST') {
    const planId = decodeURIComponent(planSyncMatch[1]);
    const plan = db.prepare('SELECT * FROM plans WHERE id=?').get(planId);
    if (!plan) fail('套餐方案不存在', 404);
    const info = db
      .prepare(
        'UPDATE quota_accounts SET maxConcurrentTasks=?, storageLimitBytes=?, updatedAt=? WHERE planId=?',
      )
      .run(plan.maxConcurrentTasks, plan.maxStorageBytes, now(), planId);
    recordAdminAudit(
      auth.user,
      'admin.plan.sync_quotas',
      planId,
      `affected=${Number(info.changes || 0)} · concurrency=${plan.maxConcurrentTasks}`,
      req,
    );
    json(res, { ok: true, planId, affected: Number(info.changes || 0) });
    return true;
  }

  const planMatch = path.match(/^\/api\/admin\/ops\/plans\/([^/]+)$/);
  if (planMatch && method === 'PATCH') {
    const planId = decodeURIComponent(planMatch[1]);
    const cur = db.prepare('SELECT * FROM plans WHERE id=?').get(planId);
    if (!cur) fail('套餐方案不存在', 404);
    const input = await body(req);
    const name =
      typeof input.name === 'string' && input.name.trim()
        ? input.name.trim().slice(0, 60)
        : cur.name;
    const monthlyCredits =
      input.monthlyCredits !== undefined
        ? Math.max(0, Math.min(10000000, Math.trunc(Number(input.monthlyCredits))))
        : cur.monthlyCredits;
    const dailyCreditCap =
      input.dailyCreditCap !== undefined
        ? Math.max(0, Math.min(10000000, Math.trunc(Number(input.dailyCreditCap))))
        : cur.dailyCreditCap;
    const maxConcurrentTasks =
      input.maxConcurrentTasks !== undefined
        ? Math.max(1, Math.min(64, Math.trunc(Number(input.maxConcurrentTasks))))
        : cur.maxConcurrentTasks;
    const maxStorageBytes =
      input.maxStorageBytes !== undefined
        ? Math.max(64 * 1024 * 1024, Math.trunc(Number(input.maxStorageBytes)))
        : cur.maxStorageBytes;
    const allowByok = input.allowByok !== undefined ? (input.allowByok ? 1 : 0) : cur.allowByok;
    const priceCents =
      input.priceCents !== undefined
        ? Math.max(0, Math.min(99999900, Math.trunc(Number(input.priceCents))))
        : cur.priceCents;
    const active = input.active !== undefined ? (input.active ? 1 : 0) : cur.active;
    const featuresJson = Array.isArray(input.features)
      ? JSON.stringify(
          input.features
            .map((x) => String(x || '').trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 12),
        )
      : cur.featuresJson;

    db.prepare(
      `UPDATE plans
       SET name=?, monthlyCredits=?, dailyCreditCap=?, maxConcurrentTasks=?, maxStorageBytes=?, allowByok=?, priceCents=?, featuresJson=?, active=?
       WHERE id=?`,
    ).run(
      name,
      monthlyCredits,
      dailyCreditCap,
      maxConcurrentTasks,
      maxStorageBytes,
      allowByok,
      priceCents,
      featuresJson,
      active,
      planId,
    );
    recordAdminAudit(
      auth.user,
      'admin.plan.update',
      planId,
      `name=${name} · credits=${monthlyCredits} · priceCents=${priceCents}`,
      req,
    );
    json(res, { ok: true, id: planId });
    return true;
  }

  // 9. Maintenance, Cleanup & Sanitized Diagnostics Toolbox
  if (path === '/api/admin/ops/maintenance' && method === 'GET') {
    const dbMainBytes = safeFileSize(join(dataDir, 'studio.sqlite'));
    const dbWalBytes = safeFileSize(join(dataDir, 'studio.sqlite-wal'));
    const dbShmBytes = safeFileSize(join(dataDir, 'studio.sqlite-shm'));
    const projectsBytes = safeDirBytes(join(dataDir, 'projects'));

    const ts = now();
    const cutoff30d = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const cutoff30m = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    const expiredSessions = db
      .prepare('SELECT count(*) AS n FROM sessions WHERE expiresAt <= ?')
      .get(ts).n;
    const otherActiveSessions = db
      .prepare('SELECT count(*) AS n FROM sessions WHERE expiresAt > ? AND tokenHash != ?')
      .get(ts, auth.tokenHash || '').n;
    const oldReadNotifications = db
      .prepare('SELECT count(*) AS n FROM notifications WHERE readAt IS NOT NULL AND createdAt < ?')
      .get(cutoff30d).n;
    const staleTasks =
      Number(
        db
          .prepare("SELECT count(*) AS n FROM tasks WHERE state IN ('running','queued') AND updatedAt < ?")
          .get(cutoff30m).n || 0,
      ) +
      (tableExists('speech_tasks')
        ? Number(
            db
              .prepare("SELECT count(*) AS n FROM speech_tasks WHERE state IN ('running','queued') AND updatedAt < ?")
              .get(cutoff30m).n || 0,
          )
        : 0);

    const tableNames = [
      'users',
      'sessions',
      'projects',
      'conversations',
      'messages',
      'assets',
      'tasks',
      'speech_tasks',
      'credit_ledger',
      'notifications',
      'support_tickets',
      'marketplace_items',
      'project_shares',
      'audit_logs',
    ];
    const tables = tableNames.map((name) => ({
      name,
      rows: tableExists(name) ? Number(db.prepare(`SELECT count(*) AS n FROM ${name}`).get().n || 0) : 0,
    }));

    json(res, {
      storage: {
        dbMainBytes,
        dbWalBytes,
        dbShmBytes,
        projectsBytes,
      },
      reclaimable: {
        expiredSessions: Number(expiredSessions || 0),
        otherActiveSessions: Number(otherActiveSessions || 0),
        oldReadNotifications: Number(oldReadNotifications || 0),
        staleTasks,
      },
      tables,
    });
    return true;
  }

  if (path === '/api/admin/ops/maintenance/run' && method === 'POST') {
    const input = await body(req);
    const action = String(input.action || '');
    const ts = now();

    if (action === 'prune_sessions') {
      const info = db.prepare('DELETE FROM sessions WHERE expiresAt <= ?').run(ts);
      const count = Number(info.changes || 0);
      recordAdminAudit(auth.user, 'admin.maint.prune_sessions', 'sessions', `deleted=${count}`, req);
      json(res, { ok: true, action, affected: count, message: `已清理 ${count} 条过期会话记录` });
      return true;
    }

    if (action === 'prune_notifications') {
      const cutoff30d = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
      const info = db
        .prepare('DELETE FROM notifications WHERE readAt IS NOT NULL AND createdAt < ?')
        .run(cutoff30d);
      const count = Number(info.changes || 0);
      recordAdminAudit(auth.user, 'admin.maint.prune_notifications', 'notifications', `deleted=${count}`, req);
      json(res, { ok: true, action, affected: count, message: `已归档清理 ${count} 条 30 天前已读站内信` });
      return true;
    }

    if (action === 'stop_stale_tasks') {
      const cutoff30m = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const staleTasks = db
        .prepare("SELECT id, checkpoint FROM tasks WHERE state IN ('running','queued') AND updatedAt < ?")
        .all(cutoff30m);
      for (const st of staleTasks) {
        try {
          const cp = JSON.parse(st.checkpoint || '{}');
          if (cp.creditLedgerId) {
            releaseCredits({ ledgerId: cp.creditLedgerId, reason: '超时卡死任务自动终止，退回预占积分' });
          }
        } catch {}
        releaseReservedCreditsForTask(st.id, '超时卡死任务自动终止，退回预占积分');
      }
      const r1 = db
        .prepare(
          "UPDATE tasks SET state='stopped', message='由系统运维工具箱自动终止超时队列', updatedAt=? WHERE state IN ('running','queued') AND updatedAt < ?",
        )
        .run(ts, cutoff30m);
      let count = Number(r1.changes || 0);
      if (tableExists('speech_tasks')) {
        const staleSpeech = db
          .prepare("SELECT id, params FROM speech_tasks WHERE state IN ('running','queued') AND updatedAt < ?")
          .all(cutoff30m);
        for (const ss of staleSpeech) {
          try {
            const p = JSON.parse(ss.params || '{}');
            if (p.creditLedgerId) {
              releaseCredits({ ledgerId: p.creditLedgerId, reason: '超时语音任务自动终止，退回预占积分' });
            }
          } catch {}
          releaseReservedCreditsForTask(ss.id, '超时语音任务自动终止，退回预占积分');
        }
        const r2 = db
          .prepare(
            "UPDATE speech_tasks SET state='stopped', message='由系统运维工具箱自动终止超时队列', updatedAt=? WHERE state IN ('running','queued') AND updatedAt < ?",
          )
          .run(ts, cutoff30m);
        count += Number(r2.changes || 0);
      }
      recordAdminAudit(auth.user, 'admin.maint.stop_stale_tasks', 'tasks', `stopped=${count}`, req);
      json(res, { ok: true, action, affected: count, message: `已终止 ${count} 个超过 30 分钟未响应的卡死任务` });
      return true;
    }

    if (action === 'wal_checkpoint') {
      const beforeWal = safeFileSize(join(dataDir, 'studio.sqlite-wal'));
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      const afterWal = safeFileSize(join(dataDir, 'studio.sqlite-wal'));
      const savedBytes = Math.max(0, beforeWal - afterWal);
      recordAdminAudit(
        auth.user,
        'admin.maint.wal_checkpoint',
        'sqlite',
        `before=${beforeWal}, after=${afterWal}`,
        req,
      );
      json(res, {
        ok: true,
        action,
        affected: savedBytes,
        message: `WAL 事务日志合并完成，释放 ${Math.round(savedBytes / 1024)} KB`,
      });
      return true;
    }

    if (action === 'kick_other_sessions') {
      const info = db
        .prepare('DELETE FROM sessions WHERE tokenHash != ?')
        .run(auth.tokenHash || '');
      const count = Number(info.changes || 0);
      recordAdminAudit(auth.user, 'admin.maint.kick_all_other_sessions', 'sessions', `revoked=${count}`, req);
      json(res, { ok: true, action, affected: count, message: `已应急强制下线其余 ${count} 个在线会话（当前管理会话保持在线）` });
      return true;
    }

    fail('未知的运维操作类型');
  }

  if (path === '/api/admin/ops/maintenance/diagnostics-export' && method === 'GET') {
    const mem = process.memoryUsage();
    let patrol = null;
    try {
      patrol = getPatrolStatus();
    } catch {}
    const payload = {
      exportedAt: now(),
      exportedBy: auth.user.username,
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptimeSeconds: Math.floor(process.uptime()),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        cpuCount: os.cpus().length,
        loadAvg: os.loadavg(),
      },
      storage: {
        dbMainBytes: safeFileSize(join(dataDir, 'studio.sqlite')),
        dbWalBytes: safeFileSize(join(dataDir, 'studio.sqlite-wal')),
        projectsBytes: safeDirBytes(join(dataDir, 'projects')),
      },
      counts: {
        users: Number(db.prepare('SELECT count(*) AS n FROM users').get().n || 0),
        projects: Number(db.prepare('SELECT count(*) AS n FROM projects').get().n || 0),
        tasks: Number(db.prepare('SELECT count(*) AS n FROM tasks').get().n || 0),
        assets: Number(db.prepare('SELECT count(*) AS n FROM assets').get().n || 0),
        openTickets: Number(
          db.prepare("SELECT count(*) AS n FROM support_tickets WHERE status IN ('open','in_progress')").get().n || 0,
        ),
      },
      patrol,
    };
    const dateTag = now().slice(0, 10);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="gdai-ops-diagnostics-${dateTag}.json"`,
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(payload, null, 2));
    return true;
  }

  // 10. Create Official Curated Marketplace Template
  if (path === '/api/admin/ops/marketplace' && method === 'POST') {
    const input = await body(req);
    const title = String(input.title || '').trim().slice(0, 80);
    const kind = ['chat', 'image', 'code', 'speech', 'workflow'].includes(input.kind)
      ? input.kind
      : 'chat';
    const category = String(input.category || '官方精选').trim().slice(0, 32);
    const summary = String(input.summary || '').trim().slice(0, 260);
    const prompt = String(input.prompt || '').trim().slice(0, 4000);
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t || '').trim().slice(0, 24)).filter(Boolean).slice(0, 8)
      : String(input.tags || '')
          .split(/[,，\s]+/)
          .map((t) => t.trim().slice(0, 24))
          .filter(Boolean)
          .slice(0, 8);
    const featured = input.featured ? 1 : 0;
    if (!title) fail('请输入模板标题');

    const itemId = `tpl-${randomUUID().slice(0, 12)}`;
    const slug = `${kind}-${randomUUID().slice(0, 8)}`;
    const ts = now();
    const payloadObj = prompt ? { prompt } : {};
    db.prepare(
      `INSERT INTO marketplace_items(
         id, kind, slug, title, summary, category, tagsJson, authorId, authorName, coverUrl, payloadJson, featured, remixCount, visibility, createdAt, updatedAt
       ) VALUES(?,?,?,?,?,?,?,?,?,'',?,?,0,'public',?,?)`,
    ).run(
      itemId,
      kind,
      slug,
      title,
      summary,
      category,
      JSON.stringify(tags),
      auth.user.id,
      '果冻AI 官方',
      JSON.stringify(payloadObj),
      featured,
      ts,
      ts,
    );
    recordAdminAudit(auth.user, 'admin.marketplace.create', title, `kind=${kind}, category=${category}`, req);
    json(res, { ok: true, id: itemId, slug }, 201);
    return true;
  }

  // 11. Admin Delete Project (Governance)
  const delProjMatch = path.match(/^\/api\/admin\/ops\/projects\/([a-f\d-]{36})$/);
  if (delProjMatch && method === 'DELETE') {
    const projectId = delProjMatch[1];
    const proj = db.prepare('SELECT id, title, ownerUserId FROM projects WHERE id=?').get(projectId);
    if (!proj) fail('项目不存在', 404);
    releaseReservedCreditsForProject(projectId, '项目已被管理员删除，自动退回未结算预占积分');
    db.prepare('DELETE FROM projects WHERE id=?').run(projectId);
    try {
      rmSync(join(dataDir, 'projects', projectId), { recursive: true, force: true });
    } catch {}
    recordAdminAudit(auth.user, 'admin.project.delete', proj.title, `projectId=${projectId}`, req);
    json(res, { ok: true, id: projectId });
    return true;
  }

  // 12. Batch User Governance Actions (Enable / Disable / Role)
  if (path === '/api/admin/ops/users/batch-action' && method === 'POST') {
    const input = await body(req);
    const action = String(input.action || '');
    const userIds = Array.isArray(input.userIds)
      ? Array.from(new Set(input.userIds.map((x) => String(x)))).slice(0, 200)
      : [];
    if (!userIds.length) fail('请至少勾选一名用户');
    if (!['enable', 'disable', 'promote_admin', 'demote_user'].includes(action)) {
      fail('不支持的批量用户操作');
    }

    const ts = now();
    let affected = 0;
    for (const uid of userIds) {
      if (uid === auth.user.id && (action === 'disable' || action === 'demote_user')) {
        continue;
      }
      if (action === 'enable') {
        const info = db.prepare("UPDATE users SET status='active', updatedAt=? WHERE id=?").run(ts, uid);
        affected += Number(info.changes || 0);
      } else if (action === 'disable') {
        const info = db.prepare("UPDATE users SET status='disabled', updatedAt=? WHERE id=?").run(ts, uid);
        db.prepare('DELETE FROM sessions WHERE userId=?').run(uid);
        affected += Number(info.changes || 0);
      } else if (action === 'promote_admin') {
        const info = db.prepare("UPDATE users SET role='admin', updatedAt=? WHERE id=?").run(ts, uid);
        affected += Number(info.changes || 0);
      } else if (action === 'demote_user') {
        const info = db.prepare("UPDATE users SET role='user', updatedAt=? WHERE id=?").run(ts, uid);
        affected += Number(info.changes || 0);
      }
    }
    recordAdminAudit(
      auth.user,
      'admin.users.batch_action',
      action,
      `selected=${userIds.length} · affected=${affected}`,
      req,
    );
    json(res, { ok: true, action, affected });
    return true;
  }

  // 13. Safe Per-User Revoke Other Sessions (preserves acting admin's current session)
  const revokeOtherMatch = path.match(/^\/api\/admin\/ops\/users\/([^/]+)\/revoke-other-sessions$/);
  if (revokeOtherMatch && method === 'POST') {
    const targetId = decodeURIComponent(revokeOtherMatch[1]);
    const u = db.prepare('SELECT id, username FROM users WHERE id=?').get(targetId);
    if (!u) fail('用户不存在', 404);
    const isSelf = targetId === auth.user.id;
    const info = isSelf
      ? db.prepare('DELETE FROM sessions WHERE userId=? AND tokenHash != ?').run(targetId, auth.tokenHash || '')
      : db.prepare('DELETE FROM sessions WHERE userId=?').run(targetId);
    const revoked = Number(info.changes || 0);
    recordAdminAudit(
      auth.user,
      'admin.sessions.revoke_user',
      `@${u.username}`,
      `revoked=${revoked}${isSelf ? ' (preserved current)' : ''}`,
      req,
    );
    json(res, { ok: true, revoked, preservedCurrent: isSelf });
    return true;
  }

  return false;
}
