import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../../.upstream/librechat/node_modules/playwright/index.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const data = await mkdtemp(join(tmpdir(), 'moshu-site-upgrade-'));
const captures = process.env.MOSHU_CAPTURE_DIR || join(root, '检查报告/2026-12-03/全站整合');
const listen = async server => {server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port;};
const freePort = async () => {const server=createServer();const port=await listen(server);await new Promise(resolve=>server.close(resolve));return port;};
const pending=[];
const pendingSpeech=[];
const provider = createServer(async (req,res) => {
  for await (const chunk of req) {} // Fixture content is never logged.
  if(req.url.endsWith('/audio/speech')){pendingSpeech.push(res);return;}
  if(req.method==='GET'){res.setHeader('content-type','application/json');res.end(JSON.stringify({data:[{id:'site-fixture'}]}));return;}
  res.writeHead(200,{'content-type':'text/event-stream'});res.flushHeaders();pending.push(res);
});
const modelPort=await listen(provider), port=await freePort();
let preview=await freePort();while(preview===port)preview=await freePort();
const origin='http://127.0.0.1:'+port;
const service=spawn(process.execPath,['server/main.mjs'],{cwd:root,windowsHide:true,stdio:'ignore',env:{...process.env,MOSHU_DATA:data,PORT:String(port),MOSHU_PREVIEW_PORT:String(preview)}});
const exited=once(service,'exit');
const wait=async(check,label,timeout=15000)=>{const until=Date.now()+timeout;while(Date.now()<until){if(await check())return;await delay(50);}assert.fail(label);};
const api=async(path,method='GET',body)=>{const response=await fetch(origin+path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(response.ok,path+' '+response.status);return response.json();};
const token=(response,text)=>response.write('data: '+JSON.stringify({model:'site-fixture',choices:[{index:0,delta:{content:text}}]})+'\n\n');
const finish=response=>response.end('data: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');
let browser,page;
const findings=[];
const check=(condition,label,detail='')=>{if(!condition)findings.push(label+(detail?'：'+detail:''));};
try{
  await wait(()=>fetch(origin+'/api/bootstrap').then(r=>r.ok).catch(()=>false),'测试服务未启动');
  await api('/api/settings','PUT',{chat:{baseUrl:'http://127.0.0.1:'+modelPort,model:'site-fixture'}});
  await mkdir(captures,{recursive:true});
  browser=await chromium.launch({headless:true,executablePath:process.env.MOSHU_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  await page.locator('.home #prompt').waitFor();
  await page.evaluate(()=>{
    window.fixtureNodes={composer:document.querySelector('#composer'),prompt:document.querySelector('#prompt'),character:document.querySelector('[data-character-stage]'),face:document.querySelector('[data-character-stage] moshu-mascot')};
  });
  await page.screenshot({path:join(captures,'首页-1440.png')});
  await page.getByLabel('选择任务模式').selectOption('chat');
  await page.route('**/api/projects',async route=>{if(route.request().method()==='POST')await delay(650);await route.continue();});
  await page.getByRole('textbox',{name:'消息',exact:true}).fill('请分段介绍这个测试工作台');
  await page.getByRole('button',{name:'发送消息',exact:true}).click();
  await page.locator('.home.is-departing').waitFor();
  check(await page.locator('[data-send-status]').isVisible(),'首页发送立即反馈');
  check(await page.evaluate(()=>document.querySelector('#composer')===window.fixtureNodes.composer),'发送过渡复用输入框');
  await page.waitForURL(/#\/project\//);
  await page.locator('.project-compose #prompt').waitFor();
  await wait(()=>pending.length===1,'模型未收到本地测试请求');
  const projectHash=new URL(page.url()).hash;
  const projectId=projectHash.split('/')[2];
  const mascot=page.locator('[data-character-stage] moshu-mascot');
  for(const [view,selector] of [['image','.im-editor'],['workflow','.wf-editor'],['speech','#speech-workspace']]){
    await page.evaluate(hash=>location.hash=hash,projectHash+'/'+view);await page.locator(selector).waitFor();
    check(await mascot.getAttribute('data-scene')==='idle',view+' 不显示其他工作区正在运行的聊天任务');
  }
  await page.evaluate(hash=>location.hash=hash,projectHash);await page.locator('.project-compose #prompt').waitFor();
  await page.waitForFunction(()=>globalThis.document.querySelector('[data-character-stage] moshu-mascot')?.dataset.scene==='thinking');
  check(await page.evaluate(()=>Object.entries(window.fixtureNodes).every(([key,value])=>value===document.querySelector({composer:'#composer',prompt:'#prompt',character:'[data-character-stage]',face:'[data-character-stage] moshu-mascot'}[key]))),'首页进入项目保留全部角色与输入 DOM');
  await page.evaluate(()=>window.fixtureUserMessage=document.querySelector('#messages article[data-message]'));
  const longText=Array.from({length:90},(_,i)=>'第 '+(i+1)+' 段：这是用于检查滚动、内容更新和布局的本地测试文字。').join('\n\n');
  token(pending[0],longText);
  await page.locator('.live-answer').filter({hasText:'第 90 段'}).waitFor();
  await page.evaluate(()=>{window.fixtureLiveAnswer=document.querySelector('.live-answer');document.querySelector('#chat-scroll').scrollTop=0;});
  await page.waitForFunction(()=>document.querySelector('#chat-scroll').scrollTop<5);
  await page.locator('[data-action="jump-latest"]').waitFor();
  token(pending[0],'\n\nSTREAM_SECOND_CHUNK');
  await page.locator('.live-answer').filter({hasText:'STREAM_SECOND_CHUNK'}).waitFor();
  check(await page.evaluate(()=>document.querySelector('#chat-scroll').scrollTop<5),'用户读历史时流式更新不抢滚动');
  check(await page.evaluate(()=>document.querySelector('#messages article[data-message]')===window.fixtureUserMessage),'流式更新保留既有消息 DOM');
  check(await page.evaluate(()=>document.querySelector('.live-answer')===window.fixtureLiveAnswer),'同一流式回复增量更新保留正文 DOM');
  await page.getByRole('button',{name:'回到最新',exact:true}).click();
  await page.waitForFunction(()=>{const el=document.querySelector('#chat-scroll');return el.scrollHeight-el.scrollTop-el.clientHeight<20;});
  finish(pending[0]);
  await wait(async()=> (await api('/api/projects/'+projectId)).tasks.some(t=>t.state==='done'),'本地流式任务未完成');
  await page.locator('#messages article.theirs').waitFor();
  await page.waitForFunction(()=>globalThis.document.querySelector('[data-character-stage] moshu-mascot')?.dataset.scene==='idle');
  check(await page.locator('[data-character-stage] [data-character-label]').innerText()==='小枢待命','任务完成短暂庆祝后自动待命');
  await page.locator('#prompt').fill('离开设置后应保留的草稿');
  await page.locator('#chat-scroll').evaluate(el=>el.scrollTop=130);
  const readingPosition=await page.locator('#chat-scroll').evaluate(el=>el.scrollTop);
  await page.locator('[data-action="settings"]').click();
  await page.locator('#settings-workspace').waitFor();
  check(await page.evaluate(()=>document.querySelector('#shell-parking #composer')===window.fixtureNodes.composer),'设置页停放原输入框');
  await page.getByRole('link',{name:'返回工作台',exact:true}).click();
  await page.locator('.project-compose #prompt').waitFor();
  check(new URL(page.url()).hash===projectHash,'设置返回链接回到来源项目');
  await page.waitForFunction(y=>Math.abs(globalThis.document.querySelector('#chat-scroll').scrollTop-y)<3,readingPosition);
  const voiceProvider=await api('/api/providers','POST',{name:'Local speech fixture',baseUrl:'http://127.0.0.1:'+modelPort,capabilities:['speech'],models:['fixture-tts']});
  await page.evaluate(hash=>location.hash=hash,projectHash+'/speech');await page.locator('#speech-workspace').waitFor();
  const voiceTask=await api('/api/projects/'+projectId+'/speech','POST',{text:'真实语音事件验收',format:'wav',modelSelection:{providerId:voiceProvider.id,modelId:'fixture-tts'}});
  await wait(()=>pendingSpeech.length===1,'测试语音请求未到达');
  await page.getByText('正在生成配音',{exact:true}).waitFor();
  check(await mascot.getAttribute('data-audio')==='silent','语音合成阶段不会假装开口');
  const samples=8000*3,wav=Buffer.alloc(44+samples*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples*2,40);for(let i=0;i<samples;i++)wav.writeInt16LE(Math.round(Math.sin(i*Math.PI*440/8000)*2500),44+i*2);
  pendingSpeech[0].writeHead(200,{'content-type':'audio/wav'});pendingSpeech[0].end(wav);
  await wait(async()=> (await api('/api/projects/'+projectId+'/speech/'+voiceTask.id)).state==='done','语音未完成');
  await page.evaluate(async({id,projectId})=>{const player=await import('/speech-player.js');await player.playSpeechTask({id,projectId,state:'done',audioUrl:'/api/projects/'+projectId+'/speech/'+id+'/audio'},{title:'本地语音状态验收'});},{id:voiceTask.id,projectId});
  await page.getByText('正在播放配音',{exact:true}).waitFor();
  check(await mascot.getAttribute('data-audio')==='playing','真实audio playing事件驱动嘴型');
  await page.getByRole('region',{name:'全站语音播放器'}).getByRole('button',{name:'暂停',exact:true}).click();
  await page.getByText('语音已暂停',{exact:true}).waitFor();
  check(await mascot.getAttribute('data-audio')==='silent','暂停语音停止嘴型');
  await page.getByRole('button',{name:'停止并关闭',exact:true}).click();
  await page.evaluate(hash=>location.hash=hash,projectHash);await page.locator('#chat-scroll').waitFor();
  check(Math.abs(await page.locator('#chat-scroll').evaluate(el=>el.scrollTop)-readingPosition)<3,'阅读历史位置跨设置保留');
  await page.getByRole('navigation',{name:'项目工具'}).getByRole('link',{name:'图像',exact:true}).click();
  await page.locator('.im-editor').waitFor();
  check(await mascot.getAttribute('data-scene')==='idle','旧聊天完成态不污染图像工作区');
  await page.getByRole('navigation',{name:'项目工具'}).getByRole('link',{name:'对话',exact:true}).click();
  await page.locator('#chat-scroll').waitFor();
  await page.waitForFunction(y=>Math.abs(globalThis.document.querySelector('#chat-scroll').scrollTop-y)<3,readingPosition);
  check(await page.locator('#prompt').inputValue()==='离开设置后应保留的草稿','设置返回保留对话草稿');
  check(await page.evaluate(()=>document.querySelector('#composer')===window.fixtureNodes.composer&&document.querySelector('[data-character-stage]')===window.fixtureNodes.character),'设置返回仍是原角色及输入框');

  const routes=[['首页','#/','.home'],['对话',projectHash,'.chat'],['编程',projectHash+'/code','.coding-desk'],['图像',projectHash+'/image','.im-editor'],['工作流',projectHash+'/workflow','.wf-editor'],['配音',projectHash+'/speech','#speech-workspace'],['设置','#/settings','#settings-workspace'],['项目','#/projects','.utility'],['技能','#/extensions','.extension-library']];
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:1000});
    for(const [label,hash,selector] of routes){
      await page.evaluate(value=>location.hash=value,hash);
      await page.locator(selector).waitFor();
      await page.waitForFunction(()=>['#composer','[data-character-stage]','.project-shell'].every(selector=>!document.querySelector(selector)?.getAnimations().some(animation=>animation.playState==='running')));
      const dimensions=await page.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth,screen:document.querySelector('#screen').scrollWidth,client:document.querySelector('#screen').clientWidth}));
      check(dimensions.page<=dimensions.viewport+1,label+' '+width+' 页面无横向溢出',JSON.stringify(dimensions));
      check(dimensions.screen<=dimensions.client+1,label+' '+width+' 内容无横向溢出',JSON.stringify(dimensions));
      if(label==='编程'&&width>960){
        const layout=await page.evaluate(()=>({input:document.querySelector('#composer').getBoundingClientRect().toJSON(),agent:document.querySelector('.desk-agent').getBoundingClientRect().toJSON()}));
        check(layout.input.left>=layout.agent.left-1&&layout.input.right<=layout.agent.right+1,'编程输入框在 Agent 分栏内',JSON.stringify(layout));
      }
      if((width===1440&&['编程','对话'].includes(label))||(width===390&&['首页','设置','编程'].includes(label)))await page.screenshot({path:join(captures,label+'-'+width+'.png')});
    }
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>location.hash='#/');
  await page.locator('.home #prompt').waitFor();
  check(await page.evaluate(()=>document.documentElement.dataset.motion==='reduced'),'系统减少动态偏好生效');
  check(await page.locator('[data-character-stage] moshu-mascot').evaluate(el=>!el.getAnimations({subtree:true}).some(a=>a.playState==='running')),'减少动态时角色停止持续动画');
  check(errors.length===0,'页面无 JavaScript 错误',errors.join(' | '));
  console.log(JSON.stringify({findings,modelRequests:pending.length,screenshots:captures},null,2));
  assert.deepEqual(findings,[]);
  console.log('PASS · 首页过渡同 DOM、设置草稿恢复、流式滚动与消息 DOM、九页面四宽度、减少动态');
}catch(error){
  if(page){console.log('PAGE DIAGNOSTIC',JSON.stringify(await page.evaluate(()=>({hash:location.hash,promptAncestors:Array.from((function*(el){while(el){yield el;el=el.parentElement;}})(document.querySelector('#prompt'))).map(el=>({tag:el.tagName,id:el.id,class:el.className,hidden:el.hidden,display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,opacity:getComputedStyle(el).opacity,transform:getComputedStyle(el).transform,rect:[el.offsetWidth,el.offsetHeight],bbox:el.getBoundingClientRect().toJSON()})),text:document.querySelector('#screen')?.innerText.slice(0,500)})),null,2));await page.screenshot({path:join(captures,'失败现场.png')});}
  throw error;
}finally{
  await browser?.close();provider.closeAllConnections();await new Promise(resolve=>provider.close(resolve));
  if(service.exitCode===null&&service.signalCode===null)service.kill();await exited;
  await rm(data,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
