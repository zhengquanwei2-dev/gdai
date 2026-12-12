import { BINDING_TITLE_TO_INPUT_SLOT } from './workflow-bindings.js';
// Read existing per-project Infinite Canvas data without changing its original stores.
export async function readLegacyBoards(projectId) {
  const db = await openLegacyDb(projectId);
  if (!db) return [];
  try {
    const raw = await readStore(
      db,
      'app_state',
      'infinite-canvas:canvas_store',
    );
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return (value?.state?.projects || []).filter((p) => Array.isArray(p.nodes));
  } finally {
    db.close();
  }
}

async function openLegacyDb(id) {
  if (!window.indexedDB) return null;
  const name = 'infinite-canvas-' + id;
  if (
    indexedDB.databases &&
    !(await indexedDB.databases()).some((d) => d.name === name)
  )
    return null;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name);
    req.onupgradeneeded = () => req.transaction.abort();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      req.error?.name === 'AbortError' ? resolve(null) : reject(req.error);
  });
}
function readStore(db, store, key) {
  if (!db.objectStoreNames.contains(store)) return null;
  return new Promise((resolve, reject) => {
    const req = db.transaction(store).objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function legacyMedia(projectId, node) {
  const meta = node.metadata || {},
    key = meta.storageKey;
  if (key) {
    const db = await openLegacyDb(projectId);
    if (db)
      try {
        const blob = await readStore(
          db,
          key.startsWith('image:') ? 'image_files' : 'media_files',
          key,
        );
        if (blob instanceof Blob) return blob;
      } finally {
        db.close();
      }
  }
  if (
    typeof meta.content === 'string' &&
    /^data:(image|audio|video)\/[a-z0-9+.-]+[;,]/i.test(meta.content)
  ) {
    return (await fetch(meta.content)).blob();
  }
  return null;
}
export function savedChannelWorkflows(id) {
  try {
    const data = JSON.parse(
      localStorage.getItem('infinite-canvas:ai_config_store:' + id),
    );
    const channels = data?.state?.config?.channels || [];
    return channels
      .flatMap((c) => [
        ...(c.workflows || []),
        ...(c.models || []).map((m) => m.comfyuiWorkflow),
      ])
      .filter(
        (w) =>
          w?.json && !w.isDefault && !['moshu-t2i', 'moshu-i2i'].includes(w.id),
      )
      .map((w) => ({ ...w, id: w.id || w.name }));
  } catch {
    return [];
  }
}
export function verifiedGraph(value) {
  const graph = value?.prompt ?? value?.json ?? value;
  if (
    !graph ||
    typeof graph !== 'object' ||
    Array.isArray(graph) ||
    !Object.keys(graph).length ||
    Object.keys(graph).length > 400
  )
    throw Error('请选择 ComfyUI 导出的 API 格式 JSON。');
  for (const [id, n] of Object.entries(graph)) {
    if (
      !/^[a-zA-Z0-9_.:-]{1,120}$/.test(id) ||
      !n?.class_type ||
      !n.inputs ||
      typeof n.inputs !== 'object' ||
      Array.isArray(n.inputs)
    )
      throw Error('请选择 ComfyUI 导出的 API 格式 JSON。');
  }
  return structuredClone(graph);
}
const names = {
  prompt: '画面描述',
  neg_prompt: '反向提示词',
  seed: '采样',
  width: '宽度',
  height: '高度',
  output_image: '保存图片',
  ref_image_01: '参考图',
  ref_mask: '重绘选区',
  mask: '重绘选区',
  LoadImageMask: '载入遮罩',
  SetLatentNoiseMask: '限定重绘区域',
  ImageCompositeMasked: '合成局部修改',
  CheckpointLoaderSimple: '载入模型',
  CLIPTextEncode: '文字编码',
  EmptyLatentImage: '空白画幅',
  KSampler: '采样',
  VAEDecode: '图像解码',
  VAEEncode: '图像编码',
  LoadImage: '载入参考图',
  ImageScale: '调整尺寸',
  SaveImage: '保存图片',
  PreviewImage: '预览图片',
  ModelSamplingAuraFlow: '模型采样设置',
  CFGNorm: '条件引导归一化',
  ImageScaleToTotalPixels: '按像素数缩放',
  TextEncodeQwenImageEdit: 'Qwen 图像编辑提示词',
  TextEncodeQwenImageEditPlus: 'Qwen 多图编辑提示词',
  ClownsharKSampler_Beta: 'ClownsharK 采样',
  'Image Saver Metadata': '图片生成信息',
  'Image Saver Simple': '保存图片',
  'Any to String (Image Saver)': '转换为文本',
  'Int Literal (Image Saver)': '整数参数',
};
export const nodeTitle = (n) =>
  names[n._meta?.title] ||
  (n._meta?.title !== n.class_type ? n._meta?.title : '') ||
  names[n.class_type] ||
  n.class_type;
export const linked = (v, g) =>
  Array.isArray(v) &&
  v.length === 2 &&
  typeof v[1] === 'number' &&
  Object.hasOwn(g, String(v[0]));
export function promptSlot(graph) {
  const entries = Object.entries(graph);
  const tag = (n) =>
    String(n._meta?.title || '')
      .trim()
      .toLowerCase();
  const encoders = new Set(['CLIPTextEncode', 'TextEncodeQwenImageEdit', 'TextEncodeQwenImageEditPlus']);
  const keyOf = (n) => [BINDING_TITLE_TO_INPUT_SLOT.prompt[n.class_type], 'text', 'value', 'prompt']
    .find((key) => typeof n.inputs?.[key] === 'string');
  const candidate = (n) => (encoders.has(n.class_type) || tag(n) === 'prompt') && keyOf(n);
  // IDs and array order do not indicate positive/negative conditioning. Follow
  // the actual conditioning edges, including intermediate combine nodes.
  const conditioningCandidates = (input) => {
    const queue = entries.flatMap(([, n]) => linked(n.inputs?.[input], graph) ? [String(n.inputs[input][0])] : []);
    const seen = new Set(), found = [];
    for (let at = 0; at < queue.length; at++) {
      const id = queue[at];
      if (seen.has(id)) continue;
      seen.add(id);
      const node = graph[id];
      if (candidate(node)) { found.push([id, node]); continue; }
      for (const value of Object.values(node.inputs || {}))
        if (linked(value, graph)) queue.push(String(value[0]));
    }
    return found;
  };
  const positive = conditioningCandidates('positive');
  const negative = new Set(conditioningCandidates('negative').map(([id]) => id));
  const pair = positive[0] ||
    entries.find(([id, n]) => !negative.has(id) && tag(n) === 'prompt' && keyOf(n)) ||
    entries.find(([id, n]) => !negative.has(id) && candidate(n) && /positive|正向/.test(tag(n))) ||
    entries.find(([id, n]) => !negative.has(id) && candidate(n) && !/neg|负向|反向/i.test(tag(n)));
  if (!pair) return null;
  const [id, n] = pair, key = keyOf(n);
  return key ? { id, key } : null;
}
export const workflowNodeSize = { width: 220, height: 88 };
export function workflowBounds(positions) {
  const all = Object.values(positions);
  return {
    width: Math.max(1, ...all.map((p) => p.x + workflowNodeSize.width + 24)),
    height: Math.max(1, ...all.map((p) => p.y + workflowNodeSize.height + 24)),
  };
}
export function layoutGraph(graph) {
  const levels = new Map(),
    active = new Set(),
    rows = new Map();
  const depth = (id) => {
    if (levels.has(id)) return levels.get(id);
    if (active.has(id)) return 0;
    active.add(id);
    const inputs = Object.values(graph[id].inputs).filter((v) =>
      linked(v, graph),
    );
    const level = inputs.length
      ? 1 + Math.max(...inputs.map((v) => depth(String(v[0]))))
      : 0;
    active.delete(id);
    levels.set(id, level);
    return level;
  };
  return Object.fromEntries(
    Object.keys(graph).map((id) => {
      const col = depth(id),
        row = rows.get(col) || 0;
      rows.set(col, row + 1);
      return [id, { x: 24 + col * 280, y: 24 + row * 132 }];
    }),
  );
}
export function downloadJson(name, value) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
