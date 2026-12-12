import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';

async function unusedPort() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}

test('Studio V2 protects creative documents through authenticated HTTP', async t => {
  const data = await mkdtemp(join(tmpdir(), 'studio-integrity-v2-'));
  const [port, preview] = await Promise.all([unusedPort(), unusedPort()]);
  const origin = 'http://127.0.0.1:' + port;
  const password = testAdminPassword();
  const server = spawn(process.execPath, ['server/main.mjs'], { windowsHide: true, stdio: 'ignore',
    env: { ...process.env, MOSHU_DATA: data, PORT: String(port), MOSHU_PREVIEW_PORT: String(preview), MOSHU_ADMIN_INIT_PASSWORD: password } });
  const stopped = once(server, 'exit');
  t.after(async () => { if (server.exitCode === null && server.signalCode === null) server.kill(); await stopped; await rm(data, {recursive:true,force:true,maxRetries:5}); });
  for (let i=0; i<100; i++) {
    if (await fetch(origin + '/api/health').then(r => r.ok).catch(() => false)) break;
    await delay(75);
  }
  const request = await loginTestAdmin(origin, password);
  const write = (path, body, method='PUT') => request(path, {method, headers:{'content-type':'application/json'}, body:JSON.stringify(body)});
  const project = await (await write('/api/projects', {title:'工作保护回归'}, 'POST')).json();
  const path = '/api/projects/' + project.id;
  const board = {nodes:[{id:'a',type:'note'},{id:'b',type:'note'}],edges:[{from:'a',to:'b'}],viewport:{x:7,y:12,zoom:1.2}};
  await t.test('stale canvas saves preserve the winning revision including an intentionally empty board', async () => {
    assert.equal((await write(path+'/canvas', {...board,baseRevision:0})).status,200);
    const responses=await Promise.all([1,2].map(()=>write(path+'/canvas',{...board,baseRevision:1})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
    assert.equal((await write(path+'/canvas',{...board,nodes:[],edges:[],baseRevision:2})).status,200);
    assert.deepEqual((await (await request(path+'/canvas')).json()).nodes,[]);
  });
  await t.test('pin retries append a single image and preserve existing edges and viewport', async () => {
    const current=await (await request(path+'/canvas')).json();
    assert.equal((await write(path+'/canvas',{...board,baseRevision:current.revision})).status,200);
    const upload=await request(path+'/uploads',{method:'POST',headers:{'content-type':'image/png','x-filename':'poster.png'},body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6LhwAAAAASUVORK5CYII=','base64')});
    assert.equal(upload.status,201);
    const pin={assetId:(await upload.json()).id,operationId:randomUUID()};
    const results=await Promise.all([1,2].map(()=>write(path+'/canvas/pins',pin,'POST')));
    assert.ok(results.every(r=>r.ok), 'pin endpoint accepts both deliveries');
    const saved=await (await request(path+'/canvas')).json();
    assert.equal(saved.nodes.length,3); assert.equal(saved.edges.length,1); assert.deepEqual(saved.viewport,board.viewport);
    assert.equal(saved.nodes[2].assetId,pin.assetId);
  });
  await t.test('create-only starter preserves earlier source content', async () => {
    const file=path+'/source/index.html';
    assert.equal((await write(file,{content:'existing',createOnly:true})).status,200);
    assert.equal((await write(file,{content:'template',createOnly:true})).status,409);
    assert.equal((await (await request(file)).json()).content,'existing');
  });
  await t.test('speech drafts round-trip explicit zero, a chosen pause and historical default', async () => {
    const paragraphs=[{id:'a',text:'一',pauseAfterMs:0},{id:'b',text:'二',pauseAfterMs:700},{id:'c',text:'三'}];
    assert.equal((await write(path+'/speech-draft',{paragraphs,baseRevision:0})).status,200);
    const draft=await (await request(path+'/speech-draft')).json();
    assert.deepEqual(draft.paragraphs.map(p=>p.pauseAfterMs),[0,700,400]);
    const results=await Promise.all([1,2].map(()=>write(path+'/speech-draft',{paragraphs,baseRevision:1})));
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  });
  await t.test('draft mixdown uses the selected takes, script order and silence durations', async () => {
    const sqlite = new DatabaseSync(join(data,'studio.sqlite'));
    const takes = [];
    try {
      for (const [index,amplitude] of [1000,2000,3000,4000,5000].entries()) {
        const samples = 4410;
        const wav = Buffer.alloc(44+samples*2);
        wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
        wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
        wav.writeUInt32LE(44100,24); wav.writeUInt32LE(88200,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
        wav.write('data',36); wav.writeUInt32LE(samples*2,40);
        for (let frame=0; frame<samples; frame++) wav.writeInt16LE(amplitude,44+2*frame);
        const response=await request(path+'/uploads',{method:'POST',headers:{'content-type':'audio/wav','x-filename':'take-'+index+'.wav'},body:wav});
        assert.equal(response.status,201);
        const asset=await response.json(), id=randomUUID(), ts=new Date().toISOString();
        const params={text:'台词'+index,voiceId:'',speed:1,volume:0,inputMode:'literal',selection:{providerId:'fixture',modelId:'fixture'}};
        sqlite.prepare('INSERT INTO speech_tasks(id,projectId,requestId,state,phase,message,params,assetId,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?)')
          .run(id,project.id,id,'done','done','fixture',JSON.stringify(params),asset.id,ts,ts);
        takes.push({id,text:params.text});
      }
    } finally {sqlite.close();}
    const paragraphs=[4,1,3].map((i,index)=>({id:'p'+index,text:takes[i].text,taskId:takes[i].id,pauseAfterMs:[100,0,200][index]}));
    const {revision}=await (await write(path+'/speech-draft',{paragraphs})).json();
    const endpoint=path+'/speech/mixdown';
    const mixed=await write(endpoint,{draftRevision:revision,format:'wav'},'POST');
    assert.equal(mixed.status,201);
    const payload=await mixed.json();
    const audio=Buffer.from(await (await request(payload.asset.url)).arrayBuffer());
    const header=audio.indexOf('data',36);
    assert.ok(header >= 36);
    const frames=audio.readUInt32LE(header+4)/4;
    assert.ok(Math.abs(frames-26460)<=2,'three 100 ms takes plus 300 ms silence');
    const level=seconds=>audio.readInt16LE(header+8+Math.floor(seconds*44100)*4);
    assert.ok(level(.05)>level(.35) && level(.35)>level(.25) && level(.25)>0,'order of the three bound takes');
    assert.equal(level(.15),0); assert.equal(level(.5),0);
    assert.equal((await write(endpoint,{draftRevision:revision-1,format:'wav'},'POST')).status,409);
    const dbForPlayback = new DatabaseSync(join(data,'studio.sqlite'));
    try {
      const id = takes[4].id;
      const row = dbForPlayback.prepare('SELECT params FROM speech_tasks WHERE id=?').get(id);
      const params = JSON.parse(row.params);
      const update = dbForPlayback.prepare('UPDATE speech_tasks SET params=? WHERE id=?');
      update.run(JSON.stringify({...params,preview:true}),id);
      assert.equal((await write(endpoint,{draftRevision:revision,format:'wav'},'POST')).status,409,'preview audio cannot substitute for a full take');
      update.run(row.params,id);
    } finally { dbForPlayback.close(); }
    paragraphs[0].text='修改之后需要重录';
    const next=await (await write(path+'/speech-draft',{paragraphs,baseRevision:revision})).json();
    assert.equal((await write(endpoint,{draftRevision:next.revision,format:'wav'},'POST')).status,409);
  });
  await t.test('workflow preflight returns dependency order and locates malformed inputs before execution', async () => {
    const url = '/api/workflows/preflight';
    const check = async graph => {
      const result = await write(url,{graph},'POST');
      assert.equal(result.status,200);
      return result.json();
    };
    const graph = {'1':{class_type:'PreviewImage',inputs:{images:['7',0]}},'7':{class_type:'LoadImage',inputs:{image:'poster.png'}}};
    const good = await check(graph);
    assert.deepEqual(good.order,['7','1']);
    assert.equal(good.resourceStatus,'unverified');
    for (const broken of [{}, {'1':null}, {'1':{class_type:'LoadImage',inputs:{}}}, {'1':{class_type:'PreviewImage',inputs:{images:['9',0]}}},
      {'1':{class_type:'CustomNode',inputs:{a:['2',0]}},'2':{class_type:'CustomNode',inputs:{b:['1',0]}}}]) {
      const result = await check(broken);
      assert.equal(result.valid,false);
      assert.ok(result.issues.length);
    }
    for (const images of [[7,0],['7'],['7',2],true]) {
      const result=await check({...graph,'1':{class_type:'PreviewImage',inputs:{images}}});
      assert.equal(result.valid,false,'invalid image input '+JSON.stringify(images));
      assert.ok(result.issues.some(issue=>issue.nodeId==='1' && issue.input==='images'));
    }
    const rejected=await write(path+'/messages',{mode:'comfy',content:'运行工作流',options:{sourceStudio:'workflow',workflow:{'1':{class_type:'PreviewImage',inputs:{}}}}},'POST');
    assert.equal(rejected.status,422);
  });
  await t.test('older tasks and assets remain reachable by cursor or server-side exception filter', async () => {
    const sqlite = new DatabaseSync(join(data,'studio.sqlite'));
    const oldTask = randomUUID();
    try {
      const insert=sqlite.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)');
      for (let i=0; i<31; i++) {
        const id=i===0?oldTask:randomUUID(), ts=new Date(Date.UTC(2025,0,1,0,0,i)).toISOString();
        insert.run(id,project.id,id,i===0?'uncertain':'done','image','history',JSON.stringify({mode:'image',content:'history',options:{sourceStudio:'image'}}),'{}',ts,ts);
      }
    } finally { sqlite.close(); }
    const page=async (endpoint,params) => (await request(endpoint+'?'+new URLSearchParams(params))).json();
    const query={kind:'image',limit:'30',projectId:project.id};
    const first=await page('/api/tasks',query);
    assert.equal(first.tasks.length,30); assert.ok(first.nextCursor);
    const next=await page('/api/tasks',{...query,cursor:first.nextCursor});
    assert.deepEqual(next.tasks.map(t=>t.id),[oldTask]);
    const exceptions=await page('/api/tasks',{...query,state:'abnormal'});
    assert.equal(exceptions.tasks[0].id,oldTask);
    assert.equal(exceptions.tasks[0].sourceStudio,'image');
    assert.equal(exceptions.tasks[0].actions.review,exceptions.tasks[0].actions.detail);
    assert.equal(exceptions.tasks[0].actions.retry,undefined);
    const removed = randomUUID();
    const taskId = first.tasks[0].id;
    const outputDb = new DatabaseSync(join(data,'studio.sqlite'));
    try {
      outputDb.prepare('UPDATE tasks SET checkpoint=? WHERE id=?').run(JSON.stringify({assetIds:[removed]}),taskId);
    } finally { outputDb.close(); }
    const missing = await page('/api/tasks',{...query,state:'missing'});
    assert.deepEqual(missing.tasks.map(t=>t.id),[taskId]);
    assert.deepEqual(missing.tasks[0].missingAssetIds,[removed]);
    assert.ok((await page('/api/tasks',{...query,state:'abnormal'})).tasks.some(t=>t.id===taskId));
    assert.ok(!(await page('/api/tasks',{...query,state:'done'})).tasks.some(t=>t.id===taskId));
    assert.equal((await (await request('/api/tasks/image/'+taskId)).json()).state,'missing');

    const uploaded = await request(path+'/uploads', {
      method: 'POST', headers: { 'content-type': 'text/plain', 'x-filename': 'doc-0.txt' }, body: 'sample',
    });
    assert.equal(uploaded.status, 201);
    const { id: originalId } = await uploaded.json();
    const assetDb = new DatabaseSync(join(data, 'studio.sqlite'));
    try {
      const addSample = assetDb.prepare(
        `INSERT INTO assets(id, projectId, name, mime, path, metadata, createdAt)
         SELECT ?, projectId, ?, mime, ?, metadata, ? FROM assets WHERE id=?`,
      );
      for (let i = 1; i <= 80; i++) {
        const id = randomUUID();
        const relativePath = project.id + '/assets/' + id;
        await copyFile(join(data, 'projects', project.id, 'assets', originalId), join(data, 'projects', relativePath));
        addSample.run(id, 'doc-' + i + '.txt', relativePath, new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString(), originalId);
      }
    } finally {
      assetDb.close();
    }
    const filters={type:'document',limit:'80',projectId:project.id};
    const files=await page('/api/resources',filters);
    const tail=await page('/api/resources',{...filters,cursor:files.nextCursor});
    assert.equal(new Set([...files.resources,...tail.resources].map(r=>r.id)).size,81);
    assert.equal(tail.nextCursor,null);
  });
  await t.test('abnormal history is filtered on server and uploaded resources identify their origin', async () => {
    const tasks=await request('/api/tasks?state=abnormal&limit=1');
    assert.equal(tasks.status,200); assert.ok((await tasks.json()).tasks.every(t=>t.state!=='done'));
    const resources=await (await request('/api/resources?type=image&projectId='+project.id)).json();
    assert.equal(resources.resources[0].source.kind,'upload');
  });
});
