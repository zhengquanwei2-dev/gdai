import './client-contract.js';
import { renderChatAction } from './chat-actions.js';
if(new URLSearchParams(location.search).has('qa'))void import('./quality-check.js');
import { saveHomeDraft, readHomeDraft, clearHomeDraft } from './home-draft.js';
import { renderNavigation, renderHomeWelcome, renderChatSurface, disposeFusionSurfaces, mountResourceLibrary, mountTaskCenter, openAssetPicker, mountCapabilities } from './fusion/fusion.js';
import {
  openDraft,
  saveDraft,
  flushDrafts,
  resolveDraft,
  showStatus,
} from './project-drafts.js';
import { showProjectSource } from './project-source.js';
import { codingDesk, isCodeTask, mountCodingDesk, refreshCodingDesk, revealCodingFile, showCodingDeskView } from './coding-desk.js';
import { recordControls } from './records.js';
import { showModelInspector } from './model-inspector.js';
import {
  renderMascot as robot,
  updateMascot,
  getMotion,
  setMotion,
} from './mascot.js';
import { selectWorkspaceTask, createActivityPresentation } from './mascot-activity.js';
import {
  characterStatus,
  persistentCharacterStage,
  updateCharacterStage,
  paintCharacter,
  rehearsalPanel,
  showRehearsal,
} from './character-stage.js';
import { createAppShell, reconcileRows } from './app-shell.js';
import { installAnchoredHints } from './anchored-hints.js';
import { createCommandPalette } from './command-palette.js';
import { openSelectPopover, openPopoverMenu, closePopoverMenu } from './popover-menu.js';
import {
  UNASSIGNED_GROUP_ID,
  UNASSIGNED_GROUP_LABEL,
  CATEGORY_COLORS,
  listCategoryGroups,
  getProjectCategoryId,
  getProjectCategory,
  createCategoryGroup,
  renameCategoryGroup,
  deleteCategoryGroup,
  assignProjectCategory,
  getSelectedCategoryFilter,
  setSelectedCategoryFilter,
  isGroupedLayout,
  setGroupedLayout,
  isGroupCollapsed,
  toggleGroupCollapsed,
  colorHex,
} from './project-categories.js';
import {
  getUserAvatarSrc,
  syncUserAvatars,
  openAvatarPickerDialog,
} from './user-avatar.js';
import { prefersReducedMotion, pulsePop } from './motion.js';
import { configureSpeechPlayer, readAloud, maybeAutoRead, playSpeechTask, invalidateSpeechAsset, getSpeechState, getPreferences, pauseSpeech } from './speech-player.js';
import { projectFeed } from './project-feed.js';
import { confirmDeleteAsset, openAssetImage, syncAssetViewers } from './asset-actions.js';
import {
  installResize,
  showVersions,
  loadPluginTools,
} from './workbench-controls.js';
import { marked } from './vendor/marked/marked.esm.js';
import DOMPurify from './vendor/dompurify/purify.es.mjs';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const text = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  );
const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${name}"></use></svg>`;
const button = (action, label, name, cls = 'button') =>
  `<button type="button" class="${cls}" data-action="${action}">${icon(name)}<span>${label}</span></button>`;
const iconButton = (action, label, name) =>
  `<button type="button" class="icon-button" data-action="${action}" title="${label}" aria-label="${label}">${icon(name)}</button>`;
const anchor = (url, label, ico) =>
  `<a class="button" href="${text(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${icon(ico)}${label}</a>`;
function safeUrl(value) {
  try {
    const url = new URL(value, location.href);
    return value && ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
const modeList = {
  auto: ['自动', 'sparkles'],
  chat: ['对话', 'message-circle'],
  code: ['网页编程', 'code-xml'],
  image: ['模型生图', 'image'],
  comfy: ['ComfyUI 工作流', 'workflow'],
};
const addOns = { skill: '', plugins: [], pluginTools: {} };
const app = {
  settings: {},
  projects: [],
  project: null,
  route: 'home',
  mode: 'auto',
  chatMode: 'auto',
  draft: '',
  reviewOnly: false,
  resumeDraft: false,
  attachments: [],
  busy: false,
  loading: false,
  timer: null,
  routeToken: 0,
  previewTab: 'preview',
  selectedAsset: '',
  settingsTab: 'chat',
  panelOpen: false,
  pendingRequest: null,
  bootstrapError: '',
  draftProject: null,
  homeDraftReady: false,
  pendingProjectRequest: null,
  view: 'chat',
  panelClosed: false,
  mascotActivity: null,
  modelSelection: {},
  providers: [],
  modelDefaults: {},
  assetQuery: '',
  assetFilter: 'all',
  selectedAssets: new Set(),
  chatFilter: '',
};
const screen = $('#screen');
const dialog = $('#dialog');
const crumb = $('#crumb');
const tools = $('#top-tools');
const basePath = (id) => `/api/projects/${encodeURIComponent(id)}`;
const projHash = (id, view = 'chat') =>
  `#/project/${encodeURIComponent(id)}${view === 'chat' ? '' : '/' + view}`;
const views = {
  chat: ['对话', 'message-circle'],
  image: ['图像', 'image'],
  workflow: ['工作流', 'workflow'],
  code: ['编程', 'code-xml'],
  speech: ['配音', 'audio-lines'],
};
const shell = createAppShell({ screen, characterMarkup: persistentCharacterStage(), composerMarkup: composer() });
const renderScreen = html => { disposeFusionSurfaces(screen); shell.render(html); };
const workspaceMemory = new Map();
let renderedWorkspaceKey = '', returnToWorkspace = '#/';
try { const saved = sessionStorage.getItem('moshu:return-workspace'); if (saved?.startsWith('#/project/')) returnToWorkspace = saved; } catch {}
function rememberWorkspace() {
  if (!renderedWorkspaceKey) return;
  try { if(app.project){localStorage.setItem('moshu:last-workspace:'+app.project.id,app.view); localStorage.setItem('moshu:last-project',app.project.id);} } catch {}
  const scroller = $('#chat-scroll');
  const value = {
    panelOpen: app.panelOpen, panelClosed: app.panelClosed,
    previewTab: app.previewTab, selectedAsset: app.selectedAsset,
    assetQuery: app.assetQuery, assetFilter: app.assetFilter,
    scrollTop: scroller?.scrollTop,
    atBottom: scroller ? scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 75 : true,
  };
  workspaceMemory.set(renderedWorkspaceKey, value);
  try { sessionStorage.setItem('moshu:workspace:'+renderedWorkspaceKey, JSON.stringify(value)); } catch {}
  renderedWorkspaceKey = '';
}
function rememberedWorkspace(key) {
  try { return workspaceMemory.get(key) || JSON.parse(sessionStorage.getItem('moshu:workspace:'+key) || 'null'); } catch { return null; }
}
configureSpeechPlayer({ api, icon, toast });
installAnchoredHints();

function getThemePref() {
  try { return localStorage.getItem('moshu:theme') || 'system'; } catch { return 'system'; }
}
function resolveTheme(pref = getThemePref()) {
  if (pref === 'dark' || pref === 'light') return pref;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(pref = getThemePref(), persist = false) {
  if (persist) { try { localStorage.setItem('moshu:theme', pref); } catch {} }
  const theme = resolveTheme(pref);
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#0d1016' : '#f7f8fa';
  const btn = document.querySelector('[data-action="toggle-theme"]');
  const use = btn?.querySelector('[data-theme-icon] use');
  if (use) use.setAttribute('href', `/vendor/lucide/icons.svg#${theme === 'dark' ? 'sun' : 'moon'}`);
  if (btn) {
    const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
  window.dispatchEvent(new CustomEvent('moshu:theme-change', { detail: { theme, pref } }));
  return theme;
}
window.__moshuTheme = { get: getThemePref, resolve: resolveTheme, set: (pref) => applyTheme(pref, true) };
applyTheme(getThemePref(), false);
window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
  if (getThemePref() === 'system') applyTheme('system', false);
});
try {
  if (localStorage.getItem('moshu:sidebar-collapsed') === 'true') {
    document.body.classList.add('sidebar-collapsed');
  }
} catch {}
function toggleThemeAnimated(triggerEl) {
  const next = resolveTheme() === 'dark' ? 'light' : 'dark';
  const iconEl = document.querySelector('[data-action="toggle-theme"] [data-theme-icon]');
  const spinIcon = () => {
    if (!iconEl || prefersReducedMotion()) return;
    iconEl.classList.remove('is-spinning');
    void iconEl.offsetWidth;
    iconEl.classList.add('is-spinning');
    iconEl.addEventListener('animationend', () => iconEl.classList.remove('is-spinning'), { once: true });
  };
  if (prefersReducedMotion()) {
    applyTheme(next, true);
    return;
  }
  const heavySurface = Boolean(document.querySelector('.coding-desk, .wf-editor'));
  if (!heavySurface && typeof document.startViewTransition === 'function') {
    const rect = triggerEl?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const transition = document.startViewTransition(() => {
      applyTheme(next, true);
    });
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 380,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
        spinIcon();
      })
      .catch(() => {});
    return;
  }
  document.documentElement.classList.add('theme-fading');
  applyTheme(next, true);
  spinIcon();
  setTimeout(() => document.documentElement.classList.remove('theme-fading'), 240);
}

const commandPalette = createCommandPalette({
  icon,
  escapeText: text,
  getItems(query = '') {
    const items = [];
    if (app.project) {
      const p = app.project;
      const viewEntries = [
        ['chat', '对话', 'message-circle'],
        ['image', '图像工作台', 'image'],
        ['workflow', '工作流画布', 'workflow'],
        ['code', '编程工作区', 'code-xml'],
        ['speech', '配音工作台', 'audio-lines'],
      ];
      for (const [key, label, ico] of viewEntries) {
        if (app.view !== key) {
          items.push({
            group: `当前项目 · ${p.title || '项目'}`,
            title: `切换到${label}`,
            sub: p.title || '',
            icon: ico,
            keywords: `project view ${key} ${label}`,
            run: () => setRoute(projHash(p.id, key)),
          });
        }
      }
      items.push({
        group: `当前项目 · ${p.title || '项目'}`,
        title: '切换「作品与文件」侧栏',
        icon: 'panel-right-open',
        keywords: 'panel files preview 作品 文件',
        run: () => {
          const btn = document.querySelector('#top-tools [data-action="panel"]');
          btn?.click();
        },
      });
      items.push({
        group: `当前项目 · ${p.title || '项目'}`,
        title: '查看或编辑项目要求',
        icon: 'notebook-pen',
        keywords: 'requirements prompt 项目要求',
        run: () => document.querySelector('[data-action="project-requirements"]')?.click(),
      });
    }
    items.push(
      {
        group: '导航与操作',
        title: '开始新创作',
        sub: '返回首页并新建想法',
        icon: 'plus',
        keywords: 'home new chat start 开始 新建',
        run: () => document.querySelector('[data-action="new"]')?.click(),
      },
      {
        group: '导航与操作',
        title: resolveTheme() === 'dark' ? '切换到浅色模式' : '切换到深色模式',
        sub: '即时切换全站外观主题',
        icon: resolveTheme() === 'dark' ? 'sun' : 'moon',
        keywords: 'theme dark light 主题 深色 浅色 夜间',
        run: () => toggleThemeAnimated(document.querySelector('[data-action="toggle-theme"]')),
      },
      {
        group: '导航与操作',
        title: document.body.classList.contains('sidebar-collapsed') ? '展开左侧导航栏' : '收起左侧导航栏',
        icon: document.body.classList.contains('sidebar-collapsed') ? 'panel-left-open' : 'panel-left-close',
        shortcut: 'MOD+B',
        keywords: 'sidebar collapse expand 侧栏 导航',
        run: () => toggleSidebar(),
      },
      {
        group: '导航与操作',
        title: '项目库',
        sub: '浏览全部项目、备份与回收站',
        icon: 'folder-closed',
        keywords: 'projects 项目库 备份',
        run: () => setRoute('#/projects'),
      },
      {
        group: '导航与操作',
        title: '资源库',
        sub: '跨项目浏览图片、音频、文档与工作流',
        icon: 'library',
        keywords: 'resources assets 资源 图片 音频',
        run: () => setRoute('#/resources'),
      },
      {
        group: '导航与操作',
        title: '技能与插件',
        sub: '管理能力指南、SKILL 与 MCP 插件',
        icon: 'blocks',
        keywords: 'skills plugins mcp extensions 技能 插件 能力',
        run: () => setRoute('#/extensions'),
      },
      {
        group: '导航与操作',
        title: '更换个人头像',
        sub: '选择雅瓷预设、文字印章或上传本地图片',
        icon: 'sparkles',
        keywords: 'avatar profile photo 头像 个人 更换',
        run: () =>
          openAvatarPickerDialog({
            openDialog,
            dialog,
            icon,
            toast,
            text,
            onSaved: () => {
              if ($('#messages')) updateProject(false);
            },
          }),
      },
      {
        group: '导航与操作',
        title: '工作台设置',
        sub: '模型服务商、默认模型、ComfyUI 与声音偏好',
        icon: 'settings',
        keywords: 'settings providers models comfyui 设置 模型',
        run: () => setRoute('#/settings'),
      },
    );
    const allActive = (app.projects || []).filter((p) => !p.archived);
    const activeProjects = query ? allActive : allActive.slice(0, 10);
    for (const p of activeProjects) {
      items.push({
        group: query ? '匹配的项目' : '最近项目',
        title: p.title || '未命名项目',
        sub: `${p.taskCount || 0} 次任务 · ${p.assetCount || 0} 份作品`,
        icon: p.thumbnail ? 'folder' : 'message-circle',
        keywords: `project ${p.title || ''} ${p.latestMessage || ''}`,
        run: () => setRoute(lastProjectHref(p)),
      });
    }
    return items;
  },
});
const cmdKbdHint = $('#cmd-kbd-hint');
if (cmdKbdHint) cmdKbdHint.textContent = `${commandPalette.modKey} K`;

function toggleSidebar(force) {
  const collapsed = document.body.classList.toggle('sidebar-collapsed', force);
  try { localStorage.setItem('moshu:sidebar-collapsed', String(collapsed)); } catch {}
}
let teardown = () => {};
let beforeLeave, settingsHash, leavePending;
let surfaceController;
const modeHints = {
  auto: '给小枢一个想法…',
  chat: '想聊些什么？',
  code: '描述要制作的网页，或告诉小枢想改哪里…',
  image: '描述想生成的图像，或添加参考图来编辑…',
  comfy: '描述画面，或添加一张参考图运行图生图工作流…',
};
const stateLabels = {
  queued: '排队中',
  running: '进行中',
  done: '已完成',
  failed: '未完成',
  uncertain: '待核实',
  stopped: '已停止',
  cancelled: '已停止',
};
let recentRequest = 0;
const loadedMessageLimits=new Map();
function messagePage(path) {
  const pid=path.split('/').at(-1), [hash,query]=location.hash.split('?');
  const scope=hash?.endsWith('/code')?'code':'chat';
  let cid=new URLSearchParams(query||'').get('chat');
  try {cid ||= localStorage.getItem('moshu:conversation:'+pid);}catch{}
  cid ||= pid;
  const key=path+':'+scope+':'+cid;
  return {key,query:new URLSearchParams({messageLimit:String(loadedMessageLimits.get(key)||200),conversationId:cid,messageScope:scope}).toString()};
}
function connectionStatus(online) {
  let banner=document.querySelector('#connection-status');
  if(online){banner?.remove();return;}
  if(banner)return;
  banner=document.createElement('div');banner.id='connection-status';banner.className='connection-status';banner.setAttribute('role','status');
  banner.innerHTML='本机服务暂时未连接。草稿已保留，恢复连接后会同步任务。<button type="button" class="text-btn" data-action="reconnect-local">重新连接</button>';
  document.querySelector('#main').prepend(banner);
}

async function api(path, { method = 'GET', body, headers = {}, signal, onProgress } = {}) {
  if (method === 'POST' && body instanceof Blob && /\/uploads$/.test(path)) {
    const { uploadAsset } = await import('./fusion/uploads.js');
    const id = crypto.randomUUID();
    const name = body instanceof File ? body.name : '附件';
    const status = value => window.dispatchEvent(new CustomEvent('moshu-upload', {detail:{id,name,...value}}));
    status({progress:0});
    try { const result = await uploadAsset(path, body, {headers,signal,onProgress:progress=>{status({progress});onProgress?.(progress);}}); status({done:true}); return result; }
    catch (error) { status({done:true}); throw error; }
  }
  if(method==='GET'&&/^\/api\/projects\/[a-f\d-]{36}$/.test(path))path+='?'+messagePage(path).query;
  const isJson = body !== undefined && !(body instanceof Blob);
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(isJson ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: isJson ? JSON.stringify(body) : body,
      signal,
      cache: 'no-store',
    });
  } catch (error) {
    if(signal?.aborted) throw error;
    connectionStatus(false);
    throw new Error(
      error.name === 'AbortError'
        ? '连接已超时，请稍后重试。'
        : '无法连接模枢服务，请检查本地服务后重试。',
    );
  }
  connectionStatus(true);
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Object.assign(
      new Error(
        (typeof data.error === 'string' ? data.error : data.error?.message) ||
          data.message ||
          `请求失败（${response.status}）`,
      ),
      { status: response.status },
    );
  return data;
}
async function bootstrap() {
  const seq = ++recentRequest;
  const data = await api('/api/bootstrap');
  if (seq !== recentRequest) return;
  app.settings = data.settings || {};
  app.projects = data.projects || [];
  await refreshModels();
  app.bootstrapError = '';
  renderNav();
}
function toast(message) {
  if (dialog.open) {
    let messageEl = $('#dialog-error');
    if (!messageEl) {
      messageEl = document.createElement('p');
      messageEl.id = 'dialog-error';
      messageEl.setAttribute('role', 'alert');
      $('#dialog-content').append(messageEl);
    }
    messageEl.textContent = message;
    return;
  }
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => el.classList.remove('show'), 4200);
}
function toggleMenu(open) {
  document.body.classList.toggle('sidebar-open', open);
  $('#sidebar-shade').hidden = !open;
}
function renderNav() {
  renderNavigation($('#workspace-nav'), app.route);
  const settingsBtn = $('#sidebar [data-action="settings"]');
  if (settingsBtn) {
    const onSettings = app.route === 'settings';
    settingsBtn.classList.toggle('active', onSettings);
    if (onSettings) settingsBtn.setAttribute('aria-current', 'page');
    else settingsBtn.removeAttribute('aria-current');
  }
  const activeProjects = app.projects.filter(p => !p.archived).slice(0, 6);
  const titleCounts = new Map();
  for (const p of activeProjects) {
    const t = p.title || '未命名项目';
    titleCounts.set(t, (titleCounts.get(t) || 0) + 1);
  }
  $('#recent-projects').innerHTML =
    activeProjects
      .map((p) => {
        const title = p.title || '未命名项目';
        const isDuplicate = (titleCounts.get(title) || 0) > 1;
        const sub = isDuplicate
          ? formatTime(p.updatedAt) + (p.assetCount ? ` · ${p.assetCount} 份作品` : '')
          : '';
        return `<div class="recent-record"><a class="recent-item ${app.project?.id === p.id ? 'current' : ''}" href="${projHash(p.id)}" title="${text(title)}">${icon(p.thumbnail ? 'folder' : 'message-circle')}<span class="recent-item-meta"><span class="recent-item-title">${p.pinned?'置顶 · ':''}${text(title)}</span>${sub ? `<small class="recent-item-sub">${text(sub)}</small>` : ''}</span></a>${records.more('project',p)}</div>`;
      })
      .join('') || '<p class="nav-empty">还没有项目</p>';
}
function header(name, ico, actions = '') {
  crumb.innerHTML = `${icon(ico)}<span class="crumb-space">工作空间</span><i>/</i><strong>${text(name)}</strong>`;
  tools.innerHTML =
    actions ||
    `<span class="date">${icon('calendar-days')}${new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date())}</span>`;
  document.title = `${name} · 模枢`;
}
let chatSlot;
function persistChat() {
  if (!chatSlot) {
    if(app.route==='home'&&app.homeDraftReady)void saveHomeDraft({text:app.draft,mode:app.mode,attachments:app.attachments.map(({file,asset,projectId,name,type,fileOnly,copyRequest})=>({file,asset,projectId,name,type,fileOnly,copyRequest})),modelSelection:app.modelSelection,pendingRequest:app.pendingRequest,draftProject:app.draftProject,pendingProjectRequest:app.pendingProjectRequest,addOns:structuredClone(addOns)}).catch(()=>toast('浏览器暂存空间不足，附件未保存；请提交或下载后再关闭页面。'));
    return;
  }
  saveDraft(chatSlot, {
    text: app.draft,
    mode: app.mode,
    chatMode: app.chatMode,
    skill: addOns.skill,
    plugins: [...addOns.plugins],
    pluginTools: addOns.pluginTools,
    reviewOnly: app.reviewOnly,
    resumeDraft: app.resumeDraft,
    fileOnlyAssetIds: app.attachments
      .filter((a) => a.asset && a.fileOnly)
      .map((a) => a.asset.id),
    assetIds: app.attachments.filter((a) => a.asset).map((a) => a.asset.id),
    pendingRequest: app.pendingRequest,
    modelSelection: app.modelSelection,
  });
}
function restoreChat(slot, p) {
  chatSlot = slot;
  if (!slot.data) return;
  const d = slot.data;
  app.draft = d.text || '';
  app.reviewOnly = !!d.reviewOnly;
  app.resumeDraft = !!d.resumeDraft;
  // Old drafts could contain the coding page's forced mode. Only an explicit
  // chat preference may carry coding mode back into the chat composer.
  app.chatMode = Object.hasOwn(modeList, d.chatMode) ? d.chatMode : d.mode !== 'code' && Object.hasOwn(modeList, d.mode) ? d.mode : 'auto';
  app.mode = app.view === 'code' ? 'code' : app.chatMode;
  addOns.skill = d.skill || '';
  addOns.pluginTools = d.pluginTools || {};
  addOns.plugins = Array.isArray(d.plugins) ? d.plugins : [];
  app.pendingRequest = d.pendingRequest || null;
  app.modelSelection = d.modelSelection || {};
  app.attachments = (d.assetIds || [])
    .map((id) => p.assets.find((a) => a.id === id))
    .filter(Boolean)
    .map((asset) => ({
      asset,
      projectId: p.id,
      name: asset.name,
      type: asset.mime,
      fileOnly: (d.fileOnlyAssetIds || []).includes(asset.id),
    }));
}
function uploadAttachment(item, projectId) {
  if (item.asset && item.projectId === projectId) return Promise.resolve(item.asset);
  if (item.asset) {
    item.copyRequest ||= crypto.randomUUID();
    return api('/api/resources/' + item.asset.id + '/copy', {method:'POST',body:{projectId,requestId:item.copyRequest}}).then(asset=>{item.asset=asset;item.projectId=projectId;return asset;});
  }
  if (!item.upload) {
    item.controller=new AbortController();item.error='';item.progress=0;
    item.upload = api(basePath(projectId) + '/uploads', {
      method: 'POST',
      body: item.file,
      signal: item.controller.signal,
      onProgress: value=>{item.progress=value;if(app.attachments.includes(item))syncComposer();},
      headers: {
        'Content-Type': item.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(item.name),
      },
    })
      .then((asset) => {
        item.asset = asset;
        item.projectId = projectId;
        return asset;
      })
      .catch(error=>{item.error=error.name==='AbortError'?'已取消上传':error.message;throw error;})
      .finally(() => {
        delete item.upload;
        delete item.controller;
        if(app.attachments.includes(item))syncComposer();
      });
  }
  return item.upload;
}
function releaseAttachments(items=app.attachments) {
  for(const item of items)if(item.previewUrl){URL.revokeObjectURL(item.previewUrl);delete item.previewUrl;}
}
function attachmentPreview(item) {
  if(!item.type?.startsWith('image/'))return icon('file');
  if(item.file&&!item.previewUrl)item.previewUrl=URL.createObjectURL(item.file);
  const url=item.previewUrl||item.asset?.url;
  return url?'<img class="attachment-preview" src="'+text(url)+'" alt="'+text(item.name)+'">':icon('file-image');
}
function addFiles(files) {
  const attachments = app.attachments,
    slot = chatSlot,
    p = app.project;
  for (const file of files) {
    if(file.size>32*1024*1024){toast(file.name+' 超过 32 MB，请缩小后再上传。');continue;}
    if(attachments.length>=12){toast('一次最多添加 12 份附件。');break;}
    const item = { file, name: file.name, type: file.type };
    attachments.push(item);
    if (slot && p)
      uploadAttachment(item, p.id)
        .then((asset) => {
          if (!attachments.includes(item)) return;
          if (slot === chatSlot) {
            if (!app.project.assets.some((a) => a.id === asset.id))
              app.project.assets.push(asset);
            persistChat();
            syncComposer();
          } else {
            saveDraft(slot, {
              ...slot.data,
              assetIds: [
                ...new Set([...(slot.data?.assetIds || []), asset.id]),
              ],
            });
          }
        })
        .catch((e) => toast('附件尚未上传，可在发送时重试。' + e.message));
  }
  syncComposer();
  persistChat();
}
function resetDraft() {
  releaseAttachments();
  app.homeDraftReady=false;
  chatSlot = null;
  app.reviewOnly = false;
  app.resumeDraft = false;
  app.draft = '';
  app.mode = 'auto';
  app.chatMode = 'auto';
  app.attachments = [];
  app.pendingRequest = null;
  app.modelSelection = {};
  app.draftProject = null;
  app.pendingProjectRequest = null;
  addOns.skill = '';
  addOns.plugins = [];
  addOns.pluginTools = {};
}
function setRoute(hash) {
  if (location.hash === hash || (!location.hash && hash === '#/')) route();
  else if (history.state?.moshuPanel === location.hash) location.replace(hash);
  else location.hash = hash;
}
async function route() {
  closePopoverMenu();
  const renderStarted=performance.now();
  if(new URLSearchParams(location.search).has('qa')){delete screen.dataset.readyRoute;delete screen.dataset.renderMs;}
  if(app.route==='home')persistChat();
  if (beforeLeave) {
    const target = location.hash;
    if (leavePending) { history.replaceState(null, '', settingsHash); return; }
    leavePending = beforeLeave();
    const canLeave = await leavePending;
    leavePending = null;
    if (!canLeave) { history.replaceState(null, '', settingsHash); return; }
    beforeLeave = null;
    history.replaceState(null, '', target);
  }
  rememberWorkspace();
  if (app.route === 'project' && app.project) {
    returnToWorkspace = projHash(app.project.id, app.view);
    try { sessionStorage.setItem('moshu:return-workspace', returnToWorkspace); } catch {}
  }
  if (panelHash && panelHash !== location.hash) {
    panelHash = '';
    setPanelModal(false);
    app.panelOpen = false;
  }
  clearTimeout(app.timer);
  app.timer = null;
  teardown();
  flushDrafts();
  teardown = () => {};
  surfaceController?.abort();
  surfaceController = new AbortController();
  const signal = surfaceController.signal;
  const seq = ++app.routeToken;
  app.mascotActivity = null;
  toggleMenu(false);
  if (dialog.open) dialog.close();
  const [path, search] = location.hash.replace(/^#\/?/, '').split('?');
  const query = new URLSearchParams(search);
  const segments = path.split('/');
  const type = segments[0] || 'home';
  let id = '';
  try {
    id = decodeURIComponent(segments[1] || '');
  } catch {}
  if (type === 'studio' || type === 'create') {
    const view =
      type === 'studio' ? 'image' : Object.hasOwn(views, id) ? id : 'chat';
    let project = type === 'studio' && id ? { id } : app.draftProject;
    try {
      if (!project)
        project = await api('/api/projects', {
          method: 'POST',
          body: {
            title: {
              image: '图像创作',
              workflow: '工作流创作',
              code: '编程作品',
              chat: '新项目',
              speech: '配音创作',
            }[view],
          },
        });
      if (seq !== app.routeToken) return;
      app.draftProject = project;
      history.replaceState(
        null,
        '',
        projHash(project.id, view) + (search ? '?' + search : ''),
      );
      await route();
      await bootstrap();
    } catch (error) {
      if (!signal.aborted) errorView(error.message);
    }
    return;
  }
  if (type !== 'project' || app.project?.id !== id) feed.connect(null);
  const retainDraft =
    type === 'project' &&
    id &&
    (app.project?.id === id || app.draftProject?.id === id);
  if (!retainDraft) resetDraft();
  const sameProject = type === 'project' && app.project?.id === id;
  if (!sameProject) {
    app.project = null;
    app.selectedAsset = '';
    app.selectedAssets.clear();app.assetQuery='';app.assetFilter='all';app.chatFilter='';
    app.panelOpen = false;
    app.panelClosed = true;
    app.previewTab = 'preview';
    app.sourceDraft = undefined;
    app.modelTaskId = '';
    app.selectedVersion = null;
  }
  app.route = type;
  document.body.dataset.route = type;
  app.view =
    type === 'project' && Object.hasOwn(views, segments[2])
      ? segments[2]
      : 'chat';
  renderNav();
  if (type === 'project' && id) {
    const preloaded = app.preloadedProject?.id === id ? app.preloadedProject : null;
    app.preloadedProject = null;
    if (!sameProject && !preloaded) {
      header('项目', 'folder');
      renderScreen('<div class="loading">正在打开项目…</div>');
    }
    try {
      const p = preloaded || await api(basePath(id),{signal});
      if (seq !== app.routeToken) return;
      const conversation = records.current(p);
      const draftPath = basePath(id) + (conversation === id ? '/drafts/chat' : '/conversations/' + conversation + '/draft');
      if (!sameProject || chatSlot?.path !== draftPath) {
        if (sameProject && chatSlot && chatSlot.path !== draftPath) resetDraft();
        const slot = await openDraft(draftPath, api);
        if (seq !== app.routeToken) return;
        restoreChat(slot, p);
      }
      app.mode = app.view === 'code' ? 'code' : app.chatMode;
      app.project = p;
      feed.connect(p.id);
      await projectView(query, signal);
      if (signal.aborted) return;
      schedulePoll();
    } catch (e) {
      if (seq === app.routeToken) errorView(e.message);
    }
  } else if (type === 'resources') {
    header('资源库', 'library');
    renderScreen('<div id="resource-library"></div>');
    teardown = mountResourceLibrary($('#resource-library'), { api, signal, projects: app.projects, notify: toast });
  } else if (type === 'projects') projectLibrary();
  else if (type === 'extensions') extensionsView();
  else if (type === 'settings') {
    header('工作台设置', 'settings');
    renderScreen('<section id="settings-workspace"></section>');
    const { mountSettings } = await import('./provider-settings.js');
    if (signal.aborted) return;
    const mounted = await mountSettings($('#settings-workspace'), {api, icon, toast, signal, returnHref: returnToWorkspace, onSettingsChanged: bootstrap});
    teardown = () => mounted?.destroy?.();
    beforeLeave = mounted?.beforeLeave; settingsHash = location.hash;
  }
  else {
    app.route = 'home';
    const saved=await readHomeDraft().catch(()=>null);
    if(signal.aborted||seq!==app.routeToken)return;
    if(saved){app.draft=saved.text||'';app.mode=Object.hasOwn(modeList,saved.mode)?saved.mode:'auto';app.attachments=saved.attachments||[];app.modelSelection=saved.modelSelection||{};app.pendingRequest=saved.pendingRequest||null;app.draftProject=saved.draftProject||null;app.pendingProjectRequest=saved.pendingProjectRequest||null;Object.assign(addOns,saved.addOns||{});}
    app.chatMode=app.mode;
    app.homeDraftReady=true;
    home();
  }
  renderNav();
  if(new URLSearchParams(location.search).has('qa')){screen.dataset.readyRoute=location.hash||'#/';screen.dataset.renderMs=String(Math.round((performance.now()-renderStarted)*100)/100);requestAnimationFrame(()=>{if(seq===app.routeToken)screen.dataset.paintMs=String(Math.round((performance.now()-renderStarted)*100)/100);});}
}
function errorView(message) {
  renderScreen(`<section class="utility empty-page">${icon('circle-alert')}<h1>暂时无法打开</h1><p>${text(message)}</p>${button('reload', '重新连接', 'refresh-cw')}</section>`);
}
function currentTask() {
  return selectWorkspaceTask(app.project, app.view, records.current(app.project));
}
const presentCharacter = createActivityPresentation();
let characterSettleTimer, characterPlayback = { state: 'stopped' };
function updateCharacter(typing = false) {
  const task = currentTask();
  clearTimeout(characterSettleTimer);
  const scope = [app.project?.id || 'home', app.view, app.view === 'chat' ? records.current(app.project) : ''].join(':');
  const { description: activityDescription, settleAfter } = presentCharacter({
    scope, task, typing, activity: app.mascotActivity,
    playback: characterPlayback.projectId === app.project?.id ? characterPlayback : null,
  });
  if (settleAfter > 0) characterSettleTimer = setTimeout(() => updateCharacter(), settleAfter + 20);
  const description =
    app.busy && ['chat','code'].includes(app.view) && !['running', 'queued'].includes(task?.state)
      ? {
          scene: 'thinking',
          state: 'waiting',
          label: '正在安排任务',
          detail: '收好这轮需求，正在准备开工。',
        }
      : activityDescription;
  paintCharacter(
    document,
    description,
    task,
    app.project?.id,
  );
  const mobileCompact = Boolean(shell.character.parentElement?.hasAttribute('data-mobile-character-slot'));
  updateCharacterStage(shell.character, {mode: app.route === 'home' && !app.busy && !app.departing ? 'home' : (mobileCompact || ['workflow','image','speech'].includes(app.view)) ? 'compact' : 'work', description, task, projectId: app.project?.id});
  const stop = $('#header-stop');
  if (stop) {
    stop.hidden = !task || task.characterSpeechTask || !['running', 'queued'].includes(task.state);
    stop.disabled = !!task?.stopping;
    stop.dataset.id = task?.id || '';
  }
}
window.addEventListener('moshu-speech', event => {
  const next = event.detail || { state: 'stopped' };
  const changed = next.state !== characterPlayback.state || next.projectId !== characterPlayback.projectId || next.taskId !== characterPlayback.taskId;
  characterPlayback = next;
  if (changed) {
    updateCharacter();
    if (app.view === 'chat' && app.project) updateProject();
  }
  if (app.view === 'chat' && next.taskId && Number.isFinite(next.duration) && next.duration > 0) {
    const card = document.querySelector(`.ca-speech[data-speech-id="${CSS.escape(next.taskId)}"]`);
    if (card) {
      const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      const timeEl = card.querySelector('[data-ca-voice-time]');
      if (timeEl) timeEl.textContent = `${fmt(next.currentTime || 0)} / ${fmt(next.duration)}`;
      const bars = card.querySelectorAll('[data-ca-wave] i');
      const ratio = Math.max(0, Math.min(1, (next.currentTime || 0) / next.duration));
      bars.forEach((bar, i) => bar.classList.toggle('is-played', ratio > 0 && i / bars.length <= ratio));
    }
  }
});
function constellation() {
  return `<div class="mascot-scene"><div class="scene-glow"></div><i class="orbit orbit-a"></i><i class="orbit orbit-b"></i><i class="planet p1"></i><i class="planet p2"></i><i class="twinkle t1"></i><i class="twinkle t2"></i><i class="twinkle t3"></i><div class="face-shadow"></div><div class="mascot">${robot(126)}</div></div>`;
}
function cardArt(kind) {
  if (kind === 'code') {
    return `<div aria-hidden="true" class="bento-preview code"><span class="bento-tag">WEB STUDIO</span><div class="bento-code-lines"><span></span><span></span><span></span></div></div>`;
  }
  if (kind === 'model') {
    return `<div aria-hidden="true" class="bento-preview model"><img src="/bento-image-atelier.jpg" alt="" loading="eager"><span class="bento-tag">IMAGE ATELIER</span></div>`;
  }
  if (kind === 'comfy') {
    return `<div aria-hidden="true" class="bento-preview comfy"><span class="bento-tag">NODE CANVAS</span><div class="bento-nodes"><span class="bento-node"></span><span class="bento-wire"></span><span class="bento-node is-gold"></span><span class="bento-wire"></span><span class="bento-node"></span></div></div>`;
  }
  if (kind === 'speech') {
    return `<div aria-hidden="true" class="bento-preview speech"><span class="bento-tag">VOICE STAGE</span><div class="bento-waves"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;
  }
  return `<span aria-hidden="true" class="launch-icon-box">${icon('sparkles')}</span>`;
}
function launchCard(kind, title, desc) {
  return `<button data-action="${kind === 'code' ? 'code' : 'open-' + kind}" class="launch-card ${kind}">${cardArt(kind)}<div class="launch-card-foot"><div><strong>${title}</strong><small>${desc}</small></div><span class="card-arrow">${icon('arrow-up-right')}</span></div></button>`;
}
function home() {
  header('创作工作台', 'layout-dashboard');
  renderScreen(`<section class="home"><div class="welcome"><span class="character-status"><i></i>你的创作伙伴 · 小枢</span><h1><span>交给小枢，</span><wbr><span>一起把想法做好。</span></h1><p>从一个想法开始，到一份可以交付的作品。</p></div><div class="home-depart-thread" data-depart-thread hidden></div><div class="home-composer" data-composer-slot></div><div class="home-inspirations" aria-label="灵感示例"><div class="home-insp-head"><span class="home-insp-label">灵感试玩</span><span class="home-insp-hint">点选即可填入想法</span></div><div class="home-insp-grid"><button type="button" class="home-insp-chip" data-action="use-inspiration" data-mode="image" data-prompt="东方雅瓷质感的产品静物摄影，温润玉白陶瓷器皿置于青石台面，柔和侧光，极简高级构图"><span class="home-insp-ico is-image">${icon('sparkles')}</span><span class="home-insp-text"><strong>东方雅瓷海报</strong><small>静物视觉 · 图像</small></span></button><button type="button" class="home-insp-chip" data-action="use-inspiration" data-mode="code" data-prompt="帮我做一个极简高级感的网页番茄钟，支持深浅色切换、专注计时与柔和提示音"><span class="home-insp-ico is-code">${icon('code-xml')}</span><span class="home-insp-text"><strong>极简番茄钟网页</strong><small>交互页面 · 编程</small></span></button><button type="button" class="home-insp-chip" data-action="use-inspiration" data-mode="chat" data-prompt="帮我写一段 120 字左右、温柔克制且有画面感的品牌开场白旁白文案"><span class="home-insp-ico is-voice">${icon('audio-lines')}</span><span class="home-insp-text"><strong>电影感旁白文案</strong><small>品牌文案 · 对话</small></span></button></div></div><div class="home-send-status" data-send-status role="status" hidden>${icon('loader-circle')}正在准备回复…</div>${continueWork()}<section class="quick"><div class="section-header"><h2>选择创作工坊，或直接告诉我</h2></div><div class="launch-grid">${launchCard('code', '编程', '把想法做成可用的网页')}${launchCard('model', '图像', '生成图片与修改参考图')}${launchCard('comfy', '工作流', '在画布中编排创作过程')}${launchCard('speech', "配音", "让文案拥有自己的声音")}</div></section>${app.bootstrapError ? `<p class="offline">${text(app.bootstrapError)} ${button('reload', '重试', 'refresh-cw', 'text-btn')}</p>` : ''}</section>`);
  renderHomeWelcome($('.welcome'));
  syncComposer();
  updateCharacter();
}
function composer() {
  const selectOptions = Object.entries(modeList)
    .map(
      ([v, [label]]) =>
        `<option value="${v}" ${app.mode === v ? 'selected' : ''}>${label}</option>`,
    )
    .join('');
  return `<form class="composer" id="composer"><div class="attachments" id="attachments"></div><textarea id="prompt" aria-label="消息" aria-describedby="composer-key-hint" placeholder="给小枢一个想法…" rows="2" maxlength="32000"></textarea><div class="composer-tools"><div class="composer-left"><div class="composer-primary-tools"><label class="icon-button attach-btn" title="添加文件" aria-label="添加文件">${icon('paperclip')}<input type="file" id="uploads" multiple></label><button type="button" class="icon-button" data-action="pick-resource" title="从资源库选取" aria-label="从资源库选取">${icon('library')}</button><span class="rule"></span><div class="mode-selector"><button type="button" class="mode-trigger" data-action="open-mode-menu" aria-haspopup="menu" aria-expanded="false" title="切换任务模式">${icon(modeList[app.mode][1])}<span id="mode-text">${modeList[app.mode][0]}</span>${icon('chevron-down')}</button><select id="mode" class="sr-only-select" aria-label="选择任务模式" tabindex="-1">${selectOptions}</select></div><button type="button" class="icon-button composer-addons-btn" title="选择技能与插件" aria-label="选择技能与插件" data-action="tools">${icon('sliders-horizontal')}<span class="composer-addons-badge" id="addons-badge" hidden></span></button></div><div class="composer-model"><button type="button" class="model-trigger" data-action="open-model-menu" aria-haspopup="menu" aria-expanded="false" title="切换本次任务模型">${icon('cpu')}<span id="task-model-text">使用默认模型</span>${icon('chevron-down')}</button><select id="task-model" class="sr-only-select" aria-label="本次任务模型" tabindex="-1"><option value="">使用默认模型</option></select><button type="button" class="text-btn" data-action="project-model-default" title="将本次选择保存为这个项目的默认模型">设为默认</button></div></div><div class="composer-right"><small class="enter-hint" id="composer-key-hint">Enter 发送 · Shift+Enter 换行</small><button type="submit" class="send" aria-label="发送消息" title="发送消息">${icon('arrow-up')}</button></div></div></form>`;
}
function modelRole() { return app.mode === 'code' ? 'coding' : app.mode === 'image' ? 'image' : 'chat'; }
async function refreshModels() {
  try {
    const [catalog, defaults] = await Promise.all([api('/api/providers'), api('/api/model-defaults')]);
    app.providers = Array.isArray(catalog) ? catalog : catalog.providers || [];
    app.modelDefaults = defaults.defaults || defaults;
    syncModelSelector();
  } catch { /* Existing settings remain usable while an older local service restarts. */ }
}
function syncModelSelector() {
  const select = $('#task-model'); if (!select) return;
  const role = modelRole(), chosen = app.modelSelection[role];
  const fallback = app.project?.modelSelection?.[role] || app.modelDefaults[role];
  const options = ['<option value="">' + text(fallback?.modelId ? '默认 · ' + fallback.modelId : '使用默认模型') + '</option>'];
  for (const provider of app.providers.filter(p => p.enabled !== false)) {
    if (provider.adapter === 'fish' || provider.adapter === 'fish-audio') continue;
    const rows = (provider.models || []).filter(m => typeof m === 'string' || !m.capabilities?.length || m.capabilities.includes(role));
    if(!rows.length)continue;
    options.push('<optgroup label="'+text(provider.name)+'">'+rows.map(m=>{
      const modelId=typeof m==='string'?m:m.id||m.modelId;
      return '<option value="'+text(JSON.stringify({providerId:provider.id,modelId}))+'">'+text(modelId)+'</option>';
    }).join('')+'</optgroup>');
  }
  const html=options.join('');if(select.dataset.rendered!==html){select.innerHTML=html;select.dataset.rendered=html;}
  select.value=chosen?JSON.stringify(chosen):'';
  select.disabled=app.busy;
  const triggerBtn = $('[data-action="open-model-menu"]');
  if (triggerBtn) triggerBtn.disabled = app.busy;
  const labelSpan = $('#task-model-text');
  if (labelSpan) {
    const selectedOpt = select.options[select.selectedIndex];
    labelSpan.textContent = selectedOpt?.textContent?.trim() || '使用默认模型';
  }
  $('[data-action="project-model-default"]').hidden=!app.project;
}
let observedComposer, composerObserver, composerWidth = 0;
function sizeComposer() {
  const el = $('#prompt');
  if (!el) return;
  const style = getComputedStyle(el),
    minimum = parseFloat(style.minHeight) || 58,
    maximum = parseFloat(style.maxHeight) || 280;
  el.style.height = 'auto';
  const content = el.scrollHeight;
  el.style.height = Math.max(minimum, Math.min(maximum, content)) + 'px';
  el.style.overflowY = content > maximum ? 'auto' : 'hidden';
}
function syncComposer() {
  const el = $('#prompt');
  if (!el) return;
  if ($('#desk-intent')) $('#desk-intent').value = app.reviewOnly ? 'review' : 'build';
  if (el.value !== app.draft) el.value = app.draft;
  if (observedComposer !== el) {
    composerObserver?.disconnect();
    observedComposer = el;
    composerWidth = 0;
    composerObserver = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width;
      if (width > 0 && width !== composerWidth) {
        composerWidth = width;
        sizeComposer();
      } else if (!width) composerWidth = 0;
    });
    composerObserver.observe(el);
  }
  sizeComposer();
  el.disabled = app.busy;
  el.placeholder = modeHints[app.mode];
  $('.send').disabled =
    app.busy || (!app.draft.trim() && !app.attachments.length);
  $('.composer').classList.toggle('is-busy', app.busy);
  $('#uploads').disabled = app.busy;
  for (const control of document.querySelectorAll('#mode, #desk-intent, [data-action="tools"], [data-action="open-mode-menu"], [data-action="open-model-menu"]')) control.disabled = app.busy;
  document.querySelector('#mode').value = app.mode;
  $('#mode-text').textContent = modeList[app.mode][0];
  $('.mode-selector .icon use')?.setAttribute('href', `/vendor/lucide/icons.svg#${modeList[app.mode][1]}`);
  $('#attachments').innerHTML = app.attachments
    .map(
      (f, i) =>
        `<span class="attachment">${attachmentPreview(f)}<span class="attachment-info">${text(f.name)}<small>${f.upload?'上传中 '+(f.progress||0)+'%':f.error?text(f.error):f.asset?'已就绪':'已暂存，发送时上传'}</small></span>${f.error?'<button type="button" data-action="retry-file" data-index="'+i+'">重试</button>':''}${app.mode === 'code' && f.type?.startsWith('image/') ? '<select data-image-use="' + i + '" aria-label="图片用途 ' + text(f.name) + '"><option value="reference" ' + (!f.fileOnly ? 'selected' : '') + '>看图并使用</option><option value="file" ' + (f.fileOnly ? 'selected' : '') + '>仅作为文件</option></select>' : ''}<button type="button" data-action="remove-file" data-index="${i}" aria-label="移除 ${text(f.name)}">${icon('x')}</button></span>`,
    )
    .join('');
  for (const control of $('#attachments').querySelectorAll('button, select')) control.disabled = app.busy;
  const tool = $('[data-action="tools"]');
  const addonCount = (addOns.skill ? 1 : 0) + addOns.plugins.length;
  if (tool) {
    tool.classList.toggle('selected', addonCount > 0);
    const badge = $('#addons-badge');
    if (badge) {
      badge.hidden = !addonCount;
      badge.textContent = String(addonCount);
    }
  }
  syncModelSelector();
}
let dialogTrigger;
function openDialog(title, body, kind = '') {
  closePopoverMenu();
  if (!dialog.open) dialogTrigger = document.activeElement;
  dialog.className = kind;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  $('#dialog-content').innerHTML =
    `<div class="dialog-head"><h2 id="dialog-title" tabindex="-1">${text(title)}</h2>${iconButton('close-dialog', '关闭', 'x')}</div>${body}`;
  if (!dialog.open) dialog.showModal();
  const first = [...dialog.querySelectorAll('input:not([type="hidden"]), textarea, select')]
    .find(el => !el.disabled && el.getClientRects().length);
  (first || $('#dialog-title')).focus({ preventScroll: true });
}
function lastProjectHref(p) { try { const view=localStorage.getItem('moshu:last-workspace:'+p.id); return projHash(p.id,Object.hasOwn(views,view)?view:'chat'); } catch {return projHash(p.id);} }
function continueWork() {
  let id;
  try { id = localStorage.getItem('moshu:last-project'); } catch {}
  const p = app.projects.find(item => item.id === id && !item.archived);
  return p
    ? `<a class="continue-work" href="${lastProjectHref(p)}"><span class="continue-work-ico">${icon('corner-down-right')}</span><span class="continue-work-body"><small>继续上次工作</small><strong>${text(p.title)}</strong></span><span class="continue-work-go">进入${icon('arrow-right')}</span></a>`
    : '';
}
function getProjectViewMode() {
  try { return localStorage.getItem('moshu:project-view') === 'list' ? 'list' : 'gallery'; } catch { return 'gallery'; }
}
function setProjectViewMode(mode) {
  try { localStorage.setItem('moshu:project-view', mode); } catch {}
  const list = $('#project-list');
  if (list) list.classList.toggle('is-gallery', mode === 'gallery');
  for (const btn of document.querySelectorAll('[data-project-view]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.projectView === mode));
  }
}
function projectLibrary() {
  header('项目库', 'folder-closed');
  const viewMode = getProjectViewMode();
  const grouped = isGroupedLayout();
  renderScreen(`<section class="utility project-library-page"><div class="page-heading"><div><span class="fusion-eyebrow">ATELIER ARCHIVE</span><h1>项目库</h1><p>在同一项目中继续对话、查看作品、代码版本与全部文件。</p></div><div class="assets-toolbar">${button('recovery-library','备份与回收站','archive')}${button('storage-usage','空间占用','hard-drive')}${button('create-project', '新建项目', 'plus', 'button primary')}</div></div><div class="project-library-bar"><label class="search">${icon('search')}<input id="search-projects" type="search" placeholder="搜索项目名称、内容或分类" aria-label="搜索项目"></label><div class="project-library-controls"><div id="record-project-filters">${records.projectFilters()}</div><button type="button" class="project-group-mode-btn" data-action="toggle-project-grouping" aria-pressed="${grouped}" title="按自定义分类分组展示">${icon('layers')}<span>分组</span></button><div class="project-view-switch" role="group" aria-label="视图切换"><button type="button" data-action="project-view-mode" data-project-view="gallery" aria-pressed="${viewMode === 'gallery'}">${icon('layout-grid')}网格</button><button type="button" data-action="project-view-mode" data-project-view="list" aria-pressed="${viewMode === 'list'}">${icon('list')}列表</button></div></div></div><div id="project-category-bar" class="project-category-bar" aria-label="项目分类筛选"></div><div id="project-list" class="${viewMode === 'gallery' ? 'is-gallery' : ''}"></div></section>`);
  filterProjects('');
}
function inferProjectBadge(p) {
  let lastView = '';
  try { lastView = localStorage.getItem('moshu:last-workspace:' + p.id) || ''; } catch {}
  const title = (p.title || '').toLowerCase();
  if (lastView === 'image' || title.includes('图像') || title.includes('海报') || p.thumbnail) return ['图像', 'image'];
  if (lastView === 'workflow' || title.includes('工作流')) return ['工作流', 'workflow'];
  if (lastView === 'code' || title.includes('网页') || title.includes('编程')) return ['编程', 'code-xml'];
  if (lastView === 'speech' || title.includes('配音') || title.includes('语音')) return ['配音', 'audio-lines'];
  return ['对话', 'message-circle'];
}
function renderProjectCategoryBar(visibleProjects) {
  const bar = $('#project-category-bar');
  if (!bar) return;
  const groups = listCategoryGroups();
  const active = getSelectedCategoryFilter();
  const counts = new Map();
  let unassigned = 0;
  for (const p of visibleProjects) {
    const gid = getProjectCategoryId(p.id);
    if (gid === UNASSIGNED_GROUP_ID) unassigned++;
    else counts.set(gid, (counts.get(gid) || 0) + 1);
  }
  const chips = [
    `<button type="button" class="cat-chip" data-action="select-project-category" data-group-id="all" aria-pressed="${active === 'all'}"><span>全部</span><em>${visibleProjects.length}</em></button>`,
    ...groups.map(
      (g) =>
        `<button type="button" class="cat-chip" data-action="select-project-category" data-group-id="${text(g.id)}" aria-pressed="${active === g.id}"><span class="cat-dot" style="--cat-color:${colorHex(g.color)}"></span><span>${text(g.name)}</span><em>${counts.get(g.id) || 0}</em></button>`,
    ),
    `<button type="button" class="cat-chip is-unassigned" data-action="select-project-category" data-group-id="${UNASSIGNED_GROUP_ID}" aria-pressed="${active === UNASSIGNED_GROUP_ID}"><span class="cat-dot" style="--cat-color:#94a3b8"></span><span>${UNASSIGNED_GROUP_LABEL}</span><em>${unassigned}</em></button>`,
  ];
  bar.innerHTML = `<div class="cat-chip-rail">${chips.join('')}</div><div class="cat-bar-actions"><button type="button" class="cat-action-btn is-primary" data-action="create-project-category">${icon('plus')}<span>新建分类</span></button>${groups.length ? `<button type="button" class="cat-action-btn" data-action="manage-project-categories" title="重命名或删除自定义分类">${icon('sliders-horizontal')}<span>管理</span></button>` : ''}</div>`;
}
function projectCardHtml(p, idx) {
  const title = (p.title || '未命名项目').trim();
  const latest = (p.latestMessage || '').trim();
  const snippet = latest && latest !== title ? latest : (p.taskCount ? '点击继续上次创作' : '可以开始创作');
  const [badgeLabel, badgeIcon] = inferProjectBadge(p);
  const cat = getProjectCategory(p.id);
  const coverHtml = p.thumbnail
    ? `<div class="project-cover has-thumb"><img alt="" loading="lazy" src="${basePath(p.id)}/assets/${text(p.thumbnail)}"><span class="project-cover-badge">${icon(badgeIcon)}${badgeLabel}</span></div>`
    : `<div class="project-cover art-${idx % 3}"><span class="project-cover-badge">${icon(badgeIcon)}${badgeLabel}</span><span class="project-cover-mark">${icon(badgeIcon)}</span></div>`;
  return `<div class="library-item" data-project-id="${text(p.id)}"><a class="list-row" href="${lastProjectHref(p)}">${coverHtml}<span class="list-icon ${p.thumbnail ? 'has-thumb' : ''}">${p.thumbnail ? '<img alt="" loading="lazy" src="' + basePath(p.id) + '/assets/' + text(p.thumbnail) + '">' : icon(badgeIcon)}</span><span class="project-card-body"><strong>${text(title)}</strong><small class="project-card-snippet">${text(snippet)}</small></span></a><div class="project-card-foot"><button type="button" class="project-cat-tag ${cat.isDefault ? 'is-default' : ''}" data-action="pick-project-category" data-id="${text(p.id)}" style="--cat-color:${colorHex(cat.color)}" title="点击切换所属分类"><span class="cat-dot"></span><span>${text(cat.name)}</span></button><small class="project-card-meta"><span>${p.taskCount || 0} 任务</span><i>·</i><span>${p.assetCount || 0} 作品</span><i>·</i><span>${text(formatTime(p.updatedAt))}</span></small></div><div class="project-card-actions"><button class="icon-button" data-action="rename" data-id="${text(p.id)}" aria-label="重命名 ${text(title)}" title="重命名">${icon('pencil')}</button></div></div>`;
}
function openCategoryDialog(group = null, assignProjectId = '') {
  const isEdit = !!group;
  const activeColor = group?.color || 'jade';
  const swatches = CATEGORY_COLORS.map(
    (c) =>
      `<label class="cat-swatch" title="${c.label}"><input type="radio" name="color" value="${c.id}" ${activeColor === c.id ? 'checked' : ''}><span style="background:${c.hex}"></span></label>`,
  ).join('');
  openDialog(
    isEdit ? '编辑分类' : '新建项目分类',
    `<form id="category-form" class="dialog-body" data-group-id="${text(group?.id || '')}" data-assign-project="${text(assignProjectId || '')}"><label class="field">分类名称<input name="name" required maxlength="24" autofocus placeholder="例如：品牌视觉、网页原型、常用脚本" value="${text(group?.name || '')}"></label><div class="field"><span>标记色</span><div class="cat-swatch-row">${swatches}</div></div><p class="muted">分类保存在本地浏览器，不影响项目文件；未指定分类的项目会自动归入「${UNASSIGNED_GROUP_LABEL}」组。</p><div class="dialog-actions">${isEdit ? `<button type="button" class="button record-danger" data-action="delete-project-category" data-group-id="${text(group.id)}">删除分类</button>` : ''}<button type="button" class="button" data-action="close-dialog">取消</button><button class="button primary">${isEdit ? '保存修改' : '创建分类'}</button></div></form>`,
  );
}
function openManageCategoriesDialog() {
  const groups = listCategoryGroups();
  const counts = new Map();
  for (const p of app.projects) {
    const gid = getProjectCategoryId(p.id);
    if (gid !== UNASSIGNED_GROUP_ID) counts.set(gid, (counts.get(gid) || 0) + 1);
  }
  const rows = groups.length
    ? groups
        .map(
          (g) =>
            `<div class="cat-manage-row"><span class="cat-manage-name"><span class="cat-dot" style="--cat-color:${colorHex(g.color)}"></span><strong>${text(g.name)}</strong><small>${counts.get(g.id) || 0} 个项目</small></span><div class="cat-manage-ops"><button type="button" class="text-btn" data-action="edit-project-category" data-group-id="${text(g.id)}">编辑</button><button type="button" class="text-btn record-danger" data-action="delete-project-category" data-group-id="${text(g.id)}">删除</button></div></div>`,
        )
        .join('')
    : `<p class="muted">还没有自定义分类。点击下方「新建分类」开始整理你的项目。</p>`;
  openDialog(
    '管理项目分类',
    `<div class="dialog-body"><p class="muted">你可以按业务或主题自由分组；删除分类后，该分类中的项目会自动移回「${UNASSIGNED_GROUP_LABEL}」组，不会丢失任何项目数据。</p><div class="cat-manage-list">${rows}</div><div class="dialog-actions"><button type="button" class="button" data-action="close-dialog">完成</button><button type="button" class="button primary" data-action="create-project-category">${icon('plus')}新建分类</button></div></div>`,
  );
}
function filterProjects(term) {
  const listEl = $('#project-list');
  if (!listEl) return;
  const visibleProjects = app.projects.filter(records.visible);
  renderProjectCategoryBar(visibleProjects);
  const query = String(term || '').trim().toLowerCase();
  const activeCat = getSelectedCategoryFilter();
  const matched = visibleProjects.filter((p) => {
    if (query) {
      const cat = getProjectCategory(p.id);
      const hay = [p.title, p.latestMessage, cat.name].join(' ').toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (activeCat !== 'all' && getProjectCategoryId(p.id) !== activeCat) return false;
    return true;
  });
  const grouped = isGroupedLayout() && activeCat === 'all' && !query;
  listEl.classList.toggle('is-grouped', grouped);
  if (!matched.length && (!grouped || !listCategoryGroups().length)) {
    const emptyMsg = query
      ? '试试其他关键词，或切换到「全部」与「已归档」查看。'
      : activeCat !== 'all'
        ? '这个分类下还没有项目，可点击其他项目卡片上的分类标签将其移入。'
        : '新建项目，或从工作台发送第一条消息。';
    listEl.innerHTML = `<div class="empty">${icon('folder-open')}<strong>${query ? '没有匹配的项目' : activeCat !== 'all' ? '该分类暂无项目' : '还没有项目'}</strong><p>${emptyMsg}</p></div>`;
    return;
  }
  if (grouped) {
    const groups = listCategoryGroups();
    const buckets = new Map();
    for (const g of groups) buckets.set(g.id, []);
    const unassigned = [];
    for (const p of matched) {
      const gid = getProjectCategoryId(p.id);
      if (buckets.has(gid)) buckets.get(gid).push(p);
      else unassigned.push(p);
    }
    const sections = [
      ...groups.map((g) => ({
        id: g.id,
        name: g.name,
        color: g.color,
        isDefault: false,
        items: buckets.get(g.id) || [],
      })),
    ];
    if (unassigned.length || !groups.length) {
      sections.push({
        id: UNASSIGNED_GROUP_ID,
        name: UNASSIGNED_GROUP_LABEL,
        color: 'slate',
        isDefault: true,
        items: unassigned,
      });
    }
    let idxCounter = 0;
    listEl.innerHTML = sections
      .map((sec) => {
        const collapsed = isGroupCollapsed(sec.id);
        const cardsHtml = sec.items.length
          ? sec.items.map((p) => projectCardHtml(p, idxCounter++)).join('')
          : '<p class="project-group-empty">暂无项目 · 点击任意项目卡片左下角的分类标签即可移入此组</p>';
        return `<section class="project-group-section ${collapsed ? 'is-collapsed' : ''}" data-group-id="${text(sec.id)}"><header class="project-group-head"><button type="button" class="project-group-toggle" data-action="toggle-project-group" data-group-id="${text(sec.id)}" aria-expanded="${!collapsed}">${icon(collapsed ? 'chevron-right' : 'chevron-down')}<span class="cat-dot" style="--cat-color:${sec.isDefault ? '#94a3b8' : colorHex(sec.color)}"></span><strong>${text(sec.name)}</strong><span class="project-group-count">${sec.items.length}</span></button><div class="project-group-tools">${sec.isDefault ? '' : `<button type="button" class="icon-button" data-action="edit-project-category" data-group-id="${text(sec.id)}" aria-label="编辑分类 ${text(sec.name)}" title="编辑分类">${icon('pencil')}</button>`}</div></header><div class="project-group-items">${cardsHtml}</div></section>`;
      })
      .join('');
  } else {
    listEl.innerHTML = `<div class="project-group-items">${matched.map((p, idx) => projectCardHtml(p, idx)).join('')}</div>`;
  }
  for (const btn of listEl.querySelectorAll('[data-action="rename"]')) {
    const p = matched.find((item) => item.id === btn.dataset.id);
    if (p?.pinned) btn.closest('.library-item')?.querySelector('.project-card-body strong')?.prepend('置顶 · ');
    if (p) btn.insertAdjacentHTML('afterend', '<button class="icon-button" data-action="backup-project" data-id="'+text(p.id)+'" aria-label="备份 '+text(p.title)+'" title="备份项目">'+icon('archive')+'</button>'+records.more('project',p));
  }
}
function formatTime(value) {
  const date = new Date(value);
  return value && !isNaN(date)
    ? date.toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}
function extensionsView() {
  header('能力', 'blocks');
  renderScreen('<div id="capability-library"></div>');
  teardown=mountCapabilities($('#capability-library'),{api,signal:surfaceController.signal,notify:toast,onChanged:bootstrap,onAction(action,id,kind){
    const control=document.createElement('button');control.dataset.action=action;if(id)control.dataset.id=id;if(kind)control.dataset.kind=kind;control.hidden=true;document.body.append(control);control.click();control.remove();
  }});
}

function projectTabs() {
  return (
    '<nav class="project-tabs" aria-label="项目工具">' +
    Object.entries(views)
      .map(
        ([key, [name, symbol]]) =>
          `<a href="${projHash(app.project.id, key)}" ${app.view === key ? 'aria-current="page"' : ''}>${icon(symbol)}${name}</a>`,
      )
      .join('') +
    '</nav>'
  );
}
function selectAsset(asset) {
  if (!asset) return;
  app.selectedAsset = asset.id;
  app.previewTab = 'preview';
  openProjectPanel();
  renderPanel();
}
async function deleteProjectAsset(asset) {
  if (!asset || !await confirmDeleteAsset(asset, api)) return false;
  invalidateSpeechAsset(asset.projectId,asset.id);
  if (app.project?.id === asset.projectId) {
    app.attachments = app.attachments.filter(item => item.asset?.id !== asset.id);
    if (app.selectedAsset === asset.id) {
      app.selectedAsset = '';
      app.previewTab = 'files';
    }
    persistChat();
    syncComposer();
    await feed.refresh();
  }
  toast('已删除「' + asset.name + '」。');
  void bootstrap();
  return true;
}
function reuseAsset(asset, view) {
  if (!asset || !app.project) return;
  view =
    { comfy: 'workflow', model: 'image', coding: 'code' }[view] ||
    view ||
    'chat';
  if (!Object.hasOwn(views, view)) return;
  if (view === 'image' || view === 'workflow') {
    app.panelOpen = false;
    if (app.view === view) app.panelClosed = true;
    setRoute(
      projHash(app.project.id, view) + '?asset=' + encodeURIComponent(asset.id),
    );
    return;
  }
  if (!app.attachments.some((a) => a.asset?.id === asset.id))
    app.attachments.push({
      asset,
      projectId: app.project.id,
      name: asset.name,
      type: asset.mime,
    });
  app.mode = view === 'code' ? 'code' : 'chat';
  if(view === 'chat')app.chatMode = 'chat';
  persistChat();
  app.panelOpen = false;
  if (app.view === view) {
    if ($('.panel-expanded')) expandPanel(false);
    $('.project-shell')?.classList.remove('panel-open');
    if (view === 'code') showCodingDeskView('agent');
    syncComposer();
    chooseMode(app.mode);
    renderPanel();
  } else setRoute(projHash(app.project.id, view));
}
function nextActions(asset) {
  const options = asset.mime?.startsWith('image/')
    ? [
        ['image', '编辑图片', 'wand-sparkles'],
        ['workflow', '用于工作流', 'workflow'],
        ['code', '用于编程', 'code-xml'],
        ['chat', '在对话中使用', 'message-circle'],
      ]
    : [
        ['chat', '在对话中使用', 'message-circle'],
        ['code', '用于编程', 'code-xml'],
      ];
  return (
    '<div class="asset-uses">' +
    options
      .map(
        ([view, label, symbol]) =>
          `<button class="button" data-action="reuse" data-view="${view}" data-id="${text(asset.id)}">${icon(symbol)}${label}</button>`,
      )
      .join('') +
    '</div>'
  );
}
async function projectView(query, signal) {
  const p = app.project,
    view = app.view,
    pageToken = app.routeToken;
  const editor = view === 'image' || view === 'workflow';
  const speech = view === 'speech';
  const coding = view === 'code';
  if (coding) {
    app.mode = 'code';
    app.panelOpen = false;
    app.panelClosed = false;
  } else {
    app.panelOpen = false;
    app.panelClosed = false;
  }
  const workspaceKey = p.id + ':' + view + ':' + (view === 'chat' ? records.current(p) : '');
  const remembered = rememberedWorkspace(workspaceKey);
  if (remembered) {
    if (workspaceMemory.has(workspaceKey) && window.innerWidth > 680) {
      app.panelOpen = remembered.panelOpen === true;
      app.panelClosed = remembered.panelClosed === true;
    }
    if (['preview','files','source','versions','model'].includes(remembered.previewTab)) app.previewTab = remembered.previewTab;
    app.selectedAsset = p.assets?.some(a => a.id === remembered.selectedAsset) ? remembered.selectedAsset : '';
    app.assetQuery = typeof remembered.assetQuery === 'string' ? remembered.assetQuery : '';
    app.assetFilter = ['all','image','audio','other'].includes(remembered.assetFilter) ? remembered.assetFilter : 'all';
  }

  const slot = editor
    ? await openDraft(basePath(p.id) + '/drafts/' + view, api)
    : chatSlot;
  if (signal.aborted) return;
  header(
    p.title || '项目',
    'folder',
    '<div class="work-now">' +
      '<button id="header-stop" class="text-btn" type="button" data-action="stop-task" hidden>停止</button></div><button type="button" class="text-btn draft-status" data-action="draft-status" data-draft-status="' +
      text(slot?.path || '') +
      '" title="查看草稿保存详情" aria-live="polite">草稿已保存</button>' +
      button('panel', '作品与文件', 'panel-right-open', 'button top-panel').replace(
        '<button',
        '<button aria-label="作品与文件" title="作品与文件"',
      ),
  );
  if (slot) showStatus(slot);
  const panel = `<aside class="inspector" aria-label="项目作品与文件">
    <div class="panel-size" tabindex="0" role="separator" aria-label="调整作品面板宽度" aria-orientation="vertical"></div>
    <div class="panel-heading">
      <strong>${icon('folder-open')}作品与文件</strong>
      ${button('expand-panel', '放大', 'maximize-2', 'text-btn expand-works')}
      ${iconButton('panel', '收起作品面板', 'panel-right-close')}
    </div>
    <nav class="panel-tabs" aria-label="作品视图">
      ${coding ? '<button type="button" data-action="desk-source-tab">源码</button>' : ''}
      <button type="button" data-action="preview-tab">预览</button>
      <button type="button" data-action="files-tab">文件 <span id="file-count"></span></button>
      <button type="button" data-action="source-tab" ${coding ? 'hidden' : ''}>源码</button>
      <button type="button" data-action="versions-tab">版本</button>
      <button type="button" data-action="model-tab">模型信息</button>
    </nav>
    <div id="panel-content"></div>
  </aside>`;
  const currentChat = (p.conversations || []).find((c) => c.id === records.current(p));
  const chatHeading = currentChat && !['项目对话', '新对话'].includes(currentChat.title)
    ? currentChat.title
    : (currentChat?.firstPrompt?.slice(0, 28) || '项目对话');
  const content = speech ? '<section id="speech-workspace" aria-label="配音工作台"></section>' : editor
    ? '<section id="project-editor" aria-label="' +
      views[view][0] +
      '编辑器"></section>'
    : coding ? codingDesk('<div data-composer-slot></div>', icon, panel) : `<section class="chat"><header class="chat-title"><div class="chat-title-meta"><h1>${text(chatHeading)}</h1><span class="chat-count-pill" id="chat-meta-count"></span></div><div class="chat-title-controls"><label class="chat-filter-box" aria-label="筛选当前对话消息">${icon('search')}<input type="search" id="chat-filter" placeholder="筛选对话…" autocomplete="off" value="${text(app.chatFilter || '')}"></label></div></header><div class="chat-scroll" id="chat-scroll"><div class="chat-inner"><div id="chat-empty" class="chat-empty-state" hidden><div class="chat-empty-badge">${icon('sparkles')}<span>开始这段对话</span></div><h2>告诉小枢你现在想做什么</h2><p>可以直接提问、拖入图片或文档分析，或随时切换到编程、图像、工作流与配音。</p><div class="chat-starters"><button type="button" data-action="starter-prompt" data-prompt="帮我梳理这个项目的目标、核心页面和验收清单">梳理项目方案</button><button type="button" data-action="starter-prompt" data-prompt="请检查当前项目的素材和文件，并给出下一步优化建议">分析现有素材</button><button type="button" data-action="starter-prompt" data-prompt="帮我把这段想法整理成结构清晰、可直接使用的中文文案">润色并整理文案</button></div></div><div id="messages"></div><div id="tasks"></div></div></div><button class="jump-latest button" data-action="jump-latest" hidden>${icon('arrow-down')}回到最新</button><div class="project-compose" data-composer-slot></div></section>`;
  app.departing = false;
  renderScreen(projectTabs() +
    `<div class="project-shell ${editor || coding || speech ? 'editor-shell' : ''} ${app.panelOpen ? 'panel-open' : ''} ${app.panelClosed ? 'panel-closed' : ''} ${coding ? 'code-shell' : ''}">${content}${coding ? '' : panel}</div>`);
  renderedWorkspaceKey = workspaceKey;
  if (!coding) installResize($('.project-shell'), signal);
  if (coding) mountCodingDesk($('.coding-desk'), {
    api, project: p, signal, icon,
    setReview(value) { app.reviewOnly = value; persistChat(); syncComposer(); },
    useFile(path, selection) {
      app.draft = (app.draft ? app.draft.trimEnd() + '\n' : '') + '针对文件 ' + path + (selection ? ' 第 '+selection.fromLine+'–'+selection.toLine+' 行：\n```\n'+selection.text+'\n```\n' : '：');
      if ($('#desk-branch').value === 'draft') app.resumeDraft = true;
      persistChat(); syncComposer(); showCodingDeskView('agent');
      const promptEl = $('#prompt');
      promptEl?.focus();
      const compose = promptEl?.closest('.composer');
      if (compose) {
        compose.classList.remove('is-received-ref');
        void compose.offsetWidth;
        compose.classList.add('is-received-ref');
      }
    },
  });
  if (view === 'chat') $('.chat-title-controls')?.insertAdjacentHTML('beforeend',records.toolbar());
  $('.project-tabs')?.insertAdjacentHTML('beforeend','<button class="text-btn project-requirements" data-action="project-requirements" title="查看或修改每次任务遵循的要求">'+icon('notebook-pen')+'项目要求</button>');
  if (history.state?.moshuPanel === location.hash) expandPanel(true, false);
  updateCharacter();
  renderPanel();
  if (speech) {
    const {mountSpeechStudio} = await import('./speech-studio.js');
    if(signal.aborted)return;
    const mounted=await mountSpeechStudio($('#speech-workspace'), {api,icon,toast,signal,project:p,onProjectChanged:async()=>{await feed.refresh();}});
    teardown=()=>mounted?.destroy?.();
    return;
  }
  if (!editor) {
    syncComposer();
    updateProject(true);
    if (remembered && !remembered.atBottom && Number.isFinite(remembered.scrollTop)) $('#chat-scroll').scrollTop = remembered.scrollTop;
    if (app.attachments.length) $('#prompt')?.focus();
    const scroll=$('#chat-scroll'),jump=$('[data-action="jump-latest"]');
    if(jump)scroll.addEventListener('scroll',()=>{jump.hidden=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<100;},{signal,passive:true});
    return;
  }
  const module =
    view === 'image'
      ? await import('./image-editor.js')
      : await import('./workflow-editor.js');
  if (signal.aborted) return;
  const initialAssetId = query.get('asset') || '';
  const initialAsset = p.assets.find((asset) => asset.id === initialAssetId);
  const ctx = {
    project: p,
    draft: { data: slot.data, revision: slot.revision },
    saveDraft: (data) => saveDraft(slot, data),
    api,
    query,
    signal,
    onMascotActivity: (activity) => {
      if (signal.aborted || app.routeToken !== pageToken) return;
      app.mascotActivity = activity;
      updateCharacter();
    },
    settings: app.settings,
    modelSelection: app.project?.modelSelection,
    initialAsset,
    referenceAsset: initialAsset,
    initialAssetId,
    canvasId: query.get('canvas'),
    initialPrompt: app.editorPrompt || '',
    subscribeProject: feed.subscribe,
    workflowRecipe: (taskId) =>
      setRoute(
        projHash(p.id, 'workflow') + '?recipe=' + encodeURIComponent(taskId),
      ),
    inpaint: (asset) =>
      setRoute(
        projHash(p.id, 'workflow') +
          '?asset=' +
          encodeURIComponent(asset.id) +
          '&action=inpaint',
      ),
    openAsset: selectAsset,
    inspectAsset: openAssetImage,
    deleteAsset: deleteProjectAsset,
    useAsset: reuseAsset,
    notify: toast,
    refreshProject: async () => {
      const doc = await api(basePath(p.id), { signal });
      if (!signal.aborted) {
        app.project = doc;
        renderPanel();
      }
      return doc;
    },
  };
  const mount =
    view === 'image' ? module.mountImageEditor : module.mountWorkflowEditor;
  app.editorPrompt = '';
  teardown = mount($('#project-editor'), ctx) || (() => {});
}
let returnTo,
  panelHash = '';
const smallPanel = () => matchMedia('(max-width:680px)').matches;
function openProjectPanel() {
  app.panelOpen = true;
  app.panelClosed = false;
  $('.project-shell')?.classList.add('panel-open');
  $('.project-shell')?.classList.remove('panel-closed');
  if (app.view === 'code') showCodingDeskView('source');
}
function setPanelModal(open) {
  for (const el of document.querySelectorAll(
    '#sidebar, #topbar, .project-tabs, .project-shell > :not(.inspector):not(.coding-desk), .coding-desk > :not(.desk-body), .desk-body > :not(.desk-workspace):not(.fusion-code-dock), .desk-agent',
  ))
    el.inert = open;
}
function expandPanel(open, track = true) {
  const shell = $('.project-shell');
  if (!shell) return;
  if (open) {
    if (app.view === 'code') showCodingDeskView('source');
    if (track && smallPanel() && history.state?.moshuPanel !== location.hash) {
      history.pushState({ ...history.state, moshuPanel: location.hash }, '');
    }
    panelHash = location.hash;
    if (!shell.classList.contains('panel-expanded'))
      returnTo = document.activeElement;
    app.panelOpen = true;
    app.panelClosed = false;
    shell.classList.add('panel-open');
    shell.classList.remove('panel-closed');
  }
  shell.classList.toggle('panel-expanded', open);
  setPanelModal(open);
  const b = shell.querySelector('.expand-works');
  b.querySelector('span').textContent = open ? '返回工作区' : '放大';
  b.setAttribute('aria-expanded', String(open));
  if (open)
    (b.offsetParent
      ? b
      : shell.querySelector('.panel-heading [data-action="panel"]')
    )?.focus();
  else {
    panelHash = '';
    if (
      app.view !== 'code' &&
      (!shell.classList.contains('editor-shell') ||
        matchMedia('(max-width:1060px)').matches)
    ) {
      shell.classList.remove('panel-open');
      app.panelOpen = false;
      if (matchMedia('(max-width:680px)').matches) {
        shell.classList.add('panel-closed');
        app.panelClosed = true;
      }
    }
    if (
      returnTo?.isConnected &&
      returnTo !== document.body &&
      returnTo.offsetParent
    )
      returnTo.focus();
    else ($('#top-tools [data-action="panel"]') || $('#prompt'))?.focus();
    if (track && history.state?.moshuPanel === location.hash) history.back();
  }
}
function selectVersion(v, tab = 'version') {
  app.selectedVersion = v;
  app.selectedAsset = '';
  app.previewTab = tab;
  openProjectPanel();
  if (app.view !== 'code') expandPanel(true);
  renderPanel();
}
function restoreDialog(v) {
  openDialog(
    '从版本 ' + v.number + ' 继续',
    '<div class="dialog-body"><p>会把这份源码设为当前作品，并保存为一个新版本。</p><div class="dialog-actions"><button class="button" data-action="close-dialog">返回</button><button class="button primary" data-action="restore-version" data-id="' +
      text(v.id) +
      '" data-request="' +
      crypto.randomUUID() +
      '">创建新版本</button></div></div>',
  );
}
function projectPreview(p) {
  if (p.sourceRevision) return p.previewUrl;
  return (
    p.previewUrl ||
    [...(p.tasks || [])].reverse().find((t) => t.previewUrl)?.previewUrl
  );
}
function latestDownload(p) {
  if (p.sourceRevision)
    return (
      basePath(p.id) +
      '/versions/' +
      encodeURIComponent(p.sourceRevision) +
      '/download'
    );
  return (
    p.downloadUrl ||
    [...(p.tasks || [])].reverse().find((t) => t.downloadUrl)?.downloadUrl
  );
}
const markdownCache = new Map();
function cachedMarkdown(source){ if(markdownCache.has(source)) return markdownCache.get(source);const result=formatMarkdown(source);markdownCache.set(source,result);if(markdownCache.size>500)markdownCache.delete(markdownCache.keys().next().value);return result;}
function formatMarkdown(source) {
  const html = marked.parse(String(source || ''), { gfm: true, breaks: true });
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'a',
      'b',
      'strong',
      'i',
      'em',
      'del',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'blockquote',
      'hr',
      'br',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'details',
      'summary',
      'kbd',
      's',
    ],
    ALLOWED_ATTR: ['href', 'title', 'start'],
  });
}
function assetLink(asset) {
  return `<button class="asset-tag" data-action="asset" data-id="${text(asset.id)}">${icon((asset.mime || '').startsWith('image/') ? 'file-image' : 'file')}${text(asset.name)}</button>`;
}
function assetCard(asset) {
  const name = text(asset.name);
  const url = text(safeUrl(asset.url));
  const isImage = asset.mime?.startsWith('image/');
  const extension = asset.name?.split('.').slice(1).at(-1)?.toUpperCase();
  const kind = isImage ? '图片' : [extension, '文件'].filter(Boolean).join(' ');
  const thumbnail = isImage
    ? `<img src="${url}" alt="" loading="lazy">`
    : icon('file-text');
  return `<article class="panel-file-card"><label class="asset-select"><input type="checkbox" data-asset-select="${text(asset.id)}" aria-label="选择 ${name}" ${app.selectedAssets.has(asset.id)?'checked':''}></label>
    <button type="button" class="panel-file-open" data-action="asset" data-id="${text(asset.id)}" title="查看 ${name}">
      <span class="panel-file-thumbnail">${thumbnail}</span>
      <span class="panel-file-details"><strong>${name}</strong><small>${text(kind)}</small></span>
    </button>
    <div class="panel-file-actions">${isImage ? `<button type="button" class="icon-button" data-action="inspect-asset" data-id="${text(asset.id)}" aria-label="放大查看 ${name}" title="放大查看">${icon('maximize-2')}</button><button type="button" class="icon-button" data-action="reuse" data-view="image" data-id="${text(asset.id)}" aria-label="编辑 ${name}" title="继续改图">${icon('wand-sparkles')}</button>` : ''}<a href="${url}" class="icon-button" download="${name}" title="下载 ${name}" aria-label="下载 ${name}">${icon('download')}</a><button type="button" class="icon-button asset-danger" data-action="delete-asset" data-id="${text(asset.id)}" title="删除 ${name}" aria-label="删除 ${name}">${icon('trash-2')}</button></div>
  </article>`;
}
function updateProject(initial = false) {
  const p = app.project;
  if (!p || !$('#messages')) return;
  const scroller = $('#chat-scroll');
  const atBottom =
    initial ||
    scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 75;
  const assets = p.assets || [],
    tasks = p.tasks || [];
  const selectedChat = records.current(p);
  const visibleTasks = tasks.filter(t => app.view === 'code' ? isCodeTask(t) : (t.conversationId ?? p.id) === selectedChat);
  if (app.view === 'code') refreshCodingDesk(p, app.reviewOnly);
  const byTask = new Map(visibleTasks.map((t) => [t.id, t]));
  const paired = new Set();
  let older=$('#load-older-messages');if(p.messageCount>p.messages.length){if(!older){older=document.createElement('button');older.id='load-older-messages';older.className='text-btn load-older';older.dataset.action='load-older-messages';$('#messages').before(older);}older.textContent='加载更早的记录（已加载 '+p.messages.length+' / '+p.messageCount+'）';}else older?.remove();
  const rawMessages = (p.messages || []).filter(m => app.view === 'code' ? byTask.has(m.taskId) : (m.conversationId ?? p.id) === selectedChat);
  const filterQuery = app.view === 'chat' ? (app.chatFilter || '').trim().toLowerCase() : '';
  const filteredMessages = filterQuery
    ? rawMessages.filter(m => (m.content || '').toLowerCase().includes(filterQuery))
    : rawMessages;
  const countPill = $('#chat-meta-count');
  if (countPill) {
    const total = p.messageCount || rawMessages.length;
    countPill.textContent = filterQuery
      ? `匹配 ${filteredMessages.length} / ${rawMessages.length} 条`
      : total ? `${total} 条消息` : '新对话';
  }
  const chatEmpty = $('#chat-empty');
  if (chatEmpty) {
    chatEmpty.hidden = rawMessages.length > 0 || visibleTasks.length > 0;
  }
  const messageRows = filteredMessages
    .map((m) => {
      const mine = m.role === 'user';
      const files = (m.assetIds || [])
        .map((id) => assets.find((a) => a.id === id))
        .filter(Boolean);
      const task = mine && byTask.get(m.taskId);
      if (task) paired.add(task.id);
      const userAvatarSrc = getUserAvatarSrc();
      const avatar = mine ? `<img class="message-avatar user-avatar-trigger" src="${text(userAvatarSrc)}" alt="你的头像" data-action="change-avatar" title="点击更换头像">` : '<img class="message-avatar" src="/avatar-xiaoshu.svg" alt="小枢">';
      const branchAction=app.view==='chat'?`<button type="button" class="text-btn msg-branch-btn" data-action="branch-message" data-id="${text(m.id)}">${icon(mine?'edit-3':'rotate-cw')}<span>${mine?'编辑并重发':'重新回答'}</span></button>`:'';
      const replyActions=mine?'':`<button type="button" class="icon-button" data-action="read-aloud" data-id="${text(m.id)}" aria-label="朗读这条回复" title="朗读这条回复">${icon('volume-2')}</button><button type="button" class="icon-button" data-action="copy-message" data-id="${text(m.id)}" aria-label="复制回复" title="复制回复">${icon('copy')}</button>`;
      const html = `<article data-message="${text(m.id)}" class="msg ${mine ? 'mine' : 'theirs'}">${avatar}<div class="msg-who">${mine ? '你' : '小枢'} <time>${text(formatTime(m.createdAt))}</time></div><div class="bubble">${mine ? `<p class="preserve">${text(m.content)}</p>` : cachedMarkdown(m.content)}${files.map(assetLink).join('')}</div>${branchAction||replyActions?'<div class="message-actions">'+branchAction+replyActions+'</div>':''}</article>`;
      return { id: m.id, role: m.role === 'user' ? 'user' : 'assistant', content: m.content || '', createdAt: m.createdAt, html, taskHtml: task ? taskCard(task) : '' };
    });
  renderChatSurface($('#messages'), { messages: messageRows, isRunning: visibleTasks.some(t => ['running','queued'].includes(t.state)), threadKey: p.id + ':' + (app.view === 'code' ? 'code' : selectedChat) });
  function taskInfo(t) {
    const draft = p.codeDraft?.taskId === t.id ? p.codeDraft : null;
    const interrupted =
      t.state === 'failed' && /504|timed? ?out|超时/i.test(t.message);
    const message = (t.message || '').trim();
    const summary = interrupted
      ? '编码服务超时，本轮未完成。'
      : message === (stateLabels[t.state] || t.state)
        ? ''
        : message;
    const files = (t.changedFiles || []).filter((f) => typeof f === 'string');
    return (
      (summary ? '<p>' + text(summary) + '</p>' : '') +
      (interrupted
        ? '<details><summary>技术详情</summary><small>' +
          text(t.message) +
          '</small></details>'
        : '') +
      (files.length
        ? '<details class="task-changed-files"><summary>修改了 ' +
          files.length +
          ' 个文件</summary><div class="changed-file-list">' +
          files.map((f) => '<button type="button" class="changed-file-chip" data-action="open-code-file" data-path="' + text(f) + '">' + icon('file-code') + '<span>' + text(f) + '</span></button>').join('') +
          '</div></details>'
        : '') +
      (draft
        ? '<p>已保留本轮草稿' +
          (draft.files.length ? '（' + draft.files.length + ' 个文件）' : '') +
          '。</p>' +
          (p.draftPreviewUrl
            ? '<button class="text-btn" data-action="view-draft">查看草稿</button>'
            : '')
        : '')
    );
  }
  function taskCard(t) {
    if(app.view==='chat') {
      const actionCard=renderChatAction(t,p,{icon,playback:getSpeechState()});
      if(actionCard)return actionCard;
    }
    const active = ['running', 'queued'].includes(t.state);
    const summary = (t.message || '').trim();
    const stepName =
      {
        code: '编程',
        image: '生图',
        comfy: '工作流',
        chat: '对话',
        planning: summary === '正在回复' ? '回复中' : summary.startsWith('正在等待模型回复') ? '等待模型' : '理解需求',
      }[t.step] || (t.step === 'done' && isCodeTask(t) ? '编程' : '');
    const steps = t.steps || [];
    const actions = [];
    const taskButton = (action, label) =>
      '<button class="text-btn" data-action="' +
      action +
      '" data-id="' +
      text(t.id) +
      '">' +
      label +
      '</button>';
    if (active)
      actions.push(taskButton('stop-task', t.stopping ? '正在停止…' : '停止'));
    if (['failed', 'stopped', 'cancelled'].includes(t.state))
      actions.push(
        taskButton(
          'retry',
          p.codeDraft?.taskId === t.id ? '继续本次编程' : '继续任务',
        ),
      );
    if (t.hasPlugins && ['failed', 'stopped', 'cancelled'].includes(t.state))
      actions.push(taskButton('retry-no-plugins', '不使用插件继续'));
    if (t.state === 'uncertain')
      actions.push(taskButton('recover-image', '导入已生成图片'));
    if (t.versionId)
      actions.push(
        '<button class="text-btn" data-action="open-version" data-id="' +
          text(t.versionId) +
          '">查看这版作品</button>',
      );
    if (t.legacyVersion) actions.push('<small>历史版本未留存</small>');
    const hasSubstantiveStep = steps.some((s) =>
      /调用|插件|工具|文件|代码|预览|生图|图像|工作流|配音|错误|失败|超时|重审|修改/.test(
        String(s.label || ''),
      ),
    );
    const onlyCompletionStatus =
      t.state === 'done' &&
      !isCodeTask(t) &&
      !actions.length &&
      !t.assetIds?.length &&
      !(t.changedFiles || []).length &&
      !hasSubstantiveStep &&
      (!summary || summary === (stateLabels[t.state] || t.state) || summary === '已完成');
    if (onlyCompletionStatus) return '';
    return (
      '<section class="task-box ' +
      text(t.state) + ((!isCodeTask(t)&&!t.assetIds?.length&&(t.requestedMode==='chat'||t.requestedMode==='auto'))?' compact-task':'') +
      '" data-task="' +
      text(t.id) +
      '" data-state="' +
      text(t.state) +
      '">' +
      icon(
        active
          ? 'loader-circle'
          : t.state === 'done'
            ? 'check'
            : 'circle-alert',
      ) +
      '<div class="task-body"><strong>' +
      text(t.stopping ? '正在停止' : stateLabels[t.state] || t.state) +
      (stepName ? ' · ' + stepName : '') +
      '</strong>' +
      taskInfo(t) +
      (steps.length
        ? '<details ' + (active ? 'open' : '') + '><summary>执行记录 · ' +
          steps.length +
          '</summary><ol class="task-steps">' +
          steps.map((s) => '<li>' + text(s.label) + '</li>').join('') +
          '</ol></details>'
        : '') +
      ((active || ['stopped', 'cancelled'].includes(t.state)) && t.partial
        ? '<div class="stream-author"><img class="message-avatar" src="/avatar-xiaoshu.svg" alt="">小枢</div><p class="preserve live-answer">' + text(t.partial) + '</p>'
        : '') +
      (t.assetIds || [])
        .map((id) => assets.find((a) => a.id === id))
        .filter(Boolean)
        .map(assetLink)
        .join('') +
      '<div class="task-actions">' +
      actions.join('') +
      '</div></div></section>'
    );
  }
  const orphans = visibleTasks
    .filter((t) => !paired.has(t.id))
    .map(taskCard)
    .join('');
  if ($('#tasks').dataset.rendered !== orphans) {
    reconcileRows($('#tasks'), orphans);
  }
  if (atBottom) scroller.scrollTop = scroller.scrollHeight;
  const jump=$('[data-action="jump-latest"]');
  if(jump)jump.hidden=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<100;
  renderPanel();
  updateCharacter();
}
function renderPanel() {
  const p = app.project;
  if (!p || !$('#panel-content')) return;
  const assets = p.assets || [];
  $('#file-count').textContent = assets.length;
  const showingSource = app.view === 'code' && !app.panelOpen;
  const sourceButton = $('.panel-tabs [data-action="desk-source-tab"]');
  if (sourceButton) {
    sourceButton.classList.toggle('active', showingSource);
    sourceButton.setAttribute('aria-pressed', String(showingSource));
  }
  for (const [tab, action] of [
    ['preview', 'preview-tab'],
    ['files', 'files-tab'],
    ['source', 'source-tab'],
    ['versions', 'versions-tab'],
    ['model', 'model-tab'],
  ]) {
    const active = !showingSource && (app.previewTab === tab ||
        (tab === 'source' && app.previewTab === 'version-source') ||
        (tab === 'preview' && ['version', 'draft'].includes(app.previewTab)));
    const tabButton = $(`.panel-tabs [data-action="${action}"]`);
    tabButton.classList.toggle('active', active);
    tabButton.setAttribute('aria-pressed', String(active));
    if (tab === 'source' && app.view === 'code') {
      tabButton.hidden = app.previewTab !== 'version-source';
      tabButton.textContent = '版本源码';
    }
  }
  const area = $('#panel-content');
  if (app.previewTab === 'versions') {
    delete area.dataset.rendered;
    delete area.dataset.source;
    void showVersions(area, {
      api,
      path: basePath(p.id),
      stamp:
        p.id +
        '-' +
        p.tasks.map((t) => t.versionId || '').join('') +
        '-' +
        (app.restoreStamp || ''),
      select: (v) => selectVersion(v),
      source: (v) => selectVersion(v, 'version-source'),
      restore: (v) => restoreDialog(v),
    });
    return;
  }
  delete area.dataset.versions;
  if (app.previewTab === 'model') {
    delete area.dataset.rendered;
    delete area.dataset.source;
    showModelInspector(area, p, app.modelTaskId, id => {
      app.modelTaskId = id;
      renderPanel();
    }, app.view === 'chat' ? records.current(p) : null);
    return;
  }
  if (app.previewTab === 'source' || app.previewTab === 'version-source') {
    showProjectSource(
      area,
      p,
      api,
      app.previewTab === 'source' &&
        (app.sourceDraft ?? (!p.preview && !!p.codeDraft)),
      app.previewTab === 'version-source' ? app.selectedVersion : null,
    );
    return;
  }
  delete area.dataset.source;
  let html;
  if (app.previewTab === 'files') {
    const filtered=assets.filter(a=>a.name.toLocaleLowerCase().includes(app.assetQuery.toLocaleLowerCase()) && (app.assetFilter==='all'||app.assetFilter==='other'?!/^(image|audio)\//.test(a.mime)||app.assetFilter==='all':a.mime?.startsWith(app.assetFilter+'/')));
    html = `<div class="assets-toolbar"><input type="search" id="asset-search" aria-label="搜索项目文件" placeholder="搜索文件" value="${text(app.assetQuery)}"><select id="asset-filter" aria-label="文件类型">${[['all','全部'],['image','图片'],['audio','音频'],['other','其他']].map(([value,label])=>`<option value="${value}" ${app.assetFilter===value?'selected':''}>${label}</option>`).join('')}</select><button type="button" class="text-btn" data-action="delete-selected-assets" ${app.selectedAssets.size?'':'disabled'}>删除所选${app.selectedAssets.size?' · '+app.selectedAssets.size:''}</button></div>`+(filtered.length
      ? '<div class="panel-file-grid">' + [...filtered].reverse().map(assetCard).join('') + '</div>'
      : `<div class="empty">${icon('folder-open')}<strong>${assets.length?'没有匹配文件':'暂无项目文件'}</strong><p>附件、图片和配音都会保存在这里。</p></div>`);
  } else {
    const selected = assets.find((a) => a.id === app.selectedAsset);
    const historic = app.previewTab === 'version' ? app.selectedVersion : null;
    const published = historic?.previewUrl || projectPreview(p);
    const draft =
      !!p.draftPreviewUrl && (app.previewTab === 'draft' || !published);
    const preview = safeUrl(draft ? p.draftPreviewUrl : published);
    const version = draft
      ? p.codeDraft.updatedAt
      : historic?.id ||
        p.sourceRevision ||
        [...p.tasks].reverse().find((t) => t.previewUrl)?.updatedAt;
    const frameUrl =
      version && preview
        ? preview + '?version=' + encodeURIComponent(version)
        : preview;
    const download = safeUrl(historic?.downloadUrl || latestDownload(p));
    const current =
      selected ||
      (!preview
        ? [...assets].reverse().find((a) => a.mime?.startsWith('image/'))
        : null);
    if (current) {
      html = `<div class="panel-caption"><strong>${text(current.name)}</strong>${button('clear-asset', '返回', 'arrow-left', 'text-btn')}</div>${current.mime?.startsWith('image/') ? `<button type="button" class="asset-image-open" data-action="inspect-asset" data-id="${text(current.id)}" aria-label="放大查看 ${text(current.name)}"><img class="asset-image" alt="${text(current.name)}" src="${text(safeUrl(current.url))}"></button>` : `<div class="empty">${icon('file')}<strong>${text(current.name)}</strong></div>`}<div class="asset-quick-actions">${current.mime?.startsWith('image/') ? `<button type="button" class="button" data-action="inspect-asset" data-id="${text(current.id)}">${icon('maximize-2')}放大查看</button>` : ''}<a class="button" href="${text(safeUrl(current.url))}" download="${text(current.name)}">${icon('download')}下载文件</a><button type="button" class="button asset-danger" data-action="delete-asset" data-id="${text(current.id)}">${icon('trash-2')}删除</button></div>${nextActions(current)}`;
    } else if (preview) {
      const stageBadge = historic
        ? `<span class="preview-env-badge is-version">版本 ${text(historic.number)}</span>`
        : draft
          ? '<span class="preview-env-badge is-draft">未完成草稿</span>'
          : '<span class="preview-env-badge is-live">正式版本</span>';
      const tabletIcon = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/></svg>';
      const phoneIcon = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="12" height="20" x="6" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>';
      const tweakBar = app.view === 'code'
        ? `<div class="preview-tweaks" aria-label="快捷微调建议"><span>快捷微调</span><button type="button" data-action="preview-tweak" data-prompt="请优化当前预览页面的配色层次、字体排版和卡片留白，让整体更高级精致。">${icon('sparkles')}美化配色排版</button><button type="button" data-action="preview-tweak" data-prompt="请检查并优化当前页面在手机端（390px）和平板端（768px）的响应式布局，确保没有溢出或遮挡。">${phoneIcon}适配手机端</button><button type="button" data-action="preview-tweak" data-prompt="请为当前页面补充克制流畅的悬停交互、入场过渡与点击微动效，同时兼容减少动态模式。">${icon('wand-sparkles')}增加交互动效</button><button type="button" data-action="preview-tweak" data-prompt="请全面检查当前网页是否存在控制台报错、样式错位或交互失效，并直接修复。">${icon('wrench')}检查并修复异常</button></div>`
        : '';
      html = `<div class="preview-shell"><div class="preview-controls">${stageBadge}<div class="preview-devices" role="group" aria-label="切换预览设备尺寸"><button type="button" data-action="preview-device" data-device="desktop" aria-pressed="true" title="桌面全宽预览">${icon('monitor')}<span>桌面</span></button><button type="button" data-action="preview-device" data-device="tablet" aria-pressed="false" title="平板 768px 预览">${tabletIcon}<span>平板</span></button><button type="button" data-action="preview-device" data-device="mobile" aria-pressed="false" title="手机 390px 预览">${phoneIcon}<span>手机</span></button></div><div class="preview-actions"><button type="button" class="icon-button" data-action="reload-preview" aria-label="刷新预览" title="刷新预览">${icon('refresh-cw')}</button><a class="icon-button" href="${text(frameUrl)}" target="_blank" rel="noopener" aria-label="新窗口打开预览" title="新窗口打开">${icon('external-link')}</a>${button('expand-panel', draft ? '放大草稿' : '放大作品', 'maximize-2')}${!draft && download ? anchor(download, '下载源码', 'download') : ''}${p.draftPreviewUrl && published ? button(draft ? 'preview-tab' : 'view-draft', draft ? '查看已完成版本' : '查看未完成草稿', 'history') : ''}</div></div><div class="preview-stage" data-device="desktop"><div class="preview-device-shell"><iframe class="site-preview" sandbox="allow-scripts" referrerpolicy="no-referrer" title="${draft ? '未完成草稿预览' : '网页作品预览'}" src="${text(frameUrl)}"></iframe></div></div>${tweakBar}</div>`;
    } else {
      html = `<div class="empty">${icon('monitor-play')}<strong>作品预览</strong><p>生成的网页和图像会显示在这里。</p></div>${download ? anchor(download, '下载源码', 'download') : ''}`;
    }
  }
  if (area.dataset.rendered !== html) {
    const searchFocused=document.activeElement?.id==='asset-search',selection=searchFocused?document.activeElement.selectionStart:null;
    area.innerHTML = html;
    area.dataset.rendered = html;
    if(searchFocused){$('#asset-search')?.focus({preventScroll:true});if(selection!=null)$('#asset-search')?.setSelectionRange?.(selection,selection);}
    const audioAsset=assets.find(a=>a.id===app.selectedAsset && a.mime?.startsWith('audio/'));
    if(audioAsset)area.querySelector('.empty')?.insertAdjacentHTML('afterend',`<button type="button" class="button" data-action="play-asset" data-id="${text(audioAsset.id)}">${icon('play')}播放音频</button>`);
  }
}
const feed = projectFeed({
  api,
  requestScope:()=>app.project?messagePage(basePath(app.project.id)).key:'',
  current: () => app.project,
  report: message => { if(!message.includes('无法连接模枢服务')) toast(message); },
  render(p) {
    app.project = p;
    maybeAutoRead(p);
    syncAssetViewers(p);
    const kept = app.attachments.filter(item => !item.asset || p.assets.some(asset => asset.id === item.asset.id));
    if (kept.length !== app.attachments.length) {
      app.attachments = kept;
      persistChat();
      syncComposer();
    }
    if (app.selectedAsset && !p.assets.some(asset => asset.id === app.selectedAsset)) {
      app.selectedAsset = '';
      app.previewTab = 'files';
    }
    if ($('#messages')) updateProject();
    else {
      renderPanel();
      updateCharacter();
    }
  },
});
function schedulePoll() {
  if (app.route === 'project' && app.project) feed.connect(app.project.id);
}
const records = recordControls({ app, text, icon, api, openDialog, dialog, bootstrap, filterProjects, route, setRoute, feed, toast });
function goStudio(kind) {
  app.editorPrompt = app.route === 'home' ? app.draft : '';
  const view =
    kind === 'comfy' ? 'workflow' : kind === 'model' ? 'image' : 'code';
  const p = app.project || app.draftProject;
  setRoute(p ? projHash(p.id, view) : '#/create/' + view);
}
function chooseMode(v) {
  app.mode = v;
  app.chatMode = v;
  persistChat();
  if (app.route === 'project' && app.view === 'code' && v !== 'code') {
    app.mode = v;
    setRoute(projHash(app.project.id));
    return;
  }
  app.mode = v;
  const sel = $('#mode');
  if (sel) {
    sel.value = v;
    $('#mode-text').textContent = modeList[v][0];
    $('.mode-selector .icon use').setAttribute(
      'href',
      `/vendor/lucide/icons.svg#${modeList[v][1]}`,
    );
    $('#prompt').placeholder = modeHints[v];
    $('#prompt').focus();
  }
}
async function send() {
  if (app.busy || (!app.draft.trim() && !app.attachments.length)) return;
  const input =
      app.draft.trim() ||
      (app.mode === 'code'
        ? '请查看这些项目素材，并说明可以怎样用于当前作品。'
        : '请查看并总结这些附件。'),
    attachments = [...app.attachments],
    fileOnlyAttachments = new Set(attachments.filter(file => file.fileOnly)),
    sendMode = app.mode,
    sendOptions = { reviewOnly: app.reviewOnly, resumeDraft: app.resumeDraft, autoDispatch: app.mode==='chat', voiceId:getPreferences().voiceId },
    sendTools = structuredClone(addOns),
    conversationId = app.project ? records.current(app.project) : undefined,
    token = app.routeToken;
  app.busy = true;
  const leavingHome = app.route === 'home';
  if (leavingHome) {
    app.departing = true;
    const departThread = $('[data-depart-thread]');
    if (departThread) {
      departThread.hidden = false;
      departThread.innerHTML = `<article class="msg mine"><img class="message-avatar user-avatar-trigger" src="${text(getUserAvatarSrc())}" alt="你的头像" data-action="change-avatar" title="点击更换头像"><div class="msg-who">你</div><div class="bubble"><p class="preserve">${text(input)}</p></div></article>`;
    }
    shell.depart(true);
  }
  syncComposer();
  updateCharacter();
  try {
    if(!app.project&&!app.draftProject){app.pendingProjectRequest ||= crypto.randomUUID();persistChat();}
    const p =
      app.project ||
      app.draftProject ||
      (await api('/api/projects', {
        method: 'POST',
        body: { title: (input || attachments[0].name).slice(0, 42), requestId:app.pendingProjectRequest },
      }));
    if (token !== app.routeToken) return;
    app.draftProject = p;
    persistChat();
    for (const file of attachments) {
      if (file.asset && file.projectId === p.id) continue;
      await uploadAttachment(file, p.id);
    }
    if (token !== app.routeToken) return;
    const payload = {
      content: input,
      conversationId: conversationId || records.current(p),
      assetIds: attachments.map((a) => a.asset.id),
      mode: sendMode,
      options: {
        ...sendOptions,
        modelSelection: structuredClone(app.modelSelection),
        fileOnlyAssetIds: attachments
          .filter((a) => fileOnlyAttachments.has(a))
          .map((a) => a.asset.id),
      },
      skillId: sendTools.skill || undefined,
      pluginIds: sendTools.plugins,
      pluginTools: sendTools.pluginTools,
    };
    const signature = JSON.stringify([p.id, payload]);
    if (app.pendingRequest?.signature !== signature)
      app.pendingRequest = { signature, id: crypto.randomUUID() };
    persistChat();
    const sentSlot = chatSlot,
      sentRequest = app.pendingRequest.id;
    await api(`${basePath(p.id)}/messages`, {
      method: 'POST',
      body: { ...payload, requestId: app.pendingRequest.id },
    });
    if(leavingHome)await clearHomeDraft(sentRequest);
    if (sentSlot?.data?.pendingRequest?.id === sentRequest)
      saveDraft(sentSlot, {
        ...sentSlot.data,
        text: '',
        assetIds: [],
        pendingRequest: null,
        resumeDraft: false,
      });
    if (token !== app.routeToken) return;
    app.draft = '';
    app.resumeDraft = false;
    releaseAttachments();
    app.attachments = [];
    app.pendingRequest = null;
    app.draftProject = null;
  app.pendingProjectRequest = null;
    persistChat();
    const current = app.route === 'project' && app.project?.id === p.id;
    if (current) {
      app.project = await api(basePath(p.id));
      updateProject(true);
      schedulePoll();
    } else {
      try {
        app.preloadedProject = await api(basePath(p.id));
      } catch {}
      setRoute(projHash(p.id));
    }
    bootstrap().catch((e) => toast(e.message));
  } catch (e) {
    toast(e.message);
    if (leavingHome && app.route === 'home') {
      app.departing = false;
      const departThread = $('[data-depart-thread]');
      if (departThread) { departThread.hidden = true; departThread.innerHTML = ''; }
      shell.depart(false);
    }
    updateMascot(document, { projectId: app.project?.id, state: 'failure' });
  } finally {
    app.busy = false;
    syncComposer();
    updateCharacter();
  }
}
function selectTools() {
  const skills = (app.settings.skills || []).filter(s=>s.enabled!==false&&!s.disabled),
    plugins = (app.settings.plugins || []).filter(p=>p.enabled!==false&&!p.disabled);
  let chosen = structuredClone(addOns.pluginTools);
  openDialog(
    '选择技能与插件',
    `<form id="tools-form" class="dialog-body">${app.mode === 'code' ? '<label class="check-label"><input name="reviewOnly" type="checkbox" ' + (app.reviewOnly ? 'checked' : '') + '>仅解释或审阅代码</label>' + (app.project?.codeDraft ? '<label class="check-label"><input name="resumeDraft" type="checkbox" ' + (app.resumeDraft ? 'checked' : '') + '>从未完成草稿继续</label>' : '') : ''}<label class="field">项目技能<select name="skill"><option value="">默认</option>${skills.map((s) => `<option value="${text(s.id)}" ${addOns.skill === s.id ? 'selected' : ''}>${text(s.name)}</option>`).join('')}</select></label><h3>MCP 插件</h3><p class="muted">对话与编程可调用选中的工具。</p>${plugins.length ? '<div class="tools-plugin-list">' + plugins.map((p) => `<div class="tools-plugin-card"><div class="tools-plugin-row"><label class="check-label"><input type="checkbox" name="plugin" value="${text(p.id)}" ${addOns.plugins.includes(p.id) ? 'checked' : ''}><span>${text(p.name)}</span></label><button type="button" class="tools-discover-btn" data-discover="${text(p.id)}">选择具体工具</button></div><div class="tools-plugin-sub" data-tools-for="${text(p.id)}"></div></div>`).join('') + '</div>' : '<p class="muted">尚未添加插件。</p>'}<div class="dialog-actions"><a href="#/extensions">管理技能与插件</a><button class="button primary">应用</button></div></form>`,
  );
  const form = $('#tools-form');
  form.toolChoices = chosen;
  for (const b of form.querySelectorAll('[data-discover]'))
    b.onclick = () => {
      const id = b.dataset.discover;
      const checkbox = form.querySelector(
        'input[name="plugin"][value="' + CSS.escape(id) + '"]',
      );
      checkbox.checked = true;
      void loadPluginTools(
        form.querySelector('[data-tools-for="' + CSS.escape(id) + '"]'),
        {
          api,
          id,
          selected: chosen[id],
          choose: (names) => {
            chosen[id] = names;
          },
        },
      );
    };
}
const settingNames = {
  chat: '对话模型',
  coding: '编码助手',
  image: '生图模型',
  comfy: 'ComfyUI',
  motion: '形象与动效',
  about: '关于',
};
function settingsView(tab = app.settingsTab) {
  app.settingsTab = tab;
  const data = app.settings[tab] || {};
  const field = (
    key,
    label,
    type = 'text',
    value = data[key] || '',
    placeholder = '',
  ) =>
    `<label class="field">${label}<input name="${key}" type="${type}" value="${text(value)}" placeholder="${text(placeholder)}" ${type === 'password' ? 'autocomplete="new-password"' : ''}></label>`;
  let fields = '';
  if (tab === 'motion')
    fields =
      '<label class="field">小枢和界面动画<select name="motion">' +
      [
        ['system', '跟随系统'],
        ['reduced', '减少动态'],
        ['full', '完整动效'],
      ]
        .map(
          ([id, name]) =>
            '<option value="' +
            id +
            '" ' +
            (getMotion() === id ? 'selected' : '') +
            '>' +
            name +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      rehearsalPanel();
  else if (tab === 'about')
    fields = `<div class="about-brand"><img src="/brand.svg" width="50" alt=""><div><h3>模枢 Moshu Studio</h3><p>个人 AI 创作工作台</p></div></div><div class="about-links">${anchor('/third-party.txt', '开源组件与许可', 'book-open')}</div><p class="muted">小枢采用原创二维造型，动作机制参考 CX ArtLab 的 BoopFace。</p>`;
  else {
    fields =
      tab === 'coding'
        ? `<label class="check-label"><input name="inherit" type="checkbox" ${data.inherit ? 'checked' : ''}>使用对话模型配置</label>`
        : '';
    fields += field(
      'baseUrl',
      tab === 'comfy' ? 'ComfyUI 服务地址' : '模型接口地址',
      'url',
    );
    if (tab === 'comfy') fields += field('proxyUrl', 'HTTP 代理地址', 'url');
    else
      fields +=
        field('model', '模型名称') +
        field(
          'apiKey',
          'API 密钥',
          'password',
          '',
          data.hasKey ? '已保存密钥，留空保留' : '输入服务提供的 API 密钥',
        );
    fields += `<p id="settings-status" role="status"></p><div class="dialog-actions">${button('test-connection', '测试连接', 'flask-conical')}<button class="button primary" type="submit">${icon('check')}保存设置</button></div>`;
  }
  openDialog(
    '工作台设置',
    `<div class="settings-layout"><div class="settings-tabs">${Object.entries(
      settingNames,
    )
      .map(
        ([id, label]) =>
          `<button class="${tab === id ? 'active' : ''}" data-action="settings-tab" data-tab="${id}">${label}</button>`,
      )
      .join(
        '',
      )}</div><form id="settings-form" class="settings-form"><h3>${settingNames[tab]}</h3>${fields}</form></div>`,
    'settings-dialog',
  );
  if (tab === 'motion') {
    const rehearsal = dialog.querySelector('[data-rehearsal]');
    showRehearsal(rehearsal, rehearsal.querySelector('[data-scene-picker]').value);
    rehearsal.querySelector('[data-scene-picker]').addEventListener('change', (event) =>
      showRehearsal(rehearsal, event.target.value),
    );
  }
}
async function saveSettings(test = false) {
  const form = $('#settings-form'),
    tab = app.settingsTab,
    data = Object.fromEntries(new FormData(form));
  if (tab === 'motion') return;
  if (tab === 'coding') data.inherit = form.elements.inherit.checked;
  if (!data.apiKey) delete data.apiKey;
  const status = $('#settings-status'),
    actions = $$('button', form);
  if (!form.reportValidity()) return;
  actions.forEach((b) => (b.disabled = true));
  status.textContent = test ? '正在测试填写的配置…' : '正在保存…';
  try {
    if (test) {
      const result = await api(`/api/test/${tab}`, {
        method: 'POST',
        body: { [tab]: data },
      });
      status.textContent =
        (result.message || (result.ok ? '连接成功' : '连接失败')) +
        ' 当前设置尚未更改。';
    } else {
      await api('/api/settings', { method: 'PUT', body: { [tab]: data } });
      await bootstrap();
      if (form.elements.apiKey && app.settings[tab].hasKey) {
        form.elements.apiKey.value = '';
        form.elements.apiKey.placeholder = '已保存此地址的密钥';
      }
      status.textContent = '设置已保存。';
    }
  } catch (e) {
    status.textContent = e.message;
  } finally {
    actions.forEach((b) => (b.disabled = false));
  }
}
async function refreshLibrary() {
  await bootstrap();
  if (app.route === 'extensions') extensionsView();
  if (app.route === 'projects') projectLibrary();
}
function skillDialog() {
  openDialog(
    '导入技能',
    `<form id="skill-form" class="dialog-body"><p class="muted">选择 SKILL.md，或粘贴包含技能名称和说明的 Markdown。</p><label class="field">选择文件<input type="file" id="skill-file" accept=".md,text/markdown,text/plain"></label><label class="field">技能内容<textarea name="source" rows="9" required></textarea></label><div class="dialog-actions"><button class="button primary">${icon('upload')}导入技能</button></div></form>`,
  );
}
function pluginDialog(plugin={}) {
  openDialog(
    plugin.id?'编辑 MCP 插件':'添加 MCP 插件',
    `<form id="plugin-form" class="dialog-body" data-id="${text(plugin.id||'')}"><input type="hidden" name="revision" value="${plugin.revision||1}"><label class="field">插件名称<input name="name" value="${text(plugin.name||'')}" required maxlength="100"></label><label class="field">MCP 服务地址<input name="url" value="${text(plugin.url||'')}" type="url" required placeholder="https://example.com/mcp"></label><label class="field">访问令牌（可选）<input name="apiKey" type="password" autocomplete="new-password" placeholder="${plugin.hasKey?'已保存，留空保留':'Bearer Token'}"></label>${plugin.hasKey?'<label class="check-label"><input type="checkbox" name="clearKey">移除已保存的访问令牌</label>':''}${plugin.id?'<p class="muted">新任务使用修改后的配置；已提交任务保留原配置。</p>':''}<div class="dialog-actions"><button class="button primary">${icon('check')}${plugin.id?'保存修改':'添加插件'}</button></div></form>`,
  );
}
async function action(ev) {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a.startsWith('record-')) return records.action(el);
  if (a === 'draft-status') {
    const path = el.dataset.draftStatus;
    if (el.dataset.conflict === 'yes') {
      openDialog(
        '选择草稿版本',
        '<div class="dialog-body"><p>有两个窗口编辑了同一份草稿。本窗口正在显示你的输入，项目中另存有另一份。</p><div class="dialog-actions"><button class="button" data-action="resolve-draft" data-path="' +
          text(path) +
          '" data-local="false">读取项目中的版本</button><button class="button primary" data-action="resolve-draft" data-path="' +
          text(path) +
          '" data-local="true">保留本窗口版本</button></div></div>',
      );
    } else await resolveDraft(path, true);
  }
  if (a === 'resolve-draft') {
    const useLocal = el.dataset.local === 'true';
    await resolveDraft(el.dataset.path, useLocal);
    dialog.close();
    if (!useLocal) location.reload();
  }
  if (a === 'menu') toggleMenu(true);
  if (a === 'close-menu') toggleMenu(false);
  if (a === 'toggle-sidebar') toggleSidebar();
  if (a === 'open-command-palette') commandPalette.open();
  if (a === 'open-mode-menu') {
    openSelectPopover($('#mode'), el, {
      placement: 'top-start',
      minWidth: 196,
      iconFn: icon,
      iconForOption: (val) => modeList[val]?.[1] || 'sparkles',
    });
  }
  if (a === 'open-model-menu') {
    openSelectPopover($('#task-model'), el, {
      placement: 'top-start',
      minWidth: 230,
      maxWidth: 310,
      iconFn: icon,
      iconForOption: () => 'cpu',
    });
  }
  if (a === 'toggle-theme') toggleThemeAnimated(el);
  if (a === 'change-avatar') {
    toggleMenu(false);
    openAvatarPickerDialog({
      openDialog,
      dialog,
      icon,
      toast,
      text,
      onSaved: () => {
        if ($('#messages')) updateProject(false);
      },
    });
    return;
  }
  if (a === 'new') {
    resetDraft();
    await clearHomeDraft();
    setRoute('#/');
    if (app.route === 'home') $('#prompt')?.focus();
  }
  if (a === 'settings') setRoute('#/settings');
  if (a === 'open-speech') setRoute(app.project ? projHash(app.project.id,'speech') : '#/create/speech');
  if (a === 'jump-latest') $('#chat-scroll')?.scrollTo({top:$('#chat-scroll').scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  if (a === 'starter-prompt') {
    app.draft = el.dataset.prompt || '';
    persistChat();
    syncComposer();
    $('#prompt')?.focus();
  }
  if (a === 'read-aloud') {
    const m=app.project?.messages.find(m=>m.id===el.dataset.id);
    if(m) await readAloud({text:m.content,projectId:app.project.id,title:'小枢的回复'});
  }
  if (a === 'copy-message') {
    const m=app.project?.messages.find(m=>m.id===el.dataset.id);
    if(m){
      await navigator.clipboard.writeText(m.content);
      const use = el.querySelector('use');
      if (use) {
        use.setAttribute('href', '/vendor/lucide/icons.svg#check');
        el.classList.add('is-copied');
        pulsePop(el, { scale: 1.14, duration: 220 });
        clearTimeout(el._copyTimer);
        el._copyTimer = setTimeout(() => {
          if (use.isConnected) use.setAttribute('href', '/vendor/lucide/icons.svg#copy');
          el.classList.remove('is-copied');
        }, 1600);
      }
      toast('已复制回复');
    }
  }
  if (a === 'project-model-default') {
    const role=modelRole(), selection=app.modelSelection[role];
    if(!selection){toast('先选择一个具体模型，再设为项目默认。');return;}
    const saved=await api(basePath(app.project.id)+'/model-selection',{method:'PATCH',body:{[role]:selection}});
    app.project.modelSelection=saved.modelSelection||saved;
    toast('已保存此项目的默认模型');syncModelSelector();
  }
  if (a === 'settings-tab') settingsView(el.dataset.tab);
  if (a === 'test-connection') await saveSettings(true);
  if (a === 'close-dialog') dialog.close();
  if (a === 'discover-plugin') {
    openDialog(
      '插件连接与工具',
      '<div class="dialog-body" id="discovered"></div>',
    );
    await loadPluginTools($('#discovered'), {
      api,
      id: el.dataset.id,
      manage: true,
    });
  }
  if (a === 'tools') selectTools();
  if (a === 'pick-resource') {
    if(app.busy)return;
    const slot=chatSlot, projectId=app.project?.id || '';
    const remaining=12-app.attachments.length;
    if(remaining<=0){toast('一次最多添加 12 份附件，请先移除不需要的附件。');return;}
    openAssetPicker({api,projectId,max:remaining,selected:app.attachments.flatMap(item=>item.asset?[item.asset.id]:[]),signal:surfaceController.signal,onSelect:async assets=>{
      if(slot!==chatSlot)return;
      for(const asset of assets) if(!app.attachments.some(a=>a.asset?.id===asset.id)) app.attachments.push({asset,projectId:asset.projectId,name:asset.name,type:asset.mime});
      if(projectId)await feed.refresh();
      persistChat();syncComposer();
    }});
  }
  if (a === 'import-skill') skillDialog();
  if (a === 'skill-detail') {
    const skill=app.settings.skills.find(s=>s.id===el.dataset.id);if(!skill)return;
    openDialog(skill.name,'<div class="dialog-body"><p>'+text(skill.description||'按技能指引执行当前需求')+'</p><h3>技能说明与适用场景</h3><pre class="skill-source">'+text(skill.source)+'</pre><p class="muted">使用后会加入本次任务；所需插件请在输入框的技能与插件中选择。</p><button class="button primary" data-action="use-skill" data-id="'+text(skill.id)+'">使用这个技能</button></div>');
  }
  if (a === 'use-skill') {
    const skill=app.settings.skills.find(s=>s.id===el.dataset.id);if(!skill)return;
    if(skill.enabled===false||skill.disabled){toast('请先在能力目录启用这个技能。');return;}
    dialog.close();history.pushState(null,'','#/');await route();
    if(app.route!=='home')return;
    addOns.skill=skill.id; if(!app.draft.trim())app.draft='请使用「'+skill.name+'」帮我：';persistChat();syncComposer();$('#prompt')?.focus();
  }
  if (a === 'add-plugin') pluginDialog();
  if (a === 'edit-plugin') {const plugin=app.settings.plugins.find(item=>item.id===el.dataset.id);if(plugin)pluginDialog(plugin);}
  if(a==='load-older-messages'){el.disabled=true;const key=messagePage(basePath(app.project.id)).key;loadedMessageLimits.set(key,(loadedMessageLimits.get(key)||200)+200);const scroll=$('#chat-scroll'),height=scroll.scrollHeight;try{await feed.refresh();if(scroll.isConnected)scroll.scrollTop+=scroll.scrollHeight-height;}finally{el.disabled=false;}}
  if(a==='project-requirements'){
    openDialog('项目要求','<form id="project-requirements-form" data-project="'+text(app.project.id)+'" class="dialog-body"><p class="muted">写下目标、风格与必须遵守的限制。新对话和编程任务会带上这些要求；你可以随时修改。</p><label class="field">长期要求<textarea name="requirements" rows="9" maxlength="6000" placeholder="例如：面向普通用户，所有界面使用中文，保留现有品牌色。">'+text(app.project.requirements||'')+'</textarea></label><div class="dialog-actions"><button class="button primary">保存要求</button></div></form>');
  }
  if(a==='backup-project'){await api(basePath(el.dataset.id)+'/backup',{method:'POST'});toast('项目备份已保存在本机。');}
  if(a==='recovery-library'){
    const data=await api('/api/recovery'),site=await api('/api/site-backups');
    openDialog('备份与回收站','<div class="dialog-body"><h3>整站备份</h3><p class="muted">包括全部项目、代码版本、工作流独立素材与配置。仅供本机恢复，包含加密凭据；Windows 下绑定当前用户。恢复到独立新目录核对，不覆盖正在使用的数据。</p><button class="button" data-action="site-backup">创建整站备份</button>'+site.backups.map(item=>'<div class="list-row"><span><strong>'+text(formatTime(item.createdAt))+'</strong><small>'+item.counts.projects+' 个项目 · '+item.counts.assets+' 份作品</small></span><button class="text-btn" data-action="restore-site-backup" data-id="'+text(item.id)+'">校验并恢复副本</button></div>').join('')+'<h3>项目备份与回收站</h3><p class="muted">删除的项目与作品至少保留30天；恢复前会检查文件完整性。</p>'+data.snapshots.map(item=>'<div class="list-row"><span><strong>'+text(item.title)+'</strong><small>'+({backup:'项目备份',trash:'已删除项目',asset:'已删除作品'}[item.kind]||'备份')+' · '+text(formatTime(item.createdAt))+' · '+(item.bytes/1048576).toFixed(1)+' MB</small></span><button class="text-btn" data-action="restore-snapshot" data-id="'+text(item.id)+'">恢复</button></div>').join('')+(data.snapshots.length?'':'<p>尚无备份或已删除内容。</p>')+'</div>');
  }
  if(a==='site-backup'){el.disabled=true;try{const result=await api('/api/site-backups',{method:'POST'});toast('整站备份已校验保存，包含 '+result.counts.projects+' 个项目。');dialog.close();}finally{el.disabled=false;}}
  if(a==='restore-site-backup'){el.disabled=true;try{const result=await api('/api/site-backups/'+el.dataset.id+'/restore',{method:'POST'});openDialog('恢复副本已就绪','<div class="dialog-body"><p>全部文件、数据库关系和作品引用已检查。当前使用的数据没有改变。</p><label class="field">独立恢复目录<input readonly value="'+text(result.path)+'"></label><p class="muted">需要切换时，先退出模枢，再把启动配置的 MOSHU_DATA 指向这个目录。不要同时打开原数据与恢复副本执行任务。</p></div>');}finally{el.disabled=false;}}
  if(a==='restore-snapshot'){el.disabled=true;try{const result=await api('/api/recovery/'+el.dataset.id+'/restore',{method:'POST'});dialog.close();await bootstrap();setRoute(projHash(result.projectId));toast('已校验并恢复。');}finally{el.disabled=false;}}
  if(a==='storage-usage'){const data=await api('/api/storage');openDialog('项目空间占用','<div class="dialog-body"><p>备份与回收站：'+(data.recoveryBytes/1048576).toFixed(1)+' MB</p>'+data.projects.map(item=>'<div class="list-row"><strong>'+text(item.title)+'</strong><span>'+(item.bytes/1048576).toFixed(1)+' MB</span></div>').join('')+'</div>');}

  if(a==='branch-message'&&app.view==='chat'){
    const source=app.project.messages.find(m=>m.id===el.dataset.id);if(!source)return;
    const list=app.project.messages.filter(m=>(m.conversationId??app.project.id)===records.current(app.project));
    const input=source.role==='user'?source:list.slice(0,list.findIndex(m=>m.id===source.id)).reverse().find(m=>m.role==='user');
    if(!input)return;
    openDialog('从这里继续另一种方案','<form id="branch-form" class="dialog-body" data-id="'+text(source.id)+'"><p class="muted">会创建新的对话分支，原需求和原回答会保留。可以修改内容或选择另一个模型。</p><label class="field">分支名称<input name="title" value="另一种方案" required maxlength="100"></label><label class="field">需求<textarea name="content" rows="6" maxlength="32000" required>'+text(input.content)+'</textarea></label><label class="field">回答模型<select name="model">'+$('#task-model').innerHTML+'</select></label><button class="button primary">创建分支并重新回答</button></form>');
  }
  if (a === 'reconnect-local') { await bootstrap(); await feed.refresh(); }
  if (a === 'open-model' || a === 'open-comfy') {
    el.disabled = true;
    try {
      await goStudio(a.slice(5));
    } finally {
      el.disabled = false;
    }
  }
  if (a === 'code') goStudio('code');
  if (a === 'reload') {
    await bootstrap();
    route();
  }
  if (a === 'remove-file') {
    const item=app.attachments[Number(el.dataset.index)];
    item?.controller?.abort();releaseAttachments(item?[item]:[]);
    app.attachments.splice(Number(el.dataset.index), 1);
    persistChat();
    syncComposer();
  }
  if(a==='retry-file') {
    const item=app.attachments[Number(el.dataset.index)],projectId=app.project?.id||app.draftProject?.id;
    if(item&&projectId){try{const asset=await uploadAttachment(item,projectId);if(app.project?.id===projectId&&!app.project.assets.some(a=>a.id===asset.id))app.project.assets.push(asset);persistChat();}catch(e){toast(e.message);}syncComposer();}
    else if(item){item.error='';syncComposer();persistChat();}
  }
  if (a === 'rename') {
    const p = app.projects.find((p) => p.id === el.dataset.id);
    if (p)
      openDialog(
        '重命名项目',
        '<form id="rename-form" class="dialog-body" data-id="' +
          text(p.id) +
          '"><label class="field">项目名称<input name="title" required maxlength="100" autofocus value="' +
          text(p.title) +
          '"></label><div class="dialog-actions"><button class="button primary">保存名称</button></div></form>',
      );
  }
  if (a === 'create-project') {
    const groups = listCategoryGroups();
    const activeCat = getSelectedCategoryFilter();
    const catSelect = `<label class="field">所属分类<select name="categoryId"><option value="${UNASSIGNED_GROUP_ID}" ${activeCat === UNASSIGNED_GROUP_ID || activeCat === 'all' ? 'selected' : ''}>${UNASSIGNED_GROUP_LABEL}</option>${groups.map((g) => `<option value="${text(g.id)}" ${activeCat === g.id ? 'selected' : ''}>${text(g.name)}</option>`).join('')}</select></label>`;
    openDialog(
      '新建项目',
      `<form id="project-form" class="dialog-body"><label class="field">项目名称<input name="title" required maxlength="100" autofocus></label>${catSelect}<div class="dialog-actions"><button type="button" class="button" data-action="close-dialog">取消</button><button class="button primary">创建项目</button></div></form>`,
    );
  }
  if (a === 'select-project-category') {
    setSelectedCategoryFilter(el.dataset.groupId || 'all');
    filterProjects($('#search-projects')?.value || '');
    return;
  }
  if (a === 'toggle-project-grouping') {
    const next = !isGroupedLayout();
    setGroupedLayout(next);
    el.setAttribute('aria-pressed', String(next));
    filterProjects($('#search-projects')?.value || '');
    return;
  }
  if (a === 'toggle-project-group') {
    toggleGroupCollapsed(el.dataset.groupId || '');
    filterProjects($('#search-projects')?.value || '');
    return;
  }
  if (a === 'create-project-category') {
    openCategoryDialog(null, el.dataset.assignProject || '');
    return;
  }
  if (a === 'edit-project-category') {
    const group = listCategoryGroups().find((g) => g.id === el.dataset.groupId);
    if (group) openCategoryDialog(group);
    return;
  }
  if (a === 'manage-project-categories') {
    openManageCategoriesDialog();
    return;
  }
  if (a === 'delete-project-category') {
    const gid = el.dataset.groupId;
    const group = listCategoryGroups().find((g) => g.id === gid);
    if (!group) return;
    deleteCategoryGroup(gid);
    toast(`已删除分类「${group.name}」，原项目已归入「${UNASSIGNED_GROUP_LABEL}」`);
    if (dialog.open && $('#category-form')) dialog.close();
    else if (dialog.open) openManageCategoriesDialog();
    if (app.route === 'projects') filterProjects($('#search-projects')?.value || '');
    return;
  }
  if (a === 'pick-project-category') {
    const pid = el.dataset.id;
    if (!pid) return;
    const groups = listCategoryGroups();
    const currentId = getProjectCategoryId(pid);
    const items = [
      ...groups.map((g) => ({
        label: g.name,
        icon: currentId === g.id ? 'check' : 'folder',
        onSelect() {
          assignProjectCategory(pid, g.id);
          filterProjects($('#search-projects')?.value || '');
          toast(`已移入「${g.name}」`);
        },
      })),
      {
        label: UNASSIGNED_GROUP_LABEL,
        icon: currentId === UNASSIGNED_GROUP_ID ? 'check' : 'folder-open',
        onSelect() {
          assignProjectCategory(pid, UNASSIGNED_GROUP_ID);
          filterProjects($('#search-projects')?.value || '');
          toast(`已归入「${UNASSIGNED_GROUP_LABEL}」`);
        },
      },
      { type: 'divider' },
      {
        label: '新建分类并移入…',
        icon: 'plus',
        onSelect() {
          openCategoryDialog(null, pid);
        },
      },
    ];
    openPopoverMenu(el, items, { placement: 'bottom-start', minWidth: 184, iconFn: icon });
    return;
  }
  if (a === 'delete-extension') {
    deleteDialog(el.dataset.kind, el.dataset.id);
  }
  if (a === 'stop-task') {
    el.disabled = true;
    try {
      await api(
        basePath(app.project.id) +
          '/tasks/' +
          encodeURIComponent(el.dataset.id) +
          '/stop',
        { method: 'POST', body: {} },
      );
      await feed.refresh();
    } finally {
      el.disabled = false;
    }
  }
  if (a === 'open-version') {
    const { versions } = await api(basePath(app.project.id) + '/versions');
    const v = versions.find((v) => v.id === el.dataset.id);
    if (v) selectVersion(v);
  }
  if (a === 'expand-panel')
    expandPanel(!$('.project-shell')?.classList.contains('panel-expanded'));
  if (a === 'restore-version') {
    const projectId = app.project.id;
    el.disabled = true;
    try {
      await api(
        basePath(projectId) +
          '/versions/' +
          encodeURIComponent(el.dataset.id) +
          '/restore',
        { method: 'POST', body: { requestId: el.dataset.request } },
      );
      app.restoreStamp = Date.now();
      app.selectedVersion = null;
      app.previewTab = 'versions';
      dialog.close();
      await feed.refresh();
      toast('已创建新版本，可从这里继续。');
    } finally {
      el.disabled = false;
    }
  }
  if (a === 'panel') {
    closePopoverMenu();
    if ($('.project-shell')?.classList.contains('panel-expanded')) {
      expandPanel(false);
      return;
    }
    const shell = $('.project-shell');
    if (app.view === 'code') {
      app.previewTab = 'files';
      openProjectPanel();
      renderPanel();
      return;
    }
    const panel = shell.querySelector('.inspector');
    const visible = panel && getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().width > 0;
    app.panelOpen = !visible;
    app.panelClosed = visible;
    shell.classList.toggle('panel-open', app.panelOpen);
    shell.classList.toggle('panel-closed', app.panelClosed);
  }
  if (a === 'open-code-file' && app.project) {
    const targetPath = el.dataset.path;
    if (app.view === 'code') {
      await revealCodingFile(targetPath);
    } else {
      setRoute(projHash(app.project.id, 'code'));
      setTimeout(() => { void revealCodingFile(targetPath); }, 260);
    }
  }
  if (a === 'desk-source-tab') {
    if ($('.panel-expanded')) expandPanel(false);
    app.panelOpen = false;
    app.panelClosed = false;
    $('.project-shell')?.classList.remove('panel-open', 'panel-closed');
    showCodingDeskView('source');
    renderPanel();
  }
  if (a === 'asset')
    selectAsset(app.project.assets.find((asset) => asset.id === el.dataset.id));
  if(a==='play-asset') {
    const asset=app.project.assets.find(a=>a.id===el.dataset.id);
    if(asset)await playSpeechTask({id:asset.id,projectId:app.project.id,state:'done',audioUrl:asset.url},{title:asset.name});
  }
  if(a==='chat-play-speech') {
    const parent=app.project?.tasks.find(t=>t.id===el.dataset.id),child=parent?.speechTask;
    if(!child)return;
    const playing=getSpeechState();
    if(playing.taskId===child.id&&['playing','buffering'].includes(playing.state))pauseSpeech();
    else {
      const latest=await api(basePath(app.project.id)+'/speech/'+encodeURIComponent(child.id));
      await playSpeechTask(latest,{title:'小枢 · 语音回复',inline:true});
    }
  }
  if (a === 'copy-chat-transcript') {
    const parent = app.project?.tasks.find((t) => t.id === el.dataset.id);
    const content = parent?.speechTask?.text || '';
    if (content) {
      await navigator.clipboard.writeText(content);
      const use = el.querySelector('use');
      if (use) {
        use.setAttribute('href', '/vendor/lucide/icons.svg#check');
        el.classList.add('is-copied');
        clearTimeout(el._copyTimer);
        el._copyTimer = setTimeout(() => {
          if (use.isConnected) use.setAttribute('href', '/vendor/lucide/icons.svg#copy');
          el.classList.remove('is-copied');
        }, 1600);
      }
      toast('已复制配音文案');
    }
  }
  if(a==='delete-selected-assets') {
    const selected=app.project.assets.filter(a=>app.selectedAssets.has(a.id));
    if(selected.length)openDialog('删除所选文件',`<div class="dialog-body"><p>将从当前项目永久删除 ${selected.length} 个文件。正在被任务使用的文件会保留。</p><div class="dialog-actions">${button('close-dialog','取消','x')}${button('confirm-delete-selected','确认删除','trash-2','button danger')}</div></div>`);
  }
  if(a==='confirm-delete-selected') {
    const selected=app.project.assets.filter(a=>app.selectedAssets.has(a.id));el.disabled=true;
    const results=[]; for(const asset of selected){try{const value=await api(basePath(app.project.id)+'/assets/'+asset.id,{method:'DELETE'});invalidateSpeechAsset(app.project.id,asset.id);results.push({status:'fulfilled',value});}catch(reason){results.push({status:'rejected',reason});}}
    results.forEach((result,i)=>{if(result.status==='fulfilled')app.selectedAssets.delete(selected[i].id);});
    dialog.close();await feed.refresh();renderPanel();
    const failed=results.filter(r=>r.status==='rejected');toast(`已删除 ${selected.length-failed.length} 个文件`+(failed.length?'；'+failed[0].reason.message:''));
  }
  if (a === 'inspect-asset')
    openAssetImage(app.project.assets.find(asset => asset.id === el.dataset.id));
  if (a === 'delete-asset')
    await deleteProjectAsset(app.project.assets.find(asset => asset.id === el.dataset.id));
  if (a === 'reuse')
    reuseAsset(
      app.project.assets.find((asset) => asset.id === el.dataset.id),
      el.dataset.view,
    );
  if (a === 'switch-source') {
    app.sourceDraft = el.dataset.draft === 'true';
    renderPanel();
  }
  if (a === 'view-draft') {
    app.selectedAsset = '';
    app.previewTab = 'draft';
    openProjectPanel();
    renderPanel();
  }
  if (a === 'clear-asset') {
    app.selectedAsset = '';
    app.previewTab = 'files';
    renderPanel();
  }
  if (['preview-tab', 'files-tab', 'source-tab', 'versions-tab', 'model-tab'].includes(a)) {
    if (app.view === 'code') openProjectPanel();
    const historical =
      app.selectedVersion &&
      ['version', 'version-source'].includes(app.previewTab);
    app.previewTab =
      historical && a === 'source-tab'
        ? 'version-source'
        : historical && a === 'preview-tab' && app.selectedVersion.previewUrl
          ? 'version'
          : a.replace('-tab', '');
    if (a === 'preview-tab') app.selectedAsset = '';
    renderPanel();
  }
  if (a === 'recover-image') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    const projectId = app.project.id;
    const taskId = el.dataset.id;
    input.addEventListener(
      'change',
      async () => {
        const file = input.files[0];
        if (!file) return;
        try {
          const image = await api(basePath(projectId) + '/uploads', {
            method: 'POST',
            body: file,
            headers: {
              'Content-Type': file.type,
              'X-Filename': encodeURIComponent(file.name),
            },
          });
          await api(
            basePath(projectId) +
              '/tasks/' +
              encodeURIComponent(taskId) +
              '/retry',
            { method: 'POST', body: { assetId: image.id } },
          );
          if (app.project?.id === projectId) {
            app.project = await api(basePath(projectId));
            updateProject();
            schedulePoll();
          }
        } catch (error) {
          toast(error.message);
        }
      },
      { once: true },
    );
    input.click();
  }
  if (a === 'use-inspiration') {
    const prompt = el.dataset.prompt || '';
    const mode = el.dataset.mode || 'auto';
    if (Object.hasOwn(modeList, mode)) chooseMode(mode);
    app.draft = prompt;
    persistChat();
    syncComposer();
    const area = $('#prompt');
    if (area) {
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
    }
    return;
  }
  if (a === 'project-view-mode') {
    setProjectViewMode(el.dataset.projectView === 'list' ? 'list' : 'gallery');
    return;
  }
  if (a === 'preview-device') {
    const dev = el.dataset.device || 'desktop';
    const shell = el.closest('.preview-shell');
    const stage = shell?.querySelector('.preview-stage');
    if (stage) stage.dataset.device = dev;
    for (const b of shell?.querySelectorAll('[data-action="preview-device"]') || []) {
      b.setAttribute('aria-pressed', String(b.dataset.device === dev));
    }
    return;
  }
  if (a === 'reload-preview') {
    const frame = el.closest('.preview-shell')?.querySelector('iframe.site-preview');
    if (frame?.src) {
      const u = new URL(frame.src, location.origin);
      u.searchParams.set('_r', String(Date.now()));
      frame.src = u.toString();
    }
    return;
  }
  if (a === 'preview-tweak') {
    const textVal = el.dataset.prompt || '';
    if (textVal) {
      app.draft = textVal;
      persistChat();
      syncComposer();
      showCodingDeskView('agent');
      const area = $('#prompt');
      if (area) {
        area.focus();
        area.setSelectionRange(area.value.length, area.value.length);
        const comp = area.closest('.composer');
        if (comp) {
          comp.classList.remove('is-received-ref');
          void comp.offsetWidth;
          comp.classList.add('is-received-ref');
        }
      }
    }
    return;
  }
  if (a === 'retry' || a === 'retry-no-plugins') {
    el.disabled = true;
    try {
      await api(
        `${basePath(app.project.id)}/tasks/${encodeURIComponent(el.dataset.id)}/retry`,
        {
          method: 'POST',
          body: a === 'retry-no-plugins' ? { pluginIds: [] } : {},
        },
      );
      app.project = await api(basePath(app.project.id));
      updateProject();
      schedulePoll();
    } finally {
      el.disabled = false;
    }
  }
}
function deleteDialog(kind, id) {
  const isSkill = kind === 'skill',
    items = app.settings[isSkill ? 'skills' : 'plugins'] || [];
  const item = items.find((i) => i.id === id);
  if (!item) return;
  openDialog(
    `移除${isSkill ? '技能' : '插件'}`,
    `<form id="delete-form" class="dialog-body" data-kind="${isSkill ? 'skills' : 'plugins'}" data-id="${text(id)}"><p>从工作台移除「${text(item.name)}」？</p><div class="dialog-actions">${button('close-dialog', '取消', 'x')}<button class="button danger">移除</button></div></form>`,
  );
}
async function submitForm(ev) {
  const form = ev.target;
  if (
    ![
      'branch-form',
      'project-requirements-form',
      'composer',
      'settings-form',
      'tools-form',
      'project-form',
      'category-form',
      'rename-form',
      'skill-form',
      'plugin-form',
      'delete-form',
    ].includes(form.id)
  )
    return;
  ev.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if(form.id==='project-requirements-form'){
    const button=form.querySelector('button');button.disabled=true;
    try{const result=await api(basePath(form.dataset.project)+'/requirements',{method:'PUT',body:{text:data.requirements}});if(app.project?.id===form.dataset.project)app.project.requirements=result.text;if(form.isConnected)dialog.close();toast('项目要求已保存，新任务会遵循这些要求。');}catch(error){toast(error.message);}finally{button.disabled=false;}return;
  }
  if(form.id==='branch-form'){
    const button=form.querySelector('button');button.disabled=true;
    try{
      const pid=app.project.id,token=app.routeToken,origin=location.hash;
      const branched=await api(basePath(pid)+'/conversations/'+records.current(app.project)+'/branch',{method:'POST',body:{messageId:form.dataset.id,title:data.title,content:data.content}});
      if(token!==app.routeToken||location.hash!==origin){toast('新分支已保存，可从项目的对话记录继续。');return;}
      dialog.close();history.pushState(null,'',projHash(pid)+'?chat='+branched.conversation.id);await route();
      if(app.project?.id!==pid||records.current(app.project)!==branched.conversation.id||app.view!=='chat')return;
      if(data.model)app.modelSelection.chat=JSON.parse(data.model);app.mode='chat';app.chatMode='chat';persistChat();syncComposer();await send();
    }catch(error){toast(error.message);if(button.isConnected)button.disabled=false;}return;
  }
  if (form.id === 'composer') return send();
  if (form.id === 'settings-form') return saveSettings();
  if (form.id === 'tools-form') {
    if (app.mode === 'code') {
      app.reviewOnly = !!data.reviewOnly;
      app.resumeDraft = !!data.resumeDraft;
    }
    addOns.skill = data.skill || '';
    addOns.plugins = new FormData(form).getAll('plugin');
    addOns.pluginTools = form.toolChoices || {};
    persistChat();
    dialog.close();
    syncComposer();
    return;
  }
  const submit = form.querySelector('button[type=submit],button:not([type])');
  if (submit) submit.disabled = true;
  try {
    if (form.id === 'rename-form') {
      await api(basePath(form.dataset.id), {
        method: 'PATCH',
        body: { title: data.title },
      });
      dialog.close();
      await refreshLibrary();
      return;
    }
    if (form.id === 'category-form') {
      const gid = form.dataset.groupId;
      const assignPid = form.dataset.assignProject;
      const saved = gid
        ? renameCategoryGroup(gid, data.name, data.color)
        : createCategoryGroup(data.name, data.color);
      if (assignPid && saved?.id) assignProjectCategory(assignPid, saved.id);
      dialog.close();
      if (app.route === 'projects') filterProjects($('#search-projects')?.value || '');
      toast(gid ? `已更新分类「${saved.name}」` : assignPid ? `已创建分类「${saved.name}」并移入项目` : `已新建分类「${saved.name}」`);
      return;
    }
    if (form.id === 'project-form') {
      const p = await api('/api/projects', {
        method: 'POST',
        body: { title: data.title.trim() },
      });
      if (data.categoryId && data.categoryId !== UNASSIGNED_GROUP_ID) {
        assignProjectCategory(p.id, data.categoryId);
      }
      dialog.close();
      await bootstrap();
      setRoute(projHash(p.id));
      return;
    }
    if (form.id === 'skill-form')
      await api('/api/skills', { method: 'POST', body: data });
    if (form.id === 'plugin-form')
      await api('/api/plugins'+(form.dataset.id?'/'+encodeURIComponent(form.dataset.id):''), { method: form.dataset.id?'PATCH':'POST', body: {...data,clearKey:data.clearKey==='on'} });
    if (form.id === 'delete-form')
      await api(
        `/api/${form.dataset.kind}/${encodeURIComponent(form.dataset.id)}`,
        {
          method: 'DELETE',
        },
      );
    dialog.close();
    await refreshLibrary();
  } finally {
    if (submit) submit.disabled = false;
  }
}
document.addEventListener('click', (ev) =>
  action(ev).catch((e) => toast(e.message)),
);
document.addEventListener('submit', (ev) =>
  submitForm(ev).catch((e) => toast(e.message)),
);
document.addEventListener('input', (ev) => {
  if(ev.target.id==='asset-search'){app.assetQuery=ev.target.value;renderPanel();}
  if(ev.target.id==='chat-filter'){app.chatFilter=ev.target.value;updateProject(false);}
  if (ev.target.id === 'prompt') {
    app.draft = ev.target.value;
    sizeComposer();
    persistChat();
    $('.send').disabled =
      app.busy || (!app.draft.trim() && !app.attachments.length);
    typingFace();
  }
  if (
    ev.target.name === 'baseUrl' &&
    ev.target.form?.id === 'settings-form' &&
    ev.target.form.elements.apiKey
  ) {
    const current = app.settings[app.settingsTab] || {};
    const different =
      ev.target.value.trim().replace(/\/+$/, '') !== current.baseUrl;
    ev.target.form.elements.apiKey.placeholder =
      different && current.hasKey
        ? '更换地址后，填写对应的新密钥'
        : current.hasKey
          ? '已保存此地址的密钥'
          : '输入服务提供的 API 密钥';
  }
  if (
    ev.target.closest('#project-editor') &&
    ev.target.matches('input,textarea')
  )
    typingFace();
  if (ev.target.id === 'search-projects') filterProjects(ev.target.value);
});
document.addEventListener('change', async (ev) => {
  try {
    if(ev.target.id==='asset-filter'){app.assetFilter=ev.target.value;renderPanel();}
    if(ev.target.dataset.assetSelect){if(ev.target.checked)app.selectedAssets.add(ev.target.dataset.assetSelect);else app.selectedAssets.delete(ev.target.dataset.assetSelect);renderPanel();}
    if(ev.target.id==='task-model') {
      const role=modelRole();
      if(ev.target.value)app.modelSelection[role]=JSON.parse(ev.target.value);else delete app.modelSelection[role];
      persistChat();
      syncModelSelector();
    }
    if (ev.target.name === 'motion') setMotion(ev.target.value);
    if (ev.target.id === 'mode') {
      chooseMode(ev.target.value);
      syncComposer();
    }
    if (ev.target.hasAttribute('data-image-use')) {
      const item = app.attachments[Number(ev.target.dataset.imageUse)];
      if (item) {
        item.fileOnly = ev.target.value === 'file';
        persistChat();
      }
    }
    if (ev.target.id === 'uploads') {
      addFiles(ev.target.files);
      ev.target.value = '';
      syncComposer();
    }
    if (ev.target.id === 'skill-file') {
      const f = ev.target.files[0];
      if (f) $('#skill-form textarea').value = await f.text();
    }
  } catch (e) {
    toast(e.message);
  }
});
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') {
    ev.preventDefault();
    if (commandPalette.isOpen()) commandPalette.close();
    else commandPalette.open();
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'b') {
    const inEditable = ev.target?.matches?.('input, textarea, [contenteditable="true"], .cm-content');
    if (!inEditable && !dialog.open && !commandPalette.isOpen()) {
      ev.preventDefault();
      toggleSidebar();
      return;
    }
  }
  if (
    ev.target.id === 'prompt' &&
    ev.key === 'Enter' &&
    !ev.shiftKey &&
    !ev.isComposing &&
    ev.keyCode !== 229
  ) {
    ev.preventDefault();
    send();
  }
  if (ev.key === 'Escape') {
    if (!dialog.open && $('.panel-expanded')) expandPanel(false);
    toggleMenu(false);
  }
});
$('#sidebar-shade').addEventListener('click', () => toggleMenu(false));
$('#sidebar').addEventListener('click', (ev) => {
  if (ev.target.closest('a, [data-action="new"], [data-action="settings"]')) toggleMenu(false);
});
window.addEventListener('resize', sizeComposer);
dialog.addEventListener('close', () => {
  if (dialogTrigger?.isConnected) dialogTrigger.focus({ preventScroll: true });
  dialogTrigger = null;
});
dialog.addEventListener('click', (ev) => {
  if (ev.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      ev.clientX < r.left ||
      ev.clientX > r.right ||
      ev.clientY < r.top ||
      ev.clientY > r.bottom
    )
      dialog.close();
  }
});
$('#toast')?.addEventListener('click', () => {
  $('#toast')?.classList.remove('show');
  clearTimeout(toast.timeout);
});
document.addEventListener('dragover', (ev) => {
  const comp = ev.target.closest('.composer');
  if (comp) {
    ev.preventDefault();
    comp.classList.add('is-dragover');
  }
});
document.addEventListener('dragleave', (ev) => {
  const comp = ev.target.closest('.composer');
  if (comp && !comp.contains(ev.relatedTarget)) {
    comp.classList.remove('is-dragover');
  }
});
document.addEventListener('drop', (ev) => {
  const comp = ev.target.closest('.composer');
  if (!comp) return;
  comp.classList.remove('is-dragover');
  ev.preventDefault();
  if (app.busy) return;
  addFiles(ev.dataTransfer.files);
});
let typingTimer;
document.addEventListener('focusin', event => { if(event.target.id==='prompt') typingFace(); });
function typingFace() {
  updateCharacter(true);
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => updateCharacter(), 950);
}
const projectQuery = new URLSearchParams(location.search).get('project');
if (projectQuery && !location.hash)
  history.replaceState(null, '', `/${projHash(projectQuery)}`);
addEventListener('hashchange', route);
addEventListener('pagehide', rememberWorkspace);
addEventListener('popstate', () => {
  if (!app.project || !$('.project-shell')) return;
  if (
    panelHash &&
    location.hash === panelHash &&
    history.state?.moshuPanel !== location.hash
  )
    expandPanel(false, false);
  else if (history.state?.moshuPanel === location.hash && smallPanel())
    expandPanel(true, false);
});
syncUserAvatars();
route();
bootstrap()
  .then(() => {
    if (app.route === 'projects') projectLibrary();
    if (app.route === 'extensions') extensionsView();
  })
  .catch((e) => {
    app.bootstrapError = e.message;
    toast(e.message);
    if (app.route === 'home') home();
  });

window.addEventListener('moshu-notify', event => toast(event.detail));
window.addEventListener('moshu-resource-deleted',event=>{const {projectId,id}=event.detail;invalidateSpeechAsset(projectId,id);if(app.project?.id===projectId)void feed.refresh();});

const activeUploads = new Map();
window.addEventListener('moshu-upload', event => {
  const {id,name,progress,done} = event.detail;
  if(done)activeUploads.delete(id);else activeUploads.set(id,{name,progress});
  let status = document.querySelector('#global-upload-progress');
  if(!activeUploads.size){status?.remove();return;}
  if(!status){status=document.createElement('div');status.id='global-upload-progress';status.setAttribute('role','status');document.body.append(status);}
  status.textContent=[...activeUploads.values()].map(item=>item.name+' · 上传 '+item.progress+'%').join(' · ');
});

mountTaskCenter(document.querySelector("#global-task-center"), {api,notify:toast});
