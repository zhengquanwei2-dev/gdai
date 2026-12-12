import {inpaintWorkflow} from './inpaint.mjs';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {resolve, sep, extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
import {HttpsProxyAgent} from 'https-proxy-agent';
import {setTimeout as delay} from 'node:timers/promises';
import {catalog, comfy, imageSettings, withImageSettings, graph, imageType} from './engine.mjs';
import {realmApi,reply,readBody,checkedProject} from './realm.mjs';
import {randomUUID} from 'node:crypto';
import {scheduleResource} from '../../server/resource-queue.mjs';
import {
  TASK_CREDIT_COSTS,
  ensureQuotaAccount,
  releaseCredits,
  reserveCredits,
  settleCredits,
} from '../../server/domains/billing.mjs';
export {runImage,imageStatus} from './engine.mjs';

const publicDir=fileURLToPath(new URL('../../public/',import.meta.url));
const mime={'.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.wasm':'application/wasm','.woff2':'font/woff2','.ttf':'font/ttf','.woff':'font/woff','.json':'application/json','.html':'text/html','.ico':'image/x-icon','.mp4':'video/mp4','.gif':'image/gif'};
function serve(req,res,root,relative) {
  const file=resolve(root,relative||'index.html');
  if(!file.startsWith(root+sep)){reply(res,400,{error:'无效的路径。'});return;}
  if(!existsSync(file)||!statSync(file).isFile()){reply(res,404,{error:'文件不存在。'});return;}
  const ext=extname(file);
  res.writeHead(200,{'Content-Type':(mime[ext]||'application/octet-stream')+(['.html','.js','.css','.json'].includes(ext)?'; charset=utf-8':''),'Content-Length':statSync(file).size,'Cache-Control':ext==='.html'?'no-store':'private, max-age=1800'});
  if(req.method==='HEAD')res.end();else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}
function workflows(checkpoint){
  const list=['t2i','i2i'].map(category=>{
    const edit=category==='i2i';
    const g=graph({width:768,height:768,steps:20,seed:124,denoise:.6,prompt:'',negativePrompt:''},checkpoint||'',edit?'reference.png':'');
    g[2]._meta.title='prompt';g[3]._meta.title='neg_prompt';g[5]._meta.title='seed';g[7]._meta.title='output_image';
    if(edit)g[8]._meta.title='ref_image_01';
    const sizeNode=edit?g[9]:g[4];
    for(const [key,id] of [['width','10'],['height','11']]){g[id]={class_type:'PrimitiveInt',inputs:{value:768},_meta:{title:key}};sizeNode.inputs[key]=[id,0];}
    return {id:'moshu-'+category,name:edit?'SDXL 参考图编辑':'SDXL 文生图',category,json:g,createdAt:0,isDefault:true};
  });
  return [...list, inpaintWorkflow(list[1].json)].map(item=>({
    ...item,
    requiresCheckpoint:!checkpoint,
    ...(!checkpoint?{setupMessage:'内置工作流已保留。连接 ComfyUI 后，请在模型节点选择已安装的 SDXL 或 SD1.5 模型。'}:{}),
  }));
}
const pendingCanvas = new Map();
export function hasPendingCanvas(projectId){ return (pendingCanvas.get(projectId) || 0)>0; }
function trackCanvas(projectId) {
  pendingCanvas.set(projectId,(pendingCanvas.get(projectId)||0)+1);
  return () => {
    const remaining=pendingCanvas.get(projectId)-1;
    if(remaining) pendingCanvas.set(projectId,remaining); else pendingCanvas.delete(projectId);
  };
}
async function archivePrompt(ctx,projectId,id,prompt,ledgerId=null) {
  const deadline=Date.now()+20*60000;
  try {
    while(Date.now()<deadline){
      await delay(2300);
      let item;
      try{const response=await comfy('/history/'+encodeURIComponent(id));if(!response.ok)continue;item=(await response.json())[id];}catch{continue;}
      if(!item)continue;
      if(item.status?.status_str==='error'){
        if(ledgerId){try{releaseCredits({ledgerId,reason:'ComfyUI 工作流执行失败，已退回预占积分'});}catch{}}
        return;
      }
      const outputs=Object.values(item.outputs||{}).flatMap(n=>n.images||[]).filter(f=>f.type==='output');
      if(!outputs.length){
        if(item.status?.completed){
          if(ledgerId){try{settleCredits({ledgerId,metadata:{studio:'comfy-canvas',promptId:id}});}catch{}}
          return;
        }
        continue;
      }
      for(const file of outputs){
        const response=await comfy('/view?'+new URLSearchParams({filename:file.filename,subfolder:file.subfolder||'',type:'output'}));
        if(!response.ok)throw new Error('下载画布成品失败。');
        const buffer=Buffer.from(await response.arrayBuffer()),[mime,extension]=imageType(buffer);
        await ctx.saveImage({projectId,prompt,engine:'comfy',buffer,mime,name:'canvas-'+id.slice(0,8)+'-'+file.filename.replace(/[^\w.-]/g,'_'),metadata:{engine:'comfy',source:'infinite-canvas',promptId:id,extension}});
      }
      if(ledgerId){try{settleCredits({ledgerId,metadata:{studio:'comfy-canvas',promptId:id,outputs:outputs.length}});}catch{}}
      return;
    }
    if(ledgerId){try{releaseCredits({ledgerId,reason:'ComfyUI 画布等待超时，已退回预占积分'});}catch{}}
  } catch (err) {
    if(ledgerId){try{releaseCredits({ledgerId,reason:'ComfyUI 作品归档异常，已退回预占积分'});}catch{}}
    throw err;
  }
}
const remoteRoute=/^\/studio\/comfy\/remote\/([\w-]+)(\/.*)$/;
const getRoutes=/^\/(?:object_info(?:\/[\w .:%-]+)?|system_stats|queue|prompt|history(?:\/[\w-]+)?|view|features|extensions|models(?:\/[\w-]+)?|embeddings)$/;
const postRoutes=new Set(['/prompt','/upload/image','/upload/mask','/queue','/interrupt']);
async function proxy(req,res,url,ctx,m) {
  const projectId=checkedProject(m[1],ctx),path=m[2].replace(/^\/api\//,'/');
  if(!((req.method==='GET' && getRoutes.test(path)) || (req.method==='POST' && postRoutes.has(path)))){
    return reply(res,404,{error:'不支持的 ComfyUI 接口。'});
  }
  const submitted=req.method==='POST' && path==='/prompt';
  const finishRequest=submitted?trackCanvas(projectId):null;
  let ledgerHold=null;
  let ledgerHandedOff=false;
  try {
  const body=req.method==='POST'?await readBody(req):undefined;
  if(submitted && ctx.userId && process.env.MOSHU_BILLING_ENFORCE!=='0'){
    ledgerHold=reserveCredits({
      userId:ctx.userId,
      projectId,
      taskId:null,
      amount:TASK_CREDIT_COSTS.comfy??20,
      reason:'ComfyUI 工作流画布执行',
      idempotencyKey:'comfy-canvas:'+randomUUID(),
      metadata:{studio:'comfy-canvas'},
    });
  }
  const execute=async()=>{
  if(res.destroyed)return;
  const response=await comfy(path+url.search,{method:req.method,body,headers:req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{},signal:AbortSignal.timeout(90000)});
  const buffer=Buffer.from(await response.arrayBuffer());
  let archive;
  if(req.method==='POST' && path==='/prompt' && response.ok){
    const id=JSON.parse(buffer).prompt_id;
    const graph=JSON.parse(body).prompt||{};
    const textNode=Object.values(graph).find(n=>n?._meta?.title==='prompt');
    const prompt=textNode?.inputs?.text || textNode?.inputs?.value || '无限画布';
    if(id) {
      ledgerHandedOff=true;
      archive=()=>archivePrompt(ctx,projectId,id,String(prompt),ledgerHold?.ledgerId||null).catch(e=>console.error('画布作品归档失败',id,e.message));
    } else if(ledgerHold?.ledgerId) {
      ledgerHandedOff=true;
      try{settleCredits({ledgerId:ledgerHold.ledgerId,metadata:{studio:'comfy-canvas'}});}catch{}
    }
  } else if(submitted && ledgerHold?.ledgerId && !response.ok) {
    ledgerHandedOff=true;
    try{releaseCredits({ledgerId:ledgerHold.ledgerId,reason:'ComfyUI 提交失败，退回预占积分'});}catch{}
  }
  res.writeHead(response.status,{'Content-Type':response.headers.get('content-type')||'application/octet-stream','Cache-Control':'no-store'});res.end(buffer);
  // The browser receives the remote receipt immediately. The shared slot stays
  // occupied while ComfyUI is running and its outputs are being saved.
  if(archive)await archive();
  };
  const userId=ctx.userId||'';
  const userLimit=userId?Number(ensureQuotaAccount(userId)?.maxConcurrentTasks||0):0;
  if(submitted)await scheduleResource('canvas:'+randomUUID(),['comfy:'+(ctx.comfyUrl||'legacy')],()=>withImageSettings(ctx,execute),undefined,{userId,userLimit});
  else await execute();
  } catch (err) {
    if(ledgerHold?.ledgerId && !ledgerHandedOff){
      try{releaseCredits({ledgerId:ledgerHold.ledgerId,reason:'ComfyUI 请求异常，已退回预占积分'});}catch{}
    }
    throw err;
  } finally {finishRequest?.();}
}
export async function handleImageWorkbench(req,res,ctx={}){
  return withImageSettings(ctx,()=>handleRequest(req,res,ctx));
}
async function handleRequest(req,res,ctx){
  const url=new URL(req.url,'http://localhost');
  if(!/^\/studio\/(?:model|comfy)(?:\/|$)/.test(url.pathname))return false;
  try{
    const engine=url.pathname.split('/')[2];
    if(url.pathname==='/studio/'+engine){
      res.writeHead(302,{Location:url.pathname+'/'+url.search});res.end();return true;
    }
    if(url.pathname.startsWith('/studio/model/api/')){await realmApi(req,res,url,ctx);return true;}
    if(url.pathname==='/studio/model/settings'){reply(res,200,{model:imageSettings().model});return true;}
    const m=url.pathname.match(remoteRoute);
    if(m){await proxy(req,res,url,ctx,m);return true;}
    if(url.pathname==='/studio/comfy/network-ip'){reply(res,200,{ip:'127.0.0.1'});return true;}
    if(url.pathname==='/studio/comfy/bootstrap'){
      try{
        const cap=await catalog(AbortSignal.timeout(10000),{refresh:url.searchParams.get('refresh')==='1'});
        reply(res,200,{online:true,...cap,workflows:workflows(cap.checkpoint)});
      }catch(error){
        reply(res,200,{online:false,error:error.message,checkpoint:null,checkpoints:[],nodeTypes:[],
          templateError:'连接 ComfyUI 并选择已安装的模型后可运行内置工作流。',workflows:workflows(null)});
      }
      return true;
    }
    if(url.pathname==='/studio/comfy/'){
      res.writeHead(302,{Location:'/studio/comfy/canvas'+url.search});res.end();return true;
    }
    if(!['GET','HEAD'].includes(req.method)){reply(res,405,{error:'不支持的请求方式。'});return true;}
    const root=resolve(publicDir,'image-'+engine);
    serve(req,res,root,decodeURIComponent(url.pathname.slice(('/studio/'+engine+'/').length)));
  }catch(e){
    if(!res.headersSent)reply(res,e.status||400,{error:e.message});else res.destroy();
  }
  return true;
}
const wss=new WebSocketServer({noServer:true,perMessageDeflate:false});
export function handleImageUpgrade(req,socket,head,ctx={}){
  return withImageSettings(ctx,()=>upgrade(req,socket,head));
}
function upgrade(req,socket,head){
  const url=new URL(req.url,'http://localhost');
  if(!/^\/studio\/comfy\/remote\/[\w-]+\/(?:api\/)?ws$/.test(url.pathname))return false;
  const {comfyUrl,comfyProxy}=imageSettings();
  const wsAgent=comfyProxy?new HttpsProxyAgent(comfyProxy):undefined;
  if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host){socket.destroy();return true;}
  wss.handleUpgrade(req,socket,head,client=>{
    const upstream=new WebSocket(comfyUrl.replace(/^http/,'ws')+'/ws'+url.search,{agent:wsAgent,handshakeTimeout:15000});
    const queued=[];
    client.on('message',(data,isBinary)=>{if(upstream.readyState===WebSocket.OPEN)upstream.send(data,{binary:isBinary});else if(queued.length<8)queued.push([data,isBinary]);});
    upstream.on('open',()=>{if(client.readyState!==WebSocket.OPEN){upstream.close();return;}for(const [data,binary] of queued)upstream.send(data,{binary});});
    upstream.on('message',(data,binary)=>{if(client.readyState===WebSocket.OPEN)client.send(data,{binary});});
    upstream.on('error',()=>client.close(1011,'Upstream unavailable'));
    upstream.on('close',()=>client.close());
    client.on('error',()=>upstream.terminate());
    client.on('close',()=>upstream.terminate());
  });
  return true;
}

