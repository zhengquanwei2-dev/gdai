import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { imageRecipe } from '../public/image-inspect.js';

test('recreating a chat-generated workflow image restores its frozen graph and references, with project isolation', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'moshu-workflow-recipe-'));
  process.env.MOSHU_DATA = dir;
  const store = await import('../server/store.mjs');
  const { handleTaskApi } = await import('../server/task-api.mjs');
  t.after(async () => { store.db.close(); await rm(dir, { recursive: true, force: true }); });
  const project = store.newProject('Workflow recreation'), other = store.newProject('Other project');
  const graph = { load: { class_type: 'LoadImage', inputs: { image: 'original.png' } }, save: { class_type: 'SaveImage', inputs: { images: ['load', 0], filename_prefix: 'frozen' } } };
  const bindings = { load: store.id() };
  function task(mode, checkpoint = {}, options) {
    const id = store.id(), at = store.now();
    store.db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(id, project.id, id, 'done', 'done', '完成', JSON.stringify({ mode, content: '制作图片', options }), JSON.stringify(checkpoint), at, at);
    return store.single('tasks', id);
  }
  async function recipe(row, projectId = project.id) {
    let output;
    assert.equal(await handleTaskApi({}, {}, { path: '/api/projects/' + projectId + '/tasks/' + row.id + '/workflow-recipe', method: 'GET', json: (_res, value) => { output = value; } }), true);
    return output;
  }
  const automatic = task('auto', { plan: { steps: ['comfy'], prompt: '制作图片' }, assetIds: ['output'], chatWorkflow: { id: 'deleted-library-item', name: '保存时的工作流', revision: 2, graph, bindings } });
  const shown = store.publicTask(automatic);
  const output = { id: 'output', metadata: { engine: 'comfy', source: { taskId: automatic.id } } };
  assert.equal(imageRecipe({ tasks: [shown] }, output).workflowTaskId, automatic.id, 'the image workspace offers recreation for this output');
  assert.deepEqual(await recipe(automatic), { workflow: graph, referenceNodes: bindings, workflowName: '保存时的工作流' });
  assert.deepEqual(await recipe(task('comfy', {}, { workflow: graph, referenceNodes: bindings, workflowName: '手动工作流' })), { workflow: graph, referenceNodes: bindings, workflowName: '手动工作流' });
  await assert.rejects(recipe(automatic, other.id), error => error.status === 404);
  await assert.rejects(recipe(task('image')), error => error.status === 404);
  await assert.rejects(recipe(task('auto', { plan: { steps: ['comfy'] } })), error => error.status === 404);
});
