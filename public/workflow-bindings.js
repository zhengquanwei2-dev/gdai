// Infinite Canvas v0.26.0, web/src/services/api/comfyui.ts (MIT).
// Copyright (c) 2026 basketikun. License: /image-comfy/LICENSE
const BINDING_TITLE_TO_INPUT_SLOT = {
  prompt: {
    CLIPTextEncode: 'text',
    PrimitiveStringMultiline: 'value',
    PrimitiveString: 'value',
    TextEncodeBooguEdit: 'prompt',
    TextEncodeQwenImageEditPlus: 'prompt',
  },
  width: { PrimitiveInt: 'value', PrimitiveFloat: 'value' },
  height: { PrimitiveInt: 'value', PrimitiveFloat: 'value' },
  seed: {
    KSampler: 'seed',
    KSamplerAdvanced: 'noise_seed',
    PrimitiveInt: 'value',
    PrimitiveFloat: 'value',
  },
  ref_image: { LoadImage: 'image', LoadImageMask: 'image' },
  ref_mask: { LoadImage: 'image', LoadImageMask: 'image' },
  caption: {
    PrimitiveStringMultiline: 'value',
    PrimitiveString: 'value',
    CLIPTextEncode: 'text',
  },
  lyrics: {
    PrimitiveStringMultiline: 'value',
    PrimitiveString: 'value',
    CLIPTextEncode: 'text',
  },
  duration: { Float: 'Number', PrimitiveInt: 'value', PrimitiveFloat: 'value' },
};
const COMFYUI_CORE_PLUGINS = [
  {
    name: 'ComfyUI-H3-FaceRefine',
    url: 'https://github.com/Carasibana/ComfyUI-H3-FaceRefine',
    keywords: [
      'h3facerefine',
      'facerefine',
      'h3 load video + face select',
      'h3 face track + crop',
    ],
    desc: 'MiniMax H3 视频人脸追踪精修套件',
  },
  {
    name: 'ComfyUI-MiniMaxH3-Myang',
    url: 'https://github.com/civilcoco/ComfyUI-MiniMaxH3-Myang',
    keywords: [
      'h3facetrackcrop',
      'h3injectvideolatent',
      'minimaxh3nativeaudiolock',
      'h3perframedenoise',
      'h3facestitch',
    ],
    desc: 'MiniMax H3 视频人脸追踪精修组件',
  },
  {
    name: 'ComfyUI-VideoHelperSuite',
    url: 'https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite',
    keywords: ['vhs_videocombine', 'videohelpersuite', 'loadvideo'],
    desc: '视频加载与音画封装输出',
  },
  {
    name: 'ComfyUI-KJNodes',
    url: 'https://github.com/kijai/ComfyUI-KJNodes',
    keywords: ['getvideocomponents', 'kjnodes', 'colormatch', 'getimagesize'],
    desc: '全能参考视频及组件处理',
  },
  {
    name: 'ComfyLiterals',
    url: 'https://github.com/M1kep/ComfyLiterals',
    keywords: ['comfyliterals', 'primitiveint', 'primitivefloat'],
    desc: '首尾帧/全能视频字面量与基础常数',
  },
  {
    name: 'Comfyui-kktools',
    url: 'https://github.com/zhiwendesign/Comfyui-kktools',
    keywords: ['kktools', 'prompt_expansion', 'vision_llm', 'kksomethingtoany'],
    desc: '文本生成与提示词反推',
  },
  {
    name: 'ComfyUI-UniversalToolkit',
    url: 'https://github.com/whmc76/ComfyUI-UniversalToolkit',
    keywords: ['universaltoolkit', 'showany_utk', 'toolkit'],
    desc: '通用工具与参数解析',
  },
  {
    name: 'ComfyUI_LayerStyle',
    url: 'https://github.com/chflame163/ComfyUI_LayerStyle',
    keywords: ['layerstyle', 'layermask'],
    desc: '遮罩处理与图层合成',
  },
];
function translateComfyuiValidationError(errMsg) {
  let nodes = {};
  try {
    const parsed = JSON.parse(errMsg);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      nodes = parsed;
  } catch {}
  const entries = Object.entries(nodes).filter(
    ([, node]) => node && Array.isArray(node.errors),
  );
  const missingClass =
    /class[_ ]not[_ ]found|node_type_not_found|node_class_not_found|cannot execute because node .+ does not exist/i;
  const missingDetails = entries.length
    ? entries
        .flatMap(([, node]) =>
          node.errors
            .filter((error) =>
              missingClass.test(`${error.type} ${error.message}`),
            )
            .map((error) => `${node.class_type} ${error.message}`),
        )
        .join(' ')
    : missingClass.test(errMsg)
      ? errMsg
      : '';
  const guidance = [];
  for (const plugin of COMFYUI_CORE_PLUGINS) {
    if (
      plugin.keywords.some((kw) => missingDetails.toLowerCase().includes(kw))
    ) {
      guidance.push(
        `缺少核心依赖插件「${plugin.name}」(${plugin.desc})。请在 ComfyUI 的 custom_nodes 目录安装：git clone ${plugin.url}`,
      );
    }
  }
  const details = entries.flatMap(([id, node]) =>
    node.errors.map((error) => {
      const input = error.extra_info?.input_name || error.details;
      const reason =
        error.type === 'required_input_missing'
          ? `缺少输入「${input}」`
          : error.type === 'value_not_in_list'
            ? `输入「${input}」的值不在可用选项中：${error.details}`
            : [error.message, error.details].filter(Boolean).join('：');
      return `节点 ${id}（${node.class_type || '未知类型'}）：${reason}`;
    }),
  );
  if (
    guidance.length ||
    details.length ||
    /prompt outputs failed validation/i.test(errMsg) ||
    missingDetails
  ) {
    return [
      `ComfyUI 节点校验失败`,
      ...guidance,
      ...details,
      `原始错误: ${errMsg}`,
    ].join('\n');
  }
  return errMsg;
}
export {
  BINDING_TITLE_TO_INPUT_SLOT,
  COMFYUI_CORE_PLUGINS,
  translateComfyuiValidationError,
};
