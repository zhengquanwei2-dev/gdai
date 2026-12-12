import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import ffmpegPath from 'ffmpeg-static';
import { db, dataDir, fail, projectDir, single, addAsset } from '../store.mjs';
import { body, json, sendFile } from '../http.mjs';
import { assertProjectAccess } from '../security/tenant.mjs';

function cacheDir(projectId, sub) {
  const dir = join(projectDir(projectId), '.cache', sub);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Generates and caches a WebP thumbnail for an image asset using Sharp.
 */
export async function getOrCreateThumb(projectId, assetId, width = 400) {
  const asset = single('assets', assetId);
  if (!asset || asset.projectId !== projectId) fail('素材不存在', 404);
  if (!/^image\/(png|jpeg|jpg|webp|gif|avif)$/i.test(asset.mime || '')) {
    fail('此素材不支持缩略图生成', 415);
  }
  if (!existsSync(asset.path)) fail('素材文件缺失', 404);

  const clampedW = Math.min(1600, Math.max(64, Math.round(Number(width) / 16) * 16));
  const outPath = join(cacheDir(projectId, 'thumbs'), `${assetId}-w${clampedW}.webp`);

  if (!existsSync(outPath)) {
    const buf = await sharp(asset.path)
      .rotate()
      .resize({ width: clampedW, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const tmpPath = `${outPath}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmpPath, buf);
    renameSync(tmpPath, outPath);
  }

  const stat = statSync(outPath);
  const etag = `"thumb-${assetId}-${clampedW}-${stat.size}"`;
  return { path: outPath, etag, size: stat.size };
}

/**
 * Extracts normalized waveform peak bins (0..1) from any audio file via ffmpeg-static
 * so WaveSurfer renders instant waveforms without decoding megabytes on the client.
 */
function extractAudioPeaks(filePath, buckets = 180) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) return reject(new Error('ffmpeg unavailable'));
    const proc = spawn(
      ffmpegPath,
      ['-i', filePath, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
      { windowsHide: true },
    );
    const chunks = [];
    let stderr = '';
    proc.stdout.on('data', (d) => chunks.push(d));
    proc.stderr.on('data', (d) => {
      if (stderr.length < 4000) stderr += d.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0 && !chunks.length) {
        return reject(new Error('无法解析音频波形'));
      }
      const pcm = Buffer.concat(chunks);
      const samples = Math.floor(pcm.length / 2);
      const durationSec = Number((samples / 8000).toFixed(3));
      const count = Math.max(32, Math.min(400, buckets));
      const peaks = [];
      if (samples === 0) {
        for (let i = 0; i < count; i++) peaks.push(0);
        return resolve({ durationSec: 0, peaks });
      }
      const step = Math.max(1, Math.floor(samples / count));
      let globalMax = 1;
      for (let i = 0; i < count; i++) {
        const start = i * step;
        const end = Math.min(samples, start + step);
        let peak = 0;
        for (let j = start; j < end; j++) {
          const val = Math.abs(pcm.readInt16LE(j * 2));
          if (val > peak) peak = val;
        }
        if (peak > globalMax) globalMax = peak;
        peaks.push(peak);
      }
      const normalized = peaks.map((p) => Number((p / globalMax).toFixed(4)));
      resolve({ durationSec, peaks: normalized });
    });
  });
}

export async function getOrCreateAudioPeaks(projectId, assetId, buckets = 180) {
  const asset = single('assets', assetId);
  if (!asset || asset.projectId !== projectId) fail('音频素材不存在', 404);
  if (!existsSync(asset.path)) fail('音频文件缺失', 404);

  const outPath = join(cacheDir(projectId, 'peaks'), `${assetId}-${buckets}.json`);
  if (existsSync(outPath)) {
    return JSON.parse(readFileSync(outPath, 'utf8'));
  }
  const result = await extractAudioPeaks(asset.path, buckets);
  writeFileSync(outPath, JSON.stringify(result), 'utf8');
  return result;
}

/**
 * Stitches multiple audio assets (with optional silence gaps in ms and trim ranges)
 * into a single mastered MP3/WAV asset stored cleanly in the project's asset library.
 */
async function mixdownAudioAssets(projectId, segments, { format = 'mp3', title = '配音混音母带' } = {}) {
  if (!ffmpegPath) fail('音频混音引擎不可用', 503);
  if (!Array.isArray(segments) || !segments.length || segments.length > 60) {
    fail('请提供 1 至 60 段有效音频片段');
  }

  const fmt = format === 'wav' ? 'wav' : 'mp3';
  const args = [];
  const filterParts = [];
  let inputIdx = 0;
  const concatLabels = [];

  for (const seg of segments) {
    const asset = single('assets', seg.assetId);
    if (!asset || asset.projectId !== projectId || !existsSync(asset.path)) {
      fail(`音频片段不存在 (${seg.assetId || 'unknown'})`, 404);
    }
    args.push('-i', asset.path);
    const startSec = Math.max(0, Number(seg.trimStartSec || 0));
    const endSec = seg.trimEndSec ? Math.max(startSec + 0.05, Number(seg.trimEndSec)) : null;
    const gainDb = Math.max(-18, Math.min(12, Number(seg.gainDb || 0)));
    const chains = ['aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo'];
    if (startSec > 0 || endSec !== null) {
      chains.push(
        endSec !== null
          ? `atrim=start=${startSec}:end=${endSec},asetpts=PTS-STARTPTS`
          : `atrim=start=${startSec},asetpts=PTS-STARTPTS`,
      );
    }
    if (gainDb !== 0) chains.push(`volume=${gainDb}dB`);
    const lbl = `s${inputIdx}`;
    filterParts.push(`[${inputIdx}:a]${chains.join(',')}[${lbl}]`);
    concatLabels.push(`[${lbl}]`);
    inputIdx++;

    const pauseMs = Math.max(0, Math.min(10000, Math.floor(Number(seg.pauseAfterMs || 0))));
    if (pauseMs > 0) {
      const pLbl = `p${inputIdx}`;
      filterParts.push(
        `anullsrc=r=44100:cl=stereo,atrim=duration=${(pauseMs / 1000).toFixed(3)}[${pLbl}]`,
      );
      concatLabels.push(`[${pLbl}]`);
    }
  }

  filterParts.push(`${concatLabels.join('')}concat=n=${concatLabels.length}:v=0:a=1[outa]`);
  const tmpOut = join(
    cacheDir(projectId, 'mixdown'),
    `mix-${createHash('sha1').update(String(Date.now()) + Math.random()).digest('hex').slice(0, 10)}.${fmt}`,
  );

  args.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[outa]',
    '-y',
    ...(fmt === 'mp3' ? ['-b:a', '192k'] : []),
    tmpOut,
  );

  let buf;
  try {
    await new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      let errLog = '';
      proc.stderr.on('data', (d) => {
        if (errLog.length < 4000) errLog += d.toString();
      });
      proc.on('error', reject);
      proc.on('close', (code) => {
        if (code === 0 && existsSync(tmpOut)) resolve();
        else reject(new Error('音频拼接合成失败: ' + errLog.slice(-240)));
      });
    });
    buf = readFileSync(tmpOut);
  } finally {
    try {
      rmSync(tmpOut, { force: true });
    } catch {}
  }

  const safeName = `${String(title || '混音母带').replace(/[\\/:*?"<>|]/g, '').slice(0, 80)}.${fmt}`;
  return addAsset({
    projectId,
    buffer: buf,
    name: safeName,
    mime: fmt === 'wav' ? 'audio/wav' : 'audio/mpeg',
    metadata: { kind: 'speech-mixdown', segmentCount: segments.length },
  });
}

function segmentsFromDraft(projectId, revision) {
  if (!Number.isSafeInteger(revision) || revision < 1) fail('请先保存配音剧本',409);
  const draft = db.prepare('SELECT document,revision FROM speech_drafts WHERE projectId=?').get(projectId);
  if (draft?.revision !== revision) fail('剧本版本已变化，请重新核对后混音',409);
  const document = JSON.parse(draft.document);
  const segments = [];
  const find = db.prepare('SELECT state,assetId,params FROM speech_tasks WHERE id=? AND projectId=?');
  for (const [index,paragraph] of document.paragraphs.entries()) {
    if (!paragraph.text.trim()) continue;
    const take = paragraph.taskId && find.get(paragraph.taskId,projectId);
    const asset = take?.assetId ? single('assets',take.assetId) : null;
    if (take?.state !== 'done' || asset?.projectId !== projectId || !asset.mime.startsWith('audio/') || !existsSync(asset.path)) {
      fail(`第 ${index+1} 段还没有可用的成片音频`,409);
    }
    const params = JSON.parse(take.params);
    if (params.preview || (paragraph.clarity && !params.clarityVersion) || params.text !== paragraph.text.trim() ||
        (params.voiceId || '') !== (paragraph.voiceId || '') ||
        (params.speed ?? 1) !== (paragraph.speed ?? 1) ||
        (params.inputMode || 'literal') !== (paragraph.inputMode || 'literal') ||
        (params.volume ?? 0) !== (paragraph.volume ?? 0)) {
      fail(`第 ${index+1} 段已修改，请确认或重新合成音频`,409);
    }
    segments.push({assetId:take.assetId,pauseAfterMs:paragraph.pauseAfterMs ?? 400});
  }
  return segments;
}

export async function handleMediaPipelineApi(req, res, url, auth) {
  if (!auth?.user) return false;
  const path = url.pathname;
  const method = req.method;

  // GET /api/projects/:id/assets/:assetId/thumb?w=400
  const thumbMatch = path.match(
    /^\/api\/projects\/([a-f\d-]{36})\/assets\/([a-f\d-]{36})\/thumb$/,
  );
  if (thumbMatch && ['GET', 'HEAD'].includes(method)) {
    const [, projectId, assetId] = thumbMatch;
    assertProjectAccess(auth.user, projectId);
    const w = Number(url.searchParams.get('w') || 400);
    const thumb = await getOrCreateThumb(projectId, assetId, w);
    if (req.headers['if-none-match'] === thumb.etag) {
      res.writeHead(304, { ETag: thumb.etag, 'Cache-Control': 'private, max-age=86400' });
      res.end();
      return true;
    }
    sendFile(req, res, thumb.path, {
      'Content-Type': 'image/webp',
      ETag: thumb.etag,
      'Cache-Control': 'private, max-age=86400',
    });
    return true;
  }

  // GET /api/projects/:id/assets/:assetId/peaks
  const peaksMatch = path.match(
    /^\/api\/projects\/([a-f\d-]{36})\/assets\/([a-f\d-]{36})\/peaks$/,
  );
  if (peaksMatch && method === 'GET') {
    const [, projectId, assetId] = peaksMatch;
    assertProjectAccess(auth.user, projectId);
    const buckets = Number(url.searchParams.get('buckets') || 180);
    const data = await getOrCreateAudioPeaks(projectId, assetId, buckets);
    json(res, data);
    return true;
  }

  // POST /api/projects/:id/speech/mixdown
  const mixMatch = path.match(/^\/api\/projects\/([a-f\d-]{36})\/speech\/mixdown$/);
  if (mixMatch && method === 'POST') {
    const projectId = mixMatch[1];
    assertProjectAccess(auth.user, projectId);
    const input = await body(req);
    if (input.draftRevision !== undefined && input.segments !== undefined) fail('请选择按剧本混音或按选定片段混音');
    const segments = input.draftRevision === undefined ? input.segments : segmentsFromDraft(projectId,input.draftRevision);
    const asset = await mixdownAudioAssets(projectId, segments, {
      format: input.format,
      title: input.title,
    });
    json(res, { asset }, 201);
    return true;
  }

  return false;
}
