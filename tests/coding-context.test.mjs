import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

test('native coding uses project decisions, prior image pixels, selected MCP, unique assets and truthful draft recovery', {timeout: 280000}, async () => {
  const temp=await mkdtemp(join(tmpdir(),'moshu-code-test-'));
  process.env.MOSHU_DATA=temp;
  process.env.PYTHONDONTWRITEBYTECODE='1';
  const store=await import('../server/store.mjs');
  const {submit,retry,stopTask}=await import('../server/tasks.mjs');
  const requests=[];
  let scenario='create';
  let slow=false;
  const provider=createServer(async(req,res)=>{
    const chunks=[]; for await(const chunk of req)chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks));requests.push(body);
    const names=(body.tools||[]).map(t=>t.function.name);
    let message={role:'assistant',content:'Discussed layout.'}, reason='stop';
    if(names.includes('finish')){
      const turn=body.messages.slice(body.messages.findLastIndex(m=>m.role==='user')+1);
      const actions=turn.flatMap(m=>m.tool_calls||[]).length;
      let name='project_files',args;
      if (scenario==='stop' && actions>0) await delay(2500);
      if(scenario==='fail' && actions>0){res.writeHead(401);res.end('{}');return;}
      if(scenario==='create' && actions===0)args={operation:'plugin',path:'plugin_0_0',content:'{}'};
      else if(scenario==='broken' && actions===0){
        args={operation:'write',path:'index.html',content:'<script src="missing-script.js"></script>'};
      }else if((scenario==='create'&&actions===1) || (['fail','resume','review','stop'].includes(scenario)&&actions===0)){
        args={operation:'write',path:'index.html',content:'<h1>'+scenario+'</h1>'};
      }else{name='finish';args={message:'Finished.'};}
      if(scenario==='create'&&process.env.MOSHU_TEST_SLOW_TURN==='1' && !slow){slow=true; await delay(123000);}
      message={role:'assistant',content:null,tool_calls:[{id:'call_'+randomUUID().slice(0,8),type:'function',function:{name,arguments:JSON.stringify(args)}}]};reason='tool_calls';
    }
    res.writeHead(200,{'content-type':'application/json'});
    res.end(JSON.stringify({id:'chatcmpl-'+randomUUID(),object:'chat.completion',created:1,model:'test',choices:[{index:0,message,finish_reason:reason}],usage:{prompt_tokens:400,completion_tokens:60,total_tokens:460}}));
  });
  provider.listen(0,'127.0.0.1');await once(provider,'listening');
  let failedRun=false;
  try{
    const s=store.settings();
    s.chat={baseUrl:'http://127.0.0.1:'+provider.address().port+'/v1',model:'fixture',apiKey:''};
    s.plugins=[{id:'time',name:'Clock',url:'builtin:project-time'}];store.saveSettings(s);
    const p=store.newProject('Fixture'),folder=store.projectDir(p.id);
    store.db.prepare('UPDATE projects SET requirements=? WHERE id=?').run('固定要求：页面使用 brand-coral-4207 品牌规范。',p.id);
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=','base64');
    const assets=[png,Buffer.concat([png,Buffer.from([0])])].map(buffer=>store.addAsset({projectId:p.id,name:'example.png',mime:'image/png',buffer}));
    const brief=store.addAsset({projectId:p.id,name:'brief.txt',mime:'text/plain',buffer:Buffer.from('Match spacing 32px')});
    async function terminal(t){for(let i=0;i<1400;i++){const row=store.project(p.id).tasks.find(x=>x.id===t.id);if(!['queued','running'].includes(row.state))return row;await delay(165);}throw Error('test timeout');}
    const run=body=>terminal(submit(p.id,body));
    await run({mode:'chat',content:'必须保留 Unique brand amber-8311',assetIds:[...assets.map(a=>a.id),brief.id]});
    await run({mode:'chat',content:'Analyze the photo again'});
    assert.match(JSON.stringify(requests.at(-1)),/data:image\/png;base64/);
    for(let i=0;i<28;i++)store.message(p.id,'assistant','Recent discussion '+i+' '+'.'.repeat(3000));
    const start=Date.now();
    const first=await run({mode:'code',content:'Build the earlier specification and consult the clock.',pluginIds:['time']});
    if(process.env.MOSHU_TEST_SLOW_TURN==='1')assert.ok(Date.now()-start>=123000);
    assert.equal(first.state,'done',first.message);
    assert.equal(first.diagnostics.scope,'source');
    const agentRequests=requests.filter(r=>r.tools?.some(t=>t.function.name==='finish'));
    const wire=JSON.stringify(agentRequests);
    for(const needle of ['amber-8311','brand-coral-4207','Match spacing 32px','data:image/png;base64','plugin_0_0','example-2.png'])assert.ok(wire.includes(needle),needle);
    const outputs=agentRequests.flatMap(r=>r.messages.filter(m=>m.role==='tool')).map(m=>JSON.stringify(m.content));
    assert.ok(outputs.some(out=>out.includes('GMT') && !out.includes('HTTP Error')), 'selected plugin returned live clock result');
    assert.notDeepEqual(await readFile(join(folder,'source/assets/example.png')),await readFile(join(folder,'source/assets/example-2.png')));
    scenario='noop';
    const noop=await run({mode:'code',content:'Change the heading to Blue'});
    assert.equal(noop.state,'failed');
    assert.match(noop.message,/没有修改/);
    scenario='fail';
    const failed=await run({mode:'code',content:'Continue the changes'});
    assert.equal(failed.state,'failed');
    assert.equal(await readFile(join(folder,'source','index.html'),'utf8'),'<h1>create</h1>');
    assert.equal(await readFile(join(folder,'draft-source','index.html'),'utf8'),'<h1>fail</h1>');
    const info=JSON.parse(await readFile(join(folder,'code-draft.json'),'utf8'));
    assert.equal(info.taskId,failed.id);assert.equal(info.entry,'index.html');
    await writeFile(join(folder,'draft-source','draft-marker.json'),'{"draftOnly":true}');
    scenario='review';
    const beforeReview=requests.length;
    const reviewed=await run({mode:'code',content:'Explain this project.',assetIds:assets.map(a=>a.id),
      options:{reviewOnly:true,resumeDraft:true,fileOnlyAssetIds:assets.map(a=>a.id)}});
    assert.equal(reviewed.state,'done',reviewed.message);
    assert.equal(reviewed.diagnostics.scope,'draft-source');
    assert.ok(reviewed.diagnostics.checks.some(check=>check.name==='draft-marker.json'),'review diagnostics inspect the reviewed draft');
    assert.deepEqual(reviewed.changedFiles,[]);
    const reviewWire=JSON.stringify(requests.slice(beforeReview));
    assert.ok(!reviewWire.includes('data:image/png;base64'),'file-only excludes pixels from cached native history');
    assert.ok(reviewWire.includes('本轮仅审阅代码'),'project tool refused the attempted write');
    assert.equal(await readFile(join(folder,'source','index.html'),'utf8'),'<h1>create</h1>');
    assert.equal(await readFile(join(folder,'draft-source','index.html'),'utf8'),'<h1>fail</h1>');
    assert.deepEqual(JSON.parse(await readFile(join(folder,'code-draft.json'),'utf8')),info);
    await rm(join(folder,'draft-source','draft-marker.json'));
    scenario='resume';
    const fixed=await terminal(retry(p.id,failed.id));
    assert.equal(fixed.state,'done',fixed.message);
    assert.deepEqual(fixed.changedFiles,['index.html']);
    assert.equal(await readFile(join(folder,'source','index.html'),'utf8'),'<h1>resume</h1>');
    scenario='broken';
    const beforeBroken=requests.length;
    const broken=await run({mode:'code',content:'Build the next version.'});
    assert.equal(broken.state,'failed');
    assert.match(broken.message,/missing-script\.js/);
    assert.ok(!JSON.stringify(requests.slice(beforeBroken)).includes('data:image/png;base64'),'last explicit use as files persists');
    assert.equal(await readFile(join(folder,'source','index.html'),'utf8'),'<h1>resume</h1>');
    assert.match(await readFile(join(folder,'draft-source','index.html'),'utf8'),/missing-script/);
    scenario='stop';
    const stopping=submit(p.id,{mode:'code',content:'Save a draft and continue'});
    for(let n=0;n<260;n++) {
      if(await readFile(join(folder,'draft-source','index.html'),'utf8').catch(()=>null)==='<h1>stop</h1>')break;
      await delay(125);
    }
    assert.equal(await readFile(join(folder,'draft-source','index.html'),'utf8'),'<h1>stop</h1>');
    stopTask(p.id,stopping.id);
    const stopped=await terminal(stopping);
    assert.equal(stopped.state,'stopped',stopped.message);
    assert.equal(await readFile(join(folder,'source','index.html'),'utf8'),'<h1>resume</h1>');
    assert.equal(await readFile(join(folder,'draft-source','index.html'),'utf8'),'<h1>stop</h1>');
  }catch(error){
    failedRun=true;
    throw error;
  }finally{
    provider.closeAllConnections();await new Promise(r=>provider.close(r));store.db.close();
    if(failedRun&&process.env.MOSHU_TEST_KEEP_FAILED==='1')console.error('隔离诊断目录：'+temp);
    else await rm(temp,{recursive:true,force:true});
  }
});
