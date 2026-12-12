import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {imageType,runImage} from './engine.mjs';
import {scheduleResource} from '../../server/resource-queue.mjs';
import { runtimeDetached } from '../../server/runtime-state.mjs';
import {
  TASK_CREDIT_COSTS,
  ensureQuotaAccount,
  releaseCredits,
  reserveCredits,
  settleCredits,
} from '../../server/domains/billing.mjs';

const stores=new Map();
const controllers=new Map();
function hasPendingStore(store) {
  return store.writing > 0 || store.db.conversations.some(conversation =>
    conversation.tasks.some(task => controllers.has(task.id)),
  );
}

export function hasPendingRealm(dir,id) {
  const store=stores.get(join(dir,'image-workbenches',id));
  return Boolean(store) && hasPendingStore(store);
}

export function invalidateIdleRealmStores() {
  for (const [root, store] of stores) {
    if (!hasPendingStore(store)) stores.delete(root);
  }
}
const now=()=>new Date().toISOString();
function requireItem(item,label){if(!item)throw new Error(label+'不存在。');return item;}
function load(dir,id) {
  const root=join(dir,'image-workbenches',id);
  if(stores.has(root))return stores.get(root);
  mkdirSync(root,{recursive:true});
  const file=join(root,'realm.json');
  const db=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{conversations:[],templates:[],images:{}};
  const save=()=>{writeFileSync(file+'.tmp',JSON.stringify(db));renameSync(file+'.tmp',file);};
  for(const c of db.conversations){
    for(const task of c.tasks){
      if(!runtimeDetached && ['queued','processing'].includes(task.status)){
        if(task.creditLedgerId){try{releaseCredits({ledgerId:task.creditLedgerId,reason:'服务重启中断生图任务，已自动退回预占积分'});}catch{}}
        task.status='failed';task.progressStage='failed';task.errorMessage='果冻AI 服务已重启，请核对上游记录后手动重试。';
      }
    }
    c.latestTask=c.tasks.at(-1)||null;
  }
  const store={db,save,root};
  stores.set(root,store);
  return store;
}
export async function readBody(req,max=34*1024*1024){
  let n=0;const chunks=[];
  for await(const chunk of req){n+=chunk.length;if(n>max)throw new Error('请求内容过大。');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
export function reply(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
export function checkedProject(id,ctx){
  if(!id || !/^[\w-]{1,128}$/.test(id) || !ctx.projectExists?.(id)) throw Object.assign(new Error('请从一个有效的果冻AI 项目打开工作台。'),{status:403});
  return id;
}
function publicConversation(c){return {...c,tasks:undefined,messages:undefined};}
function outputSize(size){
  if(/vertical|douyin|xhs|poster|long/.test(size))return [1024,1536];
  if(/horizontal|banner|wechat/.test(size))return [1536,1024];
  return [1024,1024];
}
function message(role,content,taskId,images=[],sourceImage=null){
  return {id:randomUUID(),role,content,taskId,images,image:images[0]||null,imageId:images[0]?.id||null,sourceImage,createdAt:now()};
}
async function generate(task,c,store,ctx,projectId,refs,prompt){
  const controller=new AbortController();
  controllers.set(task.id,controller);
  const [width,height]=outputSize(task.size);
  const perImageCost=TASK_CREDIT_COSTS.image??15;
  const userId=ctx.userId||'';
  const userLimit=userId?Number(ensureQuotaAccount(userId)?.maxConcurrentTasks||0):0;
  try{
    await scheduleResource('realm-image:'+task.id,['realm-project:'+projectId],async()=>{
    controller.signal.throwIfAborted();
    task.status='processing';task.progressStage='generating';task.startedAt=now();store.save();
    const references=refs.map(id=>{
      const item=requireItem(store.db.images[id],'参考图');
      const buffer=readFileSync(join(store.root,item.file));
      return {buffer,mime:item.mime};
    });
    for(let i=0;i<task.quantity;i++){
      const output=await runImage({engine:'model',prompt,references,width,height},{...ctx,signal:controller.signal});
      controller.signal.throwIfAborted();
      const a=await ctx.saveImage({...output,projectId,prompt,engine:'model'});
      const id=a.id;
      const file=randomUUID()+'.img';
      writeFileSync(join(store.root,file),output.buffer);
      const image={id,taskId:task.id,url:a.url,width:output.metadata.width||width,height:output.metadata.height||height,prompt:task.prompt,mode:task.mode,templateId:task.templateId,templateName:null,createdAt:now()};
      store.db.images[id]={...image,file,mime:output.mime};
      task.images.push(image);c.latestImage=image;store.save();
    }
    task.status='succeeded';task.progressStage='completed';
    if(task.creditLedgerId){
      try{settleCredits({ledgerId:task.creditLedgerId,actualAmount:perImageCost*task.images.length,metadata:{studio:'realm',produced:task.images.length}});}catch{}
    }
    c.messages.push(message('assistant','已生成 '+task.images.length+' 张图片。',task.id,task.images));
    },({position,reason})=>{if(!controller.signal.aborted){task.queuePosition=position;task.queueMessage=reason;store.save();}},{userId,userLimit});
  }catch(e){
    if(task.creditLedgerId){
      try{
        if(task.images.length>0){
          settleCredits({ledgerId:task.creditLedgerId,actualAmount:perImageCost*task.images.length,metadata:{studio:'realm',produced:task.images.length,partial:true}});
        }else{
          releaseCredits({ledgerId:task.creditLedgerId,reason:controller.signal.aborted?'生图任务已取消，退回预占积分':'生图任务失败，自动退回预占积分'});
        }
      }catch{}
    }
    task.status='failed';task.progressStage=controller.signal.aborted?'canceled':'failed';task.errorMessage=controller.signal.aborted?'当前任务已停止。':e.message;
    c.messages.push(message('assistant',task.errorMessage,task.id,task.images));
  }finally{
    task.completedAt=now();c.updatedAt=now();controllers.delete(task.id);store.save();
  }
}
export async function realmApi(req,res,url,ctx){
  const projectId=checkedProject(url.searchParams.get('project'),ctx);
  const store=load(ctx.dataDir,projectId);
  if(req.method==='GET') return realmRequest(req,res,url,ctx,projectId,store);
  store.writing=(store.writing||0)+1;
  try { return await realmRequest(req,res,url,ctx,projectId,store); }
  finally { store.writing--; }
}
async function realmRequest(req,res,url,ctx,projectId,store){
  const {db}=store;
  const route=url.pathname.slice('/studio/model/api/'.length);
  const [collection,id,action]=route.split('/');
  const method=req.method;
  if(collection==='source-images'){
    if(method==='POST' && id && action==='import'){
      const item=requireItem(db.images[id],'参考图');
      if(!item.projectAsset){
        const a=await ctx.saveImage({projectId,name:item.originalName||'历史参考图',mime:item.mime,buffer:readFileSync(join(store.root,item.file)),metadata:{kind:'upload',source:'realm'}});
        item.projectAsset={id:a.id,url:a.url};store.save();
      }
      return reply(res,200,item.projectAsset);
    }
    if(method==='GET' && id){
      const item=requireItem(db.images[id],'参考图');
      res.writeHead(200,{'Content-Type':item.mime,'Cache-Control':'private, max-age=86400'});res.end(readFileSync(join(store.root,item.file)));return;
    }
    if(method==='POST'){
      const body=await readBody(req);
      const form=await new Response(body,{headers:{'Content-Type':req.headers['content-type']||''}}).formData();
      const upload=requireItem(form.get('image'),'参考图');
      const buffer=Buffer.from(await upload.arrayBuffer()),[mime]=imageType(buffer);
      const imageId=randomUUID(),file=imageId+'.img';
      const src='/studio/model/api/source-images/'+imageId+'?project='+encodeURIComponent(projectId);
      db.images[imageId]={id:imageId,url:src,file,mime,originalName:upload.name,createdAt:now()};
      writeFileSync(join(store.root,file),buffer);store.save();reply(res,201,{imageId,url:src});return;
    }
  }
  const raw=method==='GET'?null:await readBody(req,125000);
  const body=raw?.length?JSON.parse(raw.toString()):{};
  const findC=cid=>requireItem(db.conversations.find(c=>c.id===cid),'会话');
  if(collection==='templates'){
    if(method==='GET')return reply(res,200,{templates:db.templates});
    if(method==='POST'){
      const img=id==='from-image'?requireItem(db.images[body.imageId],'历史图片'):null;
      const prompt=id==='from-prompt'?String(body.prompt||'').trim().slice(0,32000):img?.prompt||findC(body.conversationId).fixedPrompt;
      if(!body.name?.trim()||!prompt)throw new Error('模板需要名称与提示词。');
      const template={id:randomUUID(),name:body.name.trim(),description:body.description,category:'company',scope:'private',defaultPrompt:prompt,defaultNegativePrompt:'',defaultSize:'auto',defaultReferenceStrength:0.6,defaultStyleStrength:0.7,templateVariables:[],createdAt:now(),updatedAt:now()};
      db.templates.push(template);store.save();return reply(res,201,{template});
    }
  }
  if(collection==='conversations' && method==='GET'){
    return reply(res,200,id?{conversation:findC(id)}:{conversations:db.conversations.map(publicConversation).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))});
  }
  if(collection==='conversations' && method==='PATCH'){
    const c=findC(id);c.fixedPromptEnabled=!!body.enabled;c.fixedPrompt=String(body.fixedPrompt||'');c.updatedAt=now();store.save();return reply(res,200,{conversation:c});
  }
  if(collection==='conversations' && method==='DELETE'){
    const c=findC(id);
    if(c.tasks.some(t=>controllers.has(t.id)))throw new Error('请先停止运行中的任务。');
    db.conversations=db.conversations.filter(c=>c.id!==id);store.save();return reply(res,200,{ok:true});
  }
  if(collection==='generation-tasks' && action==='cancel' && method==='POST'){
    const task=db.conversations.flatMap(c=>c.tasks).find(t=>t.id===id);
    if(!task||!controllers.has(id))throw new Error('任务已结束。');
    controllers.get(id).abort();
    if(task.status==='queued'){
      if(task.creditLedgerId){try{releaseCredits({ledgerId:task.creditLedgerId,reason:'生图任务已取消排队，退回预占积分'});}catch{}}
      task.status='failed';task.progressStage='canceled';task.errorMessage='已取消排队，尚未请求图片服务。';store.save();
    }
    return reply(res,200,{ok:true});
  }
  if((collection==='generation-tasks' || collection==='conversations' && action==='messages') && method==='POST'){
    if(!ctx.apiKey)throw new Error('请先在果冻AI 设置中配置图像模型密钥。');
    const cid=collection==='conversations'?id:body.conversationId;
    const c=cid?findC(cid):{id:randomUUID(),title:String(body.prompt||'图片创作').slice(0,40),fixedPromptEnabled:false,fixedPrompt:'',messages:[],tasks:[],latestImage:null,createdAt:now(),updatedAt:now()};
    const refs=[...new Set([body.sourceImageId,...(body.sourceImageIds||[]),body.referenceImageId,...(body.referenceImageIds||[])].filter(Boolean))];
    refs.forEach(id=>requireItem(db.images[id],'参考图'));
    if(body.mode==='image_to_image'&&!refs.length)throw new Error('图生图需要参考图片。');
    const prompt=[c.fixedPromptEnabled&&body.applyFixedPrompt!==false?c.fixedPrompt:'',body.prompt,body.negativePrompt?'避免：'+body.negativePrompt:''].filter(Boolean).join('\n');
    if(!String(body.prompt||c.fixedPrompt||'').trim())throw new Error('请输入图片描述。');
    const quantity=Number(body.quantity||1);
    if(![1,2,4].includes(quantity))throw new Error('不支持的生成数量。');
    const taskId=randomUUID();
    let ledgerHold=null;
    if(ctx.userId && process.env.MOSHU_BILLING_ENFORCE!=='0'){
      const cost=(TASK_CREDIT_COSTS.image??15)*quantity;
      ledgerHold=reserveCredits({
        userId:ctx.userId,
        projectId,
        taskId,
        amount:cost,
        reason:`图像工坊生图（${quantity} 张）`,
        idempotencyKey:'realm:'+taskId,
        metadata:{studio:'realm',quantity},
      });
    }
    const task={id:taskId,conversationId:c.id,mode:refs.length?'image_to_image':'text_to_image',prompt:body.prompt||c.fixedPrompt,negativePrompt:body.negativePrompt||'',quantity,size:body.size||'auto',templateId:body.templateId||null,sourceImageId:refs[0]||null,referenceImages:refs.map(id=>({id,url:db.images[id].url})),referenceStrength:body.referenceStrength,styleStrength:body.styleStrength,status:'queued',progressStage:'queued',createdAt:now(),images:[],...(ledgerHold?.ledgerId?{creditLedgerId:ledgerHold.ledgerId,reservedCredits:ledgerHold.amount}:{})};
    if(!cid)db.conversations.unshift(c);
    c.tasks.push(task);c.latestTask=task;c.messages.push(message('user',task.prompt,task.id,[],task.referenceImages[0]));c.updatedAt=now();
    try{store.save();}catch(err){if(ledgerHold?.ledgerId){try{releaseCredits({ledgerId:ledgerHold.ledgerId,reason:'生图任务保存失败，自动退回预占积分'});}catch{}}throw err;}
    void generate(task,c,store,ctx,projectId,refs,prompt);
    return reply(res,202,{taskId:task.id,conversationId:c.id,status:task.status});
  }
  if(collection==='prompt-optimizer')return reply(res,422,{error:'当前仅配置图片模型。'});
  return reply(res,404,{error:'没有这个工作台接口。'});
}

