import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const wav=()=>{const b=Buffer.alloc(4096);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);return b;};
const wait=async check=>{for(let i=0;i<200;i++){const value=await check();if(value)return value;await delay(15);}throw Error('Timed out waiting for speech');};
function readZip(buffer){
 const end=buffer.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));assert.ok(end>0);
 const count=buffer.readUInt16LE(end+10);let offset=buffer.readUInt32LE(end+16);const entries=new Map();
 for(let i=0;i<count;i++){
  assert.equal(buffer.readUInt32LE(offset),0x02014b50);const length=buffer.readUInt16LE(offset+28),size=buffer.readUInt32LE(offset+24),start=buffer.readUInt32LE(offset+42);
  const name=buffer.subarray(offset+46,offset+46+length).toString();assert.equal(buffer.readUInt32LE(start),0x04034b50);
  const content=start+30+buffer.readUInt16LE(start+26)+buffer.readUInt16LE(start+28);entries.set(name,buffer.subarray(content,content+size));
  offset+=46+length+buffer.readUInt16LE(offset+30)+buffer.readUInt16LE(offset+32);
 }return entries;
}

test('persistent speech batches preserve all paragraphs, reuse successes, retry failures, paginate and export ordered media',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'moshu-speech-batches-'));process.env.MOSHU_DATA=dir;
 const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs'),speech=await import('../server/speech.mjs'),assets=await import('../server/asset-api.mjs');
 const requests=[],audio=wav();let failOnce=true,hold=false;
 const upstream=createServer(async(req,res)=>{
   const input=await new Response(req,{duplex:'half'}).json();requests.push({text:input.text,key:req.headers.authorization});
   if(input.text==='第二段'&&failOnce){failOnce=false;res.writeHead(503);res.end('fixture failure');return;}
   res.writeHead(200,{'content-type':'audio/wav'});res.write(audio.subarray(0,100));
   while(hold&&!res.destroyed)await delay(20);
   await delay(60);if(!res.destroyed)res.end(audio.subarray(100));
 }).listen(0,'127.0.0.1');await once(upstream,'listening');
 const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(await registry.handleProviderApi(req,res,url))return;if(await speech.handleSpeechApi(req,res,url.pathname))return;res.writeHead(404);res.end();}catch(error){if(res.headersSent)return res.destroy();res.writeHead(error.status||400,{'content-type':'application/json'});res.end(JSON.stringify({error:error.message}));}}).listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 const call=async(path,method='GET',body)=>{const response=await fetch(origin+path,{method,headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json();assert.ok(response.ok,data.error);return data;};
 t.after(async()=>{hold=false;await wait(()=>!store.db.prepare("SELECT 1 FROM speech_tasks WHERE state IN ('running','queued')").get());upstream.closeAllConnections();server.closeAllConnections();await Promise.all([new Promise(r=>upstream.close(r)),new Promise(r=>server.close(r))]);store.db.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});});
 const provider=await call('/api/providers','POST',{adapter:'fish-audio',baseUrl:'http://127.0.0.1:'+upstream.address().port,name:'Fixture',apiKey:'batch-original'});
 const project=store.newProject('batch test'),base='/api/projects/'+project.id,modelSelection={providerId:provider.id,modelId:'s3-pro'};
 const paragraphs=['第一段','第二段','第三段'].map((text,i)=>({id:'p'+i,speaker:'角色'+i,text,voiceId:'voice',speed:1,volume:0}));
 const input={paragraphs,modelSelection,format:'wav',requestId:'whole-script'};
 const batch=await call(base+'/speech-batches','POST',input);
 assert.equal(batch.items.length,3);assert.equal(store.db.prepare('SELECT count(*) AS n FROM speech_tasks').get().n,3,'all paragraphs exist before client can navigate');
 assert.equal((await call(base+'/speech-batches','POST',input)).id,batch.id);
 await call('/api/providers/'+provider.id,'PATCH',{apiKey:'batch-changed'});
 const done=await wait(async()=>{const b=await call(base+'/speech-batches/'+batch.id);return b.counts.queued+b.counts.running===0?b:null;});
 assert.equal(done.counts.done,2);assert.equal(done.counts.failed,1);assert.ok(requests.every(r=>r.key==='Bearer batch-original'));
 await call(base+'/speech-batches/'+batch.id+'/retry','POST',{});
 const recovered=await wait(async()=>{const b=await call(base+'/speech-batches/'+batch.id);return b.state==='done'?b:null;});
 assert.equal(requests.filter(r=>r.text==='第一段').length,1);assert.equal(requests.filter(r=>r.text==='第三段').length,1);assert.equal(requests.filter(r=>r.text==='第二段').length,2);
 assert.equal(requests.at(-1).key,'Bearer batch-original','retry uses committed provider revision');
 const zipResponse=await fetch(origin+recovered.exportUrl);assert.equal(zipResponse.status,200);
 const zip=readZip(Buffer.from(await zipResponse.arrayBuffer()));assert.deepEqual(zip.get('001.wav'),audio);assert.deepEqual(zip.get('003.wav'),audio);
 const manifest=JSON.parse(zip.get('manifest.json'));assert.deepEqual(manifest.items.map(i=>i.text),paragraphs.map(p=>p.text));assert.match(zip.get('播放顺序.m3u8').toString(),/001.wav\n002.wav\n003.wav/);
 const firstPage=await call(base+'/speech?limit=2&purpose=voiceover');assert.equal(firstPage.tasks.length,2);assert.ok(firstPage.nextCursor);
 const nextPage=await call(base+'/speech?limit=2&purpose=voiceover&cursor='+firstPage.nextCursor);assert.equal(nextPage.tasks.length,1);assert.equal(new Set([...firstPage.tasks,...nextPage.tasks].map(t=>t.id)).size,3);
 await call('/api/providers/'+provider.id,'PATCH',{apiKey:'batch-original'});
 // Reuse requires the same immutable provider revision, so keep the original
 // global selection snapshot by creating a new batch before any more edits.
 const currentBatch=await call(base+'/speech-batches','POST',{...input,requestId:'current-version',paragraphs:paragraphs.map((p,i)=>({...p,taskId:recovered.items[i].taskId}))});
 const currentDone=await wait(async()=>{const b=await call(base+'/speech-batches/'+currentBatch.id);return b.state==='done'?b:null;});
 const beforeReuse=requests.length;
 const reused=await call(base+'/speech-batches','POST',{...input,requestId:'reused-successes',paragraphs:paragraphs.map((p,i)=>({...p,taskId:currentDone.items[i].taskId}))});
 assert.equal(reused.state,'done');await delay(30);assert.equal(requests.length,beforeReuse,'unchanged successful segments must not incur another request');
 assets.deleteAsset(project.id,currentDone.items[0].task.assetId);
 const missing=await call(base+'/speech/'+currentDone.items[0].taskId);assert.equal(missing.state,'missing');assert.equal(missing.audioUrl,undefined);assert.equal(missing.assetUrl,undefined);
 const missingBatch=await call(base+'/speech-batches/'+currentBatch.id);assert.equal(missingBatch.counts.missing,1);assert.equal(missingBatch.exportUrl,null);
 assert.equal((await fetch(origin+base+'/speech-batches/'+currentBatch.id+'/export')).status,409);
 const preset=await call('/api/speech-voice-presets','POST',{projectId:project.id,name:'播报员',voiceId:'voice',speed:1,volume:0,modelSelection});
 assert.equal((await call('/api/speech-voice-presets')).presets[0].id,preset.id);
 await call('/api/speech-voice-presets/'+preset.id,'DELETE');assert.equal((await call('/api/speech-voice-presets')).presets.length,0);
 hold=true;const beforeHeld=requests.length;
 const stopped=await call(base+'/speech-batches','POST',{...input,requestId:'stop-entire-batch'});
 await wait(()=>requests.length>beforeHeld&&store.db.prepare("SELECT 1 FROM speech_tasks WHERE state='running'").get());
 const beforeStop=requests.length;await call(base+'/speech-batches/'+stopped.id+'/stop','POST',{});hold=false;
 await wait(async()=>{const b=await call(base+'/speech-batches/'+stopped.id);return !b.counts.running&&!b.counts.queued;});
 assert.equal(requests.length,beforeStop,'cancelled queued paragraphs must never reach upstream');
 assert.deepEqual(await readdir(join(store.projectDir(project.id),'speech-tmp')),[],'completed and cancelled spools are cleaned');
 const sample=store.db.prepare('SELECT * FROM speech_tasks WHERE id=?').get(recovered.items[0].taskId),queuedId=store.id(),runningId=store.id(),at=store.now();
 for(const [taskId,state] of [[queuedId,'queued'],[runningId,'running']])store.db.prepare('INSERT INTO speech_tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId,project.id,taskId,state,state,'',sample.params,null,at,at);
 const beforeRecovery=requests.length;speech.recoverSpeech();
 await wait(()=>store.single('tasks',queuedId)||store.db.prepare('SELECT state FROM speech_tasks WHERE id=?').get(queuedId).state==='done');
 assert.equal(store.db.prepare('SELECT state FROM speech_tasks WHERE id=?').get(runningId).state,'failed');
 assert.equal(requests.length,beforeRecovery+1,'restart resumes only never-submitted queued rows');
});
