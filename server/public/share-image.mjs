import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { escape } from './pages.mjs';

const covers = new Map();

async function createImage(page) {
  const name = Array.from(page.heading.replace(/\s+/g, ' '));
  const lines = [name.slice(0, 10).join(''), name.slice(10, 20).join(''), name.slice(20, 30).join('')];
  if (name.length > 30) lines[2] += '…';
  const text = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#f2f7f4"/>
    <g font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" fill="#102521">
      <text x="142" y="111" font-size="40" font-weight="bold">果冻 AI</text>
      ${lines.map((line, index) => `<text font-size="56" font-weight="bold" x="66" y="${248 + index * 84}">${escape(line)}</text>`).join('')}
      <text x="68" y="550" font-size="32" fill="#18614e">${escape(page.parent?.heading || '在线创作')}　www.gdai.fun</text>
    </g></svg>`;
  const cover = fileURLToPath(new URL(`../../public/showcase/${page.cover}.webp`, import.meta.url));
  const brand = fileURLToPath(new URL('../../public/brand.svg', import.meta.url));
  const picture = await sharp(existsSync(cover) ? cover : brand).resize(480, 630).png().toBuffer();
  const logo = await sharp(brand).resize(64, 64).png().toBuffer();
  return sharp(Buffer.from(text)).composite([
    { input: picture, left: 720, top: 0 }, { input: logo, left: 62, top: 62 },
  ]).jpeg({ quality: 86 }).toBuffer();
}

export function shareImage(page) {
  // Only fixed editorial pages are cacheable. A publication can be edited or withdrawn at any time.
  if (page.item) return createImage(page);
  if (!covers.has(page.path)) {
    covers.set(page.path, createImage(page).catch((error) => {
      covers.delete(page.path);
      throw error;
    }));
  }
  return covers.get(page.path);
}
