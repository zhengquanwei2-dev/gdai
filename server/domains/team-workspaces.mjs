import { createHash, randomBytes } from 'node:crypto';
import { checkRateLimit, workspaceMembership } from '../security/tenant.mjs';
import { body, json } from '../http.mjs';
import { db, fail, now, tx } from '../store.mjs';

const membershipRoute =
  /^\/api\/workspaces\/([a-f0-9-]{36})\/(members|invites|budget)(?:\/([a-f0-9-]{36}))?$/;

function budget(workspaceId, settings) {
  const monthlyLimit = JSON.parse(settings || '{}').monthlyLimit ?? null;
  const used = db
    .prepare(
      `SELECT COALESCE(SUM(-amount),0) AS total FROM credit_ledger l
    WHERE amount<0 AND status IN ('reserved','settled') AND kind IN ('usage','reserve')
      AND (status='reserved' OR strftime('%Y-%m',l.createdAt,'+8 hours')=strftime('%Y-%m','now','+8 hours'))
      AND (json_extract(l.metadataJson,'$.budgetWorkspace')=? OR l.projectId IN (SELECT id FROM projects WHERE workspaceId=?))`,
    )
    .get(workspaceId, workspaceId).total;
  return { monthlyLimit, used };
}
export function checkTeamBudget(projectId, cost) {
  if (!projectId) return null;
  const row = db
    .prepare(
      `SELECT w.id,w.settingsJson FROM workspaces w JOIN projects p ON p.workspaceId=w.id
    WHERE p.id=? AND json_extract(w.settingsJson,'$.team')=1`,
    )
    .get(projectId);
  if (!row) return null;
  const { monthlyLimit, used } = budget(row.id, row.settingsJson);
  if (monthlyLimit !== null && used + cost > monthlyLimit)
    fail('本次操作超出本月团队预算，请联系团队所有者。', 402);
  return row.id;
}
function initialize() {
  db.exec(`CREATE TABLE IF NOT EXISTS workspace_team_invites(
    tokenHash TEXT PRIMARY KEY,
    workspaceId TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    targetUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('editor','viewer')),
    expiresAt TEXT NOT NULL
  )`);
}

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function targetRole(role) {
  if (!['editor', 'viewer'].includes(role)) fail('请选择编辑者或查看者', 422);
  return role;
}

export async function handleTeamWorkspaces(req, res, url, user) {
  const accept = url.pathname === '/api/workspaces/invites/accept';
  const route = url.pathname.match(membershipRoute);
  if (!accept && !route) return false;
  if (!user) fail('请先登录', 401);
  initialize();
  if (accept && req.method === 'POST') {
    checkRateLimit(req, 'workspace-accept', 15, 10 * 60 * 1000);
    const { token } = await body(req, 4096);
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) fail('邀请不存在或已失效', 404);
    const workspaceId = tx(() => {
      const invite = db
        .prepare('SELECT * FROM workspace_team_invites WHERE tokenHash=? AND targetUserId=? AND expiresAt>?')
        .get(digest(token), user.id, now());
      if (!invite) fail('邀请不存在或已失效', 404);
      db.prepare(
        'INSERT OR IGNORE INTO workspace_members(workspaceId,userId,role,joinedAt) VALUES(?,?,?,?)',
      ).run(invite.workspaceId, user.id, invite.role, now());
      db.prepare('DELETE FROM workspace_team_invites WHERE tokenHash=?').run(invite.tokenHash);
      return invite.workspaceId;
    });
    json(res, { ok: true, workspaceId });
    return true;
  }
  if (!route) fail('邀请操作不可用', 405);
  const [, workspaceId, collection, memberId] = route;
  const membership = workspaceMembership(user, workspaceId);
  if (!membership) fail('工作区不存在', 404);
  if (JSON.parse(membership.settingsJson || '{}').team !== true) fail('请选择团队工作区', 422);
  if (collection === 'budget' && !memberId) {
    if (req.method === 'GET') {
      json(res, budget(workspaceId, membership.settingsJson));
      return true;
    }
    if (membership.ownerUserId !== user.id) fail('只有团队所有者能设置预算。', 403);
    if (req.method !== 'PUT') fail('无效操作。', 405);
    const { monthlyLimit } = await body(req, 2048);
    if (
      monthlyLimit !== null &&
      (!Number.isSafeInteger(monthlyLimit) || monthlyLimit < 0 || monthlyLimit > 100000000)
    )
      fail('请输入有效预算。');
    const updated = db
      .prepare(
        "UPDATE workspaces SET settingsJson=json_set(settingsJson,'$.monthlyLimit',?),updatedAt=? WHERE id=? AND ownerUserId=? RETURNING settingsJson",
      )
      .get(monthlyLimit, now(), workspaceId, user.id);
    json(res, budget(workspaceId, updated.settingsJson));
    return true;
  }
  if (collection === 'members' && !memberId && req.method === 'GET') {
    const members = db
      .prepare(
        `SELECT u.id,u.username,u.displayName,m.role,m.joinedAt
      FROM workspace_members m JOIN users u ON u.id=m.userId WHERE m.workspaceId=? ORDER BY m.joinedAt,u.username`,
      )
      .all(workspaceId);
    json(res, { members });
    return true;
  }
  if (membership.ownerUserId !== user.id) fail('只有所有者可以管理成员', 403);
  if (collection === 'invites' && !memberId && req.method === 'POST') {
    checkRateLimit(req, 'workspace-invite:' + workspaceId, 30, 60 * 60 * 1000);
    const input = await body(req, 4096);
    const target = db.prepare("SELECT id FROM users WHERE username=? AND status='active'").get(
      String(input.username || '')
        .trim()
        .toLowerCase(),
    );
    if (!target) fail('找不到此用户名，请让对方先创建账户', 404);
    if (
      db
        .prepare('SELECT 1 FROM workspace_members WHERE workspaceId=? AND userId=?')
        .get(workspaceId, target.id)
    )
      fail('此用户已经加入工作区', 409);
    const role = targetRole(input.role);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    tx(() => {
      db.prepare(
        'DELETE FROM workspace_team_invites WHERE expiresAt<=? OR (workspaceId=? AND targetUserId=?)',
      ).run(now(), workspaceId, target.id);
      db.prepare('INSERT INTO workspace_team_invites VALUES(?,?,?,?,?)').run(
        digest(token),
        workspaceId,
        target.id,
        role,
        expiresAt,
      );
    });
    json(res, { token, role, expiresAt }, 201);
    return true;
  }
  if (collection === 'members' && memberId && ['PATCH', 'DELETE'].includes(req.method)) {
    if (memberId === membership.ownerUserId) fail('不能变更工作区所有者权限', 409);
    const changed =
      req.method === 'DELETE'
        ? db
            .prepare('DELETE FROM workspace_members WHERE workspaceId=? AND userId=?')
            .run(workspaceId, memberId)
        : db
            .prepare('UPDATE workspace_members SET role=? WHERE workspaceId=? AND userId=?')
            .run(targetRole((await body(req, 4096)).role), workspaceId, memberId);
    if (!changed.changes) fail('成员不存在', 404);
    json(res, { ok: true });
    return true;
  }
  fail('成员操作不可用', 405);
}
