import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';

test('super creation keeps immutable revisions, visible costs and private attachments', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'gdai-run-'));
  const password = testAdminPassword(),
    origin = 'http://127.0.0.1:46171';
  const child = spawn(process.execPath, ['server/main.mjs'], {
    env: {
      ...process.env,
      PORT: '46171',
      MOSHU_PREVIEW_PORT: '46172',
      MOSHU_ADMIN_INIT_PASSWORD: password,
      MOSHU_DATA: root,
    },
    stdio: 'pipe',
  });
  let log = '';
  child.stderr.on('data', (b) => (log += b));
  t.after(async () => {
    if (child.exitCode === null)
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill();
      });
    rmSync(root, { recursive: true, force: true, maxRetries: 4 });
  });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) assert.fail(log);
    try {
      if ((await fetch(origin + '/api/health')).ok) break;
    } catch {}
    await delay(100);
  }
  const session = await loginTestAdmin(origin, password);
  const post = async (path, input, status = 200) => {
    const r = await session(path, {
      method: 'POST',
      body: JSON.stringify(input),
      headers: { 'content-type': 'application/json' },
    });
    const value = await r.json();
    assert.equal(r.status, status, JSON.stringify(value).slice(0, 160));
    return value;
  };
  const project = await post('/api/projects', { title: '测试' }, 201);
  const path = '/api/production/' + project.id;
  assert.equal((await fetch(origin + path)).status, 401);
  assert.equal((await session(path)).status, 200);
  const { costs } = await (await session(path)).json();
  assert.equal(costs.image, 15);
  const brief = {
    title: '春日面包',
    brand: '小店',
    price: '28 元',
    copy: '刚刚出炉',
    social: '周末来尝尝',
    script: '你好',
    prompt: '私密创作需求',
  };
  const draft = {
    brief,
    expected: 0,
    requestId: crypto.randomUUID(),
    outputs: { copy: true, script: true, page: '<!doctype html><title>面包</title>' },
  };
  await post(path, { ...draft, brief: { title: '' } }, 400);
  await post(path, { ...draft, outputs: { voice: crypto.randomUUID() } }, 404);
  const first = await post(path, draft);
  assert.equal(first.revision, 1);
  assert.equal((await post(path, draft)).revision, 1);
  assert.equal(first.outputs.copy.mime, 'text/plain');
  await post(path, { ...draft, requestId: crypto.randomUUID() }, 409);
  await post(path + '/jobs', { expected: 1, role: 'image', cost: 0, requestId: crypto.randomUUID() }, 409);
  const second = await post(path, {
    brief: { ...brief, copy: '刚做好的面包' },
    expected: 1,
    requestId: crypto.randomUUID(),
    outputs: { copy: true },
  });
  assert.notEqual(first.outputs.copy.id, second.outputs.copy.id);
  assert.equal(first.outputs.script.id, second.outputs.script.id);
  assert.deepEqual(second.stale, ['page']);
  const third = await post(path, { expected: 2, restore: 1, requestId: crypto.randomUUID() });
  assert.equal(third.revision, 3);
  assert.equal(first.outputs.copy.id, third.outputs.copy.id);
  assert.deepEqual(third.stale, []);
  const archive = await session(path + '/download?revision=3&items=copy,script');
  assert.equal(archive.status, 200);
  const buf = Buffer.from(await archive.arrayBuffer());
  assert.equal(buf.subarray(0, 2).toString(), 'PK');
  assert.ok(buf.includes(Buffer.from('刚刚出炉')));
  assert.ok(!buf.includes(Buffer.from('私密创作需求')));
  assert.ok(!buf.includes(Buffer.from('<!doctype html>')));
  await post(path + '/adoption', { revision: 3, adopted: true });
  await post(path + '/adoption', { revision: 3, adopted: true });
  await post(path + '/adoption', { revision: 2, adopted: true }, 409);
  assert.equal((await (await session(path)).json()).adopted, true);
  const brand = await post('/api/production/brands', { brand: '果冻', color: '#aabbcc', tone: '温柔' });
  assert.equal(brand.version, 1);
  assert.equal((await post('/api/production/brands', { ...brand, tone: '清新' })).version, 2);
  await post('/api/production/brands', brand, 409);
  const like = { templateId: 'guyu-tea', kind: 'like', active: true };
  await post('/api/showcase/reactions', like);
  await post('/api/showcase/reactions', like);
  const reactions = await (await session('/api/showcase/reactions')).json();
  assert.deepEqual(reactions.like, ['guyu-tea']);
  await post('/api/public/showcase/event', { templateId: 'guyu-tea', event: 'view' });
  await post('/api/public/showcase/event', { templateId: 'guyu-tea', event: 'invalid' }, 400);
  const visitor = crypto.randomUUID();
  for (const event of ['edit', 'edit', 'continue']) {
    await post('/api/public/showcase/event', {
      templateId: 'guyu-tea',
      event,
      visitor,
      device: 'phone',
      source: 'direct',
    });
  }
  const metrics = await (await session('/api/admin/showcase')).json();
  assert.equal(metrics.views, 1);
  assert.equal(metrics.produced, 1);
  assert.equal(metrics.unique.edit, 1);
  assert.equal(metrics.unique.continue, 1);
  assert.equal(metrics.exporters, 1);
  assert.equal(metrics.repeatExporters, 0);
  assert.equal(metrics.adopted, 1);
  await post(path + '/adoption', { revision: 3, adopted: false });
  assert.equal((await (await session(path)).json()).adopted, false);
  const partial = {
    brief: { ...brief, price: '16 元' },
    expected: 3,
    requestId: crypto.randomUUID(),
    outputs: { copy: true },
    failed: ['page', 'wide'],
  };
  await post(path, { ...partial, failed: ['voice'] }, 400);
  const fourth = await post(path, partial);
  assert.deepEqual(fourth.failed, ['page', 'wide']);
  assert.ok(fourth.stale.includes('page'));
  assert.equal((await post(path, partial)).outputs.copy.id, fourth.outputs.copy.id);
  assert.equal((await session(path + '/download?revision=4&items=page')).status, 409);
  const repaired = await post(path, {
    brief: fourth.brief,
    expected: 4,
    requestId: crypto.randomUUID(),
    outputs: { page: '<title>16 元</title>' },
  });
  assert.deepEqual(repaired.failed, ['wide']);
  assert.equal(repaired.outputs.copy.id, fourth.outputs.copy.id);
  assert.deepEqual(repaired.stale, ['script']);
  const restored = await post(path, { expected: 5, restore: 3, requestId: crypto.randomUUID() });
  assert.deepEqual(restored.failed, []);
  assert.equal(metrics.likes, 1);
  assert.equal((await fetch(origin + '/api/admin/showcase')).status, 401);
  const mobile = await fetch(origin + '/mobile/index.html?invite=demo', { redirect: 'manual' });
  assert.equal(mobile.status, 302);
  assert.match(mobile.headers.get('location'), /invite=demo/);
  for (const route of ['/discover', '/produce', '/produce/' + project.id])
    assert.equal((await fetch(origin + route)).status, 200);
});
