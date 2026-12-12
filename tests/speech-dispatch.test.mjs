import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';

async function wait(check){for(let i=0;i<250;i++){const result=await check();if(result)return result;await delay(20);}throw Error('Speech dispatch fixture timed out');}

test('conversation speech dispatch carries direction scripts once, validates execution and preserves literal shortcuts',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'moshu-speech-dispatch-'));process.env.MOSHU_DATA=directory;
  const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs'),{submit,stopTask}=await import('../server/tasks.mjs');
  const speech=await import('../server/speech.mjs'),{schedulerState}=await import('../server/resource-queue.mjs');
  const audio=await readFile(new URL('./fixtures/speech-tone.mp3',import.meta.url));
  let fallback=false,requests=[];
  const defaultDirection={kind:'speech',prompt:'[shouting]我爱你！[break][soft tone]我恨你。',voiceId:'fixture-user-voice',speechSpeed:1.1,speechVolume:2,
    speechSummary:'前句大声表达，停顿后后句轻声。',speechWarnings:['局部语气由模型演绎，不能保证精确分贝。']};
  let direction={...defaultDirection};
  const upstream=createServer(async(req,res)=>{
    try {
      const body=await new Response(req,{duplex:'half'}).json(),kind=req.url.endsWith('/chat/completions')?'model':'speech';
      requests.push({kind,body,path:req.url,model:req.headers.model});
      if(kind==='speech'){
        res.writeHead(200,{'Content-Type':'audio/mpeg'});res.end(audio);return;
      }
      if(fallback&&body.tools){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'tools are not supported'}}));return;}
      const message=fallback?{role:'assistant',content:JSON.stringify({...direction,kind:undefined,steps:['speech']})}:
        {role:'assistant',content:null,tool_calls:[{id:'dispatch-speech',type:'function',function:{name:'dispatch_task',arguments:JSON.stringify(direction)}}]};
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({choices:[{message,finish_reason:message.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:50,completion_tokens:30}}));
    }catch(error){if(!res.destroyed){res.writeHead(500);res.end(error.message);}}
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const base='http://127.0.0.1:'+upstream.address().port+'/v1';
  const api=createServer(async(req,res)=>{try{if(await registry.handleProviderApi(req,res,new URL(req.url,'http://localhost')))return;res.writeHead(404);res.end('{}');}catch(error){res.writeHead(error.status||400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error.message}));}}).listen(0,'127.0.0.1');await once(api,'listening');
  const call=async(path,method,input)=>{const response=await fetch('http://127.0.0.1:'+api.address().port+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),data=await response.json();assert.ok(response.ok,data.error);return data;};
  t.after(async()=>{
    for(const row of store.db.prepare("SELECT id,projectId FROM tasks WHERE state IN ('queued','running')").all())stopTask(row.projectId,row.id);
    await wait(()=>schedulerState().running===0);
    upstream.closeAllConnections();api.closeAllConnections();await Promise.all([new Promise(resolve=>upstream.close(resolve)),new Promise(resolve=>api.close(resolve))]);
    store.db.close();await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  });
  const chat=await call('/api/providers','POST',{name:'Fixture routing',baseUrl:base,models:['fixture-chat'],capabilities:['chat'],apiKey:'fixture-chat-key'});
  const fish=await call('/api/providers','POST',{name:'Fixture Fish',baseUrl:base,adapter:'fish-audio',apiKey:'fixture-fish-key'});
  const standard=await call('/api/providers','POST',{name:'Fixture standard speech',baseUrl:base,models:['standard-tts'],capabilities:['speech']});
  await call('/api/model-defaults','PUT',{chat:{providerId:chat.id,modelId:'fixture-chat'},speech:{providerId:fish.id,modelId:'s3-pro'}});
  async function run(content,extra={}){
    const project=store.newProject('Speech dispatch fixture');
    const queued=submit(project.id,{mode:'auto',content,...extra});
    const done=await wait(()=>{const row=store.single('tasks',queued.id);return ['queued','running'].includes(row.state)?null:store.publicTask(row);});
    const answer=store.db.prepare("SELECT content FROM messages WHERE taskId=? AND role='assistant'").get(queued.id)?.content;
    return {project,done,answer};
  }
  const modelRequests=()=>requests.filter(row=>row.kind==='model'),speechRequests=()=>requests.filter(row=>row.kind==='speech');

  await t.test('one dispatch request produces the Fish direction script, voice and parameters without another preparation request',async()=>{
    requests=[];direction={...defaultDirection};
    const {project,done,answer}=await run('帮我配音：他先大声地说我爱你，然后小声地说我恨你，音色编号 fixture-user-voice。');
    assert.equal(done.state,'done',done.message);assert.equal(modelRequests().length,1);assert.equal(speechRequests().length,1);
    const request=modelRequests()[0].body,schema=request.tools.find(tool=>tool.function.name==='dispatch_task').function.parameters;
    for(const key of ['speechSpeed','speechVolume','speechSummary','speechWarnings','voiceId'])assert.ok(schema.properties[key],key);
    assert.match(request.messages[0].content,/\[shouting\]/);assert.match(request.messages[0].content,/\[soft tone\]/);
    const tts=speechRequests()[0];assert.equal(tts.path,'/v1/tts');assert.equal(tts.model,'s3-pro');
    assert.equal(tts.body.text,direction.prompt);assert.equal(tts.body.reference_id,direction.voiceId);assert.deepEqual(tts.body.prosody,{speed:1.1,volume:2});
    const child=speech.listSpeechTasks(project.id)[0];assert.equal(child.preparation.summary,direction.speechSummary);assert.deepEqual(child.preparation.warnings,direction.speechWarnings);
    assert.equal(child.preparedText,direction.prompt);assert.equal(done.speechTask.state,'done');assert.match(answer,/不能保证精确分贝/);
  });

  await t.test('models without tool support retain voice and direction fields in compatibility dispatch',async()=>{
    fallback=true;requests=[];direction={...defaultDirection,speechSpeed:0.8,speechVolume:-2,voiceId:'fallback-explicit-voice'};
    try{
      const {done}=await run('请把这段台词配音，先喊出我爱你，再轻声说我恨你，音色编号 fallback-explicit-voice。');
      assert.equal(done.state,'done',done.message);assert.equal(modelRequests().length,2);assert.equal(speechRequests().length,1);
      assert.ok(modelRequests()[0].body.tools);assert.equal(modelRequests()[1].body.tools,undefined);
      const tts=speechRequests()[0].body;assert.equal(tts.text,direction.prompt);assert.equal(tts.reference_id,'fallback-explicit-voice');assert.deepEqual(tts.prosody,{speed:0.8,volume:-2});
    }finally{fallback=false;}
  });

  await t.test('a simple literal voice greeting still reaches speech without any text-model call',async()=>{
    requests=[];
    const {done}=await run('请用语音说一句你好');
    assert.equal(done.state,'done',done.message);assert.equal(modelRequests().length,0);assert.equal(speechRequests().length,1);
    assert.equal(speechRequests()[0].body.text,'你好');assert.deepEqual(speechRequests()[0].body.prosody,{speed:1,volume:0});
  });

  await t.test('invalid model-generated prosody and voice IDs fail before requesting speech',async()=>{
    for(const invalid of [{speechSpeed:3},{speechSpeed:'fast'},{speechVolume:20},{speechVolume:'loud'},{voiceId:'invalid\nvoice'}]){
      requests=[];direction={...defaultDirection,...invalid};
      const {done}=await run('把台词演绎出来：我爱你，然后我恨你。');
      assert.equal(done.state,'failed',JSON.stringify(invalid));assert.equal(speechRequests().length,0);
      assert.match(done.message,/语速|音量|声音编号/);
    }
  });

  await t.test('unverified engines reject direction tags before synthesis and disclose limitations for clean speech',async()=>{
    const selection={speech:{providerId:standard.id,modelId:'standard-tts'}};
    requests=[];direction={...defaultDirection};
    const rejected=await run('把我爱你说得大声一点，然后把我恨你轻声说出来。',{modelSelection:selection});
    assert.equal(rejected.done.state,'failed');assert.match(rejected.done.message,/不支持.*标签/);assert.equal(speechRequests().length,0);
    assert.match(modelRequests()[0].body.messages[0].content,/未验证支持情绪标签/);
    requests=[];direction={...defaultDirection,prompt:'我爱你。我恨你。',speechVolume:0,speechWarnings:[]};
    const clean=await run('为我读出我爱你、我恨你两句话。',{modelSelection:selection});
    assert.equal(clean.done.state,'done',clean.done.message);assert.equal(modelRequests().length,1);assert.equal(speechRequests().length,1);
    assert.equal(speechRequests()[0].path,'/v1/audio/speech');assert.equal(speechRequests()[0].body.input,direction.prompt);
    assert.match(clean.answer,/未验证支持情绪或局部演绎控制/);
  });
});
