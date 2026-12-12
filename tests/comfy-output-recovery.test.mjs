import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

test('workflows persist all outputs atomically and restore rolled-back or stale tasks with the original receipt', async t => {
  const dir = mkdtempSync(join(tmpdir(),'moshu-output-rollback-'));
  process.env.MOSHU_DATA=dir;
  const store=await import('../server/store.mjs');
  const {submit,recover,retry}=await import('../server/tasks.mjs');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=','base64');
  let submitted=0;
  const gpu=createServer((req,res)=>{
    if(req.url==='/prompt'){submitted++;return res.end(JSON.stringify({prompt_id:'first'}));}
    if(req.url==='/history/first')return res.end(JSON.stringify({first:{status:{completed:true},outputs:{'2':{images:[{filename:'one.png'},{filename:'two.png'}]}}}}));
    if(req.url.startsWith('/view?'))return res.end(png);
    res.writeHead(404);res.end();
  });
  gpu.listen(0,'127.0.0.1');
  await once(gpu,'listening');
  t.after(()=>{gpu.closeAllConnections();gpu.close();store.db.close();rmSync(dir,{recursive:true,force:true});});
  const config=store.settings();
  config.comfy={baseUrl:'http://127.0.0.1:'+gpu.address().port,proxyUrl:''};
  store.saveSettings(config);
  const p=store.newProject('multi-output');
  store.db.exec("CREATE TRIGGER storage_failure BEFORE INSERT ON assets WHEN (SELECT count(*) FROM assets)>0 BEGIN SELECT RAISE(FAIL,'temporary capacity error'); END;");
  const task=submit(p.id,{mode:'comfy',content:'Copy an image',options:{workflow:{
    '1':{class_type:'LoadImage',inputs:{image:'input.png'}},'2':{class_type:'SaveImage',inputs:{images:['1',0]}}
  }}});
  async function settled(id){
    for(let i=0;i<250;i++){
      const task=store.single('tasks',id);
      if(!['running','queued'].includes(task.state))return store.publicTask(task);
      await delay(30);
    }
    throw Error('Task did not settle');
  }
  const failure=await settled(task.id);
  assert.equal(failure.state,'failed');
  assert.deepEqual(failure.assetIds,[]);
  assert.deepEqual(store.project(p.id).assets,[]);
  assert.deepEqual(readdirSync(join(store.projectDir(p.id),'assets')),[]);
  let replacementRequests=0;
  const replacement=createServer((req,res)=>{replacementRequests++;res.writeHead(404);res.end();});
  replacement.listen(0,'127.0.0.1');await once(replacement,'listening');
  t.after(()=>{replacement.closeAllConnections();replacement.close();});
  config.comfy={baseUrl:'http://127.0.0.1:'+replacement.address().port,proxyUrl:''};store.saveSettings(config);
  store.db.exec('DROP TRIGGER storage_failure');
  retry(p.id,task.id);
  const success=await settled(task.id);
  assert.equal(success.state,'done');
  assert.equal(success.assetIds.length,2);
  assert.deepEqual(store.project(p.id).assets.map(a=>a.id),success.assetIds);
  assert.equal(submitted,1);
  assert.equal(replacementRequests,0,'Changing to server B must not redirect recovery of a receipt accepted by A');

  // Old versions marked an uncommitted ID as a finished project artifact.
  const legacy=store.newProject('legacy');
  const broken=store.id(),missing=store.id(),when=store.now();
  const original=store.single('tasks',task.id);
  store.db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(broken,legacy.id,store.id(),'done','done','已完成',original.params,JSON.stringify({...JSON.parse(original.checkpoint),assetIds:[missing]}),when,when);
  store.message(legacy.id,'assistant','此前完成',[missing],broken);
  recover();
  assert.equal(store.single('tasks',broken).state,'failed');
  assert.deepEqual(store.project(legacy.id).messages[0].assetIds,[]);
  retry(legacy.id,broken);
  const repaired=await settled(broken);
  assert.equal(repaired.state,'done');
  const history=store.project(legacy.id).messages;
  assert.equal(history.length,1);
  assert.deepEqual(history[0].assetIds,repaired.assetIds);
  assert.equal(repaired.assetIds.length,2);
  assert.equal(submitted,1);
});
