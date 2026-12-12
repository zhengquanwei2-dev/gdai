import { randomUUID } from 'node:crypto';
import { db, now, fail, single } from '../store.mjs';
import { runMigrations } from '../db/migrations.mjs';

const rateBuckets = new Map();
const RATE_SWEEP_MS = 10 * 60 * 1000;
let lastRateSweep = Date.now();

export function clientIp(req) {
  if (process.env.MOSHU_TRUST_PROXY === '1') {
    const fwd = req?.headers?.['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
      return fwd.split(',')[0].trim().slice(0, 64);
    }
  }
  return String(req?.socket?.remoteAddress || '').slice(0, 64);
}

function sweepRateBuckets(nowMs = Date.now()) {
  lastRateSweep = nowMs;
  for (const [k, entry] of rateBuckets.entries()) {
    if (nowMs - entry.lastSeen > Math.max(entry.windowMs || 0, 15 * 60 * 1000)) {
      rateBuckets.delete(k);
    }
  }
}

export function checkRateLimit(req, bucketKey, maxAttempts = 25, windowMs = 5 * 60 * 1000) {
  const t = Date.now();
  if (rateBuckets.size > 500 || t - lastRateSweep > RATE_SWEEP_MS) {
    sweepRateBuckets(t);
  }
  const key = `${bucketKey}:${clientIp(req)}`;
  const entry = rateBuckets.get(key);
  const list = (entry?.hits || []).filter((ts) => t - ts < windowMs);
  if (list.length >= maxAttempts) {
    fail('操作过于频繁，请稍后再试', 429);
  }
  list.push(t);
  rateBuckets.set(key, { hits: list, windowMs, lastSeen: t });
}

const rateSweepTimer = setInterval(() => sweepRateBuckets(), RATE_SWEEP_MS);
rateSweepTimer.unref?.();

function tableExists(name) {
  return !!db
    .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
    .get(name);
}

/**
 * Ensures the given user has a personal workspace and returns it.
 */
export function ensureUserWorkspace(user) {
  runMigrations();
  if (!user?.id) return null;
  const existing = db
    .prepare('SELECT * FROM workspaces WHERE ownerUserId=? ORDER BY rowid ASC LIMIT 1')
    .get(user.id);
  if (existing) return existing;

  const ts = now();
  const wsId = randomUUID();
  const safeBase = String(user.username || 'space')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 20) || 'space';
  const slug = `${safeBase}-${wsId.slice(0, 6)}`;
  const planId = user.planId || (user.role === 'admin' ? 'enterprise' : 'free');
  db.prepare(
    'INSERT INTO workspaces(id, slug, name, ownerUserId, planId, settingsJson, createdAt, updatedAt) VALUES(?,?,?,?,?,?,?,?)',
  ).run(
    wsId,
    slug,
    `${user.displayName || user.username || '个人'} 的工作空间`,
    user.id,
    planId,
    '{}',
    ts,
    ts,
  );
  db.prepare(
    'INSERT OR IGNORE INTO workspace_members(workspaceId, userId, role, joinedAt) VALUES(?,?,?,?)',
  ).run(wsId, user.id, 'owner', ts);
  return db.prepare('SELECT * FROM workspaces WHERE id=?').get(wsId);
}

export function listUserWorkspaces(user) {
  runMigrations();
  if (!user?.id) return [];
  ensureUserWorkspace(user);
  return db
    .prepare(
      `SELECT w.*, m.role AS memberRole, json_extract(w.settingsJson, '$.team') AS team,
              (SELECT count(*) FROM projects p WHERE p.workspaceId = w.id) AS projectCount
       FROM workspaces w
       JOIN workspace_members m ON m.workspaceId = w.id
       WHERE m.userId = ?
       ORDER BY CASE WHEN w.ownerUserId = ? THEN 0 ELSE 1 END, w.createdAt ASC`,
    )
    .all(user.id, user.id);
}

export function getPrimaryAdminUser() {
  if (!tableExists('users')) return null;
  return (
    db
      .prepare("SELECT * FROM users WHERE role='admin' ORDER BY rowid ASC LIMIT 1")
      .get() || db.prepare('SELECT * FROM users ORDER BY rowid ASC LIMIT 1').get()
  );
}

export function isAdmin(user) {
  return Boolean(user && user.role === 'admin');
}

export function workspaceMembership(user, workspaceId) {
  if (!user || !workspaceId) return null;
  return db.prepare(`SELECT w.id, w.ownerUserId, w.settingsJson, m.role
    FROM workspaces w JOIN workspace_members m ON m.workspaceId=w.id
    WHERE w.id=? AND m.userId=?`).get(workspaceId, user.id) || null;
}

export function assertWorkspaceEditor(user, workspaceId) {
  if (typeof workspaceId !== 'string' || !/^[a-f0-9-]{36}$/.test(workspaceId)) fail('工作区不存在', 404);
  const membership = workspaceMembership(user, workspaceId);
  if (!membership) fail('工作区不存在', 404);
  if (!['owner', 'editor', 'member'].includes(membership.role)) fail('只读成员不能新建项目', 403);
  return membership;
}

/**
 * Checks whether `user` can read or mutate `projectRow`.
 * Admins can read/manage all projects (or scope to their own in regular views);
 * Regular users can ONLY access projects they own or belong to via workspace_members.
 */
export function canAccessProjectRow(user, projectRow, { allowAdminOverride = true } = {}) {
  if (!projectRow) return false;
  if (!user) return false;
  if (allowAdminOverride && isAdmin(user)) return true;
  if (projectRow.workspaceId && tableExists('workspace_members'))
    return Boolean(workspaceMembership(user, projectRow.workspaceId));
  return Boolean(projectRow.ownerUserId && projectRow.ownerUserId === user.id);
}

export function canEditProjectRow(user, project, { allowAdminOverride = true } = {}) {
  if (!user || !project) return false;
  if (allowAdminOverride && isAdmin(user)) return true;
  if (!project.workspaceId) return project.ownerUserId === user.id;
  return ['owner', 'editor', 'member'].includes(workspaceMembership(user, project.workspaceId)?.role);
}

/**
 * Throws 404 (not 403, preventing resource existence enumeration) if user cannot
 * access the target project. Returns the project row when authorized.
 */
export function assertProjectAccess(user, projectId, { allowAdminOverride = true, write = false } = {}) {
  if (!user) fail('请先登录果冻AI 账号', 401);
  if (!/^[a-f0-9-]{36}$/.test(String(projectId || ''))) {
    fail('项目不存在', 404);
  }
  const row = single('projects', projectId);
  if (!row || !canAccessProjectRow(user, row, { allowAdminOverride })) {
    fail('项目不存在或无访问权限', 404);
  }
  if (write && !canEditProjectRow(user, row, { allowAdminOverride })) fail('这是只读项目权限', 403);
  return row;
}

export function assertAssetAccess(user, assetId) {
  if (!user) fail('请先登录果冻AI 账号', 401);
  const asset = single('assets', assetId);
  if (!asset) fail('素材不存在', 404);
  assertProjectAccess(user, asset.projectId);
  return asset;
}

export function assertSnapshotAccess(user, snapshotId) {
  if (!user) fail('请先登录果冻AI 账号', 401);
  const snap = db
    .prepare('SELECT * FROM recovery_snapshots WHERE id=?')
    .get(snapshotId);
  if (!snap) fail('备份快照不存在', 404);
  if (!isAdmin(user)) {
    const ownedDirectly = snap.ownerUserId && snap.ownerUserId === user.id;
    const ownedViaProject =
      snap.projectId &&
      canAccessProjectRow(user, single('projects', snap.projectId), {
        allowAdminOverride: false,
      });
    if (!ownedDirectly && !ownedViaProject) {
      fail('备份快照不存在或无访问权限', 404);
    }
  }
  return snap;
}

export function assertWorkflowAccess(user, workflowId, { write = false } = {}) {
  if (!user) fail('请先登录果冻AI 账号', 401);
  if (!tableExists('workflow_library')) fail('工作流不存在', 404);
  const wf = db.prepare('SELECT * FROM workflow_library WHERE id=?').get(workflowId);
  if (!wf) fail('工作流不存在', 404);
  if (isAdmin(user)) return wf;
  const isOwner = wf.ownerUserId && wf.ownerUserId === user.id;
  if (write) {
    if (!isOwner) fail('仅工作流创建者或管理员可修改此工作流', 403);
    return wf;
  }
  if (isOwner || wf.visibility === 'public') return wf;
  if (wf.workspaceId && tableExists('workspace_members')) {
    const mem = db
      .prepare('SELECT 1 FROM workspace_members WHERE workspaceId=? AND userId=?')
      .get(wf.workspaceId, user.id);
    if (mem) return wf;
  }
  fail('工作流不存在或无访问权限', 404);
}

/**
 * Redacts infrastructure endpoints/proxies when returning providers to non-admin users.
 */
export function sanitizeProviderForRole(provider, user) {
  if (!provider || isAdmin(user)) return provider;
  const { baseUrl, proxyUrl, ...safe } = provider;
  return {
    ...safe,
    managedByAdmin: true,
    baseUrl: '',
    proxyUrl: '',
  };
}

/**
 * Redacts infrastructure URLs/proxies from publicSettings for non-admin users.
 */
export function sanitizeSettingsForRole(pubSettings, user) {
  if (!pubSettings || isAdmin(user)) return pubSettings;
  const copy = structuredClone(pubSettings);
  for (const key of ['chat', 'coding', 'image', 'comfy']) {
    if (copy[key]) {
      copy[key].baseUrl = copy[key].baseUrl ? '托管服务' : '';
      if ('proxyUrl' in copy[key]) copy[key].proxyUrl = '';
      if ('serverUrl' in copy[key]) copy[key].serverUrl = '';
    }
  }
  copy.plugins = (copy.plugins || []).map((p) => ({
    ...p,
    url: p.url?.startsWith('builtin:') ? p.url : '托管插件',
  }));
  return copy;
}

/**
 * Validates Host & Origin headers with support for localhost, configurable
 * MOSHU_PUBLIC_ORIGINS, and reverse proxies (Nginx HTTPS).
 */
export function checkRequestOrigin(req, mainPort) {
  const host = String(req.headers.host || '').trim().toLowerCase();
  if (!host) return false;

  const extraOrigins = String(process.env.MOSHU_PUBLIC_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const trustProxy = process.env.MOSHU_TRUST_PROXY === '1';

  const allowedHosts = new Set([
    `localhost:${mainPort}`,
    `127.0.0.1:${mainPort}`,
  ]);

  for (const orig of extraOrigins) {
    try {
      allowedHosts.add(new URL(orig).host.toLowerCase());
    } catch {}
  }

  const hostAllowed = allowedHosts.has(host) || (trustProxy && /^[a-z0-9.-]+(?::\d{1,5})?$/.test(host));
  if (!hostAllowed) return false;

  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (origin && origin !== 'null') {
    let originHost = '';
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      return false;
    }
    const xfHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const matched =
      origin === `http://${host}` ||
      origin === `https://${host}` ||
      (xfHost && (originHost === xfHost)) ||
      extraOrigins.includes(origin) ||
      allowedHosts.has(originHost);
    if (!matched) return false;
  }

  if (
    req.headers['sec-fetch-site'] === 'cross-site' &&
    req.headers['sec-fetch-mode'] !== 'navigate' &&
    !String(req.url || '').startsWith('/preview/') &&
    !String(req.url || '').startsWith('/api/public/')
  ) {
    return false;
  }

  return true;
}

/**
 * Builds the SQL WHERE fragment & params restricting projects to the caller.
 * Admins viewing their regular workspace see their own projects unless `scope=all` is passed.
 */
export function projectScopeClause(user, { alias = 'p', includeAllForAdmin = false } = {}) {
  if (!user) return { sql: '1=0', params: [] };
  if (includeAllForAdmin && isAdmin(user)) return { sql: '1=1', params: [] };
  const colOwner = alias ? `${alias}.ownerUserId` : 'ownerUserId';
  const colWs = alias ? `${alias}.workspaceId` : 'workspaceId';
  if (isAdmin(user)) {
    // Admin sees own projects + any workspace they belong to + legacy unowned rows
    return {
      sql: `(${colOwner}=? OR ${colOwner} IS NULL OR ${colOwner}='' OR ${colWs} IN (SELECT workspaceId FROM workspace_members WHERE userId=?))`,
      params: [user.id, user.id],
    };
  }
  return {
    sql: `((${colWs} IS NULL AND ${colOwner}=?) OR ${colWs} IN (SELECT workspaceId FROM workspace_members WHERE userId=?))`,
    params: [user.id, user.id],
  };
}
