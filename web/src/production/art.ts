import { getShowcaseCase, type ShowcaseSeed } from '../showcase/catalog';
import { buildShowcaseHtml } from '../showcase/render';
import welcomeAudio from '../showcase/opening.mp3?inline';

export type Brief = {
  title: string;
  brand: string;
  audience: string;
  prompt: string;
  price: string;
  date: string;
  color: string;
  tone: string;
  avoid: string;
  action: string;
  logo: string;
  hero: string;
  attachments: string[];
  copy: string;
  social: string;
  script: string;
  voiceId: string;
  cropX: string;
  cropY: string;
  kind: string;
  templateId: string;
  items: string;
};
export const formats = { square: [1080, 1080], feed: [1080, 1350], story: [1080, 1920], wide: [1920, 1080] };
export type Ratio = keyof typeof formats;
export const names: Record<string, string> = {
  copy: '主文案',
  social: '社交平台',
  script: '口播稿',
  square: '方形海报',
  feed: '图文封面',
  story: '竖屏海报',
  wide: '横版海报',
  page: '互动网页',
  voice: '配音',
  srt: '字幕',
};
export const basic = Object.keys(names).slice(0, 8);
export const imagePath = (pid: string, id: string) => '/api/projects/' + pid + '/assets/' + id;
// Only take values the author stated. The form remains editable before any output is made.
export function extractFacts(text: string): Partial<Brief> {
  const result: Partial<Brief> = {};
  const brand =
    text.match(/(?:店名|品牌|门店名称)[是为：:\s]+([^，,。；;\s]{1,40})/)?.[1] ||
    text.match(
      /^(?:我们是|我是)?([\u4e00-\u9fa5A-Za-z]{2,16}?(?:店|茶铺|茶馆|咖啡馆|工作室|花坊|面包房|书屋|餐厅))(?=在|将|于|要|上新|推出|[，,。\s]|\d)/,
    )?.[1];
  const price = text.match(/(?:[¥￥]\s*\d+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?\s*元)/)?.[0];
  const date = text.match(
    /(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{4}-\d{1,2}-\d{1,2}|(?:本|下)?周[一二三四五六日天]/,
  )?.[0];
  const title = text.match(
    /(?:(?:产品(?:名称)?|商品(?:名称)?|标题)[是为：:\s]+|(?:推出|上新(?!作品))[：:\s]*)[「“]?([^，,。；;”」\s]{1,45})/,
  )?.[1];
  const action = text.match(
    /(?:仅限|限)?(?:门店自取|到店自取|到店领取|扫码报名|到店购买|外卖配送|现场领取)/,
  )?.[0];
  if (brand) result.brand = brand;
  if (price) result.price = price;
  if (date) result.date = date;
  if (title) result.title = title;
  if (action) result.action = action;
  return result;
}
export function init(seed: Partial<ShowcaseSeed> & { attachments?: string[] } = {}): Brief {
  const item = getShowcaseCase(seed.templateId || '');
  const intro = seed.caseIntro || item?.description || '';
  return {
    title: seed.title || '',
    brand: seed.brand || '',
    price: seed.price || '',
    date: seed.date || '',
    prompt: seed.prompt || '',
    audience: '',
    color: item?.palette[1] || '#26534b',
    tone: '自然、简洁',
    avoid: '',
    action: item?.action || '查看详情',
    logo: '',
    attachments: seed.attachments || [],
    hero: '',
    voiceId: '',
    copy: intro,
    social: '',
    script: seed.kind === 'audio' ? seed.items?.join('\n') || '' : '',
    kind: seed.kind || 'campaign',
    templateId: seed.templateId || '',
    items: (seed.items || item?.copy || []).join('\n'),
    cropX: '50',
    cropY: '50',
    ...(!item && seed.prompt ? extractFacts(seed.prompt) : {}),
  };
}
export function filled(b: Brief) {
  const intro =
    b.copy.trim() ||
    [b.audience ? '献给' + b.audience : '', b.title, '欢迎来体验。'].filter(Boolean).join(' · ');
  const subject = [b.brand, b.title].filter(Boolean).join(' ');
  const time = [b.date, b.price].filter(Boolean).join('，');
  const social =
    b.social.trim() ||
    [
      '朋友圈｜' + intro,
      [time, b.action].filter(Boolean).join(' · '),
      '',
      '小红书｜' + subject,
      '想知道' + b.title + '有什么特别？' + intro,
      '#' + b.title.replace(/\s+/g, ''),
      '',
      '短视频开场｜' + subject + '，一起来看看。',
    ].join('\n');
  return {
    ...b,
    copy: intro,
    social,
    script:
      b.script.trim() ||
      [subject, time, intro, b.action]
        .filter(Boolean)
        .map((x) => x.replace(/[。，.]+$/, ''))
        .join('。') + '。',
  };
}
// Keep authored text intact and recompute just the fields that were templated.
export function revise(b: Brief, patch: Partial<Brief>): Brief {
  const next = { ...b, ...patch };
  if (b.prompt && !('prompt' in patch) && ('price' in patch || 'date' in patch)) {
    const facts = extractFacts(b.prompt);
    for (const key of ['price', 'date'] as const) {
      const value = facts[key];
      if (key in patch && value && value === b[key] && value !== next[key]) {
        const updated = next[key].trim() || (key === 'price' ? '以价格栏为准' : '以日期栏为准');
        next.prompt = next.prompt.replaceAll(value, () => updated);
      }
    }
  }
  const old = filled({ ...b, social: '', script: '' });
  if (!('copy' in patch) && b.copy && b.copy === filled({ ...b, copy: '' }).copy) {
    next.copy = filled({ ...next, copy: '' }).copy;
  }
  const defaults = filled({ ...next, social: '', script: '' });
  for (const key of ['social', 'script'] as const) {
    if (!(key in patch) && b[key] && b[key] === old[key]) next[key] = defaults[key];
  }
  return next;
}
export function oldFacts(previous: Brief, current: Brief) {
  const stale = [
    previous.price !== current.price && previous.price,
    previous.date !== current.date && previous.date,
  ];
  return stale.filter(
    (value): value is string =>
      !!value &&
      [current.copy, current.social, current.script, current.items, current.action].some((text) =>
        text.includes(value),
      ),
  );
}
export function reuse(b: Brief) {
  const next = revise(b, { price: '', date: '', hero: '', attachments: [], prompt: '' });
  for (const key of ['title', 'copy', 'social', 'script', 'items', 'action'] as const) {
    if ([b.price, b.date].some((v) => v && next[key].includes(v))) next[key] = '';
  }
  return next;
}
export async function loadImg(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
export function reduced(img: HTMLImageElement, size = 1280, logo = false) {
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, size / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d')!;
  if (!logo) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(logo ? 'image/png' : 'image/jpeg', 0.87);
}
export function paint(
  canvas: HTMLCanvasElement,
  b: Brief,
  format: Ratio,
  img?: HTMLImageElement,
  logo?: HTMLImageElement,
) {
  const [w, h] = formats[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!,
    wide = w > h,
    unit = Math.min(w, h),
    ink = b.color,
    paper = '#faf8f0';
  const pad = unit * 0.064,
    px = wide ? w * 0.46 : 0,
    py = wide ? 0 : h * (h > w * 1.4 ? 0.37 : 0.4),
    pw = w - px,
    ph = h - py;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.fillRect(px, py, pw, ph);
  if (img) {
    const scale = Math.max(pw / img.width, ph / img.height);
    ctx.drawImage(
      img,
      px + ((pw - img.width * scale) * Number(b.cropX)) / 100,
      py + ((ph - img.height * scale) * Number(b.cropY)) / 100,
      img.width * scale,
      img.height * scale,
    );
  } else {
    const r = Math.min(pw, ph) * 0.43;
    ctx.translate(px + pw * 0.54, py + ph * 0.48);
    for (let i = 0; i < 17; i++) {
      ctx.save();
      ctx.rotate(-0.56 + i * 0.185);
      const g = ctx.createLinearGradient(-r, 0, r, 0);
      g.addColorStop(0, 'rgba(255,245,212,.92)');
      g.addColorStop(0.52, 'rgba(255,255,246,.16)');
      g.addColorStop(1, ink);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.24, r * 1.22, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff8';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#f3dd9e';
    ctx.beginPath();
    ctx.arc(-pw * 0.36, -ph * 0.28, unit * 0.056, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
  const maxW = (wide ? px : w) - pad * 2;
  ctx.fillStyle = '#142921';
  ctx.textBaseline = 'middle';
  function text(value: string, size: number, y: number, weight = 500, offset = 0) {
    ctx.font = weight + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(value, pad + offset, y, maxW - offset);
  }
  const top = wide ? pad * 1.4 : pad;
  if (logo) {
    const s = Math.min(72 / logo.width, 72 / logo.height);
    ctx.drawImage(logo, pad, top - (logo.height * s) / 2, logo.width * s, logo.height * s);
  }
  text(b.brand, 36, top, 650, logo ? 92 : 0);
  const title = Array.from(b.title || '你的作品标题');
  const split = title.length > 8;
  const rows = split
    ? [
        title.slice(0, Math.ceil(title.length / 2)).join(''),
        title.slice(Math.ceil(title.length / 2)).join(''),
      ]
    : [title.join('')];
  const y = wide ? h * 0.46 : py * 0.48,
    font = wide ? (split ? 106 : 120) : Math.min(146, py * (split ? 0.2 : 0.29));
  rows.forEach((v, i) => text(v, font, y + font * (i - (rows.length - 1) / 2) * 1.08, 800));
  const lineY = wide ? h - pad * 2 : py - pad * 0.82;
  text([b.date, b.price].filter(Boolean).join('   /   '), wide ? 46 : 38, lineY, 550);
}
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export function pageSource(b: Brief, hero?: HTMLImageElement) {
  const img = hero ? reduced(hero) : '';
  const sample = {
    ...b,
    items: (b.templateId === 'opening-invite' ? b.script : b.items).split('\n'),
    caseIntro: b.copy,
    prompt: '',
    brandColor: b.color,
    cta: b.action,
  };
  return (
    buildShowcaseHtml(sample, { imageDataUrl: img, welcomeAudio }) ||
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      escape(b.title) +
      '</title>' +
      '<style>body{margin:0;background:#f8f8f0;color:#172321;font:18px/1.75 system-ui}main{max-width:900px;margin:auto;padding:6vw}header{display:flex;align-items:center;gap:15px}header img{width:56px}h1{font-size:clamp(42px,8vw,96px);line-height:1.08;overflow-wrap:anywhere}section{background:' +
      (/^#[a-f0-9]{6}$/i.test(b.color) ? b.color : '#254846') +
      ';min-height:180px;position:relative;overflow:hidden;border-radius:15px}section img{display:block;width:100%;max-height:68vh;object-fit:cover}section:empty:before{content:"";position:absolute;inset:-120px;background:repeating-radial-gradient(ellipse at 60% 70%,transparent 0 22px,#fffc 23px 24px);transform:rotate(-21deg)}p{white-space:pre-wrap;overflow-wrap:anywhere}summary{cursor:pointer;font-weight:650}details{border-block:1px solid #abb8ad;padding:20px 0}</style><main><header>' +
      (b.logo ? '<img alt="" src="' + escape(b.logo) + '">' : '') +
      escape(b.brand) +
      '</header><h1>' +
      escape(b.title) +
      '</h1>' +
      (b.date || b.price
        ? '<p><strong>' + escape([b.date, b.price].filter(Boolean).join(' · ')) + '</strong></p>'
        : '') +
      '<section>' +
      (img ? '<img alt="" src="' + img + '">' : '') +
      '</section><p>' +
      escape(b.copy) +
      '</p><details><summary>' +
      escape(b.action || '查看详情') +
      '</summary><p>' +
      escape([b.title, b.date, b.price].filter(Boolean).join(' · ')) +
      '</p></details></main></html>'
  );
}

export async function subtitle(url: string, text: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error('配音暂时无法读取。');
  const audio = new AudioContext();
  try {
    const { duration } = await audio.decodeAudioData(await response.arrayBuffer());
    const parts =
      text
        .replace(/\r/g, '')
        .match(/[^。！？!?\n]{1,20}[。！？!?]?/gu)
        ?.map((s) => s.trim())
        .filter(Boolean) || [];
    const total = parts.join('').length;
    let sum = 0;
    const stamp = () =>
      new Date(Math.round((duration * 1000 * sum) / total)).toISOString().slice(11, 23).replace('.', ',');
    return parts
      .map((p, i) => {
        const start = stamp();
        sum += p.length;
        return i + 1 + '\n' + start + ' --> ' + stamp() + '\n' + p + '\n';
      })
      .join('\n');
  } finally {
    await audio.close();
  }
}
