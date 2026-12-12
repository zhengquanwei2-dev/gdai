import { readSourceMemory, saveSourceMemory, sourceChange, mapSourcePosition } from './coding-memory.js';
import { formatterParser, offsetThroughDiff } from './coding-format-map.js';

const escapeAttribute = (value) =>
  String(value).replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
      character
    ],
  );

const STARTER_TEMPLATES = [
  {
    id: 'portfolio',
    tag: 'PORTFOLIO',
    accent: 'jade',
    title: '东方雅瓷 · 个人作品集',
    desc: '杂志级衬线排版、作品筛选画廊与流畅滚动动效',
    prompt: '帮我做一个东方雅瓷风格的个人作品集单页网站，包含衬线大标题、精选作品卡片画廊、分类筛选与联系方式，支持深浅色切换并适配手机端。',
  },
  {
    id: 'pomodoro',
    tag: 'UTILITY',
    accent: 'gold',
    title: '极简美学专注番茄钟',
    desc: '环形进度动效、专注/休息切换、任务清单与柔和提示音',
    prompt: '帮我做一个极简高级感的网页番茄钟应用，带 SVG 环形倒计时、专注/短休/长休切换、今日待办列表和柔和提示音，支持深浅色切换。',
  },
  {
    id: 'dashboard',
    tag: 'ANALYTICS',
    accent: 'teal',
    title: '交互式数据可视化看板',
    desc: '核心 KPI 指标卡、趋势折线图、筛选器与实时统计',
    prompt: '帮我做一个现代极简的数据分析看板网页，包含 4 个 KPI 指标卡、可交互的折线趋势图与柱状图、时间范围筛选和明细数据表格。',
  },
  {
    id: 'landing',
    tag: 'LAUNCH',
    accent: 'amber',
    title: '品牌新品发布落地页',
    desc: '极光英雄区、特性 Bento 网格、价格方案与常见问题',
    prompt: '帮我做一个高端科技/设计品牌的产品发布落地页，包含居中视觉英雄区、Bento 特性展示网格、价格对比卡片和折叠 FAQ，动效克制流畅。',
  },
  {
    id: 'game',
    tag: 'PLAYABLE',
    accent: 'rose',
    title: '精致休闲益智小游戏',
    desc: '键盘/触屏即玩、连击粒子特效、最高分持久化记录',
    prompt: '帮我做一个高颜值的网页 2048 或合成消除小游戏，棋盘流畅滑动动画、得分与历史最高分记录、一键重新开始，桌面和手机都好玩。',
  },
  {
    id: 'invite',
    tag: 'MOBILE',
    accent: 'indigo',
    title: '活动倒计时与电子邀请函',
    desc: '动态倒计时翻牌、日程时间轴与报名反馈表单',
    prompt: '帮我做一个精致的活动倒计时与电子邀请函网页，包含实时天/时/分/秒倒计时、亮点日程时间轴和模拟报名表单，优先优化手机端浏览质感。',
  },
];

export function sourceBrowserMarkup(icon) {
  return `<section class="desk-browser" aria-label="项目源码">
    <aside class="desk-explorer" aria-label="项目文件">
      <header class="desk-explorer-head"><strong>文件</strong><span class="desk-file-count"></span><label><input id="desk-file-search" type="search" aria-label="搜索文件" placeholder="搜索文件" autocomplete="off" /></label></header>
      <nav id="desk-tree" aria-label="项目文件列表"></nav>
      <div class="desk-search-empty" id="desk-search-empty" hidden><p role="status">没有匹配的文件</p><button type="button" id="desk-clear-search">清空搜索</button></div>
    </aside>
    <section class="desk-reader" aria-label="源码阅读器">
      <header class="desk-reader-head">
        <button class="desk-icon-btn" type="button" id="desk-toggle-tree" aria-label="收起或展开文件列表" title="收起 / 展开文件树">${icon('panel-left-close')}</button>
        <label class="desk-mobile-picker">文件<select id="desk-file" aria-label="编程文件"></select></label>
        <span class="desk-path" aria-label="当前文件"></span>
        <div class="desk-head-actions">
          <button class="desk-icon-btn" type="button" id="desk-copy-code" aria-label="复制当前源码" title="一键复制当前文件源码" disabled>${icon('copy')}</button>
          <button class="desk-icon-btn" type="button" id="desk-code-theme" aria-label="切换代码区浅色或深色底色" title="切换代码区浅色/深色底色">${icon('moon')}</button>
          <button class="desk-ask desk-search-toggle" type="button" id="desk-find-toggle" aria-label="在文件中查找" aria-expanded="false" title="在文件中查找（Ctrl+F）">${icon('search')}</button>
          <label class="desk-wrap-control"><input id="desk-wrap" type="checkbox" checked />折行</label>
          <button class="desk-ask desk-ask-primary" type="button" id="desk-ask" aria-label="引用当前文件" title="选择并载入文件后可引用" disabled>${icon('message-circle')}<span>引用文件</span></button>
        </div>
      </header>
      <div class="desk-open-tabs" id="desk-open-tabs" role="tablist" aria-label="最近打开的文件" hidden></div>
      <div class="desk-source-tools"><label class="desk-diff-control"><input type="checkbox" id="desk-diff" disabled />对比正式版本</label><label class="desk-diff-control" title="只读排版，不改写源文件；引用和问题定位仍使用源文件行号"><input type="checkbox" id="desk-format" />格式化阅读</label><span id="desk-diff-note">只读浏览 · 由 Agent 修改</span><label class="desk-goto-label">跳到<input id="desk-goto" type="number" min="1" placeholder="行" aria-label="跳到行" /><button type="button" id="desk-goto-button" aria-label="跳转到指定行">↵</button></label></div>
      <div class="desk-code-stage">
        <div class="desk-find-bar" id="desk-find-bar" hidden><input id="desk-find" type="search" aria-label="查找文件内容" placeholder="查找当前文件" autocomplete="off" /><span id="desk-find-count" role="status"></span><button type="button" id="desk-find-prev" aria-label="上一个匹配">↑</button><button type="button" id="desk-find-next" aria-label="下一个匹配">↓</button><button type="button" id="desk-find-close" aria-label="关闭文件查找">×</button></div>
        <div class="desk-empty" id="desk-empty" role="status" hidden>
          <span class="desk-empty-message"></span>
          <button class="desk-source-retry" id="desk-source-retry" type="button" hidden>重新加载</button>
          <div class="desk-starter-canvas" id="desk-starter-canvas" hidden>
            <div class="desk-starter-head">
              <span class="fusion-eyebrow">WEB ATELIER · 零代码起稿</span>
              <h1>告诉小枢想做什么，或选一个起点直接开建</h1>
              <p>无需懂代码：点选任意灵感模板会自动填入右侧输入框，生成后可直接在「预览」中切换桌面与手机端实时查看。</p>
            </div>
            <div class="desk-starter-grid">${STARTER_TEMPLATES.map(
              (tpl) => `<button type="button" class="desk-starter-card accent-${tpl.accent}" data-desk-starter="${escapeAttribute(tpl.prompt)}"><span class="desk-starter-swatch"><span>${tpl.tag}</span></span><strong>${tpl.title}</strong><small>${tpl.desc}</small></button>`,
            ).join('')}</div>
          </div>
        </div>
        <div class="desk-code" id="desk-document" data-wrap="true" tabindex="0" aria-label="源码正文" hidden><div class="desk-editor" id="desk-editor"></div><pre class="desk-text"><code></code></pre></div>
      </div>
      <footer class="desk-file-status">
        <label>查看<select id="desk-branch" aria-label="源码范围"></select></label>
        <span class="desk-code-meta"></span>
        <span id="desk-selection" role="status"></span>
      </footer>
    </section>
  </section>`;
}

const treeIcons = {
  directory: 'folder-closed',
  file: 'file',
};
function fileMeta(path) {
  const ext = path.split('.').at(-1)?.toLowerCase() || '';
  if (['html', 'htm', 'xml', 'vue', 'svelte'].includes(ext)) return { icon: 'code-xml', kind: 'html' };
  if (['css', 'scss', 'less'].includes(ext)) return { icon: 'palette', kind: 'css' };
  if (['js', 'mjs', 'cjs', 'jsx'].includes(ext)) return { icon: 'file-code', kind: 'js' };
  if (['ts', 'tsx'].includes(ext)) return { icon: 'file-code', kind: 'ts' };
  if (ext === 'json') return { icon: 'blocks', kind: 'json' };
  if (['md', 'txt'].includes(ext)) return { icon: 'file-text', kind: 'doc' };
  if (['svg', 'png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return { icon: 'image', kind: 'media' };
  if (ext === 'py') return { icon: 'terminal', kind: 'py' };
  return { icon: 'file', kind: 'other' };
}
let editorModule;
const loadEditor = () => editorModule ||= import('/vendor/codemirror.js').catch(() => null);

function languageFor(path) {
  const extension = path.split('.').at(-1)?.toLowerCase();
  if (['html', 'htm', 'xml', 'svg', 'vue', 'svelte'].includes(extension)) return 'markup';
  if (['css', 'scss'].includes(extension)) return 'css';
  if (extension === 'json') return 'json';
  if (['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx'].includes(extension)) return 'javascript';
  if (extension === 'py') return 'python';
  if (['sh', 'sql', 'toml', 'yaml', 'yml', 'md', 'txt', 'csv'].includes(extension)) return 'plain';
  return 'generic';
}

function makeTree(files, selected, icon, onSelect) {
  const root = { directories: new Map(), files: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let folder = root;
    for (const part of parts.slice(0, -1)) {
      if (!folder.directories.has(part))
        folder.directories.set(part, { directories: new Map(), files: [] });
      folder = folder.directories.get(part);
    }
    folder.files.push(file);
  }

  const tree = document.createDocumentFragment();
  function render(folder, parent, prefix = '', depth = 0) {
    const entries = [
      ...[...folder.directories.entries()].map(([name, child]) => ({ name, child })),
      ...folder.files.map((file) => ({ name: file.path.split('/').at(-1), file })),
    ].sort((left, right) =>
      left.name.localeCompare(right.name, 'zh-CN', { sensitivity: 'base', numeric: true }),
    );
    for (const entry of entries) {
      if (entry.child) {
        const details = document.createElement('details');
        details.className = 'desk-tree-folder';
        details.dataset.folderPath = prefix + entry.name;
        details.open = depth === 0 || Boolean(selected?.startsWith(prefix + entry.name + '/'));
        const summary = document.createElement('summary');
        summary.title = prefix + entry.name;
        summary.innerHTML = icon(treeIcons.directory);
        const label = document.createElement('span');
        label.textContent = entry.name;
        summary.append(label);
        details.append(summary);
        parent.append(details);
        render(entry.child, details, prefix + entry.name + '/', depth + 1);
      } else {
        const meta = fileMeta(entry.file.path);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'desk-tree-file kind-' + meta.kind;
        button.dataset.filePath = entry.file.path;
        button.setAttribute('aria-current', String(entry.file.path === selected));
        button.title = entry.file.path;
        button.style.setProperty('--file-depth', String(depth));
        button.innerHTML = icon(meta.icon);
        const label = document.createElement('span');
        label.textContent = entry.name;
        button.append(label);
        button.addEventListener('click', () => onSelect(entry.file.path));
        parent.append(button);
      }
    }
  }
  render(root, tree);
  return tree;
}

export function mountSourceBrowser(root, { api, signal, useFile }) {
  const scope = root.matches('.desk-browser') ? root : root.querySelector('.desk-browser');
  const byId = (id) => scope.querySelector('#' + id);
  const tree = byId('desk-tree');
  const picker = byId('desk-file');
  const branch = byId('desk-branch');
  const empty = byId('desk-empty');
  const documentView = byId('desk-document');
  const code = documentView.querySelector('code');
  const ask = byId('desk-ask');
  const searchEmpty = byId('desk-search-empty');
  let project;
  let files = [];
  let selected = '';
  let generation = 0;
  let signature = '';
  let content = '';
  let loadedPath = '';
  let editor;
  let cm;
  let wrapCompartment;
  let languageCompartment;
  let diffCompartment;
  let themeCompartment;
  let diffGeneration = 0;
  let recentTabs = [];
  let matches = [];
  let matchIndex = -1;
  let memory, loadedBranch = '', editorKey = '', updating = false, persistTimer;
  let originalContent = '', formatChanges = [], formatModule, formatting = false, formatError = '';
  const copyBtn = byId('desk-copy-code');
  const codeThemeBtn = byId('desk-code-theme');
  const toggleTreeBtn = byId('desk-toggle-tree');
  const openTabsEl = byId('desk-open-tabs');
  const starterCanvas = byId('desk-starter-canvas');

  const isCodeDark = () => {
    try {
      const override = localStorage.getItem('moshu:code-theme');
      if (override === 'dark') return true;
      if (override === 'light') return false;
    } catch {}
    return document.documentElement.dataset.theme === 'dark';
  };
  const buildCodeTheme = (dark) => {
    const highlight = cm.syntaxHighlighting && cm.HighlightStyle && cm.tags
      ? [cm.syntaxHighlighting(cm.HighlightStyle.define(dark ? [
          { tag: cm.tags.keyword, color: '#c4b5fd' },
          { tag: [cm.tags.string, cm.tags.special(cm.tags.string)], color: '#6ee7b7' },
          { tag: [cm.tags.number, cm.tags.bool, cm.tags.null], color: '#fbbf24' },
          { tag: cm.tags.comment, color: '#64748b', fontStyle: 'italic' },
          { tag: [cm.tags.function(cm.tags.variableName), cm.tags.propertyName], color: '#7dd3fc' },
          { tag: [cm.tags.typeName, cm.tags.className], color: '#dfc07b' },
          { tag: [cm.tags.tagName, cm.tags.attributeName], color: '#2fd4a8' },
          { tag: cm.tags.operator, color: '#94a3b8' },
        ] : [
          { tag: cm.tags.keyword, color: '#7c3aed', fontWeight: '500' },
          { tag: [cm.tags.string, cm.tags.special(cm.tags.string)], color: '#0c6b58' },
          { tag: [cm.tags.number, cm.tags.bool, cm.tags.null], color: '#b45309' },
          { tag: cm.tags.comment, color: '#8a9590', fontStyle: 'italic' },
          { tag: [cm.tags.function(cm.tags.variableName), cm.tags.propertyName], color: '#1d4ed8' },
          { tag: [cm.tags.typeName, cm.tags.className], color: '#9a6b26' },
          { tag: [cm.tags.tagName, cm.tags.attributeName], color: '#0f766e' },
          { tag: cm.tags.operator, color: '#5b6864' },
        ]))]
      : [];
    const base = cm.EditorView.theme(dark ? {
      '&': { height: '100%', color: '#e4eaf4', backgroundColor: '#0b0e14', fontSize: '12.5px' },
      '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono, Consolas, monospace)', lineHeight: '1.75' },
      '.cm-content': { padding: '14px 0 28px', caretColor: '#2fd4a8' },
      '.cm-line': { padding: '0 18px 0 10px' },
      '.cm-gutters': { backgroundColor: '#0b0e14', color: '#4c596f', borderRight: '1px solid rgba(255,255,255,0.07)' },
      '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'rgba(47, 212, 168, 0.08)' },
      '&.cm-focused': { outline: 'none' },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'rgba(47, 212, 168, 0.28) !important' },
      '.cm-cursor': { borderLeftColor: '#2fd4a8' },
      '.cm-selectionMatch': { backgroundColor: 'rgba(223, 192, 123, 0.22)' },
      '.cm-changedLine': { backgroundColor: 'rgba(47, 212, 168, 0.14)' },
      '.cm-deletedChunk': { backgroundColor: 'rgba(239, 68, 68, 0.16)' },
      '.cm-deletedChunk .cm-deletedText': { backgroundColor: 'rgba(239, 68, 68, 0.28)' },
    } : {
      '&': { height: '100%', color: '#1b2421', backgroundColor: '#fbfaf6', fontSize: '12.5px' },
      '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono, Consolas, monospace)', lineHeight: '1.75' },
      '.cm-content': { padding: '14px 0 28px', caretColor: '#0c6b58' },
      '.cm-line': { padding: '0 18px 0 10px' },
      '.cm-gutters': { backgroundColor: '#f3f0e8', color: '#8a948f', borderRight: '1px solid rgba(24,34,30,0.08)' },
      '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'rgba(12, 107, 88, 0.06)' },
      '&.cm-focused': { outline: 'none' },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'rgba(12, 107, 88, 0.18) !important' },
      '.cm-cursor': { borderLeftColor: '#0c6b58' },
      '.cm-selectionMatch': { backgroundColor: 'rgba(176, 130, 59, 0.2)' },
      '.cm-changedLine': { backgroundColor: 'rgba(12, 107, 88, 0.11)' },
      '.cm-deletedChunk': { backgroundColor: 'rgba(220, 38, 38, 0.1)' },
      '.cm-deletedChunk .cm-deletedText': { backgroundColor: 'rgba(220, 38, 38, 0.2)' },
    }, { dark });
    return [base, ...highlight];
  };
  const syncCodeTheme = () => {
    const dark = isCodeDark();
    scope.dataset.codeTheme = dark ? 'dark' : 'light';
    if (codeThemeBtn) {
      codeThemeBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${dark ? 'sun' : 'moon'}"></use></svg>`;
      codeThemeBtn.title = dark ? '切换代码区为雅瓷浅底' : '切换代码区为黑曜暗底';
    }
    if (editor && themeCompartment) {
      editor.dispatch({ effects: themeCompartment.reconfigure(buildCodeTheme(dark)) });
    }
  };
  syncCodeTheme();

  function renderOpenTabs() {
    if (!openTabsEl) return;
    recentTabs = recentTabs.filter((p) => files.some((f) => f.path === p));
    if (selected && files.some((f) => f.path === selected)) {
      if (!recentTabs.includes(selected)) recentTabs.push(selected);
      if (recentTabs.length > 5) recentTabs = recentTabs.slice(-5);
    }
    openTabsEl.hidden = recentTabs.length === 0;
    openTabsEl.innerHTML = recentTabs
      .map((path) => {
        const meta = fileMeta(path);
        const name = path.split('/').at(-1);
        return `<button type="button" role="tab" class="desk-open-tab kind-${meta.kind}" data-open-tab="${escapeAttribute(path)}" aria-selected="${path === selected}" title="${escapeAttribute(path)}"><svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${meta.icon}"></use></svg><span>${escapeAttribute(name)}</span></button>`;
      })
      .join('');
  }
  const fileKey = (scopeName = branch.value, path = selected) => scopeName + ':' + path;
  function rememberReading() {
    if (!memory || !project) return;
    const view = memory.branches[branch.value] ||= {};
    view.selected = selected;
    view.query = byId('desk-file-search').value;
    view.folders = Object.fromEntries([...tree.querySelectorAll('.desk-tree-folder')].map(el => [el.dataset.folderPath, el.open]));
    memory.branch = branch.value;
    if (editor && loadedPath && !updating) {
      const selection = editor.state.selection.main;
      memory.files[fileKey(loadedBranch, loadedPath)] = {
        anchor: selection.anchor, head: selection.head,
        scrollTop: editor.scrollDOM.scrollTop, scrollLeft: editor.scrollDOM.scrollLeft,
        query: byId('desk-find').value, findOpen: !byId('desk-find-bar').hidden,
        wrap: byId('desk-wrap').checked, diff: byId('desk-diff').checked, formatted:byId('desk-format').checked, at: Date.now(),
      };
    }
    saveSourceMemory(project.id, memory);
  }
  function scheduleRemember() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(rememberReading, 90);
  }

  function languageExtension(path) {
    const extension = path.split('.').at(-1)?.toLowerCase();
    if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'].includes(extension)) return cm.javascript({ typescript: extension.startsWith('ts'), jsx: extension.endsWith('x') });
    if (['html', 'htm', 'svg', 'xml', 'vue', 'svelte'].includes(extension)) return cm.html();
    if (['css', 'scss'].includes(extension)) return cm.css();
    if (extension === 'json') return cm.json();
    if (extension === 'md') return cm.markdown();
    if (extension === 'py') return cm.python();
    return [];
  }

  function selectionChanged() {
    const selection = editor?.state.selection.main;
    const hasSelection = selection && !selection.empty && !ask.disabled;
    ask.setAttribute('aria-label', hasSelection ? '引用选中代码' : '引用当前文件');
    ask.classList.toggle('has-selection', Boolean(hasSelection));
    if (hasSelection) {
      const fromOff = formatChanges.length ? offsetThroughDiff(formatChanges, selection.from) : selection.from;
      const toOff = formatChanges.length ? offsetThroughDiff(formatChanges, selection.to) : selection.to;
      const fromLine = originalContent.slice(0, fromOff).split('\n').length;
      const toLine = originalContent.slice(0, Math.max(fromOff, toOff - 1)).split('\n').length;
      ask.querySelector('span').textContent = fromLine === toLine ? `引用 L${fromLine}` : `引用 L${fromLine}–L${toLine}`;
    } else {
      ask.querySelector('span').textContent = '引用文件';
    }
    byId('desk-selection').textContent = hasSelection
      ? '已选 ' + (selection.to - selection.from) + ' 字符'
      : editor ? (byId('desk-format').checked ? '源文件第 ' + originalContent.slice(0,offsetThroughDiff(formatChanges,selection?.head || 0)).split('\n').length + ' 行' : '第 ' + editor.state.doc.lineAt(selection?.head || 0).number + ' 行') : '';
    if (!updating) scheduleRemember();
  }

  async function renderEditor(token) {
    cm ||= await loadEditor();
    if (signal.aborted || token !== generation || !cm) return;
    const key = fileKey(), saved = memory?.files[key];
    const sameFile = editor && editorKey === key;
    const before = sameFile ? editor.state.doc.toString() : '';
    const change = sameFile ? sourceChange(before, content) : null;
    const scroll = sameFile ? { top: editor.scrollDOM.scrollTop, left: editor.scrollDOM.scrollLeft } : { top: saved?.scrollTop || 0, left: saved?.scrollLeft || 0 };
    const block = sameFile && change ? editor.lineBlockAtHeight(Math.max(0, scroll.top)) : null;
    if (!sameFile) {
      byId('desk-wrap').checked = saved?.wrap !== false;
      byId('desk-find').value = saved?.query || '';
      byId('desk-find-bar').hidden = !saved?.findOpen;
      byId('desk-find-toggle').setAttribute('aria-expanded', String(!!saved?.findOpen));
      byId('desk-diff').checked = branch.value === 'draft' && !!saved?.diff;
    }
    updating = true;
    if (!editor) {
      wrapCompartment = new cm.Compartment();
      languageCompartment = new cm.Compartment();
      diffCompartment = new cm.Compartment();
      themeCompartment = new cm.Compartment();
      editor = new cm.EditorView({
        parent: byId('desk-editor'),
        state: cm.EditorState.create({ doc: content, selection: {anchor: Math.min(content.length, saved?.anchor || 0), head: Math.min(content.length, saved?.head || 0)}, extensions: [
          cm.basicSetup,
          themeCompartment.of(buildCodeTheme(isCodeDark())),
          cm.EditorState.readOnly.of(true), cm.EditorView.editable.of(false),
          cm.EditorView.contentAttributes.of({ 'aria-label': '只读项目源码', tabindex: '0' }),
          wrapCompartment.of(byId('desk-wrap').checked ? cm.EditorView.lineWrapping : []),
          languageCompartment.of(languageExtension(selected)), diffCompartment.of([]),
          cm.EditorView.updateListener.of((update) => { if (update.selectionSet) selectionChanged(); }),
        ] }),
      });
      editor.scrollDOM.addEventListener('scroll', scheduleRemember, { signal, passive: true });
    } else {
      if (!sameFile || change) editor.dispatch({
        changes: sameFile ? change : { from: 0, to: editor.state.doc.length, insert: content },
        ...(!sameFile ? {selection: {anchor: Math.min(content.length, saved?.anchor || 0), head: Math.min(content.length, saved?.head || 0)}} : {}),
        effects: [languageCompartment.reconfigure(languageExtension(selected)), wrapCompartment.reconfigure(byId('desk-wrap').checked ? cm.EditorView.lineWrapping : []), ...(!sameFile ? [diffCompartment.reconfigure([])] : [])],
      });
    }
    editorKey = key; loadedBranch = branch.value; loadedPath = selected;
    code.parentElement.hidden = true;
    code.parentElement.setAttribute('aria-hidden', 'true');
    documentView.classList.add('has-editor');
    byId('desk-goto').max = String(originalContent.split('\n').length);
    editor.requestMeasure();
    requestAnimationFrame(() => {
      if (!editor || signal.aborted || token !== generation || editorKey !== key) return;
      if (block && change) {
        const mapped = mapSourcePosition(block.from, change, content.length);
        const nextBlock = editor.lineBlockAt(mapped);
        editor.scrollDOM.scrollTop = nextBlock.top + (scroll.top - block.top);
      } else editor.scrollDOM.scrollTop = scroll.top;
      editor.scrollDOM.scrollLeft = scroll.left;
      updating = false;
      rememberReading();
    });
    selectionChanged();
  }

  function selectRange(from, to = from) {
    if (!editor || ask.disabled) return;
    editor.dispatch({ selection: { anchor: from, head: to }, effects: cm.EditorView.scrollIntoView(from, { y: 'center' }) });
    editor.focus();
  }

  function findContent(direction = 0, reveal = true) {
    const query = byId('desk-find').value.toLocaleLowerCase();
    if (!direction) {
      matches = [];
      const lower = content.toLocaleLowerCase();
      if (query) for (let index = lower.indexOf(query); index >= 0 && matches.length < 10000; index = lower.indexOf(query, index + Math.max(1, query.length))) matches.push(index);
      matchIndex = matches.length ? 0 : -1;
    } else if (matches.length) matchIndex = (matchIndex + direction + matches.length) % matches.length;
    byId('desk-find-count').textContent = query ? (matches.length ? (matchIndex + 1) + ' / ' + matches.length : '无匹配') : '';
    byId('desk-find-prev').disabled = byId('desk-find-next').disabled = !matches.length;
    if (matchIndex >= 0 && editor && reveal) {
      // Searching retains input focus while revealing the matching source line.
      const from = matches[matchIndex];
      editor.dispatch({ selection: { anchor: from, head: from + query.length }, effects: cm.EditorView.scrollIntoView(from, { y: 'center' }) });
    }
    if (reveal) scheduleRemember();
  }

  async function refreshDiff() {
    const token = ++diffGeneration;
    const note = byId('desk-diff-note');
    const compare = byId('desk-diff').checked && branch.value === 'draft' && !byId('desk-format').checked;
    if (!compare) {
      if (editor) editor.dispatch({ effects: diffCompartment.reconfigure([]) });
      note.textContent = formatError || (byId('desk-format').checked ? '只读格式化 · 引用使用源文件行号' : '只读浏览 · 由 Agent 修改');
      return;
    }
    if (!editor || !cm.unifiedMergeView || ask.disabled) {
      note.textContent = '源码加载后可对比';
      return;
    }
    note.textContent = '正在读取正式版本…';
    try {
      const originalRoot = '/api/projects/' + encodeURIComponent(project.id) + '/source';
      const official = await api(originalRoot, { signal });
      if (signal.aborted || token !== diffGeneration) return;
      const exists = official.files.some((file) => file.path === selected);
      const original = exists ? await api(originalRoot + '/' + selected.split('/').map(encodeURIComponent).join('/'), { signal }) : { content: '' };
      if (signal.aborted || token !== diffGeneration || loadedPath !== selected) return;
      editor.dispatch({ effects: diffCompartment.reconfigure(cm.unifiedMergeView({ original: original.content, mergeControls: false, highlightChanges: true, gutter: true, allowInlineDiffs: true })) });
      note.textContent = !exists ? '新增文件 · 正式版本中尚不存在' : original.content === content ? '与正式版本相同' : '绿色为新增 · 红色为删除';
    } catch (error) {
      if (signal.aborted || token !== diffGeneration) return;
      note.textContent = '无法对比：' + (error.message || '正式版本不可读');
      byId('desk-diff').checked = false;
    }
  }

  function showMessage(message, retry = false, isStarter = false) {
    diffGeneration++;
    documentView.hidden = true;
    empty.hidden = false;
    empty.querySelector('.desk-empty-message').textContent = message;
    byId('desk-source-retry').hidden = !retry;
    if (starterCanvas) starterCanvas.hidden = !isStarter;
    scope.classList.toggle('is-no-files', Boolean(isStarter));
    ask.disabled = true;
    ask.title = retry ? '文件读取失败，重新加载后可引用' : '选择并载入文件后可引用';
    if (copyBtn) copyBtn.disabled = true;
    byId('desk-find-toggle').disabled = true;
    byId('desk-goto-button').disabled = true;
  }

  function baseUrl() {
    return '/api/projects/' + encodeURIComponent(project.id) +
      (branch.value === 'draft' ? '/draft-source' : '/source');
  }

  function renderTree() {
    const focusPath = tree.contains(document.activeElement)
      ? document.activeElement.dataset.filePath
      : null;
    const folderStates = new Map(Object.entries(memory?.branches[branch.value]?.folders || {}));
    for (const folder of tree.querySelectorAll('.desk-tree-folder')) folderStates.set(folder.dataset.folderPath, folder.open);
    tree.replaceChildren(makeTree(files, selected, (name) =>
      `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${escapeAttribute(name)}"></use></svg>`,
    (path) => {
      rememberReading();
      selected = path;
      updateSelection();
      void readFile();
    }));
    for (const folder of tree.querySelectorAll('.desk-tree-folder'))
      if (folderStates.has(folder.dataset.folderPath)) folder.open = folderStates.get(folder.dataset.folderPath);
    picker.replaceChildren(...files.map((file) => new Option(file.path, file.path)));
    picker.disabled = !files.length;
    updateSelection();
    filterTree();
    if (focusPath) {
      const button = [...tree.querySelectorAll('.desk-tree-file')]
        .find((item) => item.dataset.filePath === focusPath && !item.hidden);
      button?.focus({ preventScroll: true });
    }
  }

  function updateSelection() {
    for (const button of tree.querySelectorAll('.desk-tree-file'))
      button.setAttribute('aria-current', String(button.dataset.filePath === selected));
    picker.value = selected;
    picker.title = selected || '选择文件';
    const path = scope.querySelector('.desk-path');
    path.textContent = selected || '选择文件';
    path.title = selected;
  }

  function filterTree() {
    const query = byId('desk-file-search').value.trim().toLocaleLowerCase();
    for (const button of tree.querySelectorAll('.desk-tree-file'))
      button.hidden = Boolean(query) && !button.dataset.filePath.toLocaleLowerCase().includes(query);
    for (const folder of [...tree.querySelectorAll('.desk-tree-folder')].reverse()) {
      folder.hidden = !folder.querySelector('.desk-tree-file:not([hidden]), .desk-tree-folder:not([hidden])');
      if (query && !folder.hidden) folder.open = true;
    }
    const matches = tree.querySelectorAll('.desk-tree-file:not([hidden])').length;
    scope.querySelector('.desk-file-count').textContent = query
      ? matches + ' / ' + files.length + ' 个文件'
      : files.length + ' 个文件';
    searchEmpty.hidden = !query || matches > 0 || !files.length;
  }

  async function readFile(quiet = false) {
    const token = ++generation;
    if (!selected) return;
    if (!quiet) showMessage('正在读取文件…');
    try {
      const result = await api(baseUrl() + '/' + selected.split('/').map(encodeURIComponent).join('/'), { signal });
      if (signal.aborted || token !== generation) return;
      originalContent = result.content;
      const saved = memory?.files[fileKey()];
      if (editorKey !== fileKey()) byId('desk-format').checked = !!saved?.formatted;
      byId('desk-format').disabled = !formatterParser(selected);
      if (byId('desk-format').disabled) byId('desk-format').checked = false;
      content = originalContent; formatChanges = []; formatError = '';
      if (byId('desk-format').checked) {
        try {
          formatModule ||= await import('/vendor/code-format.js');
          const formatted = await formatModule.formatWithCursor(originalContent,{parser:formatterParser(selected),cursorOffset:0});
          if (signal.aborted || token !== generation) return;
          content = formatted.formatted; formatChanges = formatModule.diffChars(originalContent,content);
        } catch(error) { byId('desk-format').checked = false; formatError = '无法格式化，继续显示原文：' + (error.message || '文件格式暂不支持').split('\n')[0]; }
      }
      code.textContent = content;
      const lines = result.content ? result.content.split('\n').length : 0;
      const language = languageFor(selected);
      scope.querySelector('.desk-code-meta').textContent =
        (language === 'plain' ? '文本' : language) + ' · ' + lines + ' 行';
      empty.hidden = true;
      if (starterCanvas) starterCanvas.hidden = true;
      scope.classList.remove('is-no-files');
      documentView.hidden = false;
      documentView.setAttribute('aria-label', selected + ' 源码');
      ask.disabled = false;
      ask.title = '在任务中引用 ' + selected;
      if (copyBtn) copyBtn.disabled = false;
      renderOpenTabs();
      byId('desk-find-toggle').disabled = false;
      byId('desk-goto-button').disabled = false;
      byId('desk-diff').disabled = branch.value !== 'draft' || byId('desk-format').checked;
      if (branch.value !== 'draft' || byId('desk-format').checked) byId('desk-diff').checked = false;
      await renderEditor(token);
      if (signal.aborted || token !== generation) return;
      findContent(0, false);
      void refreshDiff();
    } catch (error) {
      if (signal.aborted || token !== generation) return;
      showMessage(error.message || '文件读取失败。', true);
    }
  }

  async function loadFiles(preferred = selected, quiet = false) {
    const token = ++generation;
    if (!quiet) { files = []; renderTree(); showMessage('正在读取项目文件…'); }
    try {
      const data = await api(baseUrl(), { signal });
      if (signal.aborted || token !== generation) return;
      files = data.files.filter((file) => file.text);
      const preferredPath = branch.value === 'draft'
        ? project.codeDraft?.entry
        : project.preview;
      selected = files.some((file) => file.path === preferred) ? preferred :
        files.find((file) => file.path === preferredPath)?.path || files[0]?.path || '';
      renderTree();
      if (!files.length) {
        renderOpenTabs();
        showMessage(
          branch.value === 'draft'
            ? '当前草稿还没有可查看的源码。'
            : '项目还没有源码文件。',
          false,
          true,
        );
        return;
      }
      await readFile(quiet && editorKey === fileKey());
    } catch (error) {
      if (signal.aborted || token !== generation) return;
      showMessage(error.message || '项目文件读取失败。', true);
    }
  }

  function updateProject(nextProject) {
    if (project?.id !== nextProject.id) {
      rememberReading();
      memory = readSourceMemory(nextProject.id);
      signature = '';
    }
    project = nextProject;
    const nextSignature = [
      project.id,
      project.sourceRevision,
      project.codeDraft?.updatedAt,
      project.tasks?.filter((task) => task.versionId).at(-1)?.id,
    ].join(':');
    const previousBranch = signature ? branch.value : memory.branch;
    branch.replaceChildren(new Option('正式版本', 'source'));
    if (project.codeDraft) branch.add(new Option('未完成草稿', 'draft'));
    branch.value = project.codeDraft &&
      (previousBranch === 'draft' || (!signature && !project.preview))
      ? 'draft'
      : 'source';
    if (nextSignature === signature) return;
    const quiet = !!signature;
    if (quiet) rememberReading();
    else {
      const saved = memory.branches[branch.value];
      selected = saved?.selected || '';
      byId('desk-file-search').value = saved?.query || '';
    }
    signature = nextSignature;
    void loadFiles(selected, quiet);
  }

  branch.addEventListener('change', () => {
    // The select has already changed; save the still-visible document under its loaded scope.
    const nextBranch = branch.value;
    if (loadedBranch) { branch.value = loadedBranch; rememberReading(); branch.value = nextBranch; }
    const saved = memory?.branches[nextBranch];
    byId('desk-file-search').value = saved?.query || '';
    tree.replaceChildren();
    void loadFiles(saved?.selected || '');
  }, { signal });
  picker.addEventListener('change', () => {
    rememberReading();
    selected = picker.value;
    updateSelection();
    void readFile();
  }, { signal });
  byId('desk-wrap').addEventListener('change', (event) => {
    documentView.dataset.wrap = String(event.target.checked);
    if (editor) editor.dispatch({ effects: wrapCompartment.reconfigure(event.target.checked ? cm.EditorView.lineWrapping : []) });
    scheduleRemember();
  }, { signal });
  byId('desk-ask').addEventListener('click', () => {
    if (!selected || ask.disabled) return;
    const selection = editor?.state.selection.main;
    const from = formatChanges.length ? offsetThroughDiff(formatChanges,selection?.from || 0) : selection?.from || 0;
    const to = formatChanges.length ? offsetThroughDiff(formatChanges,selection?.to || 0) : selection?.to || 0;
    const reference = selection && !selection.empty ? {
      fromLine: originalContent.slice(0,from).split('\n').length,
      toLine: originalContent.slice(0,Math.max(from,to-1)).split('\n').length,
      text: originalContent.slice(from,Math.min(to,from+12000)),
    } : undefined;
    useFile(selected, reference);
  }, { signal });
  byId('desk-source-retry').addEventListener('click', () => void loadFiles(), { signal });
  byId('desk-file-search').addEventListener('input', () => { filterTree(); scheduleRemember(); }, { signal });
  tree.addEventListener('toggle', scheduleRemember, { signal, capture: true });
  byId('desk-clear-search').addEventListener('click', () => {
    byId('desk-file-search').value = '';
    filterTree();
    byId('desk-file-search').focus();
  }, { signal });
  const openFind = () => {
    byId('desk-find-bar').hidden = false;
    byId('desk-find-toggle').setAttribute('aria-expanded', 'true');
    byId('desk-find').focus();
    byId('desk-find').select();
    scheduleRemember();
  };
  const closeFind = () => {
    byId('desk-find-bar').hidden = true;
    byId('desk-find-toggle').setAttribute('aria-expanded', 'false');
    editor?.focus();
    scheduleRemember();
  };
  byId('desk-find-toggle').addEventListener('click', openFind, { signal });
  byId('desk-find-close').addEventListener('click', closeFind, { signal });
  byId('desk-find').addEventListener('input', () => findContent(), { signal });
  byId('desk-find').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); findContent(event.shiftKey ? -1 : 1); }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeFind(); }
  }, { signal });
  byId('desk-find-prev').addEventListener('click', () => findContent(-1), { signal });
  byId('desk-find-next').addEventListener('click', () => findContent(1), { signal });
  const goToLine = () => {
    if (!editor) return;
    const requested = Math.trunc(Number(byId('desk-goto').value));
    if (!requested) return;
    const sourceLines = originalContent.split('\n');
    const line = Math.max(1, Math.min(sourceLines.length, requested));
    byId('desk-goto').value = String(line);
    const offset = sourceLines.slice(0,line-1).reduce((total,value) => total + value.length + 1,0);
    selectRange(formatChanges.length ? offsetThroughDiff(formatChanges,offset,false) : offset);
  };
  byId('desk-goto-button').addEventListener('click', goToLine, { signal });
  byId('desk-goto').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); goToLine(); } }, { signal });
  byId('desk-diff').addEventListener('change', () => { scheduleRemember(); void refreshDiff(); }, { signal });
  byId('desk-format').addEventListener('change', async () => {
    if (formatting || !editor || ask.disabled) return;
    formatting = true; byId('desk-format').disabled = true;
    const previous = editor.state.selection.main;
    const anchor = formatChanges.length ? offsetThroughDiff(formatChanges,previous.anchor) : previous.anchor;
    const head = formatChanges.length ? offsetThroughDiff(formatChanges,previous.head) : previous.head;
    rememberReading();
    await readFile(true);
    if (editor && !signal.aborted) {
      const mappedAnchor = formatChanges.length ? offsetThroughDiff(formatChanges,anchor,false) : anchor;
      const mappedHead = formatChanges.length ? offsetThroughDiff(formatChanges,head,false) : head;
      editor.dispatch({selection:{anchor:Math.min(content.length,mappedAnchor),head:Math.min(content.length,mappedHead)}});
      byId('desk-format').disabled = !formatterParser(selected);
    }
    formatting = false;
  }, {signal});
  toggleTreeBtn?.addEventListener('click', () => {
    const collapsed = scope.classList.toggle('is-tree-collapsed');
    toggleTreeBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${collapsed ? 'panel-left-open' : 'panel-left-close'}"></use></svg>`;
  }, { signal });
  copyBtn?.addEventListener('click', () => {
    if (!content || copyBtn.disabled) return;
    navigator.clipboard?.writeText(content).then(() => {
      copyBtn.classList.add('is-copied');
      copyBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#check"></use></svg>`;
      const r = copyBtn.getBoundingClientRect();
      window.__moshuFx?.sparkle?.(r.left + r.width / 2, r.top + r.height / 2, 8);
      setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        copyBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#copy"></use></svg>`;
      }, 1500);
    }).catch(() => {});
  }, { signal });
  codeThemeBtn?.addEventListener('click', () => {
    const next = isCodeDark() ? 'light' : 'dark';
    try { localStorage.setItem('moshu:code-theme', next); } catch {}
    syncCodeTheme();
  }, { signal });
  window.addEventListener('moshu:theme-change', () => {
    try { localStorage.removeItem('moshu:code-theme'); } catch {}
    syncCodeTheme();
  }, { signal });
  openTabsEl?.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-open-tab]');
    if (!tab) return;
    const nextPath = tab.dataset.openTab;
    if (nextPath && nextPath !== selected) {
      rememberReading();
      selected = nextPath;
      updateSelection();
      void readFile();
    }
  }, { signal });
  starterCanvas?.addEventListener('click', (event) => {
    const card = event.target.closest('[data-desk-starter]');
    if (!card) return;
    const promptText = card.dataset.deskStarter || '';
    if (matchMedia('(max-width: 960px)').matches) {
      root.querySelector('[data-desk-view="agent"]')?.click();
    }
    const promptEl = document.querySelector('#prompt');
    if (promptEl && promptText) {
      promptEl.value = promptText;
      promptEl.dispatchEvent(new Event('input', { bubbles: true }));
      promptEl.focus();
      const compose = promptEl.closest('.composer');
      if (compose) {
        compose.classList.remove('is-received-ref');
        void compose.offsetWidth;
        compose.classList.add('is-received-ref');
      }
    }
  }, { signal });
  scope.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && !ask.disabled) { event.preventDefault(); event.stopPropagation(); openFind(); }
  }, { capture: true, signal });
  window.addEventListener('pagehide', rememberReading, { signal });
  signal.addEventListener('abort', () => { clearTimeout(persistTimer); rememberReading(); generation++; diffGeneration++; editor?.destroy(); editor = null; }, { once: true });

  return { updateProject, async reveal(path, line = 1, sourceScope) {
    rememberReading();
    if (memory?.files[fileKey(sourceScope === 'draft-source' ? 'draft' : 'source',path)]) memory.files[fileKey(sourceScope === 'draft-source' ? 'draft' : 'source',path)].formatted=false;
    byId('desk-format').checked=false;
    const next = sourceScope === 'draft-source' && project.codeDraft ? 'draft' : sourceScope === 'source' ? 'source' : branch.value;
    if (next !== branch.value) { branch.value = next; await loadFiles(path); }
    else { selected = path; updateSelection(); await readFile(); }
    await new Promise(requestAnimationFrame);
    if (editor && !signal.aborted && loadedPath === path) { const target = editor.state.doc.line(Math.min(editor.state.doc.lines, Math.max(1, Number(line) || 1))); selectRange(target.from); }
  } };
}
