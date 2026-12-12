import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

test('provider migration, discovery, precedence and retries preserve encrypted task configuration', async t => {
  const dir=await mkdtemp(join(tmpdir(),'moshu-providers-'));process.env.MOSHU_DATA=dir;
  const store=await import('../server/store.mjs'), registry=await import('../server/provider-registry.mjs');
  const tasks=await import('../server/tasks.mjs');
  const workflow=await import('../server/workflow-assistant.mjs');
  const requests=[];let failModel=false,workflowMode=false,workflowCalls=0,rotateWorkflow,holdDirectory,releaseDirectory;
  const upstream=createServer(async(req,res)=>{
    res.setHeader('content-type','application/json');
    if(req.url==='/models'){if(holdDirectory){holdDirectory();await new Promise(resolve=>releaseDirectory=resolve);}return res.end(JSON.stringify({data:[{id:'model-a'},{id:'model-b'}]}));}
    if(req.url==='/object_info')return res.end(JSON.stringify({LoadImage:{input:{required:{image:[['reference.png']]}},output:['IMAGE']},SaveImage:{input:{required:{images:['IMAGE']}},output:[],output_node:true}}));
    const input=await new Response(req,{duplex:'half'}).json();requests.push({input,key:req.headers.authorization});
    if(failModel){res.writeHead(503);return res.end(JSON.stringify({error:{message:'try later '+req.headers.authorization?.replace('Bearer ','')}}));}
    if(workflowMode) {
      const first=++workflowCalls===1;
      if(first)await rotateWorkflow();
      const content=first?JSON.stringify({types:['LoadImage','SaveImage'],direction:'使用项目资源'}):[
        {type:'header',name:'测试工作流'},
        {type:'node',id:'1',class_type:'LoadImage',inputs:{image:'reference.png'}},
        {type:'node',id:'2',class_type:'SaveImage',inputs:{images:['1',0]}},
        {type:'finish',summary:'设计完成',requirements:[]},
      ].map(x=>JSON.stringify(x)).join('\n');
      return res.end(JSON.stringify({choices:[{message:{role:'assistant',content}}]}));
    }
    await delay(40);res.end(JSON.stringify({choices:[{message:input.tool_choice?{role:'assistant',tool_calls:[{id:'test',type:'function',function:{name:'studio_check',arguments:'{"value":"pong"}'}}]}:{role:'assistant',content:'Hello'}}]}));
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const base='http://127.0.0.1:'+upstream.address().port;
  const api=createServer(async(req,res)=>{try{if(await registry.handleProviderApi(req,res,new URL(req.url,'http://localhost')))return;const wf=req.url.match(/^\/api\/projects\/([^/]+)\/workflow-assistant$/);if(wf&&await workflow.handleWorkflowAssistant(req,res,wf[1],'workflow-assistant'))return;res.writeHead(404);res.end();}catch(e){res.writeHead(e.status||400,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}));}}).listen(0,'127.0.0.1');await once(api,'listening');
  const local='http://127.0.0.1:'+api.address().port;
  async function call(path,method='GET',body){const r=await fetch(local+path,{method,headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
  async function waitTask(id) {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      const value = store.single('tasks', id);
      if (!['queued', 'running'].includes(value.state)) return value;
      await delay(25);
    }
    throw Error('Task did not finish');
  }
  t.after(async()=>{upstream.closeAllConnections();api.closeAllConnections();await Promise.all([new Promise(r=>upstream.close(r)),new Promise(r=>api.close(r))]);store.db.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});});
  const config=store.settings();config.chat={baseUrl:base,apiKey:'legacy-test-secret',model:'model-a'};store.saveSettings(config);
  const legacy=registry.listProviders().find(p=>p.id==='legacy-chat');assert.ok(legacy.hasKey);assert.equal(legacy.apiKey,undefined);
  assert.equal(registry.modelDefaults().chat.providerId,'legacy-chat');
  const created=(await call('/api/providers','POST',{name:'Extra',baseUrl:base,apiKey:'secret-not-sk-prefixed',capabilities:['chat','coding'],models:['model-a','model-b']})).data;
  assert.ok(created.id);assert.ok(created.hasKey);assert.equal(created.apiKey,undefined);
  assert.equal((await call('/api/providers/'+created.id+'/discover-models','POST',{})).data.state,'ready');
  assert.equal((await call('/api/providers/'+created.id+'/test','POST',{modelId:'model-a',capability:'chat'})).data.verified,true);
  assert.equal((await call('/api/providers/'+created.id+'/test','POST',{modelId:'model-b',capability:'coding'})).data.verified,true);
  const verified=(await call('/api/providers/'+created.id)).data;
  assert.equal(verified.models[0].validation.chat.state,'verified');
  assert.equal(verified.models[1].validation.coding.state,'verified');
  await call('/api/providers/'+created.id,'PATCH',{baseUrl:base,models:verified.models});
  assert.equal((await call('/api/providers/'+created.id)).data.models[0].validation.chat.state,'verified');
  const race=(await call('/api/providers','POST',{name:'Concurrent config',baseUrl:base,apiKey:'old-host-key',capabilities:['chat'],models:['model-a']})).data;
  const pendingDirectory=new Promise(resolve=>holdDirectory=resolve);
  const refreshing=registry.discoverModels(race.id);await pendingDirectory;
  await call('/api/providers/'+race.id,'PATCH',{baseUrl:'https://updated.invalid/v1',apiKey:'new-host-key'});
  holdDirectory=null;releaseDirectory();assert.equal((await refreshing).state,'stale');
  assert.equal(registry.providerConfig({providerId:race.id,modelId:'model-a'}).baseUrl,'https://updated.invalid/v1');
  assert.equal(registry.providerConfig({providerId:race.id,modelId:'model-a'}).apiKey,'new-host-key');
  const media=(await call('/api/providers','POST',{name:'Media',baseUrl:base,models:['media'],capabilities:['image','speech']})).data;
  for(const capability of ['image','speech']) {
    const check=(await call('/api/providers/'+media.id+'/test','POST',{modelId:'media',capability})).data;
    assert.equal(check.ok,false);assert.equal(check.verified,false);assert.equal(check.state,'unverified');
  }
  await call('/api/model-defaults','PUT',{chat:{providerId:created.id,modelId:'model-b'}});
  for(let i=0;i<3;i++)registry.listProviders();
  assert.equal(registry.modelDefaults().chat.providerId,created.id);
  assert.equal(registry.providerConfig({providerId:'legacy-chat',modelId:'model-a'}).apiKey,'legacy-test-secret');
  const project=store.newProject('Provider test');
  await call('/api/projects/'+project.id+'/model-selection','PATCH',{chat:{providerId:created.id,modelId:'model-a'}});
  assert.equal(registry.captureModelSelection(project.id,undefined,'chat').chat.modelId,'model-a');
  assert.equal(registry.captureModelSelection(project.id,{providerId:created.id,modelId:'model-b'},'chat').chat.modelId,'model-b');
  failModel=true;
  const first=tasks.submit(project.id,{content:'Hello',mode:'chat',modelSelection:{providerId:created.id,modelId:'model-a'},requestId:'fixed'});
  const failed=await waitTask(first.id);assert.equal(failed.state,'failed');
  assert.ok(!failed.message.includes('secret-not-sk-prefixed'));
  assert.ok(!failed.checkpoint.includes('secret-not-sk-prefixed'));
  const saved=JSON.parse(store.single('tasks',first.id).params);assert.ok(saved.providerSnapshot.chat.revision);
  assert.ok(!JSON.stringify(saved).includes('secret-not-sk-prefixed'));
  await call('/api/providers/'+created.id,'PATCH',{apiKey:'rotated-secret',models:['model-a','model-b']});
  assert.equal(store.settings().chat.apiKey,'rotated-secret');
  await call('/api/model-defaults','PUT',{chat:{providerId:created.id,modelId:'model-b'}});
  failModel=false;tasks.retry(project.id,first.id);assert.equal((await waitTask(first.id)).state,'done');
  assert.equal(requests.at(-1).input.model,'model-a');assert.equal(requests.at(-1).key,'Bearer secret-not-sk-prefixed');
  const serialized=JSON.stringify(store.db.prepare('SELECT * FROM model_providers').all())+JSON.stringify(store.db.prepare('SELECT * FROM model_provider_revisions').all());
  assert.ok(!serialized.includes('secret-not-sk-prefixed'));assert.ok(!serialized.includes('rotated-secret'));
  assert.equal((await call('/api/providers/'+created.id,'PATCH',{baseUrl:'https://different.example/v1'})).status,400);
  assert.ok(!JSON.stringify(store.publicTask(store.single('tasks',first.id))).includes('secret-not-sk-prefixed'));
  const workflowSettings=store.settings();workflowSettings.comfy.baseUrl=base;workflowSettings.comfy.proxyUrl='';store.saveSettings(workflowSettings);
  workflowMode=true;rotateWorkflow=()=>call('/api/providers/'+created.id,'PATCH',{apiKey:'workflow-rotated'});
  const designed=await fetch(local+'/api/projects/'+project.id+'/workflow-assistant',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({request:'为项目参考图创建保存工作流'})});
  assert.ok((await designed.text()).includes('"type":"finish"'));assert.equal(workflowCalls,2);
  for(const request of requests.slice(-2)){assert.equal(request.input.model,'model-a');assert.equal(request.key,'Bearer rotated-secret');}
  await call('/api/providers/'+created.id,'PATCH',{enabled:false});
  assert.doesNotThrow(()=>registry.captureModelSelection(project.id,undefined,'comfy'));
  assert.throws(()=>registry.captureModelSelection(project.id,undefined,'chat'),/停用/);
  await call('/api/model-defaults','PUT',{chat:null});registry.listProviders();
  assert.equal(registry.modelDefaults().chat,null);assert.equal(store.settings().chat.baseUrl,'');
});
