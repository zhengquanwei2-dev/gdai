import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { db, fail, now, tx } from '../store.mjs';
import { body, json } from '../http.mjs';
import { checkRateLimit, clientIp } from '../security/tenant.mjs';
import { verifyHumanChallenge } from '../human-challenge.mjs';

const signingKey = randomBytes(32);
const pending = new Map();
export function recoveryEnabled() {
  return Boolean(
    process.env.MOSHU_VERIFICATION_KEY && /^https:\/\//i.test(process.env.MOSHU_VERIFICATION_ENDPOINT || ''),
  );
}
function proof(key, code, hash) {
  return createHmac('sha256', signingKey)
    .update(JSON.stringify([key, code, hash]))
    .digest();
}
async function issue(user, email, kind) {
  const key = kind + ':' + user.id;
  for (const [id, value] of pending) if (value.expires < Date.now()) pending.delete(id);
  if (pending.get(key)?.retryAt > Date.now()) return;
  const code = String(randomInt(100000, 1000000));
  const challenge = {
    email,
    proof: proof(key, code, user.passwordHash),
    tries: 5,
    expires: Date.now() + 600000,
    retryAt: Date.now() + 60000,
  };
  pending.set(key, challenge);
  try {
    const r = await fetch(process.env.MOSHU_VERIFICATION_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + process.env.MOSHU_VERIFICATION_KEY,
      },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ email, code, kind, expiresIn: 600 }),
    });
    if (!r.ok) throw Error();
    await r.body?.cancel();
  } catch {
    if (pending.get(key) === challenge) pending.delete(key);
    fail('验证码暂时无法发出，请稍后再试。', 503);
  }
}
function consume(user, kind, code) {
  const key = kind + ':' + user?.id;
  const entry = pending.get(key);
  if (
    !entry ||
    entry.expires < Date.now() ||
    !user ||
    !timingSafeEqual(entry.proof, proof(key, String(code), user.passwordHash))
  ) {
    if (entry && --entry.tries <= 0) pending.delete(key);
    fail('验证码无效或已过期，请重新申请。');
  }
  pending.delete(key);
  return entry.email;
}
export async function handleVerifiedRecovery(req, res, url, auth, helpers) {
  const match = url.pathname.match(/^\/api\/auth\/recovery\/(bind|verify|request|reset|status)$/);
  if (!match) return false;
  const action = match[1];
  const account = auth?.user;
  if (['bind', 'verify', 'status'].includes(action) && !account) fail('请先登录。', 401);
  if (!recoveryEnabled()) fail('目前请使用人工找回。', 503);
  db.exec(
    'CREATE TABLE IF NOT EXISTS verified_recovery(userId TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,email TEXT NOT NULL,verifiedAt TEXT NOT NULL)',
  );
  if (action === 'status' && req.method === 'GET') {
    json(res, {
      email: db.prepare('SELECT email FROM verified_recovery WHERE userId=?').get(account.id)?.email || '',
    });
    return true;
  }
  if (req.method !== 'POST' || action === 'status') fail('无效操作。', 405);
  checkRateLimit(req, 'recovery:' + action, 10, 900000);
  const input = await body(req, 4096);
  if (action === 'bind') {
    if (!helpers.verifyPassword(String(input.password || ''), account.passwordHash)) fail('当前密码不正确。');
    const email = String(input.email || '').trim();
    if (email.length > 120 || !/^\S+@[^@\s]+\.[^@\s]+$/.test(email)) fail('请填写有效的邮箱地址。');
    await issue(account, email, 'bind');
  } else if (action === 'verify') {
    const email = consume(account, 'bind', input.code);
    db.prepare('INSERT OR REPLACE INTO verified_recovery VALUES(?,?,?)').run(account.id, email, now());
    pending.delete('reset:' + account.id);
  } else {
    const username = String(input.username || '')
      .trim()
      .toLowerCase()
      .slice(0, 64);
    const target = db
      .prepare(
        "SELECT u.id,u.passwordHash,v.email FROM users u JOIN verified_recovery v ON u.id=v.userId WHERE u.username=? AND u.status='active'",
      )
      .get(username);
    if (action === 'request') {
      if (
        !verifyHumanChallenge({
          id: input.humanChallenge?.challengeId,
          answer: input.humanChallenge?.challengeAnswer,
          purpose: 'password-reset',
          clientKey: clientIp(req),
        })
      )
        fail('请刷新并完成安全校验。');
      if (target) await issue(target, target.email, 'reset').catch(() => {});
    } else {
      const next = helpers.validatePassword(input.newPassword);
      if (consume(target, 'reset', input.code) !== target.email) fail('请重新申请验证码。');
      tx(() => {
        db.prepare('UPDATE users SET passwordHash=?,mustChangePassword=0,updatedAt=? WHERE id=?').run(
          helpers.hashPassword(next),
          now(),
          target.id,
        );
        db.prepare('DELETE FROM sessions WHERE userId=?').run(target.id);
      });
    }
  }
  json(res, { ok: true });
  return true;
}
