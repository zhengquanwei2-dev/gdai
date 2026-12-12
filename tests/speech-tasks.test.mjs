import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

function wav(){const size=3200,bytes=Buffer.alloc(44+size);bytes.write('RIFF');bytes.writeUInt32LE(36+size,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(16000,24);bytes.writeUInt32LE(32000,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(size,40);return bytes;}
test('speech streams early, archives playable audio, snapshots models and supports isolated cancellation/retry',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'moshu-speech-'));process.env.MOSHU_DATA=dir;
 const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs'),speech=await import('../server/speech.mjs'),records=await import('../server/records.mjs');
 const requests=[],audio=wav();let mode='stream';
 const upstream=createServer(async(req,res)=>{
   if(req.url.startsWith('/model')){res.setHeader('content-type','application/json');return res.end(JSON.stringify({items:[{_id:'voice-one',title:'Voice one'}]}));}
   const payload=await new Response(req,{duplex:'half'}).json();requests.push({payload,model:req.headers.model,key:req.headers.authorization,path:req.url});
   if(mode==='error'){res.writeHead(401,{'content-type':'application/json'});return res.end('bad secret-value-fish');}
   if(mode==='bad-audio'){res.writeHead(200,{'content-type':'audio/wav'});return res.end('{"error":"upstream failed"}');}
   res.writeHead(200,{'content-type':'audio/wav'});res.write(audio.subarray(0,100));await delay(180);if(!res.destroyed)res.end(audio.subarray(100));
 }).listen(0,'127.0.0.1');await once(upstream,'listening');
 const origin='http://127.0.0.1:'+upstream.address().port;
 const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(await registry.handleProviderApi(req,res,url))return;if(await speech.handleSpeechApi(req,res,url.pathname))return;const record=url.pathname.match(/^\/api\/projects\/([^/]+)\/record$/);if(record&&await records.handleRecords(req,res,record[1],'record'))return;res.writeHead(404);res.end();}catch(e){res.writeHead(e.status||400,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}));}}).listen(0,'127.0.0.1');await once(server,'listening');
 const local='http://127.0.0.1:'+server.address().port;
 const call=async(path,method='GET',input)=>{const r=await fetch(local+path,{method,headers:{'content-type':'application/json'},body:input===undefined?undefined:JSON.stringify(input)});const value=await r.json();assert.ok(r.ok,value.error);return value;};
 const waitTask=async(id)=>{for(let i=0;i<100;i++){const v=await call(base+'/'+id);if(!['queued','running'].includes(v.state))return v;await delay(20);}throw Error('Speech did not finish');};
 t.after(async()=>{upstream.closeAllConnections();server.closeAllConnections();await Promise.all([new Promise(r=>upstream.close(r)),new Promise(r=>server.close(r))]);store.db.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});});
 const provider=await call('/api/providers','POST',{adapter:'fish-audio',baseUrl:origin+'/v1',name:'Fish',apiKey:'secret-value-fish'});
 await call('/api/model-defaults','PUT',{speech:{providerId:provider.id,modelId:'s3-pro'}});
 assert.equal((await call('/api/providers/'+provider.id+'/voices')).voices[0].id,'voice-one');
 const project=store.newProject('Speech test'),base='/api/projects/'+project.id+'/speech';
 const draft=await call(base+'-draft','PUT',{paragraphs:[{id:'one',speaker:'旁白',text:'草稿',voiceId:'voice-one',speed:1,volume:0}],modelSelection:{providerId:provider.id,modelId:'s3-pro'}});
 assert.equal(draft.revision,1);assert.equal((await call(base+'-draft')).paragraphs[0].text,'草稿');
 const conflict=await fetch(local+base+'-draft',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({paragraphs:[],baseRevision:0})});assert.equal(conflict.status,409);
 const first=await call(base,'POST',{text:'正常配音测试',voiceId:'voice-one',format:'wav',volume:2,speed:1.1,requestId:'speech-one'});
 assert.equal((await call(base,'POST',{text:'ignored duplicate',requestId:'speech-one'})).id,first.id);
 const response=await fetch(local+first.audioUrl),reader=response.body.getReader();
 const early=await reader.read();assert.ok(early.value.length);assert.equal((await call(base+'/'+first.id)).state,'running');
 const deletion=await fetch(local+'/api/projects/'+project.id+'/record',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({confirm:project.id})});assert.equal(deletion.status,409);
 const result=[];result.push(early.value);for(;;){const next=await reader.read();if(next.done)break;result.push(next.value);}assert.equal(Buffer.concat(result).length,audio.length);
 const done=await waitTask(first.id);assert.equal(done.state,'done');assert.ok(done.assetId);
 assert.deepEqual(requests[0].payload.prosody,{speed:1.1,volume:2});assert.equal(requests[0].model,'s3-pro');assert.equal(requests[0].path,'/v1/tts');
 const range=await fetch(local+done.audioUrl,{headers:{Range:'bytes=0-43'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,44);
 const a=await call(base,'POST',{text:'停止这段',format:'wav'}),b=await call(base,'POST',{text:'保留这段',format:'wav'}),queued=await call(base,'POST',{text:'排队取消',format:'wav'});
 await call(base+'/'+queued.id+'/stop','POST',{});await call(base+'/'+a.id+'/stop','POST',{});
 assert.equal((await waitTask(a.id)).state,'stopped');assert.equal((await waitTask(b.id)).state,'done');assert.equal((await waitTask(queued.id)).state,'stopped');
 assert.ok(!requests.some(r=>r.payload.text==='排队取消'));
 mode='error';const bad=await call(base,'POST',{text:'故障测试',format:'wav'});const failed=await waitTask(bad.id);assert.equal(failed.state,'failed');assert.ok(!failed.message.includes('secret-value-fish'));
 mode='stream';await call('/api/providers/'+provider.id,'PATCH',{apiKey:'changed-fish-key'});await call(base+'/'+bad.id+'/retry','POST',{});assert.equal((await waitTask(bad.id)).state,'done');assert.equal(requests.at(-1).key,'Bearer secret-value-fish');
 assert.equal((await call(base)).tasks.length,5);assert.equal(store.project(project.id).speechTasks.length,5);
 const openai=await call('/api/providers','POST',{baseUrl:origin+'/v1',name:'OpenAI speech',models:['tts-model'],capabilities:['speech']});
 const alternate=await call(base,'POST',{text:'标准协议',format:'wav',voiceId:'alloy',modelSelection:{providerId:openai.id,modelId:'tts-model'}});
 assert.equal((await waitTask(alternate.id)).state,'done');assert.equal(requests.at(-1).path,'/v1/audio/speech');assert.equal(requests.at(-1).payload.input,'标准协议');assert.equal(requests.at(-1).payload.voice,'alloy');
 mode='bad-audio';const invalid=await call(base,'POST',{text:'伪装音频',format:'wav'});
 const rejected=await fetch(local+invalid.audioUrl);assert.ok([409,502].includes(rejected.status));assert.match((await rejected.json()).error,/格式/);
 assert.equal((await waitTask(invalid.id)).state,'failed');assert.equal((await call(base+'/'+invalid.id)).assetId,null);
});
