const own = (o, k) => !!o && Object.hasOwn(o, k);
const clean = (s, n = 160) =>
  typeof s === 'string' ? s.trim().slice(0, n) : '';
const safeKey = (s) =>
  /^[\w.:-]{1,96}$/.test(s) &&
  !['__proto__', 'constructor', 'prototype'].includes(s);
export const resourceChoices = (def) =>
  Array.isArray(def?.[0])
    ? def[0]
    : def?.[0] === 'COMBO'
      ? def?.[1]?.options
      : undefined;
const isLink = (v) =>
  Array.isArray(v) &&
  v.length === 2 &&
  typeof v[0] === 'string' &&
  Number.isInteger(v[1]) &&
  v[1] >= 0;
export const isImageOutput = (node) =>
  ['SaveImage', 'PreviewImage', 'Image Saver Simple'].includes(node?.class_type) ||
  node?._meta?.title === 'output_image';
export const imageOutputIssue = (node) =>
  node?.class_type === 'Image Saver Simple' && node.inputs?.show_preview === false
    ? '请在 Image Saver Simple 节点打开“显示预览（show_preview）”，否则工作台无法接收生成的图片。'
    : '';
export function agentNode(raw) {
  if (
    !raw ||
    typeof raw.id !== 'string' ||
    !safeKey(raw.id) ||
    !clean(raw.class_type, 180) ||
    !raw.inputs ||
    typeof raw.inputs !== 'object' ||
    Array.isArray(raw.inputs) ||
    Object.keys(raw.inputs).length > 100
  )
    throw Error('助手返回了无效节点，请重试或改写要求。');
  const inputs = {};
  for (const [key, v] of Object.entries(raw.inputs)) {
    if (
      !safeKey(key) ||
      !(
        (typeof v === 'string' && v.length <= 6000) ||
        typeof v === 'boolean' ||
        Number.isFinite(v) ||
        (isLink(v) && safeKey(v[0]))
      )
    )
      throw Error('助手返回的节点参数格式不正确。');
    inputs[key] = v;
  }
  const type = raw.class_type.trim();
  if (
    type.length > 180 ||
    /[\x00-\x1f]/.test(type) ||
    ['__proto__', 'constructor', 'prototype'].includes(type)
  )
    throw Error('节点类型无效。');
  const node = { class_type: type, inputs };
  if (clean(raw.title)) node._meta = { title: clean(raw.title, 100) };
  return [raw.id, node];
}
export function agentRequirements(list) {
  return (Array.isArray(list) ? list : [])
    .slice(0, 24)
    .filter(
      (x) =>
        x && ['node', 'model', 'suggestion'].includes(x.kind) && clean(x.name),
    )
    .map((x) => ({
      kind: x.kind,
      name: clean(x.name, 180),
      reason: clean(x.reason, 380),
      alternative: clean(x.alternative, 300),
      ...(Array.isArray(x.nodeIds)
        ? {
            nodeIds: x.nodeIds
              .filter((id) => typeof id === 'string' && safeKey(id))
              .slice(0, 96),
          }
        : {}),
      ...(x.kind === 'model'
        ? { loader: clean(x.loader, 180), input: clean(x.input, 96) }
        : {}),
    }));
}
export function auditAgentGraph(
  graph,
  defs,
  requirements = [],
  bindings = {},
  capabilities = {},
) {
  const issues = new Set(),
    notes = new Set(),
    names = new Set(Object.keys(defs || {})),
    edges = new Map();
  const choiceAt = (type, key) =>
    resourceChoices(
      defs?.[type]?.input?.required?.[key] ||
        defs?.[type]?.input?.optional?.[key],
    );
  for (const r of requirements) {
    const label = [
      r.name,
      r.reason,
      r.alternative && '可选办法：' + r.alternative,
    ]
      .filter(Boolean)
      .join(' · ');
    // A manual replacement removes the dependency from those specific nodes.
    // A global requirement with no matching original node still needs verification.
    if (
      r.nodeIds?.length &&
      !r.nodeIds.some((id) => {
        const node = graph[id];
        return r.kind === 'node'
          ? node?.class_type === r.name
          : node?.class_type === r.loader && node.inputs[r.input] === r.name;
      })
    ) {
      notes.add('已调整原方案中的资源：' + r.name);
      continue;
    }
    if (r.kind === 'suggestion') notes.add(label);
    else if (r.kind === 'node' && !names.has(r.name))
      issues.add('需要节点：' + label);
    else if (
      r.kind === 'model' &&
      !choiceAt(r.loader, r.input)?.includes(r.name)
    )
      issues.add('需要模型：' + label);
  }
  if (capabilities.online === false)
    issues.add('尚未取得当前 ComfyUI 资源清单，连接后请重新核对。');
  for (const [id, n] of Object.entries(graph)) {
    const outputIssue = imageOutputIssue(n);
    if (outputIssue) issues.add('#' + id + ' ' + outputIssue);
    const spec = own(defs, n.class_type) ? defs[n.class_type] : null,
      required = spec?.input?.required || {},
      all = { ...required, ...spec?.input?.optional };
    if (!spec && capabilities.online !== false)
      issues.add(
        '节点 #' +
          id +
          '：当前服务没有 ' +
          n.class_type +
          '。请添加节点或替换后再运行。',
      );
    edges.set(id, []);
    for (const k of Object.keys(required))
      if (!own(n.inputs, k))
        issues.add('#' + id + ' ' + n.class_type + ' 缺少输入 ' + k);
    for (const [k, v] of Object.entries(n.inputs)) {
      if (spec && !own(all, k)) {
        issues.add('#' + id + ' ' + n.class_type + ' 没有参数 ' + k);
        continue;
      }
      const def = all[k],
        choices = resourceChoices(def),
        type = def?.[0],
        opts = def?.[1] || {};
      if (isLink(v)) {
        if (!own(graph, v[0])) {
          issues.add('#' + id + ' ' + k + ' 连接的节点不存在');
          continue;
        }
        edges.get(id).push(v[0]);
        const src = defs[graph[v[0]].class_type],
          out = src?.output?.[v[1]];
        if (
          src &&
          (typeof out !== 'string' ||
            (typeof type === 'string' &&
              type !== '*' &&
              out !== '*' &&
              !out
                .split(',')
                .map((x) => x.trim())
                .some((t) =>
                  type
                    .split(',')
                    .map((x) => x.trim())
                    .includes(t),
                )))
        )
          issues.add('#' + id + ' ' + k + ' 端口类型或输出序号不匹配');
      } else if (
        ['LoadImage', 'LoadImageMask'].includes(n.class_type) &&
        k === 'image'
      ) {
        const remoteImage = capabilities.allowRemoteImages &&
          Array.isArray(choices) && choices.includes(v);
        if (!bindings[id] && !remoteImage)
          issues.add('#' + id + ' 请上传或绑定参考图、遮罩，当前服务找不到 ' + String(v));
      } else if (Array.isArray(choices) && !choices.includes(v))
        issues.add('#' + id + ' ' + k + ' 当前不可用：' + String(v));
      else if (type === 'INT' || type === 'FLOAT') {
        if (
          !Number.isFinite(v) ||
          (type === 'INT' && !Number.isInteger(v)) ||
          (opts.min != null && v < opts.min) ||
          (opts.max != null && v > opts.max)
        )
          issues.add('#' + id + ' ' + k + ' 的数值或范围无效');
      } else if (
        (type === 'BOOLEAN' && typeof v !== 'boolean') ||
        (type === 'STRING' && typeof v !== 'string')
      )
        issues.add('#' + id + ' ' + k + ' 的值类型不正确');
      else if (
        typeof type === 'string' &&
        !['INT', 'FLOAT', 'BOOLEAN', 'STRING', 'COMBO', '*'].includes(type)
      )
        issues.add('#' + id + ' ' + k + ' 需要连接 ' + type + ' 端口');
    }
  }
  const visited = new Set(),
    active = new Set();
  function visit(id) {
    if (active.has(id)) {
      issues.add('节点之间有循环连线');
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    active.add(id);
    for (const dep of edges.get(id) || []) visit(dep);
    active.delete(id);
  }
  for (const id of edges.keys()) visit(id);
  if (
    !Object.values(graph).some(isImageOutput)
  )
    issues.add('工作台目前只接收图片成品，请添加 SaveImage、PreviewImage 或 Image Saver Simple 图片输出节点。');
  return { issues: [...issues], notes: [...notes] };
}
