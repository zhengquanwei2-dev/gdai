import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { graph } from '../engine.mjs';
import { inpaintWorkflow, validateInpaint } from '../inpaint.mjs';
import {
  addGraphNode,
  canConnect,
  removeGraphNode,
  disconnect,
  basicFields,
} from '../../../public/workflow-graph.js';

test('typed workflow edges reject invalid ports and cycles and restore literal input defaults', () => {
  const catalog = {
    LoadImage: {
      output: ['IMAGE'],
      input: { required: { image: [['demo.png']] } },
    },
    ImageScale: {
      output: ['IMAGE'],
      input: {
        required: { image: ['IMAGE'], width: ['INT', { default: 512 }] },
      },
    },
    SaveImage: { output: [], input: { required: { images: ['IMAGE'] } } },
  };
  const g = {};
  const original = addGraphNode(g, 'LoadImage', catalog.LoadImage),
    resize = addGraphNode(g, 'ImageScale', catalog.ImageScale),
    second = addGraphNode(g, 'ImageScale', catalog.ImageScale),
    output = addGraphNode(g, 'SaveImage', catalog.SaveImage);
  assert.equal(g[resize].inputs.width, 512);
  assert.equal(canConnect(g, catalog, original, 0, resize, 'image'), true);
  assert.equal(canConnect(g, catalog, original, 0, resize, 'width'), false);
  g[resize].inputs.image = [original, 0];
  g[second].inputs.image = [resize, 0];
  g[output].inputs.images = [second, 0];
  assert.equal(canConnect(g, catalog, second, 0, resize, 'image'), false);
  removeGraphNode(g, catalog, second);
  assert.equal(g[output].inputs.images, undefined);
  disconnect(g, catalog, resize, 'width');
  assert.equal(g[resize].inputs.width, 512);
  assert.ok(basicFields(g).some((x) => x.key === 'width'));
});

test('masked editing keeps original outside the selection and validates same-size nonempty PNG references', () => {
  const wf = inpaintWorkflow(
    graph(
      {
        steps: 4,
        width: 48,
        height: 48,
        seed: 10,
        prompt: 'Blue',
        denoise: 0.8,
      },
      'known',
      'reference.png',
    ),
  ).json;
  assert.equal(wf['5'].inputs.latent_image[0], '13');
  assert.equal(wf['14'].class_type, 'ImageCompositeMasked');
  assert.deepEqual(wf['14'].inputs.destination, ['8', 0]);
  const fixture = (width, value) => {
    const img = new PNG({ width, height: 32 });
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = value;
      img.data[i + 3] = 255;
    }
    return PNG.sync.write(img);
  };
  const src = { id: 'src', buffer: fixture(32, 128) },
    mask = { id: 'mask', buffer: fixture(32, 255) },
    refs = { 8: 'src', 12: 'mask' };
  assert.doesNotThrow(() => validateInpaint(wf, refs, [src, mask]));
  assert.throws(
    () =>
      validateInpaint(wf, refs, [src, { ...mask, buffer: fixture(31, 128) }]),
    /尺寸/,
  );
  assert.throws(
    () => validateInpaint(wf, refs, [src, { ...mask, buffer: fixture(32, 0) }]),
    /选区为空/,
  );
  assert.throws(() => validateInpaint(wf, {}, []), /选择原图/);
});
