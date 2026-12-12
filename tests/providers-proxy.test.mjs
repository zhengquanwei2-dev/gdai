import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer,request as httpRequest} from 'node:http';
import {connect} from 'node:net';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

test('provider proxy independently routes model discovery, voices, chat, speech and images through immutable settings',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'moshu-proxy-'));process.env.MOSHU_DATA=dir;
  const store=await import('../server/store.mjs'),registry=await import('../server/provider-registry.mjs'),speech=await import('../server/speech.mjs');
  const {completion,worker}=await import('../server/providers.mjs'),{runImage}=await import('../integrations/images/engine.mjs');
  const {providerFetch}=await import('../server/provider-network.mjs');
  const sockets=new Set(),requests=[],tunnels=[];
  const audio=Buffer.alloc(44);audio.write('RIFF');audio.writeUInt32LE(36,4);audio.write('WAVE',8);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jcGQAAAAASUVORK5CYII=','base64');
  const upstream=createServer(async(req,res)=>{
    requests.push(req.url);res.setHeader('content-type','application/json');
    if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'one'}]}));
    if(req.url.startsWith('/model?'))return res.end(JSON.stringify({items:[{_id:'voice',title:'Voice'}]}));
    const input=JSON.parse(await new Response(req,{duplex:'half'}).text());
    if(req.url==='/v1/chat/completions')return res.end(JSON.stringify({choices:[{message:input.tools?{role:'assistant',tool_calls:[{id:'test',type:'function',function:{name:'connection_ok',arguments:'{}'}}]}:{role:'assistant',content:'OK'}}]}));
    if(req.url==='/v1/tts'){res.setHeader('content-type','audio/wav');return res.end(audio);}
    if(req.url==='/v1/images/generations')return res.end(JSON.stringify({data:[{b64_json:png.toString('base64')}]}));
    res.writeHead(404);res.end('{}');
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const proxy=createServer((req,res)=>{const path=new URL(req.url).pathname;const forwarded=httpRequest({host:'127.0.0.1',port:upstream.address().port,path,method:req.method,headers:req.headers},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res);});forwarded.on('error',()=>res.destroy());req.pipe(forwarded);});proxy.on('connect',(req,client,head)=>{
    tunnels.push(req.url);sockets.add(client);
    const target=connect(upstream.address().port,'127.0.0.1',()=>{client.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)target.write(head);client.pipe(target);target.pipe(client);});
    sockets.add(target);client.on('error',()=>{});target.on('error',()=>client.destroy());client.on('close',()=>{sockets.delete(client);target.destroy();});target.on('close',()=>sockets.delete(target));
  });proxy.listen(0,'127.0.0.1');await once(proxy,'listening');
  const api=createServer(async(req,res)=>{try{if(await registry.handleProviderApi(req,res,new URL(req.url,'http://localhost')))return;res.writeHead(404);res.end();}catch(e){res.writeHead(e.status||400,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}));}}).listen(0,'127.0.0.1');await once(api,'listening');
  t.after(async()=>{for(const socket of sockets)socket.destroy();for(const server of [upstream,proxy,api])server.closeAllConnections();await Promise.all([upstream,proxy,api].map(server=>new Promise(resolve=>server.close(resolve))));store.db.close();await rm(dir,{recursive:true,force:true,maxRetries:5});});
  const call=async(path,input,method='POST')=>{const r=await fetch('http://127.0.0.1:'+api.address().port+path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(input)});assert.ok(r.ok);return r.json();};
  const proxyUrl='http://127.0.0.1:'+proxy.address().port;
  const p=await call('/api/providers',{baseUrl:'http://offline-model.invalid/v1',proxyUrl,models:['one'],capabilities:['chat','image'],apiKey:'mock-proxy-key'});
  assert.equal(p.proxyUrl,proxyUrl);assert.equal((await registry.discoverModels(p.id)).state,'ready');
  const project=store.newProject('proxy');registry.updateModelDefaults({chat:{providerId:p.id,modelId:'one'},image:{providerId:p.id,modelId:'one'}});
  const snapshot=registry.captureModelSelection(project.id);await call('/api/providers/'+p.id,{proxyUrl:''},'PATCH');
  const config=registry.providerConfig(snapshot.chat,snapshot.chat.revision);assert.equal(config.proxyUrl,proxyUrl);
  assert.equal((await completion(config,{messages:[{role:'user',content:'test'}]})).content,'OK');
  assert.equal((await worker({op:'test',provider:config})).ready,true);
  const image=await runImage({engine:'model',prompt:'test'},{apiKey:config.apiKey,baseUrl:config.baseUrl,model:'one',modelProxyUrl:config.proxyUrl,proxyUrl:'http://127.0.0.1:1'});
  assert.equal(image.mime,'image/png');
  const fish=await call('/api/providers',{adapter:'fish-audio',baseUrl:'http://offline-fish.invalid/v1',proxyUrl,apiKey:'mock-fish'});
  assert.equal((await registry.listVoices(fish.id)).voices[0].id,'voice');
  registry.updateModelDefaults({speech:{providerId:fish.id,modelId:'s3-pro'}});
  const task=speech.submitSpeech(project.id,{text:'test',format:'wav'});let final;
  for(let i=0;i<100;i++){final=speech.listSpeechTasks(project.id).find(item=>item.id===task.id);if(final.state==='done'||final.state==='failed')break;await delay(20);}
  assert.equal(final.state,'done',final.message);assert.ok(tunnels.includes('offline-model.invalid:80'));assert.ok(tunnels.includes('offline-fish.invalid:80'));
  assert.ok(requests.includes('/v1/tts'));assert.ok(requests.includes('/v1/images/generations'));
  await assert.rejects(()=>providerFetch({proxyUrl:'http://127.0.0.1:1'},'http://offline-model.invalid/v1/models',{signal:AbortSignal.timeout(500)}),/代理/);
});
