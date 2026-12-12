import { ProxyAgent } from 'undici';

const proxies = new Map();
export function normalizeProxyUrl(value) {
  if (value === undefined || value === null || value === '') return '';
  let url;
  try { url = new URL(String(value).trim()); } catch { throw Error('代理地址需要完整的 HTTP(S) 地址'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw Error('代理地址只能包含 HTTP(S) 主机和端口，例如 http://127.0.0.1:7897');
  return url.origin;
}
export function providerDispatcher(proxyUrl) {
  if (!proxyUrl) return undefined;
  const uri = normalizeProxyUrl(proxyUrl);
  if (!proxies.has(uri)) proxies.set(uri, new ProxyAgent({uri,headersTimeout:180000,bodyTimeout:180000}));
  return proxies.get(uri);
}
export function networkMessage(error, provider = {}) {
  const code = error?.cause?.code || error?.code;
  if (error?.name === 'TimeoutError' || /TIMEOUT|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|UND_ERR_SOCKET/.test(String(code)) || error?.message === 'fetch failed')
    return provider?.proxyUrl ? '无法通过配置的代理连接模型服务。请确认代理正在运行、端口正确且能够访问此服务。' : '无法直连模型服务。请检查服务地址和网络；如果该服务需要代理，可在此接口设置中填写代理地址。';
  return error?.message || '模型网络请求失败';
}
export async function providerFetch(provider, url, options = {}) {
  try { return await fetch(url, {...options,dispatcher:providerDispatcher(provider.proxyUrl)}); }
  catch(error) { throw Object.assign(new Error(networkMessage(error,provider),{cause:error}),{name:error.name,code:error.code}); }
}
