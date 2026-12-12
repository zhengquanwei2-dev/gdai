import { db, fail, now, touch, tx, publicAsset } from '../store.mjs';
import { body, json } from '../http.mjs';
import { assertProjectAccess } from '../security/tenant.mjs';
import { notifyProject } from '../task-events.mjs';

db.exec('CREATE TABLE IF NOT EXISTS canvas_pin_operations(projectId TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, operationId TEXT NOT NULL, assetId TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(projectId,operationId))');

const VALID_NODE_TYPES = new Set(['note', 'image', 'palette', 'checklist', 'frame']);

function sanitizeNodes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 300).map((n, idx) => ({
    id: String(n?.id || `n-${idx}`).slice(0, 64),
    type: VALID_NODE_TYPES.has(n?.type) ? n.type : 'note',
    x: Number.isFinite(Number(n?.x)) ? Math.round(Number(n.x)) : 80 + (idx % 4) * 260,
    y: Number.isFinite(Number(n?.y)) ? Math.round(Number(n.y)) : 80 + Math.floor(idx / 4) * 200,
    w: Math.max(160, Math.min(900, Math.round(Number(n?.w) || 240))),
    h: Math.max(100, Math.min(720, Math.round(Number(n?.h) || 160))),
    title: String(n?.title || '').slice(0, 120),
    text: String(n?.text || '').slice(0, 4000),
    tone: String(n?.tone || 'porcelain').slice(0, 24),
    assetId: n?.assetId ? String(n.assetId).slice(0, 64) : undefined,
    imageUrl: n?.imageUrl ? String(n.imageUrl).slice(0, 512) : undefined,
    colors: Array.isArray(n?.colors)
      ? n.colors.slice(0, 8).map((c) => String(c).slice(0, 16))
      : undefined,
    items: Array.isArray(n?.items)
      ? n.items.slice(0, 24).map((it, j) => ({
          id: String(it?.id || `c-${j}`).slice(0, 40),
          text: String(it?.text || '').slice(0, 200),
          done: Boolean(it?.done),
        }))
      : undefined,
  }));
}

function sanitizeEdges(raw, nodeIds) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const e of raw.slice(0, 500)) {
    const from = String(e?.from || '').slice(0, 64);
    const to = String(e?.to || '').slice(0, 64);
    if (!from || !to || from === to || !nodeIds.has(from) || !nodeIds.has(to)) continue;
    const key = `${from}->${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: String(e?.id || `e-${from}-${to}`).slice(0, 96),
      from,
      to,
      label: String(e?.label || '').slice(0, 60),
    });
  }
  return out;
}

function sanitizeViewport(raw) {
  const x = Number.isFinite(Number(raw?.x)) ? Number(raw.x) : 0;
  const y = Number.isFinite(Number(raw?.y)) ? Number(raw.y) : 0;
  const zoom = Number.isFinite(Number(raw?.zoom))
    ? Math.max(0.25, Math.min(2.5, Number(raw.zoom)))
    : 1;
  return { x, y, zoom };
}

function readBoard(projectId) {
  const row = db.prepare('SELECT nodesJson,edgesJson,viewportJson,revision,updatedAt FROM project_canvas WHERE projectId=?').get(projectId);
  if (!row) return {projectId, nodes:[], edges:[], viewport:{x:0,y:0,zoom:1}, revision:0, updatedAt:null};
  return {projectId, nodes:JSON.parse(row.nodesJson), edges:JSON.parse(row.edgesJson), viewport:JSON.parse(row.viewportJson), revision:row.revision, updatedAt:row.updatedAt};
}

function saveBoard(projectId, userId, board) {
  const {nodes, edges, viewport, revision} = board;
  const updatedAt = now();
  db.prepare(`INSERT INTO project_canvas(projectId,nodesJson,edgesJson,viewportJson,revision,updatedAt) VALUES(?,?,?,?,?,?)
    ON CONFLICT(projectId) DO UPDATE SET nodesJson=excluded.nodesJson,edgesJson=excluded.edgesJson,viewportJson=excluded.viewportJson,revision=excluded.revision,updatedAt=excluded.updatedAt`)
    .run(projectId,JSON.stringify(nodes),JSON.stringify(edges),JSON.stringify(viewport),revision,updatedAt);
  db.prepare('INSERT INTO creative_activity(userId,projectId,studio,action,createdAt) VALUES(?,?,?,?,?)').run(userId,projectId,'canvas',`save:${nodes.length}`,updatedAt);
  touch(projectId);
  return {ok:true,revision,updatedAt,nodeCount:nodes.length,edgeCount:edges.length};
}

function pinAsset(projectId, userId, input) {
  if (typeof input?.operationId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.operationId)) fail('贴图操作编号无效');
  if (typeof input.assetId !== 'string') fail('图片编号无效');
  const previous = db.prepare('SELECT assetId,result FROM canvas_pin_operations WHERE projectId=? AND operationId=?').get(projectId,input.operationId);
  if (previous) {
    if (previous.assetId !== input.assetId) fail('操作编号已用于其他素材',409);
    return {result:JSON.parse(previous.result),changed:false};
  }
  const asset = db.prepare('SELECT * FROM assets WHERE projectId=? AND id=?').get(projectId,input.assetId);
  if (!asset || !asset.mime.startsWith('image/')) fail('项目中没有此图片素材',404);
  const board = readBoard(projectId);
  if (board.nodes.length >= 300) fail('白板已达到 300 张卡片上限',409);
  const nodeId = 'pin-' + input.operationId;
  if (board.nodes.some(n => n.id === nodeId)) fail('白板卡片编号冲突',409);
  const offset = (board.nodes.length % 6) * 34;
  const x = board.nodes.length ? Math.min(Math.max(...board.nodes.map(n => n.x+n.w))+36,980+offset) : 80;
  board.nodes.push({id:nodeId,type:'image',x,y:96+offset,w:272,h:228,title:asset.name,text:'跨工坊贴入素材',tone:'porcelain',assetId:asset.id,imageUrl:publicAsset(asset).url});
  board.revision++;
  const result = {...saveBoard(projectId,userId,board), nodeId};
  db.prepare('INSERT INTO canvas_pin_operations VALUES(?,?,?,?)').run(projectId,input.operationId,input.assetId,JSON.stringify(result));
  return {result,changed:true};
}

export async function handleCanvasApi(req, res, url, authCtx) {
  const m = url.pathname.match(/^\/api\/projects\/([a-f\d-]{36})\/canvas(\/pins)?$/);
  if (!m) return false;
  const projectId = m[1];
  const user = authCtx?.user;
  if (!user) fail('请先登录果冻AI 账号', 401);
  assertProjectAccess(user, projectId);

  if (!m[2] && req.method === 'GET') {
    json(res,readBoard(projectId));
    return true;
  }
  if (m[2] && req.method === 'POST') {
    const input = await body(req,8192);
    const {result,changed} = tx(() => pinAsset(projectId,user.id,input));
    if (changed) notifyProject(projectId);
    json(res,result);
    return true;
  }
  if (!m[2] && req.method === 'PUT') {
    const input = await body(req,4 * 1024 * 1024);
    if (!Array.isArray(input?.nodes) || !Array.isArray(input.edges)) fail('白板缺少节点或连线');
    const nodes = sanitizeNodes(input.nodes);
    const edges = sanitizeEdges(input.edges,new Set(nodes.map(n => n.id)));
    const viewport = sanitizeViewport(input.viewport);
    const result = tx(() => {
      const revision = readBoard(projectId).revision;
      if (input.baseRevision !== undefined && (!Number.isSafeInteger(input.baseRevision) || input.baseRevision < 0)) fail('白板版本无效');
      if (input.baseRevision !== undefined && input.baseRevision !== revision) fail('白板已在其他窗口更新，请保留本地编辑并重新比较',409);
      return saveBoard(projectId,user.id,{nodes,edges,viewport,revision:revision+1});
    });
    notifyProject(projectId);
    json(res,result);
    return true;
  }
  return false;
}
