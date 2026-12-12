import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { db, fail, id, now, projectDir, single, tx } from './store.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let initialized = false;
function init() {
  if (initialized) return;
  db.exec(`CREATE TABLE IF NOT EXISTS project_versions(
    id TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
    number INTEGER NOT NULL,requestKey TEXT NOT NULL,taskId TEXT,origin TEXT NOT NULL,restoredFrom TEXT,
    summary TEXT NOT NULL,entry TEXT,manifest TEXT NOT NULL,changedFiles TEXT NOT NULL,createdAt TEXT NOT NULL,
    UNIQUE(projectId,number),UNIQUE(projectId,requestKey));`);
  initialized = true;
}
function location(k, vid) {
  if (!uuid.test(vid)) fail('作品版本不存在', 404);
  return join(projectDir(k), 'versions', vid);
}
function byKey(k, key) {
  return db
    .prepare(
      'SELECT * FROM project_versions WHERE projectId=? AND requestKey=?',
    )
    .get(k, key);
}
function latest(k) {
  return db
    .prepare(
      'SELECT * FROM project_versions WHERE projectId=? ORDER BY number DESC LIMIT 1',
    )
    .get(k);
}
function publicVersion(row) {
  const base = '/api/projects/' + row.projectId + '/versions/' + row.id;
  const manifest = JSON.parse(row.manifest);
  return {
    id: row.id,
    projectId: row.projectId,
    number: row.number,
    taskId: row.taskId,
    origin: row.origin,
    restoredFrom: row.restoredFrom,
    title:
      row.origin === 'baseline'
        ? '原有作品'
        : row.origin === 'restore'
          ? row.summary
          : row.summary.split(/\r?\n/)[0].trim().slice(0, 64) || '编程交付',
    summary: row.summary,
    entry: row.entry,
    createdAt: row.createdAt,
    files: manifest.map((f) => f.name),
    changedFiles: JSON.parse(row.changedFiles),
    previewUrl: row.entry ? base + '/preview/' : null,
    downloadUrl: base + '/download',
  };
}
function safeName(name) {
  if (
    !name ||
    name.startsWith('.') ||
    /[<>:"|?*\\\x00-\x1f]/.test(name) ||
    name.endsWith(' ') ||
    name.endsWith('.')
  )
    fail('作品包含不支持的文件名');
}
// A snapshot is copied to new ordinary files. Later edits to source cannot mutate history.
function copyTree(source, destination) {
  if (!existsSync(source)) return [];
  const root = lstatSync(source);
  if (!root.isDirectory() || root.isSymbolicLink()) fail('作品目录无效');
  const list = [];
  let total = 0;
  function copy(relative) {
    const current = join(source, relative);
    for (const file of readdirSync(current, { withFileTypes: true })) {
      safeName(file.name);
      const name = relative ? relative + '/' + file.name : file.name;
      if (name.length > 380 || file.isSymbolicLink())
        fail('作品中包含不支持的路径');
      if (file.isDirectory()) {
        copy(name);
        continue;
      }
      const path = join(source, name);
      const stats = lstatSync(path);
      if (!stats.isFile() || stats.nlink > 1) fail('作品只支持普通文件');
      total += stats.size;
      if (list.length >= 600 || total > 80 * 1024 * 1024)
        fail('作品超过 600 个文件或 80 MiB');
      const output = join(destination, name);
      mkdirSync(dirname(output), { recursive: true });
      copyFileSync(path, output);
      list.push({
        name,
        hash: createHash('sha256').update(readFileSync(output)).digest('hex'),
      });
    }
  }
  copy('');
  return list.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
function changed(previous, current) {
  const old = new Map(previous.map((x) => [x.name, x.hash]));
  const fresh = new Map(current.map((x) => [x.name, x.hash]));
  return [...new Set([...old.keys(), ...fresh.keys()])]
    .filter((name) => old.get(name) !== fresh.get(name))
    .sort();
}
function persist(
  k,
  {
    requestKey,
    taskId = null,
    origin,
    restoredFrom = null,
    summary,
    entry,
    manifest,
    vid,
  },
) {
  const previous = latest(k);
  const differences = changed(
    previous ? JSON.parse(previous.manifest) : [],
    manifest,
  );
  if (entry && !manifest.some((f) => f.name === entry))
    fail('预览入口不在作品文件内');
  const t = now();
  db.prepare(
    'INSERT INTO project_versions VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
  ).run(
    vid,
    k,
    (previous?.number || 0) + 1,
    requestKey,
    taskId,
    origin,
    restoredFrom,
    String(summary || '').slice(0, 4000),
    entry || null,
    JSON.stringify(manifest),
    JSON.stringify(differences),
    t,
  );
  return byKey(k, requestKey);
}
function snapshot(k, fields) {
  const existing = byKey(k, fields.requestKey);
  if (existing) return publicVersion(existing);
  const vid = id();
  const target = location(k, vid);
  try {
    const row = tx(() => {
      const duplicate = byKey(k, fields.requestKey);
      if (duplicate) return duplicate;
      const manifest = copyTree(
        join(projectDir(k), 'source'),
        join(target, 'source'),
      );
      if (!manifest.length) {
        if (fields.origin === 'baseline') return null;
        fail('作品没有可保存的文件');
      }
      return persist(k, { ...fields, vid, manifest });
    });
    return row ? publicVersion(row) : null;
  } catch (err) {
    rmSync(target, { recursive: true, force: true });
    throw err;
  }
}
export function ensureBaseline(k) {
  init();
  const p = single('projects', k);
  if (!p) fail('项目不存在', 404);
  const first = latest(k);
  if (first) return publicVersion(first);
  if (!existsSync(join(projectDir(k), 'source'))) return null;
  return snapshot(k, {
    requestKey: 'baseline',
    origin: 'baseline',
    summary: '启用版本记录时保存的作品',
    entry: p.preview,
  });
}
export function recordVersion(k, taskId, summary, changedFiles, entry) {
  init();
  if (typeof taskId !== 'string' || !taskId) fail('作品缺少来源任务');
  // Compare the actual saved bytes as the authoritative change list, including legacy baselines.
  return snapshot(k, {
    requestKey: 'task:' + taskId,
    taskId,
    origin: 'code',
    summary,
    entry,
  });
}
export function versionList(k) {
  ensureBaseline(k);
  return db
    .prepare(
      'SELECT * FROM project_versions WHERE projectId=? ORDER BY number DESC',
    )
    .all(k)
    .map(publicVersion);
}
export function sourceRevision(k) {
  init();
  return (
    db
      .prepare(
        'SELECT id FROM project_versions WHERE projectId=? ORDER BY number DESC LIMIT 1',
      )
      .get(k)?.id || null
  );
}
export function getVersion(k, vid) {
  init();
  if (!uuid.test(vid)) fail('作品版本不存在', 404);
  const row = db
    .prepare('SELECT * FROM project_versions WHERE projectId=? AND id=?')
    .get(k, vid);
  if (!row) fail('作品版本不存在', 404);
  return publicVersion(row);
}
export function versionDir(k, vid) {
  getVersion(k, vid);
  return location(k, vid);
}

function restorePaths(k, vid) {
  const base = projectDir(k);
  return {
    source: join(base, 'source'),
    stage: join(base, '.restore-new-' + vid),
    before: join(base, '.restore-old-' + vid),
    marker: join(base, '.restore.json'),
    target: location(k, vid),
  };
}
function cleanupRestore(k, vid, hadSource) {
  const paths = restorePaths(k, vid);
  const committed = db
    .prepare('SELECT id FROM project_versions WHERE projectId=? AND id=?')
    .get(k, vid);
  if (!committed) {
    if (existsSync(paths.before)) {
      rmSync(paths.source, { force: true, recursive: true });
      renameSync(paths.before, paths.source);
    } else if (
      !hadSource &&
      !existsSync(paths.stage) &&
      existsSync(paths.target)
    ) {
      rmSync(paths.source, { force: true, recursive: true });
    }
    rmSync(paths.target, { force: true, recursive: true });
  } else rmSync(paths.before, { force: true, recursive: true });
  rmSync(paths.stage, { force: true, recursive: true });
  rmSync(paths.marker, { force: true });
}
export function recoverVersionRestores() {
  init();
  for (const { id: k } of db.prepare('SELECT id FROM projects').all()) {
    const marker = join(projectDir(k), '.restore.json');
    if (!existsSync(marker)) continue;
    const { vid, hadSource } = JSON.parse(readFileSync(marker, 'utf8'));
    if (!uuid.test(vid)) fail('作品恢复记录损坏，请检查项目备份', 500);
    cleanupRestore(k, vid, hadSource);
  }
}
export function restoreVersion(k, from, requestId = id()) {
  init();
  if (typeof requestId !== 'string' || !requestId || requestId.length > 160)
    fail('恢复请求编号无效');
  const sourceVersion = getVersion(k, from);
  const key = 'restore:' + requestId;
  const duplicate = byKey(k, key);
  if (duplicate) {
    if (duplicate.restoredFrom !== from)
      fail('该恢复请求已经用于另一版本', 409);
    return publicVersion(duplicate);
  }
  if (
    db
      .prepare(
        "SELECT 1 FROM tasks WHERE projectId=? AND state IN ('running','queued','paused')",
      )
      .get(k)
  )
    fail('请在项目任务结束后恢复版本', 409);
  const vid = id();
  const paths = restorePaths(k, vid);
  const prepared = paths.marker + '.tmp-' + vid;
  // The journal is present before exchanging the published directory. On restart
  // the committed SQLite row determines whether to keep or roll back the exchange.
  const hadSource = existsSync(paths.source);
  writeFileSync(prepared, JSON.stringify({ vid, hadSource }), { flag: 'wx' });
  try {
    if (existsSync(paths.marker)) fail('有一次版本恢复尚待完成', 409);
    renameSync(prepared, paths.marker);
  } finally {
    rmSync(prepared, { force: true });
  }
  try {
    const manifest = copyTree(
      join(location(k, from), 'source'),
      join(paths.target, 'source'),
    );
    const original = db
      .prepare('SELECT manifest FROM project_versions WHERE id=?')
      .get(from);
    if (!manifest.length || JSON.stringify(manifest) !== original.manifest)
      fail('版本文件不完整，无法恢复');
    copyTree(join(paths.target, 'source'), paths.stage);
    const row = tx(() => {
      if (existsSync(paths.source)) renameSync(paths.source, paths.before);
      renameSync(paths.stage, paths.source);
      const record = persist(k, {
        vid,
        requestKey: key,
        origin: 'restore',
        restoredFrom: from,
        summary: '从版本 ' + sourceVersion.number + ' 恢复',
        entry: sourceVersion.entry,
        manifest,
      });
      db.prepare('UPDATE projects SET preview=?,updatedAt=? WHERE id=?').run(
        sourceVersion.entry,
        now(),
        k,
      );
      return record;
    });
    cleanupRestore(k, vid, hadSource);
    return publicVersion(row);
  } catch (err) {
    cleanupRestore(k, vid, hadSource);
    throw err;
  }
}
