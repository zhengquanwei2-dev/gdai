import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, single, tx } from './store.mjs';

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const token = /^[\w-]{1,128}$/;
const oldWorkflowPages =
  /^(?:canvas(?:\/([\w-]+))?|image|video|workflows|community|assets|prompts|config|guide|pricing)\/?$/;
const oldImages =
  /^\/(?:studio\/(model|comfy)|image-(model|comfy))(?:\/(.*))?$/;
const validProject = (id) => uuid.test(id) && !!single('projects', id);
function redirect(res, dest) {
  res.writeHead(302, { Location: dest, 'Cache-Control': 'no-store' });
  res.end();
}
function conversationPath(cid) {
  if (!token.test(cid || '') || cid === 'new') return '/#/';
  const entry = db
    .prepare('SELECT projectId FROM legacy_chat_links WHERE conversationId=?')
    .get(cid);
  return entry && validProject(entry.projectId)
    ? '/#/project/' + entry.projectId
    : '/#/';
}
export function handleLegacyPage(req, res, url) {
  if (!['GET', 'HEAD'].includes(req.method)) return false;
  const project =
    url.searchParams.get('project') || url.searchParams.get('projectId');
  const chat = /^\/librechat(?:\/(?:c\/([\w-]+))?)?\/?$/.exec(url.pathname);
  if (chat) {
    redirect(
      res,
      validProject(project)
        ? '/#/project/' + project
        : conversationPath(chat[1]),
    );
    return true;
  }
  const m = oldImages.exec(url.pathname);
  if (!m) return false;
  const mode = (m[1] || m[2]) === 'model' ? 'image' : 'workflow';
  const page = m[3] || '';
  const workflow = mode === 'workflow' ? oldWorkflowPages.exec(page) : null;
  if (page && page !== 'index.html' && !workflow) return false;
  const params = new URLSearchParams();
  for (const key of ['sourceImageId', 'conversationId', 'asset']) {
    const value = url.searchParams.get(key);
    if (!token.test(value || '')) continue;
    if (
      key === 'asset' &&
      (!validProject(project) || single('assets', value)?.projectId !== project)
    )
      continue;
    params.set(key, value);
  }
  const canvas = workflow?.[1] || url.searchParams.get('canvas');
  if (mode === 'workflow' && token.test(canvas || ''))
    params.set('canvas', canvas);
  if (validProject(project)) {
    redirect(
      res,
      '/#/project/' + project + '/' + mode + (params.size ? '?' + params : ''),
    );
  } else if (!project && params.has('canvas')) {
    // Old canvas routes retained the parent project in the browser only.
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; connect-src 'self'",
    });
    res.end(
      req.method === 'HEAD'
        ? ''
        : '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>正在打开项目画布 · 模枢</title><a href="/#/projects">打开项目库</a><script defer src="/legacy-canvas.js"></script></html>',
    );
  } else {
    redirect(res, '/#/create/' + mode);
  }
  return true;
}
db.exec(
  'CREATE TABLE IF NOT EXISTS legacy_chat_links(conversationId TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE)',
);

// Old installations already stored their actual messages in Moshu. Only copy the
// ID mapping to make conversation bookmarks independent of MongoDB afterwards.
export async function importChatBookmarks() {
  const manifest = fileURLToPath(
    new URL('../.upstream/librechat/package.json', import.meta.url),
  );
  if (!existsSync(manifest)) return 0;
  let client;
  try {
    const { MongoClient } = createRequire(manifest)('mongodb');
    client = new MongoClient('mongodb://127.0.0.1:27917/moshu_librechat', {
      serverSelectionTimeoutMS: 1200,
    });
    await client.connect();
    const links = await client
      .db()
      .collection('moshu_project_links')
      .find({}, { projection: { project: 1 } })
      .toArray();
    const put = db.prepare(
      'INSERT OR REPLACE INTO legacy_chat_links VALUES(?,?)',
    );
    let count = 0;
    tx(() => {
      for (const row of links)
        if (token.test(row._id) && validProject(row.project)) {
          put.run(row._id, row.project);
          count++;
        }
    });
    return count;
  } finally {
    await client?.close();
  }
}

export function startChatBookmarks({ mainPort, port = 3080 }) {
  const origin = 'http://127.0.0.1:' + mainPort;
  const server = createServer((req, res) => {
    const boundPort = server.address().port;
    if (
      !['127.0.0.1:' + boundPort, 'localhost:' + boundPort].includes(
        req.headers.host,
      ) ||
      !['GET', 'HEAD'].includes(req.method)
    ) {
      res.writeHead(403);
      res.end();
      return;
    }
    const url = new URL(req.url, origin);
    const chat = /^\/c\/([\w-]+)\/?$/.exec(url.pathname);
    const project = url.searchParams.get('project');
    if (chat || url.pathname === '/moshu/return') {
      redirect(
        res,
        origin +
          conversationPath(chat?.[1] || url.searchParams.get('conversation')),
      );
    } else if (['/', '/moshu/open', '/login'].includes(url.pathname)) {
      redirect(
        res,
        origin + (validProject(project) ? '/#/project/' + project : '/#/'),
      );
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  // The old installation or another app may already own this optional port.
  let attempts = 0;
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' && ++attempts < 12) {
      setTimeout(() => server.listen(port,'127.0.0.1'), 5000).unref();
    } else {
      console.warn('旧聊天链接不可用', error.code);
    }
  });
  server.listen(port, '127.0.0.1');
  return server;
}
