// Opt-in local development checks. Never loaded by the normal user route.
const button=document.createElement('button');button.type='button';button.textContent='运行界面检查';button.id='qa-run';
button.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2000;padding:8px 12px;border:1px solid #426b57;border-radius:8px;background:white;color:#234d3b;font:12px system-ui';
document.body.append(button);
button.onclick=async()=>{
  button.disabled=true;button.textContent='正在检查…';
  let dialog=document.querySelector('#qa-results');dialog?.remove();
  try{
    if(!window.axe)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/vendor/axe-qa.js';script.onload=resolve;script.onerror=reject;document.head.append(script);});
    const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
    const report={route:location.hash,viewport:{width:innerWidth,height:innerHeight},checkedAt:new Date().toISOString(),violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),passes:result.passes.length,incomplete:result.incomplete.map(v=>({id:v.id,count:v.nodes.length})),render:document.querySelector('#screen')?.dataset};
    dialog=document.createElement('dialog');dialog.id='qa-results';dialog.setAttribute('aria-label','界面检查结果');dialog.style.cssText='width:min(850px,90vw);max-height:80vh;padding:20px;border:1px solid #dce3d6;border-radius:12px';
    const close=document.createElement('button');close.textContent='关闭检查结果';close.onclick=()=>dialog.close();const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;font:12px/1.7 monospace';pre.textContent=JSON.stringify(report,null,2);dialog.append(close,pre);document.body.append(dialog);dialog.showModal();dialog.addEventListener('close',()=>{dialog.remove();button.focus();},{once:true});
  }catch{button.title='检查工具无法载入';}
  finally{button.disabled=false;button.textContent='运行界面检查';}
};
