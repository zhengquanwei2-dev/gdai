import { basic, filled, formats, names, pageSource, paint, type Brief, type Ratio } from './art';
import type { QuickDraft } from './quickDraft';

export function quickKeys(draft: QuickDraft) {
  switch (draft.mode) {
    case 'suite': return basic;
    case 'poster': return [draft.ratio];
    case 'speech': return ['script'];
    case 'text': return ['copy'];
    case 'page': return ['page'];
  }
}

export function prepareQuickOutputs(draft: QuickDraft, image?: HTMLImageElement) {
  const targets = quickKeys(draft);
  const brief = { ...filled(draft.brief), targets };
  const outputs: Record<string, string | boolean> = {};
  const canvas = document.createElement('canvas');
  for (const key of targets) {
    if (Object.hasOwn(formats, key)) {
      paint(canvas, brief, key as Ratio, image);
      const data = canvas.toDataURL('image/png');
      if (!data.startsWith('data:image/png;base64,')) throw Error('海报导出失败，请更换尺寸后重试。');
      outputs[key] = data;
    } else if (key === 'page') {
      outputs.page = pageSource(brief, image);
    } else {
      outputs[key] = true;
    }
  }
  return { brief, outputs };
}

function fileFor(key: string, value: string | boolean, brief: Brief) {
  if (value === true) {
    const heading = [brief.brand, brief.person, brief.title, brief.price, brief.date, brief.place].filter(Boolean).join(' · ');
    const text = heading + '\n\n' + brief[key as 'copy' | 'social' | 'script'];
    return { name: names[key] + '.txt', blob: new Blob([text], { type: 'text/plain;charset=utf-8' }) };
  }
  if (key === 'page') {
    return { name: 'index.html', blob: new Blob([String(value)], { type: 'text/html;charset=utf-8' }) };
  }
  const bytes = Uint8Array.from(atob(String(value).split(',')[1]), (char) => char.charCodeAt(0));
  const name = names[key] + '-' + formats[key as Ratio].join('x') + '.png';
  return { name, blob: new Blob([bytes], { type: 'image/png' }) };
}

export async function downloadQuick(draft: QuickDraft, image?: HTMLImageElement) {
  const { brief, outputs } = prepareQuickOutputs(draft, image);
  const title = brief.title.replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').trim().slice(0, 70) || '果冻作品';
  const entries = Object.entries(outputs);
  const link = document.createElement('a');
  if (entries.length === 1) {
    const [key, value] = entries[0];
    const file = fileFor(key, value, brief);
    link.download = title + '-' + file.name;
    link.href = URL.createObjectURL(file.blob);
  } else {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const [key, value] of entries) {
      const file = fileFor(key, value, brief);
      zip.file(file.name, file.blob);
    }
    link.download = title + '.zip';
    link.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
  }
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
