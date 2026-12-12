import { db, fail, now, tx } from '../store.mjs';
import { body, json } from '../http.mjs';
import { checkRateLimit } from '../security/tenant.mjs';
import { getPublicMarketplaceItem } from './marketplace.mjs';
import { recordShowcaseEvent, recordShowcaseVitals, showcaseOverview } from './showcase-metrics.mjs';
import { reuseFeedback } from './showcase-reuse.mjs';
import templates from './showcase-templates.json' with { type: 'json' };

db.exec(`CREATE TABLE IF NOT EXISTS showcase_reactions(
 userId TEXT REFERENCES users ON DELETE CASCADE, templateId TEXT, kind TEXT, createdAt TEXT,
 PRIMARY KEY(userId,templateId,kind)
);`);

function isVisible(id) {
  return typeof id === 'string' && id.length <= 100 &&
    (templates.includes(id) || getPublicMarketplaceItem(id)?.id === id);
}
function validate(id) {
  if (!isVisible(id)) fail('找不到该案例。');
}
function activity(userId) {
  const rows = db
    .prepare('SELECT templateId,kind FROM showcase_reactions WHERE userId=? ORDER BY createdAt DESC')
    .all(userId);
  const result = { like: [], favorite: [] };
  for (const row of rows) if (isVisible(row.templateId)) result[row.kind].push(row.templateId);
  return result;
}

const addReaction = 'INSERT OR IGNORE INTO showcase_reactions VALUES(?,?,?,?)';
function mergeReactions(userId, input) {
  const additions = [];
  for (const kind of ['like', 'favorite']) {
    const ids = input?.[kind] ?? [];
    if (!Array.isArray(ids) || ids.length > 500) fail('请检查要同步的案例列表。');
    for (const id of new Set(ids)) if (isVisible(id)) additions.push([id, kind]);
  }
  tx(() => {
    const insert = db.prepare(addReaction);
    for (const [id, kind] of additions) insert.run(userId, id, kind, now());
  });
}

export async function handleShowcaseApi(req, res, url, user) {
  const path = url.pathname;
  if (path === '/api/public/showcase/event' && req.method === 'POST') {
    checkRateLimit(req, 'showcase-metrics', 120, 60000);
    recordShowcaseEvent(await body(req, 2048), user, validate);
    json(res, { ok: true });
    return true;
  }
  if (path === '/api/public/showcase/vitals' && req.method === 'POST') {
    checkRateLimit(req, 'showcase-vitals', 120, 60000);
    recordShowcaseVitals(await body(req, 1024));
    json(res, { ok: true });
    return true;
  }
  if (path === '/api/admin/showcase' && req.method === 'GET') {
    if (user?.role !== 'admin') fail('需要管理员权限。', 403);
    const stats = showcaseOverview();
    stats.top = stats.top.flatMap((row) => {
      if (templates.includes(row.templateId)) return [row];
      const item = getPublicMarketplaceItem(row.templateId);
      return item ? [{ ...row, title: item.title }] : [];
    });
    json(res, stats);
    return true;
  }
  const merge = path === '/api/showcase/reactions/merge';
  if (!merge && path !== '/api/showcase/reactions' && path !== '/api/showcase/reuse') return false;
  if (!user) fail('请登录。', 401);
  if (path === '/api/showcase/reuse') {
    if (!['GET', 'POST'].includes(req.method)) fail('无效操作。', 405);
    checkRateLimit(req, 'showcase-feedback:' + user.id, 60, 60000);
    json(res, reuseFeedback(user.id, req.method === 'POST' ? await body(req, 1024) : undefined));
    return true;
  }
  if (req.method === 'POST') {
    checkRateLimit(req, 'showcase-reactions:' + user.id, 60, 60000);
    if (merge) mergeReactions(user.id, await body(req, 65536));
    else {
      const { templateId, kind, active } = await body(req, 2048);
      validate(templateId);
      if (!['like', 'favorite'].includes(kind) || typeof active !== 'boolean') fail('请选择点赞或收藏。');
      if (active) db.prepare(addReaction).run(user.id, templateId, kind, now());
      else db.prepare('DELETE FROM showcase_reactions WHERE userId=? AND templateId=? AND kind=?')
        .run(user.id, templateId, kind);
    }
  } else if (merge || req.method !== 'GET') fail('无效操作。', 405);
  json(res, activity(user.id));
  return true;
}
