import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function close(server) {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
}
const temporary = await mkdtemp(join(tmpdir(), 'moshu-layout-'));
const shots = process.env.MOSHU_CAPTURE_DIR;
const errors = [];
process.env.MOSHU_DATA = temporary;
const { db, newProject, message, projectDir } = await import(
  '../../server/store.mjs'
);
const project = newProject('海岸手记 · 视觉草图');
message(project.id, 'user', '用温暖的米色和深绿色做一页海岸旅行手记。');
message(
  project.id,
  'assistant',
  '已将标题、海浪与配色做成可预览的网页。你可以在右侧查看作品。',
);
const src = join(projectDir(project.id), 'source');
await mkdir(src, { recursive: true });
await writeFile(
  join(src, 'index.html'),
  `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#e5ead9;color:#274b44;font-family:system-ui}main{padding:10%;background:linear-gradient(160deg,#f4eedc 53%,#94b8a5 53%,#7aa79d 72%,#4c827e 72%);min-height:350px}h1{font-size:40px;letter-spacing:.1em}p{font-size:14px}</style><main><p>旅行手记</p><h1>海岸手记</h1><p>风与潮汐经过的地方</p></main>`,
);
db.prepare('UPDATE projects SET preview=? WHERE id=?').run(
  'index.html',
  project.id,
);
db.close();
const fakeGPU = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify(
      req.url === '/object_info' ? { LoadImage: {}, SaveImage: {} } : {},
    ),
  );
});
const gpuPort = await listen(fakeGPU);
const s = createServer(),
  v = createServer();
const [port, preview] = await Promise.all([listen(s), listen(v)]);
await Promise.all([close(s), close(v)]);
const site = spawn(process.execPath, ['server/main.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: String(preview),
  },
  stdio: 'ignore',
  windowsHide: true,
});
let browser;
try {
  const origin = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 90; i++) {
    if (
      await fetch(origin + '/api/bootstrap')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(150);
  }
  await fetch(origin + '/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' },
    }),
  });
  if (shots) await mkdir(shots, { recursive: true });
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  for (const [name, width, height, touch] of [
    ['桌面', 1440, 900, false],
    ['手机', 390, 844, true],
    ['小屏', 320, 740, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await page.context().newCDPSession(page);
    if (touch) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const [view, title, selector] of [
      ['home', '首页', '[data-character-stage]'],
      ['chat', '对话', '#composer'],
      ['image', '图像', '.im-editor'],
      ['workflow', '工作流', '.wf-editor'],
      ['code', '编程', '.code-shell'],
    ]) {
      await page.goto(
        origin +
          (view === 'home'
            ? '/#/'
            : '/#/project/' + project.id + (view === 'chat' ? '' : '/' + view)),
      );
      await page.locator(selector).first().waitFor();
      await page.waitForFunction(
        () =>
          document.querySelector('moshu-mascot')?.dataset.paused === 'false',
      );
      const geometry = await page.evaluate(() => {
        const rect = (q) => document.querySelector(q)?.getBoundingClientRect();
        const toolbar = rect('#top-tools'),
          crumb = rect('#crumb'),
          bot = rect('moshu-mascot');
        return {
          body: document.documentElement.scrollWidth,
          window: innerWidth,
          bot: Math.round(bot.width),
          botLeft: Math.round(bot.left),
          botRight: Math.round(bot.right),
          collision: Math.round(crumb.right - toolbar.left),
          toolbar: Math.round(toolbar.right),
        };
      });
      const {
        body,
        window: size,
        bot,
        botLeft,
        botRight,
        collision,
        toolbar,
      } = geometry;
      console.log(name + title, geometry);
      assert.ok(bot > 20 && botLeft >= 0 && botRight <= size + 1);
      assert.ok(body <= size + 1, title + ' 页面宽度溢出');
      assert.ok(
        toolbar <= size + 1 && collision <= 2,
        title + ' 标题和操作区重叠',
      );
      if (shots && width !== 320)
        await page.screenshot({
          path: join(shots, name + '-' + title + '.png'),
        });
      if (view === 'code' && width === 390) {
        await page.locator('[data-desk-view="agent"]').click();
        await page.locator('#prompt').fill('把标题换成「傍晚的海岸」');
        await page.waitForFunction(
          () =>
            document.querySelector('moshu-mascot')?.dataset.state === 'typing',
        );
        const result = await page.evaluate(async () => {
          const times = [];
          let prev = await new Promise((r) => requestAnimationFrame(r));
          for (let i = 0; i < 120; i++) {
            const stamp = await new Promise((r) => requestAnimationFrame(r));
            times.push(stamp - prev);
            prev = stamp;
          }
          const sorted = times.toSorted((a, b) => a - b);
          return {
            medianMs: +sorted[60].toFixed(2),
            p95Ms: +sorted[114].toFixed(2),
            gapsOver50ms: times.filter((x) => x > 50).length,
          };
        });
        console.log('完整编程工作区 390×844，4× CPU，120 帧', result);
        assert.ok(result.p95Ms < 50, '编程工作区 P95 帧间隔超过 50ms');
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await close(fakeGPU);
  if (site.exitCode === null && site.signalCode === null) {
    const exited = once(site, 'exit');
    site.kill();
    await exited;
  }
  await rm(temporary, {
    recursive: true,
    force: true,
    maxRetries: 6,
    retryDelay: 100,
  });
}
