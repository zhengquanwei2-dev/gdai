import http from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import {WebSocket,WebSocketServer} from 'ws';
import {handleImageWorkbench,handleImageUpgrade} from '../index.mjs';
import {runImage} from '../engine.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=','base64');
const id='example-output';
const info=Object.fromEntries(['CLIPTextEncode','EmptyLatentImage','LoadImage','ImageScale','VAEEncode','VAEDecode','SaveImage'].map(k=>[k,{}]));
info.CheckpointLoaderSimple={input:{required:{ckpt_name:[['sdxl.safetensors']]}}};
info.KSampler={input:{required:{sampler_name:[['euler']],scheduler:[['normal']]}}};

test('restored Comfy receipt retrieves the existing image without submitting another GPU job', async t => {
  const seen=[];
  const remote=http.createServer((req,res)=>{
    seen.push([req.method,req.url]);
    if(req.url==='/history/'+id)return res.end(JSON.stringify({[id]:{status:{completed:true},outputs:{7:{images:[{filename:'done.png'}]}}}}));
    if(req.url.startsWith('/view?'))return res.end(png);
    res.writeHead(404);res.end();
  });
  remote.listen(0,'127.0.0.1');await once(remote,'listening');
  t.after(()=>{remote.closeAllConnections();remote.close();});
  const receipt={promptId:id,engine:'comfy',mode:'generate'};
  const result=await runImage({engine:'comfy',prompt:'A cup'}, {comfyUrl:'http://127.0.0.1:'+remote.address().port,proxyUrl:'',receipt});
  assert.equal(result.metadata.promptId,id);
  assert.deepEqual(result.buffer,png);
  assert.deepEqual(seen.map(([method])=>method),['GET','GET']);
});

test('infinite canvas submits through the configured endpoint, streams events and archives its output',async t=>{
  const remote=http.createServer(async(req,res)=>{
    if(req.url==='/object_info')return res.end(JSON.stringify(info));
    if(req.url==='/prompt'){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const payload=JSON.parse(Buffer.concat(chunks));
      assert.equal(payload.prompt['2']._meta.title,'prompt');
      return res.end(JSON.stringify({prompt_id:id}));
    }
    if(req.url==='/history/'+id)return res.end(JSON.stringify({[id]:{status:{completed:true},outputs:{'7':{images:[{type:'output',subfolder:'Moshu',filename:'test.png'}]}}}}));
    if(req.url.startsWith('/view?'))return res.end(png);
    res.writeHead(404);res.end();
  });
  const ws=new WebSocketServer({noServer:true});
  remote.on('upgrade',(req,socket,head)=>ws.handleUpgrade(req,socket,head,client=>client.send('ready')));
  remote.listen(0,'127.0.0.1');await once(remote,'listening');
  const root='http://127.0.0.1:'+remote.address().port;
  const saved=Promise.withResolvers();
  const ctx={comfyUrl:root,proxyUrl:'',projectExists:id=>id==='studio1',async saveImage(asset){saved.resolve(asset);return {id:'a',url:'/a'};}};
  const local=http.createServer(async(req,res)=>{if(!await handleImageWorkbench(req,res,ctx))res.end();});
  local.on('upgrade',(req,socket,head)=>{if(!handleImageUpgrade(req,socket,head,ctx))socket.destroy();});
  local.listen(0,'127.0.0.1');await once(local,'listening');
  t.after(()=>{for(const client of ws.clients)client.terminate();ws.close();remote.closeAllConnections();local.closeAllConnections();local.close();remote.close();});
  const base='http://127.0.0.1:'+local.address().port+'/studio/comfy';
  const bootstrap=await (await fetch(base+'/bootstrap')).json();
  assert.equal(bootstrap.online,true);
  assert.equal(bootstrap.workflows[1].json[8]._meta.title,'ref_image_01');
  const payload={prompt:bootstrap.workflows[0].json};
  payload.prompt[2].inputs.text='Test cup';
  const endpoint=base+'/remote/studio1';
  const browser=new WebSocket(endpoint.replace('http:','ws:')+'/ws?clientId=test');
  const [event]=await once(browser,'message');assert.equal(event.toString(),'ready');browser.close();
  const response=await fetch(endpoint+'/prompt',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  assert.deepEqual(await response.json(),{prompt_id:id});
  const asset=await saved.promise;
  assert.equal(asset.projectId,'studio1');assert.equal(asset.prompt,'Test cup');assert.equal(asset.mime,'image/png');assert.equal(asset.metadata.promptId,id);assert.deepEqual(asset.buffer,png);
});

