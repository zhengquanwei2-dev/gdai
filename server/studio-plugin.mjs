import { Server } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { groups } from './studio-tools.mjs';
import Ajv from 'ajv';
const key = process.argv[2];
if (!Object.hasOwn(groups, key)) throw Error('未知内置插件');
const tools = groups[key];
const ajv = new Ajv();
const validators = new Map(
  tools.map((tool) => [tool.name, ajv.compile(tool.inputSchema)]),
);
const server = new Server(
  { name: 'moshu-' + key, version: '1.0.0' },
  { capabilities: { tools: {} } },
);
server.setRequestHandler('tools/list', () => ({
  tools: tools.map(({ run, ...schema }) => schema),
}));
server.setRequestHandler('tools/call', (req) => {
  const { name, arguments: args } = req.params;
  try {
    const tool = tools.find((t) => t.name === name);
    if (!tool || !validators.get(name)(args)) throw Error('参数与工具格式不符');
    const value = tool.run(args);
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return {
      content: [
        {
          type: 'text',
          text:
            text.length > 30000
              ? text.slice(0, 29950) + '\n（内容较长，已截断，请缩小输入范围）'
              : text,
        },
      ],
    };
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: error.message }] };
  }
});
serveStdio(() => server);
