import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise((resolve) => server.close(resolve));
  return port;
}
const definitions = {
  CheckpointLoaderSimple: {
    input: { required: { ckpt_name: [['fixture.safetensors']] } },
    output: ['MODEL', 'CLIP', 'VAE'],
  },
  CLIPTextEncode: {
    input: { required: { text: ['STRING', { multiline: true }], clip: ['CLIP'] } },
    output: ['CONDITIONING'],
  },
  EmptyLatentImage: {
    input: { required: {
      width: ['INT', { min: 16, max: 8192 }],
      height: ['INT', { min: 16, max: 8192 }],
      batch_size: ['INT', { min: 1, max: 64 }],
    } },
    output: ['LATENT'],
  },
  KSampler: {
    input: { required: {
      model: ['MODEL'],
      seed: ['INT', { min: 0, control_after_generate: true }],
      steps: ['INT', { min: 1, max: 10000 }],
      cfg: ['FLOAT', { min: 0, max: 100 }],
      sampler_name: [['euler', 'dpmpp_2m']],
      scheduler: [['normal', 'karras']],
      positive: ['CONDITIONING'],
      negative: ['CONDITIONING'],
      latent_image: ['LATENT'],
      denoise: ['FLOAT', { min: 0, max: 1 }],
    } },
    output: ['LATENT'],
  },
  VAEDecode: {
    input: { required: { samples: ['LATENT'], vae: ['VAE'] } },
    output: ['IMAGE'],
  },
  PreviewImage: {
    input: { required: { images: ['IMAGE'] } },
    output: [],
    output_node: true,
  },
};
const input = (name, type, link) => ({ name, type, link });
const output = (name, type, links) => ({ name, type, links });
const workflow = {
  last_node_id: 7,
  last_link_id: 9,
  version: 0.4,
  nodes: [
    { id: 1, type: 'CheckpointLoaderSimple', pos: [20, 40], size: [300, 100], mode: 0,
      inputs: [], outputs: [output('MODEL', 'MODEL', [3]), output('CLIP', 'CLIP', [1, 2]), output('VAE', 'VAE', [8])],
      widgets_values: ['fixture.safetensors'] },
    { id: 2, type: 'CLIPTextEncode', title: '正向提示词', pos: [360, 30], size: [300, 140], mode: 0,
      inputs: [input('clip', 'CLIP', 1)], outputs: [output('CONDITIONING', 'CONDITIONING', [4])],
      widgets_values: ['a watercolor garden'] },
    { id: 3, type: 'CLIPTextEncode', title: '反向提示词', pos: [360, 230], size: [300, 140], mode: 0,
      inputs: [input('clip', 'CLIP', 2)], outputs: [output('CONDITIONING', 'CONDITIONING', [5])],
      widgets_values: ['blurry'] },
    { id: 4, type: 'EmptyLatentImage', pos: [360, 420], size: [300, 140], mode: 0,
      inputs: [], outputs: [output('LATENT', 'LATENT', [6])], widgets_values: [512, 512, 1] },
    { id: 5, type: 'KSampler', pos: [710, 40], size: [300, 300], mode: 0,
      inputs: [input('model', 'MODEL', 3), input('positive', 'CONDITIONING', 4), input('negative', 'CONDITIONING', 5), input('latent_image', 'LATENT', 6)],
      outputs: [output('LATENT', 'LATENT', [7])], widgets_values: [123456, 'fixed', 20, 7, 'euler', 'normal', 1] },
    { id: 6, type: 'VAEDecode', pos: [1060, 40], size: [240, 100], mode: 0,
      inputs: [input('samples', 'LATENT', 7), input('vae', 'VAE', 8)],
      outputs: [output('IMAGE', 'IMAGE', [9])], widgets_values: [] },
    { id: 7, type: 'PreviewImage', pos: [1350, 40], size: [300, 300], mode: 0,
      inputs: [input('images', 'IMAGE', 9)], outputs: [], widgets_values: [] },
  ],
  links: [
    [1, 1, 1, 2, 0, 'CLIP'], [2, 1, 1, 3, 0, 'CLIP'],
    [3, 1, 0, 5, 0, 'MODEL'], [4, 2, 0, 5, 1, 'CONDITIONING'],
    [5, 3, 0, 5, 2, 'CONDITIONING'], [6, 4, 0, 5, 3, 'LATENT'],
    [7, 5, 0, 6, 0, 'LATENT'], [8, 1, 2, 6, 1, 'VAE'],
    [9, 6, 0, 7, 0, 'IMAGE'],
  ],
  groups: [],
  extra: {},
};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
const prompts = [];
const retrievedTypes = [];
let catalogRequests = 0;
const gpu = createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/object_info') {
    catalogRequests++;
    return res.end(JSON.stringify(definitions));
  }
  if (req.url.startsWith('/object_info/')) {
    const type = decodeURIComponent(req.url.slice('/object_info/'.length));
    return res.end(JSON.stringify({ [type]: definitions[type] }));
  }
  if (req.url === '/prompt') {
    const { prompt } = await new Response(req, { duplex: 'half' }).json();
    const sampler = prompt['5']?.inputs;
    if (prompt['1']?.inputs.ckpt_name !== 'fixture.safetensors' ||
      sampler?.seed !== 123456 || sampler?.steps !== 20 || sampler?.cfg !== 7 ||
      sampler?.sampler_name !== 'euler' || sampler?.scheduler !== 'normal' ||
      sampler?.denoise !== 1 || sampler?.latent_image?.[0] !== '4' ||
      prompt['7']?.class_type !== 'PreviewImage') {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: 'fixture detected an incorrect conversion' }));
    }
    prompts.push(prompt);
    return res.end(JSON.stringify({ prompt_id: 'import-' + prompts.length }));
  }
  if (req.url.startsWith('/history/')) {
    const id = req.url.slice('/history/'.length);
    return res.end(JSON.stringify({ [id]: {
      status: { completed: true, status_str: 'success' },
      outputs: { 7: { images: [{ filename: 'preview.png', subfolder: '', type: 'temp' }] } },
    } }));
  }
  if (req.url.startsWith('/view?')) {
    retrievedTypes.push(new URL(req.url, 'http://localhost').searchParams.get('type'));
    res.setHeader('content-type', 'image/png');
    return res.end(png);
  }
  res.writeHead(404);
  res.end('{}');
});
const data = await mkdtemp(join(tmpdir(), 'moshu-workflow-import-'));
const gpuPort = await listen(gpu);
const port = await freePort();
const previewPort = await freePort();
const origin = 'http://127.0.0.1:' + port;
const app = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root, windowsHide: true, stdio: 'ignore',
  env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(previewPort) },
});
async function api(path, method = 'GET', value) {
  const response = await fetch(origin + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: value === undefined ? undefined : JSON.stringify(value),
  });
  const result = await response.json();
  assert.ok(response.ok, result.error);
  return result;
}
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (app.exitCode !== null) throw Error('Isolated app exited');
    if (await fetch(origin + '/api/bootstrap').then((r) => r.ok).catch(() => false)) break;
    await delay(100);
  }
  await api('/api/settings', 'PUT', { comfy: { baseUrl: 'http://127.0.0.1:' + gpuPort, proxyUrl: '' } });
  const project = await api('/api/projects', 'POST', { title: '普通 JSON 工作流验收' });
  browser = await chromium.launch({ headless: true, executablePath: process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/#/project/' + project.id + '/workflow');
  await page.getByText('ComfyUI 已连接', { exact: false }).first().waitFor();
  const run = page.locator('[data-wf-op="run"]');
  const upload = async (name, content) => {
    await page.locator('[data-wf-file]').setInputFiles({
      name, mimeType: 'application/json',
      buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)),
    });
  };
  const waitReady = () => page.waitForFunction(() => !document.querySelector('[data-wf-op="run"]')?.disabled);
  const exportApi = async () => {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: '导出 API JSON', exact: true }).click();
    const download = await pending;
    return JSON.parse(await readFile(await download.path(), 'utf8'));
  };
  const waitDelivered = async (count) => {
    for (let i = 0; i < 120; i++) {
      const current = await api('/api/projects/' + project.id);
      const failed = current.tasks.find((task) => task.state === 'failed');
      assert.ok(!failed, failed?.message);
      if (current.tasks.filter((task) => task.state === 'done').length >= count && current.assets.length >= count) return current;
      await delay(100);
    }
    throw Error('Imported workflow did not deliver an archived image');
  };

  await upload('普通工作流.json', workflow);
  await page.waitForFunction(() => document.querySelectorAll('[data-wf-board] .wf-node').length === 7);
  await waitReady();
  const selected = await page.locator('[data-wf-select]').inputValue();
  const exported = await exportApi();
  assert.deepEqual(exported['5'].inputs, {
    seed: 123456, steps: 20, cfg: 7, sampler_name: 'euler', scheduler: 'normal', denoise: 1,
    model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['4', 0],
  });
  assert.equal(exported['7'].class_type, 'PreviewImage');
  const beforeRunCheck = catalogRequests;
  await run.click();
  const delivered = await waitDelivered(1);
  assert.equal(prompts.length, 1);
  assert.ok(catalogRequests > beforeRunCheck, '运行前重新读取当前节点与模型资源');
  assert.deepEqual(retrievedTypes, ['temp']);
  assert.equal(delivered.assets[0].mime, 'image/png');
  await page.locator('[data-wf-results] img').first().waitFor();
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('[data-wf-board] .wf-node').length === 7);
  assert.equal(await page.locator('[data-wf-select]').inputValue(), selected);
  assert.deepEqual(await exportApi(), exported, '刷新后转换结果完整保留');

  const missingModel = structuredClone(workflow);
  missingModel.nodes[0].widgets_values[0] = 'not-installed.safetensors';
  await upload('缺少模型.json', missingModel);
  await page.getByText(/not-installed\.safetensors/).first().waitFor();
  assert.equal(await run.isDisabled(), true);
  assert.equal(prompts.length, 1);
  await page.locator('[data-wf-board] [data-wf-node="1"]').click();
  const model = page.locator('[data-wf-node-panel] [data-wf-input="ckpt_name"]');
  await model.selectOption('fixture.safetensors');
  await model.blur();
  await page.getByRole('button', { name: '重新核对资源', exact: true }).click();
  await waitReady();
  await run.click();
  await waitDelivered(2);
  assert.equal(prompts.length, 2);

  const previous = await page.locator('[data-wf-select]').inputValue();
  const previousGraph = await exportApi();
  await upload('损坏.json', '{broken json');
  await page.locator('#toast').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-wf-select]').inputValue(), previous);
  assert.deepEqual(await exportApi(), previousGraph);
  const unsupported = structuredClone(workflow);
  unsupported.nodes[0].type = 'MissingCheckpointNode';
  await upload('缺少节点.json', unsupported);
  await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('MissingCheckpointNode'));
  assert.equal(await page.locator('[data-wf-select]').inputValue(), previous);
  assert.deepEqual(await exportApi(), previousGraph);
  assert.equal(prompts.length, 2);
  assert.deepEqual(errors, []);
  console.log('PASS · 普通 ComfyUI JSON 上传、画布和连线、种子参数映射、PreviewImage 临时图归档、缺模型阻止运行和修复重检、错误导入保护、API 导出及刷新保留');
} finally {
  await browser?.close();
  if (app.exitCode === null) {
    const exited = once(app, 'exit');
    app.kill();
    await exited;
  }
  gpu.closeAllConnections();
  await new Promise((resolve) => gpu.close(resolve));
  await rm(data, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
