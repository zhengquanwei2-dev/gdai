import { Server } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
const server = new Server(
  { name: '项目时钟', version: '1.0.0' },
  { capabilities: { tools: {} } },
);
server.setRequestHandler('tools/list', () => ({
  tools: [
    {
      name: 'local_time',
      description: '查询本机当前日期、时间和时区。',
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}));
server.setRequestHandler('tools/call', (request) => {
  if (request.params.name !== 'local_time') throw Error('未知工具');
  return { content: [{ type: 'text', text: new Date().toString() }] };
});
serveStdio(() => server);
