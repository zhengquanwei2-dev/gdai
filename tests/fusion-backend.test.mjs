import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const temporary = await mkdtemp(join(tmpdir(), 'moshu-fusion-'));
process.env.MOSHU_DATA = temporary;
const store = await import('../server/store.mjs');
const jobs = await import('../server/workflow-assistant-jobs.mjs');
const workspace = await import('../server/workspace-api.mjs');
const { scheduleResource, schedulerState } = await import('../server/resource-queue.mjs');
const { createProjectSnapshot, restoreProjectSnapshot } = await import('../server/data-recovery.mjs');
const { createSiteBackup } = await import('../server/site-backup.mjs');
const { deleteAsset } = await import('../server/asset-api.mjs');
const { saveLibraryWorkflow } = await import('../server/workflow-library.mjs');
const { readLibraryWorkflow } = await import('../server/workflow-library.mjs');
const { applyWorkflowAssistant } = await import('../server/workflow-assistant-apply.mjs');
const { readWorkflowMedia } = await import('../server/workflow-media.mjs');
const { handleProviderApi } = await import('../server/provider-registry.mjs');
const { handleRecords } = await import('../server/records.mjs');
const config = store.settings();
config.chat = { baseUrl: 'http://127.0.0.1:1/v1', model: 'local-fixture', apiKey: '' };
store.saveSettings(config);

async function until(fn) {
  for (let i = 0; i < 160; i++) { const value = fn(); if (value) return value; await delay(10); }
  throw Error('fixture condition timed out');
}
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (await workspace.handleWorkspaceApi(req, res, url)) return;
    if (await handleProviderApi(req, res, url)) return;
    const route = /^\/api\/projects\/([^/]+)\/(.+)$/.exec(url.pathname);
    if (route && await jobs.handleWorkflowAssistantJobs(req, res, route[1], route[2], () => {})) return;
    if (route && await handleRecords(req, res, route[1], route[2])) return;
    res.writeHead(404); res.end();
  } catch (error) {
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: error.message }));
  }
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
after(async () => {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await until(() => schedulerState().running === 0 && schedulerState().queued === 0);
  store.db.close(); await rm(temporary, { recursive: true, force: true });
});

test('assistant persists node drafts, survives view disconnect, and replays the missing events', async () => {
  const project = store.newProject('Persistent assistant');
  let release, count = 0;
  jobs.setWorkflowAssistantRunner(async ({ emit }) => {
    count++; emit({ type: 'phase', message: 'Building fixture nodes' });
    emit({ type: 'header', name: 'Saved draft' });
    emit({ type: 'node', id: '1', node: { class_type: 'SaveImage', inputs: {} } });
    await new Promise(resolve => { release = resolve; });
    const result = { graph: { 1: { class_type: 'SaveImage', inputs: {} } }, bindings: {}, requirements: [], issues: [], notes: [], summary: 'Ready' };
    emit({ type: 'finish', ...result }); return result;
  });
  const input = { request: 'Create a workflow', requestId: store.id(), baseRevision: 4 };
  const response = await fetch(origin + '/api/projects/' + project.id + '/workflow-assistant/tasks', { method: 'POST', body: JSON.stringify(input) });
  assert.equal(response.status, 202);
  const task = await response.json();
  assert.equal(jobs.submitWorkflowAssistant(project.id, input).id, task.id);
  assert.throws(() => jobs.submitWorkflowAssistant(project.id, { ...input, request: 'Changed' }), error => error.status === 409);
  const running = jobs.workflowAssistantTask(project.id, task.id);
  assert.equal(running.draft.graph['1'].class_type, 'SaveImage'); assert.equal(running.baseRevision, 4);
  assert.equal(running.message, 'Building fixture nodes'); assert.equal('params' in running, false);
  const firstEvents = jobs.workflowAssistantEvents(project.id, task.id);
  const controller = new AbortController();
  const stream = await fetch(origin + '/api/projects/' + project.id + '/workflow-assistant/tasks/' + task.id + '/events', { signal: controller.signal });
  await stream.body.getReader().read(); controller.abort();
  await delay(20);
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).state, 'running');
  release(); await until(() => jobs.workflowAssistantTask(project.id, task.id).state === 'done');
  const replay = await fetch(origin + '/api/projects/' + project.id + '/workflow-assistant/tasks/' + task.id + '/events?after=' + firstEvents.at(-1).seq);
  const lines = (await replay.text()).trim().split('\n').map(JSON.parse);
  assert.equal(lines[0].type, 'task'); assert.equal(lines.at(-1).state, 'done');
  assert.ok(lines.some(event => event.type === 'finish')); assert.equal(count, 1);
  assert.ok(lines.slice(1).every(event => event.seq > firstEvents.at(-1).seq));
});

test('assistant shares the two-slot queue; queued cancellation makes no model call', async () => {
  await until(() => schedulerState().running === 0);
  let release, calls = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const blockers = [0, 1].map(index => scheduleResource('fixture-blocker-' + index, [], () => gate));
  jobs.setWorkflowAssistantRunner(async () => { calls++; return {}; });
  const project = store.newProject('Queue fixture');
  const task = jobs.submitWorkflowAssistant(project.id, { request: 'Waiting', requestId: store.id() });
  assert.equal(task.state, 'queued'); assert.equal(schedulerState().running, 2);
  assert.equal(jobs.stopWorkflowAssistant(project.id, task.id).state, 'stopped');
  release(); await Promise.all(blockers); await until(() => schedulerState().running === 0);
  assert.equal(calls, 0);
});

test('active assistant prevents data deletion/backup, stop keeps draft, restart never repeats running work', async () => {
  let calls = 0;
  jobs.setWorkflowAssistantRunner(async ({ emit, signal }) => {
    calls++; emit({ type: 'node', id: '2', node: { class_type: 'LoadImage', inputs: {} } });
    await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(Error('Stopped')), { once: true }));
  });
  const project = store.newProject('Protected assistant');
  const asset = store.addAsset({ projectId: project.id, name: 'sample.png', mime: 'image/png', buffer: Buffer.from('fixture') });
  const task = jobs.submitWorkflowAssistant(project.id, { request: 'Use sample', requestId: store.id() });
  assert.throws(() => createProjectSnapshot(project.id), error => error.status === 409);
  assert.throws(() => createSiteBackup(), error => error.status === 409);
  assert.throws(() => deleteAsset(project.id, asset.id), error => error.status === 409);
  const deletion = await fetch(origin + '/api/projects/' + project.id + '/record', { method: 'DELETE', body: JSON.stringify({ confirm: project.id }) });
  assert.equal(deletion.status, 409);
  const archive = await fetch(origin + '/api/projects/' + project.id + '/record', { method: 'PATCH', body: JSON.stringify({ archived: true }) });
  assert.equal(archive.status, 409, 'an active workflow assistant cannot be hidden by archiving its project');
  const providerDelete = await fetch(origin + '/api/providers/legacy-chat', { method: 'DELETE' });
  assert.equal(providerDelete.status, 409);
  jobs.stopWorkflowAssistant(project.id, task.id);
  await until(() => jobs.workflowAssistantTask(project.id, task.id).state === 'stopped');
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).draft.graph['2'].class_type, 'LoadImage');
  store.db.prepare("UPDATE workflow_assistant_tasks SET state='running' WHERE id=?").run(task.id);
  jobs.recoverWorkflowAssistants();
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).state, 'interrupted'); assert.equal(calls, 1);
  const snapshot = createProjectSnapshot(project.id);
  store.db.prepare('DELETE FROM projects WHERE id=?').run(project.id);
  await rm(join(temporary, 'projects', project.id), { recursive: true, force: true });
  restoreProjectSnapshot(snapshot.id);
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).state, 'interrupted');
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).draft.graph['2'].class_type, 'LoadImage');
  assert.ok(jobs.workflowAssistantEvents(project.id, task.id).some(event => event.state === 'interrupted'));
});

test('unified task pages use stable cursors and preserve project/kind/search filters', () => {
  const project = store.newProject('Page Fixture'), other = store.newProject('Unrelated');
  const timestamp = '2026-12-03T01:00:00.000Z';
  const ids = [];
  for (const mode of ['chat', 'code', 'image', 'comfy', 'auto']) {
    const id = store.id(); ids.push(id);
    store.db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(id, project.id, store.id(), 'done', mode, 'Complete', JSON.stringify({ mode, content: mode + ' item' }), '{}', timestamp, timestamp);
  }
  const unrelated = store.id();
  store.db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(unrelated, other.id, store.id(), 'done', 'chat', 'Other', JSON.stringify({ mode: 'chat', content: 'other' }), '{}', timestamp, timestamp);
  let cursor, received = [];
  do {
    const result = workspace.pageWorkspaceTasks(new URLSearchParams({ projectId: project.id, limit: '2', ...(cursor ? { cursor } : {}) }));
    received.push(...result.tasks); cursor = result.nextCursor;
  } while (cursor);
  assert.equal(new Set(received.map(task => task.id)).size, 5); assert.equal(received.length, 5);
  assert.deepEqual(received.map(task => task.id).sort(), ids.sort());
  const filtered = workspace.pageWorkspaceTasks(new URLSearchParams({ projectId: project.id, kind: 'code', q: 'code item' }));
  assert.equal(filtered.tasks.length, 1); assert.equal(filtered.tasks[0].projectTitle, 'Page Fixture');
  assert.equal(workspace.workspaceTask('code', filtered.tasks[0].id).task.requestedMode, 'code');
  assert.throws(() => workspace.pageWorkspaceTasks(new URLSearchParams({ cursor: 'bad' })), /分页/);
  assert.throws(() => workspace.pageWorkspaceTasks(new URLSearchParams({ limit: '1001' })), /分页/);
});

test('global resources include the permanent workflow library; copied bytes survive source deletion and request replay', async () => {
  const source = store.newProject('Original'), target = store.newProject('Destination');
  const asset = store.addAsset({ projectId: source.id, buffer: Buffer.from('independent bytes'), name: 'source.txt', mime: 'text/plain', metadata: { privateKey: 'must not leak', width: 24 } });
  const requestId = store.id(), copy = workspace.copyWorkspaceResource(asset.id, { projectId: target.id, requestId });
  assert.equal(copy.projectId, target.id); assert.equal(copy.metadata.sourceAssetId, asset.id);
  assert.equal('privateKey' in copy.metadata, false); assert.notEqual(copy.id, asset.id);
  const workflow = saveLibraryWorkflow({ name: 'Global fixture', packet: { format: 'moshu-workflow', version: 2, prompt: { 1: { class_type: 'SaveImage', inputs: {} } }, positions: {}, refs: {}, files: [] } });
  const result = workspace.pageWorkspaceResources(new URLSearchParams({ projectId: target.id }));
  assert.ok(result.resources.some(item => item.id === copy.id));
  assert.ok(result.resources.some(item => item.id === workflow.id && item.type === 'workflow'));
  assert.equal(result.resources.some(item => item.id === asset.id), false);
  deleteAsset(source.id, asset.id);
  assert.equal(workspace.copyWorkspaceResource(asset.id, { projectId: target.id, requestId }).id, copy.id);
  assert.equal(await readFile(store.single('assets', copy.id).path, 'utf8'), 'independent bytes');
  assert.throws(() => workspace.copyWorkspaceResource(store.id(), { projectId: target.id, requestId }), error => error.status === 409);
  const backup = createProjectSnapshot(target.id);
  store.db.prepare('DELETE FROM projects WHERE id=?').run(target.id);
  await rm(join(temporary, 'projects', target.id), { recursive: true, force: true });
  restoreProjectSnapshot(backup.id);
  assert.equal(workspace.copyWorkspaceResource(asset.id, { projectId: target.id, requestId }).id, copy.id);
});

test('task center agrees with speech history when audio is deleted or missing and filters before pagination', async () => {
  const project = store.newProject('Speech availability');
  const make = name => store.addAsset({ projectId: project.id, buffer: Buffer.from('audio'), mime: 'audio/mpeg', name });
  const kept = make('kept.mp3'), deleted = make('deleted.mp3'), absent = make('absent.mp3');
  const ids = new Map();
  for (const asset of [kept, deleted, absent]) {
    const id = store.id(); ids.set(asset.id, id);
    store.db.prepare('INSERT INTO speech_tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(id, project.id, id, 'done', 'done', '完成', JSON.stringify({ text: asset.name, selection: { providerId: 'fixture', modelId: 'fixture', revision: 1 } }), asset.id, store.now(), store.now());
  }
  deleteAsset(project.id, deleted.id);
  await rm(store.single('assets', absent.id).path);
  for (const asset of [deleted, absent]) {
    const item = workspace.workspaceTask('speech', ids.get(asset.id));
    assert.equal(item.state, 'missing'); assert.equal(item.task.state, 'missing');
    assert.equal(item.assetAvailable, false); assert.match(item.message, /已删除或文件缺失/);
    assert.equal(item.actions.retry, undefined, 'a completed paid task is not silently re-executed');
  }
  const completed = workspace.pageWorkspaceTasks(new URLSearchParams({ projectId: project.id, state: 'done' }));
  assert.deepEqual(completed.tasks.map(item => item.id), [ids.get(kept.id)]);
  const found = []; let cursor;
  do {
    const page = workspace.pageWorkspaceTasks(new URLSearchParams({ projectId: project.id, state: 'missing', limit: '1', ...(cursor ? { cursor } : {}) }));
    found.push(...page.tasks.map(item => item.id)); cursor = page.nextCursor;
  } while (cursor);
  assert.deepEqual(found.sort(), [ids.get(deleted.id), ids.get(absent.id)].sort());
  store.db.prepare("UPDATE speech_tasks SET state='running' WHERE id=?").run(ids.get(kept.id));
  const archive = () => fetch(origin + '/api/projects/' + project.id + '/record', { method: 'PATCH', body: JSON.stringify({ archived: true }) });
  assert.equal((await archive()).status, 409, 'an active speech task cannot be hidden by archiving its project');
  store.db.prepare("UPDATE speech_tasks SET state='done' WHERE id=?").run(ids.get(kept.id));
  assert.equal((await archive()).status, 200, 'archiving is available again after work finishes');
});

test('applying an assistant design checks revisions, keeps a recoverable original, preserves positions/media, and is idempotent', async () => {
  const project = store.newProject('Apply fixture');
  const asset = store.addAsset({ projectId: project.id, buffer: Buffer.from('permanent reference'), name: '服装.png', mime: 'image/png' });
  const original = { name: '原始工作流.json', text: '{"nodes":[{"id":1,"title":"原始图"}],"links":[]}' };
  const graph = { 1: { class_type: 'LoadImage', inputs: { image: 'reference.png' } }, 2: { class_type: 'SaveImage', inputs: { images: ['1', 0] } } };
  const library = saveLibraryWorkflow({ projectId: project.id, name: 'Original workflow', graph, bindings: { 1: asset.id }, positions: { 1: { x: 45, y: 75 }, 2: { x: 405, y: 75 } }, original });
  jobs.setWorkflowAssistantRunner(async ({ emit }) => {
    emit({ type: 'header', name: 'Improved workflow' });
    const updated = { ...graph, 3: { class_type: 'PreviewImage', inputs: { images: ['1', 0] } } };
    for (const [id, node] of Object.entries(updated)) emit({ type: 'node', id, node });
    const result = { graph: updated, bindings: {}, summary: 'Added preview', requirements: [], issues: [], notes: [] }; emit({ type: 'finish', ...result }); return result;
  });
  const task = jobs.submitWorkflowAssistant(project.id, { requestId: store.id(), request: 'Add preview', workflowId: library.id, baseRevision: library.revision, currentGraph: graph });
  await until(() => jobs.workflowAssistantTask(project.id, task.id).state === 'done');
  const response = await fetch(origin + '/api/projects/' + project.id + '/workflow-assistant/tasks/' + task.id + '/apply', { method: 'POST', body: '{}' });
  assert.equal(response.status, 200); const applied = await response.json();
  assert.equal(applied.idempotent, false); assert.equal(applied.appliedRevision, 2); assert.ok(applied.backup.id);
  assert.deepEqual(applied.workflow.packet.original, original); assert.deepEqual(applied.workflow.packet.positions['1'], { x: 45, y: 75 });
  assert.ok(applied.workflow.packet.positions['3'].x > applied.workflow.packet.positions['2'].x);
  assert.equal(applied.workflow.packet.refs['1'], asset.id); assert.equal(applied.workflow.metadata.missingMedia.length, 0);
  const count = store.db.prepare('SELECT count(*) AS n FROM workflow_library').get().n;
  const again = applyWorkflowAssistant(project.id, task.id);
  assert.equal(again.idempotent, true); assert.equal(again.backup.id, applied.backup.id);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM workflow_library').get().n, count);
  assert.equal(jobs.workflowAssistantTask(project.id, task.id).application.revision, 2);
  deleteAsset(project.id, asset.id);
  assert.equal(readWorkflowMedia(readLibraryWorkflow(library.id).packet.files[0]).toString(), 'permanent reference');
  const backup = readLibraryWorkflow(applied.backup.id);
  assert.deepEqual(backup.packet.prompt, graph); assert.deepEqual(backup.packet.original, original);
  const restored = saveLibraryWorkflow({ id: library.id, revision: 2, name: 'Restored original', packet: backup.packet, metadata: backup.metadata });
  assert.deepEqual(restored.packet.prompt, graph); assert.equal(restored.revision, 3);
  assert.equal(applyWorkflowAssistant(project.id, task.id).appliedRevision, 2);
  assert.equal(readLibraryWorkflow(library.id).revision, 3, 'repeating an old apply never overwrites later edits');
});

test('stale assistant application and foreign image bindings leave the current workflow and backups unchanged', async () => {
  const project = store.newProject('Conflict fixture'), foreign = store.newProject('Foreign image');
  const foreignAsset = store.addAsset({ projectId: foreign.id, buffer: Buffer.from('private image'), name: 'private.png', mime: 'image/png' });
  const graph = { 1: { class_type: 'LoadImage', inputs: { image: 'reference.png' } } };
  const library = saveLibraryWorkflow({ name: 'Conflict workflow', projectId: project.id, graph });
  jobs.setWorkflowAssistantRunner(async () => ({ graph, bindings: {}, issues: [], requirements: [] }));
  const task = jobs.submitWorkflowAssistant(project.id, { requestId: store.id(), request: 'Update', workflowId: library.id, baseRevision: library.revision });
  await until(() => jobs.workflowAssistantTask(project.id, task.id).state === 'done');
  const newer = saveLibraryWorkflow({ id: library.id, revision: 1, name: 'User edit', packet: library.packet });
  const count = store.db.prepare('SELECT count(*) AS n FROM workflow_library').get().n;
  assert.throws(() => applyWorkflowAssistant(project.id, task.id), error => error.status === 409);
  assert.equal(readLibraryWorkflow(library.id).name, newer.name); assert.equal(store.db.prepare('SELECT count(*) AS n FROM workflow_library').get().n, count);
  jobs.setWorkflowAssistantRunner(async () => ({ graph, bindings: { 1: foreignAsset.id }, issues: [], requirements: [] }));
  const invalid = jobs.submitWorkflowAssistant(project.id, { requestId: store.id(), request: 'Foreign binding', workflowId: library.id, baseRevision: newer.revision });
  await until(() => jobs.workflowAssistantTask(project.id, invalid.id).state === 'done');
  assert.throws(() => applyWorkflowAssistant(project.id, invalid.id), error => error.status === 409);
  assert.equal(readLibraryWorkflow(library.id).revision, newer.revision); assert.equal(store.db.prepare('SELECT count(*) AS n FROM workflow_library').get().n, count);
  assert.equal(jobs.workflowAssistantTask(project.id, invalid.id).application, null);
});

test('a new assistant workflow packages project references permanently and restores application idempotency with project backup', async () => {
  const project = store.newProject('New workflow');
  const asset = store.addAsset({ projectId: project.id, buffer: Buffer.from('new reference'), name: 'reference.png', mime: 'image/png' });
  const graph = { 1: { class_type: 'LoadImage', inputs: { image: 'reference.png' } }, 2: { class_type: 'SaveImage', inputs: { images: ['1', 0] } } };
  jobs.setWorkflowAssistantRunner(async () => ({ graph, bindings: { 1: asset.id }, issues: [], requirements: [] }));
  const task = jobs.submitWorkflowAssistant(project.id, { requestId: store.id(), request: 'Create from reference' });
  await until(() => jobs.workflowAssistantTask(project.id, task.id).state === 'done');
  const applied = applyWorkflowAssistant(project.id, task.id);
  assert.equal(applied.backup, null); assert.equal(applied.workflow.packet.refs['1'], asset.id);
  const snapshot = createProjectSnapshot(project.id);
  store.db.prepare('DELETE FROM projects WHERE id=?').run(project.id); await rm(join(temporary, 'projects', project.id), { recursive: true, force: true });
  assert.equal(readWorkflowMedia(readLibraryWorkflow(applied.workflow.id).packet.files[0]).toString(), 'new reference');
  restoreProjectSnapshot(snapshot.id);
  assert.equal(applyWorkflowAssistant(project.id, task.id).idempotent, true);
});
