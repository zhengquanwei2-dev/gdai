async function start(){
  const project=await window.resolveMoshuProject();
  window.moshuProject=project;
  const key='infinite-canvas:ai_config_store:'+project;
  const res=await fetch('/studio/comfy/bootstrap');
  if(res.ok){
    const {workflows,online,error}=await res.json();
    if(!online){
      const status=document.createElement('span');
      status.textContent=' · GPU 离线';
      status.title=error;
      document.getElementById('moshu-nav').append(status);
    }
    const baseUrl=location.origin+'/studio/comfy/remote/'+project;
    const models=workflows.map(w=>({name:w.name,capability:'image',comfyuiWorkflow:w}));
    const channel={id:'moshu',name:'模枢 · Cloud Studio',apiFormat:'comfyui',baseUrl,apiKey:'',models,workflows,comfyuiT2iWorkflow:workflows[0],comfyuiI2iWorkflow:workflows[1]};
    const selected=models[0]?'moshu::'+models[0].name:'';
    const config={channelMode:'local',baseUrl,apiFormat:'comfyui',channels:[channel],channelId:'moshu',model:selected,imageModel:selected,models:models.map(m=>'moshu::'+m.name)};
    if(models.length||!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({state:{config},version:2}));
  }
  await import('/studio/comfy/assets/index-D7M-UjEH.js');
}
start().catch(e=>{document.getElementById('root').textContent=e.message;});
