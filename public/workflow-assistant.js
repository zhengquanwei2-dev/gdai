import { renderChatSurface, disposeFusionSurfaces } from './fusion/fusion.js';
import { mountWorkflowCanvas } from './fusion/workflow.js';
import { layoutGraph, nodeTitle, linked } from './workflow-data.js';

export function mountWorkflowAssistant(
  root,
  { base, getGraph, getWorkflow, onApplied, save, graphView, esc, icon, onMascotActivity },
) {
  const el = root.querySelector('[data-wf-assistant]');
  const previousSlot = el.querySelector('[data-character-slot]');
  el.innerHTML =
    '<div class="wf-agent-head"><strong>' +
    icon('sparkles') +
    ' 工作流助手</strong><label class="wf-agent-history"><span>搭建记录</span><select data-agent-history aria-label="查看工作流助手记录"><option value="">新需求</option></select></label><button type="button" class="wf-btn" data-agent-toggle aria-expanded="false">描述需求</button></div><div data-agent-thread></div><div data-agent-form hidden><label class="wf-label"><span>希望这张工作流做什么？</span><textarea data-agent-request rows="2" maxlength="3200" placeholder="例如：将商品图做成海报，保留商品轮廓，再放大两倍。"></textarea></label><div class="wf-agent-actions"><label><input type="checkbox" data-agent-existing> 参考当前画布</label><button class="wf-btn" type="button" data-agent-start>开始搭建</button><button class="wf-btn" type="button" data-agent-cancel hidden>取消搭建</button></div></div><p class="wf-agent-progress" role="status" data-agent-progress hidden></p><div data-agent-preview hidden><div class="wf-board wf-agent-board" aria-label="助手正在搭建的工作流画布"></div><div data-agent-check></div><div class="wf-agent-actions" data-agent-review hidden><button class="wf-run" type="button" data-agent-save>保存为新工作流</button><button class="wf-btn" type="button" data-agent-discard>放弃草稿</button></div></div>';
  const characterSlot = previousSlot || document.createElement('div');
  characterSlot.dataset.characterSlot = '';
  characterSlot.className = 'wf-character-slot';
  el.querySelector('[data-agent-form]').prepend(characterSlot);
  el.dispatchEvent(new CustomEvent('moshu-character-slot-ready', { bubbles: true }));
  const $ = (selector) => el.querySelector(selector),
    form = $('[data-agent-form]'),
    toggle = $('[data-agent-toggle]'),
    request = $('[data-agent-request]'),
    start = $('[data-agent-start]'),
    cancel = $('[data-agent-cancel]'),
    preview = $('[data-agent-preview]'),
    canvas = $('.wf-agent-board'),
    review = $('[data-agent-review]'),
    progress = $('[data-agent-progress]'),
    existing = $('[data-agent-existing]');
  let pending = null,
    controller = null,
    closed = false, taskId = '', lastSeq = 0, currentRequestId = '', submitSnapshot = null, lastTask = null, selectionEpoch = 0, submitting = false;
  const history = $('[data-agent-history]');
  const followLabel = document.createElement('label');
  followLabel.className = 'wf-agent-follow';
  followLabel.innerHTML = '<input type="checkbox" checked> 跟随搭建进度';
  preview.prepend(followLabel);
  const follow = followLabel.querySelector('input');
  follow.onchange = () => { if(follow.checked && pending) plot(pending); };
  const applyButton = document.createElement('button');
  applyButton.type = 'button'; applyButton.className = 'wf-btn'; applyButton.textContent = '应用到当前工作流'; applyButton.hidden = true;
  review.prepend(applyButton);
  let historyTasks = [];
  const stage = mountWorkflowCanvas(canvas, { onMove() {}, onConnect() {}, onViewport() {} });
  const handledKey = 'moshu:workflow-assistant-handled:' + base;
  const submitKey = 'moshu:workflow-assistant-submit:' + base;
  const terminal = state => ['done','failed','stopped','interrupted'].includes(state);
  async function json(path, options = {}) {
    const response = await fetch(base + '/workflow-assistant/tasks' + path, { ...options, headers: { 'Content-Type':'application/json' }, cache:'no-store' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(result.error || '任务读取失败（' + response.status + '）');
    return result;
  }
  function markHandled() { try { if (taskId) localStorage.setItem(handledKey, taskId); } catch {} }
  function paintThread(message) {
    const rows = [];
    if (lastTask?.request) rows.push({ id: 'request-' + lastTask.id, role:'user', content:lastTask.request, createdAt:lastTask.createdAt, html:'<article class="msg mine"><img class="message-avatar" src="/avatar-user.svg" alt=""><div class="msg-who">你</div><div class="bubble"><p class="preserve">' + esc(lastTask.request) + '</p></div></article>' });
    if (message) rows.push({ id:'status-' + (taskId || 'draft'), role:'assistant', content:message, createdAt:lastTask?.updatedAt || new Date().toISOString(), html:'<article class="msg theirs"><img class="message-avatar" src="/avatar-xiaoshu.svg" alt=""><div class="msg-who">小枢 · 工作流助手</div><div class="bubble"><p class="preserve">' + esc(message) + '</p></div></article>' });
    renderChatSurface($('[data-agent-thread]'), { messages:rows, isRunning:!!controller, threadKey:taskId || 'new' });
  }
  const signalMascot = (phase, count) => {
    if (!closed) onMascotActivity?.(phase ? { kind: 'workflow', phase, ...(Number.isSafeInteger(count) ? { count } : {}) } : null);
  };
  function say(s) {
    progress.textContent = s;
    progress.hidden = !s;
    if (s) paintThread(s);
  }
  function setBusy(b) {
    request.disabled = b;
    existing.disabled = b;
    start.hidden = b || !!pending;
    cancel.hidden = !b || !taskId;
    history.disabled = submitting;
    toggle.disabled = b || !!pending;
  }
  function clear() {
    pending = null;
    preview.hidden = true;
    review.hidden = true;
    $('[data-agent-check]').replaceChildren();
    stage.render({nodes:[],edges:[],positions:{},selected:'',selectedIds:[],fit:true,workflowKey:'empty',editable:false});
    setBusy(false);
  }
  function plot(flow) {
    const positions = layoutGraph(flow.json),
      entries = Object.entries(flow.json),
      nodes = entries.map(([id, n]) => ({
        id,
        title: nodeTitle(n),
        subtitle: n.class_type,
      }));
    const edges = entries.flatMap(([id, n]) =>
      Object.values(n.inputs)
        .filter((v) => linked(v, flow.json))
        .map((v) => [String(v[0]), id]),
    );
    stage.render({nodes, edges, positions, selected:flow.last || '', selectedIds:flow.last ? [flow.last] : [], fit: follow.checked && !flow.last, workflowKey:taskId, editable:false});
    if (flow.last && follow.checked) stage.locate(flow.last);
  }
  function receive(ev) {
    if (ev.seq && ev.seq <= lastSeq) return;
    if (ev.seq) lastSeq = ev.seq;
    if (['task','heartbeat'].includes(ev.type)) return;
    if (ev.type === 'status') { if(lastTask && ev.state) lastTask.state = ev.state; say(ev.message); return; }
    if (ev.type === 'error') { say(ev.message); return; }
    if (ev.type === 'phase') {
      // The first phase is a server-owned status; subsequent messages may contain
      // arbitrary model text. Only the phase, never that text, reaches the mascot.
      signalMascot(ev.message === '正在读取当前 ComfyUI 的节点和模型清单…' ? 'resources' : 'planning');
      return say(ev.message);
    }
    if (ev.type === 'header') {
      pending = { name: ev.name, json: {}, bindings: {}, assistant: null };
      preview.hidden = false;
      plot(pending);
      signalMascot('nodes', 0);
      return;
    }
    if (!pending) throw Error('未收到工作流开头。');
    if (ev.type === 'node') {
      pending.json[ev.id] = ev.node;
      pending.last = ev.id;
      if (ev.binding) pending.bindings[ev.id] = ev.binding;
      plot(pending);
      const count = Object.keys(pending.json).length;
      signalMascot('nodes', count);
      say(
        '已搭建 ' +
          count +
          ' 个节点 · ' +
          nodeTitle(ev.node),
      );
      return;
    }
    if (ev.type === 'finish') {
      pending.assistant = {
        summary: ev.summary,
        requirements: ev.requirements,
        issues: ev.issues,
        notes: ev.notes,
      };
      $('[data-agent-check]').innerHTML = assistantReport(
        pending.assistant,
        esc,
      );
      say(
        (ev.issues || []).length
          ? '设计已完成，有 ' + ev.issues.length + ' 项需要处理。'
          : '设计已完成，可以保存后继续编辑。',
      );
    }
  }
  function hydrate(task) {
    taskId = task.id; lastTask = task; lastSeq = task.lastEventId || 0;
    request.value = task.request; form.hidden = false;
    toggle.setAttribute('aria-expanded', 'true'); toggle.textContent = '收起';
    const draft = task.draft || {};
    pending = draft.name || Object.keys(draft.graph || {}).length ? {
      name: draft.name || '助手工作流', json: draft.graph || {}, bindings: draft.bindings || {},
      assistant: task.state === 'done' ? { summary:draft.summary || '', requirements:draft.requirements || [], issues:draft.issues || [], notes:draft.notes || [] } : null,
    } : null;
    preview.hidden = !pending;
    if (pending) plot(pending);
    review.hidden = !pending;
    $('[data-agent-save]').disabled = !pending?.assistant;
    applyButton.hidden = !task.workflowId || task.baseRevision == null;
    applyButton.disabled = !pending?.assistant;
    if (pending?.assistant) $('[data-agent-check]').innerHTML = assistantReport(pending.assistant, esc);
    say(task.message); setBusy(!terminal(task.state));
  }
  async function refreshHistory() {
    const result = await json(''); if (closed) return [];
    historyTasks = result.tasks || [];
    history.innerHTML = '<option value="">新需求</option>' + historyTasks.map(task => '<option value="' + esc(task.id) + '">' + esc(({queued:'排队',running:'执行中',done:'已完成',failed:'未完成',stopped:'已停止',interrupted:'已中断'}[task.state] || task.state) + ' · ' + task.request.slice(0,34)) + '</option>').join('');
    history.value = taskId; return historyTasks;
  }
  async function watch(task) {
    controller?.abort();
    const local = new AbortController(); controller = local;
    hydrate(task);
    try {
      for (let attempt = 0; attempt < 4 && !closed && !local.signal.aborted; attempt++) {
        try {
          const response = await fetch(base + '/workflow-assistant/tasks/' + encodeURIComponent(taskId) + '/events?after=' + lastSeq, { signal: local.signal, cache:'no-store' });
          if (!response.ok) throw Error('暂时无法读取执行进度');
          const reader = response.body.getReader(), decoder = new TextDecoder(); let tail = '';
          try {
            for (;;) {
              const {value,done} = await reader.read();
              if (closed || local.signal.aborted) return;
              tail += decoder.decode(value, {stream:!done});
              const lines = tail.split('\n'); tail = lines.pop();
              for (const line of lines) if (line.trim()) receive(JSON.parse(line));
              if (done) { if(tail.trim())receive(JSON.parse(tail)); break; }
            }
          } finally { reader.releaseLock(); }
        } catch (error) { if (local.signal.aborted || closed) return; say('连接中断，正在找回同一任务的进度…'); }
        const snapshot = await json('/' + encodeURIComponent(taskId));
        if (closed || local.signal.aborted) return;
        hydrate(snapshot);
        if (terminal(snapshot.state)) { await refreshHistory(); return; }
        await new Promise(resolve => setTimeout(resolve, Math.min(4000, 800 * (attempt + 1))));
      }
      if (!closed && !local.signal.aborted) say('进度连接暂不可用，任务仍在后台保留。可从搭建记录重新打开。');
    } catch (error) { if (!closed && !local.signal.aborted) say(error.message); }
    finally { if (controller === local) { controller = null; if(!closed)setBusy(!!lastTask && !terminal(lastTask.state)); } }
  }
  async function build() {
    const prompt = request.value.trim();
    if (!prompt) { request.focus(); say('请先描述希望创建的工作流。'); return; }
    if (controller || pending || submitting || lastTask && !terminal(lastTask.state)) return;
    submitting = true;
    setBusy(true); signalMascot('preparing'); say('正在保存这次搭建任务…');
    try {
      let stored; try { stored = JSON.parse(localStorage.getItem(submitKey) || 'null'); } catch {}
      const workflowContext=existing.checked ? await getWorkflow?.() : null;
      submitSnapshot = stored?.request === prompt ? stored : {requestId:crypto.randomUUID(),request:prompt,currentGraph:existing.checked ? structuredClone(getGraph()) : null,...workflowContext};
      try { localStorage.setItem(submitKey, JSON.stringify(submitSnapshot)); } catch {}
      currentRequestId = submitSnapshot.requestId;
      const task = await json('', {method:'POST',body:JSON.stringify(submitSnapshot)});
      if (closed) return;
      submitting = false;
      try { localStorage.removeItem(submitKey); } catch {}
      await refreshHistory(); history.value = task.id;
      await watch(task);
    } catch (error) { if (!closed) { say(error.message + '。重试会核对同一次提交。'); signalMascot('failure'); } }
    finally { submitting = false; if(!closed)setBusy(!!lastTask && !terminal(lastTask.state)); }
  }
  history.onchange = async () => {
    const epoch = ++selectionEpoch;
    controller?.abort(); controller = null; clear();
    taskId = history.value; lastTask = null;
    if (!taskId) { request.value = ''; form.hidden = false; say('描述新需求，开始搭建。'); return; }
    try { const task = await json('/' + encodeURIComponent(taskId)); if(!closed && epoch === selectionEpoch) await watch(task); } catch(error) { if(!closed && epoch === selectionEpoch)say(error.message); }
  };
  void refreshHistory().then(tasks => {
    if (closed || controller || selectionEpoch || submitting) return;
    let handled; try { handled = localStorage.getItem(handledKey); } catch {}
    const task = tasks.find(t => !terminal(t.state)) || (tasks[0]?.id !== handled ? tasks[0] : null);
    if (task) { history.value = task.id; return watch(task); }
  }).catch(error => { if(!closed)say('搭建记录读取失败：' + error.message); });
  toggle.onclick = () => {
    form.hidden = !form.hidden;
    toggle.setAttribute('aria-expanded', String(!form.hidden));
    toggle.textContent = form.hidden ? '描述需求' : '收起';
    if (form.hidden) signalMascot(null);
    if (!form.hidden) request.focus();
    el.dispatchEvent(new CustomEvent('moshu-character-slot-ready', { bubbles: true }));
  };
  start.onclick = build;
  cancel.onclick = async () => {
    if (!taskId) return; cancel.disabled = true;
    try { const task = await json('/' + encodeURIComponent(taskId) + '/stop', {method:'POST'}); if(!closed) say(task.message); }
    catch(error) { if(!closed)say(error.message); }
    finally { cancel.disabled = false; }
  };
  $('[data-agent-discard]').onclick = () => {
    if(lastTask && !terminal(lastTask.state)) { say('请先停止搭建，再放弃草稿。'); return; }
    markHandled(); clear();
    lastTask = null; taskId = ''; history.value = '';
    signalMascot(null);
    say('草稿已放弃。');
  };
  $('[data-agent-save]').onclick = async () => {
    if (!pending?.assistant) return;
    const { name, json, bindings, assistant } = pending;
    $('[data-agent-save]').disabled = true;
    try { await save({ name, json, bindings, assistant, draftId:taskId }); }
    catch(error) { if(!closed) { say(error.message); $('[data-agent-save]').disabled = false; } return; }
    if(closed)return;
    markHandled(); clear();
    signalMascot(null);
    say('已保存新工作流。');
    form.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '描述需求';
  };
  applyButton.onclick = async () => {
    if(!pending?.assistant || !lastTask?.workflowId) return;
    applyButton.disabled = true;
    try {
      await getWorkflow?.();
      const result = await json('/' + encodeURIComponent(taskId) + '/apply', {method:'POST'});
      if(closed)return;
      await onApplied?.(result);
      markHandled(); clear(); signalMascot(null);
      say('已应用到原工作流，修改前的版本已保存为可恢复副本。');
    } catch(error) { if(!closed)say(error.message + '；也可以保存为新工作流。'); }
    finally { if(!closed)applyButton.disabled = false; }
  };
  return () => {
    if (closed) return;
    signalMascot(null);
    closed = true;
    controller?.abort();
    stage.destroy(); disposeFusionSurfaces(el);
  };
}
export function assistantReport(info, esc) {
  if (!info) return '';
  const list = (title, items) =>
    items?.length
      ? '<p><strong>' +
        title +
        '</strong></p><ul>' +
        items.map((s) => '<li>' + esc(s) + '</li>').join('') +
        '</ul>'
      : '';
  return (
    '<div class="wf-agent-report">' +
    (info.summary ? '<p>' + esc(info.summary) + '</p>' : '') +
    list('待补齐或调整', info.issues) +
    list('可选改进', info.notes) +
    '</div>'
  );
}
