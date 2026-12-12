import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('capability APIs configure templates without enabling, check tools, preserve state, and encrypt tokens', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'moshu-capabilities-'));
  process.env.MOSHU_DATA = folder;
  const store = await import('../server/store.mjs');
  const { addStudioCatalog, handleStudioCatalog } = await import('../server/studio-catalog.mjs');
  const { updatePlugin } = await import('../server/plugin-config.mjs');
  addStudioCatalog(store.db, store.settings, store.saveSettings);
  const server = createServer(async (req, res) => {
    try { if (!await handleStudioCatalog(req, res, new URL(req.url, 'http://localhost').pathname)) { res.writeHead(404); res.end(); } }
    catch (error) { res.writeHead(error.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: error.message })); }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); store.db.close(); rmSync(folder, { recursive: true, force: true }); });
  const call = async (path, method = 'GET', body) => { const res = await fetch('http://127.0.0.1:' + server.address().port + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { status: res.status, data: await res.json() }; };
  const before = (await call('/api/capabilities')).data;
  assert.equal(before.version, 2); assert.equal(before.capabilities.length, 12);
  assert.ok(before.templates.every(item => item.state === 'not-configured' && !item.enabled));
  const install = await call('/api/capabilities/templates/playwright/install', 'POST', { url: 'http://127.0.0.1:8931/mcp', enabled: true });
  assert.equal(install.status, 201); assert.equal(install.data.plugin.enabled, false);
  const again = await call('/api/capabilities/templates/playwright/install', 'POST', {});
  assert.equal(again.data.created, false);
  const keyMissing = await call('/api/capabilities/templates/github-readonly/install', 'POST', {});
  assert.equal(keyMissing.status, 400);
  const github = await call('/api/capabilities/templates/github-readonly/install', 'POST', { apiKey: 'fixture-github-token' });
  assert.equal(github.status, 201); assert.equal(github.data.plugin.hasKey, true); assert.equal(github.data.plugin.apiKey, undefined);
  assert.equal(store.db.prepare('SELECT document FROM settings').get().document.includes('fixture-github-token'), false);
  assert.throws(() => updatePlugin('template-github-readonly', { name: 'GitHub', url: 'https://api.githubcopilot.com/mcp/', revision: 1 }), /只读/);
  const off = await call('/api/skills/studio-brief/state', 'PATCH', { enabled: false });
  assert.equal(off.data.enabled, false);
  assert.equal((await call('/api/skills/studio-brief/state', 'PATCH', { enabled: 'false' })).status, 400);
  addStudioCatalog(store.db, store.settings, store.saveSettings);
  assert.equal(store.settings().skills.find(item => item.id === 'studio-brief').enabled, false);
  const health = await call('/api/plugins/studio-text/health', 'POST', {});
  assert.equal(health.status, 200); assert.equal(health.data.state, 'connected'); assert.equal(health.data.executionVerified, false);
  assert.ok(health.data.tools.some(item => item.name === 'compare_lines'));
  const catalog = (await call('/api/capabilities')).data;
  assert.equal(JSON.stringify(catalog).includes('fixture-github-token'), false);
  assert.equal(catalog.skills.find(item => item.id === 'studio-brief').enabled, false);
});
