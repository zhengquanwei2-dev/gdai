import { loginTestAdmin, testAdminPassword } from './support/studio-session.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
async function freePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const n = listener.address().port;
  await new Promise((r) => listener.close(r));
  return n;
}
test(
  '旧项目迁移，独立对话上下文与草稿，双级记录操作及文件删除归属',
  { timeout: 50000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'moshu-records-'));
    const legacy = randomUUID(),
      other = randomUUID(),
      time = new Date().toISOString();
    const db = new DatabaseSync(join(dir, 'studio.sqlite'));
    db.exec(
      'CREATE TABLE projects(id TEXT PRIMARY KEY,title TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,preview TEXT);CREATE TABLE messages(id TEXT PRIMARY KEY,projectId TEXT REFERENCES projects ON DELETE CASCADE,role TEXT NOT NULL,content TEXT NOT NULL,assetIds TEXT NOT NULL,taskId TEXT,createdAt TEXT NOT NULL);',
    );
    for (const projectId of [legacy, other])
      db.prepare('INSERT INTO projects VALUES(?,?,?,?,NULL)').run(
        projectId,
        projectId,
        time,
        time,
      );
    db.prepare('INSERT INTO messages VALUES(?,?,?,?,?,?,?)').run(
      randomUUID(),
      legacy,
      'user',
      'Private old topic',
      '[]',
      null,
      time,
    );
    const raw = [];
    const model = createServer(async (req, res) => {
      const parts = [];
      for await (const part of req) parts.push(part);
      raw.push(JSON.parse(Buffer.concat(parts)));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          model: 'fixture',
          choices: [
            { message: { role: 'assistant', content: 'New topic answer' } },
          ],
        }),
      );
    });
    model.listen(0, '127.0.0.1');
    await once(model, 'listening');
    const main = await freePort(),
      preview = await freePort(),
      origin = 'http://127.0.0.1:' + main;
    const password = testAdminPassword();
    let session;
    const child = spawn(process.execPath, ['server/main.mjs'], {
      cwd: root,
      env: {
        ...process.env,
        MOSHU_DATA: dir, MOSHU_ADMIN_INIT_PASSWORD: password,
        PORT: String(main),
        MOSHU_PREVIEW_PORT: String(preview),
      },
      windowsHide: true,
      stdio: 'ignore',
    });
    const request = async (path, method = 'GET', payload, status = 200) => {
      const r = await session('/api/' + path, {
        method,
        headers: payload ? { 'content-type': 'application/json' } : {},
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const o = await r.json();
      assert.equal(
        r.status,
        status,
        method + ' ' + path + ': ' + JSON.stringify(o).slice(0, 190),
      );
      return o;
    };
    const project = 'projects/' + legacy;
    try {
      for (let i = 0; i < 80; i++) {
        if (
          await fetch(origin + '/api/health')
            .then((r) => r.ok)
            .catch(() => false)
        )
          break;
        await delay(120);
      }
      session = await loginTestAdmin(origin,password);
      const old = await request(project);
      assert.equal(old.messages[0].conversationId, legacy);
      assert.equal(old.conversations[0].messageCount, 1);
      const c = await request(
        project + '/conversations',
        'POST',
        { title: '新主题' },
        201,
      );
      const path = project + '/conversations/' + c.id;
      await request(
        'projects/' + other + '/conversations/' + c.id,
        'PATCH',
        { pinned: true },
        404,
      );
      await request(path + '/draft', 'PUT', {
        revision: 0,
        data: { text: '仅新主题的草稿' },
      });
      assert.equal((await request(project + '/drafts/chat')).data, null);
      await request('settings', 'PUT', {
        chat: {
          baseUrl: 'http://127.0.0.1:' + model.address().port,
          model: 'fixture',
        },
      });
      await request(
        project + '/messages',
        'POST',
        { mode: 'chat', content: 'Hello new topic', conversationId: c.id },
        202,
      );
      let done;
      for (let i = 0; i < 120; i++) {
        done = await request(project);
        if (done.tasks.some((t) => t.state === 'done')) break;
        await delay(70);
      }
      assert.ok(
        done.tasks.some((t) => t.state === 'done'),
        JSON.stringify(done.tasks).slice(0, 260),
      );
      assert.ok(raw.length > 0);
      assert.ok(!JSON.stringify(raw).includes('Private old topic'));
      assert.equal(
        done.messages.filter((m) => m.conversationId === c.id).length,
        2,
      );
      await request(path, 'PATCH', { pinned: true });
      await request(path, 'PATCH', { archived: true });
      await request(
        project + '/messages',
        'POST',
        { mode: 'chat', content: 'do not submit', conversationId: c.id },
        409,
      );
      assert.equal(
        (await request(project)).conversations.find((item) => item.id === c.id)
          .archived,
        1,
      );
      await request(path, 'PATCH', { archived: false });
      const file = await session('/api/' + project + '/uploads', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-filename': 'asset.txt' },
        body: 'kept',
      });
      const asset = await file.json();
      assert.equal(file.status, 201);
      await request(path, 'DELETE', { confirm: legacy }, 400);
      await request(path, 'DELETE', { confirm: c.id });
      assert.equal((await request(project)).messages.length, 1);
      assert.equal(
        await session(asset.url).then((r) => r.text()),
        'kept',
      );
      assert.equal((await request(project)).tasks.length, 0);
      await request(project + '/record', 'PATCH', { pinned: true });
      await request(project + '/record', 'PATCH', { archived: true });
      assert.equal(
        (await request('projects')).projects.find((p) => p.id === legacy)
          .archived,
        1,
      );
      await request(project + '/record', 'PATCH', { archived: false });
      const activeId = randomUUID();
      db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?)').run(
        activeId,
        legacy,
        'qa',
        'running',
        'chat',
        'qa',
        '{}',
        '{}',
        time,
        time,
      );
      await request(project + '/record', 'DELETE', { confirm: legacy }, 409);
      await request(
        project + '/conversations/' + legacy,
        'DELETE',
        { confirm: legacy },
        409,
      );
      db.prepare('DELETE FROM tasks WHERE id=?').run(activeId);
      const realm = join(dir, 'workbenches', 'image-workbenches');
      for (const id of [legacy, other]) {
        await mkdir(join(realm, id), { recursive: true });
        await writeFile(join(realm, id, 'test.txt'), 'local');
      }
      await request(project + '/record', 'DELETE', { confirm: legacy });
      await request(project, 'GET', undefined, 404);
      assert.equal((await request('projects/' + other)).id, other);
      assert.ok(!(await stat(join(dir, 'projects', legacy)).catch(() => null)));
      assert.ok(!(await stat(join(realm, legacy)).catch(() => null)));
      assert.ok(await stat(join(realm, other, 'test.txt')));
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const ended = once(child, 'exit');
        child.kill();
        await ended;
      }
      model.closeAllConnections();
      await new Promise((r) => model.close(r));
      db.close();
      await rm(dir, {
        recursive: true,
        force: true,
        maxRetries: 4,
        retryDelay: 100,
      });
    }
  },
);
