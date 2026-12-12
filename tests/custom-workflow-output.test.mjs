import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { auditAgentGraph, isImageOutput } from '../public/workflow-audit.js';
import { promptSlot } from '../public/workflow-data.js';
import { runImage } from '../integrations/images/engine.mjs';

const node = (class_type, inputs, title) => ({ class_type, inputs, ...(title ? { _meta: { title } } : {}) });
const definitions = {
  ImageSource: { input: { required: {} }, output: ['IMAGE'] },
  'Image Saver Simple': {
    input: { required: { images: ['IMAGE'], filename: ['STRING'] }, optional: { show_preview: ['BOOLEAN'] } },
    output: ['STRING', 'STRING'], output_node: true,
  },
};
const graph = {
  source: node('ImageSource', {}),
  save: node('Image Saver Simple', { images: ['source', 0], filename: 'outfit', show_preview: true }),
};

test('Image Saver Simple is an image output and disabled preview has an actionable validation error', () => {
  assert.equal(isImageOutput(graph.save), true);
  assert.equal(isImageOutput(node('Image Saver Metadata', {})), false);
  assert.equal(isImageOutput(node('SaveAudio', {})), false);
  assert.deepEqual(auditAgentGraph(graph, definitions).issues, []);
  const noPreview = structuredClone(graph);
  noPreview.save.inputs.show_preview = false;
  const issues = auditAgentGraph(noPreview, definitions).issues;
  assert.equal(issues.length, 1);
  assert.match(issues[0], /#save.*显示预览.*show_preview/);
  assert.equal(noPreview.save.inputs.show_preview, false, 'Validation never changes user settings');
});

test('Qwen main prompt follows positive conditioning rather than the first text encoder', () => {
  const workflow = {
    77: node('TextEncodeQwenImageEdit', { prompt: 'Blurry, low quality' }),
    119: node('TextEncodeQwenImageEditPlus', { prompt: 'A light blue shirt and dark trousers' }),
    121: node('ClownsharKSampler_Beta', { positive: ['119', 0], negative: ['77', 0] }),
  };
  assert.deepEqual(promptSlot(workflow), { id: '119', key: 'prompt' });
  const edited = structuredClone(workflow);
  const slot = promptSlot(edited);
  edited[slot.id].inputs[slot.key] = 'A fully clothed linen outfit';
  assert.equal(edited['77'].inputs.prompt, workflow['77'].inputs.prompt);
  edited.combine = node('ConditioningCombine', { conditioning_1: ['119', 0] });
  edited['121'].inputs.positive = ['combine', 0];
  assert.deepEqual(promptSlot(edited), { id: '119', key: 'prompt' });
  delete edited['121'].inputs.positive;
  edited['119']._meta = { title: '正向提示词' };
  assert.deepEqual(promptSlot(edited), { id: '119', key: 'prompt' });
  delete edited['119'];
  delete edited.combine;
  assert.equal(promptSlot(edited), null, 'A graph containing only negative conditioning has no main prompt');
  assert.deepEqual(promptSlot({ custom: node('PrimitiveString', { value: 'A landscape' }, 'prompt') }), { id: 'custom', key: 'value' });
});

test('custom image saver outputs are collected without changing the workflow and hidden previews stop before submission', async t => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=', 'base64');
  let submissions = 0, submitted, receipt;
  const fetched = [];
  const gpu = createServer(async (req, res) => {
    if (req.url === '/prompt') {
      submissions++;
      submitted = await new Response(req, { duplex: 'half' }).json();
      return res.end(JSON.stringify({ prompt_id: 'custom-saver' }));
    }
    if (req.url === '/history/custom-saver') return res.end(JSON.stringify({
      'custom-saver': { status: { completed: true }, outputs: {
        save: { images: [
          { filename: 'first.png', subfolder: 'outfits', type: 'output' },
          { filename: 'second.png', subfolder: 'outfits', type: 'output' },
        ] },
      } },
    }));
    if (req.url.startsWith('/view?')) {
      fetched.push(new URL(req.url, 'http://local').searchParams.get('filename'));
      return res.end(png);
    }
    res.writeHead(404); res.end();
  });
  gpu.listen(0, '127.0.0.1');
  await once(gpu, 'listening');
  t.after(() => { gpu.closeAllConnections(); gpu.close(); });
  const options = { comfyUrl: 'http://127.0.0.1:' + gpu.address().port, proxyUrl: '', onQueued: r => { receipt = r; } };
  const result = await runImage({ engine: 'comfy', workflow: graph, prompt: 'A fully clothed outfit' }, options);
  assert.deepEqual(receipt.outputNodes, ['save']);
  assert.deepEqual(submitted.prompt, graph);
  assert.deepEqual(fetched, ['first.png', 'second.png']);
  assert.deepEqual(result.buffer, png);
  assert.equal(result.additionalImages.length, 1);
  assert.deepEqual(result.additionalImages[0].buffer, png);
  const disabled = structuredClone(graph);
  disabled.save.inputs.show_preview = false;
  await assert.rejects(runImage({ engine: 'comfy', workflow: disabled, prompt: 'A clothed outfit' }, options), /显示预览.*show_preview/);
  assert.equal(submissions, 1, 'A known uncollectable output must not consume a GPU job');
  assert.equal(disabled.save.inputs.show_preview, false);
});
