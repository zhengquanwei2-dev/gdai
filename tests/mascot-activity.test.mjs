import test from 'node:test';
import assert from 'node:assert/strict';
import { describeActivity } from '../public/mascot-activity.js';
import { selectWorkspaceTask, createActivityPresentation } from '../public/mascot-activity.js';

const taskCue = (task, other = {}) => describeActivity({ task: {state: 'running', ...task}, ...other });
const wf = (phase, count) => ({kind: 'workflow', phase, count});

test('不同任务事件切换动作；停止请求与已停止的文案不能混用', () => {
  assert.equal(describeActivity().scene, 'idle');
  assert.equal(describeActivity({typing: true}).scene, 'typing');
  assert.equal(taskCue({state:'queued',step:'code'},{typing:true}).scene,'queued');
  assert.equal(taskCue({step:'planning',requestedMode:'code'}).scene,'thinking');
  assert.equal(taskCue({step:'image'}).scene, 'painting');
  assert.equal(taskCue({state:'stopped',step:'comfy'}).label,'任务已停止');
  assert.equal(taskCue({state:'queued',stopping:true}).label,'正在停止任务');
  assert.equal(taskCue({state:'uncertain'}, {typing:true}).scene,'review');
  assert.equal(taskCue({state:'failed'}, {typing:true}).scene,'typing');
  assert.equal(taskCue({state:'failed'}).scene,'failure');
  assert.equal(taskCue({state:'done',step:'chat'}).scene,'success');
});

test('每个工作区仅选择自己的任务，语音生成不沿用聊天完成态', () => {
  const project={id:'p',tasks:[
    {id:'image',requestedMode:'image',state:'running'},
    {id:'flow',requestedMode:'comfy',state:'queued'},
    {id:'code',requestedMode:'code',state:'done'},
    {id:'chat',requestedMode:'chat',state:'done',conversationId:'p'},
    {id:'other',requestedMode:'chat',state:'running',conversationId:'another'},
  ],speechTasks:[{id:'voice-old',state:'done',createdAt:'2026-01-01'},{id:'voice',state:'running',createdAt:'2026-02-01'}]};
  for(const [view,id] of [['image','image'],['workflow','flow'],['code','code'],['chat','chat'],['speech','voice']])assert.equal(selectWorkspaceTask(project,view)?.id,id);
  assert.equal(selectWorkspaceTask(project,'chat','another').id,'other');
  const speech=selectWorkspaceTask(project,'speech');
  assert.equal(describeActivity({task:speech}).label,'正在生成配音');
  assert.equal(selectWorkspaceTask({id:'p',tasks:[project.tasks[3]]},'image'),undefined);
});

test('只庆祝观察到的任务完成，旧结果待命；真实语音状态不会掩盖执行和错误', () => {
  let time=100;const present=createActivityPresentation({now:()=>time,celebrationMs:1800});
  const call=(task,extra={})=>present({scope:'p:chat',task,...extra});
  assert.equal(call({id:'old',state:'done'}).description.scene,'idle');
  call({id:'new',state:'running',step:'chat'});
  assert.equal(call({id:'new',state:'done'}).description.scene,'success');
  time+=1000;assert.equal(call({id:'new',state:'done'}).description.scene,'success');
  time+=900;assert.equal(call({id:'new',state:'done'}).description.scene,'idle');
  assert.equal(call({id:'new',state:'done'},{playback:{state:'playing'}}).description.label,'正在播放配音');
  assert.equal(call({id:'new',state:'done'},{playback:{state:'paused'}}).description.scene,'idle');
  assert.equal(call({id:'new',state:'running',step:'code'},{playback:{state:'playing'}}).description.scene,'coding');
  assert.equal(call({id:'new',state:'failed'},{playback:{state:'playing'}}).description.scene,'failure');
  assert.equal(present({scope:'p:image',task:{id:'new',state:'done'}}).description.scene,'idle');
});

test('每次新模型请求都等待自己的首段；工具结束后不沿用旧答复或工具动作', () => {
  const t={step:'chat',partial:'上一轮答复，绝不应展示',message:'正在整理回答'};
  const r=(...rounds)=>({rounds});
  const wait={phase:'reply',status:'running',startedAt:100};
  const words={...wait,firstTextAt:111};
  const finished={...words,status:'done',finishReason:'tool_calls'};
  assert.equal(taskCue({...t,modelObservation:r(wait)}).scene,'thinking');
  assert.equal(taskCue({...t,modelObservation:r(words)}).scene,'speaking');
  assert.equal(taskCue({...t,message:'正在调用 秘密参数',modelObservation:r(finished)}).scene,'tool');
  const resumed={...t,message:'工具已完成 私有名称',modelObservation:r(finished,wait)};
  assert.equal(taskCue(resumed).scene,'thinking');
  assert.equal(taskCue({...resumed,modelObservation:r(finished,words)}).scene,'speaking');
  assert.equal(taskCue({...t,message:'正在回复',modelObservation:r(finished,wait)}).scene,'thinking');
  assert.equal(taskCue({...t,steps:[{label:'正在调用 旧插件'}]}).scene,'thinking');
  assert.equal(taskCue({...t,modelObservation:r({...words,status:'done',finishReason:'stop'})}).label,'正在整理答复');
  assert.ok(!JSON.stringify(taskCue(resumed)).includes('私有名称'));
  assert.equal(taskCue({...t,step:'planning',modelObservation:r(wait)}).label,'正在等模型回复');
  assert.equal(taskCue({...t,step:'planning',modelObservation:r(words)}).scene,'speaking');
});

test('编码用真实文件事件、生图与工作流区分；不泄露私有路径或编造百分比', () => {
  for(const [message,label] of [['读取文件 私有目录','正在读代码'],['写入文件 私有目录','正在写代码'],['运行 JavaScript 断言 私有目录','正在测试代码'],['正在保存项目文件','正在保存代码']]) {
    const x=taskCue({step:'code',message}); assert.equal(x.scene,'coding'); assert.equal(x.label,label); assert.ok(!JSON.stringify(x).includes('私有目录'));
  }
  const node=(progress)=>taskCue({step:'comfy',progress});
  assert.equal(node({current:0,total:20}).detail,'当前节点：0 / 20 步。');
  assert.equal(node({current:2,total:20}).detail,'当前节点：2 / 20 步。');
  for (const p of [null,{}, {current:21,total:20}, {current:-1,total:20}, {current:'4',total:20}]) assert.doesNotMatch(node(p).detail, /%|[0-9]/);
  assert.equal(taskCue({step:'image',message:'图片已保存，可以继续使用'}).label,'图片已保存');
});

test('画布只用已收到的事件和数量；离开画布后恢复任务的真实状态', () => {
  const old={state:'done'};
  for (const [phase,scene] of [['preparing','thinking'],['resources','thinking'],['planning','thinking'],['nodes','wiring'],['checked','success'],['missing','review'],['cancelled','stopped'],['failure','failure']]) {
    assert.equal(describeActivity({task:old,activity:wf(phase,3)}).scene,scene);
  }
  assert.match(describeActivity({activity:wf('nodes',3)}).detail,/已有 3 个节点/);
  assert.match(describeActivity({activity:wf('missing',2)}).detail,/有 2 项需要/);
  assert.equal(taskCue({step:'image'},{activity:wf('checked')}).scene,'painting');
  assert.equal(taskCue({step:'image'},{activity:wf('nodes',1)}).scene,'wiring');
  assert.equal(describeActivity({task:old,activity:null}).scene,'success');
  assert.equal(describeActivity({activity:wf('arbitrary',1)}).scene,'idle');
});
