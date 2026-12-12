import { createHash } from 'node:crypto';
import { db, id, now, settings, saveSettings, sealSecret, openSecret, fail, projectDir, tx } from './store.mjs';
import { endpoint, completion, replyText, testModel } from './providers.mjs';
import { redactSecrets } from './secret-redaction.mjs';
import { normalizeProxyUrl, providerFetch } from './provider-network.mjs';
export { redactSecrets } from './secret-redaction.mjs';
import { body, json } from './http.mjs';
import { scheduleResource } from './resource-queue.mjs';
import {
  assertProjectAccess,
  sanitizeProviderForRole,
} from './security/tenant.mjs';

export const modelRoles = ['chat', 'coding', 'image', 'speech'];
const adapters = ['openai-compatible', 'fish-audio'];
db.exec(`CREATE TABLE IF NOT EXISTS model_providers(id TEXT PRIMARY KEY,document TEXT NOT NULL,secret TEXT NOT NULL,revision INTEGER NOT NULL,legacyHash TEXT);
CREATE TABLE IF NOT EXISTS model_provider_revisions(providerId TEXT NOT NULL,revision INTEGER NOT NULL,document TEXT NOT NULL,secret TEXT NOT NULL,PRIMARY KEY(providerId,revision));
CREATE TABLE IF NOT EXISTS model_preferences(owner TEXT PRIMARY KEY,document TEXT NOT NULL);`);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const trim = (value, limit = 180) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
function roles(value, fallback = []) {
  if (value === undefined) return [...fallback];
  if (!Array.isArray(value) || value.some(role => !modelRoles.includes(role))) fail('模型用途无效');
  return [...new Set(value)];
}
function models(value, capability, source = 'manual') {
  if (!Array.isArray(value) || value.length > 3000) fail('模型列表无效');
  return [...new Map(value.map(raw => {
    const item = typeof raw === 'string' ? { id: raw } : raw;
    const key = trim(item?.id);
    if (!key || /[\x00-\x1f]/.test(key)) fail('请填写有效的模型名称');
    return [key, { id: key, name: trim(item.name) || key, capabilities: roles(item.capabilities, capability),
      source, capabilitySource: source === 'manual' ? 'user' : 'unknown' }];
  })).values()];
}
function row(providerId) {
  const value = db.prepare('SELECT * FROM model_providers WHERE id=?').get(providerId);
  if (!value) fail('模型服务不存在', 404);
  return value;
}
function publicRow(value) {
  return { ...JSON.parse(value.document), id: value.id, revision: value.revision, hasKey: !!value.secret };
}
function writeProvider(providerId, document, key, legacyHash = null) {
  const old = db.prepare('SELECT * FROM model_providers WHERE id=?').get(providerId);
  const revision = (old?.revision || 0) + 1, sealed = key === undefined ? old?.secret || '' : sealSecret(key);
  const encoded = JSON.stringify({ ...document, updatedAt: now() });
  tx(() => {
    db.prepare('INSERT OR REPLACE INTO model_providers VALUES(?,?,?,?,?)').run(providerId, encoded, sealed, revision, legacyHash);
    db.prepare('INSERT INTO model_provider_revisions VALUES(?,?,?,?)').run(providerId, revision, encoded, sealed);
  });
  return publicRow(row(providerId));
}
function preferences(owner) {
  const value = db.prepare('SELECT document FROM model_preferences WHERE owner=?').get(owner);
  return value ? JSON.parse(value.document) : {};
}
function savePreferences(owner, value) {
  db.prepare('INSERT OR REPLACE INTO model_preferences VALUES(?,?)').run(owner, JSON.stringify(value));
}
export function syncLegacyProviders() {
  const config = settings(), defaults = preferences('global');
  let changed = false;
  for (const role of ['chat', 'coding', 'image']) {
    const providerId = 'legacy-' + role;
    // Compatibility fields mirror custom defaults; they must never replace a legacy
    // provider still selected by another project, or revive an explicitly cleared role.
    if (own(defaults, role) && defaults[role]?.providerId !== providerId) continue;
    const selected = role === 'coding' && config.coding.inherit ? config.chat : config[role];
    if (!selected.baseUrl || !selected.model) continue;
    const signature = hash(selected), prior = db.prepare('SELECT * FROM model_providers WHERE id=?').get(providerId);
    if (prior?.legacyHash !== signature) writeProvider(providerId, {
      name: { chat: '原对话接口', coding: '原编程接口', image: '原生图接口' }[role], adapter: 'openai-compatible',
      baseUrl: endpoint(selected.baseUrl), proxyUrl:normalizeProxyUrl(selected.proxyUrl), enabled: true, capabilities: [role],
      models: models([selected.model], [role]), modelStatus: { state: 'manual' },
    }, selected.apiKey, signature);
    if (!own(defaults, role) || defaults[role]?.providerId === providerId) {
      const next = { providerId, modelId: selected.model };
      if (JSON.stringify(defaults[role]) !== JSON.stringify(next)) { defaults[role] = next; changed = true; }
    }
  }
  if (changed) savePreferences('global', defaults);
}
export function listProviders() { syncLegacyProviders(); return db.prepare('SELECT * FROM model_providers ORDER BY rowid').all().map(publicRow); }
export function modelDefaults() { syncLegacyProviders(); return Object.fromEntries(modelRoles.map(role => [role, preferences('global')[role] || null])); }
export function projectModelSelection(projectId) { projectDir(projectId); return preferences('project:' + projectId); }
function checkedSelection(value, role) {
  if (!value || typeof value !== 'object' || !trim(value.providerId) || !trim(value.modelId)) fail('请选择服务和模型');
  const provider = publicRow(row(value.providerId));
  if (!provider.enabled) fail('此模型服务已停用', 422);
  const model = provider.models.find(model => model.id === value.modelId);
  if (!model) fail('此服务没有已登记的模型，请刷新目录或手动添加', 422);
  if (!model.capabilities.includes(role)) fail('这个模型没有启用' + role + '用途，请先在模型设置中确认用途', 422);
  return { providerId: provider.id, modelId: model.id };
}
export function updateModelDefaults(input) {
  syncLegacyProviders();
  const result = preferences('global');
  for (const role of modelRoles) if (own(input, role)) result[role] = input[role] === null ? null : checkedSelection(input[role], role);
  savePreferences('global', result);
  syncCompatibilitySettings();
  return modelDefaults();
}
function syncCompatibilitySettings() {
  const result = preferences('global');
  // Existing workbenches continue to read these compatibility fields.
  const config = settings();
  for (const role of ['chat', 'coding', 'image']) if (own(result, role)) {
    const provider = result[role] ? providerConfig(result[role]) : { baseUrl:'', apiKey:'', model:'' };
    Object.assign(config[role], { baseUrl: provider.enabled === false ? '' : provider.baseUrl, apiKey: provider.apiKey, model: provider.model, proxyUrl:provider.proxyUrl || '' });
    if (role === 'coding') config.coding.inherit = false;
  }
  saveSettings(config);
  for (const role of ['chat','coding','image']) if (result[role]?.providerId === 'legacy-' + role)
    db.prepare('UPDATE model_providers SET legacyHash=? WHERE id=?').run(hash(config[role]), 'legacy-' + role);
}
export function updateProjectModelSelection(projectId, input) {
  projectDir(projectId);
  const result = preferences('project:' + projectId);
  for (const role of modelRoles) if (own(input, role)) {
    if (input[role] === null) delete result[role];
    else result[role] = checkedSelection(input[role], role);
  }
  savePreferences('project:' + projectId, result); return result;
}
export function providerConfig(selection, revision) {
  const value = revision ? db.prepare('SELECT *,providerId AS id FROM model_provider_revisions WHERE providerId=? AND revision=?').get(selection.providerId, revision) : row(selection.providerId);
  if (!value) fail('原模型配置版本已不存在，请选择模型后重新发起任务', 409);
  return { ...JSON.parse(value.document), providerId: value.id, revision: value.revision, model: selection.modelId, apiKey: openSecret(value.secret) };
}
export function captureModelSelection(projectId, input, mode = 'chat') {
  const global = modelDefaults(), project = projectModelSelection(projectId);
  const role = mode === 'code' ? 'coding' : mode === 'comfy' ? null : ['image', 'speech'].includes(mode) ? mode : 'chat';
  const selected = input?.providerId ? (role ? { [role]: input } : {}) : input || {};
  const result = {};
  for (const key of modelRoles) {
    const value = selected[key] || project[key] || global[key];
    if (!value) continue;
    try {
      const checked = checkedSelection(value, key), provider = row(checked.providerId);
      result[key] = { ...checked, revision: provider.revision };
    } catch(error) {
      if (selected[key] || key === role) throw error;
    }
  }
  result.comfy = { baseUrl:settings().comfy.baseUrl, proxyUrl:settings().comfy.proxyUrl, capturedAt:now() };
  return result;
}
export function taskSettings(snapshot) {
  const config = settings();
  for (const role of ['chat', 'coding', 'image']) {
    Object.assign(config[role], {baseUrl:'',model:'',apiKey:'',proxyUrl:''});
    if (snapshot?.[role]) Object.assign(config[role], providerConfig(snapshot[role], snapshot[role].revision));
    if (role === 'coding') config.coding.inherit = false;
  }
  if (snapshot?.comfy) config.comfy = {...config.comfy,...snapshot.comfy};
  return config;
}
async function providerRequest(provider, path, options = {}) {
  const send = () =>
    providerFetch(provider, provider.baseUrl + path, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(provider.apiKey ? { Authorization: 'Bearer ' + provider.apiKey } : {}),
        ...options.headers,
      },
      redirect: 'follow',
      signal: options.signal || AbortSignal.timeout(18000),
    });
  let result = await send();
  if ([502, 503, 504].includes(result.status)) {
    await result.body?.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, 800));
    result = await send();
  }
  if (!result.ok) {
    const detail = await result.text();
    const cleaned = redactSecrets(detail.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), [provider.apiKey]).slice(0, 260);
    fail('模型服务 HTTP ' + result.status + (cleaned ? '：' + cleaned : ''), result.status === 401 ? 401 : 502);
  }
  return result;
}
export async function discoverModels(providerId) {
  const p = providerConfig({ providerId }), checkedAt = now();
  if (p.adapter === 'fish-audio') return { models: p.models, state: 'manual', checkedAt,
    message: 'Fish Audio 的语音引擎与声音库分开管理。已保留手动配置的语音模型，可在声音列表选择音色。' };
  try {
    const response = await providerRequest(p, '/models'), data = await response.json();
    const current = db.prepare('SELECT * FROM model_providers WHERE id=?').get(providerId);
    if (!current || current.revision !== p.revision) return {models:current ? JSON.parse(current.document).models : [],state:'stale',checkedAt,message:'接口已修改，本次旧目录未保存，请重新刷新。',manualAllowed:true};
    const list = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : Array.isArray(data) ? data : null;
    if (!list) throw Error('接口未返回可识别的模型目录，可手动添加模型');
    const discovered = models(list.map(item => typeof item === 'string' ? item : { id: item.id || item.name, name: item.name || item.id }), p.capabilities, 'discovered');
    const merged = [...new Map([...p.models, ...discovered.map(item => {
      const previous = p.models.find(model => model.id === item.id);
      return previous ? { ...item, capabilities: previous.capabilities, capabilitySource: previous.capabilitySource, ...(previous.validation ? {validation:previous.validation} : {}) } : item;
    })].map(item => [item.id, item])).values()];
    const { apiKey, providerId: ignored, revision, model, ...document } = p;
    writeProvider(providerId, { ...document, models: merged, modelStatus: { state: 'ready', checkedAt } }, undefined, row(providerId).legacyHash);
    return { models: merged, state: 'ready', checkedAt };
  } catch (error) {
    const detail = redactSecrets(error.message, [p.apiKey]);
    const latest = db.prepare('SELECT * FROM model_providers WHERE id=?').get(providerId);
    if (!latest || latest.revision !== p.revision) return {models:latest ? JSON.parse(latest.document).models : [],state:'stale',checkedAt,message:'接口已修改，本次旧目录未保存，请重新刷新。',manualAllowed:true};
    const document = JSON.parse(latest.document);
    writeProvider(providerId, {...document, modelStatus:{state:'unavailable',checkedAt,error:detail}}, undefined, latest.legacyHash);
    return { models: p.models, state: 'unavailable', checkedAt, error: detail, manualAllowed: true };
  }
}
function recordValidation(providerId, revision, modelId, capability, result) {
  const latest = row(providerId);
  // A result for an old URL/key cannot certify a newly edited provider.
  if (latest.revision !== revision) return;
  const document = JSON.parse(latest.document);
  document.models = document.models.map(model => model.id === modelId ? {
    ...model, validation:{...model.validation,[capability]:{state:result.state,checkedAt:now(),message:result.message}},
  } : model);
  writeProvider(providerId, document, undefined, latest.legacyHash);
}
export async function listVoices(providerId, query = new URLSearchParams()) {
  const p = providerConfig({ providerId });
  if (p.adapter !== 'fish-audio') return { voices: ['alloy','ash','ballad','coral','echo','fable','nova','onyx','sage','shimmer'].map(id => ({ id, name: id })), source: 'adapter-defaults', manualAllowed: true };
  const page = Math.max(1, Math.min(100, Number(query.get('page')) || 1));
  const pageSize = Math.max(1, Math.min(50, Number(query.get('pageSize')) || 20));
  const params = new URLSearchParams({ page_number: String(page), page_size: String(pageSize) });
  if (query.get('search')) params.set('title', query.get('search').slice(0, 100));
  const response = await providerRequest({ ...p, baseUrl: p.baseUrl.replace(/\/(?:v1(?:\/tts)?|tts)\/?$/,'') }, '/model?' + params), value = await response.json();
  const items = value.items || value.data || value.models || [];
  return { voices: items.map(item => ({ id: String(item._id || item.id), name: item.title || item.name || item._id || item.id,
    description: item.description || '', ...(item.samples?.[0]?.audio ? { previewUrl: item.samples[0].audio } : {}) })),
    hasMore: items.length === pageSize, page, source: 'remote' };
}
export async function handleProviderApi(req, res, url, user = null) {
  const path = url.pathname, method = req.method;
  if (path === '/api/providers' && method === 'GET') { json(res, { providers: listProviders().map(item => user ? sanitizeProviderForRole(item, user) : item) }); return true; }
  if (path === '/api/providers' && method === 'POST') {
    const input = await body(req), adapter = input.adapter || 'openai-compatible';
    if (!adapters.includes(adapter)) fail('不支持的接口协议');
    const capability = roles(input.capabilities, adapter === 'fish-audio' ? ['speech'] : ['chat','coding']);
    const document = { name: trim(input.name) || '自定义接口', adapter, baseUrl: endpoint(input.baseUrl), proxyUrl:normalizeProxyUrl(input.proxyUrl),
      enabled: input.enabled !== false, capabilities: capability,
      models: models(input.models || (adapter === 'fish-audio' ? ['s3-pro'] : []), capability), modelStatus: { state: 'manual' } };
    if (!document.baseUrl) fail('请填写服务地址');
    json(res, writeProvider(id(), document, trim(input.apiKey, 5000)), 201); return true;
  }
  if (path === '/api/model-defaults' && ['GET','PUT'].includes(method)) {
    json(res, method === 'GET' ? modelDefaults() : updateModelDefaults(await body(req))); return true;
  }
  const project = path.match(/^\/api\/projects\/([a-f\d-]{36})\/model-selection$/);
  if (project && ['GET','PATCH','PUT'].includes(method)) {
    if (user) assertProjectAccess(user, project[1]);
    json(res, method === 'GET' ? projectModelSelection(project[1]) : updateProjectModelSelection(project[1], await body(req))); return true;
  }
  const match = path.match(/^\/api\/providers\/([\w-]+)(?:\/(discover-models|check|test|voices))?$/);
  if (!match) return false;
  syncLegacyProviders(); const providerId = match[1], action = match[2], original = row(providerId), p = publicRow(original);
  if (!action && method === 'GET') { json(res, user ? sanitizeProviderForRole(p, user) : p); return true; }
  if (!action && method === 'PATCH') {
    const input = await body(req), { id: ignored, hasKey, revision, ...document } = p;
    if (own(input,'name')) document.name = trim(input.name) || p.name;
    if (own(input,'adapter') && input.adapter !== p.adapter) fail('请新建接口以更换协议');
    if (own(input,'baseUrl')) {
      document.baseUrl = endpoint(input.baseUrl);
      if (!document.baseUrl) fail('请填写服务地址');
      if (document.baseUrl !== p.baseUrl && p.hasKey && !trim(input.apiKey,5000) && !input.clearKey) fail('更换服务地址时，请填写新地址对应的密钥');
    }
    document.capabilities = roles(input.capabilities, p.capabilities);
    if (own(input,'proxyUrl')) document.proxyUrl=normalizeProxyUrl(input.proxyUrl);
    if (own(input,'enabled')) document.enabled = !!input.enabled;
    if (own(input,'models')) document.models = models(input.models, document.capabilities).map(model => {
      const previous=p.models.find(item=>item.id===model.id);
      const validation=Object.fromEntries(Object.entries(previous?.validation||{}).filter(([role])=>model.capabilities.includes(role)));
      return Object.keys(validation).length ? {...model,validation} : model;
    });
    if ((own(input,'baseUrl')&&document.baseUrl!==p.baseUrl) || (own(input,'proxyUrl')&&document.proxyUrl!==(p.proxyUrl||'')) || trim(input.apiKey,5000) || input.clearKey) {
      document.models = document.models.map(({validation,...model}) => model);
      document.modelStatus = {state:'manual'};
    }
    writeProvider(providerId, document, input.clearKey ? '' : trim(input.apiKey,5000) || undefined, original.legacyHash);
    syncCompatibilitySettings();
    json(res, publicRow(row(providerId))); return true;
  }
  if (!action && method === 'DELETE') {
    const busy = db.prepare("SELECT params FROM tasks WHERE state IN ('queued','running')").all().some(t => Object.values(JSON.parse(t.params).providerSnapshot || {}).some(p => p.providerId === providerId));
    const speechTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='speech_tasks'").get();
    const speechBusy = speechTable && db.prepare("SELECT params FROM speech_tasks WHERE state IN ('queued','running')").all().some(t => {const p=JSON.parse(t.params);return p.selection.providerId === providerId || p.preparerSelection?.providerId === providerId;});
    const assistantTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workflow_assistant_tasks'").get();
    const assistantBusy = assistantTable && db.prepare("SELECT params FROM workflow_assistant_tasks WHERE state IN ('queued','running')").all().some(t => Object.values(JSON.parse(t.params).providerSnapshot || {}).some(p => p.providerId === providerId));
    if (busy || speechBusy || assistantBusy) fail('此接口仍有任务运行中，请完成或停止后再删除', 409);
    db.prepare('DELETE FROM model_providers WHERE id=?').run(providerId);
    for (const entry of db.prepare('SELECT * FROM model_preferences').all()) {
      const preference = JSON.parse(entry.document);
      for (const role of modelRoles) if (preference[role]?.providerId === providerId) preference[role] = null;
      savePreferences(entry.owner, preference);
    }
    if (providerId.startsWith('legacy-')) {
      const role = providerId.slice(7), config = settings();
      if (config[role]) { config[role].baseUrl=''; config[role].model=''; config[role].apiKey=''; if(role==='coding')config.coding.inherit=false; saveSettings(config); }
    }
    syncCompatibilitySettings();
    json(res, { ok: true }); return true;
  }
  if (action === 'discover-models' && method === 'POST') { json(res, await discoverModels(providerId)); return true; }
  if (action === 'voices' && method === 'GET') { json(res, await listVoices(providerId, url.searchParams)); return true; }
  if (['check','test'].includes(action) && method === 'POST') {
    const input = await body(req), config = providerConfig({ providerId, modelId: input.modelId || p.models[0]?.id });
    if (action === 'test') {
      const capability = input.capability || p.capabilities[0];
      checkedSelection({providerId,modelId:config.model}, capability);
      let result;
      try {
        if (capability === 'chat') {
          const response = await scheduleResource('provider-test:' + id(), [], () => completion(config, {messages:[{role:'user',content:'Reply with OK.'}],max_tokens:8}));
          if (!replyText(response.content).trim()) throw Error('模型未返回可用的文本答复');
          result = {ok:true,verified:true,state:'verified',message:'文本回复已实测通过；工具调用、视觉等能力尚未验证。',capabilities:['chat']};
        } else if (capability === 'coding') {
          await scheduleResource('provider-test:' + id(), [], () => testModel(config));
          result = {ok:true,verified:true,state:'verified',message:'模型已实测按要求调用工具；这不代表复杂编程任务均能成功。',capabilities:['coding']};
        } else {
          result = {ok:false,verified:false,state:'unverified',message:capability === 'speech' ? '语音生成尚未验证。请在配音工作台生成一段短文本，试听并保存后确认可用。' : '图片生成尚未验证。请在生图工作台生成一张图片后确认可用。',capabilities:[]};
        }
      } catch(error) {
        result = {ok:false,verified:false,state:'failed',message:redactSecrets(error.message,[config.apiKey]),capabilities:[]};
      }
      recordValidation(providerId, config.revision, config.model, capability, result);
      json(res,result); return true;
    }
    if (config.adapter === 'fish-audio') {
      await listVoices(providerId, new URLSearchParams({ pageSize:'1' }));
      json(res, { ok:true, verified:false, message:'鉴权和声音目录连接成功；语音生成尚未验证。', capabilities:[] }); return true;
    }
    const result = await discoverModels(providerId);
    if (result.state !== 'ready' && config.model && /HTTP (?:404|405)/i.test(String(result.error || ''))) {
      try {
        await completion(config, { messages: [{ role: 'user', content: 'ping' }], max_tokens: 1 });
        json(res, { ok: true, verified: true, message: '接口未开放 /models 目录，但模型对话调用实测连通成功。', state: 'ready', models: p.models });
        return true;
      } catch (probeErr) {
        json(res, { ok: false, verified: false, message: redactSecrets(probeErr.message, [config.apiKey]), state: 'unavailable', models: p.models });
        return true;
      }
    }
    json(res, { ok: result.state === 'ready', verified:false, message: result.state === 'ready' ? '鉴权与模型目录连接成功；目录不代表所有模型能力都已验证。' : result.error, ...result }); return true;
  }
  return false;
}
