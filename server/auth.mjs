import { handleVerifiedRecovery, recoveryEnabled } from './domains/verified-recovery.mjs';
import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { db, now, fail, dataDir, tx } from './store.mjs';
import { body, json } from './http.mjs';
import { runMigrations, ensureTenantBackfill } from './db/migrations.mjs';
import {
  checkRateLimit,
  clientIp,
  ensureUserWorkspace,
  listUserWorkspaces,
} from './security/tenant.mjs';
import {
  adjustCredits,
  ensureQuotaAccount,
  verifyAndConsumeInviteCode,
} from './domains/billing.mjs';
import { pushNotification } from './domains/support.mjs';
import { issueHumanChallenge, verifyHumanChallenge } from './human-challenge.mjs';
import LEGAL_DOCUMENT_VERSIONS from '../public/legal-versions.json' with { type: 'json' };
export { checkRateLimit };

const SESSION_COOKIE = 'moshu_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  displayName TEXT NOT NULL,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active',
  quotaNote TEXT NOT NULL DEFAULT '',
  lastLoginAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
  tokenHash TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  userAgent TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  lastUsedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(userId);
CREATE TABLE IF NOT EXISTS auth_config(
  id INTEGER PRIMARY KEY CHECK (id = 1),
  allowRegistration INTEGER NOT NULL DEFAULT 1,
  requireInviteCode INTEGER NOT NULL DEFAULT 0,
  inviteCode TEXT NOT NULL DEFAULT '',
  announcement TEXT NOT NULL DEFAULT '',
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actorId TEXT,
  actorName TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_created ON audit_logs(createdAt DESC);
CREATE TABLE IF NOT EXISTS legal_acceptances(
  userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  termsVersion TEXT NOT NULL,
  privacyVersion TEXT NOT NULL,
  aiDisclaimerVersion TEXT NOT NULL,
  acceptedAt TEXT NOT NULL
);
`);

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('scrypt$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const actual = scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function purgeExpiredSessions() {
  const info = db.prepare('DELETE FROM sessions WHERE expiresAt <= ?').run(now());
  return Number(info.changes || 0);
}

function writeAudit(actor, action, target = '', detail = '', req = null) {
  try {
    db.prepare(
      'INSERT INTO audit_logs(actorId,actorName,action,target,detail,ip,createdAt) VALUES(?,?,?,?,?,?,?)',
    ).run(
      actor?.id || null,
      actor?.username || 'anonymous',
      action,
      String(target).slice(0, 120),
      String(detail).slice(0, 400),
      req ? clientIp(req) : '',
      now(),
    );
  } catch {}
}

function ensureAuthBootstrap() {
  const cfg = db.prepare('SELECT id FROM auth_config WHERE id=1').get();
  if (!cfg) {
    db.prepare(
      'INSERT INTO auth_config(id,allowRegistration,requireInviteCode,inviteCode,announcement,updatedAt) VALUES(1,1,0,?,?,?)',
    ).run('', '', now());
  }
  const hasAdmin = db
    .prepare("SELECT id FROM users WHERE username='admin' OR role='admin' LIMIT 1")
    .get();
  if (!hasAdmin) {
    const envPass = process.env.MOSHU_ADMIN_INIT_PASSWORD;
    const initPassword = envPass || randomBytes(14).toString('base64url');
    const mustChange = envPass ? 0 : 1;
    const ts = now();
    const adminId = randomUUID();
    db.prepare(
      'INSERT INTO users(id,username,displayName,passwordHash,role,status,quotaNote,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)',
    ).run(
      adminId,
      'admin',
      '超级管理员',
      hashPassword(initPassword),
      'admin',
      'active',
      '系统默认管理员',
      ts,
      ts,
    );
    runMigrations();
    db.prepare('UPDATE users SET mustChangePassword=?, planId=? WHERE id=?').run(
      mustChange,
      'enterprise',
      adminId,
    );
    if (!envPass) {
      process.stderr.write(
        `[Moshu Security] 已初始化默认管理员账号 (username=admin)，请通过 MOSHU_ADMIN_INIT_PASSWORD 指定口令或在首次登录后立即改密。\n`,
      );
    }
  }
  runMigrations();
  ensureTenantBackfill();
  const primaryAdmin = db.prepare("SELECT id FROM users WHERE role='admin' ORDER BY rowid ASC LIMIT 1").get();
  if (primaryAdmin) ensureQuotaAccount(primaryAdmin.id, 'enterprise');
}

ensureAuthBootstrap();

export function getAuthConfig() {
  const row = db.prepare('SELECT * FROM auth_config WHERE id=1').get();
  return {
    allowRegistration: !!row?.allowRegistration,
    requireInviteCode: !!row?.requireInviteCode,
    inviteCode: row?.inviteCode || '',
    announcement: row?.announcement || '',
    updatedAt: row?.updatedAt || '',
  };
}

function publicAuthConfig() {
  const cfg = getAuthConfig();
  return {
    recoveryEnabled: recoveryEnabled(),
    allowRegistration: cfg.allowRegistration,
    requireInviteCode: cfg.requireInviteCode,
    announcement: cfg.announcement,
  };
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    email: row.email || '',
    avatarUrl: row.avatarUrl || '',
    bio: row.bio || '',
    role: row.role,
    status: row.status,
    planId: row.planId || (row.role === 'admin' ? 'enterprise' : 'free'),
    mustChangePassword: Boolean(row.mustChangePassword),
    quotaNote: row.quotaNote || '',
    lastLoginAt: row.lastLoginAt || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function parseCookies(req) {
  const raw = req.headers.cookie;
  const out = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function extractToken(req, url) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE]) return cookies[SESSION_COOKIE];
  const qToken = url?.searchParams?.get('token');
  if (qToken && qToken.trim()) return qToken.trim();
  return '';
}

function setSessionCookie(req, res, token) {
  const isHttps =
    (process.env.MOSHU_TRUST_PROXY === '1' && req.headers['x-forwarded-proto'] === 'https') ||
    Boolean(req.socket?.encrypted);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const isHttps =
    (process.env.MOSHU_TRUST_PROXY === '1' && req.headers['x-forwarded-proto'] === 'https') ||
    Boolean(req.socket?.encrypted);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function createSession(user, req) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = sha256(token);
  const ts = now();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO sessions(tokenHash,userId,userAgent,ip,expiresAt,createdAt,lastUsedAt) VALUES(?,?,?,?,?,?,?)',
  ).run(
    tokenHash,
    user.id,
    String(req.headers['user-agent'] || '').slice(0, 240),
    clientIp(req),
    expiresAt,
    ts,
    ts,
  );
  db.prepare('UPDATE users SET lastLoginAt=?, updatedAt=? WHERE id=?').run(
    ts,
    ts,
    user.id,
  );
  return { token, tokenHash, expiresAt };
}

export function resolveSession(req, url) {
  const token = extractToken(req, url);
  if (!token) return null;
  const tokenHash = sha256(token);
  const session = db
    .prepare('SELECT * FROM sessions WHERE tokenHash=?')
    .get(tokenHash);
  if (!session) return null;
  if (session.expiresAt <= now()) {
    db.prepare('DELETE FROM sessions WHERE tokenHash=?').run(tokenHash);
    return null;
  }
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(session.userId);
  if (!user || user.status !== 'active') return null;
  // Touch lastUsedAt at most once per minute to avoid excessive SQLite writes
  if (Date.now() - Date.parse(session.lastUsedAt || 0) > 60_000) {
    try {
      db.prepare('UPDATE sessions SET lastUsedAt=? WHERE tokenHash=?').run(
        now(),
        tokenHash,
      );
    } catch {}
  }
  return { tokenHash, session, user };
}

function normalizeUsername(raw) {
  const u = String(raw || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9_.-]{3,32}$/.test(u)) {
    fail('用户名需为 3–32 位字母、数字或 _ . - 组合');
  }
  return u;
}

function validatePassword(raw) {
  const p = String(raw || '');
  if (p.length < 6 || p.length > 128) {
    fail('密码长度需为 6 至 128 位');
  }
  return p;
}

function activeAdminCount(excludeUserId = null) {
  if (excludeUserId) {
    return db
      .prepare(
        "SELECT count(*) AS n FROM users WHERE role='admin' AND status='active' AND id!=?",
      )
      .get(excludeUserId).n;
  }
  return db
    .prepare("SELECT count(*) AS n FROM users WHERE role='admin' AND status='active'")
    .get().n;
}

function requireAdmin(authCtx) {
  if (!authCtx?.user) fail('请先登录果冻AI 账号', 401);
  if (authCtx.user.role !== 'admin') fail('此操作仅限管理员执行', 403);
}

/**
 * Checks whether an incoming request is allowed to proceed through main.mjs.
 * Returns { handled: true } if this module already responded, or { handled: false, auth } otherwise.
 */
export async function handleAuthAndAdmin(req, res, url) {
  const path = url.pathname;
  const method = req.method;
  const auth = resolveSession(req, url);

  if(await handleVerifiedRecovery(req,res,url,auth,{verifyPassword,hashPassword,validatePassword}))return {handled:true,auth};
  // 1. Public Auth Endpoints
  if (path === '/api/auth/me' && method === 'GET') {
    json(res, {
      authenticated: Boolean(auth?.user),
      user: publicUser(auth?.user),
      config: publicAuthConfig(),
    });
    return { handled: true, auth };
  }

  if (path === '/api/auth/challenge' && method === 'GET') {
    checkRateLimit(req, 'auth-challenge', 20, 5 * 60 * 1000);
    const purpose = url.searchParams.get('purpose') || '';
    if (!['login', 'register', 'password-reset'].includes(purpose)) fail('安全校验类型无效', 400);
    const challenge = issueHumanChallenge(purpose, clientIp(req));
    res.setHeader('Cache-Control', 'no-store');
    json(res, {
      id: challenge.id,
      purpose: challenge.purpose,
      question: challenge.question,
      expiresAt: new Date(challenge.expiresAt).toISOString(),
    });
    return { handled: true, auth };
  }

  if (path === '/api/auth/login' && method === 'POST') {
    checkRateLimit(req, 'login');
    const input = await body(req);
    if (!verifyHumanChallenge({
      id: input.humanChallenge?.challengeId,
      answer: input.humanChallenge?.challengeAnswer,
      purpose: 'login',
      clientKey: clientIp(req),
    })) fail('安全校验失败或已过期，请刷新题目后重试', 400);
    const username = String(input.username || '')
      .trim()
      .toLowerCase();
    const password = String(input.password || '');
    if (!username || !password) fail('请输入用户名和密码');
    const user = db
      .prepare('SELECT * FROM users WHERE username=?')
      .get(username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      writeAudit({ username }, 'login.failed', username, '用户名或密码错误', req);
      fail('用户名或密码错误', 401);
    }
    if (user.status !== 'active') {
      writeAudit(user, 'login.blocked', user.username, '账号已停用', req);
      fail('该账号已被管理员停用，请联系管理员', 403);
    }
    const sess = createSession(user, req);
    setSessionCookie(req, res, sess.token);
    writeAudit(user, 'login', user.username, '登录成功', req);
    const fresh = db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
    json(res, {
      user: publicUser(fresh),
      token: sess.token,
      config: publicAuthConfig(),
    });
    return { handled: true, auth: { ...sess, user: fresh } };
  }

  if (path === '/api/auth/register' && method === 'POST') {
    checkRateLimit(req, 'register');
    const input = await body(req);
    if (!verifyHumanChallenge({
      id: input.humanChallenge?.challengeId,
      answer: input.humanChallenge?.challengeAnswer,
      purpose: 'register',
      clientKey: clientIp(req),
    })) fail('安全校验失败或已过期，请刷新题目后重试', 400);
    if (input.termsAccepted !== true) fail('请先阅读并同意使用条款', 400);
    if (!Object.entries(LEGAL_DOCUMENT_VERSIONS).every(([document, version]) => input.legalVersions?.[document] === version)) {
      fail('条款版本已更新，请刷新页面，重新阅读并同意后注册', 409);
    }
    const cfg = getAuthConfig();
    if (!cfg.allowRegistration) {
      fail('管理员已关闭新用户自主注册，请联系管理员开通账号', 403);
    }
    const username = normalizeUsername(input.username);
    const password = validatePassword(input.password);
    const displayName =
      String(input.displayName || '').trim().slice(0, 40) || username;
    const email = String(input.email || '').trim().slice(0, 120);
    const ts = now();
    const userId = randomUUID();
    const passwordHash = hashPassword(password);
    let inviteBonus = 0;

    tx(() => {
      const existing = db
        .prepare('SELECT id FROM users WHERE username=?')
        .get(username);
      if (existing) fail('该用户名已被占用，请更换', 409);

      if (cfg.requireInviteCode) {
        const resInv = verifyAndConsumeInviteCode(input.inviteCode, cfg.inviteCode);
        inviteBonus = resInv.bonusCredits || 0;
      } else if (input.inviteCode && String(input.inviteCode).trim()) {
        const resInv = verifyAndConsumeInviteCode(input.inviteCode, cfg.inviteCode);
        inviteBonus = resInv.bonusCredits || 0;
      }

      db.prepare(
        'INSERT INTO users(id,username,displayName,passwordHash,role,status,quotaNote,createdAt,updatedAt,email,planId) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      ).run(userId, username, displayName, passwordHash, 'user', 'active', '', ts, ts, email, 'free');
      db.prepare(
        'INSERT INTO legal_acceptances(userId,termsVersion,privacyVersion,aiDisclaimerVersion,acceptedAt) VALUES(?,?,?,?,?)',
      ).run(
        userId,
        LEGAL_DOCUMENT_VERSIONS.terms,
        LEGAL_DOCUMENT_VERSIONS.privacy,
        LEGAL_DOCUMENT_VERSIONS.aiDisclaimer,
        ts,
      );
    });

    const user = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
    ensureUserWorkspace(user);
    ensureQuotaAccount(user.id, 'free');
    if (inviteBonus > 0) {
      adjustCredits({
        userId: user.id,
        delta: inviteBonus,
        kind: 'invite_bonus',
        reason: '邀请码注册额外奖励积分',
        idempotencyKey: `invite-bonus:${user.id}`,
      });
    }
    pushNotification(user.id, {
      kind: 'success',
      title: '欢迎来到果冻AI！',
      body: '已为你开通个人工作空间与 500 初始创作积分，跟着小果冻开启第一个项目吧。',
      actionUrl: '/',
    });
    const sess = createSession(user, req);
    setSessionCookie(req, res, sess.token);
    writeAudit(user, 'register', username, `新用户注册 (${displayName})`, req);
    json(
      res,
      {
        user: publicUser(user),
        token: sess.token,
        config: publicAuthConfig(),
      },
      201,
    );
    return { handled: true, auth: { ...sess, user } };
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    if (auth?.tokenHash) {
      db.prepare('DELETE FROM sessions WHERE tokenHash=?').run(auth.tokenHash);
      writeAudit(auth.user, 'logout', auth.user.username, '主动退出登录', req);
    }
    clearSessionCookie(req, res);
    json(res, { ok: true });
    return { handled: true, auth: null };
  }

  if (path === '/api/auth/forgot-password' && method === 'POST') {
    checkRateLimit(req, 'forgot-password', 5, 15 * 60 * 1000);
    const input = await body(req);
    if (!verifyHumanChallenge({
      id: input.humanChallenge?.challengeId,
      answer: input.humanChallenge?.challengeAnswer,
      purpose: 'password-reset',
      clientKey: clientIp(req),
    })) fail('安全校验失败或已过期，请刷新题目后重试', 400);
    const username = String(input.username || '').trim().toLowerCase().slice(0, 64);
    const contact = String(input.contact || '').trim().slice(0, 120);
    const note = String(input.note || '').trim().slice(0, 300);
    if (username) {
      const target = db
        .prepare("SELECT id, username, displayName FROM users WHERE username=? AND status='active'")
        .get(username);
      if (target) {
        const admins = db
          .prepare("SELECT id FROM users WHERE role='admin' AND status='active'")
          .all();
        const detailText = [
          `账号 @${target.username}（${target.displayName}）提交了密码重置申请`,
          contact ? `联系方式：${contact}` : '',
          note ? `备注：${note}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        for (const adm of admins) {
          try {
            pushNotification(adm.id, {
              kind: 'warning',
              title: `密码重置申请：@${target.username}`,
              body: detailText,
              actionUrl: '/admin/users',
            });
          } catch {}
        }
        writeAudit(target, 'password.forgot_request', target.username, detailText, req);
      }
    }
    json(res, {
      ok: true,
      message: '重置申请已提交，管理员核实后会为你重置临时密码',
    });
    return { handled: true, auth };
  }

  if (path === '/api/auth/change-password' && method === 'POST') {
    if (!auth?.user) fail('请先登录', 401);
    checkRateLimit(req, 'change-password', 10, 15 * 60 * 1000);
    const input = await body(req);
    const currentPassword = String(input.currentPassword || '');
    const newPassword = validatePassword(input.newPassword);
    if (!verifyPassword(currentPassword, auth.user.passwordHash)) {
      fail('当前密码不正确', 400);
    }
    const ts = now();
    db.prepare('UPDATE users SET passwordHash=?, mustChangePassword=0, updatedAt=? WHERE id=?').run(
      hashPassword(newPassword),
      ts,
      auth.user.id,
    );
    // Keep current session, revoke other sessions
    db.prepare('DELETE FROM sessions WHERE userId=? AND tokenHash!=?').run(
      auth.user.id,
      auth.tokenHash,
    );
    writeAudit(auth.user, 'password.change', auth.user.username, '用户自行修改密码', req);
    json(res, { ok: true });
    return { handled: true, auth };
  }

  // Self-service profile & active device session management
  if (path === '/api/auth/profile' && method === 'PATCH') {
    if (!auth?.user) fail('请先登录', 401);
    const input = await body(req);
    const displayName =
      typeof input.displayName === 'string' && input.displayName.trim()
        ? input.displayName.trim().slice(0, 40)
        : auth.user.displayName;
    const email =
      typeof input.email === 'string'
        ? input.email.trim().slice(0, 120)
        : auth.user.email || '';
    const bio =
      typeof input.bio === 'string'
        ? input.bio.trim().slice(0, 240)
        : auth.user.bio || '';
    const avatarUrl =
      typeof input.avatarUrl === 'string'
        ? input.avatarUrl.trim().slice(0, 500)
        : auth.user.avatarUrl || '';
    db.prepare(
      'UPDATE users SET displayName=?, email=?, bio=?, avatarUrl=?, updatedAt=? WHERE id=?',
    ).run(displayName, email, bio, avatarUrl, now(), auth.user.id);
    const fresh = db.prepare('SELECT * FROM users WHERE id=?').get(auth.user.id);
    json(res, { user: publicUser(fresh) });
    return { handled: true, auth: { ...auth, user: fresh } };
  }

  if (path === '/api/auth/sessions' && method === 'GET') {
    if (!auth?.user) fail('请先登录', 401);
    const rows = db
      .prepare(
        'SELECT tokenHash, userAgent, ip, expiresAt, createdAt, lastUsedAt FROM sessions WHERE userId=? AND expiresAt>? ORDER BY lastUsedAt DESC',
      )
      .all(auth.user.id, now());
    json(res, {
      sessions: rows.map((r) => ({
        id: r.tokenHash.slice(0, 16),
        userAgent: r.userAgent,
        ip: r.ip,
        createdAt: r.createdAt,
        lastUsedAt: r.lastUsedAt,
        expiresAt: r.expiresAt,
        isCurrent: r.tokenHash === auth.tokenHash,
      })),
    });
    return { handled: true, auth };
  }

  const selfSessDel = path.match(/^\/api\/auth\/sessions\/([a-f0-9]{16})$/);
  if (selfSessDel && method === 'DELETE') {
    if (!auth?.user) fail('请先登录', 401);
    const prefix = selfSessDel[1];
    if (auth.tokenHash?.startsWith(prefix)) {
      fail('无法在此移除当前正在使用的会话，请使用退出登录', 400);
    }
    const info = db
      .prepare('DELETE FROM sessions WHERE userId=? AND substr(tokenHash,1,16)=?')
      .run(auth.user.id, prefix);
    json(res, { ok: true, revoked: Number(info.changes || 0) });
    return { handled: true, auth };
  }

  if (path === '/api/workspaces' && method === 'GET') {
    if (!auth?.user) fail('请先登录', 401);
    json(res, { workspaces: listUserWorkspaces(auth.user) });
    return { handled: true, auth };
  }

  if (path === '/api/workspaces' && method === 'POST') {
    if (!auth?.user) fail('请先登录', 401);
    const input = await body(req);
    const name = String(input.name || '').trim().slice(0, 60);
    if (!name) fail('请填写工作空间名称');
    const wsId = randomUUID();
    const slug = `ws-${wsId.slice(0, 8)}`;
    const ts = now();
    db.prepare(
      'INSERT INTO workspaces(id, slug, name, ownerUserId, planId, settingsJson, createdAt, updatedAt) VALUES(?,?,?,?,?,?,?,?)',
    ).run(wsId, slug, name, auth.user.id, auth.user.planId || 'free', JSON.stringify({ team: input.team === true }), ts, ts);
    db.prepare(
      'INSERT INTO workspace_members(workspaceId, userId, role, joinedAt) VALUES(?,?,?,?)',
    ).run(wsId, auth.user.id, 'owner', ts);
    json(res, { workspace: { ...db.prepare('SELECT * FROM workspaces WHERE id=?').get(wsId), memberRole: 'owner', team: input.team === true } }, 201);
    return { handled: true, auth };
  }

  // 2. Admin Console Endpoints (/api/admin/*)
  if (path.startsWith('/api/admin/')) {
    requireAdmin(auth);

    if (path === '/api/admin/overview' && method === 'GET') {
      const userStats = db
        .prepare(
          "SELECT count(*) AS total, sum(case when status='active' then 1 else 0 end) AS active, sum(case when role='admin' then 1 else 0 end) AS admins FROM users",
        )
        .get();
      const activeSessions = db
        .prepare('SELECT count(*) AS n FROM sessions WHERE expiresAt > ?')
        .get(now()).n;
      const projectCount = db.prepare('SELECT count(*) AS n FROM projects').get().n;
      const taskCount = db.prepare('SELECT count(*) AS n FROM tasks').get().n;
      const assetCount = db.prepare('SELECT count(*) AS n FROM assets').get().n;
      const speechCount = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='speech_tasks'")
        .get()
        ? db.prepare('SELECT count(*) AS n FROM speech_tasks').get().n
        : 0;
      const recentAudit = db
        .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 20')
        .all();

      json(res, {
        stats: {
          totalUsers: Number(userStats?.total || 0),
          activeUsers: Number(userStats?.active || 0),
          adminUsers: Number(userStats?.admins || 0),
          activeSessions: Number(activeSessions || 0),
          projects: Number(projectCount || 0),
          tasks: Number(taskCount || 0),
          assets: Number(assetCount || 0),
          speechTasks: Number(speechCount || 0),
        },
        system: {
          nodeVersion: process.version,
          platform: process.platform,
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
          dataDir,
        },
        config: getAuthConfig(),
        recentAudit,
      });
      return { handled: true, auth };
    }

    if (path === '/api/admin/users' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const roleFilter = (url.searchParams.get('role') || '').trim();
      const statusFilter = (url.searchParams.get('status') || '').trim();
      const ts = now();
      let rows = db
        .prepare(
          `SELECT u.*,
                  (SELECT count(*) FROM sessions s WHERE s.userId=u.id AND s.expiresAt>?) AS activeSessions,
                  (SELECT count(*) FROM projects p WHERE p.ownerUserId=u.id) AS projectCount,
                  (SELECT q.creditBalance FROM quota_accounts q WHERE q.userId=u.id) AS creditBalance
           FROM users u ORDER BY CASE WHEN u.role='admin' THEN 0 ELSE 1 END, u.createdAt DESC`,
        )
        .all(ts);
      if (q) {
        rows = rows.filter(
          (r) =>
            r.username.toLowerCase().includes(q) ||
            r.displayName.toLowerCase().includes(q) ||
            String(r.email || '').toLowerCase().includes(q),
        );
      }
      if (roleFilter) rows = rows.filter((r) => r.role === roleFilter);
      if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
      json(res, {
        users: rows.map((r) => ({
          ...publicUser(r),
          activeSessions: Number(r.activeSessions || 0),
          projectCount: Number(r.projectCount || 0),
          creditBalance: r.creditBalance ?? 500,
        })),
      });
      return { handled: true, auth };
    }

    if (path === '/api/admin/users' && method === 'POST') {
      const input = await body(req);
      const username = normalizeUsername(input.username);
      const password = validatePassword(input.password);
      const displayName =
        String(input.displayName || '').trim().slice(0, 40) || username;
      const role = input.role === 'admin' ? 'admin' : 'user';
      const quotaNote = String(input.quotaNote || '').trim().slice(0, 120);
      if (db.prepare('SELECT id FROM users WHERE username=?').get(username)) {
        fail('该用户名已存在', 409);
      }
      const ts = now();
      const userId = randomUUID();
      db.prepare(
        'INSERT INTO users(id,username,displayName,passwordHash,role,status,quotaNote,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)',
      ).run(
        userId,
        username,
        displayName,
        hashPassword(password),
        role,
        'active',
        quotaNote,
        ts,
        ts,
      );
      const created = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
      ensureUserWorkspace(created);
      ensureQuotaAccount(created.id, role === 'admin' ? 'enterprise' : 'free');
      writeAudit(auth.user, 'admin.create_user', username, `角色=${role}`, req);
      json(res, { user: publicUser(created) }, 201);
      return { handled: true, auth };
    }

    const userRoute = path.match(
      /^\/api\/admin\/users\/([a-f\d-]{36})(?:\/(reset-password|revoke-sessions))?$/,
    );
    if (userRoute) {
      const [, uid, subAction] = userRoute;
      const target = db.prepare('SELECT * FROM users WHERE id=?').get(uid);
      if (!target) fail('用户不存在', 404);

      if (!subAction && method === 'PATCH') {
        const input = await body(req);
        const nextRole =
          input.role === 'admin' || input.role === 'user'
            ? input.role
            : target.role;
        const nextStatus =
          input.status === 'active' || input.status === 'disabled'
            ? input.status
            : target.status;
        const nextName =
          typeof input.displayName === 'string' && input.displayName.trim()
            ? input.displayName.trim().slice(0, 40)
            : target.displayName;
        const nextQuota =
          typeof input.quotaNote === 'string'
            ? input.quotaNote.trim().slice(0, 120)
            : target.quotaNote;

        if (
          target.role === 'admin' &&
          (nextRole !== 'admin' || nextStatus !== 'active') &&
          activeAdminCount(target.id) < 1
        ) {
          fail('系统至少需要保留 1 个启用中的管理员账号', 409);
        }

        const ts = now();
        db.prepare(
          'UPDATE users SET displayName=?, role=?, status=?, quotaNote=?, updatedAt=? WHERE id=?',
        ).run(nextName, nextRole, nextStatus, nextQuota, ts, uid);
        if (nextStatus !== 'active') {
          db.prepare('DELETE FROM sessions WHERE userId=?').run(uid);
        }
        const updated = db.prepare('SELECT * FROM users WHERE id=?').get(uid);
        writeAudit(
          auth.user,
          'admin.update_user',
          target.username,
          `role=${nextRole}, status=${nextStatus}`,
          req,
        );
        json(res, { user: publicUser(updated) });
        return { handled: true, auth };
      }

      if (!subAction && method === 'DELETE') {
        if (uid === auth.user.id) fail('不能删除当前正在登录的管理员账号', 409);
        if (target.role === 'admin' && activeAdminCount(uid) < 1) {
          fail('系统至少需要保留 1 个启用中的管理员账号', 409);
        }
        db.prepare('DELETE FROM users WHERE id=?').run(uid);
        writeAudit(auth.user, 'admin.delete_user', target.username, '删除用户账号', req);
        json(res, { ok: true });
        return { handled: true, auth };
      }

      if (subAction === 'reset-password' && method === 'POST') {
        const input = await body(req);
        const newPassword = validatePassword(input.newPassword);
        db.prepare('UPDATE users SET passwordHash=?, updatedAt=? WHERE id=?').run(
          hashPassword(newPassword),
          now(),
          uid,
        );
        db.prepare('DELETE FROM sessions WHERE userId=?').run(uid);
        writeAudit(auth.user, 'admin.reset_password', target.username, '重置密码并下线旧会话', req);
        json(res, { ok: true });
        return { handled: true, auth };
      }

      if (subAction === 'revoke-sessions' && method === 'POST') {
        const info = db.prepare('DELETE FROM sessions WHERE userId=?').run(uid);
        writeAudit(
          auth.user,
          'admin.revoke_sessions',
          target.username,
          `强制下线 ${info.changes} 个会话`,
          req,
        );
        json(res, { ok: true, revoked: Number(info.changes || 0) });
        return { handled: true, auth };
      }
    }

    if (path === '/api/admin/sessions' && method === 'GET') {
      const ts = now();
      const rows = db
        .prepare(
          `SELECT s.tokenHash, s.userId, s.userAgent, s.ip, s.expiresAt, s.createdAt, s.lastUsedAt,
                  u.username, u.displayName, u.role
           FROM sessions s JOIN users u ON u.id=s.userId
           WHERE s.expiresAt > ? ORDER BY s.lastUsedAt DESC LIMIT 500`,
        )
        .all(ts);
      json(res, {
        sessions: rows.map((r) => ({
          id: r.tokenHash.slice(0, 16),
          userId: r.userId,
          username: r.username,
          displayName: r.displayName,
          role: r.role,
          userAgent: r.userAgent,
          ip: r.ip,
          createdAt: r.createdAt,
          lastUsedAt: r.lastUsedAt,
          expiresAt: r.expiresAt,
          isCurrent: r.tokenHash === auth.tokenHash,
        })),
      });
      return { handled: true, auth };
    }

    const sessDel = path.match(/^\/api\/admin\/sessions\/([a-f0-9]{16})$/);
    if (sessDel && method === 'DELETE') {
      const prefix = sessDel[1];
      const info = db
        .prepare('DELETE FROM sessions WHERE substr(tokenHash,1,16)=?')
        .run(prefix);
      writeAudit(auth.user, 'admin.kick_session', prefix, `踢下线会话`, req);
      json(res, { ok: true, revoked: Number(info.changes || 0) });
      return { handled: true, auth };
    }

    if (path === '/api/admin/config' && method === 'PUT') {
      const input = await body(req);
      const cur = getAuthConfig();
      const allowRegistration =
        typeof input.allowRegistration === 'boolean'
          ? input.allowRegistration
          : cur.allowRegistration;
      const requireInviteCode =
        typeof input.requireInviteCode === 'boolean'
          ? input.requireInviteCode
          : cur.requireInviteCode;
      const inviteCode =
        typeof input.inviteCode === 'string'
          ? input.inviteCode.trim().slice(0, 64)
          : cur.inviteCode;
      const announcement =
        typeof input.announcement === 'string'
          ? input.announcement.trim().slice(0, 400)
          : cur.announcement;
      if (requireInviteCode && !inviteCode) {
        fail('开启邀请码注册时，请填写有效的邀请码');
      }
      db.prepare(
        'UPDATE auth_config SET allowRegistration=?, requireInviteCode=?, inviteCode=?, announcement=?, updatedAt=? WHERE id=1',
      ).run(
        allowRegistration ? 1 : 0,
        requireInviteCode ? 1 : 0,
        inviteCode,
        announcement,
        now(),
      );
      writeAudit(
        auth.user,
        'admin.update_config',
        'auth_config',
        `register=${allowRegistration}, invite=${requireInviteCode}`,
        req,
      );
      json(res, { config: getAuthConfig() });
      return { handled: true, auth };
    }

    if (path === '/api/admin/audit' && method === 'GET') {
      const limit = Math.min(200, Math.max(10, Number(url.searchParams.get('limit') || 80)));
      const logs = db
        .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
        .all(limit);
      json(res, { logs });
      return { handled: true, auth };
    }

    if (path === '/api/admin/projects' && method === 'GET') {
      const rows = db
        .prepare(
          `SELECT p.id, p.title, p.category, p.ownerUserId, p.createdAt, p.updatedAt,
                  u.username AS ownerUsername, u.displayName AS ownerDisplayName,
                  (SELECT count(*) FROM messages m WHERE m.projectId=p.id) AS messageCount,
                  (SELECT count(*) FROM assets a WHERE a.projectId=p.id) AS assetCount,
                  (SELECT count(*) FROM tasks t WHERE t.projectId=p.id) AS taskCount
           FROM projects p
           LEFT JOIN users u ON u.id=p.ownerUserId
           ORDER BY p.updatedAt DESC LIMIT 200`,
        )
        .all();
      json(res, { projects: rows });
      return { handled: true, auth };
    }

    // Let other domain admin handlers (billing, tickets, metrics, audit export) process /api/admin/*
    return { handled: false, auth };
  }

  // 3. Require login for all protected /api/* routes (and /studio/* workbench APIs)
  const isPublicApi =
    path === '/api/health' ||
    path.startsWith('/api/public/') ||
    path.startsWith('/preview/');
  const isProtectedPath =
    !isPublicApi &&
    (path.startsWith('/api/') ||
      path.startsWith('/studio/api/') ||
      path === '/studio/model' ||
      path.startsWith('/studio/model/') ||
      path === '/studio/comfy' ||
      path.startsWith('/studio/comfy/'));
  if (isProtectedPath) {
    if (!auth?.user) {
      json(res, { ok: false, code: 'AUTH_REQUIRED', error: '请先登录果冻AI 账号' }, 401);
      return { handled: true, auth: null };
    }
    // Restrict system-wide provider / settings / plugin / skill / test / backup mutations to admins
    const isAdminOnlyMutation =
      (path === '/api/settings' && method === 'PUT') ||
      path.startsWith('/api/test/') ||
      (path.startsWith('/api/providers') && method !== 'GET') ||
      (path === '/api/model-defaults' && method === 'PUT') ||
      (path.startsWith('/api/plugins') && method !== 'GET') ||
      (path.startsWith('/api/skills') && method !== 'GET') ||
      path.startsWith('/api/site-backup');
    if (isAdminOnlyMutation && auth.user.role !== 'admin') {
      json(res, { ok: false, code: 'ADMIN_REQUIRED', error: '此系统设置仅限管理员修改' }, 403);
      return { handled: true, auth };
    }
  }

  return { handled: false, auth };
}
