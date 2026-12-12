import { checkTeamBudget } from './team-workspaces.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { db, dataDir, now, fail, tx, registerStorageQuotaGuard } from '../store.mjs';
import { body, json } from '../http.mjs';
import { runMigrations } from '../db/migrations.mjs';
import { checkRateLimit, isAdmin, projectScopeClause } from '../security/tenant.mjs';

const taskRates = {
  chat: 2,
  auto: 3,
  code: 8,
  image: 15,
  comfy: 20,
  speech: 3,
  'workflow-assistant': 6,
};

export const TASK_CREDIT_COSTS = Object.freeze(
  process.env.MOSHU_BILLING_ENFORCE === '0'
    ? Object.fromEntries(Object.keys(taskRates).map((kind) => [kind, 0]))
    : taskRates,
);

function beijingIso(date = new Date()) {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString();
}

function todayStr() {
  return beijingIso().slice(0, 10);
}

function monthStr() {
  return beijingIso().slice(0, 7);
}

export function getPlan(planId) {
  runMigrations();
  return (
    db.prepare('SELECT * FROM plans WHERE id=?').get(planId) ||
    db.prepare("SELECT * FROM plans WHERE id='free'").get()
  );
}

export function listPlans() {
  runMigrations();
  return db
    .prepare('SELECT * FROM plans WHERE active=1 ORDER BY sortOrder ASC')
    .all()
    .map((p) => ({
      ...p,
      allowByok: !!p.allowByok,
      features: JSON.parse(p.featuresJson || '[]'),
    }));
}

export function ensureQuotaAccount(userId, preferredPlanId = null) {
  runMigrations();
  if (!userId) return null;
  const userRow = db.prepare('SELECT id, role, planId FROM users WHERE id=?').get(userId);
  const targetPlanId =
    preferredPlanId ||
    userRow?.planId ||
    (userRow?.role === 'admin' ? 'enterprise' : 'free');
  const plan = getPlan(targetPlanId);

  let acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
  const d = todayStr();
  const m = monthStr();
  const ts = now();

  if (!acct) {
    tx(() => {
      db.prepare(
        `INSERT OR IGNORE INTO quota_accounts(
          userId, planId, creditBalance, reservedCredits, dailyUsedCredits, dailyResetDate,
          monthlyUsedCredits, monthlyResetMonth, maxConcurrentTasks, storageLimitBytes, updatedAt
        ) VALUES(?,?,?,0,0,?,0,?,?,?,?)`,
      ).run(
        userId,
        plan.id,
        plan.monthlyCredits,
        d,
        m,
        plan.maxConcurrentTasks,
        plan.maxStorageBytes,
        ts,
      );
      db.prepare(
        `INSERT OR IGNORE INTO credit_ledger(
          id, userId, projectId, taskId, kind, amount, balanceAfter, status, reason, metadataJson, idempotencyKey, createdAt, settledAt
        ) VALUES(?,?,NULL,NULL,'grant',?,?,'settled',?,?,?, ?,?)`,
      ).run(
        randomUUID(),
        userId,
        plan.monthlyCredits,
        plan.monthlyCredits,
        `开通「${plan.name}」初始创作积分`,
        JSON.stringify({ planId: plan.id }),
        `init-grant:${userId}`,
        ts,
        ts,
      );
    });
    acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
  } else {
    // 1. Check plan expiration (downgrade expired paid plans cleanly to 'free')
    if (acct.planExpiresAt && acct.planExpiresAt <= ts && acct.planId !== 'free') {
      const freePlan = getPlan('free');
      tx(() => {
        db.prepare('UPDATE users SET planId=?, updatedAt=? WHERE id=?').run(
          freePlan.id,
          ts,
          userId,
        );
        db.prepare(
          'UPDATE quota_accounts SET planId=?, maxConcurrentTasks=?, storageLimitBytes=?, planExpiresAt=NULL, updatedAt=? WHERE userId=?',
        ).run(
          freePlan.id,
          freePlan.maxConcurrentTasks,
          freePlan.maxStorageBytes,
          ts,
          userId,
        );
      });
      acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
    }

    // 2. Daily & monthly reset + monthly plan credit top-up
    if (acct.dailyResetDate !== d || acct.monthlyResetMonth !== m) {
      tx(() => {
        const fresh = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
        if (!fresh) return;
        const isNewMonth = fresh.monthlyResetMonth !== m;
        const nextDaily = fresh.dailyResetDate === d ? fresh.dailyUsedCredits : 0;
        const nextMonthly = isNewMonth ? 0 : fresh.monthlyUsedCredits;
        let nextBalance = fresh.creditBalance;
        let topUp = 0;
        const activePlan = getPlan(fresh.planId);
        if (isNewMonth && activePlan && fresh.creditBalance < activePlan.monthlyCredits) {
          topUp = activePlan.monthlyCredits - fresh.creditBalance;
          nextBalance = activePlan.monthlyCredits;
        }

        db.prepare(
          'UPDATE quota_accounts SET creditBalance=?, dailyUsedCredits=?, dailyResetDate=?, monthlyUsedCredits=?, monthlyResetMonth=?, updatedAt=? WHERE userId=?',
        ).run(nextBalance, nextDaily, d, nextMonthly, m, ts, userId);

        if (topUp > 0) {
          const idemKey = `monthly-refill:${userId}:${m}`;
          const exists = db
            .prepare('SELECT id FROM credit_ledger WHERE idempotencyKey=?')
            .get(idemKey);
          if (!exists) {
            db.prepare(
              `INSERT INTO credit_ledger(
                id, userId, projectId, taskId, kind, amount, balanceAfter, status, reason, metadataJson, idempotencyKey, createdAt, settledAt
              ) VALUES(?,?,NULL,NULL,'grant',?,?,'settled',?,?,?,?,?)`,
            ).run(
              randomUUID(),
              userId,
              topUp,
              Math.max(0, nextBalance - fresh.reservedCredits),
              `月度套餐积分补充（${activePlan.name} · ${m}）`,
              JSON.stringify({ planId: activePlan.id, month: m, monthlyCredits: activePlan.monthlyCredits }),
              idemKey,
              ts,
              ts,
            );
          }
        }
      });
      acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
    }
  }
  return acct;
}

function directoryBytes(folder) {
  if (!existsSync(folder)) return 0;
  let total = 0;
  const stack = [folder];
  while (stack.length) {
    const cur = stack.pop();
    try {
      for (const entry of readdirSync(cur, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) continue;
        const full = join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile()) total += lstatSync(full).size;
      }
    } catch {}
  }
  return total;
}

export function computeUserStorageBytes(userId, user = null) {
  let projects;
  if (user) {
    const scope = projectScopeClause(user);
    const where = scope?.sql ? `WHERE ${scope.sql}` : '';
    const params = Array.isArray(scope?.params) ? scope.params : [];
    projects = db.prepare(`SELECT p.id FROM projects p ${where}`).all(...params);
  } else {
    projects = db
      .prepare('SELECT id FROM projects WHERE ownerUserId=?')
      .all(userId);
  }
  let projectBytes = 0;
  for (const p of projects) {
    projectBytes += directoryBytes(join(dataDir, 'projects', p.id));
  }
  let recoveryBytes = 0;
  try {
    const snapCols = db.prepare('PRAGMA table_info(recovery_snapshots)').all();
    if (snapCols.some((c) => c.name === 'ownerUserId')) {
      const snapRow = db
        .prepare('SELECT coalesce(sum(bytes),0) AS total FROM recovery_snapshots WHERE ownerUserId=?')
        .get(userId);
      recoveryBytes = Number(snapRow?.total || 0);
    }
  } catch {}
  // Submission tables are created lazily on first use, including on older installations.
  const hasSubmissions = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='template_submission_files'").get();
  const submissionBytes = hasSubmissions
    ? db.prepare(`SELECT coalesce(sum(length(f.content)),0) AS bytes FROM template_submission_files f
        JOIN marketplace_items m ON m.id=f.itemId WHERE m.authorId=?`).get(userId).bytes
    : 0;
  return {
    projectBytes,
    recoveryBytes,
    submissionBytes,
    totalBytes: projectBytes + recoveryBytes + submissionBytes,
  };
}

/**
 * Enforces the user's plan storage quota before persisting incoming bytes.
 * Throws HTTP 413 if totalBytes + incomingBytes > storageLimitBytes.
 */
export function assertStorageQuota(userId, incomingBytes = 0) {
  if (!userId || process.env.MOSHU_BILLING_ENFORCE === '0') return;
  const incoming = Math.max(0, Number(incomingBytes || 0));
  const userRow = db.prepare('SELECT id, role FROM users WHERE id=?').get(userId);
  if (userRow?.role === 'admin') return;
  const acct = ensureQuotaAccount(userId);
  const limitBytes = Number(acct?.storageLimitBytes || 0);
  if (!(limitBytes > 0)) return;
  const usage = computeUserStorageBytes(userId);
  if (usage.totalBytes + incoming > limitBytes) {
    const usedMb = Math.round(usage.totalBytes / (1024 * 1024));
    const limitMb = Math.round(limitBytes / (1024 * 1024));
    fail(
      `云端存储空间不足（当前已用 ${usedMb} MB / 上限 ${limitMb} MB），请清理旧项目素材或升级方案后重试。`,
      413,
    );
  }
}

registerStorageQuotaGuard(assertStorageQuota);

/**
 * Atomically reserves credits inside a BEGIN IMMEDIATE transaction.
 * Idempotent by `idempotencyKey`.
 */
export function reserveCredits({
  userId,
  projectId = null,
  taskId = null,
  amount = 1,
  reason = '创作任务预占积分',
  idempotencyKey = null,
  metadata = {},
}) {
  if (!userId) return { skipped: true, ledgerId: null, amount: 0 };
  const cost = Math.max(0, Math.floor(Number(amount || 0)));
  if (cost === 0) return { skipped: true, ledgerId: null, amount: 0 };

  ensureQuotaAccount(userId);
  return tx(() => {
    if (idempotencyKey) {
      const prev = db
        .prepare('SELECT * FROM credit_ledger WHERE idempotencyKey=?')
        .get(idempotencyKey);
      if (prev) {
        return {
          ledgerId: prev.id,
          status: prev.status,
          amount: Math.abs(prev.amount),
          balanceAfter: prev.balanceAfter,
          reused: true,
        };
      }
    }

    const acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
    const plan = getPlan(acct.planId);
    const budgetWorkspace=checkTeamBudget(projectId,cost);
    if(budgetWorkspace)metadata={...metadata,budgetWorkspace};
    const available = acct.creditBalance - acct.reservedCredits;
    if (available < cost) {
      fail(
        `可用创作积分不足（当前可用 ${available}，本次需要 ${cost}），请前往账单中心兑换积分或升级方案。`,
        402,
      );
    }
    if (acct.dailyUsedCredits + acct.reservedCredits + cost > plan.dailyCreditCap) {
      fail(
        `已达到今日创作额度上限（${plan.dailyCreditCap} 积分/天），明日自动重置或升级套餐提升限额。`,
        429,
      );
    }

    const ledgerId = randomUUID();
    const ts = now();
    const nextReserved = acct.reservedCredits + cost;
    const effectiveBalance = acct.creditBalance - nextReserved;

    db.prepare(
      'UPDATE quota_accounts SET reservedCredits=?, updatedAt=? WHERE userId=?',
    ).run(nextReserved, ts, userId);

    db.prepare(
      `INSERT INTO credit_ledger(
        id, userId, projectId, taskId, kind, amount, balanceAfter, status, reason, metadataJson, idempotencyKey, createdAt, settledAt
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)`,
    ).run(
      ledgerId,
      userId,
      projectId,
      taskId,
      'reserve',
      -cost,
      effectiveBalance,
      'reserved',
      String(reason).slice(0, 200),
      JSON.stringify({ ...metadata, estimatedCredits: cost }),
      idempotencyKey || null,
      ts,
    );

    return {
      ledgerId,
      status: 'reserved',
      amount: cost,
      balanceAfter: effectiveBalance,
    };
  });
}

/**
 * Settles a previously reserved credit hold. Allows settling for less (or exact)
 * actualAmount, automatically refunding any unused reserved difference.
 */
export function settleCredits({ ledgerId, actualAmount = null, metadata = null }) {
  if (!ledgerId) return null;
  return tx(() => {
    const entry = db.prepare('SELECT * FROM credit_ledger WHERE id=?').get(ledgerId);
    if (!entry || entry.status !== 'reserved') return entry || null;

    const reserved = Math.abs(entry.amount);
    const charged =
      actualAmount === null
        ? reserved
        : Math.max(0, Math.min(reserved, Math.floor(Number(actualAmount))));
    const acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(entry.userId);
    const ts = now();
    const nextReserved = Math.max(0, acct.reservedCredits - reserved);
    const nextBalance = Math.max(0, acct.creditBalance - charged);
    const nextDaily = acct.dailyUsedCredits + charged;
    const nextMonthly = acct.monthlyUsedCredits + charged;

    db.prepare(
      `UPDATE quota_accounts
       SET creditBalance=?, reservedCredits=?, dailyUsedCredits=?, monthlyUsedCredits=?, updatedAt=?
       WHERE userId=?`,
    ).run(nextBalance, nextReserved, nextDaily, nextMonthly, ts, entry.userId);

    const mergedMeta = metadata
      ? JSON.stringify({ ...JSON.parse(entry.metadataJson || '{}'), ...metadata })
      : entry.metadataJson;

    db.prepare(
      `UPDATE credit_ledger
       SET kind='usage', amount=?, balanceAfter=?, status='settled', metadataJson=?, settledAt=?
       WHERE id=?`,
    ).run(-charged, Math.max(0, nextBalance - nextReserved), mergedMeta, ts, ledgerId);

    return db.prepare('SELECT * FROM credit_ledger WHERE id=?').get(ledgerId);
  });
}

/**
 * Releases a reserved credit hold completely on task cancellation or failure
 * before upstream billing occurred.
 */
export function releaseCredits({ ledgerId, reason = '任务未完成，已自动退回预占积分' }) {
  if (!ledgerId) return null;
  return tx(() => {
    const entry = db.prepare('SELECT * FROM credit_ledger WHERE id=?').get(ledgerId);
    if (!entry || entry.status !== 'reserved') return entry || null;

    const reserved = Math.abs(entry.amount);
    const acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(entry.userId);
    const ts = now();
    const nextReserved = Math.max(0, acct.reservedCredits - reserved);

    db.prepare(
      'UPDATE quota_accounts SET reservedCredits=?, updatedAt=? WHERE userId=?',
    ).run(nextReserved, ts, entry.userId);

    db.prepare(
      `UPDATE credit_ledger
       SET kind='refund', amount=0, balanceAfter=?, status='released', reason=?, settledAt=?
       WHERE id=?`,
    ).run(Math.max(0, acct.creditBalance - nextReserved), String(reason).slice(0, 200), ts, ledgerId);

    return db.prepare('SELECT * FROM credit_ledger WHERE id=?').get(ledgerId);
  });
}

export function releaseReservedCreditsForTask(taskId, reason = '任务已终止，自动退回预占积分') {
  if (!taskId) return 0;
  const rows = db
    .prepare("SELECT id FROM credit_ledger WHERE taskId=? AND status='reserved'")
    .all(taskId);
  for (const r of rows) {
    try {
      releaseCredits({ ledgerId: r.id, reason });
    } catch {}
  }
  return rows.length;
}

export function releaseReservedCreditsForProject(projectId, reason = '项目已删除，自动退回未结算预占积分') {
  if (!projectId) return 0;
  const rows = db
    .prepare("SELECT id FROM credit_ledger WHERE projectId=? AND status='reserved'")
    .all(projectId);
  for (const r of rows) {
    try {
      releaseCredits({ ledgerId: r.id, reason });
    } catch {}
  }
  return rows.length;
}

/**
 * Grants or adjusts credits atomically (e.g. redemption codes, admin top-up, refunds).
 */
export function adjustCredits({
  userId,
  delta,
  kind = 'adjust',
  reason = '积分调整',
  metadata = {},
  idempotencyKey = null,
}) {
  ensureQuotaAccount(userId);
  const amount = Math.trunc(Number(delta || 0));
  if (!Number.isFinite(amount) || amount === 0) fail('调整积分必须为非零整数');

  return tx(() => {
    if (idempotencyKey) {
      const existing = db
        .prepare('SELECT * FROM credit_ledger WHERE idempotencyKey=?')
        .get(idempotencyKey);
      if (existing) return existing;
    }
    const acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
    const nextBalance = Math.max(0, acct.creditBalance + amount);
    const ts = now();

    db.prepare(
      'UPDATE quota_accounts SET creditBalance=?, updatedAt=? WHERE userId=?',
    ).run(nextBalance, ts, userId);

    const ledgerId = randomUUID();
    const balanceAfter = Math.max(0, nextBalance - acct.reservedCredits);
    db.prepare(
      `INSERT INTO credit_ledger(
        id, userId, projectId, taskId, kind, amount, balanceAfter, status, reason, metadataJson, idempotencyKey, createdAt, settledAt
      ) VALUES(?,?,NULL,NULL,?,?,?,'settled',?,?,?,?,?)`,
    ).run(
      ledgerId,
      userId,
      kind,
      amount,
      balanceAfter,
      String(reason).slice(0, 200),
      JSON.stringify(metadata || {}),
      idempotencyKey || null,
      ts,
      ts,
    );

    return db.prepare('SELECT * FROM credit_ledger WHERE id=?').get(ledgerId);
  });
}

export function redeemCodeForUser(userId, rawCode) {
  runMigrations();
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 64) fail('请输入有效的兑换码');
  ensureQuotaAccount(userId);

  return tx(() => {
    const row = db.prepare('SELECT * FROM redemption_codes WHERE code=?').get(code);
    if (!row || row.disabled) fail('兑换码不存在或已停用', 404);
    if (row.expiresAt && row.expiresAt <= now()) fail('该兑换码已过期', 410);
    if (row.usedCount >= row.maxUses) fail('该兑换码已被领完', 409);

    const already = db
      .prepare('SELECT id FROM redemption_claims WHERE code=? AND userId=?')
      .get(code, userId);
    if (already) fail('您已经领取过该兑换码', 409);

    const ts = now();
    db.prepare('INSERT INTO redemption_claims(id, code, userId, claimedAt) VALUES(?,?,?,?)').run(
      randomUUID(),
      code,
      userId,
      ts,
    );
    db.prepare('UPDATE redemption_codes SET usedCount = usedCount + 1 WHERE code=?').run(code);

    if (row.planId) {
      const plan = getPlan(row.planId);
      const acct = db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId);
      const planDays = Math.max(0, Math.floor(Number(row.planDays || 0)));
      let planExpiresAt = acct?.planExpiresAt || null;
      if (plan.id === 'free') {
        planExpiresAt = null;
      } else if (planDays > 0) {
        const curExpMs =
          acct?.planId === plan.id && acct?.planExpiresAt
            ? Date.parse(acct.planExpiresAt)
            : 0;
        const baseMs = curExpMs > Date.now() ? curExpMs : Date.now();
        planExpiresAt = new Date(baseMs + planDays * 86400000).toISOString();
      } else {
        planExpiresAt = null;
      }
      db.prepare('UPDATE users SET planId=?, updatedAt=? WHERE id=?').run(plan.id, ts, userId);
      db.prepare(
        'UPDATE quota_accounts SET planId=?, maxConcurrentTasks=?, storageLimitBytes=?, planExpiresAt=?, updatedAt=? WHERE userId=?',
      ).run(plan.id, plan.maxConcurrentTasks, plan.maxStorageBytes, planExpiresAt, ts, userId);
    }

    let ledger = null;
    if (row.credits > 0) {
      ledger = adjustCredits({
        userId,
        delta: row.credits,
        kind: 'redeem',
        reason: `兑换码 ${code}${row.note ? `（${row.note}）` : ''}`,
        metadata: { code, planId: row.planId || null },
        idempotencyKey: `redeem:${code}:${userId}`,
      });
    }

    return {
      ok: true,
      code,
      creditsAdded: row.credits,
      planId: row.planId || null,
      ledger,
      account: db.prepare('SELECT * FROM quota_accounts WHERE userId=?').get(userId),
    };
  });
}

function listCreditLedger(userId, limit) {
  // An uncertain image submission keeps its hold until the user verifies the result.
  return db
    .prepare(
      `SELECT c.*, t.state AS taskState
       FROM credit_ledger c LEFT JOIN tasks t ON t.id=c.taskId AND t.projectId=c.projectId
       WHERE c.userId=? ORDER BY c.createdAt DESC, c.rowid DESC LIMIT ?`,
    )
    .all(userId, limit)
    .map((row) => ({ ...row, metadata: JSON.parse(row.metadataJson || '{}') }));
}

export function getBillingOverview(userId, user = null) {
  const acct = ensureQuotaAccount(userId);
  const plan = getPlan(acct.planId);
  const storage = computeUserStorageBytes(userId, user);
  const ledger = listCreditLedger(userId, 50);

  // Group settled usage by the same Beijing calendar days as the daily cap.
  const since = new Date(`${todayStr()}T00:00:00+08:00`).getTime() - 13 * 86400000;
  const dailyRows = db
    .prepare(
      `SELECT date(coalesce(settledAt,createdAt), '+8 hours') AS day,
              sum(CASE WHEN amount < 0 AND kind IN ('usage','charge') THEN -amount ELSE 0 END) AS used,
              sum(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS added
       FROM credit_ledger
       WHERE userId=? AND status='settled' AND coalesce(settledAt,createdAt) >= ?
       GROUP BY day ORDER BY day ASC`,
    )
    .all(userId, new Date(since).toISOString());

  return {
    account: {
      ...acct,
      availableCredits: Math.max(0, acct.creditBalance - acct.reservedCredits),
    },
    plan: {
      ...plan,
      allowByok: !!plan.allowByok,
      features: JSON.parse(plan.featuresJson || '[]'),
    },
    storage: {
      ...storage,
      limitBytes: acct.storageLimitBytes,
    },
    costs: TASK_CREDIT_COSTS,
    plans: listPlans(),
    dailyTrend: dailyRows,
    ledger,
  };
}

/**
 * Validates and consumes an invite code during user registration (supports both
 * the legacy single auth_config.inviteCode and the new multi-code invite_codes pool).
 */
export function verifyAndConsumeInviteCode(rawCode, fallbackLegacyCode = '') {
  runMigrations();
  const code = String(rawCode || '').trim();
  if (!code) fail('请输入有效的注册邀请码', 403);

  const upper = code.toUpperCase();
  const row = db
    .prepare('SELECT * FROM invite_codes WHERE upper(code)=?')
    .get(upper);
  if (row) {
    if (row.disabled) fail('该邀请码已被停用', 403);
    if (row.expiresAt && row.expiresAt <= now()) fail('该邀请码已过期', 403);
    if (row.usedCount >= row.maxUses) fail('该邀请码使用次数已满', 403);
    const info = db
      .prepare(
        'UPDATE invite_codes SET usedCount = usedCount + 1 WHERE code = ? AND disabled = 0 AND usedCount < maxUses AND (expiresAt IS NULL OR expiresAt > ?)',
      )
      .run(row.code, now());
    if (Number(info.changes || 0) !== 1) {
      fail('该邀请码使用次数已满或已失效', 403);
    }
    return { code: row.code, bonusCredits: Number(row.bonusCredits || 0) };
  }

  if (fallbackLegacyCode && code === fallbackLegacyCode) {
    return { code, bonusCredits: 0 };
  }
  fail('邀请码无效，请向管理员获取有效邀请码', 403);
}

export async function handleBillingApi(req, res, url, auth) {
  const path = url.pathname;
  const method = req.method;

  if (path === '/api/billing/overview' && method === 'GET') {
    json(res, getBillingOverview(auth.user.id, auth.user));
    return true;
  }

  if (path === '/api/billing/plans' && method === 'GET') {
    json(res, { plans: listPlans(), costs: TASK_CREDIT_COSTS });
    return true;
  }

  if (path === '/api/billing/ledger' && method === 'GET') {
    const limit = Math.min(200, Math.max(10, Number(url.searchParams.get('limit') || 60)));
    json(res, { ledger: listCreditLedger(auth.user.id, limit) });
    return true;
  }

  if (path === '/api/billing/redeem' && method === 'POST') {
    checkRateLimit(req, 'billing-redeem', 10, 10 * 60 * 1000);
    const input = await body(req);
    json(res, redeemCodeForUser(auth.user.id, input.code), 200);
    return true;
  }

  // Admin Billing & Codes Endpoints
  if (path === '/api/admin/billing/codes' && method === 'GET') {
    if (!isAdmin(auth.user)) fail('仅管理员可访问', 403);
    const redemptionCodes = db
      .prepare('SELECT * FROM redemption_codes ORDER BY createdAt DESC LIMIT 200')
      .all();
    const inviteCodes = db
      .prepare('SELECT * FROM invite_codes ORDER BY createdAt DESC LIMIT 200')
      .all();
    json(res, { redemptionCodes, inviteCodes });
    return true;
  }

  if (path === '/api/admin/billing/redemption-codes' && method === 'POST') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    const input = await body(req);
    const count = Math.min(50, Math.max(1, Number(input.count || 1)));
    const credits = Math.max(0, Math.min(10_000_000, Math.floor(Number(input.credits || 500))));
    const maxUses = Math.max(1, Math.min(10000, Math.floor(Number(input.maxUses || 1))));
    const planId = input.planId ? getPlan(input.planId).id : null;
    const planDays =
      input.planDays !== undefined
        ? Math.max(0, Math.min(3650, Math.floor(Number(input.planDays) || 0)))
        : 30;
    const note = String(input.note || '').trim().slice(0, 120);
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + Number(input.expiresInDays) * 86400000).toISOString()
      : null;
    const prefix = String(input.prefix || 'MS')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'MS';

    const created = [];
    const ts = now();
    tx(() => {
      const ins = db.prepare(
        `INSERT INTO redemption_codes(code, kind, credits, planId, planDays, maxUses, usedCount, expiresAt, createdBy, note, disabled, createdAt)
         VALUES(?,?,?,?,?,?,0,?,?,?,0,?)`,
      );
      for (let i = 0; i < count; i++) {
        const code =
          count === 1 && input.code
            ? String(input.code).trim().toUpperCase().slice(0, 64)
            : `${prefix}-${randomBytes(4).toString('hex').toUpperCase()}`;
        ins.run(
          code,
          planId ? 'plan' : 'credits',
          credits,
          planId,
          planDays,
          maxUses,
          expiresAt,
          auth.user.username,
          note,
          ts,
        );
        created.push({ code, credits, planId, planDays, maxUses, expiresAt, note });
      }
    });
    json(res, { created }, 201);
    return true;
  }

  if (path === '/api/admin/billing/invite-codes' && method === 'POST') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    const input = await body(req);
    const count = Math.min(50, Math.max(1, Number(input.count || 1)));
    const maxUses = Math.max(1, Math.min(10000, Math.floor(Number(input.maxUses || 5))));
    const bonusCredits = Math.max(0, Math.min(100000, Math.floor(Number(input.bonusCredits ?? 500))));
    const note = String(input.note || '').trim().slice(0, 120);
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + Number(input.expiresInDays) * 86400000).toISOString()
      : null;

    const created = [];
    const ts = now();
    tx(() => {
      const ins = db.prepare(
        `INSERT INTO invite_codes(code, maxUses, usedCount, bonusCredits, expiresAt, createdBy, note, disabled, createdAt)
         VALUES(?,?,0,?,?,?,?,0,?)`,
      );
      for (let i = 0; i < count; i++) {
        const code =
          count === 1 && input.code
            ? String(input.code).trim().toUpperCase().slice(0, 64)
            : `INV-${randomBytes(3).toString('hex').toUpperCase()}`;
        ins.run(code, maxUses, bonusCredits, expiresAt, auth.user.username, note, ts);
        created.push({ code, maxUses, bonusCredits, expiresAt, note });
      }
    });
    json(res, { created }, 201);
    return true;
  }

  const redeemToggle = path.match(/^\/api\/admin\/billing\/redemption-codes\/([^/]+)$/);
  if (redeemToggle && method === 'PATCH') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    const code = decodeURIComponent(redeemToggle[1]).trim().toUpperCase();
    const row = db.prepare('SELECT * FROM redemption_codes WHERE upper(code)=?').get(code);
    if (!row) fail('兑换码不存在', 404);
    const input = await body(req);
    const nextDisabled = typeof input.disabled === 'boolean' ? (input.disabled ? 1 : 0) : row.disabled;
    const nextNote = typeof input.note === 'string' ? input.note.trim().slice(0, 120) : row.note;
    db.prepare('UPDATE redemption_codes SET disabled=?, note=? WHERE code=?').run(
      nextDisabled,
      nextNote,
      row.code,
    );
    json(res, { item: db.prepare('SELECT * FROM redemption_codes WHERE code=?').get(row.code) });
    return true;
  }

  const inviteToggle = path.match(/^\/api\/admin\/billing\/invite-codes\/([^/]+)$/);
  if (inviteToggle && method === 'PATCH') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    const code = decodeURIComponent(inviteToggle[1]).trim().toUpperCase();
    const row = db.prepare('SELECT * FROM invite_codes WHERE upper(code)=?').get(code);
    if (!row) fail('邀请码不存在', 404);
    const input = await body(req);
    const nextDisabled = typeof input.disabled === 'boolean' ? (input.disabled ? 1 : 0) : row.disabled;
    const nextNote = typeof input.note === 'string' ? input.note.trim().slice(0, 120) : row.note;
    db.prepare('UPDATE invite_codes SET disabled=?, note=? WHERE code=?').run(
      nextDisabled,
      nextNote,
      row.code,
    );
    json(res, { item: db.prepare('SELECT * FROM invite_codes WHERE code=?').get(row.code) });
    return true;
  }

  const adjMatch = path.match(/^\/api\/admin\/users\/([a-f\d-]{36})\/credits$/);
  if (adjMatch && method === 'POST') {
    if (!isAdmin(auth.user)) fail('仅管理员可操作', 403);
    const targetId = adjMatch[1];
    const target = db.prepare('SELECT id, username FROM users WHERE id=?').get(targetId);
    if (!target) fail('用户不存在', 404);
    const input = await body(req);
    if (input.planId) {
      const plan = getPlan(input.planId);
      const ts = now();
      ensureQuotaAccount(targetId);
      db.prepare('UPDATE users SET planId=?, updatedAt=? WHERE id=?').run(plan.id, ts, targetId);
      db.prepare(
        'UPDATE quota_accounts SET planId=?, maxConcurrentTasks=?, storageLimitBytes=?, updatedAt=? WHERE userId=?',
      ).run(plan.id, plan.maxConcurrentTasks, plan.maxStorageBytes, ts, targetId);
    }
    let ledger = null;
    if (input.delta && Number(input.delta) !== 0) {
      ledger = adjustCredits({
        userId: targetId,
        delta: Number(input.delta),
        kind: 'admin_adjust',
        reason: String(input.reason || `管理员 ${auth.user.username} 调整积分`),
        metadata: { actor: auth.user.username },
      });
    }
    json(res, {
      ok: true,
      ledger,
      account: ensureQuotaAccount(targetId),
    });
    return true;
  }

  return false;
}
