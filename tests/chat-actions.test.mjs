import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {renderChatAction} from '../public/chat-actions.js';

test('chat dispatch creates persistent speech, avoids scheduler deadlock, cancels and resumes one child',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'moshu-chat-actions-'));process.env.MOSHU_DATA=dir;
  const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs');
  const {submit,stopTask,retry}=await import('../server/tasks.mjs');
  const {schedulerState,scheduleResource}=await import('../server/resource-queue.mjs');
  const {saveLibraryWorkflow}=await import('../server/workflow-library.mjs');
  const {prepareChatWorkflow}=await import('../server/chat-workflow.mjs');
  const audio=await readFile(new URL('./fixtures/speech-tone.mp3',import.meta.url));
  let activeSpeech=0,peakSpeech=0,waitMs=220,ttsCount=0;
  const requests=[];
  const upstream=createServer(async(req,res)=>{
    try {
      const chunks=[];for await(const part of req)chunks.push(part);
      const body=chunks.length?JSON.parse(Buffer.concat(chunks)):{};
      if(req.url.endsWith('/chat/completions')) {
        const content=body.messages.at(-1).content;
        const prompt=typeof content==='string'?content:content.find(p=>p.type==='text').text;
        requests.push(body);
        const message=prompt.startsWith('普通问答')?{role:'assistant',content:'这是普通回答。'}:
          {role:'assistant',content:null,tool_calls:[{id:'dispatch',type:'function',function:{name:'dispatch_task',arguments:JSON.stringify({kind:'speech',prompt:'你好，小枢。'})}}]};
        res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({choices:[{message}]}));return;
      }
      if(req.url==='/v1/tts') {
        ttsCount++;activeSpeech++;peakSpeech=Math.max(peakSpeech,activeSpeech);
        res.writeHead(200,{'content-type':'audio/mpeg'});res.write(audio.subarray(0,100));
        await delay(waitMs);activeSpeech--;if(!res.destroyed)res.end(audio.subarray(100));return;
      }
      res.writeHead(404);res.end();
    }catch{res.destroy();}
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const base='http://127.0.0.1:'+upstream.address().port;
  const local=createServer(async(req,res)=>{
    try {if(await registry.handleProviderApi(req,res,new URL(req.url,'http://localhost')))return;res.writeHead(404);res.end();}
    catch(e){res.writeHead(e.status||500,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}));}
  }).listen(0,'127.0.0.1');await once(local,'listening');
  t.after(async()=>{await delay(waitMs+50);upstream.closeAllConnections();local.closeAllConnections();await Promise.all([new Promise(r=>upstream.close(r)),new Promise(r=>local.close(r))]);store.db.close();await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});});
  const create=async name=>{
    const response=await fetch('http://127.0.0.1:'+local.address().port+'/api/providers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,baseUrl:base+'/v1',adapter:'fish-audio',capabilities:['chat','speech'],models:[{id:'test-model',capabilities:['chat','speech']}],apiKey:'test-only-key'})});
    const p=await response.json();assert.equal(response.status,201,JSON.stringify(p));return p;
  };
  const a=await create('a'),b=await create('b');
  const selections=p=>({chat:{providerId:p.id,modelId:'test-model'},speech:{providerId:p.id,modelId:'test-model'}});
  const first=store.newProject('first'),second=store.newProject('second');
  async function until(fn){for(let i=0;i<200;i++){const result=fn();if(result)return result;await delay(20);}throw Error('timed out');}
  const task=id=>store.publicTask(store.single('tasks',id));
  const settled=id=>until(()=>!['queued','running'].includes(task(id).state)&&task(id));
  const oneInput={mode:'chat',content:'请配一段简短的问候语',options:{autoDispatch:true},modelSelection:selections(a),requestId:'same-request'};
  let releaseSlot;const occupied=scheduleResource('another-independent-task',[],()=>new Promise(resolve=>releaseSlot=resolve));
  t.after(()=>releaseSlot?.());
  const one=submit(first.id,oneInput),two=submit(second.id,{...oneInput,modelSelection:selections(b)});
  assert.equal(submit(first.id,oneInput).id,one.id);
  const firstDone=await settled(one.id);releaseSlot();await occupied;
  const done=[firstDone,await settled(two.id)];
  assert.ok(done.every(t=>t.state==='done'),JSON.stringify(done));assert.ok(peakSpeech<=2);assert.equal(ttsCount,2);
  assert.equal(schedulerState().limit,2);assert.deepEqual(done[0].actionKinds,['speech']);
  assert.equal(done[0].speechTask.state,'done');assert.ok(done[0].assetIds.length);
  assert.ok((await readFile(store.single('assets',done[0].assetIds[0]).path)).length>8);
  assert.equal(store.project(first.id).messages.filter(m=>m.role==='assistant').length,1);
  assert.ok(requests[0].tools.some(t=>t.function.parameters.properties.kind.enum.includes('speech')));
  const plain=await settled(submit(first.id,{...oneInput,content:'普通问答：你好',requestId:'plain'}).id);
  assert.equal(plain.state,'done');assert.equal(ttsCount,2);assert.deepEqual(plain.actionKinds,[]);
  waitMs=500;
  const stopped=submit(first.id,{...oneInput,requestId:'stop'});
  await until(()=>task(stopped.id).speechTask?.phase==='receiving');stopTask(first.id,stopped.id);
  assert.equal((await settled(stopped.id)).state,'stopped');
  const child=task(stopped.id).speechTask.id;
  assert.equal(store.db.prepare('SELECT state FROM speech_tasks WHERE id=?').get(child).state,'stopped');
  waitMs=20;retry(first.id,stopped.id);assert.equal((await settled(stopped.id)).state,'done');
  assert.equal(task(stopped.id).speechTask.id,child,'retry reuses child identity and provider snapshot');
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM speech_tasks WHERE requestId=?').get('chat:'+stopped.id).n,1);
  const graph={'1':{class_type:'LoadImage',inputs:{image:'example.png'}},'2':{class_type:'SaveImage',inputs:{images:['1',0]}}};
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=','base64');
  const wf=saveLibraryWorkflow({name:'已保存工作流',packet:{format:'moshu-workflow',version:1,prompt:graph,refs:{'1':'ref'},files:[{key:'ref',mime:'image/png',name:'ref.png',data:'data:image/png;base64,'+png.toString('base64')} ]}});
  const prepared=prepareChatWorkflow(first.id,wf.id,[]);assert.equal(prepared.graph['1'].class_type,'LoadImage');
  assert.deepEqual(await readFile(store.single('assets',prepared.bindings['1']).path),png);
  assert.throws(()=>prepareChatWorkflow(first.id,'not-present'),/不存在/);
  assert.throws(()=>prepareChatWorkflow(first.id,''),/说明/);
  const missing=saveLibraryWorkflow({name:'缺少图片',packet:{format:'moshu-workflow',version:1,prompt:graph,refs:{},files:[]}});
  assert.throws(()=>prepareChatWorkflow(first.id,missing.id),/缺少参考图/);
  const reference=prepared.bindings['1'];
  const replace=saveLibraryWorkflow({name:'恢复缺图',metadata:{missingMedia:[{nodeId:'1'}]},packet:{format:'moshu-workflow',version:1,prompt:graph,refs:{},files:[]}});
  assert.equal(prepareChatWorkflow(first.id,replace.id,[reference]).bindings['1'],reference,'new upload replaces a missing saved reference');
  const ambiguous=saveLibraryWorkflow({name:'双图流程',packet:{format:'moshu-workflow',version:1,prompt:{...graph,'3':{class_type:'LoadImage',inputs:{image:'other.png'}}},refs:{},files:[]}});
  assert.throws(()=>prepareChatWorkflow(first.id,ambiguous.id,[reference]),/数量不一致/,'do not guess which of multiple nodes a single uploaded photo belongs to');
});

test('typed conversation cards provide usable links, honest progress, missing-file and escaped-content handling',()=>{
  const project={id:'project',assets:[{id:'audio',mime:'audio/mpeg',url:'/api/projects/project/assets/audio'},{id:'image',name:'result',mime:'image/png',url:'/api/projects/project/assets/image'}]};
  const base={id:'task',state:'done',message:'<script>unsafe</script>',steps:[]};
  const speech=renderChatAction({...base,actionKinds:['speech'],assetIds:['audio'],speechTask:{id:'voice',state:'done',text:'你好'}},project);
  assert.match(speech,/chat-play-speech/);assert.match(speech,/#\/project\/project\/speech/);assert.doesNotMatch(speech,/<script>/);
  const missing=renderChatAction({...base,actionKinds:['speech'],assetIds:[],speechTask:{id:'voice',state:'done'}},project);assert.match(missing,/disabled/);
  const image=renderChatAction({...base,state:'running',actionKinds:['image']},project);
  assert.match(image,/ca-image-placeholder/);assert.match(image,/is-indeterminate/);assert.doesNotMatch(image,/aria-valuenow/);
  const workflow=renderChatAction({...base,state:'running',actionKinds:['comfy'],workflow:{id:'saved',name:'流程'},progress:{percent:25,nodeId:'7',estimated:true}},project);
  assert.match(workflow,/aria-valuenow="25"/);assert.match(workflow,/library=saved/);
  assert.match(workflow,/task=task/);
  assert.match(renderChatAction({...base,actionKinds:['code'],changedFiles:['index.html']},project),/index.html/);
});
