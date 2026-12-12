import { readFileSync, statSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { db, fail, id, now, single, projectDir, tx } from './store.mjs';
import { body, json, sendFile, namedFile } from './http.mjs';
import { persistWorkflowMedia, verifyWorkflowMedia, workflowMediaPath } from './workflow-media.mjs';
import { verifiedGraph } from '../public/workflow-data.js';

const portableId = /^[a-zA-Z0-9_.:-]{1,120}$/;
const safeMedia = /^(image\/(png|jpeg|webp|gif|avif|bmp)|audio\/(mpeg|wav|x-wav|ogg|webm|mp4|flac)|video\/(mp4|webm|ogg))$/i;
const maxMediaBytes = 384 * 1024 * 1024;
const maxGraphBytes = 8 * 1024 * 1024;
const maxRequestBytes = 32 * 1024 * 1024;
const object = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
let lastMigrationIssues = [];

// Deliberately has no project foreign key. Each packet owns its media, so removing
// a project or its uploaded assets cannot invalidate a saved workflow.
db.exec(`CREATE TABLE IF NOT EXISTS workflow_library(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, packet TEXT NOT NULL,
  metadata TEXT NOT NULL, revision INTEGER NOT NULL, source TEXT NOT NULL,
  createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS workflow_library_migrations(
    projectId TEXT NOT NULL, workflowId TEXT NOT NULL, libraryId TEXT NOT NULL,
    PRIMARY KEY(projectId,workflowId));`);
if (!db.prepare('PRAGMA table_info(workflow_library)').all().some((column) => column.name === 'nodeCount')) {
  db.exec(`ALTER TABLE workflow_library ADD COLUMN nodeCount INTEGER NOT NULL DEFAULT 0;
    UPDATE workflow_library SET nodeCount=(SELECT count(*) FROM json_each(packet,'$.prompt'));`);
}

function metadataValue(value = {}) {
  if (!object(value) || Buffer.byteLength(JSON.stringify(value)) > 256 * 1024)
    fail('工作流说明无效或过大');
  return structuredClone(value);
}

function positionsValue(value = {}) {
  if (!object(value) || Object.keys(value).length > 2000)
    fail('工作流节点位置无效');
  const result = {};
  for (const [key, pos] of Object.entries(value)) {
    if (!portableId.test(key) || !object(pos) || !Number.isFinite(pos.x) || !Number.isFinite(pos.y))
      fail('工作流节点位置无效');
    Object.defineProperty(result, key, { value: { x: pos.x, y: pos.y }, enumerable: true });
  }
  return result;
}

function packetValue(input, name) {
  if (!object(input) || input.format !== 'moshu-workflow' || ![1, 2].includes(input.version))
    fail('请提供有效的果冻AI 工作流包');
  if (input.board) fail('请先将旧画布转换为可运行工作流后保存到工作流库。');
  const prompt = verifiedGraph(input.prompt);
  if (Object.values(prompt).some((node) => typeof node.class_type !== 'string') ||
      Buffer.byteLength(JSON.stringify(prompt)) > maxGraphBytes)
    fail('工作流节点内容无效或过大');
  if (!Array.isArray(input.files ?? []) || (input.files?.length ?? 0) > 400 ||
      !object(input.refs ?? {})) fail('工作流素材清单无效');
  const files = [], seen = new Set();
  let total = 0;
  for (const file of input.files || []) {
    if (!object(file) || !portableId.test(file.key) || seen.has(file.key))
      fail('工作流素材清单无效');
    if (input.version === 2 && typeof file.data !== 'string') {
      if (!safeMedia.test(file.mime) || !Number.isSafeInteger(file.size) || file.size < 0) fail('工作流素材清单无效');
      verifyWorkflowMedia(file);
      total += file.size;
      if (total > maxMediaBytes) fail('工作流素材总量超过 384 MB', 413);
      seen.add(file.key);
      files.push({ key: file.key, name: String(file.name || '素材').slice(0, 170), assetId: typeof file.assetId === 'string' ? file.assetId : null, blob: file.blob, size: file.size, mime: file.mime });
      continue;
    }
    if (typeof file.data !== 'string') fail('工作流素材清单无效');
    const header = file.data.slice(0, 100).match(/^data:([^;,]+);base64,/);
    if (!header || !safeMedia.test(header[1])) fail('工作流中的素材格式无效');
    const encoded = file.data.slice(header[0].length);
    if (!encoded.length || encoded.length % 4 || /[^A-Za-z0-9+/=]/.test(encoded) || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))
      fail('工作流素材的编码无效');
    total += Buffer.byteLength(encoded, 'base64');
    if (total > maxMediaBytes) fail('工作流素材总量超过 384 MB', 413);
    seen.add(file.key);
    files.push({ key: file.key, name: String(file.name || '素材').slice(0, 170),
      assetId: typeof file.assetId === 'string' ? file.assetId : null, mime: header[1], ...persistWorkflowMedia(Buffer.from(encoded, 'base64')) });
  }
  const refs = {};
  for (const [node, key] of Object.entries(input.refs || {})) {
    if (!Object.hasOwn(prompt, node) || !['LoadImage', 'LoadImageMask'].includes(prompt[node].class_type) || !seen.has(key))
      fail('工作流引用的图片没有完整保存');
    Object.defineProperty(refs, node, { value: key, enumerable: true });
  }
  const original = input.original;
  if (original && (!object(original) || typeof original.text !== 'string' || Buffer.byteLength(original.text) > maxGraphBytes)) fail('原工作流文件超过 8 MB');
  return { format: 'moshu-workflow', version: 2, name,
    ...(typeof input.projectId === 'string' ? { projectId: input.projectId } : {}),
    prompt, positions: positionsValue(input.positions), refs, files,
    ...(original ? { original: { name: String(original.name || '原工作流.json').slice(0, 200), text: original.text } } : {}) };
}

function packProject({ projectId, graph, positions, bindings = {}, original }, { allowMissing = false } = {}) {
  projectDir(projectId);
  const prompt = verifiedGraph(graph), files = [], refs = {}, missingMedia = [];
  if (!object(bindings)) fail('工作流素材绑定无效');
  let bytes = 0;
  for (const [node, assetId] of Object.entries(bindings)) {
    if (!assetId) continue;
    if (!Object.hasOwn(prompt, node) || !['LoadImage', 'LoadImageMask'].includes(prompt[node].class_type)) {
      if (allowMissing) continue;
      fail('工作流素材绑定节点无效');
    }
    if (typeof assetId !== 'string') fail('工作流素材绑定无效');
    try {
      const asset = single('assets', assetId);
      if (!asset || asset.projectId !== projectId || !safeMedia.test(asset.mime))
        fail('工作流引用的图片已缺失或不属于当前项目，请重新选择。');
      if (!files.some((file) => file.key === assetId)) {
        bytes += statSync(asset.path).size;
        if (bytes > maxMediaBytes) fail('工作流素材总量超过 384 MB', 413);
        files.push({ key: assetId, assetId, name: asset.name, mime: asset.mime,
          ...persistWorkflowMedia(readFileSync(asset.path)) });
      }
      Object.defineProperty(refs, node, { value: assetId, enumerable: true });
    } catch (error) {
      if (!allowMissing || error.status === 413) throw error;
      // Preserve the graph even when an earlier project already lost a picture.
      // Its explicit warning prevents presenting this as a complete recovery.
      missingMedia.push({ nodeId: node, assetId, message: '原项目参考图已缺失，请重新选择。' });
    }
  }
  return { packet: { format: 'moshu-workflow', version: 2, projectId,
    prompt, positions: positions || {}, refs, files, ...(original ? { original } : {}) }, missingMedia };
}

function publicItem(row, includePacket = false) {
  if (!row) fail('工作流不存在', 404);
  const metadata = JSON.parse(row.metadata);
  let packet;
  if (includePacket) {
    packet = JSON.parse(row.packet);
    if (packet.version === 1) {
      packet = packetValue(packet, row.name);
      db.prepare('UPDATE workflow_library SET packet=? WHERE id=? AND revision=?').run(JSON.stringify(packet), row.id, row.revision);
    }
    packet.files = packet.files.map(file => ({ ...file, url: '/api/workflows/' + encodeURIComponent(row.id) + '/media/' + encodeURIComponent(file.key) }));
  }
  return { id: row.id, name: row.name, revision: row.revision,
    createdAt: row.createdAt, updatedAt: row.updatedAt, source: row.source,
    nodeCount: row.nodeCount, metadata,
    missingMedia: metadata.missingMedia || [], ...(includePacket ? { packet } : {}) };
}

export function readLibraryWorkflow(key) {
  return publicItem(db.prepare('SELECT * FROM workflow_library WHERE id=?').get(key), true);
}

export function saveLibraryWorkflow(input, { source = 'user' } = {}) {
  if (!object(input)) fail('工作流内容无效');
  const key = input.id ?? id();
  if (!portableId.test(key)) fail('工作流标识无效');
  const name = input.name ?? input.packet?.name ?? '工作流';
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 200)
    fail('请填写 1 至 200 字的工作流名称');
  if (input.revision !== undefined && (!Number.isSafeInteger(input.revision) || input.revision < 0))
    fail('工作流版本无效');
  const metadata = metadataValue(input.metadata);
  const raw = input.packet || packProject(input).packet;
  const packet = packetValue(raw, name.trim());
  return tx(() => {
    let prior = db.prepare('SELECT * FROM workflow_library WHERE id=?').get(key);
    if (prior && JSON.parse(prior.packet).version === 1) {
      publicItem(prior, true);
      prior = db.prepare('SELECT * FROM workflow_library WHERE id=?').get(key);
    }
    if (prior && prior.name === name.trim() &&
        isDeepStrictEqual(JSON.parse(prior.packet), packet) &&
        isDeepStrictEqual(JSON.parse(prior.metadata), metadata))
      return publicItem(prior, true);
    if (input.revision !== undefined && input.revision !== (prior?.revision || 0))
      fail('另一窗口已更新这个工作流，请刷新后再保存。', 409);
    const at = now();
    db.prepare(`INSERT INTO workflow_library(id,name,packet,metadata,revision,source,createdAt,updatedAt,nodeCount)
      VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,packet=excluded.packet,
      metadata=excluded.metadata,revision=excluded.revision,updatedAt=excluded.updatedAt,nodeCount=excluded.nodeCount`).run(
      key, name.trim(), JSON.stringify(packet), JSON.stringify(metadata),
      (prior?.revision || 0) + 1, source, prior?.createdAt || at, at, Object.keys(packet.prompt).length);
    return readLibraryWorkflow(key);
  });
}

// Import only once per old draft item. Subsequent project edits stay local until
// the user explicitly saves them to the shared library; they never overwrite it.
export function migrateWorkflowDrafts(projectId) {
  const rows = projectId
    ? db.prepare("SELECT projectId,data FROM project_drafts WHERE kind='workflow' AND projectId=?").all(projectId)
    : db.prepare("SELECT projectId,data FROM project_drafts WHERE kind='workflow'").all();
  const issues = [];
  for (const row of rows) {
    let draft;
    try { draft = JSON.parse(row.data); } catch { continue; }
    for (const item of Array.isArray(draft.imported) ? draft.imported : []) {
      if (!item?.id || !portableId.test(item.id) || !item.json) continue;
      if (db.prepare('SELECT 1 FROM workflow_library_migrations WHERE projectId=? AND workflowId=?').get(row.projectId, item.id)) continue;
      try {
        tx(() => {
          if (!db.prepare('SELECT 1 FROM workflow_library WHERE id=?').get(item.id)) {
            const { packet, missingMedia } = packProject({ projectId: row.projectId,
              graph: draft.edits?.[item.id] || item.json,
              positions: draft.layouts?.[item.id] || {}, bindings: draft.refs?.[item.id] || {}, original: item.original,
            }, { allowMissing: true });
            saveLibraryWorkflow({ id: item.id, name: item.name || '导入工作流', packet,
              metadata: { ...(item.assistant ? { assistant: item.assistant } : {}),
                ...(item.importCheck ? { importCheck: item.importCheck } : {}),
                ...(missingMedia.length ? { missingMedia } : {}) },
            }, { source: 'migrated' });
          }
          db.prepare('INSERT INTO workflow_library_migrations VALUES(?,?,?)').run(row.projectId, item.id, item.id);
        });
      } catch (error) {
        issues.push({ projectId: row.projectId, workflowId: item.id,
          message: '有一份旧工作流未能迁移，请在原项目重新保存。' });
      }
    }
  }
  if (!projectId) lastMigrationIssues = issues;
  return issues;
}

import {
  assertWorkflowAccess,
  ensureUserWorkspace,
  isAdmin,
} from './security/tenant.mjs';
import { assertStorageQuota } from './domains/billing.mjs';

export async function handleWorkflowLibrary(req, res, path, user = null) {
  const media = /^\/api\/workflows\/([^/]+)\/media\/([^/]+)$/.exec(path);
  if (media && ['GET', 'HEAD'].includes(req.method)) {
    let workflowId, mediaKey;
    try { workflowId = decodeURIComponent(media[1]); mediaKey = decodeURIComponent(media[2]); } catch { fail('工作流素材不存在', 404); }
    if (!portableId.test(workflowId) || !portableId.test(mediaKey)) fail('工作流素材不存在', 404);
    if (user) assertWorkflowAccess(user, workflowId);
    const item = readLibraryWorkflow(workflowId), file = item.packet.files.find(file => file.key === mediaKey);
    if (!file) fail('工作流素材不存在', 404);
    verifyWorkflowMedia(file);
    sendFile(req, res, workflowMediaPath(file.blob), { 'Content-Type': file.mime, 'Content-Disposition': namedFile(file.name, 'inline'), 'Cache-Control': 'private, no-cache' });
    return true;
  }
  const match = /^\/api\/workflows(?:\/([a-zA-Z0-9_.:-]{1,120}))?$/.exec(path);
  if (!match) return false;
  if (req.method === 'GET') {
    if (match[1]) {
      if (user) assertWorkflowAccess(user, match[1]);
      json(res, readLibraryWorkflow(match[1]));
    } else {
      const wfCols = new Set(db.prepare('PRAGMA table_info(workflow_library)').all().map(c => c.name));
      const rows = user && !isAdmin(user) && wfCols.has('ownerUserId')
        ? db.prepare("SELECT id,name,metadata,revision,source,createdAt,updatedAt,nodeCount FROM workflow_library WHERE ownerUserId=? OR visibility='public' OR workspaceId IN (SELECT workspaceId FROM workspace_members WHERE userId=?) ORDER BY updatedAt DESC,rowid DESC").all(user.id, user.id)
        : db.prepare('SELECT id,name,metadata,revision,source,createdAt,updatedAt,nodeCount FROM workflow_library ORDER BY updatedAt DESC,rowid DESC').all();
      json(res, {
        items: rows.map((row) => publicItem(row)),
        migrationIssues: lastMigrationIssues.filter((issue) => !db.prepare('SELECT 1 FROM workflow_library WHERE id=?').get(issue.workflowId)),
      });
    }
  } else if (req.method === 'POST' && !match[1]) {
    const input = await body(req, maxRequestBytes);
    if (user?.id) {
      assertStorageQuota(user.id, Buffer.byteLength(JSON.stringify(input)));
    }
    if (user && input.id && db.prepare('SELECT 1 FROM workflow_library WHERE id=?').get(input.id)) {
      assertWorkflowAccess(user, input.id, { write: true });
    }
    const saved = saveLibraryWorkflow(input);
    const wfCols = new Set(db.prepare('PRAGMA table_info(workflow_library)').all().map(c => c.name));
    if (user && wfCols.has('ownerUserId')) {
      const ws = ensureUserWorkspace(user);
      db.prepare('UPDATE workflow_library SET ownerUserId=COALESCE(ownerUserId,?), workspaceId=COALESCE(workspaceId,?) WHERE id=?').run(user.id, ws?.id || null, saved.id);
    }
    if (input.response === 'summary') {
      const { packet, ...summary } = saved;
      json(res, summary, 201);
    } else json(res, saved, 201);
  } else if (req.method === 'DELETE' && match[1]) {
    if (user) assertWorkflowAccess(user, match[1], { write: true });
    db.prepare('DELETE FROM workflow_library WHERE id=?').run(match[1]);
    json(res, { ok: true });
  } else fail('不支持的工作流库操作', 405);
  return true;
}
