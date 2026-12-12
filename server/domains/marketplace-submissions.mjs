import { randomUUID } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { db, fail, now, single, tx } from '../store.mjs';
import { runMigrations } from '../db/migrations.mjs';
import { namedFile } from '../http.mjs';
import { assertProjectAccess, isAdmin } from '../security/tenant.mjs';
import { assertStorageQuota } from './billing.mjs';

const kinds = ['chat', 'image', 'code', 'speech', 'workflow'];
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const query = `SELECT m.*, r.state, s.snapshotJson, s.revision FROM marketplace_items m
  LEFT JOIN template_reviews r ON m.id=r.itemId
  LEFT JOIN template_submissions s ON m.id=s.itemId`;
const official = `(m.id LIKE 'tpl-%' AND (coalesce(m.authorId,'')='' OR m.authorName='果冻AI 官方') AND r.itemId IS NULL)`;
const approved = `(${official} OR (r.state='approve' AND s.snapshotJson IS NOT NULL))`;

let initialized = false;
function initialize() {
  if (initialized) return;
  runMigrations();
  tx(() => {
    db.exec(`CREATE TABLE IF NOT EXISTS template_reviews(
      itemId TEXT PRIMARY KEY REFERENCES marketplace_items ON DELETE CASCADE,
      license TEXT NOT NULL,state TEXT NOT NULL,reviewer TEXT,updatedAt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS template_submissions(
      itemId TEXT PRIMARY KEY REFERENCES marketplace_items ON DELETE CASCADE,
      revision INTEGER NOT NULL,snapshotJson TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS template_submission_files(
      itemId TEXT REFERENCES marketplace_items ON DELETE CASCADE,
      id TEXT PRIMARY KEY,name TEXT NOT NULL,mime TEXT NOT NULL,content BLOB NOT NULL);
    CREATE INDEX IF NOT EXISTS template_files_item ON template_submission_files(itemId);`);

    // Legacy reviews consented only to a prompt and an on-site remix.
    const legacy = db.prepare(`${query} WHERE r.license='remix' AND s.itemId IS NULL`).all();
    const insert = db.prepare('INSERT INTO template_submissions(itemId,revision,snapshotJson) VALUES(?,1,?)');
    for (const item of legacy) {
      const prompt = text(JSON.parse(item.payloadJson || '{}').prompt, 12000);
      insert.run(item.id, JSON.stringify({
        ...description(item), authorName: item.authorName, attribution: 'profile',
        payload: { studio: item.kind, prompt, license: 'remix' },
        license: 'remix', allowIndexing: false, files: [],
      }));
    }
  });
  initialized = true;
}

function description(row) {
  return {
    title: row.title, summary: row.summary, category: row.category,
    kind: row.kind, tags: JSON.parse(row.tagsJson || '[]'),
  };
}

function format(row, mode = 'public') {
  const snapshot = row.snapshotJson ? JSON.parse(row.snapshotJson) : null;
  const own = mode === 'own';
  const reviewed = snapshot && !own;
  const files = own
    ? db.prepare('SELECT id,name,mime FROM template_submission_files WHERE itemId=?').all(row.id)
    : snapshot?.files || [];
  const prefix = mode === 'public' ? '/api/public/marketplace' : '/api/marketplace';
  const linked = files.map((file) => ({
    ...file, url: `${prefix}/${row.id}/files/${file.id}?v=${row.revision}`,
  }));
  const { title, summary, category, kind, tags } = reviewed ? snapshot : description(row);
  const license = snapshot?.license || 'remix';
  const result = {
    id: row.id, slug: row.slug, title, summary, category, kind, tags,
    authorId: own ? row.authorId : null,
    authorName: reviewed ? snapshot.authorName : row.authorName,
    payload: reviewed ? snapshot.payload : JSON.parse(row.payloadJson || '{}'),
    coverUrl: linked.find((file) => file.mime.startsWith('image/'))?.url || (snapshot ? '' : row.coverUrl),
    files: linked, featured: Boolean(row.featured), remixCount: Number(row.remixCount || 0),
    visibility: row.visibility, createdAt: row.createdAt, updatedAt: row.updatedAt,
    official: !own && !snapshot, license, canRemix: own || license !== 'display',
    allowIndexing: snapshot?.allowIndexing ?? !own,
  };
  if (mode !== 'public') {
    result.reviewState = row.state || 'private';
    result.reviewRevision = row.revision || 0;
    result.attribution = snapshot?.attribution || 'anonymous';
    result.publishPrompt = Boolean(snapshot?.payload.prompt);
    result.publicFileIds = snapshot?.files.map((file) => file.id) || [];
  }
  return result;
}

export function listPublicMarketplaceItems({ indexableOnly = false } = {}) {
  initialize();
  const rows = db.prepare(`${query} WHERE m.visibility='public' AND ${approved}
    ORDER BY m.featured DESC,m.remixCount DESC,m.updatedAt DESC`).all();
  return rows.map((row) => format(row)).filter((item) => !indexableOnly || item.allowIndexing);
}

export function getPublicMarketplaceItem(idOrSlug) {
  if (typeof idOrSlug !== 'string') return null;
  initialize();
  const row = db.prepare(`${query} WHERE (m.id=? OR m.slug=?) AND m.visibility='public' AND ${approved}`)
    .get(idOrSlug, idOrSlug);
  return row ? format(row) : null;
}

export function listMarketplaceItems(params, user) {
  initialize();
  const mine = user && params.get('mine') === '1';
  const items = mine
    ? db.prepare(`${query} WHERE m.authorId=? AND NOT ${official} ORDER BY m.updatedAt DESC`)
      .all(user.id).map((row) => format(row, 'own'))
    : listPublicMarketplaceItems();
  const kind = params.get('kind');
  const category = params.get('category');
  const search = (params.get('q') || '').trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (kinds.includes(kind) && item.kind !== kind) return false;
    if (category && item.category !== category) return false;
    return !search || [item.title, item.summary, item.category, item.authorName, ...item.tags]
      .some((field) => field.toLowerCase().includes(search));
  });
  return { items: filtered, categories: [...new Set(items.map((item) => item.category).filter(Boolean))] };
}

export function getOwnTemplate(id, user) {
  initialize();
  const row = db.prepare(`${query} WHERE m.authorId=? AND (m.id=? OR m.slug=?) AND NOT ${official}`)
    .get(user.id, id, id);
  return row ? format(row, 'own') : null;
}

export function listManageableTemplates() {
  initialize();
  return db.prepare(`${query} WHERE m.visibility IN ('public','hidden') AND ${approved}
    ORDER BY m.featured DESC,m.remixCount DESC,m.updatedAt DESC LIMIT 150`).all().map((row) => {
    const { id, kind, slug, title, summary, category, authorName, featured, remixCount, visibility, createdAt, updatedAt } = format(row);
    return { id, kind, slug, title, summary, category, authorName, featured, remixCount, visibility, createdAt, updatedAt };
  });
}

export function manageableTemplate(id) {
  initialize();
  const row = db.prepare(`${query} WHERE m.id=? AND m.visibility IN ('public','hidden') AND ${approved}`).get(id);
  if (!row) fail('仅可管理已通过审核的投稿和官方模板。', 403);
  return row;
}

function selectedFiles(input, itemId, user, previous) {
  if (previous) {
    if (input.projectId || input.assetIds) fail('请从交付清单新建投稿。', 422);
    const ids = input.fileIds || [];
    if (!Array.isArray(ids) || ids.some((id) => !previous.files.some((file) => file.id === id)))
      fail('请选择这份原稿中的文件。', 422);
    return previous.files.filter((file) => ids.includes(file.id)).map(({ id, name, mime }) => ({ id, name, mime }));
  }
  if (!input.projectId && !input.assetIds) return [];
  const project = assertProjectAccess(user, input.projectId, { allowAdminOverride: false, write: true });
  const workspace = project.workspaceId && db.prepare('SELECT ownerUserId FROM workspaces WHERE id=?').get(project.workspaceId);
  if ((workspace?.ownerUserId || project.ownerUserId) !== user.id) fail('仅工作区所有者可以投稿。', 403);
  if (!Number.isSafeInteger(input.sourceRevision) || !Array.isArray(input.assetIds) || !input.assetIds.length || input.assetIds.length > 40)
    fail('请选择已保存版本中的成品。', 422);
  const version = db.prepare('SELECT document FROM production_versions WHERE projectId=? AND revision=?')
    .get(project.id, input.sourceRevision);
  if (!version) fail('找不到这版成品。', 404);
  const { outputs, stale = [] } = JSON.parse(version.document);
  const deliverables = Object.entries(outputs).filter(([key]) => !stale.includes(key)).map(([, file]) => file);
  let bytes = 0;
  const selected = [...new Set(input.assetIds)].map((assetId) => {
    const file = deliverables.find((entry) => entry.id === assetId);
    if (!file) fail('请选择这版交付清单中有效的文件。', 422);
    const asset = single('assets', assetId);
    if (asset?.projectId !== project.id) fail('所选成品已移除。', 404);
    const mime = asset.mime.split(';')[0].toLowerCase();
    if (!/^(?:image\/(?:png|jpeg|gif|webp)|audio\/(?:mpeg|mp3|wav|x-wav|ogg|mp4|webm)|text\/(?:plain|html|markdown))$/.test(mime))
      fail('请选择图片、音频、网页或文本文件。', 422);
    const stat = lstatSync(asset.path, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.isSymbolicLink()) fail('所选成品已移除。', 404);
    bytes += stat.size;
    if (bytes > 40 * 1024 * 1024) fail('一次投稿的文件总大小最多 40 MiB。', 413);
    return { name: file.name, mime, path: asset.path, size: stat.size };
  });
  assertStorageQuota(user.id, bytes);
  const insert = db.prepare('INSERT INTO template_submission_files(itemId,id,name,mime,content) VALUES(?,?,?,?,?)');
  return selected.map(({ name, mime, path, size }) => {
    const content = readFileSync(path);
    if (content.byteLength !== size) fail('所选成品已更新，请重新确认。', 409);
    const id = randomUUID();
    insert.run(itemId, id, name, mime, content);
    return { id, name, mime };
  });
}

function publicSnapshot(input, details, user, files) {
  if (input.rightsConfirmed !== true) fail('请确认有权公开所选内容。', 422);
  const { license = 'display', attribution = 'anonymous' } = input;
  if (!['display', 'remix', 'assets'].includes(license)) fail('请选择复刻范围。', 422);
  if (!['profile', 'anonymous', 'alias'].includes(attribution)) fail('请选择署名方式。', 422);
  const authorName = attribution === 'anonymous' ? '匿名创作者'
    : attribution === 'alias' ? text(input.alias, 32) : user.displayName || user.username;
  if (!authorName) fail('请填写公开署名。', 422);
  // V2 clients specified license=remix as their explicit prompt-sharing choice.
  const publishPrompt = input.publishPrompt === true || (input.publishPrompt === undefined && license === 'remix');
  const prompt = publishPrompt ? text(input.payload?.prompt, 12000) : '';
  if (license === 'remix' && !prompt) fail('请填写并勾选允许复刻的提示词。', 422);
  if (license === 'assets' && !files.length) fail('请勾选允许复刻的成品。', 422);
  if (!prompt && !files.length && !details.summary) fail('请填写作品简介或选择公开内容。', 422);
  return {
    ...details, attribution, authorName, license, allowIndexing: input.allowIndexing === true, files,
    payload: { studio: details.kind, license, ...(prompt ? { prompt } : {}) },
  };
}

// Likes and favorites belong to the approved work, not future editions of the same draft.
function clearReactions(id) {
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='showcase_reactions'").get())
    db.prepare('DELETE FROM showcase_reactions WHERE templateId=?').run(id);
}

export function saveTemplate(input, user, id) {
  initialize();
  const itemId = id || randomUUID();
  const details = {
    title: text(input.title, 80), summary: text(input.summary, 300),
    category: text(input.category, 32) || '精选创作',
    kind: kinds.includes(input.kind) ? input.kind : 'chat',
    tags: Array.isArray(input.tags) ? input.tags.map((tag) => text(tag, 24)).filter(Boolean).slice(0, 8) : [],
  };
  if (!details.title) fail('请填写作品名称。');
  const submitting = input.visibility === 'public';
  const timestamp = now();
  return tx(() => {
    const previous = id && getOwnTemplate(id, user);
    if (id && !previous) fail('找不到这份原稿。', 404);
    if (previous && (previous.id !== id || input.reviewRevision !== previous.reviewRevision))
      fail('原稿已更新，请刷新后再试。', 409);
    const values = [details.kind, details.title, details.summary, details.category, JSON.stringify(details.tags),
      JSON.stringify(input.payload || {}), timestamp];
    if (previous) {
      if (previous.reviewState === 'approve') clearReactions(itemId);
      db.prepare(`UPDATE marketplace_items SET kind=?,title=?,summary=?,category=?,tagsJson=?,payloadJson=?,
        updatedAt=?,visibility='private',featured=0 WHERE id=?`).run(...values, itemId);
    } else {
      db.prepare(`INSERT INTO marketplace_items(kind,title,summary,category,tagsJson,payloadJson,updatedAt,
        id,slug,authorId,authorName,coverUrl,visibility,createdAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'private',?)`)
        .run(...values, itemId, `${details.kind}-${itemId.slice(0, 8)}`, user.id,
          user.displayName || user.username, text(input.coverUrl, 400), timestamp);
    }
    const files = selectedFiles(input, itemId, user, previous);
    const snapshot = submitting ? publicSnapshot(input, details, user, files) : null;
    if (snapshot) {
      db.prepare('UPDATE marketplace_items SET authorName=? WHERE id=?').run(snapshot.authorName, itemId);
    }
    const revision = (previous?.reviewRevision || 0) + 1;
    db.prepare(`INSERT INTO template_submissions(itemId,revision,snapshotJson) VALUES(?,?,?)
      ON CONFLICT(itemId) DO UPDATE SET revision=excluded.revision,snapshotJson=excluded.snapshotJson`)
      .run(itemId, revision, JSON.stringify(snapshot || { files: [], payload: {}, license: 'display', allowIndexing: false }));
    db.prepare(`INSERT INTO template_reviews(itemId,license,state,reviewer,updatedAt) VALUES(?,?,?,NULL,?)
      ON CONFLICT(itemId) DO UPDATE SET license=excluded.license,state=excluded.state,reviewer=NULL,updatedAt=excluded.updatedAt`)
      .run(itemId, snapshot?.license || 'display', submitting ? 'pending' : 'private', timestamp);
    return getOwnTemplate(itemId, user);
  });
}

export function withdrawTemplate(id, user, revision) {
  initialize();
  return tx(() => {
    const item = getOwnTemplate(id, user);
    if (!item || item.id !== id) fail('找不到这份原稿。', 404);
    if (item.reviewState === 'withdrawn') return item;
    if (revision !== undefined && item.reviewRevision !== revision) fail('原稿已更新，请刷新后再试。', 409);
    if (!['approve', 'pending'].includes(item.reviewState)) return item;
    unpublishTemplate(id);
    return getOwnTemplate(id, user);
  });
}

export function unpublishTemplate(id) {
  tx(() => {
    const timestamp = now();
    clearReactions(id);
    db.prepare("UPDATE marketplace_items SET visibility='private',featured=0,updatedAt=? WHERE id=?").run(timestamp, id);
    db.prepare("UPDATE template_reviews SET state='withdrawn',updatedAt=? WHERE itemId=?").run(timestamp, id);
    // A form opened before withdrawal must not be able to submit the old consent again.
    db.prepare('UPDATE template_submissions SET revision=revision+1 WHERE itemId=?').run(id);
  });
}

export function pendingTemplates() {
  initialize();
  return db.prepare(`${query} WHERE r.state='pending' AND s.snapshotJson IS NOT NULL ORDER BY r.updatedAt LIMIT 100`)
    .all().map((row) => format(row, 'review'));
}

export function reviewTemplate({ id, decision, reviewRevision = 1 }, user) {
  initialize();
  if (!['approve', 'reject'].includes(decision) || typeof id !== 'string' || !Number.isSafeInteger(reviewRevision))
    fail('无效审核结果。');
  tx(() => {
    const timestamp = now();
    const changed = db.prepare(`UPDATE template_reviews SET state=?,reviewer=?,updatedAt=? WHERE itemId=?
      AND state='pending' AND EXISTS(SELECT 1 FROM template_submissions WHERE itemId=? AND revision=?)`)
      .run(decision, user.id, timestamp, id, id, reviewRevision);
    if (!changed.changes) fail('投稿已更新、撤回或处理，请刷新后重新确认。', 409);
    db.prepare('UPDATE marketplace_items SET visibility=?,updatedAt=? WHERE id=?')
      .run(decision === 'approve' ? 'public' : 'private', timestamp, id);
  });
}

export function fileContent(itemId, fileId) {
  const row = db.prepare('SELECT content FROM template_submission_files WHERE itemId=? AND id=?').get(itemId, fileId);
  if (!row) fail('找不到这份成品。', 404);
  return row.content;
}

export function serveSubmissionFile(req, res, url, id, fileId, user) {
  initialize();
  let item;
  if (url.pathname.startsWith('/api/public/')) {
    item = getPublicMarketplaceItem(id);
  } else if (user) {
    item = getOwnTemplate(id, user);
    if (!item && isAdmin(user)) {
      const pending = db.prepare(`${query} WHERE m.id=? AND r.state='pending'`).get(id);
      if (pending) item = format(pending, 'review');
    }
  }
  const file = item?.files.find((entry) => entry.id === fileId);
  // The owner retains their immutable originals when a published revision is revoked.
  if (!file || (!item.authorId && new URL(file.url, url).searchParams.get('v') !== url.searchParams.get('v')))
    fail('找不到这份成品。', 404);
  if (url.searchParams.has('download') && !item.authorId && item.license !== 'assets')
    fail('作者未开放成品下载。', 403);
  const content = fileContent(item.id, file.id);
  res.writeHead(200, {
    'Content-Type': file.mime.startsWith('text/') ? file.mime + '; charset=utf-8' : file.mime,
    'Content-Length': content.byteLength,
    'Content-Disposition': namedFile(file.name, 'inline'),
    'Content-Security-Policy': "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
    'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
  });
  res.end(req.method === 'HEAD' ? undefined : content);
}
