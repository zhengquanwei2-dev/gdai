import {settings,saveSettings,fail,publicSettings} from './store.mjs';
import {endpoint} from './providers.mjs';
import {assertTemplateUrl} from './studio-capabilities.mjs';
export function updatePlugin(key,input) {
  const config=settings(),plugin=config.plugins.find(item=>item.id===key);
  if(!plugin)fail('插件不存在',404);
  if(!plugin.url)fail('内置本地插件由工作台管理，不能修改远程服务配置');
  if(input.revision!==undefined&&Number(input.revision)!==(plugin.revision||1))fail('插件配置已在其他页面更新，请重新打开再编辑。',409);
  if(typeof input.name!=='string'||!input.name.trim()||input.name.length>100)fail('请填写1至100字的插件名称');
  const url=endpoint(input.url);if(!url)fail('请填写插件服务地址');
  if(plugin.templateId)try{assertTemplateUrl(plugin.templateId,url);}catch(error){fail(error.message);}
  if(input.apiKey!==undefined&&(typeof input.apiKey!=='string'||input.apiKey.length>5000))fail('访问令牌格式无效');
  plugin.name=input.name.trim();plugin.url=url;plugin.revision=(plugin.revision||1)+1;
  if(plugin.health)plugin.health={state:'unverified',checkedAt:null,executionVerified:false};
  if(input.clearKey===true)delete plugin.apiKey;else if(input.apiKey?.trim())plugin.apiKey=input.apiKey.trim();
  saveSettings(config);
  return publicSettings().plugins.find(item=>item.id===key);
}
