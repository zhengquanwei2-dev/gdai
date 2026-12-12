import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

test('automatic dispatch only falls back before tools; mixed dispatch never drops or executes sibling calls',{timeout:30000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'moshu-auto-safety-'));process.env.MOSHU_DATA=dir;
  const store=await import('../server/store.mjs'),{pluginChat}=await import('../server/providers.mjs'),{submit}=await import('../server/tasks.mjs');
  let scenario='late-rejection',requests=[];
  const call=(name,args={})=>({id:'call-'+Math.random().toString(16).slice(2),type:'function',function:{name,arguments:JSON.stringify(args)}});
  const server=createServer(async(req,res)=>{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=JSON.parse(Buffer.concat(chunks));requests.push(body);
    const round=requests.length,plugin=body.tools?.find(tool=>tool.function.name!=='dispatch_task')?.function.name;
    let message={role:'assistant',content:'Finished safely.'};
    if(scenario==='late-rejection'&&round===1)message={role:'assistant',content:null,tool_calls:[call(plugin)]};
    if(scenario==='late-rejection'&&round===2 || scenario==='first-rejection'&&round===1){res.writeHead(400,{'content-type':'application/json'});res.end(JSON.stringify({error:{message:'tools are not supported'}}));return;}
    if(scenario==='first-rejection'&&round===2)message={role:'assistant',content:'{"steps":["chat"],"prompt":"hello"}'};
    if(scenario==='mixed'&&round===1)message={role:'assistant',content:null,tool_calls:[call(plugin),call('dispatch_task',{kind:'code',prompt:'make a page'})]};
    if(scenario==='mixed'&&round===2)message={role:'assistant',content:null,tool_calls:[call(plugin)]};
    if(scenario==='mixed'&&round===3)message={role:'assistant',content:null,tool_calls:[call('dispatch_task',{kind:'code',prompt:'make a page'})]};
    if(scenario==='multiple-dispatch'&&round===1)message={role:'assistant',content:null,tool_calls:[call('dispatch_task',{kind:'image',prompt:'image'}),call('dispatch_task',{kind:'code',prompt:'page'})]};
    res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({choices:[{message,finish_reason:message.tool_calls?'tool_calls':'stop'}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));store.db.close();await rm(dir,{recursive:true,force:true})});
  const provider={baseUrl:'http://127.0.0.1:'+server.address().port+'/v1',model:'fixture',apiKey:''};
  const plugins=[{id:'clock',name:'Fixture clock',url:'builtin:project-time'}];
  const settings=store.settings();settings.chat=provider;settings.plugins=plugins;store.saveSettings(settings);
  const project=store.newProject('Isolated dispatch check');
  store.db.prepare('UPDATE projects SET requirements=? WHERE id=?').run('Always use the project identity requirement-9204.',project.id);
  async function settle(task){for(let i=0;i<200;i++){const row=store.project(project.id).tasks.find(item=>item.id===task.id);if(!['queued','running'].includes(row.state))return row;await delay(25)}throw Error('Task did not finish')}
  const failed=await settle(submit(project.id,{mode:'auto',content:'Read the clock',pluginIds:['clock']}));
  assert.equal(failed.state,'failed');assert.equal(requests.length,2,'later rejection cannot trigger classifier and repeat the plugin');
  assert.match(requests[0].messages[0].content,/requirement-9204/,'auto planning carries project requirements');
  assert.equal(failed.steps.filter(step=>step.label.startsWith('正在调用 ')).length,1);
  scenario='first-rejection';requests=[];
  const completed=await settle(submit(project.id,{mode:'auto',content:'Just answer hello'}));
  assert.equal(completed.state,'done',completed.message);assert.equal(requests.length,3,'first tool rejection can use classifier fallback');
  assert.equal(requests[1].tools,undefined);
  for(const request of requests)assert.match(request.messages[0].content,/requirement-9204/,'requirements survive compatibility routing and final chat');
  scenario='direct';requests=[];
  const chat=await settle(submit(project.id,{mode:'chat',content:'What is the identity?'}));
  assert.equal(chat.state,'done',chat.message);assert.equal(requests.length,1);
  assert.match(requests[0].messages[0].content,/requirement-9204/,'explicit chat carries project requirements');
  scenario='mixed';requests=[];const progress=[];
  const dispatched=await pluginChat(provider,[{role:'user',content:'Read the clock then make a page'}],plugins,message=>progress.push(message),{dispatch:true});
  assert.deepEqual(dispatched,{dispatch:{steps:['code'],prompt:'make a page'}});
  assert.equal(progress.filter(message=>message.startsWith('正在调用 ')).length,1,'mixed round runs no plugin; separated next round runs exactly once');
  const declined=requests[1].messages.filter(message=>message.role==='tool');
  assert.equal(declined.length,2);assert.ok(declined.every(message=>JSON.parse(message.content).executed===false));
  assert.equal(requests[2].messages.filter(message=>message.role==='tool').length,3);
  scenario='multiple-dispatch';requests=[];
  const answer=await pluginChat(provider,[{role:'user',content:'Explain the options'}],[],()=>{},{dispatch:true});
  assert.equal(answer,'Finished safely.');assert.equal(requests[1].messages.filter(message=>message.role==='tool').length,2);
});
