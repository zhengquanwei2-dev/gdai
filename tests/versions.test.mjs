import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  writeFileSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import JSZip from 'jszip';

test('历史基线、交付、版本隔离预览、固定 ZIP、恢复重试、掉电后恢复', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'moshu-versions-'));
  process.env.MOSHU_DATA = temp;
  const store = await import('../server/store.mjs');
  const {
    ensureBaseline,
    recordVersion,
    versionList,
    restoreVersion,
    recoverVersionRestores,
  } = await import('../server/versions.mjs');
  const { handleVersionApi } = await import('../server/version-api.mjs');
  const {handleSignedPreview} = await import('../server/security/preview-sandbox.mjs');
  const { preview, json } = await import('../server/http.mjs');
  const p = store.newProject('网站版本'),
    other = store.newProject('另一个网站');
  const folder = store.projectDir(p.id);
  const source = join(folder, 'source');
  const file = (name, value) => {
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, name), value);
  };
  let mainPort, previewPort;
  const previewOwner = randomUUID();
  const main = createServer(async (req, res) => {
    try {
      if (handleSignedPreview(req,res,new URL(req.url,'http://localhost'))) return;
      const m = req.url.match(/^\/api\/projects\/([^/]+)\/(.*)$/);
      assert.ok(m);
      if (
        !(await handleVersionApi(req, res, {
          projectId: m[1],
          user: { id: previewOwner },
          rest: m[2],
          previewPort,
        }))
      )
        json(res, {}, 404);
    } catch (err) {
      json(res, { error: err.message }, err.status || 500);
    }
  });
  const site = createServer((req, res) =>
    preview(req, res, { mainPort, previewPort }),
  );
  async function listen(s) {
    s.listen(0, '127.0.0.1');
    await once(s, 'listening');
    return s.address().port;
  }
  mainPort = await listen(main);
  previewPort = await listen(site);
  const base = 'http://127.0.0.1:' + mainPort;
  const versionUrl = base + '/api/projects/' + p.id + '/versions';
  t.after(async () => {
    for (const s of [main, site]) {
      s.closeAllConnections();
      await new Promise((r) => s.close(r));
    }
    store.db.close();
    rmSync(temp, {
      recursive: true,
      force: true,
      maxRetries: 4,
      retryDelay: 100,
    });
  });
  assert.equal(ensureBaseline(p.id), null);
  file('index.html', '<main>版本 A</main>');
  file('shared.css', 'A');
  store.db
    .prepare('UPDATE projects SET preview=? WHERE id=?')
    .run('index.html', p.id);
  const initial = (await (await fetch(versionUrl)).json()).versions[0];
  assert.equal(initial.origin, 'baseline');
  assert.equal(ensureBaseline(p.id).id, initial.id);
  file('index.html', '<main>版本 B</main>');
  file('only-b.png', Buffer.from([30, 60, 90]));
  const task = randomUUID(),
    second = recordVersion(
      p.id,
      task,
      '新配图',
      ['index.html', 'only-b.png'],
      'index.html',
    );
  assert.equal(
    recordVersion(p.id, task, '重复提交', [], 'index.html').id,
    second.id,
  );
  assert.equal(second.number, 2);
  assert.deepEqual(second.changedFiles, ['index.html', 'only-b.png']);
  const [old, now] = await Promise.all([
    fetch(base + initial.previewUrl),
    fetch(base + second.previewUrl),
  ]);
  assert.equal(await old.text(), '<main>版本 A</main>');
  assert.equal(await now.text(), '<main>版本 B</main>');
  assert.ok(
    old.headers
      .get('content-security-policy')
      .includes(new URL('.',old.url).href),
  );
  assert.equal(
    (await fetch(old.url.replace('index.html', 'only-b.png'))).status,
    404,
  );
  assert.notEqual(new URL('.',old.url).href,new URL('.',now.url).href);
  assert.equal((await fetch(new URL('shared.css',old.url))).status,200);
  assert.equal(await (await fetch(new URL('shared.css',old.url))).text(),'A');
  assert.equal(
    (await fetch(base + second.previewUrl.replace(p.id, other.id))).status,
    404,
  );
  const [aZip, bZip, bCopy] = await Promise.all(
    [initial, second, second].map(async (v) => {
      const res = await fetch(base + v.downloadUrl);
      assert.equal(res.status, 200);
      return JSZip.loadAsync(await res.arrayBuffer());
    }),
  );
  assert.ok(!aZip.file('only-b.png'));
  assert.deepEqual(
    await bZip.file('only-b.png').async('nodebuffer'),
    Buffer.from([30, 60, 90]),
  );
  assert.equal(
    await bCopy.file('index.html').async('string'),
    '<main>版本 B</main>',
  );
  async function post(from, requestId) {
    return fetch(versionUrl + '/' + from + '/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId }),
    });
  }
  const requestId = randomUUID();
  const both = await Promise.all([
    post(initial.id, requestId),
    post(initial.id, requestId),
  ]);
  const restored = await both[0].json();
  assert.equal((await both[1].json()).id, restored.id);
  assert.equal(restored.number, 3);
  assert.equal(restored.restoredFrom, initial.id);
  assert.equal(
    readFileSync(join(source, 'index.html'), 'utf8'),
    '<main>版本 A</main>',
  );
  assert.equal(existsSync(join(source, 'only-b.png')), false);
  assert.equal((await post(second.id, requestId)).status, 409);
  assert.equal(
    (
      await (
        await fetch(versionUrl + '/' + second.id + '/source/index.html')
      ).json()
    ).content,
    '<main>版本 B</main>',
  );
  const closingId = randomUUID();
  store.db
    .prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(
      closingId,
      p.id,
      closingId,
      'running',
      'code',
      '处理中',
      '{}',
      '{}',
      store.now(),
      store.now(),
    );
  assert.throws(() => restoreVersion(p.id, second.id), /任务结束/);
  store.db.prepare('DELETE FROM tasks WHERE id=?').run(closingId);
  const interrupted = randomUUID();
  writeFileSync(
    join(folder, '.restore.json'),
    JSON.stringify({ vid: interrupted, hadSource: true }),
  );
  renameSync(source, join(folder, '.restore-old-' + interrupted));
  file('index.html', '断电时只写了一半');
  recoverVersionRestores();
  assert.equal(
    readFileSync(join(source, 'index.html'), 'utf8'),
    '<main>版本 A</main>',
  );
  assert.deepEqual(
    versionList(p.id).map((v) => v.number),
    [3, 2, 1],
  );
});
