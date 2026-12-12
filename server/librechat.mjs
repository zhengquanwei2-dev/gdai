import { spawn } from 'node:child_process';
import { mkdirSync, openSync, closeSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dataDir } from './store.mjs';

const address = 'http://127.0.0.1:3080';
const entry = fileURLToPath(
  new URL('../integrations/librechat/start.mjs', import.meta.url),
);
const installer = fileURLToPath(
  new URL('../integrations/librechat/install.mjs', import.meta.url),
);
const upstream = fileURLToPath(new URL('../.upstream/', import.meta.url));
const installed = () =>
  [
    'librechat/client/dist/index.html',
    'tools/node24.exe',
    'tools/mongod.exe',
  ].every((file) => existsSync(join(upstream, file)));
let starting;

async function ready() {
  try {
    const reply = await fetch(address + '/moshu/health', {
      signal: AbortSignal.timeout(1500),
      redirect: 'error',
    });
    return reply.ok && (await reply.text()).startsWith('Moshu LibreChat');
  } catch {
    return false;
  }
}

async function start() {
  const dir = join(dataDir, 'logs');
  mkdirSync(dir, { recursive: true });
  const fd = openSync(join(dir, 'librechat-start.log'), 'a');
  let proc;
  try {
    if (!installed()) {
      await new Promise((resolve, reject) => {
        const installation = spawn(process.execPath, [installer], {
          windowsHide: true,
          stdio: ['ignore', fd, fd],
        });
        installation.once('error', reject);
        installation.once('exit', (code) =>
          code === 0 ? resolve() : reject(Error('LibreChat 安装未完成')),
        );
      });
    }
    proc = spawn(process.execPath, [entry], {
      windowsHide: true,
      detached: true,
      env: {
        ...process.env,
        MOSHU_STUDIO_ORIGIN: 'http://127.0.0.1:' + (process.env.PORT || 4173),
      },
      stdio: ['ignore', fd, fd],
    });
  } finally {
    closeSync(fd);
  }
  let failed = false;
  proc.once('error', () => {
    failed = true;
  });
  proc.unref();
  for (let i = 0; i < 180; i++) {
    if (await ready()) return;
    if (failed || proc.exitCode !== null) break;
    await delay(1000);
  }
  throw new Error(
    'LibreChat 尚未就绪。启动记录位于 ' + join(dir, 'librechat-start.log'),
  );
}

export async function enterLibreChat(res, projectId) {
  if (await ready()) {
    const dest = new URL('/', address);
    if (projectId) dest.searchParams.set('project', projectId);
    res.writeHead(302, { Location: dest.href, 'Cache-Control': 'no-store' });
    return res.end();
  }
  starting ??= start().finally(() => {
    starting = undefined;
  });
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy':
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
  });
  res.write(
    '<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>打开 LibreChat · 模枢</title><style>body{max-width:36rem;margin:16vh auto;padding:2rem;font:16px/1.7 system-ui;color:#243d34}a{color:#286845}</style><h1>正在启动 LibreChat</h1><p>' +
      (installed()
        ? '正在打开本机的聊天服务。'
        : '首次使用正在下载安装完整聊天界面和本地数据库，可能需要几分钟。') +
      '就绪后会自动进入。</p>',
  );
  try {
    await starting;
    res.end('<script>location.reload()</script></html>');
  } catch {
    res.end(
      '<p>本次启动未完成。可以重新打开，或在模枢数据目录的 logs 文件夹查看 librechat-start.log。</p><a href="">重新打开</a>　<a href="/">返回模枢</a></html>',
    );
  }
}
