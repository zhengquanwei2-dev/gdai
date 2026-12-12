import { accepts } from './workflow-graph.js';

const own = (value, key) => Object.hasOwn(value || {}, key);
const safeId = (value) =>
  (typeof value === 'string' || (Number.isSafeInteger(value) && value >= 0)) &&
  /^(?!__proto__$|constructor$|prototype$)[\w.:-]{1,120}$/.test(String(value));
const safeInputName = (value) => typeof value === 'string' && value.length > 0 &&
  value.length <= 160 && !/[\x00-\x1f]/.test(value) &&
  !['__proto__', 'constructor', 'prototype'].includes(value);
const controls = new Set(['fixed', 'increment', 'decrement', 'randomize', 'increment-wrap']);
const annotations = new Set(['Note', 'MarkdownNote']);
const virtual = new Set(['Reroute', 'PrimitiveNode', ...annotations]);
const scalarTypes = new Set(['INT', 'FLOAT', 'BOOLEAN', 'STRING', 'COMBO']);
const powerLoraType = 'Power Lora Loader (rgthree)';

// rgthree stores its row controls as objects, outside object_info's model/clip
// schema. Only these documented UI decorations may be discarded. See:
// rgthree-comfy/web/comfyui/power_lora_loader.js and py/power_lora_loader.py.
function powerLoraRows(node) {
  if (!Array.isArray(node.widgets_values || []) || node.widgets_values_named)
    nodeError(node, 'LoRA 列表格式无效，请重新保存工作流。');
  const rows = [];
  for (const value of node.widgets_values || []) {
    if (value === '' || value == null) continue;
    if (!value || typeof value !== 'object' || Array.isArray(value))
      nodeError(node, '包含无法识别的 LoRA 控件，请核对节点版本。');
    const keys = Object.keys(value);
    if (!keys.length || (keys.length === 1 && value.type === 'PowerLoraLoaderHeaderWidget')) continue;
    if (keys.some(key => !['on', 'lora', 'strength', 'strengthTwo'].includes(key)) ||
        typeof value.on !== 'boolean' ||
        !(value.lora == null || typeof value.lora === 'string') ||
        !Number.isFinite(value.strength) ||
        !(value.strengthTwo == null || Number.isFinite(value.strengthTwo)))
      nodeError(node, 'LoRA 的开关、文件名或强度参数无效，请核对后重新保存。');
    if (value.on && (value.strength !== 0 || (value.strengthTwo ?? value.strength) !== 0) &&
        !(typeof value.lora === 'string' && value.lora.trim()))
      nodeError(node, '启用的 LoRA 没有选择模型文件。');
    rows.push({ ...value });
    if (rows.length > 400) nodeError(node, 'LoRA 列表过长，请拆分工作流。');
  }
  for (const slot of node.inputs || [])
    if (!['model', 'clip'].includes(slot.name))
      nodeError(node, '暂不支持动态 LoRA 输入端口 ' + slot.name + '，请改为节点内的 LoRA 列表。');
  if (new Set((node.inputs || []).map(slot => slot.name)).size !== (node.inputs || []).length)
    nodeError(node, '输入端口名称重复。');
  return rows;
}

export function isComfyWorkflow(input) {
  return Boolean(input && Array.isArray(input.nodes) && Array.isArray(input.links));
}

function nodeError(node, message) {
  throw Error('节点 #' + node.id + ' ' + (node.title || node.type) + '：' + message);
}

function orderedFields(node, definition) {
  const fields = [];
  for (const group of ['required', 'optional']) {
    const entries = definition.input?.[group] || {};
    const order = definition.input_order?.[group] || Object.keys(entries);
    if (!Array.isArray(order) || new Set(order).size !== order.length ||
        order.some((key) => !own(entries, key)))
      nodeError(node, '服务返回的参数顺序无效，请更新节点后重新导入。');
    for (const key of [...order, ...Object.keys(entries).filter((key) => !order.includes(key))]) {
      if (!safeInputName(key) || !Array.isArray(entries[key])) nodeError(node, '服务返回的参数定义无效。');
      fields.push([key, entries[key]]);
    }
  }
  return fields;
}

function widgetFields(node, definition) {
  return orderedFields(node, definition).filter(([, [type, settings = {}]]) =>
    !settings.forceInput && (Array.isArray(type) || scalarTypes.has(type)),
  );
}

function validWidget(value, type) {
  if (Array.isArray(type) || type === 'COMBO')
    return typeof value === 'string' || Number.isFinite(value);
  if (type === 'INT') return Number.isInteger(value);
  if (type === 'FLOAT') return Number.isFinite(value);
  if (type === 'BOOLEAN') return typeof value === 'boolean';
  return type === 'STRING' && typeof value === 'string';
}

function readWidgets(node, definition, notes) {
  const fields = widgetFields(node, definition);
  const named = node.widgets_values_named ||
    (node.widgets_values && !Array.isArray(node.widgets_values) ? node.widgets_values : null);
  const values = node.widgets_values || [];
  if (named && (typeof named !== 'object' || Array.isArray(named)))
    nodeError(node, '命名参数格式无效。');
  if (!named && !Array.isArray(values)) nodeError(node, '参数列表无效。');
  const result = {};
  let index = 0;
  for (const [key, [type, settings = {}]] of fields) {
    const linked = node.inputs?.some((slot) => slot.name === key && slot.link != null);
    const present = named ? own(named, key) : index < values.length;
    const value = named ? named[key] : values[index++];
    if ((!present || value == null) && !linked)
      nodeError(node, '缺少保存的参数 ' + key + '，请在原 ComfyUI 中重新保存此工作流。');
    if (!linked && !validWidget(value, type))
      nodeError(node, '参数 ' + key + ' 与当前节点定义不一致，请核对节点版本或导出 API JSON。');
    if (!linked) result[key] = value;

    // ComfyUI serializes these UI controls next to their value, but omits them
    // from API inputs. See ComfyUI_frontend/core/graph/widgets/valueControlWidgets.
    const controlled = settings.control_after_generate ??
      (type === 'INT' && ['seed', 'noise_seed'].includes(key));
    if (controlled) {
      const mode = named ? named.control_after_generate : values[index];
      if (!named) {
        if (!controls.has(mode) && !(linked && mode == null))
          nodeError(node, '缺少参数 ' + key + ' 的生成后控制项，无法可靠还原参数顺序。');
        index++;
        if (Array.isArray(type) || type === 'COMBO') {
          if (typeof values[index] !== 'string' && !(linked && values[index] == null))
            nodeError(node, '缺少选项过滤参数，无法可靠还原参数顺序。');
          index++;
        }
      }
      if (mode && mode !== 'fixed')
        notes.add('已保留文件中保存的参数值；生成后的随机、递增和递减控制可在导入后手动调整。');
    }
  }
  if (!named && index < values.length) {
    const uploads = orderedFields(node, definition).filter(([, [, options = {}]]) =>
      options.image_upload || options.animated_image_upload || options.video_upload,
    );
    for (const _ of uploads) {
      if (values[index] === 'image' || values[index] == null) index++;
    }
    if (index !== values.length)
      nodeError(node, '包含无法对应的自定义控件参数，请在原 ComfyUI 中导出 API JSON 后导入。');
  }
  return result;
}

function linkRecord(raw) {
  const link = Array.isArray(raw)
    ? { id: raw[0], origin_id: raw[1], origin_slot: raw[2], target_id: raw[3], target_slot: raw[4] }
    : raw;
  if (!link || !safeId(link.id) || !safeId(link.origin_id) || !safeId(link.target_id) ||
      !Number.isInteger(link.origin_slot) || link.origin_slot < 0 ||
      !Number.isInteger(link.target_slot) || link.target_slot < 0)
    throw Error('工作流包含无效连线，请在原 ComfyUI 中检查后重新保存。');
  return { ...link, id: String(link.id), origin_id: String(link.origin_id), target_id: String(link.target_id) };
}

export function convertComfyWorkflow(input, definitions) {
  if (!isComfyWorkflow(input)) throw Error('这不是有效的 ComfyUI 普通 JSON 工作流。');
  if (!definitions || typeof definitions !== 'object' || !Object.keys(definitions).length)
    throw Error('请先连接 ComfyUI，取得当前节点定义后再导入普通 JSON 工作流。');
  if (!input.nodes.length || input.nodes.length > 400)
    throw Error('工作流需要包含 1 至 400 个节点。');
  if (input.definitions?.subgraphs?.length || input.extra?.groupNodes ||
      input.nodes.some((node) => node?.subgraph))
    throw Error('此工作流包含子图或封装节点，请先在 ComfyUI 中展开子图，或导出 API JSON 后导入。');
  const nodes = new Map();
  for (const node of input.nodes) {
    if (!node || !safeId(node.id) || typeof node.type !== 'string' || !node.type ||
        nodes.has(String(node.id)) || (node.inputs && !Array.isArray(node.inputs)))
      throw Error('工作流包含无效或重复的节点编号。');
    if (![0, 2, 4].includes(node.mode ?? 0)) nodeError(node, '暂不支持此节点运行模式，请改为常规运行后重新导入。');
    nodes.set(String(node.id), node);
  }
  const missing = [...new Set(input.nodes.filter((node) =>
    node.mode !== 2 && node.mode !== 4 && !virtual.has(node.type) && node.type !== powerLoraType && !own(definitions, node.type),
  ).map((node) => node.type))];
  if (missing.length)
    throw Error('当前 ComfyUI 缺少节点定义：' + missing.join('、') + '。请安装或启用这些节点并刷新连接后重新导入。');

  const links = new Map();
  for (const raw of input.links) {
    const link = linkRecord(raw);
    if (links.has(link.id)) throw Error('工作流包含重复的连线编号 ' + link.id + '。');
    const target = nodes.get(link.target_id), origin = nodes.get(link.origin_id);
    if (!target || !origin || !target.inputs?.[link.target_slot] ||
        String(target.inputs[link.target_slot].link) !== link.id)
      throw Error('连线 #' + link.id + ' 的节点或目标端口不一致，请在原 ComfyUI 中修复连线。');
    links.set(link.id, link);
  }
  for (const [id, node] of nodes) {
    for (const [slotIndex, slot] of (node.inputs || []).entries()) {
      if (!slot || typeof slot !== 'object') nodeError(node, '输入端口格式无效。');
      if (slot.link == null) continue;
      const link = links.get(String(slot.link));
      if (!link) nodeError(node, '找不到连线 #' + slot.link + '，请重新连接后保存工作流。');
      if (link.target_id !== id || link.target_slot !== slotIndex)
        nodeError(node, '输入 ' + slot.name + ' 引用了属于其他端口的连线 #' + slot.link + '。');
    }
  }
  const notes = new Set();
  const graph = {}, positions = {};
  const powerRows = new Map(), powerOutputs = new Map(), buildingPower = new Set();
  for (const [id, node] of nodes)
    if (node.type === powerLoraType && ![2, 4].includes(node.mode)) powerRows.set(id, powerLoraRows(node));

  function powerOutput(node, output, trail) {
    if (![0, 1].includes(output)) nodeError(node, 'LoRA 输出端口序号无效。');
    const id = String(node.id);
    if (!powerOutputs.has(id)) {
      if (buildingPower.has(id)) nodeError(node, 'LoRA 节点存在循环连线。');
      buildingPower.add(id);
      const input = (name) => {
        const slot = node.inputs?.find(slot => slot.name === name);
        if (slot?.link == null) return null;
        const resolved = resolve(slot.link, name === 'model' ? 'MODEL' : 'CLIP', trail);
        if (!resolved.connection) nodeError(node, name + ' 必须连接模型端口。');
        return resolved.connection;
      };
      let model = input('model'), clip = input('clip');
      const rows = powerRows.get(id);
      const enabled = rows.filter(row => row.on && (row.strength !== 0 || (clip && (row.strengthTwo ?? row.strength) !== 0)));
      if (enabled.length && !model) nodeError(node, '启用 LoRA 时需要连接 MODEL 输入。');
      for (const [index, row] of enabled.entries()) {
        const type = clip ? 'LoraLoader' : 'LoraLoaderModelOnly';
        const definition = definitions[type];
        if (!definition || definition.output?.[0] !== 'MODEL' || (clip && definition.output?.[1] !== 'CLIP'))
          nodeError(node, '当前服务缺少标准 ' + type + ' 节点，无法展开 LoRA 列表。');
        let key = id;
        if (index) {
          let suffix = 1;
          do { key = 'moshu-lora-' + suffix++; } while (nodes.has(key) || own(graph, key));
        }
        const loraSchema = definition.input?.required?.lora_name || definition.input?.optional?.lora_name;
        const choices = Array.isArray(loraSchema?.[0]) ? loraSchema[0] : loraSchema?.[1]?.options;
        const slash = value => value.replace(/\\/g, '/');
        const matches = Array.isArray(choices) ? choices.filter(value => typeof value === 'string' && slash(value) === slash(row.lora)) : [];
        const lora = choices?.includes(row.lora) ? row.lora : matches.length === 1 ? matches[0] : row.lora;
        const inputs = { model, lora_name: lora, strength_model: row.strength,
          ...(clip ? { clip, strength_clip: row.strengthTwo ?? row.strength } : {}) };
        if (Object.keys(graph).length >= 400) nodeError(node, '展开 LoRA 后超过 400 个节点，请拆分工作流。');
        graph[key] = { class_type: type, inputs,
          _meta: { title: (node.title || 'LoRA') + (enabled.length > 1 ? ' ' + (index + 1) : '') } };
        const x = node.pos?.[0] ?? node.pos?.x, y = node.pos?.[1] ?? node.pos?.y;
        if (Number.isFinite(x) && Number.isFinite(y)) positions[key] = { x: x + index * 260, y };
        model = [key, 0];
        if (clip) clip = [key, 1];
      }
      powerOutputs.set(id, [model, clip]);
      buildingPower.delete(id);
      notes.add('节点 #' + id + ' 的 LoRA 列表已按顺序转换：' + enabled.length + ' 项启用，' +
        (rows.length - enabled.length) + ' 项关闭或零强度；未执行项不改变原模型连接。');
    }
    const connection = powerOutputs.get(id)[output];
    if (!connection) nodeError(node, (output ? 'CLIP' : 'MODEL') + ' 输出缺少对应输入。');
    return { connection };
  }

  function resolve(linkId, targetType, trail = new Set()) {
    const link = links.get(String(linkId));
    if (!link) throw Error('找不到连线 #' + linkId + '，请重新连接后保存工作流。');
    if (trail.has(link.id)) throw Error('工作流的转接或旁路节点存在循环连线。');
    const nextTrail = new Set(trail).add(link.id);
    const origin = nodes.get(link.origin_id);
    if (origin.mode === 2) nodeError(origin, '已禁用，但仍连接到启用的节点，请启用它或断开连线。');
    if (annotations.has(origin.type)) nodeError(origin, '说明节点不能作为执行输入。');
    if (origin.type === 'Reroute') {
      if (link.origin_slot !== 0 || origin.inputs?.[0]?.link == null)
        nodeError(origin, '转接节点没有有效输入。');
      return resolve(origin.inputs[0].link, targetType, nextTrail);
    }
    if (origin.mode === 4) {
      const type = origin.outputs?.[link.origin_slot]?.type || definitions[origin.type]?.output?.[link.origin_slot];
      const slots = origin.inputs || [];
      const sameSlot = slots[link.origin_slot];
      let source;
      if (!targetType || targetType === '*') source = sameSlot || slots[0];
      else if (sameSlot && accepts(sameSlot.type, type) && accepts(sameSlot.type, targetType)) source = sameSlot;
      else source = slots.find((slot) => slot.type === targetType) ||
        slots.find((slot) => accepts(slot.type, type) && accepts(slot.type, targetType));
      if (!source || source.link == null) nodeError(origin, '旁路输出没有匹配且已连接的输入端口。');
      return resolve(source.link, targetType, nextTrail);
    }
    if (origin.type === 'PrimitiveNode') {
      if (link.origin_slot !== 0) nodeError(origin, '常量节点的输出序号无效。');
      if (origin.properties?.['Run widget replace on values'])
        nodeError(origin, '启用了前端文本替换，请导出 API JSON 以保留替换后的值。');
      const named = origin.widgets_values_named ||
        (origin.widgets_values && !Array.isArray(origin.widgets_values) ? origin.widgets_values : null);
      const value = named ? named.value : origin.widgets_values?.[0];
      if (!['string', 'number', 'boolean'].includes(typeof value) ||
          (typeof value === 'number' && !Number.isFinite(value)))
        nodeError(origin, '缺少有效的常量值，请在原 ComfyUI 中重新保存。');
      return { value };
    }
    if (origin.type === powerLoraType) return powerOutput(origin, link.origin_slot, nextTrail);
    const output = definitions[origin.type]?.output;
    if (!Array.isArray(output) || link.origin_slot >= output.length)
      nodeError(origin, '输出端口与当前节点版本不一致。');
    return { connection: [link.origin_id, link.origin_slot] };
  }

  for (const [id, node] of nodes) {
    if (node.mode === 2 || node.mode === 4 || virtual.has(node.type)) continue;
    if (node.type === powerLoraType) {
      const first = node.inputs?.find(slot => slot.link != null);
      if (first) powerOutput(node, first.name === 'clip' ? 1 : 0, new Set());
      else if (powerRows.get(id).some(row => row.on && (row.strength || row.strengthTwo)))
        nodeError(node, '启用 LoRA 时需要连接 MODEL 输入。');
      continue;
    }
    const definition = definitions[node.type];
    const schema = { ...definition.input?.required, ...definition.input?.optional };
    const inputs = readWidgets(node, definition, notes);
    const inputNames = new Set();
    for (const slot of node.inputs || []) {
      if (!safeInputName(slot.name) || inputNames.has(slot.name)) nodeError(node, '输入端口名称无效或重复。');
      inputNames.add(slot.name);
      if (slot.link == null) continue;
      if (!own(schema, slot.name)) nodeError(node, '当前节点定义没有输入 ' + slot.name + '，请核对节点版本。');
      const inputType = Array.isArray(schema[slot.name][0]) ? 'COMBO' : schema[slot.name][0];
      const result = resolve(slot.link, inputType);
      if (result.connection) inputs[slot.name] = result.connection;
      else {
        if (!validWidget(result.value, schema[slot.name][0]))
          nodeError(node, '常量连接与输入 ' + slot.name + ' 的类型不匹配。');
        inputs[slot.name] = result.value;
      }
    }
    graph[id] = { class_type: node.type, inputs, _meta: { title: node.title || node.type } };
    const x = node.pos?.[0] ?? node.pos?.x, y = node.pos?.[1] ?? node.pos?.y;
    if (Number.isFinite(x) && Number.isFinite(y)) positions[id] = { x, y };
  }
  if (Object.keys(graph).length > 400) throw Error('展开自定义节点后超过 400 个节点，请拆分工作流。');
  if (!Object.keys(graph).length) throw Error('工作流中没有启用的可执行节点。');
  const visited = new Set(), visiting = new Set();
  function visit(id) {
    if (visiting.has(id)) throw Error('工作流存在循环连线，请修复后重新导入。');
    if (visited.has(id)) return;
    visiting.add(id);
    for (const value of Object.values(graph[id].inputs)) {
      if (Array.isArray(value)) visit(value[0]);
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of Object.keys(graph)) visit(id);
  if (input.nodes.some((node) => node.mode === 2 || node.mode === 4 || virtual.has(node.type)))
    notes.add('转接和常量已合并到连线及参数；说明、禁用和旁路节点按原执行设置处理。');
  return { graph, positions, notes: [...notes] };
}
