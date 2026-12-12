// Installed once before workspace modules. The server is still authoritative;
// this header is compatibility metadata, never an authentication credential.
const version = 'fusion-2';
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, options = {}) => {
  const source = input instanceof Request ? input : null;
  const url = new URL(source?.url || String(input), location.href);
  const method = (options.method || source?.method || 'GET').toUpperCase();
  if (url.origin === location.origin && /^\/(api|studio)\//.test(url.pathname) && !['GET','HEAD','OPTIONS'].includes(method)) {
    const headers = new Headers(options.headers || source?.headers);
    headers.set('X-Moshu-Client', version);
    options = { ...options, headers };
  }
  const response = await originalFetch(input, options);
  if (response.status === 409 && url.origin === location.origin) {
    const data = await response.clone().json().catch(() => ({}));
    if (data.code === 'CLIENT_UPGRADE_REQUIRED') showUpgrade();
  }
  return response;
};
function showUpgrade() {
  if (document.querySelector('#client-upgrade-notice')) return;
  const notice = document.createElement('div'); notice.id = 'client-upgrade-notice'; notice.setAttribute('role','alert');
  notice.innerHTML = '<strong>页面已更新，请保存输入后刷新</strong><span>本页的修改没有继续提交，已有任务仍可完成。</span><button type="button" data-export-drafts>导出未发送内容</button><button type="button" data-reload-client>刷新页面</button>';
  notice.querySelector('[data-export-drafts]').onclick = () => {
    const fields = [...document.querySelectorAll('#prompt,[data-agent-request],.wf-param textarea,[data-wf-prompt],[data-img="prompt"],.ss-paragraph textarea[name=text]')].filter(el => el.value?.trim());
    const data = fields.map((el,index) => ({ name: el.getAttribute('aria-label') || el.name || '未发送内容 ' + (index+1), value: el.value }));
    const file = new Blob([JSON.stringify({version,route:location.hash,createdAt:new Date().toISOString(),drafts:data},null,2)],{type:'application/json'});
    const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download='gdai-unsent.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  notice.querySelector('[data-reload-client]').onclick = () => location.reload();
  document.body.prepend(notice);
}
// Retain existing keys. Only the application schema marker is new.
try { localStorage.setItem('moshu:client-schema', version); } catch {}
