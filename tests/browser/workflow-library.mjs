import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function freePort() {
  const server = createServer(), port = await listen(server);
  await new Promise((done) => server.close(done));
  return port;
}
const definitions = {
  LoadImage: { input: { required: { image: [['fixture.png'], { image_upload: true }] } }, output: ['IMAGE', 'MASK'] },
  LibraryImageEdit: { input: { required: { image: ['IMAGE'], prompt: ['STRING', { multiline: true }] } }, output: ['IMAGE'] },
  SaveImage: { input: { required: { images: ['IMAGE'], filename_prefix: ['STRING'] } }, output: [], output_node: true },
};
let runRequests = 0;
const gpu = createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/object_info') return res.end(JSON.stringify(definitions));
  if (req.url.startsWith('/object_info/')) {
    const type = decodeURIComponent(req.url.slice('/object_info/'.length));
    return res.end(JSON.stringify({ [type]: definitions[type] }));
  }
  if (req.url === '/prompt') runRequests++;
  res.writeHead(404);
  res.end('{}');
});
const imageData = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6LhwAAAAASUVORK5CYII=';
const initialPrompt = 'A watercolor garden in soft morning light';
const updatedPrompt = 'A watercolor garden with a blue bench and warm afternoon light';
const packet = {
  format: 'moshu-workflow', version: 1, name: '跨项目永久工作流验收',
  prompt: {
    a: { class_type: 'LoadImage', inputs: { image: 'fixture.png' }, _meta: { title: '读取参考图' } },
    b: { class_type: 'LibraryImageEdit', inputs: { image: ['a', 0], prompt: initialPrompt }, _meta: { title: '修改画面' } },
    c: { class_type: 'SaveImage', inputs: { images: ['b', 0], filename_prefix: 'library' } },
  },
  positions: { a: { x: 24, y: 24 }, b: { x: 304, y: 24 }, c: { x: 584, y: 24 } },
  refs: { a: 'reference' }, files: [{ key: 'reference', name: 'fixture.png', data: 'data:image/png;base64,' + imageData }],
};
const data = await mkdtemp(join(tmpdir(), 'moshu-browser-library-'));
const gpuPort = await listen(gpu), port = await freePort(), previewPort = await freePort();
const origin = 'http://127.0.0.1:' + port;
let app, browser;
async function start() {
  app = spawn(process.execPath, ['server/main.mjs'], {
    cwd: root, windowsHide: true, stdio: 'ignore',
    env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(previewPort) },
  });
  for (let i = 0; i < 150; i++) {
    if (app.exitCode !== null) throw Error('Isolated server exited');
    if (await fetch(origin + '/api/projects').then((r) => r.ok).catch(() => false)) return;
    await delay(100);
  }
  throw Error('Isolated server did not start');
}
async function stop() {
  if (app && app.exitCode === null) {
    const exit = once(app, 'exit');
    app.kill();
    await exit;
  }
}
async function api(path, method = 'GET', value) {
  const response = await fetch(origin + '/api/' + path, {
    method, headers: { 'content-type': 'application/json' },
    body: value === undefined ? undefined : JSON.stringify(value),
  });
  const result = await response.json();
  assert.ok(response.ok, method + ' ' + path + ': ' + result.error);
  return result;
}
async function until(read, accept, message) {
  for (let i = 0; i < 100; i++) {
    const value = await read();
    if (accept(value)) return value;
    await delay(100);
  }
  throw Error(message);
}
try {
  await start();
  await api('settings', 'PUT', { comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' } });
  const source = await api('projects', 'POST', { title: '上传工作流项目' });
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const openProject = async (projectId) => {
    await page.goto(origin + '/#/project/' + projectId + '/workflow');
    await page.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  };
  const promptField = async (target = page) => {
    await target.locator('[data-wf-op="advanced"]').click();
    await target.locator('[data-wf-op="node-settings"]').click();
    await target.locator('[data-wf-node="b"]').click();
    const field = target.locator('[data-wf-node-panel] [data-wf-input="prompt"]');
    await field.waitFor();
    return field;
  };
  await openProject(source.id);
  await page.locator('[data-wf-file]').setInputFiles({ name: 'library-fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(packet)) });
  const savedList = await until(() => api('workflows'), (value) => value.items.some((item) => item.name === packet.name), 'Uploaded workflow did not enter the permanent library');
  const key = savedList.items.find((item) => item.name === packet.name).id;
  await page.waitForFunction(() => document.querySelector('[data-wf-library-status]')?.textContent.includes('已永久保存'));
  assert.equal(await page.locator('[data-wf-select]').inputValue(), 'flow:' + key);
  const firstVersion = await api('workflows/' + key);
  assert.equal(firstVersion.packet.files.length, 1);
  const originalAssetId = firstVersion.packet.files[0].assetId;
  assert.ok(originalAssetId);

  const destination = await api('projects', 'POST', { title: '跨项目使用工作流' });
  await openProject(destination.id);
  await page.locator('[data-wf-select]').selectOption('flow:' + key);
  await page.waitForFunction(() => document.querySelectorAll('[data-wf-board] .wf-node').length === 3);
  const destinationState = await until(() => api('projects/' + destination.id), (value) => value.assets.length === 1, 'Opening shared workflow did not restore the reference image');
  assert.notEqual(destinationState.assets[0].id, originalAssetId);
  assert.deepEqual(Buffer.from(await (await fetch(origin + destinationState.assets[0].url)).arrayBuffer()), Buffer.from(imageData, 'base64'));
  const field = await promptField();
  assert.equal(await field.inputValue(), initialPrompt);
  assert.equal((await api('workflows/' + key)).revision, firstVersion.revision, 'Merely opening a workflow in another project must not change the shared revision');
  const stalePage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  stalePage.on('pageerror', (error) => errors.push(error.message));
  await stalePage.goto(origin + '/#/project/' + source.id + '/workflow');
  await stalePage.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  const staleField = await promptField(stalePage);
  assert.equal(await staleField.inputValue(), initialPrompt);
  await field.fill(updatedPrompt);
  await field.blur();
  const updated = await until(() => api('workflows/' + key), (value) => value.packet.prompt.b.inputs.prompt === updatedPrompt, 'Node edits were not autosaved to the shared library');
  assert.ok(updated.revision > firstVersion.revision);
  await page.waitForFunction(() => document.querySelector('[data-wf-library-status]')?.textContent.includes('已永久保存'));

  await staleField.fill('An unsynced change from an older open project');
  await staleField.blur();
  await stalePage.waitForFunction(() => document.querySelector('[data-wf-library-status]')?.textContent.includes('较新版本'));
  assert.equal((await api('workflows/' + key)).packet.prompt.b.inputs.prompt, updatedPrompt, 'An older window must not overwrite newer shared edits');
  assert.equal(await staleField.inputValue(), 'An unsynced change from an older open project', 'Conflicting user text remains editable');
  await stalePage.close();

  await api('projects/' + source.id + '/record', 'DELETE', { confirm: source.id });
  assert.equal((await fetch(origin + '/api/projects/' + source.id)).status, 404);
  assert.equal((await api('workflows/' + key)).packet.prompt.b.inputs.prompt, updatedPrompt);
  await page.goto('about:blank');
  await stop();
  await start();
  const fresh = await api('projects', 'POST', { title: '重启后的新项目' });
  await openProject(fresh.id);
  await page.locator('[data-wf-select]').selectOption('flow:' + key);
  await page.waitForFunction(() => document.querySelectorAll('[data-wf-board] .wf-node').length === 3);
  assert.equal(await (await promptField()).inputValue(), updatedPrompt);
  const restoredProject = await api('projects/' + fresh.id);
  assert.equal(restoredProject.assets.length, 1);
  assert.deepEqual(Buffer.from(await (await fetch(origin + restoredProject.assets[0].url)).arrayBuffer()), Buffer.from(imageData, 'base64'));
  assert.equal((await api('workflows')).items.length, 1, 'Cross-project usage does not duplicate the library entry');
  assert.equal(runRequests, 0, 'Persistence verification must not invoke image generation');
  assert.deepEqual(errors, []);
  console.log('PASS workflow library: upload, shared selection, automatic edits, conflict protection, independent media, source deletion and restart');
} finally {
  await browser?.close();
  await stop();
  gpu.closeAllConnections();
  await new Promise((done) => gpu.close(done));
  assert.ok(resolve(data).startsWith(resolve(tmpdir()) + sep));
  await rm(data, { recursive: true, force: true });
}
