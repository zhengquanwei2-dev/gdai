import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocketServer } from '../../integrations/images/node_modules/ws/wrapper.mjs';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
async function listen(server) { server.listen(0, '127.0.0.1'); await once(server, 'listening'); return server.address().port; }
async function freePort() { const s = createServer(); const p = await listen(s); await new Promise(r => s.close(r)); return p; }
const definitions = {
  FixtureSource: { input: { required: { prompt: ['STRING', { multiline: true }] } }, output: ['IMAGE'] },
  FixtureSampler: { input: { required: { image: ['IMAGE'], steps: ['INT', { min: 1, max: 100 }] } }, output: ['IMAGE'] },
  SaveImage: { input: { required: { images: ['IMAGE'], filename_prefix: ['STRING'] } }, output: [], output_node: true },
};
const graph = {
  a: { class_type: 'FixtureSource', inputs: { prompt: 'A watercolor garden' }, _meta: { title: '准备画面' } },
  b: { class_type: 'FixtureSampler', inputs: { image: ['a', 0], steps: 10 }, _meta: { title: '生成画面' } },
  c: { class_type: 'SaveImage', inputs: { images: ['b', 0], filename_prefix: 'fixture' }, _meta: { title: '保存成品' } },
};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
const sessions = new Map(), runs = [];
const gpu = createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/object_info') return res.end(JSON.stringify(definitions));
  if (req.url.startsWith('/object_info/')) {
    const type = decodeURIComponent(req.url.slice('/object_info/'.length));
    return res.end(JSON.stringify({ [type]: definitions[type] }));
  }
  if (req.url === '/prompt') {
    const body = await new Response(req, { duplex: 'half' }).json();
    const run = { id: 'progress-' + (runs.length + 1), client: sessions.get(body.client_id), state: 'running', body };
    assert.ok(run.client, 'The app connected to Comfy events before submitting');
    runs.push(run);
    return res.end(JSON.stringify({ prompt_id: run.id }));
  }
  if (req.url.startsWith('/history/')) {
    const run = runs.find(r => r.id === req.url.slice('/history/'.length));
    if (!run || run.state === 'running') return res.end('{}');
    if (run.state === 'failed') return res.end(JSON.stringify({ [run.id]: {
      status: { status_str: 'error', messages: [['execution_error', { node_id: 'b', exception_message: 'Fixture failed deliberately' }]] }, outputs: {},
    } }));
    return res.end(JSON.stringify({ [run.id]: { status: { completed: true }, outputs: { c: { images: [{ filename: 'done.png' }] } } } }));
  }
  if (req.url.startsWith('/view?')) { res.setHeader('content-type', 'image/png'); return res.end(png); }
  res.writeHead(404); res.end('{}');
});
const ws = new WebSocketServer({ server: gpu });
ws.on('connection', (client, req) => sessions.set(new URL(req.url, 'http://local').searchParams.get('clientId'), client));
const data = await mkdtemp(join(tmpdir(), 'moshu-workflow-progress-'));
const gpuPort = await listen(gpu), port = await freePort(), previewPort = await freePort();
const origin = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root, windowsHide: true, stdio: 'ignore',
  env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(previewPort) },
});
async function api(path, method = 'GET', value) {
  const response = await fetch(origin + path, { method, headers: { 'content-type': 'application/json' }, body: value === undefined ? undefined : JSON.stringify(value) });
  const result = await response.json(); assert.ok(response.ok, result.error); return result;
}
const emit = (run, type, value = {}) => run.client.send(JSON.stringify({ type, data: { prompt_id: run.id, ...value } }));
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (app.exitCode !== null) throw Error('Isolated app exited');
    if (await fetch(origin + '/api/bootstrap').then(r => r.ok).catch(() => false)) { ready = true; break; }
    await delay(100);
  }
  assert.ok(ready);
  await api('/api/settings', 'PUT', { comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' } });
  const project = await api('/api/projects', 'POST', { title: '实时工作流进度验收' });
  await api('/api/projects/' + project.id + '/drafts/workflow', 'PUT', {
    revision: 0, data: { current: 'flow:progress-fixture', viewMode: 'advanced',
      imported: [
        { id: 'progress-fixture', name: '实时进度测试', json: graph },
        { id: 'another-fixture', name: '另一份画布', json: graph },
      ], edits: {}, layouts: {}, refs: {}, boards: [], legacyText: {},
    },
  });
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const op = name => page.locator('[data-wf-op="' + name + '"]');
  const bar = page.locator('[data-wf-progress-bar]');
  const current = page.locator('[data-wf-node="b"]');
  const waitPercent = value => page.waitForFunction(value => document.querySelector('[data-wf-progress-bar]')?.getAttribute('aria-valuenow') === String(value), value);
  async function begin(number) {
    await page.waitForFunction(() => !document.querySelector('[data-wf-op="run"]')?.disabled);
    await op('run').click();
    for (let i = 0; i < 200 && runs.length < number; i++) await delay(30);
    assert.equal(runs.length, number);
    const run = runs.at(-1);
    assert.equal(run.body.prompt.b.class_type, 'FixtureSampler');
    emit(run, 'execution_start'); emit(run, 'execution_cached', { nodes: ['a'] });
    emit(run, 'executing', { node: 'b' }); emit(run, 'progress', { node: 'b', value: 5, max: 10 });
    await waitPercent(50);
    assert.ok(await current.evaluate(el => el.classList.contains('wf-executing')));
    assert.match(await current.textContent(), /运行中.*50%/);
    assert.equal(await page.getByRole('progressbar', { name: '当前节点进度' }).getAttribute('value'), '50');
    return run;
  }
  await page.goto(origin + '/#/project/' + project.id + '/workflow');
  await page.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  const first = await begin(1);
  const screenshots = join(root, '.local', 'ui-audit-2026-12-03');
  await mkdir(screenshots, { recursive: true });
  await page.locator('.wf-canvas-panel').screenshot({ path: join(screenshots, 'workflow-progress-running.png') });
  assert.match(await page.locator('[data-wf-progress-label]').textContent(), /按节点估算/);
  assert.ok(await page.locator('[data-wf-node="a"]').evaluate(el => el.classList.contains('wf-cached')));
  await op('larger').click();
  assert.ok(await current.evaluate(el => el.classList.contains('wf-executing')), 'Zoom redraw keeps the active node highlighted');
  await op('layout').click();
  assert.ok(await current.evaluate(el => el.classList.contains('wf-executing')), 'Layout redraw keeps the active node highlighted');
  await page.locator('[data-wf-select]').selectOption('flow:another-fixture');
  await page.waitForFunction(() => document.querySelector('[data-wf-progress-detail]')?.textContent.includes('另一个工作流'));
  assert.equal(await page.locator('.wf-executing, .wf-cached, .wf-completed').count(), 0, 'The other canvas does not borrow node states');
  await page.locator('[data-wf-select]').selectOption('flow:progress-fixture');
  await page.locator('[data-wf-node="b"].wf-executing').waitFor();
  await page.reload();
  await page.locator('[data-wf-node="b"].wf-executing').waitFor();
  await waitPercent(50);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await op('canvas-expand').click();
    await page.locator('.wf-canvas-panel.is-expanded').waitFor();
    await bar.scrollIntoViewIfNeeded();
    const bounds = await bar.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y >= 0 && bounds.y + bounds.height <= 1000, width + ': progress remains visible in expanded canvas');
    assert.ok(await current.evaluate(el => el.classList.contains('wf-executing')));
    if (width === 390) await page.screenshot({ path: join(screenshots, 'workflow-progress-mobile.png') });
    await page.keyboard.press('Escape');
    await page.locator('.wf-canvas-panel.is-expanded').waitFor({ state: 'detached' });
  }
  emit(first, 'executing', { node: 'c' });
  await page.locator('[data-wf-node="c"].wf-executing').waitFor();
  assert.ok(await current.evaluate(el => el.classList.contains('wf-completed')));
  assert.equal(await page.getByRole('progressbar', { name: '当前节点进度' }).getAttribute('value'), null, 'A node without reported steps has an indeterminate progress bar');
  emit(first, 'executing', { node: null });
  await waitPercent(99);
  assert.equal(await page.locator('.wf-executing').count(), 0);
  first.state = 'done';
  await waitPercent(100);
  await page.getByText('工作流已完成', { exact: true }).waitFor();
  assert.equal((await api('/api/projects/' + project.id)).assets.length, 1);

  const second = await begin(2);
  emit(second, 'execution_error', { node_id: 'b', exception_message: 'Fixture failed deliberately', executed: ['a'] });
  await page.locator('[data-wf-node="b"].wf-failed').waitFor();
  second.state = 'failed';
  await page.getByText('工作流执行失败', { exact: true }).waitFor();
  assert.notEqual(await bar.getAttribute('aria-valuenow'), '100');
  assert.equal(await page.locator('.wf-executing').count(), 0);

  const third = await begin(3);
  await op('stop').click();
  await page.getByText('工作流已停止', { exact: true }).waitFor();
  assert.notEqual(await bar.getAttribute('aria-valuenow'), '100');
  assert.equal(await page.locator('.wf-executing').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS · 真实应用 + SSE + 模拟 Comfy WebSocket：节点高亮/缓存/完成状态、整体与节点百分比、缩放/整理/刷新保留、切换画布隔离、390px/放大画布、失败/停止/保存后完成');
} finally {
  await browser?.close();
  if (app.exitCode === null) { const exited = once(app, 'exit'); app.kill(); await exited; }
  for (const client of ws.clients) client.terminate();
  ws.close(); gpu.closeAllConnections(); await new Promise(resolve => gpu.close(resolve));
  await rm(data, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
