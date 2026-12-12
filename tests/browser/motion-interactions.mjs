// From the project root, after building public/v2, run node tests/browser/motion-interactions.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const build = (await readFile(join(root, 'public/v2/index.html'), 'utf8'))
  .match(/src="(\/v2\/assets\/index-[^"]+\.js)"/)?.[1];
assert.ok(build, 'Missing built entry point in public/v2');
const host = '127.0.0.1';
const prefix = 'gdai-motion-edge-';
const issues = [];

async function ports() {
  const sockets = [createServer(), createServer()];
  try {
    for (const s of sockets) {
      await new Promise((ok, fail) => s.once('error', fail).listen(0, host, ok));
    }
    return sockets.map(s => String(s.address().port));
  } finally {
    await Promise.all(sockets.filter(s => s.listening).map(s => new Promise(done => s.close(done))));
  }
}

// Count actual running animations and CSS transitions, including Web Animations
// and view-transition pseudos. Ignore the 0.01 ms reduced-motion compatibility rules.
function observeMotion(pref) {
  if (window !== window.top) return;
  if (pref === 'app' && location.protocol === 'http:') localStorage.setItem('gdai:motion', 'reduced');
  let current;
  const sample = event => {
    if (!current) return;
    let active = 0;
    for (const animation of document.getAnimations()) {
      if (animation.playState !== 'running' && !animation.pending) continue;
      const effect = animation.effect;
      const target = effect?.target;
      const duration = effect?.getComputedTiming().activeDuration || 0;
      if (duration <= 1 || !(target instanceof Element)) continue;
      if (pref !== 'normal' && !Number.isFinite(duration)) current.loop = target.tagName + '.' + target.className;
      const inScope = current.scope === 'html' ? target === document.documentElement : target.closest(current.scope);
      if (!inScope || !Number.isFinite(duration)) continue;
      active++;
      current.seen.add(animation);
      current.longest = Math.max(current.longest, duration);
    }
    if (active || document.documentElement.classList.contains('ms-theme-iris')) current.still = 0;
    else if (!event) current.still++;
  };
  const frame = () => { sample(); requestAnimationFrame(frame); };
  document.addEventListener('animationstart', sample, true);
  document.addEventListener('transitionrun', sample, true);
  requestAnimationFrame(frame);
  window.startMeasure = scope => {
    current = { scope, seen: new Set(), still: 0, longest: 0, loop: '' };
  };
  window.readyToSettle = () => { current.still = 0; };
  window.hasSettled = () => current.still >= 4;
  window.finishMeasure = () => {
    const { seen, longest, loop } = current;
    current = undefined;
    return { count: seen.size, longestMs: Math.round(longest), loop };
  };
}

async function inspect(browser, origin, width, pref) {
  const mobile = width === 390;
  const reduced = pref !== 'normal';
  const id = width + '/' + pref;
  const ctx = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 }, hasTouch: mobile, isMobile: mobile,
    colorScheme: mobile ? 'dark' : 'light', reducedMotion: pref === 'os' ? 'reduce' : 'no-preference',
  });
  try {
    await ctx.addInitScript(observeMotion, pref);
    await ctx.route('**/api/public/showcase/{event,vitals}', route => route.fulfill({ json: { ok: true } }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(14000);
    p.on('pageerror', e => issues.push([id, 'pageerror', e.message]));
    p.on('response', r => {
      if (r.status() >= 400 && !r.url().includes('/api/auth/me')) issues.push([id, r.status(), r.url().split('?')[0]]);
    });
    const find = css => p.locator(css).first();
    const press = async el => mobile ? el.tap() : el.click();
    const button = name => p.getByRole('button', { name, exact: true });
    const jelly = find('.gd-home-jelly [role=button]');
    const jellyBox = find('.gd-home-jelly');
    const discover = find(mobile ? '.gdai-mobile-nav a[href="/discover"]' : '.gd-home-links a[href="/discover"]');
    const readyHome = async () => {
      await jelly.locator(reduced ? '.ms-orb-static' : 'orb-avatar').waitFor();
      await discover.waitFor();
      await find('.gd-create-btn').waitFor();
      await p.evaluate(async () => { await document.fonts.ready; });
    };
    const readyGallery = async () => {
      await find('#gd-work-coastal-diary').waitFor();
      await find('.gd-showcase-filters button[aria-pressed=true]').waitFor();
      await find('.gd-showcase-save:enabled').waitFor();
    };
    const measure = async (label, scope, action, ready, expectMotion = true) => {
      console.log(id, label, 'start');
      await p.evaluate(css => window.startMeasure(css), scope);
      await action();
      await ready();
      await p.evaluate(() => window.readyToSettle());
      await p.waitForFunction(() => window.hasSettled(), undefined, { timeout: 6000 });
      const result = await p.evaluate(() => window.finishMeasure());
      console.log(id, label, result);
      if (!reduced && expectMotion && !result.count) issues.push([id, label, 'no motion detected', scope]);
      if (reduced && result.count) issues.push([id, label, 'unexpected movement', result]);
      if (reduced && result.loop) issues.push([id, label, 'continuous motion', result.loop]);
      if (reduced) {
        const running = await p.evaluate(() => document.getAnimations()
          .filter(a => a.playState === 'running' && a.effect?.getComputedTiming().activeDuration > 1)
          .map(a => String(a.effect?.target?.className || a.effect?.target?.tagName)));
        if (running.length) issues.push([id, label, 'motion after settle', running]);
      }
      const overflow = await p.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth);
      assert(overflow <= 1, id + ' ' + label + ' horizontal overflow ' + overflow);
    };
    const hit = async (locator, label, anchor = '') => {
      const box = await locator.evaluate((el, anchor) => {
        const r = el.getBoundingClientRect();
        const a = anchor && document.querySelector(anchor)?.getBoundingClientRect();
        const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return {
          rect: [r.x, r.y, r.width, r.height].map(Math.round),
          visible: r.width > 0 && r.height > 0 && r.x >= -1 && r.y >= -1 && r.right <= innerWidth + 1 &&
            r.bottom <= innerHeight + 1 && getComputedStyle(el).opacity !== '0',
          aligned: !anchor || !!a && ['x','y','width','height'].every(k => Math.abs(r[k] - a[k]) < 1.1),
          coveredBy: el.contains(at) ? null : at?.outerHTML.slice(0, 120) || 'outside viewport',
          focused: el.contains(document.activeElement),
        };
      }, anchor);
      console.log(id, label, JSON.stringify(box));
      assert(box.visible && box.aligned && !box.coveredBy, id + ' ' + label + ' ' + JSON.stringify(box));
    };
    const modal = '.ms-dialog-content,.ms-dialog-overlay';
    const close = async (opener, quick = false) => {
      const x = button(quick ? '关闭试做' : '关闭弹窗');
      await x.scrollIntoViewIfNeeded();
      await hit(x, 'close control');
      await measure(quick ? 'close trial' : 'close panel', quick ? '.qc-dialog,.qc-overlay' : modal,
        () => press(x), async () => {
          await p.locator('[role=dialog],.ms-dialog-overlay,.qc-overlay').first().waitFor({ state: 'detached' });
          await p.waitForFunction(() => getComputedStyle(document.body).pointerEvents !== 'none');
          await readyHome();
        }, false);
      await hit(opener, 'restored opener');
    };

    const response = await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 35000 });
    assert.equal(response.status(), 200);
    assert.equal(await find('script[type=module]').getAttribute('src'), build);
    await measure('initial home', '.gd-home,.gdai-mobile-nav', readyHome,
      () => p.waitForFunction(() => document.querySelector('.gd-home')?.dataset.docked === 'false'), false);
    await hit(jellyBox, 'initial jelly', '.gd-jelly-slot');
    const dock = async active => {
      await measure(active ? 'dock' : 'return', '.gd-home-jelly',
        () => p.evaluate(down => window.scrollTo({ top: down ? 660 : 0, behavior: 'instant' }), active),
        () => p.waitForFunction(v => document.querySelector('.gd-home')?.dataset.docked === String(v), active));
      await hit(jellyBox, 'jelly position', active ? '.gd-wordmark > span' : '.gd-jelly-slot');
    };
    await dock(true);
    await measure('assistant', modal, () => press(jelly), () => find('.gd-assistant-checks').waitFor());
    await close(jelly);
    await dock(false);
    await measure('assistant at title', modal, () => press(jelly), () => find('.gd-assistant-actions').waitFor());
    await close(jelly);
    // Two fast keypresses must dismiss both layers, not be eaten by the
    // settings sheet while it is leaving. Check for focus after portal cleanup.
    await jelly.focus();
    await p.keyboard.press('Enter');
    await p.getByRole('button', { name: /设置小果冻的表情/ }).click();
    await p.getByRole('dialog', { name: '小果冻设置' }).waitFor();
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.locator('[role=dialog]').first().waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.activeElement?.closest('.gd-home-jelly'));
    const tools = button('创作工具');
    await measure('studio picker', modal, () => press(tools), () => find('.gd-launch-option').waitFor());
    await measure('studio selection', '.gd-launch-option', () => press(p.locator('.gd-launch-option').nth(1)),
      () => find('.gd-launch-option:nth-child(2)[aria-pressed=true]').waitFor());
    await close(tools);
    const theme = button('切换明暗主题');
    const old = await find('html').getAttribute('data-theme');
    const themeAnimation = await p.evaluate(() => !!document.startViewTransition);
    await measure('theme', 'html', () => press(theme),
      () => p.waitForFunction(before => document.documentElement.dataset.theme !== before, old), themeAnimation);
    await hit(theme, 'theme control');
    await p.getByRole('textbox', { name: '输入创作内容' }).fill('初夏海边散步，做一份旅行手记');
    const create = button('免费试做');
    await measure('trial', '.qc-dialog,.qc-overlay', () => press(create), async () => {
      await find('.qc-head [data-busy=false]').waitFor();
      await find('.qc-stage canvas').waitFor();
      await find('.qc-primary:enabled').waitFor();
    });
    const text = p.locator('.qc-modes').getByRole('button', { name: '文案', exact: true });
    await measure('trial mode', '.qc-stage', () => press(text), () => find('.qc-paper h3').waitFor());
    await close(create, true);

    const gallery = '.gd-showcase,.gdai-mobile-nav';
    await measure('discover', gallery, () => press(discover), readyGallery);
    const save = find('.gd-showcase-save');
    await hit(save, 'bookmark');
    await measure('favorite', '.gd-showcase-save', () => press(save),
      () => find('.gd-showcase-save[aria-pressed=true]').waitFor());
    const first = find('#gd-work-coastal-diary');
    await measure('open example', '.gd-showcase-detail', () => press(first), async () => {
      await find('.gd-showcase-editor').waitFor();
      await p.frameLocator('.gd-showcase-stage iframe').locator('main .poster').waitFor();
    });
    const back = find('.gd-showcase-detail-nav > a');
    await hit(back, 'back link');
    await measure('back to gallery', gallery, () => press(back), readyGallery);
    await hit(first, 'restored first card');
    const home = async () => {
      if (mobile) await press(find('.gdai-mobile-nav a[href="/"]'));
      else await p.goBack({ waitUntil: 'commit' });
    };
    // Return as soon as the next page's real controls mount, while transitions can still overlap.
    await measure('rapid home → discover → home', '.gd-home,.gd-showcase,.gdai-mobile-nav', async () => {
      await home();
      await discover.waitFor();
      await press(discover);
      await readyGallery();
      await home();
    }, readyHome);
    await p.waitForFunction(() => location.pathname === '/' && !document.querySelector('.gd-showcase,[role=dialog]'));
    await hit(jellyBox, 'final jelly', '.gd-jelly-slot');
    await hit(discover, 'final navigation');
    if (mobile) {
      const selected = find('.gdai-mobile-nav [aria-current=page]');
      assert.equal(await selected.getAttribute('href'), '/');
      await hit(selected, 'current mobile tab');
    }
    assert.equal(await p.locator('.gd-home-jelly').count(), 1);
    console.log(id, 'completed');
  } finally {
    await ctx.close();
  }
}

const [port, preview] = await ports();
const origin = 'http://' + host + ':' + port;
const dir = await mkdtemp(join(tmpdir(), prefix));
let child, browser, spawnError;
try {
  child = spawn(process.execPath, ['server/main.mjs'], {
    cwd: root, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, HOST: host, PORT: port, MOSHU_PREVIEW_PORT: preview, MOSHU_DATA: dir,
      MOSHU_TEST_NO_PATROL: '1', MOSHU_ADMIN_INIT_PASSWORD: randomBytes(24).toString('hex') + 'Z!3g' },
  });
  child.once('error', err => { spawnError = err; });
  let healthy = false;
  for (let i = 0; i < 140; i++) {
    if (spawnError) throw spawnError;
    if (child.exitCode != null) throw Error('Local server stopped with code ' + child.exitCode);
    healthy = await fetch(origin + '/api/health', { signal: AbortSignal.timeout(800) }).then(r => r.ok).catch(() => false);
    if (healthy) break;
    await wait(150);
  }
  assert(healthy, 'Local service startup timed out');
  console.log('Browser motion test', build, origin);
  browser = await chromium.launch({ channel: process.env.GDAI_BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined), headless: true });
  for (const [width, pref] of [[1366, 'normal'], [390, 'normal'], [1366, 'app'], [390, 'os']]) {
    try { await inspect(browser, origin, width, pref); }
    catch (e) { console.error(width, pref, e); issues.push([width, pref, e.message]); }
  }
  assert.deepEqual(issues, []);
  console.log('Browser motion checks passed');
} finally {
  try {
    await browser?.close();
  } finally {
    if (child?.pid && child.exitCode == null && child.signalCode == null) {
      const done = new Promise(ok => child.once('exit', ok));
      child.kill();
      await done;
    }
    if (dirname(resolve(dir)) === resolve(tmpdir()) && basename(dir).startsWith(prefix)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}
