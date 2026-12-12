import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAgentGraph, agentNode } from '../public/workflow-audit.js';
const graph = {
  1: { class_type: 'Loader', inputs: { model: 'needed.safetensors' } },
  2: { class_type: 'SaveImage', inputs: { images: ['1', 0] } },
};
const defs = {
  Loader: {
    input: { required: { model: [['basic.safetensors']] } },
    output: ['IMAGE'],
  },
  SaveImage: { input: { required: { images: ['IMAGE'] } }, output: [] },
};
test('助手按实时目录核对缺少的节点、模型和替代建议，资源补齐后解锁', () => {
  const needs = [
    {
      kind: 'model',
      name: 'needed.safetensors',
      loader: 'Loader',
      input: 'model',
      alternative: '先换普通模型',
    },
    { kind: 'suggestion', name: '分块放大' },
  ];
  const first = auditAgentGraph(graph, { SaveImage: defs.SaveImage }, needs);
  assert.ok(first.issues.some((s) => s.includes('没有 Loader')));
  assert.ok(first.issues.some((s) => s.includes('先换普通模型')));
  assert.ok(
    auditAgentGraph(graph, defs, needs).issues.some((s) =>
      s.includes('当前不可用'),
    ),
  );
  const edited = structuredClone(graph);
  edited['1'].inputs.model = 'basic.safetensors';
  const scoped = [{ ...needs[0], nodeIds: ['1'] }];
  assert.deepEqual(auditAgentGraph(edited, defs, scoped).issues, []);
  assert.ok(auditAgentGraph(edited, defs, needs).issues.length);
  const updated = structuredClone(defs);
  updated.Loader.input.required.model[0].push('needed.safetensors');
  assert.deepEqual(auditAgentGraph(graph, updated, needs), {
    issues: [],
    notes: ['分块放大'],
  });
});
test('助手拒绝不匹配端口、悬空连接、循环和不安全标识，图像绑定按当前项目核对', () => {
  const nodes = {
    1: { class_type: 'LoadImage', inputs: { image: 'reference.png' } },
    2: { class_type: 'SaveImage', inputs: { images: ['1', 1] } },
  };
  const info = {
    ...defs,
    LoadImage: {
      input: { required: { image: [['reference.png']] } },
      output: ['IMAGE', 'MASK'],
    },
  };
  assert.ok(
    auditAgentGraph(nodes, info).issues.some((x) => x.includes('绑定')),
  );
  assert.ok(
    auditAgentGraph(nodes, info, [], { 1: 'own' }).issues.some((x) =>
      x.includes('类型'),
    ),
  );
  nodes['2'].inputs.images = ['3', 0];
  assert.ok(
    auditAgentGraph(nodes, info).issues.some((x) => x.includes('不存在')),
  );
  nodes['2'].inputs.images = ['2', 0];
  assert.ok(
    auditAgentGraph(nodes, info).issues.some((x) => x.includes('循环')),
  );
  assert.throws(() =>
    agentNode({ id: '__proto__', class_type: 'X', inputs: {} }),
  );
});
