import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { db, dataDir, fail, projectDir, single, publicTask, addAsset, tx, now } from './store.mjs';
import { publicSpeechTask } from './speech.mjs';
import { publicWorkflowAssistantTask } from './workflow-assistant-jobs.mjs';
import { schedulerState } from './resource-queue.mjs';
import { notifyProject } from './task-events.mjs';
import { body, json } from './http.mjs';
import {
  assertAssetAccess,
  assertProjectAccess,
  isAdmin,
  projectScopeClause,
} from './security/tenant.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS resource_copies(
  projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, requestId TEXT NOT NULL,
  sourceAssetId TEXT NOT NULL, assetId TEXT NOT NULL REFERENCES assets ON DELETE CASCADE,
  createdAt TEXT NOT NULL, PRIMARY KEY(projectId,requestId));
CREATE INDEX IF NOT EXISTS assets_workspace_history ON assets(createdAt DESC,id DESC);
CREATE INDEX IF NOT EXISTS tasks_workspace_history ON tasks(createdAt DESC,id DESC);`);
// Keep task filtering consistent with the speech workspace, including files
// removed outside the app. This is intentionally evaluated on each query.
db.function('moshu_workspace_file_exists', (projectId, assetId) => Number(
  typeof projectId === 'string' && typeof assetId === 'string' && existsSync(join(dataDir, 'projects', projectId, 'assets', assetId)),
));

const taskKinds = ['auto', 'chat', 'code', 'image', 'comfy', 'speech', 'workflow-assistant'];
const resourceKinds = ['image', 'audio', 'video', 'document', 'workflow'];
const terminal = new Set(['done', 'failed', 'stopped', 'interrupted', 'uncertain', 'missing']);
const tableExists = name => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
function paging(query, kinds, key) {
  const limit = Number(query.get('limit') || 40), kind = query.get(key) || '', projectId = query.get('projectId') || '', q = (query.get('q') || '').trim();
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) fail('分页数量应为 1 至 100');
  if (kind && !kinds.includes(kind)) fail('筛选类型无效');
  if (projectId) projectDir(projectId);
  if (q.length > 200) fail('搜索内容过长');
  let before;
  if (query.get('cursor')) {
    try { before = JSON.parse(Buffer.from(query.get('cursor'), 'base64url').toString()); } catch { fail('分页位置无效'); }
    if (!Array.isArray(before) || before.length !== 3 || before.some(item => typeof item !== 'string') || !kinds.includes(before[1]) || before[0].length > 40 || before[2].length > 160) fail('分页位置无效');
  }
  return { limit, kind, projectId, q, before };
}
function pageRows(sql, clauses, params, { before, limit }) {
  if (before) {
    clauses.push('(createdAt<? OR (createdAt=? AND kind<?) OR (createdAt=? AND kind=? AND id<?))');
    params.push(before[0], before[0], before[1], before[0], before[1], before[2]);
  }
  const rows = db.prepare('SELECT * FROM (' + sql + ') WHERE ' + (clauses.join(' AND ') || '1') + ' ORDER BY createdAt DESC,kind DESC,id DESC LIMIT ?').all(...params, limit + 1);
  const hasMore = rows.length > limit; rows.length = Math.min(limit, rows.length);
  const last = rows.at(-1);
  return { rows, nextCursor: hasMore ? Buffer.from(JSON.stringify([last.createdAt, last.kind, last.id])).toString('base64url') : null };
}
// Evaluate only recorded outputs. Historical text-only completions have no asset requirement.
const missingOutputsQuery = `SELECT output.value FROM json_each(t.checkpoint, '$.assetIds') AS output
  LEFT JOIN assets a ON a.id=output.value AND a.projectId=t.projectId
  WHERE output.type='text' AND (a.id IS NULL OR moshu_workspace_file_exists(a.projectId,a.id)=0)`;
const readMissingOutputs = db.prepare(`SELECT (SELECT json_group_array(value) FROM (${missingOutputsQuery})) AS ids
  FROM tasks t WHERE t.id=?`);

function taskItem(row, detail = false) {
  const table = row.kind === 'speech' ? 'speech_tasks' : row.kind === 'workflow-assistant' ? 'workflow_assistant_tasks' : 'tasks';
  const stored = db.prepare('SELECT * FROM ' + table + ' WHERE id=?').get(row.id);
  const task = row.kind === 'speech' ? publicSpeechTask(stored) : row.kind === 'workflow-assistant' ? publicWorkflowAssistantTask(stored) : publicTask(stored);
  if (table === 'tasks' && task.state === 'done' && task.assetIds?.length) {
    const missing = JSON.parse(readMissingOutputs.get(task.id).ids);
    if (missing.length) {
      task.state = 'missing';
      task.message = `生成任务已完成，${missing.length} 份结果素材已移除或无法读取`;
      task.missingAssetIds = missing;
    }
  }
  const base = '/api/projects/' + task.projectId + '/', route = base + (row.kind === 'speech' ? 'speech/' : row.kind === 'workflow-assistant' ? 'workflow-assistant/tasks/' : 'tasks/') + task.id;
  const active = ['queued', 'running'].includes(task.state);
  const modelSelection = row.kind === 'speech' ? { speech: task.model } : Object.fromEntries(Object.entries(task.modelSelection || {}).filter(([key]) => ['chat', 'coding', 'image', 'speech'].includes(key)));
  const item = { id: task.id, kind: row.kind, projectId: task.projectId, projectTitle: row.projectTitle,
    sourceStudio: task.sourceStudio || ({speech:'speech',image:'image',code:'code',comfy:'workflow','workflow-assistant':'workflow'}[row.kind]) || 'chat',
    requestId: task.requestId, state: task.state, phase: task.phase || task.step, message: task.message,
    createdAt: task.createdAt, updatedAt: task.updatedAt, assetIds: task.assetIds || (task.assetId ? [task.assetId] : []),
    stopping: task.stopping || task.phase === 'stopping', progress: task.progress || null, modelSelection,
    conversationId: task.conversationId || null, title: row.title || task.message,
    ...(row.kind === 'speech' ? { assetAvailable: task.assetAvailable } : {}),
    ...(task.missingAssetIds ? { missingAssetIds: task.missingAssetIds } : {}),
    actions: { detail: '/api/tasks/' + row.kind + '/' + task.id, ...(active ? { stop: route + '/stop' } : {}),
      ...(['failed', 'stopped'].includes(task.state) && row.kind !== 'workflow-assistant' ? { retry: route + '/retry' } : {}),
      ...(task.state === 'uncertain' ? { review:'/api/tasks/'+row.kind+'/'+task.id } : {}),
      ...(row.kind === 'workflow-assistant' ? { events: route + '/events' } : {}) } };
  return detail ? { ...item, task } : item;
}
function taskSources(resolveAvailability = false) {
  const state = resolveAvailability
    ? `CASE WHEN t.state='done' AND EXISTS (${missingOutputsQuery}) THEN 'missing' ELSE t.state END`
    : 't.state';
  const selections = [`SELECT t.id,t.projectId,p.title AS projectTitle,t.createdAt,t.updatedAt,${state} AS state,
    coalesce(json_extract(t.params,'$.mode'),'chat') AS kind,
    substr(coalesce(json_extract(t.params,'$.content'),t.message),1,160) AS title,t.message
    FROM tasks t JOIN projects p ON p.id=t.projectId`];
  if (tableExists('speech_tasks')) selections.push(`SELECT t.id,t.projectId,p.title,t.createdAt,t.updatedAt,
    ${resolveAvailability ? "CASE WHEN t.state='done' AND (a.id IS NULL OR moshu_workspace_file_exists(a.projectId,a.id)=0) THEN 'missing' ELSE t.state END" : 't.state'},
    'speech',substr(json_extract(t.params,'$.text'),1,160),t.message
    FROM speech_tasks t JOIN projects p ON p.id=t.projectId ${resolveAvailability ? 'LEFT JOIN assets a ON a.id=t.assetId AND a.projectId=t.projectId' : ''}`);
  if (tableExists('workflow_assistant_tasks')) selections.push(`SELECT t.id,t.projectId,p.title,t.createdAt,t.updatedAt,t.state,'workflow-assistant',substr(json_extract(t.params,'$.request'),1,160),t.message FROM workflow_assistant_tasks t JOIN projects p ON p.id=t.projectId`);
  return selections.join(' UNION ALL ');
}
export function pageWorkspaceTasks(query = new URLSearchParams(), user = null) {
  const options = paging(query, taskKinds, 'kind'), clauses = [], params = [], state = query.get('state') || '';
  if (user) {
    if (options.projectId) assertProjectAccess(user, options.projectId);
    const scope = projectScopeClause(user, { alias: 'p' });
    clauses.push(`projectId IN (SELECT p.id FROM projects p WHERE ${scope.sql})`);
    params.push(...scope.params);
  }
  if (options.projectId) { clauses.push('projectId=?'); params.push(options.projectId); }
  if (options.kind) { clauses.push('kind=?'); params.push(options.kind); }
  if (state === 'active') clauses.push("state IN ('queued','running')");
  else if (state === 'abnormal') clauses.push("state IN ('failed','stopped','interrupted','uncertain','missing')");
  else if (state) {
    if (!terminal.has(state) && !['queued', 'running'].includes(state)) fail('任务状态无效');
    clauses.push('state=?'); params.push(state);
  }
  if (options.q) { clauses.push("instr(lower(projectTitle||' '||title||' '||message),lower(?))>0"); params.push(options.q); }
  const { rows, nextCursor } = pageRows(taskSources(state === 'done' || state === 'missing' || state === 'abnormal'), clauses, params, options);
  return { tasks: rows.map(row => taskItem(row)), nextCursor, scheduler: schedulerState() };
}
export function workspaceTask(kind, taskId, user = null) {
  if (!taskKinds.includes(kind)) fail('任务类型不存在', 404);
  const row = db.prepare('SELECT * FROM (' + taskSources() + ') WHERE kind=? AND id=?').get(kind, taskId);
  if (!row) fail('任务不存在', 404);
  if (user) assertProjectAccess(user, row.projectId);
  return taskItem(row, true);
}
function safeMetadata(raw) {
  const input = typeof raw === 'string' ? JSON.parse(raw) : raw || {}, result = {};
  // The global catalogue never forwards arbitrary upstream/private metadata.
  for (const key of ['width', 'height', 'duration', 'engine', 'sourceAssetId', 'sourceProjectId', 'copiedAt']) {
    const value = input[key]; if (typeof value === 'number' || typeof value === 'string' && value.length < 200) result[key] = value;
  }
  return result;
}
function resourceSource(asset) {
  const metadata = JSON.parse(asset.metadata || '{}') || {};
  if (metadata.sourceAssetId) return {kind:'copy'};
  if (metadata.speechTaskId) {
    const row = db.prepare('SELECT id FROM speech_tasks WHERE id=? AND projectId=? AND assetId=?').get(metadata.speechTaskId,asset.projectId,asset.id);
    if (row) return {kind:'task',studio:'speech',taskId:row.id};
  }
  if (metadata.source?.taskId) {
    const task = db.prepare('SELECT params FROM tasks WHERE id=? AND projectId=?').get(metadata.source.taskId,asset.projectId);
    if (task) {
      const params = JSON.parse(task.params);
      const studio = params.options?.sourceStudio || ({comfy:'workflow',image:'image',code:'code'}[params.mode]) || 'chat';
      return {kind:'task',studio,taskId:metadata.source.taskId,conversationId:params.conversationId || null};
    }
  }
  return {kind:metadata.kind === 'upload' ? 'upload' : metadata.kind === 'speech-mixdown' ? 'mixdown' : 'unknown'};
}
function resourceItem(row) {
  if (row.kind === 'workflow') {
    const workflow = db.prepare('SELECT revision,nodeCount,metadata FROM workflow_library WHERE id=?').get(row.id);
    const missingMedia = JSON.parse(workflow.metadata).missingMedia || [];
    return { id: row.id, type: 'workflow', projectId: null, projectTitle: '永久工作流库', name: row.name,
      mime: 'application/json', url: '/api/workflows/' + encodeURIComponent(row.id), available: !missingMedia.length,
      createdAt: row.createdAt, updatedAt: row.updatedAt, metadata: { revision: workflow.revision, nodeCount: workflow.nodeCount, missingMediaCount: missingMedia.length } };
  }
  const asset = single('assets', row.id), available = existsSync(asset.path);
  return { id: asset.id, type: row.kind, projectId: asset.projectId, projectTitle: row.projectTitle, name: asset.name,
    mime: asset.mime, url: '/api/projects/' + asset.projectId + '/assets/' + asset.id, available, source:resourceSource(asset),
    bytes: available ? statSync(asset.path).size : null, createdAt: asset.createdAt, updatedAt: asset.createdAt, metadata: safeMetadata(asset.metadata) };
}
const assetType = "CASE WHEN mime LIKE 'image/%' THEN 'image' WHEN mime LIKE 'audio/%' THEN 'audio' WHEN mime LIKE 'video/%' THEN 'video' ELSE 'document' END";
export function pageWorkspaceResources(query = new URLSearchParams(), user = null) {
  const options = paging(query, resourceKinds, 'type'), clauses = [], params = [];
  if (user && options.projectId) assertProjectAccess(user, options.projectId);
  let sql = `SELECT a.id,a.projectId,p.title AS projectTitle,a.createdAt,a.createdAt AS updatedAt,a.name,${assetType} AS kind FROM assets a JOIN projects p ON p.id=a.projectId`;
  if (tableExists('workflow_library')) sql += " UNION ALL SELECT id,NULL,'永久工作流库',createdAt,updatedAt,name,'workflow' FROM workflow_library";
  if (user) {
    const scope = projectScopeClause(user, { alias: 'p' });
    if (isAdmin(user)) {
      clauses.push(`(projectId IS NULL OR projectId IN (SELECT p.id FROM projects p WHERE ${scope.sql}))`);
      params.push(...scope.params);
    } else {
      clauses.push(`((projectId IS NOT NULL AND projectId IN (SELECT p.id FROM projects p WHERE ${scope.sql})) OR (kind='workflow' AND id IN (SELECT id FROM workflow_library WHERE ownerUserId=? OR visibility='public')))`);
      params.push(...scope.params, user.id);
    }
  }
  if (options.projectId) { clauses.push('(projectId=? OR kind=\'workflow\')'); params.push(options.projectId); }
  if (options.kind) { clauses.push('kind=?'); params.push(options.kind); }
  if (options.q) { clauses.push("instr(lower(projectTitle||' '||name),lower(?))>0"); params.push(options.q); }
  const { rows, nextCursor } = pageRows(sql, clauses, params, options);
  return { resources: rows.map(resourceItem), nextCursor };
}
export function copyWorkspaceResource(assetId, input, user = null) {
  const { projectId, requestId } = input;
  if (user) {
    assertProjectAccess(user, projectId, { write: true });
    assertAssetAccess(user, assetId);
  }
  projectDir(projectId);
  if (typeof requestId !== 'string' || !/^[\w-]{8,128}$/.test(requestId)) fail('请提供有效的复制请求标识');
  const existing = db.prepare('SELECT * FROM resource_copies WHERE projectId=? AND requestId=?').get(projectId, requestId);
  if (existing) {
    if (existing.sourceAssetId !== assetId) fail('同一复制请求不能用于不同素材', 409);
    const asset = single('assets', existing.assetId);
    return resourceItem({ ...asset, kind: asset.mime.split('/')[0] in { image: 1, audio: 1, video: 1 } ? asset.mime.split('/')[0] : 'document', projectTitle: single('projects', projectId).title });
  }
  const source = single('assets', assetId);
  if (!source || !existsSync(source.path)) fail('原素材已不存在，无法复制', 404);
  if (statSync(source.path).size > 128 * 1024 * 1024) fail('单份素材超过 128 MB，无法直接复制', 413);
  let copied;
  tx(() => {
    copied = addAsset({ projectId, buffer: readFileSync(source.path), mime: source.mime, name: source.name,
      metadata: { ...safeMetadata(source.metadata), sourceAssetId: source.id, sourceProjectId: source.projectId, copiedAt: now() } });
    db.prepare('INSERT INTO resource_copies VALUES(?,?,?,?,?)').run(projectId, requestId, assetId, copied.id, now());
  });
  notifyProject(projectId);
  return resourceItem({ ...copied, kind: copied.mime.split('/')[0] in { image: 1, audio: 1, video: 1 } ? copied.mime.split('/')[0] : 'document', projectTitle: single('projects', projectId).title });
}
export async function handleWorkspaceApi(req, res, url, user = null) {
  if (url.pathname === '/api/tasks' && req.method === 'GET') { json(res, pageWorkspaceTasks(url.searchParams, user)); return true; }
  if (url.pathname === '/api/resources' && req.method === 'GET') { json(res, pageWorkspaceResources(url.searchParams, user)); return true; }
  const task = /^\/api\/tasks\/(auto|chat|code|image|comfy|speech|workflow-assistant)\/([a-f\d-]{36})$/.exec(url.pathname);
  if (task && req.method === 'GET') { json(res, workspaceTask(task[1], task[2], user)); return true; }
  const copy = /^\/api\/resources\/([a-f\d-]{36})\/copy$/.exec(url.pathname);
  if (copy && req.method === 'POST') { json(res, copyWorkspaceResource(copy[1], await body(req), user), 201); return true; }
  return false;
}
