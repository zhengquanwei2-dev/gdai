import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const samples = [
  'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGP8zwAFTDAGAwATKQED8NgHhAAAAABJRU5ErkJggg==',
  'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAFElEQVR4nGNkYPjPAAZMEIqBgQEAESsBA37ueu4AAAAASUVORK5CYII=',
  'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEklEQVR4nGNkaGCAACYozcAAAAk8AITOVm/vAAAAAElFTkSuQmCC',
];
const dir = await mkdtemp(join(tmpdir(), 'moshu-image-recipe-'));
let calls = 0,
  messagePosts = 0,
  providerGate,
  releaseProvider,
  releaseDoc;
const provider = createServer(async (req, res) => {
  for await (const chunk of req) {
  }
  calls++;
  if (providerGate) await providerGate;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ data: [{ b64_json: samples[2] }] }));
});
provider.listen(0, '127.0.0.1');
await once(provider, 'listening');
async function freePort() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const port = s.address().port;
  await new Promise((resolve) => s.close(resolve));
  return port;
}
const port = await freePort(),
  preview = await freePort(),
  origin = 'http://127.0.0.1:' + port;
const host = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root,
  env: {
    ...process.env,
    MOSHU_DATA: dir,
    PORT: String(port),
    MOSHU_PREVIEW_PORT: String(preview),
  },
  stdio: 'ignore',
  windowsHide: true,
});
let browser;
async function api(path, method = 'GET', data) {
  const r = await fetch(origin + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const v = await r.json();
  assert.ok(r.ok, v.error);
  return v;
}
try {
  for (let i = 0; i < 100; i++) {
    if (host.exitCode !== null) throw Error('Isolated app did not start');
    try {
      await api('/api/bootstrap');
      break;
    } catch {}
    await delay(100);
  }
  await api('/api/settings', 'PUT', {
    image: {
      baseUrl: 'http://127.0.0.1:' + provider.address().port,
      apiKey: 'fixture',
      model: 'fixture-image',
    },
  });
  const project = await api('/api/projects', 'POST', { title: '生图配方验收' }),
    path = '/api/projects/' + project.id;
  browser = await chromium.launch({
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 920 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url() === origin + path + '/messages')
      messagePosts++;
  });
  await page.goto(origin + '/#/project/' + project.id + '/image');
  const field = (k) => page.locator('[data-img=' + k + ']'),
    button = (name) => page.getByRole('button', { name, exact: true });
  await button('参考图编辑').click();
  const refNames = ['茶杯.png', '布料.png'];
  await field('file').setInputFiles(
    refNames.map((name, i) => ({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(samples[i], 'base64'),
    })),
  );
  await button('移除参考图 布料.png').waitFor();
  await field('prompt').fill('杯子改成青色');
  await button('横幅 3:2').click();
  await page.locator('.im-extra summary').click();
  await field('count').selectOption('2');
  await field('fixed').fill('纸本水彩');
  await field('negative').fill('反光');
  const before = await api(path),
    originalIds = before.assets.map((a) => a.id);
  assert.equal(originalIds.length, 2);
  // Hold back the first project refresh with outputs, while real SSE completion continues.
  const projectRoute = (url) => url.origin + url.pathname === origin + path;
  const docGate = new Promise((resolve) => (releaseDoc = resolve));
  let hold = true;
  await page.route(projectRoute, async (route) => {
    const response = await route.fetch();
    if (
      hold &&
      (await response.json()).assets.some((a) => !originalIds.includes(a.id))
    )
      await docGate;
    await route.fulfill({ response });
  });
  await button('生成修改后的图片 · 2 张').click();
  await page.getByText('图片已生成，正在载入成品…', { exact: true }).waitFor();
  assert.equal(await field('submit').isDisabled(), true);
  hold = false;
  releaseDoc();
  await page.getByText('图片已保存到当前项目。', { exact: true }).waitFor();
  const done = await api(path),
    t = done.tasks[0],
    outputId = t.assetIds.at(-1);
  assert.equal(done.tasks.length, 1);
  assert.equal(t.state, 'done');
  assert.equal(done.assets.length, 4);
  assert.equal(await field('stage').getAttribute('data-show'), outputId);
  await button('对照原图').click();
  const original = page.getByRole('img', { name: '参考原图' }),
    result = page.getByRole('img', { name: '生成结果' });
  const decoded = (img) =>
    img.evaluate(async (el) => {
      await el.decode();
      return [el.naturalWidth, el.naturalHeight];
    });
  assert.deepEqual(await decoded(result), [3, 2]);
  assert.deepEqual(await decoded(original), [3, 2]);
  assert.equal(await original.getAttribute('src'), before.assets[0].url);
  assert.equal(
    await result.getAttribute('src'),
    done.assets.find((a) => a.id === outputId).url,
  );
  const originals = page.getByLabel('选择对照原图');
  assert.deepEqual(
    await originals.locator('option').allTextContents(),
    refNames,
  );
  await originals.selectOption({ label: '布料.png' });
  await decoded(original);
  assert.equal(await original.getAttribute('src'), before.assets[1].url);
  const slider = page.getByRole('slider', { name: '原图显示比例' });
  await slider.fill('27');
  assert.equal(
    await page
      .locator('.im-compare')
      .evaluate((el) => el.style.getPropertyValue('--split')),
    '27%',
  );
  const clip = await original.evaluate((el) => getComputedStyle(el).clipPath);
  assert.ok(clip.includes('73%') || clip.includes('27%'), clip);
  await button('返回成品').click();
  assert.equal(await field('stage').getAttribute('data-show'), outputId);
  await button('移除参考图 茶杯.png').click();
  await button('移除参考图 布料.png').click();
  await button('文生图').click();
  await button('竖幅 2:3').click();
  await field('prompt').fill('临时文字');
  await field('count').selectOption('4');
  await field('fixed').fill('别的风格');
  await field('negative').fill('');
  await button('用这次设置再做一张').click();
  assert.equal(await field('prompt').inputValue(), '杯子改成青色');
  assert.equal(await field('fixed').inputValue(), '纸本水彩');
  assert.equal(await field('negative').inputValue(), '反光');
  assert.equal(await field('count').inputValue(), '2');
  assert.equal(await button('横幅 3:2').getAttribute('aria-pressed'), 'true');
  assert.equal(await button('参考图编辑').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(
    await field('refs')
      .locator('img')
      .evaluateAll((els) => els.map((i) => i.alt)),
    refNames,
  );
  assert.equal(calls, 2);
  assert.equal(messagePosts, 1);
  assert.equal((await api(path)).tasks.length, 1);
  // Stop while the provider is generating image one. The UI should resume just image two.
  providerGate = new Promise((resolve) => (releaseProvider = resolve));
  await button('生成修改后的图片 · 2 张').click();
  for (let i = 0; i < 100 && calls < 3; i++) await delay(50);
  assert.equal(calls, 3);
  const interrupted = (await api(path)).tasks.find((x) => x.id !== t.id);
  assert.ok(interrupted);
  await api(path + '/tasks/' + interrupted.id + '/stop', 'POST', {});
  releaseProvider();
  providerGate = null;
  await button('继续剩余 1 张').waitFor();
  assert.match(
    await field('batch-info').innerText(),
    /本批已停止，已保存 1\/2 张/,
  );
  assert.equal(calls, 3);
  const firstSaved = (await api(path)).tasks.find(
    (x) => x.id === interrupted.id,
  ).assetIds[0];
  await button('继续剩余 1 张').click();
  await page.getByText('图片已保存到当前项目。', { exact: true }).waitFor();
  const resumed = await api(path);
  const finished = resumed.tasks.find((x) => x.id === interrupted.id);
  assert.equal(resumed.tasks.length, 2);
  assert.equal(finished.state, 'done');
  assert.equal(finished.assetIds.length, 2);
  assert.equal(finished.assetIds[0], firstSaved);
  assert.equal(calls, 4);
  assert.equal(messagePosts, 2);
  // Old Comfy outputs may have a prompt but no saved workflow. Only offer what can be restored.
  const legacy = structuredClone(resumed);
  const legacyId = finished.assetIds.at(-1);
  const legacyImage = legacy.assets.find((a) => a.id === legacyId);
  legacyImage.metadata.engine = 'comfy';
  legacy.tasks.find((item) => item.id === finished.id).imageRequest = {
    prompt: '历史工作流描述',
    hasWorkflow: false,
  };
  legacyImage.metadata.prompt = '历史工作流描述';
  await page.unroute(projectRoute);
  await page.route(projectRoute, (route) => route.fulfill({ json: legacy }));
  await page.reload();
  await field('thumbs')
    .locator('[data-imact="select"][data-id="' + legacyId + '"]')
    .click();
  assert.equal(await button('用原工作流再做一张').count(), 0);
  await button('将描述带到模型生图').click();
  assert.equal(await field('prompt').inputValue(), '历史工作流描述');
  assert.equal(messagePosts, 2);
  assert.equal(calls, 4);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: late output snapshot, two decodable originals and slider clipping, recipe reuse without submission, stopped batch resumes only missing image',
  );
} finally {
  releaseProvider?.();
  releaseDoc?.();
  await browser?.close();
  if (host.exitCode === null) {
    const ended = once(host, 'exit');
    host.kill();
    await ended;
  }
  provider.closeAllConnections();
  await new Promise((resolve) => provider.close(resolve));
  await rm(dir, { recursive: true, force: true });
}
