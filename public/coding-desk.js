import { mountSourceBrowser, sourceBrowserMarkup } from './coding-source.js';
import { enterElement } from './motion.js';
import { mountCodingDelivery } from './coding-diagnostics.js';

export function isCodeTask(task) {
  return (
    task.requestedMode === 'code' ||
    task.actionKinds?.includes('code') ||
    task.step === 'code' ||
    task.versionId ||
    task.legacyVersion
  );
}

export function codingDesk(composer, icon, panel) {
  return `<section class="coding-desk" aria-label="编程工作台" data-mobile-view="source">
    <header class="desk-heading"><div><span class="desk-eyebrow">PROJECT WORKSPACE</span><h1>${icon('terminal')}编程工作台</h1></div><span class="desk-workspace-note">阅读源码 · 核对改动 · 交给小枢执行</span></header>
    <nav class="desk-mobile-views" aria-label="编程工作区">
      <button type="button" data-desk-view="source" aria-pressed="true">${icon('files')}工作区</button>
      <button type="button" data-desk-view="agent" aria-pressed="false">${icon('bot')}Agent</button>
      <span class="desk-mobile-mascot" data-mobile-character-slot></span>
    </nav>
    <div class="desk-body">
      <section class="desk-workspace" aria-label="项目工作区">${panel}</section>
      <div class="desk-resizer" role="separator" tabindex="0" aria-label="调整源码与 Agent 的宽度" aria-orientation="vertical" aria-valuemin="26" aria-valuemax="48" aria-valuenow="34"></div>
      <aside class="desk-agent" aria-label="编程任务">
        <header class="desk-agent-heading"><h2>${icon('bot')}小枢 · 编程助手</h2><span id="desk-status" role="status"></span></header>
        <div id="chat-scroll" class="chat-scroll desk-log"><div id="desk-log-empty"><span class="fusion-eyebrow">PAIR CODING</span><strong>一起把想法做出来</strong><p>描述你想做的网页或选中左侧代码交给小枢，改动记录与实时检查都会保留在这里。</p><div class="desk-quick-prompts"><button type="button" data-desk-prompt="帮我梳理当前项目的文件结构与核心功能，并用通俗的话说明。">${icon('list')}梳理现有代码</button><button type="button" data-desk-prompt="请检查当前网页是否存在报错、样式错位或体验问题，并直接修复。">${icon('wrench')}检查并修复问题</button><button type="button" data-desk-prompt="请给当前网页做一轮高级视觉与交互动效升级，兼容桌面与手机端。">${icon('sparkles')}视觉与动效升级</button></div></div><div id="messages"></div><div id="tasks"></div></div>
        <div class="project-compose desk-compose"><div class="desk-input-tools"><div class="desk-compose-mascot" data-desk-character-slot></div><div class="desk-intent-switch" role="group" aria-label="切换工作方式"><button type="button" data-desk-intent="build" aria-pressed="true">${icon('pencil')}编写与修改</button><button type="button" data-desk-intent="review" aria-pressed="false">${icon('eye')}只读审阅</button></div><select id="desk-intent" class="sr-only-select" aria-label="编程工作方式" tabindex="-1"><option value="build">编写与修改</option><option value="review">只读审阅</option></select></div>${composer}</div>
      </aside>
    </div>
  </section>`;
}

const statuses = {
  queued: '排队中',
  running: '执行中',
  done: '已交付',
  failed: '未完成',
  stopped: '已停止',
  cancelled: '已取消',
  uncertain: '待核实',
};
const desks = new WeakMap();

export function syncCodingCharacterDock(root = document.querySelector('.coding-desk')) {
  if (!root) return;
  const stage = document.querySelector('[data-character-stage]');
  const mobileSlot = root.querySelector('[data-mobile-character-slot]');
  const composeSlot = root.querySelector('[data-desk-character-slot]');
  if (!stage || !mobileSlot || !composeSlot) return;
  const dockMobile = matchMedia('(max-width: 960px)').matches && root.dataset.mobileView === 'source';
  const target = dockMobile ? mobileSlot : composeSlot;
  if (stage.parentElement !== target) target.append(stage);
  stage.dataset.mode = dockMobile ? 'compact' : 'work';
}

export function showCodingDeskView(view) {
  const root = document.querySelector('.coding-desk');
  if (!root) return;
  const changed = root.dataset.mobileView !== view;
  root.dataset.mobileView = view;
  root.querySelectorAll('[data-desk-view]').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.deskView === view)),
  );
  syncCodingCharacterDock(root);
  if (changed && matchMedia('(max-width: 960px)').matches)
    enterElement(root.querySelector(view === 'source' ? '.desk-workspace' : '.desk-agent'), { distance: 6, duration: 200 });
}

export function mountCodingDesk(
  root,
  { api, project, signal, setReview, useFile, icon },
) {
  root.querySelector('#panel-content').insertAdjacentHTML('beforebegin', sourceBrowserMarkup(icon));
  const logEmpty = root.querySelector('#desk-log-empty');
  const source = mountSourceBrowser(root, { api, signal, useFile });
  const delivery = mountCodingDelivery(root, {api,signal,icon,
    reveal: async (path,line,scope) => {
      root.closest('.project-shell')?.querySelector('[data-action="desk-source-tab"]')?.click();
      showCodingDeskView('source');
      await source.reveal(path,line,scope);
    },
    repair: (issue,scope) => {
      useFile(issue.path || '', {fromLine:issue.line || 1,toLine:issue.line || 1,text:`本地检查发现：${issue.message}\n检查范围：${scope === 'draft-source' ? '未完成草稿' : '正式版本'}。请定位原因、修复并重新执行相关检查。`});
      showCodingDeskView('agent');
    },
  });
  const separator = root.querySelector('.desk-resizer');
  let agentWidth = 34;
  try { agentWidth = Math.max(26, Math.min(48, Number(localStorage.getItem('moshu:desk-agent-width:v1')) || 34)); } catch {}
  function setWidth(value, save = false) {
    agentWidth = Math.max(26, Math.min(48, value));
    root.style.setProperty('--desk-agent-width', agentWidth + '%');
    separator.setAttribute('aria-valuenow', String(Math.round(agentWidth)));
    if (save) try { localStorage.setItem('moshu:desk-agent-width:v1', String(agentWidth)); } catch {}
  }
  setWidth(agentWidth);
  separator.addEventListener('keydown', (event) => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    setWidth(event.key === 'Home' ? 26 : event.key === 'End' ? 48 : agentWidth + (event.key === 'ArrowLeft' ? 2 : -2), true);
  }, { signal });
  separator.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    separator.setPointerCapture(event.pointerId);
    root.dataset.resizing = 'true';
  }, { signal });
  separator.addEventListener('pointermove', (event) => {
    if (!separator.hasPointerCapture(event.pointerId)) return;
    const rect = root.querySelector('.desk-body').getBoundingClientRect();
    setWidth((rect.right - event.clientX) / rect.width * 100);
  }, { signal });
  const endResize = () => { delete root.dataset.resizing; setWidth(agentWidth, true); };
  separator.addEventListener('lostpointercapture', endResize, { signal });
  separator.addEventListener('pointerup', (event) => { if (separator.hasPointerCapture(event.pointerId)) separator.releasePointerCapture(event.pointerId); }, { signal });
  let followedTask;

  function syncIntentUI(isReview) {
    const sel = root.querySelector('#desk-intent');
    if (sel) sel.value = isReview ? 'review' : 'build';
    root.querySelector('.desk-compose')?.classList.toggle('is-review-mode', Boolean(isReview));
    for (const btn of root.querySelectorAll('[data-desk-intent]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.deskIntent === (isReview ? 'review' : 'build')));
    }
  }

  function update(p, review) {
    const tasks = (p.tasks || []).filter(isCodeTask);
    const task =
      [...tasks].reverse().find((item) => ['running', 'queued'].includes(item.state)) ||
      tasks.at(-1);
    root.querySelector('#desk-status').textContent = task
      ? '最近任务 · ' + (statuses[task.state] || task.state)
      : '随时待命';
    root.querySelector('#desk-status').dataset.state = task?.state || 'idle';
    syncIntentUI(review);
    logEmpty.hidden = Boolean(tasks.length);
    source.updateProject(p);
    delivery.update(p);
    if (
      task &&
      ['running', 'queued'].includes(task.state) &&
      task.id !== followedTask &&
      !root.closest('.panel-expanded') &&
      matchMedia('(max-width: 960px)').matches
    )
      showCodingDeskView('agent');
    followedTask = task?.id;
  }

  root.querySelector('.desk-mobile-views').addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('[data-desk-view]');
      if (button) showCodingDeskView(button.dataset.deskView);
    },
    { signal },
  );
  root.querySelector('#desk-intent').addEventListener(
    'change',
    (event) => {
      const isReview = event.target.value === 'review';
      syncIntentUI(isReview);
      setReview(isReview);
    },
    { signal },
  );
  root.querySelector('.desk-intent-switch')?.addEventListener(
    'click',
    (event) => {
      const btn = event.target.closest('[data-desk-intent]');
      if (!btn) return;
      const isReview = btn.dataset.deskIntent === 'review';
      syncIntentUI(isReview);
      setReview(isReview);
    },
    { signal },
  );
  logEmpty?.addEventListener(
    'click',
    (event) => {
      const btn = event.target.closest('[data-desk-prompt]');
      if (!btn) return;
      const promptEl = root.querySelector('#prompt');
      if (promptEl) {
        promptEl.value = btn.dataset.deskPrompt || '';
        promptEl.dispatchEvent(new Event('input', { bubbles: true }));
        promptEl.focus();
      }
    },
    { signal },
  );

  desks.set(root, update);
  root._revealFile = async (path, line = 1) => {
    root.closest('.project-shell')?.querySelector('[data-action="desk-source-tab"]')?.click();
    showCodingDeskView('source');
    await source.reveal(path, line, 'source');
  };
  update(project, false);
  syncCodingCharacterDock(root);
  const mobileMq = matchMedia('(max-width: 960px)');
  const onMq = () => syncCodingCharacterDock(root);
  mobileMq.addEventListener('change', onMq, { signal });
  requestAnimationFrame(() => { if (!signal.aborted && root.isConnected) syncCodingCharacterDock(root); });
  void import('./fusion/code.js').then(({mountCodeWorkspace}) => { if (!signal.aborted && root.isConnected) mountCodeWorkspace(root, project.id); });
}

export function revealCodingFile(path, line = 1) {
  const root = document.querySelector('.coding-desk');
  return root?._revealFile?.(path, line);
}

export function refreshCodingDesk(project, review) {
  const root = document.querySelector('.coding-desk');
  desks.get(root)?.(project, review);
}
