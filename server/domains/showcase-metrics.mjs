import { randomUUID } from 'node:crypto';
import { db, fail, now, tx } from '../store.mjs';
import { reuseOverview } from './showcase-reuse.mjs';

// Older installations have daily totals and anonymous visits without timestamps.
db.exec(`CREATE TABLE IF NOT EXISTS showcase_daily(
 day TEXT, templateId TEXT, event TEXT, hits INTEGER, PRIMARY KEY(day,templateId,event)
);
CREATE TABLE IF NOT EXISTS showcase_visits(
 day TEXT, visitor TEXT, event TEXT, device TEXT, source TEXT, PRIMARY KEY(day,visitor,event)
);
CREATE TABLE IF NOT EXISTS showcase_events(
 id TEXT PRIMARY KEY, day TEXT NOT NULL, createdAt TEXT NOT NULL, visitor TEXT NOT NULL,
 sessionId TEXT NOT NULL, userId TEXT REFERENCES users ON DELETE CASCADE,
 event TEXT NOT NULL, device TEXT NOT NULL, source TEXT NOT NULL, campaign TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS showcase_events_day ON showcase_events(day);
CREATE TABLE IF NOT EXISTS showcase_trials(
 id TEXT PRIMARY KEY, visitor TEXT NOT NULL, startedAt TEXT NOT NULL, exportedAt TEXT, confirmedAt TEXT,
 projectId TEXT REFERENCES projects ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS showcase_trials_start ON showcase_trials(startedAt);
CREATE TABLE IF NOT EXISTS showcase_vitals(
 id TEXT PRIMARY KEY, day TEXT NOT NULL, device TEXT NOT NULL, page TEXT NOT NULL,
 lcp INTEGER, inp INTEGER, cls REAL, elapsed INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS showcase_vitals_day ON showcase_vitals(day);`);

const dayMs = 86400000;
const localDay = (time) => new Date(time + 8 * 3600000).toISOString().slice(0, 10);
const uuid = (value) =>
  typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
const sources = ['direct', 'wechat', 'xiaohongshu', 'douyin', 'share', 'search', 'campaign', 'other'];
const caseEvents = ['view', 'edit', 'start', 'download', 'continue'];
const journeyEvents = [
  'landing', 'login', 'quick_start', 'quick_result', 'quick_save', 'quick_import', 'quick_download',
  'quick_adopt', 'quick_unadopt',
];
const devices = ['phone', 'desktop'];
let cleanedDay;
function trimHistory(day) {
  if (cleanedDay === day) return;
  for (const table of ['showcase_visits', 'showcase_events', 'showcase_vitals']) {
    db.prepare(`DELETE FROM ${table} WHERE day < date(?, '-6 days')`).run(day);
  }
  db.prepare("DELETE FROM showcase_trials WHERE startedAt < strftime('%Y-%m-%dT%H:%M:%fZ', ?, '-14 days', '-8 hours')").run(day);
  cleanedDay = day;
}

function trialFeedback(event, id, visitor, at) {
  if (!uuid(id) || !uuid(visitor)) return;
  if (event === 'quick_start') {
    db.prepare('INSERT OR IGNORE INTO showcase_trials(id,visitor,startedAt) VALUES(?,?,?)').run(id, visitor, at);
  } else if (event === 'quick_download') {
    db.prepare('UPDATE showcase_trials SET exportedAt=? WHERE id=? AND visitor=? AND exportedAt IS NULL').run(at, id, visitor);
  } else if (event === 'quick_adopt') {
    db.prepare(`UPDATE showcase_trials SET confirmedAt=? WHERE id=? AND visitor=?
      AND exportedAt IS NOT NULL AND confirmedAt IS NULL`).run(at, id, visitor);
  } else if (event === 'quick_unadopt') {
    db.prepare('UPDATE showcase_trials SET confirmedAt=NULL WHERE id=? AND visitor=?').run(id, visitor);
  }
}

export function recordShowcaseEvent(input, user, validateTemplate) {
  const { event, templateId, visitor, sessionId, campaign, eventId } = input || {};
  const isCase = caseEvents.includes(event);
  if (isCase) validateTemplate(templateId);
  else if (!journeyEvents.includes(event)) fail('无效的操作。');
  if (['continue', 'login', 'quick_import'].includes(event) && !user) fail('请先登录。', 401);
  if (eventId !== undefined && !uuid(eventId)) fail('无效的事件编号。');
  if (!isCase && !uuid(visitor)) fail('无效的访客编号。');
  const createdAt = now();
  const day = localDay(Date.parse(createdAt));
  const source = sources.includes(input.source) ? input.source : 'other';
  const code = typeof campaign === 'string' && /^[a-z][a-z0-9_-]{0,31}$/.test(campaign) ? campaign : '';
  trimHistory(day);
  tx(() => {
    const result = db.prepare(`INSERT INTO showcase_events
      (id,day,createdAt,visitor,sessionId,userId,event,device,source,campaign)
      VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(
      eventId || randomUUID(), day, createdAt, uuid(visitor) ? visitor : '',
      uuid(sessionId) ? sessionId : '', user?.id ?? null, event,
      input.device === 'phone' ? 'phone' : 'desktop', source, code,
    );
    if (result.changes && event.startsWith('quick_')) trialFeedback(event, input.trialId, visitor, createdAt);
    if (isCase && result.changes) {
      db.prepare(`INSERT INTO showcase_daily VALUES(?,?,?,1)
        ON CONFLICT(day,templateId,event) DO UPDATE SET hits=hits+1`).run(day, templateId, event);
    }
  });
}

export function recordShowcaseVitals(input) {
  const { id, device, page, lcp, inp, cls, elapsed } = input || {};
  const pages = ['home', 'discover', 'produce', 'download', 'topics', 'tools', 'tutorials', 'pricing', 'support'];
  const valid = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;
  if (!uuid(id) || !devices.includes(device) || !pages.includes(page) || !valid(elapsed, 86400000) ||
      (lcp == null && inp == null && cls == null) || (lcp != null && !valid(lcp, 600000)) ||
      (inp != null && !valid(inp, 600000)) || (cls != null && !valid(cls, 100))) {
    fail('页面体验数据无效。');
  }
  const day = localDay(Date.now());
  trimHistory(day);
  db.prepare(`INSERT INTO showcase_vitals VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
    lcp=coalesce(excluded.lcp,lcp),inp=coalesce(excluded.inp,inp),cls=coalesce(excluded.cls,cls),
    elapsed=excluded.elapsed WHERE excluded.elapsed > elapsed`).run(
    id, day, device, page, lcp ?? null, inp ?? null, cls ?? null, elapsed,
  );
}

function vitalsOverview(since, today) {
  // Nearest-rank p75 per device. Missing measurements never enter a percentile.
  return db.prepare(`WITH measurements AS (
    SELECT device, page, 'lcp' AS metric, lcp AS value FROM showcase_vitals WHERE day BETWEEN ?1 AND ?2
    UNION ALL SELECT device, page, 'inp', inp FROM showcase_vitals WHERE day BETWEEN ?1 AND ?2
    UNION ALL SELECT device, page, 'cls', cls FROM showcase_vitals WHERE day BETWEEN ?1 AND ?2
  ), ranked AS (
    SELECT device, page, metric, value,
      row_number() OVER (PARTITION BY device,page,metric ORDER BY value) AS rank,
      count(*) OVER (PARTITION BY device,page,metric) AS samples
    FROM measurements WHERE value IS NOT NULL
  ) SELECT device,page,metric,samples,value AS p75 FROM ranked
    WHERE rank=(samples*3+3)/4 ORDER BY page, device, metric`).all({ 1: since, 2: today });
}

// The event log only covers seven calendar days. A later attempt, even after a
// failed preview, must not replace the first one we observed for this visitor.
function* firstQuickTrials(since, today) {
  const events = db.prepare(`SELECT visitor,sessionId,event,createdAt FROM showcase_events
    WHERE day BETWEEN ? AND ? AND visitor<>'' AND event IN ('quick_start','quick_result','quick_download')
    ORDER BY visitor,createdAt,rowid`).iterate(since, today);
  let trial;
  for (const { visitor, sessionId, event, createdAt } of events) {
    const at = Date.parse(createdAt);
    if (visitor !== trial?.visitor) {
      if (event !== 'quick_start') continue;
      if (trial?.sessionId) yield trial;
      trial = { visitor, sessionId, start: at };
    } else if (trial.sessionId === sessionId && !trial.closed) {
      if (event === 'quick_start') trial.closed = true;
      else if (event === 'quick_result' && at > trial.start) trial.preview ??= at;
      else if (event === 'quick_download' && at > trial.preview) trial.download ??= at;
    }
  }
  if (trial?.sessionId) yield trial;
}

function quickOverview(since, today, current) {
  const minimumSamples = 10;
  const preview = { samples: 0, converted: 0 };
  const download = { samples: 0, converted: 0 };
  function observe(metric, completion, deadline) {
    // Wait for the full window even when an early success has already arrived.
    if (deadline > current) return;
    metric.samples++;
    if (completion <= deadline) metric.converted++;
  }
  for (const trial of firstQuickTrials(since, today)) {
    observe(preview, trial.preview, trial.start + 5 * 60000);
    observe(download, trial.download, trial.start + 15 * 60000);
  }
  for (const metric of [preview, download]) {
    metric.rate = metric.samples >= minimumSamples ? metric.converted / metric.samples : null;
  }
  return { minimumSamples, preview, download };
}

// A complete seven-day window per visitor, including unregistered local exports.
function adoptionOverview(current, minimumSamples) {
  const result = db.prepare(`WITH trials AS (
    SELECT *, row_number() OVER (PARTITION BY visitor ORDER BY startedAt, rowid) AS ordinal
    FROM showcase_trials WHERE startedAt>=? AND startedAt<?
  )
  SELECT count(*) AS samples, count(*) FILTER(WHERE
    julianday(t.confirmedAt) BETWEEN julianday(t.startedAt) AND julianday(t.startedAt)+7 OR
    EXISTS (SELECT 1 FROM production_usage u JOIN projects p ON p.id=u.projectId
      WHERE u.projectId=t.projectId AND u.userId=p.ownerUserId AND u.event='adopted'
      AND julianday(u.createdAt) BETWEEN julianday(t.startedAt) AND julianday(t.startedAt)+7)
  ) AS converted FROM trials t WHERE ordinal=1`).get(
    new Date(current - 14 * dayMs).toISOString(), new Date(current - 7 * dayMs).toISOString(),
  );
  return { ...result, rate: result.samples >= minimumSamples ? result.converted / result.samples : null };
}

function productionOverview(since, until) {
  const owners = db.prepare(`WITH outputs AS (
    SELECT p.ownerUserId AS userId, v.projectId, min(julianday(v.createdAt)) AS firstAt,
      max(julianday(v.createdAt)) AS lastAt
    FROM production_versions v JOIN projects p ON p.id=v.projectId
    WHERE julianday(v.createdAt)<julianday(:until) AND EXISTS (
      SELECT 1 FROM json_each(v.document,'$.outputs') o WHERE o.type='object'
      AND json_extract(o.value,'$.id') IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM json_each(v.document,'$.stale') s WHERE s.value=o.key)
    ) GROUP BY v.projectId
  ) SELECT userId,min(firstAt) AS firstAt,sum(lastAt>=julianday(:since)) AS projects
    FROM outputs GROUP BY userId HAVING projects>0`).all({ since, until });
  const usage = db.prepare(`SELECT u.userId,
      count(DISTINCT CASE WHEN u.event='export' THEN u.projectId END) AS exports,
      count(DISTINCT CASE WHEN u.event='adopted' AND u.userId=p.ownerUserId THEN u.projectId END) AS adoptions,
      max(CASE WHEN u.event='export' THEN julianday(u.createdAt) END) AS exportedAt,
      max(CASE WHEN u.event='adopted' AND u.userId=p.ownerUserId THEN julianday(u.createdAt) END) AS adoptedAt
    FROM production_usage u JOIN projects p ON p.id=u.projectId
    WHERE julianday(u.createdAt)>=julianday(:since) AND julianday(u.createdAt)<julianday(:until)
    GROUP BY u.userId`).all({ since, until });
  const sinceStamp = db.prepare('SELECT julianday(?) AS stamp').get(since).stamp;
  const firsts = owners.filter((r) => r.userId && r.firstAt >= sinceStamp);
  return {
    firsts: new Map(firsts.map((row) => [row.userId, row.firstAt])),
    usage: new Map(usage.map((row) => [row.userId, row])),
    totals: {
      firstOutputs: firsts.length,
      produced: owners.reduce((sum, row) => sum + row.projects, 0),
      exporters: usage.filter((row) => row.exports).length,
      repeatExporters: usage.filter((row) => row.exports > 1).length,
      adopted: usage.reduce((sum, row) => sum + row.adoptions, 0),
      adopters: usage.filter((row) => row.adoptions).length,
    },
  };
}

function audienceOverview(since, today, production) {
  // A visit can arrive after the login request. Resolve the journey at read time and
  // never assign an anonymous event to a session shared by two different accounts.
  const audience = db.prepare(`WITH visits AS (
    SELECT rowid,visitor,sessionId,userId,event,device,source,campaign,julianday(createdAt) AS stamp
    FROM showcase_events WHERE day BETWEEN :since AND :today AND (visitor<>'' OR userId IS NOT NULL)
    UNION ALL SELECT rowid,visitor,'',NULL,event,device,source,'',julianday(day || 'T00:00:00+08:00')
    FROM showcase_visits WHERE day BETWEEN :since AND :today
  ), linked AS (
    SELECT visitor,sessionId,min(userId) AS owner FROM visits WHERE visitor<>'' AND userId IS NOT NULL
    GROUP BY visitor,sessionId HAVING count(DISTINCT userId)=1
  ), people AS (
    SELECT v.*,coalesce(v.userId,l.owner) AS account,
      coalesce('u:' || v.userId,'u:' || l.owner,'v:' || v.visitor) AS person
    FROM visits v LEFT JOIN linked l USING (visitor,sessionId)
  ), ranked AS (
    SELECT *,row_number() OVER (PARTITION BY person ORDER BY stamp,rowid) AS ordinal FROM people
  ) SELECT account,min(stamp) AS firstVisit,
    max(CASE WHEN ordinal=1 THEN source END) AS source,
    max(CASE WHEN ordinal=1 THEN campaign END) AS campaign,
    max(CASE WHEN ordinal=1 THEN device END) AS device,
    group_concat(DISTINCT event) AS steps
  FROM ranked GROUP BY person`).all({ since, today });
  const channels = new Map();
  const unique = Object.fromEntries([...caseEvents, ...journeyEvents].map((event) => [event, 0]));
  for (const { source, campaign, device, steps, firstVisit, account } of audience) {
    const key = [source, campaign, device].join('/');
    if (!channels.has(key)) {
      channels.set(key, {
        source, campaign, device, reached: 0, visitors: 0, continued: 0, quickResults: 0,
        firstOutputs: 0, exporters: 0, adopters: 0,
      });
    }
    const channel = channels.get(key);
    const events = steps.split(',');
    for (const event of events) if (Object.hasOwn(unique, event)) unique[event]++;
    channel.reached++;
    if (events.includes('view')) channel.visitors++;
    if (events.includes('continue')) channel.continued++;
    if (events.includes('quick_result')) channel.quickResults++;
    if (!account) continue;
    const usage = production.usage.get(account);
    if (production.firsts.get(account) >= firstVisit) channel.firstOutputs++;
    if (usage?.exportedAt >= firstVisit) channel.exporters++;
    if (usage?.adoptedAt >= firstVisit) channel.adopters++;
  }
  return { unique, channels: [...channels.values()].sort((a, b) => b.reached - a.reached) };
}

export function showcaseOverview() {
  const current = Date.now();
  const today = localDay(current);
  const since = localDay(current - 6 * dayMs);
  const start = since + 'T00:00:00+08:00';
  const until = localDay(current + dayMs) + 'T00:00:00+08:00';
  trimHistory(today);
  const production = productionOverview(start, until);
  const quick = quickOverview(since, today, current);
  const totals = db.prepare(`SELECT event,sum(hits) AS n FROM showcase_daily
    WHERE day BETWEEN ? AND ? GROUP BY event`).all(since, today);
  const events = Object.fromEntries(totals.map((row) => [row.event, row.n]));
  const top = db.prepare(`SELECT templateId,sum(CASE WHEN event='view' THEN hits ELSE 0 END) views,
    sum(CASE WHEN event='start' THEN hits ELSE 0 END) starts FROM showcase_daily
    WHERE day BETWEEN ? AND ? GROUP BY templateId ORDER BY starts DESC,views DESC LIMIT 5`).all(since, today);
  const reactions = db.prepare(`SELECT count(*) FILTER(WHERE kind='favorite') AS favorites,
    count(*) FILTER(WHERE kind='like') AS likes FROM showcase_reactions`).get();
  const shares = db.prepare(`SELECT count(*) AS n FROM project_shares WHERE scope='delivery'
    AND julianday(createdAt)>=julianday(?) AND julianday(createdAt)<julianday(?)`).get(start, until).n;
  return {
    ...production.totals,
    ...audienceOverview(since, today, production),
    ...reactions,
    since, today, shares, top,
    views: events.view || 0,
    edits: events.edit || 0,
    starts: events.start || 0,
    downloads: events.download || 0,
    quick,
    adoption: adoptionOverview(current, quick.minimumSamples),
    reuse: reuseOverview(start, until),
    vitals: vitalsOverview(since, today),
  };
}
