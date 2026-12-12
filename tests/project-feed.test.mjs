import assert from 'node:assert/strict';
import test from 'node:test';
import { projectFeed } from '../public/project-feed.js';

test('a delayed project snapshot preserves tasks and partial text that already arrived live', async (t) => {
  let stream;
  class Stream {
    constructor() {
      stream = this;
    }
    close() {}
    send(task) {
      this.onmessage({ data: JSON.stringify({ kind: 'task', task }) });
    }
  }
  globalThis.window = { EventSource: Stream };
  globalThis.EventSource = Stream;
  t.after(() => {
    delete globalThis.window;
    delete globalThis.EventSource;
  });
  const old = {
    id: 'existing',
    state: 'running',
    updatedAt: '2026-12-02T10:00:00Z',
    partial: 'first',
  };
  const updated = { ...old, partial: 'complete first chunk' };
  const created = {
    id: 'new',
    state: 'queued',
    updatedAt: '2026-12-02T10:00:01Z',
  };
  let project = { id: 'project', tasks: [old] };
  let resolve;
  const feed = projectFeed({
    current: () => project,
    render: (p) => (project = p),
    report: assert.fail,
    api: () => new Promise((r) => (resolve = r)),
  });
  feed.connect(project.id);
  const stale = feed.refresh();
  stream.send(updated);
  stream.send(created);
  resolve({ id: project.id, tasks: [old] });
  await stale;
  assert.deepEqual(project.tasks, [updated, created]);
  feed.connect(null);
  resolve({ id: 'project', tasks: [] });
});
