// Explicit live browser acceptance. Reads the configured Comfy endpoint and proxy only.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { startEditorFixture } from './comfy-ui-fixture.mjs';
import { chromium } from '../../../.upstream/librechat/node_modules/playwright/index.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
async function port() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
const main = await port(),
  preview = await port(),
  base = 'http://127.0.0.1:' + main;
const dir = await mkdtemp(join(tmpdir(), 'moshu-mask-live-'));
const host = spawn(process.execPath, ['server/main.mjs'], {
  cwd: root,
  windowsHide: true,
  env: {
    ...process.env,
    PORT: String(main),
    MOSHU_PREVIEW_PORT: String(preview),
    MOSHU_DATA: dir,
  },
  stdio: ['ignore', 'ignore', 'pipe'],
});
const fixture = process.argv.includes('--fixture')
  ? await startEditorFixture()
  : null;
let stderr = '';
host.stderr.on('data', (b) => {
  stderr += b;
});
let browser;
async function api(path, body, method = 'POST') {
  const r = await fetch(
    base + path,
    body === undefined
      ? {}
      : {
          method,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || String(r.status));
  return data;
}
async function until(fn, max = 60000) {
  const end = Date.now() + max;
  while (Date.now() < end) {
    if (await fn()) return;
    await delay(220);
  }
  throw Error('等待验收超时');
}
try {
  await until(async () => {
    if (host.exitCode !== null) throw Error('启动失败 ' + stderr);
    return fetch(base + '/api/projects')
      .then((r) => r.ok)
      .catch(() => false);
  });
  const config = fixture
    ? { baseUrl: fixture.url, proxyUrl: '' }
    : (await (await fetch('http://127.0.0.1:4173/api/settings')).json()).comfy;
  await api('/api/settings', { comfy: config }, 'PUT');
  const cap = await api('/studio/comfy/bootstrap');
  assert.ok(cap.online, cap.error);
  assert.ok(cap.workflows.some((w) => w.id === 'moshu-inpaint'));
  const doc = await api('/api/projects', { title: '隔离的云端局部重绘验证' }),
    project = '/api/projects/' + doc.id;
  const original = new PNG({ width: 384, height: 384 });
  for (let y = 0; y < 384; y++)
    for (let x = 0; x < 384; x++) {
      const i = (y * 384 + x) * 4;
      original.data[i] = 110 + (x % 36);
      original.data[i + 1] = 90 + (y % 48);
      original.data[i + 2] = 80;
      original.data[i + 3] = 255;
    }
  const upload = await fetch(base + project + '/uploads', {
    method: 'POST',
    headers: {
      'content-type': 'image/png',
      'x-filename': 'studio-mask-test.png',
    },
    body: PNG.sync.write(original),
  });
  assert.ok(upload.ok);
  const asset = await upload.json();
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.MOSHU_BROWSER ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const page = await browser.newPage({
    viewport: { width: 1350, height: 900 },
  });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(
    base +
      '/#/project/' +
      doc.id +
      '/workflow?asset=' +
      asset.id +
      '&action=inpaint',
  );
  await page
    .locator('[data-wf-op=paint]')
    .waitFor({ timeout: 12000 })
    .catch(async (e) => {
      console.error(
        pageErrors,
        (await page.locator('body').innerText()).slice(-2000),
      );
      throw e;
    });
  assert.equal(
    await page.locator('[data-wf-select]').inputValue(),
    'flow:moshu-inpaint',
  );
  if (fixture) {
    await page.locator('[data-wf-op=advanced]').click();
    const nodes = page.locator('.wf-node');
    const count = await nodes.count();
    await page.locator('[data-wf-new-type]').fill('SaveImage');
    await page.locator('[data-wf-op=add]').click();
    await until(async () => (await nodes.count()) === count + 1);
    const port = page.locator('[data-wf-port=images]');
    await port.selectOption(JSON.stringify(['8', 0]));
    await page.locator('[data-wf-op=delete]').click();
    await until(async () => (await nodes.count()) === count);
    await page.locator('[data-wf-op=undo]').click();
    await until(async () => (await nodes.count()) === count + 1);
    assert.equal(
      await page.locator('[data-wf-port=images]').inputValue(),
      JSON.stringify(['8', 0]),
    );
    await page.locator('[data-wf-op=redo]').click();
    await until(async () => (await nodes.count()) === count);
    await page.locator('[data-wf-op=fit]').click();
    await page.locator('[data-wf-op=basic]').click();
  }
  await page.locator('[data-wf-op=paint]').click();
  const surface = page.locator('.wf-mask-dialog canvas');
  await page.waitForFunction(
    () => document.querySelector('.wf-mask-dialog canvas')?.width === 384,
  );
  const rect = await surface.boundingBox();
  await page.getByLabel('画笔大小').fill('20');
  async function paint() {
    await page.mouse.move(
      rect.x + rect.width * 0.35,
      rect.y + rect.height * 0.5,
    );
    await page.mouse.down();
    await page.mouse.move(
      rect.x + rect.width * 0.65,
      rect.y + rect.height * 0.5,
      { steps: 8 },
    );
    await page.mouse.up();
  }
  await paint();
  await page.getByRole('button', { name: '撤销笔画' }).click();
  assert.equal(
    await page.getByRole('button', { name: '使用选区' }).isDisabled(),
    true,
  );
  await paint();
  await page.getByRole('button', { name: '使用选区' }).click();
  await page.locator('.wf-mask-dialog').waitFor({ state: 'detached' });
  const mask = await (async () => {
    const d = await api(project);
    return d.assets.find((a) => a.name === '重绘选区.png');
  })();
  assert.ok(mask);
  const maskImage = PNG.sync.read(
    Buffer.from(await (await fetch(base + mask.url)).arrayBuffer()),
  );
  await page
    .locator('[data-wf-prompt]')
    .fill(
      'a vivid turquoise glass marble, fine highlights, photographic detail',
    );
  await page.getByText('生成参数', { exact: true }).click();
  await page.locator('[data-wf-basic][data-key=steps]').fill('4');
  await page.evaluate((path)=>{
    window.verifiedNodes=[];
    const stream=new EventSource(path+'/events');
    stream.onmessage=ev=>{try{const t=JSON.parse(ev.data).task; const id=t?.progress?.nodeId;if(id)window.verifiedNodes.push({task:t.id,node:id});}catch{}};
  },project);
  await page.locator('[data-wf-op=run]').click();
  let task;
  await until(async () => {
    const d = await api(project);
    task = d.tasks[0];
    return task && !['queued', 'running'].includes(task.state);
  }, 780000);
  assert.equal(task.state, 'done', task.message);
  const trace=await page.evaluate(()=>window.verifiedNodes);
  const nodes=[...new Set(trace.filter(row=>row.task===task.id).map(row=>row.node))];
  const d = await api(project),
    out = d.assets.find((a) => task.assetIds.includes(a.id));
  const png = PNG.sync.read(
    Buffer.from(await (await fetch(base + out.url)).arrayBuffer()),
  );
  assert.deepEqual([png.width, png.height], [384, 384]);
  let outside = 0,
    inside = 0,
    changed = 0;
  for (let i = 0; i < original.data.length; i += 4) {
    const same =
      original.data[i] === png.data[i] &&
      original.data[i + 1] === png.data[i + 1] &&
      original.data[i + 2] === png.data[i + 2];
    if (maskImage.data[i] === 0) {
      assert.ok(same, '选区外像素应与原图一致');
      outside++;
    } else if (maskImage.data[i] === 255) {
      inside++;
      if (!same) changed++;
    }
  }
  assert.ok(outside > 10000 && changed > 100 && inside >= changed);
  let blankWorkflow, restoredRecipe;
  if (fixture) {
    const originalRecipe=await api(project+'/tasks/'+task.id+'/workflow-recipe');
    const before = await page.locator('[data-wf-select]').inputValue();
    await page.locator('[data-wf-prompt]').fill('原画布的独立草稿');
    async function reopenFromImage() {
      await page.goto(base+'/#/project/'+doc.id+'/image');
      await page.locator('.im-thumbs [data-imact="select"][data-id="'+out.id+'"]').click();
      await page.getByRole('button',{name:'用原工作流再做一张'}).click();
      await until(async()=> (await page.locator('[data-wf-select] option:checked').textContent({timeout:6000})).includes('再创作'));
    }
    await reopenFromImage();
    const copy=await page.locator('[data-wf-select]').inputValue();
    assert.notEqual(copy,before);
    assert.equal(await page.locator('[data-wf-ref="8"]').inputValue(),asset.id);
    assert.equal(await page.locator('[data-wf-ref="12"]').inputValue(),mask.id);
    const dl=page.waitForEvent('download');
    await page.locator('[data-wf-op=export-api]').click();
    assert.deepEqual(JSON.parse(await readFile(await(await dl).path(),'utf8')),originalRecipe.workflow);
    await page.locator('[data-wf-prompt]').fill('再创作的独立草稿');
    await page.reload();
    await page.waitForFunction(v=>document.querySelector('[data-wf-select]')?.value===v,copy);
    assert.equal(await page.locator('[data-wf-prompt]').inputValue(),'再创作的独立草稿');
    assert.equal(await page.locator('[data-wf-select] option').filter({hasText:'再创作'}).count(),1);
    await page.locator('[data-wf-select]').selectOption(before);
    assert.equal(await page.locator('[data-wf-prompt]').inputValue(),'原画布的独立草稿');
    await page.route('**/tasks/'+task.id+'/workflow-recipe',async route=>{
      const response=await route.fetch();
      const recipe=await response.json();
      recipe.referenceNodes['12']='706f9437-ef48-474b-a99b-6e136a67d405';
      await route.fulfill({response, json:recipe});
    });
    await reopenFromImage();
    assert.notEqual(await page.locator('[data-wf-select]').inputValue(),copy);
    assert.equal(await page.locator('[data-wf-ref="12"] option:checked').innerText(),'缺少原素材，请重新选择或上传');
    assert.equal(await page.locator('[data-wf-op=run]').isDisabled(),true);
    await page.locator('[data-wf-ref="12"]').selectOption(mask.id);
    assert.equal(await page.locator('[data-wf-op=run]').isEnabled(),true);
    assert.equal((await api(project)).tasks.length,1);
    restoredRecipe={exactGraph:true, boundOriginalAndMask:true, independentDraft:true, deduplicatedOnRefresh:true, missingMaskRepair:true, noSubmission:true};
    fixture.disableTemplates();
    const caps=await api('/studio/comfy/bootstrap?refresh=1');
    assert.equal(caps.online,true);
    assert.equal(caps.workflows.length,3);
    assert.ok(caps.workflows.every(workflow=>workflow.requiresCheckpoint));
    const blank=await api('/api/projects', {title:'无模板的空白工作流验收'});
    const blankPath='/api/projects/'+blank.id;
    await page.goto(base+'/#/project/'+blank.id+'/workflow');
    await page.waitForFunction(()=>document.querySelector('[data-wf-select] option[value="flow:moshu-t2i"]'));
    assert.equal(await page.locator('[data-wf-select]').isDisabled(),false);
    assert.equal(await page.locator('[data-wf-op=run]').isDisabled(),true);
    await page.locator('[data-wf-op=new]').click();
    const fresh=await page.locator('[data-wf-select]').inputValue();
    assert.match(fresh,/^flow:/);
    assert.equal(await page.locator('[data-wf-op=run]').isDisabled(),true);
    const add=async (type,count)=>{
      await page.locator('[data-wf-new-type]').fill(type);
      await page.locator('[data-wf-op=add]').click();
      await until(async()=>(await page.locator('.wf-node').count())===count);
    };
    await add('LoadImage',1);
    await page.locator('[data-wf-upload="1"]').setInputFiles({name:'source.png',mimeType:'image/png',buffer:PNG.sync.write(original)});
    await until(async()=>!!(await page.locator('[data-wf-ref="1"]').inputValue()));
    await add('ImageScale',2);
    await page.locator('[data-wf-port=image]').selectOption(JSON.stringify(['1',0]));
    for (const [field,value] of [['width','24'],['height','16']]){
      const input=page.locator('[data-wf-input="'+field+'"]');
      await input.fill(value);
      await input.press('Tab');
    }
    await add('SaveImage',3);
    await page.locator('[data-wf-port=images]').selectOption(JSON.stringify(['2',0]));
    await page.reload();
    await page.waitForFunction(value=>document.querySelector('[data-wf-select]')?.value === value,fresh);
    assert.equal(await page.locator('.wf-node').count(),3);
    await page.locator('[data-wf-op=run]').click();
    let complete;
    await until(async()=>{
      complete=await api(blankPath);
      return complete.tasks[0] && !['queued','running'].includes(complete.tasks[0].state);
    });
    const scaleTask=complete.tasks[0];
    assert.equal(scaleTask.state,'done',scaleTask.message);
    const scaledAsset=complete.assets.find(a=>scaleTask.assetIds.includes(a.id));
    const scaled=PNG.sync.read(Buffer.from(await(await fetch(base+scaledAsset.url)).arrayBuffer()));
    assert.deepEqual([scaled.width,scaled.height],[24,16]);
    for(let y=0;y<16;y++) for(let x=0;x<24;x++) {
      const at=4*(y*24+x), from=4*(Math.floor(y*384/16)*384+Math.floor(x*384/24));
      assert.deepEqual(scaled.data.subarray(at,at+4),original.data.subarray(from,from+4));
    }
    blankWorkflow={templatesVisibleWithoutResources:true, restoredAfterRefresh: true, nodes:3, dimensions:[24,16], verifiedPixels:384};
  }
  assert.deepEqual(pageErrors, []);
  if(!fixture)assert.ok(nodes.length>0,'云端作业未包含可核对的节点进度');
  console.log(
    JSON.stringify(
      {
        passed: true,
        task: task.id,
        submitted: d.tasks.length,
        progressNodes:nodes,
        dimensions: [png.width, png.height],
        outsideUnchanged: outside,
        insideChanged: changed,
        inside,
        blankWorkflow,
        restoredRecipe,
      },
      null,
      2,
    ),
  );
} finally {
  fixture?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
  await rm(dir, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100,
  });
}
