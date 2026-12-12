import type { ShowcaseCase } from './catalog';

export interface ShowcaseMedia {
  imageDataUrl?: string;
  slides?: string[];
  audioTracks?: string[];
}

async function readAsset(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('作品素材暂时无法加载');
  const blob = await response.blob();
  const mime = url.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp';
  if (!blob.size || blob.type.split(';')[0] !== mime) throw new Error('作品素材格式不正确');
  signal?.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const cancel = () => reader.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    reader.onloadend = () => {
      signal?.removeEventListener('abort', cancel);
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(signal?.reason || reader.error || new Error('无法读取作品素材'));
    };
    reader.readAsDataURL(blob);
  });
}

// Preserve positions on partial failures so each caption still matches its picture or voice.
export async function loadShowcaseMedia(item: ShowcaseCase, signal?: AbortSignal): Promise<ShowcaseMedia> {
  const gallery = ['diary', 'itinerary', 'arrange'].includes(item.interaction);
  const narration = ['rain', 'dialogue', 'guide', 'tempo'].includes(item.interaction);
  const urls = [item.cover];
  if (gallery) urls.push(`/showcase/${item.id}-2.webp`, `/showcase/${item.id}-3.webp`);
  if (narration) urls.push(...item.copy.map((_, index) => `/showcase/${item.id}-${index + 1}.mp3`));
  const results = await Promise.allSettled(urls.map((url) => readAsset(url, signal)));
  signal?.throwIfAborted();
  if (results.every((result) => result.status === 'rejected')) throw new Error('作品素材暂时无法加载');
  const assets = results.map((result) => (result.status === 'fulfilled' ? result.value : ''));
  return {
    imageDataUrl: assets[0] || undefined,
    slides: gallery ? assets : undefined,
    audioTracks: narration ? assets.slice(1) : undefined,
  };
}
