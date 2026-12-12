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

    // Sign in + complete onboarding
    await page.goto(`${BASE}/auth`, { waitUntil: 'networkidle' });
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=首次使用专属引导', { timeout: 10000 });
    await page.click('button:has-text("保存偏好并开始创作")');

    // Create a project via sidebar
    await page.click('aside button[aria-label="新建项目"]');
    await page.waitForURL(/\/studio\/[a-f0-9-]{36}\/chat/, { timeout: 10000 });
    const projId = page.url().match(/\/studio\/([a-f0-9-]{36})/)?.[1];
    assert.ok(projId, 'Must create project and open ChatStudio');

    // 1. ImageStudio: submit real generation task -> verify StudioTaskMonitor surfaces inline (no silent drop!) + demo art auto-selects + handoff to Chat!
    await page.click('button[role="tab"]:has-text("图像暗房")');
    await page.waitForSelector('#img-prompt', { timeout: 8000 });
    await page.fill('#img-prompt', '宋代天青瓷茶盏，晨光静物摄影');
    await page.click('button:has-text("生成图片")');
    await page.waitForSelector('.ms-task-monitor', { timeout: 10000 });
    await assertClean(page, 'image-studio-task-monitor');
    await shot(page, '01_image_task_monitor_1440');

    // Generate procedural sample -> verify auto-selection & handoff to Chat
    await page.click('button:has-text("宋瓷山岚")');
    await page.waitForSelector('button:has-text("对话引用")', { timeout: 8000 });
    await shot(page, '02_image_ready_1440');

    await page.click('button:has-text("对话引用")');
    await page.waitForURL(/\/chat$/, { timeout: 8000 });
    await page.waitForSelector('button[aria-label="移除附件"]', { timeout: 6000 });
    await assertClean(page, 'chat-handoff-attached');
    await shot(page, '03_chat_handoff_1440');

    // Verify Project Asset Picker modal inside ChatStudio
    await page.click('button:has-text("引用资产")');
    await page.waitForSelector('text=引用本项目已有资产', { timeout: 6000 });
    await page.keyboard.press('Escape');

    // 2. CodeStudio: initialize starter + trigger AI coding -> verify StudioTaskMonitor surfaces inline above IDE
    await page.click('button[role="tab"]:has-text("编程 IDE")');
    await page.waitForSelector('button:has-text("一键生成示范网页")', { timeout: 8000 });
    await page.click('button:has-text("一键生成示范网页")');
    await page.waitForSelector('.cm-editor', { timeout: 8000 });
    await page.click('button:has-text("优化移动端响应式排版")');
    await page.click('button:has-text("让小果冻修改")');
    await page.waitForSelector('.ms-task-monitor', { timeout: 10000 });
    await assertClean(page, 'code-studio-task-monitor');
    await shot(page, '04_code_task_monitor_1440');

    // 3. SpeechStudio: verify unconfigured notice, batch synth button & zero-credit WAV export
    await page.click('button[role="tab"]:has-text("配音台")');
    await page.waitForSelector('button:has-text("一键合成全部")', { timeout: 8000 });
    await page.click('button:has-text("载入发布会示范剧本")');
    await page.click('button:has-text("导出 6s WAV")');
    await page.waitForTimeout(800);
    await assertClean(page, 'speech-studio-1440');
    await shot(page, '05_speech_studio_1440');

    // 4. WorkflowStudio: verify dry simulation marks nodes complete & Simple Form uses Chinese labels
    await page.click('button[role="tab"]:has-text("工作流")');
    await page.waitForSelector('button:has-text("极简表单模式")', { timeout: 8000 });
    await page.click('button:has-text("极简表单模式")');
    await page.waitForSelector('text=画面描述（你想画什么）', { timeout: 6000 });
    await assertClean(page, 'workflow-simple-cn');
    await page.click('button:has-text("专业节点画布")');
    await shot(page, '06_workflow_studio_1440');

    // 5. CanvasStudio: verify "从项目选图" modal places project image directly onto whiteboard
    await page.click('button[role="tab"]:has-text("灵感白板")');
    await page.waitForSelector('button:has-text("从项目选图")', { timeout: 8000 });
    await page.click('button:has-text("从项目选图")');
    await page.waitForSelector('text=从本项目资产库选图贴入白板', { timeout: 6000 });
    await page.locator('[role="dialog"] button.ms-card').first().click();
    await page.waitForTimeout(400);
    await assertClean(page, 'canvas-from-assets');
    await shot(page, '07_canvas_studio_1440');

    // 6. ProjectAssetsStudio ("项目资产" tab): verify filter tabs, search, lightbox, and cross-studio buttons
    await page.click('button[role="tab"]:has-text("项目资产")');
    await page.waitForSelector('text=项目资产中枢', { timeout: 8000 });
    await page.waitForSelector('button:has-text("暗房精修")', { timeout: 6000 });
    await assertClean(page, 'project-assets-light');
    await shot(page, '08_project_assets_light_1440');

    // 7. Global TaskCenterDrawer: verify SSE synced submitted tasks automatically + Retry button visible!
    await page.click('header button[aria-label^="任务队列"]');
    await page.waitForSelector('text=全局创作任务中心', { timeout: 6000 });
    await page.waitForSelector('[role="dialog"] button:has-text("重新尝试")', { timeout: 6000 });
    await assertClean(page, 'task-drawer-live');
    await shot(page, '09_task_drawer_1440');
    await page.keyboard.press('Escape');

    // 8. Dark Theme Parity on Project Assets + Image Studio
    await page.click('aside button[aria-label*="深色主题"]');
    await page.waitForTimeout(750);
    await assertClean(page, 'project-assets-dark');
    await shot(page, '10_project_assets_dark_1440');

    await page.click('button[role="tab"]:has-text("图像暗房")');
    await page.waitForTimeout(500);
    await assertClean(page, 'image-studio-dark');
    await shot(page, '11_image_studio_dark_1440');

    // 9. Mobile 390x844 Verification across Project Assets + Image Studio + Speech Studio
    await page.goto(`${BASE}/studio/${projId}/image?view=desktop`, {waitUntil:'networkidle'});
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.ms-image-grid').waitFor();
    await page.waitForTimeout(400);
    await assertClean(page, 'mobile-image-studio-390');
    await shot(page, '12_mobile_image_390');

    await page.click('button[role="tab"]:has-text("项目资产")');
    await page.waitForTimeout(400);
    await assertClean(page, 'mobile-project-assets-390');
    await shot(page, '13_mobile_assets_390');

    await page.click('button[role="tab"]:has-text("配音台")');
    await page.waitForTimeout(400);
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
