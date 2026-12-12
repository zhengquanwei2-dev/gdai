import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import legalVersions from '../public/legal-versions.json' with { type: 'json' };

const PORT = 4493;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'AuthHardening!Pass99';

async function startServer(dataDir) {
  const child = spawn(process.execPath, ['server/main.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PORT + 1),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
      MOSHU_TRUST_PROXY: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.on('data', (d) => (logs += d.toString()));
  child.stderr.on('data', (d) => (logs += d.toString()));
  for (let i = 0; i < 150; i++) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return { child, stop: () => new Promise((resolve) => {
        if (child.exitCode !== null) return resolve();
        child.once('exit', resolve);
        child.kill();
      }) };
    } catch {}
    await delay(100);
  }
  child.kill();
  throw new Error(`Server failed to start: ${logs}`);
}

async function post(path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { response, data: await response.json() };
}

function answer(question) {
  const match = String(question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
  assert.ok(match, `unexpected challenge question: ${question}`);
  const left = Number(match[1]);
  const right = Number(match[3]);
  return String(match[2] === '+' ? left + right : left - right);
}

async function challenge(purpose) {
  const response = await fetch(`${BASE}/api/auth/challenge?purpose=${purpose}`);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.purpose, purpose);
  assert.ok(data.id);
  assert.ok(data.question);
  return { challengeId: data.id, challengeAnswer: answer(data.question) };
}

test('auth requires a fresh, purpose-bound, one-use server challenge', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-auth-hardening-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const missing = await post('/api/auth/login', { username: 'admin', password: ADMIN_PASS });
  assert.equal(missing.response.status, 400);
  assert.match(missing.data.error, /安全校验|人机校验/);

  const registerChallenge = await challenge('register');
  const wrongPurpose = await post('/api/auth/login', {
    username: 'admin', password: ADMIN_PASS, humanChallenge: registerChallenge,
  });
  assert.equal(wrongPurpose.response.status, 400);

  const proof = await challenge('login');
  const credentials = { username: 'admin', password: ADMIN_PASS, humanChallenge: proof };
  const login = await post('/api/auth/login', credentials);
  assert.equal(login.response.status, 200);
  assert.ok(login.data.token);

  const replay = await post('/api/auth/login', credentials);
  assert.equal(replay.response.status, 400);
});

test('registration requires explicit legal consent and stores the accepted versions', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-legal-consent-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const missingConsent = await post('/api/auth/register', {
    username: 'consent_missing', password: 'StrongPassword123!',
    humanChallenge: await challenge('register'),
  });
  assert.equal(missingConsent.response.status, 400);
  assert.match(missingConsent.data.error, /条款|同意/);

  const registration = await post('/api/auth/register', {
    username: 'consent_ok', password: 'StrongPassword123!', termsAccepted: true,
    legalVersions,
    humanChallenge: await challenge('register'),
  });
  assert.equal(registration.response.status, 201);
  assert.ok(registration.data.token);

  const db = new DatabaseSync(join(dataDir, 'studio.sqlite'));
  try {
    const acceptance = db.prepare(`
      SELECT la.termsVersion, la.privacyVersion, la.aiDisclaimerVersion, la.acceptedAt
      FROM legal_acceptances la JOIN users u ON u.id=la.userId
      WHERE u.username='consent_ok'
    `).get();
    assert.match(acceptance.termsVersion, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(acceptance.privacyVersion, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(acceptance.aiDisclaimerVersion, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isFinite(Date.parse(acceptance.acceptedAt)));
  } finally {
    db.close();
  }
});

test('password reset requests require a fresh one-use human challenge', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-reset-challenge-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const missing = await post('/api/auth/forgot-password', { username: 'unknown_user' });
  assert.equal(missing.response.status, 400);
  assert.match(missing.data.error, /安全校验|人机校验/);

  const proof = await challenge('password-reset');
  const request = await post('/api/auth/forgot-password', {
    username: 'unknown_user', humanChallenge: proof,
  });
  assert.equal(request.response.status, 200);

  const replay = await post('/api/auth/forgot-password', {
    username: 'unknown_user', humanChallenge: proof,
  });
  assert.equal(replay.response.status, 400);
});

test('registration rejects missing or stale policy versions without creating an account', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-stale-consent-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  for (const legalVersions of [undefined, { terms: '2020-01-01', privacy: '2020-01-01', aiDisclaimer: '2020-01-01' }]) {
    const registration = await post('/api/auth/register', {
      username: 'stale_consent', password: 'StrongPassword123!', termsAccepted: true,
      legalVersions, humanChallenge: await challenge('register'),
    });
    assert.equal(registration.response.status, 409);
    assert.match(registration.data.error, /条款|版本/);
  }
  const db = new DatabaseSync(join(dataDir, 'studio.sqlite'));
  try {
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE username='stale_consent'").get().n, 0);
  } finally {
    db.close();
  }
});

test('auth rate limits cannot be bypassed by spoofing X-Forwarded-For', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-forwarded-ip-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const responses = [];
  for (let i = 1; i <= 21; i += 1) {
    responses.push(await fetch(`${BASE}/api/auth/challenge?purpose=login`, {
      headers: { 'x-forwarded-for': `198.51.100.${i}` },
    }));
  }
  assert.equal(responses[19].status, 200);
  assert.equal(responses[20].status, 429);
});

test('admin audit logs ignore spoofed X-Forwarded-For when the proxy is untrusted', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-admin-audit-ip-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const proof = await challenge('login');
  const login = await post('/api/auth/login', {
    username: 'admin', password: ADMIN_PASS, humanChallenge: proof,
  });
  assert.equal(login.response.status, 200);

  const action = await fetch(`${BASE}/api/admin/ops/marketplace`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${login.data.token}`,
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.77',
    },
    body: JSON.stringify({ title: 'Audit IP test' }),
  });
  assert.equal(action.status, 201);

  const db = new DatabaseSync(join(dataDir, 'studio.sqlite'));
  try {
    const audit = db.prepare(`
      SELECT ip FROM audit_logs
      WHERE action='admin.marketplace.create' AND target='Audit IP test'
      ORDER BY id DESC LIMIT 1
    `).get();
    assert.ok(audit);
    assert.notEqual(audit.ip, '203.0.113.77');
  } finally {
    db.close();
  }
});

test('an untrusted X-Forwarded-Proto cannot mark an auth cookie as secure', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-forwarded-proto-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  const challengeResponse = await fetch(`${BASE}/api/auth/challenge?purpose=login`, {
    headers: { 'x-forwarded-proto': 'https' },
  });
  const challengeData = await challengeResponse.json();
  const proof = {
    challengeId: challengeData.id,
    challengeAnswer: answer(challengeData.question),
  };
  const login = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
    body: JSON.stringify({ username: 'admin', password: ADMIN_PASS, humanChallenge: proof }),
  });
  assert.equal(login.status, 200);
  assert.doesNotMatch(login.headers.get('set-cookie') || '', /(?:^|;\s*)Secure(?:;|$)/i);
});

test('terms, privacy, and AI disclaimer are reachable as public deep links', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'gdai-public-policies-'));
  const server = await startServer(dataDir);
  t.after(async () => {
    await server.stop();
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  });

  for (const path of ['/terms', '/privacy', '/ai-disclaimer']) {
    const response = await fetch(`${BASE}${path}`);
    assert.equal(response.status, 200, `${path} should load directly`);
    assert.match(response.headers.get('content-type') || '', /text\/html/);
    assert.match(await response.text(), /id="root"/);
  }
});
