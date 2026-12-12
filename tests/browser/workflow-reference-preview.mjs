import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { crc32, deflateSync } from 'node:zlib';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';
import { convertComfyWorkflow } from '../../public/workflow-import.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { workflow, definitions } = JSON.parse(await readFile(new URL('../fixtures/normal-outfit-import.json', import.meta.url), 'utf8'));
const remoteFile = '用户/示例/换装 & #.png [output]';
const secondFile = '第二张.png';
const missingFile = '已经删除.png';
definitions.LoadImage.input.required.image[0].push(remoteFile, secondFile, missingFile);
definitions.LoadImageMask = { input: { required: { image: definitions.LoadImage.input.required.image,
  channel: [['alpha', 'red', 'green', 'blue']] } }, output: ['MASK'] };
const { graph, positions } = convertComfyWorkflow(workflow, definitions);
// A tall synthetic striped image makes cropping and distortion visible in screenshots.
function chunk(type, value) {
  const bytes = Buffer.concat([Buffer.from(type), value]), length = Buffer.alloc(4), sum = Buffer.alloc(4);
  length.writeUInt32BE(value.length); sum.writeUInt32BE(crc32(bytes)); return Buffer.concat([length, bytes, sum]);
}
const width = 120, height = 180, raw = Buffer.alloc((width * 3 + 1) * height), header = Buffer.alloc(13);
header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const colors = [[67, 114, 107], [167, 198, 185], [232, 215, 172]][Math.floor(y / 60)];
  const at = y * (width * 3 + 1) + 1 + x * 3; raw.set(colors, at);
}
const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
const prompts = [], viewed = [];
let uploads = 0;
async function listen(server) {
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); return server.address().port;
}
async function freePort() {
  const server = createServer(), port = await listen(server);
  await new Promise(done => server.close(done)); return port;
}
const gpu = createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/object_info') return res.end(JSON.stringify(definitions));
  if (req.url.startsWith('/object_info/')) {
    const type = decodeURIComponent(req.url.slice('/object_info/'.length));
    return res.end(JSON.stringify({ [type]: definitions[type] }));
  }
  if (req.url === '/upload/image') {
    await new Response(req, { duplex: 'half' }).arrayBuffer(); uploads++;
    return res.end(JSON.stringify({ name: 'clothed-reference-fixture.png', subfolder: '', type: 'input' }));
  }
  if (req.url === '/prompt') {
    const { prompt } = await new Response(req, { duplex: 'half' }).json(); prompts.push(prompt);
    return res.end(JSON.stringify({ prompt_id: 'preview-' + prompts.length }));
  }
  if (req.url.startsWith('/history/')) {
    const id = req.url.slice('/history/'.length);
    return res.end(JSON.stringify({ [id]: { status: { completed: true, status_str: 'success' },
      outputs: { 102: { images: [{ filename: 'preview-result.png', subfolder: '', type: 'output' }] } } } }));
  }
  if (req.url.startsWith('/view?')) {
    const params = new URL(req.url, 'http://localhost').searchParams;
    viewed.push(Object.fromEntries(params));
    if (params.get('filename') === missingFile) { res.writeHead(404); return res.end('{}'); }
    res.setHeader('content-type', 'image/png'); return res.end(png);
  }
  res.writeHead(404); res.end('{}');
});
const data = await mkdtemp(join(tmpdir(), 'moshu-reference-preview-'));
const gpuPort = await listen(gpu), port = await freePort(), previewPort = await freePort();
const origin = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['server/main.mjs'], { cwd: root, windowsHide: true, stdio: 'ignore',
  env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(previewPort) } });
async function api(path, method = 'GET', value) {
  const response = await fetch(origin + path, { method, headers: { 'content-type': 'application/json' },
    body: value === undefined ? undefined : JSON.stringify(value) });
  const result = await response.json(); assert.ok(response.ok, result.error); return result;
}
async function until(read, accept, message) {
  for (let i = 0; i < 150; i++) { const value = await read(); if (accept(value)) return value; await delay(100); }
  throw Error(message);
}
let browser;
try {
  await until(() => fetch(origin + '/api/projects').then(r => r.ok).catch(() => false), Boolean, 'Isolated app did not start');
  await api('/api/settings', 'PUT', { comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' } });
  const project = await api('/api/projects', 'POST', { title: '参考图预览验收' });
  const base = '/api/projects/' + project.id;
  const item = await api('/api/workflows', 'POST', { name: '参考图预览验收',
    packet: { format: 'moshu-workflow', version: 1, prompt: graph, positions, refs: {}, files: [] },
    metadata: { requiredReferenceNodes: ['78'], importCheck: { issues: ['参考图尚未核对'], notes: [] } } });
  const maskItem = await api('/api/workflows', 'POST', { name: '遮罩预览验收', packet: {
    format: 'moshu-workflow', version: 1, prompt: { mask: { class_type: 'LoadImageMask',
      inputs: { image: remoteFile, channel: 'alpha' }, _meta: { title: '遮罩图片' } } }, refs: {}, files: [] } });
  const uploaded = await fetch(origin + base + '/uploads', { method: 'POST',
    headers: { 'content-type': 'image/png', 'x-filename': 'local-reference.png' }, body: png });
  assert.equal(uploaded.status, 201); const local = await uploaded.json();
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [], failedSchemas = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400 && response.url().includes('/object_info/')) failedSchemas.push(response.url()); });
  page.setDefaultTimeout(15000);
  await page.goto(origin + '/#/project/' + project.id + '/workflow');
  await page.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  await page.locator('[data-wf-select] option[value="flow:' + item.id + '"]').waitFor({ state: 'attached' });
  await page.locator('[data-wf-select]').selectOption('flow:' + item.id);
  await page.getByRole('button', { name: '进阶', exact: true }).click();
  try { await page.waitForFunction(() => ['78', '118'].every(id => document.querySelector('[data-wf-board] [data-wf-node="' + id + '"]')?.classList.contains('wf-invalid'))); }
  catch (error) { throw Error(error.message + '\n' + await page.locator('[data-wf-fields]').innerText() + '\n' + await page.locator('[data-wf-board]').innerText() + '\n' + JSON.stringify({ errors, failedSchemas })); }
  await page.locator('[data-wf-problem="118"]').first().click();
  assert.ok(!(await page.locator('[data-wf-fields]').innerText()).includes('参考图尚未核对'), 'Loading current schemas replaces stale saved findings');
  assert.match(await page.locator('[data-wf-node-errors]').innerText(), /原因：[\s\S]*解决方法：/);
  await page.locator('[data-wf-node-panel] [data-wf-input="ckpt_name"]').selectOption('outfit-edit-fixture.safetensors');
  await page.waitForFunction(() => !document.querySelector('[data-wf-board] [data-wf-node="118"]')?.classList.contains('wf-invalid'));
  assert.equal(await page.locator('[data-wf-node-errors]').isVisible(), false);
  await page.locator('[data-wf-board] [data-wf-node="78"]').click();
  assert.match(await page.locator('[data-wf-node-errors]').innerText(), /参考图|图片/);
  const nodePreview = page.locator('[data-wf-node-panel] .wf-image-preview[data-wf-preview-id="78"]');
  const imageSelect = page.locator('[data-wf-node-panel] [data-wf-input="image"]');
  const readyImage = async locator => {
    await locator.locator('[data-wf-preview-image]').waitFor();
    await locator.locator('[data-wf-preview-image]').evaluate(img => new Promise((done, reject) => {
      if (img.complete) return img.naturalWidth ? done() : reject(Error('Image failed to decode'));
      img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => reject(Error('Image request failed')), { once: true });
    }));
  };
  const recheck = async () => {
    await page.getByRole('button', { name: '重新核对资源', exact: true }).click();
    try { await page.waitForFunction(() => !document.querySelector('[data-wf-op="run"]')?.disabled); }
    catch (error) { throw Error(error.message + '\n' + await page.locator('[data-wf-fields]').innerText()); }
  };
  const run = async expected => {
    await recheck(); await page.locator('[data-wf-op="run"]').click();
    await until(() => api(base), value => {
      const failed = value.tasks.find(t => t.state === 'failed'); assert.ok(!failed, failed?.message);
      return value.tasks.filter(t => t.state === 'done').length === expected;
    }, 'Mock workflow did not finish');
  };

  await imageSelect.selectOption(remoteFile); await readyImage(nodePreview);
  await page.waitForFunction(() => !document.querySelector('[data-wf-board] [data-wf-node="78"]')?.classList.contains('wf-invalid'));
  assert.equal(await page.locator('[data-wf-node-errors]').isVisible(), false);
  assert.ok(viewed.some(v => v.filename === '换装 & #.png' && v.subfolder === '用户/示例' && v.type === 'output'));
  assert.equal(await nodePreview.locator('img').evaluate(img => getComputedStyle(img).objectFit), 'contain');
  await run(1);
  assert.equal(prompts[0]['78'].inputs.image, remoteFile); assert.equal(uploads, 0);

  await page.locator('[data-wf-ref="78"]').selectOption(local.id); await readyImage(nodePreview);
  assert.match(await nodePreview.locator('img').getAttribute('src'), new RegExp(local.id));
  await nodePreview.locator('button[data-wf-preview-node]').click();
  await page.locator('.asset-viewer[open] img').waitFor();
  assert.match(await page.locator('.asset-viewer[open] img').getAttribute('src'), new RegExp(local.id));
  await page.locator('.asset-viewer[open]').getByRole('button', { name: '关闭', exact: true }).click();
  await imageSelect.selectOption(secondFile); await readyImage(nodePreview);
  assert.equal(await page.locator('[data-wf-ref="78"]').inputValue(), '');
  await run(2); assert.equal(prompts[1]['78'].inputs.image, secondFile); assert.equal(uploads, 0);

  await page.locator('[data-wf-upload="78"]').setInputFiles({ name: '新参考图.png', mimeType: 'image/png', buffer: png });
  await until(() => page.locator('[data-wf-ref="78"]').inputValue(), value => !!value && value !== local.id, 'Upload did not bind a new asset');
  const uploadedId = await page.locator('[data-wf-ref="78"]').inputValue();
  await readyImage(nodePreview); assert.match(await nodePreview.locator('img').getAttribute('src'), new RegExp(uploadedId));
  await run(3); assert.equal(uploads, 1); assert.equal(prompts[2]['78'].inputs.image, 'clothed-reference-fixture.png');
  await page.locator('[data-wf-board] [data-wf-node="119"]').click();
  assert.equal(await page.locator('[data-wf-node-panel] .wf-image-preview').count(), 0);
  await page.locator('[data-wf-board] [data-wf-node="78"]').click(); await readyImage(nodePreview);
  await until(() => api('/api/workflows/' + item.id), value => Object.keys(value.packet.refs).length === 1, 'Reference was not saved permanently');
  await page.locator('[data-wf-select]').selectOption('flow:' + maskItem.id);
  await page.locator('[data-wf-board] [data-wf-node="mask"]').click();
  await readyImage(page.locator('[data-wf-node-panel] .wf-image-preview[data-wf-preview-id="mask"]'));
  await page.locator('[data-wf-select]').selectOption('flow:' + item.id);
  await page.locator('[data-wf-board] [data-wf-node="78"]').click(); await readyImage(nodePreview);
  assert.match(await nodePreview.locator('img').getAttribute('src'), new RegExp(uploadedId));
  await page.reload();
  await page.locator('[data-wf-board] [data-wf-node="78"]').click(); await readyImage(nodePreview);
  assert.match(await nodePreview.locator('img').getAttribute('src'), new RegExp(uploadedId));

  await imageSelect.selectOption(missingFile);
  await until(() => nodePreview.innerText(), value => /失败|无法|不可用/.test(value), 'Missing remote image needs a readable failure state');
  assert.equal(await nodePreview.locator('img').isVisible(), false, 'Failed preview does not leave a broken image icon');
  await imageSelect.selectOption(remoteFile); await readyImage(nodePreview);
  await page.setViewportSize({ width: 390, height: 844 });
  await nodePreview.scrollIntoViewIfNeeded();
  const box = await nodePreview.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 391, 'Preview stays in the narrow viewport');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'No page overflow');
  const screenshots = join(root, '.local', 'ui-audit-2026-12-03'); await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: join(screenshots, 'workflow-reference-preview-mobile.png') });
  await page.setViewportSize({ width: 1440, height: 1000 }); await nodePreview.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(screenshots, 'workflow-reference-preview.png') });

  await until(() => api('/api/workflows/' + item.id), value => value.packet.prompt['78'].inputs.image === remoteFile, 'Remote choice was not saved');
  const choices = definitions.LoadImage.input.required.image[0];
  choices.splice(choices.indexOf(remoteFile), 1);
  await page.getByRole('button', { name: '检测连接', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-wf-board] [data-wf-node="78"]')?.classList.contains('wf-invalid'));
  await page.locator('[data-wf-board] [data-wf-node="78"]').click();
  assert.match(await page.locator('[data-wf-node-errors]').innerText(), /当前服务找不到|当前不可用|参考图/);
  assert.equal(await page.locator('[data-wf-op="run"]').isDisabled(), true);
  choices.push(remoteFile);
  const removedType = 'CFGNorm', removedDefinition = definitions[removedType];
  const removedId = Object.keys(graph).find(id => graph[id].class_type === removedType);
  delete definitions[removedType];
  await page.getByRole('button', { name: '检测连接', exact: true }).click();
  await page.waitForFunction(id => document.querySelector('[data-wf-board] [data-wf-node="' + id + '"]')?.classList.contains('wf-invalid'), removedId);
  await page.locator('[data-wf-board] [data-wf-node="' + removedId + '"]').click();
  assert.match(await page.locator('[data-wf-node-errors]').innerText(), /CFGNorm/);
  definitions[removedType] = removedDefinition;
  await page.getByRole('button', { name: '检测连接', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[data-wf-board] .wf-invalid'));
  assert.equal(await page.locator('[data-wf-node-errors]').isVisible(), false);
  assert.deepEqual(errors, []);
  assert.deepEqual(failedSchemas, [], 'Every custom node schema loads through the proxy');
  console.log('PASS · 远端/本地/上传/遮罩预览、中文路径与 output 参数、选择和执行一致、远端图片解锁运行、放大、切换节点/工作流、永久保存刷新、404 恢复、390px布局及错误节点高亮/定位/原因解决方案/修复清除');
} finally {
  await browser?.close();
  if (app.exitCode === null) { const exited = once(app, 'exit'); app.kill(); await exited; }
  gpu.closeAllConnections(); await new Promise(done => gpu.close(done));
  assert.ok(resolve(data).startsWith(resolve(tmpdir()) + sep));
  await rm(data, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
