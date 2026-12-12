import { createReadStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { db, id, now, projectDir, tx, touch, publicAsset, single } from './store.mjs';

export async function createSpeechSpool(projectId, taskId) {
  const folder = join(projectDir(projectId), 'speech-tmp');
  mkdirSync(folder, { recursive: true });
  const path = join(folder, taskId + '-' + id() + '.part');
  return { path, handle: await open(path, 'wx+') };
}

// Keep the media on disk throughout reception and archiving. The asset row and
// task completion are committed together; a failed commit restores the spool.
export function archiveSpeechSpool(projectId, spool, { mime, name, metadata }, finish) {
  const assetId = id(), folder = join(projectDir(projectId), 'assets');
  mkdirSync(folder, { recursive: true });
  const destination = join(folder, assetId);
  let moved = false;
  try {
    return tx(() => {
      renameSync(spool.path, destination); moved = true;
      db.prepare('INSERT INTO assets(id,projectId,name,mime,path,metadata,createdAt) VALUES(?,?,?,?,?,?,?)').run(assetId, projectId, name, mime,
        projectId + '/assets/' + assetId, JSON.stringify(metadata), now());
      touch(projectId);
      const asset = publicAsset(single('assets', assetId));
      finish(asset);
      return asset;
    });
  } catch (error) {
    if (moved && existsSync(destination)) renameSync(destination, spool.path);
    throw error;
  }
}

export function removeSpeechSpool(path) { if (path) rmSync(path, { force: true }); }
export function availableSpeechAsset(task) {
  if (!task.assetId) return null;
  const asset = single('assets', task.assetId);
  return asset?.projectId === task.projectId && existsSync(asset.path) ? asset : null;
}

// Portable whole-script export: original audio files plus ordered text and a
// manifest. ZIP entries stream from disk and have UTF-8 names; no MP3 byte
// concatenation or assumption that different voices share a codec is involved.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crcStep = (crc, bytes) => { for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return crc >>> 0; };
async function write(res, value) {
  if (res.destroyed) throw Error('下载已取消');
  if (!res.write(value)) await new Promise((resolve,reject)=>{
    const cleanup=()=>{res.off('drain',drain);res.off('close',close);};
    const drain=()=>{cleanup();resolve();},close=()=>{cleanup();reject(Error('下载已取消'));};
    res.once('drain',drain);res.once('close',close);
  });
}
export async function sendSpeechArchive(res, entries) {
  const central = []; let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name), start = offset;
    const header = Buffer.alloc(30); header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x808, 6); header.writeUInt16LE(name.length, 26);
    await write(res, header); await write(res, name); offset += header.length + name.length;
    let size = 0, crc = 0xffffffff;
    const source = entry.path ? createReadStream(entry.path) : [Buffer.from(entry.text || '')];
    for await (const bytes of source) { crc = crcStep(crc, bytes); size += bytes.length; await write(res, bytes); }
    crc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = Buffer.alloc(16); descriptor.writeUInt32LE(0x08074b50); descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(size, 8); descriptor.writeUInt32LE(size, 12); await write(res, descriptor); offset += size + 16;
    const item = Buffer.alloc(46); item.writeUInt32LE(0x02014b50); item.writeUInt16LE(20, 4); item.writeUInt16LE(20, 6);
    item.writeUInt16LE(0x808, 8); item.writeUInt32LE(crc, 16); item.writeUInt32LE(size, 20); item.writeUInt32LE(size, 24);
    item.writeUInt16LE(name.length, 28); item.writeUInt32LE(start, 42); central.push(item, name);
  }
  const centralStart = offset;
  for (const bytes of central) { await write(res, bytes); offset += bytes.length; }
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(offset - centralStart, 12); end.writeUInt32LE(centralStart, 16); await write(res, end); res.end();
}

export function speechArchiveEntries(batch) {
  const manifest = [], entries = [];let totalBytes=0;
  for (const [index, item] of batch.items.entries()) {
    const asset = availableSpeechAsset(item.task);
    if (!asset) throw Object.assign(Error('第 ' + (index + 1) + ' 段音频尚未就绪或已删除，请补齐后导出。'), { status: 409 });
    const filename = String(index + 1).padStart(3, '0') + '.' + (item.task.format === 'wav' ? 'wav' : 'mp3');
    const bytes=statSync(asset.path).size;totalBytes+=bytes;
    if(totalBytes>3.9*1024**3)throw Object.assign(Error('整篇音频超过 3.9 GiB，请拆分批次后导出。'),{status:413});
    manifest.push({ order: index + 1, speaker: item.speaker, text: item.task.preparedText||item.task.text,
      ...(item.task.preparation?{originalText:item.task.text,preparation:item.task.preparation}:{}),file: filename,
      voiceId: item.task.voiceId, model: item.task.model, sourceHash: item.task.sourceHash, bytes });
    entries.push({ name: filename, path: asset.path });
  }
  entries.push({ name: '文案.txt', text: manifest.map(item => `${String(item.order).padStart(3, '0')} ${item.speaker}\n${item.text}`).join('\n\n') });
  entries.push({ name: 'manifest.json', text: JSON.stringify({ version: 1, scriptVersion: batch.version, title: batch.title, items: manifest }, null, 2) });
  entries.push({ name: '播放顺序.m3u8', text: '#EXTM3U\n' + manifest.map(item => item.file).join('\n') + '\n' });
  return entries;
}
