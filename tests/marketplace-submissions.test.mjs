import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import legalVersions from '../public/legal-versions.json' with { type: 'json' };
import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';

const market = '/api/marketplace';
const catalog = '/api/public/marketplace';
const reviews = '/api/admin/template-reviews';
const feedback = '/api/showcase/reuse';
const password = testAdminPassword();
let origin, admin, author, reader, store, data, servers;

function client(token) {
  return (path, options = {}) => fetch(origin + path, {
    ...options, redirect: 'error',
    headers: { ...options.headers, ...(token && { authorization: 'Bearer ' + token }) },
  });
}
const guest = client();

async function request(as, path, data, expected = 200, method = data === undefined ? 'GET' : 'POST') {
  const response = await as(path, {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
  });
  const value = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ' ' + (value.error || ''));
  return value;
}

async function register(username) {
  const { id, question } = await request(guest, '/api/auth/challenge?purpose=register');
  const [, a, op, b] = question.match(/(\d+)\s*([+-])\s*(\d+)/);
  const { token } = await request(guest, '/api/auth/register', {
    username, password, legalVersions, termsAccepted: true,
    humanChallenge: { challengeId: id, challengeAnswer: String(op === '+' ? Number(a) + Number(b) : a - b) },
  }, 201);
  return client(token);
}

before(async () => {
  data = mkdtempSync(join(tmpdir(), 'gdai-submissions-'));
  Object.assign(process.env, {
    MOSHU_DATA: data, PORT: '0', MOSHU_PREVIEW_PORT: '0', MOSHU_ADMIN_INIT_PASSWORD: password,
    MOSHU_TEST_NO_PATROL: '1', MOSHU_PAYMENT_MODE: 'disabled', MOSHU_BILLING_ENFORCE: '1',
  });
  const { api, previewServer } = await import('../server/main.mjs');
  store = await import('../server/store.mjs');
  servers = [api, previewServer];
  await Promise.all(servers.map((server) => server.listening || once(server, 'listening')));
  origin = 'http://127.0.0.1:' + api.address().port;
  process.env.MOSHU_PUBLIC_ORIGINS = origin;
  admin = await loginTestAdmin(origin, password);
  author = await register('local-author');
  reader = await register('local-reader');
});

after(async () => {
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  store.db.close();
  rmSync(data, { recursive: true, force: true, maxRetries: 3 });
});

const draft = {
  title: '试营业日历', summary: '十二月开店', kind: 'chat',
  payload: { prompt: '原稿私有内容', starterFiles: { 'index.html': '原稿私有网页' } },
};
const submission = { ...draft, visibility: 'public', rightsConfirmed: true };

test('private and pending work stays out of the catalog and cannot be published by another user', async () => {
  const { item } = await request(author, market, draft, 201);
  const path = market + '/' + item.id;
  assert.equal(item.visibility, 'private');
  assert.equal(item.reviewState, 'private');
  const privateCopy = await request(author, path + '/remix', {}, 201);
  assert.equal(privateCopy.template.payload.prompt, '原稿私有内容');
  assert.deepEqual((await request(reader, market + '?mine=1')).items, []);
  assert.deepEqual((await request(guest, catalog + '?q=' + encodeURIComponent(item.title))).items, []);
  await request(guest, catalog + '/' + item.slug, undefined, 404);
  await request(reader, path + '/remix', {}, 404);
  await request(reader, path + '/withdraw', {}, 404);
  await request(reader, path, {}, 403, 'DELETE');
  const edit = { ...submission, reviewRevision: item.reviewRevision };
  await request(reader, path, edit, 404, 'PATCH');
  await request(author, path, { ...edit, rightsConfirmed: false }, 422, 'PATCH');
  const { item: pending } = await request(author, path, edit, 200, 'PATCH');
  assert.equal(pending.reviewState, 'pending');
  await request(guest, catalog + '/' + item.id, undefined, 404);
  await request(reader, reviews, { id: item.id, decision: 'approve' }, 403);
  await request(admin, reviews, { id: item.id, decision: 'approve', reviewRevision: item.reviewRevision }, 409);
  await request(author, path + '/withdraw', { reviewRevision: pending.reviewRevision });
  await request(admin, reviews, { id: item.id, decision: 'approve', reviewRevision: pending.reviewRevision }, 409);
  await request(author, path, { ...submission, reviewRevision: pending.reviewRevision }, 409, 'PATCH');
  assert.ok(!(await request(admin, reviews)).items.some((entry) => entry.id === item.id));
});

test('display-only approvals exclude private fields and allow only the author to reuse the original', async () => {
  const { item } = await request(author, market, submission, 201);
  const path = market + '/' + item.id;
  const queued = (await request(admin, reviews)).items.find((entry) => entry.id === item.id);
  assert.ok(queued);
  assert.doesNotMatch(JSON.stringify(queued), /原稿私有|local-author/);
  await request(admin, reviews, { id: item.id, decision: 'approve' });
  const { item: published } = await request(guest, catalog + '/' + item.slug);
  assert.equal(published.authorId, null);
  assert.equal(published.allowIndexing, false);
  assert.equal(published.canRemix, false);
  assert.doesNotMatch(JSON.stringify(published), /原稿私有|local-author/);
  assert.match((await guest('/discover/' + item.id)).headers.get('x-robots-tag'), /noindex/);
  assert.ok(!(await (await guest('/sitemap.xml')).text()).includes(item.id));
  await request(guest, path + '/remix', {}, 401);
  await request(reader, path + '/remix', {}, 403);
  const { project } = await request(author, path + '/remix', { original: true }, 201);
  await request(reader, path + '/remix', { original: true }, 404);
  assert.equal((await request(author, '/api/projects/' + project.id + '/drafts/chat')).data.text, '原稿私有内容');
  assert.equal((await request(guest, catalog + '/' + item.id)).item.remixCount, 0);
});

async function createDelivery(as) {
  const { id } = await request(as, '/api/projects', { title: '本地作品' }, 201);
  const path = '/api/production/' + id;
  const version = await request(as, path, {
    requestId: randomUUID(), expected: 0, brief: { title: '成品', copy: '已选文案', script: '未选口播' },
    outputs: { copy: true, script: true },
  });
  return { id, path, ...version };
}

test('prompt-only remix saves the edit without copying displayed files and re-review invalidates prior links', async () => {
  const source = await createDelivery(author);
  const form = { ...submission, license: 'remix', publishPrompt: true, payload: { prompt: '公开的提示词' } };
  const { item } = await request(author, market, {
    ...form, projectId: source.id, sourceRevision: 1, assetIds: [source.outputs.copy.id],
  }, 201);
  const path = market + '/' + item.id;
  const publicPath = catalog + '/' + item.id;
  await request(admin, reviews, { id: item.id, decision: 'approve' });
  const file = (await request(guest, publicPath)).item.files[0];
  assert.equal((await guest(file.url)).status, 200);
  assert.equal((await guest(file.url + '&download=1')).status, 403);
  await request(reader, path + '/remix', { original: true }, 404);
  const { project } = await request(reader, path + '/remix', { prompt: '改写后的提示词' }, 201);
  assert.deepEqual(project.assets, []);
  assert.equal((await request(reader, '/api/projects/' + project.id + '/drafts/chat')).data.text, '改写后的提示词');
  assert.equal((await request(guest, publicPath)).item.payload.prompt, '公开的提示词');
  await request(reader, '/api/showcase/reactions', { templateId: item.id, active: true, kind: 'like' });
  const edit = { ...form, fileIds: [file.id], reviewRevision: item.reviewRevision };
  await request(author, path, { ...edit, publishPrompt: false }, 422, 'PATCH');
  assert.equal((await guest(file.url)).status, 200);
  const { item: revised } = await request(author, path, edit, 200, 'PATCH');
  await request(guest, publicPath, undefined, 404);
  await request(reader, path + '/remix', {}, 404);
  await request(admin, reviews, { id: item.id, decision: 'approve' }, 409);
  await request(admin, reviews, { id: item.id, decision: 'approve', reviewRevision: revised.reviewRevision });
  assert.equal((await guest(file.url)).status, 404);
  const current = (await request(guest, publicPath)).item;
  assert.equal((await guest(current.files[0].url)).status, 200);
  assert.ok(!(await request(reader, '/api/showcase/reactions')).like.includes(item.id));
});

test('only selected, reviewed files are reusable and withdrawal revokes links, indexing and reactions', async () => {
  const source = await createDelivery(author);
  const selected = source.outputs.copy.id;
  const form = {
    ...submission, projectId: source.id, sourceRevision: 1, assetIds: [selected], license: 'assets',
    allowIndexing: true, attribution: 'alias', alias: '本地署名',
  };
  await request(reader, market, form, 404);
  await request(author, market, { ...form, assetIds: [randomUUID()] }, 422);
  const { item } = await request(author, market, form, 201);
  const path = market + '/' + item.id;
  const reviewUrl = item.files[0].url;
  await request(reader, reviewUrl, undefined, 404);
  assert.match(await (await admin(reviewUrl)).text(), /已选文案/);
  writeFileSync(store.single('assets', selected).path, '改动后的私密内容');
  await request(admin, reviews, { id: item.id, decision: 'approve' });
  const { item: published } = await request(guest, catalog + '/' + item.id);
  assert.equal(published.authorName, '本地署名');
  assert.equal(published.files.length, 1);
  const file = published.files[0].url;
  assert.match(await (await guest(file)).text(), /已选文案/);
  assert.ok((await (await guest('/sitemap.xml')).text()).includes('/discover/' + item.id));
  await request(reader, path + '/remix', { prompt: '替换未授权内容' }, 422);
  const copy = await request(reader, path + '/remix', {}, 201);
  assert.equal(copy.studio, 'files');
  assert.equal(copy.project.assets.length, 1);
  assert.doesNotMatch(JSON.stringify(copy), /原稿私有|未选口播|local-author/);
  assert.equal((await request(guest, catalog + '/' + item.id)).item.remixCount, 1);
  await request(reader, '/api/showcase/reactions/merge', { favorite: [item.id], like: [item.id] });
  await request(author, path, {}, 409, 'DELETE');
  await request(author, path + '/withdraw', { reviewRevision: item.reviewRevision });
  for (const url of [file, '/discover/' + item.id, '/og/discover/' + item.id + '.jpg', catalog + '/' + item.slug]) {
    assert.equal((await guest(url)).status, 404, url);
  }
  await request(reader, path + '/remix', {}, 404);
  assert.ok(!(await (await guest('/sitemap.xml')).text()).includes(item.id));
  assert.match(await (await author(reviewUrl)).text(), /已选文案/);
  assert.match(await (await reader(copy.project.assets[0].url)).text(), /已选文案/);
  const stats = await request(admin, '/api/admin/showcase');
  assert.equal(stats.likes, 0);
  assert.equal(stats.favorites, 0);
  await request(author, path, {}, 200, 'DELETE');
  await request(author, reviewUrl, undefined, 404);
});

test('seven-day reuse feedback requires genuine ZIP exports from different projects by the same owner', async () => {
  const download = async (path, revision) => {
    const zip = await author(path + '/download?items=copy&revision=' + revision);
    assert.equal(zip.status, 200);
    assert.equal(Buffer.from(await zip.arrayBuffer()).subarray(0, 2).toString(), 'PK');
  };
  assert.equal((await request(author, feedback)).eligible, false);
  await request(author, feedback, { answer: 'reused' }, 409);
  const first = await createDelivery(author);
  await download(first.path, 1);
  await request(author, first.path, { expected: 1, restore: 1, requestId: randomUUID() });
  await download(first.path, 2);
  assert.equal((await request(author, feedback)).canConfirm, false);
  await request(author, feedback, { answer: 'reused' }, 409);
  const second = await createDelivery(author);
  await download(second.path, 1);
  assert.equal((await request(reader, feedback)).eligible, false);
  assert.equal((await request(author, feedback)).canConfirm, true);
  const cohort = async () => (await request(admin, '/api/admin/showcase')).reuse.current;
  assert.equal((await cohort()).reusedWithin7Days, 0);
  await request(author, feedback, { answer: 'reused' });
  assert.equal((await cohort()).reuseRate, 1);
  await request(author, feedback, { answer: null });
  assert.equal((await cohort()).reuseRate, null);
  // Age both exports of the first project together, leaving the second outside the window.
  const aged = new Date(Date.now() - 8 * 86400000).toISOString();
  store.db.prepare("UPDATE production_usage SET createdAt=? WHERE projectId=? AND event='export'").run(aged, first.id);
  assert.equal((await request(author, feedback)).canConfirm, false);
  await request(author, feedback, { answer: 'reused' }, 409);
  await request(author, feedback, { answer: 'demand' });
  const { mature } = (await request(admin, '/api/admin/showcase')).reuse;
  assert.equal(mature.secondDemand, 1);
  assert.equal(mature.reuseRate, 0);
});

test('submission storage charges each selected file once and releases it only on deletion', async () => {
  const owner = await register('local-quota');
  const { id, outputs } = await createDelivery(owner);
  const form = {
    ...submission, projectId: id, sourceRevision: 1, license: 'assets',
    assetIds: [outputs.copy.id, outputs.script.id, outputs.copy.id],
  };
  const storage = async () => (await request(owner, '/api/billing/overview')).storage.totalBytes;
  const before = await storage();
  const limit = before + Buffer.byteLength('成品\n\n已选文案') + Buffer.byteLength('成品\n\n未选口播');
  const { user } = await request(owner, '/api/auth/me');
  const setLimit = store.db.prepare('UPDATE quota_accounts SET storageLimitBytes=? WHERE userId=?');
  setLimit.run(limit - 1, user.id);
  await request(owner, market, form, 413);
  assert.deepEqual((await request(owner, market + '?mine=1')).items, []);
  assert.equal(await storage(), before);
  setLimit.run(limit, user.id);
  const { item } = await request(owner, market, form, 201);
  assert.equal(item.files.length, 2);
  assert.equal(await storage(), limit);
  await request(owner, market, form, 413);
  const path = market + '/' + item.id;
  await request(owner, path + '/withdraw', { reviewRevision: item.reviewRevision });
  assert.equal(await storage(), limit);
  await request(owner, path, undefined, 200, 'DELETE');
  assert.equal(await storage(), before);
});

test('only a new submission can restore a rejected or withdrawn work to the review queue', async () => {
  const form = { ...submission, license: 'remix', publishPrompt: true, allowIndexing: true };
  const { item } = await request(author, market, form, 201);
  const path = market + '/' + item.id;
  const moderation = '/api/admin/ops/marketplace/' + item.id;
  await request(admin, moderation, { visibility: 'public' }, 403, 'PATCH');
  await request(admin, reviews, { id: item.id, decision: 'reject', reviewRevision: item.reviewRevision });
  await request(admin, moderation, { visibility: 'public' }, 403, 'PATCH');
  await request(guest, catalog + '/' + item.id, undefined, 404);
  const { item: revised } = await request(author, path, { ...form, reviewRevision: item.reviewRevision }, 200, 'PATCH');
  await request(admin, reviews, { id: item.id, decision: 'approve', reviewRevision: revised.reviewRevision });
  await request(reader, '/api/showcase/reactions/merge', { favorite: [item.id] });
  await request(admin, moderation, { visibility: 'hidden' }, 200, 'PATCH');
  await request(reader, path + '/remix', {}, 404);
  assert.ok(!(await (await guest('/sitemap.xml')).text()).includes(item.id));
  await request(admin, moderation, undefined, 200, 'DELETE');
  await request(admin, moderation, { visibility: 'public' }, 403, 'PATCH');
  await request(author, path, { ...form, reviewRevision: revised.reviewRevision }, 409, 'PATCH');
  const withdrawn = (await request(author, market + '?mine=1')).items.find((entry) => entry.id === item.id);
  assert.equal(withdrawn.reviewState, 'withdrawn');
  const { item: next } = await request(author, path, { ...form, reviewRevision: withdrawn.reviewRevision }, 200, 'PATCH');
  await request(admin, reviews, { id: item.id, decision: 'approve', reviewRevision: next.reviewRevision });
  assert.ok(!(await request(reader, '/api/showcase/reactions')).favorite.includes(item.id));
  assert.equal((await request(guest, catalog + '/' + item.id)).item.allowIndexing, true);
});

test('reuse confirmation stays tied to the exports the user actually confirmed', async () => {
  const exportProject = async () => {
    const project = await createDelivery(reader);
    const zip = await reader(project.path + '/download?items=copy&revision=1');
    assert.equal(zip.status, 200);
    assert.equal(Buffer.from(await zip.arrayBuffer()).subarray(0, 2).toString(), 'PK');
    return project;
  };
  const remove = (project) => request(reader, '/api/projects/' + project.id + '/record', { confirm: project.id }, 200, 'DELETE');
  const first = await exportProject();
  const second = await exportProject();
  const { firstAt } = await request(reader, feedback, { answer: 'reused' });
  await remove(second);
  assert.deepEqual(await request(reader, feedback), { eligible: true, firstAt, canConfirm: false, answer: 'demand' });
  const third = await exportProject();
  const cohort = async () => (await request(admin, '/api/admin/showcase')).reuse.current;
  assert.equal((await cohort()).reusedWithin7Days, 0);
  assert.equal((await request(reader, feedback)).canConfirm, true);
  await request(reader, feedback, { answer: 'reused' });
  assert.equal((await cohort()).reusedWithin7Days, 1);
  await remove(third);
  await remove(first);
  assert.deepEqual(await request(reader, feedback, { answer: null }), { eligible: false });
});
