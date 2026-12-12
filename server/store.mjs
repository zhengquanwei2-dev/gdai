import { DatabaseSync } from 'node:sqlite';
import {
  cpSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  openSync,
  closeSync,
} from 'node:fs';
import {
  createDecipheriv,
  createCipheriv,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { resolve, join } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
export const dataDir = resolve(
  process.env.MOSHU_DATA ||
    join(process.env.LOCALAPPDATA || homedir(), 'MoshuStudio'),
);
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(join(dataDir, 'studio.sqlite'));
db.exec(
  'PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;',
);
db.exec(`
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, document TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,title TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,preview TEXT);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,projectId TEXT REFERENCES projects ON DELETE CASCADE,role TEXT NOT NULL,content TEXT NOT NULL,assetIds TEXT NOT NULL,taskId TEXT,createdAt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,projectId TEXT REFERENCES projects ON DELETE CASCADE,name TEXT NOT NULL,mime TEXT NOT NULL,path TEXT NOT NULL,metadata TEXT NOT NULL,createdAt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,projectId TEXT REFERENCES projects ON DELETE CASCADE,requestId TEXT NOT NULL,state TEXT NOT NULL,step TEXT NOT NULL,message TEXT NOT NULL,params TEXT NOT NULL,checkpoint TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL, UNIQUE(projectId,requestId));
`);
db.exec(`UPDATE assets SET path=projectId || '/assets/' || id WHERE path != projectId || '/assets/' || id;
CREATE TABLE IF NOT EXISTS project_drafts(projectId TEXT REFERENCES projects ON DELETE CASCADE,kind TEXT,revision INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(projectId,kind));`);
let rollbackFiles;
db.exec(`CREATE TABLE IF NOT EXISTS conversations(
  id TEXT PRIMARY KEY, projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
  title TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS conversations_project ON conversations(projectId);
CREATE TABLE IF NOT EXISTS project_flags(projectId TEXT PRIMARY KEY REFERENCES projects ON DELETE CASCADE,
  pinned INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0);`);
if (!db.prepare('PRAGMA table_info(projects)').all().some(c => c.name === 'requirements')) {
  db.exec("ALTER TABLE projects ADD COLUMN requirements TEXT NOT NULL DEFAULT ''");
}
if (!db.prepare('PRAGMA table_info(messages)').all().some(c => c.name === 'conversationId')) {
  db.exec("ALTER TABLE messages ADD COLUMN conversationId TEXT");
}
db.exec(`INSERT INTO conversations(id,projectId,title,createdAt,updatedAt)
 SELECT p.id,p.id,'项目对话',p.createdAt,p.updatedAt FROM projects p
 WHERE NOT EXISTS(SELECT 1 FROM conversations c WHERE c.projectId=p.id);
 UPDATE messages SET conversationId=projectId WHERE conversationId IS NULL;
 CREATE INDEX IF NOT EXISTS messages_conversation ON messages(projectId,conversationId);`);
export function conversationFor(projectId, requested, { allowArchived = false } = {}) {
  const c = requested === undefined || requested === null
    ? db.prepare('SELECT * FROM conversations WHERE projectId=? AND archived=0 ORDER BY updatedAt DESC,rowid DESC LIMIT 1').get(projectId)
    : db.prepare('SELECT * FROM conversations WHERE projectId=? AND id=?').get(projectId, requested);
  if (!c) fail('对话不存在', 404);
  if (c.archived && !allowArchived) fail('请先恢复这段已归档的对话。', 409);
  return c;
}
export function listConversations(k) {
  return db.prepare(`SELECT c.*, (SELECT count(*) FROM messages m WHERE m.projectId=c.projectId AND m.conversationId=c.id) AS messageCount,
    (SELECT substr(content,1,90) FROM messages m WHERE m.conversationId=c.id AND m.role='user' ORDER BY rowid LIMIT 1) AS firstPrompt
    FROM conversations c WHERE c.projectId=? ORDER BY c.archived,c.pinned DESC,c.updatedAt DESC,c.rowid DESC`).all(k);
}
export function tx(fn) {
  if (rollbackFiles) return fn();
  db.exec('BEGIN IMMEDIATE');
  rollbackFiles = [];
  try {
    const val = fn();
    db.exec('COMMIT');
    return val;
  } catch (e) {
    try {
      db.exec('ROLLBACK');
    } finally {
      for (const path of rollbackFiles) rmSync(path, { force: true });
    }
    throw e;
  } finally {
    rollbackFiles = null;
  }
}
export const id = () => randomUUID(),
  now = () => new Date().toISOString();
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
export function single(table, key) {
  if (!['projects', 'tasks', 'assets'].includes(table)) throw Error('table');
  const row = db.prepare('SELECT * FROM ' + table + ' WHERE id=?').get(key);
  if (row && table === 'assets')
    row.path = join(dataDir, 'projects', row.projectId, 'assets', row.id);
  return row;
}
export function projectDir(key) {
  if (!/^[a-f0-9-]{36}$/.test(key) || !single('projects', key))
    fail('项目不存在', 404);
  return join(dataDir, 'projects', key);
}
export const defaults = {
  chat: { baseUrl: '', model: '', apiKey: '' },
  coding: { baseUrl: '', model: '', apiKey: '', inherit: true, serverUrl: '' },
  image: {
    baseUrl: 'https://image.fushengyunsuan.cn/v1',
    model: 'gpt-image-2.6',
    apiKey: '',
  },
  comfy: { baseUrl: '', proxyUrl: 'http://127.0.0.1:7897' },
  plugins: [],
  skills: [
    {
      id: 'cover-site',
      name: '做一个带封面的网页',
      description: '生成封面，再用项目素材制作可以预览的网站。',
      source:
        '先生成或编辑项目封面，并保存图片；再把封面及用户上传的照片交给编码助手，生成网页。',
    },
  ],
};
let cachedKey;
function encryptionKey() {
  if (cachedKey) return cachedKey;
  const keyFile = join(dataDir, 'studio.key');
  let raw;
  if (process.platform === 'win32') {
    const pathEnv = { ...process.env, MOSHU_KEYFILE: keyFile };
    const cmd =
      "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $path=$env:MOSHU_KEYFILE; $scope=[System.Security.Cryptography.DataProtectionScope]::CurrentUser; if(-not [IO.File]::Exists($path)){$key=New-Object byte[] 32; $rng=[Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($key); [IO.File]::WriteAllBytes($path,[Security.Cryptography.ProtectedData]::Protect($key,$null,$scope))}; [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,$scope))";
    const res = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', cmd],
      { env: pathEnv, encoding: 'utf8', windowsHide: true },
    );
    if (res.status !== 0) throw Error('无法读取 Windows 用户密钥库');
    raw = Buffer.from(res.stdout.trim(), 'base64');
  } else {
    if (!existsSync(keyFile))
      writeFileSync(keyFile, randomBytes(32), { mode: 0o600, flag: 'wx' });
    raw = readFileSync(keyFile);
  }
  if (raw.length !== 32) throw Error('密钥库异常');
  return (cachedKey = raw);
}
function secret(value, mode) {
  if (!value) return '';
  if (mode === 'read') {
    const all = Buffer.from(value, 'base64'),
      d = createDecipheriv('aes-256-gcm', encryptionKey(), all.subarray(0, 12));
    d.setAuthTag(all.subarray(12, 28));
    return Buffer.concat([d.update(all.subarray(28)), d.final()]).toString();
  }
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', encryptionKey(), iv),
    cipher = Buffer.concat([c.update(value, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), cipher]).toString('base64');
}
// Reuse the same user-bound vault for provider revisions and private task snapshots.
export const sealSecret = value => secret(String(value || ''), 'write');
export const openSecret = value => secret(String(value || ''), 'read');
export function settings() {
  const row = db.prepare('SELECT document FROM settings WHERE id=1').get();
  if (!row) return structuredClone(defaults);
  const s = JSON.parse(row.document);
  for (const n of ['chat', 'image', 'coding'])
    s[n].apiKey = secret(s[n].apiKey, 'read');
  for (const plugin of s.plugins || []) if(plugin.sealedAuth) { plugin.apiKey=openSecret(plugin.sealedAuth);delete plugin.sealedAuth; }
  return s;
}
export function saveSettings(s) {
  const stored = structuredClone(s);
  for (const n of ['chat', 'image', 'coding'])
    stored[n].apiKey = secret(s[n].apiKey, 'write');
  for (const plugin of stored.plugins || []) if(plugin.apiKey) { plugin.sealedAuth=sealSecret(plugin.apiKey);delete plugin.apiKey; }
  db.prepare('INSERT OR REPLACE INTO settings VALUES(1,?)').run(
    JSON.stringify(stored),
  );
}
export function publicSettings() {
  const s = settings();
  for (const n of ['chat', 'image', 'coding']) {
    s[n].hasKey = !!s[n].apiKey;
    delete s[n].apiKey;
  }
  s.plugins=s.plugins.map(({apiKey,headers,env,sealedAuth,...plugin})=>({...plugin,hasKey:!!apiKey}));
  return s;
}
export function listProjects(scope = null) {
  const speech=db.prepare("SELECT name FROM sqlite_master WHERE name='speech_tasks'").get();
  const speechSummary=speech?"(SELECT substr(json_extract(params,'$.text'),1,130) FROM speech_tasks WHERE projectId=p.id ORDER BY createdAt DESC LIMIT 1)":'NULL';
  const cols = new Set(db.prepare('PRAGMA table_info(projects)').all().map(c => c.name));
  const extraSelect = [
    cols.has('ownerUserId') ? 'p.ownerUserId' : 'NULL AS ownerUserId',
    cols.has('workspaceId') ? 'p.workspaceId' : 'NULL AS workspaceId',
    cols.has('category') ? 'p.category' : "'' AS category",
    cols.has('tagsJson') ? 'p.tagsJson' : "'[]' AS tagsJson",
    cols.has('description') ? 'p.description' : "'' AS description",
    cols.has('coverAssetId') ? 'p.coverAssetId' : 'NULL AS coverAssetId',
  ].join(',');
  const whereClause = scope?.sql ? ' WHERE ' + scope.sql : '';
  const whereParams = Array.isArray(scope?.params) ? scope.params : [];
  return db
    .prepare(
      `SELECT p.id,p.title,p.createdAt,p.updatedAt,${extraSelect},coalesce(f.pinned,0) AS pinned,coalesce(f.archived,0) AS archived,
      coalesce((SELECT substr(content,1,130) FROM messages WHERE projectId=p.id AND role='user' ORDER BY rowid DESC LIMIT 1),${speechSummary},(SELECT name FROM assets WHERE projectId=p.id ORDER BY rowid DESC LIMIT 1)) AS latestMessage,
      (SELECT count(*) FROM assets WHERE projectId=p.id) AS assetCount,
      (SELECT count(*) FROM tasks WHERE projectId=p.id) + ${speech?"(SELECT count(*) FROM speech_tasks WHERE projectId=p.id)":'0'} AS taskCount,
      coalesce(${cols.has('coverAssetId') ? 'p.coverAssetId' : 'NULL'},(SELECT id FROM assets WHERE projectId=p.id AND mime IN ('image/png','image/jpeg','image/webp','image/gif') ORDER BY rowid DESC LIMIT 1)) AS thumbnail
      FROM projects p LEFT JOIN project_flags f ON f.projectId=p.id${whereClause} ORDER BY archived,pinned DESC,p.updatedAt DESC,p.rowid DESC`,
    )
    .all(...whereParams)
    .map(row => ({
      ...row,
      tags: (() => { try { return JSON.parse(row.tagsJson || '[]'); } catch { return []; } })(),
    }));
}
db.exec('CREATE TABLE IF NOT EXISTS project_create_requests(requestId TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE)');
export function newProject(title,requestId,meta = {}) {
  if(requestId!==undefined&&!(typeof requestId==='string'&&/^[a-f0-9-]{36}$/.test(requestId)))fail('创建项目的请求标识无效');
  let k;
  tx(()=>{
    const previous=requestId&&db.prepare('SELECT projectId FROM project_create_requests WHERE requestId=?').get(requestId);
    if(previous){
      const prior = single('projects', previous.projectId);
      if ((prior.ownerUserId || null) !== (meta.ownerUserId || null) || (prior.workspaceId || null) !== (meta.workspaceId || null))
        fail('创建项目标识已用于其他工作区',409);
      k=previous.projectId;
      return;
    }
    k=id();const t=now();
    db.prepare('INSERT INTO projects(id,title,createdAt,updatedAt,preview) VALUES(?,?,?,?,NULL)').run(k,String(title||'新项目').slice(0,100),t,t);
    const cols = new Set(db.prepare('PRAGMA table_info(projects)').all().map(c => c.name));
    if (cols.has('ownerUserId')) {
      db.prepare('UPDATE projects SET ownerUserId=?, workspaceId=?, category=?, tagsJson=?, description=? WHERE id=?').run(
        meta.ownerUserId || null,
        meta.workspaceId || null,
        String(meta.category || '').trim().slice(0, 40),
        JSON.stringify(Array.isArray(meta.tags) ? meta.tags.slice(0, 12) : []),
        String(meta.description || '').trim().slice(0, 500),
        k,
      );
    }
    db.prepare('INSERT INTO conversations(id,projectId,title,createdAt,updatedAt) VALUES(?,?,?,?,?)').run(k,k,'项目对话',t,t);
    if(requestId)db.prepare('INSERT INTO project_create_requests VALUES(?,?)').run(requestId,k);
  });
  return project(k);
}

export function touch(k) {
  db.prepare('UPDATE projects SET updatedAt=? WHERE id=?').run(now(), k);
}
export function message(k, role, content, assets = [], taskId = null) {
  const task = taskId && single('tasks', taskId);
  if (task && task.projectId !== k) fail('任务不属于这个项目',404);
  const conversation = task ? storedTaskConversation(task, {allowArchived:true}) : conversationFor(k);
  const at = now();
  db.prepare('INSERT INTO messages(id,projectId,role,content,assetIds,taskId,createdAt,conversationId) VALUES(?,?,?,?,?,?,?,?)').run(
    id(),
    k,
    role,
    content,
    JSON.stringify(assets),
    taskId,
    at,
    conversation.id,
  );
  db.prepare('UPDATE conversations SET updatedAt=? WHERE id=?').run(at, conversation.id);
  touch(k);
}
export function storedTaskConversation(task, options) {
  const k = task.projectId;
  const params = JSON.parse(task.params);
  const requested = params.conversationId ?? k;
  const owner = db.prepare('SELECT projectId FROM conversations WHERE id=?').get(requested);
  // A copied legacy task can carry its source project's conversation ID in its
  // saved request. Rebind the stored copy only; new requests still check ownership.
  if (!owner || owner.projectId === k) return conversationFor(k, requested, options);
  const existing = db.prepare('SELECT conversationId FROM messages WHERE projectId=? AND taskId=? ORDER BY rowid LIMIT 1').get(k,task.id);
  const ownDefault = db.prepare('SELECT id FROM conversations WHERE projectId=? AND id=?').get(k,k);
  const conversation = conversationFor(k, existing?.conversationId ?? ownDefault?.id, options);
  params.conversationId = conversation.id;
  task.params = JSON.stringify(params);
  db.prepare('UPDATE tasks SET params=? WHERE projectId=? AND id=?').run(task.params,k,task.id);
  return conversation;
}
export function publicAsset(a) {
  const { path, metadata, ...rest } = a;
  return {
    ...rest,
    metadata: JSON.parse(metadata),
    url: '/api/projects/' + a.projectId + '/assets/' + a.id,
  };
}
let storageQuotaGuard = null;
export function registerStorageQuotaGuard(fn) {
  storageQuotaGuard = typeof fn === 'function' ? fn : null;
}
export function addAsset(input) {
  return tx(() => registerAsset(input));
}
function registerAsset({
  projectId,
  buffer,
  mime,
  name,
  metadata = {},
  prompt,
  engine,
}) {
  if (storageQuotaGuard) {
    const projRow = single('projects', projectId);
    if (projRow?.ownerUserId) {
      storageQuotaGuard(projRow.ownerUserId, buffer?.length || 0);
    }
  }
  const folder = join(projectDir(projectId), 'assets');
  mkdirSync(folder, { recursive: true });
  const k = id(),
    p = join(folder, k);
  const fd = openSync(p, 'wx');
  rollbackFiles.push(p);
  try {
    writeFileSync(fd, buffer);
  } finally {
    closeSync(fd);
  }
  db.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?,?)').run(
    k,
    projectId,
    String(name || '作品')
      .split(/[\\/]/)
      .at(-1)
      .slice(0, 170),
    mime || 'application/octet-stream',
    projectId + '/assets/' + k,
    JSON.stringify({
      ...metadata,
      ...(prompt ? { prompt } : {}),
      ...(engine ? { engine } : {}),
    }),
    now(),
  );
  touch(projectId);
  return publicAsset(single('assets', k));
}
export function assetsFor(k, ids) {
  return ids.map((a) => {
    const v = single('assets', a);
    if (!v || v.projectId !== k) fail('项目中找不到这份素材', 404);
    return v;
  });
}
export function publicTask(task) {
  const { params, checkpoint, ...t } = task;
  const cp = JSON.parse(checkpoint);
  const input = JSON.parse(params);
  return {
    ...t,
    requestedMode: input.mode,
    ...(input.options?.sourceStudio ? { sourceStudio: input.options.sourceStudio } : {}),
    actionKinds: (cp.plan?.steps || []).filter(kind=>['image','comfy','code','speech'].includes(kind)),
    ...(cp.speechTask ? {speechTask:cp.speechTask} : {}),
    ...(cp.chatWorkflow ? {workflow:{id:cp.chatWorkflow.id,name:cp.chatWorkflow.name,revision:cp.chatWorkflow.revision}} : {}),
    ...(cp.engine ? { engine: cp.engine } : {}),
    ...(cp.codingUsage ? { codingUsage: cp.codingUsage } : {}),
    ...(input.providerSnapshot ? { modelSelection: input.providerSnapshot } : {}),
    conversationId: input.conversationId ?? t.projectId,
    ...(input.mode === 'image' && input.options?.imageEditor === true
      ? { imageBatch: { quantity: Number(input.options.quantity || 1) } }
      : {}),
    ...(Array.isArray(cp.changedFiles)
      ? { changedFiles: cp.changedFiles }
      : {}),
    steps: Array.isArray(cp.steps) ? cp.steps : [],
    partial: cp.partial || '',
    ...(cp.context ? {context:{history:{...cp.context.history,messages:undefined},sources:cp.context.sources}} : {}),
    ...(cp.diagnostics ? { diagnostics: cp.diagnostics } : {}),
    ...(cp.modelObservation ? { modelObservation: cp.modelObservation } : {}),
    progress: cp.progress || null,
    stopping: !!cp.stopping,
    hasPlugins: !!input.pluginIds?.length,
    assetIds: cp.assetIds || [],
    ...((cp.hasSource || cp.preview) && !cp.versionId
      ? { legacyVersion: true }
      : {}),
    ...(cp.imagePending ? { imagePending: true } : {}),
    ...(cp.versionId ? { versionId: cp.versionId } : {}),
    ...(input.mode === 'image' || input.mode === 'comfy' || cp.plan?.steps?.includes('image') || cp.chatWorkflow
      ? {
          imageRequest: {
            prompt: input.content,
            references: input.assetIds || [],
            width: input.options?.width,
            height: input.options?.height,
            quantity: input.options?.quantity || 1,
            workflowName: cp.chatWorkflow?.name || input.options?.workflowName || '',
            workflowId: cp.chatWorkflow?.id || input.options?.workflowId || '',
            editor: input.options?.editor || null,
            hasWorkflow: !!cp.chatWorkflow || (
              input.mode === 'comfy' &&
              !!input.options?.workflow &&
              typeof input.options.workflow === 'object' &&
              !Array.isArray(input.options.workflow)),
          },
        }
      : {}),
    ...(cp.versionId
      ? {
          downloadUrl:
            '/api/projects/' +
            t.projectId +
            '/versions/' +
            cp.versionId +
            '/download',
        }
      : {}),
    ...(cp.preview && cp.versionId
      ? {
          previewUrl:
            '/api/projects/' +
            t.projectId +
            '/versions/' +
            cp.versionId +
            '/preview/',
        }
      : {}),
  };
}
export function codeDraft(k) {
  try {
    const info = JSON.parse(
      readFileSync(join(projectDir(k), 'code-draft.json'), 'utf8'),
    );
    return {
      updatedAt: info.updatedAt || '',
      entry: typeof info.entry === 'string' ? info.entry : '',
      taskId: info.taskId || '',
      files: Array.isArray(info.files) ? info.files : [],
    };
  } catch {
    return null;
  }
}
export function project(k, options = {}) {
  const p = single('projects', k);
  if (!p) fail('项目不存在', 404);
  const draft = codeDraft(k);
  const messageLimit=Number.isSafeInteger(options.messageLimit)?Math.max(1,Math.min(10000,options.messageLimit)):null;
  const conversations = listConversations(k);
  const selectedConversation = conversations.find(c=>!c.archived && c.id===options.conversationId)?.id
    || conversations.find(c=>!c.archived && c.id===k)?.id || conversations.find(c=>!c.archived)?.id || k;
  const scope = options.messageScope === 'code' ? 'code' : 'chat';
  const filter = !messageLimit ? '' : scope === 'code'
    ? " AND taskId IN (SELECT id FROM tasks WHERE projectId=? AND (json_extract(params,'$.mode')='code' OR step='code' OR json_extract(checkpoint,'$.versionId') IS NOT NULL OR json_extract(checkpoint,'$.hasSource')=1))"
    : ' AND conversationId=?';
  const values = [k,...(messageLimit?[scope==='code'?k:selectedConversation]:[])];
  const messages = db
    .prepare(messageLimit?'SELECT * FROM (SELECT rowid AS position,* FROM messages WHERE projectId=?'+filter+' ORDER BY rowid DESC LIMIT ?) ORDER BY position':'SELECT * FROM messages WHERE projectId=? ORDER BY rowid')
    .all(...values,...(messageLimit?[messageLimit]:[]))
    .map((m) => ({ ...m, assetIds: JSON.parse(m.assetIds) }));
  return {
    ...p,
    ...(messageLimit?{messageCount:db.prepare('SELECT count(*) AS n FROM messages WHERE projectId=?'+filter).get(...values).n,messageScope:scope,messageConversationId:selectedConversation}:{}),
    ...(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='model_preferences'").get() ? {
      modelSelection: JSON.parse(db.prepare('SELECT document FROM model_preferences WHERE owner=?').get('project:'+k)?.document || '{}'),
    } : {}),
    ...(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='speech_tasks'").get() ? {
      speechTasks: db.prepare('SELECT id,projectId,state,phase,message,assetId,createdAt,updatedAt FROM speech_tasks WHERE projectId=? ORDER BY createdAt DESC LIMIT 200').all(k),
    } : {}),
    conversations,
    codeDraft: draft,
    ...(draft?.entry
      ? { draftPreviewUrl: '/api/projects/' + k + '/draft-preview/' }
      : {}),
    messages,
    assets: db
      .prepare('SELECT * FROM assets WHERE projectId=? ORDER BY rowid')
      .all(k)
      .map(publicAsset),
    tasks: db
      .prepare('SELECT * FROM tasks WHERE projectId=? ORDER BY rowid')
      .all(k)
      .map(publicTask),
    ...(p.preview
      ? {
          previewUrl: '/api/projects/' + k + '/preview/',
          downloadUrl: '/api/projects/' + k + '/download',
        }
      : {}),
  };
}
function dirTotalBytes(folder) {
  if (!existsSync(folder)) return 0;
  let total = 0;
  const stack = [folder];
  while (stack.length) {
    const cur = stack.pop();
    try {
      for (const entry of readdirSync(cur, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) continue;
        const full = join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile()) total += lstatSync(full).size;
      }
    } catch {}
  }
  return total;
}
export function duplicateProject(
  sourceProjectId,
  targetUser,
  { titleSuffix = ' (副本)', workspaceId = null } = {},
) {
  const orig = single('projects', sourceProjectId);
  if (!orig) fail('原项目不存在', 404);
  if (!targetUser?.id) fail('请先登录果冻AI 账号', 401);

  const srcProjectDir = join(dataDir, 'projects', sourceProjectId);
  const incomingBytes =
    dirTotalBytes(join(srcProjectDir, 'assets')) +
    dirTotalBytes(join(srcProjectDir, 'source'));
  if (storageQuotaGuard) {
    storageQuotaGuard(targetUser.id, incomingBytes);
  }

  const newId = id();
  const ts = now();
  const baseTitle = String(orig.title || '新项目').trim();
  const nextTitle = (baseTitle + titleSuffix).slice(0, 100);
  const dstProjectDir = join(dataDir, 'projects', newId);
  const dstAssetsDir = join(dstProjectDir, 'assets');
  const assetIdMap = new Map();
  const convIdMap = new Map();

  try {
    tx(() => {
      db.prepare(
        'INSERT INTO projects(id,title,createdAt,updatedAt,preview,requirements) VALUES(?,?,?,?,?,?)',
      ).run(newId, nextTitle, ts, ts, orig.preview || null, orig.requirements || '');

      const projCols = new Set(db.prepare('PRAGMA table_info(projects)').all().map((c) => c.name));
      if (projCols.has('ownerUserId')) {
        db.prepare(
          'UPDATE projects SET ownerUserId=?, workspaceId=?, category=?, tagsJson=?, description=? WHERE id=?',
        ).run(
          targetUser.id,
          workspaceId || null,
          String(orig.category || '').trim().slice(0, 40),
          orig.tagsJson || '[]',
          String(orig.description || '').trim().slice(0, 500),
          newId,
        );
      }

      // Copy conversations
      const origConvs = db
        .prepare('SELECT * FROM conversations WHERE projectId=? ORDER BY rowid ASC')
        .all(sourceProjectId);
      if (origConvs.length) {
        for (const c of origConvs) {
          const nextConvId = c.id === sourceProjectId ? newId : id();
          convIdMap.set(c.id, nextConvId);
          db.prepare(
            'INSERT INTO conversations(id,projectId,title,pinned,archived,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?)',
          ).run(nextConvId, newId, c.title, c.pinned ? 1 : 0, c.archived ? 1 : 0, ts, ts);
        }
      } else {
        convIdMap.set(sourceProjectId, newId);
        db.prepare(
          'INSERT INTO conversations(id,projectId,title,createdAt,updatedAt) VALUES(?,?,?,?,?)',
        ).run(newId, newId, '项目对话', ts, ts);
      }

      // Copy assets (DB + files)
      const origAssets = db
        .prepare('SELECT * FROM assets WHERE projectId=? ORDER BY rowid ASC')
        .all(sourceProjectId);
      if (origAssets.length) {
        mkdirSync(dstAssetsDir, { recursive: true });
        for (const a of origAssets) {
          const srcFile = join(srcProjectDir, 'assets', a.id);
          if (!existsSync(srcFile)) continue;
          const nextAssetId = id();
          const dstFile = join(dstAssetsDir, nextAssetId);
          cpSync(srcFile, dstFile);
          rollbackFiles.push(dstFile);
          assetIdMap.set(a.id, nextAssetId);
          db.prepare(
            'INSERT INTO assets(id,projectId,name,mime,path,metadata,createdAt) VALUES(?,?,?,?,?,?,?)',
          ).run(
            nextAssetId,
            newId,
            a.name,
            a.mime,
            `${newId}/assets/${nextAssetId}`,
            a.metadata || '{}',
            ts,
          );
        }
      }

      if (projCols.has('coverAssetId') && orig.coverAssetId && assetIdMap.has(orig.coverAssetId)) {
        db.prepare('UPDATE projects SET coverAssetId=? WHERE id=?').run(
          assetIdMap.get(orig.coverAssetId),
          newId,
        );
      }

      // Copy messages with remapped conversationId and assetIds
      const origMessages = db
        .prepare('SELECT * FROM messages WHERE projectId=? ORDER BY rowid ASC')
        .all(sourceProjectId);
      for (const m of origMessages) {
        const mappedConv = convIdMap.get(m.conversationId) || newId;
        let mappedAssets = [];
        try {
          mappedAssets = JSON.parse(m.assetIds || '[]')
            .map((aid) => assetIdMap.get(aid))
            .filter(Boolean);
        } catch {}
        db.prepare(
          'INSERT INTO messages(id,projectId,role,content,assetIds,taskId,createdAt,conversationId) VALUES(?,?,?,?,?,?,?,?)',
        ).run(id(), newId, m.role, m.content, JSON.stringify(mappedAssets), null, m.createdAt || ts, mappedConv);
      }

      // Copy project_drafts
      const drafts = db
        .prepare('SELECT kind, revision, data FROM project_drafts WHERE projectId=?')
        .all(sourceProjectId);
      for (const d of drafts) {
        db.prepare('INSERT INTO project_drafts(projectId,kind,revision,data) VALUES(?,?,?,?)').run(
          newId,
          d.kind,
          1,
          d.data,
        );
      }

      // Copy project_canvas snapshot if table exists
      const hasCanvas = db
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='project_canvas'")
        .get();
      if (hasCanvas) {
        const canvasRow = db
          .prepare('SELECT nodesJson, edgesJson, viewportJson FROM project_canvas WHERE projectId=?')
          .get(sourceProjectId);
        if (canvasRow) {
          let nodes = [];
          try {
            nodes = JSON.parse(canvasRow.nodesJson || '[]').map((n) => {
              const copy = { ...n };
              if (copy.assetId && assetIdMap.has(copy.assetId)) {
                const mapped = assetIdMap.get(copy.assetId);
                copy.assetId = mapped;
                copy.imageUrl = `/api/projects/${newId}/assets/${mapped}`;
              } else if (typeof copy.imageUrl === 'string') {
                copy.imageUrl = copy.imageUrl.replace(
                  new RegExp(`/api/projects/${sourceProjectId}/assets/([a-f0-9-]{36})`, 'gi'),
                  (_, oldId) =>
                    assetIdMap.has(oldId)
                      ? `/api/projects/${newId}/assets/${assetIdMap.get(oldId)}`
                      : `/api/projects/${newId}/assets/${oldId}`,
                );
              }
              return copy;
            });
          } catch {}
          db.prepare(
            'INSERT INTO project_canvas(projectId,nodesJson,edgesJson,viewportJson,revision,updatedAt) VALUES(?,?,?,?,1,?)',
          ).run(newId, JSON.stringify(nodes), canvasRow.edgesJson || '[]', canvasRow.viewportJson || '{"x":0,"y":0,"zoom":1}', ts);
        }
      }

      // Copy speech_drafts if table exists (strip stale taskId pointers)
      const hasSpeechDrafts = db
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='speech_drafts'")
        .get();
      if (hasSpeechDrafts) {
        const sdRow = db
          .prepare('SELECT document FROM speech_drafts WHERE projectId=?')
          .get(sourceProjectId);
        if (sdRow) {
          let doc = { paragraphs: [], modelSelection: null };
          try {
            const parsed = JSON.parse(sdRow.document || '{}');
            doc = {
              ...parsed,
              paragraphs: Array.isArray(parsed.paragraphs)
                ? parsed.paragraphs.map(({ taskId, ...rest }) => rest)
                : [],
            };
          } catch {}
          db.prepare(
            'INSERT INTO speech_drafts(projectId,document,revision,updatedAt) VALUES(?,?,1,?)',
          ).run(newId, JSON.stringify(doc), ts);
        }
      }
    });

    // Copy source files outside SQLite transaction (clean up on failure)
    const srcSourceDir = join(srcProjectDir, 'source');
    if (existsSync(srcSourceDir)) {
      cpSync(srcSourceDir, join(dstProjectDir, 'source'), {
        recursive: true,
        filter: (src) => !lstatSync(src).isSymbolicLink(),
      });
    }
  } catch (err) {
    try {
      rmSync(dstProjectDir, { recursive: true, force: true });
    } catch {}
    try {
      db.prepare('DELETE FROM projects WHERE id=?').run(newId);
    } catch {}
    throw err;
  }

  return project(newId);
}
