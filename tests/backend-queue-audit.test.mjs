import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleResource, schedulerState } from '../server/resource-queue.mjs';
import { readModelStream } from '../server/model-stream.mjs';

test('settled scheduler tasks release their ID and slot before an immediate retry', async () => {
  let runs = 0;
  assert.equal(await scheduleResource('settlement-success', ['provider:retry'], () => ++runs), 1);
  assert.equal(await scheduleResource('settlement-success', ['provider:retry'], () => ++runs), 2);
  assert.equal(runs, 2, 'a retry after await must execute, rather than return the previous result');
  assert.deepEqual(schedulerState(), { running: 0, queued: 0, limit: 2 });
});

test('failed scheduler tasks can immediately retry with the same ID', async () => {
  await assert.rejects(scheduleResource('settlement-failure', ['provider:retry'], () => {
    throw Error('fixture first attempt failed');
  }), /first attempt failed/);
  assert.equal(await scheduleResource('settlement-failure', ['provider:retry'], () => 'retried'), 'retried');
  assert.deepEqual(schedulerState(), { running: 0, queued: 0, limit: 2 });
});

const frame = (delta, extra = {}) => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta }], ...extra }) + '\n\n';
function streamingResponse(source, chunkSize = 3) {
  const bytes = Buffer.from(source);
  return new Response(new ReadableStream({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += chunkSize)
        controller.enqueue(bytes.subarray(offset, offset + chunkSize));
      controller.close();
    },
  }));
}

test('model streams stop at DONE even when subsequent content or errors share the same chunk', async () => {
  const source = frame({ content: '完整回答' }) + 'data: [DONE]\n\n'
    + frame({ content: '不应拼入的后续内容' }) + 'data: {"error":{"message":"late error"}}\n\n';
  const partials = [], frames = [];
  const result = await readModelStream(new Response(source), value => partials.push(value), value => frames.push(value));
  assert.equal(result.content, '完整回答');
  assert.deepEqual(partials, ['完整回答']);
  assert.equal(frames.length, 1);
});

test('model streams accept LF, CRLF and CR line endings across byte and UTF-8 boundaries', async t => {
  const source = ': keepalive\n\n' + frame({ content: '你好' })
    + frame({ tool_calls: [{ index: 0, id: 'lookup', function: { name: 'lookup', arguments: '{"query":' } }] })
    + frame({ tool_calls: [{ index: 0, function: { arguments: '"中文"}' } }] })
    + 'data: {"choices":[],"usage":{"total_tokens":7}}\n\ndata: [DONE]\n\n';
  for (const ending of ['\n', '\r\n', '\r']) await t.test(JSON.stringify(ending), async () => {
    const observed = [];
    const result = await readModelStream(streamingResponse(source.replaceAll('\n', ending), 1), () => {}, body => observed.push(body));
    assert.equal(result.content, '你好');
    assert.deepEqual(result.tool_calls[0].function, { name: 'lookup', arguments: '{"query":"中文"}' });
    assert.deepEqual(observed.at(-1).usage, { total_tokens: 7 });
  });
});
