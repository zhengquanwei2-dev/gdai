import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRender } from '../server/render-health.mjs';

test('render readiness requires a usable template and expires failed checks', async () => {
  let calls = 0;
  const broken = async () => {
    calls++;
    throw Error('HTTP 403: private address');
  };
  assert.equal((await checkRender({}, broken)).state, 'unconfigured');
  const key = { baseUrl: 'https://demo.invalid' };
  const [a, b] = await Promise.all([checkRender(key, broken), checkRender(key, broken)]);
  assert.equal(calls, 1);
  assert.deepEqual(a, b);
  assert.equal(a.state, 'unavailable');
  assert.ok(!JSON.stringify(a).includes('private address'));
  assert.equal(
    (await checkRender({ baseUrl: 'test2' }, async () => ({ templateError: 'missing' }))).state,
    'incomplete',
  );
  assert.equal(
    (await checkRender({ baseUrl: 'test3' }, async () => ({ checkpoint: 'usable', nodeTypes: ['KSampler'] })))
      .state,
    'ready',
  );
});
