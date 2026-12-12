import { Agent, createTool } from '@cline/sdk';
import { readFileSync, mkdirSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline';
import { newObservation, observeRound } from '../../server/model-observation.mjs';

// The SDK owns the actual multi-turn agent loop. The application owns model
// transport and file tools so a task cannot acquire shell access or other keys.
function completionMessages(messages, systemPrompt) {
  const converted = systemPrompt ? [{ role: 'system', content: systemPrompt }] : [];
  for (const message of messages) {
    if (message.role === 'tool') {
      for (const part of message.content) if (part.type === 'tool-result') converted.push({ role: 'tool', tool_call_id: part.toolCallId, content: JSON.stringify(part.output) });
      continue;
    }
    const content = message.content.flatMap(part => part.type === 'text' ? [{ type: 'text', text: part.text }]
      : part.type === 'image' ? [{ type: 'image_url', image_url: { url: String(part.image) } }] : []);
    const tool_calls = message.content.filter(part => part.type === 'tool-call').map(part => ({ id: part.toolCallId, type: 'function', function: { name: part.toolName, arguments: JSON.stringify(part.input) } }));
    converted.push({ role: message.role, content: content.length ? content : null, ...(tool_calls.length ? { tool_calls } : {}) });
  }
  return converted;
}
export function bridgeModel(config) {
  return { async *stream(request) {
    const meter = config.observation && observeRound(config.observation, config.onObservation, 'coding');
    meter?.attempt(false);
    try {
    const response = await fetch(config.modelUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.modelToken },
      body: JSON.stringify({ model: 'moshu-coding', stream: false, messages: completionMessages(request.messages, request.systemPrompt),
        tools: request.tools.map(tool => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } })) }),
      signal: request.signal });
    if (!response.ok) throw Error('编码模型请求失败（HTTP ' + response.status + '），请检查模型配置后继续。');
    const data = await response.json(), choice = data.choices?.[0], message = choice?.message;
    meter?.read(data, false);
    if (!message) throw Error('编码模型没有返回可识别的消息。');
    const text = typeof message.content === 'string' ? message.content : Array.isArray(message.content) ? message.content.map(part => part.text || '').join('') : '';
    if (text) yield { type: 'text-delta', text };
    for (const [index, call] of (message.tool_calls || []).entries()) {
      let input; try { input = JSON.parse(call.function.arguments || '{}'); } catch { throw Error('编码模型返回了无效工具参数，草稿已保留。'); }
      yield { type: 'tool-call-delta', index, toolCallId: call.id, toolName: call.function.name, input };
    }
    if (data.usage) yield { type: 'usage', usage: { inputTokens: data.usage.prompt_tokens || 0, outputTokens: data.usage.completion_tokens || 0,
      cacheReadTokens: data.usage.prompt_tokens_details?.cached_tokens || 0, reasoningTokenCount: data.usage.completion_tokens_details?.reasoning_tokens || 0 } };
    meter?.finish('done');
    yield { type: 'finish', reason: choice.finish_reason === 'length' ? 'max-tokens' : message.tool_calls?.length ? 'tool-calls' : 'stop' };
    } catch(error) { meter?.finish(request.signal?.aborted ? 'stopped' : 'failed'); throw error; }
  } };
}
function persistedMessages(snapshot) {
  const messages = structuredClone(snapshot.messages), answered = new Set(messages.flatMap(message => message.content.filter(part => part.type === 'tool-result').map(part => part.toolCallId)));
  // A process can stop between a write and its model-visible result. Preserve
  // the file checkpoint, but never replay an unfinished tool automatically.
  for (const message of messages) message.content = message.content.filter(part => part.type !== 'tool-call' || answered.has(part.toolCallId));
  return messages.filter(message => message.content.length);
}
export async function runAgent(config, emit, signal) {
  config.observation = newObservation(config.modelName || '编码模型');
  config.onObservation = () => emit({ modelObservation: config.observation });
  let summary = '', outcome = 'completed', agent;
  const tool = createTool({ name: 'project_files', description: 'List/read/write/delete project files, run JavaScript assertions with test_js, or invoke a selected plugin. Paths are relative to the task copy. Write complete UTF-8 files.',
    inputSchema: { type: 'object', properties: { operation: { type: 'string', enum: ['list', 'read', 'write', 'delete', 'test_js', 'plugin'] }, path: { type: 'string' }, content: { type: 'string' } }, required: ['operation'], additionalProperties: false },
    executionMode: 'sequential', retryable: false, timeoutMs: 90000,
    async execute(input, context) {
      const response = await fetch(config.toolUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.toolToken }, body: JSON.stringify(input), signal: context.signal });
      return response.json();
    } });
  const finish = createTool({ name: 'finish', description: 'Finish after changes and actual checks, or return a read-only review. Use clarification only to ask essential questions before modifying files. Report only checks actually performed.',
    inputSchema: { type: 'object', properties: { summary: { type: 'string' }, outcome: { type: 'string', enum: ['completed', 'clarification'] } }, required: ['summary'], additionalProperties: false },
    lifecycle: { completesRun: true }, executionMode: 'sequential', retryable: false,
    execute(input) { summary = String(input.summary || '').slice(0, 8000); outcome = input.outcome === 'clarification' ? 'clarification' : 'completed'; return { summary, outcome }; } });
  const save = () => {
    if (!agent || !config.sessionFile) return;
    const snapshot = agent.snapshot();
    mkdirSync(dirname(config.sessionFile), { recursive: true });
    writeFileSync(config.sessionFile + '.tmp', JSON.stringify({ version: 1, engine: 'Cline SDK 0.2.2', status: snapshot.status, messages: persistedMessages(snapshot), usage: snapshot.usage }));
    renameSync(config.sessionFile + '.tmp', config.sessionFile);
  };
  const tools = [tool, finish];
  agent = new Agent({ model: bridgeModel(config), tools, systemPrompt: config.instructions,
    agentId: config.taskId, conversationId: config.taskId, maxIterations: 40, toolExecution: 'sequential',
    completionPolicy: { requireCompletionTool: true }, logger: { debug() {}, info() {}, warn() {}, error() {} },
    hooks: { beforeModel() { save(); }, afterRun() { save(); } } });
  if (config.sessionFile && existsSync(config.sessionFile)) {
    const previous = JSON.parse(readFileSync(config.sessionFile, 'utf8'));
    if (previous.version === 1 && Array.isArray(previous.messages)) agent.restore(previous.messages);
  }
  agent.subscribe(event => {
    if (event.type === 'tool-started') emit({ progress: 'Cline 正在调用工具：' + (event.toolName || event.toolCall?.toolName || 'project_files') });
    if (event.type === 'usage-updated') emit({ usage: event.usage });
  });
  const cancel = () => agent.abort('用户停止任务');
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  try {
    if (signal?.aborted) throw Error('已停止编码，草稿已保留。');
    const content = [{ type: 'text', text: config.prompt }];
    for (const part of config.parts || []) {
      if (part.type === 'text') content.push({ type: 'text', text: part.text });
      for (const image of part.image_urls || []) content.push({ type: 'image', image });
    }
    const result = await agent.run({ id: config.taskId + ':input:' + Date.now(), role: 'user', createdAt: Date.now(), content });
    save();
    if (result.status !== 'completed') throw Error(result.status === 'aborted' ? '已停止编码，草稿已保留。' : result.error?.message || 'Cline 编码未完成，草稿已保留。');
    const { totalCost, ...usage } = result.usage;
    return { summary: summary || result.outputText, outcome, engine: 'Cline SDK 0.2.2', usage, modelObservation: config.observation, iterations: result.iterations };
  } finally { signal?.removeEventListener('abort', cancel); save(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = createInterface({ input: process.stdin }), controller = new AbortController(); let started = false;
  input.on('line', line => {
    if (!line.trim()) return;
    if (started) { if (JSON.parse(line).cancel) controller.abort(); return; }
    started = true;
    runAgent(JSON.parse(line), row => process.stdout.write(JSON.stringify(row) + '\n'), controller.signal)
      .then(result => { process.stdout.write(JSON.stringify({ result }) + '\n'); process.exit(0); }, error => { process.stdout.write(JSON.stringify({ error: error.message }) + '\n'); process.exit(1); });
  });
}
