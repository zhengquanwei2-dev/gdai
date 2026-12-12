import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

test('源码只读、搜索跳行、选区引用、草稿对比；角色真实语音与单次庆祝', { timeout: 60000 }, async () => {
  const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/design-system.css"><link rel="stylesheet" href="/coding-desk.css"><link rel="stylesheet" href="/mascot.css"><link rel="stylesheet" href="/character-stage.css"><style>body{margin:0;background:#f5f6f2}#actor{height:190px;display:grid;place-items:center}#source{height:570px;width:100%;max-width:1100px;margin:auto}*{box-sizing:border-box}</style><div id="actor"></div><main id="source"></main><script type="module">
  import * as stage from '/character-stage.js';
  import * as mascot from '/mascot.js';
  import {sourceBrowserMarkup,mountSourceBrowser} from '/coding-source.js';
  window.stage=stage;window.mascot=mascot;
  document.querySelector('#actor').innerHTML=stage.persistentCharacterStage();
  window.originalFace=document.querySelector('moshu-mascot');
  const source=document.querySelector('#source');source.innerHTML=sourceBrowserMarkup(()=>'<svg class="icon"></svg>');
  const controller=new AbortController();window.dispose=()=>controller.abort();
  const content='export const first = "original";\\n'+Array.from({length:70},(_,i)=>'export const line'+i+' = '+i+';').join('\\n');
  const draft=content.replace('original','draft');
  const api=async path=>{
    if(path.endsWith('/source')||path.endsWith('/draft-source'))return {files:[{path:'main.js',text:true},{path:'new.js',text:true}]};
    if(path.endsWith('/main.js'))return {content:path.includes('draft-source')?draft:content};
    return {content:'export const fresh = true;'};
  };
  const browser=mountSourceBrowser(source,{api,signal:controller.signal,useFile:(path,reference)=>window.reference={path,...reference}});
  browser.updateProject({id:'fixture',preview:'main.js',sourceRevision:1,codeDraft:{entry:'main.js',updatedAt:1}});
  window.ready=true;
  </script>`;
  const server = createServer(async (req, res) => {
    if (req.url === '/') return res.end(html);
    try {
      if (!/^\/[\w/.-]+$/.test(req.url) || req.url.includes('..')) throw new Error('invalid');
      const content = await readFile(new URL('../../public' + req.url, import.meta.url));
      res.setHeader('Content-Type', req.url.endsWith('.css') ? 'text/css' : 'application/javascript');
      res.end(content);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true,executablePath:process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    const page = await browser.newPage({viewport:{width:1200,height:900},reducedMotion:'no-preference'});
    page.setDefaultTimeout(10000);
    const errors=[];page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.locator('.cm-editor').waitFor();
    const content = page.locator('.cm-content');
    assert.equal(await content.getAttribute('contenteditable'),'false');
    const original = await content.innerText();
    await content.locator('.cm-line').first().click();
    await page.keyboard.type('SHOULD_NOT_WRITE');
    assert.equal(await content.innerText(),original,'源码输入不会改写文件');
    await page.getByRole('button',{name:'在文件中查找',exact:true}).click();
    await page.getByRole('searchbox',{name:'查找文件内容'}).fill('line49');
    assert.equal(await page.locator('#desk-find-count').innerText(),'1 / 1');
    await page.getByRole('button',{name:'引用选中代码',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>window.reference),{path:'main.js',fromLine:51,toLine:51,text:'line49'});
    await page.getByRole('button',{name:'关闭文件查找',exact:true}).click();
    await page.getByRole('spinbutton',{name:'跳到行'}).fill('61');
    await page.getByRole('button',{name:'跳转到指定行'}).click();
    assert.equal(await page.locator('#desk-selection').innerText(),'第 61 行');
    await page.getByLabel('源码范围').selectOption('draft');
    await page.waitForFunction(()=>document.querySelector('.cm-content')?.textContent.includes('draft'));
    await page.getByLabel('对比正式版本').check();
    await page.getByText('绿色为新增 · 红色为删除',{exact:true}).waitFor();
    assert.ok(await page.locator('.cm-deletedChunk').count()>0,'差异中显示正式版本删除内容');
    await page.getByLabel('源码范围').selectOption('source');
    await page.waitForFunction(()=>document.querySelector('.cm-content')?.textContent.includes('original'));
    assert.equal(await page.getByLabel('对比正式版本').isDisabled(),true);
    await page.evaluate(()=>{
      window.stage.updateCharacterStage(document,{mode:'work',description:{scene:'coding',state:'working',label:'正在读代码'},task:{id:'task',state:'running',step:'code',message:'读取文件'},projectId:'fixture'});
    });
    const face=page.locator('moshu-mascot');
    assert.equal(await face.getAttribute('data-action'),'read');
    assert.equal(await face.evaluate(el=>el===window.originalFace),true,'切换布局保留同一角色');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('moshu-speech',{detail:{state:'buffering',projectId:'fixture',level:.8}})));
    assert.equal(await face.getAttribute('data-audio'),'silent');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('moshu-speech',{detail:{state:'playing',projectId:'fixture',level:.8}})));
    assert.equal(await face.getAttribute('data-audio'),'playing');
    assert.ok(Number(await face.evaluate(el=>el.style.getPropertyValue('--voice-open'))) > 1);
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('moshu-speech',{detail:{state:'paused',projectId:'fixture',level:0}})));
    assert.equal(await face.getAttribute('data-audio'),'silent');
    await page.evaluate(()=>window.stage.updateCharacterStage(document,{mode:'work',description:{scene:'success',state:'success',label:'任务已完成'},task:{id:'task',state:'done'},projectId:'fixture'}));
    assert.equal(await face.getAttribute('data-celebrate'),'true');
    await page.waitForFunction(()=>!document.querySelector('moshu-mascot').dataset.celebrate);
    await page.evaluate(()=>window.stage.updateCharacterStage(document,{mode:'work',description:{scene:'success',state:'success',label:'任务已完成'},task:{id:'task',state:'done'},projectId:'fixture'}));
    assert.equal(await face.getAttribute('data-celebrate'),null,'重复任务事件不会再次庆祝');
    await page.evaluate(()=>window.mascot.setMotion('reduced'));
    assert.equal(await face.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'手机无横向溢出');
      assert.equal(await page.getByRole('button',{name:'在文件中查找',exact:true}).isVisible(),true);
    }
    await page.evaluate(()=>window.dispose());
    assert.equal(await page.locator('.cm-editor').count(),0,'离开工作区销毁编辑器');
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
