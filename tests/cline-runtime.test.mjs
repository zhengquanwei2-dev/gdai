import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const python = process.env.MOSHU_PYTHON || join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python', process.platform === 'win32' ? 'python.exe' : 'bin/python3');
const worker = fileURLToPath(new URL('../integrations/coding-runtime/worker.py', import.meta.url));
function invoke(input) {
  const lines = [], proc = spawn(python, ['-u', worker], { env: { ...process.env, MOSHU_NODE: process.execPath, PYTHONIOENCODING: 'utf-8' }, windowsHide: true });
  let output = '', stderr = '';
  proc.stdout.on('data', chunk => { output += chunk; }); proc.stderr.on('data', chunk => { stderr += chunk; });
  proc.stdin.end(JSON.stringify(input) + '\n');
  return new Promise((resolve, reject) => {
    proc.once('error', reject); proc.once('close', code => {
      for (const line of output.trim().split('\n')) { try { lines.push(JSON.parse(line)); } catch {} }
      resolve({ code, lines, result: lines.find(row => row.result)?.result, error: lines.find(row => row.error)?.error, stderr });
    });
  });
}
const tool = (operation, path = '', content = '') => ({ name: 'project_files', arguments: JSON.stringify({ operation, path, content }) });
const finish = (summary, outcome) => ({ name: 'finish', arguments: JSON.stringify({ summary, ...(outcome ? {outcome} : {}) }) });
function reply(res, calls) {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ id: 'fixture', object: 'chat.completion', choices: [{ index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: calls.map((fn, index) => ({ id: randomUUID(), type: 'function', function: fn })) } }], usage: { prompt_tokens: 8, completion_tokens: 12 } }));
}
async function fixture(t, handler) {
  const directory = await mkdtemp(join(tmpdir(), 'moshu-cline-')), projectDir = join(directory, '中文 项目'), requests = [];
  await mkdir(join(projectDir, 'source'), { recursive: true }); await writeFile(join(projectDir, 'source', 'index.html'), '<h1>Original</h1>');
  const server = createServer(async (req, res) => {
    assert.equal(req.url, '/v1/chat/completions');
    let body = ''; for await (const chunk of req) body += chunk;
    const data = JSON.parse(body); requests.push(data); await handler(req, res, data, requests.length, projectDir);
  }).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  return { projectDir, requests, input: { op: 'run', taskId: randomUUID(), projectDir, prompt: '完成一项小型编码任务', provider: { baseUrl: 'http://127.0.0.1:' + server.address().port + '/v1', model: 'gpt-6.2-astra', apiKey: 'fixture-secret' } } };
}
async function until(fn) { for (let i = 0; i < 150; i++) { if (await fn()) return; await delay(25); } throw Error('fixture timeout'); }

test('real Cline SDK edits multiple files under Chinese paths, executes a sandbox test and persists a credential-free session', async t => {
  const { input, requests, projectDir } = await fixture(t, (req, res, data, count) => {
    assert.equal(req.headers.authorization, 'Bearer fixture-secret'); assert.equal(data.stream, false); assert.equal(data.model, 'gpt-6.2-astra');
    if (count === 1) reply(res, [tool('list')]);
    else if (count === 2) reply(res, [tool('write', 'index.html', '<!doctype html><link rel="stylesheet" href="style.css"><h1>模枢</h1><script src="脚本/计算.js"></script>'), tool('write', 'style.css', 'h1{color:purple}'), tool('write', '脚本/计算.js', 'function add(a,b){return a+b;}')]);
    else if (count === 3) reply(res, [tool('test_js', '脚本/计算.js', 'if(add(2,3)!==5)throw Error("assert failed");')]);
    else reply(res, [finish('修改三个文件并通过断言。')]);
  });
  const result = await invoke(input);
  assert.equal(result.code, 0, JSON.stringify(result)); assert.equal(result.result.engine, 'Cline SDK 0.2.2');
  assert.equal(result.result.preview, 'index.html'); assert.equal(result.result.changedFiles.length, 3);
  assert.match(await readFile(join(projectDir, 'source', '脚本', '计算.js'), 'utf8'), /function add/);
  const session = await readFile(join(projectDir, 'agent', 'cline', input.taskId + '.json'), 'utf8');
  assert.equal(session.includes('fixture-secret'), false); assert.equal(JSON.parse(session).status, 'completed');
  const output = requests.at(-1).messages.filter(message => message.role === 'tool').map(message => JSON.parse(message.content));
  assert.ok(output.some(item => item.ok && String(item.result).includes('通过')) || output.every(item => item.ok));
  assert.ok(result.lines.some(row => row.progress?.includes('Cline')));
});

test('cancel interrupts Cline, preserves the draft, and resume restores the SDK transcript without replaying the previous write', async t => {
  let blocked, resume = false;
  const { input, projectDir, requests } = await fixture(t, (req, res, data, count) => {
    if (count === 1) reply(res, [tool('write', '草稿.txt', '第一次写入')]);
    else if (!resume) { blocked = res; }
    else if (count === 3) reply(res, [tool('read', '草稿.txt'), tool('write', 'index.html', '<h1>Resumed</h1>')]);
    else reply(res, [finish('从保存的草稿继续完成。')]);
  });
  const running = invoke(input); await until(() => !!blocked);
  await mkdir(join(projectDir, 'agent'), { recursive: true });
  await writeFile(join(projectDir, 'agent', 'stop-' + input.taskId), 'stop');
  const stopped = await running;
  assert.equal(stopped.code, 1); assert.match(stopped.error, /停止/);
  await until(()=>blocked.destroyed);
  assert.equal(await readFile(join(projectDir, 'source', 'index.html'), 'utf8'), '<h1>Original</h1>');
  assert.equal(await readFile(join(projectDir, 'draft-source', '草稿.txt'), 'utf8'), '第一次写入');
  blocked.destroy(); resume = true; await rm(join(projectDir, 'agent', 'stop-' + input.taskId));
  const completed = await invoke({ ...input, resumeDraft: true, prompt: '继续完成' });
  assert.equal(completed.code, 0, JSON.stringify(completed));
  assert.match(await readFile(join(projectDir, 'source', 'index.html'), 'utf8'), /Resumed/);
  assert.ok(requests[2].messages.some(message => message.role === 'tool' && message.content.includes('草稿.txt')));
  assert.match(requests[2].messages[0].content, /同一轮内理解用户口语需求/);
  const resumedRequest = requests[2].messages.filter(message => message.role === 'user');
  assert.match(JSON.stringify(resumedRequest), /本轮需求理解与执行约定/);
  assert.match(JSON.stringify(resumedRequest), /继续完成/);
  assert.equal(await readFile(join(projectDir, 'source', '草稿.txt'), 'utf8'), '第一次写入');
});

test('coding understands the original brief in the existing tool turn and preserves project decisions without a preflight model call', async t => {
  const original = '把这里弄好看些；宽度仍然是 320px，/api/catalog 和商品数据别变。', context = '之前确定沿用现有框架，订单也要保留。';
  const { input, projectDir, requests } = await fixture(t, (req, res, data, count) => {
    if (count === 1) reply(res, [tool('read', 'index.html')]);
    else if (count === 2) reply(res, [tool('write', 'index.html', '<h1 style="max-width:320px">Original</h1>')]);
    else reply(res, [finish('调整了标题宽度；保留现有内容。')]);
  });
  const result = await invoke({...input, originalRequest:original, prompt:context + '\n' + original});
  assert.equal(result.code, 0, JSON.stringify(result)); assert.equal(requests.length, 3);
  assert.ok(requests[0].tools.some(item=>item.function.name==='project_files'), 'the first request is already the coding agent, not a separate rewriting request');
  const user = requests[0].messages.find(message=>message.role==='user').content.map(part=>part.text||'').join('');
  assert.ok(user.includes(original)); assert.ok(user.includes(context));
  assert.equal(user.split(original).length-1,1,'a long original brief is not duplicated by intent understanding');
  assert.match(user,/目标、修改范围、现有上下文、限制与验收标准/);
  assert.match(user,/已有项目沿用现有结构、技术栈、接口、数据和功能/);
  assert.equal(await readFile(join(projectDir,'source','index.html'),'utf8'),'<h1 style="max-width:320px">Original</h1>');
});

test('essential clarification returns the question without a new version and preserves an existing draft when resumed', async t => {
  const question = '会员折扣是按订单总额还是按每件商品计算？';
  const { input, projectDir, requests } = await fixture(t, (req,res)=>reply(res,[finish(question,'clarification')]));
  const result=await invoke(input);
  assert.equal(result.code,0,JSON.stringify(result)); assert.equal(result.result.outcome,'clarification');
  assert.equal(result.result.summary,question); assert.deepEqual(result.result.changedFiles,[]);
  assert.equal(await readFile(join(projectDir,'source','index.html'),'utf8'),'<h1>Original</h1>');
  await assert.rejects(access(join(projectDir,'draft-source'))); await assert.rejects(access(join(projectDir,'code-draft.json')));
  await mkdir(join(projectDir,'draft-source')); await writeFile(join(projectDir,'draft-source','index.html'),'<h1>Unfinished user draft</h1>');
  const resumed=await invoke({...input, resumeDraft:true, prompt:'继续之前的草稿'});
  assert.equal(resumed.code,0,JSON.stringify(resumed)); assert.equal(resumed.result.outcome,'clarification');
  assert.equal(await readFile(join(projectDir,'draft-source','index.html'),'utf8'),'<h1>Unfinished user draft</h1>');
  assert.equal(await readFile(join(projectDir,'source','index.html'),'utf8'),'<h1>Original</h1>');
  assert.equal(requests.length,2);
});

test('a clarification after file mutation stays a recoverable draft and is never published', async t => {
  const {input,projectDir}=await fixture(t,(req,res,data,count)=>count===1 ? reply(res,[tool('write','index.html','<h1>Unconfirmed price</h1>')]) : reply(res,[finish('价格按什么规则计算？','clarification')]));
  const result=await invoke(input);
  assert.equal(result.code,1); assert.match(result.error,/仍需补充需求.*暂未发布/); assert.match(result.error,/价格按什么规则计算/);
  assert.equal(await readFile(join(projectDir,'source','index.html'),'utf8'),'<h1>Original</h1>');
  assert.equal(await readFile(join(projectDir,'draft-source','index.html'),'utf8'),'<h1>Unconfirmed price</h1>');
});

test('ordinary no-change completion and blank clarification are rejected rather than reported as successful delivery', async t => {
  let clarification=false;
  const {input}=await fixture(t,(req,res)=>reply(res,[finish(clarification ? '   ' : '修改完成',clarification ? 'clarification' : undefined)]));
  const noChange=await invoke(input); assert.equal(noChange.code,1); assert.match(noChange.error,/没有修改源码/);
  clarification=true;
  const blank=await invoke({...input,taskId:randomUUID()}); assert.equal(blank.code,1); assert.match(blank.error,/未返回需要补充的具体问题/);
});

test('Cline tools reject path escape and read-only mutation; no changed version is fabricated', async t => {
  const { input, requests, projectDir } = await fixture(t, (req, res, data, count) => count === 1 ? reply(res, [tool('write', '../outside.txt', 'unsafe'), tool('write', 'index.html', 'unsafe')]) : reply(res, [finish('只读审阅完成。')]));
  const result = await invoke({ ...input, reviewOnly: true });
  assert.equal(result.code, 0, JSON.stringify(result)); assert.deepEqual(result.result.changedFiles, []);
  assert.equal(await readFile(join(projectDir, 'source', 'index.html'), 'utf8'), '<h1>Original</h1>');
  assert.ok(requests[1].messages.filter(message => message.role === 'tool').every(message => JSON.parse(message.content).ok === false));
  await assert.rejects(access(join(projectDir, 'outside.txt')));
});

test('coding uses the chat network client and preserves denied responses without retrying or leaking credentials', async t => {
  let denied = false;
  const {input,requests} = await fixture(t,(req,res)=>{
    if(denied || /Python-urllib/.test(req.headers['user-agent'] || '')) {
      res.writeHead(403,{'Content-Type':'application/json'});
      res.end(JSON.stringify({error:{message:'Account denied fixture-secret Bearer private-other-key sk-hidden-value'}}));
    } else reply(res,[finish('网络请求正常。')]);
  });
  assert.equal((await invoke({...input,reviewOnly:true})).code,0);
  denied=true;
  const count=requests.length, result=await invoke({...input,taskId:randomUUID(),reviewOnly:true});
  assert.equal(result.code,1);assert.equal(requests.length,count+1,'403 is not retried');
  assert.match(result.error,/HTTP 403.*Account denied/);
  for(const secret of ['fixture-secret','private-other-key','sk-hidden-value'])assert.equal(result.error.includes(secret),false);
});

test('a concurrent source revision change blocks publication and leaves the Cline draft recoverable', async t => {
  const { input, projectDir } = await fixture(t, async (req, res, data, count, project) => {
    if (count === 1) reply(res, [tool('write', 'index.html', '<h1>Agent draft</h1>')]);
    else { await writeFile(join(project, 'source', 'index.html'), '<h1>New user revision</h1>'); reply(res, [finish('Ready')]); }
  });
  const result = await invoke(input);
  assert.equal(result.code, 1); assert.match(result.error, /正式源码已被其他操作修改/);
  assert.match(await readFile(join(projectDir, 'source', 'index.html'), 'utf8'), /New user revision/);
  assert.match(await readFile(join(projectDir, 'draft-source', 'index.html'), 'utf8'), /Agent draft/);
});

test('Cline uses the selected plugin bridge and reports actual tool results', async t => {
  let calls = 0;
  const plugin = createServer(async (req, res) => {
    assert.equal(req.headers.authorization, 'Bearer local-plugin-token');
    let body = ''; for await (const chunk of req) body += chunk;
    assert.deepEqual(JSON.parse(body), { name: 'fixture_lookup', arguments: { value: 17 } });
    calls++; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ value: 34 }));
  }).listen(0, '127.0.0.1'); await once(plugin, 'listening');
  t.after(async () => { plugin.closeAllConnections(); await new Promise(resolve => plugin.close(resolve)); });
  const { input, requests } = await fixture(t, (req, res, data, count) => count === 1 ? reply(res, [tool('plugin', 'fixture_lookup', '{"value":17}')]) : reply(res, [finish('插件返回 34')]) );
  const result = await invoke({ ...input, reviewOnly: true, plugin: { url: 'http://127.0.0.1:' + plugin.address().port, token: 'local-plugin-token', tools: [{ name: 'fixture_lookup' }] } });
  assert.equal(result.code, 0, JSON.stringify(result)); assert.equal(calls, 1);
  assert.ok(requests.at(-1).messages.some(message => message.role === 'tool' && message.content.includes('34')));
});

test('application coding tasks use Cline, publish a version, include attachment pixels and share the existing two slots', async t => {
  let clarification=false;
  const question='会员折扣按订单总额还是单品金额计算？';
  const { input, requests } = await fixture(t, (req, res, data, count) => clarification ? reply(res,[finish(question,'clarification')]) : count === 1 ? reply(res, [tool('write', 'index.html', '<h1>Integrated Cline</h1>')]) : reply(res, [finish('已保存页面。')]) );
  const directory = await mkdtemp(join(tmpdir(), 'moshu-cline-app-')); process.env.MOSHU_DATA = directory;
  const store = await import('../server/store.mjs');
  const { submit } = await import('../server/tasks.mjs');
  const { scheduleResource, schedulerState } = await import('../server/resource-queue.mjs');
  t.after(async () => { await until(() => schedulerState().running === 0); store.db.close(); await rm(directory, { recursive: true, force: true }); });
  const config = store.settings(); config.chat = input.provider; config.coding = { ...input.provider, inherit: false }; store.saveSettings(config);
  const project = store.newProject('Integrated Cline');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
  const asset = store.addAsset({ projectId: project.id, name: '参考.png', mime: 'image/png', buffer: png });
  let release; const gate = new Promise(resolve => { release = resolve; });
  const blockers = [0, 1].map(index => scheduleResource('cline-integration-blocker-' + index, [], () => gate));
  const task = submit(project.id, { mode: 'code', content: '做一个最小页面', assetIds: [asset.id], requestId: randomUUID() });
  await delay(30); assert.equal(requests.length, 0); assert.equal(schedulerState().running, 2);
  release(); await Promise.all(blockers);
  await until(() => ['done', 'failed'].includes(store.single('tasks', task.id).state));
  const completed = store.publicTask(store.single('tasks', task.id));
  assert.equal(completed.state, 'done', completed.message); assert.equal(completed.engine, 'Cline SDK 0.2.2');
  assert.ok(completed.versionId); assert.ok(completed.codingUsage.inputTokens > 0);
  assert.equal(completed.modelObservation.rounds.length, 2);
  assert.ok(completed.modelObservation.rounds.every(round => round.delivery === 'batch' && !Object.hasOwn(round, 'firstTextAt') && round.status === 'done'));
  assert.match(await readFile(join(store.projectDir(project.id), 'source', 'index.html'), 'utf8'), /Integrated Cline/);
  assert.ok(requests[0].messages.some(message => Array.isArray(message.content) && message.content.some(part => part.type === 'image_url' && part.image_url.url.startsWith('data:image/png;base64,'))));
  const versionsBefore=store.db.prepare('SELECT COUNT(*) AS count FROM project_versions WHERE projectId=?').get(project.id).count;
  clarification=true;
  const clarificationTask=submit(project.id,{mode:'code',content:'给会员做折扣',requestId:randomUUID()});
  await until(()=>['done','failed'].includes(store.single('tasks',clarificationTask.id).state));
  const answer=store.publicTask(store.single('tasks',clarificationTask.id));
  assert.equal(answer.state,'done',answer.message); assert.equal(answer.versionId,undefined); assert.equal(answer.legacyVersion,undefined);
  assert.equal(answer.diagnostics,undefined); assert.deepEqual(answer.changedFiles,[]);
  assert.equal(store.db.prepare("SELECT content FROM messages WHERE taskId=? AND role='assistant'").get(clarificationTask.id).content,question);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS count FROM project_versions WHERE projectId=?').get(project.id).count,versionsBefore);
  assert.equal(store.single('projects',project.id).preview,'index.html');
  assert.match(await readFile(join(store.projectDir(project.id),'source','index.html'),'utf8'),/Integrated Cline/);
});
