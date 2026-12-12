import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('image workbench state survives an execution ownership handoff', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'gdai-realm-release-'));
  process.env.MOSHU_DATA = directory;
  const { db } = await import('../../../server/store.mjs');
  const runtime = await import('../../../server/runtime-state.mjs');
  const realm = await import('../realm.mjs');
  t.after(async () => {
    runtime.setRuntimeDetached(false);
    db.close();
    await rm(directory, { recursive: true, force: true, maxRetries: 5 });
  });

  async function seed(title, tasks = []) {
    const root = join(directory, 'image-workbenches', 'fixture');
    await mkdir(root, { recursive: true });
    const conversation = { id: 'conversation', title, tasks, messages: [], updatedAt: '2026-12-11T00:00:00Z' };
    await writeFile(join(root, 'realm.json'), JSON.stringify({ conversations: [conversation], templates: [], images: {} }));
  }

  async function readConversation() {
    let data;
    await realm.realmApi(
      { method: 'GET' },
      { writeHead: () => {}, end: body => { data = JSON.parse(body); } },
      new URL('http://localhost/studio/model/api/conversations/conversation?project=fixture'),
      { dataDir: directory, projectExists: id => id === 'fixture' },
    );
    return data.conversation;
  }

  await t.test('a reactivated worker reloads the state saved by the current owner', async () => {
    await seed('Old value');
    assert.equal((await readConversation()).title, 'Old value');
    await seed('New value');
    realm.invalidateIdleRealmStores();
    assert.equal((await readConversation()).title, 'New value');
  });

  await t.test('invalidation preserves a workbench with a pending write', async () => {
    let allowUpload;
    const upload = new Promise(resolve => { allowUpload = resolve; });
    const request = {
      method: 'POST',
      async *[Symbol.asyncIterator]() {
        await upload;
        yield Buffer.from(JSON.stringify({ name: 'Fixture template', prompt: 'A blue circle' }));
      },
    };
    const pending = realm.realmApi(
      request,
      { writeHead: () => {}, end: () => {} },
      new URL('http://localhost/studio/model/api/templates/from-prompt?project=fixture'),
      { dataDir: directory, projectExists: id => id === 'fixture' },
    );
    try {
      assert.equal(realm.hasPendingRealm(directory, 'fixture'), true);
      await seed('Newer on disk');
      realm.invalidateIdleRealmStores();
      assert.equal((await readConversation()).title, 'New value');
    } finally {
      allowUpload();
      await pending;
    }
  });

  await t.test('reading from a detached worker preserves the active owner’s queued task', async () => {
    await seed('Queued task', [{ id: 'pending', status: 'queued' }]);
    runtime.setRuntimeDetached(true);
    realm.invalidateIdleRealmStores();
    assert.equal((await readConversation()).tasks[0].status, 'queued');
  });
});
