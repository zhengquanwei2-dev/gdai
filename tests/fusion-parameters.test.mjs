import test from 'node:test';
import assert from 'node:assert/strict';
import {bindWorkflowParameters,resolveWorkflowParameters} from '../public/workflow-parameters.js';
const graph=()=>({'7':{class_type:'CLIPTextEncode',inputs:{text:'花园'},_meta:{title:'prompt'}},'9':{class_type:'EmptyLatentImage',inputs:{width:768,height:512}},'11':{class_type:'KSampler',inputs:{positive:['7',0],steps:20}}});
test('basic fields keep stable node addresses after insertion, rename and persistence',()=>{
 const original=graph(),binding=JSON.parse(JSON.stringify(bindWorkflowParameters(original,4)));
 original['1']={class_type:'EmptyLatentImage',inputs:{width:999,height:999}};original['7']._meta.title='别的标题';original['9'].inputs.width=1024;
 const result=resolveWorkflowParameters(original,binding);
 assert.equal(result.prompt.id,'7');assert.equal(result.fields.find(f=>f.key==='width').v,1024);assert.equal(result.sourceRevision,4);assert.equal(result.issues.length,0);
});
test('deleted, rewired and changed fields produce visible issues instead of moving to a different node',()=>{
 const original=graph(),binding=bindWorkflowParameters(original,7);delete original['7'];original['9'].inputs.width=['11',0];original['11'].class_type='OtherSampler';
 const result=resolveWorkflowParameters(original,binding);assert.equal(result.prompt,null);assert.equal(result.issues.length,3);assert.ok(!result.fields.some(f=>f.key==='width'||f.key==='steps'));
});
test('explicit rebinding records current revision and addresses without modifying graph',()=>{
 const original=graph(),snapshot=structuredClone(original),binding=bindWorkflowParameters(original,8);assert.equal(binding.sourceRevision,8);assert.deepEqual(original,snapshot);assert.equal(resolveWorkflowParameters(original,binding).fields.length,3);
});
