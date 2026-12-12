import test from 'node:test';
import assert from 'node:assert/strict';
import { mascotState, mascotAction, renderMascot } from '../public/mascot.js';

test('小枢区分真实任务状态、待核对、待命与输入', () => {
  assert.equal(mascotState(), 'idle');
  assert.equal(mascotState({ typing: true }), 'typing');
  for (const [task, state] of [
    [{ state: 'queued' }, 'waiting'],
    [{ state: 'running', step: 'planning' }, 'waiting'],
    [{ state: 'running', step: 'code' }, 'working'],
    [{ state: 'running', step: 'image' }, 'working'],
    [{ state: 'running', step: 'comfy' }, 'working'],
    [{ state: 'uncertain' }, 'review'],
    [{ state: 'done' }, 'success'],
    [{ state: 'failed' }, 'failure'],
  ])
    assert.equal(mascotState({ task }), state);
  assert.equal(
    mascotState({ task: { state: 'running', step: 'comfy' }, typing: true }),
    'working',
  );
  assert.equal(
    mascotState({ task: { state: 'done' }, typing: true }),
    'typing',
  );
  assert.equal(
    mascotState({ state: 'review', task: { state: 'done' } }),
    'review',
  );
  assert.match(renderMascot(128, 'home'), /class="home" size="128"/);
});

test('编码动作来自实际公开步骤，等待场景不会假装编写或测试', () => {
  assert.equal(mascotAction({ scene:'coding', task:{ message:'读取文件 /private/name.js' } }), 'read');
  assert.equal(mascotAction({ scene:'coding', task:{ message:'写入文件 index.js' } }), 'write');
  assert.equal(mascotAction({ scene:'coding', task:{ message:'运行 JavaScript 断言 项目校验' } }), 'test');
  assert.equal(mascotAction({ scene:'coding', task:{ message:'正在保存项目文件' } }), 'save');
  assert.equal(mascotAction({ scene:'queued' }), 'rest');
  assert.equal(mascotAction({ scene:'thinking' }), 'read');
  assert.equal(mascotAction({ scene:'wiring' }), 'connect');
});
