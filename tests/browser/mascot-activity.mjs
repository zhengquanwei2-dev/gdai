import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = new URL('../../public/', import.meta.url);
const files = new Set(['workflow-assistant.js', 'workflow-data.js', 'workflow-bindings.js']);
const server = createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://local').pathname.slice(1));
  if (!name) {
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end('<!doctype html><meta charset=utf-8>');
    return;
  }
  if (!files.has(name)) { res.writeHead(404).end(); return; }
  res.setHeader('content-type', 'text/javascript; charset=utf-8');
  res.end(await readFile(new URL(name, root)));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
try {
  browser = await chromium.launch({
    headless:true,
    executablePath:process.env.MOSHU_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.setContent('<main><section data-wf-assistant><div data-agent-form><textarea data-agent-request></textarea><button data-agent-toggle></button><button data-agent-start></button><button data-agent-cancel></button><input data-agent-existing type=checkbox></div><p data-agent-progress></p><div data-agent-preview><div class=wf-agent-board></div><div data-agent-check></div><div data-agent-review><button data-agent-save></button><button data-agent-discard></button></div></div></section></main>');
  await page.evaluate(async () => {
    const events = [
      {type:'phase',message:'正在读取当前 ComfyUI 的节点和模型清单…'},
      {type:'phase',message:'模型正在排布画布，请保持等待'},
      {type:'header',name:'安全测试画布'},
      {type:'node',id:'1',node:{class_type:'LoadImage',inputs:{image:'x'}},binding:null},
      {type:'node',id:'2',node:{class_type:'SaveImage',inputs:{images:['1',0]}},binding:null},
      {type:'finish',summary:'已完成',requirements:[],issues:[],notes:[]},
    ];
    window.fetch = async () => new Response(new ReadableStream({
      async start(controller) {
        for(let i=0;i<events.length;i++){
          controller.enqueue(new TextEncoder().encode(JSON.stringify(events[i])+'\n'));
          await new Promise(resolve=>setTimeout(resolve,20));
        }
        controller.close();
      }
    }),{status:200});
    window.activity = [];
    window.signal = value => window.activity.push(value);
    const {mountWorkflowAssistant} = await import('/workflow-assistant.js');
    window.destroy = mountWorkflowAssistant(document.querySelector('main'), {
      base:'/api/projects/fixture',
      getGraph:()=>({}),
      save:()=>{},
      graphView:(nodes,edges)=>'<p>'+nodes.length+' nodes</p>',
      esc:s=>String(s),
      icon:()=>'<svg></svg>',
      onMascotActivity:window.signal,
    });
    document.querySelector('[data-agent-request]').value='private user prompt is never surfaced by Mascot';
    document.querySelector('[data-agent-start]').click();
  });
  await page.waitForFunction(()=>window.activity.some(x=>x?.phase==='nodes'&&x.count===1));
  const early = await page.evaluate(()=>window.activity.slice());
  assert.ok(early.some(x=>x?.phase==='resources'));
  assert.ok(early.some(x=>x?.phase==='planning'));
  assert.ok(early.some(x=>x?.phase==='nodes'&&x.count===1));
  assert.ok(!JSON.stringify(early).includes('private user prompt'));
  await page.waitForFunction(()=>window.activity.some(x=>x?.phase==='checked'));
  const finished = await page.evaluate(()=>window.activity.slice());
  assert.ok(finished.some(x=>x?.phase==='nodes'&&x.count===2));
  assert.equal(finished.at(-1).phase,'checked');
  await page.evaluate(()=>window.destroy());
  assert.equal((await page.evaluate(()=>window.activity.at(-1))),null);
  assert.deepEqual(errors,[]);
  console.log('PASS · 工作流助手通过实时资源、设计阶段和每次画布节点向角色发送安全状态；完成与离开画布及时清除');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}

