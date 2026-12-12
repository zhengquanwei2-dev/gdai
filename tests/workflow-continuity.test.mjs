import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { withImageSettings, catalog } from '../integrations/images/engine.mjs';
import { unpackWorkflow } from '../public/workflow-package.js';

const ref = '739c2fce-bc9d-437e-b454-f517b41108e1';
const graph = {
  a: { class_type: 'LoadImage', inputs: { image: 'reference.png' } },
  b: { class_type: 'SaveImage', inputs: { images: ['a', 0] } },
};
const asset = {
  key: ref,
  assetId: ref,
  name: '海岸.png',
  data: 'data:image/png;base64,aGVsbG8=',
};
const packet = {
  format: 'moshu-workflow',
  version: 1,
  projectId: 'A',
  prompt: graph,
  refs: { a: ref },
  positions: { a: { x: 10, y: 100 } },
  files: [asset],
};
test('portable project workflows restore same-project bindings and remap embedded pictures across projects', async () => {
  let uploads = 0;
  const upload = async (file) => {
    uploads++;
    assert.deepEqual(
      [file.name, file.type, await file.text()],
      ['海岸.png', 'image/png', 'hello'],
    );
    return { id: 'new-project-asset' };
  };
  const existing = await unpackWorkflow(packet, {
    project: { id: 'A', assets: [{ id: ref }] },
    upload,
  });
  assert.deepEqual(existing.bindings, { a: ref });
  assert.equal(uploads, 0);
  const fresh = await unpackWorkflow(packet, {
    project: { id: 'B', assets: [] },
    upload,
  });
  assert.deepEqual(fresh.bindings, { a: 'new-project-asset' });
  assert.equal(uploads, 1);
  assert.deepEqual(fresh.graph, graph);
  assert.deepEqual(fresh.positions, packet.positions);
  const plain = await unpackWorkflow(graph, {
    project: { id: 'A', assets: [] },
    upload,
  });
  assert.deepEqual(plain.graph, graph);
  assert.deepEqual(plain.bindings, {});
  await assert.rejects(
    unpackWorkflow(
      { ...packet, files: [] },
      { project: { id: 'A', assets: [] }, upload },
    ),
  );
});
test('saved archive of an old canvas restores its labels, position, connections and attached media', async () => {
  const board = {
    id: 'legacy-original',
    title: '旧稿',
    nodes: [
      {
        id: 'n',
        type: 'image',
        position: { x: 28, y: 13 },
        metadata: { archiveKey: ref },
      },
    ],
    connections: [],
  };
  const restored = await unpackWorkflow(
    {
      format: 'moshu-workflow',
      version: 1,
      projectId: 'A',
      board,
      files: [asset],
    },
    {
      project: { id: 'B', assets: [] },
      upload: async () => ({ id: 'copied' }),
    },
  );
  assert.notEqual(restored.board.id, board.id);
  assert.equal(restored.board.nodes[0].metadata.moshuAssetId, 'copied');
  assert.deepEqual(restored.board.nodes[0].position, board.nodes[0].position);
  assert.equal(board.nodes[0].metadata.archiveKey, ref);
});
test('Comfy connection stays online on a server with only nodes for a custom workflow', async (t) => {
  const srv = http.createServer((req, res) =>
    res.end(JSON.stringify({ LoadImage: {}, SaveImage: {} })),
  );
  srv.listen(0, '127.0.0.1');
  await once(srv, 'listening');
  t.after(() => {
    srv.closeAllConnections();
    srv.close();
  });
  const cap = await withImageSettings(
    { comfyUrl: 'http://127.0.0.1:' + srv.address().port, proxyUrl: '' },
    () => catalog(undefined, { refresh: true }),
  );
  assert.equal(cap.checkpoint, null);
  assert.deepEqual(cap.nodeTypes, ['LoadImage', 'SaveImage']);
  assert.match(cap.templateError, /模板/);
});
