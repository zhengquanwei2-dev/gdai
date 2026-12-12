import { createReadStream, statSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { open } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { db, id, now, fail, projectDir, single, tx } from './store.mjs';
import { captureModelSelection, listProviders, providerConfig, redactSecrets } from './provider-registry.mjs';
import { notifyProject } from './task-events.mjs';
import { body, json, namedFile } from './http.mjs';
import { providerFetch, networkMessage } from './provider-network.mjs';
import { createSpeechSpool, archiveSpeechSpool, removeSpeechSpool, availableSpeechAsset, sendSpeechArchive, speechArchiveEntries } from './speech-media.mjs';
import { scheduleResource, cancelQueuedResource } from './resource-queue.mjs';
import { prepareSpeechIntent, speechPreviewText } from './speech-intent.mjs';
import { enhanceSpeechClarity, SPEECH_CLARITY_VERSION } from './speech-audio.mjs';
import { assertProjectAccess } from './security/tenant.mjs';
import {
  TASK_CREDIT_COSTS,
  ensureQuotaAccount,
  releaseCredits,
  reserveCredits,
  settleCredits,
} from './domains/billing.mjs';

const SPEECH_SEGMENT_COST = TASK_CREDIT_COSTS.speech;

function speechUnitCost(ownerUserId) {
  return ownerUserId && process.env.MOSHU_BILLING_ENFORCE !== '0' ? SPEECH_SEGMENT_COST : 0;
}

function checkSpeechQuote(input, total) {
  if (input.quotedCredits !== undefined && total !== input.quotedCredits) {
    fail('配音报价已变化，请重新核对本次积分。', 409);
  }
}

db.exec(`CREATE TABLE IF NOT EXISTS speech_tasks(id TEXT PRIMARY KEY, projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,
requestId TEXT NOT NULL,state TEXT NOT NULL,phase TEXT NOT NULL,message TEXT NOT NULL,params TEXT NOT NULL,assetId TEXT,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,
UNIQUE(projectId,requestId));
CREATE TABLE IF NOT EXISTS speech_drafts(projectId TEXT PRIMARY KEY REFERENCES projects ON DELETE CASCADE,document TEXT NOT NULL,revision INTEGER NOT NULL,updatedAt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS speech_batches(id TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE,requestId TEXT NOT NULL,
version INTEGER NOT NULL,title TEXT NOT NULL,document TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,UNIQUE(projectId,requestId));
CREATE TABLE IF NOT EXISTS speech_batch_items(batchId TEXT NOT NULL REFERENCES speech_batches ON DELETE CASCADE,position INTEGER NOT NULL,
paragraphId TEXT NOT NULL,speaker TEXT NOT NULL,taskId TEXT NOT NULL REFERENCES speech_tasks ON DELETE CASCADE,PRIMARY KEY(batchId,position));
CREATE TABLE IF NOT EXISTS speech_voice_presets(id TEXT PRIMARY KEY,document TEXT NOT NULL,updatedAt TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS speech_project_history ON speech_tasks(projectId,createdAt DESC,id DESC);
CREATE INDEX IF NOT EXISTS speech_batches_project ON speech_batches(projectId,createdAt DESC,id DESC);`);
const runs = new Map(), pending = [], providerActive = new Map();
const cap = 128 * 1024 * 1024;
function row(projectId, taskId) {
  projectDir(projectId);
  const value = db.prepare('SELECT * FROM speech_tasks WHERE projectId=? AND id=?').get(projectId,taskId);
  if (!value) fail('语音任务不存在',404);
  return value;
}
export function publicSpeechTask(task) {
  const {params,...item}=task, p=JSON.parse(params);
  const missing = task.state === 'done' && !availableSpeechAsset(task);
  return {...item, ...(missing ? {state:'missing',message:'音频已删除或文件缺失，可复制原文重新生成。',assetAvailable:false} : {assetAvailable:task.state==='done'}),
    text:p.text, voiceId:p.voiceId, format:p.format, speed:p.speed, volume:p.volume, purpose:p.purpose,
    inputMode:p.inputMode||'literal',preview:!!p.preview,preparedText:p.preparation?.text||null,preparation:p.preparation||null,
    clarity:!!p.clarityVersion,audioProcessing:p.audioProcessing||null,
    ...(Array.isArray(p.timestamps) ? { timestamps: p.timestamps } : {}),
    batchId:p.batchId||null,paragraphId:p.paragraphId||null,sourceHash:p.sourceHash||speechSourceHash(p),scriptVersion:p.scriptVersion||null,
    model:{providerId:p.selection.providerId,modelId:p.selection.modelId,name:p.providerName,revision:p.selection.revision},
    ...(!missing ? {audioUrl:'/api/projects/'+task.projectId+'/speech/'+task.id+'/audio'} : {}),
    ...(task.assetId && !missing ? {assetUrl:'/api/projects/'+task.projectId+'/assets/'+task.assetId} : {})};
}
export function listSpeechTasks(projectId) {
  return pageSpeechTasks(projectId,{limit:200}).tasks;
}
export function pageSpeechTasks(projectId,{limit=40,cursor='',purpose=''}={}) {
  projectDir(projectId);limit=Number(limit);
  if(!Number.isInteger(limit)||limit<1||limit>200)fail('音频分页数量应为 1 至 200');
  let before;
  if(cursor){try{before=JSON.parse(Buffer.from(cursor,'base64url').toString());}catch{fail('音频分页位置无效');}
    if(!Array.isArray(before)||before.length!==2||typeof before[0]!=='string'||typeof before[1]!=='string')fail('音频分页位置无效');}
  const params=[projectId],conditions=['projectId=?'];
  if(before){conditions.push('(createdAt<? OR (createdAt=? AND id<?))');params.push(before[0],before[0],before[1]);}
  if(purpose==='voiceover')conditions.push("coalesce(json_extract(params,'$.purpose'),'voiceover')!='read-aloud'");
  const rows=db.prepare('SELECT * FROM speech_tasks WHERE '+conditions.join(' AND ')+' ORDER BY createdAt DESC,id DESC LIMIT ?').all(...params,limit+1);
  const more=rows.length>limit;rows.length=Math.min(rows.length,limit);const last=rows.at(-1);
  return {tasks:rows.map(publicSpeechTask),nextCursor:more?Buffer.from(JSON.stringify([last.createdAt,last.id])).toString('base64url'):null};
}
function change(task,state,phase,message,assetId) {
  db.prepare('UPDATE speech_tasks SET state=?,phase=?,message=?,assetId=coalesce(?,assetId),updatedAt=? WHERE id=?')
    .run(state,phase,message,assetId||null,now(),task.id);
  notifyProject(task.projectId);
}
export function recoverSpeech() {
  for(const task of db.prepare("SELECT * FROM speech_tasks WHERE state='running'").all()) {
    try {
      const p = JSON.parse(task.params);
      if (p.creditLedgerId) releaseCredits({ ledgerId: p.creditLedgerId, reason: '应用重启中断语音任务，自动退回预占积分' });
    } catch {}
    change(task,'failed','interrupted','应用关闭中断了语音任务。请确认需要后重试，不会自动重复计费。');
  }
  // Queued rows were committed before any upstream request. They are safe to
  // resume; running rows may already have incurred a charge and need a retry.
  for(const task of db.prepare("SELECT * FROM speech_tasks WHERE state='queued' ORDER BY createdAt,rowid").all()) {
    const p = JSON.parse(task.params);
    if(p.parentTaskId) {
      if (p.creditLedgerId) { try { releaseCredits({ ledgerId: p.creditLedgerId, reason: '关联对话已中断，自动退回预占积分' }); } catch {} }
      change(task,'failed','interrupted','关联对话已中断，请从原对话继续任务。');
    } else if(!pending.some(item=>item.taskId===task.id))pending.push({projectId:task.projectId,taskId:task.id});
  }
  for(const project of db.prepare('SELECT id FROM projects').all()) {
    const folder=join(projectDir(project.id),'speech-tmp');
    try{for(const file of readdirSync(folder))if(/^[a-f\d-]+\.part$/.test(file))rmSync(join(folder,file),{force:true});}catch{}
  }
  setImmediate(pump);
}
export function speechSourceHash(p) {
  const fields=[p.text,p.voiceId||'',p.format||'mp3',Number(p.speed??1),Number(p.volume??0),p.selection?.providerId,p.selection?.modelId,p.selection?.revision];
  // Preserve old literal hashes; interpretation and preview must never reuse a
  // previously generated literal/full-length recording.
  if(p.inputMode==='intent'||p.preview||p.clarityVersion)fields.push(p.inputMode||'literal',!!p.preview,p.preparerSelection,p.clarityVersion||null);
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}
function speechEndpoint(p) {
  if(p.adapter!=='fish-audio')return p.baseUrl+'/audio/speech';
  return p.baseUrl.replace(/\/(?:v1(?:\/tts)?|tts)\/?$/,'')+'/v1/tts';
}
function readTaskInput(input, selection, preparerSelection) {
  const text=typeof input.text==='string'?input.text.trim():'';
  if(!text || text.length>12000)fail('请填写 1 至 12000 字的配音文本');
  const format=input.format||'mp3';
  if(!['mp3','wav'].includes(format))fail('音频格式仅支持 MP3 或 WAV');
  const speed=input.speed===undefined?1:Number(input.speed),volume=input.volume===undefined?0:Number(input.volume);
  if(!Number.isFinite(speed)||speed<0.5||speed>2)fail('语速应在 0.5 至 2 之间');
  if(!Number.isFinite(volume)||volume < -12||volume>12)fail('音量应在 -12 至 12 dB 之间');
  const voiceId=typeof input.voiceId==='string'?input.voiceId.trim():'';
  if(voiceId.length>200||/[\x00-\x1f]/.test(voiceId))fail('声音编号无效');
  const provider=providerConfig(selection,selection.revision);
  if(provider.adapter!=='fish-audio'&&volume!==0)fail('此接口不支持生成音量参数，请使用播放器调节音量或设为 0 dB',422);
  if(input.inputMode!==undefined&&!['intent','literal'].includes(input.inputMode))fail('配音输入方式无效');
  const inputMode=input.purpose==='read-aloud'?'literal':input.inputMode||'literal';
  if(input.clarity!==undefined&&typeof input.clarity!=='boolean')fail('配音清晰度选项无效');
  if(inputMode==='intent'&&!preparerSelection)fail('智能演绎需要对话模型，请先在设置中选择默认对话模型，或切换为直接朗读。',422);
  const result={text,format,speed,volume,voiceId,purpose:input.purpose==='read-aloud'?'read-aloud':'voiceover',inputMode,preview:input.preview===true,selection,providerName:provider.name,
    ...(inputMode==='intent'?{preparerSelection}:{}),
    ...(input.purpose!=='read-aloud'&&(inputMode==='intent'||input.clarity===true)?{clarityVersion:SPEECH_CLARITY_VERSION}:{})};
  result.sourceHash=speechSourceHash(result);return result;
}
export function submitSpeech(projectId,input,internal = {}) {
  projectDir(projectId);
  const requestId=input.requestId||id();
  if(typeof requestId!=='string'||requestId.length>160)fail('请求编号无效');
  const existing=db.prepare('SELECT * FROM speech_tasks WHERE projectId=? AND requestId=?').get(projectId,requestId);
  if(existing)return publicSpeechTask(existing);
  const snapshot=internal.selection?{speech:internal.selection,chat:internal.preparerSelection}:captureModelSelection(projectId,input.modelSelection,'speech');
  const selection=snapshot.speech;
  if(!selection)fail('请先添加语音接口并选择默认语音模型',422);
  const params=readTaskInput(input,selection,snapshot.chat),taskId=id(),time=now();
  if(internal.preparation){params.preparation=internal.preparation;params.clarityVersion=SPEECH_CLARITY_VERSION;params.sourceHash=speechSourceHash(params);}
  if(internal.parentTaskId)params.parentTaskId=internal.parentTaskId;
  const waiting=db.prepare("SELECT count(*) AS n FROM speech_tasks WHERE projectId=? AND state IN ('queued','running')").get(projectId).n;
  if(waiting>=30)fail('语音队列已有 30 段，请等部分完成后再添加',429);
  const ownerUserId = single('projects', projectId)?.ownerUserId || null;
  let ledgerHold = null;
  if (!internal.parentTaskId) checkSpeechQuote(input, speechUnitCost(ownerUserId));
  if (!internal.parentTaskId && speechUnitCost(ownerUserId)) {
    ledgerHold = reserveCredits({
      userId: ownerUserId,
      projectId,
      taskId,
      amount: SPEECH_SEGMENT_COST,
      reason: params.preview ? '语音工坊音色试音' : '语音工坊单段配音',
      idempotencyKey: `speech:${projectId}:${requestId}`,
      metadata: { studio: 'speech', purpose: params.purpose },
    });
    if (ledgerHold?.ledgerId) {
      params.creditLedgerId = ledgerHold.ledgerId;
      params.reservedCredits = ledgerHold.amount;
    }
  }
  try {
    db.prepare('INSERT INTO speech_tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId,projectId,requestId,'queued','queued','等待语音合成',JSON.stringify(params),null,time,time);
  } catch (err) {
    if (ledgerHold?.ledgerId) {
      try { releaseCredits({ ledgerId: ledgerHold.ledgerId, reason: '语音任务创建失败，自动退回预占积分' }); } catch {}
    }
    throw err;
  }
  notifyProject(projectId);
  if(internal.enqueue!==false){pending.push({projectId,taskId});setImmediate(pump);}
  return publicSpeechTask(row(projectId,taskId));
}
// A conversation already owns a scheduler slot and its provider lock. Running
// its child here avoids deadlocking both slots with queued speech children.
export async function runConversationSpeech(projectId,input,{selection,preparation,parentTaskId,signal,onProgress}={}) {
  signal?.throwIfAborted();
  if(!selection)fail('请先在设置中选择默认配音模型，再继续这项任务。',422);
  const child=submitSpeech(projectId,input,{selection,preparation,parentTaskId,enqueue:false});
  let task=row(projectId,child.id);
  if(task.state==='done') {
    if(!availableSpeechAsset(task))fail('原音频已删除，请发送新的配音请求。',409);
    return publicSpeechTask(task);
  }
  if(task.state==='running')fail('关联配音仍在运行，请等待结果。',409);
  change(task,'queued','queued','准备对话配音');
  onProgress?.(publicSpeechTask(row(projectId,child.id)));
  const abort=()=>stopSpeech(projectId,child.id);
  signal?.addEventListener('abort',abort,{once:true});
  try {
    if(signal?.aborted){abort();signal.throwIfAborted();}
    await execute(row(projectId,child.id),onProgress);
    task=row(projectId,child.id);
    const result=publicSpeechTask(task);onProgress?.(result);
    if(task.state!=='done')throw Error(task.message||'语音未完成');
    return result;
  } finally {signal?.removeEventListener('abort',abort);}
}
export function readSpeechBatch(projectId,batchId) {
  projectDir(projectId);
  const batch=db.prepare('SELECT * FROM speech_batches WHERE projectId=? AND id=?').get(projectId,batchId);
  if(!batch)fail('配音批次不存在',404);
  const items=db.prepare('SELECT * FROM speech_batch_items WHERE batchId=? ORDER BY position').all(batchId)
    .map(item=>({...item,task:publicSpeechTask(row(projectId,item.taskId))}));
  const counts={total:items.length,done:0,queued:0,running:0,failed:0,stopped:0,missing:0};
  for(const item of items)counts[item.task.state]=(counts[item.task.state]||0)+1;
  const state=counts.running?'running':counts.queued?'queued':counts.done===counts.total?'done':counts.failed||counts.missing?'partial':'stopped';
  return {id:batch.id,projectId,title:batch.title,version:batch.version,createdAt:batch.createdAt,updatedAt:batch.updatedAt,state,counts,items,
    exportUrl:counts.done===counts.total?`/api/projects/${projectId}/speech-batches/${batchId}/export`:null};
}
export function listSpeechBatches(projectId) {
  projectDir(projectId);
  return db.prepare('SELECT id FROM speech_batches WHERE projectId=? ORDER BY createdAt DESC,rowid DESC LIMIT 30').all(projectId)
    .map(({id})=>readSpeechBatch(projectId,id));
}
function prepareSpeechBatch(projectId, input) {
  const document = checkedSpeechDraft(projectId, input);
  if (!document.paragraphs.length) fail('请先添加配音段落');
  const snapshot = captureModelSelection(projectId, input.modelSelection, 'speech');
  const selection = snapshot.speech;
  if (!selection) fail('请先选择语音模型', 422);
  const inputs = document.paragraphs.map((paragraph) => {
    const params = readTaskInput({ ...paragraph, format: input.format || 'mp3' }, selection, snapshot.chat);
    const previous = paragraph.taskId && row(projectId, paragraph.taskId);
    const reusable = previous?.state === 'done' && availableSpeechAsset(previous) &&
      JSON.parse(previous.params).sourceHash === params.sourceHash;
    return { paragraph, params, reusable };
  });
  const ownerUserId = single('projects', projectId)?.ownerUserId || null;
  const unit = speechUnitCost(ownerUserId);
  const reusedIds = inputs.filter((item) => item.reusable).map((item) => item.paragraph.id);
  const count = inputs.length - reusedIds.length;
  return { document, selection, inputs, ownerUserId, quote: { count, reusedIds, unit, total: count * unit } };
}

export function submitSpeechBatch(projectId,input) {
  projectDir(projectId);
  const requestId=input.requestId||id();
  if(typeof requestId!=='string'||requestId.length>160)fail('请求编号无效');
  const existing=db.prepare('SELECT id FROM speech_batches WHERE projectId=? AND requestId=?').get(projectId,requestId);
  if(existing)return readSpeechBatch(projectId,existing.id);
  const { document, selection, inputs, ownerUserId, quote } = prepareSpeechBatch(projectId, input);
  checkSpeechQuote(input, quote.total);
  const batchId=id(),time=now(),version=Number(db.prepare('SELECT coalesce(max(version),0)+1 AS version FROM speech_batches WHERE projectId=?').get(projectId).version);
  const waiting=db.prepare("SELECT count(*) AS n FROM speech_tasks WHERE projectId=? AND state IN ('queued','running')").get(projectId).n;
  if(waiting+quote.count>200)fail('项目配音队列已满，请等部分完成后再添加',429);
  const queued=[];
  const heldLedgers=[];
  try {
    tx(()=>{
      db.prepare('INSERT INTO speech_batches VALUES(?,?,?,?,?,?,?,?)').run(batchId,projectId,requestId,version,
        String(input.title||'配音文案').slice(0,100),JSON.stringify({...document,format:input.format||'mp3',selection}),time,time);
      inputs.forEach(({paragraph,params,reusable},position)=>{
        let taskId=paragraph.taskId;
        if(!reusable) {
          taskId=id();Object.assign(params,{batchId,paragraphId:paragraph.id,scriptVersion:version,speaker:paragraph.speaker});
          if (quote.unit) {
            const hold = reserveCredits({
              userId: ownerUserId,
              projectId,
              taskId,
              amount: quote.unit,
              reason: `配音工坊批量合成（第 ${position + 1} 段）`,
              idempotencyKey: `speech-batch:${batchId}:${position}`,
              metadata: { studio: 'speech-batch', batchId, position },
            });
            if (hold?.ledgerId) {
              params.creditLedgerId = hold.ledgerId;
              params.reservedCredits = hold.amount;
              heldLedgers.push(hold.ledgerId);
            }
          }
          db.prepare('INSERT INTO speech_tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(taskId,projectId,'batch:'+batchId+':'+position,'queued','queued','等待语音合成',JSON.stringify(params),null,time,time);
          queued.push({projectId,taskId});
        }
        db.prepare('INSERT INTO speech_batch_items VALUES(?,?,?,?,?)').run(batchId,position,paragraph.id,paragraph.speaker,taskId);
      });
    });
  } catch (err) {
    for (const ledgerId of heldLedgers) {
      try { releaseCredits({ ledgerId, reason: '批量配音入库失败，自动退回预占积分' }); } catch {}
    }
    throw err;
  }
  pending.push(...queued);notifyProject(projectId);setImmediate(pump);
  return readSpeechBatch(projectId,batchId);
}
export function stopSpeechBatch(projectId,batchId) {
  const batch=readSpeechBatch(projectId,batchId);
  for(const item of batch.items)if(['queued','running'].includes(item.task.state))stopSpeech(projectId,item.task.id);
  return readSpeechBatch(projectId,batchId);
}
export function retrySpeechBatch(projectId,batchId) {
  const batch=readSpeechBatch(projectId,batchId);
  if(batch.counts.running||batch.counts.queued)fail('请先等待或停止当前批次',409);
  for(const item of batch.items)if(['failed','stopped'].includes(item.task.state))retrySpeech(projectId,item.task.id);
  return readSpeechBatch(projectId,batchId);
}
function pump() {
  const maxPerProvider = Math.max(4, Math.min(64, Number(process.env.MOSHU_MAX_CONCURRENCY) || 12));
  for(let index=0;index<pending.length;index++) {
    const item=pending[index],task=db.prepare('SELECT * FROM speech_tasks WHERE id=?').get(item.taskId);
    if(!task||task.state!=='queued'){pending.splice(index--,1);continue;}
    // A failed run may still be closing its spool/readers. Keep an immediate
    // retry pending until its original scheduler entry releases the slot.
    if(runs.has(task.id))continue;
    const p=JSON.parse(task.params),key=p.selection.providerId;
    if((providerActive.get(key)||0)>=maxPerProvider)continue;
    pending.splice(index--,1); providerActive.set(key,(providerActive.get(key)||0)+1);
    const ownerUserId = single('projects', task.projectId)?.ownerUserId || '';
    const acct = ownerUserId ? ensureQuotaAccount(ownerUserId) : null;
    const userLimit = Number(acct?.maxConcurrentTasks || 0);
    void scheduleResource('speech:'+task.id,['speech-project:'+task.projectId],lease=>{
      const fresh=db.prepare('SELECT * FROM speech_tasks WHERE id=?').get(task.id);
      if(fresh?.state==='queued')return execute(fresh,undefined,lease);
    },({position,reason})=>{
      const fresh=db.prepare('SELECT state FROM speech_tasks WHERE id=?').get(task.id);
      if(fresh?.state==='queued')change(task,'queued','queued',reason+' · 第 '+position+' 位');
    },{userId:ownerUserId,userLimit}).catch(error=>{const fresh=db.prepare('SELECT * FROM speech_tasks WHERE id=?').get(task.id);if(fresh&&['queued','running'].includes(fresh.state))change(fresh,'failed','failed',redactSecrets(error.message,[]));})
      .finally(()=>{providerActive.set(key,Math.max(0,(providerActive.get(key)||1)-1));pump();});
  }
}
function wake(run) { for(const resolve of run.waiters)resolve();run.waiters.clear(); }
async function streamSpool(run,res) {
  let offset=0;
  const buffer=Buffer.alloc(64*1024);
  const closed=()=>wake(run);res.on('close',closed);
  try {
    while(!res.destroyed) {
      if(run.error)throw run.error;
      if(run.validated&&offset<run.bytes) {
        const {bytesRead}=await run.spool.handle.read(buffer,0,Math.min(buffer.length,run.bytes-offset),offset);
        if(!bytesRead)throw Error('无法读取接收到的音频');
        if(!res.headersSent)res.writeHead(200,{'Content-Type':run.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        // Copy only this bounded chunk: the HTTP stream may retain it until drain.
        const writable=res.write(Buffer.from(buffer.subarray(0,bytesRead)));offset+=bytesRead;
        if(!writable)await new Promise((resolve,reject)=>{
          const cleanup=()=>{clearTimeout(timer);res.off('drain',done);res.off('close',done);};
          const done=()=>{cleanup();resolve();};
          const timer=setTimeout(()=>{cleanup();reject(Error('播放连接过慢，请生成后重试'));},10000);
          res.once('drain',done);res.once('close',done);
        });
        continue;
      }
      if(run.finished){res.end();return;}
      await new Promise(resolve=>run.waiters.add(resolve));
    }
  } catch(error) {
    if(!res.destroyed){if(!res.headersSent)json(res,{error:run.error?.message||error.message},run.controller.signal.aborted?409:502);else res.destroy();}
  } finally {res.off('close',closed);run.listeners.delete(res);}
}
function attachSpoolListener(run,res) {
  run.listeners.add(res);
  const promise=streamSpool(run,res);run.readers.add(promise);promise.finally(()=>run.readers.delete(promise));
}
function attachListeners(run) {
  const waits=waitingAudio.get(run.taskId);
  if(!waits)return;
  waitingAudio.delete(run.taskId);
  for(const res of waits){if(!res.destroyed)attachSpoolListener(run,res);}
}
const waitingAudio=new Map();
async function execute(task, onProgress, lease) {
  const p=JSON.parse(task.params),controller=new AbortController();
  let provider,preparer;
  const run={taskId:task.id,controller,listeners:new Set(),readers:new Set(),waiters:new Set(),bytes:0,validated:false,finished:false,mime:p.format==='wav'?'audio/wav':'audio/mpeg'};
  run.settled=new Promise(resolve=>run.resolveSettled=resolve);
  runs.set(task.id,run);attachListeners(run);
  change(task,'running',p.inputMode==='intent'&&!p.preparation?'preparing':'requesting',p.inputMode==='intent'&&!p.preparation?'正在理解台词与演绎要求':'正在请求语音合成');
  try {
    provider=providerConfig(p.selection,p.selection.revision);
    if(p.inputMode==='intent'&&!p.preparation) {
      change(task,'running','preparing','正在理解台词与演绎要求');onProgress?.(publicSpeechTask(row(task.projectId,task.id)));
      preparer=providerConfig(p.preparerSelection,p.preparerSelection.revision);
      p.preparation=await prepareSpeechIntent(p,preparer,provider,{signal:controller.signal});
      controller.signal.throwIfAborted();
      db.prepare('UPDATE speech_tasks SET params=?,updatedAt=? WHERE id=?').run(JSON.stringify(p),now(),task.id);
      notifyProject(task.projectId);
    }
    controller.signal.throwIfAborted();
    change(task,'running','requesting','正在请求语音合成');onProgress?.(publicSpeechTask(row(task.projectId,task.id)));
    const script=p.preparation||p;
    // Keep deliberate quiet delivery audible. Do not expose the raw stream and
    // then silently swap files underneath a listener: mastered speech becomes
    // playable only after the local processing step is complete.
    const needsClarity=p.purpose!=='read-aloud'&&!!(p.clarityVersion||p.preparation);
    const spokenText=p.preview?(p.inputMode==='intent'?speechPreviewText(script.text):Array.from(script.text).slice(0,60).join('')):script.text;
    run.spool=await createSpeechSpool(task.projectId,task.id);
    const callSpeechProvider = async (targetProvider) => {
      const fish=targetProvider.adapter==='fish-audio';
      const headers={'Content-Type':'application/json',...(targetProvider.apiKey?{Authorization:'Bearer '+targetProvider.apiKey}:{}),...(fish?{model:targetProvider.model}:{})};
      const data=fish?{text:spokenText,format:p.format,...(p.voiceId?{reference_id:p.voiceId}:{}),prosody:{speed:script.speed,volume:script.volume}}:
        {model:targetProvider.model,input:spokenText,voice:p.voiceId||'alloy',response_format:p.format,speed:script.speed};
      return providerFetch(targetProvider,speechEndpoint(targetProvider),{method:'POST',headers,body:JSON.stringify(data),redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(180000)])});
    };
    const isFailoverStatus = (st) => st === 404 || st === 429 || st >= 500;
    let response;
    let firstErr = null;
    try {
      response = await callSpeechProvider(provider);
      if (!response.ok && isFailoverStatus(response.status)) {
        const errBody = redactSecrets(await response.text().catch(() => ''), [provider.apiKey]);
        firstErr = Error('语音服务 HTTP ' + response.status + '：' + errBody);
        response = null;
      }
    } catch (err) {
      if (controller.signal.aborted) throw err;
      firstErr = err;
    }
    if (!response && firstErr && !controller.signal.aborted) {
      const altProvider = listProviders().find(
        (prov) =>
          prov.enabled &&
          prov.id !== provider.providerId &&
          prov.baseUrl &&
          prov.baseUrl !== provider.baseUrl &&
          prov.models?.some((m) => Array.isArray(m.capabilities) && m.capabilities.includes('speech')),
      );
      if (altProvider) {
        const altModel = altProvider.models.find((m) => m.capabilities.includes('speech'));
        const altCfg = providerConfig({ providerId: altProvider.id, modelId: altModel.id });
        change(task,'running','requesting',`主语音服务异常，已自动切换至备用节点「${altProvider.name}」`);
        provider = altCfg;
        response = await callSpeechProvider(provider);
      } else {
        throw firstErr;
      }
    }
    if(!response.ok)throw Error('语音服务 HTTP '+response.status+'：'+redactSecrets(await response.text(),[provider.apiKey]));
    const type=(response.headers.get('content-type')||'').split(';')[0];
    if(!/^audio\//.test(type)&&type!=='application/octet-stream')throw Error('语音接口返回了非音频内容，请检查接口协议和模型');
    change(task,'running',needsClarity?'receiving':'streaming',needsClarity?'正在接收配音，随后优化轻声清晰度':'正在接收语音，可以开始播放');
    onProgress?.(publicSpeechTask(row(task.projectId,task.id)));
    for await(const raw of response.body) {
      if(controller.signal.aborted)throw Error('语音任务已停止');
      const chunk=Buffer.from(raw);
      if(run.bytes+chunk.length>cap)throw Error('音频超过 128 MiB，请拆分为更短的段落');
      let written=0;while(written<chunk.length){const result=await run.spool.handle.write(chunk,written,chunk.length-written,run.bytes+written);written+=result.bytesWritten;}
      run.bytes+=chunk.length;
      if(!run.formatValidated && run.bytes>=12) {
        const head=Buffer.alloc(12);await run.spool.handle.read(head,0,12,0);
        const valid=p.format==='wav' ? head.toString('ascii',0,4)==='RIFF'&&head.toString('ascii',8,12)==='WAVE' :
          head.toString('ascii',0,3)==='ID3'||(head[0]===0xff&&(head[1]&0xe0)===0xe0);
        if(!valid)throw Error('音频格式与所选格式不一致，未归档，请检查服务响应');
        run.formatValidated=true;run.validated=!needsClarity;
      }
      wake(run);
    }
    if(!run.bytes)throw Error('接口没有返回音频');
    if(controller.signal.aborted)throw Error('语音任务已停止');
    if(!run.formatValidated)throw Error('音频格式与所选格式不一致，未归档，请检查服务响应');
    if(needsClarity) {
      change(task,'running','finalizing','正在优化轻声清晰度，保留大小声对比');onProgress?.(publicSpeechTask(row(task.projectId,task.id)));
      await run.spool.handle.sync();await run.spool.handle.close();run.spool.closed=true;
      run.rawSpool=run.spool;
      run.processingPath=join(projectDir(task.projectId),'speech-tmp',id()+'.part');
      p.audioProcessing=await enhanceSpeechClarity({inputPath:run.rawSpool.path,outputPath:run.processingPath,format:p.format,volume:script.volume,signal:controller.signal,maxBytes:cap});
      controller.signal.throwIfAborted();
      run.spool={path:run.processingPath,handle:await open(run.processingPath,'r+'),closed:false};
      run.bytes=statSync(run.processingPath).size;run.validated=true;
      p.clarityVersion=SPEECH_CLARITY_VERSION;
      db.prepare('UPDATE speech_tasks SET params=?,updatedAt=? WHERE id=?').run(JSON.stringify(p),now(),task.id);
    }
    run.archiving=true;run.finished=true;wake(run);await Promise.allSettled([...run.readers]);
    if(controller.signal.aborted)throw Error('语音任务已停止');
    await run.spool.handle.sync();await run.spool.handle.close();run.spool.closed=true;
    archiveSpeechSpool(task.projectId,run.spool,{mime:run.mime,name:'配音-'+task.id.slice(0,8)+'.'+p.format,
      metadata:{engine:'speech',speechTaskId:task.id,providerId:p.selection.providerId,model:p.selection.modelId,voiceId:p.voiceId,
        text:spokenText,originalText:p.text,inputMode:p.inputMode,audioProcessing:p.audioProcessing||null,speed:script.speed,volume:script.volume,purpose:p.purpose,sourceHash:p.sourceHash,batchId:p.batchId||null,scriptVersion:p.scriptVersion||null}},
      asset=>{
        if (p.creditLedgerId) {
          try { settleCredits({ ledgerId: p.creditLedgerId, metadata: { speechTaskId: task.id, assetId: asset.id } }); } catch {}
        }
        change(task,'done','done','语音已生成并保存到作品',asset.id);
      });
  } catch(error) {
    const detail=redactSecrets(networkMessage(error,preparer&&!p.preparation?preparer:provider),[provider?.apiKey,preparer?.apiKey]);
    const stopped=controller.signal.aborted;
    if (p.creditLedgerId) {
      try {
        releaseCredits({
          ledgerId: p.creditLedgerId,
          reason: stopped ? '语音任务手动停止，退回预占积分' : '语音合成失败，自动退回预占积分',
        });
      } catch {}
    }
    change(task,stopped?'stopped':'failed',stopped?'stopped':'failed',stopped?'语音任务已停止':detail);
    run.error=Error(stopped?'语音任务已停止':detail);run.finished=true;wake(run);await Promise.allSettled([...run.readers]);
  } finally {
    try {
      if(run.spool){if(!run.spool.closed)await run.spool.handle.close().catch(()=>{});removeSpeechSpool(run.spool.path);}
      if(run.rawSpool)removeSpeechSpool(run.rawSpool.path);
      if(run.processingPath)removeSpeechSpool(run.processingPath);
    } finally {runs.delete(task.id);run.resolveSettled();}
  }
}
export function stopSpeech(projectId,taskId) {
  const task=row(projectId,taskId);
  if(task.state==='queued') {
    try {
      const p = JSON.parse(task.params);
      if (p.creditLedgerId) releaseCredits({ ledgerId: p.creditLedgerId, reason: '排队语音任务已取消，退回预占积分' });
    } catch {}
    change(task,'stopped','stopped','已取消排队，尚未请求语音服务');
    cancelQueuedResource('speech:'+taskId);
    for(let index=pending.length-1;index>=0;index--)if(pending[index].taskId===taskId)pending.splice(index,1);
    for(const res of waitingAudio.get(taskId)||[])if(!res.destroyed)json(res,{error:'语音任务已停止'},409);
    waitingAudio.delete(taskId);
  } else if(task.state==='running')runs.get(taskId)?.controller.abort();
  return publicSpeechTask(row(projectId,taskId));
}
export function retrySpeech(projectId,taskId,input = {}) {
  const task=row(projectId,taskId);
  if(!['failed','stopped'].includes(task.state))fail('只有失败或已停止的语音可以重试',409);
  const p = JSON.parse(task.params);
  if (!p.parentTaskId) {
    const prevLedger = p.creditLedgerId
      ? db.prepare('SELECT status FROM credit_ledger WHERE id=?').get(p.creditLedgerId)
      : null;
    if (!prevLedger || prevLedger.status === 'released') {
      const ownerUserId = single('projects', projectId)?.ownerUserId || null;
      checkSpeechQuote(input, speechUnitCost(ownerUserId));
      if (ownerUserId && process.env.MOSHU_BILLING_ENFORCE !== '0') {
        const hold = reserveCredits({
          userId: ownerUserId,
          projectId,
          taskId,
          amount: SPEECH_SEGMENT_COST,
          reason: '重试语音合成',
          idempotencyKey: `speech-retry:${taskId}:${Date.now()}`,
          metadata: { studio: 'speech', retry: true },
        });
        if (hold?.ledgerId) {
          p.creditLedgerId = hold.ledgerId;
          p.reservedCredits = hold.amount;
          db.prepare('UPDATE speech_tasks SET params=?, updatedAt=? WHERE id=?').run(JSON.stringify(p), now(), taskId);
        }
      }
    }
  }
  change(task,'queued','queued','等待重新合成语音');pending.push({projectId,taskId});setImmediate(pump);
  return publicSpeechTask(row(projectId,taskId));
}
function audioResponse(req,res,task) {
  if(task.state==='done'&&task.assetId) {
    const asset=single('assets',task.assetId);
    if(!asset||!availableSpeechAsset(task))fail('这段音频已删除或文件缺失，可复制原文重新生成',404);
    const size=statSync(asset.path).size,range=req.headers.range;
    let start=0,end=size-1,status=200;
    if(range) {
      const match=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(!match){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}
      if(match[1]){start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),end):end;}
      else if(match[2])start=Math.max(0,size-Number(match[2]));
      if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}
      status=206;
    }
    res.writeHead(status,{'Content-Type':asset.mime,'Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'private, no-store',
      ...(status===206?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})});
    if(req.method==='HEAD')return res.end();
    return createReadStream(asset.path,{start,end}).on('error',()=>res.destroy()).pipe(res);
  }
  if(['failed','stopped'].includes(task.state))fail(task.message,409);
  if(req.method==='HEAD'){res.writeHead(202,{'Cache-Control':'no-store'});res.end();return;}
  const run=runs.get(task.id);
  if(run) {
    if(run.archiving){run.settled.then(()=>{if(!res.destroyed)try{audioResponse(req,res,row(task.projectId,task.id));}catch(error){json(res,{error:error.message},error.status||502);}});return;}
    attachSpoolListener(run,res);
  } else {
    const group=waitingAudio.get(task.id)||new Set();group.add(res);waitingAudio.set(task.id,group);
    res.on('close',()=>{group.delete(res);if(!group.size)waitingAudio.delete(task.id);});
  }
}
export async function handleSpeechApi(req,res,path,user = null) {
  const url=new URL(req.url||path,'http://localhost');path=url.pathname;
  if(path==='/api/speech-voice-presets') {
    if(req.method==='GET'){json(res,{presets:db.prepare('SELECT * FROM speech_voice_presets ORDER BY updatedAt DESC').all().map(item=>({id:item.id,...JSON.parse(item.document)}))});return true;}
    if(req.method==='POST') {
      const input=await body(req),name=String(input.name||'').trim();
      if(user && input.projectId) assertProjectAccess(user, input.projectId);
      if(!name||name.length>80)fail('请填写 1 至 80 字的角色名称');
      if(db.prepare('SELECT count(*) AS n FROM speech_voice_presets').get().n>=100)fail('角色预设最多保存 100 个');
      const modelSelection=captureModelSelection(input.projectId,input.modelSelection,'speech').speech;
      if(!modelSelection)fail('请选择语音模型');
      const checked=readTaskInput({...input,text:'角色预设验证'},modelSelection),key=id();
      const preset={name,voiceId:checked.voiceId,speed:checked.speed,volume:checked.volume,modelSelection:{providerId:modelSelection.providerId,modelId:modelSelection.modelId}};
      db.prepare('INSERT INTO speech_voice_presets VALUES(?,?,?)').run(key,JSON.stringify(preset),now());json(res,{id:key,...preset},201);return true;
    }
  }
  const preset=path.match(/^\/api\/speech-voice-presets\/([a-f\d-]{36})$/);
  if(preset&&req.method==='DELETE'){db.prepare('DELETE FROM speech_voice_presets WHERE id=?').run(preset[1]);json(res,{ok:true});return true;}
  const quote = path.match(/^\/api\/projects\/([a-f\d-]{36})\/speech-quote$/);
  if (quote && req.method === 'POST') {
    if (user) assertProjectAccess(user, quote[1]);
    projectDir(quote[1]);
    const input = await body(req, 1024 * 1024);
    json(res, prepareSpeechBatch(quote[1], input).quote);
    return true;
  }
  const batch=path.match(/^\/api\/projects\/([a-f\d-]{36})\/speech-batches(?:\/([a-f\d-]{36})(?:\/(stop|retry|export))?)?$/);
  if(batch) {
    const [,projectId,batchId,action]=batch;
    if (user) assertProjectAccess(user, projectId);
    if(!batchId&&req.method==='GET'){json(res,{batches:listSpeechBatches(projectId),export:{format:'zip',label:'整篇音频包',description:'按段落顺序导出原音频、文案及播放列表。'}});return true;}
    if(!batchId&&req.method==='POST'){json(res,submitSpeechBatch(projectId,await body(req,1024*1024)),202);return true;}
    if(batchId&&!action&&req.method==='GET'){json(res,readSpeechBatch(projectId,batchId));return true;}
    if(action==='stop'&&req.method==='POST'){json(res,stopSpeechBatch(projectId,batchId));return true;}
    if(action==='retry'&&req.method==='POST'){json(res,retrySpeechBatch(projectId,batchId),202);return true;}
    if(action==='export'&&req.method==='GET') {
      const value=readSpeechBatch(projectId,batchId),entries=speechArchiveEntries(value);
      res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':namedFile('配音文案-v'+value.version+'.zip'),'Cache-Control':'no-store'});
      try{await sendSpeechArchive(res,entries);}catch{res.destroy();}return true;
    }
    fail('不支持的配音批次操作',405);
  }
  const draft=path.match(/^\/api\/projects\/([a-f\d-]{36})\/speech-draft$/);
  if(draft && ['GET','PUT'].includes(req.method)) {
    if (user) assertProjectAccess(user, draft[1]);
    projectDir(draft[1]);
    const read = () => db.prepare('SELECT * FROM speech_drafts WHERE projectId=?').get(draft[1]);
    if (req.method === 'GET') {
      const row = read();
      const document = row ? JSON.parse(row.document) : {paragraphs:[],modelSelection:null};
      document.paragraphs = document.paragraphs.map(p => ({pauseAfterMs:400,...p}));
      json(res,{...document,revision:row?.revision || 0,updatedAt:row?.updatedAt || null});
      return true;
    }
    const input = await body(req,1024*1024);
    const saved = tx(() => {
      const current = read();
      if (input.baseRevision !== undefined && input.baseRevision !== (current?.revision || 0)) fail('配音文案已在其他页面更新，请刷新后再编辑',409);
      const document = checkedSpeechDraft(draft[1],input);
      const revision = (current?.revision || 0)+1, updatedAt = now();
      db.prepare('INSERT OR REPLACE INTO speech_drafts VALUES(?,?,?,?)').run(draft[1],JSON.stringify(document),revision,updatedAt);
      return {...document,revision,updatedAt};
    });
    json(res,saved);
    return true;
  }
  const match=path.match(/^\/api\/projects\/([a-f\d-]{36})\/speech(?:\/([a-f\d-]{36})(?:\/(stop|retry|audio))?)?$/);
  if(!match)return false;
  const [,projectId,taskId,action]=match;
  if (user) assertProjectAccess(user, projectId);
  if(!taskId&&req.method==='GET'){json(res,pageSpeechTasks(projectId,{limit:url.searchParams.get('limit')||40,cursor:url.searchParams.get('cursor')||'',purpose:url.searchParams.get('purpose')||''}));return true;}
  if(!taskId&&req.method==='POST'){json(res,submitSpeech(projectId,await body(req)),202);return true;}
  if(taskId&&!action&&req.method==='GET'){json(res,publicSpeechTask(row(projectId,taskId)));return true;}
  if(action==='stop'&&req.method==='POST'){json(res,stopSpeech(projectId,taskId));return true;}
  if(action==='retry'&&req.method==='POST'){json(res,retrySpeech(projectId,taskId,await body(req)),202);return true;}
  if(action==='audio'&&['GET','HEAD'].includes(req.method)){audioResponse(req,res,row(projectId,taskId));return true;}
  return false;
}
function checkedSpeechDraft(projectId,input) {
  if(!input||!Array.isArray(input.paragraphs)||input.paragraphs.length>100)fail('配音文案最多保存 100 段');
  const ids=new Set();let total=0;
  const string=(value,max,name,required=false)=>{if(typeof value!=='string'||value.length>max||(required&&!value.trim())||/[\x00]/.test(value))fail(name+'无效');return value;};
  const paragraphs=input.paragraphs.map(raw=>{
    if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('配音段落无效');
    const paragraph={id:string(raw.id,100,'段落编号',true),speaker:string(raw.speaker??'',80,'角色'),text:string(raw.text??'',12000,'配音文本'),voiceId:string(raw.voiceId??'',200,'声音编号'),speed:raw.speed??1,volume:raw.volume??0,inputMode:raw.inputMode||'literal'};
    paragraph.pauseAfterMs = raw.pauseAfterMs ?? 400;
    if (!Number.isInteger(paragraph.pauseAfterMs) || paragraph.pauseAfterMs < 0 || paragraph.pauseAfterMs > 3000) fail('段尾停顿应在 0 至 3000 毫秒之间');
    if(!['intent','literal'].includes(paragraph.inputMode))fail('配音输入方式无效');
    if(raw.clarity!==undefined&&typeof raw.clarity!=='boolean')fail('配音清晰度选项无效');
    if(raw.clarity===true)paragraph.clarity=true;
    if(ids.has(paragraph.id))fail('段落编号不能重复');ids.add(paragraph.id);
    if(typeof paragraph.speed!=='number'||!Number.isFinite(paragraph.speed)||paragraph.speed<0.5||paragraph.speed>2)fail('语速应在 0.5 至 2 之间');
    if(typeof paragraph.volume!=='number'||!Number.isFinite(paragraph.volume)||paragraph.volume < -12||paragraph.volume>12)fail('音量应在 -12 至 12 dB 之间');
    if(raw.taskId) {const task=row(projectId,string(raw.taskId,36,'语音任务编号',true));paragraph.taskId=task.id;}
    total+=paragraph.text.length;return paragraph;
  });
  if(total>120000)fail('配音文案总长度不能超过 120000 字');
  let modelSelection=null;
  if(input.modelSelection!==null&&input.modelSelection!==undefined) {
    const selection=input.modelSelection;
    modelSelection={providerId:string(selection.providerId,180,'模型服务编号',true),modelId:string(selection.modelId,180,'模型编号',true)};
  }
  return {paragraphs,modelSelection};
}
