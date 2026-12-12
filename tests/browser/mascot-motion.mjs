import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

test(
  '七个表情、真实动效优先级、低动态、离屏暂停、重复消息去重与帧时间',
  { timeout: 85000 },
  async () => {
    const html =
      '<!doctype html><meta charset="utf-8"><link href="/studio.css" rel="stylesheet"><link href="/mascot.css" rel="stylesheet"><style>body{display:block;height:300vh;background:#f3f4eb}main{display:flex;gap:8px;align-items:center}</style><main></main><script type="module">import * as mascot from "/mascot.js";window.mascot=mascot;document.querySelector("main").innerHTML=mascot.renderMascot(180)+mascot.renderMascot(44);</script>';
    const server = createServer(async (req, res) => {
      if (req.url === '/') return res.end(html);
      if (!['/mascot.js', '/mascot.css', '/studio.css'].includes(req.url)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader(
        'Content-Type',
        req.url.endsWith('css') ? 'text/css' : 'application/javascript',
      );
      res.end(
        await readFile(new URL('../../public' + req.url, import.meta.url)),
      );
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    let browser;
    try {
      browser = await chromium.launch({
        headless: true,
        executablePath:
          process.env.MOSHU_BROWSER ||
          'C:/Program Files/Google/Chrome/Application/chrome.exe',
      });
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: 'no-preference',
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('http://127.0.0.1:' + server.address().port);
      const large = page.locator('moshu-mascot').first();
      const set = (state, taskId = 'task-a') =>
        page.evaluate(
          ([state, id]) =>
            window.mascot.updateMascot(document, {
              projectId: 'project',
              task: { id },
              state,
            }),
          [state, taskId],
        );
      await page.waitForFunction(
        () =>
          document.querySelector('moshu-mascot')?.dataset.paused === 'false',
      );
      const faces = await page
        .locator('moshu-mascot')
        .evaluateAll((els) => els.map((e) => e.dataset.scale));
      assert.deepEqual(faces, ['large', 'small']);
      for (const [state, label] of Object.entries({
        idle: '待命',
        typing: '正在输入',
        waiting: '等候响应',
        working: '正在执行',
        review: '待核对',
        success: '已完成',
        failure: '未完成',
      })) {
        await set(state);
        assert.equal(await large.getAttribute('data-state'), state);
        assert.equal(await large.getAttribute('aria-label'), '小枢，' + label);
      }

      // Granular scenes have their own readable prop and accessible caption.
      const props = {
        queued: '.ms-prop-queue',
        thinking: '.ms-prop-thought',
        speaking: '.ms-prop-chat',
        tool: '.ms-prop-tool',
        coding: '.ms-prop-code',
        painting: '.ms-prop-paint',
        wiring: '.ms-prop-wire',
        success: '.ms-prop-win',
        review: '.ms-prop-review',
        failure: '.ms-prop-oops',
        stopped: '.ms-prop-stop',
      };
      for (const [scene, prop] of Object.entries(props)) {
        const caption = '测试动作：' + scene;
        await page.evaluate(
          ([scene, caption]) =>
            window.mascot.updateMascot(document, {
              projectId: 'project',
              scene,
              label: caption,
              state: ['queued', 'thinking'].includes(scene)
                ? 'waiting'
                : ['success', 'review', 'failure'].includes(scene)
                  ? scene
                  : scene === 'stopped'
                    ? 'idle'
                    : 'working',
            }),
          [scene, caption],
        );
        assert.equal(await large.getAttribute('data-scene'), scene);
        assert.equal(await large.getAttribute('aria-label'), '小枢，' + caption);
        assert.notEqual(
          await large.locator(prop).evaluate((el) => getComputedStyle(el).display),
          'none',
          scene + ' 场景缺少可见动作标志',
        );
      }

      await set('working');
      await set('success');
      await large.evaluate((el) => {
        window.lastAcknowledgement = el.spring;
        return el.spring.finished;
      });
      await set('success');
      assert.ok(
        await large.evaluate(
          (el) =>
            el.spring === window.lastAcknowledgement &&
            el.spring.playState === 'finished',
        ),
      );
      await page.evaluate(() => {
        document.querySelector('main').innerHTML =
          window.mascot.renderMascot(180);
      });
      await set('success');
      assert.equal(await large.evaluate((el) => Boolean(el.spring)), false);
      await set('idle');
      await page.waitForFunction(
        () =>
          document.querySelector('moshu-mascot')?.dataset.paused === 'false',
      );
      await page.evaluate(() => {
        document.querySelector('main').style.marginTop = '200vh';
      });
      await page.waitForFunction(
        () => document.querySelector('moshu-mascot').dataset.paused === 'true',
      );
      assert.equal(
        await large
          .locator('.ms-eyes-wrap')
          .evaluate((el) => getComputedStyle(el).animationPlayState),
        'paused',
      );
      await page.evaluate(
        () => (document.querySelector('main').style.marginTop = '0'),
      );
      await page.waitForFunction(
        () => document.querySelector('moshu-mascot').dataset.paused === 'false',
      );
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', {
          value: true,
          configurable: true,
        });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      assert.equal(await large.getAttribute('data-paused'), 'true');
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(
        () => document.documentElement.dataset.motion === 'reduced',
      );
      await set('working');
      assert.equal(
        await large.evaluate(
          (el) =>
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.playState === 'running').length,
        ),
        0,
      );
      await page.evaluate(() => window.mascot.setMotion('full'));
      assert.equal(
        await large
          .locator('.ms-arm-right')
          .evaluate((el) => getComputedStyle(el).animationDuration),
        '1.45s',
      );
      await page.reload();
      await page.waitForFunction(
        () =>
          document.querySelector('moshu-mascot')?.dataset.paused === 'false',
      );
      assert.equal(
        await page.evaluate(() => window.mascot.getMotion()),
        'full',
      );

      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await set('working');
      const results = await page.evaluate(async () => {
        const deltas = [];
        let prev = await new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 120; i++) {
          const t = await new Promise((r) => requestAnimationFrame(r));
          deltas.push(t - prev);
          prev = t;
        }
        const sort = deltas.toSorted((a, b) => a - b);
        return {
          medianMs: +sort[60].toFixed(2),
          p95Ms: +sort[114].toFixed(2),
          frameGapsOver50ms: deltas.filter((x) => x > 50).length,
        };
      });
      console.log('390×844，Chromium 4× CPU 模拟，工作态 120 帧', results);
      assert.ok(results.p95Ms < 50, '持续工作态的 P95 帧间隔超过 50ms');
      await page.evaluate(() => window.mascot.setMotion('reduced'));
      assert.equal(
        await large.evaluate(
          (el) => el.getAnimations({ subtree: true }).length,
        ),
        0,
      );
      const decodeVerified = await page.evaluate(async () => {
        window.reveals = 0;
        const img = new Image();
        img.dataset.reveal = 'decoded';
        let decoded = false;
        img.decode = async () => {
          await new Promise((r) => setTimeout(r, 30));
          decoded = true;
        };
        img.animate = () => {
          if (!decoded) throw Error('before decode');
          window.reveals++;
        };
        window.mascot.setMotion('full');
        document.body.append(img);
        img.src =
          'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>';
        await new Promise((r) => setTimeout(r, 200));
        img.dispatchEvent(new Event('load'));
        return window.reveals;
      });
      assert.equal(decodeVerified, 1);
      assert.deepEqual(errors, []);
    } finally {
      await browser?.close();
      await new Promise((resolve) => server.close(resolve));
    }
  },
);
