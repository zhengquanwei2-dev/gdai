import { WebSocket } from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';

const nodeKey = (value) => value === null || value === undefined ? '' : String(value);
const numeric = (value) => typeof value === 'number' && Number.isFinite(value);

// Comfy's `executed` event is only emitted for UI outputs. A following
// `executing` event also confirms that the previous sequential node finished.
// Node-count estimates remain below 100 until the app saves the output.
export function createComfyProgress({ promptId = '', nodeIds = [], initial } = {}) {
  let target = promptId;
  const known = new Set(nodeIds.map(String));
  const completed = new Set(initial?.completedNodeIds || []);
  const cached = new Set(initial?.cachedNodeIds || []);
  let state = {
    phase: 'queued', nodeId: '', current: null, total: null,
    connected: true, estimated: true, ...initial,
  };
  let highWater = Number.isFinite(initial?.percent) ? Math.min(99, initial.percent) : 0;
  function snapshot() {
    const current = numeric(state.current) && state.current >= 0 ? state.current : null;
    const total = numeric(state.total) && state.total > 0 ? state.total : null;
    const nodePercent = current !== null && total !== null
      ? Math.min(100, Math.floor(current / total * 100)) : null;
    const count = known.size;
    const done = [...completed].filter(id => !count || known.has(id));
    const fraction = state.nodeId && !completed.has(state.nodeId) && nodePercent !== null
      ? nodePercent / 100 : 0;
    if (count) highWater = Math.max(highWater, Math.min(99, Math.floor((done.length + fraction) / count * 100)));
    if (state.phase === 'saving') highWater = 99;
    return {
      ...state, current, total, nodePercent,
      completedNodeIds: done, cachedNodeIds: [...cached], completedNodes: done.length,
      totalNodes: count, percent: count ? highWater : state.phase === 'queued' ? 0 : null,
    };
  }
  function connection(connected) {
    state.connected = connected;
    // The remote may have moved on while disconnected. Wait for a fresh node
    // event before highlighting anything again.
    if (!connected) { state.nodeId = ''; state.current = null; state.total = null; }
    return snapshot();
  }
  function accept(event) {
    const data = event?.data;
    if (!target || !data || data.prompt_id !== target) return null;
    const type = event.type;
    const id = nodeKey(data.node_id ?? data.node);
    // Some servers send a final executing(null) after an interrupted run too.
    // It must not erase an already observed failure or interruption.
    if (['failed', 'stopped'].includes(state.phase) &&
        (type === 'execution_success' || type === 'executing' && !id)) return null;
    if (type === 'execution_start') {
      state.phase = 'running';
      state.message = '工作流已开始执行';
    } else if (type === 'execution_cached') {
      state.phase = 'running';
      for (const key of Array.isArray(data.nodes) ? data.nodes : []) {
        const node = nodeKey(key);
        if (node && (!known.size || known.has(node))) { cached.add(node); completed.add(node); }
      }
      state.message = '已复用 ' + cached.size + ' 个节点的缓存';
    } else if (type === 'executing') {
      if (state.nodeId && state.nodeId !== id) completed.add(state.nodeId);
      state.nodeId = id;
      state.current = null;
      state.total = null;
      state.phase = id ? 'running' : 'saving';
      state.message = id ? '正在执行节点 ' + id : '节点已执行完成，正在收取结果';
    } else if (type === 'progress') {
      if (!id) return null;
      if (state.nodeId && state.nodeId !== id) completed.add(state.nodeId);
      state.nodeId = id;
      state.phase = 'running';
      state.current = numeric(data.value) && data.value >= 0 ? data.value : null;
      state.total = numeric(data.max) && data.max > 0 ? data.max : null;
      state.message = '正在执行节点 ' + id + (state.total !== null && state.current !== null
        ? ' · ' + state.current + '/' + state.total : '');
    } else if (type === 'executed') {
      if (!id) return null;
      completed.add(id);
      if (state.nodeId === id) { state.nodeId = ''; state.current = null; state.total = null; }
      state.message = '节点 ' + id + ' 已完成';
    } else if (type === 'execution_success') {
      if (state.nodeId) completed.add(state.nodeId);
      state.nodeId = '';
      state.current = null;
      state.total = null;
      state.phase = 'saving';
      state.message = '节点已执行完成，正在收取结果';
    } else if (type === 'execution_error' || type === 'execution_interrupted') {
      for (const key of Array.isArray(data.executed) ? data.executed : []) completed.add(String(key));
      state.nodeId = id || state.nodeId;
      state.phase = type === 'execution_error' ? 'failed' : 'stopped';
      state.message = state.phase === 'failed'
        ? (state.nodeId ? '节点 ' + state.nodeId + ' 执行失败' : '工作流执行失败')
        : '工作流已停止';
    } else return null;
    return snapshot();
  }
  return { accept, snapshot, connection, bindPrompt(id) { target = id; } };
}

export function watchComfy({
  url, proxy, clientId, promptId, nodeIds, initial, onProgress, signal,
}) {
  if (!clientId || !onProgress || !url || signal?.aborted) {
    const noop = () => {};
    noop.ready = Promise.resolve();
    noop.bindPrompt = () => {};
    noop.accept = () => {};
    return noop;
  }
  const endpoint = new URL(url.replace(/\/$/, '') + '/ws');
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
  endpoint.searchParams.set('clientId', clientId);
  const tracker = createComfyProgress({ promptId, nodeIds, initial });
  let target = promptId, socket, stopped = false, reconnect, attempts = 0;
  const buffered = [];
  let readyResolve;
  const ready = new Promise(resolve => { readyResolve = resolve; });
  function emit(value) { if (value && !stopped) onProgress(value); }
  function accept(event) {
    if (!target) { if (buffered.length < 1000) buffered.push(event); return; }
    emit(tracker.accept(event));
  }
  function connect() {
    if (stopped || signal?.aborted) return;
    socket = new WebSocket(endpoint, {
      agent: proxy ? new HttpsProxyAgent(proxy) : undefined,
      handshakeTimeout: 5000,
    });
    socket.on('open', () => {
      const reconnected = attempts > 0;
      attempts = 0;
      readyResolve();
      const state = tracker.connection(true);
      if (target) emit(reconnected ? { ...state, message: '实时连接已恢复，等待新的节点进度' } : state);
    });
    socket.on('error', () => readyResolve());
    socket.on('close', () => {
      readyResolve();
      if (stopped) return;
      const state = tracker.connection(false);
      if (target) emit({ ...state, message: '实时节点连接暂时中断，正在重连；结果仍会自动检查' });
      reconnect = setTimeout(connect, Math.min(8000, 1000 * 2 ** attempts++));
      reconnect.unref?.();
    });
    socket.on('message', (raw, binary) => {
      if (binary) return;
      try { accept(JSON.parse(raw)); } catch { /* Ignore preview frames and malformed extension messages. */ }
    });
  }
  const close = () => {
    stopped = true;
    readyResolve();
    clearTimeout(reconnect);
    signal?.removeEventListener('abort', close);
    if (socket && socket.readyState !== WebSocket.CLOSED) socket.terminate();
  };
  close.ready = ready;
  close.bindPrompt = (id) => {
    target = id;
    tracker.bindPrompt(id);
    emit({ ...tracker.snapshot(), message: 'ComfyUI 已排队 · ' + id.slice(0, 8) });
    for (const event of buffered.splice(0)) accept(event);
  };
  close.accept = accept;
  signal?.addEventListener('abort', close, { once: true });
  connect();
  return close;
}
