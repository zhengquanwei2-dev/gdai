import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';

test('delivery links expose immutable selected files only, including when previewed or remixed', async (t) => {
  const data = mkdtempSync(join(tmpdir(), 'gdai-delivery-'));
  const password = testAdminPassword();
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  Object.assign(process.env, {
    MOSHU_DATA: data,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: '0',
    MOSHU_ADMIN_INIT_PASSWORD: password,
  });
  const { api, previewServer } = await import('../server/main.mjs');
  const { addAsset, db, now, message, project, single } = await import('../server/store.mjs');
  await Promise.all(
    [api, previewServer].map((server) => (server.listening ? undefined : once(server, 'listening'))),
  );
  t.after(async () => {
    await Promise.all([api, previewServer].map((server) => new Promise((resolve) => server.close(resolve))));
    db.close();
    rmSync(data, { recursive: true, force: true });
  });
  const origin = 'http://127.0.0.1:' + api.address().port;
  const owner = await loginTestAdmin(origin, password);
  const post = (request, url, value) =>
    request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(value),
    });
  const projectResponse = await post(owner, '/api/projects', { title: '活动试稿' });
  assert.equal(projectResponse.status, 201);
  const { id } = await projectResponse.json();
  const add = (name, mime, value) => addAsset({ projectId: id, name, mime, buffer: Buffer.from(value) });
  const publicCopy = add('public.txt', 'text/plain', 'Approved copy');
  const privateCopy = add('private.txt', 'text/plain', 'Private production notes');
  const html = add('release.html', 'text/html', '<h1>Approved page</h1>');
  message(id, 'user', 'Internal conversation', [privateCopy.id]);

  const create = await post(owner, '/api/projects/' + id + '/shares', {
    title: '交付版',
    scope: 'delivery',
    assetIds: [publicCopy.id, html.id],
    passcode: 'release2026',
  });
  assert.equal(create.status, 201);
  const { share } = await create.json();
  const publicPath = origin + '/api/public/shares/' + share.slug;
  assert.equal((await (await fetch(publicPath)).json()).locked, true);
  const unlock = await post(fetch, publicPath, { passcode: 'release2026' });
  assert.equal(unlock.status, 200);
  const view = await unlock.json();
  assert.deepEqual(view.files?.map((asset) => asset.id).sort(), [publicCopy.id, html.id].sort());
  assert.doesNotMatch(JSON.stringify(view), /Internal conversation|private\.txt|release2026/);
  assert.equal((await fetch(publicPath + '/assets/' + privateCopy.id + '?passcode=release2026')).status, 404);

  writeFileSync(single('assets', publicCopy.id).path, 'Unapproved later edit');
  const addedLater = add('later.txt', 'text/plain', 'A later asset');
  assert.equal((await fetch(publicPath + '/assets/' + addedLater.id + '?passcode=release2026')).status, 404);
  const copyUrl = origin + view.files.find((file) => file.id === publicCopy.id).url;
  assert.equal(await (await fetch(copyUrl)).text(), 'Approved copy');
  const previewUrl = origin + view.project.previewUrl;
  const preview = await fetch(previewUrl);
  assert.equal(await preview.text(), '<h1>Approved page</h1>');
  assert.match(preview.headers.get('Content-Security-Policy'), /sandbox/);

  const cloneResponse = await post(owner, publicPath + '/remix', { passcode: 'release2026' });
  assert.equal(cloneResponse.status, 201);
  const clone = project((await cloneResponse.json()).project.id);
  assert.deepEqual(clone.assets.map((asset) => asset.name).sort(), ['public.txt', 'release.html']);
  assert.deepEqual(clone.messages, []);

  const legacySlug = 'legacy-unscoped';
  db.prepare(
    `INSERT INTO project_shares(id,projectId,ownerUserId,slug,title,scope,passcodeHash,viewCount,createdAt)
    VALUES(?,?,?,?,?,'preview','',0,?)`,
  ).run(randomUUID(), id, single('projects', id).ownerUserId, legacySlug, 'Old', now());
  assert.equal((await fetch(origin + '/api/public/shares/' + legacySlug)).status, 410);
  const revoked = await owner('/api/projects/' + id + '/shares/' + share.id, { method: 'DELETE' });
  assert.equal(revoked.status, 200);
  assert.equal((await fetch(copyUrl)).status, 404);
  assert.equal((await fetch(previewUrl)).status, 404);
});
