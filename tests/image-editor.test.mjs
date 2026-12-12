import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

test('image workspace uses project references and resumes a partial multi-image task without regenerating saved images', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'moshu-image-editor-'));
  process.env.MOSHU_DATA = dir;
  const store = await import('../server/store.mjs');
  const { submit, retry } = await import('../server/tasks.mjs');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=',
    'base64',
  );
  const remoteRequests = [];
  const provider = createServer(async (req, res) => {
    const body = await new Response(req, { duplex: 'half', headers: req.headers }).arrayBuffer();
    const raw = Buffer.from(body);
    const parts = req.url.endsWith('/edits')
      ? await new Response(raw, { headers: req.headers }).formData()
      : null;
    remoteRequests.push({
      url: req.url,
      count: parts?.getAll('image')?.length || 0,
      size: parts?.get('size'),
    });
    if (remoteRequests.length === 2) {
      res.writeHead(429);
      res.end(JSON.stringify({ error: { message: 'fixture busy' } }));
      return;
    }
    res.end(JSON.stringify({ data: [{ b64_json: png.toString('base64') }] }));
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  t.after(() => {
    provider.closeAllConnections();
    provider.close();
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const settings = store.settings();
  settings.image = {
    baseUrl: 'http://127.0.0.1:' + provider.address().port,
    apiKey: 'local-fixture',
    model: 'fixture-image',
  };
  store.saveSettings(settings);
  const p = store.newProject('fixture');
  const sources = ['a', 'b'].map((name) =>
    store.addAsset({ projectId: p.id, buffer: png, name: name + '.png', mime: 'image/png' }),
  );
  const input = {
    content: 'Repaint the two pictures',
    mode: 'image',
    requestId: store.id(),
    assetIds: sources.map((a) => a.id),
    options: { imageEditor: true, quantity: 2, width: 1536, height: 1024 },
  };
  const task = submit(p.id, input);
  async function settled(id) {
    for (let i = 0; i < 200; i++) {
      const t = store.project(p.id).tasks.find((t) => t.id === id);
      if (!['queued', 'running'].includes(t.state)) return t;
      await delay(30);
    }
    throw Error('Task stuck');
  }
  const failed = await settled(task.id);
  assert.equal(failed.state, 'failed', failed.message);
  assert.equal(failed.assetIds.length, 1);
  retry(p.id, task.id);
  const done = await settled(task.id);
  assert.equal(done.state, 'done', done.message);
  assert.equal(done.assetIds.length, 2);
  assert.equal(done.assetIds[0], failed.assetIds[0]);
  assert.deepEqual(remoteRequests, Array(3).fill({ url: '/images/edits', count: 2, size: '1536x1024' }));
  assert.equal(submit(p.id, input).id, task.id);
  const text = submit(p.id, {
    ...input,
    requestId: store.id(),
    assetIds: [],
    content: '把天空改为蓝色',
    options: { imageEditor: true, quantity: 1 },
  });
  assert.equal((await settled(text.id)).state, 'done');
  assert.equal(remoteRequests.at(-1).url, '/images/generations');
  assert.equal(store.project(p.id).assets.length, 5);
});
