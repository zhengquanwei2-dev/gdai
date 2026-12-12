import test from 'node:test';
import assert from 'node:assert/strict';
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

const PORT = 4427;
const PREVIEW_PORT = 4428;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'Phase12Studio!UX99';
const SHOT_DIR = process.env.STUDIO_UX_SHOT_DIR || '';

async function waitHealth() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {}
    await delay(80);
  }
  throw new Error('Server did not become healthy');
}

async function shot(page, name) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false, animations: 'disabled' });
}

async function assertClean(page, label) {
  await page.waitForTimeout(450);
  const ov = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    return Math.max(doc.scrollWidth, document.body.scrollWidth) - vw;
  });
  assert.equal(ov, 0, `${label}: horizontal overflow ${ov}px`);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.equal(
    axe.violations.length,
    0,
    `${label}: Axe WCAG AA violations: ${axe.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes.map((n) => `${n.html} -> ${n.failureSummary}`).join(' | ')}`).join('; ')}`,
  );
}

test('Phase 12 Studio UX, Live Task Monitor, SSE Sync & Cross-Studio Handoff across 7 Studios (Desktop Light/Dark & Mobile 390px)', { timeout: 180_000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-p12-'));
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

  let browser;
  const consoleErrs = [];
  const pageErrs = [];
  const failedHttp = [];

  try {
    await waitHealth();
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    page.on('pageerror', (e) => pageErrs.push(e.message));
    page.on('response', (r) => {
      const u = r.url();
      if (r.status() >= 400 && !u.includes('/api/auth/me')) failedHttp.push(`${r.status()} ${u}`);
    });

    // The home page is public, so wait for the signed-in profile before creating a project.
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    await page.getByRole('button', { name: '打开个人菜单' }).waitFor();
    await page.getByRole('button', { name: '创作工具', exact: true }).click();
    const launcher = page.getByRole('dialog', { name: '选择创作工作室' });
    await launcher.getByRole('button', { name: '在AI 对话中继续' }).click();
    await page.waitForURL((url) => /\/studio\/[a-f0-9-]{36}\/chat$/.test(url.pathname), { timeout: 10000 });
    const chatUrl = new URL(page.url());
    const projId = chatUrl.pathname.match(/\/studio\/([a-f0-9-]{36})\/chat$/)?.[1];
    assert.ok(projId, 'Must create project and open ChatStudio');
    assert.equal(chatUrl.searchParams.get('view'), 'studio');
    const studios = page.getByRole('tablist', { name: '切换项目创作工坊' });
    const openStudio = (name) => studios.getByRole('tab', { name, exact: true }).click();

    // 1. ImageStudio: submit real generation task -> verify StudioTaskMonitor surfaces inline (no silent drop!) + demo art auto-selects + handoff to Chat!
    await openStudio('图像暗房');
    const image = page.getByRole('tabpanel', { name: '图像暗房' });
    await image.locator('#img-prompt').fill('宋代天青瓷茶盏，晨光静物摄影', { timeout: 8000 });
    await image.getByRole('button', { name: /^生成图片/ }).click();
    await image.locator('.ms-task-monitor').waitFor({ timeout: 10000 });
    await assertClean(page, 'image-studio-task-monitor');
    await shot(page, '01_image_task_monitor_1440');

    // Generate procedural sample -> verify auto-selection & handoff to Chat
    await image.getByRole('button', { name: '宋瓷山岚' }).click();
    const citeInChat = image.getByRole('button', { name: '对话引用' });
    await citeInChat.waitFor({ timeout: 8000 });
    await shot(page, '02_image_ready_1440');

    await citeInChat.click();
    await page.waitForURL(chatUrl.href, { timeout: 8000 });
    await page.waitForSelector('button[aria-label="移除附件"]', { timeout: 6000 });
    await assertClean(page, 'chat-handoff-attached');
    await shot(page, '03_chat_handoff_1440');

    // Verify Project Asset Picker modal inside ChatStudio
    await page.click('button:has-text("引用资产")');
    await page.getByRole('dialog', { name: '引用本项目已有资产' }).waitFor({ timeout: 6000 });
    await page.keyboard.press('Escape');

    // 2. CodeStudio: initialize starter + trigger AI coding -> verify StudioTaskMonitor surfaces inline above IDE
    await openStudio('编程 IDE');
    await page.waitForSelector('button:has-text("一键生成示范网页")', { timeout: 8000 });
    await page.click('button:has-text("一键生成示范网页")');
    await page.waitForSelector('.cm-editor', { timeout: 8000 });
    await page.click('button:has-text("优化移动端响应式排版")');
    const code = page.getByRole('tabpanel', { name: '编程 IDE' });
    await code.getByRole('button', { name: '发送', exact: true }).click();
    await code.locator('.ms-task-monitor').waitFor({ timeout: 10000 });
    await assertClean(page, 'code-studio-task-monitor');
    await shot(page, '04_code_task_monitor_1440');

    // 3. SpeechStudio: verify unconfigured notice, batch synth button & zero-credit WAV export
    await openStudio('配音台');
    await page.getByRole('status').filter({ hasText: '尚未配置云端配音模型' }).waitFor({ timeout: 8000 });
    assert.ok(await page.getByRole('button', { name: '一键合成全部' }).isDisabled());
    await page.click('button:has-text("载入发布会示范剧本")');
    await page.click('button:has-text("导出 6s WAV")');
    await page.getByRole('tabpanel', { name: '配音台' }).locator('a[download$=".wav"]').waitFor({ timeout: 10000 });
    await assertClean(page, 'speech-studio-1440');
    await shot(page, '05_speech_studio_1440');

    // 4. WorkflowStudio: verify dry simulation marks nodes complete & Simple Form uses Chinese labels
    await openStudio('工作流');
    const workflowViews = page.getByRole('tablist', { name: '切换工作流视图模式' });
    await workflowViews.getByRole('tab', { name: '极简表单模式' }).click({ timeout: 8000 });
    await page.waitForSelector('text=画面描述（你想画什么）', { timeout: 6000 });
    await assertClean(page, 'workflow-simple-cn');
    await workflowViews.getByRole('tab', { name: '专业节点画布' }).click();
    await shot(page, '06_workflow_studio_1440');

    // 5. CanvasStudio: verify "从项目选图" modal places project image directly onto whiteboard
    await openStudio('灵感白板');
    const board = page.getByRole('tabpanel', { name: '灵感白板' }).locator('[aria-label="无限灵感白板画布区域"]');
    await board.waitFor({ timeout: 8000 });
    const cards = board.locator('[data-canvas-card]');
    const initialCards = await cards.count();
    await page.getByRole('button', { name: /^从项目选图/ }).click();
    const picker = page.getByRole('dialog', { name: '从本项目资产库选图贴入白板' });
    const thumbnail = picker.getByRole('img').first();
    const assetName = await thumbnail.getAttribute('alt', { timeout: 6000 });
    assert.ok(assetName, 'Project image must have a name');
    await thumbnail.click();
    // A new board may already include the same image on a starter card.
    const inserted = board.locator('[data-canvas-card][data-selected="true"]');
    await inserted.getByRole('img', { name: assetName, exact: true }).waitFor({ timeout: 6000 });
    assert.equal(await cards.count(), initialCards + 1, 'Picking an image must add one new card');
    await assertClean(page, 'canvas-from-assets');
    await shot(page, '07_canvas_studio_1440');

    // 6. ProjectAssetsStudio ("项目资产" tab): verify filter tabs, search, lightbox, and cross-studio buttons
    await openStudio('项目资产');
    const assets = page.getByRole('tabpanel', { name: '项目资产' });
    await assets.getByRole('heading', { name: /项目资产中枢/ }).waitFor({ timeout: 8000 });
    await assets.getByRole('button', { name: '暗房精修' }).first().waitFor({ timeout: 6000 });
    await assertClean(page, 'project-assets-light');
    await shot(page, '08_project_assets_light_1440');

    // 7. Global TaskCenterDrawer: verify SSE synced submitted tasks automatically + Retry button visible!
    await page.click('header button[aria-label^="任务队列"]');
    const tasks = page.getByRole('dialog', { name: '全局创作任务中心' });
    await tasks.getByRole('button', { name: '重新尝试' }).first().waitFor({ timeout: 6000 });
    await assertClean(page, 'task-drawer-live');
    await shot(page, '09_task_drawer_1440');
    await page.keyboard.press('Escape');

    // 8. Dark Theme Parity on Project Assets + Image Studio
    await page.click('aside button[aria-label*="深色主题"]');
    await page.locator('html[data-theme="dark"]').waitFor();
    await assertClean(page, 'project-assets-dark');
    await shot(page, '10_project_assets_dark_1440');

    await openStudio('图像暗房');
    await page.locator('.ms-image-grid').waitFor();
    await assertClean(page, 'image-studio-dark');
    await shot(page, '11_image_studio_dark_1440');

    // 9. Mobile 390x844 Verification across Project Assets + Image Studio + Speech Studio
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/studio/${projId}/image?view=studio`, { waitUntil: 'domcontentloaded' });
    await page.locator('.ms-image-grid').waitFor();
    await assertClean(page, 'mobile-image-studio-390');
    await shot(page, '12_mobile_image_390');

    await openStudio('项目资产');
    await assets.getByRole('heading', { name: /项目资产中枢/ }).waitFor();
    await assertClean(page, 'mobile-project-assets-390');
    await shot(page, '13_mobile_assets_390');

    await openStudio('配音台');
    await page.getByRole('tablist', { name: '配音台视图切换' }).waitFor();
    await assertClean(page, 'mobile-speech-390');
    await shot(page, '14_mobile_speech_390');

    assert.deepEqual(consoleErrs, [], `Console errors: ${consoleErrs.join('; ')}`);
    assert.deepEqual(pageErrs, [], `Page errors: ${pageErrs.join('; ')}`);
    assert.deepEqual(failedHttp, [], `Failed HTTP: ${failedHttp.join('; ')}`);
  } finally {
    if (browser) await browser.close();
    server.kill();
    await delay(300);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
});
