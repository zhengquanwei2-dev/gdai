import { mountWorkflowCanvas } from './fusion/workflow.js';
import { openAssetPicker } from './fusion/fusion.js';
import { mountWorkflowAssistant, assistantReport } from './workflow-assistant.js';
import { workflowProgress } from './workflow-progress.js';
import { workflowValidationIssues } from './workflow-validation.js';
import { bindWorkflowParameters, resolveWorkflowParameters } from './workflow-parameters.js';
import { openMaskEditor } from './workflow-mask.js';
import { isComfyWorkflow } from './workflow-import.js';
import { auditAgentGraph, isImageOutput } from './workflow-audit.js';
import {
  inputSchema,
  defaultValue,
  addGraphNode,
  canConnect,
  disconnect,
  removeGraphNode,
  wirePath,
  basicFields,
  findWorkflowNodes,
  arrangeWorkflowNodes,
  reconcileWorkflowCanvas,
} from './workflow-graph.js';
import {
  readLegacyBoards,
  savedChannelWorkflows,
  nodeTitle,
  linked,
  promptSlot,
  layoutGraph,
  workflowNodeSize,
  workflowBounds,
  downloadJson,
} from './workflow-data.js';
import {
  packWorkflow,
  unpackWorkflow,
  boardMedia,
} from './workflow-package.js';

const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const icon = (n) =>
  '<svg aria-hidden="true" class="icon"><use href="/vendor/lucide/icons.svg#' +
  n +
  '"></use></svg>';
const btn = (op, label, ic = '') =>
  '<button type="button" class="wf-btn" data-wf-op="' +
  op +
  '">' +
  (ic ? icon(ic) : '') +
  esc(label) +
  '</button>';
const fields = {
  value: '数值',
  width: '宽度',
  height: '高度',
  steps: '步数',
  seed: '随机种子',
  cfg: '提示词强度',
  denoise: '重绘强度',
  ckpt_name: '模型文件',
  text: '文本',
  prompt: '提示词',
  positive: '正向提示词',
  negative: '反向提示词',
  negative_prompt: '反向提示词',
  system_prompt: '系统提示词',
  instruction: '处理要求',
  instructions: '处理要求',
  description: '描述',
  caption: '图片描述',
  notes: '补充说明',
  content: '内容',
  message: '消息内容',
  title: '标题',
  clip: '文本编码器',
  vae: '图像编解码器',
  image1: '参考图 1',
  image2: '参考图 2',
  image3: '参考图 3',
  image: '图片文件',
  filename_prefix: '文件名前缀',
  batch_size: '图片数量',
  sampler_name: '采样器',
  scheduler: '调度器',
};
const workflowTask = (t) => t && (!t.requestedMode || t.requestedMode === 'comfy' || t.actionKinds?.includes('comfy'));
const active = (t) => workflowTask(t) && ['queued', 'running'].includes(t.state);
const pic = (a) => /^image\/(png|jpeg|webp)$/.test(a.mime);
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function defaultWorkflow(graph) {
  const target = promptSlot(graph);
  return target?.id || Object.keys(graph)[0];
}
function safePosition(p) {
  return Number.isFinite(p?.x) && Number.isFinite(p?.y);
}
function normalizePositions(positions) {
  const entries = Object.entries(positions);
  if (!entries.length) return {};
  const minX = Math.min(...entries.map(([, p]) => p.x)),
    minY = Math.min(...entries.map(([, p]) => p.y));
  return Object.fromEntries(
    entries.map(([id, p]) => [
      id,
      { x: p.x - minX + 24, y: p.y - minY + 24 },
    ]),
  );
}
function graphView(nodes, edges, positions, selected, zoom) {
  if (!nodes.length) return '<div class="wf-blank">这张画布还没有节点。</div>';
  const { width, height } = workflowBounds(positions);
  const paths = edges
    .filter(([a, b]) => positions[a] && positions[b])
    .map(([a, b]) => {
      return (
        '<path data-wf-from="' +
        esc(a) +
        '" data-wf-to="' +
        esc(b) +
        '" d="' +
        wirePath(positions[a], positions[b]) +
        '"/>'
      );
    })
    .join('');
  const cards = nodes
    .map(({ id, title, subtitle, kind }) => {
      const pos = positions[id];
      return (
        '<button type="button" class="wf-node ' +
        (id === selected ? 'wf-selected' : '') +
        '" data-wf-node="' +
        esc(id) +
        '" style="left:' +
        pos.x +
        'px;top:' +
        pos.y +
        'px" aria-pressed="' +
        (id === selected) +
        '" title="' +
        esc(title + (subtitle !== title ? '\n' + subtitle : '')) +
        '"><i class="wf-pin wf-in"></i><i class="wf-pin wf-out"></i><span class="wf-node-mark ' +
        esc(kind || '') +
        '"></span><strong>' +
        esc(title) +
        '</strong><small>' +
        esc(subtitle) +
        '</small></button>'
      );
    })
    .join('');
  return (
    '<div class="wf-space" style="width:' +
    width * zoom +
    'px;height:' +
    height * zoom +
    'px"><div class="wf-sheet" style="width:' +
    width +
    'px;height:' +
    height +
    'px;transform:scale(' +
    zoom +
    ')"><svg aria-hidden="true" class="wf-wires" width="' +
    width +
    '" height="' +
    height +
    '">' +
    paths +
    '</svg>' +
    cards +
    '</div></div>'
  );
}

export function mountWorkflowEditor(root, ctx) {
  const projectId = ctx.project.id,
    storeKey = 'moshu:workflow-editor:v1:' + projectId,
    base = '/api/projects/' + encodeURIComponent(projectId);
  const draft = structuredClone(ctx.draft?.data ?? load(storeKey, {}));
  draft.edits ??= {};
  draft.layouts ??= {};
  draft.imported ??= [];
  draft.refs ??= {};
  draft.legacyText ??= {};
  draft.boards ??= [];
  let project = ctx.project,
    workflows = [],
    boards = [],
    status = { online: false },
    wf = null,
    board = null,
    graph = null,
    positions = {},
    selected = '',
    zoom = 0.86,
    fitView = true;
  let expanded = false,
    resizeFrame,
    returnFocus,
    bodyOverflow;
  const selectedNodes = new Set();
  let searchMatches = [], searchCursor = -1;
  let importSource = null;
  const inertSiblings = new Map();
  let job = null,
    runBusy = false,
    timer,
    closed = false,
    serial = 0,
    liveUrl = '',
    legacyBlob = null,
    drag = null,
    ignoreClick = false,
    requestId = draft.pendingRequest || '',
    userIntent = true;
  const schemas = Object.create(null),
    requests = new Map();
  let schemaGeneration = 0;
  const library = new Map(), librarySaves = new Map();
  let libraryReady = false, libraryError = '', libraryLoading = false, librarySelection = 0;
  let past = [],
    future = [],
    previous = null,
    maskClose,
    textDialog,
    linkDrag,
    linkMenu,
    selectionToken = 0;
  const $ = (s) => root.querySelector(s);
  const advanced = () => draft.viewMode === 'advanced' || !!board;
  function capture() {
    return JSON.stringify({
      graph,
      positions,
      refs: wf ? refs() : {},
      selected,
    });
  }
  function captureChange() {
    if (!graph) return;
    const now = capture();
    if (previous && previous !== now) {
      past.push(previous);
      if (past.length > 40) past.shift();
      future = [];
    }
    previous = now;
  }
  function restore(source, dest) {
    if (!source.length || !wf) return;
    dest.push(capture());
    const next = JSON.parse(source.pop());
    graph = next.graph;
    positions = next.positions;
    selected = next.selected;
    selectedNodes.clear(); if (selected) selectedNodes.add(selected);
    draft.refs[wf.id] = next.refs;
    draft.layouts[wf.id] = positions;
    draft.edits[wf.id] = graph;
    previous = capture();
    refreshImportIssues();
    commit();
    draw();
    renderFields();
    renderNode();
  }
  async function schema(type) {
    if (schemas[type]) return schemas[type];
    const generation = schemaGeneration, key = generation + ':' + type;
    if (!requests.has(key))
      requests.set(
        key,
        ctx
          .api(
            '/studio/comfy/remote/' +
              encodeURIComponent(projectId) +
              '/object_info/' +
              encodeURIComponent(type).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase()),
          )
          .then((data) => {
            if (!data[type]) throw Error('远端缺少节点定义 ' + type);
            if (generation === schemaGeneration) schemas[type] = data[type];
            return data[type];
          })
          .finally(() => requests.delete(key)),
      );
    return requests.get(key);
  }
  async function loadSpecs() {
    if (!graph || !status.online) return;
    const key = ++selectionToken;
    const types = [...new Set([...Object.values(graph).map(n => n.class_type),
      ...(wf?.assistant?.requirements || []).map(r => r.kind === 'node' ? r.name : r.kind === 'model' ? r.loader : '').filter(Boolean)])];
    await Promise.allSettled(
      types.map(schema),
    );
    if (!closed && key === selectionToken && graph) {
      if (refreshImportIssues()) commit();
      renderFields();
      renderNode();
      paintNodeProgress();
    }
  }
  async function currentDefinitions() {
    const generation = ++schemaGeneration;
    const defs = await ctx.api('/studio/comfy/remote/' + encodeURIComponent(projectId) + '/object_info');
    if (!defs || typeof defs !== 'object' || Array.isArray(defs) || !Object.keys(defs).length)
      throw Error('未能读取 ComfyUI 节点清单，请检查连接后重新导入。');
    if (closed || generation !== schemaGeneration) return defs;
    for (const type of Object.keys(schemas)) delete schemas[type];
    Object.assign(schemas, defs);
    status.online = true;
    status.nodeTypes = Object.keys(defs);
    renderNet();
    return defs;
  }
  async function checkImportedWorkflow() {
    const item = wf;
    const snapshot = JSON.stringify([graph, refs()]);
    let defs;
    try { defs = await currentDefinitions(); }
    catch (error) {
      if (!closed && wf === item) {
        item.importCheck.issues = ['资源核对失败，请检查连接后重试。' + error.message];
        commit();
        renderFields();
      }
      throw error;
    }
    if (closed || wf !== item || snapshot !== JSON.stringify([graph, refs()])) return false;
    refreshImportIssues();
    commit();
    renderFields();
    renderNode();
    paintNodeProgress();
    return !item.importCheck.issues.length;
  }
  function validationIssues() {
    return workflowValidationIssues(graph, schemas, [
      ...(wf?.importCheck?.issues || []), ...(wf?.assistant?.issues || []),
    ]);
  }
  function problemMarkup(issue, link = false) {
    return '<li>' + (link && issue.nodeId ? '<button type="button" class="wf-problem-link" data-wf-problem="' +
      esc(issue.nodeId) + '">' + icon('locate-fixed') + esc(nodeTitle(graph[issue.nodeId])) + ' · #' + esc(issue.nodeId) +
      '</button>' : '') + '<p><strong>原因：</strong>' + esc(issue.reason) + '</p><p><strong>解决方法：</strong>' + esc(issue.solution) + '</p></li>';
  }
  function nodeProblems() {
    const issues = validationIssues().filter(issue => issue.nodeId === selected);
    const state = progressView();
    if (state.failedNodeId === selected) issues.push({ nodeId: selected,
      reason: '上次运行失败：' + state.message,
      solution: '根据执行错误检查此节点的参数、连接和模型是否兼容，修改后重新运行。若提示显存不足，可降低图片尺寸或更换较小模型。' });
    return issues.length ? '<strong class="wf-problem-title">此节点需要处理 ' + issues.length + ' 项问题</strong><ul>' +
      issues.map(issue => problemMarkup(issue)).join('') + '</ul>' : '';
  }
  function refreshValidationUi() {
    const report = $('[data-wf-validation-report]');
    if (report) report.innerHTML = importReport();
    const errors = $('[data-wf-node-errors]');
    if (errors) { errors.innerHTML = nodeProblems(); errors.hidden = !errors.innerHTML; }
    paintNodeProgress();
  }
  function importReport() {
    const check = wf?.importCheck;
    if (!check) return '';
    const issues = validationIssues(), notes = check.conversionNotes || [];
    return '<div class="wf-agent-report" data-wf-import-report role="status"><p>' +
      (issues.length ? '运行前需要处理 ' + issues.length + ' 项问题，点击可定位节点。' : '节点、连线与当前资源检查通过，运行时会再次核对。') +
      '</p>' + (issues.length ? '<ul class="wf-problem-list">' + issues.map(issue => problemMarkup(issue, true)).join('') + '</ul>' : '') +
      (notes.length ? '<details class="wf-import-notes"><summary>导入说明</summary><ul>' + notes.map(note => '<li>' + esc(note) + '</li>').join('') + '</ul></details>' : '') +
      '</div>' + btn(wf.assistant ? 'assistant-check' : 'import-check', '重新核对资源', 'refresh-cw') +
      (wf.original ? btn('export-original', '下载原始 JSON', 'download') : '');
  }
  function setMode(mode) {
    draft.viewMode = mode;
    fitView = true;
    commit();
    draw();
    renderFields();
    renderNode();
    if (mode === 'advanced') void loadSpecs();
  }
  const commit = () => {
    if (libraryReady && !closed) queueLibrarySave();
    ctx.saveDraft?.(draft);
    try {
      localStorage.setItem(storeKey, JSON.stringify(draft));
    } catch {
      ctx.notify('浏览器存储已满，请导出工作流保存编辑。');
    }
  };
  root.innerHTML =
    '<section class="wf-editor"><div class="wf-title"><div class="wf-title-main"><div class="wf-title-row"><h1>工作流画布</h1><span class="wf-network" data-wf-net>正在连接 ComfyUI</span></div><span class="wf-head-sep" aria-hidden="true"></span><div class="wf-character-slot" data-character-slot></div></div><div class="wf-head-tools"><div class="wf-mode-switch" role="group" aria-label="画布视图模式">' +
    btn('basic', '基础') +
    btn('advanced', '进阶') +
    '</div><span class="wf-head-sep" aria-hidden="true"></span>' +
    btn('new', '新建', 'plus') +
    btn('import', '导入', 'file-input') +
    btn('export', '导出包', 'download') +
    btn('export-api', 'API JSON') +
    '</div></div><section class="wf-import-feedback" data-wf-import-feedback role="status" hidden><div><strong data-wf-import-heading></strong><p data-wf-import-detail></p></div>' +
    btn('import', '重新选择文件', 'file-input') + btn('download-import-source', '下载原始文件', 'download') + btn('dismiss-import', '关闭提示', 'x') +
    '</section><section class="wf-agent" data-wf-assistant></section><p data-wf-recipe-note role="status" hidden></p><div class="wf-canvas-panel"><div class="wf-canvas-chrome"><div class="wf-selector"><label><span>工作流</span><select data-wf-select aria-label="选择工作流"></select></label><div class="wf-library-inline"><span data-wf-library-status role="status">读取中…</span>' +
    btn('library-retry', '重试保存', 'refresh-cw') + btn('library-copy', '另存副本', 'copy') +
    '</div><div class="wf-zoom">' +
    btn('smaller', '−') +
    '<span data-wf-scale></span>' +
    btn('larger', '+') +
    btn('fit', '适应') +
    btn('layout', '整理') +
    btn('canvas-expand', '全屏', 'maximize-2') +
    '</div></div><div class="wf-find-bar"><label class="wf-find-input">' + icon('search') + '<input data-wf-find placeholder="查找节点名称、类型或 #编号" aria-label="查找画布节点"></label><span data-wf-find-count role="status"></span>' + btn('find-next', '下一个') + btn('readable', '可读大小') +
    '<span class="wf-find-spacer"></span><span data-wf-ready role="status"></span><button type="button" class="wf-run" data-wf-op="run-top">' + icon('play') + '运行工作流</button></div><div class="wf-edit-tools" data-wf-edit-tools><input data-wf-new-type aria-label="搜索节点类型" placeholder="输入节点类型添加…" list="wf-node-catalog"><datalist id="wf-node-catalog"></datalist>' +
    btn('add', '添加', 'plus') +
    btn('node-settings', '参数', 'sliders-horizontal') +
    btn('delete', '移除', 'trash-2') +
    '<span class="wf-tool-sep" aria-hidden="true"></span>' +
    btn('undo', '撤销') +
    btn('redo', '重做') +
    btn('align-left', '左对齐') + btn('align-top', '顶对齐') + '<span class="wf-selection-hint" data-wf-selection>Shift 多选 · 方向键微调</span>' +
    '</div></div><div class="wf-board" data-wf-board tabindex="0" aria-label="工作流节点画布"><p class="wf-blank">正在读取画布…</p></div><div data-wf-job role="status"></div></div><div class="wf-content"><div data-wf-fields></div><div data-wf-node-panel></div></div><div data-wf-results></div><input type="file" hidden data-wf-file accept=".json,application/json"></section>';
  $('[data-wf-op="smaller"]').setAttribute('aria-label', '缩小节点');
  $('[data-wf-op="larger"]').setAttribute('aria-label', '放大节点');
  $('[data-wf-op="canvas-expand"]').setAttribute('aria-expanded', 'false');
  root.dispatchEvent(new Event('moshu-character-slot-ready', { bubbles: true }));
  const closeAssistant = mountWorkflowAssistant(root, {
    base, getGraph: () => graph, graphView, esc, icon,
    getWorkflow: async () => {
      if (!wf || !draft.imported.some(item => item.id === wf.id)) return null;
      await queueLibrarySave(wf, true);
      const slot = librarySaves.get(wf.id);
      if (slot?.error || slot?.pending || slot?.running) throw Error('请先完成当前工作流保存，再参考它进行修改。');
      return {workflowId:wf.id, baseRevision:wf.libraryRevision};
    },
    onApplied: async () => { await boot(true); },
    onMascotActivity: ctx.onMascotActivity,
    async save({name,json,bindings,assistant,draftId}) {
      let item=draft.imported.find(item=>draftId&&item.assistantDraftId===draftId);
      if(!item){item={id:crypto.randomUUID(),name,json,assistant,assistantDraftId:draftId};draft.imported.push(item);workflows.push(item);}
      draft.refs[item.id] = bindings;
      draft.viewMode = 'advanced';
      userIntent = false;
      select('flow:' + item.id);
      await queueLibrarySave(item, true);
      const slot = librarySaves.get(item.id);
      if(slot?.error) throw Error(slot.error);
    }
  });
  async function checkAssistant() {
    const item = wf;
    if (!item?.assistant) return true;
    const current = JSON.stringify([graph,refs()]);
    const checked = await ctx.api(base + '/workflow-assistant/check', {
      method:'POST', body:{graph,bindings:refs(),requirements:item.assistant.requirements},
    });
    if (closed || wf !== item || current !== JSON.stringify([graph,refs()])) return false;
    const inspected = checked.inspected || {};
    status.online = true;
    status.nodeTypes = [...new Set([...(status.nodeTypes || []).filter(type => !Object.hasOwn(inspected,type)), ...Object.keys(inspected).filter(type => inspected[type])])];
    renderNet();
    Object.assign(item.assistant,{issues:checked.issues,notes:checked.notes});
    if (item.importCheck) Object.assign(item.importCheck, { issues: checked.issues, notes: checked.notes });
    commit();
    renderFields();
    renderNode();
    paintNodeProgress();
    return !checked.issues.length;
  }
  function notice(msg) {
    if (!closed) ctx.notify(msg);
  }
  function renderLibraryStatus() {
    if (closed) return;
    const slot = wf && librarySaves.get(wf.id), el = $('[data-wf-library-status]');
    const imported = wf && draft.imported.some(w => w.id === wf.id);
    const message = libraryLoading ? '正在打开工作流…' : slot?.error || libraryError ||
      (slot?.running || slot?.pending ? '正在保存到工作流库…' :
      imported ? (!Object.keys(graph || {}).length ? '添加节点后自动保存' :
        library.has(wf.id) ? '已永久保存 · 编辑会自动同步' : '等待保存到工作流库') :
      wf ? '内置模板 · 修改后可保存副本' : '上传的工作流会自动保存');
    el.textContent = message;
    el.dataset.error = slot?.error || libraryError ? 'true' : 'false';
    const retry = $('[data-wf-op="library-retry"]');
    retry.hidden = !(slot?.error || libraryError);
    retry.disabled = !!slot?.running || libraryLoading;
    $('[data-wf-op="library-copy"]').disabled = !graph || !Object.keys(graph).length || libraryLoading;
    $('[data-wf-select]').disabled = libraryLoading || (!workflows.length && !boards.length);
  }
  function librarySnapshot(item = wf) {
    if (!item || !draft.imported.some(w => w.id === item.id)) return null;
    const value = item === wf ? graph : draft.edits[item.id] || item.json;
    if (!value || !Object.keys(value).length) return null;
    return structuredClone({
      id: item.id, name: item.name, projectId, graph: value,
      positions: item === wf ? positions : draft.layouts[item.id] || {},
      bindings: draft.refs[item.id] || {},
      original: item.original,
      metadata: { assistant: item.assistant, importCheck: item.importCheck, parameterBindings:item.parameterBindings, assistantDraftId:item.assistantDraftId,
        requiredReferenceNodes: item.requiredReferenceNodes,
        missingMedia: (item.missingMedia || []).filter(m => !(draft.refs[item.id] || {})[typeof m === 'string' ? m : m.nodeId]) },
    });
  }
  function queueLibrarySave(item = wf, immediate = false) {
    const body = librarySnapshot(item);
    if (!body) { renderLibraryStatus(); return; }
    let slot = librarySaves.get(item.id);
    if (!slot) {
      slot = { item, revision: item.libraryRevision ?? library.get(item.id)?.revision ?? 0 };
      librarySaves.set(item.id, slot);
    }
    const signature = JSON.stringify(body);
    if (signature !== slot.signature) {
      slot.signature = signature;
      slot.pending = body;
      item.libraryPending = true;
      // A revision conflict needs a deliberate retry or a separate copy.
      if (!slot.conflict) slot.error = '';
    }
    clearTimeout(slot.timer);
    if (immediate) return flushLibrarySave(slot);
    if (slot.pending && !slot.error) slot.timer = setTimeout(() => void flushLibrarySave(slot), 400);
    renderLibraryStatus();
  }
  async function flushLibrarySave(slot) {
    clearTimeout(slot.timer);
    if (slot.running || !slot.pending || slot.conflict) return;
    slot.running = true;
    slot.error = '';
    renderLibraryStatus();
    try {
      while (slot.pending) {
        const body = slot.pending;
        const saved = await ctx.api('/api/workflows', {
          method: 'POST', body: { ...body, revision: slot.revision, response: 'summary' },
        });
        slot.revision = saved.revision;
        slot.item.libraryRevision = saved.revision;
        library.set(saved.id, saved);
        if (slot.pending === body) {
          slot.pending = null;
          delete slot.item.libraryPending;
        }
        // Record acknowledgements in this project's journal as well.
        ctx.saveDraft?.(draft);
        try { localStorage.setItem(storeKey, JSON.stringify(draft)); } catch {}
      }
    } catch (error) {
      slot.conflict = error.status === 409;
      slot.error = slot.conflict
        ? '工作流库已有较新版本，当前修改已留在项目中；请保存副本。'
        : '工作流库尚未保存：' + error.message;
      notice(slot.error);
    } finally {
      slot.running = false;
      renderLibraryStatus();
    }
  }
  async function chooseWorkflow(key) {
    let target = workflows.find(w => 'flow:' + w.id === key);
    if (!target && !boards.some(b => 'board:' + b.id === key)) {
      target = workflows[0];
      key = target ? 'flow:' + target.id : '';
    }
    const token = ++librarySelection;
    if (!target?.libraryStub) { select(key); return; }
    libraryLoading = true;
    renderLibraryStatus();
    try {
      const saved = await ctx.api('/api/workflows/' + encodeURIComponent(target.id));
      if (closed || token !== librarySelection) return;
      const restored = await unpackWorkflow(saved.packet, { project, upload, name: saved.name });
      if (closed || token !== librarySelection) return;
      Object.assign(target, saved.metadata || {}, {
        json: restored.graph, original: restored.original, libraryRevision: saved.revision, libraryStub: false,
      });
      library.set(saved.id, saved);
      draft.refs[target.id] = restored.bindings;
      draft.layouts[target.id] = restored.positions;
      delete draft.edits[target.id];
      const previousIndex = draft.imported.findIndex(w => w.id === target.id);
      if (previousIndex < 0) draft.imported.push(target);
      else draft.imported[previousIndex] = target;
      if (saved.missingMedia?.length) {
        target.requiredReferenceNodes = [...new Set([...(target.requiredReferenceNodes || []),
          ...saved.missingMedia.map(m => typeof m === 'string' ? m : m.nodeId).filter(Boolean)])];
        notice('工作流已打开，但有原素材缺失，请重新选择后运行。');
      }
      select(key);
    } catch (error) {
      notice('无法打开工作流：' + error.message);
      options();
    } finally {
      if (token === librarySelection) {
        libraryLoading = false;
        renderLibraryStatus();
      }
    }
  }
  function renderNet() {
    const el = $('[data-wf-net]');
    el.textContent = status.online
      ? ['ComfyUI 已连接', status.templateError].filter(Boolean).join(' · ')
      : status.error || '正在连接 ComfyUI';
    el.classList.toggle('wf-online', !!status.online);
  }
  function options() {
    const list = $('[data-wf-select]');
    const optionList = (items) => items
      .map(
        (w) =>
          '<option value="' +
          esc('flow:' + w.id) +
          '">' +
          esc(w.name) +
          '</option>',
      )
      .join('');
    const builtins = workflows.filter(w => !library.has(w.id) && !draft.imported.some(i => i.id === w.id));
    const personal = workflows.filter(w => !builtins.includes(w));
    const opts = (builtins.length ? '<optgroup label="内置工作流">' + optionList(builtins) + '</optgroup>' : '') +
      (personal.length ? '<optgroup label="我的工作流 · 所有项目可用">' + optionList(personal) + '</optgroup>' : '');
    const older = boards
      .map(
        (b) =>
          '<option value="' +
          esc('board:' + b.id) +
          '">' +
          esc(b.title || '未命名画布') +
          '</option>',
      )
      .join('');
    list.innerHTML =
      opts +
      (older
        ? '<optgroup label="此前保存的画布">' + older + '</optgroup>'
        : '');
    list.disabled = !opts && !older;
    if (list.disabled)
      list.innerHTML = '<option value="">暂无可选工作流</option>';
    list.value = board ? 'board:' + board.id : wf ? 'flow:' + wf.id : '';
    renderLibraryStatus();
  }
  function select(key) {
    serial++;
    fitView = true;
    selectedNodes.clear();
    searchMatches = []; searchCursor = -1;
    if ($('[data-wf-find]')) $('[data-wf-find]').value = '';
    releaseMedia();
    board = key?.startsWith('board:')
      ? boards.find((b) => 'board:' + b.id === key)
      : null;
    wf = board
      ? null
      : workflows.find((w) => 'flow:' + w.id === key) || workflows[0];
    if (wf) {
      graph = draft.edits[wf.id] || structuredClone(wf.json);
      positions = normalizePositions({
        ...layoutGraph(graph),
        ...Object.fromEntries(
          Object.entries(draft.layouts[wf.id] || {}).filter(
            ([id, p]) => Object.hasOwn(graph, id) && safePosition(p),
          ),
        ),
      });
      draft.layouts[wf.id] = positions;
      selected = defaultWorkflow(graph);
    } else if (board) {
      graph = null;
      const saved = draft.layouts['board:' + board.id] || {};
      positions = normalizePositions(
        Object.fromEntries(
          board.nodes.map((n, i) => [
            n.id,
            safePosition(saved[n.id])
              ? saved[n.id]
              : safePosition(n.position)
                ? n.position
                : { x: 24 + (i % 4) * 280, y: 24 + Math.floor(i / 4) * 132 },
          ]),
        ),
      );
      draft.layouts['board:' + board.id] = positions;
      selected = board.nodes[0]?.id || '';
    } else {
      graph = null;
      positions = {};
      selected = '';
    }
    draft.current = board ? 'board:' + board.id : wf ? 'flow:' + wf.id : '';
    past = [];
    future = [];
    previous = graph ? capture() : null;
    if (wf && library.has(wf.id) && !wf.libraryPending && !librarySaves.has(wf.id)) {
      const snapshot = librarySnapshot(wf);
      if (snapshot) librarySaves.set(wf.id, { item: wf,
        revision: wf.libraryRevision ?? library.get(wf.id).revision,
        signature: JSON.stringify(snapshot) });
    }
    commit();
    options();
    draw();
    renderFields();
    renderNode();
    renderJob();
    renderResults();
    void loadSpecs();
  }
  function releaseMedia() {
    if (liveUrl) URL.revokeObjectURL(liveUrl);
    liveUrl = '';
    legacyBlob = null;
  }
  let flowCanvas;
  function getFlowCanvas() {
    return flowCanvas ||= mountWorkflowCanvas($('[data-wf-board]'), {
      onRender(){paintNodeProgress();},
      onMove(moved, id, picked) {
        Object.assign(positions, moved);
        fitView = false;
        selected = id; selectedNodes.clear(); picked.forEach(key => selectedNodes.add(key));
        draft.layouts[wf?.id || 'board:' + board.id] = positions;
        captureChange(); commit(); draw(); renderNode();
      },
      onConnect(from, to) { finishWire(from, to); },
      onViewport(value, manual) { zoom = value; if(manual) fitView = false; const label = $('[data-wf-scale]'); if(label) label.textContent = Math.round(value * 100) + '%'; },
    });
  }
  function draw() {
    const view = $('[data-wf-board]');
    const isAdvanced = advanced();
    root.querySelector('.wf-editor').classList.toggle('wf-basic', !isAdvanced);
    for (const op of ['basic', 'advanced']) {
      const b = $('[data-wf-op="' + op + '"]');
      b.setAttribute(
        'aria-pressed',
        String(isAdvanced === (op === 'advanced')),
      );
      b.disabled = !!board && op === 'basic';
    }
    $('[data-wf-edit-tools]').hidden = !isAdvanced || !graph;
    $('[data-wf-op="undo"]').disabled = !past.length;
    $('[data-wf-op="redo"]').disabled = !future.length;
    $('[data-wf-op="delete"]').disabled = !selected;
    $('[data-wf-op="node-settings"]').disabled = !selected;
    $('[data-wf-op="add"]').disabled = !status.online;
    if (!graph) { $('[data-wf-op="run-top"]').disabled = true; $('[data-wf-ready]').textContent = '选择可运行工作流后开始'; }
    $('[data-wf-op="layout"]').disabled = !graph || !Object.keys(graph).length;
    const sx = view.scrollLeft,
      sy = view.scrollTop;
    let nodes = [],
      edges = [];
    if (graph) {
      nodes = Object.entries(graph).map(([id, n]) => ({
        id,
        title: nodeTitle(n),
        subtitle: '#' + id + ' · ' + n.class_type,
        kind:
          n.class_type === 'SaveImage'
            ? 'wf-gold'
            : n.class_type === 'KSampler'
              ? 'wf-lilac'
              : '',
      }));
      edges = Object.entries(graph).flatMap(([id, n]) =>
        Object.values(n.inputs)
          .filter((v) => linked(v, graph))
          .map((v) => [String(v[0]), id]),
      );
    } else if (board) {
      nodes = board.nodes.map((n) => ({
        id: n.id,
        title: n.title || n.type,
        subtitle: n.type,
      }));
      edges = (board.connections || []).map((c) => [c.fromNodeId, c.toNodeId]);
    }
    if (fitView && nodes.length) {
      const { width, height } = workflowBounds(positions);
      zoom = Math.min(1, Math.max(1, view.clientWidth - 16) / width,
        Math.max(1, view.clientHeight - 16) / height);
      // Basic mode keeps step titles legible; large graphs remain scrollable.
      if (!isAdvanced && !expanded) zoom = Math.max(0.7, zoom);
    }
    getFlowCanvas().render({ nodes, edges, positions, selected, selectedIds: [...selectedNodes.size ? selectedNodes : new Set([selected])], fit: fitView, workflowKey: wf?.id || board?.id || '', editable: isAdvanced && !!graph });
    for (const id of selectedNodes) if (!positions[id]) selectedNodes.delete(id);
    if (!selectedNodes.size && selected) selectedNodes.add(selected);
    for (const card of view.querySelectorAll('[data-wf-node]')) {
      const picked = selectedNodes.has(card.dataset.wfNode);
      card.classList.toggle('wf-multi-selected', picked && card.dataset.wfNode !== selected);
      card.setAttribute('aria-pressed', String(picked));
      card.classList.toggle('wf-search-match', searchMatches.includes(card.dataset.wfNode));
    }
    $('[data-wf-selection]').textContent = selectedNodes.size > 1 ? '已选 ' + selectedNodes.size + ' 个节点 · 方向键移动' : 'Shift 点击多选 · 方向键移动';
    for (const op of ['align-left', 'align-top']) $('[data-wf-op="' + op + '"]').disabled = selectedNodes.size < 2;

    $('[data-wf-scale]').textContent = (zoom < 0.1 ? (zoom * 100).toFixed(1) : Math.round(zoom * 100)) + '%';
    paintNodeProgress();
  }
  function locateNode(id) {
    if (!positions[id]) return;
    selected = id; selectedNodes.clear(); selectedNodes.add(id);
    fitView = false; zoom = Math.max(zoom, 0.85);
    draw(); renderNode();
    const node = [...$('[data-wf-board]').querySelectorAll('[data-wf-node]')].find(node => node.dataset.wfNode === id);
    flowCanvas?.locate(id);
    node?.focus({ preventScroll: true });
  }
  function fitCanvas() {
    fitView = true;
    draw();
  }
  function setExpanded(value) {
    const panel = $('.wf-canvas-panel'), button = $('[data-wf-op="canvas-expand"]');
    if (expanded === value) return;
    expanded = value;
    panel.classList.toggle('is-expanded', value);
    button.innerHTML = icon(value ? 'minimize-2' : 'maximize-2') + (value ? '返回工作区' : '放大画布');
    button.setAttribute('aria-expanded', String(value));
    if (value) {
      returnFocus = document.activeElement;
      bodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      for (let branch = panel; branch.parentElement; branch = branch.parentElement) {
        for (const sibling of branch.parentElement.children) {
          if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
          inertSiblings.set(sibling, sibling.inert);
          sibling.inert = true;
        }
        if (branch.parentElement === document.body) break;
      }
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', '工作流画布');
      button.focus();
    } else {
      for (const [sibling, inert] of inertSiblings) sibling.inert = inert;
      inertSiblings.clear();
      document.body.style.overflow = bodyOverflow;
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      panel.removeAttribute('aria-label');
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    }
    fitCanvas();
  }
  function canvasKey(e) {
    if (root.contains(e.target) && e.target.matches('[data-wf-find]') && e.key === 'Enter') {
      e.preventDefault();
      if (searchMatches.length) locateNode(searchMatches[searchCursor = (searchCursor + 1) % searchMatches.length]);
      return;
    }
    if (graph && advanced() && e.target.closest?.('[data-wf-board]') && !e.target.matches('input,textarea,select')) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault(); Object.keys(graph).forEach(id => selectedNodes.add(id)); draw(); return;
      }
      const movement = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (movement && selectedNodes.size) {
        e.preventDefault(); const step = e.shiftKey ? 32 : 8;
        positions = arrangeWorkflowNodes(positions, selectedNodes, 'move', { x: movement[0] * step, y: movement[1] * step });
        draft.layouts[wf.id] = positions; fitView = false; track(); draw(); return;
      }
    }
    if (!expanded || linkMenu?.open || textDialog?.open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setExpanded(false);
    } else if (e.key === 'Tab') {
      const focusable = [...$('.wf-canvas-panel').querySelectorAll('button, select, input, [tabindex="0"]')]
        .filter(el => !el.disabled && el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first?.focus();
      }
    }
  }
  function track() {
    const validationChanged = refreshImportIssues();
    captureChange();
    $('[data-wf-op="undo"]').disabled = !past.length;
    $('[data-wf-op="redo"]').disabled = !future.length;
    draft.edits[wf.id] = graph;
    commit();
    updateRun();
    if (validationChanged) refreshValidationUi();
  }
  function refs() {
    return (draft.refs[wf.id] ??= {});
  }
  function remoteImageKnown(id) {
    const n = graph?.[id];
    const def = inputSchema(schemas[n?.class_type]).image;
    const choices = Array.isArray(def?.[0]) ? def[0] : def?.[1]?.options;
    return Array.isArray(choices) && choices.includes(n?.inputs.image);
  }
  function refreshImportIssues() {
    if (!wf || !status.online || !graph ||
        Object.values(graph).some(n => !schemas[n.class_type] && status.nodeTypes?.includes(n.class_type))) return false;
    const before = JSON.stringify([wf.importCheck, wf.assistant?.issues, wf.assistant?.notes]);
    wf.importCheck ??= {};
    const bindings = Object.fromEntries(Object.entries(refs()).filter(([, id]) =>
      project.assets.some(a => a.id === id && pic(a))));
    Object.assign(wf.importCheck, auditAgentGraph(graph, schemas, [], bindings, { allowRemoteImages: true }));
    for (const id of Object.keys(refs()))
      if (graph[id] && !bindings[id]) wf.importCheck.issues.push('#' + id + ' 请上传或绑定参考图、遮罩，原项目图片已不可用。');
    if (wf.assistant) Object.assign(wf.assistant,
      auditAgentGraph(graph, schemas, wf.assistant.requirements || [], bindings, { online: true }));
    return before !== JSON.stringify([wf.importCheck, wf.assistant?.issues, wf.assistant?.notes]);
  }
  function referenceImage(id) {
    const n = graph?.[id];
    if (!['LoadImage', 'LoadImageMask'].includes(n?.class_type)) return null;
    const asset = project.assets.find(a => a.id === refs()[id] && pic(a));
    if (asset) return { ...asset, source: '项目参考图' };
    if (refs()[id]) return null;
    const value = n.inputs.image;
    if (typeof value !== 'string' || !value.trim() ||
        (!remoteImageKnown(id) && (wf.requiredReferenceNodes?.includes(id) || ['reference.png', 'mask.png'].includes(value)))) return null;
    const annotated = value.match(/\s+\[(input|output|temp)\]$/);
    const path = (annotated ? value.slice(0, annotated.index) : value).replaceAll('\\', '/');
    const parts = path.split('/');
    if (parts.some(part => !part || part === '.' || part === '..' || part.includes(':'))) return null;
    const filename = parts.pop();
    const params = new URLSearchParams({ filename, subfolder: parts.join('/'), type: annotated?.[1] || 'input' });
    return { name: value, mime: 'image/png', source: 'ComfyUI 图片',
      url: '/studio/comfy/remote/' + encodeURIComponent(projectId) + '/view?' + params };
  }
  function imagePreview(id, compact = false) {
    const asset = referenceImage(id);
    if (!asset) return '';
    return '<figure class="wf-image-preview' + (compact ? ' wf-image-preview-compact' : '') +
      '" data-wf-preview-id="' + esc(id) + '" data-state="loading"><div class="wf-image-stage">' +
      '<button type="button" data-wf-preview-node="' + esc(id) + '" aria-label="放大查看' + esc(asset.name) + '" disabled>' +
      '<img data-wf-preview-image src="' + esc(asset.url) + '" alt="' + esc(nodeTitle(graph[id]) + '预览：' + asset.name) +
      '" decoding="async"><span class="wf-image-zoom">' + icon('maximize-2') + '放大查看</span></button>' +
      '<span class="wf-image-state" role="status">正在加载预览…</span></div>' +
      '<figcaption><span class="wf-image-name" title="' + esc(asset.name) + '">' + esc(asset.name) +
      '</span><span class="wf-image-info">' + esc(asset.source) + '<span data-wf-image-size></span></span></figcaption></figure>';
  }
  function previewLoaded(event) {
    const img = event.target;
    if (!img.matches?.('[data-wf-preview-image]')) return;
    const figure = img.closest('.wf-image-preview');
    figure.dataset.state = 'ready';
    figure.querySelector('button').disabled = false;
    figure.querySelector('[data-wf-image-size]').textContent = ' · ' + img.naturalWidth + ' × ' + img.naturalHeight;
    figure.querySelector('.wf-image-state').textContent = '';
  }
  function previewFailed(event) {
    const img = event.target;
    if (!img.matches?.('[data-wf-preview-image]')) return;
    const figure = img.closest('.wf-image-preview');
    figure.dataset.state = 'error';
    figure.querySelector('.wf-image-state').textContent = '暂时无法预览，请检查连接或重新选择图片。';
  }
  function missingRecipeRefs() {
    if (!wf || !graph) return [];
    return [...new Set([...(wf.requiredReferenceNodes || []), ...Object.keys(refs())])].filter((id) =>
      ['LoadImage', 'LoadImageMask'].includes(graph[id]?.class_type) &&
      !project.assets.some((asset) => asset.id === refs()[id] && pic(asset)) && (!!refs()[id] || !remoteImageKnown(id)),
    );
  }
  function renderFields() {
    const area = $('[data-wf-fields]');
    $('[data-wf-op="export-api"]').hidden = !graph;
    $('[data-wf-op="export"]').disabled = !graph && !board;
    if (board) {
      area.innerHTML =
        '<h2>' +
        esc(board.title || '已保存的画布') +
        '</h2><p class="wf-muted">点选节点可查看内容，拖动可整理位置。</p>';
      return;
    }
    if (!graph) {
      area.innerHTML =
        '<p>可以新建空白工作流，或导入 ComfyUI 普通 JSON、API JSON 和模枢项目包。</p>' +
        btn('reload', '重新连接');
      return;
    }
    wf.parameterBindings ||= bindWorkflowParameters(graph,wf.libraryRevision||0);
    const resolved=resolveWorkflowParameters(graph,wf.parameterBindings);
    const slot = resolved.prompt;
    const baseFields = resolved.fields
      .map(
        ({ id, key, v, label }) =>
          '<label class="wf-label"><span>' +
          esc(label) +
          '</span>' +
          (key === 'ckpt_name' && status.checkpoints?.includes(v)
            ? '<select data-wf-basic="' +
              esc(id) +
              '" data-key="' +
              esc(key) +
              '">' +
              status.checkpoints
                .map(
                  (c) =>
                    '<option ' +
                    (c === v ? 'selected' : '') +
                    '>' +
                    esc(c) +
                    '</option>',
                )
                .join('') +
              '</select>'
            : '<input data-wf-basic="' +
              esc(id) +
              '" data-key="' +
              esc(key) +
              '" type="' +
              (typeof v === 'number' ? 'number' : 'text') +
              '" step="any" value="' +
              esc(v) +
              '">') +
          '</label>',
      )
      .join('');
    const missingRefs = missingRecipeRefs();
    const referenceFields = Object.entries(graph)
      .filter(([, n]) => ['LoadImage', 'LoadImageMask'].includes(n.class_type))
      .map(([id, n]) => {
        const options = project.assets
          .filter(pic)
          .map(
            (a) =>
              '<option value="' +
              esc(a.id) +
              '" ' +
              (refs()[id] === a.id ? 'selected' : '') +
              '>' +
              esc(a.name) +
              '</option>',
          )
          .join('');
        return (
          '<label class="wf-label"><span>' +
          esc(nodeTitle(n)) +
          '</span><select data-wf-ref="' +
          esc(id) +
          '"><option value="">' +
          esc(
            missingRefs.includes(id)
              ? '缺少原素材，请重新选择或上传'
              : n.inputs.image && n.inputs.image !== 'reference.png'
              ? '使用工作流中的 ' + n.inputs.image
              : '选择项目中的图片',
          ) +
          '</option>' +
          options +
          '</select></label>' + imagePreview(id, true) + '<div class="wf-ref-actions"><button type="button" class="wf-btn" data-wf-op="pick-resource" data-node="' + esc(id) + '">从资源库选取</button>' +
          '<label class="wf-btn">' +
          icon('upload') +
          '上传参考图<input hidden type="file" accept="image/png,image/jpeg,image/webp" data-wf-upload="' +
          esc(id) +
          '"></label>' +
          (['ref_mask', 'mask'].includes(n._meta?.title)
            ? btn('paint', '绘制选区', 'pencil')
            : '') +
          '</div>'
        );
      })
      .join('');
    area.innerHTML =
      '<h2>运行设置</h2>' +
      (resolved.issues.length?'<div class="wf-import-report" role="alert"><strong>部分基础参数绑定已失效</strong><ul>'+resolved.issues.map(issue=>'<li>#'+esc(issue.id)+' '+esc(issue.label)+'：'+esc(issue.reason)+'。请在节点中检查，或重新识别参数。</li>').join('')+'</ul>'+btn('rebind-parameters','重新识别参数')+'</div>':'')+
      '<div data-wf-validation-report>' + importReport() + '</div>' +
      (wf?.assistant && !wf.importCheck ? assistantReport(wf.assistant,esc) + btn('assistant-check','重新核对资源','refresh-cw') : '') +
      (slot
        ? '<label class="wf-label"><span>画面描述</span><textarea data-wf-prompt rows="6" placeholder="描述画面、风格和光线…">' +
          esc(graph[slot.id].inputs[slot.key]) +
          '</textarea></label>'
        : '') +
      referenceFields +
      (baseFields
        ? '<details class="wf-basic-params"><summary>生成参数</summary><div>' +
          baseFields +
          '</div></details>'
        : '') +
      '<div class="wf-run-row"><button type="button" class="wf-run" data-wf-op="run">' +
      icon('play') +
      '运行工作流</button>' +
      btn('reload', '检测连接', 'refresh-cw') +
      (!status.online ? '<a class="wf-btn" href="#/settings">' + icon('settings') + '检查 ComfyUI 设置</a>' : '') +
      '</div><p data-wf-missing role="status"></p>';
    updateRun();
  }
  function updateRun() {
    const el = $('[data-wf-op="run"]');
    if (!el) return;
    const missing =
      status.nodeTypes && graph
        ? [
            ...new Set(
              Object.values(graph)
                .map((n) => n.class_type)
                .filter((type) => !status.nodeTypes.includes(type)),
            ),
          ]
        : [];
    const output = Object.values(graph || {}).some(isImageOutput);
    const emptyModel = Object.values(graph || {}).some(n =>
      n.class_type === 'CheckpointLoaderSimple' && !String(n.inputs?.ckpt_name || '').trim());
    const lost = missingRecipeRefs();
    const issue = !status.online ? 'ComfyUI 尚未连接，请先检测连接。' : lost.length
      ? '请补选原工作流的素材：' + lost.map((id) => nodeTitle(graph[id])).join('、')
      : missing.length
      ? '此工作流缺少节点 ' + missing.join('、')
      : emptyModel ? '请在模型节点选择已安装的模型。'
      : !output ? '先添加保存图片节点，再运行工作流。'
      : wf?.importCheck?.issues?.length || wf?.assistant?.issues?.length ? '请先处理资源核对中列出的问题。'
      : draft.uncertain ? '上次提交结果尚未确认，请先检查任务状态。'
      : runBusy ? '正在提交工作流…'
      : active(job) ? '工作流正在运行，可在画布下方查看进度或停止任务。' : '';
    el.disabled =
      !status.online || !!issue || !!wf?.assistant?.issues?.length || !!wf?.importCheck?.issues?.length || runBusy || active(job) || !!draft.uncertain;
    el.title = issue;
    const top = $('[data-wf-op="run-top"]');
    top.disabled = el.disabled; top.title = issue;
    const ready = $('[data-wf-ready]');
    ready.textContent = active(job) ? '正在运行' : !status.online ? '等待连接核对' : issue ? '需要处理资源问题' : '已通过资源检查';
    ready.dataset.state = !status.online ? 'unknown' : issue ? 'missing' : 'ready';
    const note = $('[data-wf-missing]');
    if (note) note.textContent = issue;
  }
  function dependsOn(from, target, seen) {
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return Object.values(graph[from].inputs).some(
      (v) => linked(v, graph) && dependsOn(String(v[0]), target, seen),
    );
  }
  function field(id, key, v) {
    const label = fields[key] || key;
    if (linked(v, graph)) {
      const source = graph[v[0]];
      const candidates = Object.entries(graph).filter(
        ([other, g]) =>
          other !== id &&
          g.class_type === source.class_type &&
          !dependsOn(other, id, new Set()),
      );
      if (candidates.length > 1)
        return (
          '<label class="wf-param"><span>' +
          esc(label) +
          ' · 输入节点</span><select data-wf-link="' +
          esc(key) +
          '">' +
          candidates
            .map(
              ([other, g]) =>
                '<option value="' +
                esc(other) +
                '" ' +
                (String(v[0]) === other ? 'selected' : '') +
                '>' +
                esc(nodeTitle(g)) +
                ' #' +
                esc(other) +
                '</option>',
            )
            .join('') +
          '</select></label>'
        );
      return (
        '<div class="wf-linked"><span>' +
        esc(label) +
        '</span><button type="button" data-wf-node="' +
        esc(v[0]) +
        '">' +
        esc(nodeTitle(source)) +
        ' ↗</button></div>'
      );
    }
    if (typeof v === 'boolean')
      return (
        '<label class="wf-bool"><input type="checkbox" data-wf-input="' +
        esc(key) +
        '"' +
        (v ? ' checked' : '') +
        '>' +
        esc(label) +
        '</label>'
      );
    if (typeof v !== 'number' && typeof v !== 'string')
      return (
        '<div class="wf-linked"><span>' +
        esc(label) +
        '</span><code>' +
        esc(JSON.stringify(v)) +
        '</code></div>'
      );
    const definition = inputSchema(schemas[graph[id].class_type])[key],
      settings = definition?.[1] || {},
      choices = Array.isArray(definition?.[0]) ? definition[0] : definition?.[0] === 'COMBO' ? settings.options : null;
    const attr = 'data-wf-input="' + esc(key) + '"';
    const longText = typeof v === 'string' && !choices &&
      (settings.multiline || /prompt|text|instruction|description|caption|message|content/i.test(key) || v.includes('\n') || v.length > 100);
    if (longText) {
      const controlId = 'wf-text-' + id + '-' + key;
      return '<div class="wf-param wf-long-param"><div class="wf-field-head"><label for="' + esc(controlId) + '">' +
        esc(label) + '</label><button type="button" class="wf-btn" data-wf-op="edit-text" data-key="' + esc(key) +
        '" aria-label="展开编辑' + esc(label) + '">' + icon('maximize-2') + '展开编辑</button></div>' +
        '<textarea id="' + esc(controlId) + '" rows="6" spellcheck="false" ' + attr + '>' + esc(v) +
        '</textarea><small class="wf-field-hint">支持换行，可拖动右下角调整高度</small></div>';
    }
    const numericAttrs = ['min', 'max'].filter(k => Number.isFinite(settings[k]))
      .map(k => ' ' + k + '="' + settings[k] + '"').join('');
    const control =
      choices
        ? '<select ' + attr + '>' + [...new Set([v, ...choices])].map(choice =>
          '<option value="' + esc(choice) + '"' + (choice === v ? ' selected' : '') + '>' + esc(choice) + '</option>').join('') + '</select>'
      : typeof v === 'number'
        ? '<input type="number" step="' + (definition?.[0] === 'INT' ? '1' : 'any') + '"' + numericAttrs + ' ' + attr + ' value="' + esc(v) + '">'
        : key === 'ckpt_name' && status.checkpoints?.includes(v)
          ? '<select ' +
            attr +
            '>' +
            status.checkpoints
              .map(
                (c) =>
                  '<option ' +
                  (v === c ? 'selected' : '') +
                  '>' +
                  esc(c) +
                  '</option>',
              )
              .join('') +
            '</select>'
          : '<input ' + attr + ' value="' + esc(v) + '">';
    return (
      '<label class="wf-param"><span>' +
      esc(label) +
      '</span>' +
      control +
      '</label>'
    );
  }
  function editText(key) {
    const node = graph?.[selected], owner = wf, nodeId = selected;
    if (!node || typeof node.inputs[key] !== 'string') return;
    textDialog?.close();
    const modal = document.createElement('dialog'),
      label = fields[key] || key,
      trigger = document.activeElement;
    textDialog = modal;
    modal.className = 'wf-text-dialog';
    modal.setAttribute('aria-labelledby', 'wf-text-title');
    modal.innerHTML = '<form method="dialog"><div class="wf-text-heading"><h2 id="wf-text-title">编辑' + esc(label) +
      '</h2><button type="button" data-text-cancel aria-label="关闭编辑窗口">' + icon('x') +
      '</button></div><label for="wf-text-editor">' + esc(nodeTitle(node)) + ' · ' + esc(label) +
      '</label><textarea id="wf-text-editor" rows="14" spellcheck="false">' + esc(node.inputs[key]) +
      '</textarea><div class="wf-text-footer"><small data-text-count></small><div><button type="button" class="wf-btn" data-text-cancel>取消</button>' +
      '<button type="submit" class="wf-run">保存修改</button></div></div></form>';
    document.body.append(modal);
    const textarea = modal.querySelector('textarea');
    const count = () => modal.querySelector('[data-text-count]').textContent = textarea.value.length + ' 字符 · Ctrl / ⌘ + Enter 保存';
    textarea.addEventListener('input', count);
    for (const button of modal.querySelectorAll('[data-text-cancel]')) button.onclick = () => modal.close();
    modal.querySelector('form').onsubmit = e => {
      e.preventDefault();
      if (closed || wf !== owner || graph?.[nodeId] !== node) return modal.close();
      node.inputs[key] = textarea.value;
      track();
      renderFields();
      renderNode();
      modal.close();
    };
    textarea.onkeydown = e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) {
        e.preventDefault(); modal.querySelector('form').requestSubmit();
      }
    };
    modal.addEventListener('close', () => {
      modal.remove();
      if (textDialog === modal) textDialog = null;
      if (!closed) {
        const next = trigger?.isConnected ? trigger : [...root.querySelectorAll('[data-wf-op="edit-text"]')].find(el => el.dataset.key === key);
        next?.focus({ preventScroll: true });
      }
    }, { once: true });
    count();
    modal.showModal();
    textarea.focus();
  }
  function renderNode() {
    const area = $('[data-wf-node-panel]');
    const generation = ++serial;
    releaseMedia();
    if (board) {
      const n = board.nodes.find((n) => n.id === selected);
      if (!n) {
        area.innerHTML = '';
        return;
      }
      const key = board.id + '/' + n.id,
        meta = n.metadata || {},
        content =
          draft.legacyText[key] ??
          meta.prompt ??
          (typeof meta.content === 'string' &&
          !/^(data:|blob:|https?:)/.test(meta.content)
            ? meta.content
            : '');
      area.innerHTML =
        '<h2>' +
        esc(n.title || n.type) +
        '</h2><label class="wf-label"><span>节点文本</span><textarea data-wf-old rows="3">' +
        esc(content) +
        '</textarea></label><div class="wf-actions">' +
        btn('old-prompt', '用于生图') +
        '</div><div data-wf-media></div>';
      boardMedia(project, n)
        .then((blob) => {
          if (closed || generation !== serial || !blob) return;
          legacyBlob = blob;
          liveUrl = URL.createObjectURL(blob);
          const kind = blob.type.split('/')[0];
          if (!['image', 'audio', 'video'].includes(kind)) return;
          $('[data-wf-media]').innerHTML =
            '<' +
            (kind === 'image' ? 'img' : kind) +
            ' src="' +
            liveUrl +
            '" alt="画布素材" ' +
            (kind === 'image' ? '' : 'controls') +
            '></' +
            (kind === 'image' ? 'img' : kind) +
            '>' +
            (kind === 'image' ? btn('old-asset', '加入项目素材') : '');
        })
        .catch((e) => notice(e.message));
      return;
    }
    const n = graph?.[selected];
    if (!n) {
      area.innerHTML = '';
      return;
    }
    area.innerHTML =
      '<div class="wf-prop-head"><h2>' +
      esc(nodeTitle(n)) +
      '</h2><code>' +
      esc(n.class_type) +
      '</code></div><div class="wf-node-errors" data-wf-node-errors role="status"' + (nodeProblems() ? '' : ' hidden') + '>' +
      nodeProblems() + '</div><div class="wf-params">' +
      Object.entries(n.inputs)
        .map(([k, v]) => field(selected, k, v))
        .join('') +
      '</div>' +
      imagePreview(selected) +
      connections();
  }
  function connections() {
    if (!graph || !schemas[graph[selected]?.class_type]) return '';
    const spec = schemas[graph[selected].class_type];
    const rows = Object.entries(inputSchema(spec))
      .map(([key, def]) => {
        if (Array.isArray(def[0]) || def[0] === 'COMBO') return '';
        const node = graph[selected];
        const old = node.inputs[key];
        const candidates = [];
        for (const [from, source] of Object.entries(graph)) {
          for (const [port, type] of (
            schemas[source.class_type]?.output || []
          ).entries()) {
            if (canConnect(graph, schemas, from, port, selected, key))
              candidates.push([
                from,
                port,
                nodeTitle(source) +
                  ' #' +
                  from +
                  ' · ' +
                  (schemas[source.class_type].output_name?.[port] || type),
              ]);
          }
        }
        if (
          !candidates.length &&
          !linked(old, graph) &&
          defaultValue(def) !== undefined
        )
          return '';
        return (
          '<label class="wf-param"><span>' +
          esc(fields[key] || key) +
          ' · ' +
          esc(def[0]) +
          '</span><select data-wf-port="' +
          esc(key) +
          '"><option value="">' +
          (defaultValue(def) !== undefined ? '使用参数值' : '未连接') +
          '</option>' +
          candidates
            .map(
              ([id, port, name]) =>
                '<option value="' +
                esc(JSON.stringify([id, port])) +
                '" ' +
                (linked(old, graph) && String(old[0]) === id && old[1] === port
                  ? 'selected'
                  : '') +
                '>' +
                esc(name) +
                '</option>',
            )
            .join('') +
          '</select></label>'
        );
      })
      .join('');
    const count = (rows.match(/<label\b/g) || []).length;
    return rows
      ? '<details class="wf-ports"><summary>连接输入端口 <span>' + count + '</span></summary><div class="wf-ports-body">' + rows + '</div></details>'
      : '';
  }
  function renderResults() {
    const results = project.assets
      .filter((a) => a.metadata?.engine === 'comfy' && pic(a))
      .slice()
      .reverse();
    $('[data-wf-results]').innerHTML = results.length
      ? '<h2>工作流作品</h2><div class="wf-gallery">' +
        results
          .map(
            (a) =>
              '<article><button type="button" data-wf-output="' +
              esc(a.id) +
              '"><img src="' +
              esc(a.url) +
              '" alt="' +
              esc(a.name) +
              '" loading="lazy"></button><div class="wf-actions"><button type="button" data-wf-use="image" data-id="' +
              esc(a.id) +
              '">继续改图</button><a download="' + esc(a.name) + '" href="' + esc(a.url) + '?download=1">下载</a><button type="button" data-wf-remove-output="' + esc(a.id) + '">删除</button><button type="button" data-wf-use="code" data-id="' +
              esc(a.id) +
              '">用于编程</button></div></article>',
          )
          .join('') +
        '</div>'
      : '';
  }
  const progressView = () => workflowProgress(job, {
    workflowId: wf?.id, taskWorkflowId: draft.taskWorkflowId, graph,
  });
  function paintNodeProgress() {
    const state = progressView(), done = new Set(state.completedNodeIds), cached = new Set(state.cachedNodeIds);
    const issues = validationIssues();
    root.querySelectorAll('[data-wf-board] .wf-node').forEach(el => {
      const id = el.dataset.wfNode, running = state.active && id === state.nodeId;
      const failed = id === state.failedNodeId;
      const problems = issues.filter(issue => issue.nodeId === id);
      el.classList.toggle('wf-invalid', problems.length > 0);
      if (problems.length) el.setAttribute('aria-description', problems.map(issue => issue.reason + '；解决方法：' + issue.solution).join('\n'));
      else el.removeAttribute('aria-description');
      el.title = problems.length ? problems.map(issue => issue.reason + '\n解决方法：' + issue.solution).join('\n\n') :
        (graph?.[id] ? nodeTitle(graph[id]) + '\n' + graph[id].class_type : el.querySelector('strong')?.textContent || '');
      const finished = state.matchesWorkflow && done.has(id), reused = state.matchesWorkflow && cached.has(id);
      el.classList.toggle('wf-executing', running);
      el.classList.toggle('wf-failed', failed);
      el.classList.toggle('wf-completed', finished);
      el.classList.toggle('wf-cached', reused);
      const label = failed ? '执行失败' : running ? '运行中' + (state.nodePercent == null ? '' : ' · ' + state.nodePercent + '%') : problems.length ? '需修复 · ' + problems.length + ' 项' : reused ? '已复用缓存' : finished ? '已完成' : '';
      let badge = el.querySelector('.wf-node-status');
      if (!badge && label) {
        badge = document.createElement('span');
        badge.className = 'wf-node-status';
        el.append(badge);
      }
      if (badge) { badge.textContent = label; badge.hidden = !label; }
      const nodeDesc = (graph?.[id] ? nodeTitle(graph[id]) : el.querySelector('strong')?.textContent || '') + (label && !problems.length ? '，' + label : '');
      if (nodeDesc) el.title = nodeDesc;
      el.removeAttribute('aria-label');
    });
    const errors = $('[data-wf-node-errors]');
    if (errors) {
      const content = nodeProblems();
      if (errors.innerHTML !== content) errors.innerHTML = content;
      errors.hidden = !content;
    }
  }
  function renderJob() {
    const area = $('[data-wf-job]'), state = progressView();
    if (!job && !draft.uncertain) {
      area.replaceChildren();
      area.hidden = true;
      paintNodeProgress();
      updateRun();
      return;
    }
    area.hidden = false;
    if (!area.querySelector('[data-wf-progress-title]')) area.innerHTML =
      '<div class="wf-progress-heading"><div><strong data-wf-progress-title></strong><p data-wf-progress-detail></p></div><div class="wf-progress-controls">' +
      btn('recheck', '读取任务') + btn('locate', '定位节点', 'locate-fixed') + btn('stop', '停止本次任务', 'square') +
      '</div></div><div class="wf-progress-summary"><span data-wf-progress-label></span><strong data-wf-progress-percent></strong></div>' +
      '<div class="wf-progress-track" data-wf-progress-bar role="progressbar" aria-label="工作流整体进度" aria-valuemin="0" aria-valuemax="100"><span></span></div>' +
      '<div class="wf-node-progress" data-wf-node-progress><span data-wf-node-progress-label></span><progress max="100" aria-label="当前节点进度"></progress></div>';
    area.dataset.state = job?.state || 'uncertain';
    const title = area.querySelector('[data-wf-progress-title]');
    title.textContent = draft.uncertain ? '正在确认提交结果' :
      job.state === 'done' ? '工作流已完成' : job.state === 'failed' ? '工作流执行失败' :
      ['stopped', 'cancelled'].includes(job.state) ? '工作流已停止' : job.stopping ? '正在停止工作流' :
      state.phase === 'queued' || job.state === 'queued' ? '等待执行' : '正在运行工作流';
    const name = state.matchesWorkflow && graph?.[state.nodeId] ? nodeTitle(graph[state.nodeId]) : '';
    area.querySelector('[data-wf-progress-detail]').textContent = draft.uncertain
      ? '提交结果暂未确认，请重新读取项目任务。'
      : (!state.matchesWorkflow ? '另一个工作流的任务 · ' : '') + (name ? name + ' · ' : '') + state.message;
    area.querySelector('[data-wf-op="recheck"]').hidden = !draft.uncertain;
    area.querySelector('[data-wf-op="locate"]').hidden = !state.matchesWorkflow || !graph?.[state.nodeId || state.failedNodeId];
    const stop = area.querySelector('[data-wf-op="stop"]');
    stop.hidden = !active(job);
    stop.disabled = !!job?.stopping;
    area.querySelector('[data-wf-progress-label]').textContent = '整体进度' +
      (state.estimated ? '（按节点估算）' : '') +
      (state.totalNodes && active(job) ? ' · 已完成 ' + state.completedNodes + '/' + state.totalNodes + ' 节点' : '');
    area.querySelector('[data-wf-progress-percent]').textContent = state.percent == null ? '等待进度' : state.percent + '%';
    const bar = area.querySelector('[data-wf-progress-bar]');
    bar.classList.toggle('is-indeterminate', state.percent == null && active(job));
    if (state.percent == null) bar.removeAttribute('aria-valuenow');
    else bar.setAttribute('aria-valuenow', String(state.percent));
    bar.setAttribute('aria-valuetext', state.percentLabel || '等待进度');
    bar.firstElementChild.style.width = state.percent == null ? '0%' : state.percent + '%';
    const node = area.querySelector('[data-wf-node-progress]');
    node.hidden = !state.active || !state.nodeId;
    node.querySelector('[data-wf-node-progress-label]').textContent = '当前节点 · ' + (name || state.nodeId || '') + ' · ' +
      (state.nodePercent == null ? '执行中，节点未提供步数' : state.nodePercent + '%');
    if (state.nodePercent == null) node.querySelector('progress').removeAttribute('value');
    else node.querySelector('progress').value = state.nodePercent;
    paintNodeProgress();
    updateRun();
  }
  async function readProgress() {
    clearTimeout(timer);
    try {
      const p = await ctx.refreshProject();
      if (closed || !p) return;
      project = p;
      job =
        p.tasks.find(
          (t) =>
            workflowTask(t) && (t.id === draft.taskId ||
            (!!draft.pendingRequest && t.requestId === draft.pendingRequest)),
        ) || null;
      if (job) {
        draft.taskId = job.id;
        draft.uncertain = false;
        commit();
      }
      renderJob();
      renderResults();
      if ((!ctx.subscribeProject && active(job)) || draft.uncertain)
        timer = setTimeout(readProgress, active(job) ? 1600 : 6500);
      return true;
    } catch (e) {
      if (!closed) {
        $('[data-wf-job]').textContent = '暂时无法读取任务进度，将重新连接。';
        timer = setTimeout(readProgress, 4000);
      }
    }
  }
  async function boot(refresh = false) {
    if (refresh) {
      schemaGeneration++;
      selectionToken++;
      for (const type of Object.keys(schemas)) delete schemas[type];
    }
    const recipeTask = userIntent && ctx.query?.get('recipe');
    const opened = history.state?.moshuWorkflowRecipe;
    const existingRecipe = recipeTask && opened?.taskId === recipeTask && opened.projectId === projectId
      ? draft.imported.find(item => item.id === opened.id && item.recipeTask === recipeTask)
      : null;
    const [catalogResult, oldResult, recipeResult, libraryResult] = await Promise.allSettled([
      ctx.api('/studio/comfy/bootstrap' + (refresh ? '?refresh=1' : '')),
      readLegacyBoards(projectId),
      recipeTask && !existingRecipe
        ? ctx.api(base + '/tasks/' + encodeURIComponent(recipeTask) + '/workflow-recipe')
        : null,
      ctx.api('/api/workflows'),
    ]);
    if (closed) return;
    status =
      catalogResult.status === 'fulfilled'
        ? catalogResult.value
        : { online: false, error: catalogResult.reason.message };
    if (oldResult.status === 'fulfilled') {
      const savedIds = new Set(draft.boards.map((b) => b.id));
      for (const source of oldResult.value) {
        if (savedIds.has(source.id)) continue;
        try {
          const { board: copy } = await unpackWorkflow(source, {
            project,
            upload,
            name: source.title,
            preserveBoardId: true,
          });
          if (closed) return;
          draft.boards.push(copy);
          commit();
        } catch (error) {
          notice('旧画布仍可在本浏览器打开，迁移素材未完成：' + error.message);
        }
      }
    }
    boards = [
      ...new Map(
        [
          ...(oldResult.status === 'fulfilled' ? oldResult.value : []),
          ...draft.boards,
        ].map((b) => [b.id, b]),
      ).values(),
    ];
    const oldWorkflows = savedChannelWorkflows(projectId);
    const importedIds = new Set(draft.imported.map((w) => w.id));
    for (const item of oldWorkflows)
      if (!importedIds.has(item.id)) draft.imported.push(item);
    let restored = existingRecipe;
    if (recipeTask && !existingRecipe) {
      const recipe = recipeResult.value;
      if (recipeResult.status === 'fulfilled' && recipe?.workflow && Object.keys(recipe.workflow).length) {
        const id = crypto.randomUUID();
        const bindings = Object.fromEntries(Object.entries(recipe.referenceNodes || {}).filter(
          ([node, asset]) => ['LoadImage', 'LoadImageMask'].includes(recipe.workflow[node]?.class_type) && typeof asset === 'string' && asset,
        ));
        const name = (recipe.workflowName || '图片工作流') + ' · 再创作';
        let number = 1;
        while (draft.imported.some(w => w.name === (number === 1 ? name : name + ' ' + number))) number++;
        restored = {id, name: number === 1 ? name : name + ' ' + number, json: structuredClone(recipe.workflow), recipeTask, requiredReferenceNodes: Object.keys(bindings)};
        draft.refs[id] = bindings;
        draft.imported.push(restored);
        history.replaceState({...history.state, moshuWorkflowRecipe: { projectId, taskId: recipeTask, id }}, '');
      } else {
        const note = $('[data-wf-recipe-note]');
        note.textContent = '未能打开原工作流：' + (recipeResult.reason?.message || '没有保存节点数据。');
        note.hidden = false;
      }
    }
    if (libraryResult.status === 'fulfilled') {
      libraryError = '';
      for (const item of libraryResult.value.items) library.set(item.id, item);
    } else libraryError = '暂时无法读取工作流库，请重试。';
    const personal = draft.imported.map(item => {
      const saved = library.get(item.id);
      if (saved && saved.revision !== item.libraryRevision && !item.libraryPending)
        return { ...saved, libraryStub: true };
      return item;
    });
    const localIds = new Set(personal.map(w => w.id));
    const available = [...(status.workflows || []), ...personal,
      ...[...library.values()].filter(w => !localIds.has(w.id)).map(w => ({ ...w, libraryStub: true }))];
    workflows = [
      ...new Map(
        available.filter((w) => w?.json || w?.libraryStub).map((w) => [w.id, w]),
      ).values(),
    ];
    $('#wf-node-catalog').innerHTML = (status.nodeTypes || [])
      .sort()
      .map((n) => '<option value="' + esc(n) + '"></option>')
      .join('');
    renderNet();
    const initial = ctx.referenceAsset?.id || ctx.initialAssetId;
    const boardKey = ctx.canvasId || ctx.query?.get('canvas');
    const key =
      ctx.query?.get('library') && library.has(ctx.query.get('library')) ? 'flow:' + ctx.query.get('library') :
      restored ? 'flow:' + restored.id :
      userIntent && boardKey && boards.some((b) => b.id === boardKey)
        ? 'board:' + boardKey
        : userIntent && initial
          ? ctx.query?.get('action') === 'inpaint'
            ? 'flow:moshu-inpaint'
            : 'flow:moshu-i2i'
          : draft.current;
    libraryReady = true;
    await chooseWorkflow(key || (workflows[0] ? 'flow:' + workflows[0].id : ''));
    if (closed) return;
    for (const item of draft.imported) {
      if (!library.has(item.id)) queueLibrarySave(item);
    }
    if (userIntent && graph && !recipeTask) {
      let changed = false;
      if (initial && project.assets.some((a) => a.id === initial)) {
        const slot = Object.entries(graph).find(
          ([, n]) => n.class_type === 'LoadImage',
        );
        if (slot) {
          refs()[slot[0]] = initial;
          changed = true;
        }
      }
      const slot = promptSlot(graph);
      if (ctx.initialPrompt && slot) {
        graph[slot.id].inputs[slot.key] = ctx.initialPrompt;
        changed = true;
      }
      if (changed) {
        track();
        renderFields();
        renderNode();
      }
    }
    userIntent = false;
    const linkedTask = project.tasks.find(t => t.id === ctx.query?.get('task') && workflowTask(t));
    if (linkedTask) { draft.taskId = linkedTask.id; draft.uncertain = false; commit(); }
    if (draft.taskId || draft.pendingRequest) await readProgress();
  }
  async function run() {
    if (runBusy || active(job) || !graph || !status.online) return;
    if (Object.values(graph).some(n => n.class_type === 'CheckpointLoaderSimple' && !String(n.inputs?.ckpt_name || '').trim()))
      throw Error('请在模型节点选择已安装的模型。');
    if (wf?.importCheck) {
      runBusy = true;
      updateRun();
      let ready;
      try { ready = await checkImportedWorkflow(); }
      finally { runBusy = false; if (!closed) updateRun(); }
      if (!ready) return;
    }
    if (wf?.assistant) {
      runBusy = true;
      updateRun();
      let ready;
      try { ready = await checkAssistant(); } finally { runBusy = false; if (!closed) updateRun(); }
      if (!ready) return;
    }
    if (missingRecipeRefs().length) throw Error('请先补选原工作流缺少的素材。');
    const slot = promptSlot(graph);
    const prompt = slot ? graph[slot.id].inputs[slot.key].trim() : wf.name;
    if (!prompt) throw Error('请填写画面描述。');
    const bindings = refs();
    for (const [id, n] of Object.entries(graph)) {
      if (
        ['ref_mask', 'mask'].includes(n._meta?.title) &&
        n.inputs.image === 'mask.png' &&
        !bindings[id]
      )
        throw Error('请先绘制重绘选区。');
      const def = schemas[n.class_type];
      if (!def) continue;
      const missing = Object.keys(def.input?.required || {}).filter(
        (key) => n.inputs[key] === undefined,
      );
      if (missing.length) {
        selected = id;
        setMode('advanced');
        throw Error('节点 ' + nodeTitle(n) + ' 需要连接 ' + missing.join('、'));
      }
    }
    for (const [id, n] of Object.entries(graph))
      if (
        n.class_type === 'LoadImage' &&
        n.inputs.image === 'reference.png' &&
        !bindings[id]
      )
        throw Error('请先选择参考图。');
    runBusy = true;
    job = null;
    requestId = draft.repeatRequest || crypto.randomUUID();
    delete draft.repeatRequest;
    draft.pendingRequest = requestId;
    draft.taskWorkflowId = wf.id;
    delete draft.taskId;
    commit();
    renderJob();
    updateRun();
    try {
      const task = await ctx.api(base + '/messages', {
        method: 'POST',
        body: {
          content: prompt,
          mode: 'comfy',
          assetIds: [...new Set(Object.values(bindings))],
          options: {
            workflow: graph,
            referenceNodes: bindings,
            workflowName: wf.name || '自定义工作流',
            workflowId: wf.id,
          },
          requestId,
        },
      });
      draft.taskId = task.id;
      draft.uncertain = false;
      commit();
      if (closed) return;
      job = task;
      renderJob();
      await readProgress();
    } catch (e) {
      if (/连接|超时|fetch|network/i.test(e.message)) {
        draft.uncertain = true;
        commit();
        if (!closed) await readProgress();
      } else {
        delete draft.pendingRequest;
        commit();
      }
      throw e;
    } finally {
      runBusy = false;
      if (!closed) updateRun();
    }
  }
  async function interactions(e) {
    const el = e.target.closest('button');
    if (!el || !root.contains(el)) return;
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    if (el.dataset.wfPreviewNode) {
      const asset = referenceImage(el.dataset.wfPreviewNode);
      if (asset) (ctx.inspectAsset || ctx.openAsset)(asset);
      return;
    }
    if (el.dataset.wfProblem) {
      if (!graph?.[el.dataset.wfProblem]) return;
      selected = el.dataset.wfProblem;
      selectedNodes.clear(); selectedNodes.add(selected);
      if (!advanced()) setMode('advanced');
      if (expanded) setExpanded(false);
      draw();
      renderNode();
      const panel = $('[data-wf-node-panel]');
      panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
      panel.querySelector('select, input, textarea, button')?.focus({ preventScroll: true });
      return;
    }
    if (el.dataset.wfNode) {
      if (!advanced()) setMode('advanced');
      selected = el.dataset.wfNode;
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (selectedNodes.has(selected) && selectedNodes.size > 1) { selectedNodes.delete(selected); selected = [...selectedNodes].at(-1); }
        else selectedNodes.add(selected);
      } else { selectedNodes.clear(); selectedNodes.add(selected); }
      draw();
      renderNode();
      return;
    }
    if (el.dataset.wfOutput) {
      (ctx.inspectAsset || ctx.openAsset)(project.assets.find((a) => a.id === el.dataset.wfOutput));
      return;
    }
    if (el.dataset.wfRemoveOutput) {
      const asset = project.assets.find(a => a.id === el.dataset.wfRemoveOutput);
      if (asset && await ctx.deleteAsset?.(asset)) {
        const fresh = await ctx.refreshProject();
        if (closed || !fresh) return;
        project = fresh;
        renderResults();
        renderFields();
      }
      return;
    }
    if (el.dataset.wfUse) {
      ctx.useAsset(
        project.assets.find((a) => a.id === el.dataset.id),
        el.dataset.wfUse,
      );
      return;
    }
    const op = el.dataset.wfOp;
    if(op==='rebind-parameters'&&wf&&graph){wf.parameterBindings=bindWorkflowParameters(graph,wf.libraryRevision||0);track();renderFields();notice('已按当前节点重新绑定基础参数。');return;}
    if (op === 'run-top') { await run(); return; }
    if (op === 'readable') { fitView = false; zoom = 1; draw(); flowCanvas?.zoom(1); locateNode(selected); return; }
    if (op === 'find-next') { if (searchMatches.length) locateNode(searchMatches[searchCursor = (searchCursor + 1) % searchMatches.length]); return; }
    if ((op === 'align-left' || op === 'align-top') && graph) {
      positions = arrangeWorkflowNodes(positions, selectedNodes, op === 'align-left' ? 'left' : 'top');
      draft.layouts[wf.id] = positions; fitView = false; track(); draw(); return;
    }
    if (op === 'export-original' && wf?.original) {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([wf.original.text], { type: 'application/json' }));
      a.href = url; a.download = wf.original.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return;
    }
    if (op === 'download-import-source' && importSource) {
      const a = document.createElement('a'), url = URL.createObjectURL(importSource);
      a.href = url; a.download = importSource.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return;
    }
    if (op === 'dismiss-import') {
      $('[data-wf-import-feedback]').hidden = true;
      $('[data-wf-op="import"]').focus();
      return;
    }
    if (op === 'library-retry') {
      if (libraryError) { await boot(true); return; }
      const slot = wf && librarySaves.get(wf.id);
      if (slot?.conflict) {
        notice('为避免覆盖另一窗口的更新，请点击“保存副本”保留当前版本。');
        return;
      }
      await queueLibrarySave(wf, true);
      return;
    }
    if (op === 'pick-resource') {
      const nodeId=el.dataset.node, workflow=wf;
      openAssetPicker({api:ctx.api,projectId,type:'image',max:1,signal:ctx.signal,onSelect:async items=>{
        const p=await ctx.refreshProject();if(closed||wf!==workflow)return;project=p;
        if(!graph[nodeId])throw Error('该节点已被移除，请重新选择。');
        draft.refs[wf.id] ||= {};draft.refs[wf.id][nodeId]=items[0].id;
        commit();renderFields();renderNode();
      }});
      return;
    }
    if (op === 'library-copy' && graph && Object.keys(graph).length) {
      const current = wf;
      const item = { id: crypto.randomUUID(), name: current.name + ' · 副本', json: structuredClone(graph),
        assistant: structuredClone(current.assistant), importCheck: structuredClone(current.importCheck), original: structuredClone(current.original) };
      draft.refs[item.id] = structuredClone(refs());
      draft.layouts[item.id] = structuredClone(positions);
      draft.imported.push(item);
      workflows.push(item);
      select('flow:' + item.id);
      await queueLibrarySave(item, true);
      return;
    }
    if (op === 'edit-text') { editText(el.dataset.key); return; }
    if (op === 'node-settings') {
      if (expanded) setExpanded(false);
      const panel = $('[data-wf-node-panel]');
      panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
      panel.querySelector('textarea, input, select, button')?.focus({ preventScroll: true });
      return;
    }
    if (op === 'assistant-check') {
      el.disabled = true;
      try { await checkAssistant(); } finally { if (el.isConnected) el.disabled = false; }
      return;
    }
    if (op === 'import-check') {
      el.disabled = true;
      try { await checkImportedWorkflow(); }
      finally { if (el.isConnected) el.disabled = false; }
      return;
    }
    if (op === 'new') {
      let number = 1;
      while (workflows.some((w) => w.name === '自定义工作流 ' + number)) number++;
      const item = { id: crypto.randomUUID(), name: '自定义工作流 ' + number, json: {} };
      draft.imported.push(item);
      workflows.push(item);
      draft.viewMode = 'advanced';
      userIntent = false;
      select('flow:' + item.id);
      $('[data-wf-new-type]').focus();
      return;
    }
    if (op === 'basic' || op === 'advanced') setMode(op);
    if (op === 'add') {
      const type = $('[data-wf-new-type]').value.trim(),
        current = wf;
      if (!status.nodeTypes?.includes(type))
        throw Error('请选择远端支持的节点类型。');
      const spec = await schema(type);
      if (closed || wf !== current || !graph) return;
      selected = addGraphNode(graph, type, spec);
      const area = $('[data-wf-board]');
      const left = Math.round(area.scrollLeft / zoom + 25),
        top = Math.round(area.scrollTop / zoom + 32),
        columns = Math.max(1, Math.floor((area.clientWidth / zoom - 25) / 280));
      let index = 0, slot;
      do {
        slot = { x: left + (index % columns) * 280, y: top + Math.floor(index / columns) * 132 };
        index++;
      } while (Object.values(positions).some(p => Math.abs(p.x-slot.x)<workflowNodeSize.width+24 && Math.abs(p.y-slot.y)<workflowNodeSize.height+24));
      positions[selected] = slot;
      selectedNodes.clear(); selectedNodes.add(selected);
      draft.layouts[wf.id] = positions;
      track();
      draw();
      renderNode();
      renderFields();
      $('[data-wf-new-type]').value = '';
    }
    if (op === 'delete' && selected && graph) {
      removeGraphNode(graph, schemas, selected);
      delete positions[selected];
      delete refs()[selected];
      draft.layouts[wf.id] = positions;
      selected = Object.keys(graph)[0] || '';
      selectedNodes.clear(); if (selected) selectedNodes.add(selected);
      track();
      draw();
      renderNode();
      renderFields();
    }
    if (op === 'undo') restore(past, future);
    if (op === 'redo') restore(future, past);
    if (op === 'fit') fitCanvas();
    if (op === 'canvas-expand') setExpanded(!expanded);
    if (op === 'layout' && graph) {
      positions = layoutGraph(graph);
      draft.layouts[wf.id] = positions;
      track();
      fitCanvas();
    }
    if (op === 'stop' && active(job) && !job.stopping) {
      job = await ctx.api(
        base + '/tasks/' + encodeURIComponent(job.id) + '/stop',
        { method: 'POST', body: {} },
      );
      renderJob();
    }
    if (op === 'locate' && progressView().matchesWorkflow && graph?.[job?.progress?.nodeId]) {
      selected = job.progress.nodeId;
      selectedNodes.clear(); selectedNodes.add(selected);
      setMode('advanced');
      root
        .querySelector('.wf-selected')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    if (op === 'paint') {
      const entries = Object.entries(graph),
        src = entries.find(([, n]) => n._meta?.title === 'ref_image_01'),
        ms = entries.find(([, n]) =>
          ['ref_mask', 'mask'].includes(n._meta?.title),
        );
      const orig = project.assets.find((a) => a.id === refs()[src?.[0]]),
        current = wf;
      if (!orig) throw Error('请先选择原图。');
      maskClose = openMaskEditor({
        asset: orig,
        existing: project.assets.find((a) => a.id === refs()[ms[0]]),
        notify: notice,
        save: async (file) => {
          const asset = await upload(file);
          if (closed || wf !== current) return;
          refs()[ms[0]] = asset.id;
          track();
          renderFields();
        },
      });
    }
    if (op === 'run') await run();
    if (op === 'reload') {
      userIntent = false;
      await boot(true);
    }
    if (op === 'recheck') {
      const checked = await readProgress();
      if (checked && !closed && !job && draft.uncertain) {
        draft.repeatRequest = draft.pendingRequest;
        delete draft.uncertain;
        commit();
        renderJob();
        notice('项目尚无这次提交，可重新运行。');
      }
    }
    if (op === 'smaller' || op === 'larger') {
      fitView = false;
      zoom = Math.max(0.05, Math.min(2, zoom * (op === 'larger' ? 1.25 : 0.8)));
      flowCanvas?.zoom(zoom);
    }
    if (op === 'import') $('[data-wf-file]').click();
    if (op === 'export-api' && wf) downloadJson(wf.name + '.json', graph);
    if (op === 'export' && (wf || board)) {
      const exported = board ? structuredClone(board) : null;
      for (const n of exported?.nodes || []) {
        n.position = positions[n.id];
        const text = draft.legacyText[board.id + '/' + n.id];
        if (text !== undefined) {
          n.metadata ??= {};
          n.metadata.prompt = text;
          if (n.type === 'text') n.metadata.content = text;
        }
      }
      const packet = await packWorkflow({
        project,
        wf,
        graph,
        positions,
        bindings: wf ? refs() : {},
        board: exported,
        readBoardMedia: (n) => boardMedia(project, n),
      });
      downloadJson((packet.name || '画布') + '.moshu.json', packet);
    }
    if (op === 'old-prompt') {
      const prompt = $('[data-wf-old]').value.trim();
      const target =
        workflows.find((w) => w.id === 'moshu-t2i') || workflows[0];
      if (!prompt || !target) throw Error('需要节点文本和可用工作流。');
      select('flow:' + target.id);
      const slot = promptSlot(graph);
      if (slot) {
        graph[slot.id].inputs[slot.key] = prompt;
        track();
        renderFields();
        renderNode();
      }
    }
    if (op === 'old-asset' && legacyBlob) {
      const n = board.nodes.find((n) => n.id === selected);
      const file = new File(
        [legacyBlob],
        (n.title || '画布素材') + '.' + legacyBlob.type.split('/')[1],
        { type: legacyBlob.type },
      );
      const a = await upload(file);
      if (!closed) ctx.openAsset(a);
    }
  }
  async function upload(file) {
    const a = await ctx.api(base + '/uploads', {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-Filename': encodeURIComponent(file.name),
      },
      body: file,
    });
    const p = await ctx.refreshProject();
    if (!closed && p) project = p;
    return a;
  }
  async function changed(e) {
    const el = e.target;
    if (el.matches('[data-wf-input][type="number"]') && !el.validity.valid) {
      el.reportValidity();
      return;
    }
    if (el.matches('[data-wf-port]')) {
      const key = el.dataset.wfPort;
      if (!el.value) disconnect(graph, schemas, selected, key);
      else {
        const [id, port] = JSON.parse(el.value);
        if (!canConnect(graph, schemas, id, port, selected, key))
          throw Error('端口类型不兼容，或此连接会形成循环。');
        graph[selected].inputs[key] = [id, port];
      }
      track();
      draw();
      renderFields();
      renderNode();
      return;
    }
    if (el.matches('[data-wf-link]')) {
      const link = graph[selected].inputs[el.dataset.wfLink];
      if (
        linked(link, graph) &&
        graph[el.value]?.class_type === graph[link[0]].class_type &&
        !dependsOn(el.value, selected, new Set())
      ) {
        link[0] = el.value;
        track();
        draw();
        renderNode();
      }
      return;
    }
    if (el.matches('[data-wf-select]')) {
      await chooseWorkflow(el.value);
      return;
    }
    if (el.matches('[data-wf-file]')) {
      const file = el.files[0];
      if (!file) return;
      importSource = file;
      el.disabled = true;
      const importButtons = [...root.querySelectorAll('[data-wf-op="import"]')];
      importButtons.forEach(button => { button.disabled = true; });
      const feedback = $('[data-wf-import-feedback]');
      feedback.hidden = false;
      feedback.dataset.state = 'loading';
      feedback.querySelector('[data-wf-import-heading]').textContent = '正在导入“' + file.name + '”…';
      feedback.querySelector('[data-wf-import-detail]').textContent = '正在读取文件并核对节点参数。';
      try {
        let input, originalText = await file.text();
        try { input = JSON.parse(originalText); }
        catch { throw Error('文件不是有效的 JSON，请重新导出工作流。'); }
        if (input?.format !== 'moshu-workflow' && file.size > 8 * 1024 * 1024) throw Error('普通工作流 JSON 超过 8 MB，请精简附加数据后重新导入。原文件没有被修改。');
        const comfyUi = isComfyWorkflow(input);
        const definitions = comfyUi ? await currentDefinitions() : null;
        if (closed) return;
        const restored = await unpackWorkflow(input, {
          project,
          upload,
          name: file.name.replace(/\.json$/i, ''),
          nodeDefinitions: definitions,
        });
        if (closed) return;
        if (restored.board) {
          draft.boards.push(restored.board);
          boards.push(restored.board);
          select('board:' + restored.board.id);
          feedback.hidden = true;
          return;
        }
        const f = {
          id: crypto.randomUUID(),
          name: restored.name,
          json: restored.graph,
          parameterBindings: restored.parameterBindings,
          original: restored.original || (input?.format !== 'moshu-workflow' && file.size <= 8 * 1024 * 1024 ? { name: file.name, text: originalText } : undefined),
        };
        let check;
        try {
          const defs = definitions || await currentDefinitions();
          check = auditAgentGraph(f.json, defs, [], restored.bindings, { allowRemoteImages: true });
        } catch (error) {
          check = { issues: ['资源尚未核对，请检查 ComfyUI 连接。' + error.message], notes: [] };
        }
        if (closed) return;
        f.importCheck = { ...check, conversionNotes: restored.notes || [] };
        if (comfyUi) draft.viewMode = 'advanced';
        draft.refs[f.id] = restored.bindings;
        draft.layouts[f.id] = comfyUi ? normalizePositions(restored.positions) : restored.positions;
        draft.imported.push(f);
        workflows.push(f);
        select('flow:' + f.id);
        await queueLibrarySave(f, true);
        if (comfyUi) fitCanvas();
        feedback.hidden = true;
      } catch (error) {
        if (!closed) {
          feedback.hidden = false;
          feedback.dataset.state = /暂不支持|无法转换|子图|自定义控件/.test(error.message) ? 'unsupported' : 'error';
          feedback.querySelector('[data-wf-import-heading]').textContent = (feedback.dataset.state === 'unsupported' ? '暂不支持此文件中的部分结构：' : '未能导入：') + file.name;
          feedback.querySelector('[data-wf-import-detail]').textContent = error.message;
        }
        throw error;
      } finally {
        el.value = '';
        el.disabled = false;
        importButtons.forEach(button => { button.disabled = false; });
      }
      return;
    }
    if (el.matches('[data-wf-ref]')) {
      if (
        el.value !== refs()[el.dataset.wfRef] &&
        graph?.[el.dataset.wfRef]?._meta?.title === 'ref_image_01'
      ) {
        for (const [id, n] of Object.entries(graph))
          if (['ref_mask', 'mask'].includes(n._meta?.title)) delete refs()[id];
      }
      if (el.value) refs()[el.dataset.wfRef] = el.value;
      else delete refs()[el.dataset.wfRef];
      track();
      renderFields();
      renderNode();
      return;
    }
    if (el.matches('[data-wf-upload]')) {
      const file = el.files[0];
      if (!file) return;
      const original = wf;
      el.disabled = true;
      try {
        const a = await upload(file);
        if (!closed && original === wf) {
          const key = el.dataset.wfUpload;
          if (graph[key]?._meta?.title === 'ref_image_01')
            for (const [id, n] of Object.entries(graph))
              if (n._meta?.title === 'ref_mask') delete refs()[id];
          refs()[key] = a.id;
          track();
          renderFields();
          renderNode();
        }
      } finally {
        el.disabled = false;
      }
      return;
    }
  }
  function edited(e) {
    const el = e.target;
    if (el.matches('[data-wf-find]')) {
      searchMatches = findWorkflowNodes(graph, el.value); searchCursor = -1;
      $('[data-wf-find-count]').textContent = el.value.trim() ? (searchMatches.length ? searchMatches.length + ' 个匹配，回车定位' : '没有匹配节点') : '';
      draw(); return;
    }
    if (el.matches('[data-wf-basic]')) {
      const id = el.dataset.wfBasic,
        key = el.dataset.key,
        value = el.type === 'number' ? el.valueAsNumber : el.value;
      if (typeof value === 'number' && !Number.isFinite(value)) return;
      if(!resolveWorkflowParameters(graph,wf.parameterBindings).fields.some(field=>field.id===id&&field.key===key)){notice('参数绑定已变化，请重新查看运行设置。');renderFields();return;}
      graph[id].inputs[key] = value;
      track();
      if (selected === id) renderNode();
      return;
    }
    if (el.matches('[data-wf-prompt]')) {
      const s = resolveWorkflowParameters(graph,wf.parameterBindings).prompt;
      if(!s){notice('画面描述绑定已失效，请重新识别参数。');renderFields();return;}
      graph[s.id].inputs[s.key] = el.value;
      track();
      if (selected === s.id) renderNode();
    }
    if (el.matches('[data-wf-input]')) {
      const key = el.dataset.wfInput;
      if (el.type === 'number' && !el.validity.valid) return;
      const v =
        el.type === 'checkbox'
          ? el.checked
          : el.type === 'number'
            ? el.valueAsNumber
            : el.value;
      if (typeof v === 'number' && !Number.isFinite(v)) return;
      const definition = inputSchema(schemas[graph[selected].class_type])[key];
      const choices = Array.isArray(definition?.[0]) ? definition[0] : definition?.[0] === 'COMBO' ? definition[1]?.options : null;
      graph[selected].inputs[key] = choices?.find(choice => String(choice) === String(v)) ?? v;
      const selectingImage = key === 'image' && ['LoadImage', 'LoadImageMask'].includes(graph[selected].class_type);
      if (selectingImage) delete refs()[selected];
      track();
      if (selectingImage) {
        renderFields();
        const area = $('[data-wf-node-panel]');
        area.querySelector('.wf-image-preview')?.remove();
        area.querySelector('.wf-params').insertAdjacentHTML('afterend', imagePreview(selected));
      }
      const s = resolveWorkflowParameters(graph,wf.parameterBindings).prompt;
      if (s?.id === selected && s.key === key && $('[data-wf-prompt]')) $('[data-wf-prompt]').value = v;
      for (const control of root.querySelectorAll('[data-wf-basic]'))
        if (control.dataset.wfBasic === selected && control.dataset.key === key)
          control.value = v;
    }
    if (el.matches('[data-wf-old]')) {
      draft.legacyText[board.id + '/' + selected] = el.value;
      commit();
    }
  }
  function finishWire(from, to) {
    if (!graph?.[from] || !graph?.[to] || from === to) return;
    const spec = schemas[graph[from].class_type];
    const inputs = inputSchema(schemas[graph[to].class_type]);
    const choices = [];
    for (const [port, type] of (spec?.output || []).entries())
      for (const key of Object.keys(inputs)) {
        if (canConnect(graph, schemas, from, port, to, key))
          choices.push({
            port,
            key,
            label:
              (spec.output_name?.[port] || type) + ' → ' + (fields[key] || key),
          });
      }
    if (!choices.length) {
      notice('这两个节点没有兼容的端口，或连接会形成循环。');
      return;
    }
    const connect = ({ port, key }) => {
      graph[to].inputs[key] = [from, port];
      selected = to;
      track();
      draw();
      renderNode();
      renderFields();
    };
    if (choices.length === 1) {
      connect(choices[0]);
      return;
    }
    linkMenu?.close();
    const chooser = document.createElement('dialog');
    linkMenu = chooser;
    chooser.className = 'wf-port-dialog';
    chooser.setAttribute('aria-label', '选择连接端口');
    chooser.innerHTML =
      '<h3>选择连接端口</h3>' +
      choices
        .map(
          (x, i) => '<button data-j="' + i + '">' + esc(x.label) + '</button>',
        )
        .join('') +
      '<button>取消</button>';
    document.body.append(chooser);
    chooser.addEventListener(
      'close',
      () => {
        chooser.remove();
        if (linkMenu === chooser) linkMenu = null;
      },
      { once: true },
    );
    chooser.onclick = (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-j')) connect(choices[Number(b.dataset.j)]);
      chooser.close();
    };
    chooser.showModal();
  }
  function down(e) {
    if (e.target.closest('[data-wf-assistant], .fusion-workflow-canvas')) return;
    const node = e.target.closest('.wf-node');
    if (
      graph &&
      advanced() &&
      node &&
      e.target.closest('.wf-out') &&
      e.button === 0
    ) {
      const from = node.dataset.wfNode;
      const layer = $('.wf-wires'),
        path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'wf-pending-wire');
      layer.append(path);
      linkDrag = { from, path, layer };
      node.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (!node || e.button !== 0) return;
    const id = node.dataset.wfNode;
    drag = {
      node,
      id,
      x: e.clientX,
      y: e.clientY,
      pos: { ...positions[id] },
      group: Object.fromEntries((selectedNodes.has(id) ? [...selectedNodes] : [id]).filter(key => positions[key]).map(key => [key, { ...positions[key] }])),
      moved: false,
    };
    node.setPointerCapture(e.pointerId);
  }
  function moving(e) {
    if (linkDrag) {
      const rect = linkDrag.layer.getBoundingClientRect();
      linkDrag.path.setAttribute(
        'd',
        wirePath(positions[linkDrag.from], {
          x: (e.clientX - rect.left) / zoom,
          y: (e.clientY - rect.top) / zoom - workflowNodeSize.height / 2,
        }),
      );
      return;
    }
    if (!drag) return;
    const dx = (e.clientX - drag.x) / zoom,
      dy = (e.clientY - drag.y) / zoom;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    fitView = false;
    const moved = arrangeWorkflowNodes(drag.group, Object.keys(drag.group), 'move', { x: dx, y: dy });
    Object.assign(positions, moved);
    for (const card of $('[data-wf-board]').querySelectorAll('[data-wf-node]')) {
      const p = moved[card.dataset.wfNode];
      if (p) { card.style.left = p.x + 'px'; card.style.top = p.y + 'px'; }
    }
    for (const path of root.querySelectorAll('[data-wf-from]'))
      if ([path.dataset.wfFrom, path.dataset.wfTo].some(id => Object.hasOwn(moved, id)))
        path.setAttribute(
          'd',
          wirePath(
            positions[path.dataset.wfFrom],
            positions[path.dataset.wfTo],
          ),
        );
  }
  function up(ev) {
    if (linkDrag) {
      const { from, path } = linkDrag;
      path.remove();
      linkDrag = null;
      ignoreClick = true;
      setTimeout(() => (ignoreClick = false), 0);
      const target = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest('.wf-node');
      if (target && ev.type === 'pointerup')
        finishWire(from, target.dataset.wfNode);
      return;
    }
    if (!drag) return;
    const { id, moved } = drag;
    drag = null;
    if (!moved) return;
    ignoreClick = true;
    setTimeout(() => {
      ignoreClick = false;
    }, 0);
    draft.layouts[wf?.id || 'board:' + board.id] = positions;
    selected = id;
    if (!selectedNodes.has(id)) { selectedNodes.clear(); selectedNodes.add(id); }
    captureChange();
    commit();
    draw();
    renderNode();
  }
  const events = new AbortController(),
    opts = { signal: events.signal };
  root.addEventListener(
    'click',
    (e) => interactions(e).catch((e) => notice(e.message)),
    opts,
  );
  root.addEventListener(
    'change',
    (e) => changed(e).catch((e) => notice(e.message)),
    opts,
  );
  root.addEventListener('input', edited, opts);
  root.addEventListener('load', previewLoaded, { ...opts, capture: true });
  root.addEventListener('error', previewFailed, { ...opts, capture: true });
  root.addEventListener('pointerdown', down, opts);
  root.addEventListener('pointermove', moving, opts);
  root.addEventListener('pointerup', up, opts);
  root.addEventListener('pointercancel', up, opts);
  document.addEventListener('keydown', canvasKey, opts);
  const resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (!closed && fitView && !drag && !linkDrag) draw();
    });
  });
  resizeObserver.observe($('[data-wf-board]'));
  const unsubscribe = ctx.subscribeProject?.((fresh) => {
    if (closed || fresh.id !== projectId) return;
    const assetsChanged = JSON.stringify(project.assets.map(a => [a.id, a.url, a.mime])) !==
      JSON.stringify(fresh.assets.map(a => [a.id, a.url, a.mime]));
    project = fresh;
    job =
      project.tasks.find(
        (t) =>
          workflowTask(t) && (t.id === draft.taskId ||
          (draft.pendingRequest && t.requestId === draft.pendingRequest)),
      ) || null;
    if (job && (draft.taskId !== job.id || draft.uncertain)) {
      draft.taskId = job.id;
      draft.uncertain = false;
      commit();
    }
    renderJob();
    if (assetsChanged) {
      if (refreshImportIssues()) commit();
      renderResults();
      renderFields();
      renderNode();
      paintNodeProgress();
    }
  });
  boot().catch((e) => notice(e.message));
  const cleanup = () => {
    for (const slot of librarySaves.values()) {
      clearTimeout(slot.timer);
      if (slot.pending && !slot.error) void flushLibrarySave(slot);
    }
    closed = true;
    if (expanded) setExpanded(false);
    resizeObserver.disconnect();
    cancelAnimationFrame(resizeFrame);
    closeAssistant();
    flowCanvas?.destroy();
    serial++;
    maskClose?.();
    textDialog?.close();
    linkMenu?.close();
    unsubscribe?.();
    events.abort();
    clearTimeout(timer);
    releaseMedia();
  };
  ctx.signal?.addEventListener('abort', cleanup, { once: true });
  return cleanup;
}
