import test from 'node:test';
import assert from 'node:assert/strict';
import {quickConversationPlan,conversationResources} from '../server/conversation-routing.mjs';
import {scheduleResource,schedulerState} from '../server/resource-queue.mjs';
import {setTimeout as delay} from 'node:timers/promises';

test('only self-contained greetings and literal voice requests skip model tool selection',()=>{
  const input={mode:'auto',content:'你好！',pluginIds:[],assetIds:[]};
  assert.equal(quickConversationPlan(input).route,'plain');
  assert.deepEqual(quickConversationPlan({...input,content:'用语音说一句你好'}),{steps:['speech'],prompt:'你好',route:'literal-speech'});
  for(const content of ['你好，帮我生图','用语音说一句你好，然后画一张图','继续','你好是什么含义？','用语音说一句“不用运行工作流”'])assert.equal(quickConversationPlan({...input,content}),null);
  for(const more of [{assetIds:['image']},{pluginIds:['plugin']},{skillId:'skill'},{projectRequirements:'必须用日语回答'},{mode:'chat'}])assert.equal(quickConversationPlan({...input,...more}),null);
});

test('automatic planning holds only its conversation and chat provider, then takes only selected execution resources',()=>{
  const p={mode:'auto',conversationId:'thread',providerSnapshot:{chat:{providerId:'text'},coding:{providerId:'code'},image:{providerId:'image'},speech:{providerId:'voice'},comfy:{baseUrl:'gpu'}}};
  assert.deepEqual(conversationResources('project',p),['conversation:thread','provider:text']);
  assert.deepEqual(conversationResources('project',p,{steps:['speech']}),['conversation:thread','provider:voice']);
  assert.deepEqual(conversationResources('project',p,{steps:['image','code']}),['conversation:thread','source:project','provider:image','provider:code']);
});

test('the cover-site skill reserves image and coding services before starting its fixed plan', () => {
  const params = {
    mode: 'image', skillId: 'cover-site', content: '制作封面网站',
    providerSnapshot: { image: { providerId: 'images' }, coding: { providerId: 'code' } },
  };
  const fixedPlan = quickConversationPlan(params);
  assert.deepEqual(fixedPlan?.steps, ['image', 'code']);
  assert.deepEqual(conversationResources('project', params, fixedPlan),
    ['source:project', 'provider:images', 'provider:code']);
});

test('different conversations wait for the selected provider while another provider remains usable', async () => {
  const resources = (conversationId, providerId) => conversationResources('project', {
    mode: 'chat', conversationId, providerSnapshot: { chat: { providerId } },
  });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const holder = scheduleResource('first-chat', resources('one', 'shared'), () => gate);
  let waitingRan = false;
  const waiting = scheduleResource('second-chat', resources('two', 'shared'), () => { waitingRan = true; });
  try {
    await scheduleResource('independent-chat', resources('three', 'separate'), () => {});
    assert.equal(waitingRan, false);
  } finally {
    release();
    await Promise.all([holder, waiting]);
  }
  assert.equal(waitingRan, true);
});

test('resource transitions preserve the two-slot limit, avoid provider-swap deadlock and cancel a waiting transition',async()=>{
  let releaseA,releaseB,waiting=false;
  const gateA=new Promise(resolve=>releaseA=resolve),gateB=new Promise(resolve=>releaseB=resolve);
  const order=[];
  const first=scheduleResource('swap-a',['conversation:a','provider:a'],async lease=>{await gateA;await lease.transition(['conversation:a','provider:b']);order.push('a');});
  const second=scheduleResource('swap-b',['conversation:b','provider:b'],async lease=>{await gateB;await lease.transition(['conversation:b','provider:a']);order.push('b');});
  assert.equal(schedulerState().running,2);assert.equal(schedulerState().limit,2);
  releaseA();releaseB();await Promise.all([first,second]);assert.equal(order.length,2);
  await delay(0);
  let releaseHolder;const holder=scheduleResource('holder',['provider:held'],()=>new Promise(resolve=>releaseHolder=resolve));
  const controller=new AbortController();
  const pending=scheduleResource('waiter',['conversation:waiting','provider:planning'],lease=>lease.transition(['conversation:waiting','provider:held'],{signal:controller.signal,onWaiting:()=>waiting=true}));
  await delay(0);assert.equal(waiting,true);controller.abort();await assert.rejects(pending,/abort/i);
  releaseHolder();await holder;await delay(0);assert.equal(schedulerState().running,0);
  await scheduleResource('after-cancel',['conversation:waiting','provider:planning','provider:held'],()=>{});
});

test('an image task releases the planning provider so another conversation replies before the image finishes',async()=>{
  let imageStarted, releaseImage;
  const started=new Promise(resolve=>imageStarted=resolve), imageGate=new Promise(resolve=>releaseImage=resolve);
  const snapshot={chat:{providerId:'text'},image:{providerId:'image'}};
  const imageParams={mode:'auto',conversationId:'image-thread',providerSnapshot:snapshot};
  const image=scheduleResource('image-progress',conversationResources('project',imageParams),async lease=>{
    await lease.transition(conversationResources('project',imageParams,{steps:['image']}));
    imageStarted();await imageGate;
  });
  await started;
  let replied=false,sameThreadRan=false;
  const sameThread=scheduleResource('same-conversation',conversationResources('project',imageParams),()=>{sameThreadRan=true;});
  const chat=scheduleResource('other-conversation',conversationResources('other',{mode:'auto',conversationId:'chat-thread',providerSnapshot:snapshot}),()=>{replied=true;});
  try {
    await Promise.race([chat,delay(1500).then(()=>{throw Error('chat was blocked by unrelated image resource');})]);
    assert.equal(replied,true);assert.equal(sameThreadRan,false);assert.equal(schedulerState().limit,2);
  } finally {releaseImage();await Promise.all([image,sameThread]);}
});
