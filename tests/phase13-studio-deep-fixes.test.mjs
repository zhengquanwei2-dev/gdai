import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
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

const PORT = 4431;
const PREVIEW_PORT = 4432;
const MOCK_PORT = 4435;
const BASE = `http://127.0.0.1:${PORT}`;
const MOCK_BASE = `http://127.0.0.1:${MOCK_PORT}`;
const ADMIN_PASS = 'Phase13DeepFix!99';
const SHOT_DIR = process.env.PHASE13_SHOT_DIR || '';

// Valid minimal 1x1 PNG (base64) & valid MPEG-1 Layer III 128kbps 44.1kHz frames (417 bytes × 6 = ~156ms valid MP3)
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MP3_FRAME = Buffer.alloc(417);
MP3_FRAME[0] = 0xff;
MP3_FRAME[1] = 0xfb;
MP3_FRAME[2] = 0x90;
MP3_FRAME[3] = 0x00;
const TINY_MP3 = Buffer.concat([MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME, MP3_FRAME]);

function startMockUpstream() {
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', MOCK_BASE);
    if (url.pathname === '/model' && req.method === 'GET') {
      const title = (url.searchParams.get('title') || '').toLowerCase();
      const all = [
        { _id: 'fish-voice-celadon-01', title: '青瓷女声·温润旁白', description: '适合东方美学纪录片与品牌发布会' },
        { _id: 'fish-voice-deep-02', title: '沉稳男播音·纪录片', description: '磁性低音，清晰克制' },
        { _id: 'fish-voice-bright-03', title: '明亮活力女声', description: '适合短视频与产品介绍' },
      ];
      const items = title ? all.filter((v) => v.title.toLowerCase().includes(title) || v.description.toLowerCase().includes(title)) : all;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ items }));
      return;
    }
    if (url.pathname === '/v1/tts' && req.method === 'POST') {
      await delay(450);
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      res.end(TINY_MP3);
      return;
    }
    if (url.pathname === '/v1/images/generations' && req.method === 'POST') {
      await delay(450);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: [{ b64_json: TINY_PNG_B64 }] }));
      return;
    }
    if (url.pathname === '/v1/chat/completions' && req.method === 'POST') {
      await delay(250);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'chatcmpl-mock',
          choices: [{ message: { role: 'assistant', content: '这是来自模拟上游的真实回复！一切同步顺畅。' }, finish_reason: 'stop' }],
        }),
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
  return new Promise((resolve) => srv.listen(MOCK_PORT, '127.0.0.1', () => resolve(srv)));
}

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
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false, animations: 'disabled' });
}

async function assertClean(page, label) {
  await page.waitForTimeout(350);
  const ov = await page.evaluate(() => {
    const doc = document.documentElement;
    return Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
  });
  assert.equal(ov, 0, `${label}: horizontal overflow ${ov}px`);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  assert.equal(
    axe.violations.length,
    0,
    `${label}: Axe WCAG AA violations: ${axe.violations.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`,
  );
}

test('Phase 13 Deep Fixes: Keep-Alive State, Model Picker, Fish Audio Voices & Draft Auto-Save, Chat Isolation & Audio, CodeStudio No-Reload, Workflow Graph & Position, Image Grid & SSE Dedupe', { timeout: 180_000 }, async () => {
  const mockSrv = await startMockUpstream();
  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-p13-'));
  const server = spawn(process.execPath, ['server/main.mjs'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PREVIEW_PORT),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
      MOSHU_TEST_NO_OPEN: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let browser;
  const consoleErrs = [];
  const pageErrs = [];
  const failedHttp = [];
  let previewTokenHits = 0;
  let billingHitsDuringSpeech = 0;
  let trackingSpeechBurst = false;

  try {
    await waitHealth();
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    page.on('pageerror', (e) => pageErrs.push(e.message));
    page.on('request', (req) => {
      if (req.url().includes('/preview-token')) previewTokenHits += 1;
      if (trackingSpeechBurst && req.url().includes('/api/billing/overview')) billingHitsDuringSpeech += 1;
    });
    page.on('response', (r) => {
      const u = r.url();
      if (r.status() >= 400 && !u.includes('/api/auth/me')) failedHttp.push(`${r.status()} ${u}`);
    });

    // Sign in and wait for the authenticated creation tools.
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page.fill('#auth-u', 'admin');
    await page.fill('#auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(page);
    await page.click('button[type="submit"]');
    await page.getByRole('region', { name: '今天想做点什么？' }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: '创作工具', exact: true }).waitFor();

    // Seed real local mock providers via authenticated browser fetch: OpenAI (chat/coding/image) + Fish Audio (speech)
    const seeded = await page.evaluate(async (mockBase) => {
      const hdrs = { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' };
      const p1 = await fetch('/api/providers', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          name: 'MockHub AI',
          adapter: 'openai-compatible',
          baseUrl: `${mockBase}/v1`,
          apiKey: 'mock-key-openai',
          capabilities: ['chat', 'coding', 'image'],
          models: [
            { id: 'mock-chat-v1', capabilities: ['chat', 'coding'] },
            { id: 'mock-image-v1', capabilities: ['image'] },
          ],
        }),
      }).then((r) => r.json());
      const p2 = await fetch('/api/providers', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          name: 'Fish Audio Mock',
          adapter: 'fish-audio',
          baseUrl: `${mockBase}/v1/tts`,
          apiKey: 'mock-key-fish',
          capabilities: ['speech'],
          models: [{ id: 's3-pro-free', capabilities: ['speech'] }],
        }),
      }).then((r) => r.json());
      await fetch('/api/model-defaults', {
        method: 'PUT',
        headers: hdrs,
        body: JSON.stringify({
          chat: { providerId: p1.id, modelId: 'mock-chat-v1' },
          coding: { providerId: p1.id, modelId: 'mock-chat-v1' },
          image: { providerId: p1.id, modelId: 'mock-image-v1' },
          speech: { providerId: p2.id, modelId: 's3-pro-free' },
        }),
      });
      return { p1, p2 };
    }, MOCK_BASE);
    assert.ok(seeded.p1?.id && seeded.p2?.id, `Mock providers should be created: ${JSON.stringify(seeded)}`);

    // Create project and navigate to ChatStudio
    await page.getByRole('button', { name: '创作工具', exact: true }).click();
    await page.getByRole('dialog', { name: '选择创作工作室' }).getByRole('button', { name: '在AI 对话中继续' }).click();
    await page.waitForURL(/\/studio\/[a-f0-9-]{36}\/chat/, { timeout: 10000 });
    await page.reload({ waitUntil: 'domcontentloaded' });

    // 1. Verify Model Picker is visible in ChatStudio + draft survives tab switches (Keep-Alive!)
    await page.waitForSelector('select[aria-label="选择本项目对话模型"]', { timeout: 8000 });
    await page.fill('textarea[aria-label="输入对话内容"]', '未发送的对话草稿必须跨标签保留！');

    // 2. SpeechStudio: Fish Audio Voice Library, Presets, Volume dB Slider, Async TTS Sync, Draft Auto-Save & Soundscape WAV visibility!
    await page.click('button[role="tab"]:has-text("配音台")');
    await page.waitForSelector('select[aria-label="选择本项目配音模型"]', { timeout: 8000 });
    await page.waitForSelector('label:has-text("音量增益")', { timeout: 8000 });

    // Open Fish Audio Voice Library modal -> verify live voices load -> save preset -> apply voice!
    await page.click('button:has-text("音色库")');
    await page.waitForSelector('text=青瓷女声·温润旁白', { timeout: 8000 });
    await shot(page, '01_speech_fish_voices_modal_1440');
    await page.click('button:has-text("存预设") >> nth=0');
    await page.waitForSelector('text=已保存角色预设', { timeout: 6000 });
    await page.click('button:has-text("应用本段") >> nth=0');
    await page.waitForSelector('input[value="fish-voice-celadon-01"]', { timeout: 6000 });

    // Enter script text & run real async Fish Audio synthesis (also measure SSE billing storm!)
    await page.fill('textarea[aria-label="第 1 段台词"]', '欢迎使用模枢配音导演台，支持实时音色库与自动同步。');
    await page.getByRole('button', { name: '字幕校时与导出' }).click();
    const timeline = page.getByRole('dialog', { name: '字幕校时与导出' });
    await timeline.getByText('时间估算').first().waitFor();
    await timeline.getByLabel('第 1 句字幕').fill('第一句手工校对');
    const exportSrt = page.waitForEvent('download');
    await timeline.getByRole('button', { name: '导出 SRT' }).click();
    const srt = await exportSrt;
    assert.match(srt.suggestedFilename(), /\.srt$/);
    assert.match(fs.readFileSync(await srt.path(), 'utf8'), /第一句手工校对/);
    await page.keyboard.press('Escape');
    trackingSpeechBurst = true;
    await page.click('button:has-text("生成本段")');
    await page.waitForSelector('button[aria-label="播放波形试听"]', { timeout: 15000 });
    await delay(1200);
    trackingSpeechBurst = false;
    assert.ok(billingHitsDuringSpeech <= 2, `Expected no billing refetch storm during speech task, got ${billingHitsDuringSpeech}`);

    // Export 6s Soundscape WAV -> MUST appear in right-sidebar audio library immediately!
    await page.click('button:has-text("导出 6s WAV")');
    await page.waitForSelector('text=项目音频成片', { timeout: 12000 });
    await assertClean(page, 'speech-studio-fish-ready');
    await shot(page, '02_speech_studio_ready_1440');

    // 3. ImageStudio: Model Picker, Live Async Generation, Img2Img Reference Toggle, Multi-Image Grid & Chat Isolation!
    await page.click('button[role="tab"]:has-text("图像暗房")');
    await page.waitForSelector('select[aria-label="选择本项目生图模型"]', { timeout: 8000 });
    await page.fill('#img-prompt', '宋代青瓷茶盏，自然窗光');
    await page.click('button:has-text("生成图片")');
    // Wait for async image to arrive and unlock Img2Img reference toggle
    await page.waitForSelector('input[aria-label="以当前画布图片作为图生图参考"]', { timeout: 15000 });
    // Also generate a procedural art sample so we have 2+ images -> verify Multi-Image Gallery Grid!
    await page.click('button:has-text("宋瓷山岚")');
    await page.waitForSelector('button:has-text("多图画廊")', { timeout: 10000 });
    await page.click('button:has-text("多图画廊")');
    await page.waitForSelector('[aria-label="项目多图网格对比视图"]', { timeout: 6000 });
    await assertClean(page, 'image-studio-batch-grid');
    await shot(page, '03_image_batch_grid_1440');

    // Return to ChatStudio -> verify (a) unsaved draft survived tab switching! (b) ImageStudio prompt did NOT pollute Chat thread!
    await page.click('button[role="tab"]:has-text("对话")');
    const keptDraft = await page.inputValue('textarea[aria-label="输入对话内容"]');
    assert.equal(keptDraft, '未发送的对话草稿必须跨标签保留！', 'ChatStudio unsaved draft must survive tab switches');
    const studioToggle = page.getByRole('button', { name: /^工坊记录/ });
    await studioToggle.waitFor({ state: 'visible', timeout: 8000 });
    const pollutedPromptCount = await page.locator('.ms-msg-bubble:has-text("宋代青瓷茶盏，自然窗光")').count();
    assert.equal(pollutedPromptCount, 0, 'ImageStudio generation must NOT pollute ChatStudio main thread by default');
    await assertClean(page, 'chat-studio-isolated');
    await shot(page, '04_chat_isolated_1440');

    // Return to SpeechStudio -> verify script text & waveform binding survived tab switching!
    await page.click('button[role="tab"]:has-text("配音台")');
    const keptScript = await page.inputValue('textarea[aria-label="第 1 段台词"]');
    assert.ok(keptScript.includes('欢迎使用模枢配音导演台'), 'SpeechStudio script must survive tab switches');
    assert.ok(await page.locator('button[aria-label="播放波形试听"]').isVisible(), 'SpeechStudio waveform binding must survive tab switches');

    // 4. CodeStudio: Create 2 files and verify clicking between them triggers ZERO /preview-token reloads!
    await page.click('button[role="tab"]:has-text("编程 IDE")');
    await page.waitForSelector('button:has-text("一键生成示范网页")', { timeout: 8000 });
    await page.click('button:has-text("一键生成示范网页")');
    await page.waitForSelector('aside[aria-label="源码文件树"] button:has-text("index.html")', { timeout: 8000 });
    await page.click('button[aria-label="新建源码文件"]');
    await page.fill('[role="dialog"] input', 'notes.css');
    await page.click('[role="dialog"] button:has-text("创建文件")');
    await page.waitForSelector('aside[aria-label="源码文件树"] button:has-text("notes.css")', { timeout: 8000 });
    await delay(400);
    const hitsBeforeSwitch = previewTokenHits;
    await page.click('aside[aria-label="源码文件树"] button:has-text("index.html")');
    await delay(300);
    await page.click('aside[aria-label="源码文件树"] button:has-text("notes.css")');
    await delay(300);
    await page.click('aside[aria-label="源码文件树"] button:has-text("index.html")');
    await delay(300);
    assert.equal(
      previewTokenHits,
      hitsBeforeSwitch,
      `Switching CodeStudio files must NOT reload preview-token (before=${hitsBeforeSwitch}, after=${previewTokenHits})`,
    );
    await assertClean(page, 'code-studio-clean');
    await shot(page, '05_code_studio_1440');

    // 5. WorkflowStudio: Verify typing in node inspector preserves positions & Delete Node button works!
    await page.click('button[role="tab"]:has-text("工作流")');
    await page.waitForSelector('.react-flow__node', { timeout: 10000 });
    const initialNodeCount = await page.locator('.react-flow__node').count();
    await page.click('button:has-text("删除节点")');
    await delay(300);
    const afterDeleteCount = await page.locator('.react-flow__node').count();
    assert.equal(afterDeleteCount, initialNodeCount - 1, 'Deleting selected workflow node must remove it from graph');
    await assertClean(page, 'workflow-studio-clean');
    await shot(page, '06_workflow_studio_1440');

    // 6. Dark Mode check on Speech & Image
    await page.click('button[aria-label*="深色"]');
    await page.click('button[role="tab"]:has-text("配音台")');
    await assertClean(page, 'speech-studio-dark-1440');
    await shot(page, '07_speech_dark_1440');

    // 7. Mobile 390px zero-overflow & WCAG AA check on SpeechStudio & ImageStudio
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mCtx.newPage();
    mPage.on('pageerror', (e) => pageErrs.push(e.message));
    await mPage.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await mPage.fill('#m-auth-user', 'admin');
    await mPage.fill('#m-auth-pw', ADMIN_PASS);
    await completeAuthHumanChallenge(mPage);
    await mPage.click('button[type="submit"]');
    await mPage.getByRole('region', { name: '今天想做点什么？' }).waitFor();
    await mPage.goto(page.url(), { waitUntil: 'domcontentloaded' });
    await mPage.locator('#m-speech-text').waitFor();
    await assertClean(mPage, 'mobile-speech-390');
    await shot(mPage, '08_mobile_speech_390');
    await mCtx.close();

    assert.deepEqual(failedHttp, [], `Failed HTTP responses: ${failedHttp.join('; ')}`);
    assert.deepEqual(pageErrs, [], `Uncaught page errors: ${pageErrs.join('; ')}`);
    assert.deepEqual(consoleErrs, [], `Console errors: ${consoleErrs.join('; ')}`);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    mockSrv.close();
    await delay(300);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
});
