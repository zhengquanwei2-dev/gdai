import test from 'node:test';
import assert from 'node:assert/strict';
import { convertComfyWorkflow } from '../public/workflow-import.js';
import { auditAgentGraph } from '../public/workflow-audit.js';

const power = 'Power Lora Loader (rgthree)';
const defs = {
  Source: { input: { required: {} }, output: ['MODEL', 'CLIP'] },
  [power]: { input: { required: {}, optional: { model: ['MODEL'], clip: ['CLIP'] } }, output: ['MODEL', 'CLIP'] },
  LoraLoader: { input: { required: {
    model: ['MODEL'], clip: ['CLIP'], lora_name: [['styles/fabric.safetensors', 'styles/watercolor.safetensors']],
    strength_model: ['FLOAT', { min: -100, max: 100 }], strength_clip: ['FLOAT', { min: -100, max: 100 }],
  } }, output: ['MODEL', 'CLIP'] },
  LoraLoaderModelOnly: { input: { required: {
    model: ['MODEL'], lora_name: [['styles/fabric.safetensors']], strength_model: ['FLOAT', { min: -100, max: 100 }],
  } }, output: ['MODEL'] },
  Render: { input: { required: { model: ['MODEL'] }, optional: { clip: ['CLIP'] } }, output: ['IMAGE'] },
  SaveImage: { input: { required: { images: ['IMAGE'], filename_prefix: ['STRING'] } }, output: [], output_node: true },
};
const row = (changes = {}) => ({ on: true, lora: 'styles/fabric.safetensors', strength: 0.7, strengthTwo: null, ...changes });
function workflow(rows, { clip = true } = {}) {
  const nodes = [
    { id: 'source', type: 'Source', widgets_values: [] },
    { id: 'power', type: power, widgets_values: [{}, { type: 'PowerLoraLoaderHeaderWidget' }, ...rows, {}, ''],
      pos: [30, 45], inputs: [{ name: 'model', type: 'MODEL', link: 1 }, ...(clip ? [{ name: 'clip', type: 'CLIP', link: 2 }] : [])] },
    { id: 'render', type: 'Render', inputs: [{ name: 'model', type: 'MODEL', link: 3 }, ...(clip ? [{ name: 'clip', type: 'CLIP', link: 4 }] : [])] },
    { id: 'save', type: 'SaveImage', inputs: [{ name: 'images', type: 'IMAGE', link: 5 }], widgets_values: ['fabric-edit'] },
  ];
  const links = [[1, 'source', 0, 'power', 0, 'MODEL'], [3, 'power', 0, 'render', 0, 'MODEL'], [5, 'render', 0, 'save', 0, 'IMAGE']];
  if (clip) links.push([2, 'source', 1, 'power', 1, 'CLIP'], [4, 'power', 1, 'render', 1, 'CLIP']);
  return { nodes, links };
}

test('Power LoRA UI rows expand to a validated core chain with ordered model and clip strengths', () => {
  const source = workflow([row(), row({ lora: 'styles/watercolor.safetensors', strength: -0.2, strengthTwo: 0.4 })]);
  const before = structuredClone(source);
  // Conversion is independent of whether the rgthree extension is installed.
  const definitions = structuredClone(defs);
  delete definitions[power];
  const { graph, positions, notes } = convertComfyWorkflow(source, definitions);
  assert.deepEqual(graph.power.inputs, {
    model: ['source', 0], clip: ['source', 1], lora_name: 'styles/fabric.safetensors', strength_model: 0.7, strength_clip: 0.7,
  });
  const last = graph.render.inputs.model[0];
  assert.notEqual(last, 'power');
  assert.deepEqual(graph[last].inputs, {
    model: ['power', 0], clip: ['power', 1], lora_name: 'styles/watercolor.safetensors', strength_model: -0.2, strength_clip: 0.4,
  });
  assert.deepEqual(graph.render.inputs.clip, [last, 1]);
  assert.deepEqual(positions.power, { x: 30, y: 45 });
  assert.deepEqual(positions[last], { x: 290, y: 45 });
  assert.deepEqual(auditAgentGraph(graph, definitions).issues, []);
  assert.ok(notes.some(note => /2 项启用/.test(note)));
  assert.deepEqual(source, before, 'the uploaded source remains unchanged');
});

test('disabled and zero-strength Power LoRAs keep exact port passthrough without requiring the missing file', () => {
  const { graph, notes } = convertComfyWorkflow(workflow([
    row({ on: false, lora: 'unavailable.safetensors' }), row({ strength: 0, strengthTwo: 0 }),
  ]), defs);
  assert.equal(graph.power, undefined);
  assert.deepEqual(graph.render.inputs, { model: ['source', 0], clip: ['source', 1] });
  assert.ok(notes.some(note => /0 项启用，2 项关闭或零强度/.test(note)));
  assert.deepEqual(auditAgentGraph(graph, defs).issues, []);
});

test('model-only LoRA preserves model strength and does not invent a CLIP connection', () => {
  const { graph } = convertComfyWorkflow(workflow([row({ strengthTwo: 0.9 })], { clip: false }), defs);
  assert.equal(graph.power.class_type, 'LoraLoaderModelOnly');
  assert.deepEqual(graph.power.inputs, { model: ['source', 0], lora_name: 'styles/fabric.safetensors', strength_model: 0.7 });
  assert.deepEqual(auditAgentGraph(graph, defs).issues, []);
  const ignoredClip = convertComfyWorkflow(workflow([row({ strength: 0, strengthTwo: 0.9 })], { clip: false }), defs);
  assert.deepEqual(ignoredClip.graph.render.inputs.model, ['source', 0]);
});

test('LoRA filenames are matched by exact path across slash conventions and missing resources remain explicit', () => {
  const normalized = convertComfyWorkflow(workflow([row({ lora: 'styles\\fabric.safetensors' })]), defs);
  assert.equal(normalized.graph.power.inputs.lora_name, 'styles/fabric.safetensors');
  const missing = convertComfyWorkflow(workflow([row({ lora: 'absent.safetensors' })]), defs);
  assert.equal(missing.graph.power.inputs.lora_name, 'absent.safetensors');
  assert.ok(auditAgentGraph(missing.graph, defs).issues.some(issue => issue.includes('absent.safetensors')));
  const noCoreLoader = structuredClone(defs);
  delete noCoreLoader.LoraLoader;
  assert.throws(() => convertComfyWorkflow(workflow([row()]), noCoreLoader), /缺少标准 LoraLoader/);
});

test('Power LoRA rejects unknown object controls, damaged strengths, dynamic ports and missing connected outputs', () => {
  for (const value of [row({ strength: '0.5' }), row({ on: 1 }), row({ strengthTwo: Infinity }), row({ extension: true }), { on: true, strength: 1 }])
    assert.throws(() => convertComfyWorkflow(workflow([value]), defs), /LoRA/);
  const unknown = workflow([]);
  unknown.nodes[1].widgets_values.push({ type: 'FutureWidget' });
  assert.throws(() => convertComfyWorkflow(unknown, defs), /参数无效/);
  const input = workflow([]);
  input.nodes[1].inputs.push({ name: 'lora_1', type: '*', link: null });
  assert.throws(() => convertComfyWorkflow(input, defs), /动态 LoRA/);
  const noClip = workflow([], { clip: false });
  noClip.nodes[2].inputs[0].link = 3;
  noClip.links.find(link => link[0] === 3)[2] = 1;
  assert.throws(() => convertComfyWorkflow(noClip, defs), /CLIP 输出缺少/);
});

test('Power LoRA expansion rejects cycles and avoids generated ID collisions', () => {
  const cycle = workflow([row()]);
  cycle.links.find(link => link[0] === 1)[1] = 'power';
  assert.throws(() => convertComfyWorkflow(cycle, defs), /循环/);
  const source = workflow([row(), row()]);
  source.nodes.push({ id: 'moshu-lora-1', type: 'Source', widgets_values: [] });
  const { graph } = convertComfyWorkflow(source, defs);
  assert.equal(graph['moshu-lora-1'].class_type, 'Source');
  assert.equal(graph['moshu-lora-2'].class_type, 'LoraLoader');
});
