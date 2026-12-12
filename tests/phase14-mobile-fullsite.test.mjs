import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { completeAuthHumanChallenge } from './helpers/auth-challenge.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(repoRoot, 'package.json'));
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

const PORT = 4531;
const PREVIEW_PORT = 4532;
const MOCK_PORT = 4535;
const BASE = `http://127.0.0.1:${PORT}`;
const MOCK_BASE = `http://127.0.0.1:${MOCK_PORT}`;
const ADMIN_PASS = 'Phase14Mobile!99';
const SHOT_DIR = process.env.PHASE14_SHOT_DIR || '';

const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MP3_FRAME = Buffer.alloc(417);
MP3_FRAME[0] = 0xff;
MP3_FRAME[1] = 0xfb;
MP3_FRAME[2] = 0x90;
MP3_FRAME[3] = 0x00;
const TINY_MP3 = Buffer.concat([MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME]);

function startMockUpstream() {
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', MOCK_BASE);
    if (url.pathname === '/v1/tts' && req.method === 'POST') {
      await delay(150);
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      res.end(TINY_MP3);
      return;
    }
    if (url.pathname === '/v1/images/generations' && req.method === 'POST') {
      await delay(150);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: [{ b64_json: TINY_PNG_B64 }] }));
      return;
    }
    if (url.pathname === '/v1/chat/completions' && req.method === 'POST') {
      await delay(120);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'chatcmpl-mock',
          choices: [{ message: { role: 'assistant', content: '移动端同步测试回复已就绪。' }, finish_reason: 'stop' }],
        }),
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
  return new Promise((resolve) => srv.listen(MOCK_PORT, '127.0.0.1', () => resolve(srv)));
}

async function waitHealth() {
  for (let i = 0; i < 250; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {}
    await delay(100);
  }
  throw new Error('Server did not become healthy');
}

const stepLog = (msg) => console.error(`[p14 ${new Date().toISOString().slice(11, 19)}] ${msg}`);

async function shot(page, name) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false, animations: 'disabled' });
}

async function signIn(page) {
  await page.getByLabel('用户名', { exact: true }).fill('admin');
  await page.getByLabel('密码', { exact: true }).fill(ADMIN_PASS);
  await completeAuthHumanChallenge(page);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await page.getByRole('button', { name: '打开个人菜单' }).waitFor({ timeout: 15000 });
  await page.getByRole('textbox', { name: '输入创作内容' }).waitFor();
}

function bottomNav(page) {
  return page.getByRole('navigation', { name: '底部主导航' });
}

async function openFromDrawer(page, link, heading) {
  await page.getByRole('button', { name: '打开导航抽屉' }).click();
  await page.locator('#ms-workspace-nav').getByRole('link', { name: link, exact: true }).click();
  await page.getByRole('heading', { name: heading, level: 1, exact: true }).waitFor();
}

async function openStudio(page, name) {
  const tabs = page.getByRole('tablist', { name: '切换项目创作工坊' });
  await tabs.getByRole('tab', { name, exact: true }).click();
  await tabs.getByRole('tab', { name, exact: true, selected: true }).waitFor();
  await page.getByRole('tabpanel', { name, exact: true }).waitFor();
}

async function assertMobileClean(page, label, { checkInputs = true } = {}) {
  await page.waitForTimeout(260);
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
    const smallInputs = [];
    const fields = document.querySelectorAll(
      'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]):not([type="file"]), textarea, select',
    );
    for (const el of fields) {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 || rect.height === 0) continue;
      const fs = parseFloat(style.fontSize);
      if (fs < 15.9) {
        smallInputs.push(`${el.tagName.toLowerCase()}#${el.id || el.className}:${fs.toFixed(1)}px`);
      }
    }
    const clipped = overflow <= 0 ? [] : [...document.querySelectorAll('body *')]
      .filter(el => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 8)
      .map(el => el.tagName.toLowerCase() + '.' + [...el.classList].join('.'));
    return { overflow, smallInputs, clipped };
  });
  assert.equal(metrics.overflow, 0, `${label}: horizontal overflow ${metrics.overflow}px (${metrics.clipped.join(', ')})`);
  if (checkInputs) {
    assert.deepEqual(metrics.smallInputs, [], `${label}: inputs < 16px cause iOS zoom: ${metrics.smallInputs.join(', ')}`);
  }
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.equal(
    axe.violations.length,
    0,
    `${label}: Axe WCAG AA violations: ${axe.violations.map((v) => `${v.id}(${v.nodes.length}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`).join(', ')}`,
  );
}

test('Phase 14 Full-Site Mobile Web Adaptation (375px, 390px, 430px · Light & Dark · All 12+ Pages & 7 Studios)', { timeout: 240_000 }, async () => {
  const mockSrv = await startMockUpstream();
  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-p14-'));
  const server = spawn(process.execPath, ['server/main.mjs'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PREVIEW_PORT),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
      MOSHU_TEST_NO_OPEN: '1',
      MOSHU_MOBILE_MAINTENANCE: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLogs = '';
  server.stdout.on('data', (d) => { serverLogs += d.toString(); });
  server.stderr.on('data', (d) => { serverLogs += d.toString(); });

  let browser;
  const consoleErrs = [];
  const pageErrs = [];
  const failedHttp = [];

  try {
    stepLog('waiting health');
    try {
      await waitHealth();
    } catch (err) {
      throw new Error(`${err.message}\n--- SERVER LOGS ---\n${serverLogs}`);
    }
    stepLog('launching browser');
    browser = await chromium.launch({ headless: true, channel: 'msedge' });

    const attachMonitors = (page) => {
      page.on('console', (m) => {
        if (m.type() === 'error') consoleErrs.push(m.text());
      });
      page.on('pageerror', (e) => pageErrs.push(e.message));
      page.on('response', (r) => {
        const u = r.url();
        if (r.status() >= 400 && !u.includes('/api/auth/me')) failedHttp.push(`${r.status()} ${u}`);
      });
    };

    // --- 1. 375x667 iPhone SE: Auth, Onboarding, Home ---
    const phone = { isMobile: true, hasTouch: true, colorScheme: 'light' };
    const ctx375 = await browser.newContext({ ...phone, viewport: { width: 375, height: 667 } });
    const page375 = await ctx375.newPage();
    attachMonitors(page375);

    stepLog('navigating auth 375');
    await page375.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page375.getByLabel('用户名', { exact: true }).waitFor({ timeout: 15000 });
    const username = await page375.getByLabel('用户名', { exact: true }).boundingBox();
    const password = await page375.getByLabel('密码', { exact: true }).boundingBox();
    const login = await page375.getByRole('button', { name: '登录', exact: true }).boundingBox();
    assert.ok(
      username && password && login && username.y >= 0 && username.y + username.height <= password.y &&
      password.y + password.height <= login.y && login.y + login.height <= page375.viewportSize().height,
      'The mobile login form must be in reading order and fit on the first screen',
    );
    await assertMobileClean(page375, 'auth-375');
    await shot(page375, '01_auth_375');

    await signIn(page375);
    const guide = page375.getByRole('dialog', { name: '首次使用专属引导' });
    assert.equal(await guide.count(), 0, 'Signing in must leave the composer available');
    await page375.getByRole('button', { name: '打开个人菜单' }).click();
    await page375.getByRole('dialog', { name: '个人菜单' }).getByRole('button', { name: '外观与账号' }).click();
    await page375.getByRole('button', { name: '重新打开新手引导' }).click();
    await guide.waitFor();
    await assertMobileClean(page375, 'onboarding-375');
    await shot(page375, '02_onboarding_375');
    const savedGuide = page375.waitForResponse(r => r.url() === BASE + '/api/me/onboarding' && r.request().method() === 'PUT');
    await guide.getByRole('button', { name: '保存偏好并开始创作' }).click();
    const { onboarding } = await (await savedGuide).json();
    assert.equal(onboarding.completed, true);
    await guide.waitFor({ state: 'hidden' });
    await bottomNav(page375).getByRole('link', { name: '创作' }).click();
    await page375.getByRole('textbox', { name: '输入创作内容' }).waitFor();
    await assertMobileClean(page375, 'home-375');
    await shot(page375, '03_home_375');

    // Seed provider + sample project + support ticket + share link for exhaustive mobile verification
    const seeded = await page375.evaluate(async (mockBase) => {
      const hdrs = { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' };
      const p1 = await fetch('/api/providers', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          name: 'Mobile Mock AI',
          adapter: 'openai-compatible',
          baseUrl: `${mockBase}/v1`,
          apiKey: 'mock-key',
          capabilities: ['chat', 'coding', 'image'],
          models: [
            { id: 'mock-chat', capabilities: ['chat', 'coding'] },
            { id: 'mock-image', capabilities: ['image'] },
          ],
        }),
      }).then((r) => r.json());
      const p2 = await fetch('/api/providers', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          name: 'Mobile Speech Mock',
          adapter: 'openai-compatible',
          baseUrl: `${mockBase}/v1/tts`,
          apiKey: 'mock-tts',
          capabilities: ['speech'],
          models: [{ id: 'tts-1', capabilities: ['speech'] }],
        }),
      }).then((r) => r.json());
      await fetch('/api/model-defaults', {
        method: 'PUT',
        headers: hdrs,
        body: JSON.stringify({
          chat: { providerId: p1.id, modelId: 'mock-chat' },
          coding: { providerId: p1.id, modelId: 'mock-chat' },
          image: { providerId: p1.id, modelId: 'mock-image' },
          speech: { providerId: p2.id, modelId: 'tts-1' },
        }),
      });
      const proj = await fetch('/api/projects', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ title: '移动端全适配验证项目', category: '移动测试' }),
      }).then((r) => r.json());
      const pid = proj.id;
      await fetch('/api/support/tickets', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ subject: '移动端工单切换验证', category: 'feature', priority: 'normal', body: '验证小屏列表与详情无缝切换' }),
      });
      const sample = await fetch(`/api/projects/${pid}/uploads`, {
        method: 'POST', headers: {...hdrs, 'Content-Type':'text/plain', 'X-Filename':'sample.txt'}, body:'移动端公开作品内容',
      }).then(r=>r.json());
      const sh = await fetch(`/api/projects/${pid}/shares`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ title: '移动端公开作品展示', scope: 'delivery', assetIds:[sample.id], expiresInDays: 7 }),
      }).then((r) => r.json());
      return { projectId: pid, shareSlug: sh.share.slug };
    }, MOCK_BASE);

    await ctx375.close();

    // --- 2. 390x844 iPhone 14: All Top-Level Pages & Modals ---
    const ctx = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachMonitors(page);

    stepLog('navigating home 390');
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await signIn(page);
    await bottomNav(page).getByRole('link', { name: /^我的/ }).click();
    await page.getByRole('button', { name: '切换电脑完整版' }).click();
    await page.getByRole('heading', { name: '个人偏好与账号安全' }).waitFor();

    // Projects (Grid + Responsive Stacked Table)
    stepLog('checking projects 390');
    await bottomNav(page).getByRole('link', { name: '作品', exact: true }).click();
    await page.getByRole('heading', { name: '项目库', exact: true }).waitFor();
    const projectTitle = '移动端全适配验证项目';
    const projectViews = page.getByRole('tablist', { name: '项目视图切换' });
    await projectViews.getByRole('tab', { name: '网格', selected: true }).waitFor();
    await page.getByRole('article').getByRole('button', { name: projectTitle, exact: true }).waitFor();
    await assertMobileClean(page, 'projects-grid-390');
    await projectViews.getByRole('tab', { name: '列表' }).click();
    await page.getByRole('region', { name: '项目列表' }).locator('table.ms-table-responsive')
      .getByRole('button', { name: projectTitle, exact: true }).waitFor();
    await assertMobileClean(page, 'projects-table-390');
    await shot(page, '04_projects_table_390');

    // Resources (via Drawer Nav)
    await openFromDrawer(page, '数字资产', '数字资产');
    await assertMobileClean(page, 'resources-390');

    // Marketplace + Publish Modal
    stepLog('checking marketplace 390');
    await openFromDrawer(page, '模板市场', '灵感与模板市场');
    await assertMobileClean(page, 'marketplace-390');
    await shot(page, '05_marketplace_390');
    await page.getByRole('button', { name: '新建模板或投稿' }).click();
    const templateDialog = page.getByRole('dialog', { name: '新建个人模板' });
    await templateDialog.getByLabel('作品名称').waitFor();
    await assertMobileClean(page, 'marketplace-modal-390');
    await page.keyboard.press('Escape');
    await templateDialog.waitFor({ state: 'hidden' });

    // Capabilities & Download & Billing & Settings
    for (const [label, heading, slug] of [
      ['技能与 MCP', '创作技能与扩展', 'capabilities-390'],
      ['客户端下载', '果冻AI 客户端下载中心', 'download-390'],
      ['积分与方案', '积分额度与订阅方案', 'billing-390'],
      ['偏好设置', '个人偏好与账号安全', 'settings-390'],
    ]) {
      await openFromDrawer(page, label, heading);
      await assertMobileClean(page, slug);
    }

    // Support Master-Detail toggle
    stepLog('checking support master-detail 390');
    await openFromDrawer(page, '工单帮助', '工单帮助');
    const ticket = page.getByRole('button', { name: /移动端工单切换验证/ });
    await ticket.waitFor();
    await assertMobileClean(page, 'support-list-390');
    await ticket.click();
    await page.getByRole('log', { name: '工单沟通记录' }).getByText('验证小屏列表与详情无缝切换').waitFor();
    await assertMobileClean(page, 'support-detail-390');
    await shot(page, '06_support_390');
    await page.getByRole('button', { name: '返回工单列表' }).click();
    await ticket.waitFor();

    // Admin Console Tabs
    stepLog('checking admin console 390');
    await openFromDrawer(page, '运营后台', '企业运营与多租户管理后台');
    const adminTabs = page.getByRole('tablist', { name: '后台分区' });
    const sections = [
      ['overview', '运营大盘'], ['tasks', '任务监控'], ['models', '模型集群'], ['users', '用户与配额'],
      ['finance', '财务账本'], ['plans', '方案定价'], ['codes', '兑换/邀请码'], ['content', '内容治理'],
      ['projects', '全站项目'], ['tickets', '工单受理'], ['sessions', '在线会话'], ['maintenance', '运维工具箱'],
      ['audit', '安全审计'],
    ];
    assert.equal(await adminTabs.getByRole('tab').count(), sections.length);
    for (const [section, name] of sections) {
      if (section !== 'overview') await adminTabs.getByRole('tab', { name, exact: true }).click();
      await adminTabs.getByRole('tab', { name, exact: true, selected: true }).waitFor();
      await page.waitForURL(BASE + '/admin/' + section);
      const panel = page.getByRole('tabpanel', { name, exact: true });
      await panel.getByRole('heading', { level: 2, name, exact: true }).waitFor();
      await panel.locator(':scope > :not(header):not(.ms-skel-grid)').first().waitFor();
      assert.equal(await panel.locator('.admin-load-error').count(), 0, name + ' failed to load');
      if (section === 'users') {
        await panel.locator('table.ms-table-responsive').getByRole('checkbox', { name: '选择用户 admin' }).waitFor();
        await shot(page, '07_admin_users_390');
      }
      await assertMobileClean(page, `admin-${section}-390`);
    }

    // --- 3. All 7 Studios inside StudioWorkspace (390x844) ---
    stepLog('navigating studio chat 390');
    // Return to the phone view. Project files open the full workspace and its seven studio tabs.
    await page.goto(`${BASE}/projects?view=mobile`, { waitUntil: 'domcontentloaded' });
    const projectActions = page.getByRole('button', { name: '操作 ' + projectTitle, exact: true });
    await projectActions.waitFor();
    await assertMobileClean(page, 'mobile-works-390');
    await projectActions.click();
    await page.getByRole('dialog', { name: projectTitle }).getByRole('button', { name: '项目文件' }).click();
    await page.getByRole('tab', { name: '项目资产', selected: true }).waitFor();
    await openStudio(page, '对话');
    await page.getByRole('button', { name: '切换对话侧栏' }).waitFor();
    assert.equal(await bottomNav(page).isVisible(), false, 'Mobile bottom tabbar must hide inside StudioWorkspace');
    assert.equal(await page.getByRole('button', { name: '返回项目库' }).count(), 1, 'Mobile Back button must render inside StudioWorkspace');
    await assertMobileClean(page, 'studio-chat-390');
    await shot(page, '09_chat_390');

    // Chat drawer toggle
    await page.click('button[aria-label="切换对话侧栏"]');
    await page.waitForSelector('.ms-chat-sidebar');
    await assertMobileClean(page, 'studio-chat-drawer-390');
    await page.click('button[aria-label="关闭对话侧栏"]');

    // ImageStudio: subtabs + procedural demo art -> auto-switches to Stage & mounts Konva
    await openStudio(page, '图像暗房');
    await page.waitForSelector('.ms-image-grid');
    await assertMobileClean(page, 'studio-image-controls-390');
    await page.click('button:has-text("宋瓷山岚")');
    await page.waitForSelector('.ms-image-grid.ms-image-mobile-stage', { timeout: 10000 });
    await page.waitForSelector('.konvajs-content canvas', { timeout: 10000 });
    await assertMobileClean(page, 'studio-image-stage-390');
    await shot(page, '10_image_stage_390');

    // CodeStudio
    await openStudio(page, '编程 IDE');
    await page.waitForSelector('.ms-ide-grid');
    const switcherHidden = await page.evaluate(() => {
      const sw = document.querySelector('.ms-ide-viewport-switcher');
      return !sw || getComputedStyle(sw).display === 'none';
    });
    assert.equal(switcherHidden, true, 'Desktop viewport toggles in CodeStudio preview must be hidden on mobile');
    await assertMobileClean(page, 'studio-code-preview-390');
    const codeTabs = page.getByRole('tablist', { name: '移动端编程视图切换' });
    await codeTabs.getByRole('tab', { name: '源码编辑' }).click();
    await codeTabs.getByRole('tab', { name: '源码编辑', selected: true }).waitFor();
    await assertMobileClean(page, 'studio-code-editor-390');
    await shot(page, '11_code_390');

    // SpeechStudio: test 6s WAV export + Global Mini Player docked cleanly
    await openStudio(page, '配音台');
    const speechTabs = page.getByRole('tablist', { name: '配音台视图切换' });
    await speechTabs.getByRole('tab', { name: /剧本与台词/, selected: true }).waitFor();
    await assertMobileClean(page, 'studio-speech-script-390');
    await speechTabs.getByRole('tab', { name: /音频成片与声景/ }).click();
    const audioPanel = page.getByRole('complementary', { name: '配音历史与声景合成器' });
    await audioPanel.getByRole('button', { name: '导出 6s WAV' }).click();
    await audioPanel.getByRole('button', { name: '全局播放', exact: true }).click({ timeout: 15000 });
    const player = page.getByRole('region', { name: '全局音频播放器' });
    await player.getByText(/\.wav$/i).waitFor();
    const progress = player.getByRole('slider', { name: '播放进度' }).and(page.locator(':enabled'));
    await progress.waitFor();
    assert.ok(Math.abs(Number(await progress.getAttribute('max')) - 6) < 0.05, 'The exported WAV must be six seconds long');
    await assertMobileClean(page, 'studio-speech-audio-390');
    await shot(page, '12_speech_audio_mini_390');

    // WorkflowStudio: verify default simple mode on mobile!
    await openStudio(page, '工作流');
    await page.waitForSelector('.ms-wf-root');
    const isSimpleDefault = await page.locator('.ms-wf-root .ms-wf-body.is-simple').count();
    assert.equal(isSimpleDefault, 1, 'WorkflowStudio must default to simple mode on mobile');
    await assertMobileClean(page, 'studio-workflow-390');
    await shot(page, '13_workflow_390');

    // CanvasStudio: add Note card & verify bottom-sheet Inspector
    await openStudio(page, '灵感白板');
    await page.waitForSelector('.ms-canvas-toolbar');
    await page.click('.ms-canvas-toolbar button:has-text("便签")');
    await page.waitForSelector('.ms-canvas-inspector');
    await assertMobileClean(page, 'studio-canvas-sheet-390');
    await shot(page, '14_canvas_sheet_390');

    // ProjectAssetsStudio
    await openStudio(page, '项目资产');
    await page.waitForSelector('.ms-assets-grid');
    await assertMobileClean(page, 'studio-assets-390');
    await shot(page, '15_assets_390');

    // Return to HomePage while Mini Audio Player is active -> ensure Mini Audio sits ABOVE Tabbar without overlap!
    await page.getByRole('button', { name: '返回项目库' }).click();
    await projectActions.waitFor();
    await bottomNav(page).getByRole('link', { name: '创作' }).click();
    await page.getByRole('textbox', { name: '输入创作内容' }).waitFor();
    await player.waitFor();
    const mini = await player.boundingBox();
    const tab = await bottomNav(page).boundingBox();
    assert.ok(mini && tab && mini.y + mini.height <= tab.y + 2,
      'Global Mini Audio Player must stack cleanly above mobile bottom tabbar');

    // Dark mode from the home header, then verify persistence on reload.
    await page.getByRole('button', { name: '切换明暗主题' }).click();
    await page.locator('html[data-theme="dark"]').waitFor();
    await assertMobileClean(page, 'home-dark-390');
    await shot(page, '16_home_dark_390');
    stepLog('navigating chat dark 430');
    await page.setViewportSize({ width: 430, height: 932 });
    await page.goto(`${BASE}/studio/${seeded.projectId}/chat?view=studio`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '切换对话侧栏' }).waitFor({ timeout: 15000 });
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await assertMobileClean(page, 'chat-dark-430');
    await shot(page, '17_chat_dark_430');

    // PublicSharePage incognito check at 390px
    stepLog('navigating public share 390');
    const incCtx = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 } });
    const sharePage = await incCtx.newPage();
    attachMonitors(sharePage);
    await sharePage.goto(`${BASE}/share/${seeded.shareSlug}`, { waitUntil: 'domcontentloaded' });
    await sharePage.getByRole('heading', { name: '移动端公开作品展示', exact: true }).waitFor({ timeout: 15000 });
    await sharePage.getByRole('link', { name: 'sample.txt' }).waitFor();
    await assertMobileClean(sharePage, 'public-share-390');
    await shot(sharePage, '08_public_share_390');
    await incCtx.close();
    await ctx.close();

    assert.deepEqual(failedHttp, [], `Failed HTTP responses: ${failedHttp.join('; ')}`);
    assert.deepEqual(pageErrs, [], `Uncaught page errors: ${pageErrs.join('; ')}`);
    assert.deepEqual(consoleErrs, [], `Console errors: ${consoleErrs.join('; ')}`);
    stepLog('all assertions passed');
  } finally {
    if (browser) await browser.close();
    server.kill('SIGKILL');
    mockSrv.closeAllConnections?.();
    mockSrv.close();
    await delay(200);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
});
