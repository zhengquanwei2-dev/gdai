import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const repo = fileURLToPath(new URL('../', import.meta.url));
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=',
  'base64',
);
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function close(server) {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
const password = testAdminPassword();
async function startStudio(dataDir) {
  const mainSocket = createServer(),
    previewSocket = createServer();
  const [mainPort, previewPort] = await Promise.all([
    listen(mainSocket),
    listen(previewSocket),
  ]);
  await Promise.all([close(mainSocket), close(previewSocket)]);
  const main = 'http://127.0.0.1:' + mainPort;
  const child = spawn(process.execPath, ['server/main.mjs'], {
    cwd: repo,
    env: {
      ...process.env,
      MOSHU_DATA: dataDir, MOSHU_ADMIN_INIT_PASSWORD: password,
      PORT: String(mainPort),
      MOSHU_PREVIEW_PORT: String(previewPort),
    },
    stdio: 'ignore',
    windowsHide: true,
  });
  const stopped = once(child, 'exit');
  async function stop() {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await stopped;
  }
  let request = (path, options) => fetch(main + path, options);
  async function json(path, method = 'GET', data, expected = 200) {
    const options =
      data === undefined
        ? { method }
        : {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          };
    const result = await request(path, options),
      value = await result.json();
    assert.equal(result.status, expected, value.error);
    return value;
  }
  try {
    for (let i = 0; i < 200; i++) {
      if (child.exitCode !== null || child.signalCode !== null)
        throw Error('Test server exited at startup');
      if (
        await request('/api/health')
          .then((r) => r.ok)
          .catch(() => false)
      ) {
        request = await loginTestAdmin(main,password);
        return {
          request,
          json,
          stop,
          preview: 'http://127.0.0.1:' + previewPort,
        };
      }
      await delay(75);
    }
    throw Error('Test server did not start');
  } catch (error) {
    await stop();
    throw error;
  }
}
async function provider(t, key) {
  const calls = [];
  const server = createServer(async (req, res) => {
    try {
      const entry = { path: req.url, auth: req.headers.authorization };
      calls.push(entry);
      if (entry.auth !== 'Bearer ' + key) {
        res.writeHead(401);
        res.end('{}');
        return;
      }
      if (req.url.endsWith('/models')) {
        res.end(JSON.stringify({ data: [{ id: 'fixture' }] }));
        return;
      }
      if (req.url.endsWith('/images/edits')) {
        const parts = await new Response(req, {
          headers: req.headers,
        }).formData();
        const files = parts.getAll('image');
        entry.images = await Promise.all(
          files.map(async (image) => Buffer.from(await image.arrayBuffer())),
        );
        res.end(
          JSON.stringify({ data: [{ b64_json: png.toString('base64') }] }),
        );
        return;
      }
      res.writeHead(404);
      res.end('{}');
    } catch (error) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: error.message }));
    }
  });
  const port = await listen(server);
  t.after(() => close(server));
  return { base: 'http://127.0.0.1:' + port, calls };
}
test('project integrity through HTTP and a full data-directory move', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'moshu-integrity-'));
  const before = join(root, 'before'),
    after = join(root, 'after');
  let studio;
  t.after(async () => {
    try {
      if (studio) await studio.stop();
    } finally {
      assert.equal(dirname(resolve(root)), resolve(tmpdir()));
      assert.ok(basename(root).startsWith('moshu-integrity-'));
      rmSync(root, {
        recursive: true,
        force: true,
        maxRetries: 4,
        retryDelay: 100,
      });
    }
  });
  studio = await startStudio(before);
  const one = await studio.json(
    '/api/projects',
    'POST',
    { title: 'original' },
    201,
  );
  const two = await studio.json(
    '/api/projects',
    'POST',
    { title: 'other' },
    201,
  );
  const project = '/api/projects/' + one.id,
    other = '/api/projects/' + two.id;
  const uploaded = await studio.request(project + '/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'image/png', 'x-filename': 'reference.png' },
    body: png,
  });
  assert.equal(uploaded.status, 201);
  const asset = await uploaded.json();
  const a = await provider(t, 'key-a'),
    b = await provider(t, 'key-b');
  const oldUrl = a.base + '/first',
    newUrl = b.base + '/second';
  const image = (baseUrl, apiKey) => ({
    image: { baseUrl, apiKey, model: 'fixture' },
  });

  await t.test(
    'candidate tests and endpoint changes keep credentials scoped to their saved endpoint',
    async () => {
      await studio.json('/api/settings', 'PUT', image(oldUrl, 'key-a'));
      for (const url of [newUrl, a.base + '/changed']) {
        await studio.json('/api/test/image', 'POST', image(url), 400);
        await studio.json('/api/settings', 'PUT', image(url), 400);
      }
      assert.deepEqual(a.calls, []);
      assert.deepEqual(b.calls, []);
      for (const [key, status] of [
        ['key-b', 200],
        ['wrong', 400],
      ]) {
        await studio.json(
          '/api/test/image',
          'POST',
          image(newUrl, key),
          status,
        );
        const config = await studio.json('/api/settings');
        assert.deepEqual(config.image, {
          baseUrl: oldUrl,
          model: 'fixture',
          hasKey: true,
        });
        assert.equal(
          (await studio.json('/api/test/image', 'POST', {})).ok,
          true,
        );
      }
      assert.deepEqual(
        b.calls.map((x) => x.auth),
        ['Bearer key-b', 'Bearer wrong'],
      );
      assert.deepEqual(
        a.calls.map((x) => [x.path, x.auth]),
        Array(2).fill(['/first/models', 'Bearer key-a']),
      );
      await studio.json('/api/settings', 'PUT', image(newUrl, 'key-b'));
      assert.deepEqual((await studio.json('/api/settings')).image, {
        baseUrl: newUrl,
        model: 'fixture',
        hasKey: true,
      });
      assert.equal((await studio.json('/api/test/image', 'POST', {})).ok, true);
      assert.deepEqual(b.calls.at(-1), {
        path: '/second/models',
        auth: 'Bearer key-b',
      });
    },
  );

  const kinds = ['chat', 'image', 'workflow'],
    saved = {};
  await t.test(
    'independent drafts reject stale, invalid and oversized writes and survive renaming',
    async () => {
      for (const kind of kinds) {
        const path = project + '/drafts/' + kind,
          otherPath = other + '/drafts/' + kind;
        assert.deepEqual(await studio.json(path), { revision: 0, data: null });
        const put = (owner, content, revision) =>
          studio.json(owner + '/drafts/' + kind, 'PUT', {
            revision,
            data: { content },
          });
        assert.equal((await put(project, kind, 0)).revision, 1);
        const writes = await Promise.all(
          ['A', 'B'].map((content) =>
            studio.request(path, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                revision: 1,
                data: { content: kind + content },
              }),
            }),
          ),
        );
        assert.deepEqual(writes.map((x) => x.status).sort(), [200, 409]);
        const latest = await writes.find((x) => x.ok).json();
        assert.equal(latest.revision, 2);
        assert.ok([kind + 'A', kind + 'B'].includes(latest.data.content));
        await studio.json(path, 'PUT', { revision: 2, data: ['invalid'] }, 400);
        await studio.json(
          path,
          'PUT',
          { revision: 2, data: { content: 'x'.repeat(8 * 1024 * 1024) } },
          413,
        );
        saved[kind] = latest;
        assert.deepEqual(await studio.json(path), latest);
        assert.deepEqual(await studio.json(otherPath), {
          revision: 0,
          data: null,
        });
        await put(other, 'other-' + kind, 0);
        assert.deepEqual(await studio.json(path), latest);
      }
      for (const name of [' ', 'x'.repeat(101)])
        await studio.json(project, 'PATCH', { title: name }, 400);
      const renamed = await studio.json(project, 'PATCH', {
        title: '  移动后的作品  ',
      });
      assert.equal(renamed.id, one.id);
      assert.equal(renamed.title, '移动后的作品');
      assert.deepEqual(
        renamed.assets.map((x) => x.id),
        [asset.id],
      );
      assert.equal((await studio.json(other)).title, 'other');
    },
  );

  await studio.stop();
  studio = null;
  const folder = join(before, 'projects', one.id);
  for (const [dir, name] of [
    ['source', 'finished'],
    ['draft-source', 'draft'],
  ]) {
    const files = join(folder, dir);
    mkdirSync(files, { recursive: true });
    writeFileSync(join(files, 'index.html'), '<title>' + name + '</title>');
    writeFileSync(join(files, name + '-only.js'), '// ' + name);
  }
  writeFileSync(
    join(folder, 'code-draft.json'),
    JSON.stringify({
      taskId: 'fixture',
      entry: 'index.html',
      files: ['index.html', 'draft-only.js'],
    }),
  );
  const db = new DatabaseSync(join(before, 'studio.sqlite'));
  try {
    db.prepare('UPDATE projects SET preview=? WHERE id=?').run(
      'index.html',
      one.id,
    );
    db.prepare('UPDATE assets SET path=? WHERE id=?').run(
      join(folder, 'assets', asset.id),
      asset.id,
    );
  } finally {
    db.close();
  }
  assert.equal(dirname(resolve(before)), resolve(root));
  assert.equal(dirname(resolve(after)), resolve(root));
  renameSync(before, after);
  assert.equal(existsSync(before), false);
  studio = await startStudio(after);

  await t.test(
    'moved projects keep names, drafts, images and reference image editing',
    async () => {
      const p = await studio.json(project);
      assert.equal(p.title, '移动后的作品');
      for (const kind of kinds) {
        assert.deepEqual(
          await studio.json(project + '/drafts/' + kind),
          saved[kind],
        );
        assert.deepEqual(await studio.json(other + '/drafts/' + kind), {
          data: { content: 'other-' + kind },
          revision: 1,
        });
      }
      const imageResponse = await studio.request(asset.url);
      assert.equal(imageResponse.status, 200);
      assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()), png);
      await studio.json(other + '/assets/' + asset.id, 'GET', undefined, 404);
      const task = await studio.json(
        project + '/messages',
        'POST',
        {
          mode: 'image',
          content: 'Repaint the reference',
          assetIds: [asset.id],
          options: { imageEditor: true, quantity: 1 },
        },
        202,
      );
      let result;
      for (let i = 0; i < 150; i++) {
        result = (await studio.json(project)).tasks.find(
          (x) => x.id === task.id,
        );
        if (!['queued', 'running'].includes(result.state)) break;
        await delay(40);
      }
      assert.equal(result.state, 'done', result.message);
      assert.equal(result.assetIds.length, 1);
      assert.deepEqual(
        b.calls.filter((x) => x.path.endsWith('/images/edits')),
        [{ path: '/second/images/edits', auth: 'Bearer key-b', images: [png] }],
      );
    },
  );

  await t.test(
    'draft and finished sandbox previews, source and exported project files remain isolated',
    async () => {
      const p = await studio.json(project);
      const cases = [
        [p.draftPreviewUrl, 'd', 'draft', 'finished'],
        [p.previewUrl, 'p', 'finished', 'draft'],
      ];
      for (const [url, kind, expected, excluded] of cases) {

        const response = await studio.request(url);
        assert.equal(response.status, 200);
        const signed = new URL(response.url);
        assert.ok(signed.pathname.startsWith('/preview/'+kind+'/'));
        assert.equal(signed.pathname.split('/').at(-1),'index.html');
        const prefix = new URL('.',signed).href;
        assert.equal(await response.text(), '<title>' + expected + '</title>');
        const csp = response.headers.get('Content-Security-Policy').split('; ');
        assert.ok(csp.some(d => d.startsWith('sandbox allow-scripts') && !d.includes('allow-same-origin')));
        assert.ok(csp.includes('connect-src '+prefix));
        const script = csp.find(d => d.startsWith('script-src '));
        assert.ok(script.endsWith(' '+prefix) && !script.includes('*'));
        assert.equal((await fetch(prefix + expected + '-only.js')).status, 200);
        assert.equal((await fetch(prefix + excluded + '-only.js')).status, 404);
        assert.equal(
          (
            await fetch(
              studio.preview + '/' + kind + '/' + two.id + '/index.html',
            )
          ).status,
          404,
        );
      }
      assert.deepEqual(
        (await studio.json(project + '/source')).files
          .map((x) => x.path)
          .sort(),
        ['finished-only.js', 'index.html'],
      );
      await studio.json(
        project + '/source/draft-only.js',
        'GET',
        undefined,
        404,
      );
      const zip = await studio.request(project + '/download');
      assert.equal(zip.status, 200);
      const buffer = Buffer.from(await zip.arrayBuffer());
      assert.equal(buffer.readUInt32LE(0), 0x04034b50);
      assert.ok(buffer.includes(Buffer.from('finished-only.js')));
      assert.equal(buffer.includes(Buffer.from('draft-only.js')), false);
    },
  );
});
