import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

const dir = mkdtempSync(join(tmpdir(), 'moshu-bookmarks-'));
process.env.MOSHU_DATA = dir;
const store = await import('../server/store.mjs');
const { handleLegacyPage, startChatBookmarks } = await import(
  '../server/legacy-routes.mjs'
);
const a = store.newProject('摄影'),
  b = store.newProject('另一个项目');
const asset = store.addAsset({
  projectId: a.id,
  name: '山景.png',
  mime: 'image/png',
  buffer: Buffer.from('png'),
});
function follow(path, method = 'GET') {
  const result = {};
  const res = {
    writeHead(code, headers) {
      Object.assign(result, { code, headers });
    },
    end(body) {
      result.body = body;
    },
  };
  result.handled = handleLegacyPage(
    { method },
    res,
    new URL(path, 'http://localhost'),
  );
  return result;
}
test('旧页面进入项目并保留所属项目的参考图和画布编号', () => {
  const url = '/studio/model/?project=' + a.id + '&asset=' + asset.id;
  assert.equal(
    follow(url).headers.Location,
    '/#/project/' + a.id + '/image?asset=' + asset.id,
  );
  assert.equal(
    follow(url.replace(a.id, b.id)).headers.Location,
    '/#/project/' + b.id + '/image',
  );
  assert.equal(
    follow('/studio/comfy/canvas/draft-01?projectId=' + a.id).headers.Location,
    '/#/project/' + a.id + '/workflow?canvas=draft-01',
  );
  assert.match(
    follow('/studio/comfy/canvas/draft-01').body,
    /legacy-canvas\.js/,
  );
  assert.equal(
    follow('/librechat/?project=' + a.id).headers.Location,
    '/#/project/' + a.id,
  );
  assert.equal(follow('/studio/model').headers.Location, '/#/create/image');
});
test('API、工作流连接和已下载旧页面的资源均继续提供原接口', () => {
  for (const path of [
    '/studio/model/api/conversations',
    '/studio/model/settings',
    '/studio/model/app.js',
    '/studio/comfy/bootstrap',
    '/studio/comfy/network-ip',
    '/studio/comfy/remote/x/queue',
    '/studio/comfy/assets/index-D7M-UjEH.js',
  ]) {
    assert.equal(follow(path).handled, false, path);
  }
  assert.equal(follow('/studio/comfy', 'POST').handled, false);
});
test('旧聊天端口将会话书签导回准确的主项目', async (t) => {
  const cid = 'example-conversation';
  store.db.prepare('INSERT INTO legacy_chat_links VALUES(?,?)').run(cid, a.id);
  const server = startChatBookmarks({ mainPort: 4173, port: 0 });
  await once(server, 'listening');
  t.after(() => server.close());
  const port = server.address().port;
  const r = await fetch('http://127.0.0.1:' + port + '/c/' + cid, {
    redirect: 'manual',
  });
  assert.equal(
    r.headers.get('Location'),
    'http://127.0.0.1:4173/#/project/' + a.id,
  );
  const root = await fetch('http://127.0.0.1:' + port + '/', {
    redirect: 'manual',
  });
  assert.equal(root.headers.get('Location'), 'http://127.0.0.1:4173/#/');
});
after(() => {
  store.db.close();
  rmSync(dir, { recursive: true, force: true });
});
