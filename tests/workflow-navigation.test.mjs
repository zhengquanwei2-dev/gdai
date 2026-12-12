import test from 'node:test';
import assert from 'node:assert/strict';
import { findWorkflowNodes, arrangeWorkflowNodes } from '../public/workflow-graph.js';
import { unpackWorkflow } from '../public/workflow-package.js';

test('workflow search locates node ID, Chinese title and class without altering the graph', () => {
  const graph = { '17': { class_type: 'LoadImage', _meta: { title: '商品参考图' }, inputs: {} }, '117': { class_type: 'SaveImage', inputs: {} }, two: { class_type: 'KSampler', inputs: {} } };
  const before = structuredClone(graph);
  assert.deepEqual(findWorkflowNodes(graph, '#17'), ['17', '117']);
  assert.deepEqual(findWorkflowNodes(graph, '参考'), ['17']);
  assert.deepEqual(findWorkflowNodes(graph, 'ksampler'), ['two']);
  assert.deepEqual(findWorkflowNodes(graph, 'nothing'), []);
  assert.deepEqual(graph, before);
});

test('group movement preserves spacing at canvas boundary and alignment leaves unselected nodes unchanged', () => {
  const positions = { a: { x: 30, y: 50 }, b: { x: 130, y: 150 }, c: { x: 500, y: 70 } };
  const moved = arrangeWorkflowNodes(positions, ['a', 'b'], 'move', { x: -64, y: 16 });
  assert.deepEqual(moved, { a: { x: 24, y: 66 }, b: { x: 124, y: 166 }, c: positions.c });
  assert.deepEqual(arrangeWorkflowNodes(positions, ['a', 'b'], 'left').b, { x: 30, y: 150 });
  assert.deepEqual(arrangeWorkflowNodes(positions, ['a', 'b'], 'top').b, { x: 130, y: 50 });
  assert.deepEqual(positions.a, { x: 30, y: 50 });
});

test('reference packages reject remote media URLs and incomplete responses before upload', async () => {
  const packet = { format: 'moshu-workflow', version: 2, prompt: { a: { class_type: 'LoadImage', inputs: { image: 'ref.png' } } }, refs: { a: 'ref' }, files: [{ key: 'ref', name: 'ref.png', mime: 'image/png', size: 4, url: 'https://example.com/private.png' }] };
  const options = { project: { id: 'destination', assets: [] }, upload: () => { throw Error('must not upload'); } };
  await assert.rejects(unpackWorkflow(packet, options), /素材引用无效/);
  packet.files[0].url = '/api/workflows/example/media/ref';
  await assert.rejects(unpackWorkflow(packet, { ...options, readMedia: async () => new Response('abc') }), /不完整/);
  await assert.rejects(unpackWorkflow(packet, { ...options, readMedia: async () => new Response('', { status: 404 }) }), /无法读取/);
});
