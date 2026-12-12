import { linked, workflowNodeSize } from './workflow-data.js';

export function findWorkflowNodes(graph, query) {
  const needle = String(query || '').trim().replace(/^#/, '').toLocaleLowerCase();
  if (!needle) return [];
  return Object.entries(graph || {}).filter(([id, node]) =>
    [id, node._meta?.title, node.class_type].some(value => String(value || '').toLocaleLowerCase().includes(needle)))
    .sort(([a], [b]) => Number(b.toLocaleLowerCase() === needle) - Number(a.toLocaleLowerCase() === needle))
    .map(([id]) => id);
}

export function arrangeWorkflowNodes(positions, ids, mode, offset = {}) {
  const chosen = [...new Set(ids)].filter(id => positions[id]);
  const result = structuredClone(positions);
  if (!chosen.length) return result;
  const left = Math.min(...chosen.map(id => positions[id].x));
  const top = Math.min(...chosen.map(id => positions[id].y));
  const dx = Math.max(24 - left, Number(offset.x) || 0);
  const dy = Math.max(24 - top, Number(offset.y) || 0);
  for (const id of chosen) result[id] = mode === 'left' ? { ...positions[id], x: left }
    : mode === 'top' ? { ...positions[id], y: top }
    : { x: positions[id].x + dx, y: positions[id].y + dy };
  return result;
}

// Reconcile by node ID so polling, selection and zoom never replace the focused
// canvas button. Only the decorative edge layer is replaced when links change.
export function reconcileWorkflowCanvas(view, markup) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  const nextSpace = template.content.querySelector('.wf-space'), currentSpace = view.querySelector('.wf-space');
  if (!nextSpace || !currentSpace) { view.replaceChildren(template.content); return; }
  currentSpace.style.cssText = nextSpace.style.cssText;
  const current = currentSpace.querySelector('.wf-sheet'), next = nextSpace.querySelector('.wf-sheet');
  current.style.cssText = next.style.cssText;
  const wires = current.querySelector('.wf-wires'), nextWires = next.querySelector('.wf-wires');
  if (wires?.outerHTML !== nextWires?.outerHTML) wires?.replaceWith(nextWires);
  const old = new Map([...current.querySelectorAll('[data-wf-node]')].map(node => [node.dataset.wfNode, node]));
  for (const node of next.querySelectorAll('[data-wf-node]')) {
    const prior = old.get(node.dataset.wfNode);
    if (!prior) { current.append(node); continue; }
    old.delete(node.dataset.wfNode);
    for (const attr of ['style', 'aria-pressed', 'aria-label', 'title']) prior.setAttribute(attr, node.getAttribute(attr));
    prior.classList.toggle('wf-selected', node.classList.contains('wf-selected'));
    prior.querySelector('.wf-node-mark').className = node.querySelector('.wf-node-mark').className;
    for (const selector of ['strong', 'small']) {
      const element = prior.querySelector(selector), fresh = node.querySelector(selector);
      if (element.textContent !== fresh.textContent) element.textContent = fresh.textContent;
    }
  }
  for (const node of old.values()) node.remove();
}

export const inputSchema = (spec) => ({
  ...spec?.input?.required,
  ...spec?.input?.optional,
});

export function defaultValue(definition) {
  const [type, settings = {}] = definition || [];
  if (Array.isArray(type)) return settings.default ?? type[0] ?? '';
  if (type === 'COMBO') return settings.default ?? settings.options?.[0] ?? '';
  if (settings.forceInput) return undefined;
  if ('default' in settings) return settings.default;
  if (type === 'BOOLEAN') return false;
  if (type === 'INT' || type === 'FLOAT') return settings.min ?? 0;
  if (type === 'STRING') return '';
}

export function addGraphNode(graph, type, spec) {
  const nodeId = String(
    1 +
      Math.max(
        0,
        ...Object.keys(graph)
          .map((k) => Number(k) || 0)
          .filter(Number.isSafeInteger),
      ),
  );
  if (Object.keys(graph).length >= 400)
    throw Error('单份工作流最多包含 400 个节点。');
  const inputs = {};
  for (const [key, def] of Object.entries(spec?.input?.required || {})) {
    const initial = defaultValue(def);
    if (initial !== undefined) inputs[key] = initial;
  }
  graph[nodeId] = { class_type: type, inputs };
  return nodeId;
}
export function accepts(output, input) {
  if (typeof output !== 'string' || typeof input !== 'string') return false;
  const offered = output.split(',').map((s) => s.trim()),
    allowed = input.split(',').map((s) => s.trim());
  return (
    offered.includes('*') ||
    allowed.includes('*') ||
    offered.some((t) => allowed.includes(t))
  );
}
export function canConnect(graph, schemas, from, port, to, input) {
  const a = graph[from],
    b = graph[to];
  if (!a || !b || from === to) return false;
  if (
    !accepts(
      schemas[a.class_type]?.output?.[port],
      inputSchema(schemas[b.class_type])[input]?.[0],
    )
  )
    return false;
  const visited = new Set();
  function hasTarget(id) {
    if (id === to) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    return Object.values(graph[id].inputs).some(
      (v) => linked(v, graph) && hasTarget(String(v[0])),
    );
  }
  return !hasTarget(from);
}
export function disconnect(graph, schemas, id, key) {
  const def = inputSchema(schemas[graph[id].class_type])[key];
  const initial = defaultValue(def);
  if (initial === undefined) delete graph[id].inputs[key];
  else graph[id].inputs[key] = initial;
}
export function removeGraphNode(graph, schemas, id) {
  for (const [target, n] of Object.entries(graph)) {
    for (const [key, v] of Object.entries(n.inputs))
      if (linked(v, graph) && String(v[0]) === id)
        disconnect(graph, schemas, target, key);
  }
  delete graph[id];
}
export function wirePath(from, to) {
  const x = from.x + workflowNodeSize.width,
    y = from.y + workflowNodeSize.height / 2,
    xx = to.x,
    yy = to.y + workflowNodeSize.height / 2,
    handle = Math.max(20, Math.abs(xx - x) * 0.5);
  return (
    'M ' +
    x +
    ' ' +
    y +
    ' C ' +
    (x + handle) +
    ' ' +
    y +
    ', ' +
    (xx - handle) +
    ' ' +
    yy +
    ', ' +
    xx +
    ' ' +
    yy
  );
}
export function basicFields(graph) {
  const labels = {
    width: '宽度',
    height: '高度',
    seed: '随机种子',
    steps: '采样步数',
    denoise: '修改强度',
    cfg: '提示词强度',
    ckpt_name: '模型',
  };
  const found = new Map();
  for (const [id, node] of Object.entries(graph)) {
    for (const [key, v] of Object.entries(node.inputs)) {
      const name = key === 'value' ? node._meta?.title : key;
      if (
        Object.hasOwn(labels, name) &&
        !linked(v, graph) &&
        ['number', 'string'].includes(typeof v) &&
        !found.has(name)
      )
        found.set(name, { id, key, v, label: labels[name] });
    }
  }
  return [...found.values()];
}
