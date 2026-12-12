import {basicFields} from './workflow-graph.js';
import {promptSlot,linked} from './workflow-data.js';
// The basic view owns addresses, never copies of parameter values. Keep deleted
// bindings visible until the user explicitly chooses to recognise the new graph.
export function bindWorkflowParameters(graph,revision=0) {
  const prompt=promptSlot(graph);
  const address=field=>({...field,classType:graph[field.id].class_type,valueType:typeof graph[field.id].inputs[field.key]});
  return {version:1,sourceRevision:revision,prompt:prompt?address({...prompt,label:'画面描述'}):null,fields:basicFields(graph).map(({v,...field})=>address(field))};
}
export function resolveWorkflowParameters(graph,binding) {
  const issues=[];
  function read(field){
    if(!field)return null;
    const node=graph[field.id],value=node?.inputs?.[field.key];
    const reason=!node?'原节点已移除':node.class_type!==field.classType?'节点类型已改变':!Object.hasOwn(node.inputs||{},field.key)?'原输入字段已移除':linked(value,graph)?'输入已改为节点连线':typeof value!==field.valueType?'参数类型已改变':'';
    if(reason){issues.push({id:field.id,key:field.key,label:field.label,reason});return null;}
    return {...field,v:value};
  }
  const prompt=read(binding?.prompt),fields=(binding?.fields||[]).map(read).filter(Boolean);
  return {prompt,fields,issues,sourceRevision:binding?.sourceRevision??0};
}
