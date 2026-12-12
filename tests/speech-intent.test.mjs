import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

function wav() {
  const bytes=Buffer.alloc(3244);bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(16000,24);
  bytes.writeUInt32LE(32000,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
  return bytes;
}
async function wait(check) {
  for(let i=0;i<250;i++){const value=await check();if(value)return value;await delay(20);}
  throw Error('Timed out waiting for speech intent fixture');
}

test('speech intent preparation uses saved text-model selections and preserves literal speech, cancellation and reusable results',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'moshu-speech-intent-'));process.env.MOSHU_DATA=directory;
  const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs'),speech=await import('../server/speech.mjs');
  const {scheduleResource,schedulerState}=await import('../server/resource-queue.mjs');
  const requests=[],audio=wav();let preparationMode='normal',ttsFailure=false,heldResponse=null,releaseAudio=null,holdAudio=false,headerOnly=false;
  let prepared={text:'[excited] 欢迎来到模枢，今天的新品已经准备好了！',summary:'把口语要求整理为热情的欢迎文案。',speed:1.15,volume:2,warnings:[],question:''};
  const upstream=createServer(async(req,res)=>{
    try {
      const payload=await new Response(req,{duplex:'half'}).json(),kind=req.url.endsWith('/chat/completions')?'prepare':'tts';
      requests.push({kind,payload,key:req.headers.authorization,model:req.headers.model,path:req.url});
      if(kind==='prepare') {
        if(preparationMode==='hold'){heldResponse=res;return;}
        const content=preparationMode==='invalid'?'This is not JSON':JSON.stringify(preparationMode==='question'?{...prepared,text:'',question:'这段广告要介绍的产品名称是什么？'}:prepared);
        res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({choices:[{message:{role:'assistant',content}}],usage:{prompt_tokens:100,completion_tokens:50}}));
        return;
      }
      if(ttsFailure){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'fixture TTS failure'}}));return;}
      res.writeHead(200,{'Content-Type':'audio/wav'});
      if(headerOnly){res.end(audio.subarray(0,12));return;}
      if(holdAudio){res.write(audio.subarray(0,100));await new Promise(resolve=>releaseAudio=resolve);if(res.destroyed)return;res.end(audio.subarray(100));return;}
      res.end(audio);
    }catch(error){if(!res.destroyed){res.writeHead(500);res.end(error.message);}}
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const providerBase='http://127.0.0.1:'+upstream.address().port+'/v1';
  const api=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      if(await registry.handleProviderApi(req,res,url))return;
      if(await speech.handleSpeechApi(req,res,url.pathname))return;
      res.writeHead(404);res.end('{}');
    }catch(error){if(res.headersSent)return res.destroy();res.writeHead(error.status||400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error.message}));}
  }).listen(0,'127.0.0.1');await once(api,'listening');
  const local='http://127.0.0.1:'+api.address().port;
  async function raw(path,method='GET',body){const response=await fetch(local+path,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:response.status,data:await response.json()};}
  async function call(path,method='GET',body){const result=await raw(path,method,body);assert.ok(result.status>=200&&result.status<300,result.data.error);return result.data;}
  const counts=()=>({prepare:requests.filter(row=>row.kind==='prepare').length,tts:requests.filter(row=>row.kind==='tts').length});
  t.after(async()=>{
    heldResponse?.destroy();
    for(const row of store.db.prepare("SELECT id,projectId FROM speech_tasks WHERE state IN ('queued','running')").all())speech.stopSpeech(row.projectId,row.id);
    await wait(()=>schedulerState().running===0);
    upstream.closeAllConnections();api.closeAllConnections();await Promise.all([new Promise(resolve=>upstream.close(resolve)),new Promise(resolve=>api.close(resolve))]);
    store.db.close();await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  });
  const fish=await call('/api/providers','POST',{name:'Fixture speech',adapter:'fish-audio',baseUrl:providerBase,apiKey:'fixture-fish-secret'});
  const globalChat=await call('/api/providers','POST',{name:'Global understanding',baseUrl:providerBase,apiKey:'fixture-global-secret',models:['global-model'],capabilities:['chat']});
  const projectChat=await call('/api/providers','POST',{name:'Project understanding',baseUrl:providerBase,apiKey:'fixture-project-secret',models:['project-model'],capabilities:['chat']});
  await call('/api/model-defaults','PUT',{speech:{providerId:fish.id,modelId:'s3-pro'},chat:{providerId:globalChat.id,modelId:'global-model'}});
  const project=store.newProject('Speech intent fixture'),base='/api/projects/'+project.id;
  await call(base+'/model-selection','PATCH',{chat:{providerId:projectChat.id,modelId:'project-model'}});
  const waitTask=id=>wait(async()=>{const task=await call(base+'/speech/'+id);return ['queued','running'].includes(task.state)?null:task;});
  const submit=body=>call(base+'/speech','POST',{format:'wav',...body});

  await t.test('literal, omitted mode and read-aloud preserve exact text without a text-model request',async()=>{
    const before=counts();
    for(const input of [{text:'[whispering] 原样读这句话。',inputMode:'literal'},{text:'老客户端继续直接朗读。'},{text:'即使传入意图模式，这也是要原样朗读的回答。',inputMode:'intent',clarity:true,purpose:'read-aloud'}]){
      const queued=await submit(input),done=await waitTask(queued.id);
      assert.equal(done.state,'done',done.message);assert.equal(done.text,input.text);assert.equal(done.inputMode,'literal');
      assert.equal(done.audioProcessing,null,'literal/read-aloud retain the original recording without an explicit voiceover clarity request');
      assert.equal(requests.at(-1).payload.text,input.text);
    }
    assert.equal(counts().prepare,before.prepare);assert.equal(counts().tts,before.tts+3);
  });

  await t.test('intent is understood once using a frozen project model and applies the prepared script and prosody',async()=>{
    const text='帮我欢迎新用户，语气热情一点，告诉他们新品准备好了。',before=counts();
    let release;const gate=new Promise(resolve=>release=resolve);
    const blockers=[0,1].map(index=>scheduleResource('speech-intent-blocker-'+index,[],()=>gate));
    try {
      const queued=await submit({text,inputMode:'intent'});
      await call('/api/providers/'+projectChat.id,'PATCH',{apiKey:'fixture-project-rotated'});
      assert.equal(counts().prepare,before.prepare);
      release();await Promise.all(blockers);
      const done=await waitTask(queued.id);
      assert.equal(done.state,'done',done.message);assert.equal(done.text,text);assert.equal(done.inputMode,'intent');
      assert.equal(done.preparedText,prepared.text);assert.equal(done.preparation.text,prepared.text);assert.equal(done.preparation.summary,prepared.summary);
      const modelRequest=requests.filter(row=>row.kind==='prepare').at(-1),tts=requests.filter(row=>row.kind==='tts').at(-1);
      assert.equal(modelRequest.payload.model,'project-model');assert.equal(modelRequest.key,'Bearer fixture-project-secret');
      assert.ok(JSON.stringify(modelRequest.payload.messages).includes(text));
      assert.equal(tts.payload.text,prepared.text);assert.deepEqual(tts.payload.prosody,{speed:prepared.speed,volume:prepared.volume});
      assert.deepEqual(counts(),{prepare:before.prepare+1,tts:before.tts+1});
      assert.equal(JSON.stringify(done).includes('fixture-project-secret'),false);
    }finally{release();await Promise.all(blockers);}
  });

  await t.test('global text selection is the fallback and preview truncates prepared speech after understanding the full request',async()=>{
    const another=store.newProject('Global speech intent'),otherBase='/api/projects/'+another.id;
    const original='请为这份产品介绍准备欢迎词。'+'原始背景资料。'.repeat(40)+'结尾必须提到限定款。';
    const previous=prepared;prepared={...prepared,text:'[excited] '+'欢迎体验模枢新品。'.repeat(20)+'[whispering] 结尾。'};
    try {
      const queued=await call(otherBase+'/speech','POST',{text:original,inputMode:'intent',preview:true,format:'wav'});
      const done=await wait(async()=>{const task=await call(otherBase+'/speech/'+queued.id);return ['queued','running'].includes(task.state)?null:task;});
      assert.equal(done.state,'done',done.message);assert.equal(done.text,original);
      const modelRequest=requests.filter(row=>row.kind==='prepare').at(-1),tts=requests.filter(row=>row.kind==='tts').at(-1);
      assert.equal(modelRequest.payload.model,'global-model');assert.ok(JSON.stringify(modelRequest.payload.messages).includes(original));
      const spoken=tts.payload.text.replace(/\[[^\]]*\]/g,'').replace(/\s/g,'');
      assert.ok([...spoken].length>40&&[...spoken].length<=60,'preview includes up to 60 spoken characters, not raw control-tag bytes');
      assert.ok(tts.payload.text.startsWith('[excited]'));assert.equal(done.preparedText,prepared.text);
    }finally{prepared=previous;}
  });

  await t.test('missing requirements and invalid preparation responses fail before any speech request',async()=>{
    for(const mode of ['question','invalid']){
      preparationMode=mode;const before=counts();
      const queued=await submit({text:'帮我写一个产品广告。',inputMode:'intent'}),done=await waitTask(queued.id);
      assert.equal(done.state,'failed');assert.equal(done.assetId,null);assert.equal(counts().tts,before.tts);
      if(mode==='question')assert.match(done.message,/产品名称/);
    }
    preparationMode='normal';
  });

  await t.test('intelligent speech exposes only the mastered recording and rejects undecodable header-only output',async()=>{
    holdAudio=true;releaseAudio=null;
    try {
      const queued=await submit({text:'先大声说我爱你，再小声说我恨你。',inputMode:'intent'});
      await wait(()=>releaseAudio);
      const receiving=await call(base+'/speech/'+queued.id);assert.equal(receiving.phase,'receiving');
      let headersReceived=false;
      const download=fetch(local+queued.audioUrl).then(async response=>{headersReceived=true;assert.equal(response.status,200);return Buffer.from(await response.arrayBuffer());});
      await delay(35);assert.equal(headersReceived,false,'raw low-volume audio must not reach the player before mastering');
      releaseAudio();const done=await waitTask(queued.id),bytes=await download;
      assert.equal(done.state,'done',done.message);assert.equal(done.clarity,true);assert.equal(done.audioProcessing.version,'clarity-v2');
      assert.deepEqual(bytes,await readFile(store.single('assets',done.assetId).path),'live download and archived download are the same mastered audio');
      await wait(()=>schedulerState().running===0);
      assert.deepEqual(await readdir(join(store.projectDir(project.id),'speech-tmp')),[]);
    } finally {releaseAudio?.();holdAudio=false;}
    headerOnly=true;
    try {
      const invalid=await submit({text:'这段音频只有文件头。',inputMode:'intent'}),done=await waitTask(invalid.id);
      assert.equal(done.state,'failed');assert.equal(done.assetId,null);assert.match(done.message,/音频|声音/);
    } finally {headerOnly=false;}
  });

  await t.test('preparation can be stopped, protects its text provider from deletion and never starts synthesis afterwards',async()=>{
    preparationMode='hold';heldResponse=null;const before=counts();
    try {
      const queued=await submit({text:'先理解这个需求再配音。',inputMode:'intent'});await wait(()=>heldResponse);
      const deletion=await raw('/api/providers/'+projectChat.id,'DELETE');assert.equal(deletion.status,409);
      await call(base+'/speech/'+queued.id+'/stop','POST',{});
      const stopped=await waitTask(queued.id);assert.equal(stopped.state,'stopped');
      await wait(()=>heldResponse.destroyed);assert.equal(counts().tts,before.tts);
    }finally{heldResponse?.destroy();preparationMode='normal';}
  });

  await t.test('a synthesis retry reuses the committed preparation and frozen speech provider instead of rewriting again',async()=>{
    ttsFailure=true;const before=counts();
    const queued=await submit({text:'写一句温柔的晚安问候。',inputMode:'intent'}),failed=await waitTask(queued.id);
    assert.equal(failed.state,'failed');assert.equal(failed.preparation.text,prepared.text);
    await call('/api/providers/'+fish.id,'PATCH',{apiKey:'fixture-fish-rotated'});
    ttsFailure=false;await call(base+'/speech/'+queued.id+'/retry','POST',{});
    const done=await waitTask(queued.id);assert.equal(done.state,'done',done.message);
    assert.equal(counts().prepare,before.prepare+1);assert.equal(counts().tts,before.tts+2);
    const tts=requests.filter(row=>row.kind==='tts').slice(-2);assert.deepEqual(tts[0].payload,tts[1].payload);
    assert.ok(tts.every(row=>row.key==='Bearer fixture-fish-secret'));
  });

  await t.test('drafts and batches preserve intent mode, reuse matching results and regenerate when switching to literal',async()=>{
    const paragraphs=[{id:'intro',speaker:'旁白',text:'热情地介绍新品上线。',inputMode:'intent',voiceId:'',speed:1,volume:0}];
    const document={paragraphs,modelSelection:{providerId:fish.id,modelId:'s3-pro'}};
    const saved=await call(base+'/speech-draft','PUT',document),reloaded=await call(base+'/speech-draft');
    assert.equal(saved.paragraphs[0].inputMode,'intent');assert.equal(reloaded.paragraphs[0].inputMode,'intent');
    const batch=await call(base+'/speech-batches','POST',{...document,format:'wav',requestId:'intent-batch'});
    const completed=await wait(async()=>{const value=await call(base+'/speech-batches/'+batch.id);return value.counts.running+value.counts.queued===0?value:null;});
    assert.equal(completed.state,'done');assert.equal(completed.items[0].task.inputMode,'intent');
    const before=counts(),withTask=paragraphs.map((item,index)=>({...item,taskId:completed.items[index].taskId}));
    const reused=await call(base+'/speech-batches','POST',{...document,paragraphs:withTask,format:'wav',requestId:'reuse-intent-batch'});
    assert.equal(reused.state,'done');assert.equal(reused.items[0].taskId,completed.items[0].taskId);assert.deepEqual(counts(),before);
    const literal=await call(base+'/speech-batches','POST',{...document,paragraphs:withTask.map(item=>({...item,inputMode:'literal'})),format:'wav',requestId:'literal-batch'});
    const switched=await wait(async()=>{const value=await call(base+'/speech-batches/'+literal.id);return value.counts.running+value.counts.queued===0?value:null;});
    assert.equal(switched.state,'done');assert.notEqual(switched.items[0].taskId,completed.items[0].taskId);
    assert.equal(switched.items[0].task.inputMode,'literal');assert.equal(counts().prepare,before.prepare);
    assert.equal(requests.filter(row=>row.kind==='tts').at(-1).payload.text,paragraphs[0].text);
  });

  await t.test('editing a prepared script retains clarity without another understanding call, including saved drafts',async()=>{
    const before=counts(),text='[shouting]我爱你！\n[soft tone]我恨你。';
    const queued=await submit({text,inputMode:'literal',clarity:true}),done=await waitTask(queued.id);
    assert.equal(done.state,'done',done.message);assert.equal(done.clarity,true);assert.equal(done.audioProcessing.version,'clarity-v2');
    assert.equal(counts().prepare,before.prepare);assert.equal(requests.filter(row=>row.kind==='tts').at(-1).payload.text,text);
    const draft=await call(base+'/speech-draft','PUT',{paragraphs:[{id:'edited',speaker:'旁白',text,inputMode:'literal',clarity:true,voiceId:'',speed:1,volume:0}]});
    assert.equal(draft.paragraphs[0].clarity,true);assert.equal((await call(base+'/speech-draft')).paragraphs[0].clarity,true);
  });
});
