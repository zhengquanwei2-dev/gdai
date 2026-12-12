import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { Server } from '@modelcontextprotocol/server';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { readModelStream } from '../server/model-stream.mjs';

const temp = await mkdtemp(join(tmpdir(), 'moshu-lifecycle-'));
process.env.MOSHU_DATA = temp;
const store = await import('../server/store.mjs');
const { submit, stopTask, retry } = await import('../server/tasks.mjs');
const { subscribe } = await import('../server/task-events.mjs');
const { discoverPlugin, pluginChat, completion } = await import(
  '../server/providers.mjs'
);
async function listen(fn) {
  const server = createServer(fn).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    async close() {
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}
async function until(fn) {
  for (let i = 0; i < 250; i++) {
    const value = fn();
    if (value) return value;
    await delay(25);
  }
  throw Error('等待测试条件超时');
}
const row = (id) => store.single('tasks', id);
const cp = (id) => JSON.parse(row(id).checkpoint);
const chunk = (delta) =>
  'data: ' + JSON.stringify({ choices: [{ index: 0, delta }] }) + '\n\n';

test('split UTF-8 model chunks assemble visible text and tool argument fragments', async () => {
  const source =
    chunk({ content: '你好' }) +
    chunk({
      tool_calls: [
        {
          index: 0,
          id: 'one',
          function: { name: 'lookup', arguments: '{"a"' },
        },
      ],
    }) +
    chunk({ tool_calls: [{ index: 0, function: { arguments: ':1}' } }] }) +
    'data: [DONE]\n\n';
  const bytes = Buffer.from(source);
  const response = new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 3)
          c.enqueue(bytes.subarray(i, i + 3));
        c.close();
      },
    }),
  );
  const partial = [];
  const message = await readModelStream(response, (s) => partial.push(s));
  assert.deepEqual(partial, ['你好']);
  assert.deepEqual(message.tool_calls[0].function, {
    name: 'lookup',
    arguments: '{"a":1}',
  });
  await assert.rejects(
    readModelStream(new Response(chunk({ content: '部分文字' })), () => {}),
    /中断/,
  );
});

test('stop a chat preserves partial content, replays only this project and resumes the same task', async (t) => {
  let finish = false;
  const remote = await listen(async (req, res) => {
    for await (const _ of req) {
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(chunk({ content: '已收到' }));
    if (finish) res.end(chunk({ content: '结尾' }) + 'data: [DONE]\n\n');
  });
  t.after(() => remote.close());
  const s = store.settings();
  s.chat = { baseUrl: remote.url, model: 'fixture', apiKey: '' };
  store.saveSettings(s);
  const p = store.newProject(),
    other = store.newProject();
  const service = await listen((req, res) => subscribe(req, res, p.id));
  t.after(() => service.close());
  const task = submit(p.id, { mode: 'chat', content: '聊天流' });
  await until(() => cp(task.id).partial === '已收到');
  assert.throws(() => stopTask(other.id, task.id), /不存在/);
  const cursor = store.db
    .prepare('SELECT max(seq) AS seq FROM task_events WHERE projectId=?')
    .get(p.id).seq;
  stopTask(p.id, task.id);
  await until(() => row(task.id).state === 'stopped');
  assert.equal(cp(task.id).partial, '已收到');
  assert.ok(cp(task.id).steps.some((s) => s.label === '正在回复'));
  const request = new AbortController();
  const response = await fetch(service.url, {
    headers: { 'last-event-id': String(cursor) },
    signal: request.signal,
  });
  const first = await response.body.getReader().read();
  assert.match(Buffer.from(first.value).toString(), new RegExp(task.id));
  request.abort();
  assert.equal(store.project(p.id).messages.length, 1);
  finish = true;
  retry(p.id, task.id);
  await until(() => row(task.id).state === 'done');
  assert.equal(store.project(p.id).messages.at(-1).content, '已收到结尾');
  assert.equal(store.project(p.id).tasks.length, 1);
});

test('stop an in-flight image keeps the first output and skips the next, retry generates only the missing one', async (t) => {
  let sent = 0,
    release;
  const unblock = new Promise((r) => (release = r));
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=';
  const remote = await listen(async (req, res) => {
    for await (const _ of req) {
    }
    sent++;
    if (sent === 1) await unblock;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ data: [{ b64_json: png }] }));
  });
  t.after(() => {
    release();
    return remote.close();
  });
  const s = store.settings();
  s.image = { baseUrl: remote.url, model: 'fixture', apiKey: 'test-key' };
  store.saveSettings(s);
  const p = store.newProject();
  const task = submit(p.id, {
    mode: 'image',
    content: '一张图',
    options: { imageEditor: true, quantity: 2, width: 1024, height: 1024 },
  });
  await until(() => sent === 1);
  stopTask(p.id, task.id);
  release();
  await until(() => row(task.id).state === 'stopped');
  const asset = store.project(p.id).assets[0];
  assert.equal(asset.metadata.source.taskId, task.id);
  assert.equal(asset.metadata.width, 1);
  assert.equal(sent, 1);
  retry(p.id, task.id);
  await until(() => row(task.id).state === 'done');
  assert.equal(store.project(p.id).assets.length, 2);
  assert.equal(sent, 2);
});

test('detaching from a running workflow leaves the cloud task intact and resumes by receipt', async (t) => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=',
    'base64',
  );
  const paths = [];
  const gpu = await listen((req, res) => {
    paths.push(req.url);
    if (req.url === '/prompt')
      return res.end(JSON.stringify({ prompt_id: 'ours' }));
    if (req.url === '/history/ours')
      return res.end(
        JSON.stringify({
          ours: {
            status: { completed: true },
            outputs: { 2: { images: [{ filename: 'output.png' }] } },
          },
        }),
      );
    if (req.url.startsWith('/view?')) return res.end(png);
    res.writeHead(404);
    res.end();
  });
  t.after(() => gpu.close());
  const s = store.settings();
  s.comfy = { baseUrl: gpu.url, proxyUrl: '' };
  store.saveSettings(s);
  const p = store.newProject();
  const task = submit(p.id, {
    mode: 'comfy',
    content: '读取项目图片',
    options: {
      workflow: {
        1: { class_type: 'LoadImage', inputs: { image: 'in.png' } },
        2: { class_type: 'SaveImage', inputs: { images: ['1', 0] } },
      },
    },
  });
  await until(() => cp(task.id).comfyReceipt);
  stopTask(p.id, task.id);
  await until(() => row(task.id).state === 'stopped');
  retry(p.id, task.id);
  await until(() => row(task.id).state === 'done');
  assert.equal(paths.filter((x) => x === '/prompt').length, 1);
  assert.equal(paths.includes('/interrupt'), false);
  assert.equal(store.project(p.id).assets.length, 1);
});

test('MCP discovery includes later pages and only selected original tool names reach the model', async (t) => {
  let calls = 0;
  const mcp = await listen(async (req, res) => {
    const sdk = new Server(
      { name: 'paged', version: '1.0.0' },
      { capabilities: { tools: {} } },
    );
    sdk.setRequestHandler('tools/list', (r) => ({
      tools: [
        {
          name: r.params?.cursor ? 'second' : 'first',
          inputSchema: { type: 'object' },
        },
      ],
      ...(r.params?.cursor ? {} : { nextCursor: 'more' }),
    }));
    sdk.setRequestHandler('tools/call', (r) => {
      calls++;
      assert.equal(r.params.name, 'second');
      return { content: [{ type: 'text', text: '工具结果' }] };
    });
    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await sdk.connect(transport);
    await transport.handleRequest(req, res);
    res.on('close', () => sdk.close());
  });
  t.after(() => mcp.close());
  const plugin = { id: 'paged', name: '分页插件', url: mcp.url };
  assert.deepEqual(
    (await discoverPlugin(plugin)).tools.map((t) => t.name),
    ['first', 'second'],
  );
  const wire = [];
  const llm = await listen(async (req, res) => {
    const data = await new Response(req).json();
    wire.push(data);
    const message =
      wire.length === 1
        ? {
            role: 'assistant',
            tool_calls: [
              {
                id: 'call',
                type: 'function',
                function: {
                  name: data.tools[0].function.name,
                  arguments: '{}',
                },
              },
            ],
          }
        : { role: 'assistant', content: '完成' };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message }] }));
  });
  t.after(() => llm.close());
  const notes = [];
  const answer = await pluginChat(
    { baseUrl: llm.url, model: 'test' },
    [{ role: 'user', content: '测试' }],
    [plugin],
    (s) => notes.push(s),
    { selection: { paged: ['second'] } },
  );
  assert.equal(answer, '完成');
  assert.equal(calls, 1);
  assert.equal(wire[0].tools.length, 1);
  assert.ok(notes.some((n) => n.includes('已完成') && n.includes('second')));
});

test('explicit upstream streaming rejection falls back once to a normal completion', async (t) => {
  const calls = [];
  const remote = await listen(async (req, res) => {
    const payload = await new Response(req).json();
    calls.push(payload);
    if (payload.stream) {
      res.writeHead(400);
      res.end('stream is not supported');
      return;
    }
    res.end(
      JSON.stringify({
        choices: [{ message: { role: 'assistant', content: '完整结果' } }],
      }),
    );
  });
  t.after(() => remote.close());
  const out = await completion(
    { baseUrl: remote.url, model: 'test' },
    { messages: [] },
    { onPartial: () => {} },
  );
  assert.equal(out.content, '完整结果');
  assert.equal(calls.length, 2);
});

test.after(async () => {
  store.db.close();
  await rm(temp, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100,
  });
});
