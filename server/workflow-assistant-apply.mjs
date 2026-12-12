import { readFileSync } from 'node:fs';
import { db, fail, projectDir, single, tx, now } from './store.mjs';
import { readLibraryWorkflow, saveLibraryWorkflow } from './workflow-library.mjs';
import { persistWorkflowMedia } from './workflow-media.mjs';
import { verifiedGraph } from '../public/workflow-data.js';
import { notifyProject } from './task-events.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS workflow_assistant_applications(
  taskId TEXT PRIMARY KEY REFERENCES workflow_assistant_tasks ON DELETE CASCADE,
  projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
  workflowId TEXT NOT NULL, revision INTEGER NOT NULL, backupId TEXT,
  appliedAt TEXT NOT NULL);`);

export function assistantApplication(taskId) {
  const row = db.prepare('SELECT workflowId,revision,backupId,appliedAt FROM workflow_assistant_applications WHERE taskId=?').get(taskId);
  return row || null;
}
function mergePositions(graph, prior) {
  const positions = {};
  for (const [node, position] of Object.entries(prior || {})) if (Object.hasOwn(graph, node)) positions[node] = position;
  const right = Object.values(positions).reduce((max, value) => Math.max(max, value.x), -360) + 360;
  const newNodes = Object.keys(graph).filter(node => !positions[node]);
  newNodes.forEach((node, index) => { positions[node] = { x: right + Math.floor(index / 5) * 360, y: index % 5 * 260 }; });
  return positions;
}
function combinedPacket(projectId, graph, bindings, current, name) {
  const refs = {}, files = [];
  const add = file => { if (!files.some(item => item.key === file.key)) files.push(file); return file.key; };
  for (const [nodeId, node] of Object.entries(graph)) {
    if (!['LoadImage', 'LoadImageMask'].includes(node.class_type)) continue;
    if (bindings[nodeId]) {
      const asset = single('assets', bindings[nodeId]);
      if (!asset || asset.projectId !== projectId || !/^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(asset.mime)) fail('助手参考图已缺失或不属于当前项目，请重新选择后生成方案。', 409);
      let buffer; try { buffer = readFileSync(asset.path); } catch { fail('助手参考图文件已缺失，请重新选择。', 409); }
      refs[nodeId] = add({ key: asset.id, assetId: asset.id, name: asset.name, mime: asset.mime, ...persistWorkflowMedia(buffer) });
    } else {
      const priorNode = current?.packet.prompt[nodeId], key = current?.packet.refs[nodeId];
      if (key && priorNode?.class_type === node.class_type && priorNode.inputs?.image === node.inputs?.image) {
        const file = current.packet.files.find(file => file.key === key);
        if (file) refs[nodeId] = add(file);
      }
    }
  }
  for (const [node, assetId] of Object.entries(bindings)) if (assetId && (!Object.hasOwn(graph, node) || !['LoadImage', 'LoadImageMask'].includes(graph[node].class_type))) fail('助手素材绑定指向无效节点', 422);
  return { format: 'moshu-workflow', version: 2, name, projectId, prompt: graph,
    positions: mergePositions(graph, current?.packet.positions), refs, files,
    ...(current?.packet.original ? { original: current.packet.original } : {}) };
}
function response(taskId, application, idempotent) {
  const backup = application.backupId ? readLibraryWorkflow(application.backupId) : null;
  return { taskId, applied: true, idempotent, appliedRevision: application.revision,
    workflow: readLibraryWorkflow(application.workflowId),
    backup: backup ? { id: backup.id, name: backup.name, revision: backup.revision, createdAt: backup.createdAt, url: '/api/workflows/' + encodeURIComponent(backup.id) } : null };
}
export function applyWorkflowAssistant(projectId, taskId) {
  projectDir(projectId);
  const task = db.prepare('SELECT * FROM workflow_assistant_tasks WHERE projectId=? AND id=?').get(projectId, taskId);
  if (!task) fail('工作流助手任务不存在', 404);
  const applied = assistantApplication(taskId);
  if (applied) return response(taskId, applied, true);
  if (task.state !== 'done' || !task.result) fail('仅能应用已完成的助手方案；中断草稿仍保留供查看。', 409);
  const input = JSON.parse(task.params), result = JSON.parse(task.result), draft = JSON.parse(task.draft);
  const graph = verifiedGraph(result.graph), bindings = result.bindings || {};
  if (!bindings || typeof bindings !== 'object' || Array.isArray(bindings)) fail('助手素材绑定无效', 422);
  let application;
  tx(() => {
    const repeated = assistantApplication(taskId);
    if (repeated) { application = repeated; return; }
    const current = input.workflowId ? readLibraryWorkflow(input.workflowId) : null;
    // The check precedes equality/no-op handling and all writes, so stale plans
    // never overwrite a newer graph or create confusing recovery duplicates.
    if (current && (!Number.isSafeInteger(input.baseRevision) || current.revision !== input.baseRevision)) fail('这个工作流在助手规划后已更新。请重新读取当前版本并重新生成方案，本次没有覆盖。', 409);
    const name = draft.name || current?.name || '助手工作流';
    const packet = combinedPacket(projectId, graph, bindings, current, name);
    const at = now(), backupId = current ? 'before-assistant-' + taskId : null;
    if (current) saveLibraryWorkflow({ id: backupId, revision: 0, name: (current.name + ' · 助手修改前').slice(0, 200), packet: current.packet,
      metadata: { ...current.metadata, recovery: { workflowId: current.id, revision: current.revision, taskId, savedAt: at } } }, { source: 'assistant-backup' });
    const missing = Object.entries(graph).filter(([node, value]) => ['LoadImage', 'LoadImageMask'].includes(value.class_type) && !packet.refs[node]).map(([nodeId]) => ({ nodeId, message: '该图像节点尚未绑定永久素材，请补选参考图。' }));
    const saved = saveLibraryWorkflow({ id: current?.id || 'assistant-' + taskId, revision: current?.revision || 0, name, packet,
      metadata: { ...(current?.metadata || {}), missingMedia: missing,
        assistant: { taskId, request: input.request, summary: result.summary || '', requirements: result.requirements || [], issues: result.issues || [], notes: result.notes || [], appliedAt: at } } }, { source: 'assistant' });
    application = { workflowId: saved.id, revision: saved.revision, backupId, appliedAt: at };
    db.prepare('INSERT INTO workflow_assistant_applications VALUES(?,?,?,?,?,?)').run(taskId, projectId, application.workflowId, application.revision, backupId, at);
  });
  notifyProject(projectId);
  return response(taskId, application, false);
}
