import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocketServer } from 'ws';
import { createComfyProgress, watchComfy } from '../comfy-events.mjs';
import { runImage } from '../engine.mjs';
import { workflowProgress } from '../../../public/workflow-progress.js';

const event = (type, data = {}) => ({ type, data: { prompt_id: 'p', ...data } });

test('Comfy progress counts caches and sequential nodes, preserves step percentages and stops below 100 until saved', () => {
  const tracker = createComfyProgress({ promptId: 'p', nodeIds: ['a', 'b', 'c', 'd'] });
  assert.equal(tracker.accept(event('progress', { prompt_id: 'other', node: 'a', value: 99, max: 100 })), null);
  assert.equal(tracker.accept(event('execution_start')).percent, 0);
  let p = tracker.accept(event('execution_cached', { nodes: ['a', 'a', 'not-in-graph'] }));
  assert.equal(p.percent, 25);
  assert.deepEqual(p.cachedNodeIds, ['a']);
  tracker.accept(event('executing', { node: 'b' }));
  p = tracker.accept(event('progress', { node: 'b', value: 5, max: 10 }));
  assert.equal(p.nodePercent, 50);
  assert.equal(p.percent, 37);
  p = tracker.accept(event('executing', { node: 'c' }));
  assert.equal(p.nodePercent, null, 'A new node does not reuse the previous sampler percentage');
  assert.deepEqual(p.completedNodeIds, ['a', 'b']);
  assert.equal(p.percent, 50);
  assert.equal(tracker.accept(event('progress', { node: 'c', value: 4, max: 0 })).nodePercent, null);
  tracker.accept(event('executed', { node: 'c', output: {} }));
  tracker.accept(event('executing', { node: 'd' }));
  p = tracker.accept(event('executing', { node: null }));
  assert.equal(p.nodeId, '');
  assert.equal(p.phase, 'saving');
  assert.equal(p.percent, 99);
  assert.equal(tracker.accept(event('execution_success')).percent, 99);
  const view = workflowProgress({ state: 'done', progress: p }, {});
  assert.equal(view.percent, 100);
});

test('workflow view never highlights another canvas or a disconnected, stopped or completed node', () => {
  const graph = { a: { class_type: 'Sampler', _meta: { title: '采样' } } };
  const progress = { phase: 'running', nodeId: 'a', percent: 40, current: 1, total: 4, connected: true, completedNodeIds: [] };
  const job = { state: 'running', imageRequest: { workflowId: 'first' }, progress };
  let view = workflowProgress(job, { workflowId: 'first', graph });
  assert.equal(view.nodeId, 'a');
  assert.equal(view.nodePercent, 25);
  assert.match(view.percentLabel, /按节点估算/);
  view = workflowProgress(job, { workflowId: 'second', graph });
  assert.equal(view.nodeId, '');
  assert.equal(view.matchesWorkflow, false);
  for (const changed of [
    { state: 'stopped' }, { state: 'failed' }, { state: 'uncertain' },
    { stopping: true }, { progress: { ...progress, connected: false } },
    { progress: { ...progress, phase: 'saving' } },
  ]) {
    view = workflowProgress({ ...job, ...changed }, { workflowId: 'first', graph });
    assert.equal(view.nodeId, '');
    assert.notEqual(view.percent, 100);
  }
  view = workflowProgress({ ...job, state: 'failed', progress: { ...progress, phase: 'failed' } }, { workflowId: 'first', graph });
  assert.equal(view.failedNodeId, 'a');
  view = workflowProgress({ state: 'queued' });
  assert.equal(view.percent, 0);
  assert.equal(view.nodePercent, null);
});

test('failure and interruption cannot be replaced by a trailing completion signal', () => {
  for (const type of ['execution_error', 'execution_interrupted']) {
    const tracker = createComfyProgress({ promptId: 'p', nodeIds: ['a', 'b'] });
    tracker.accept(event('executing', { node: 'b' }));
    const failed = tracker.accept(event(type, { node_id: 'b', executed: ['a'] }));
    assert.equal(failed.nodeId, 'b');
    assert.equal(failed.percent, 50);
    assert.equal(tracker.accept(event('executing', { node: null })), null);
    assert.equal(tracker.accept(event('execution_success')), null);
    assert.equal(tracker.snapshot().phase, type === 'execution_error' ? 'failed' : 'stopped');
  }
});

test('resuming a receipt preserves previously confirmed progress while waiting for a new node event', () => {
  const tracker = createComfyProgress({ promptId: 'p', nodeIds: ['a', 'b'], initial: {
    phase: 'running', nodeId: '', current: null, total: null,
    completedNodeIds: ['a'], cachedNodeIds: ['a'], percent: 70, connected: false,
  } });
  assert.equal(tracker.snapshot().percent, 70);
  assert.equal(tracker.connection(true).nodeId, '');
  const resumed = tracker.accept(event('progress', { node: 'b', value: 7, max: 10 }));
  assert.equal(resumed.percent, 85);
  assert.deepEqual(resumed.completedNodeIds, ['a']);
});

test('Comfy progress recovers connection without presenting stale current nodes and preserves observed completion', async t => {
  const remote = createServer((req, res) => res.end('{}'));
  const wss = new WebSocketServer({ server: remote });
  const clients = [];
  wss.on('connection', client => { clients.push(client); });
  remote.listen(0, '127.0.0.1');
  await once(remote, 'listening');
  const values = [];
  const close = watchComfy({ url: 'http://127.0.0.1:' + remote.address().port, clientId: 'client', promptId: 'p', nodeIds: ['a', 'b'], onProgress: p => values.push(p) });
  t.after(() => { close(); for (const client of clients) client.terminate(); wss.close(); remote.closeAllConnections(); remote.close(); });
  await close.ready;
  clients[0].send(JSON.stringify(event('executing', { node: 'a' })));
  await delay(30);
  assert.equal(values.at(-1).nodeId, 'a');
  clients[0].terminate();
  for (let i = 0; i < 100 && clients.length < 2; i++) await delay(30);
  assert.equal(clients.length, 2, 'The watcher reconnects after an unexpected close');
  assert.ok(values.some(p => p.connected === false));
  assert.equal(values.at(-1).nodeId, '', 'A reconnection must wait for a fresh current-node event');
  clients[1].send(JSON.stringify(event('executing', { node: 'b' })));
  clients[1].send(JSON.stringify(event('progress', { node: 'b', value: 2, max: 8 })));
  await delay(30);
  assert.equal(values.at(-1).nodeId, 'b');
  assert.equal(values.at(-1).nodePercent, 25);
});

test('workflow subscribes before prompt submission and captures early cached/progress events', async t => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
  const values = [];
  let client, payload;
  const remote = createServer(async (req, res) => {
    if (req.url === '/prompt') {
      payload = JSON.parse(await new Response(req).text());
      assert.ok(client, 'WebSocket is already connected when prompt submission arrives');
      client.send(JSON.stringify(event('execution_start')));
      client.send(JSON.stringify(event('execution_cached', { nodes: ['a'] })));
      client.send(JSON.stringify(event('executing', { node: 'b' })));
      client.send(JSON.stringify(event('progress', { node: 'b', value: 7, max: 10 })));
      await delay(35);
      return res.end(JSON.stringify({ prompt_id: 'p' }));
    }
    if (req.url === '/history/p') return res.end(JSON.stringify({ p: { status: { completed: true }, outputs: { b: { images: [{ filename: 'done.png' }] } } } }));
    if (req.url.startsWith('/view?')) return res.end(png);
    res.writeHead(404); res.end('{}');
  });
  const wss = new WebSocketServer({ server: remote });
  wss.on('connection', (socket, req) => { client = socket; client.clientId = new URL(req.url, 'http://local').searchParams.get('clientId'); });
  remote.listen(0, '127.0.0.1');
  await once(remote, 'listening');
  t.after(() => { client?.terminate(); wss.close(); remote.closeAllConnections(); remote.close(); });
  const result = await runImage({
    engine: 'comfy', prompt: 'test image',
    workflow: { a: { class_type: 'Source', inputs: {} }, b: { class_type: 'SaveImage', inputs: { images: ['a', 0] } } },
  }, { comfyUrl: 'http://127.0.0.1:' + remote.address().port, proxyUrl: '', onProgress: p => values.push(p) });
  assert.equal(payload.client_id, client.clientId);
  assert.ok(values.some(p => p.nodeId === 'b' && p.nodePercent === 70 && p.percent === 85));
  assert.ok(values.some(p => p.phase === 'saving' && p.percent === 99));
  assert.ok(values.every(p => p.percent !== 100));
  assert.deepEqual(result.buffer, png);
});
