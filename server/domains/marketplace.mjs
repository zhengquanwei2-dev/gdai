import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { db, now, fail, newProject, projectDir, project, tx } from '../store.mjs';
import { body, json } from '../http.mjs';
import { runMigrations } from '../db/migrations.mjs';
import {
  ensureUserWorkspace,
  isAdmin,
} from '../security/tenant.mjs';
import { handleDeliveryShares } from './delivery-sharing.mjs';
import { writeDraft } from '../drafts.mjs';

function ensureReviewQueue(){
  db.exec(`CREATE TABLE IF NOT EXISTS template_reviews(itemId TEXT PRIMARY KEY REFERENCES marketplace_items ON DELETE CASCADE,
   license TEXT NOT NULL,state TEXT NOT NULL,reviewer TEXT,updatedAt TEXT NOT NULL)`);
}
function formatItem(row) {
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: row.category,
    tags: JSON.parse(row.tagsJson || '[]'),
    authorId: row.authorId,
    authorName: row.authorName,
    coverUrl: row.coverUrl,
    payload: JSON.parse(row.payloadJson || '{}'),
    featured: !!row.featured,
    remixCount: Number(row.remixCount || 0),
    visibility: row.visibility,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listMarketplaceItems(query, user) {
  runMigrations();
  const kind = (query.get('kind') || '').trim();
  const category = (query.get('category') || '').trim();
  const q = (query.get('q') || '').trim().toLowerCase();
  const mine = query.get('mine') === '1';

  const clauses = [];
  const params = [];

  if (mine) {
    clauses.push('authorId=?');
    params.push(user.id);
  } else {
    clauses.push("(visibility='public' OR authorId=?)");
    params.push(user.id);
  }
  if (kind && ['chat', 'image', 'code', 'speech', 'workflow'].includes(kind)) {
    clauses.push('kind=?');
    params.push(kind);
  }
  if (category) {
    clauses.push('category=?');
    params.push(category);
  }

  let rows = db
    .prepare(
      `SELECT * FROM marketplace_items WHERE ${clauses.join(' AND ')}
       ORDER BY featured DESC, remixCount DESC, createdAt DESC LIMIT 200`,
    )
    .all(...params);

  if (q) {
    rows = rows.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.tagsJson.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q),
    );
  }

  const categories = [
    ...new Set(
      db
        .prepare("SELECT DISTINCT category FROM marketplace_items WHERE visibility='public' OR authorId=?")
        .all(user.id)
        .map((r) => r.category)
        .filter(Boolean),
    ),
  ];

  return { items: rows.map(formatItem), categories };
}

export function remixMarketplaceItem(itemId, user) {
  runMigrations();
  const row = db.prepare('SELECT * FROM marketplace_items WHERE id=? OR slug=?').get(itemId, itemId);
  if (!row) fail('模板不存在', 404);
  if (row.visibility !== 'public' && row.authorId !== user.id && !isAdmin(user)) {
    fail('无权使用此模板', 403);
  }

  const payload = JSON.parse(row.payloadJson || '{}');
  const ws = ensureUserWorkspace(user);
  const created = newProject(`${row.title}`, undefined, {
    ownerUserId: user.id,
    workspaceId: ws?.id || null,
    category: row.category || '',
    description: row.summary || '',
  });

  // Pre-seed project based on template kind
  if (payload.starterFiles && typeof payload.starterFiles === 'object') {
    const srcRoot = join(projectDir(created.id), 'source');
    const resolvedRoot = resolve(srcRoot);
    mkdirSync(resolvedRoot, { recursive: true });
    let entry = '';
    for (const [rel, content] of Object.entries(payload.starterFiles)) {
      if (
        typeof rel !== 'string' ||
        !rel.trim() ||
        rel.includes('\0') ||
        rel.includes('\\') ||
        rel.includes(':') ||
        rel.includes('..') ||
        rel.startsWith('/')
      ) {
        continue;
      }
      const full = resolve(resolvedRoot, ...rel.split('/'));
      if (!full.startsWith(resolvedRoot + sep)) continue;
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, String(content), 'utf8');
      if (!entry && /\.html?$/i.test(rel)) entry = rel;
    }
    if (entry) {
      db.prepare('UPDATE projects SET preview=? WHERE id=?').run(entry, created.id);
    }
  }

  if (payload.prompt) {
    const draftKind = row.kind === 'image' ? 'image' : 'chat';
    writeDraft(created.id, draftKind, {
      revision: 0,
      data:
        draftKind === 'image'
          ? {
              prompt: payload.prompt,
              negativePrompt: payload.negativePrompt || '',
              ratio: payload.ratio || '1:1',
              style: payload.style || '',
            }
          : { text: payload.prompt, mode: row.kind === 'code' ? 'code' : 'auto' },
    });
  }

  db.prepare('UPDATE marketplace_items SET remixCount = remixCount + 1 WHERE id=?').run(row.id);

  return {
    project: project(created.id),
    studio: payload.studio || row.kind || 'chat',
    template: formatItem(row),
  };
}

export async function handleMarketplaceAndSharingApi(req, res, url, auth) {
  const path = url.pathname;
  const method = req.method;

  if (await handleDeliveryShares(req, res, url, auth)) return true;

  // Below routes require authentication
  if (!auth?.user) return false;

  if(path==='/api/admin/template-reviews'){
    if(!isAdmin(auth.user))fail('需要管理员权限',403);
    ensureReviewQueue();
    if(method==='GET'){
      const items=db.prepare(`SELECT m.*,r.license FROM marketplace_items m JOIN template_reviews r ON m.id=r.itemId
        WHERE r.state='pending' ORDER BY r.updatedAt LIMIT 100`).all().map(row=>({...formatItem(row),license:row.license}));
      json(res,{items});return true;
    }
    if(method!=='POST')fail('无效操作。',405);
    const {id,decision}=await body(req,4096);
    if(!['approve','reject'].includes(decision))fail('无效审核结果。');
    tx(()=>{
      const changed=db.prepare("UPDATE template_reviews SET state=?,reviewer=?,updatedAt=? WHERE itemId=? AND state='pending'").run(decision,auth.user.id,now(),id);
      if(!changed.changes)fail('模板已处理或已删除。',409);
      if(decision==='approve')db.prepare("UPDATE marketplace_items SET visibility='public',updatedAt=? WHERE id=?").run(now(),id);
    });
    json(res,{ok:true});return true;
  }
  // --- Marketplace ---
  if (path === '/api/marketplace' && method === 'GET') {
    json(res, listMarketplaceItems(url.searchParams, auth.user));
    return true;
  }

  if (path === '/api/marketplace' && method === 'POST') {
    runMigrations();
    const input = await body(req);
    const title = String(input.title || '').trim().slice(0, 80);
    if (!title) fail('请填写模板名称');
    const kind = ['chat', 'image', 'code', 'speech', 'workflow'].includes(input.kind)
      ? input.kind
      : 'chat';
    const summary = String(input.summary || '').trim().slice(0, 300);
    const category = String(input.category || '精选创作').trim().slice(0, 32);
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean).slice(0, 8)
      : [];
    const review=input.visibility==='public' && input.license==='remix' && input.rightsConfirmed===true;
    const visibility = !review && input.visibility === 'public' && isAdmin(auth.user) ? 'public' : 'private';
    if(review)ensureReviewQueue();
    const itemId = randomUUID();
    const slug = `${kind}-${itemId.slice(0, 8)}`;
    const ts = now();

    tx(()=>{
    db.prepare(
      `INSERT INTO marketplace_items(
        id, kind, slug, title, summary, category, tagsJson, authorId, authorName, coverUrl, payloadJson, featured, remixCount, visibility, createdAt, updatedAt
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,0,?,?,?)`,
    ).run(
      itemId,
      kind,
      slug,
      title,
      summary,
      category,
      JSON.stringify(tags),
      auth.user.id,
      auth.user.displayName || auth.user.username,
      String(input.coverUrl || '').slice(0, 400),
      JSON.stringify(review?{studio:kind,prompt:String(input.payload?.prompt||'').slice(0,12000),license:'remix'}:input.payload || {}),
      visibility,
      ts,
      ts,
    );

    if(review)db.prepare("INSERT INTO template_reviews VALUES(?,?,'pending',NULL,?)").run(itemId,'remix',ts);
    });
    const created = db.prepare('SELECT * FROM marketplace_items WHERE id=?').get(itemId);
    json(res, { item: formatItem(created) }, 201);
    return true;
  }

  const mpRemix = path.match(/^\/api\/marketplace\/([a-zA-Z0-9_-]+)\/remix$/);
  if (mpRemix && method === 'POST') {
    json(res, remixMarketplaceItem(mpRemix[1], auth.user), 201);
    return true;
  }

  const mpDel = path.match(/^\/api\/marketplace\/([a-zA-Z0-9_-]+)$/);
  if (mpDel && method === 'DELETE') {
    runMigrations();
    const row = db.prepare('SELECT * FROM marketplace_items WHERE id=?').get(mpDel[1]);
    if (!row) fail('模板不存在', 404);
    if (row.authorId !== auth.user.id && !isAdmin(auth.user)) {
      fail('仅作者或管理员可删除该模板', 403);
    }
    db.prepare('DELETE FROM marketplace_items WHERE id=?').run(row.id);
    json(res, { ok: true });
    return true;
  }

  return false;
}
