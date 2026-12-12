import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { after, before, test } from 'node:test';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, devices, firefox, webkit } from 'playwright';
import { loginTestAdmin, testAdminPassword } from '../support/studio-session.mjs';

const root = process.env.MOSHU_BETA_ROOT
  ? resolve(process.env.MOSHU_BETA_ROOT)
  : fileURLToPath(new URL('../../', import.meta.url));
const dataDir = mkdtempSync(join(tmpdir(), 'gdai-beta-routes-'));
const password = testAdminPassword();
const evidence = process.env.MOSHU_BETA_EVIDENCE;
const onlyRoute = process.env.MOSHU_BETA_ROUTE;
const auditAccessibility = process.env.MOSHU_BETA_ACCESSIBILITY === '1';
const browsers = {
  chrome: { engine: chromium, launch: { channel: 'chrome' } },
  edge: { engine: chromium, launch: { channel: 'msedge' } },
  firefox: { engine: firefox },
  webkit: { engine: webkit },
  android: { engine: chromium, launch: { channel: 'chrome' }, device: devices['Pixel 7'] },
  iphone: { engine: webkit, device: devices['iPhone 13'] },
  ipad: { engine: webkit, device: devices['iPad Mini'] },
};
const selected = (process.env.MOSHU_BETA_BROWSERS || Object.keys(browsers).join(',')).split(',');
const settings = [
  ['account', '个人资料'], ['appearance', '外观与无障碍'], ['byok', 'AI 接口与模型'], ['security', '安全与设备'],
];
const admin = [
  ['overview', '运营大盘'], ['tasks', '任务监控'], ['models', '模型集群'], ['users', '用户与配额'],
  ['finance', '财务账本'], ['plans', '方案定价'], ['codes', '兑换/邀请码'], ['content', '内容治理'],
  ['projects', '全站项目'], ['tickets', '工单受理'], ['sessions', '在线会话'], ['maintenance', '运维工具箱'],
  ['audit', '安全审计'],
];
const studios = [
  ['chat', '对话'], ['image', '图像暗房'], ['speech', '配音台'], ['code', '编程 IDE'], ['workflow', '工作流'],
  ['canvas', '灵感白板'], ['files', '项目资产'],
];
const mobileStudioSelectors = {
  chat: '[aria-label="输入消息"]',
  image: '#m-img-prompt',
  speech: '#m-speech-text',
};

let service;
let origin;
let projectId;
let shareSlug;

async function freePort() {
  const listener = createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

before(async () => {
  if (evidence) mkdirSync(evidence, { recursive: true });
  const port = await freePort();
  const previewPort = await freePort();
  assert.notEqual(previewPort, port);
  origin = 'http://127.0.0.1:' + port;
  service = spawn(process.execPath, ['server/main.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      MOSHU_PREVIEW_PORT: String(previewPort),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: password,
      MOSHU_MOBILE_MAINTENANCE: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  service.stdout.on('data', chunk => { logs = (logs + chunk).slice(-4000); });
  service.stderr.on('data', chunk => { logs = (logs + chunk).slice(-4000); });
  let healthy = false;
  for (let attempt = 0; attempt < 120 && service.exitCode === null; attempt += 1) {
    const response = await fetch(origin + '/api/health').catch(() => null);
    if (response?.ok) {
      healthy = true;
      break;
    }
    await delay(150);
  }
  assert.ok(healthy, 'Isolated Studio did not start:\n' + logs);
  const request = await loginTestAdmin(origin, password);
  const headers = { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' };
  const creation = await request('/api/projects', {
    method: 'POST', headers, body: JSON.stringify({ title: '公测路由验收项目', category: 'chat' }),
  });
  assert.ok(creation.ok, 'Could not create a fixture project');
  projectId = (await creation.json()).id;
  assert.ok(projectId);
  const sharing = await request('/api/projects/' + projectId + '/shares', {
    method: 'POST', headers, body: JSON.stringify({ title: '公测公开分享验收' }),
  });
  assert.ok(sharing.ok, 'Could not create a public share');
  const share = await sharing.json();
  shareSlug = share.share?.slug || share.slug;
  assert.ok(shareSlug);
});

after(async () => {
  if (service && service.exitCode === null) {
    const exited = new Promise(resolve => service.once('exit', resolve));
    service.kill();
    await exited;
  }
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function routesFor(mobile) {
  const routes = [
    { name: 'home', path: '/', ready: mobile ? '.m-app' : '#ms-main-content' },
    { name: 'projects', path: '/projects', ready: mobile ? '.m-stage' : '#ms-main-content' },
    { name: 'download', path: '/download', heading: '果冻AI 客户端下载中心' },
    { name: 'share', path: '/share/' + shareSlug, text: '公测公开分享验收' },
  ];
  if (mobile) {
    routes.push({ name: 'profile', path: '/settings/account', ready: '.m-stage' });
    for (const [name, ready] of Object.entries(mobileStudioSelectors)) {
      routes.push({ name, path: '/studio/' + projectId + '/' + name, ready });
    }
  }
  for (const name of ['resources', 'marketplace', 'capabilities', 'billing', 'support']) {
    routes.push({ name, path: '/' + name, ready: '#ms-main-content' });
  }
  for (const [group, entries] of [['settings', settings], ['admin', admin]]) {
    for (const [name, tab] of entries) {
      if (mobile && group === 'settings' && name === 'account') continue;
      routes.push({ name: group + '-' + name, path: '/' + group + '/' + name, tab });
    }
  }
  for (const [name, tab] of studios) {
    if (mobile && Object.hasOwn(mobileStudioSelectors, name)) continue;
    const tabName = new RegExp('^' + tab + '(?:\\s+\\d+)?$');
    routes.push({ name, path: '/studio/' + projectId + '/' + name, tab: tabName });
  }
  return routes;
}

for (const name of selected) {
  test(name + ' route matrix', { timeout: 180_000 }, async t => {
    const config = browsers[name];
    assert.ok(config, 'Unknown browser matrix entry: ' + name);
    const browser = await config.engine.launch(config.launch);
    try {
      const context = await browser.newContext(config.device || { viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      page.setDefaultTimeout(6000);
      let problems = [];
      page.on('pageerror', error => problems.push(error.message));
      page.on('response', response => {
        if (response.url().startsWith(origin + '/') && response.status() >= 500) {
          problems.push(response.status() + ' ' + new URL(response.url()).pathname);
        }
      });
      if (!onlyRoute) {
        await t.test('visitor login screen', async () => {
          await page.goto(origin + '/auth', { waitUntil: 'domcontentloaded' });
          await page.locator(config.device ? '#m-auth-user' : '#auth-u').waitFor();
          assert.deepEqual(problems, []);
        });
      }
  const adminChallengeResponse = await context.request.get(origin + '/api/auth/challenge?purpose=login');
  const adminChallenge = await adminChallengeResponse.json();
  const adminMatch = String(adminChallenge.question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
  const adminAnswer = adminMatch[2] === '+' ? Number(adminMatch[1]) + Number(adminMatch[3]) : Number(adminMatch[1]) - Number(adminMatch[3]);
  const login = await context.request.post(origin + '/api/auth/login', { data: { username: 'admin', password, humanChallenge: { challengeId: adminChallenge.id, challengeAnswer: String(adminAnswer) } } });
      assert.ok(login.ok(), 'Browser context did not authenticate');
      for (const route of routesFor(Boolean(config.device))) {
        if (onlyRoute && route.name !== onlyRoute) continue;
        await t.test(route.name, async () => {
          problems = [];
          try {
            const response = await page.goto(origin + route.path, { waitUntil: 'domcontentloaded' });
            assert.ok(response?.ok(), 'Document request failed');
            if (route.tab) {
              const tab = page.getByRole('tab', { name: route.tab, exact: true });
              await tab.waitFor();
              assert.equal(await tab.getAttribute('aria-selected'), 'true', 'Deep link selected the wrong tab');
            } else if (route.heading) {
              await page.getByRole('heading', { name: route.heading }).waitFor();
            } else if (route.text) {
              await page.getByText(route.text, { exact: true }).first().waitFor();
            } else {
              await page.locator(route.ready).waitFor();
            }
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            assert.ok(overflow <= 1, 'Page overflows the viewport by ' + overflow + 'px');
            assert.deepEqual(problems, []);
            if (auditAccessibility) {
              const { violations } = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
                .analyze();
              assert.deepEqual(violations.map(issue => [issue.id, issue.nodes.length]), []);
            }
          } catch (error) {
            if (evidence) await page.screenshot({ path: join(evidence, name + '-' + route.name + '.png') }).catch(() => {});
            throw error;
          }
        });
      }
      if (onlyRoute === 'local-avatar') {
        await t.test('the clover avatar renders without external requests', async () => {
          await context.route(/^https?:\/\//, route => {
            if (new URL(route.request().url()).origin === origin) return route.continue();
            return route.abort('internetdisconnected');
          });
          const mobile = Boolean(config.device);
          await page.goto(origin + (mobile ? '/' : '/marketplace'), { waitUntil: 'domcontentloaded' });
          const stage = page.getByRole('button', { name: mobile ? /^小果冻互动形象/ : /^模板市场 AI 向导/ });
          const avatar = stage.locator('orb-avatar[avatar="clover"]');
          await avatar.locator('svg path:visible').first().waitFor();
          assert.deepEqual(problems, []);
        });
      }
      if (name === 'chrome' && onlyRoute === 'view-switch') {
        await t.test('the responsive breakpoint and manual view selection both preserve access', async () => {
          for (const width of [320, 375, 390, 430, 768, 820]) {
            await page.setViewportSize({ width, height: 760 });
            await page.goto(origin, { waitUntil: 'domcontentloaded' });
            await page.locator('.m-app').waitFor();
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            assert.ok(overflow <= 1, 'Mobile home overflows at ' + width + 'px');
          }
          await page.setViewportSize({ width: 821, height: 760 });
          await page.locator('#ms-main-content').waitFor();
          await page.setViewportSize({ width: 390, height: 760 });
          await page.goto(origin + '/projects?view=desktop', { waitUntil: 'domcontentloaded' });
          await page.getByRole('heading', { name: '项目库', exact: true }).waitFor();
          await page.goto(origin + '/projects?view=mobile', { waitUntil: 'domcontentloaded' });
          await page.getByRole('button', { name: '作品', exact: true }).waitFor();
          assert.equal(new URL(page.url()).pathname, '/projects');
        });
      }
      if (name === 'webkit' && onlyRoute === 'studio-navigation') {
        await t.test('changing studios in WebKit keeps the current project', async () => {
          await page.goto(origin + '/studio/' + projectId + '/chat', { waitUntil: 'domcontentloaded' });
          await page.getByRole('tab', { name: /^对话/ }).waitFor();
          problems = [];
          for (const [kind, label] of studios.slice(1)) {
            const name = new RegExp('^' + label + '(?:\\s+\\d+)?$');
            await page.getByRole('tab', { name }).click();
            await page.getByRole('tab', { name, selected: true }).waitFor();
            assert.equal(new URL(page.url()).pathname, '/studio/' + projectId + '/' + kind);
          }
          assert.deepEqual(problems, []);
        });
      }
      if (name === 'android' && (!onlyRoute || onlyRoute === 'cross-device')) {
        await t.test('a phone upload appears in the same project on PC', async () => {
          const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
          try {
            const challengeResponse = await desktop.request.get(origin + '/api/auth/challenge?purpose=login');
            const challenge = await challengeResponse.json();
            const match = String(challenge.question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
            const answer = match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]);
            const signedIn = await desktop.request.post(origin + '/api/auth/login', { data: { username: 'admin', password, humanChallenge: { challengeId: challenge.id, challengeAnswer: String(answer) } } });
            assert.ok(signedIn.ok());
            const desktopPage = await desktop.newPage();
            const filename = 'beta-cross-device.txt';
            const filesUrl = origin + '/studio/' + projectId + '/files';
            await desktopPage.goto(filesUrl, { waitUntil: 'domcontentloaded' });
            await desktopPage.getByRole('tab', { name: /^项目资产/ }).waitFor();
            assert.equal(await desktopPage.getByText(filename, { exact: true }).count(), 0);

            await page.goto(origin + '/resources', { waitUntil: 'domcontentloaded' });
            await page.getByRole('combobox', { name: '选择上传归属项目' }).selectOption(projectId);
            const uploadResult = page.waitForResponse(response => new URL(response.url()).pathname === '/api/projects/' + projectId + '/uploads');
            await page.locator('input[type="file"]').first().setInputFiles({
              name: filename, mimeType: 'text/plain', buffer: Buffer.from('cross-device acceptance fixture'),
            });
            assert.equal((await uploadResult).status(), 201);
            await desktopPage.reload({ waitUntil: 'domcontentloaded' });
            await desktopPage.getByText(filename, { exact: true }).first().waitFor();
          } finally {
            await desktop.close();
          }
        });
      }
    } finally {
      await browser.close();
    }
  });
}
