import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';

const data = mkdtempSync(join(tmpdir(), 'moshu-asset-delete-'));
process.env.MOSHU_DATA = data;
const { db, newProject, addAsset, single, project, id, now, message } = await import('../server/store.mjs');
const { deleteAsset } = await import('../server/asset-api.mjs');
const { subscribe, notifyProject } = await import('../server/task-events.mjs');

test('asset deletion removes only the owned file and visible references, keeping completed task history', () => {
  const first = newProject('First'), other = newProject('Other');
  const image = addAsset({ projectId: first.id, name: 'result.png', mime: 'image/png', buffer: Buffer.from('fixture') });
  const untouched = addAsset({ projectId: other.id, name: 'other.png', mime: 'image/png', buffer: Buffer.from('other') });
  const file = single('assets', image.id).path, otherFile = single('assets', untouched.id).path;
  assert.throws(() => deleteAsset(other.id, image.id), error => error.status === 404);
  assert.ok(existsSync(file));
  const taskId = id(), time = now();
  db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId, first.id, id(), 'done', 'done', '完成', JSON.stringify({ mode: 'image', content: 'a still life', assetIds: [] }), JSON.stringify({ assetIds: [image.id] }), time, time);
  message(first.id, 'assistant', '完成', [image.id], taskId);
  deleteAsset(first.id, image.id);
  assert.equal(existsSync(file), false);
  assert.equal(existsSync(otherFile), true);
  assert.equal(single('assets', image.id), undefined);
  const doc = project(first.id);
  assert.equal(doc.assets.length, 0);
  assert.deepEqual(doc.messages[0].assetIds, []);
  assert.deepEqual(doc.tasks[0].assetIds, []);
  assert.equal(doc.tasks[0].state, 'done');
  assert.equal(JSON.parse(single('tasks', taskId).checkpoint).deletedAssetIds[0], image.id);
  assert.throws(() => deleteAsset(first.id, image.id), error => error.status === 404);
});

test('active tasks and resumable batches retain their inputs and saved results', () => {
  const p = newProject('Busy');
  const image = addAsset({ projectId: p.id, name: 'reference.png', mime: 'image/png', buffer: Buffer.from('reference') });
  const taskId = id(), time = now();
  db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId, p.id, id(), 'running', 'image', '生成中', JSON.stringify({ mode: 'image', assetIds: [image.id] }), '{}', time, time);
  assert.throws(() => deleteAsset(p.id, image.id), error => error.status === 409 && /运行中/.test(error.message));
  db.prepare("UPDATE tasks SET state='stopped' WHERE id=?").run(taskId);
  assert.throws(() => deleteAsset(p.id, image.id), error => error.status === 409 && /可继续/.test(error.message));
  db.prepare("UPDATE tasks SET state='done' WHERE id=?").run(taskId);
  deleteAsset(p.id, image.id);
  assert.equal(project(p.id).assets.length, 0);
});

test('an offline project subscriber receives the deletion snapshot when reconnecting', () => {
  const p = newProject('Reconnect');
  notifyProject(p.id);
  const previous = db.prepare('SELECT max(seq) AS seq FROM task_events WHERE projectId=?').get(p.id).seq;
  const image = addAsset({ projectId: p.id, name: 'result.png', buffer: Buffer.from('result') });
  deleteAsset(p.id, image.id);
  const res = new EventEmitter(), chunks = [];
  res.writeHead = () => {}; res.write = chunk => chunks.push(chunk);
  subscribe({ headers: { 'last-event-id': String(previous) } }, res, p.id);
  res.emit('close');
  const events = chunks.filter(chunk => chunk.startsWith('id:'));
  assert.equal(events.length, 1);
  assert.match(events[0], /"kind":"snapshot"/);
});

test('stopped and failed workflows retain bound references restored from the library or explicit workflow options', () => {
  for (const [state, mode] of [['stopped', 'auto'], ['failed', 'comfy']]) {
    const p = newProject('Resumable workflow');
    const image = addAsset({ projectId: p.id, name: 'bound-reference.png', mime: 'image/png', buffer: Buffer.from('reference') });
    const unrelated = addAsset({ projectId: p.id, name: 'unused.png', mime: 'image/png', buffer: Buffer.from('unused') });
    const taskId = id(), time = now();
    const bindings = { load: image.id };
    const params = { mode, assetIds: [], ...(mode === 'comfy' ? { options: { referenceNodes: bindings } } : {}) };
    const checkpoint = { assetIds: [], ...(mode === 'auto' ? { chatWorkflow: { bindings } } : {}), comfyReceipt: { promptId: 'saved-receipt' } };
    db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId, p.id, id(), state, 'comfy', '可继续', JSON.stringify(params), JSON.stringify(checkpoint), time, time);
    assert.throws(() => deleteAsset(p.id, image.id), error => error.status === 409 && /可继续/.test(error.message));
    assert.ok(existsSync(single('assets', image.id).path), 'resuming the original task must retain its bound input');
    deleteAsset(p.id, unrelated.id);
    db.prepare("UPDATE tasks SET state='done' WHERE id=?").run(taskId);
    deleteAsset(p.id, image.id);
    assert.equal(single('assets', image.id), undefined, 'completed workflows do not permanently lock their input files');
  }
});

test.after(() => { db.close(); rmSync(data, { recursive: true, force: true }); });
