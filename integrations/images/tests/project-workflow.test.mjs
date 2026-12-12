import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { runImage } from '../engine.mjs';

test('custom project workflow binds its own reference and preserves each image from a nonstandard output node', async (t) => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAIVWuvkAAAAASUVORK5CYII=',
    'base64',
  );
  let sent,
    upload,
    count = 0;
  const gpu = http.createServer(async (req, res) => {
    if (req.url === '/upload/image') {
      upload = await new Response(req).text();
      return res.end(JSON.stringify({ name: 'input.png', subfolder: 'local' }));
    }
    if (req.url === '/prompt') {
      sent = JSON.parse(await new Response(req).text());
      count++;
      return res.end('{"prompt_id":"job1"}');
    }
    if (req.url === '/history/job1')
      return res.end(
        JSON.stringify({
          job1: {
            status: { completed: true },
            outputs: {
              101: {
                images: [{ filename: 'first.png' }, { filename: 'last.png' }],
              },
            },
          },
        }),
      );
    if (req.url.startsWith('/view?')) return res.end(png);
    res.writeHead(404);
    res.end();
  });
  gpu.listen(0, '127.0.0.1');
  await once(gpu, 'listening');
  t.after(() => {
    gpu.closeAllConnections();
    gpu.close();
  });
  const wf = {
    33: { class_type: 'LoadImage', inputs: { image: 'original' } },
    101: { class_type: 'SaveImage', inputs: { images: ['33', 0] } },
  };
  let receipt;
  const opts = {
    comfyUrl: 'http://127.0.0.1:' + gpu.address().port,
    proxyUrl: '',
    onQueued: (r) => {
      receipt = r;
    },
  };
  const args = {
    engine: 'comfy',
    workflow: wf,
    prompt: 'Test',
    references: [{ id: 'p1', buffer: png, mime: 'image/png' }],
    referenceNodes: { 33: 'p1' },
  };
  const result = await runImage(args, opts);
  assert.ok(upload.includes('image/png'));
  assert.equal(sent.prompt['33'].inputs.image, 'local/input.png');
  assert.equal(wf['33'].inputs.image, 'original');
  assert.equal(result.additionalImages.length, 1);
  assert.deepEqual(result.additionalImages[0].buffer, png);
  const restored = await runImage(args, { ...opts, receipt });
  assert.equal(count, 1);
  assert.equal(restored.additionalImages.length, 1);
});
