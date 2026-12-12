import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

test('cancelled queued chat, speech and workflow assistant jobs leave the scheduler immediately and retries enqueue once', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'moshu-queue-cancel-')); process.env.MOSHU_DATA = dir;
  process.env.MOSHU_MAX_CONCURRENCY = '2';
  const store = await import('../server/store.mjs');
  const registry = await import('../server/provider-registry.mjs');
  const tasks = await import('../server/tasks.mjs'), speech = await import('../server/speech.mjs');
  const assistant = await import('../server/workflow-assistant-jobs.mjs');
  const { scheduleResource, schedulerState } = await import('../server/resource-queue.mjs');
  let requests = 0, assistantCalls = 0, release;
  const upstream = createServer(async (req, res) => {
    for await (const _ of req) {}
    requests++;
    if (req.url.endsWith('/audio/speech')) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' }); res.end(Buffer.concat([Buffer.from('ID3'), Buffer.alloc(100)]));
    } else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: '完成' } }] })); }
  }).listen(0, '127.0.0.1'); await once(upstream, 'listening');
  const api = createServer(async (req, res) => {
    try { if (await registry.handleProviderApi(req, res, new URL(req.url, 'http://localhost'))) return; res.writeHead(404); res.end(); }
    catch (error) { res.writeHead(error.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: error.message })); }
  }).listen(0, '127.0.0.1'); await once(api, 'listening');
  const until = async check => { for (let i = 0; i < 200; i++) { if (check()) return; await delay(15); } throw Error('queue fixture timed out'); };
  t.after(async () => {
    release?.(); await until(() => schedulerState().running === 0 && schedulerState().queued === 0);
    upstream.closeAllConnections(); api.closeAllConnections();
    await Promise.all([new Promise(resolve => upstream.close(resolve)), new Promise(resolve => api.close(resolve))]);
    store.db.close(); await rm(dir, { recursive: true, force: true });
  });
  const response = await fetch('http://127.0.0.1:' + api.address().port + '/api/providers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Queue fixture', baseUrl: 'http://127.0.0.1:' + upstream.address().port + '/v1', capabilities: ['chat', 'speech'], models: [{ id: 'fixture', capabilities: ['chat', 'speech'] }] }) });
  const provider = await response.json(); assert.equal(response.status, 201);
  const selection = { providerId: provider.id, modelId: 'fixture' };
  registry.updateModelDefaults({ chat: selection, speech: selection });
  assistant.setWorkflowAssistantRunner(async () => { assistantCalls++; return { graph: {} }; });
  const project = store.newProject('Queue cancellation');
  const gate = new Promise(resolve => { release = resolve; });
  const blockers = [0, 1].map(index => scheduleResource('queue-fixture-holder-' + index, [], () => gate));
  const chat = tasks.submit(project.id, { mode: 'chat', content: '请解释排队' });
  const voice = speech.submitSpeech(project.id, { text: '排队配音' });
  const flow = assistant.submitWorkflowAssistant(project.id, { request: '规划工作流' });
  await until(() => schedulerState().queued === 3);
  tasks.stopTask(project.id, chat.id); speech.stopSpeech(project.id, voice.id); assistant.stopWorkflowAssistant(project.id, flow.id);
  assert.equal(schedulerState().queued, 0, 'cancelled jobs must not remain in the waiting count while unrelated tasks are running');
  assert.equal(schedulerState().running, 2); assert.equal(requests, 0); assert.equal(assistantCalls, 0);
  tasks.retry(project.id, chat.id); speech.retrySpeech(project.id, voice.id);
  await until(() => schedulerState().queued === 2);
  release(); await Promise.all(blockers);
  await until(() => schedulerState().running === 0 && schedulerState().queued === 0);
  assert.equal(store.single('tasks', chat.id).state, 'done');
  assert.equal(store.db.prepare('SELECT state FROM speech_tasks WHERE id=?').get(voice.id).state, 'done');
  assert.equal(assistant.workflowAssistantTask(project.id, flow.id).state, 'stopped');
  assert.equal(requests, 2, 'only the explicitly retried chat and speech requests reach their upstream');
  assert.equal(assistantCalls, 0);
});
