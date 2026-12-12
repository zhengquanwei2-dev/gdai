import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as pause } from 'node:timers/promises';
import { observationDetails } from '../public/model-inspector.js';

test('a chat stores provider usage from the trailing SSE frame, exposes public summaries, and records honest batch/abort metrics', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'moshu-meter-'));
  process.env.MOSHU_DATA = dir;
  const store = await import('../server/store.mjs');
  const { submit, stopTask } = await import('../server/tasks.mjs');
  let mode = 'stream';
  const inputs = [];
  const usage = {
    prompt_tokens: 20,
    completion_tokens: 5,
    total_tokens: 25,
    prompt_tokens_details: { cached_tokens: 3 },
    completion_tokens_details: { reasoning_tokens: 2 },
  };
  const remote = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks));
    inputs.push(body);
    if (mode === 'auto' && !body.stream) {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(
        JSON.stringify({
          model: 'routing-model',
          usage: { prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 },
          choices: [
            {
              message: {
                role: 'assistant',
                content: JSON.stringify({ steps: ['chat'], prompt: '' }),
              },
            },
          ],
        }),
      );
    }
    if (mode === 'fail') {
      res.writeHead(503, { 'content-type': 'application/json' });
      return res.end('{"error":{"message":"unavailable"}}');
    }
    if (mode === 'batch' && body.stream_options) {
      res.writeHead(400);
      return res.end('unknown field stream_options');
    }
    if (mode === 'batch' && body.stream) {
      res.writeHead(400);
      return res.end('stream not supported');
    }
    if (mode === 'batch') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(
        JSON.stringify({
          model: 'actual-batch',
          choices: [
            {
              message: {
                role: 'assistant',
                content: '批次回复',
                reasoning_content: 'SECRET_RAW',
              },
            },
          ],
        }),
      );
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const frame = (payload) =>
      res.write('data: ' + JSON.stringify(payload) + '\n\n');
    frame({
      model: 'actual-a',
      choices: [
        {
          delta: {
            reasoning_content: 'SECRET_RAW',
            reasoning_summary: '已比较可选方案',
          },
        },
      ],
    });
    await pause(35);
    frame({ choices: [{ delta: { content: '第一段' } }] });
    if (mode === 'tail') {
      await pause(10);
      frame({ choices: [{ delta: { content: '尾段' } }] });
      await pause(1000);
    }
    if (mode === 'stop') return;
    frame({ choices: [{ delta: {}, finish_reason: 'stop' }] });
    frame({ choices: [], usage });
    res.end('data: [DONE]\n\n');
  }).listen(0, '127.0.0.1');
  await once(remote, 'listening');
  t.after(async () => {
    remote.closeAllConnections();
    await new Promise((r) => remote.close(r));
    store.db.close();
    await rm(dir, { recursive: true, force: true });
  });
  const s = store.settings();
  s.chat = {
    baseUrl: 'http://127.0.0.1:' + remote.address().port,
    model: 'configured-alias',
    apiKey: '',
  };
  store.saveSettings(s);
  const p = store.newProject(),
    task = (id) => store.project(p.id).tasks.find((v) => v.id === id);
  async function waitFor(id, pred) {
    for (let i = 0; i < 250; i++) {
      const v = task(id);
      if (pred(v)) return v;
      await pause(25);
    }
    throw Error('task timeout');
  }
  const start = () => submit(p.id, { mode: 'chat', content: '测试' + mode }).id;
  const first = await waitFor(start(), (v) => v.state === 'done');
  const r = first.modelObservation.rounds[0];
  assert.deepEqual(r.usage, {
    input: 20,
    output: 5,
    total: 25,
    cached: 3,
    reasoning: 2,
  });
  assert.equal(r.model, 'actual-a');
  assert.ok(r.firstTextAt >= r.startedAt + 20);
  assert.equal(r.summary, '已比较可选方案');
  assert.equal(r.status, 'done');
  assert.equal(inputs[0].stream_options.include_usage, true);
  assert.match(observationDetails(first), /actual-a/);
  mode = 'batch';
  const batch = await waitFor(start(), (v) => v.state === 'done');
  const batchRound = batch.modelObservation.rounds[0];
  assert.equal(batchRound.delivery, 'batch');
  assert.equal(batchRound.firstTextAt, undefined);
  assert.equal(batchRound.usage, undefined);
  assert.match(observationDetails(batch), /不适用/);
  mode = 'auto';
  const beforeAuto = inputs.length;
  const auto = await waitFor(
    submit(p.id, { mode: 'auto', content: '测试自动分配' }).id,
    (v) => v.state === 'done',
  );
  assert.deepEqual(
    auto.modelObservation.rounds.map((r) => r.phase),
    ['reply'],
  );
  assert.equal(inputs.length - beforeAuto, 1, 'ordinary auto answer uses one model request');
  assert.match(observationDetails(auto), /<dt>总 Tokens<\/dt><dd>25<\/dd>/);
  mode = 'tail';
  const tailId = start();
  const tail = await waitFor(tailId, (v) => v.state === 'running' && v.partial === '第一段尾段');
  assert.equal(tail.state, 'running');
  await waitFor(tailId, (v) => v.state === 'done');
  mode = 'stop';
  const id = start();
  await waitFor(id, (v) => v.partial === '第一段');
  stopTask(p.id, id);
  const stopped = await waitFor(id, (v) => v.state === 'stopped');
  assert.equal(stopped.modelObservation.rounds[0].status, 'stopped');
  assert.equal(stopped.modelObservation.rounds[0].usage, undefined);
  mode = 'fail';
  const failed = await waitFor(start(), (v) => v.state === 'failed');
  assert.equal(failed.modelObservation.rounds[0].status, 'failed');
  assert.ok(failed.modelObservation.finishedAt);
  assert.doesNotMatch(JSON.stringify(store.project(p.id)), /SECRET_RAW/);
  assert.doesNotMatch(
    JSON.stringify(store.db.prepare('SELECT checkpoint FROM tasks').all()),
    /SECRET_RAW/,
  );
  assert.match(
    observationDetails({
      ...first,
      modelObservation: { ...first.modelObservation, rounds: [r, batchRound] },
    }),
    /25（部分）/,
  );
});
