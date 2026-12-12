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
    const ctx375 = await browser.newContext({ viewport: { width: 375, height: 667 } });
    await ctx375.addInitScript(() => sessionStorage.setItem('gdai:view-mode', 'desktop'));
    const page375 = await ctx375.newPage();
    attachMonitors(page375);

    stepLog('navigating auth 375');
    await page375.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page375.waitForSelector('#auth-u', { timeout: 15000 });
    const authOrderOk = await page375.evaluate(() => {
      const main = document.querySelector('.ms-auth-main')?.getBoundingClientRect();
      const arch = document.querySelector('.ms-arch-grid')?.getBoundingClientRect();
      return Boolean(main && arch && main.top < arch.top);
    });
    assert.equal(authOrderOk, true, 'Auth form must appear above brand showcase on mobile');
    await assertMobileClean(page375, 'auth-375');
    await shot(page375, '01_auth_375');

    await page375.fill('#auth-u', 'admin');
    await page375.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page375);
    await page375.click('button[type="submit"]');
    await page375.waitForSelector('text=首次使用专属引导', { timeout: 10000 });
    await assertMobileClean(page375, 'onboarding-375');
    await shot(page375, '02_onboarding_375');
    await page375.click('button:has-text("保存偏好并开始创作")');
    await page375.waitForSelector('textarea[aria-label="输入创作想法"]');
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
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => sessionStorage.setItem('gdai:view-mode', 'desktop'));
    const page = await ctx.newPage();
    attachMonitors(page);

    stepLog('navigating home 390');
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#auth-u', { timeout: 15000 });
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    await page.waitForSelector('textarea[aria-label="输入创作想法"]');

    // Projects (Grid + Responsive Stacked Table)
    stepLog('checking projects 390');
    await page.click('.ms-mobile-tabbar button:has-text("项目")');
    await page.getByRole('heading', { name: '项目库', exact: true }).waitFor();
    await assertMobileClean(page, 'projects-grid-390');
    await page.click('button[role="tab"]:has-text("列表")');
    await page.waitForSelector('table.ms-table-responsive');
    await assertMobileClean(page, 'projects-table-390');
    await shot(page, '04_projects_table_390');

    // Resources (via Drawer Nav)
    await page.click('button[aria-label="打开导航抽屉"]');
    await page.click('.ms-sidebar a:has-text("数字资产")');
    await page.waitForSelector('h1:has-text("数字资产")');
    await assertMobileClean(page, 'resources-390');

    // Marketplace + Publish Modal
    stepLog('checking marketplace 390');
    await page.click('.ms-mobile-tabbar button:has-text("市场")');
    await page.waitForSelector('h1:has-text("灵感与模板市场")');
    await assertMobileClean(page, 'marketplace-390');
    await shot(page, '05_marketplace_390');
    await page.click('button:has-text("发布个人模板")');
    await page.waitForSelector('[role="dialog"]');
    await assertMobileClean(page, 'marketplace-modal-390');
    await page.keyboard.press('Escape');

    // Capabilities & Download & Billing & Settings
    for (const [label, heading, slug] of [
      ['技能与 MCP', '创作技能与扩展', 'capabilities-390'],
      ['客户端下载', '客户端下载中心', 'download-390'],
      ['积分与方案', '积分额度与订阅方案', 'billing-390'],
      ['偏好设置', '个人偏好与账号安全', 'settings-390'],
    ]) {
      await page.click('button[aria-label="打开导航抽屉"]');
      await page.click(`.ms-sidebar a:has-text("${label}")`);
      await page.waitForSelector(`h1:has-text("${heading}")`);
      await assertMobileClean(page, slug);
    }

    // Support Master-Detail toggle
    stepLog('checking support master-detail 390');
    await page.click('button[aria-label="打开导航抽屉"]');
    await page.click('.ms-sidebar a:has-text("工单帮助")');
    await page.waitForSelector('h1:has-text("工单帮助")');
    await assertMobileClean(page, 'support-list-390');
    await page.click('.ms-master-pane button:has-text("移动端工单切换验证")');
    await page.waitForSelector('button:has-text("返回工单列表")');
    await assertMobileClean(page, 'support-detail-390');
    await shot(page, '06_support_390');
    await page.click('button:has-text("返回工单列表")');

    // Admin Console Tabs
    stepLog('checking admin console 390');
    await page.click('button[aria-label="打开导航抽屉"]');
    await page.click('.ms-sidebar a:has-text("运营后台")');
    await page.waitForSelector('h1:has-text("企业运营与多租户管理后台")');
    await assertMobileClean(page, 'admin-overview-390');
    await page.click('button[role="tab"]:has-text("用户与配额")');
    await page.waitForSelector('table.ms-table-responsive');
    await assertMobileClean(page, 'admin-users-390');
    await shot(page, '07_admin_users_390');
    for (const tabText of ['兑换/邀请码', '模型集群', '工单受理', '在线会话', '全站项目', '安全审计']) {
      await page.click(`button[role="tab"]:has-text("${tabText}")`);
      await assertMobileClean(page, `admin-${tabText}-390`);
    }

    // --- 3. All 7 Studios inside StudioWorkspace (390x844) ---
    stepLog('navigating studio chat 390');
    await page.goto(`${BASE}/studio/${seeded.projectId}/chat`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.ms-studio-bar', { timeout: 15000 });
    const tabbarHidden = await page.evaluate(() => {
      const tb = document.querySelector('.ms-mobile-tabbar');
      return !tb || getComputedStyle(tb).display === 'none';
    });
    assert.equal(tabbarHidden, true, 'Mobile bottom tabbar must hide inside StudioWorkspace');
    assert.equal(await page.locator('button[aria-label="返回项目库"]').count(), 1, 'Mobile Back button must render inside StudioWorkspace');
    await assertMobileClean(page, 'studio-chat-390');
    await shot(page, '09_chat_390');

    // Chat drawer toggle
    await page.click('button[aria-label="切换对话侧栏"]');
    await page.waitForSelector('.ms-chat-sidebar');
    await assertMobileClean(page, 'studio-chat-drawer-390');
    await page.click('button[aria-label="关闭对话侧栏"]');

    // ImageStudio: subtabs + procedural demo art -> auto-switches to Stage & mounts Konva
    await page.click('.ms-studio-bar button[role="tab"]:has-text("图像暗房")');
    await page.waitForSelector('.ms-image-grid');
    await assertMobileClean(page, 'studio-image-controls-390');
    await page.click('button:has-text("宋瓷山岚")');
    await page.waitForSelector('.ms-image-grid.ms-image-mobile-stage', { timeout: 10000 });
    await page.waitForSelector('.konvajs-content canvas', { timeout: 10000 });
    await assertMobileClean(page, 'studio-image-stage-390');
    await shot(page, '10_image_stage_390');

    // CodeStudio
    await page.click('.ms-studio-bar button[role="tab"]:has-text("编程 IDE")');
    await page.waitForSelector('.ms-ide-grid');
    const switcherHidden = await page.evaluate(() => {
      const sw = document.querySelector('.ms-ide-viewport-switcher');
      return !sw || getComputedStyle(sw).display === 'none';
    });
    assert.equal(switcherHidden, true, 'Desktop viewport toggles in CodeStudio preview must be hidden on mobile');
    await assertMobileClean(page, 'studio-code-preview-390');
    await page.click('.ms-ide-mobile-tabs button:has-text("源码编辑")');
    await assertMobileClean(page, 'studio-code-editor-390');
    await shot(page, '11_code_390');

    // SpeechStudio: test 6s WAV export + Global Mini Player docked cleanly
    await page.click('.ms-studio-bar button[role="tab"]:has-text("配音台")');
    await page.waitForSelector('.ms-speech-grid');
    await assertMobileClean(page, 'studio-speech-script-390');
    await page.click('.ms-speech-grid .ms-studio-mobile-subtabs button:has-text("音频成片")');
    await page.click('button:has-text("导出 6s WAV")');
    await page.waitForSelector('button:has-text("全局播放")', { timeout: 15000 });
    await page.click('button:has-text("全局播放")');
    await page.waitForSelector('.ms-mini-audio');
    await assertMobileClean(page, 'studio-speech-audio-390');
    await shot(page, '12_speech_audio_mini_390');

    // WorkflowStudio: verify default simple mode on mobile!
    await page.click('.ms-studio-bar button[role="tab"]:has-text("工作流")');
    await page.waitForSelector('.ms-wf-root');
    const isSimpleDefault = await page.locator('.ms-wf-body.is-simple').count();
    assert.equal(isSimpleDefault, 1, 'WorkflowStudio must default to simple mode on mobile');
    await assertMobileClean(page, 'studio-workflow-390');
    await shot(page, '13_workflow_390');

    // CanvasStudio: add Note card & verify bottom-sheet Inspector
    await page.click('.ms-studio-bar button[role="tab"]:has-text("灵感白板")');
    await page.waitForSelector('.ms-canvas-toolbar');
    await page.click('.ms-canvas-toolbar button:has-text("便签")');
    await page.waitForSelector('.ms-canvas-inspector');
    await assertMobileClean(page, 'studio-canvas-sheet-390');
    await shot(page, '14_canvas_sheet_390');

    // ProjectAssetsStudio
    await page.click('.ms-studio-bar button[role="tab"]:has-text("项目资产")');
    await page.waitForSelector('.ms-assets-grid');
    await assertMobileClean(page, 'studio-assets-390');
    await shot(page, '15_assets_390');

    // Return to HomePage while Mini Audio Player is active -> ensure Mini Audio sits ABOVE Tabbar without overlap!
    await page.click('button[aria-label="返回项目库"]');
    await page.waitForSelector('h1:has-text("项目库")');
    await page.click('.ms-mobile-tabbar button:has-text("开始")');
    await page.waitForSelector('.ms-mini-audio');
    const miniAboveTabbar = await page.evaluate(() => {
      const mini = document.querySelector('.ms-mini-audio')?.getBoundingClientRect();
      const tab = document.querySelector('.ms-mobile-tabbar')?.getBoundingClientRect();
      return Boolean(mini && tab && mini.bottom <= tab.top + 2);
    });
    assert.equal(miniAboveTabbar, true, 'Global Mini Audio Player must stack cleanly above mobile bottom tabbar');

    // Dark Mode (inside mobile drawer) + 430x932 verification
    await page.click('button[aria-label="打开导航抽屉"]');
    await page.click('button[aria-label*="深色"]');
    await page.click('button[aria-label="关闭侧栏"]');
    await assertMobileClean(page, 'home-dark-390');
    await shot(page, '16_home_dark_390');
    stepLog('navigating chat dark 430');
    await page.setViewportSize({ width: 430, height: 932 });
    await page.goto(`${BASE}/studio/${seeded.projectId}/chat`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.ms-studio-bar', { timeout: 15000 });
    await assertMobileClean(page, 'chat-dark-430');
    await shot(page, '17_chat_dark_430');

    // PublicSharePage incognito check at 390px
    stepLog('navigating public share 390');
    const incCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await incCtx.addInitScript(() => sessionStorage.setItem('gdai:view-mode', 'desktop'));
    const sharePage = await incCtx.newPage();
    attachMonitors(sharePage);
    await sharePage.goto(`${BASE}/share/${seeded.shareSlug}`, { waitUntil: 'domcontentloaded' });
    await sharePage.waitForSelector('.ms-topbar', { timeout: 15000 });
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
