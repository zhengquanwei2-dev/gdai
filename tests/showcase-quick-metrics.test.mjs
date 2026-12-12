import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('quick conversion uses the first trial, ordered events and complete observation windows', async (t) => {
  const data = mkdtempSync(join(tmpdir(), 'gdai-quick-metrics-'));
  process.env.MOSHU_DATA = data;
  const { db } = await import('../server/store.mjs');
  t.after(() => {
    db.close();
    rmSync(data, { recursive: true, force: true, maxRetries: 4 });
  });
  await import('../server/auth.mjs');
  await import('../server/domains/showcase.mjs');
  await import('../server/domains/production.mjs');
  (await import('../server/db/migrations.mjs')).runMigrations();
  const { showcaseOverview } = await import('../server/domains/showcase-metrics.mjs');
  const current = Date.parse('2026-12-12T00:10:00+08:00');
  t.mock.method(Date, 'now', () => current);
  const minute = 60000;
  const start = current - 15 * minute;
  const insert = db.prepare(`INSERT INTO showcase_events
    (id,day,createdAt,visitor,sessionId,event,device,source,campaign)
    VALUES (?,date(?, '+8 hours'),?,?,?,?,'phone','direct','')`);
  function log(visitor, event, offset, session = 'first') {
    const at = new Date(start + offset).toISOString();
    insert.run(randomUUID(), at, at, visitor, session, 'quick_' + event);
  }
  const quick = () => showcaseOverview().quick;
  assert.deepEqual(quick().preview, { samples: 0, converted: 0, rate: null });

  // A trial across Beijing midnight, inserted out of order, at both exact cutoffs.
  log('a', 'download', 15 * minute);
  log('a', 'result', 5 * minute);
  log('a', 'start', 0);
  log('a', 'result', 6 * minute);
  assert.deepEqual(quick().download, { samples: 1, converted: 1, rate: null });

  for (const visitor of 'bcdefghij') log(visitor, 'start', 0);
  log('b', 'result', 5 * minute + 1);
  log('b', 'download', 7 * minute);
  log('b', 'download', 8 * minute);
  log('c', 'download', 1);
  log('c', 'result', 2);
  log('d', 'start', 1);
  log('d', 'result', 2);
  log('d', 'download', 3);
  log('e', 'start', 1, 'other');
  log('e', 'result', 2, 'other');
  log('e', 'download', 3, 'other');
  log('f', 'result', 1);
  log('f', 'start', 2);
  log('f', 'download', 3);
  log('g', 'result', 0);
  log('g', 'download', 1);
  log('h', 'result', -1);
  log('i', 'download', 1);
  log('j', 'result', 1);
  log('j', 'download', 1);
  log('missing', 'start', 0, '');
  log('old', 'start', -7 * 86400000);
  log('recent', 'start', 10 * minute + 1);
  log('recent', 'result', 11 * minute);
  log('recent', 'download', 12 * minute);
  assert.deepEqual(quick(), {
    minimumSamples: 10,
    preview: { samples: 10, converted: 4, rate: 0.4 },
    download: { samples: 10, converted: 2, rate: 0.2 },
  });
  log('pending', 'start', 10 * minute);
  assert.equal(quick().preview.samples, 11);
  assert.equal(quick().download.samples, 10);
});
