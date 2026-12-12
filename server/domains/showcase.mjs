import { db, fail, now } from '../store.mjs';
import { body, json } from '../http.mjs';
import { checkRateLimit } from '../security/tenant.mjs';
import templates from './showcase-templates.json' with { type: 'json' };

db.exec(`CREATE TABLE IF NOT EXISTS showcase_reactions(
 userId TEXT REFERENCES users ON DELETE CASCADE, templateId TEXT, kind TEXT, createdAt TEXT,
 PRIMARY KEY(userId,templateId,kind)
);
CREATE TABLE IF NOT EXISTS showcase_daily(
 day TEXT, templateId TEXT, event TEXT, hits INTEGER, PRIMARY KEY(day,templateId,event)
);
CREATE TABLE IF NOT EXISTS showcase_visits(
 day TEXT, visitor TEXT, event TEXT, device TEXT, source TEXT, PRIMARY KEY(day,visitor,event)
);`);
const localDay = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
function validate(id) {
  if (!templates.includes(id)) fail('找不到该案例。');
}
function activity(userId) {
  const rows = db
    .prepare('SELECT templateId,kind FROM showcase_reactions WHERE userId=? ORDER BY createdAt DESC')
    .all(userId);
  const result = { like: [], favorite: [] };
  for (const r of rows) result[r.kind].push(r.templateId);
  return result;
}
function overview() {
  const since = new Date(Date.now() - 6 * 86400000 + 8 * 3600000).toISOString().slice(0, 10);
  const count = (sql, ...args) => db.prepare(sql).get(...args).n;
  const totals = db
    .prepare('SELECT event,sum(hits) AS n FROM showcase_daily WHERE day>=? GROUP BY event')
    .all(since);
  const events = Object.fromEntries(totals.map((row) => [row.event, row.n]));
  const top = db
    .prepare(
      `SELECT templateId,sum(CASE WHEN event='view' THEN hits ELSE 0 END) views,
    sum(CASE WHEN event='start' THEN hits ELSE 0 END) starts FROM showcase_daily WHERE day>=? GROUP BY templateId ORDER BY starts DESC,views DESC LIMIT 5`,
    )
    .all(since);
  const start = since + 'T00:00:00+08:00';
  const usage = db
    .prepare(
      `SELECT count(*) exporters, coalesce(sum(projects>1),0) repeatExporters FROM (
    SELECT userId,count(DISTINCT projectId) projects FROM production_usage WHERE event='export' AND createdAt>=? GROUP BY userId
  )`,
    )
    .get(start);
  const adopted = count(
    "SELECT count(DISTINCT projectId) n FROM production_usage WHERE event='adopted' AND createdAt>=?",
    start,
  );
  const visitors = db
    .prepare('SELECT event,count(DISTINCT visitor) n FROM showcase_visits WHERE day>=? GROUP BY event')
    .all(since);
  const unique = Object.fromEntries(visitors.map((row) => [row.event, row.n]));
  const channels = db
    .prepare(
      `SELECT device,source,count(DISTINCT CASE WHEN event='view' THEN visitor END) visitors,
    count(DISTINCT CASE WHEN event='continue' THEN visitor END) continued FROM showcase_visits WHERE day>=? GROUP BY device,source ORDER BY visitors DESC`,
    )
    .all(since);
  return {
    ...usage,
    adopted,
    unique,
    channels,
    since,
    views: events.view || 0,
    edits: events.edit || 0,
    starts: events.start || 0,
    downloads: events.download || 0,
    likes: count("SELECT count(*) AS n FROM showcase_reactions WHERE kind='like'"),
    favorites: count("SELECT count(*) AS n FROM showcase_reactions WHERE kind='favorite'"),
    produced: count(
      "SELECT count(DISTINCT projectId) AS n FROM production_versions WHERE datetime(createdAt)>=datetime(?) AND json_extract(document,'$.outputs')<>'{}'",
      since + 'T00:00:00+08:00',
    ),
    shares: count(
      "SELECT count(*) AS n FROM project_shares WHERE scope='delivery' AND datetime(createdAt)>=datetime(?)",
      since + 'T00:00:00+08:00',
    ),
    top,
  };
}
export async function handleShowcaseApi(req, res, url, user) {
  if (url.pathname === '/api/public/showcase/event' && req.method === 'POST') {
    checkRateLimit(req, 'showcase-metrics', 120, 60000);
    const { event, templateId, visitor, device, source } = await body(req, 2048);
    validate(templateId);
    if (!['view', 'edit', 'start', 'download', 'continue'].includes(event)) fail('无效的操作。');
    if (event === 'continue' && !user) fail('请先登录。', 401);
    if (typeof visitor === 'string' && /^[a-f0-9-]{36}$/.test(visitor)) {
      const origin = ['direct', 'wechat', 'xiaohongshu', 'douyin', 'share', 'other'].includes(source)
        ? source
        : 'other';
      const screen = device === 'phone' ? 'phone' : 'desktop';
      db.prepare('INSERT OR IGNORE INTO showcase_visits VALUES(?,?,?,?,?)').run(
        localDay(),
        visitor,
        event,
        screen,
        origin,
      );
      db.prepare("DELETE FROM showcase_visits WHERE day<date('now','+8 hours','-7 days')").run();
    }
    db.prepare(
      `INSERT INTO showcase_daily VALUES(?,?,?,1) ON CONFLICT(day,templateId,event) DO UPDATE SET hits=hits+1`,
    ).run(localDay(), templateId, event);
    json(res, { ok: true });
    return true;
  }
  if (url.pathname === '/api/admin/showcase' && req.method === 'GET') {
    if (user?.role !== 'admin') fail('需要管理员权限。', 403);
    json(res, overview());
    return true;
  }
  if (url.pathname !== '/api/showcase/reactions') return false;
  if (!user) fail('请登录。', 401);
  if (req.method === 'POST') {
    checkRateLimit(req, 'showcase-reactions:' + user.id, 60, 60000);
    const { templateId, kind, active } = await body(req, 2048);
    validate(templateId);
    if (!['like', 'favorite'].includes(kind) || typeof active !== 'boolean') fail('请选择点赞或收藏。');
    if (active)
      db.prepare('INSERT OR IGNORE INTO showcase_reactions VALUES(?,?,?,?)').run(
        user.id,
        templateId,
        kind,
        now(),
      );
    else
      db.prepare('DELETE FROM showcase_reactions WHERE userId=? AND templateId=? AND kind=?').run(
        user.id,
        templateId,
        kind,
      );
  } else if (req.method !== 'GET') fail('无效操作。', 405);
  json(res, activity(user.id));
  return true;
}
