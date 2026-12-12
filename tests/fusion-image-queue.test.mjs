import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { handleImageWorkbench, hasPendingCanvas } from '../integrations/images/index.mjs';
import { scheduleResource, schedulerState } from '../server/resource-queue.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
async function until(fn) {
  for (let index = 0; index < 400; index++) { const value = fn(); if (value) return value; await delay(10); }
  throw Error('queue fixture timed out');
}
async function listen(handler) {
  const server = createServer(handler).listen(0, '127.0.0.1'); await once(server, 'listening');
  return { server, base: 'http://127.0.0.1:' + server.address().port, close: async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } };
}
test('legacy image generation and Comfy canvas honor the shared queue and never start a canceled waiting request', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'moshu-fusion-image-'));
  let receivedImages = 0, receivedComfy = 0, active = 0, peak = 0, releaseRemote;
  const remoteGate = new Promise(resolve => { releaseRemote = resolve; });
  const remote = await listen(async (req, res) => {
    if (req.url === '/v1/images/generations') {
      receivedImages++; active++; peak = Math.max(peak, active);
      for await (const ignored of req) {}
      await remoteGate; active--;
      res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ data: [{ b64_json: png.toString('base64') }] })); return;
    }
    if (req.url === '/prompt') {
      receivedComfy++; for await (const ignored of req) {}
      res.end(JSON.stringify({ prompt_id: 'fixture-prompt' })); return;
    }
    if (req.url === '/history/fixture-prompt') { res.end(JSON.stringify({ 'fixture-prompt': { status: { completed: true }, outputs: {} } })); return; }
    res.writeHead(404); res.end();
  });
  const context = { dataDir: directory, baseUrl: remote.base + '/v1', comfyUrl: remote.base, model: 'fixture', apiKey: 'fixture', proxyUrl: '', modelProxyUrl: '', projectExists: () => true,
    async saveImage({ projectId }) { return { id: 'fixture-' + projectId, url: '/fixture.png' }; } };
  const local = await listen(async (req, res) => { if (!await handleImageWorkbench(req, res, context)) { res.writeHead(404); res.end(); } });
  t.after(async () => { releaseRemote(); await until(() => schedulerState().running === 0); await local.close(); await remote.close(); await rm(directory, { recursive: true, force: true }); });
  const post = async (path, input = {}) => { const response = await fetch(local.base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }); assert.ok(response.ok); return response.json(); };
  const first = await post('/studio/model/api/generation-tasks?project=p1', { prompt: 'First image' });
  const second = await post('/studio/model/api/generation-tasks?project=p2', { prompt: 'Second image' });
  await until(() => receivedImages === 2);
  const third = await post('/studio/model/api/generation-tasks?project=p3', { prompt: 'Never generate' });
  await post('/studio/model/api/generation-tasks/' + third.taskId + '/cancel?project=p3');
  const canvas = post('/studio/comfy/remote/p4/prompt', { prompt: { 1: { class_type: 'SaveImage', inputs: {} } } });
  await delay(35);
  assert.equal(receivedComfy, 0); assert.equal(receivedImages, 2); assert.equal(schedulerState().running, 2);
  assert.equal(hasPendingCanvas('p4'), true);
  releaseRemote(); assert.equal((await canvas).prompt_id, 'fixture-prompt');
  // Returning the remote receipt must not release its generation slot early.
  assert.ok(schedulerState().running >= 1); assert.equal(hasPendingCanvas('p4'), true);
  await until(() => schedulerState().running === 0);
  assert.equal(hasPendingCanvas('p4'), false); assert.equal(receivedImages, 2); assert.equal(peak, 2);
  for (const [project, result] of [['p1', first], ['p2', second]]) {
    const response = await fetch(local.base + '/studio/model/api/conversations/' + result.conversationId + '?project=' + project);
    assert.equal((await response.json()).conversation.tasks[0].status, 'succeeded');
  }
});
