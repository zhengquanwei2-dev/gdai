import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';
import legalVersions from '../public/legal-versions.json' with { type: 'json' };

const password = testAdminPassword();
const secret = 'local-integration-test-payment-signature-only';

test('workspace roles gate edits and creation, and removing a creator revokes workspace project access', async (t) => {
  const { auth, request } = await fixture(t);
  const editor = await register(request, 'team-editor');
  const viewer = await register(request, 'team-viewer');
  const creator = await auth();
  const created = await request('/api/workspaces', { name: '校验工作区', team: true }, creator);
  assert.equal(created.status, 201);
  const workspaceId = (await created.json()).workspace.id;
  assert.equal(
    (await request('/api/projects', { title: '拒绝任意工作区', workspaceId }, viewer.token)).status,
    404,
  );

  for (const [member, role] of [
    [editor, 'editor'],
    [viewer, 'viewer'],
  ]) {
    const invite = await request(
      `/api/workspaces/${workspaceId}/invites`,
      { username: member.username, role },
      creator,
    );
    assert.equal(invite.status, 201);
    const { token } = await invite.json();
    assert.equal((await request('/api/workspaces/invites/accept', { token }, member.token)).status, 200);
  }
  const result = await request('/api/projects', { title: '编辑创建', workspaceId }, editor.token);
  assert.equal(result.status, 201);
  const { id } = await result.json();
  const projectPath = '/api/projects/' + id;
  const production = '/api/production/' + id;
  const rights = async (token) => (await request(production, undefined, token)).json();
  assert.equal((await rights(viewer.token)).canEdit, false);
  assert.equal((await rights(editor.token)).canEdit, true);
  assert.equal((await rights(editor.token)).canSpend, false);
  assert.equal((await rights(creator)).canSpend, true);
  assert.equal((await request(production, {}, viewer.token)).status, 403);
  assert.equal((await request(production + '/jobs', {}, editor.token)).status, 403);
  const budgetPath = '/api/workspaces/' + workspaceId + '/budget';
  assert.equal((await request(budgetPath, { monthlyLimit: 10 }, viewer.token, 'PUT')).status, 403);
  assert.equal((await request(budgetPath, { monthlyLimit: 10 }, creator, 'PUT')).status, 200);
  const billing = await import('../server/domains/billing.mjs');
  const hold = billing.reserveCredits({ userId: editor.id, projectId: id, amount: 9 });
  assert.throws(() => billing.reserveCredits({ userId: editor.id, projectId: id, amount: 2 }), /团队预算/);
  assert.equal((await request(budgetPath, undefined, editor.token).then((r) => r.json())).used, 9);
  billing.releaseCredits({ ledgerId: hold.ledgerId });
  assert.equal((await request(budgetPath, undefined, editor.token).then((r) => r.json())).used, 0);
  assert.equal((await request(projectPath, undefined, viewer.token)).status, 200);
  assert.equal(
    (await request(projectPath + '/requirements', { text: '只读成员不能写' }, viewer.token, 'PUT')).status,
    403,
  );
  assert.equal(
    (await request(projectPath + '/requirements', { text: '编辑成员可写' }, editor.token, 'PUT')).status,
    200,
  );
  assert.equal(
    (await request(`/api/workspaces/${workspaceId}/members/${editor.id}`, undefined, creator, 'DELETE'))
      .status,
    200,
  );
  assert.equal((await request(projectPath, undefined, editor.token)).status, 404);
  assert.equal((await request(projectPath, undefined, viewer.token)).status, 200);
});

test('server quotes real studio prices and only signed sandbox payments settle', async (t) => {
  const { request } = await fixture(t);
  const { token } = await register(request, 'billing-sandbox');
  const quote = await request('/api/billing/quote', { kind: 'comfy', quantity: 1 }, token);
  assert.equal(quote.status, 200);
  assert.equal((await quote.json()).total, 20);
  assert.equal(
    (await request('/api/billing/quote', { kind: 'image', quantity: 2 }, token).then((res) => res.json()))
      .total,
    30,
  );

  assert.equal(
    (await request('/api/billing/orders', { planId: 'pro', requestId: 'sandbox-request-01' }, token)).status,
    503,
  );
  Object.assign(process.env, { MOSHU_PAYMENT_MODE: 'sandbox', MOSHU_SANDBOX_PAYMENT_WEBHOOK_SECRET: secret });
  const overview = await request('/api/billing/overview', undefined, token).then((res) => res.json());
  const plan = overview.plans.find((item) => item.priceCents > 0);
  const orderResponse = await request(
    '/api/billing/orders',
    { planId: plan.id, requestId: 'sandbox-request-02' },
    token,
  );
  assert.equal(orderResponse.status, 201);
  const { order } = await orderResponse.json();
  const event = JSON.stringify({
    orderId: order.id,
    eventId: 'sandbox-paid-ref-01',
    amountCents: order.amountCents,
    currency: 'CNY',
  });
  const accept = (signature) =>
    request('/api/public/billing/sandbox-callback', event, '', 'POST', { 'x-payment-signature': signature });
  assert.equal((await accept('invalid')).status, 403);
  const signature = createHmac('sha256', secret).update(event).digest('hex');
  assert.equal((await accept(signature)).status, 200);
  assert.equal((await accept(signature)).status, 200);
  const ledger = await request('/api/billing/ledger', undefined, token).then((res) => res.json());
  assert.equal(ledger.ledger.filter((item) => item.kind === 'sandbox_purchase').length, 1);
});

test('only verified contacts can reset passwords, codes are single-use and reset signs out sessions', async (t) => {
  const { request } = await fixture(t);
  const account = await register(request, 'reset-owner');
  const path = '/api/auth/recovery';
  const email = 'test@invalid.example';
  const original = globalThis.fetch;
  const sent = [];
  process.env.MOSHU_VERIFICATION_ENDPOINT = 'https://example.invalid/send-test';
  process.env.MOSHU_VERIFICATION_KEY = 'test-only';
  globalThis.fetch = (url, options) =>
    url === process.env.MOSHU_VERIFICATION_ENDPOINT
      ? (sent.push(JSON.parse(options.body)), Promise.resolve(new Response('{}')))
      : original(url, options);
  t.after(() => {
    globalThis.fetch = original;
    delete process.env.MOSHU_VERIFICATION_ENDPOINT;
    delete process.env.MOSHU_VERIFICATION_KEY;
  });
  const start = async () => {
    const challenge = await request('/api/auth/challenge?purpose=password-reset').then((r) => r.json());
    const [, left, op, right] = challenge.question.match(/(\d+)\s*([+-])\s*(\d+)/);
    const answer = op === '+' ? Number(left) + Number(right) : Number(left) - Number(right);
    return request(path + '/request', {
      username: account.username,
      humanChallenge: { challengeId: challenge.id, challengeAnswer: String(answer) },
    });
  };
  assert.equal((await start()).status, 200);
  assert.equal(sent.length, 0);
  assert.equal((await request(path + '/bind', { email, password }, account.token)).status, 200);
  assert.equal(sent[0].email, email);
  assert.equal((await request(path + '/verify', { code: sent[0].code }, account.token)).status, 200);
  assert.equal((await start()).status, 200);
  assert.equal(sent.length, 2);
  const reset = { username: account.username, newPassword: 'MyNewPass99!', code: sent[1].code };
  assert.equal((await request(path + '/reset', reset)).status, 200);
  assert.equal((await request(path + '/reset', reset)).status, 400);
  assert.equal((await request('/api/production', undefined, account.token)).status, 401);
});

test('published template requires a review, an express license and admin decision', async (t) => {
  const { request, auth } = await fixture(t);
  const account = await register(request, 'market-editor');
  const admin = await auth();
  const form = { title: '试用食谱', visibility: 'public', kind: 'chat', payload: { prompt: '输出纯素食谱' } };
  const saved = await request(
    '/api/marketplace',
    { ...form, license: 'remix', rightsConfirmed: true },
    account.token,
  ).then((r) => r.json());
  assert.equal(saved.item.visibility, 'private');
  const path = '/api/admin/template-reviews';
  const queue = await request(path, undefined, admin);
  assert.equal(queue.status, 200);
  const rows = await queue.json();
  assert.ok(rows.items.some((r) => r.id === saved.item.id));
  assert.equal((await request(path, { id: saved.item.id, decision: 'approve' }, account.token)).status, 403);
  assert.equal((await request(path, { id: saved.item.id, decision: 'approve' }, admin)).status, 200);
  const visible = await request('/api/marketplace', undefined, admin).then((r) => r.json());
  assert.ok(visible.items.some((r) => r.id === saved.item.id && r.visibility === 'public'));
});

let shared;
async function fixture(t) {
  if (!shared) {
    const data = mkdtempSync(join(tmpdir(), 'gdai-team-billing-'));
    const probe = createServer().listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    await new Promise((resolve) => probe.close(resolve));
    Object.assign(process.env, {
      MOSHU_DATA: data,
      PORT: String(port),
      MOSHU_PREVIEW_PORT: '0',
      MOSHU_ADMIN_INIT_PASSWORD: password,
      MOSHU_PAYMENT_MODE: 'disabled',
    });
    const { api, previewServer } = await import('../server/main.mjs');
    const { db } = await import('../server/store.mjs');
    await Promise.all(
      [api, previewServer].map((server) => (server.listening ? undefined : once(server, 'listening'))),
    );
    const origin = 'http://127.0.0.1:' + port;
    shared = {
      auth: () => loginTestAdmin(origin, password),
      request(path, data, auth, method = data === undefined ? 'GET' : 'POST', headers = {}) {
        const payload =
          typeof data === 'string' ? data : data === undefined ? undefined : JSON.stringify(data);
        const options = {
          method,
          headers: { 'content-type': 'application/json', ...headers },
          body: payload,
        };
        if (typeof auth === 'function') return auth(path, options);
        if (auth) options.headers.Authorization = 'Bearer ' + auth;
        return fetch(origin + path, options);
      },
      async close() {
        await Promise.all(
          [api, previewServer].map((server) => new Promise((resolve) => server.close(resolve))),
        );
        db.close();
        rmSync(data, { recursive: true, force: true });
      },
    };
  }
  return shared;
}

after(() => shared?.close());

async function register(request, username) {
  const challenge = await request('/api/auth/challenge?purpose=register').then((res) => res.json());
  const [, left, op, right] = challenge.question.match(/^(\d+)\s*([+-])\s*(\d+)/);
  const answer = op === '+' ? Number(left) + Number(right) : Number(left) - Number(right);
  const response = await request('/api/auth/register', {
    username,
    password,
    termsAccepted: true,
    legalVersions,
    humanChallenge: { challengeId: challenge.id, challengeAnswer: String(answer) },
  });
  assert.equal(response.status, 201);
  const { user, token } = await response.json();
  return { ...user, token };
}
