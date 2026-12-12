import { db, addAsset, assetsFor, fail, tx } from './store.mjs';
import { readLibraryWorkflow } from './workflow-library.mjs';
import { readWorkflowMedia } from './workflow-media.mjs';

export function chatWorkflowCatalog() {
  return db.prepare('SELECT id,name,revision,nodeCount FROM workflow_library ORDER BY updatedAt DESC LIMIT 80').all();
}

export function prepareChatWorkflow(projectId, workflowId, attachmentIds = []) {
  if(typeof workflowId!=='string'||!workflowId.trim())fail('请先说明要运行哪份已保存工作流，或进入工作流工作台选择工作流。',422);
  const saved=readLibraryWorkflow(workflowId);
  const graph=structuredClone(saved.packet.prompt), bindings=Object.create(null);
  const supplied=assetsFor(projectId,attachmentIds).filter(a=>a.mime.startsWith('image/'));
  const nodes=Object.entries(graph).filter(([,n])=>['LoadImage','LoadImageMask'].includes(n.class_type));
  if(supplied.length&&supplied.length!==nodes.length)fail('参考图与工作流图片节点数量不一致，请在工作流工作台确认图片绑定。',422);
  // Validate and read all embedded files before adding any project assets.
  const planned=nodes.map(([node],index)=>{
    const uploaded=supplied.length===nodes.length?supplied[index]:index===0?supplied[0]:null;
    if(uploaded)return {node,assetId:uploaded.id};
    const key=saved.packet.refs?.[node],file=saved.packet.files.find(f=>f.key===key);
    if(!file)fail('工作流节点 '+node+' 缺少参考图，请上传图片或在工作台补选。',422);
    return {node,file,buffer:readWorkflowMedia(file)};
  });
  tx(()=>{for(const item of planned)bindings[item.node]=item.assetId||addAsset({projectId,name:item.file.name,mime:item.file.mime,buffer:item.buffer,metadata:{source:'workflow-library',workflowId:saved.id}}).id;});
  return {id:saved.id,name:saved.name,revision:saved.revision,graph,bindings};
}
