import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { unpackWorkflow } from '../public/workflow-package.js';

const root = fileURLToPath(new URL('..', import.meta.url));
async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((done) => server.close(done));
  return port;
}

test('workflow library survives project deletion and restart, preserves independent media and protects shared revisions', { timeout: 60000 }, async () => {
  const data = await mkdtemp(join(tmpdir(), 'moshu-library-'));
  const [port, preview] = await Promise.all([freePort(), freePort()]);
  const origin = 'http://127.0.0.1:' + port;
  const password = testAdminPassword();
  let app, session;
  async function start() {
    app = spawn(process.execPath, ['server/main.mjs'], {
      cwd: root, windowsHide: true, stdio: 'ignore',
      env: { ...process.env, MOSHU_DATA: data, MOSHU_ADMIN_INIT_PASSWORD: password, PORT: String(port), MOSHU_PREVIEW_PORT: String(preview) },
    });
    for (let i = 0; i < 150; i++) {
      if (app.exitCode !== null) throw Error('Isolated server stopped unexpectedly');
      if (await fetch(origin + '/api/health').then((response) => response.ok).catch(() => false)) {
        session = await loginTestAdmin(origin,password);
        return;
      }
      await delay(100);
    }
    throw Error('Isolated server did not start');
  }
  async function stop() {
    if (app && app.exitCode === null) {
      const exit = once(app, 'exit');
      app.kill();
      await exit;
      app = null;
    }
  }
  async function api(path, method = 'GET', value, status = 200) {
    const response = await session('/api/' + path, {
      method, headers: { 'content-type': 'application/json' },
      body: value === undefined ? undefined : JSON.stringify(value),
    });
    const result = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ': ' + result.error);
    return result;
  }
  try {
    await start();
    const source = await api('projects', 'POST', { title: 'Library source' }, 201);
    const destination = await api('projects', 'POST', { title: 'Library destination' }, 201);
    const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6LhwAAAAASUVORK5CYII=', 'base64');
    const uploadResponse = await session('/api/projects/' + source.id + '/uploads', {
      method: 'POST', headers: { 'content-type': 'image/png', 'x-filename': 'reference.png' }, body: image,
    });
    assert.equal(uploadResponse.status, 201);
    const asset = await uploadResponse.json();
    const graph = {
      a: { class_type: 'LoadImage', inputs: { image: 'reference.png' } },
      b: { class_type: 'SaveImage', inputs: { images: ['a', 0], filename_prefix: 'library' } },
    };
    const save = { id: 'portable-fixture', name: '共享工作流', projectId: source.id,
      graph, positions: { a: { x: 12, y: 18 } }, bindings: { a: asset.id }, revision: 0,
      original: { name: '原始工作流.json', text: JSON.stringify(graph, null, 4) + '\n' },
      metadata: { importCheck: { issues: [], notes: ['保留导入说明'] } } };
    const saved = await api('workflows', 'POST', save, 201);
    assert.equal(saved.revision, 1);
    assert.equal(saved.packet.files.length, 1);
    assert.deepEqual(saved.packet.prompt, graph);
    assert.equal(saved.packet.version, 2);
    assert.equal(Object.hasOwn(saved.packet.files[0], 'data'), false, 'Library detail contains references, not base64 payloads');
    assert.deepEqual(saved.packet.original, save.original, 'Original source text including whitespace is preserved');
    assert.deepEqual(Buffer.from(await (await session(saved.packet.files[0].url)).arrayBuffer()), image);
    assert.equal((await session(saved.packet.files[0].url, { method: 'HEAD' })).headers.get('content-type'), 'image/png');
    assert.equal((await session('/api/workflows/portable-fixture/media/missing')).status, 404);
    assert.equal((await session('/api/workflows/portable-fixture/media/..%2Fsecret')).status, 404);
    const prefix = saved.packet.files[0].blob.slice(0, 2);
    assert.equal((await readdir(join(data, 'workflow-media', prefix))).length, 1);
    assert.equal((await api('workflows', 'POST', save, 201)).revision, 1, 'Retrying the same upload is idempotent');
    const autosave = await api('workflows', 'POST', { ...save, response: 'summary' }, 201);
    assert.equal(autosave.revision, 1);
    assert.equal(Object.hasOwn(autosave, 'packet'), false, 'Autosaves can avoid repeatedly downloading embedded pictures');
    await api('workflows', 'POST', { ...save, name: 'Conflicting save' }, 409);
    const changed = await api('workflows', 'POST', { ...save, name: '已更新工作流', revision: 1 }, 201);
    assert.equal(changed.revision, 2);
    const list = await api('workflows');
    assert.equal(list.items.length, 1);
    assert.equal(list.items[0].nodeCount, 2);
    assert.equal(Object.hasOwn(list.items[0], 'packet'), false, 'Library list never downloads embedded media');
    assert.deepEqual(list.items[0].metadata, save.metadata);

    await api('workflows', 'POST', { ...save, id: 'foreign-media', projectId: destination.id }, 400);
    await api('workflows', 'POST', { name: 'Bad package', packet: { format: 'moshu-workflow', version: 1, prompt: graph, refs: { a: 'missing' }, files: [] } }, 400);
    await api('workflows', 'POST', { name: 'Bad position', projectId: source.id, graph, positions: { a: { x: 'bad', y: 0 } } }, 400);

    // These are genuine old project drafts: the library has not yet seen them.
    const editedGraph = structuredClone(graph);
    editedGraph.b.inputs.filename_prefix = 'latest-draft';
    const legacyDraft = { imported: [
      { id: 'legacy-complete', name: '原项目导入', json: graph, importCheck: { issues: [], notes: ['migrated'] } },
      { id: 'legacy-missing', name: '缺失参考图的旧稿', json: graph },
    ], edits: { 'legacy-complete': editedGraph }, layouts: { 'legacy-complete': { b: { x: 250, y: 20 } } },
      refs: { 'legacy-complete': { a: asset.id }, 'legacy-missing': { a: 'missing-asset' } } };
    await api('projects/' + source.id + '/drafts/workflow', 'PUT', { revision: 0, data: legacyDraft });
    assert.equal((await api('workflows')).items.length, 1, 'Listing does not race new frontend saves by migrating drafts');
    await stop();
    await start();
    const migrated = await api('workflows/legacy-complete');
    assert.equal(migrated.source, 'migrated');
    assert.deepEqual(migrated.packet.prompt, editedGraph);
    assert.deepEqual(migrated.packet.positions, legacyDraft.layouts['legacy-complete']);
    assert.equal(migrated.packet.files.length, 1);
    const missing = await api('workflows/legacy-missing');
    assert.equal(missing.missingMedia[0].nodeId, 'a');
    assert.deepEqual(missing.packet.refs, {});
    assert.deepEqual(missing.packet.prompt, graph, 'Missing historical media must not discard the node graph');
    const newer = await api('workflows', 'POST', { id: migrated.id, revision: migrated.revision,
      name: '用户已更新的共享库', packet: migrated.packet, metadata: migrated.metadata }, 201);
    await stop();
    await start();
    assert.equal((await api('workflows/legacy-complete')).revision, newer.revision, 'Repeated startup migration does not overwrite updated library entries');
    assert.equal((await api('workflows/legacy-complete')).name, newer.name);

    // Old clients that wrote drafts after startup are rescued before deletion too.
    legacyDraft.imported.push({ id: 'before-delete', name: '删除前保护', json: graph });
    await api('projects/' + source.id + '/drafts/workflow', 'PUT', { revision: 1, data: legacyDraft });
    await api('projects/' + source.id + '/record', 'DELETE', { confirm: source.id });
    await api('projects/' + source.id, 'GET', undefined, 404);
    assert.equal((await session(asset.url)).status, 404);
    assert.equal((await api('workflows/before-delete')).name, '删除前保护');
    const durable = await api('workflows/portable-fixture');
    assert.equal(durable.revision, 2);
    assert.equal(durable.packet.files[0].blob, saved.packet.files[0].blob);
    assert.deepEqual(Buffer.from(await (await session(durable.packet.files[0].url)).arrayBuffer()), image);
    let restoredBytes;
    const restored = await unpackWorkflow(durable.packet, {
      project: destination,
      readMedia: url => session(url),
      upload: async (file) => {
        restoredBytes = Buffer.from(await file.arrayBuffer());
        const response = await session('/api/projects/' + destination.id + '/uploads', {
          method: 'POST', headers: { 'content-type': file.type, 'x-filename': file.name }, body: restoredBytes,
        });
        assert.equal(response.status, 201);
        return response.json();
      },
    });
    assert.deepEqual(restoredBytes, image);
    assert.notEqual(restored.bindings.a, asset.id);
    assert.deepEqual(restored.graph, graph);
    await stop();
    // A pre-upgrade embedded package migrates on read without changing revision.
    const sqlite = new DatabaseSync(join(data, 'studio.sqlite'));
    const oldPacket = { ...durable.packet, version: 1, files: [{ key: asset.id, assetId: asset.id, name: 'reference.png', data: 'data:image/png;base64,' + image.toString('base64') }] };
    sqlite.prepare('UPDATE workflow_library SET packet=? WHERE id=?').run(JSON.stringify(oldPacket), 'portable-fixture');
    sqlite.close();
    await start();
    assert.equal((await api('workflows')).items.length, 4);
    assert.deepEqual((await api('workflows/portable-fixture')).packet, durable.packet);
    await stop();
    const stored = new DatabaseSync(join(data, 'studio.sqlite'));
    const rawPacket = stored.prepare('SELECT packet FROM workflow_library WHERE id=?').get('portable-fixture').packet;
    stored.close();
    assert.ok(!rawPacket.includes('base64,'), 'Migrated SQLite packet stores independent references');
    assert.deepEqual(await readFile(join(data, 'workflow-media', prefix, saved.packet.files[0].blob)), image);
  } finally {
    await stop();
    assert.ok(resolve(data).startsWith(resolve(tmpdir()) + sep));
    await rm(data, { recursive: true, force: true });
  }
});
