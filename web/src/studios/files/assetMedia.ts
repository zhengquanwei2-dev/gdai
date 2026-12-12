import type { ResourceItem } from '../../core/types';

export interface PreviewFile {
  id?: string;
  name: string;
  mime: string;
  url: string;
  projectId?: string | null;
  type?: ResourceItem['type'];
  metadata?: Record<string, unknown>;
  available?: boolean;
  thumbUrl?: string;
}

export const assetLabels = { image: '图片', audio: '音频', video: '视频', document: '文档', workflow: '工作流' };

export function assetKind(file: PreviewFile): ResourceItem['type'] {
  if (file.type === 'workflow') return 'workflow';
  const major = file.mime?.toLowerCase().split('/')[0];
  if (major === 'video' || major === 'audio' || major === 'image') return major;
  if (/\.(mp4|m4v|webm|mov|ogv)$/i.test(file.name)) return 'video';
  if (/\.(mp3|m4a|wav|flac|aac|ogg)$/i.test(file.name)) return 'audio';
  if (/\.(png|jpe?g|webp|gif|avif)$/i.test(file.name)) return 'image';
  return file.type || 'document';
}

export function assetDescription(file: PreviewFile) {
  const text = [file.metadata?.alt, file.metadata?.altText, file.metadata?.description, file.metadata?.transcript]
    .find((value) => typeof value === 'string' && value.trim());
  return typeof text === 'string' ? text : `${assetLabels[assetKind(file)]} · ${file.name}`;
}

function stem(name: string) {
  return name.replace(/\.[^.]+$/, '').toLowerCase();
}

export function mediaPoster(file: PreviewFile, files: PreviewFile[]) {
  const name = stem(file.name);
  const images = files.filter((item) => item.projectId === file.projectId && item.available !== false && assetKind(item) === 'image');
  const cover = images.find((item) => item.id && item.id === file.metadata?.posterAssetId) ||
    images.find((item) => stem(item.name).replace(/[._-](cover|poster|封面)$/, '') === name);
  return cover?.url;
}

export function mediaCaptions(file: PreviewFile, files: PreviewFile[]) {
  const candidates = files.filter((item) => item.projectId === file.projectId && item.available !== false);
  const captions = candidates.filter((item) => /\.(vtt|srt)$/i.test(item.name) || /^(text\/vtt|application\/x-subrip)\b/i.test(item.mime));
  const preferred = captions.find((item) => item.id && item.id === file.metadata?.subtitleAssetId) ||
    captions.find((item) => stem(item.name).replace(/\.(zh(?:-cn|-tw)?|en|ja|ko|fr|de|es)$/, '') === stem(file.name));
  const singleTrack = candidates.filter((item) => ['audio', 'video'].includes(assetKind(item))).length === 1;
  return { captions, active: preferred || (singleTrack && captions.length === 1 ? captions[0] : undefined) };
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

function cueTime(value: string) {
  if (!/^(?:\d{1,3}:)?[0-5]?\d:[0-5]\d(?:[.,]\d{1,3})?$/.test(value)) return NaN;
  return value.replace(',', '.').split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function parseCaptions(input: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const block of input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
    const lines = block.trim().split('\n');
    const index = lines.findIndex((line) => line.includes('-->'));
    if (index < 0) continue;
    const [from, to] = lines[index].split('-->').map((time) => time.trim().split(/\s+/)[0]);
    const start = cueTime(from);
    const end = cueTime(to);
    const text = lines.slice(index + 1).join('\n').replace(/<[^>]*>/g, '').trim();
    if (end > start && text) cues.push({ start, end, text });
  }
  return cues;
}

export function mediaTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const pad = (part: number) => String(part).padStart(2, '0');
  const hours = minutes >= 60 ? `${Math.floor(minutes / 60)}:` : '';
  return `${hours}${pad(minutes % 60)}:${pad(total % 60)}`;
}

export function isTextFile(file: PreviewFile) {
  return /^(text\/|application\/(json|xml|x-subrip|javascript))/i.test(file.mime) ||
    /\.(txt|srt|vtt|csv|md|html?|json|js|css|xml|log)$/i.test(file.name);
}

export async function readTextPreview(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, credentials: 'same-origin' });
  if (!response.ok) throw new Error('文件读取失败');
  const limit = 512 * 1024;
  const reader = response.body?.getReader();
  if (!reader) return { text: '', truncated: false };
  const decoder = new TextDecoder();
  let remaining = limit;
  let text = '';
  while (remaining >= 0) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value.subarray(0, remaining), { stream: true });
    remaining -= value.byteLength;
  }
  if (remaining < 0) await reader.cancel();
  return { text: text + decoder.decode(), truncated: remaining < 0 };
}
