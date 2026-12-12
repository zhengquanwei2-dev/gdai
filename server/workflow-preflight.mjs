// These inputs are required by the built-in ComfyUI nodes used by Studio.
// Custom node schemas and installed model files are checked by the provider.
const builtins = new Map(Object.entries({
  CheckpointLoaderSimple: { fields: ['ckpt_name'], outputs: 3 },
  CLIPTextEncode: { fields: ['text'], links: ['clip'], outputs: 1 },
  EmptyLatentImage: { fields: ['width', 'height', 'batch_size'], outputs: 1 },
  LoadImage: { fields: ['image'], outputs: 2 },
  KSampler: {
    fields: ['seed', 'steps', 'cfg', 'sampler_name', 'scheduler', 'denoise'],
    links: ['model', 'positive', 'negative', 'latent_image'], outputs: 1,
  },
  VAEEncode: { links: ['pixels', 'vae'], outputs: 1 },
  VAEDecode: { links: ['samples', 'vae'], outputs: 1 },
  SaveImage: { links: ['images'], outputs: 0 },
  PreviewImage: { links: ['images'], outputs: 0 },
  UpscaleModelLoader: { fields: ['model_name'], outputs: 1 },
  ImageUpscaleWithModel: { links: ['image', 'upscale_model'], outputs: 1 },
  ImageSharpen: { fields: ['sharpen_radius', 'sigma', 'alpha'], links: ['image'], outputs: 1 },
}));

function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

export function workflowPreflight(graph) {
  const issues = [];
  const order = [];
  const report = () => ({valid:issues.length === 0, order:issues.length ? [] : order, issues, resourceStatus:'unverified'});
  const ids = record(graph) ? Object.keys(graph) : [];
  if (!ids.length) {
    issues.push({nodeId:null,input:null,message:'请导入非空的 ComfyUI API 节点图'});
    return report();
  }
  const downstream = new Map(ids.map(id => [id,[]]));
  const dependencies = new Map(ids.map(id => [id,[]]));
  for (const id of ids) {
    const node = graph[id];
    if (!record(node) || typeof node.class_type !== 'string' || !node.class_type.trim() || !record(node.inputs)) {
      issues.push({nodeId:id,input:null,message:'节点缺少类型或输入对象'});
      continue;
    }
    const schema = builtins.get(node.class_type);
    const links = schema?.links || [];
    for (const input of [...(schema?.fields || []), ...links]) {
      if (!Object.hasOwn(node.inputs,input) || node.inputs[input] == null) issues.push({nodeId:id,input,message:'缺少必填输入'});
    }
    for (const [input,value] of Object.entries(node.inputs)) {
      if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== 'string') {
        if (links.includes(input)) issues.push({nodeId:id,input,message:'该输入需要连接上游节点和输出端口'});
        continue;
      }
      const [upstream,port] = value;
      const outputs = builtins.get(graph[upstream]?.class_type)?.outputs;
      if (!Number.isSafeInteger(port) || port < 0 || !downstream.has(upstream) || (outputs !== undefined && port >= outputs)) {
        issues.push({nodeId:id,input,message:'上游节点或输出端口无效'});
        continue;
      }
      downstream.get(upstream).push(id);
      dependencies.get(id).push({upstream,input});
    }
  }
  if (issues.length) return report();
  const remaining = new Map(ids.map(id => [id,dependencies.get(id).length]));
  for (const id of ids) {
    if (remaining.get(id) === 0) order.push(id);
  }
  for (let cursor=0; cursor<order.length; cursor++) {
    for (const next of downstream.get(order[cursor])) {
      remaining.set(next,remaining.get(next)-1);
      if (remaining.get(next) === 0) order.push(next);
    }
  }
  for (const [id,count] of remaining) {
    if (!count) continue;
    const link = dependencies.get(id).find(d => remaining.get(d.upstream) > 0);
    issues.push({nodeId:id,input:link.input,message:'该输入依赖循环连线，请检查上游节点 '+link.upstream});
  }
  return report();
}
