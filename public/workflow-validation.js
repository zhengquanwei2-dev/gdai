const has = (object, key) => !!object && Object.hasOwn(object, key);
const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const labels = {
  ckpt_name: '模型文件', unet_name: '扩散模型', clip_name: '文本编码器',
  vae_name: '图像编解码器', lora_name: 'LoRA 文件', image: '图片文件',
  images: '图片', pixels: '图片', samples: '潜空间图像', latent_image: '潜空间图像',
  model: '模型', clip: '文本编码器', vae: '图像编解码器',
  positive: '正向条件', negative: '反向条件', prompt: '提示词', text: '文本',
  steps: '步数', cfg: '提示词强度', denoise: '重绘强度', seed: '随机种子',
  width: '宽度', height: '高度', show_preview: '显示预览',
};
const modelFields = new Set(['ckpt_name', 'unet_name', 'model_name', 'clip_name', 'clip_name1',
  'clip_name2', 'clip_name3', 'clip_name4', 'vae_name', 'lora_name']);
const fieldName = key => key ? '「' + (labels[key] ? labels[key] + '（' + key + '）' : key) + '」' : '该参数';

function fieldKey(reason) {
  return reason.match(/(?:缺少输入|没有参数)\s+([\w.:-]+)/)?.[1] ||
    reason.match(/(?:^|\s)([\w.:-]+)\s+(?:当前不可用|连接的节点不存在|端口类型或输出序号不匹配|的数值或范围无效|的值类型不正确|需要连接)/)?.[1];
}

function inputSolution(key, definition) {
  const name = fieldName(key), type = definition?.[0], options = definition?.[1] || {};
  if (type === 'INT' || type === 'FLOAT') {
    const min = Number.isFinite(options.min) ? options.min : null;
    const max = Number.isFinite(options.max) ? options.max : null;
    const range = min !== null && max !== null ? '，范围为 ' + min + ' 至 ' + max :
      min !== null ? '，不能小于 ' + min : max !== null ? '，不能大于 ' + max : '';
    return '将' + name + '填写为' + (type === 'INT' ? '整数' : '有效数字') + range + '。';
  }
  if (type === 'BOOLEAN') return '用' + name + '的开关选择开启或关闭。';
  if (type === 'STRING') return '在' + name + '中填写文本。';
  if (Array.isArray(type) || type === 'COMBO') return '在' + name + '的下拉列表中重新选择当前可用的选项。';
  if (typeof type === 'string' && type !== '*') return '将' + name + '连接到提供 ' + type + ' 类型的输出口。';
  return '打开该节点，为' + name + '填写参数或连接所需的输入。';
}

function solutionFor(reason, node, definition) {
  const key = fieldKey(reason), name = fieldName(key);
  const inputs = { ...definition?.input?.required, ...definition?.input?.optional };
  const input = has(inputs, key) ? inputs[key] : undefined;
  if (/show_preview/.test(reason) && /显示预览|打开/.test(reason))
    return '在保存图片节点中开启「显示预览（show_preview）」，让工作台能够接收生成的图片。';
  if (/请上传或绑定参考图|请补选原工作流.*素材|请先选择参考图/.test(reason))
    return '在此图片节点选择现有图片，或点击「上传参考图」上传图片，然后重新核对资源。';
  if (/当前服务没有/.test(reason))
    return '在 ComfyUI 安装并启用' + (node?.class_type ? '「' + node.class_type + '」节点' : '缺少的节点') +
      '后重新核对资源；也可以替换为功能和输入、输出类型相符的节点，再重新接线。';
  if (/当前不可用/.test(reason)) {
    if (modelFields.has(key)) return '在此节点的' + name + '中选择与工作流架构匹配的已安装文件；若列表没有目标文件，先在 ComfyUI 安装，再重新核对资源。文件出现在列表中不代表架构一定兼容。';
    return '在此节点的' + name + '下拉列表中重新选择当前可用的选项，然后重新核对资源。';
  }
  if (/缺少输入/.test(reason)) return inputSolution(key, input);
  if (/没有参数/.test(reason))
    return '当前节点版本不接受' + name + '。核对原工作流需要的节点版本；使用当前版本时，重新添加该节点并按现有参数接线。';
  if (/连接的节点不存在/.test(reason))
    return '为' + name + '重新选择一个仍在画布中的输入节点，并连接相应输出口。';
  if (/端口类型或输出序号不匹配/.test(reason))
    return (typeof input?.[0] === 'string' && !['*', 'COMBO'].includes(input[0])
      ? '将' + name + '重新连接到 ' + input[0] + ' 类型的输出口。'
      : '为' + name + '重新选择类型相符的输出口。') + '同时核对来源节点是否有这个输出口。';
  if (/需要连接/.test(reason)) return inputSolution(key, input);
  if (/的数值或范围无效|的值类型不正确/.test(reason)) return inputSolution(key, input);
  if (/循环连线/.test(reason)) return '检查画布中回到上游节点的连线，断开循环连接，使数据按顺序流向输出节点。';
  if (/只接收图片成品|请添加.*图片输出节点/.test(reason))
    return '添加 SaveImage、PreviewImage 或 Image Saver Simple 节点，并把最终图片连接到它的图片输入口。';
  if (/尚未取得.*资源清单|资源核对失败|ComfyUI.*(?:未连接|连接失败)/.test(reason))
    return '确认 ComfyUI 已启动且连接地址可用，点击「检测连接」，连接成功后再重新核对资源。';
  if (/^需要节点：/.test(reason)) return '按错误中列出的名称，在 ComfyUI 安装或启用对应节点，重新核对资源后再运行。';
  if (/^需要模型：/.test(reason)) return '按错误中列出的名称补齐模型，或调整工作流使用兼容的已安装模型，然后重新核对资源。';
  return node ? '打开此节点，按错误说明核对参数和连接，修改后重新核对资源。' :
    '按错误说明检查工作流和 ComfyUI 连接，处理后重新核对资源。';
}

// Plain text only. The caller must render these strings as text or HTML-escape them.
// This describes supplied audit findings; it does not revalidate or select resources.
export function workflowValidationIssues(graph, definitions, issues) {
  const ids = Object.keys(graph || {}).sort((a, b) => b.length - a.length);
  const prefixes = ids.map(id => [id, new RegExp('^(?:节点\\s*#?|#)' + escapePattern(id) + '(?=\\s|[：:（(]|$)')]);
  const result = [], seen = new Set();
  for (const raw of Array.isArray(issues) ? issues : typeof issues === 'string' ? [issues] : []) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const reason = raw.trim(), nodeId = prefixes.find(([, pattern]) => pattern.test(reason))?.[0] ?? null;
    if (seen.has(reason)) continue;
    seen.add(reason);
    const node = nodeId !== null ? graph[nodeId] : undefined;
    const definition = node && has(definitions, node.class_type) ? definitions[node.class_type] : undefined;
    result.push({ nodeId, reason, solution: solutionFor(reason, node, definition) });
  }
  return result;
}
