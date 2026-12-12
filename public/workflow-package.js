import { verifiedGraph, legacyMedia } from './workflow-data.js';
import { isComfyWorkflow, convertComfyWorkflow } from './workflow-import.js';

const kind = 'moshu-workflow';
const own = (o, k) => Object.hasOwn(o, k);
const safeMedia =
  /^(image\/(png|jpeg|webp|gif|avif|bmp)|audio\/(mpeg|wav|x-wav|ogg|webm|mp4|flac)|video\/(mp4|webm|ogg))$/i;
const portableId = /^[\w.:-]{1,120}$/;
const maxBytes = 384 * 1024 * 1024;

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('素材读取失败'));
    reader.readAsDataURL(blob);
  });
}

async function loadProjectBlob(projectId, asset) {
  const path =
    '/api/projects/' +
    encodeURIComponent(projectId) +
    '/assets/' +
    encodeURIComponent(asset.id);
  const result = await fetch(path);
  if (!result.ok) throw Error('无法读取项目素材 ' + asset.name);
  return new Blob([await result.arrayBuffer()], { type: asset.mime });
}

// The project package keeps a standard API prompt and its local media bindings separately.
export async function packWorkflow({
  project,
  wf,
  graph,
  positions,
  bindings,
  board,
  readBoardMedia,
}) {
  const files = [];
  let bytes = 0;
  async function add(key, name, blob, assetId) {
    if (!safeMedia.test(blob.type))
      throw Error('此素材格式暂不支持打包：' + (blob.type || name));
    bytes += blob.size;
    if (bytes > maxBytes) throw Error('当前素材总量超过 384 MB，请分开导出。');
    files.push({
      key,
      name,
      assetId: assetId || null,
      data: await dataUrl(blob),
    });
  }
  const packet = {
    format: kind,
    version: 1,
    name: board?.title || wf?.name || '工作流',
    projectId: project.id,
    positions,
    files,
    ...(wf?.original ? { original: structuredClone(wf.original) } : {}),
    ...(wf?.parameterBindings ? {parameterBindings:structuredClone(wf.parameterBindings)} : {}),
  };
  if (board) {
    packet.board = structuredClone(board);
    for (const [i, node] of packet.board.nodes.entries()) {
      const meta = node.metadata || {};
      if (
        !meta.storageKey &&
        !meta.moshuAssetId &&
        !/^data:(image|video|audio)\//.test(meta.content || '')
      )
        continue;
      const blob = await readBoardMedia(node);
      if (!blob)
        throw Error(
          '未找到旧画布素材 ' +
            (node.title || node.id) +
            '，请在保存此画布的浏览器导出。',
        );
      const key = 'media-' + i;
      await add(key, node.title || '画布素材', blob, meta.moshuAssetId);
      delete meta.storageKey;
      delete meta.moshuAssetId;
      if (/^data:/.test(meta.content || '')) delete meta.content;
      meta.archiveKey = key;
    }
  } else {
    packet.prompt = verifiedGraph(graph);
    packet.refs = {};
    for (const [node, assetId] of Object.entries(bindings)) {
      if (!own(graph, node) || !assetId) continue;
      const a = project.assets.find((a) => a.id === assetId);
      if (!a) throw Error('工作流引用的图片已缺失，请重新选择。');
      if (!files.some((f) => f.key === a.id))
        await add(a.id, a.name, await loadProjectBlob(project.id, a), a.id);
      packet.refs[node] = a.id;
    }
  }
  return packet;
}

export async function boardMedia(project, node) {
  if (node.metadata?.moshuAssetId) {
    const a = project.assets.find((a) => a.id === node.metadata.moshuAssetId);
    return a ? loadProjectBlob(project.id, a) : null;
  }
  return legacyMedia(project.id, node);
}

function verifyBoard(board) {
  if (
    !Array.isArray(board?.nodes) ||
    board.nodes.length > 2000 ||
    !Array.isArray(board.connections || []) ||
    !board.nodes.every(
      (n) => portableId.test(n?.id) && typeof n.type === 'string',
    )
  )
    throw Error('画布文件中的节点无效。');
  return structuredClone(board);
}

export async function unpackWorkflow(
  input,
  { project, upload, name, preserveBoardId = false, nodeDefinitions, readMedia = (url) => fetch(url) },
) {
  let packet;
  if (input?.format === kind) {
    if (![1, 2].includes(input.version)) throw Error('此文件使用了暂不支持的工作流版本。');
    packet = input;
  } else if (isComfyWorkflow(input)) {
    const converted = convertComfyWorkflow(input, nodeDefinitions);
    return {
      ...converted,
      board: null,
      bindings: {},
      name: input.name || name || '导入工作流',
      sourceFormat: 'comfy-ui',
    };
  } else if (Array.isArray(input?.nodes)) {
    if (
      input.nodes.some(
        (n) => !n || typeof n.type !== 'string' || typeof n.id !== 'string',
      ) ||
      !Array.isArray(input.connections)
    )
      throw Error('工作流结构无效，请选择 ComfyUI 工作流 JSON、API JSON 或模枢项目包。');
    packet = { board: input, files: [], name: input.title };
  } else packet = { prompt: input, files: [] };
  const graph = packet.board ? null : verifiedGraph(packet.prompt);
  const board = packet.board ? verifyBoard(packet.board) : null;
  const bindings = {},
    files = new Map();
  let total = 0;
  for (const f of packet.files || []) {
    if (
      !portableId.test(f.key) ||
      files.has(f.key) ||
      (typeof f.data !== 'string' && packet.version !== 2)
    )
      throw Error('工作流素材清单无效。');
    if (packet.version === 2 && typeof f.data !== 'string') {
      if (!safeMedia.test(f.mime) || !Number.isSafeInteger(f.size) || f.size < 0 ||
          !/^\/api\/workflows\/(?:[\w.:-]|%3A){1,120}\/media\/(?:[\w.:-]|%3A){1,120}$/i.test(f.url || ''))
        throw Error('工作流独立素材引用无效。请使用完整导出的项目包。');
      total += f.size;
      if (total > maxBytes) throw Error('工作流素材总量超过 384 MB。');
      files.set(f.key, f);
      continue;
    }
    const header = f.data.slice(0, 100).match(/^data:([^;,]+);base64,/);
    if (!header || !safeMedia.test(header[1]))
      throw Error('工作流中的素材格式无效。');
    total += Math.ceil((f.data.length - header[0].length) * 0.75);
    if (total > maxBytes + 4096) throw Error('工作流素材总量超过 384 MB。');
    files.set(f.key, f);
  }
  const links = graph ? Object.entries(packet.refs || {}) : [];
  for (const [node, key] of links) {
    if (
      !own(graph, node) ||
      !['LoadImage', 'LoadImageMask'].includes(graph[node].class_type) ||
      !files.has(key)
    )
      throw Error('找不到工作流引用的图片。');
  }
  if (
    board &&
    board.nodes.some(
      (n) => n.metadata?.archiveKey && !files.has(n.metadata.archiveKey),
    )
  )
    throw Error('画布文件中缺少素材。');
  const restored = new Map();
  async function restore(key) {
    if (restored.has(key)) return restored.get(key);
    const file = files.get(key);
    const existing =
      packet.projectId === project.id &&
      project.assets.find((a) => a.id === file.assetId);
    let data = existing;
    if (!data) {
      const response = await (file.data ? fetch(file.data) : readMedia(file.url));
      if (!response.ok) throw Error('无法读取独立保存的工作流素材，请重新选择图片。');
      const blob = await response.blob();
      if (file.size !== undefined && blob.size !== file.size) throw Error('工作流素材不完整，请重新导入。');
      data = await upload(new File([blob], file.name || '素材', {
        type: file.mime || file.data.slice(5, file.data.indexOf(';')),
      }));
    }
    restored.set(key, data.id);
    return data.id;
  }
  for (const [node, key] of links) bindings[node] = await restore(key);
  if (board) {
    if (!preserveBoardId) board.id = crypto.randomUUID();
    for (const n of board.nodes) {
      if (n.metadata?.archiveKey) {
        n.metadata.moshuAssetId = await restore(n.metadata.archiveKey);
        delete n.metadata.archiveKey;
      } else if (
        n.metadata?.storageKey ||
        /^data:(image|video|audio)\//.test(n.metadata?.content || '')
      ) {
        const blob = await legacyMedia(project.id, n);
        if (!blob) throw Error('旧文件缺少节点媒体，请从原保存位置重新导出。');
        const a = await upload(
          new File([blob], n.title || '旧画布素材', { type: blob.type }),
        );
        n.metadata.moshuAssetId = a.id;
        delete n.metadata.storageKey;
        if (/^data:/.test(n.metadata.content || '')) delete n.metadata.content;
      }
    }
  }
  return {
    board,
    graph,
    bindings,
    positions: packet.positions || {},
    name: packet.name || name,
    original: packet.original,
    parameterBindings: packet.parameterBindings,
  };
}
