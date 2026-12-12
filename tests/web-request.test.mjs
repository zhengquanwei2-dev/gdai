import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { transform } from 'esbuild';

test('a handled GET failure clears the pending request and allows retry', async t => {
  const path = new URL('../web/src/core/api.ts', import.meta.url);
  const { code } = await transform(await readFile(path, 'utf8'), { loader: 'ts', format: 'esm' });
  const directory = await mkdtemp(join(tmpdir(), 'gdai-client-request-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const entry = join(directory, 'api.mjs');
  await writeFile(entry, code);
  const { request } = await import(pathToFileURL(entry));
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    attempts += 1;
    if (attempts === 1) throw new TypeError('fixture network outage');
    return Response.json({ ok: true });
  });

  await assert.rejects(request('/api/resources'), { code: 'NETWORK_ERROR' });
  await nextTurn();
  assert.deepEqual(await request('/api/resources'), { ok: true });
  assert.equal(attempts, 2);
});
