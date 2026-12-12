window.resolveMoshuProject = async function(){
  const params=new URLSearchParams(location.search);
  let project=params.get('project')||params.get('projectId')||sessionStorage.getItem('moshu:image-project');
  if(!project){
    const response=await fetch('/api/projects');
    if(!response.ok)throw new Error('无法读取模枢项目。');
    const list=await response.json();
    project=list.projects?.[0]?.id;
    if(!project){
      const created=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'图像创作'})});
      if(!created.ok)throw new Error('创建图像项目失败。');
      const data=await created.json();project=data.id||data.project?.id;
    }
  }
  if(!/^[\w-]{1,128}$/.test(project||''))throw new Error('项目编号无效。');
  sessionStorage.setItem('moshu:image-project',project);
  const back=document.getElementById('return-link');
  if(back)back.href='/?project='+encodeURIComponent(project);
  return project;
};
