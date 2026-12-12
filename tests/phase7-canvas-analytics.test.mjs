import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import legalVersions from '../public/legal-versions.json' with { type: 'json' };

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4399;
const PREVIEW_PORT = 4400;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = 'Phase7Test!Pass88';

async function waitHealth() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {}
    await delay(80);
  }
  throw new Error('Server did not become healthy');
}

async function apiJson(urlPath, { method = 'GET', body, cookie } = {}) {
  if (method === 'POST' && (urlPath === '/api/auth/login' || urlPath === '/api/auth/register')) {
    const purpose = urlPath.endsWith('/register') ? 'register' : 'login';
    const challengeResponse = await fetch(`${BASE}/api/auth/challenge?purpose=${purpose}`);
    const challenge = await challengeResponse.json();
    const match = String(challenge.question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
    const answer = match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]);
    body = { ...(body || {}), humanChallenge: { challengeId: challenge.id, challengeAnswer: String(answer) } };
    if (purpose === 'register') {
      body.termsAccepted = true;
      body.legalVersions = legalVersions;
    }
  }
  const headers = { 'X-Moshu-Client': 'fusion-2' };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie')?.split(';')[0] || '';
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

test('Phase 7 Infinite Canvas multi-tenant persistence & Creative Insights real SQLite aggregation', { timeout: 60_000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(tmpdir(), 'moshu-phase7-'));
  const server = spawn(process.execPath, ['server/main.mjs'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      PORT: String(PORT),
      MOSHU_PREVIEW_PORT: String(PREVIEW_PORT),
      MOSHU_DATA: dataDir,
      MOSHU_ADMIN_INIT_PASSWORD: ADMIN_PASS,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitHealth();

    // Register User A & User B
    const regA = await apiJson('/api/auth/register', {
      method: 'POST',
      body: { username: 'creator_a', password: 'UserPass!123', displayName: '创作者甲' },
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.setCookie;

    const regB = await apiJson('/api/auth/register', {
      method: 'POST',
      body: { username: 'creator_b', password: 'UserPass!456', displayName: '创作者乙' },
    });
    assert.equal(regB.status, 201);
    const cookieB = regB.setCookie;

    // User A creates a project and saves a multi-card canvas board
    const projA = await apiJson('/api/projects', {
      method: 'POST',
      cookie: cookieA,
      body: { title: '东方情绪板项目' },
    });
    assert.equal(projA.status, 201);
    const pid = projA.data.id;

    const emptyCanvas = await apiJson(`/api/projects/${pid}/canvas`, { cookie: cookieA });
    assert.equal(emptyCanvas.status, 200);
    assert.deepEqual(emptyCanvas.data.nodes, []);

    const saved = await apiJson(`/api/projects/${pid}/canvas`, {
      method: 'PUT',
      cookie: cookieA,
      body: {
        nodes: [
          { id: 'c1', type: 'note', x: 64, y: 64, w: 240, h: 150, title: '主视觉', text: '宋瓷留白', tone: 'celadon' },
          { id: 'c2', type: 'palette', x: 340, y: 64, w: 240, h: 130, title: '色板', text: '', tone: 'porcelain', colors: ['#0C6B53', '#D6B267'] },
          { id: 'c3', type: 'checklist', x: 64, y: 260, w: 260, h: 180, title: '清单', text: '', tone: 'amber', items: [{ id: 'i1', text: '验收', done: true }] },
        ],
        edges: [{ id: 'e1', from: 'c1', to: 'c2', label: '配色' }],
        viewport: { x: 12, y: -8, zoom: 1.1 },
      },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.revision, 1);
    assert.equal(saved.data.nodeCount, 3);
    assert.equal(saved.data.edgeCount, 1);

    // Reload canvas and confirm exact persistence
    const loaded = await apiJson(`/api/projects/${pid}/canvas`, { cookie: cookieA });
    assert.equal(loaded.status, 200);
    assert.equal(loaded.data.nodes.length, 3);
    assert.equal(loaded.data.edges.length, 1);
    assert.equal(loaded.data.viewport.zoom, 1.1);

    // Multi-tenant isolation: User B MUST receive 403/404 on User A's canvas!
    const leakGet = await apiJson(`/api/projects/${pid}/canvas`, { cookie: cookieB });
    assert.ok(leakGet.status === 403 || leakGet.status === 404, `User B must not read User A canvas (got ${leakGet.status})`);
    const leakPut = await apiJson(`/api/projects/${pid}/canvas`, {
      method: 'PUT',
      cookie: cookieB,
      body: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
    });
    assert.ok(leakPut.status === 403 || leakPut.status === 404, `User B must not overwrite User A canvas (got ${leakPut.status})`);

    // Creative Insights real aggregation check for User A
    const insightsA = await apiJson('/api/me/insights', { cookie: cookieA });
    assert.equal(insightsA.status, 200);
    assert.equal(insightsA.data.heatmap.length, 84);
    assert.equal(insightsA.data.summary.totalProjects, 1);
    assert.equal(insightsA.data.summary.totalCanvasBoards, 1);
    assert.equal(insightsA.data.summary.totalCanvasCards, 3);
    assert.ok(insightsA.data.summary.activeStreakDays >= 1);
    const canvasArch = insightsA.data.milestones.find((m) => m.id === 'canvas-architect');
    assert.equal(canvasArch?.unlocked, true, 'Canvas Architect milestone must unlock at 3 cards');

    // User B insights must remain strictly isolated (0 projects, 0 canvas cards)
    const insightsB = await apiJson('/api/me/insights', { cookie: cookieB });
    assert.equal(insightsB.status, 200);
    assert.equal(insightsB.data.summary.totalProjects, 0);
    assert.equal(insightsB.data.summary.totalCanvasCards, 0);
  } finally {
    server.kill();
    await delay(300);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
});
