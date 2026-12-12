import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

async function listen(s) {
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  return s.address().port;
}
async function freePort() {
  const s = createServer();
  const port = await listen(s);
  await new Promise((r) => s.close(r));
  return port;
}
const dir = await mkdtemp(join(tmpdir(), 'moshu-flow-assistant-'));
const defs = {
  SaveImage: {
    input: { required: { images: ['IMAGE'], filename_prefix: ['STRING'] } },
    output: [],
  },
};
let prompts = 0,
  shownSchemas,
  release,
  mode = 'missing';
const gpu = createServer(async (req, res) => {
  if (req.url === '/prompt') {
    const { prompt } = await new Response(req, { duplex: 'half' }).json();
    if (
      prompt['1']?.inputs?.model !== 'poster.safetensors' ||
      prompt['2']?.inputs?.images?.[0] !== '1'
    ) {
      res.writeHead(400);
      return res.end('{"error":"invalid fixture graph"}');
    }
    prompts++;
    return res.end('{"prompt_id":"fixture-poster"}');
  }
  if (req.url === '/history/fixture-poster')
    return res.end(
      JSON.stringify({
        'fixture-poster': {
          status: { completed: true },
          outputs: { 2: { images: [{ filename: 'poster.png' }] } },
        },
      }),
    );
  if (req.url.startsWith('/view?'))
    return res.end(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=',
        'base64',
      ),
    );
  const type = decodeURIComponent(req.url.slice('/object_info/'.length));
  res.end(
    JSON.stringify(req.url === '/object_info' ? defs : { [type]: defs[type] }),
  );
});
const model = createServer(async (req, res) => {
  const raw = JSON.parse(await new Response(req, { duplex: 'half' }).text());
  const input = JSON.parse(raw.messages[1].content);
  const type = 'PosterMaker';
  if (input.availableNodeTypes !== undefined) {
    res.setHeader('content-type', 'application/json');
    return res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              role: 'assistant',
              content: JSON.stringify({
                types: [type, 'SaveImage'],
                direction: '正在搭建海报工作流。',
              }),
            },
          },
        ],
      }),
    );
  }
  shownSchemas = input.schemas;
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const write = (o) =>
    res.write(
      'data: ' +
        JSON.stringify({
          choices: [{ index: 0, delta: { content: JSON.stringify(o) + '\n' } }],
        }) +
        '\n\n',
    );
  write({ type: 'header', name: '海报草图' });
  write({
    type: 'node',
    id: '1',
    class_type: type,
    title: '海报底图',
    inputs: { model: 'poster.safetensors' },
  });
  await new Promise((r) => {
    release = r;
    res.on('close', r);
  });
  if (res.destroyed) return;
  write({
    type: 'node',
    id: '2',
    class_type: 'SaveImage',
    title: '保存图片',
    inputs: { images: ['1', 0], filename_prefix: 'poster' },
  });
  if (mode !== 'broken')
    write({
      type: 'finish',
      summary: '可保存设计。',
      requirements: [
        {
          kind: 'model',
          name: 'poster.safetensors',
          loader: type,
          input: 'model',
          reason: '生成海报所需',
          alternative: '可改用已安装的海报模型',
        },
      ],
    });
  res.end('data: [DONE]\n\n');
});
const gpuPort = await listen(gpu),
  modelPort = await listen(model),
  port = await freePort(),
  preview = await freePort();
const url = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['server/main.mjs'], {
  env: {
    ...process.env,
    MOSHU_DATA: dir,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: String(preview),
  },
  stdio: 'ignore',
  windowsHide: true,
});
async function api(path, method = 'GET', data) {
  const r = await fetch(url + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await r.json();
  assert.ok(r.ok, value.error);
  return value;
}
let browser;
try {
  for (let i = 0; i < 80; i++) {
    try {
      await api('/api/bootstrap');
      break;
    } catch {
      await delay(100);
    }
  }
  await api('/api/settings', 'PUT', {
    chat: { baseUrl: 'http://127.0.0.1:' + modelPort, model: 'fixture' },
    comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' },
  });
  const project = await api('/api/projects', 'POST', { title: '画布搭建测试' });
  browser = await chromium.launch({
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1380, height: 900 },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '/#/project/' + project.id + '/workflow');
  const btn = (s) => page.getByRole('button', { name: s, exact: true });
  await page.locator('text=ComfyUI 已连接').first().waitFor();
  await btn('新建工作流').click();
  const original = await page.locator('[data-wf-select]').inputValue();
  const build = async () => {
    await page.locator('[data-agent-request]').fill('做一张海报');
    await btn('开始搭建').click();
    await page.locator('.wf-agent-board .wf-node').first().waitFor();
  };
  await btn('描述需求').click();
  await build();
  assert.equal(await page.locator('.wf-agent-board .wf-node').count(), 1);
  assert.equal(await page.locator('[data-wf-select]').inputValue(), original);
  assert.equal(await btn('保存为新工作流').isVisible(), false);
  release();
  await btn('保存为新工作流').waitFor();
  assert.equal(await page.locator('.wf-agent-board .wf-node').count(), 2);
  assert.equal(await page.locator('.wf-agent-board svg path').count(), 1);
  assert.ok(
    await page
      .locator('[data-agent-check]')
      .innerText()
      .then(
        (t) => t.includes('PosterMaker') && t.includes('poster.safetensors'),
      ),
  );
  await btn('保存为新工作流').click();
  const saved = await page.locator('[data-wf-select]').inputValue();
  assert.notEqual(saved, original);
  assert.ok(await btn('运行工作流').isDisabled());
  assert.equal(prompts, 0);
  await page.locator('[data-wf-select]').selectOption(original);
  assert.equal(await page.locator('[data-wf-board] .wf-node').count(), 0);
  await page.locator('[data-wf-select]').selectOption(saved);
  defs.PosterMaker = {
    input: { required: { model: [['poster.safetensors']] } },
    output: ['IMAGE'],
  };
  await btn('重新核对资源').click();
  await page.waitForFunction(
    () => !document.querySelector('[data-wf-op=run]').disabled,
  );
  await btn('运行工作流').click();
  for (let i = 0; i < 60 && !prompts; i++) await delay(50);
  assert.equal(prompts, 1);
  let delivered = false;
  for (let i = 0; i < 100; i++) {
    const latest = await api('/api/projects/' + project.id);
    if (
      latest.tasks.some((t) => t.state === 'done') &&
      latest.assets.some((a) => a.mime === 'image/png')
    ) {
      delivered = true;
      break;
    }
    await delay(75);
  }
  assert.ok(delivered, '助手生成的工作流在验收服务完成并写入项目作品');
  await btn('描述需求').click();
  await build();
  await btn('取消搭建').click();
  await page.waitForFunction(() =>
    document
      .querySelector('[data-agent-progress]')
      .textContent.includes('取消'),
  );
  assert.equal(await page.locator('[data-wf-select]').inputValue(), saved);
  assert.ok(await btn('开始搭建').isVisible());
  await build();
  assert.ok(shownSchemas.PosterMaker);
  mode = 'broken';
  release();
  await page.waitForFunction(() =>
    document
      .querySelector('[data-agent-progress]')
      .textContent.includes('完成标记'),
  );
  assert.equal(await page.locator('[data-wf-select]').inputValue(), saved);
  await page.reload();
  await page.locator('[data-wf-board] .wf-node').first().waitFor();
  assert.equal(await page.locator('[data-wf-select]').inputValue(), saved);
  assert.deepEqual(errors, []);
  console.log(
    'PASS · 逐节点流式画布、连接线、保存隔离与刷新、缺模型/节点说明、资源补齐解锁、用户手动运行、取消与模型中断均验证',
  );
} finally {
  release?.();
  await browser?.close();
  if (app.exitCode === null) {
    const exit = once(app, 'exit');
    app.kill();
    await exit;
  }
  for (const s of [gpu, model]) {
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
  }
  await rm(dir, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 150,
  });
}
