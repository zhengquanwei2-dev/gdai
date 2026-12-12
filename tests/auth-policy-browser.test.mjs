import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const base = 'http://127.0.0.1:4495';

async function solve(page, id) {
  await expect(page.locator(`#${id}`)).toBeEnabled();
  const question = await page.locator(`label[for="${id}"]`).innerText();
  const match = question.match(/(\d+)\s*([+-])\s*(\d+)\s*=\s*\?/);
  assert.ok(match, question);
  const answer = match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]);
  await page.locator(`#${id}`).fill(String(answer));
}

async function checkLayout(page, label) {
  const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
  assert.equal(overflow, 0, `${label} has horizontal overflow`);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.deepEqual(result.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), [], label);
  if (process.env.AUTH_POLICY_SHOT_DIR) {
    mkdirSync(process.env.AUTH_POLICY_SHOT_DIR, { recursive: true });
    await page.screenshot({ path: join(process.env.AUTH_POLICY_SHOT_DIR, `${label}.png`), fullPage: true, animations: 'disabled' });
  }
}

for (const width of [1280, 390]) {
  test(`auth and policies work through the browser at ${width}px`, { timeout: 150_000 }, async (t) => {
    const dataDir = mkdtempSync(join(tmpdir(), 'gdai-auth-policy-ui-'));
    const server = spawn(process.execPath, ['server/main.mjs'], {
      env: { ...process.env, PORT: '4495', MOSHU_PREVIEW_PORT: '4496', MOSHU_DATA: dataDir, MOSHU_ADMIN_INIT_PASSWORD: 'PolicyTest!Admin88' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let logs = '';
    server.stdout.on('data', chunk => { logs += chunk.toString(); });
    server.stderr.on('data', chunk => { logs += chunk.toString(); });
    let browser;
    t.after(async () => {
      await browser?.close();
      if (server.exitCode === null) {
        await new Promise(resolve => { server.once('exit', resolve); server.kill(); });
      }
      rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    let healthy = false;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      try { healthy = (await fetch(`${base}/api/health`)).ok; } catch {}
      if (healthy) break;
      await delay(100);
    }
    assert.ok(healthy, logs);
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 820, hasTouch: width < 820 });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    for (const [path, title] of [['terms', '使用条款'], ['privacy', '隐私说明'], ['ai-disclaimer', 'AI 内容免责声明']]) {
      await page.goto(`${base}/${path}`);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      const contact = page.locator('a[href="mailto:811665429@qq.com"]');
      await contact.scrollIntoViewIfNeeded();
      await expect(contact).toBeInViewport();
      await checkLayout(page, `${width}-${path}`);
    }

    await page.goto(`${base}/auth`);
    const prefix = width < 820 ? 'm-auth' : 'auth';
    const usernameSelector = width < 820 ? '#m-auth-user' : '#auth-u';
    await expect(page.locator(usernameSelector)).toBeVisible();
    await solve(page, 'auth-human-challenge');
    await checkLayout(page, `${width}-login`);

    await page.getByRole('button', { name: '忘记密码？', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('input').first().fill('account_recovery');
    await solve(page, width < 820 ? 'm-reset-human-challenge' : 'reset-human-challenge');
    const helpIds = await page.locator('[id$="human-challenge-help"]').evaluateAll(nodes => nodes.map(node => node.id));
    assert.equal(new Set(helpIds).size, helpIds.length, 'challenge help IDs must remain unique with the reset dialog open');
    await checkLayout(page, `${width}-reset`);
    const resetResponse = page.waitForResponse(response => response.url().endsWith('/api/auth/forgot-password') && response.request().method() === 'POST');
    await dialog.locator('button[type="submit"]').click();
    assert.equal((await resetResponse).status(), 200);
    await expect(dialog.getByText(/重置申请已提交/)).toBeVisible();
    await page.goto(`${base}/auth`);

    await page.getByRole('tab', { name: '注册账号', exact: true }).click();
    const username = `policy_user_${width}`;
    const password = 'PolicyUser!Pass88';
    await page.locator(usernameSelector).fill(username);
    await page.locator(`#${prefix}-pw`).fill(password);
    await page.locator(width < 820 ? '#m-auth-pw2' : '#auth-pw-confirm').fill(password);
    await solve(page, 'auth-human-challenge');
    const consent = page.locator('input[type="checkbox"]');
    await expect(consent).not.toBeChecked();
    let registrationCount = 0;
    page.on('request', request => { if (request.url().endsWith('/api/auth/register')) registrationCount += 1; });
    await page.locator('button[type="submit"]').click();
    assert.equal(registrationCount, 0, 'unchecked consent must prevent registration');
    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('link', { name: '《使用条款》', exact: true }).click();
    const popup = await popupPromise;
    await expect(popup.getByRole('heading', { name: '使用条款', exact: true })).toBeVisible();
    await popup.close();
    await expect(page.locator(usernameSelector)).toHaveValue(username);
    await consent.check();
    await checkLayout(page, `${width}-register`);
    const registrationResponse = page.waitForResponse(response => response.url().endsWith('/api/auth/register') && response.request().method() === 'POST');
    await page.locator('button[type="submit"]').click();
    const registration = await registrationResponse;
    assert.equal(registration.status(), 201, await registration.text());

    const loginContext = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 820, hasTouch: width < 820 });
    const loginPage = await loginContext.newPage();
    await loginPage.goto(`${base}/auth`);
    await loginPage.locator(usernameSelector).fill(username);
    await loginPage.locator(`#${prefix}-pw`).fill(password);
    await solve(loginPage, 'auth-human-challenge');
    const loginResponse = loginPage.waitForResponse(response => response.url().endsWith('/api/auth/login') && response.request().method() === 'POST');
    await loginPage.locator('button[type="submit"]').click();
    const login = await loginResponse;
    assert.equal(login.status(), 200, await login.text());
    const session = await login.json();
    await loginPage.goto(`${base}/settings/account`);
    await expect(loginPage.getByRole('navigation', { name: '法律与隐私信息' })).toBeVisible();
    await expect(loginPage.getByRole('link', { name: '联系客服', exact: true })).toHaveAttribute('href', 'mailto:811665429@qq.com');
    await checkLayout(loginPage, `${width}-account`);

    const projectResponse = await fetch(`${base}/api/projects`, {
      method: 'POST',
      headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Content notice acceptance' }),
    });
    assert.equal(projectResponse.status, 201);
    const project = await projectResponse.json();
    await loginPage.goto(`${base}/studio/${project.id}/chat`);
    const notice = loginPage.getByRole('link', { name: '查看内容说明', exact: true });
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('href', '/ai-disclaimer');
    await expect(notice).toBeInViewport();
    await checkLayout(loginPage, `${width}-chat-notice`);
    assert.deepEqual(pageErrors, []);
  });
}
