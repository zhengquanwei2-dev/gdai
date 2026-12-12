import { createReadStream, statSync, realpathSync } from 'node:fs';
import { createGzip, createBrotliCompress } from 'node:zlib';
import { join, extname, sep } from 'node:path';
import { fail, projectDir, single, codeDraft } from './store.mjs';
import { getVersion, versionDir } from './versions.mjs';
export const mime = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.vtt': 'text/vtt',
  '.srt': 'application/x-subrip',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.vrm': 'model/gltf-binary',
  '.moc3': 'application/octet-stream',
  '.wasm': 'application/wasm',
};
export function json(res, value, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
}
export async function bytes(req, cap = 1024 * 1024) {
  const items = [];
  let size = 0;
  for await (const buf of req) {
    size += buf.length;
    if (size > cap) fail('文件或请求超出大小限制', 413);
    items.push(buf);
  }
  return Buffer.concat(items);
}
export async function body(req, cap) {
  try {
    return JSON.parse((await bytes(req, cap)).toString() || '{}');
  } catch (e) {
    if (e.status) throw e;
    fail('无效的 JSON 请求');
  }
}
export function safeFile(base, relative) {
  const parts = relative.split('/');
  if (
    parts.some(
      (s) =>
        s === '..' ||
        s === '.' ||
        s.startsWith('.') ||
        s.includes(':') ||
        s.includes('\\') ||
        s.includes('\0'),
    )
  )
    fail('文件不存在', 404);
  let file;
  try {
    const root = realpathSync(base);
    file = realpathSync(join(root, ...parts));
    if (!file.startsWith(root + sep) || !statSync(file).isFile())
      fail('文件不存在', 404);
  } catch {
    fail('文件不存在', 404);
  }
  return file;
}
const COMPRESSIBLE_EXTS = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.svg', '.json', '.txt', '.md']);
export function sendFile(req, res, file, headers = {}) {
  let stat;
  try {
    stat = statSync(file);
  } catch {
    fail('找不到文件', 404);
  }
  const ext = extname(file).toLowerCase();
  const contentType = mime[ext] || 'application/octet-stream';
  const etag = headers.ETag || `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag, ...(headers['Cache-Control'] ? { 'Cache-Control': headers['Cache-Control'] } : {}) });
    res.end();
    return;
  }
  const ae = String(req.headers['accept-encoding'] || '');
  const canCompress = COMPRESSIBLE_EXTS.has(ext) && stat.size >= 1024 && req.method !== 'HEAD' && !headers['Content-Encoding'];
  const useBr = canCompress && /\bbr\b/.test(ae);
  const useGzip = !useBr && canCompress && /\bgzip\b/.test(ae);
  const responseHeaders = {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    ETag: etag,
    ...headers,
  };
  if (/^(?:video|audio)\//.test(responseHeaders['Content-Type'])) {
    responseHeaders['Accept-Ranges'] = 'bytes';
    const range = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range || '');
    if (range && (range[1] || range[2]) && (!req.headers['if-range'] || req.headers['if-range'] === etag)) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(stat.size - 1, Number(range[2])) : stat.size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        return res.end();
      }
      res.writeHead(206, {
        ...responseHeaders,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': end - start + 1,
      });
      if (req.method === 'HEAD') return res.end();
      const stream = createReadStream(file, { start, end }).on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
      return;
    }
  }
  if (useBr) {
    responseHeaders['Content-Encoding'] = 'br';
    responseHeaders['Vary'] = 'Accept-Encoding';
  } else if (useGzip) {
    responseHeaders['Content-Encoding'] = 'gzip';
    responseHeaders['Vary'] = 'Accept-Encoding';
  } else {
    responseHeaders['Content-Length'] = stat.size;
  }
  res.writeHead(200, responseHeaders);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = createReadStream(file).on('error', () => res.destroy());
  if (useBr) stream.pipe(createBrotliCompress()).pipe(res);
  else if (useGzip) stream.pipe(createGzip()).pipe(res);
  else stream.pipe(res);
}
export function namedFile(name, mode = 'attachment') {
  return (
    mode + "; filename*=UTF-8''" + encodeURIComponent(name).replace(/'/g, '%27')
  );
}
export function preview(req, res, { mainPort, previewPort }) {
  const host = req.headers.host;
  if (!['127.0.0.1:' + previewPort, 'localhost:' + previewPort].includes(host))
    return json(res, { error: 'invalid host' }, 403);
  try {
    const u = new URL(req.url, 'http://' + host);
    const m = u.pathname.match(/^\/(p|d)\/([a-f\d-]{36})\/(.*)$/);
    const version = u.pathname.match(
      /^\/v\/([a-f\d-]{36})\/([a-f\d-]{36})\/(.*)$/,
    );
    if ((!m && !version) || !['GET', 'HEAD'].includes(req.method))
      fail('预览不存在', 404);
    const [, kind, projectId, relative] = m || [
      null,
      'v',
      version[1],
      version[3],
    ];
    const entry = version
      ? getVersion(projectId, version[2]).entry
      : kind === 'd'
        ? codeDraft(projectId)?.entry
        : single('projects', projectId)?.preview;
    if (!entry) fail('尚无可预览网页', 404);
    const prefix =
      'http://' +
      host +
      '/' +
      kind +
      '/' +
      projectId +
      '/' +
      (version ? version[2] + '/' : '');
    const file = safeFile(
      version
        ? join(versionDir(projectId, version[2]), 'source')
        : join(projectDir(projectId), kind === 'd' ? 'draft-source' : 'source'),
      decodeURIComponent(relative) || entry,
    );
    const policy = [
      'sandbox allow-scripts',
      "default-src 'none'",
      "script-src 'unsafe-inline' " + prefix,
      "style-src 'unsafe-inline' " + prefix,
      'img-src data: blob: ' + prefix,
      'font-src data: ' + prefix,
      'media-src ' + prefix,
      "connect-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
      'frame-ancestors http://127.0.0.1:' +
        mainPort +
        ' http://localhost:' +
        mainPort,
    ].join('; ');
    sendFile(req, res, file, {
      'Content-Security-Policy': policy,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Access-Control-Allow-Origin': 'null',
    });
  } catch (e) {
    json(res, { error: e.message }, e.status || 500);
  }
}
