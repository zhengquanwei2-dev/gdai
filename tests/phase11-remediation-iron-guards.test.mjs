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

const PORT = 4421;
const PREVIEW_PORT = 4422;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'Phase11Iron!Guard99';
const SHOT_DIR = process.env.REMED_SHOT_DIR || '';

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
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false, animations: 'disabled' });
}

async function assertZeroOverflowAndAxe(page, label) {
  await page.waitForTimeout(350);
  const ovX = await page.evaluate(
    () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
  );
  assert.equal(ovX, 0, `${label}: horizontal overflow ${ovX}px`);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.equal(
    axe.violations.length,
    0,
    `${label}: Axe violations: ${axe.violations.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`,
  );
}

async function withStudio(exercise) {
  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-phase11-'));
  const server = spawn(process.execPath, ['server/main.mjs'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PREVIEW_PORT),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const consoleErrs = [];
  const pageErrs = [];
  const failedHttp = [];
  let serverErr = '';
  server.stderr?.on('data', (c) => { serverErr += c.toString(); });
  let browser;

  try {
    await waitHealth();
    browser = await chromium.launch({ headless: true, channel: 'msedge' });

    // ==================== 1. DESKTOP 1280x800 IRON GUARDS ====================
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    page.on('pageerror', (e) => pageErrs.push(e.message));
    page.on('response', (r) => {
      const url = r.url();
      if (r.status() >= 400 && !url.includes('/api/auth/me')) {
        failedHttp.push(`${r.status()} ${url}`);
      }
    });

    // Login as admin
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page.locator('#auth-u').waitFor();
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    // The creation form is also public. Check that the signed-in menu is ready.
    await page.getByRole('button', { name: '打开个人菜单' }).waitFor();
    await page.getByRole('textbox', { name: '输入创作内容' }).waitFor();
    await page.getByRole('button', { name: '小果冻创作助手与形象设置' }).waitFor();
    await page.getByRole('region', { name: '今天想做点什么？' }).waitFor({ timeout: 15_000 });

    await exercise({page,ctx,browser,consoleErrs,pageErrs,failedHttp});
    assert.equal(consoleErrs.length, 0, `Console errors: ${consoleErrs.join(' | ')}`);
    assert.equal(failedHttp.length, 0, `Failed HTTP (>=400): ${failedHttp.join(' | ')}`);

    assert.deepEqual(pageErrs,[]);
    await ctx.close();
  } finally {
    if (browser) await browser.close();
    server.kill();
    await delay(250);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

test('Phase 11 Iron Guards: P0/P1 remediation across all studios, billing, BYOK, admin, dark persistence & 390px mobile', { timeout: 220_000 }, async () => {
  await withStudio(async ({page, ctx, browser, consoleErrs, pageErrs, failedHttp}) => {
    await assertZeroOverflowAndAxe(page, 'Home 1280x800 light');
    await shot(page, '01_home_1280_light');

    // Iron Guard 2: Dark-mode persistence across hard refresh
    const themeButton = page.getByRole('button', { name: '切换明暗主题' });
    await themeButton.click();
    await page.waitForTimeout(850);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark', 'Theme toggled to dark');
    await shot(page, '02_home_1280_dark');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('region', { name: '今天想做点什么？' }).waitFor({ timeout: 15_000 });
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      'dark',
      'Dark mode MUST persist across page reload!',
    );
    // Switch back to light for light-mode studio audit
    await themeButton.click();
    await page.locator('html[data-theme="light"]').waitFor();

    // Create new project -> enter ChatStudio
    await page.getByRole('button', { name: '创作工具', exact: true }).click();
    const launcher = page.getByRole('dialog', { name: '选择创作工作室' });
    await launcher.getByRole('button', { name: '在AI 对话中继续' }).click();
    await page.waitForSelector('.ms-studio-root', { timeout: 15_000 });
    const createdChatUrl = page.url();
    await page.getByRole('status').filter({ hasText: '对话模型尚未配置' }).waitFor({ timeout: 8000 });

    // Send a chat message without API key -> verify explicit inline failure card (NO silent swallow!)
    await page.fill('textarea[aria-label="输入对话内容"]', '你好，测试无 API 密钥时的明确反馈');
    await page.click('button[type="submit"]:has-text("发送")');
    const failure = page.getByRole('alert').filter({ hasText: '本次回复未能完成' });
    await failure.getByText(/已退回.*实付 0 积分/).waitFor({ timeout: 10_000 });
    await shot(page, '03_chat_honest_failure_1280');

    // Switch to CodeStudio -> verify ZERO 404 before starter creation, then 100/100 Audit Score!
    await page.click('button[role="tab"]:has-text("编程 IDE")');
    const starterBtn = page.locator('button:has-text("一键生成示范网页") >> visible=true').first();
    await starterBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(300);
    assert.equal(
      failedHttp.filter((e) => e.includes('preview-token')).length,
      0,
      'Empty project in CodeStudio MUST NOT fire 404 /preview-token',
    );
    await starterBtn.click();
    await page.waitForSelector('iframe[title*="实时预览"]', { timeout: 10_000 });
    await page.click('button:has-text("体检")');
    await page.waitForSelector('text=综合工程健康分：100 / 100', { timeout: 10_000 });
    await shot(page, '04_code_audit_100_1280');
    await page.click('button:has-text("完成查看")');

    // Open CSS Theme Inspector -> verify semantic labels & Oriental presets
    await page.click('button:has-text("调色")');
    await page.waitForSelector('text=页面底色', { timeout: 6000 });
    await page.waitForSelector('text=宣纸墨染', { timeout: 6000 });
    await page.click('button:has-text("取消")');

    // Switch to ImageStudio -> generate procedural art -> verify honest pixel dimensions & pin to whiteboard
    await page.click('button[role="tab"]:has-text("图像暗房")');
    await page.waitForSelector('button:has-text("宋瓷山岚")', { timeout: 10_000 });
    await page.click('button:has-text("宋瓷山岚")');
    await page.waitForSelector('text=暗房画布 · 1024 × 768', { timeout: 12_000 });
    await page.click('button:has-text("发往白板")');
    // Verify toast renders at top-center (top < 150px)
    const published = page.locator('.ms-toast').filter({hasText: '已将图像发往本项目灵感白板'});
    await published.waitFor({state:'visible'});
    const toastBox = await page.locator('.ms-toast-stack').boundingBox();
    assert.ok(toastBox && toastBox.y < 160, `Toast should appear at top-center, got y=${toastBox?.y}`);
    await shot(page, '05_image_studio_1280');

    // Switch to CanvasStudio -> verify auto-hidden inspector, inner-click selection & full Bounding Box PNG export!
    await page.click('button[role="tab"]:has-text("灵感白板")');
    await page.waitForSelector('div[aria-label="无限灵感白板画布区域"]', { timeout: 10_000 });
    await page.waitForTimeout(450);
    assert.equal(await page.locator('aside[aria-label="白板卡片属性检查器"]').count(), 0, 'Empty right inspector should be auto-hidden');
    // Click inside first card title input -> MUST select card and reveal inspector!
    await page.locator('input[aria-label="卡片标题"]').first().click();
    await page.waitForSelector('aside[aria-label="白板卡片属性检查器"]', { timeout: 5000 });
    await page.click('button:has-text("导出 PNG")');
    await page.waitForSelector('text=高清白板情绪板', { timeout: 12_000 });
    await shot(page, '06_canvas_studio_1280');

    // Switch to WorkflowStudio -> verify NO fake success toast when ComfyUI is unconfigured + dry-run + Node Picker!
    await page.click('button[role="tab"]:has-text("工作流")');
    await page.waitForSelector('button:has-text("添加节点")', { timeout: 10_000 });
    await page.click('button:has-text("添加节点")');
    await page.waitForSelector('text=LoRA 风格挂件', { timeout: 5000 });
    await page.click('button:has-text("LoRA 风格挂件")');
    await page.click('button:has-text("免费模拟演练")');
    await page.waitForSelector('text=当前无法使用真实渲染', { timeout: 5000 });
    await page.click('button:has-text("零积分模拟演练")');
    await page.waitForSelector('text=拓扑演练通过', { timeout: 12_000 });
    await shot(page, '07_workflow_studio_1280');

    // Check Billing storage parity (MUST NOT be 0 B after uploading demo art + moodboard PNG!)
    await page.goto(`${BASE}/billing`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=云端存储占用', { timeout: 10_000 });
    await page.waitForTimeout(450);
    const storageText = await page.locator('.ms-kpi:has-text("云端存储占用") .ms-kpi-value').innerText();
    assert.notEqual(storageText.trim(), '0 B', `Billing storage should reflect uploaded project assets, got "${storageText}"`);
    const plans = page.getByRole('region', { name: '订阅方案对比' });
    const lowerPlans = plans.getByRole('button', { name: '当前方案已包含全部权益' });
    assert.ok(await plans.getByRole('button', { name: '当前生效方案' }).isDisabled());
    assert.ok(await lowerPlans.count() >= 1);
    assert.equal(await lowerPlans.count() + 1, await plans.getByRole('article').count());
    assert.equal(await plans.locator('button:enabled').count(), 0, 'Enterprise users cannot buy a lower plan');
    await page.waitForSelector('text=额度发放', { timeout: 5000 });
    await shot(page, '08_billing_1280');

    // Check Personal BYOK in Settings -> save encrypted key -> reload -> verify masked & no secret leakage
    await page.goto(`${BASE}/settings/byok`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=个人自带模型接口', { timeout: 10_000 });
    await page.getByText(/· 已开放/).waitFor({ timeout: 8000 });
    const chatKey = page.locator('#byok-key-chat');
    const chatConfig = page.locator('.ms-card').filter({ has: chatKey });
    await page.fill('#byok-url-chat', 'https://api.example.com/v1');
    await chatKey.fill('sk-test-super-secret-value-9999');
    await page.fill('#byok-model-chat', 'gpt-4o-mini');
    await chatConfig.getByRole('button', { name: '保存配置' }).click();
    await chatConfig.getByText('已加密存密').waitFor({ timeout: 8000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await chatConfig.getByText('已加密存密').waitFor({ timeout: 8000 });
    assert.equal(await chatKey.inputValue(), '', 'Saved BYOK keys must never be filled back into the form');
    assert.equal(await chatKey.getAttribute('type'), 'password');
    const byokApi = await page.evaluate(() => fetch('/api/me/byok').then((r) => r.json()));
    assert.equal(byokApi.config.chat.hasKey, true, 'BYOK chat slot should report hasKey=true');
    assert.equal(JSON.stringify(byokApi).includes('sk-test-super-secret'), false, 'BYOK response MUST NEVER leak plaintext key');
    await shot(page, '09_settings_byok_1280');

    // Check Support ticket creation -> Admin 2-column Ticket Workbench custom reply + Custom Redeem Codes + Readable UA
    await page.goto(`${BASE}/support`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '提交新工单' }).click();
    const ticket = page.getByRole('dialog', { name: '提交支持工单' });
    await ticket.getByRole('textbox', { name: '工单主题' }).fill('测试双栏工单正文展示');
    await ticket.getByRole('textbox', { name: '详细描述' }).fill('这是完整工单正文内容-XYZ-7788');
    await ticket.getByRole('button', { name: '提交工单' }).click();
    await page.waitForSelector('text=测试双栏工单正文展示', { timeout: 8000 });

    await page.goto(`${BASE}/admin/tickets`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=这是完整工单正文内容-XYZ-7788', { timeout: 10_000 });
    await page.fill('textarea[aria-label="管理员自定义工单回复"]', '收到，已针对 XYZ-7788 定向核查完毕！');
    await page.getByRole('button', { name: '发送定制回复' }).click();
    await page.waitForSelector('text=收到，已针对 XYZ-7788 定向核查完毕！', { timeout: 8000 });
    await shot(page, '10_admin_tickets_1280');

    await page.goto(`${BASE}/admin/codes`, { waitUntil: 'domcontentloaded' });
    await page.click('button:has-text("生成自定义兑换码")');
    await page.waitForSelector('button:has-text("作废")', { timeout: 8000 });
    await page.locator('button:has-text("作废")').first().click();
    await page.waitForSelector('text=已作废', { timeout: 8000 });

    await page.goto(`${BASE}/admin/sessions`, { waitUntil: 'domcontentloaded' });
    await page.locator('.ms-admin-session-toggle').first().click();
    await page.getByRole('columnheader', {name:'设备与浏览器'}).waitFor({ timeout: 8000 });

    // Check Capabilities (zero raw YAML frontmatter)
    await page.goto(`${BASE}/capabilities`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=查看完整指令说明', { timeout: 10_000 });
    const capText = await page.locator('main').innerText();
    assert.equal(capText.includes('---\nname:'), false, 'Capabilities cards must strip raw YAML frontmatter');

    // ==================== 2. MOBILE 390x844 IRON GUARDS ====================
    const mCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: await ctx.storageState(),
    });
    const mPage = await mCtx.newPage();
    mPage.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(`[mobile] ${m.text()}`); });
    mPage.on('pageerror', (e) => pageErrs.push(`[mobile] ${e.message}`));

    await mPage.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await mPage.getByRole('region', { name: '今天想做点什么？' }).waitFor({ timeout: 12_000 });
    await mPage.getByRole('navigation', { name: '底部主导航' }).waitFor();
    await assertZeroOverflowAndAxe(mPage, 'Mobile 390 Home');
    await shot(mPage, '12_mobile_390_home');

    // Enter project ChatStudio on Mobile 390x844 -> verify title is NOT vertically single-char crushed!
    const mobileProject = new URL(createdChatUrl);
    mobileProject.searchParams.set('view', 'studio');
    await mPage.goto(mobileProject.href, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('.ms-chat-title', { timeout: 15_000 });
    await mPage.waitForTimeout(450);
    const titleBox = await mPage.locator('.ms-chat-title').boundingBox();
    assert.ok(titleBox && titleBox.height <= 36, `Mobile ChatStudio header title must stay single-line (<=36px), got ${titleBox?.height}px`);
    await assertZeroOverflowAndAxe(mPage, 'Mobile 390 ChatStudio');
    await shot(mPage, '14_mobile_390_chat');

    // Switch to CodeStudio on Mobile 390x844 -> verify 3-tab mobile switcher
    await mPage.click('button[role="tab"]:has-text("编程 IDE")');
    const mobileTabs = mPage.getByRole('tablist', { name: '移动端编程视图切换' });
    await mobileTabs.waitFor({ timeout: 10_000 });
    assert.equal(await mobileTabs.getByRole('tab').count(), 3);
    assert.equal(await mobileTabs.getByRole('tab', { selected: true }).count(), 1);
    await assertZeroOverflowAndAxe(mPage, 'Mobile 390 CodeStudio');
    await shot(mPage, '15_mobile_390_code');

    // Check /legacy/ banner & /mobile/ clean load
    await mPage.goto(`${BASE}/legacy/`, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('#moshu-legacy-banner', { timeout: 8000 });
    await mPage.goto(`${BASE}/mobile/`, { waitUntil: 'domcontentloaded' });
    await mPage.getByRole('region', { name: '今天想做点什么？' }).waitFor({ timeout: 10_000 });
    assert.equal(new URL(mPage.url()).searchParams.get('view'), 'mobile');
    await mPage.waitForTimeout(900);
    const onboardOverlayCount = await mPage.locator('.onboard-overlay').count();
    assert.equal(onboardOverlayCount, 0, '/mobile/ must respect cloud onboarding state and NOT show ghost onboarding overlay');
    await shot(mPage, '16_mobile_390_u02');

    await mCtx.close();
  });
});

