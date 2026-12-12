import { mkdir, stat, writeFile, rename } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';
import { dataDir, single, fail } from './store.mjs';
import { sendFile } from './http.mjs';

const pending = new Map();
// Local CPU work has its own small queue; it never submits a model request.
let tail = Promise.resolve();
export async function handleMediaPreview(req, res, url) {
  const match = /^\/api\/resources\/([a-f\d-]{36})\/thumbnail$/.exec(url.pathname);
  if (!match || !['GET', 'HEAD'].includes(req.method)) return false;
  const asset = single('assets', match[1]);
  if (!asset || !/^image\/(png|jpeg|webp|avif|gif)$/.test(asset.mime)) fail('此文件没有图片缩略图', 404);
  const width = Number(url.searchParams.get('width') || 480);
  if (![160, 320, 480, 800].includes(width)) fail('缩略图尺寸无效');
  const original = await stat(asset.path).catch(() => null);
  if (!original?.isFile()) fail('原图文件不存在', 404);
  const cache = join(dataDir, 'cache', 'thumbnails');
  const key = createHash('sha256').update(`${asset.id}:${original.size}:${original.mtimeMs}:${width}:1`).digest('hex');
  const output = join(cache, key + '.webp');
  if (!await stat(output).catch(() => null)) {
    if (!pending.has(key)) {
      const work = tail.catch(() => {}).then(async () => {
        await mkdir(cache, { recursive: true });
        const bytes = await sharp(asset.path, { limitInputPixels: 64 * 1024 * 1024, animated: false }).rotate().resize({ width, height: width, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
        const temporary = join(cache, key + '.' + randomUUID() + '.tmp');
        await writeFile(temporary, bytes); await rename(temporary, output);
      });
      tail = work; pending.set(key, work);
      void work.finally(() => pending.delete(key)).catch(() => {});
    }
    try { await pending.get(key); } catch { fail('缩略图暂时无法生成，请查看原图', 422); }
  }
  sendFile(req, res, output, { 'Cache-Control': 'private, max-age=86400', ETag: '"' + key + '"' });
  return true;
}
