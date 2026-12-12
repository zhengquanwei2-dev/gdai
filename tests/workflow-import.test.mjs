import test from 'node:test';
import assert from 'node:assert/strict';
import { convertComfyWorkflow, isComfyWorkflow } from '../public/workflow-import.js';

const definitions = {
  CheckpointLoaderSimple: {
    input: { required: { ckpt_name: [['model.safetensors']] } },
    output: ['MODEL', 'CLIP', 'VAE'],
  },
  CLIPTextEncode: {
    input: { required: { text: ['STRING', { multiline: true }], clip: ['CLIP'] } },
    output: ['CONDITIONING'],
  },
  EmptyLatentImage: {
    input: { required: { width: ['INT'], height: ['INT'], batch_size: ['INT'] } },
    output: ['LATENT'],
  },
  KSampler: {
    input: { required: {
      model: ['MODEL'], seed: ['INT', { default: 0 }], steps: ['INT'], cfg: ['FLOAT'],
      sampler_name: [['euler', 'dpmpp_2m']], scheduler: [['normal', 'karras']],
      positive: ['CONDITIONING'], negative: ['CONDITIONING'], latent_image: ['LATENT'], denoise: ['FLOAT'],
    } },
    output: ['LATENT'],
  },
  VAEDecode: {
    input: { required: { samples: ['LATENT'], vae: ['VAE'] } }, output: ['IMAGE'],
  },
  SaveImage: {
    input: { required: { images: ['IMAGE'], filename_prefix: ['STRING'] } }, output: [], output_node: true,
  },
  LoadImage: {
    input: { required: { image: [['existing.png'], { image_upload: true }] } }, output: ['IMAGE', 'MASK'],
  },
};

function workflow() {
  return {
    version: 0.4,
    nodes: [
      { id: 1, type: 'CheckpointLoaderSimple', widgets_values: ['model.safetensors'], pos: [10, 20] },
      { id: 2, type: 'CLIPTextEncode', title: '正向提示词', inputs: [{ name: 'clip', type: 'CLIP', link: 1 }], widgets_values: ['a kitten'] },
      { id: 3, type: 'CLIPTextEncode', inputs: [{ name: 'clip', type: 'CLIP', link: 2 }], widgets_values: ['blurry'] },
      { id: 4, type: 'EmptyLatentImage', widgets_values: [512, 768, 1] },
      { id: 5, type: 'KSampler', inputs: [
        { name: 'model', type: 'MODEL', link: 3 },
        { name: 'positive', type: 'CONDITIONING', link: 4 },
        { name: 'negative', type: 'CONDITIONING', link: 5 },
        { name: 'latent_image', type: 'LATENT', link: 6 },
      ], widgets_values: [12345, 'randomize', 20, 7.5, 'euler', 'normal', 1] },
      { id: 6, type: 'VAEDecode', inputs: [{ name: 'samples', type: 'LATENT', link: 7 }, { name: 'vae', type: 'VAE', link: 8 }] },
      { id: 7, type: 'SaveImage', inputs: [{ name: 'images', type: 'IMAGE', link: 9 }], widgets_values: ['output/test'] },
    ],
    links: [
      [1, 1, 1, 2, 0, 'CLIP'], [2, 1, 1, 3, 0, 'CLIP'], [3, 1, 0, 5, 0, 'MODEL'],
      [4, 2, 0, 5, 1, 'CONDITIONING'], [5, 3, 0, 5, 2, 'CONDITIONING'], [6, 4, 0, 5, 3, 'LATENT'],
      [7, 5, 0, 6, 0, 'LATENT'], [8, 1, 2, 6, 1, 'VAE'], [9, 6, 0, 7, 0, 'IMAGE'],
    ],
  };
}

test('普通 KSampler 工作流还原全部参数、连线和布局，并隔离 UI 生成控制', () => {
  const source = workflow();
  const before = structuredClone(source);
  const { graph, positions, notes } = convertComfyWorkflow(source, definitions);
  assert.deepEqual(graph['5'].inputs, {
    seed: 12345, steps: 20, cfg: 7.5, sampler_name: 'euler', scheduler: 'normal', denoise: 1,
    model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['4', 0],
  });
  assert.deepEqual(graph['6'].inputs, { samples: ['5', 0], vae: ['1', 2] });
  assert.equal(graph['2']._meta.title, '正向提示词');
  assert.deepEqual(positions['1'], { x: 10, y: 20 });
  assert.equal(notes.length, 1);
  assert.deepEqual(source, before);
  assert.equal(isComfyWorkflow(source), true);
  assert.equal(isComfyWorkflow({ nodes: [], connections: [] }), false);
});

test('1.0 对象连线与字符串编号可还原，命名参数不受位置数组顺序影响', () => {
  const source = workflow();
  source.version = 1;
  source.links = source.links.map(([id, origin_id, origin_slot, target_id, target_slot]) => ({
    id, origin_id: String(origin_id), origin_slot, target_id: String(target_id), target_slot,
  }));
  for (const node of source.nodes) node.id = String(node.id);
  source.nodes[4].widgets_values_named = {
    seed: 567, steps: 15, cfg: 4.5, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 0.75,
    control_after_generate: 'fixed',
  };
  source.nodes[4].widgets_values = ['obsolete', 'positions'];
  const { graph } = convertComfyWorkflow(source, definitions);
  assert.equal(graph['5'].inputs.seed, 567);
  assert.equal(graph['5'].inputs.denoise, 0.75);
});

test('PrimitiveNode 与 Reroute 合并到连接的 widget，已转换 widget 保留其位置索引', () => {
  const source = workflow();
  source.nodes.push(
    { id: 8, type: 'PrimitiveNode', widgets_values: [888, 'fixed'] },
    { id: 9, type: 'Reroute', inputs: [{ name: '', type: '*', link: 10 }], outputs: [{ type: 'INT' }] },
  );
  source.nodes[4].inputs.push({ name: 'seed', type: 'INT', link: 11, widget: { name: 'seed' } });
  source.links.push([10, 8, 0, 9, 0, 'INT'], [11, 9, 0, 5, 4, 'INT']);
  const { graph } = convertComfyWorkflow(source, definitions);
  assert.equal(graph['5'].inputs.seed, 888);
  assert.equal(graph['5'].inputs.steps, 20);
  assert.equal(graph['8'], undefined);
  assert.equal(graph['9'], undefined);
});

test('连接覆盖已隐藏 widget 的空值和控制项，但未连接的缺失命名参数仍报错', () => {
  const source = workflow();
  source.nodes.push({ id: 8, type: 'PrimitiveNode', widgets_values: [999, 'fixed'] });
  source.nodes[4].inputs.push({ name: 'seed', type: 'INT', link: 10, widget: { name: 'seed' } });
  source.links.push([10, 8, 0, 5, 4, 'INT']);
  source.nodes[4].widgets_values[0] = null;
  source.nodes[4].widgets_values[1] = null;
  let converted = convertComfyWorkflow(source, definitions);
  assert.equal(converted.graph['5'].inputs.seed, 999);
  assert.equal(converted.graph['5'].inputs.steps, 20);
  source.nodes[4].widgets_values_named = {
    steps: 20, cfg: 7.5, sampler_name: 'euler', scheduler: 'normal', denoise: 1,
  };
  converted = convertComfyWorkflow(source, definitions);
  assert.equal(converted.graph['5'].inputs.seed, 999);
  delete source.nodes[4].widgets_values_named.steps;
  assert.throws(() => convertComfyWorkflow(source, definitions), /缺少保存的参数 steps/);
});

test('每个输入仅能使用连线记录中属于自己的目标端口', () => {
  const anotherNode = workflow();
  anotherNode.nodes[2].inputs[0].link = 1;
  anotherNode.links = anotherNode.links.filter(([id]) => id !== 2);
  assert.throws(() => convertComfyWorkflow(anotherNode, definitions), /属于其他端口/);
  const anotherSlot = workflow();
  anotherSlot.nodes[4].inputs.push({ name: 'seed', type: 'INT', link: 3 });
  assert.throws(() => convertComfyWorkflow(anotherSlot, definitions), /属于其他端口/);
});

test('拒绝把非标量常量或字符串常量转换成图片端口输入', () => {
  const source = workflow();
  source.nodes.push({ id: 8, type: 'PrimitiveNode', widgets_values: [['one', 'two']] });
  source.links[8][1] = 8;
  assert.throws(() => convertComfyWorkflow(source, definitions), /有效的常量值/);
  source.nodes.at(-1).widgets_values = ['not image pixels'];
  assert.throws(() => convertComfyWorkflow(source, definitions), /常量连接.*类型不匹配/);
  source.nodes.at(-1).widgets_values_named = { value: null };
  assert.throws(() => convertComfyWorkflow(source, definitions), /有效的常量值/);
});

test('旁路使用输出和目标类型选择输入，同时跳过无连接的禁用节点和说明', () => {
  const source = workflow();
  source.nodes.push({
    id: 8, type: 'UnavailableBypassedNode', mode: 4,
    inputs: [{ name: 'vae', type: 'VAE', link: 10 }, { name: 'images', type: 'IMAGE', link: 11 }],
    outputs: [{ type: 'IMAGE' }],
  }, { id: 9, type: 'MissingMutedNode', mode: 2 }, { id: 10, type: 'Note', widgets_values: ['note'] });
  source.links[8][1] = 8;
  source.links.push([10, 1, 2, 8, 0, 'VAE'], [11, 6, 0, 8, 1, 'IMAGE']);
  const { graph } = convertComfyWorkflow(source, definitions);
  assert.deepEqual(graph['7'].inputs.images, ['6', 0]);
  assert.equal(Object.keys(graph).length, 7);
});

test('input_order、forceInput、optional 和 combo 控制过滤项保持正确映射', () => {
  const defs = {
    Constant: { input: { required: { value: ['INT'] } }, output: ['INT'] },
    Custom: {
      input: {
        required: { b: ['STRING'], count: ['INT', { forceInput: true }], a: ['INT', { default: 9 }] },
        optional: { choice: [['a', 'b'], { control_after_generate: true }] },
      },
      input_order: { required: ['a', 'count', 'b'], optional: ['choice'] }, output: [],
    },
  };
  const source = { nodes: [
    { id: 1, type: 'Constant', widgets_values: [4] },
    { id: 2, type: 'Custom', widgets_values: [2, 'hello', 'b', 'increment-wrap', ''], inputs: [{ name: 'count', type: 'INT', link: 1 }] },
  ], links: [[1, 1, 0, 2, 0, 'INT']] };
  assert.deepEqual(convertComfyWorkflow(source, defs).graph['2'].inputs, { a: 2, b: 'hello', choice: 'b', count: ['1', 0] });
});

test('LoadImage 保存的上传按钮只作为界面控件处理', () => {
  const source = { nodes: [
    { id: 1, type: 'LoadImage', widgets_values: ['existing.png', 'image'] },
    { id: 2, type: 'SaveImage', inputs: [{ name: 'images', type: 'IMAGE', link: 1 }], widgets_values: ['out'] },
  ], links: [[1, 1, 0, 2, 0, 'IMAGE']] };
  assert.deepEqual(convertComfyWorkflow(source, definitions).graph['1'].inputs, { image: 'existing.png' });
});

test('缺少节点、子图、自定义控件及损坏参数提供明确错误', () => {
  const missing = workflow();
  missing.nodes[0].type = 'MissingLoader';
  assert.throws(() => convertComfyWorkflow(missing, definitions), /缺少节点定义.*MissingLoader/);
  const subgraph = workflow();
  subgraph.definitions = { subgraphs: [{ id: 'nested' }] };
  assert.throws(() => convertComfyWorkflow(subgraph, definitions), /子图/);
  const controls = workflow();
  controls.nodes[4].widgets_values.splice(1, 1);
  assert.throws(() => convertComfyWorkflow(controls, definitions), /生成后控制项/);
  const custom = workflow();
  custom.nodes[1].widgets_values.push('unknown custom widget');
  assert.throws(() => convertComfyWorkflow(custom, definitions), /自定义控件/);
  const truncated = workflow();
  truncated.nodes[0].widgets_values = [];
  assert.throws(() => convertComfyWorkflow(truncated, definitions), /缺少保存的参数/);
  assert.throws(() => convertComfyWorkflow(workflow(), {}), /先连接/);
});

test('拒绝无效端口、重复节点、悬空连线、禁用依赖和虚拟循环', () => {
  const duplicate = workflow();
  duplicate.nodes.push(structuredClone(duplicate.nodes[0]));
  assert.throws(() => convertComfyWorkflow(duplicate, definitions), /重复/);
  const missing = workflow();
  missing.links.pop();
  assert.throws(() => convertComfyWorkflow(missing, definitions), /找不到连线/);
  const mismatch = workflow();
  mismatch.links[0][4] = 99;
  assert.throws(() => convertComfyWorkflow(mismatch, definitions), /端口不一致/);
  const output = workflow();
  output.links[0][2] = 99;
  assert.throws(() => convertComfyWorkflow(output, definitions), /输出端口/);
  const muted = workflow();
  muted.nodes[0].mode = 2;
  assert.throws(() => convertComfyWorkflow(muted, definitions), /已禁用/);
  const loop = workflow();
  loop.nodes.push({ id: 8, type: 'Reroute', inputs: [{ name: '', type: '*', link: 10 }] });
  loop.links.push([10, 8, 0, 8, 0, 'IMAGE']);
  loop.links[8][1] = 8;
  assert.throws(() => convertComfyWorkflow(loop, definitions), /循环/);
  const unsafe = workflow();
  unsafe.nodes[0].id = '__proto__';
  assert.throws(() => convertComfyWorkflow(unsafe, definitions), /编号/);
});
