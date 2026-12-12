import { completeAuthHumanChallenge } from './helpers/auth-challenge.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(repoRoot, 'package.json'));
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const sharp = require('sharp');

const PORT = 4397;
const PREVIEW_PORT = 4398;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'Phase6E2E!Pass99';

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

async function assertScreenClean(page, name) {
  await page.waitForTimeout(650);
  await page.waitForFunction(
    () => [...document.querySelectorAll('img')].filter((i) => i.getBoundingClientRect().height > 0).every((i) => i.complete && i.naturalWidth > 0),
    { timeout: 6000 },
  ).catch(() => {});
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const overflowX = Math.max(doc.scrollWidth, document.body.scrollWidth) - vw;
    const culprits = overflowX > 0
      ? [...document.querySelectorAll('*')]
          .map((el) => {
            const r = el.getBoundingClientRect();
            return r.right > vw + 1 ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}[w=${Math.round(r.width)},r=${Math.round(r.right)}]` : '';
          })
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const brokenList = [...document.querySelectorAll('img')]
      .filter((i) => i.getBoundingClientRect().height > 0 && (!i.complete || i.naturalWidth === 0))
      .map((i) => `${i.getAttribute('src')}(complete=${i.complete},nw=${i.naturalWidth})`);
    return { vw, overflowX, culprits, brokenImgs: brokenList.length, brokenList };
  });
  assert.equal(metrics.overflowX, 0, `${name}: horizontal overflow (${metrics.overflowX}px) culprits=${metrics.culprits.join(', ')}`);
  assert.equal(metrics.brokenImgs, 0, `${name}: broken images (${metrics.brokenImgs}): ${metrics.brokenList.join('; ')}`);

  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.equal(
    axe.violations.length,
    0,
    `${name}: Axe WCAG AA violations: ${axe.violations
      .map(
        (v) =>
          `${v.id}(${v.nodes.length}: ${v.nodes
            .slice(0, 3)
            .map((n) => `${n.target.join(' ')}[${n.failureSummary?.replace(/\s+/g, ' ').slice(0, 120)}]`)
            .join(' | ')})`,
      )
      .join(', ')}`,
  );
}

test('Unified v2 web platform passes full-stack E2E, WCAG AA Axe, Mobile 390px, Preview Sandbox & Backward Compat', { timeout: 180_000 }, async () => {
  assert.ok(fs.existsSync(path.join(repoRoot, 'public', 'v2', 'index.html')), 'public/v2/index.html must be built');

  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-v2-e2e-'));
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

  const consoleErrors = [];
  const pageErrors = [];
  const failedHttp = [];
  let browser;

  try {
    await waitHealth();
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => {
      if (window === window.top) sessionStorage.setItem('gdai:view-mode', 'desktop');
    });
    const page = await ctx.newPage();

    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('/api/auth/me')) {
        failedHttp.push(`${r.status()} ${r.url()}`);
      }
    });

    // 1. Production root / Auth (Desktop + Mobile)
    await page.goto(`${BASE}/auth`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#auth-u', { timeout: 8000 });
    await assertScreenClean(page, 'auth-desktop');

    await page.setViewportSize({ width: 390, height: 844 });
    await assertScreenClean(page, 'auth-mobile');
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Login + Onboarding + Home Light/Dark + Prompt Craft + Command Palette
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=首次使用专属引导', { timeout: 8000 });
    await assertScreenClean(page, 'onboarding');
    await page.click('button:has-text("保存偏好并开始创作")');
    await assertScreenClean(page, 'home-light');

    await page.getByRole('button', { name: '更多工作台工具' }).click();
    await page.click('button:has-text("专注舱")');
    await page.getByRole('dialog', { name: /专注舱/ }).waitFor({ timeout: 6000 });
    await assertScreenClean(page, 'focus-pomodoro');
    await page.keyboard.press('Escape');

    await page.click('button:has-text("灵感增幅")');
    await page.waitForSelector('text=实时生成的专业提示词', { timeout: 6000 });
    await assertScreenClean(page, 'prompt-craft-modal');
    await page.click('button:has-text("填入输入框")');

    await page.click('button[aria-label*="深色主题"]');
    await page.waitForTimeout(700);
    await assertScreenClean(page, 'home-dark');
    await page.click('button[aria-label*="浅色主题"]');
    await page.waitForTimeout(700);

    await page.keyboard.press('Control+k');
    await assertScreenClean(page, 'command-palette');
    await page.keyboard.press('Escape');

    // 3. Marketplace -> Live Sandbox Preview Modal -> 1-Click Remix -> Code Studio + Live HTTPS Sandbox Preview + PUT Source Save
    const sidebar = page.getByRole('complementary', { name: '主工作区导航' });
    await sidebar.getByRole('link', { name: '模板市场', exact: true }).click();
    await page.waitForSelector('text=东方雅瓷', { timeout: 8000 });
    await assertScreenClean(page, 'marketplace');

    await page.locator('article:has-text("东方雅瓷") button:has-text("试玩预览")').click();
    await page.getByRole('dialog').locator('iframe[title$="实时试玩"]').waitFor({ timeout: 6000 });
    await assertScreenClean(page, 'marketplace-preview');
    await page.click('button:has-text("一键复刻到我的空间")');
    await page.waitForSelector('.cm-content:has-text("在留白与秩序之间")', { timeout: 10000 });
    const projId = page.url().match(/\/studio\/([a-f0-9-]{36})/)?.[1];
    assert.ok(projId, 'Expected /studio/:id URL after remix');

    const h1Text = await page.frameLocator('iframe[title*="实时预览"]').locator('h1').textContent({ timeout: 6000 });
    assert.ok(h1Text?.includes('在留白与秩序之间'), 'Sandbox preview must render template H1');

    // Verify source write + asset upload + cover + share creation via X-Moshu-Client contract
    const pngBuf = await sharp({
      create: { width: 512, height: 384, channels: 4, background: { r: 12, g: 107, b: 83, alpha: 1 } },
    }).png().toBuffer();

    const shareSlug = await page.evaluate(async ({ id, b64 }) => {
      const putRes = await fetch(`/api/projects/${id}/source/notes.md`, {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' },
        body: JSON.stringify({ content: '# E2E Verified' }),
      });
      if (!putRes.ok) throw new Error('PUT source failed: ' + putRes.status);

      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const upRes = await fetch(`/api/projects/${id}/uploads`, {
        method: 'POST', credentials: 'same-origin',
        headers: {
          'Content-Type': 'image/png',
          'X-Filename': encodeURIComponent('celadon-hero.png'),
          'X-Moshu-Client': 'fusion-2',
        },
        body: bin,
      });
      if (!upRes.ok) throw new Error('Upload failed: ' + upRes.status);
      const asset = await upRes.json();

      const patchRes = await fetch(`/api/projects/${id}`, {
        method: 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' },
        body: JSON.stringify({ coverAssetId: asset.id }),
      });
      if (!patchRes.ok) throw new Error('Cover PATCH failed: ' + patchRes.status);

      const shareRes = await fetch(`/api/projects/${id}/shares`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' },
        body: JSON.stringify({ title: '公开分享验收', scope: 'delivery', assetIds: [asset.id] }),
      });
      if (!shareRes.ok) throw new Error('Share POST failed: ' + shareRes.status);
      const shareData = await shareRes.json();
      return shareData.share?.slug || shareData.slug;
    }, { id: projId, b64: pngBuf.toString('base64') });

    await assertScreenClean(page, 'studio-code');
    await page.click('button:has-text("体检")');
    await page.waitForSelector('text=网页工程健康与无障碍体检', { timeout: 6000 });
    await assertScreenClean(page, 'studio-code-audit');
    await page.keyboard.press('Escape');
    await page.click('button:has-text("调色")');
    await page.waitForSelector('text=可视化页面调色盘', { timeout: 6000 });
    await assertScreenClean(page, 'studio-code-css-inspector');
    await page.keyboard.press('Escape');

    // 4. All Studios (including 7th Infinite Canvas Studio) + SaaS + Admin pages
    for (const [tabLabel, name] of [
      ['对话', 'studio-chat'],
      ['图像暗房', 'studio-image'],
      ['配音台', 'studio-speech'],
      ['工作流', 'studio-workflow'],
      ['灵感白板', 'studio-canvas'],
    ]) {
      await page.click(`button[role="tab"]:has-text("${tabLabel}")`);
      await assertScreenClean(page, name);
      if (name === 'studio-image') {
        await page.click('button:has-text("宋瓷山岚")');
        await page.waitForTimeout(700);
        await page.click('button[role="tab"]:has-text("调色")');
        await page.click('button:has-text("柯达暖胶")');
        await assertScreenClean(page, 'studio-image-grade');
        await page.click('button[role="tab"]:has-text("海报")');
        await assertScreenClean(page, 'studio-image-poster');
      }
      if (name === 'studio-speech') {
        await page.click('button:has-text("载入发布会示范剧本")');
        await assertScreenClean(page, 'studio-speech-timeline');
        await page.getByRole('button', { name: '更多配音与导出工具' }).click();
        await page.getByRole('menuitem', { name: '提词器模式', exact: true }).click();
        await page.getByRole('dialog', { name: '配音导演提词器' }).waitFor({ timeout: 6000 });
        await assertScreenClean(page, 'studio-speech-prompter');
        await page.keyboard.press('Escape');
      }
      if (name === 'studio-canvas') {
        await page.click('button:has-text("便签")');
        await page.click('button:has-text("保存白板")');
        await page.waitForTimeout(450);
        await assertScreenClean(page, 'studio-canvas-saved');
      }
    }

    for (const [navLabel, name] of [
      ['项目库', 'projects'],
      ['数字资产', 'resources'],
      ['技能与 MCP', 'capabilities'],
      ['积分与方案', 'billing'],
      ['工单帮助', 'support'],
      ['偏好设置', 'settings'],
      ['运营后台', 'admin-overview'],
    ]) {
      await sidebar.getByRole('link', { name: navLabel, exact: true }).click();
      await assertScreenClean(page, name);
    }

    // 5. Mobile 390px hard-reload SPA fallback routes + Public Share + Backward compat
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/studio/${projId}/image`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=画面描述', { timeout: 10000 });
    await assertScreenClean(page, 'mobile-studio-image');
    await page.goto(`${BASE}/studio/${projId}/canvas`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('button:has-text("便签")', { timeout: 10000 });
    await assertScreenClean(page, 'mobile-studio-canvas');
    await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' });
    await assertScreenClean(page, 'mobile-admin-users');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/share/${shareSlug}`, { waitUntil: 'networkidle' });
    await assertScreenClean(page, 'public-share');

    const legacyRes = await fetch(`${BASE}/legacy`);
    const mobileRes = await fetch(`${BASE}/mobile/index.html`);
    assert.equal(legacyRes.status, 200, '/legacy fallback must stay HTTP 200');
    assert.equal(mobileRes.status, 200, '/mobile/index.html APK shell must stay HTTP 200');

    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
    assert.deepEqual(failedHttp, [], `Unexpected HTTP >=400: ${failedHttp.join('; ')}`);
  } finally {
    if (browser) await browser.close();
    server.kill();
    await delay(300);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
});
