import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import sharp from 'sharp';
import legalVersions from '../public/legal-versions.json' with { type: 'json' };

const PORT = 4391;
const PREVIEW_PORT = 4392;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'Phase0Admin!Pass99';

async function startServer(dataDir) {
  const child = spawn(process.execPath, ['server/main.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PREVIEW_PORT),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.on('data', (d) => (logs += d.toString()));
  child.stderr.on('data', (d) => (logs += d.toString()));

  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return { child, stop: () => child.kill() };
    } catch {}
    await delay(80);
  }
  child.kill();
  throw new Error('Server failed to start: ' + logs);
}

async function api(path, { method = 'GET', token = '', body = undefined, headers = {} } = {}) {
  if (method === 'POST' && (path === '/api/auth/login' || path === '/api/auth/register')) {
    const purpose = path.endsWith('/register') ? 'register' : 'login';
    const challengeResponse = await fetch(`${BASE}/api/auth/challenge?purpose=${purpose}`);
    const challenge = await challengeResponse.json();
    const match = String(challenge.question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
    const answer = match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]);
    body = { ...(body || {}), humanChallenge: { challengeId: challenge.id, challengeAnswer: String(answer) } };
    if (purpose === 'register') {
      body.termsAccepted = true;
      body.legalVersions = legalVersions;
    }
  }
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof Uint8Array) && !Buffer.isBuffer(body)) {
    h['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers: h, body, redirect: 'manual' });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json().catch(() => null) : await res.text();
  return { status: res.status, headers: res.headers, data };
}

test('Phase 0 full multi-tenant isolation, RBAC, atomic billing, signed preview, marketplace, tickets & media pipeline', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'moshu-phase0-'));
  const srv = await startServer(dataDir);
  t.after(() => {
    srv.stop();
    try {
      rmSync(dataDir, { recursive: true, force: true });
    } catch {}
  });

  // 1. Public health endpoint works without auth
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  // 2. Unauthenticated API access is rejected (401)
  const anonProjects = await api('/api/projects');
  assert.equal(anonProjects.status, 401);

  // 3. Admin signs in with explicit env password
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: ADMIN_PASS },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;
  assert.ok(adminToken);

  // 4. Register two independent regular users: Alice and Bob
  const aliceReg = await api('/api/auth/register', {
    method: 'POST',
    body: { username: 'alice_p0', displayName: 'Alice Creator', password: 'AlicePassword123!' },
  });
  assert.equal(aliceReg.status, 201);
  const aliceToken = aliceReg.data.token;

  const bobReg = await api('/api/auth/register', {
    method: 'POST',
    body: { username: 'bob_p0', displayName: 'Bob Creator', password: 'BobPassword123!' },
  });
  assert.equal(bobReg.status, 201);
  const bobToken = bobReg.data.token;

  // 5. Alice creates a project, uploads a PNG asset, and creates a code preview via marketplace remix
  const aliceProj = await api('/api/projects', {
    method: 'POST',
    token: aliceToken,
    body: { title: 'Alice Secret Project', category: '商业视觉', tags: ['海报', '机密'] },
  });
  assert.equal(aliceProj.status, 201);
  const aliceProjectId = aliceProj.data.id;

  const pngBuf = await sharp({
    create: { width: 320, height: 240, channels: 4, background: { r: 14, g: 111, b: 86, alpha: 1 } },
  })
    .png()
    .toBuffer();

  const uploadRes = await api(`/api/projects/${aliceProjectId}/uploads`, {
    method: 'POST',
    token: aliceToken,
    headers: { 'Content-Type': 'image/png', 'X-Filename': encodeURIComponent('alice-hero.png') },
    body: pngBuf,
  });
  assert.equal(uploadRes.status, 201);
  const aliceAssetId = uploadRes.data.id;

  // 6. Sharp WebP thumbnail endpoint works for Alice and blocks Bob
  const thumbAlice = await fetch(
    `${BASE}/api/projects/${aliceProjectId}/assets/${aliceAssetId}/thumb?w=200`,
    { headers: { Authorization: `Bearer ${aliceToken}` } },
  );
  assert.equal(thumbAlice.status, 200);
  assert.equal(thumbAlice.headers.get('content-type'), 'image/webp');
  assert.ok((await thumbAlice.arrayBuffer()).byteLength > 30);

  const thumbBob = await api(`/api/projects/${aliceProjectId}/assets/${aliceAssetId}/thumb?w=200`, {
    token: bobToken,
  });
  assert.equal(thumbBob.status, 404);

  // 7. Strict Multi-Tenant Isolation: Bob MUST NOT see, read, patch, upload, backup, copy, or SSE-subscribe to Alice's project!
  const bobList = await api('/api/projects', { token: bobToken });
  assert.equal(bobList.status, 200);
  assert.equal(bobList.data.projects.some((p) => p.id === aliceProjectId), false);

  assert.equal((await api(`/api/projects/${aliceProjectId}`, { token: bobToken })).status, 404);
  assert.equal(
    (await api(`/api/projects/${aliceProjectId}`, { method: 'PATCH', token: bobToken, body: { title: 'Hacked' } })).status,
    404,
  );
  assert.equal(
    (await api(`/api/projects/${aliceProjectId}/assets/${aliceAssetId}`, { token: bobToken })).status,
    404,
  );
  assert.equal(
    (await api(`/api/projects/${aliceProjectId}/events`, { token: bobToken })).status,
    404,
  );
  assert.equal(
    (await api(`/api/projects/${aliceProjectId}/backup`, { method: 'POST', token: bobToken })).status,
    404,
  );
  const bobResources = await api('/api/resources', { token: bobToken });
  assert.equal(bobResources.data.resources.some((r) => r.id === aliceAssetId), false);

  // 8. Strict RBAC: Regular users cannot mutate global settings/providers/plugins/skills or see proxy URLs
  const aliceSettings = await api('/api/settings', { token: aliceToken });
  assert.equal(aliceSettings.status, 200);
  assert.equal(aliceSettings.data.comfy.proxyUrl, '');
  assert.equal(
    (await api('/api/settings', { method: 'PUT', token: aliceToken, body: { chat: { baseUrl: 'https://evil.test' } } })).status,
    403,
  );
  assert.equal(
    (await api('/api/plugins', { method: 'POST', token: aliceToken, body: { name: 'evil', url: 'https://evil.test' } })).status,
    403,
  );
  assert.equal(
    (await api('/api/skills', { method: 'POST', token: aliceToken, body: { name: 'x', source: 'abc' } })).status,
    403,
  );
  assert.equal(
    (await api('/api/admin/overview', { token: aliceToken })).status,
    403,
  );

  // 9. Marketplace Remix + Signed HTTPS Sandbox Preview + Public Passcode Share Link!
  const mpList = await api('/api/marketplace', { token: aliceToken });
  assert.equal(mpList.status, 200);
  assert.ok(mpList.data.items.length >= 6);

  const remix = await api('/api/marketplace/tpl-porcelain-portfolio/remix', {
    method: 'POST',
    token: aliceToken,
  });
  assert.equal(remix.status, 201);
  const remixedId = remix.data.project.id;
  assert.equal(remix.data.studio, 'code');

  // Signed preview redirect MUST stay on relative /preview/p/<token>/... (NOT http://127.0.0.1:4392!)
  const prevRedirect = await api(`/api/projects/${remixedId}/preview/`, { token: aliceToken });
  assert.equal(prevRedirect.status, 302);
  const loc = prevRedirect.headers.get('location') || '';
  assert.ok(loc.startsWith('/preview/p/'), `Expected signed relative preview URL, got: ${loc}`);

  // Fetch the actual preview HTML through the signed sandbox proxy
  const prevPage = await api(loc);
  assert.equal(prevPage.status, 200);
  assert.ok(prevPage.data.includes('清瓷 · 设计师作品集'));
  assert.ok((prevPage.headers.get('content-security-policy') || '').includes('sandbox allow-scripts'));

  // Create passcode-protected public share link
  const shareCreate = await api(`/api/projects/${remixedId}/shares`, {
    method: 'POST',
    token: aliceToken,
    body: { title: '公开预览作品', scope: 'preview', passcode: '8899', expiresInDays: 7 },
  });
  assert.equal(shareCreate.status, 201);
  const shareSlug = shareCreate.data.share.slug;

  const lockedShare = await api(`/api/public/shares/${shareSlug}`);
  assert.equal(lockedShare.status, 200);
  assert.equal(lockedShare.data.locked, true);

  const unlockedShare = await api(`/api/public/shares/${shareSlug}`, {
    method: 'POST',
    body: { passcode: '8899' },
  });
  assert.equal(unlockedShare.status, 200);
  assert.equal(unlockedShare.data.locked, false);
  assert.ok(unlockedShare.data.project.previewUrl.startsWith('/api/public/shares/' + shareSlug + '/preview/'));

  // 10. Atomic Billing, Redemption Codes & Quota Ledger
  const aliceBillingBefore = await api('/api/billing/overview', { token: aliceToken });
  assert.equal(aliceBillingBefore.status, 200);
  assert.equal(aliceBillingBefore.data.account.creditBalance, 500);

  const codeGen = await api('/api/admin/billing/redemption-codes', {
    method: 'POST',
    token: adminToken,
    body: { count: 1, credits: 1200, planId: 'pro', note: 'Phase0 奖励' },
  });
  assert.equal(codeGen.status, 201);
  const promoCode = codeGen.data.created[0].code;

  const redeemOk = await api('/api/billing/redeem', {
    method: 'POST',
    token: aliceToken,
    body: { code: promoCode },
  });
  assert.equal(redeemOk.status, 200);
  assert.equal(redeemOk.data.creditsAdded, 1200);
  assert.equal(redeemOk.data.account.creditBalance, 1700);
  assert.equal(redeemOk.data.account.planId, 'pro');

  // Double-redeem must fail cleanly (409)
  const redeemDup = await api('/api/billing/redeem', {
    method: 'POST',
    token: aliceToken,
    body: { code: promoCode },
  });
  assert.equal(redeemDup.status, 409);

  // 11. Preferences, Onboarding Sync, Notifications, Support Tickets & Admin Reply
  const prefSave = await api('/api/me/preferences', {
    method: 'PUT',
    token: aliceToken,
    body: { theme: 'dark', locale: 'zh-CN', onboarding: { completed: true, interests: ['image', 'code'] } },
  });
  assert.equal(prefSave.status, 200);
  assert.equal(prefSave.data.theme, 'dark');
  assert.equal(prefSave.data.onboarding.completed, true);

  const ticketCreate = await api('/api/support/tickets', {
    method: 'POST',
    token: aliceToken,
    body: {
      category: 'feature',
      priority: 'high',
      subject: '希望支持快捷键自定义',
      body: '在编程工作台希望自定义格式化快捷键',
      diagnostics: { apiKey: 'sk-secret-must-be-scrubbed-123456', route: '/studio/code' },
    },
  });
  assert.equal(ticketCreate.status, 201);
  const ticketId = ticketCreate.data.ticket.id;
  assert.ok(!JSON.stringify(ticketCreate.data.ticket.diagnostics).includes('sk-secret-must-be-scrubbed'));

  // Bob cannot view Alice's ticket
  assert.equal((await api(`/api/support/tickets/${ticketId}`, { token: bobToken })).status, 403);

  // Admin replies -> Alice receives real notification
  const adminReply = await api(`/api/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    token: adminToken,
    body: { body: '已排期至本周上线！' },
  });
  assert.equal(adminReply.status, 201);

  const aliceNotifs = await api('/api/notifications', { token: aliceToken });
  assert.equal(aliceNotifs.status, 200);
  assert.ok(aliceNotifs.data.notifications.some((n) => n.title.includes('工单收到回复')));

  // 12. Admin Observability Metrics & CSV Audit Export
  const metricsRes = await api('/api/admin/metrics', { token: adminToken });
  assert.equal(metricsRes.status, 200);
  assert.ok(Array.isArray(metricsRes.data.series));
  assert.ok(metricsRes.data.runtime.migrations.length >= 4);

  const csvRes = await api('/api/admin/audit/export?format=csv', { token: adminToken });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.data.includes('actorName'));

  // 13. Self-service active sessions listing
  const sessionsRes = await api('/api/auth/sessions', { token: aliceToken });
  assert.equal(sessionsRes.status, 200);
  assert.equal(sessionsRes.data.sessions.length, 1);
  assert.equal(sessionsRes.data.sessions[0].isCurrent, true);
});
