import test from 'node:test';
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { Server } from '@modelcontextprotocol/server';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { withPluginTools, callPlugin, discoverPlugin } from '../server/mcp.mjs';

async function until(fn) { for (let index = 0; index < 100; index++) { if (fn()) return; await delay(10); } throw Error('MCP fixture timeout'); }
test('MCP v2 client discovers and calls the existing stdio plugin across the wire boundary', async () => {
  const client = new Client({ name: 'v2-compatibility', version: '1' });
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../server/time-plugin.mjs', import.meta.url))], stderr: 'ignore', maxBufferSize: 2 * 1024 * 1024 }));
    const tools = await client.listTools(); assert.equal(tools.tools[0].name, 'local_time');
    const result = await client.callTool({ name: 'local_time', arguments: {} }, { timeout: 2000 });
    assert.equal(result.content[0].type, 'text');
  } finally { await client.close(); }
});

export async function mcpFixture(t, handler, listHandler) {
  const sessions = new Map(), servers = new Set();
  const http = createServer(async (req, res) => {
    try {
      let transport = sessions.get(req.headers['mcp-session-id']);
      if (!transport) {
        const server = new Server({ name: 'v2-fixture', version: '1' }, { capabilities: { tools: {} } }); servers.add(server);
        server.setRequestHandler('tools/list', listHandler || (request => ({ tools: [{ name: request.params?.cursor ? 'second' : 'first', inputSchema: { type: 'object', properties: {} } }], ...(request.params?.cursor ? {} : { nextCursor: 'next' }) })));
        server.setRequestHandler('tools/call', handler);
        transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: randomUUID, enableJsonResponse: true,
          onsessioninitialized: id => sessions.set(id, transport) });
        await server.connect(transport);
      }
      await transport.handleRequest(req, res);
    } catch(error) { if (!res.headersSent) res.writeHead(500); res.end(); }
  }).listen(0, '127.0.0.1'); await once(http, 'listening');
  t.after(async () => { await Promise.allSettled([...servers].map(server => server.close())); http.closeAllConnections(); await new Promise(resolve => http.close(resolve)); });
  return 'http://127.0.0.1:' + http.address().port;
}
test('MCP v2 HTTP retains explicit page reads, tool calls, timeout and cancellation', async t => {
  let active = 0, canceled = 0;
  const url = await mcpFixture(t, async (request, ctx) => {
    if (request.params.name === 'first') return { content: [{ type: 'text', text: 'ok' }] };
    active++;
    await new Promise(resolve => ctx.mcpReq.signal.addEventListener('abort', () => { canceled++; active--; resolve(); }, { once: true }));
    return { content: [] };
  });
  const client = new Client({ name: 'v2-http', version: '1' }, { listMaxPages: 16, enforceStrictCapabilities: true });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { redirect: 'error' } }), { timeout: 2000 });
  const page = await client.request({ method: 'tools/list', params: {} }, { timeout: 2000 });
  assert.equal(page.tools.length, 1); assert.equal(page.nextCursor, 'next');
  const all = await client.listTools(); assert.deepEqual(all.tools.map(tool => tool.name), ['first', 'second']);
  assert.equal((await client.callTool({ name: 'first', arguments: {} }, { timeout: 2000 })).content[0].text, 'ok');
  await assert.rejects(client.callTool({ name: 'second', arguments: {} }, { timeout: 40 }), error => error.data?.timeout === 40);
  await until(() => canceled === 1);
  const controller = new AbortController();
  const running = client.callTool({ name: 'second', arguments: {} }, { signal: controller.signal, timeout: 2000 });
  await until(() => active === 1); controller.abort('fixture cancel');
  await assert.rejects(running); await until(() => canceled === 2);
});

test('application MCP adapter preserves tool allowlist and forwards timeout and user cancellation in v2 position', async t => {
  let called = 0, canceled = 0;
  const url = await mcpFixture(t, async (request, ctx) => {
    called++;
    await new Promise(resolve => ctx.mcpReq.signal.addEventListener('abort', () => { canceled++; resolve(); }, { once: true }));
    return { content: [] };
  });
  const plugin = { id: 'bounded', name: 'fixture', url };
  await assert.rejects(withPluginTools([plugin], async registry => {
    assert.deepEqual([...registry.values()].map(tool => tool.name), ['second']);
    await assert.rejects(callPlugin(registry, 'plugin_0_0', {}), /未选择/);
    return callPlugin(registry, 'plugin_0_1', {});
  }, { selection: { bounded: ['second'] }, toolTimeout: 150 }), error => error.data?.timeout === 150);
  assert.equal(called, 1, 'the fixture tool was actually started before timing out');
  await until(() => canceled === 1);
  const controller = new AbortController();
  const task = withPluginTools([plugin], registry => callPlugin(registry, 'plugin_0_1', {}), { selection: { bounded: ['second'] }, signal: controller.signal });
  await until(() => called === 2); controller.abort('user stopped');
  await assert.rejects(task); await until(() => canceled === 2);
});

test('application MCP adapter rejects unsafe URLs, authenticated redirects, connection stalls and repeated pages', async t => {
  for (const url of ['file:///etc/passwd', 'https://user:password@example.test/mcp', 'https://example.test/mcp?key=secret']) {
    await assert.rejects(discoverPlugin({ id: 'invalid', name: 'invalid', url }), /地址/);
  }
  let redirected = 0;
  const destination = createServer((req, res) => { redirected++; res.end(); }).listen(0, '127.0.0.1'); await once(destination, 'listening');
  const redirect = createServer((req, res) => { res.writeHead(302, { Location: 'http://127.0.0.1:' + destination.address().port }); res.end(); }).listen(0, '127.0.0.1'); await once(redirect, 'listening');
  const stall = createServer(() => {}).listen(0, '127.0.0.1'); await once(stall, 'listening');
  t.after(async () => { for (const server of [destination, redirect, stall]) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } });
  await assert.rejects(discoverPlugin({ id: 'redirect', name: 'redirect', apiKey: 'fixture-private-key', url: 'http://127.0.0.1:' + redirect.address().port }), /无法读取/);
  assert.equal(redirected, 0);
  await assert.rejects(discoverPlugin({ id: 'stall', name: 'stall', url: 'http://127.0.0.1:' + stall.address().port }, { connectTimeout: 40 }), /无法读取/);
  let pages = 0;
  const url = await mcpFixture(t, () => ({ content: [] }), () => { pages++; return { tools: [{ name: 'same', inputSchema: { type: 'object' } }], nextCursor: 'repeated' }; });
  await assert.rejects(discoverPlugin({ id: 'pages', name: 'pages', url }), /无法读取/);
  assert.equal(pages, 2);
});
