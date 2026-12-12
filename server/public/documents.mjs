import { readFileSync, statSync } from 'node:fs';
import { listPlans, TASK_CREDIT_COSTS } from '../domains/billing.mjs';
import { getPublicMarketplaceItem, listPublicMarketplaceItems } from '../domains/marketplace.mjs';
import { escape, origin, pages, renderContent, submissionPage } from './pages.mjs';
import { shareImage } from './share-image.mjs';

const robots = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /preview/
Disallow: /studio/
Disallow: /admin/
Sitemap: ${origin}/sitemap.xml
`;

function publicPage(path) {
  if (pages.has(path)) return pages.get(path);
  const match = /^\/discover\/([\w-]{1,128})$/.exec(path);
  if (!match) return null;
  const item = getPublicMarketplaceItem(match[1]);
  return item && submissionPage(item);
}

function sitemap() {
  const paths = new Set(pages.keys());
  for (const item of listPublicMarketplaceItems({ indexableOnly: true })) {
    if (item.allowIndexing) paths.add(submissionPage(item).path);
  }
  const urls = Array.from(paths, (path) => `<url><loc>${escape(origin + path)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

function headFor(page) {
  const title = escape(page.title);
  const description = escape(page.summary);
  const url = origin + page.path;
  const image = `${origin}/og${page.path === '/' ? '/home' : page.path}.jpg`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': page.article ? 'Article' : page.sample || page.item ? 'CreativeWork' : 'WebPage',
    name: page.heading, description: page.summary, url, image, inLanguage: 'zh-CN',
  };
  return `<title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="robots" content="${page.indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="${page.article ? 'article' : 'website'}">
    <meta property="og:locale" content="zh_CN">
    <meta property="og:site_name" content="果冻 AI">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${title}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${image}">
    <script type="application/ld+json" data-page-schema>${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>
    <link rel="stylesheet" href="/public-pages.css">`;
}

let cachedShell;
function appShell(file) {
  const { mtimeMs } = statSync(file);
  if (cachedShell?.file !== file || cachedShell.mtimeMs !== mtimeMs) {
    // Also support the older prebuilt entry containing hardcoded homepage tags.
    const html = readFileSync(file, 'utf8')
      .replace(/\s*<meta (?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/g, '')
      .replace(/\s*<link rel="canonical"[^>]*>/g, '')
      .replace(/\s*<title>[^<]*<\/title>/, '');
    cachedShell = { file, mtimeMs, html };
  }
  return cachedShell.html;
}

function respond(req, res, body, mime, status = 200, cache = 'no-cache') {
  res.writeHead(status, {
    'Content-Type': mime,
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': cache,
  });
  res.end(req.method === 'HEAD' ? undefined : body);
  return true;
}

const htmlType = 'text/html; charset=utf-8';
const privateHead = '<title>果冻 AI</title><meta name="robots" content="noindex, nofollow">';

export function privateDocument(req, res, entry) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return respond(req, res, appShell(entry).replace('</head>', `${privateHead}</head>`), htmlType, 200, 'no-store');
}

function notFound(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return respond(req, res, `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">${privateHead}<link rel="stylesheet" href="/public-pages.css"></head>
    <body><div class="gd-public"><main><h1>找不到这个页面</h1><a href="/discover">浏览公开作品</a></main></div></body></html>`, htmlType, 404, 'no-store');
}

export async function handlePublicDocument(req, res, url, entry) {
  const path = url.pathname;
  if (path === '/robots.txt') return respond(req, res, robots, 'text/plain; charset=utf-8');
  if (path === '/sitemap.xml') return respond(req, res, sitemap(), 'application/xml; charset=utf-8', 200, 'no-store');
  if (path.startsWith('/og/') && path.endsWith('.jpg')) {
    const page = publicPage(path === '/og/home.jpg' ? '/' : path.slice(3, -4));
    if (!page) return notFound(req, res);
    if (!page.indexable) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return respond(req, res, await shareImage(page), 'image/jpeg', 200, page.item ? 'no-store' : 'public, max-age=3600');
  }

  const normalized = path.replace(/^\/v2(?=\/|$)/, '').replace(/^\/index\.html$/, '').replace(/\/$/, '') || '/';
  const page = publicPage(normalized);
  if (!page) {
    if (/^\/(?:discover|tools|topics|tutorials|pricing|download)(?:\/|$)/.test(normalized)) return notFound(req, res);
    return false;
  }
  if (page.app && !entry) return false;
  if (normalized !== page.path) {
    res.writeHead(302, { Location: page.path + url.search, 'Cache-Control': 'no-store' });
    res.end();
    return true;
  }
  if (page.path === '/') {
    res.setHeader('Vary', 'User-Agent');
    const view = url.searchParams.get('view');
    if (view === 'desktop' || view === 'mobile') {
      res.setHeader('Set-Cookie', `moshu_view=${view}; Path=/; Max-Age=2592000; SameSite=Lax`);
    }
    if (url.searchParams.has('invite')) return privateDocument(req, res, entry);
  }
  if (!page.indexable) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const data = page.path === '/pricing' ? { plans: listPlans(), costs: TASK_CREDIT_COSTS } : undefined;
  const content = renderContent(page, data);
  const head = headFor(page);
  const html = page.app
    ? appShell(entry)
        .replace('</head>', () => head + '</head>')
        .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`)
    : `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
        <meta name="color-scheme" content="light dark"><link rel="icon" href="/favicon-jelly.svg" type="image/svg+xml">
        ${head}<script>try{const d=document.documentElement.dataset;d.theme=localStorage.getItem('gdai:theme')||'system';d.motion=localStorage.getItem('gdai:motion')||localStorage.getItem('moshu:motion')||'system'}catch{}</script>
        <script src="/showcase-metrics.js" defer></script></head><body>${content}</body></html>`;
  return respond(req, res, html, htmlType, 200, page.item ? 'no-store' : 'no-cache');
}
