import { chromium } from 'playwright';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { completeAuthHumanChallenge } from './helpers/auth-challenge.mjs';
import { testAdminPassword } from './support/studio-session.mjs';

test('production walkthrough on phones, tablets and desktops', { timeout: 120000 }, async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'gdai-browser-')),
    origin = 'http://127.0.0.1:46181';
  const password = testAdminPassword();
  const child = spawn(process.execPath, ['server/main.mjs'], {
    env: {
      ...process.env,
      PORT: '46181',
      MOSHU_PREVIEW_PORT: '46182',
      MOSHU_ADMIN_INIT_PASSWORD: password,
      MOSHU_DATA: root,
    },
    stdio: 'pipe',
  });
  let log = '';
  child.stderr.on('data', (b) => (log += b));
  let browser;
  t.after(async () => {
    await browser?.close();
    if (child.exitCode === null)
      await new Promise((r) => {
        child.once('exit', r);
        child.kill();
      });
    rmSync(root, { recursive: true, force: true, maxRetries: 4 });
  });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) assert.fail(log);
    try {
      if ((await fetch(origin + '/api/health')).ok) break;
    } catch {}
    await delay(100);
  }
  browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.setDefaultTimeout(7000);
  const widths = [360, 390, 430, 768, 1366, 1920];
  async function sizes(selector, name) {
    await page.locator(selector).first().waitFor({ state: 'visible' });
    for (const width of widths) {
      await page.setViewportSize({ width, height: 860 });
      await page.waitForTimeout(180);
      const extra = await page.evaluate(
        (sel) =>
          Math.max(
            document.documentElement.scrollWidth,
            ...Array.from(document.querySelectorAll(sel), (el) => el.scrollWidth),
          ) - innerWidth,
        selector,
      );
      assert.ok(extra <= 1, name + ' ' + width + 'px overflow ' + extra);
      if (process.env.GDAI_SCREEN_DIR && [390, 1366].includes(width))
        await page.screenshot({ path: join(process.env.GDAI_SCREEN_DIR, name + width + '.png') });
    }
  }
  await page.goto(origin + '/');
  await sizes('.gd-showcase-btn', 'landing');
  await page.goto(origin + '/discover');
  await page.getByRole('searchbox').first().waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/');
  await page.getByRole('button', { name: '试做新品发布' }).click();
  await page.getByLabel('作品标题', { exact: true }).fill('松林试用');
  await page.getByRole('button', { name: '更新预览' }).click();
  await page.getByRole('button', { name: '用这个样例创作' }).click();
  await page.fill('#m-auth-user', 'admin');
  await page.fill('#m-auth-pw', password);
  await completeAuthHumanChallenge(page);
  await page.locator('button[type=submit]').first().click();
  await page.waitForURL('**/produce');
  assert.equal(await page.getByLabel('作品标题', { exact: true }).inputValue(), '松林试用');
  await sizes('.gd-produce', 'create');
  await page.getByLabel('作品标题', { exact: true }).fill('松林放映会');
  await page.getByLabel('价格', { exact: true }).fill('28 元');
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (this.width === 1920 && this.height === 1080) throw Error('Simulated canvas failure');
      return original.apply(this, args);
    };
  });
  await page.getByRole('button', { name: '生成整套作品', exact: true }).click();
  await page.getByText('交付清单', { exact: true }).waitFor({ timeout: 20000 });
  await sizes('.gd-produce', 'delivery');
  const projectUrl = page.url();
  assert.match(projectUrl, /produce\/[a-f0-9-]{36}$/);
  const getRun = async (url) => (await page.request.get(url.replace('/produce/', '/api/production/'))).json();
  const partial = await getRun(projectUrl);
  assert.deepEqual(partial.failed, ['wide']);
  assert.equal(Object.keys(partial.outputs).length, 7);
  await page.getByRole('link', { name: '打包下载（7）' }).waitFor();
  await page.reload();
  await page.getByText('交付清单', { exact: true }).waitFor();
  await page.getByText('待补做 · 横版海报').waitFor();
  await page.getByRole('button', { name: '只补做失败项' }).click();
  await page.getByRole('link', { name: '打包下载（8）' }).waitFor();
  const repaired = await getRun(projectUrl);
  assert.deepEqual(repaired.failed, []);
  for (const [key, file] of Object.entries(partial.outputs)) assert.equal(repaired.outputs[key].id, file.id);
  await page.getByRole('checkbox', { name: '横版海报' }).uncheck();
  await page.getByRole('button', { name: '预览收件人可见内容' }).click();
  await page.locator('.pr-delivery-preview p').filter({ hasText: '28 元' }).first().waitFor();
  assert.equal(await page.locator('.pr-delivery-preview img').count(), 3);
  await page
    .frameLocator('.pr-delivery-preview iframe')
    .getByRole('heading', { name: '松林放映会' })
    .waitFor();
  await page.getByRole('checkbox', { name: '横版海报' }).check();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('link', { name: /打包下载/ }).click();
  const file = await downloaded;
  assert.ok(statSync(await file.path()).size > 50000);
  const run = await (await page.request.get(projectUrl.replace('/produce/', '/api/production/'))).json();
  assert.equal(run.brief.title, '松林放映会');
  assert.equal(Object.keys(run.outputs).length, 8);
  assert.equal(run.jobs.length, 0);
  await page.locator('summary').filter({ hasText: '分享选中的成品' }).click();
  await page.getByRole('button', { name: '创建分享链接' }).click();
  const link = await page.getByLabel('分享链接').inputValue();
  const anon = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await anon.goto(link);
  await anon.getByRole('heading', { name: '下载作品' }).waitFor();
  const links = anon.locator('a[download]');
  assert.ok((await links.count()) >= 8);
  await anon.close();
  await page.getByLabel('价格', { exact: true }).fill('32 元');
  await page.getByText(/本次修改会影响/).waitFor();
  assert.match(await page.getByRole('textbox', { name: '口播稿', exact: true }).inputValue(), /32 元/);
  await page.getByRole('button', { name: '保存创作单' }).click();
  await page.getByText('待更新', { exact: true }).first().waitFor();
  assert.equal(await page.getByRole('link', { name: /打包下载/ }).count(), 0);
  await page.getByRole('button', { name: '更新受影响的图文' }).click();
  await page.getByRole('link', { name: /打包下载/ }).waitFor({ timeout: 20000 });
  const updated = await (await page.request.get(projectUrl.replace('/produce/', '/api/production/'))).json();
  for (const key of ['copy', 'social', 'script', 'page']) {
    const asset = await page.request.get(
      projectUrl.replace('/produce/', '/api/projects/') + '/assets/' + updated.outputs[key].id,
    );
    const body = await asset.text();
    assert.ok(body.includes('32 元'), key);
    assert.ok(!body.includes('28 元'), key);
  }
  await page.getByRole('button', { name: '恢复为新版' }).last().click();
  await page.getByRole('link', { name: /打包下载/ }).waitFor();
  assert.equal(await page.getByLabel('价格', { exact: true }).inputValue(), '28 元');
  await page.locator('summary').filter({ hasText: '管理有效分享' }).click();
  await page.getByRole('button', { name: '撤回分享' }).click();
  await page.getByText('已撤回，原链接已失效。').waitFor();
  for (const mobile of [true, false]) {
    const direct = await browser.newPage({ viewport: { width: mobile ? 390 : 1366, height: 844 } });
    direct.setDefaultTimeout(10000);
    const target = mobile ? origin + '/produce' : projectUrl;
    await direct.goto(target);
    await direct.fill(mobile ? '#m-auth-user' : '#auth-u', 'admin');
    await direct.fill(mobile ? '#m-auth-pw' : '#auth-pw', password);
    await completeAuthHumanChallenge(direct);
    await direct.locator('button[type=submit]').first().click();
    await direct.locator('.gd-produce fieldset:enabled').waitFor();
    assert.equal(direct.url(), target);
    if (!mobile)
      assert.equal(await direct.getByLabel('作品标题', { exact: true }).inputValue(), '松林放映会');
    await direct.close();
  }
  await page.getByLabel('上传主图').setInputFiles('web/src/showcase/guyu-campaign.webp');
  const authorization = page.getByRole('checkbox', { name: /我有权复用这张主图/ });
  await authorization.waitFor();
  assert.equal(await authorization.isChecked(), false);
  await page.getByRole('button', { name: '保存创作单' }).click();
  await page.getByText(/已保存第 .* 版/).waitFor();
  const source = await getRun(projectUrl);
  assert.ok(source.brief.hero);
  await authorization.check();
  await page.getByRole('button', { name: '用这份创作单新建作品' }).click();
  await page.waitForURL((url) => url.href !== projectUrl && url.pathname.startsWith('/produce/'));
  await page.getByRole('button', { name: '移除主图' }).waitFor();
  const copyUrl = page.url();
  const copy = await getRun(copyUrl);
  assert.notEqual(copy.brief.hero, source.brief.hero);
  assert.equal(copy.brief.price, '');
  assert.equal(copy.brief.date, '');
  assert.deepEqual(copy.brief.attachments, []);
  const assetUrl = (url, id) => url.replace('/produce/', '/api/projects/') + '/assets/' + id;
  const sourceImage = assetUrl(projectUrl, source.brief.hero);
  const originalBytes = await (await page.request.get(sourceImage)).body();
  const deleted = await page.request.delete(sourceImage, {
    headers: { Origin: origin, 'X-Moshu-Client': 'fusion-2' },
  });
  assert.equal(deleted.status(), 200);
  await page.reload();
  await page.getByRole('button', { name: '移除主图' }).waitFor();
  assert.deepEqual(await (await page.request.get(assetUrl(copyUrl, copy.brief.hero))).body(), originalBytes);
  await page.getByRole('button', { name: '用这份创作单新建作品' }).click();
  await page.waitForURL('**/produce');
  await page.locator('.gd-produce fieldset:enabled').waitFor();
  assert.equal(await authorization.count(), 0);
  assert.equal(await page.getByLabel('作品标题', { exact: true }).inputValue(), '松林放映会');
  assert.equal(await page.getByLabel('价格', { exact: true }).inputValue(), '');
  assert.equal(await page.getByLabel('日期', { exact: true }).inputValue(), '');
  assert.ok(
    !(await page.getByRole('textbox', { name: '口播稿', exact: true }).inputValue()).includes('28 元'),
  );
  const prompt = page.getByRole('textbox', { name: '创作要求（仅作内部参考）' });
  await prompt.fill('山雾茶铺在 1 月 16 日推出桂花乌龙，单杯 19 元，限门店自取。');
  await page.getByRole('button', { name: '从要求中提取活动信息' }).click();
  assert.equal(await page.getByLabel('作品标题', { exact: true }).inputValue(), '桂花乌龙');
  assert.equal(await page.getByLabel('日期', { exact: true }).inputValue(), '1 月 16 日');
  await page.getByLabel('价格', { exact: true }).fill('16 元');
  assert.doesNotMatch(await prompt.inputValue(), /19 元/);
  assert.match(await prompt.inputValue(), /16 元/);
  await page.getByRole('button', { name: '网页小游戏' }).click();
  await page.getByLabel('选择互动模板').selectOption('lantern-pair');
  await page.frameLocator('iframe[title=网页预览]').locator('.game-tiles button').first().waitFor();
  assert.deepEqual(errors, []);
});
