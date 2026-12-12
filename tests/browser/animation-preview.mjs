import assert from 'node:assert/strict';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';
const url = process.argv[2];
if (!url) throw Error('请提供已恢复的鹈鹕项目网址');
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.MOSHU_BROWSER ||
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.getByRole('button', { name: '查看草稿', exact: true }).click();
  const frame = page.frameLocator('iframe[title="未完成草稿预览"]');
  await frame.locator('#nearLeg path').first().waitFor();
  const actualFrame = page.frames().find((f) => f.url().includes('/d/'));
  await actualFrame.waitForFunction(
    () => Number(document.querySelector('#seek').value) > 50,
  );
  const samples = await actualFrame.evaluate(async () => {
    const take = () => [
      document.querySelector('#wr').getAttribute('transform'),
      document.querySelector('#nearLeg path').getAttribute('d'),
      Number(document.querySelector('#seek').value),
    ];
    const values = [take()];
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 475));
      values.push(take());
    }
    return values;
  });
  assert.ok(new Set(samples.map((s) => s[0])).size >= 6);
  assert.ok(new Set(samples.map((s) => s[1])).size >= 6);
  assert.ok(
    samples.some((v, i) => i && v[2] < samples[i - 1][2]),
    '4 秒循环应回到起点',
  );
  await frame.getByRole('button', { name: '暂停' }).click();
  const value = await frame.locator('#seek').inputValue();
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(value, await frame.locator('#seek').inputValue());
  await frame.locator('#seek').fill('1500');
  assert.match(await frame.locator('#time').innerText(), /^1.5 /);
  await frame.locator('#rate').selectOption('1.5');
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
  await frame.getByRole('button', { name: '播放' }).click();
  await actualFrame.waitForFunction(
    () => Number(document.querySelector('#seek').value) > 1550,
  );
  await page.getByRole('button', { name: '源码', exact: true }).click();
  await page.getByLabel('查看源码文件').selectOption('motion.js');
  await page.waitForFunction(() =>
    document
      .querySelector('.project-source')
      ?.textContent.includes('function pose'),
  );
  await page.getByRole('button', { name: '查看正式源码' }).click();
  await page.getByText('还没有可查看的源码').waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'PASS · 从原项目打开恢复草稿、SVG 车轮与腿部在 4 秒循环中持续运动、可暂停、拖动和变速、草稿源码可读且与正式源码分开',
  );
} finally {
  await browser.close();
}
