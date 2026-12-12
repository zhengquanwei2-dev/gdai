import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAgentGraph } from '../public/workflow-audit.js';
import { workflowValidationIssues } from '../public/workflow-validation.js';

test('audit resource errors identify their nodes without inventing compatible models', () => {
  const graph = {
    78: { class_type: 'LoadImage', inputs: { image: 'missing.png' } },
    118: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: '' } },
    102: { class_type: 'SaveImage', inputs: { images: ['78', 0] } },
  };
  const definitions = {
    LoadImage: { input: { required: { image: [['remote.png']] } }, output: ['IMAGE'] },
    CheckpointLoaderSimple: { input: { required: { ckpt_name: [['unknown-architecture.safetensors']] } }, output: ['MODEL'] },
    SaveImage: { input: { required: { images: ['IMAGE'] } }, output: [] },
  };
  const { issues } = auditAgentGraph(graph, definitions, [], {}, { allowRemoteImages: true });
  const result = workflowValidationIssues(graph, definitions, issues);
  assert.deepEqual(result.map(i => i.nodeId), ['78', '118']);
  assert.deepEqual(result.map(i => i.reason), issues);
  assert.match(result[0].solution, /上传参考图/);
  assert.match(result[1].solution, /架构.*兼容/);
  assert.ok(!result[1].solution.includes('unknown-architecture.safetensors'));
  assert.equal(graph['118'].inputs.ckpt_name, '');
});

test('missing inputs, bad links and numeric ranges use live definitions for actionable guidance', () => {
  const graph = {
    1: { class_type: 'Source', inputs: {} },
    2: { class_type: 'Broken', inputs: { samples: ['1', 2], model: ['99', 0], steps: 0, extra: true } },
    3: { class_type: 'Unavailable', inputs: {} },
    4: { class_type: 'SaveImage', inputs: { images: ['1', 0] } },
  };
  const definitions = {
    Source: { output: ['IMAGE'] },
    Broken: { input: { required: { samples: ['LATENT'], model: ['MODEL'], steps: ['INT', { min: 1, max: 50 }], prompt: ['STRING'] } }, output: [] },
    SaveImage: { input: { required: { images: ['IMAGE'] } }, output: [] },
  };
  const result = workflowValidationIssues(graph, definitions, auditAgentGraph(graph, definitions).issues);
  assert.ok(result.filter(i => i.reason.startsWith('#2 ')).every(i => i.nodeId === '2'));
  assert.match(result.find(i => i.reason.includes('缺少输入 prompt')).solution, /填写文本/);
  assert.match(result.find(i => i.reason.includes('输出序号')).solution, /LATENT/);
  assert.match(result.find(i => i.reason.includes('节点不存在')).solution, /仍在画布/);
  assert.match(result.find(i => i.reason.includes('数值或范围')).solution, /整数，范围为 1 至 50/);
  assert.match(result.find(i => i.reason.includes('没有参数')).solution, /节点版本/);
  assert.match(result.find(i => i.nodeId === '3').solution, /Unavailable/);
});

test('unmapped and global errors remain global, while exact IDs and duplicate errors stay stable', () => {
  const graph = Object.fromEntries(['1', '12', 'a.b:2'].map(id => [id, { class_type: 'Custom', inputs: {} }]));
  const issues = ['#12 value 的值类型不正确', '#a.b:2 value 当前不可用：x', '节点 1（Custom）：运行失败',
    '#999 value 当前不可用：#12', '需要模型：file#12.safetensors', '节点之间有循环连线',
    '<img src=x onerror=alert(1)>', '#12 value 的值类型不正确', '', null];
  const result = workflowValidationIssues(graph, {}, issues);
  assert.deepEqual(result.map(i => i.nodeId), ['12', 'a.b:2', '1', null, null, null, null]);
  assert.equal(result[6].reason, issues[6]);
  assert.match(result[5].solution, /断开循环/);
  assert.deepEqual(workflowValidationIssues(graph, {}, undefined), []);
});

test('Image Saver and output/connection findings give specific fixes without adding extra failures', () => {
  const graph = { 102: { class_type: 'Image Saver Simple', inputs: { show_preview: false } } };
  const messages = [
    '#102 请在 Image Saver Simple 节点打开“显示预览（show_preview）”，否则工作台无法接收生成的图片。',
    '工作台目前只接收图片成品，请添加 SaveImage、PreviewImage 或 Image Saver Simple 图片输出节点。',
    '尚未取得当前 ComfyUI 资源清单，连接后请重新核对。',
  ];
  const result = workflowValidationIssues(graph, {}, messages);
  assert.equal(result.length, 3);
  assert.match(result[0].solution, /开启.*show_preview/);
  assert.equal(result[1].nodeId, null);
  assert.match(result[1].solution, /最终图片连接/);
  assert.match(result[2].solution, /检测连接/);
  assert.deepEqual(workflowValidationIssues(graph, {}, []), []);
});
