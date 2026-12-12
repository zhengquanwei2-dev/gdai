import { json } from './http.mjs';
export const clientVersion = 'fusion-2';
export function handleClientContract(req, res, url) {
  if (url.pathname === '/api/client-contract' && req.method === 'GET') {
    json(res, { version: clientVersion, dataMigration: 'additive', minimumCompatibleClient: clientVersion }); return true;
  }
  const browserWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['sec-fetch-site'];
  if (browserWrite && /^\/(api|studio)\//.test(url.pathname) && req.headers['x-moshu-client'] !== clientVersion) {
    json(res, { code: 'CLIENT_UPGRADE_REQUIRED', version: clientVersion,
      error: '这个页面的版本已过期，本次修改未提交。请先复制未发送的内容，再刷新页面；已有项目和作品会保留。' }, 409);
    return true;
  }
  return false;
}
