import React from 'react';
import {createRoot} from 'react-dom/client';
import {WorkbenchClient} from './realm-source/components/workbench/WorkbenchClient';
async function importAsset(project,id){
  const res=await fetch('/api/projects/'+encodeURIComponent(project)+'/assets/'+encodeURIComponent(id));
  if(!res.ok)throw new Error('读取项目图片失败。');
  const blob=await res.blob();
  const form=new FormData();form.append('image',blob,'项目参考图');
  const uploaded=await fetch(window.moshuRealmApi('/api/source-images'),{method:'POST',body:form});
  const item=await uploaded.json();
  if(!uploaded.ok)throw new Error(item.error||'导入参考图失败。');
  const url=new URL(location.href);
  url.searchParams.delete('asset');
  url.searchParams.set('sourceImageId',item.imageId);
  url.searchParams.set('mode','image_to_image');
  window.moshuSourcePreview=item.url;
  history.replaceState(null,'',url);
}
async function start(){
  const project=await window.resolveMoshuProject();
  fetch('/studio/model/settings').then(r=>r.json()).then(s=>{
    if(s.model)document.querySelector('.moshu-header span').textContent=s.model;
  }).catch(()=>{});
  window.moshuRealmApi=raw=>{
    const url=new URL('/studio/model'+raw,location.origin);
    url.searchParams.set('project',project);
    return url;
  };
  const root=createRoot(document.getElementById('root'));
  const render=()=>root.render(<WorkbenchClient key={location.search}/>);
  const asset=new URLSearchParams(location.search).get('asset');
  if(asset)await importAsset(project,asset);
  const sourceId=new URLSearchParams(location.search).get('sourceImageId');
  if(sourceId)window.moshuSourcePreview=window.moshuRealmApi('/api/source-images/'+encodeURIComponent(sourceId)).href;
  render();
  const selector=document.createElement('select');
  selector.setAttribute('aria-label','选择项目图片作为参考');
  const loadAssets=async()=>{
    const response=await fetch('/api/projects/'+encodeURIComponent(project));
    if(!response.ok)return;
    const snapshot=await response.json();
    const options=(snapshot.assets||[]).filter(a=>a.mime?.startsWith('image/')).map(a=>new Option(a.name,a.id));
    selector.replaceChildren(new Option('从项目选参考图',''),...options);
  };
  await loadAssets();
  selector.addEventListener('focus',()=>{if(!selector.value)void loadAssets().catch(()=>{});});
  selector.addEventListener('change',async()=>{
    if(!selector.value)return;
    selector.disabled=true;
    try{await importAsset(project,selector.value);render();}
    catch(error){window.alert(error.message);}
    finally{selector.value='';selector.disabled=false;}
  });
  if(selector.options.length)document.querySelector('.moshu-header').append(selector);
}
start().catch(e=>{document.getElementById('root').textContent=e.message;});

