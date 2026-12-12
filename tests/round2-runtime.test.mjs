import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {scheduleResource,schedulerState} from '../server/resource-queue.mjs';
import {selectDocument,selectHistory} from '../server/context-selection.mjs';
import {inspectSource} from '../server/code-diagnostics.mjs';
import {advanceWalk} from '../public/character-roaming.js';

test('scheduler never exceeds two runs and serializes the same resource',async()=>{
  let active=0,peak=0;const resources=new Set();
  await Promise.all(Array.from({length:8},(_,i)=>scheduleResource('test-'+i,['resource-'+i%3],async()=>{
    assert.equal(resources.has(i%3),false); resources.add(i%3);active++;peak=Math.max(peak,active);
    await delay(12);active--;resources.delete(i%3);
  })));
  assert.equal(peak,2);assert.equal(schedulerState().limit,2);
});
test('document selection reaches tail facts and reports omitted ranges',()=>{
  const text=Array.from({length:2000},(_,i)=>i===1999?'合同验收口令为尾部唯一值 NEBULA-719。':'一般背景资料，编号'+i+'，本段用于描述日常工作流程。').join('\n');
  const excerpt=selectDocument(text,'合同验收口令是什么',4000);
  assert.match(excerpt.text,/NEBULA-719/);assert.equal(excerpt.complete,false);assert.ok(excerpt.ranges.some(r=>r.to===2000));
  assert.ok(excerpt.selectedCharacters<=4000);
  assert.ok(selectDocument(text,'合同验收口令是什么',1200).selectedCharacters>0,'small per-file budgets still include an excerpt');
  const history=[{role:'user',content:'必须使用绿色品牌，不要引入广告'},...Array.from({length:40},(_,i)=>({role:'assistant',content:'进度'+i}))];
  assert.match(JSON.stringify(selectHistory(history).messages),/绿色品牌/);
  const longHistory=[history[0],...Array.from({length:35},()=>({role:'assistant',content:'长回复'.repeat(3000)}))];
  const selected=selectHistory(longHistory);assert.match(JSON.stringify(selected.messages),/绿色品牌/);assert.ok(selected.messages.reduce((sum,m)=>sum+m.content.length,0)<=28000);
});
test('source diagnostics find syntax and file reference errors without running code',async t=>{
  const root=await mkdtemp(join(tmpdir(),'moshu-check-'));t.after(()=>rm(root,{recursive:true,force:true}));
  await writeFile(join(root,'broken.mjs'),'const value = ;');await writeFile(join(root,'bad.json'),'{ nope }');
  await writeFile(join(root,'index.html'),'<img src="missing.png">');
  await writeFile(join(root,'safe.mjs'),'throw new Error("THIS MUST NOT EXECUTE")');
  const report=await inspectSource(root);
  assert.equal(report.issues.length,3);assert.equal(report.checks.find(c=>c.name==='safe.mjs').status,'passed');assert.equal(report.issues.find(c=>c.path==='broken.mjs').line,1);
});
test('character stays on the input width and turns around at both edges',()=>{
  assert.deepEqual(advanceWalk({x:95,direction:1,width:100,distance:10}),{x:100,direction:-1,edge:true});
  assert.deepEqual(advanceWalk({x:2,direction:-1,width:100,distance:10}),{x:0,direction:1,edge:true});
  assert.equal(advanceWalk({x:100,direction:1,width:30,distance:0}).x,30);
});
