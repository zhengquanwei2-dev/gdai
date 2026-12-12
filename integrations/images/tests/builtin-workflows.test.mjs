import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { handleImageWorkbench } from '../index.mjs';

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

test('built-in workflows remain visible while disconnected or without supported template resources', async (t) => {
  let info = { CustomImageNode: {} }, unavailable = true, promptRequests = 0;
  const remote = createServer((req, res) => {
    if (req.url === '/prompt') promptRequests++;
    if (unavailable) { res.writeHead(503); return res.end('not available'); }
    if (req.url === '/object_info') return res.end(JSON.stringify(info));
    res.writeHead(404); res.end('{}');
  });
  const remoteUrl = await listen(remote);
  let comfyUrl = '';
  const local = createServer(async (req, res) => {
    if (!await handleImageWorkbench(req, res, { comfyUrl, proxyUrl: '' })) res.end();
  });
  const origin = await listen(local);
  t.after(() => { remote.closeAllConnections(); local.closeAllConnections(); remote.close(); local.close(); });
  const bootstrap = async () => {
    const response = await fetch(origin + '/studio/comfy/bootstrap?refresh=1');
    assert.equal(response.status, 200);
    return response.json();
  };
  function assertTemplates(cap, online, checkpoint = '') {
    assert.equal(cap.online, online);
    assert.equal(cap.workflows.length, 3);
    assert.deepEqual(cap.workflows.map((item) => item.id), ['moshu-t2i', 'moshu-i2i', 'moshu-inpaint']);
    for (const item of cap.workflows) {
      assert.equal(item.json['1'].inputs.ckpt_name, checkpoint);
      assert.equal(item.requiresCheckpoint, !checkpoint);
      if (!checkpoint) assert.match(item.setupMessage, /选择已安装/);
    }
  }
  assertTemplates(await bootstrap(), false);
  comfyUrl = remoteUrl;
  assertTemplates(await bootstrap(), false);
  unavailable = false;
  const customOnly = await bootstrap();
  assertTemplates(customOnly, true);
  assert.equal(customOnly.checkpoint, null);
  assert.deepEqual(customOnly.nodeTypes, ['CustomImageNode']);
  assert.match(customOnly.templateError, /模型/);

  info = Object.fromEntries(['CLIPTextEncode', 'EmptyLatentImage', 'LoadImage', 'ImageScale', 'VAEEncode', 'VAEDecode', 'SaveImage'].map((key) => [key, {}]));
  info.CheckpointLoaderSimple = { input: { required: { ckpt_name: [['fixture-sdxl.safetensors']] } } };
  info.KSampler = { input: { required: { sampler_name: [['euler']], scheduler: [['normal']] } } };
  assertTemplates(await bootstrap(), true, 'fixture-sdxl.safetensors');
  info.CheckpointLoaderSimple.input.required.ckpt_name[0] = [];
  assertTemplates(await bootstrap(), true);
  assert.equal(promptRequests, 0, 'Displaying unavailable templates must never submit a GPU job');
});
