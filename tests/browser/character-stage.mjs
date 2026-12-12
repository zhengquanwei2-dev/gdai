import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const screenshots =
  process.env.MOSHU_CAPTURE_DIR ||
  join(root, '检查报告/2026-12-02/角色动作');
const data = await mkdtemp(join(tmpdir(), 'moshu-character-stage-'));

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function freePort() {
  const probe = createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// This local OpenAI-compatible fixture holds each stream until the browser has
// seen the prior scene. It never reads secrets, connects to a paid model or runs a GPU job.
const pending = [];
const model = createServer(async (req, res) => {
  for await (const _ of req) {}
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.flushHeaders();
  pending.push(res);
});
const modelPort = await listen(model);
const port = await freePort();
let previewPort = await freePort();
while (previewPort === port) previewPort = await freePort();
const origin = 'http://127.0.0.1:' + port;
const service = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root,
  windowsHide: true,
  stdio: 'ignore',
  env: {
    ...process.env,
    MOSHU_DATA: data,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: String(previewPort),
  },
});
const serviceExited = once(service, 'exit');
const wait = async (check, message, timeout = 18000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await check()) return;
    await delay(60);
  }
  assert.fail(message);
};
async function api(path, method = 'GET', body) {
  const response = await fetch(origin + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  assert.ok(response.ok, path + ' HTTP ' + response.status);
  return response.json();
}
let browser;
try {
  await wait(
    () => fetch(origin + '/api/bootstrap').then((r) => r.ok).catch(() => false),
    '临时模枢服务未启动',
  );
  await api('/api/settings', 'PUT', {
    chat: {
      baseUrl: 'http://127.0.0.1:' + modelPort,
      model: 'local-character-fixture',
    },
  });
  const project = await api('/api/projects', 'POST', {
    title: '小枢动作验收',
  });
  const projectPath = '/api/projects/' + project.id;
  await mkdir(screenshots, { recursive: true });

  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 860 },
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/#/project/' + project.id);

  const headerStatus = page.locator('#topbar .character-chip');
  const headerStyle = await headerStatus.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      border: style.borderTopWidth,
      shadow: style.boxShadow,
    };
  });
  assert.equal(headerStyle.background, 'rgba(0, 0, 0, 0)');
  assert.equal(headerStyle.border, '0px');
  assert.equal(headerStyle.shadow, 'none');
  const face = async (scope, scene) => {
    const mascot = scope.locator(
      'moshu-mascot[data-scene="' + scene + '"]',
    );
    await mascot.waitFor({ state: 'visible' });
    return mascot;
  };
  const label = async () => {
    const actual = (
      await headerStatus.locator('[data-character-label]').innerText()
    ).trim();
    assert.ok(actual, '页头状态应有可读文字');
    assert.equal(
      await page.locator('#dialog.character-dialog').count(),
      0,
      '小枢状态不应打开额外弹窗',
    );
    return actual;
  };

  await face(headerStatus, 'idle');
  const task = await api(projectPath + '/messages', 'POST', {
    mode: 'chat',
    content: '写一句可爱的回复。',
    conversationId: project.id,
  });
  await wait(() => pending.length === 1, '模型请求未抵达测试服务');
  await face(headerStatus, 'thinking');
  assert.equal(
    await headerStatus.getAttribute('data-action'),
    null,
    '页头状态不应表现为可点击入口',
  );
  await label();
  await page.screenshot({
    path: join(screenshots, '小枢-认真等待模型.png'),
  });

  pending[0].write(
    'data: ' +
      JSON.stringify({
        model: 'local-character-fixture',
        choices: [
          {
            index: 0,
            delta: { content: '故事从一颗会打喷嚏的星星开始。' },
          },
        ],
      }) +
      '\n\n',
  );
  await face(headerStatus, 'speaking');
  await label();
  await page.screenshot({
    path: join(screenshots, '小枢-正在回复.png'),
  });

  pending[0].end(
    'data: ' +
      JSON.stringify({
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
      }) +
      '\n\ndata: [DONE]\n\n',
  );
  await face(headerStatus, 'success');
  await label();
  await page.screenshot({
    path: join(screenshots, '小枢-欢呼完成.png'),
  });

  await page.keyboard.press('Escape');
  await page.locator('[data-action="settings"]').click();
  await page
    .locator('[data-action="settings-tab"][data-tab="motion"]')
    .click();
  const rehearsal = page.locator(
    'dialog[open] [data-rehearsal]',
  );
  const picker = rehearsal.locator('[data-scene-picker]');
  const expectedProps = {
    coding: 'ms-prop-code',
    painting: 'ms-prop-paint',
    tool: 'ms-prop-tool',
    wiring: 'ms-prop-wire',
  };
  const liveStatusBeforeRehearsal = await headerStatus
    .locator('[data-character-label]')
    .innerText();

  for (const [scene, prop] of Object.entries(expectedProps)) {
    await picker.selectOption(scene);
    const mascot = await face(rehearsal, scene);
    assert.ok(
      await mascot.locator('.ms-props .' + prop).isVisible(),
      scene + ' 应展示对应的手绘小道具',
    );
    assert.equal(
      await headerStatus.locator('[data-character-label]').innerText(),
      liveStatusBeforeRehearsal,
      '动作预演不能改变实际任务状态',
    );
    await page.screenshot({
      path: join(screenshots, '动作预演-' + scene + '.png'),
    });
  }

  await page
    .locator('dialog[open] select[name="motion"]')
    .selectOption('reduced');
  await picker.selectOption('coding');
  const reducedMotionMascot = await face(rehearsal, 'coding');
  await wait(
    () =>
      reducedMotionMascot.evaluate(
        (el) =>
          document.documentElement.dataset.motion === 'reduced' &&
          !el
            .getAnimations({ subtree: true })
            .some((animation) => animation.playState === 'running'),
      ),
    '减少动态时小枢仍在播放动作',
  );

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const dimensions = await page
      .locator('dialog[open]')
      .evaluate((el) => ({
        own: el.clientWidth,
        content: el.scrollWidth,
        viewport: document.documentElement.clientWidth,
        page: document.documentElement.scrollWidth,
      }));
    assert.ok(
      dimensions.content <= dimensions.own + 1 &&
        dimensions.page <= dimensions.viewport + 1,
      '手机动作排练不应横向溢出：' + JSON.stringify(dimensions),
    );
    await page.screenshot({
      path: join(screenshots, '手机动作排练-' + width + '.png'),
    });
  }

  assert.deepEqual(
    (await api(projectPath)).tasks.map((item) => [item.id, item.state]),
    [[task.id, 'done']],
    '切换预演动作不会新建任务',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS · 小枢状态、模型等待与流式回复；四种动作预演；减少动态与 390/320px 手机布局',
  );
} finally {
  await browser?.close();
  model.closeAllConnections();
  await new Promise((resolve) => model.close(resolve));
  if (service.exitCode === null && service.signalCode === null) {
    service.kill();
  }
  await serviceExited;
  await rm(data, {
    recursive: true,
    force: true,
    maxRetries: 4,
    retryDelay: 100,
  });
}
