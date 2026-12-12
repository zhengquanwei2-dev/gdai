import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createBridge } from './bridge.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  up = path.join(root, '.upstream', 'librechat'),
  tools = path.join(root, '.upstream', 'tools'),
  local = path.join(root, '.local', 'librechat');
const studioOrigin = process.env.MOSHU_STUDIO_ORIGIN || 'http://127.0.0.1:4173',
  publicOrigin = 'http://127.0.0.1:3080',
  privateOrigin = 'http://127.0.0.1:3091';
const mongoUri = 'mongodb://127.0.0.1:27917/moshu_librechat',
  entry = path.dirname(fileURLToPath(import.meta.url));
const reqUp = createRequire(path.join(up, 'package.json'));
const mongo = path.join(tools, 'mongod.exe'),
  node = path.join(tools, 'node24.exe');
if (
  !fs.existsSync(path.join(up, 'client/dist/index.html')) ||
  !fs.existsSync(node) ||
  !fs.existsSync(mongo)
)
  throw new Error('请先运行 node integrations/librechat/install.mjs 安装 LibreChat。');
const { MongoClient } = reqUp('mongodb');
fs.mkdirSync(path.join(local, 'db'), { recursive: true });
const secretPath = path.join(local, 'identity.json');
if (!fs.existsSync(secretPath)) {
  const key = (bytes = 32) => randomBytes(bytes).toString('hex');
  try {
    fs.writeFileSync(
      secretPath,
      JSON.stringify({
        email: 'studio-' + key(6) + '@moshu.local',
        password: key(),
        jwt: key(),
        refresh: key(),
        cred: key(),
        iv: key(16),
        secret: key(),
      }),
      { flag: 'wx', mode: 0o600 },
    );
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
}
const identity = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
const env = {
  ...process.env,
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: '3091',
  DOMAIN_CLIENT: publicOrigin,
  DOMAIN_SERVER: publicOrigin,
  MONGO_URI: mongoUri,
  APP_TITLE: '模枢 · LibreChat',
  HELP_AND_FAQ_URL: studioOrigin,
  JWT_SECRET: identity.jwt,
  JWT_REFRESH_SECRET: identity.refresh,
  CREDS_KEY: identity.cred,
  CREDS_IV: identity.iv,
  MOSHU_LIBRECHAT_SECRET: identity.secret,
  SESSION_COOKIE_SECURE: 'false',
  ALLOW_REGISTRATION: 'true',
  SCHEDULES_SINGLE_PROCESS: 'true',
  ALLOW_EMAIL_LOGIN: 'true',
  SEARCH: 'false',
  ENDPOINTS: 'custom',
  NO_INDEX: 'true',
  ALLOW_PASSWORD_RESET: 'false',
  CONFIG_PATH: path.join(entry, 'librechat.yaml'),
  SCARF_ANALYTICS: 'false',
};
const children = new Set();
let client,
  proxy,
  ready = false,
  stopping = false;
function spawnLog(exe, args, log, options = {}) {
  const fd = fs.openSync(path.join(local, log), 'a');
  try {
    const child = spawn(exe, args, {
      cwd: up,
      windowsHide: true,
      env,
      stdio: ['ignore', fd, fd],
      ...options,
    });
    children.add(child);
    child.once('exit', () => children.delete(child));
    return child;
  } finally {
    fs.closeSync(fd);
  }
}
async function waitFor(test, ms = 120000) {
  const end = Date.now() + ms;
  let last;
  do {
    try {
      const result = await test();
      if (result) return result;
    } catch (e) {
      last = e;
    }
    await delay(650);
  } while (Date.now() < end);
  throw new Error('本地服务就绪超时。' + (last?.message || ''));
}
async function canConnect(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}
async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  proxy?.close();
  for (const c of children) c.kill();
  await client?.close().catch(() => {});
  process.exit(code);
}
process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
async function run() {
  if (await canConnect(3080)) {
    const r = await fetch(publicOrigin + '/moshu/health').catch(() => null);
    if (r?.ok) {
      console.log('LibreChat 已启动。');
      return;
    }
    throw new Error('3080 端口已被其他服务占用。');
  }
  if (!(await canConnect(27917)))
    spawnLog(
      mongo,
      [
        '--bind_ip',
        '127.0.0.1',
        '--port',
        '27917',
        '--dbpath',
        path.join(local, 'db'),
        '--logpath',
        path.join(local, 'mongo.log'),
        '--logappend',
        '--wiredTigerCacheSizeGB',
        '0.25',
      ],
      'mongo-start.log',
    );
  await waitFor(() => canConnect(27917), 60000);
  client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 4000 });
  await client.connect();
  const db = client.db();
  // Install a small return link on the locally built client. The upstream server supplies its own CSP nonce.
  const index = path.join(up, 'client/dist/index.html'),
    html = fs.readFileSync(index, 'utf8');
  if (!html.includes('/moshu/studio.js')) {
    fs.writeFileSync(
      index,
      html.replace('</head>', '<script defer src="/moshu/studio.js"></script></head>'),
    );
  }
  if (!(await canConnect(3091))) {
    const backend = spawnLog(node, ['api/server/index.js'], 'server.log');
    backend.on('exit', (code) => {
      if (!stopping) shutdown(code || 1);
    });
  }
  await waitFor(
    async () => (await fetch(privateOrigin + '/readyz', { signal: AbortSignal.timeout(1500) })).ok,
  );
  if (!(await db.collection('users').findOne({ email: identity.email }, { projection: { _id: 1 } }))) {
    const r = await fetch(privateOrigin + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: publicOrigin },
      body: JSON.stringify({
        email: identity.email,
        password: identity.password,
        confirm_password: identity.password,
        name: '个人工作空间',
        username: 'moshu-studio',
      }),
    });
    if (!r.ok || !(await db.collection('users').findOne({ email: identity.email })))
      throw new Error('初始化本地账号失败（' + r.status + '）。');
  }
  const bridge = createBridge({ db, studioOrigin, secret: identity.secret, email: identity.email });
  function relay(req, res) {
    const forward = http.request(
      {
        hostname: '127.0.0.1',
        port: 3091,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: '127.0.0.1:3080' },
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    forward.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end('LibreChat 服务连接失败');
    });
    req.pipe(forward);
  }
  function plain(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  }
  async function handle(req, res) {
    if (!['127.0.0.1:3080', 'localhost:3080'].includes(req.headers.host))
      return plain(res, 403, '访问地址无效');
    const url = new URL(req.url, publicOrigin);
    if (url.pathname === '/moshu/health') return plain(res, ready ? 200 : 503, 'Moshu LibreChat v0.8.9');
    if (url.pathname === '/api/auth/register') return plain(res, 403, '此工作台使用本机个人账号');
    if (url.pathname.startsWith('/v1/')) return bridge.complete(req, res);
    if (url.pathname === '/moshu/studio.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(entry, 'studio-nav.js')));
    }
    if (url.pathname === '/moshu/return') {
      const id = await bridge.projectForConversation(url.searchParams.get('conversation'));
      res.writeHead(302, {
        Location: id ? `${studioOrigin}/#/project/${encodeURIComponent(id)}` : studioOrigin,
      });
      return res.end();
    }
    const conversation=url.pathname.match(/^\/c\/([\w-]+)\/?$/);
    if (req.method === 'GET' && (conversation || ['/', '/moshu/open','/login'].includes(url.pathname))) {
      const pid=conversation ? await bridge.projectForConversation(conversation[1]) : url.searchParams.get('project');
      const dest=new URL('/librechat/',studioOrigin);
      if(pid)dest.searchParams.set('project',pid);
      res.writeHead(302, {'Cache-Control':'no-store',Location:dest.href});
      return res.end();
    }
    return relay(req, res);
  }
  proxy = http.createServer((req, res) =>
    handle(req, res).catch((e) => {
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: { message: e.message } }));
    }),
  );
  proxy.requestTimeout = 0;
  await new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(3080, '127.0.0.1', resolve);
  });
  ready = true;
  console.log('LibreChat 已就绪 ' + publicOrigin);
}
run().catch((error) => {
  console.error(error.message);
  shutdown(1);
});
