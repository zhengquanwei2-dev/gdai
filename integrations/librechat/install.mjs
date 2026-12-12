import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  up = path.join(root, '.upstream'),
  tools = path.join(up, 'tools'),
  lc = path.join(up, 'librechat');
const commit = 'd4e85d2205c78413ee27d631d7e3b7313556f21d';
if (process.platform !== 'win32' || process.arch !== 'x64')
  throw new Error('此原生安装入口适用于 Windows x64。');
const sha = (data) => createHash('sha256').update(data).digest('hex');
const verified = (file, digest) => fs.existsSync(file) && sha(fs.readFileSync(file)) === digest;
fs.mkdirSync(tools, { recursive: true });
function execute(program, args, cwd = up, env = process.env) {
  return new Promise((resolve, reject) => {
    const c = spawn(program, args, { cwd, env, stdio: 'inherit', windowsHide: true });
    c.once('error', reject);
    c.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(program + ' 安装步骤失败（' + code + '）')),
    );
  });
}
async function download(url, file, range) {
  const part = file + '.partial';
  await execute('curl.exe', [
    '--fail',
    '--show-error',
    '--silent',
    '--location',
    '--retry',
    '2',
    '--max-time',
    '300',
    ...(process.env.MOSHU_DOWNLOAD_PROXY ? ['--proxy', process.env.MOSHU_DOWNLOAD_PROXY] : []),
    ...(range ? ['--range', range] : []),
    url,
    '-o',
    part,
  ]);
  fs.renameSync(part, file);
}
const node = path.join(tools, 'node24.exe'),
  mongo = path.join(tools, 'mongod.exe'),
  archive = path.join(up, 'librechat-src.tar.gz');
const nodeHash = '86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6',
  mongoHash = '9c229fea5d7b5a5b83aa9445a0a7d50faf8e244a80cc051df6deb8a9c648791f',
  sourceHash = '619e7c75b203df7e451e186ae9189faa289f3ba846afe4b11fd7a4a4abe1ee08';
function ready() {
  return (
    verified(node, nodeHash) &&
    verified(mongo, mongoHash) &&
    fs.existsSync(path.join(lc, 'client/dist/index.html')) &&
    fs.existsSync(path.join(lc, 'packages/api/dist/index.cjs')) &&
    fs.existsSync(path.join(lc, 'node_modules/mongoose/package.json'))
  );
}
if (ready() && !process.argv.includes('--rebuild')) {
  console.log('LibreChat、Node 与 MongoDB 已安装并通过本地校验。');
  process.exit(0);
}
if (!verified(node, nodeHash)) {
  await download('https://nodejs.org/dist/v24.22.3/win-x64/node.exe', node);
  if (!verified(node, nodeHash)) throw new Error('Node 校验失败');
}
if (!fs.existsSync(path.join(tools, 'node.exe'))) fs.linkSync(node, path.join(tools, 'node.exe'));
if (!verified(mongo, mongoHash)) {
  const zip = path.join(tools, 'mongo-entry.bin');
  await download(
    'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-7.0.24.zip',
    zip,
    '36394-25658400',
  );
  const b = fs.readFileSync(zip);
  const header =
    b.readUInt32LE(0) === 0x04034b50 &&
    b
      .subarray(30, 30 + b.readUInt16LE(26))
      .toString()
      .endsWith('/mongod.exe')
      ? 0
      : 36394;
  if (b.readUInt32LE(header) !== 0x04034b50) throw new Error('MongoDB ZIP 条目校验失败');
  const offset = header + 30 + b.readUInt16LE(header + 26) + b.readUInt16LE(header + 28);
  const exe = inflateRawSync(b.subarray(offset, offset + 25621815));
  if (sha(exe) !== mongoHash) throw new Error('MongoDB 校验失败');
  fs.writeFileSync(mongo, exe);
}
if (!fs.existsSync(path.join(lc, 'package-lock.json'))) {
  if (!verified(archive, sourceHash))
    await download('https://codeload.github.com/LibreChat-AI/LibreChat/tar.gz/' + commit, archive);
  if (!verified(archive, sourceHash)) throw new Error('LibreChat 源码校验失败');
  fs.mkdirSync(lc, { recursive: true });
  await execute('tar.exe', ['-xf', archive, '-C', lc, '--strip-components=1']);
}
const env = {
  ...process.env,
  Path: tools + ';' + (process.env.Path || process.env.PATH || ''),
  SCARF_ANALYTICS: 'false',
  HUSKY: '0',
  npm_config_registry: 'https://registry.npmjs.org',
  npm_config_fetch_retries: '3',
  NODE_OPTIONS: '--max-old-space-size=6000',
};
if (process.env.MOSHU_DOWNLOAD_PROXY) {
  env.HTTPS_PROXY = process.env.MOSHU_DOWNLOAD_PROXY;
  env.HTTP_PROXY = env.HTTPS_PROXY;
}
await execute('cmd.exe', ['/d', '/c', 'npm.cmd ci --no-audit --no-fund --legacy-peer-deps'], lc, env);
const installed = JSON.parse(fs.readFileSync(path.join(lc, 'package-lock.json'))).packages;
for (const [key, item] of Object.entries(installed)) {
  if (
    !key.includes('/node_modules/') ||
    item.optional ||
    fs.existsSync(path.join(lc, key, 'package.json'))
  )
    continue;
  const name = key.slice(key.lastIndexOf('node_modules/') + 13);
  const twin = Object.entries(installed).find(
    ([other, p]) =>
      p.version === item.version &&
      other.endsWith('node_modules/' + name) &&
      fs.existsSync(path.join(lc, other, 'package.json')),
  );
  if (twin) {
    fs.mkdirSync(path.dirname(path.join(lc, key)), { recursive: true });
    fs.symlinkSync(path.join(lc, twin[0]), path.join(lc, key), 'junction');
  }
}
await execute('cmd.exe', ['/d', '/c', 'npm.cmd run frontend'], lc, env);
if (!ready()) throw new Error('LibreChat 构建结果不完整');
console.log('LibreChat 安装完成。');
