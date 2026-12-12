import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

// Keep URL/credential boundaries outside the transport. A plugin cannot redirect
// an authenticated MCP request to a different service.
function pluginUrl(value) {
  let url; try { url = new URL(value); } catch { throw Error('插件地址无效'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw Error('插件地址必须是不含凭据或查询参数的 HTTP(S) 地址');
  return url;
}

export async function withPluginTools(
  plugins,
  run,
  { selection = {}, onProgress, signal, connectTimeout = 12000, toolTimeout = 60000 } = {},
) {
  const clients = [],
    registry = new Map(), pendingCancellations = new Set();
  try {
    for (const [i, p] of plugins.entries()) {
      const client = new Client({ name: 'moshu-studio', version: '0.2.0' }, { enforceStrictCapabilities: true, listMaxPages: 64 });
      clients.push(client);
      const bundled = /^builtin:studio-(data|text|design|units)$/.exec(p.url);
      const transport = bundled
        ? new StdioClientTransport({
            command: process.execPath,
            args: [fileURLToPath(new URL('./studio-plugin.mjs', import.meta.url)), bundled[1]],
            stderr: 'ignore', maxBufferSize: 2 * 1024 * 1024,
          })
        :
        p.url === 'builtin:project-time'
          ? new StdioClientTransport({
              command: process.execPath,
              args: [
                fileURLToPath(new URL('./time-plugin.mjs', import.meta.url)),
              ],
              stderr: 'ignore', maxBufferSize: 2 * 1024 * 1024,
            })
          : new StreamableHTTPClientTransport(pluginUrl(p.url),{requestInit:{headers:{...(p.apiKey?{Authorization:'Bearer '+p.apiKey}:{}),...(p.headers||{})},redirect:'error'}});
      const send = transport.send.bind(transport);
      transport.send = (message, ...args) => {
        const sent = send(message, ...args);
        if (message.method === 'notifications/cancelled') {
          pendingCancellations.add(sent);
          sent.then(() => pendingCancellations.delete(sent), () => pendingCancellations.delete(sent));
        }
        return sent;
      };
      const tools = [];
      try {
        signal?.throwIfAborted();
        await client.connect(transport, { timeout: connectTimeout, signal });
        let cursor, pages = 0;
        const cursors = new Set();
        do {
          if (++pages > 64) throw Error('工具清单分页过多');
          const page = await client.request({ method: 'tools/list', params: cursor ? { cursor } : {} }, {
            timeout: connectTimeout,
            signal,
          });
          tools.push(...page.tools);
          cursor = page.nextCursor;
          if (cursor && cursors.has(cursor))
            throw Error('工具清单重复返回同一页');
          cursors.add(cursor);
          if (tools.length > 4096) throw Error('工具清单过大');
        } while (cursor);
      } catch (err) {
        signal?.throwIfAborted();
        if (!onProgress)
          throw Error('无法读取插件「' + p.name + '」的工具清单。');
        throw Error('插件「'+p.name+'」暂时不可用。请检查服务和鉴权，或明确选择不使用插件继续。');
      }
      for (const [n, t] of tools.entries()) {
        if (Array.isArray(selection[p.id]) && !selection[p.id].includes(t.name))
          continue;
        registry.set('plugin_' + i + '_' + n, {
          client,
          signal,
          timeout: toolTimeout,
          name: t.name,
          displayName: t.title || t.name,
          title: p.name + ' / ' + t.name,
          schema: t.inputSchema || { type: 'object', properties: {} },
          description: t.description || t.name,
        });
      }
    }
    return await run(registry);
  } finally {
    // v2 rejects a timed-out request before its cancellation POST finishes.
    // Closing immediately aborts that POST and leaves the remote tool running.
    if (pendingCancellations.size) {
      let timer;
      try { await Promise.race([Promise.allSettled([...pendingCancellations]), new Promise(resolve => { timer = setTimeout(resolve, 1000); })]); }
      finally { clearTimeout(timer); }
    }
    await Promise.allSettled(clients.map((c) => c.close()));
  }
}

export async function discoverPlugin(plugin, options = {}) {
  return withPluginTools([plugin], (registry) => {
    const tools = Array.from(registry.values(), (tool) => ({
      name: tool.name,
      title: tool.displayName,
      description: tool.description,
    }));
    return { tools, total: tools.length };
  }, options);
}

export async function callPlugin(registry, name, args, onProgress = () => {}) {
  const tool = registry.get(name);
  if (!tool) throw Error('本轮未选择这个插件工具');
  onProgress('正在调用 ' + tool.title);
  const result = await tool.client.callTool(
    { name: tool.name, arguments: args },
    { signal: tool.signal, timeout: tool.timeout },
  );
  onProgress((result.isError ? '工具返回错误 ' : '工具已完成 ') + tool.title);
  return JSON.stringify({
    isError: !!result.isError,
    content: result.content,
  }).slice(0, 40000);
}

export const toolSchema = ([name, t]) => ({
  name,
  description: t.description,
  parameters: t.schema,
});

export async function runWithCodingPlugins(
  plugins,
  progress,
  run,
  options = {},
) {
  if (!plugins.length) return run(null);
  return withPluginTools(
    plugins,
    async (registry) => {
      const token = randomBytes(32).toString('hex');
      const server = createServer(async (req, res) => {
        if (
          req.method !== 'POST' ||
          req.url !== '/' ||
          req.headers.authorization !== 'Bearer ' + token
        ) {
          res.writeHead(403);
          res.end();
          return;
        }
        try {
          let size = 0;
          const chunks = [];
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 256 * 1024) throw Error('插件输入过大');
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString());
          const result = await callPlugin(
            registry,
            body.name,
            body.arguments || {},
            progress,
          );
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(result);
        } catch (error) {
          res.writeHead(400);
          res.end(
            JSON.stringify({ error: String(error.message).slice(0, 360) }),
          );
        }
      });
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        return await run({
          url: 'http://127.0.0.1:' + server.address().port + '/',
          token,
          tools: Array.from(registry, toolSchema),
        });
      } finally {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
      }
    },
    { ...options, onProgress: progress },
  );
}

