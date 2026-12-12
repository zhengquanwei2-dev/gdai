import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { topics, tutorials } from './content.mjs';
import questions from './questions.json' with { type: 'json' };

// The app and the public site share one source of truth, including its ordering.
// Node 22.13 supports stripTypeScriptTypes but did not yet enable .ts imports by default.
const catalog = new URL('../../web/src/showcase/catalog.ts', import.meta.url);
const { showcaseCases, showcaseCategories, getShowcaseCase } = await import(catalog.href).catch((error) => {
  if (error.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw error;
  const module = stripTypeScriptTypes(readFileSync(catalog, 'utf8'));
  return import('data:text/javascript;base64,' + Buffer.from(module).toString('base64'));
});

export const origin = 'https://www.gdai.fun';
export const pages = new Map();
export const escape = (text) => String(text ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function register(path, heading, summary, options) {
  const page = { path, heading, summary, title: `${heading} · 果冻 AI`, indexable: true, ...options };
  pages.set(path, page);
  return page;
}

const home = register('/', '今天想做点什么？', '用果冻 AI 免费做海报、图文、配音试听和网页。写下想法或打开一个案例，替换内容，预览自己的作品。', {
  title: '果冻 AI · 免费做海报、图文、配音试听和网页',
  app: true,
  cover: 'coastal-diary',
});
const discover = register('/discover', '发现作品', '浏览社媒图文、有声创作、个人视觉、生活与活动、趣味互动和商业创作案例。打开作品，在线体验并改成自己的版本。', {
  title: '发现作品与可编辑创作案例 · 果冻 AI',
  app: true,
  cover: 'studio-card',
});
const collections = register('/topics', '创作专题', '从旅行手记到聚会邀请，从节奏挑战到新品发布，按创作场景挑选示例和实用教程。', { cover: 'gallery-wall' });
const tools = register('/tools', '创作工具', '挑选一个制作工具，从海报、图文、配音、网页、小游戏或活动物料开始，打开样例试做。', { cover: 'ink-posters' });
const lessons = register('/tutorials', '创作教程', '跟着真实案例练习写口播、排海报、做网页和检查成品。每篇都有可改写的文案与操作步骤。', { cover: 'train-window' });
const support = register('/support', '帮助中心', '查找草稿、积分、配音导出、账号找回和作品分享等常见问题，登录后可提交工单并查看回复。', { app: true, cover: 'open-study' });
const pricing = register('/pricing', '免费使用与积分说明', '了解哪些功能可以免费使用，查看 AI 写作、绘图、配音和网页开发的积分单价，以及预占、结算和退回规则。', { cover: 'guyu-tea' });
const download = register('/download', '果冻 AI 客户端下载', '下载果冻 AI 安卓原生版、轻量版，或在电脑、手机和平板的浏览器中直接开始创作。', { app: true, cover: 'open-study' });

const categories = showcaseCategories.map(({ id, label }) => {
  const topic = topics[id];
  const group = register(`/topics/${id}`, label, topic.intro, {
    title: `${label}专题与可编辑案例 · 果冻 AI`, parent: collections, cover: topic.demo,
  });
  const tool = register(`/tools/${topic.tool}`, topic.name, topic.lead, { parent: tools, cover: topic.demo });
  const cases = showcaseCases.filter((sample) => sample.kind === id).map((sample) => {
    const description = `${sample.description}打开「${sample.title}」${sample.action}，试改示例内容。`;
    return register(`/discover/${sample.id}`, sample.title, description, {
      title: `${sample.title} · ${label}案例 · 果冻 AI`,
      app: true, parent: group, cover: sample.id, sample,
    });
  });
  const guides = tutorials.filter((article) => getShowcaseCase(article.example)?.kind === id).map((article) =>
    register(`/tutorials/${article.id}`, article.title, article.summary, {
      parent: lessons, cover: article.example, article,
    }),
  );
  return { topic, group, tool, cases, guides };
});

export function submissionPage(item) {
  const author = item.authorName || '果冻 AI 创作者';
  return {
    path: `/discover/${encodeURIComponent(item.id)}`,
    title: `${item.title} · ${author}的作品 · 果冻 AI`,
    heading: item.title,
    summary: item.summary || `${author}发布的${item.category || '公开'}作品「${item.title}」。`,
    app: true,
    parent: discover,
    indexable: item.allowIndexing === true,
    item,
  };
}

const link = (page, label = page.heading) => `<a href="${page.path}">${escape(label)}</a>`;
const button = (page, label) => `<a class="gd-start" href="${page.path}">${escape(label)}</a>`;
const demo = (page) => pages.get(`/discover/${page.cover}`);
const photo = (page) => `<img width="640" height="400" loading="lazy" src="${getShowcaseCase(page.cover).cover}" alt="">`;
const list = (items) => `<ul class="gd-list">${items.map((item) => `<li><a href="${item.path}">${photo(item)}
  <span><strong>${escape(item.heading)}</strong>${escape(item.summary)}</span></a></li>`).join('')}</ul>`;
const gallery = (works) => `<div class="gd-gallery">${works.map((work) => `<a href="${work.path}">
  ${photo(work)}<strong>${escape(work.heading)}</strong>${escape(work.sample?.description || work.summary)}</a>`).join('')}</div>`;

function renderLesson(page, { group, tool, guides }) {
  const { steps, sample, check } = page.article;
  return `<div class="gd-reading"><article>${steps.map(([heading, text]) => `<h2>${escape(heading)}</h2><p>${escape(text)}</p>`).join('')}
    <h2>示例文案</h2><blockquote>${escape(sample)}</blockquote><h2>完成前检查</h2><p>${escape(check)}</p>
    <p>${link(tool)}　${link(group, `${group.heading}专题`)}</p></article>
    <aside>${preview(page, `打开案例「${demo(page).heading}」`)}</aside></div>
    <h2>接着练习</h2>${list(guides.filter((guide) => guide !== page))}`;
}

function preview(page, action) {
  const example = demo(page);
  return `<a href="${example.path}" class="gd-preview">${photo(example)}<span class="gd-start">${escape(action)}</span></a>`;
}

function renderTopicPage(page, { topic, group, tool, cases, guides }) {
  if (page.article) return renderLesson(page, { group, tool, guides });
  if (page === group) return `${gallery(cases)}<h2>跟着案例做</h2>${list(guides)}${button(tool, topic.name)}`;
  if (page === tool) {
    return `<div class="gd-reading"><ol class="gd-steps">${topic.steps.map((step) => `<li>${escape(step)}</li>`).join('')}</ol>
      ${preview(page, topic.action)}</div><h2>相关教程</h2>${list(guides)}
      <h2>${link(group, `更多${group.heading}案例`)}</h2>${gallery(cases.filter((work) => work !== demo(page)).slice(0, 3))}`;
  }
  const { sample } = page;
  return `<div class="gd-reading"><div><h2>示例内容</h2><ul>${sample.copy.map((line) => `<li>${escape(line)}</li>`).join('')}</ul>
    <p>${link(tool)}　${link(group, `${group.heading}专题`)}</p></div>${photo(page)}</div>
    <h2>相关教程</h2>${list(guides)}<h2>同类作品</h2>${gallery(cases.filter((work) => work !== page).slice(0, 3))}`;
}

function renderPricing({ plans, costs }) {
  const tasks = { chat: '写文案或口播稿', image: '绘制主图', speech: '合成配音（每段）', code: '开发网页' };
  return `<div class="gd-prices"><section><h2>免费开始</h2><p>浏览案例、编辑示例、预览排版和设备语音试听均为 0 积分。登录后可保存项目，使用自己的文案和图片进行基础排版。</p>
    ${button(discover, '选个案例免费试做')}</section><section><h2>调用 AI 时按任务计费</h2>
    <dl>${Object.entries(tasks).map(([id, name]) => `<div><dt>${name}</dt><dd>${costs[id]} 积分</dd></div>`).join('')}</dl></section></div>
    <h2>可选方案</h2><table><thead><tr><th>方案</th><th>月费</th><th>每月积分</th></tr></thead><tbody>
    ${plans.map((plan) => `<tr><th scope="row">${escape(plan.name)}</th><td>${plan.priceCents ? `¥${plan.priceCents / 100}` : '免费'}</td><td>${plan.monthlyCredits.toLocaleString('zh-CN')}</td></tr>`).join('')}
    </tbody></table><p>登录后可在<a href="/billing">积分与方案</a>查看可用余额和明细，使用兑换码，或通过<a href="/support">工单</a>申请开通。</p>
    <h2>如何核对费用</h2><p>在创作单里选择 AI 任务，先查看预计积分。确认提交后，系统从项目所有者的可用余额中预占相应积分。任务成功后结算，失败后自动退回。</p>
    <p>例如，写一次主文案和合成两段配音，预计使用 ${costs.chat} + ${costs.speech} × 2 = ${costs.chat + costs.speech * 2} 积分。只改海报上的文字，可直接重新排版。</p>`;
}

function renderBody(page, data) {
  if (page === home) return `<nav class="gd-links" aria-label="开始创作">${categories.map(({ tool }) => link(tool)).join('')}</nav>
    <h2>从一个案例开始</h2>${gallery(categories.map(({ group }) => demo(group)))}${button(discover, '发现更多作品')}`;
  if (page === discover) return categories.map(({ group, cases }) => `<h2>${link(group)}</h2>${gallery(cases)}`).join('');
  if (page === collections) return gallery(categories.map(({ group }) => group));
  if (page === tools) return list(categories.map(({ tool }) => tool));
  if (page === lessons) return categories.map(({ group, guides }) => `<h2>${link(group)}</h2>${list(guides)}`).join('');
  if (page === pricing) return renderPricing(data);
  if (page === support) return `<article>${questions.map(({ question, answer }) =>
    `<h2>${escape(question)}</h2><p>${escape(answer)}</p>`).join('')}</article>
    <a class="gd-start" href="/auth?returnTo=%2Fsupport">登录查看工单</a>`;
  if (page === download) return `<h2>Android 安装包</h2><p><a download href="/app/MoshuStudio-7.0.0-native-release.apk">下载安卓原生版</a>　<a download href="/app/MoshuStudio-6.1.0-webshell-release.apk">下载安卓轻量版</a></p>
    <h2>Windows、macOS 和 iOS</h2><p>在浏览器打开果冻 AI，登录同一账号即可继续编辑已保存的项目。</p>${button(home, '打开网页版')}`;
  if (page.item) return `<p>${escape(page.item.authorName || '果冻 AI 创作者')}发布于${escape(page.item.category || '发现作品')}</p>
    <p>${page.item.canRemix ? '作者允许基于这件作品再创作。' : '作者授权公开展示。'}</p>${button(discover, '浏览更多作品')}`;
  const category = categories.find(({ group, tool, cases, guides }) => page === group || page === tool || cases.includes(page) || guides.includes(page));
  return renderTopicPage(page, category);
}

export function renderContent(page, data) {
  const navigation = [discover, collections, tools, lessons, pricing, download];
  const labels = ['发现', '专题', '工具', '教程', '价格', '下载'];
  return `<div class="gd-public"><a class="gd-skip" href="#reading">跳到正文</a>
    <header><a href="/" class="gd-logo"><img src="/brand.svg" alt="" width="32" height="32">果冻 AI</a>
    <nav aria-label="主导航">${navigation.map((entry, index) => `<a href="${entry.path}"${page === entry || page.parent === entry ? ' aria-current="page"' : ''}>${labels[index]}</a>`).join('')}</nav>
    ${button(home, '开始创作')}</header><main id="reading">
    ${page.parent ? `<nav class="gd-crumbs" aria-label="当前位置">${link(home, '首页')} / ${link(page.parent)}</nav>` : ''}
    <h1>${escape(page.heading)}</h1><p class="gd-lead">${escape(page.summary)}</p>${renderBody(page, data)}</main>
    <footer><a href="/">果冻 AI</a><a href="/pricing">免费与积分</a>${link(support)}<a href="/privacy">隐私说明</a><a href="/terms">使用条款</a><a href="/ai-disclaimer">AI 内容声明</a></footer></div>`;
}
