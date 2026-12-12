import { existsSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { db, fail, projectDir, single, touch, tx } from './store.mjs';
import { json } from './http.mjs';
import { notifyProject } from './task-events.mjs';
import { retainDeletedAsset } from './data-recovery.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS deleted_asset_files(
  projectId TEXT NOT NULL, assetId TEXT NOT NULL, PRIMARY KEY(projectId,assetId)
);`);

function removeDeletedFiles() {
  for (const item of db.prepare('SELECT * FROM deleted_asset_files').all()) {
    try {
      if (single('projects', item.projectId))
        rmSync(join(projectDir(item.projectId), 'assets', '.deleted-' + item.assetId), { force: true });
      db.prepare('DELETE FROM deleted_asset_files WHERE projectId=? AND assetId=?').run(item.projectId, item.assetId);
    } catch { /* An open Windows file is retried on the next deletion or restart. */ }
  }
}
removeDeletedFiles();

export function deleteAsset(projectId, assetId) {
  projectDir(projectId);
  const asset = single('assets', assetId);
  if (!asset || asset.projectId !== projectId) fail('素材不存在', 404);
  const tasks = db.prepare('SELECT * FROM tasks WHERE projectId=?').all(projectId);
  if (tasks.some(t => ['queued', 'running'].includes(t.state)))
    fail('当前项目还有任务运行中，请等任务结束或停止后再删除。', 409);
  if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workflow_assistant_tasks'").get() &&
    db.prepare("SELECT params FROM workflow_assistant_tasks WHERE projectId=? AND state IN ('queued','running')").all(projectId)
      .some(task => JSON.parse(task.params).assets?.some(item => item.id === assetId)))
    fail('工作流助手正在使用这份素材，请等任务结束或停止后再删除。', 409);
  for (const task of tasks) {
    if (!['failed', 'stopped', 'uncertain', 'interrupted'].includes(task.state)) continue;
    const cp = JSON.parse(task.checkpoint), params = JSON.parse(task.params);
    const references = [
      ...(cp.assetIds || []), ...(params.assetIds || []),
      ...Object.values(cp.chatWorkflow?.bindings || {}),
      ...Object.values(params.options?.referenceNodes || {}),
    ];
    if (references.includes(assetId))
      fail('这张图片仍用于可继续的任务。请先完成该任务，再删除图片。', 409);
  }
  const staged = join(projectDir(projectId), 'assets', '.deleted-' + assetId);
  retainDeletedAsset(asset);
  let moved = false;
  try {
    if (existsSync(asset.path)) {
      renameSync(asset.path, staged);
      moved = true;
    }
    tx(() => {
      for (const message of db.prepare('SELECT id,assetIds FROM messages WHERE projectId=?').all(projectId)) {
        const ids = JSON.parse(message.assetIds);
        if (ids.includes(assetId))
          db.prepare('UPDATE messages SET assetIds=? WHERE id=?').run(JSON.stringify(ids.filter(id => id !== assetId)), message.id);
      }
      for (const task of tasks) {
        const cp = JSON.parse(task.checkpoint);
        if (!cp.assetIds?.includes(assetId)) continue;
        cp.assetIds = cp.assetIds.filter(id => id !== assetId);
        cp.deletedAssetIds = [...new Set([...(cp.deletedAssetIds || []), assetId])];
        db.prepare('UPDATE tasks SET checkpoint=? WHERE id=?').run(JSON.stringify(cp), task.id);
      }
      db.prepare('DELETE FROM assets WHERE projectId=? AND id=?').run(projectId, assetId);
      if (moved)
        db.prepare('INSERT OR IGNORE INTO deleted_asset_files VALUES(?,?)').run(projectId, assetId);
      touch(projectId);
    });
  } catch (error) {
    if (moved) renameSync(staged, asset.path);
    throw error;
  }
  removeDeletedFiles();
  notifyProject(projectId);
  return { ok: true, id: assetId };
}

export function handleAssetApi(req, res, { projectId, rest }) {
  const match = rest.match(/^assets\/([a-f\d-]{36})$/);
  if (!match || req.method !== 'DELETE') return false;
  json(res, deleteAsset(projectId, match[1]));
  return true;
}
