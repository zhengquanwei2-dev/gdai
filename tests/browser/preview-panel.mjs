import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
async function freePort() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const p = s.address().port;
  await new Promise((resolve) => s.close(resolve));
  return p;
}
const data = await mkdtemp(join(tmpdir(), 'moshu-panel-'));
const port = await freePort(),
  preview = await freePort(),
  origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root,
  windowsHide: true,
  stdio: 'ignore',
  env: {
    ...process.env,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: String(preview),
    MOSHU_DATA: data,
  },
});
let browser;
try {
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) throw Error('Isolated app failed to start');
    if (
      await fetch(origin + '/api/bootstrap')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(100);
  }
  const r = await fetch(origin + '/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: '面板验收' }),
  });
  assert.ok(r.ok);
  const { id } = await r.json();
  const folder = join(data, 'projects', id);
  await mkdir(join(folder, 'draft-source'), { recursive: true });
  await writeFile(
    join(folder, 'code-draft.json'),
    JSON.stringify({
      entry: 'index.html',
      files: ['index.html'],
      updatedAt: 'fixture-1',
    }),
  );
  await writeFile(
    join(folder, 'draft-source', 'index.html'),
    `<!doctype html><html lang="zh"><title>交互式预览</title><label>名称<input></label><button>开始播放</button><output>0</output><script>let n=0;document.querySelector('button').onclick=()=>{if(!n){n=1;setInterval(()=>document.querySelector('output').value=++n,50);}};</script></html>`,
  );
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const page = await browser.newPage({
    viewport: { width: 1536, height: 920 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const projectUrl = origin + '/#/project/' + id;
  await page.goto(projectUrl);
  await page.getByRole('button', { name:'作品与文件',exact:true }).click();
  const panel = page.locator('.inspector'),
    handle = page.getByRole('separator', { name: '调整作品面板宽度' });
  const width = () => panel.evaluate((el) => el.offsetWidth);
  const waitWidth = (w) =>
    page.waitForFunction(
      (w) =>
        Math.abs(document.querySelector('.inspector').offsetWidth - w) <= 1,
      w,
    );
  const shell = page.locator('.project-shell');
  const drag = async (target) => {
    const h = await handle.boundingBox(),
      s = await shell.boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(s.x + s.width - target, h.y + h.height / 2, {
      steps: 5,
    });
    await page.mouse.up();
  };
  const pane = page.frameLocator('iframe.site-preview');
  await pane.getByLabel('名称').waitFor();
  const before = await width();
  await drag(before + 110);
  await waitWidth(before + 110);
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await waitWidth(before + 142);
  await page.keyboard.press('ArrowRight');
  await waitWidth(before + 110);
  await page.reload();
  await page.getByRole('button', { name:'作品与文件',exact:true }).click();
  await waitWidth(before + 110);
  await drag(860);
  await waitWidth(860);
  await page.setViewportSize({ width: 1130, height: 840 });
  await page.waitForFunction(
    () =>
      document.querySelector('.inspector').offsetWidth <=
      document.querySelector('.project-shell').clientWidth - 320,
  );
  await page.setViewportSize({ width: 1536, height: 920 });
  await waitWidth(860);
  await pane.getByLabel('名称').fill('保留这段文字');
  await pane.getByRole('button', { name: '开始播放' }).click();
  await page
    .frames()
    .find((f) => f.url().includes('/d/'))
    .waitForFunction(() => Number(document.querySelector('output').value) > 2);
  const playback = Number(await pane.locator('output').textContent());
  const open = page.getByRole('button', { name: '放大', exact: true });
  await open.click();
  await page.waitForFunction(
    () => document.querySelector('.inspector').offsetWidth === innerWidth,
  );
  await page.getByRole('button', { name: '返回工作区' }).click();
  await waitWidth(860);
  assert.equal(await pane.getByLabel('名称').inputValue(), '保留这段文字');
  await page
    .frames()
    .find((f) => f.url().includes('/d/'))
    .waitForFunction(
      (v) => Number(document.querySelector('output').value) > v,
      playback,
    );
  assert.equal(
    await open.evaluate((el) => el === document.activeElement),
    true,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = page.getByRole('button', { name: '作品与文件', exact: true });
  const close = page.getByRole('button', { name: '收起作品面板' });
  const afterClose = async () => {
    await page.waitForFunction(
      () =>
        !history.state?.moshuPanel &&
        !document.querySelector('.inspector').offsetWidth,
    );
    assert.equal(page.url(), projectUrl);
    assert.equal(
      await toggle.evaluate((el) => document.activeElement === el),
      true,
    );
  };
  if(await panel.isVisible())await close.click();
  // Normal mobile panels replace the workspace in place. Only explicit full
  // screen preview uses modal focus and native Back/Forward history.
  await toggle.click();
  await pane.getByLabel('名称').waitFor();
  assert.equal(await page.locator('#topbar').evaluate(el=>el.inert),false);
  assert.equal(await shell.evaluate(el=>el.classList.contains('panel-expanded')),false);
  await close.click();
  await page.locator('#prompt').waitFor();
  for (const method of ['button', 'escape', 'back']) {
    await toggle.click();
    await page.getByRole('button',{name:'放大草稿',exact:true}).click();
    await page.waitForFunction(
      () =>
        document.querySelector('.inspector').offsetWidth === innerWidth &&
        !!history.state?.moshuPanel,
    );
    assert.equal(
      await close.evaluate((el) => document.activeElement === el),
      true,
    );
    assert.equal(
      await page.locator('#topbar').evaluate((el) => el.inert),
      true,
    );
    assert.equal(await pane.getByLabel('名称').inputValue(), '保留这段文字');
    if (method === 'button') await close.click();
    else if (method === 'escape') await page.keyboard.press('Escape');
    else await page.goBack();
    await afterClose();
  }
  await page.goForward();
  await close.waitFor();
  assert.equal(await pane.getByLabel('名称').inputValue(), '保留这段文字');
  await close.click();
  await afterClose();
  assert.deepEqual(errors, []);
  console.log(
    'PASS: desktop drag, keyboard, persistence and viewport bounds; in-place iframe playback/input; mobile close, Escape, native Back/Forward and focus',
  );
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
  await rm(data, { recursive: true, force: true });
}
