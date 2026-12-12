import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { workflow, definitions } = JSON.parse(await readFile(new URL('../fixtures/normal-outfit-import.json', import.meta.url), 'utf8'));
assert.ok(workflow.nodes.some(n => n.type === 'Power Lora Loader (rgthree)'));
assert.ok(workflow.nodes.some(n => n.mode === 4));
assert.ok(!/nsfw|naked|take off|watermark/i.test(JSON.stringify({ workflow, definitions })));
const expectedIds = workflow.nodes.filter(n => (n.mode ?? 0) === 0 &&
  !['MarkdownNote', 'Note', 'Power Lora Loader (rgthree)'].includes(n.type)).map(n => String(n.id)).sort();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
const prompts = [];
let uploads = 0;
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function freePort() {
  const server = createServer(), port = await listen(server);
  await new Promise(resolve => server.close(resolve));
  return port;
}
const gpu = createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/object_info') return res.end(JSON.stringify(definitions));
  if (req.url.startsWith('/object_info/')) {
    const type = decodeURIComponent(req.url.slice('/object_info/'.length));
    return res.end(JSON.stringify({ [type]: definitions[type] }));
  }
  if (req.url === '/upload/image') {
    await new Response(req, { duplex: 'half' }).arrayBuffer();
    uploads++;
    return res.end(JSON.stringify({ name: 'clothed-reference-fixture.png', subfolder: '', type: 'input' }));
  }
  if (req.url === '/prompt') {
    const { prompt } = await new Response(req, { duplex: 'half' }).json();
    prompts.push(prompt);
    return res.end(JSON.stringify({ prompt_id: 'normal-outfit-' + prompts.length }));
  }
  if (req.url.startsWith('/history/')) {
    const id = req.url.slice('/history/'.length);
    return res.end(JSON.stringify({ [id]: {
      status: { completed: true, status_str: 'success' },
      outputs: { 102: { images: [{ filename: 'normal-outfit.png', subfolder: '', type: 'output' }] } },
    } }));
  }
  if (req.url.startsWith('/view?')) { res.setHeader('content-type', 'image/png'); return res.end(png); }
  res.writeHead(404); res.end('{}');
});
const data = await mkdtemp(join(tmpdir(), 'moshu-custom-import-'));
const gpuPort = await listen(gpu), port = await freePort(), preview = await freePort();
const origin = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['server/main.mjs'], { cwd: root, windowsHide: true, stdio: 'ignore',
  env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(preview) },
});
async function api(path, method = 'GET', value) {
  const r = await fetch(origin + path, { method, headers: { 'content-type': 'application/json' },
    body: value === undefined ? undefined : JSON.stringify(value) });
  const result = await r.json(); assert.ok(r.ok, result.error); return result;
}
async function until(read, matches, message) {
  for (let i = 0; i < 160; i++) { const value = await read(); if (matches(value)) return value; await delay(100); }
  throw Error(message);
}
let browser;
try {
  await until(() => fetch(origin + '/api/projects').then(r => r.ok).catch(() => false), Boolean, 'Isolated app did not start');
  await api('/api/settings', 'PUT', { comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' } });
  const project = await api('/api/projects', 'POST', { title: '正常换装自定义节点验收' });
  const base = '/api/projects/' + project.id;
  const assetResponse = await fetch(origin + base + '/uploads', {
    method: 'POST', headers: { 'content-type': 'image/png', 'x-filename': 'clothed-reference-fixture.png' }, body: png,
  });
  assert.equal(assetResponse.status, 201);
  const asset = await assetResponse.json();
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/#/project/' + project.id + '/workflow');
  await page.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  assert.match(await page.locator('.wf-head-tools [data-wf-op="import"] use').getAttribute('href'), /#file-input$/);
  const feedback = page.locator('[data-wf-import-feedback]');
  const fileInput = page.locator('[data-wf-file]');
  const attemptedName = '正常换装 <img src=x onerror=alert(1)>.json';
  await fileInput.setInputFiles({ name: attemptedName, mimeType: 'application/json', buffer: Buffer.from('{broken') });
  await page.waitForFunction(() => ['error', 'unsupported'].includes(document.querySelector('[data-wf-import-feedback]')?.dataset.state));
  assert.ok((await feedback.textContent()).includes(attemptedName));
  assert.equal(await feedback.locator('img, script').count(), 0, 'Failure file name is rendered as text');
  await page.getByRole('button', { name: '关闭提示', exact: true }).click();
  assert.equal(await feedback.isVisible(), false);

  await fileInput.setInputFiles({ name: '正常换装.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(workflow)) });
  await until(async () => {
    const state = await feedback.getAttribute('data-state');
    if (state === 'error' && await feedback.isVisible()) throw Error(await feedback.textContent());
    return api('/api/workflows');
  }, value => value.items.some(w => w.name === workflow.name), 'Normal workflow did not enter the permanent library');
  assert.equal(await feedback.isVisible(), false, 'Successful import dismisses the old failure');
  const key = (await page.locator('[data-wf-select]').inputValue()).slice(5);
  const first = await api('/api/workflows/' + key);
  assert.deepEqual(Object.keys(first.packet.prompt).sort(), expectedIds, 'All executable nodes are preserved');
  assert.equal(first.packet.prompt['103'], undefined, 'A disabled LoRA chain resolves to its original inputs');
  assert.deepEqual(first.packet.prompt['66'].inputs.model, ['118', 0]);
  assert.deepEqual(first.packet.prompt['119'].inputs.clip, ['118', 1]);
  assert.deepEqual(first.packet.prompt['121'].inputs.steps, ['124', 0]);
  assert.deepEqual(first.packet.prompt['121'].inputs.seed, ['117', 0]);
  assert.equal(first.packet.prompt['121'].inputs.sampler_name, 'linear/euler');
  assert.equal(first.packet.prompt['102'].class_type, 'Image Saver Simple');
  assert.equal(first.packet.prompt['119'].inputs.prompt, workflow.nodes.find(n => n.id === 119).widgets_values[0]);
  await page.waitForFunction(count => document.querySelectorAll('[data-wf-board] .wf-node').length === count, expectedIds.length);
  assert.equal(await page.locator('[data-wf-op="run"]').isDisabled(), true);
  assert.match(await page.locator('[data-wf-import-report]').textContent(), /ckpt_name|模型|参考图/);
  assert.equal(prompts.length, 0, 'Missing resources do not submit a cloud task');
  await page.reload();
  await page.waitForFunction(count => document.querySelectorAll('[data-wf-board] .wf-node').length === count, expectedIds.length);
  assert.equal(await page.locator('[data-wf-select]').inputValue(), 'flow:' + key);
  assert.deepEqual((await api('/api/workflows/' + key)).packet.prompt, first.packet.prompt);

  for (const [id, node] of Object.entries(first.packet.prompt)) {
    if (node.class_type !== 'CheckpointLoaderSimple') continue;
    await page.locator('[data-wf-board] [data-wf-node="' + id + '"]').click();
    await page.locator('[data-wf-node-panel] [data-wf-input="ckpt_name"]').selectOption('outfit-edit-fixture.safetensors');
  }
  await page.locator('[data-wf-ref="78"]').selectOption(asset.id);
  await page.getByRole('button', { name: '重新核对资源', exact: true }).click();
  try { await page.waitForFunction(() => !document.querySelector('[data-wf-op="run"]')?.disabled); }
  catch (error) { throw Error(error.message + '\n' + await page.locator('[data-wf-fields]').innerText()); }
  await page.locator('[data-wf-op="run"]').click();
  const delivered = await until(() => api(base), p => {
    const failed = p.tasks.find(t => t.state === 'failed');
    assert.ok(!failed, failed?.message);
    return p.tasks.some(t => t.state === 'done') && p.assets.some(a => a.metadata?.engine === 'comfy');
  }, 'Normal workflow did not archive the mocked image');
  assert.equal(prompts.length, 1);
  assert.equal(uploads, 1);
  assert.equal(prompts[0]['118'].inputs.ckpt_name, 'outfit-edit-fixture.safetensors');
  assert.equal(prompts[0]['78'].inputs.image, 'clothed-reference-fixture.png');
  assert.equal(prompts[0]['102'].inputs.show_preview, true);
  assert.ok(delivered.assets.some(a => a.name === 'normal-outfit.png' || a.metadata?.engine === 'comfy'));
  assert.deepEqual(errors, []);
  const screenshots = join(root, '.local', 'ui-audit-2026-12-03');
  await mkdir(screenshots, { recursive: true });
  await page.locator('[data-wf-op="fit"]').click();
  await page.locator('.wf-title').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(screenshots, 'normal-workflow-import.png'), fullPage: true });
  console.log('PASS · 正常换装自定义节点导入、空 LoRA 透传、完整节点/连线/参数、缺资源禁运行、永久库和刷新、文件名安全呈现、file-input 图标、资源补齐后模拟执行与图片归档');
} finally {
  await browser?.close();
  if (app.exitCode === null) { const exited = once(app, 'exit'); app.kill(); await exited; }
  gpu.closeAllConnections(); await new Promise(resolve => gpu.close(resolve));
  assert.ok(resolve(data).startsWith(resolve(tmpdir()) + sep));
  await rm(data, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
