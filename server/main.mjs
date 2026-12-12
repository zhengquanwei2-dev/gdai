import { handleShowcaseApi } from './domains/showcase.mjs';
import { handleOrders } from './domains/orders.mjs';
import { handleAuthAndAdmin, purgeExpiredSessions, resolveSession } from './auth.mjs';
import { ensureTenantBackfill } from './db/migrations.mjs';
import { runtimeDetached } from './runtime-state.mjs';
import {
  assertProjectAccess,
  assertWorkspaceEditor,
  checkRateLimit,
  checkRequestOrigin,
  ensureUserWorkspace,
  projectScopeClause,
  sanitizeSettingsForRole,
} from './security/tenant.mjs';
import {
  buildSignedPreviewUrl,
  handleSignedPreview,
} from './security/preview-sandbox.mjs';
import { assertStorageQuota, handleBillingApi } from './domains/billing.mjs';
import { handleMarketplaceAndSharingApi } from './domains/marketplace.mjs';
import { handleTeamWorkspaces } from './domains/team-workspaces.mjs';
import { checkRender } from './render-health.mjs';
import { handleSupportAndPrefsApi, getUserByokConfig, applyUserByokToSettings } from './domains/support.mjs';
import { handleMediaPipelineApi } from './domains/media-pipeline.mjs';
import { workflowPreflight } from './workflow-preflight.mjs';
import { handleCanvasApi } from './domains/canvas.mjs';
import { handleProduction } from './domains/production.mjs';
import { handleAnalyticsApi } from './domains/analytics.mjs';
import {
  handleObservabilityApi,
  recordMetric,
} from './domains/observability.mjs';
import { handleClientContract } from './client-contract.mjs';
import { handleMediaPreview } from './media-preview.mjs';
import { handleRecords } from './records.mjs';
import { handleRecovery, purgeExpiredSnapshots } from './data-recovery.mjs';
import { handleSiteBackup } from './site-backup.mjs';
import { updatePlugin } from './plugin-config.mjs';
import { handleWorkflowAssistant } from './workflow-assistant.mjs';
import { recoverWorkflowAssistants } from './workflow-assistant-jobs.mjs';
import { handleWorkspaceApi } from './workspace-api.mjs';
import { scheduleResource } from './resource-queue.mjs';
import { handleWorkflowLibrary, migrateWorkflowDrafts } from './workflow-library.mjs';
import { handleAssetApi } from './asset-api.mjs';
import { readDraft, writeDraft } from './drafts.mjs';
import { addStudioCatalog, handleStudioCatalog } from './studio-catalog.mjs';
import { catalog, withImageSettings } from '../integrations/images/engine.mjs';
import { handleTaskApi } from './task-api.mjs';
import { notifyProject } from './task-events.mjs';
import { handleProviderApi, syncLegacyProviders, modelDefaults, listProviders } from './provider-registry.mjs';
import { handleModelPatrolApi, startModelPatrol } from './model-patrol.mjs';
import { handleAdminOpsApi } from './domains/admin-ops.mjs';
import { handleSpeechApi, recoverSpeech } from './speech.mjs';
import { recoverVersionRestores, sourceRevision } from './versions.mjs';
import { handleVersionApi } from './version-api.mjs';
import { createServer } from 'node:http';
import {
  handleLegacyPage,
  importChatBookmarks,
  startChatBookmarks,
} from './legacy-routes.mjs';
import { handleProjectSource } from './project-source.mjs';
import { inspectSource } from './code-diagnostics.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import {
  id,
  db,
  settings,
  saveSettings,
  publicSettings,
  project,
  projectDir,
  single,
  newProject,
  duplicateProject,
  listProjects,
  addAsset,
  dataDir,
  codeDraft,
  touch,
  fail,
} from './store.mjs';
import { submit, retry, recover, imageContext } from './tasks.mjs';
import { endpoint, testModel, codingProvider, worker } from './providers.mjs';
import {
  preview,
  sendFile,
  safeFile,
  bytes,
  body,
  json,
  namedFile,
  mime,
} from './http.mjs';
import {
  handleImageWorkbench,
  handleImageUpgrade,
} from '../integrations/images/index.mjs';
const mainPort = Number(process.env.PORT || 4173),
  previewPort = Number(process.env.MOSHU_PREVIEW_PORT || mainPort + 1);
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
function originOkay(req) {
  return checkRequestOrigin(req, mainPort);
}
function candidateSettings(values) {
  const s = settings();
  for (const n of ['chat', 'coding', 'image', 'comfy']) {
    const input = values[n];
    if (!input || typeof input !== 'object') continue;
    if (
      s[n].apiKey &&
      typeof input.baseUrl === 'string' &&
      endpoint(input.baseUrl) !== endpoint(s[n].baseUrl) &&
      !input.apiKey?.trim()
    )
      fail('更换服务地址时，请填写新地址对应的密钥。');
    for (const key of Object.keys(s[n])) {
      if (!(key in input)) continue;
      const val = input[key];
      if (key === 'inherit') {
        s[n][key] = !!val;
        continue;
      }
      if (typeof val !== 'string' || val.length > 5000) fail('设置值无效');
      if (key === 'apiKey' && !val.trim()) continue;
      s[n][key] = ['baseUrl', 'proxyUrl', 'serverUrl'].includes(key)
        ? endpoint(val)
        : val.trim();
    }
  }
  return s;
}
async function test(n, s) {
  if (n === 'chat') return testModel(s.chat);
  if (n === 'coding') {
    const result = await worker({ op: 'test', provider: codingProvider(s) });
    return { ok: result.ready, ...result };
  }
  if (n === 'image') {
    const img = s.image;
    const r = await fetch(endpoint(img.baseUrl) + '/models', {
      headers: { Authorization: 'Bearer ' + img.apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(18000),
    });
    if (!r.ok) throw Error('模型目录 HTTP ' + r.status);
    const j = await r.json();
    if (!j.data?.some((x) => x.id === img.model))
      throw Error('接口已通，目录中未找到所填型号');
    return { ok: true, message: '鉴权成功，目录中包含 ' + img.model + '。' };
  }
  if (n === 'comfy') {
    const info = await withImageSettings(
      { comfyUrl: s.comfy.baseUrl, proxyUrl: s.comfy.proxyUrl },
      () => catalog(AbortSignal.timeout(18000), { refresh: true }),
    );
    return {
      ok: true,
      message: info.templateError
        ? '已连接。' + info.templateError
        : '已连接，可读取节点和模板所需模型。',
    };
  }
  fail('未知服务', 404);
}
const builtIn = {
  id: 'local-time',
  name: '项目时钟',
  url: 'builtin:project-time',
};
if (
  !db.prepare('SELECT id FROM settings WHERE id=1').get() ||
  (!settings().plugins.length &&
    !db
      .prepare(
        "SELECT name FROM sqlite_master WHERE name='initialised_plugins'",
      )
      .get())
) {
  const s = settings();
  s.plugins.push(builtIn);
  saveSettings(s);
}
db.exec('CREATE TABLE IF NOT EXISTS initialised_plugins(flag INTEGER)');
addStudioCatalog(db, settings, saveSettings);
migrateWorkflowDrafts();
recoverVersionRestores();
recover();
syncLegacyProviders();
recoverSpeech();
recoverWorkflowAssistants();
ensureTenantBackfill();
const api = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  try {
    if (!originOkay(req)) fail('请求来源不属于本机工作台。', 403);
    const url = new URL(req.url, 'http://' + req.headers.host),
      path = url.pathname,
      method = req.method;
    const writeRequest = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    if (runtimeDetached && writeRequest) fail('当前服务正在切换，请稍后重试。', 503);
    if (
      writeRequest &&
      !req.headers.origin &&
      req.headers['sec-fetch-site']
    )
      fail('缺少同源请求标识。', 403);
    // Signed HTTPS-safe sandboxed preview proxy (capability token authenticated)
    if (handleSignedPreview(req, res, url)) return;
    const authResult = await handleAuthAndAdmin(req, res, url);
    if (authResult.handled) return;
    const currentUser = authResult.auth?.user || null;
    const teamProjectRoute = path.match(/^\/api\/projects\/([a-f0-9-]{36})(?:\/|$)/);
    if (teamProjectRoute && writeRequest) {
      const project = assertProjectAccess(currentUser, teamProjectRoute[1], { write: true });
      if (method === 'DELETE' && path === '/api/projects/' + project.id && project.ownerUserId !== currentUser.id && currentUser.role !== 'admin')
        fail('仅项目所有者可删除项目', 403);
    }
    if (await handleTeamWorkspaces(req, res, url, currentUser)) return;
    recordMetric({ request: true, userId: currentUser?.id || null });
    if (await handleObservabilityApi(req, res, url, authResult.auth)) return;
    if (await handleMarketplaceAndSharingApi(req, res, url, authResult.auth)) return;
    if (await handleOrders(req,res,url,currentUser)) return;
    if (await handleBillingApi(req, res, url, authResult.auth)) return;
    if (await handleSupportAndPrefsApi(req, res, url, authResult.auth)) return;
    if (await handleMediaPipelineApi(req, res, url, authResult.auth)) return;
    if (await handleCanvasApi(req, res, url, authResult.auth)) return;
    if (await handleShowcaseApi(req,res,url,currentUser)) return;
    if (await handleProduction(req,res,url,currentUser)) return;
    if (await handleAnalyticsApi(req, res, url, authResult.auth)) return;
    if (handleClientContract(req, res, url)) return;
    if (await handleModelPatrolApi(req, res, url, { user: currentUser })) return;
    if (await handleAdminOpsApi(req, res, url, authResult.auth)) return;
    if (await handleProviderApi(req, res, url, currentUser)) return;
    if (await handleMediaPreview(req, res, url)) return;
    if (await handleWorkspaceApi(req, res, url, currentUser)) return;
    if (await handleRecovery(req, res, path, currentUser)) return;
    if (handleSiteBackup(req, res, path)) return;
    if (await handleSpeechApi(req, res, path, currentUser)) return;
    if (await handleTaskApi(req, res, { path, method, json, user: currentUser })) return;
    if (path === '/api/workflows/preflight' && method === 'POST') {
      if (!currentUser) fail('请先登录果冻AI 账号',401);
      const {graph} = await body(req,4 * 1024 * 1024);
      return json(res,workflowPreflight(graph));
    }
    if (await handleWorkflowLibrary(req, res, path, currentUser)) return;
    if (handleLegacyPage(req, res, url)) return;
    if (/^\/studio\/(?:model|comfy)(?:\/|$)/.test(path)) {
      if (!currentUser) fail('请先登录果冻AI 账号', 401);
      const pathProjMatch = path.match(/([a-f\d-]{36})/);
      const queryProj = url.searchParams.get('project') || '';
      const isStudioApi =
        path.startsWith('/studio/model/api/') || path.startsWith('/studio/comfy/remote/');
      const studioProjIds = new Set();
      if (pathProjMatch?.[1]) studioProjIds.add(pathProjMatch[1]);
      if (queryProj) studioProjIds.add(queryProj);
      if (isStudioApi && !studioProjIds.size) {
        fail('缺少有效的项目标识或无访问权限', 403);
      }
      for (const pid of studioProjIds) {
        assertProjectAccess(currentUser, pid);
      }
      if (
        await handleImageWorkbench(req, res, {
          ...(await imageContext()),
          userId: currentUser.id,
          user: currentUser,
          dataDir: join(dataDir, 'workbenches'),
          saveImage: addAsset,
          projectExists: (k) => {
            try {
              assertProjectAccess(currentUser, k);
              return !!single('projects', k);
            } catch {
              return false;
            }
          },
        })
      )
        return;
    }
    if (path === '/api/bootstrap' && method === 'GET') {
      const cfg = publicSettings();
      const providers = listProviders();
      const byok = currentUser ? getUserByokConfig(currentUser.id) : null;
      const isLocalUrl = (u) => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(String(u || ''));
      const providerRoleReady = (role) =>
        providers.some(
          (p) =>
            p.enabled &&
            p.baseUrl &&
            (p.hasKey || isLocalUrl(p.baseUrl)) &&
            Array.isArray(p.capabilities) &&
            p.capabilities.includes(role),
        );
      const byokReady = (role) =>
        Boolean(byok?.[role]?.enabled && byok[role].baseUrl && (byok[role].hasKey || isLocalUrl(byok[role].baseUrl)));
      const legacyChatReady = Boolean(cfg.chat?.baseUrl && cfg.chat?.model && (cfg.chat?.hasKey || isLocalUrl(cfg.chat?.baseUrl)));
      const legacyCodingReady = cfg.coding?.inherit
        ? legacyChatReady
        : Boolean(cfg.coding?.baseUrl && cfg.coding?.model && (cfg.coding?.hasKey || isLocalUrl(cfg.coding?.baseUrl)));
      const legacyImageReady = Boolean(cfg.image?.baseUrl && cfg.image?.model && (cfg.image?.hasKey || isLocalUrl(cfg.image?.baseUrl)));
      const effective = settings();
      if (currentUser && byok?.comfy?.enabled) applyUserByokToSettings(currentUser.id,effective);
      const renderHealth = await checkRender(effective.comfy);
      const comfyReady = renderHealth.state === 'ready';
      const capabilitiesHealth = {
        chatReady: providerRoleReady('chat') || legacyChatReady || byokReady('chat'),
        codingReady: providerRoleReady('coding') || legacyCodingReady || byokReady('coding'),
        imageReady: providerRoleReady('image') || legacyImageReady || byokReady('image'),
        speechReady: providerRoleReady('speech') || byokReady('speech'),
        comfyReady, renderHealth,
        activeProviderCount: providers.filter((p) => p.enabled).length,
        byokActive: {
          chat: byokReady('chat'),
          coding: byokReady('coding'),
          image: byokReady('image'),
          speech: byokReady('speech'),
          comfy: Boolean(byok?.comfy?.enabled && byok.comfy.baseUrl),
        },
      };
      return json(res, {
        projects: listProjects(projectScopeClause(currentUser)),
        settings: sanitizeSettingsForRole(cfg, currentUser),
        modelDefaults: modelDefaults(),
        capabilitiesHealth,
        runtime: { mode: 'unified', previewPort, signedPreview: true },
      });
    }
    if (path === '/api/projects' && method === 'GET')
      return json(res, { projects: listProjects(projectScopeClause(currentUser)) });
    if (path === '/api/projects' && method === 'POST') {
      const input = await body(req);
      const ws = input.workspaceId ? assertWorkspaceEditor(currentUser, input.workspaceId) : ensureUserWorkspace(currentUser);
      const owner = input.workspaceId ? ws.ownerUserId : currentUser?.id;
      return json(
        res,
        newProject(input.title, input.requestId, {
          ownerUserId: owner || null,
          workspaceId: ws?.id || null,
          category: input.category || '',
          tags: input.tags || [],
          description: input.description || '',
        }),
        201,
      );
    }
    if (path === '/api/settings' && method === 'PUT') {
      saveSettings(candidateSettings(await body(req)));
      syncLegacyProviders();
      return json(res, publicSettings());
    }
    if (path === '/api/settings' && method === 'GET')
      return json(res, sanitizeSettingsForRole(publicSettings(), currentUser));
    const connection = path.match(/^\/api\/test\/(chat|coding|image|comfy)$/);
    if (connection && method === 'POST') {
      const kind = connection[1], config = candidateSettings(await body(req));
      const result = ['chat', 'coding'].includes(kind)
        ? await scheduleResource('connection-test:' + id(), [], () => test(kind, config))
        : await test(kind, config);
      return json(res, result);
    }
    if(await handleStudioCatalog(req,res,path))return;
    if (
      (path === '/api/skills' || path === '/api/plugins') &&
      method === 'POST'
    ) {
      const s = settings(),
        input = await body(req);
      let item;
      if (path.endsWith('skills')) {
        const src = String(input.source || '').trim();
        if (!src || src.length > 60000) fail('技能文件为空或过大');
        const name = String(
          input.name ||
            src.match(/^(?:name:\s*|#\s+)(.+)$/m)?.[1] ||
            '自定义技能',
        ).slice(0, 100);
        item = {
          id: id(),
          name,
          description: String(
            input.description || src.match(/^description:\s*(.+)$/m)?.[1] || '',
          ).slice(0, 400),
          source: src,
        };
        s.skills.push(item);
      } else {
        if (!String(input.name || '').trim()) fail('请填写插件名称');
        const addr = endpoint(input.url);
        if (!addr) fail('请填写插件服务地址');
        item = { id: id(), name: input.name.trim().slice(0, 100), url: addr, revision:1, ...(String(input.apiKey||'').trim()?{apiKey:String(input.apiKey).trim().slice(0,5000)}:{}) };
        s.plugins.push(item);
      }
      saveSettings(s);
      const {apiKey,...visibleItem}=item;
      return json(res, {...visibleItem,...(path.endsWith('plugins')?{hasKey:!!apiKey}:{})}, 201);
    }
    const remove = path.match(/^\/api\/(skills|plugins)\/([\w-]+)$/);
    if(remove?.[1]==='plugins'&&method==='PATCH')return json(res,updatePlugin(remove[2],await body(req)));
    if (remove && method === 'DELETE') {
      const s = settings();
      s[remove[1]] = s[remove[1]].filter((i) => i.id !== remove[2]);
      saveSettings(s);
      return json(res, { ok: true });
    }
    const route = path.match(/^\/api\/projects\/([a-f\d-]{36})(?:\/(.*))?$/);
    if (route) {
      const [, k, rest = ''] = route;
      assertProjectAccess(currentUser, k);
      const folder = projectDir(k);
      if (handleAssetApi(req, res, { projectId: k, rest })) return;
      if (await handleWorkflowAssistant(req, res, k, rest)) return;
      if (rest === 'record' && method === 'DELETE') {
        if (migrateWorkflowDrafts(k).length)
          fail('有工作流尚未保存到工作流库，请先在工作流页面保存后再删除项目。', 409);
      }
      if (await handleRecords(req,res,k,rest)) return;
      if (await handleVersionApi(req, res, { projectId: k, rest, previewPort, user: currentUser }))
        return;
      if (await handleProjectSource(req, res, { projectId: k, rest, folder })) return;
      const draft = rest.match(/^drafts\/(chat|image|workflow)$/);
      if (draft && method === 'GET') return json(res, readDraft(k, draft[1]));
      if (draft && method === 'PUT')
        return json(
          res,
          writeDraft(k, draft[1], await body(req, 8 * 1024 * 1024)),
        );
      if (!rest && method === 'PATCH') {
        const input = await body(req);
        if (input.title !== undefined) {
          if (
            typeof input.title !== 'string' ||
            !input.title.trim() ||
            input.title.trim().length > 100
          )
            fail('请填写 1 至 100 字的项目名称');
          db.prepare('UPDATE projects SET title=? WHERE id=?').run(
            input.title.trim(),
            k,
          );
        }
        if (typeof input.category === 'string') {
          db.prepare('UPDATE projects SET category=? WHERE id=?').run(
            input.category.trim().slice(0, 40),
            k,
          );
        }
        if (typeof input.description === 'string') {
          db.prepare('UPDATE projects SET description=? WHERE id=?').run(
            input.description.trim().slice(0, 500),
            k,
          );
        }
        if (Array.isArray(input.tags)) {
          const cleanTags = input.tags
            .map((t) => String(t).trim().slice(0, 24))
            .filter(Boolean)
            .slice(0, 12);
          db.prepare('UPDATE projects SET tagsJson=? WHERE id=?').run(
            JSON.stringify(cleanTags),
            k,
          );
        }
        if (input.coverAssetId === null || typeof input.coverAssetId === 'string') {
          db.prepare('UPDATE projects SET coverAssetId=? WHERE id=?').run(
            input.coverAssetId || null,
            k,
          );
        }
        touch(k);
        return json(res, { ...project(k), sourceRevision: sourceRevision(k) });
      }
      if (!rest && method === 'GET')
        return json(res, { ...project(k,{messageLimit:url.searchParams.has('messageLimit')?Number(url.searchParams.get('messageLimit')):undefined,conversationId:url.searchParams.get('conversationId'),messageScope:url.searchParams.get('messageScope')}), sourceRevision: sourceRevision(k) });
      if (rest === 'requirements' && method === 'PUT') {
        projectDir(k); const input=await body(req);
        if(typeof input.text!=='string'||input.text.length>6000)fail('项目要求最多填写6000字');
        db.prepare('UPDATE projects SET requirements=? WHERE id=?').run(input.text.trim(),k);
        touch(k);return json(res,{text:input.text.trim()});
      }
      if (rest === 'diagnostics' && method === 'GET') {
        const scope = new URL(req.url, 'http://localhost').searchParams.get('scope') || 'source';
        if (!['source', 'draft-source'].includes(scope)) fail('未知源码范围');
        return json(res, await inspectSource(join(projectDir(k), scope)));
      }
      if (rest === 'duplicate' && method === 'POST') {
        const ws = ensureUserWorkspace(currentUser);
        const copied = duplicateProject(k, currentUser, {
          titleSuffix: ' (副本)',
          workspaceId: ws?.id || null,
        });
        return json(res, { project: copied }, 201);
      }
      if (rest === 'uploads' && method === 'POST') {
        checkRateLimit(req, 'project-uploads', 40, 60 * 1000);
        const data = await bytes(req, 32 * 1024 * 1024);
        if (!data.length) fail('上传文件为空');
        assertStorageQuota(currentUser?.id || single('projects', k)?.ownerUserId, data.length);
        const rawFilename = String(req.headers['x-filename'] || '附件');
        let name = rawFilename;
        try {
          name = decodeURIComponent(rawFilename);
        } catch {
          name = rawFilename;
        }
        const createdAsset = addAsset({
          projectId: k,
          buffer: data,
          name,
          mime: (
            req.headers['content-type'] ||
            mime[extname(name)] ||
            'application/octet-stream'
          ).split(';')[0],
          metadata: { kind: 'upload' },
        });
        notifyProject(k);
        return json(res, createdAsset, 201);
      }
      if (rest === 'messages' && method === 'POST') {
        checkRateLimit(req, 'project-messages', 60, 60 * 1000);
        return json(res, submit(k, await body(req)), 202);
      }
      const rerun = rest.match(/^tasks\/([a-f\d-]{36})\/retry$/);
      if (rerun && method === 'POST') {
        const input = await body(req);
        return json(
          res,
          retry(
            k,
            rerun[1],
            input.assetId,
            input.confirmedMissing === true,
            input,
          ),
          202,
        );
      }
      const asset = rest.match(/^assets\/([a-f\d-]{36})$/);
      if (asset && ['GET', 'HEAD'].includes(method)) {
        const a = single('assets', asset[1]);
        if (!a || a.projectId !== k) fail('素材不存在', 404);
        const inline = /^image\/(png|jpeg|gif|webp)$/.test(a.mime);
        return sendFile(req, res, a.path, {
          'Content-Type': inline ? a.mime : 'application/octet-stream',
          'Content-Disposition': namedFile(
            a.name,
            inline ? 'inline' : 'attachment',
          ),
          'Content-Security-Policy': "default-src 'none'; sandbox",
        });
      }
      if (['draft-preview/', 'preview/'].includes(rest) && method === 'GET') {
        const draft = rest === 'draft-preview/';
        const entry = draft
          ? codeDraft(k)?.entry
          : single('projects', k).preview;
        if (!entry) fail('预览尚未生成', 404);
        const signedUrl = buildSignedPreviewUrl({
          kind: draft ? 'd' : 'p',
          projectId: k,
          entry,
          userId: currentUser?.id || '',
        });
        res.writeHead(302, {
          Location: signedUrl,
          'Cache-Control': 'no-store',
        });
        return res.end();
      }
      if (rest === 'preview-token' && method === 'GET') {
        const draft = url.searchParams.get('scope') === 'draft';
        const entry = draft
          ? codeDraft(k)?.entry
          : single('projects', k).preview;
        if (!entry) fail('预览尚未生成', 404);
        return json(res, {
          url: buildSignedPreviewUrl({
            kind: draft ? 'd' : 'p',
            projectId: k,
            entry,
            userId: currentUser?.id || '',
          }),
          entry,
        });
      }
      if (rest === 'download' && method === 'GET') {
        await worker({ op: 'zip', projectDir: folder });
        return sendFile(req, res, join(folder, 'export.zip'), {
          'Content-Disposition': namedFile('moshu-' + k.slice(0, 8) + '.zip'),
        });
      }
    }
    if (path.startsWith('/api/') || !['GET', 'HEAD'].includes(method))
      fail('找不到这个接口', 404);
    const v2Entry = join(publicDir, 'v2', 'index.html');
    const mobileEntry = join(publicDir, 'mobile', 'index.html');
    const mobileMaintEntry = join(publicDir, 'mobile-maintenance.html');
    const hasV2Build = existsSync(v2Entry);
    const hasMobileBuild = existsSync(mobileEntry);
    const hasMobileMaint = existsSync(mobileMaintEntry);
    const mobileMaintenanceOn =
      process.env.MOSHU_MOBILE_MAINTENANCE === '1' ||
      existsSync(join(publicDir, '.mobile-maintenance.flag'));
    const viewParam = url.searchParams.get('view');
    const cookieHeader = String(req.headers.cookie || '');
    const viewCookieMatch = /(?:^|;\s*)moshu_view=(mobile|desktop)(?:;|$)/.exec(cookieHeader);
    const preferredView = viewParam === 'mobile' || viewParam === 'desktop' ? viewParam : viewCookieMatch?.[1] || '';
    const ua = String(req.headers['user-agent'] || '');
    const isMobileUa =
      /Android|iPhone|iPod|Mobile|HarmonyOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) && !/iPad/i.test(ua);
    const rel = decodeURIComponent(path.slice(1)) || 'index.html';
    if (mobileMaintenanceOn && hasMobileMaint) {
      const isMobileRoute = path === '/mobile' || path === '/mobile/' || path.startsWith('/mobile/');
      const isHtmlPageReq = !extname(rel) || path === '/' || path === '/index.html';
      if (isMobileRoute || (isMobileUa && isHtmlPageReq && path !== '/mobile-maintenance.html')) {
        const htmlBuf = readFileSync(mobileMaintEntry);
        res.writeHead(503, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': htmlBuf.length,
          'Cache-Control': 'no-store, no-cache',
          'Retry-After': '600',
          'X-Moshu-Mobile-Maintenance': '1',
          Vary: 'User-Agent',
        });
        return res.end(method === 'HEAD' ? undefined : htmlBuf);
      }
    }
    if (path === '/legacy' || path === '/legacy/') {
      return sendFile(req, res, safeFile(publicDir, 'index.html'), {
        'Cache-Control': 'no-cache',
      });
    }
    if (path === '/mobile' || path === '/mobile/' || path === '/mobile/index.html') {
      if (hasV2Build) {
        res.writeHead(302, {
          Location: '/?view=mobile' + (url.search ? '&' + url.search.slice(1) : ''),
          'Cache-Control': 'no-cache',
          'Set-Cookie': 'moshu_view=mobile; Path=/; Max-Age=2592000; SameSite=Lax',
        });
        return res.end();
      }
      const extraHeaders = { 'Cache-Control': 'no-cache' };
      return sendFile(req, res, safeFile(publicDir, 'mobile/index.html'), extraHeaders);
    }
    if ((path === '/' || path === '/index.html') && hasV2Build) {
      if (viewParam === 'desktop') {
        return sendFile(req, res, v2Entry, {
          'Cache-Control': 'no-cache',
          'Set-Cookie': 'moshu_view=desktop; Path=/; Max-Age=2592000; SameSite=Lax',
          Vary: 'User-Agent',
        });
      }
      if (viewParam === 'mobile') {
        return sendFile(req, res, v2Entry, {
          'Cache-Control': 'no-cache',
          'Set-Cookie': 'moshu_view=mobile; Path=/; Max-Age=2592000; SameSite=Lax',
          Vary: 'User-Agent',
        });
      }
      return sendFile(req, res, v2Entry, {
        'Cache-Control': 'no-cache',
        Vary: 'User-Agent',
      });
    }
    const isHashedBundle = /^(?:v2|mobile)\/assets\/.+[-.][a-z0-9_-]{8,}\.(js|css|woff2|webp|png|svg)$/i.test(rel);
    const isBrandStaticAsset = /^(?:brand\.svg|favicon-jelly\.svg|favicon-32\.png|favicon\.ico|apple-touch-icon\.png|og-gdai\.png|avatar-[a-z-]+\.svg|bento-image-atelier\.jpg)$/i.test(rel);
    const cacheHeader = isHashedBundle
      ? 'public, max-age=31536000, immutable'
      : isBrandStaticAsset
        ? 'public, max-age=604800'
        : 'no-cache';
    try {
      return sendFile(req, res, safeFile(publicDir, rel), {
        'Cache-Control': cacheHeader,
      });
    } catch (staticErr) {
      // SPA History-API fallback for unified v2 app routes (including common human-friendly aliases)
      const isSpaRoute =
        /^\/(?:v2|discover|produce|terms|privacy|ai-disclaimer|auth|login|signin|register|signup|projects|studio|project|resources|assets|files|marketplace|templates|market|capabilities|extensions|skills|plugins|mcp|billing|plans|pricing|support|help|tickets|settings|admin|share|download)(?:\/|$)/.test(
          path,
        );
      if (hasV2Build && isSpaRoute && !extname(rel)) {
        return sendFile(req, res, v2Entry, {
          'Cache-Control': 'no-cache',
        });
      }
      throw staticErr;
    }
  } catch (e) {
    recordMetric({ error: true });
    if (res.headersSent) {
      res.end();
      return;
    }
    json(
      res,
      {
        ok: false,
        error: String(e.message || '应用错误')
          .replace(/sk-[\w-]+/g, '[已隐藏]')
          .slice(0, 850),
      },
      e.status || 400,
    );
  }
});
api.requestTimeout = 0;
api.on('upgrade', (req, socket, head) => {
  if (!originOkay(req)) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  let url;
  try {
    url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  } catch {
    socket.destroy();
    return;
  }
  const auth = resolveSession(req, url);
  if (!auth?.user) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }
  const wsProjMatch = url.pathname.match(/^\/studio\/comfy\/remote\/([^/]+)\//);
  if (wsProjMatch?.[1]) {
    try {
      assertProjectAccess(auth.user, wsProjMatch[1]);
    } catch {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
  }
  if (
    !handleImageUpgrade(req, socket, head, {
      ...settings().comfy,
      comfyUrl: settings().comfy.baseUrl,
      proxyUrl: settings().comfy.proxyUrl,
      projectExists: (k) => {
        try {
          assertProjectAccess(auth.user, k);
          return !!single('projects', k);
        } catch {
          return false;
        }
      },
    })
  )
    socket.destroy();
});
const backgroundCleanupTimer = setInterval(() => {
  try { purgeExpiredSessions(); } catch {}
  try { purgeExpiredSnapshots(); } catch {}
}, 6 * 60 * 60 * 1000);
backgroundCleanupTimer.unref?.();
const startupCleanupTimer = setTimeout(() => {
  try { purgeExpiredSessions(); } catch {}
  try { purgeExpiredSnapshots(); } catch {}
}, 60 * 1000);
startupCleanupTimer.unref?.();
const previewServer = createServer((req, res) => preview(req, res, { mainPort, previewPort })).listen(
  previewPort,
  '127.0.0.1',
);
api.listen(mainPort, '127.0.0.1', () => {
  console.log('果冻AI http://127.0.0.1:' + mainPort);
  startModelPatrol();
  if (mainPort === 4173) {
    startChatBookmarks({ mainPort });
    void importChatBookmarks().catch((error) => {
      if (error.name !== 'MongoServerSelectionError')
        console.warn('旧聊天书签读取失败', error.name);
    });
  }
});
export { api, previewServer };
