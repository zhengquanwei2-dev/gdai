// Explicit, small paid acceptance test. Never runs as part of npm test.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
if (process.env.MOSHU_RUN_REAL_CLINE !== '1') throw Error('需要显式设置 MOSHU_RUN_REAL_CLINE=1 才会调用真实模型');
const store = await import('../../server/store.mjs');
const { codingProvider, python } = await import('../../server/providers.mjs');
const { scheduleResource } = await import('../../server/resource-queue.mjs');
const { redactSecrets } = await import('../../server/secret-redaction.mjs');
const config = codingProvider(store.settings());
if (config.model !== 'gpt-6.2-astra' || !config.apiKey) throw Error('当前编码模型不是本轮授权的 gpt-6.2-astra 或缺少密钥，未执行');
for (const table of ['tasks', 'speech_tasks', 'workflow_assistant_tasks']) {
  if (store.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table) && store.db.prepare("SELECT 1 FROM " + table + " WHERE state IN ('queued','running')").get()) throw Error('当前还有运行任务，未发起真实验证');
}
const root = fileURLToPath(new URL('../../.local/', import.meta.url));
const taskId = randomUUID(), projectDir = join(root, 'cline-smoke-' + taskId, '中文 验收项目');
await mkdir(projectDir, { recursive: true });
const input = { op: 'run', taskId, projectDir, provider: config, prompt: '这是一个最小兼容验收。请创建3个很小的文件：index.html 使用相对路径引用 样式.css 和 计算.js，页面只显示标题“模枢验收”；样式.css 仅设置标题紫色；计算.js 定义全局 function add(a,b){return a+b;}。用 project_files 的 test_js 对 计算.js 执行 if(add(2,3)!==5)throw Error("失败");。完成后调用 finish，仅简述已创建的文件和实际测试。不要调用插件、不联网、不增加其他文件。' };
const started = Date.now();
const report = await scheduleResource('cline-live:' + taskId, [], () => new Promise((resolve, reject) => {
  const process = spawn(python(), ['-u', fileURLToPath(new URL('./worker.py', import.meta.url))], { windowsHide: true, env: { ...globalThis.process.env, MOSHU_NODE: globalThis.process.execPath, PYTHONIOENCODING: 'utf-8' } });
  let output = '', errors = '';
  process.stdout.on('data', data => { output += data; }); process.stderr.on('data', data => { errors += data; });
  process.once('error', reject); process.stdin.end(JSON.stringify(input) + '\n');
  process.once('close', code => {
    const rows = output.trim().split('\n').flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
    resolve({ code, engine: 'Cline SDK 0.2.2', model: config.model, taskId, elapsedMs: Date.now() - started, result: rows.find(row => row.result)?.result || null,
      error: rows.find(row => row.error)?.error || errors ? redactSecrets(rows.find(row => row.error)?.error || errors, [config.apiKey]) : '', progress: rows.filter(row => row.progress).map(row => row.progress) });
  });
}));
if (report.result?.files) {
  report.files = await Promise.all(report.result.files.map(async path => ({ path, sha256: createHash('sha256').update(await readFile(join(projectDir, 'source', path))).digest('hex') })));
  const session = JSON.parse(await readFile(join(projectDir, 'agent', 'cline', taskId + '.json'), 'utf8'));
  report.sdkState = session.status; const { totalCost, ...usage } = session.usage; report.usage = usage;
  report.testOutputs = session.messages.flatMap(message => message.content.filter(part => part.type === 'tool-result').map(part => part.output)).filter(output => output?.result && /assertions passed|通过/.test(String(output.result)));
}
await writeFile(join(projectDir, '..', 'acceptance.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ code: report.code, engine: report.engine, model: report.model, elapsedMs: report.elapsedMs, sdkState: report.sdkState, files: report.files?.map(file => file.path), usage: report.usage, error: report.error, report: join(projectDir, '..', 'acceptance.json') }));
store.db.close();
if (report.code) process.exitCode = 1;
