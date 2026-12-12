import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../../public/', import.meta.url));
const harness = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/studio.css"><link rel="stylesheet" href="/provider-settings.css"><link rel="stylesheet" href="/speech-studio.css"></head><body><main id="test-root"></main></body></html>`;
const server = createServer(async (req, res) => {
  if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(harness); return; }
  try {
    const target = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!target.startsWith(resolve(root) + '\\') && !target.startsWith(resolve(root) + '/')) throw Error('outside');
    const bytes = await readFile(target);
    res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(target)] || 'application/octet-stream' }); res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
const errors = [];
async function screenshot(page, name) {
  if (!process.env.MOSHU_UI_SCREENSHOTS) return;
  await mkdir(process.env.MOSHU_UI_SCREENSHOTS, { recursive: true });
  await page.screenshot({ path: join(process.env.MOSHU_UI_SCREENSHOTS, name + '.png'), fullPage: true });
}
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.evaluate(async () => {
    window.calls = []; window.providers = [{ id: 'fish', name: 'Fish', adapter: 'fish-audio', baseUrl: 'https://api.fish.audio', hasKey: true, enabled: true, capabilities: ['speech'], models: [{ id: 's3-pro', name: 's3-pro', capabilities: ['speech'] }] }];
    window.defaults = { speech: { providerId: 'fish', modelId: 's3-pro' } }; window.tasks = [{ id: 'read-aloud-existing', projectId: 'test-project', state: 'running', purpose: 'read-aloud', text: '其他朗读', model: { modelId: 's3-pro' } }];
    window.batches=[];window.presets=[];
    window.batchState=batch=>{const items=batch.items.map(item=>({...item,task:window.tasks.find(task=>task.id===item.taskId)}));const counts={total:items.length,done:0,queued:0,running:0,failed:0,stopped:0,missing:0};for(const item of items)counts[item.task.state]++;return {...batch,items,counts,state:counts.running?'running':counts.done===counts.total?'done':'stopped'};};
    window.serverDraft = { paragraphs: [{ id: 'saved', speaker: '旁白', text: '服务端保存的文案', voiceId: '', speed: 1, volume: 0 }], modelSelection: window.defaults.speech, revision: 1, updatedAt: new Date().toISOString() };
    window.api = async (path, options = {}) => {
      window.calls.push({ path, method: options.method || 'GET', body: options.body });
      if (path === '/api/providers') return { providers: structuredClone(window.providers) };
      if (path === '/api/model-defaults') { if (options.body) window.defaults = options.body; return window.defaults; }
      if (path === '/api/settings') return { comfy: { baseUrl: 'http://localhost:8188', proxyUrl: 'http://localhost:7897' } };
      if (path === '/api/providers/fish' && options.method === 'PATCH') { window.providers[0] = { ...window.providers[0], ...options.body }; delete window.providers[0].apiKey; return window.providers[0]; }
      if (path.endsWith('/check')) return { ok: true, message: '目录连接已验证' };
      if (path.endsWith('/test')) return { ok: false, message: '请到配音工作台真实生成' };
      if (path.includes('/voices')) return { voices: [{ id: 'voice-1', name: '清晰旁白', description: '测试音色' }] };
      if(path==='/api/speech-voice-presets') {if(options.method==='POST'){const preset={...options.body,id:'preset-1'};window.presets.push(preset);return preset;}return {presets:window.presets};}
      if(path.startsWith('/api/speech-voice-presets/')&&options.method==='DELETE'){window.presets=[];return {ok:true};}
      if(path.includes('/speech-batches')) {
        if(options.method==='POST'&&path.endsWith('/speech-batches')) {
          const items=options.body.paragraphs.map((paragraph,index)=>{const id=index?'own-task-'+index:'own-task';window.tasks.push({...paragraph,id,projectId:'test-project',state:'running',purpose:'voiceover',model:{providerId:'fish',modelId:'s3-pro'},createdAt:new Date().toISOString()});return {paragraphId:paragraph.id,speaker:paragraph.speaker,taskId:id};});
          const batch={id:'own-batch',version:1,items};window.batches=[batch];return window.batchState(batch);
        }
        if(path.endsWith('/stop')) {for(const item of window.batches[0].items){const task=window.tasks.find(task=>task.id===item.taskId);if(['queued','running'].includes(task.state))task.state='stopped';}return window.batchState(window.batches[0]);}
        return {batches:window.batches.map(window.batchState)};
      }
      if (path.endsWith('/speech-draft')) { if (options.body) { if (window.conflictNext) { window.conflictNext = false; throw Object.assign(Error('项目草稿已被更新'), { status: 409 }); } window.serverDraft = { ...structuredClone(options.body), revision: window.serverDraft.revision + 1, updatedAt: new Date().toISOString() }; } return structuredClone(window.serverDraft); }
      if (path.endsWith('/speech') && options.method === 'POST') { const task = { ...options.body, id: 'own-task', projectId: 'test-project', state: 'running', model: { modelId: 's3-pro' }, createdAt: new Date().toISOString() }; window.tasks.push(task); return structuredClone(task); }
      if (path.split('?')[0].endsWith('/speech')) return { tasks: structuredClone(window.tasks),nextCursor:null };
      if (path.endsWith('/stop')) { const id = path.split('/').at(-2); const task = window.tasks.find(t => t.id === id); task.state = 'stopped'; return structuredClone(task); }
      if (path.includes('/speech/')) return structuredClone(window.tasks.find(t => t.id === path.split('/').at(-1)));
      throw Error('Unhandled mock endpoint: ' + path);
    };
    window.icon = () => '';
    const module = await import('/provider-settings.js');
    window.surface = module.mountSettings(document.querySelector('#test-root'), { api: window.api, icon: window.icon });
  });
  await page.locator('[name="baseUrl"]').fill('https://changed.example/v1');
  await page.locator('[name="proxyUrl"]').fill('http://127.0.0.1:7897');
  await page.locator('[name="apiKey"]').fill('test-local-only');
  assert.equal(await page.locator('[data-settings-action="check"]').innerText(), '保存并检查连接');
  await page.locator('[data-settings-action="check"]').click();
  await page.waitForFunction(() => document.querySelector('[data-settings-status]')?.textContent.includes('目录连接已验证'));
  const checked = await page.evaluate(() => window.calls.filter(c => c.method === 'PATCH' || c.path.endsWith('/check')));
  assert.equal(checked[0].body.baseUrl, 'https://changed.example/v1');
  assert.equal(checked[0].body.apiKey, 'test-local-only');
  assert.equal(checked[0].body.proxyUrl, 'http://127.0.0.1:7897');
  assert.ok(checked[1].path.endsWith('/check'));
  assert.equal(await page.locator('[name="apiKey"]').inputValue(), '');
  await page.locator('[name="name"]').fill('未保存的显示名称');
  await page.locator('[data-settings-tab="comfy"]').click();
  assert.equal(await page.locator('[name="proxyUrl"]').inputValue(), 'http://localhost:7897');
  await page.locator('[data-settings-tab="providers"]').click();
  assert.equal(await page.locator('[name="name"]').inputValue(), '未保存的显示名称');
  assert.equal(await page.locator('[name="proxyUrl"]').inputValue(), 'http://127.0.0.1:7897');
  await screenshot(page, 'provider-settings-desktop');
  await page.locator('[data-settings-tab="appearance"]').click();
  await page.locator('[name="voiceId"]').fill('voice-1');
  await page.locator('[name="voiceAnnounceTasks"]').check();
  await page.locator('[data-preferences-form] button[type="submit"]').click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('moshu:preferences:v1')).voiceId), 'voice-1');

  await page.evaluate(async () => { window.surface.destroy(); const module = await import('/speech-studio.js'); window.surface = module.mountSpeechStudio(document.querySelector('#test-root'), { api: window.api, icon: window.icon, project: { id: 'test-project' } }); });
  await page.waitForFunction(() => document.querySelector('textarea[name="text"]')?.value === '服务端保存的文案');
  await page.locator('textarea[name="text"]').fill('   ');
  for (const action of ['generate', 'preview', 'generate-all']) assert.equal(await page.locator(`[data-speech-action="${action}"]`).isDisabled(), true);
  assert.match(await page.locator('[data-generate-all-hint]').innerText(), /填写配音文案/);
  await page.locator('textarea[name="text"]').fill('更新后的持久文案');
  for (const action of ['generate', 'preview', 'generate-all']) assert.equal(await page.locator(`[data-speech-action="${action}"]`).isDisabled(), false);
  await page.waitForFunction(() => window.serverDraft.paragraphs[0].text === '更新后的持久文案');
  await page.evaluate(() => { window.conflictNext = true; });
  await page.locator('textarea[name="text"]').fill('冲突时保留本机文案');
  await page.locator('[data-speech-action="keep-local-draft"]').waitFor();
  assert.equal(await page.evaluate(() => window.serverDraft.paragraphs[0].text), '更新后的持久文案');
  await page.locator('[data-speech-action="keep-local-draft"]').click();
  await page.waitForFunction(() => window.serverDraft.paragraphs[0].text === '冲突时保留本机文案');
  await page.locator('[data-speech-action="add"]').click();
  await page.locator('textarea[name="text"]').nth(1).fill('可撤销删除的第二段文案');
  await page.locator('[data-speech-action="remove"]').nth(1).click();
  assert.equal(await page.locator('textarea[name="text"]').count(), 1);
  await page.locator('[data-speech-action="undo-remove"]').click();
  assert.equal(await page.locator('textarea[name="text"]').nth(1).inputValue(), '可撤销删除的第二段文案');
  await page.locator('[data-speech-action="remove"]').nth(1).click();
  await page.locator('[data-speech-action="load-voices"]').click();
  await page.locator('[data-voice-id="voice-1"]').click();
  assert.equal(await page.locator('[name="voiceId"]').inputValue(), 'voice-1');
  await screenshot(page, 'speech-studio-desktop');
  await page.locator('[data-speech-action="generate-all"]').click();
  await page.waitForFunction(() => window.tasks.some(t => t.id === 'own-task'));
  await page.waitForFunction(()=>document.querySelector('textarea[name="text"]').readOnly);
  assert.equal(await page.locator('[data-character-slot]').count(),1);
  await page.evaluate(async()=>{window.surface.destroy();const module=await import('/speech-studio.js');window.surface=module.mountSpeechStudio(document.querySelector('#test-root'),{api:window.api,icon:window.icon,project:{id:'test-project'}});});
  await page.locator('[data-speech-action="stop-batch"]').click();
  await page.waitForFunction(() => window.tasks.find(t => t.id === 'own-task')?.state === 'stopped');
  assert.equal(await page.evaluate(() => window.tasks.find(t => t.id === 'read-aloud-existing').state), 'running');
  await page.waitForFunction(() => !document.querySelector('textarea[name="text"]').readOnly);
  assert.equal(await page.locator('[data-speech-history]').innerText().then(t => t.includes('其他朗读')), false);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile workbench must not overflow horizontally');
  await screenshot(page, 'speech-studio-mobile');
  await page.evaluate(() => window.tasks.push({id:'failed-config',projectId:'test-project',state:'failed',purpose:'voiceover',text:'更换接口后重新生成的文案',error:'旧接口连接失败',model:{modelId:'old-model'}}));
  await page.locator('[data-speech-action="refresh"]').click();
  const recovery = page.locator('[data-audio-task="failed-config"]');
  assert.match(await recovery.locator('[data-speech-action="retry"]').getAttribute('title'), /原任务.*接口/);
  await recovery.locator('[data-speech-action="copy-script"]').click();
  assert.equal(await page.locator('[data-paragraph] textarea').last().inputValue(), '更换接口后重新生成的文案');
  await page.evaluate(() => window.surface.destroy());
  assert.deepEqual(errors, []);
  console.log('Provider settings and speech studio browser tests passed (mock APIs; no model charges).');
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
