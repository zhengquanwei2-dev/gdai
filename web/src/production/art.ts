import { getShowcaseCase, type ShowcaseSeed } from '../showcase/catalog';
import { buildShowcaseHtml } from '../showcase/render';
import { sceneCopy, sceneFor, scenes } from './scenes';
import { buildSpeechTimeline, renderSrt } from '../studios/speech/speechTiming';
import welcomeAudio from '../showcase/opening.mp3?inline';

export type Brief = {
  title: string;
  scene: string;
  person: string;
  place: string;
  font: string;
  authored?: string[];
  targets?: string[];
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
  image: '精修图',
};
export const basic = Object.keys(names).slice(0, 8);
export const fonts: Record<string, string> = {
  sans: '"PingFang SC","Microsoft YaHei",sans-serif',
  serif: '"Songti SC","SimSun","Noto Serif SC",serif',
  kai: '"Kaiti SC","KaiTi","STKaiti",cursive',
};
const facts = ['title', 'brand', 'person', 'place', 'price', 'date'] as const;
const authoredFields = ['copy', 'social', 'script', 'items', 'action'] as const;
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
    /(?:(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{4}-\d{1,2}-\d{1,2}|(?:本|下)?周[一二三四五六日天]|明天|后天)(?:\s*(?:清晨|早上|上午|中午|下午|傍晚|晚上)?\s*(?:\d{1,2}[:：]\d{2}|[零一二三四五六七八九十两\d]{1,3}[点时](?:半|[零一二三四五六七八九十两\d]{1,3}分)?))?/,
  )?.[0];
  const title = text.match(
    /(?:(?:产品(?:名称)?|商品(?:名称)?|标题|题名|主题|活动名称|作品名称)[是为：:\s]+|(?:推出|上新(?!作品))[：:\s]*)[「“《]?([^，,。；;”」》\s]{1,45})/,
  )?.[1];
  const person = text.match(/(?:人物|姓名|主角|嘉宾|主人公|寿星|新人|主讲人)[是为叫：:\s]+[「“]?([^，,。；;”」\s]{1,40})/)?.[1];
  const place = text.match(/(?:地点|地址|目的地|举办地|城市)[是为：:\s]+[「“]?([^，,。；;”」\s]{1,60})/)?.[1] ||
    text.match(/(?:在|相约|前往)([^，,。；;！!\n]{1,35}?)(?:集合|碰面|见面|举办|开场|开幕)/)?.[1]?.trim();
  const action = text.match(
    /(?:仅限|限)?(?:门店自取|到店自取|到店领取|扫码报名|到店购买|外卖配送|现场领取)/,
  )?.[0];
  if (brand) result.brand = brand;
  if (price) result.price = price;
  if (date) result.date = date;
  if (title) result.title = title;
  if (person) result.person = person;
  if (place) result.place = place;
  if (action) result.action = action;
  return result;
}
type Seed = Partial<ShowcaseSeed> & Partial<Pick<Brief, 'attachments' | 'scene' | 'person' | 'place' | 'font'>>;
export function init(seed: Seed = {}): Brief {
  const item = getShowcaseCase(seed.templateId || '');
  const scene = sceneFor({ scene: seed.scene, kind: seed.kind, templateId: seed.templateId, prompt: seed.prompt });
  const preset = scenes[scene];
  const intro = seed.caseIntro || item?.description || '';
  return {
    scene,
    person: seed.person || '',
    place: seed.place || '',
    font: seed.font || 'sans',
    authored: [],
    targets: [...preset.targets],
    title: seed.title || '',
    brand: seed.brand || '',
    price: seed.price || '',
    date: seed.date || '',
    prompt: seed.prompt || '',
    audience: '',
    color: seed.brandColor || item?.palette[1] || preset.color,
    tone: '自然、简洁',
    avoid: '',
    action: seed.cta || item?.action || preset.action,
    logo: '',
    attachments: seed.attachments || [],
    hero: '',
    voiceId: '',
    copy: intro,
    social: '',
    script: seed.kind === 'audio' ? seed.items?.join('\n') || '' : '',
    kind: seed.kind || preset.kind,
    templateId: seed.templateId || '',
    items: (seed.items || item?.copy || []).join('\n'),
    cropX: '50',
    cropY: '50',
    ...(!item && seed.prompt ? extractFacts(seed.prompt) : {}),
  };
}
export function restoreBrief(saved: Brief): Brief {
  const scene = sceneFor(saved);
  return {
    ...init({ scene }),
    ...saved,
    scene,
    kind: saved.kind || scenes[scene].kind,
    font: saved.font || 'sans',
    color: saved.color || scenes[scene].color,
    targets: saved.targets || [...basic],
  };
}
export function filled(b: Brief) {
  const content = sceneCopy(b);
  if (content) return {
    ...b,
    copy: content.copy,
    social: b.social.trim() || content.social,
    script: b.script.trim() || content.script,
  };
  const intro =
    b.copy.trim() ||
    [b.audience ? '献给' + b.audience : '', b.title, '欢迎来体验。'].filter(Boolean).join(' · ');
  const subject = [b.brand, b.person, b.title].filter(Boolean).join(' ');
  const time = [b.date, b.place, b.price].filter(Boolean).join('，');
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
  const authored = new Set(next.authored);
  if (!patch.authored) {
    for (const key of authoredFields) {
      if (!(key in patch)) continue;
      if (next[key].trim()) authored.add(key);
      else authored.delete(key);
    }
    next.authored = [...authored];
  }
  if (b.prompt && !('prompt' in patch)) {
    const extracted = extractFacts(b.prompt);
    for (const key of facts) {
      const value = extracted[key];
      if (key in patch && value && value === b[key] && value !== next[key]) {
        const updated = next[key].trim() || '以创作单为准';
        next.prompt = next.prompt.replaceAll(value, () => updated);
      }
    }
  }
  const old = filled({ ...b, social: '', script: '' });
  if (!authored.has('copy') && !('copy' in patch) && b.copy && b.copy === filled({ ...b, copy: '' }).copy) {
    next.copy = filled({ ...next, copy: '' }).copy;
  }
  const defaults = filled({ ...next, social: '', script: '' });
  for (const key of ['social', 'script'] as const) {
    if (!authored.has(key) && !(key in patch) && b[key] && b[key] === old[key]) next[key] = defaults[key];
  }
  return next;
}
export function oldFacts(previous: Brief, current: Brief) {
  return facts.flatMap((key) => {
    const value = previous[key];
    if (!value || value === current[key]) return [];
    const present = authoredFields.some((field) => {
      const text = current[field];
      return (current[key] ? text.replaceAll(current[key], '') : text).includes(value);
    });
    return present ? [value] : [];
  });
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
    ctx.font = weight + ' ' + size + 'px ' + (fonts[b.font] || fonts.sans);
    ctx.fillText(value, pad + offset, y, maxW - offset);
  }
  const top = wide ? pad * 1.4 : pad;
  if (logo) {
    const s = Math.min(72 / logo.width, 72 / logo.height);
    ctx.drawImage(logo, pad, top - (logo.height * s) / 2, logo.width * s, logo.height * s);
  }
  text([b.brand, b.person].filter(Boolean).join('  /  '), 36, top, 650, logo ? 92 : 0);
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
  text([b.date, b.place, b.price].filter(Boolean).join('   /   '), wide ? 46 : 38, lineY, 550);
}
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export function pageSource(
  b: Brief,
  hero?: HTMLImageElement,
  media?: { slides?: string[]; audioTracks?: string[] },
  reducedMotion = false,
) {
  const img = hero ? reduced(hero) : '';
  const byline = [b.brand, b.person].filter(Boolean).join(' · ');
  const info = [b.date, b.place, b.price].filter(Boolean).join(' · ');
  const font = Object.hasOwn(fonts, b.font) ? fonts[b.font] : fonts.sans;
  const sample = {
    ...b,
    brand: [byline, b.place].filter(Boolean).join(' · '),
    items: (b.templateId === 'opening-invite' ? b.script : b.items).split('\n'),
    caseIntro: b.copy,
    prompt: '',
    brandColor: b.color,
    cta: b.action,
  };
  const showcase = buildShowcaseHtml(sample, { ...media, imageDataUrl: img, welcomeAudio, reducedMotion });
  if (showcase) return showcase.replace('</style>', `body,h1{font-family:${font}}</style>`);
  const details = b.scene === 'story' ? b.script : b.items;
  return (
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      escape(b.title) +
      '</title>' +
      `<style>body{margin:0;background:#f7fbfa;color:#172321;font:18px/1.75 ${font}}main{max-width:900px;margin:auto;padding:6vw}header{display:flex;align-items:center;gap:15px;overflow-wrap:anywhere}header img{width:56px}h1{font-size:48px;line-height:1.18;overflow-wrap:anywhere}@media(max-width:560px){h1{font-size:34px}}section{background:` +
      (/^#[a-f0-9]{6}$/i.test(b.color) ? b.color : '#254846') +
      ';min-height:180px;position:relative;overflow:hidden;border-radius:15px}section img{display:block;width:100%;max-height:68vh;object-fit:cover}section:empty:before{content:"";position:absolute;inset:-120px;background:repeating-radial-gradient(ellipse at 60% 70%,transparent 0 22px,#fffc 23px 24px);transform:rotate(-21deg)}p{white-space:pre-wrap;overflow-wrap:anywhere}summary{cursor:pointer;font-weight:650}details{border-block:1px solid #abb8ad;padding:20px 0}</style><main><header>' +
      (b.logo ? '<img alt="" src="' + escape(b.logo) + '">' : '') +
      escape(byline) +
      '</header><h1>' +
      escape(b.title) +
      '</h1>' +
      (info
        ? '<p><strong>' + escape(info) + '</strong></p>'
        : '') +
      '<section>' +
      (img ? '<img alt="" src="' + img + '">' : '') +
      '</section><p>' +
      escape(b.copy) +
      '</p><details><summary>' +
      escape(b.action || '查看详情') +
      '</summary><p>' +
      escape(details || [b.title, info].filter(Boolean).join(' · ')) +
      '</p></details></main></html>'
  );
}

export async function subtitle(url: string, text: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error('配音暂时无法读取。');
  const audio = new AudioContext();
  try {
    const { duration } = await audio.decodeAudioData(await response.arrayBuffer());
    return renderSrt(buildSpeechTimeline([{ id: url, text, durationMs: Math.round(duration * 1000) }]));
  } finally {
    await audio.close();
  }
}
