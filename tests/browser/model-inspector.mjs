import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

async function availablePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const p = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return p;
}
const data = await mkdtemp(join(tmpdir(), 'moshu-inspector-'));
const main = await availablePort(),
  preview = await availablePort();
const origin = 'http://127.0.0.1:' + main;
let count = 0;
const model = createServer(async (req, res) => {
  for await (const _ of req) {
  }
  const n = ++count;
  res.setHeader('content-type', 'text/event-stream');
  res.write(
    'data: ' +
      JSON.stringify({
        model: 'demo-' + n,
        choices: [
          { delta: { content: '文字' + n, reasoning_summary: '公开摘要' + n } },
        ],
      }) +
      '\n\n',
  );
  await delay(80);
  res.end(
    'data: ' +
      JSON.stringify({
        choices: [],
        usage: {
          prompt_tokens: 20,
          completion_tokens: n,
          total_tokens: 20 + n,
        },
      }) +
      '\n\ndata: [DONE]\n\n',
  );
}).listen(0, '127.0.0.1');
await once(model, 'listening');
const proc = spawn(process.execPath, ['server/main.mjs'], {
  windowsHide: true,
  stdio: 'ignore',
  env: {
    ...process.env,
    PORT: main,
    MOSHU_PREVIEW_PORT: preview,
    MOSHU_DATA: data,
  },
});
const exited = once(proc, 'exit');
let browser;
const request = async (path, method, body) => {
  const r = await fetch(origin + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  assert.ok(r.ok, path + ' HTTP ' + r.status);
  return r.json();
};
try {
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(origin + '/api/projects')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(100);
  }
  await request('/api/settings', 'PUT', {
    chat: {
      baseUrl: 'http://127.0.0.1:' + model.address().port,
      model: 'requested',
    },
  });
  const project = await request('/api/projects', 'POST', { title: '模型侧栏' });
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/#/project/' + project.id);
  const tab = page.getByRole('button', { name: '模型信息', exact: true });
  await tab.click();
  await page.getByText('还没有模型记录', { exact: true }).waitFor();
  const send = (text, conversationId = project.id) =>
    request('/api/projects/' + project.id + '/messages', 'POST', {
      mode: 'chat',
      content: text,
      conversationId,
    });
  const first = await send('比较第一组数据');
  await page.getByText('公开摘要1', { exact: true }).waitFor();
  await page
    .locator('.model-report header span')
    .getByText('已完成', { exact: true })
    .waitFor();
  await send('比较第二组数据');
  await page.getByText('公开摘要2', { exact: true }).waitFor();
  await page.getByLabel('查看模型记录').selectOption(first.id);
  assert.equal(
    await page.locator('.model-report header strong').textContent(),
    'demo-1',
  );
  await page.getByRole('button', { name: '预览', exact: true }).click();
  await tab.click();
  assert.equal(await page.locator('.model-summary').textContent(), '公开摘要1');
  await page.reload();
  await tab.click();
  await page.getByLabel('查看模型记录').selectOption(first.id);
  const total = page
    .locator('.model-stat')
    .filter({ has: page.getByText('总 Tokens', { exact: true }) });
  assert.equal(await total.locator('dd').textContent(), '21');
  await page.getByRole('button', { name: '对话记录', exact: true }).click();
  await page.getByRole('button', { name: '新建对话', exact: true }).click();
  await page.locator('#record-new-chat input').fill('独立会话');
  await page
    .locator(
      '#record-new-chat button[type=submit],#record-new-chat button:not([type])',
    )
    .last()
    .click();
  await page.waitForURL((u) => u.hash.includes('?chat='));
  const secondId = new URLSearchParams(
    new URL(page.url()).hash.split('?')[1],
  ).get('chat');
  await tab.click();
  await page.getByText('还没有模型记录', { exact: true }).waitFor();
  await send('只在独立会话出现', secondId);
  await page.getByText('公开摘要3', { exact: true }).waitFor();
  const options = page.getByLabel('查看模型记录').locator('option');
  await page.waitForFunction(() =>
    Array.from(document.querySelector('.model-picker select').options).some(
      (o) => o.textContent === '只在独立会话出现',
    ),
  );
  assert.deepEqual(await options.allTextContents(), [
    '自动跟随最新对话',
    '只在独立会话出现',
  ]);
  await page.goto(origin + '/#/project/' + project.id + '?chat=' + project.id);
  await tab.click();
  await page.getByText('当前对话中的回复', { exact: true }).waitFor();
  await page.waitForFunction(() =>
    Array.from(document.querySelector('.model-picker select').options).some(
      (o) => o.textContent === '比较第一组数据',
    ),
  );
  assert.equal(
    (await options.allTextContents()).includes('只在独立会话出现'),
    false,
  );
  await page.getByRole('link', { name: '编程', exact: true }).click();
  await tab.click();
  await page.getByText('项目中的对话回复', { exact: true }).waitFor();
  assert.equal(await options.count(), 4);
  assert.ok((await options.allTextContents()).includes('只在独立会话出现'));
  assert.deepEqual(errors, []);
  console.log(
    'PASS · 模型侧栏实时更新、刷新保留历史、按会话隔离，编程页显示全项目记录',
  );
} finally {
  await browser?.close();
  proc.kill();
  await exited;
  model.closeAllConnections();
  await new Promise((resolve) => model.close(resolve));
  await rm(data, { recursive: true, force: true });
}
