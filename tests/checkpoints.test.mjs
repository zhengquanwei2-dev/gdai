import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'moshu-test-'));
process.env.MOSHU_DATA = dir;
const store = await import('../server/store.mjs');
const { recover, submit, retry } = await import('../server/tasks.mjs');
const { safeFile } = await import('../server/http.mjs');
test('项目文件隔离与作品归属', () => {
  const a = store.newProject('A'),
    b = store.newProject('B');
  const img = store.addAsset({
    projectId: a.id,
    buffer: Buffer.from('fixture'),
    mime: 'text/plain',
    name: '笔记.txt',
  });
  assert.equal(store.project(a.id).assets[0].id, img.id);
  assert.throws(() => store.assetsFor(b.id, [img.id]));
});
test('重启保留已生成图片，结果不明的提交不允许自动重跑', () => {
  const p = store.newProject('恢复');
  const create = (checkpoint) => {
    const tid = store.id();
    store.db
      .prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(
        tid,
        p.id,
        tid,
        'running',
        'image',
        '',
        '{}',
        JSON.stringify(checkpoint),
        store.now(),
        store.now(),
      );
    return tid;
  };
  const uncertain = create({ imagePending: true, assetIds: [] }),
    code = create({ imagePending: false, assetIds: ['saved'] });
  recover();
  assert.equal(store.single('tasks', uncertain).state, 'uncertain');
  assert.equal(store.single('tasks', code).state, 'failed');
  assert.deepEqual(
    JSON.parse(store.single('tasks', code).checkpoint).assetIds,
    ['saved'],
  );
});
test('预览只读取此项目中的普通文件', () => {
  const src = join(dir, 'site');
  mkdirSync(src);
  writeFileSync(join(src, 'index.html'), 'ok');
  assert.equal(safeFile(src, 'index.html'), join(src, 'index.html'));
  for (const bad of ['../studio.sqlite', '.hidden', 'C:secret', '.'])
    assert.throws(() => safeFile(src, bad));
});
test('重复提交取回同一个任务；导入经核对的成品后继续，避免重复出图', async () => {
  const p = store.newProject('已取回的图片');
  const seed = store.addAsset({
    projectId: p.id,
    buffer: Buffer.from('fixture'),
    name: '找回.png',
    mime: 'image/png',
  });
  const tid = store.id(),
    requestId = store.id();
  const params = {
    content: '生成山景',
    assetIds: [],
    mode: 'image',
    options: {},
  };
  store.db
    .prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(
      tid,
      p.id,
      requestId,
      'uncertain',
      'image',
      '等待上游核对',
      JSON.stringify(params),
      JSON.stringify({
        plan: { steps: ['image'], prompt: '山景' },
        imagePending: true,
        assetIds: [],
      }),
      store.now(),
      store.now(),
    );
  assert.equal(submit(p.id, { ...params, requestId }).id, tid);
  assert.throws(() => retry(p.id, tid));
  assert.equal(retry(p.id, tid, seed.id).state, 'queued');
  await new Promise((resolve) => setImmediate(resolve));
  const final = store.project(p.id);
  assert.equal(final.tasks.length, 1);
  assert.equal(final.tasks[0].state, 'done');
  assert.deepEqual(final.tasks[0].assetIds, [seed.id]);
  assert.equal(final.assets.length, 1);
});
test.after(() => {
  store.db.close();
  rmSync(dir, { recursive: true, force: true });
});
