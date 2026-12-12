import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { addAsset, db, fail, newProject, projectDir, project, tx } from '../store.mjs';
import { body, json } from '../http.mjs';
import { ensureUserWorkspace, isAdmin } from '../security/tenant.mjs';
import { handleDeliveryShares } from './delivery-sharing.mjs';
import { writeDraft } from '../drafts.mjs';
import {
  fileContent, getOwnTemplate, getPublicMarketplaceItem, listMarketplaceItems, pendingTemplates,
  reviewTemplate, saveTemplate, serveSubmissionFile, withdrawTemplate,
} from './marketplace-submissions.mjs';

export { getPublicMarketplaceItem, listMarketplaceItems, listPublicMarketplaceItems } from './marketplace-submissions.mjs';

function seedStarterFiles(projectId, files) {
  const resolvedRoot = resolve(join(projectDir(projectId), 'source'));
  mkdirSync(resolvedRoot, { recursive: true });
  let entry = '';
  for (const [rel, content] of Object.entries(files)) {
    if (!rel.trim() || rel.includes('\0') || rel.includes('\\') || rel.includes(':') || rel.includes('..') || rel.startsWith('/')) continue;
    const full = resolve(resolvedRoot, ...rel.split('/'));
    if (!full.startsWith(resolvedRoot + sep)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, String(content), 'utf8');
    if (!entry && /\.html?$/i.test(rel)) entry = rel;
  }
  if (entry) db.prepare('UPDATE projects SET preview=? WHERE id=?').run(entry, projectId);
}

export function remixMarketplaceItem(itemId, user, input = {}) {
  let template = input.original === true ? getOwnTemplate(itemId, user) : getPublicMarketplaceItem(itemId);
  // Older clients did not mark personal templates. Never substitute a withdrawn or pending submission.
  if (!template && input.original === undefined) {
    const own = getOwnTemplate(itemId, user);
    if (own?.reviewState === 'private') template = own;
  }
  if (!template) fail('找不到可用的模板。', 404);
  if (!template.canRemix) fail('作者仅授权展示此作品。', 403);
  const { payload } = template;
  if (input.prompt !== undefined) {
    if (!payload.prompt || typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 12000)
      fail('请修改已授权的提示词，最多 12000 字。', 422);
    payload.prompt = input.prompt.trim();
  }
  const copyFiles = template.license === 'assets' || Boolean(template.authorId);
  const ws = ensureUserWorkspace(user);
  return tx(() => {
    const created = newProject(template.title, undefined, {
      ownerUserId: user.id, workspaceId: ws?.id || null,
      category: template.category || '', description: template.summary || '',
    });
    if (copyFiles) {
      for (const file of template.files) {
        addAsset({ projectId: created.id, name: file.name, mime: file.mime, buffer: fileContent(template.id, file.id) });
      }
    }
    if (payload.starterFiles && typeof payload.starterFiles === 'object') {
      seedStarterFiles(created.id, payload.starterFiles);
    }
    if (payload.prompt) {
      const draftKind = template.kind === 'image' ? 'image' : 'chat';
      writeDraft(created.id, draftKind, {
        revision: 0,
        data: draftKind === 'image'
          ? { prompt: payload.prompt, negativePrompt: payload.negativePrompt || '', ratio: payload.ratio || '1:1', style: payload.style || '' }
          : { text: payload.prompt, mode: template.kind === 'code' ? 'code' : 'auto' },
      });
    }
    db.prepare('UPDATE marketplace_items SET remixCount = remixCount + 1 WHERE id=? AND authorId IS NOT ?')
      .run(template.id, user.id);
    return {
      project: project(created.id),
      studio: copyFiles && template.files.length && !payload.prompt ? 'files' : payload.studio || template.kind || 'chat',
      template,
    };
  });
}

export async function handleMarketplaceAndSharingApi(req, res, url, auth) {
  const path = url.pathname;
  const method = req.method;
  if (await handleDeliveryShares(req, res, url, auth)) return true;
  const file = path.match(/^\/api\/(?:public\/)?marketplace\/([a-zA-Z0-9_-]+)\/files\/([a-f0-9-]{36})$/);
  if (file && ['GET', 'HEAD'].includes(method)) {
    serveSubmissionFile(req, res, url, file[1], file[2], auth?.user);
    return true;
  }
  const publicItem = path.match(/^\/api\/public\/marketplace(?:\/([a-zA-Z0-9_-]+))?$/);
  if (publicItem && method === 'GET') {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (publicItem[1]) {
      const item = getPublicMarketplaceItem(publicItem[1]);
      if (!item) fail('作品暂未公开或已撤回。', 404);
      json(res, { item });
    } else {
      json(res, listMarketplaceItems(url.searchParams, null));
    }
    return true;
  }
  const user = auth?.user;
  if (!user) return false;
  if (path === '/api/admin/template-reviews') {
    if (!isAdmin(user)) fail('需要管理员权限。', 403);
    if (method === 'GET') {
      json(res, { items: pendingTemplates() });
    } else if (method === 'POST') {
      reviewTemplate(await body(req, 4096), user);
      json(res, { ok: true });
    } else fail('无效操作。', 405);
    return true;
  }
  if (path === '/api/marketplace' && method === 'GET') {
    json(res, listMarketplaceItems(url.searchParams, user));
    return true;
  }
  if (path === '/api/marketplace' && method === 'POST') {
    json(res, { item: saveTemplate(await body(req), user) }, 201);
    return true;
  }
  const route = path.match(/^\/api\/marketplace\/([a-zA-Z0-9_-]+)(?:\/(remix|withdraw))?$/);
  if (!route) return false;
  const [, id, action] = route;
  if (method === 'POST' && action === 'remix') {
    json(res, remixMarketplaceItem(id, user, await body(req, 65536)), 201);
  } else if (method === 'POST' && action === 'withdraw') {
    json(res, { item: withdrawTemplate(id, user, (await body(req, 4096)).reviewRevision) });
  } else if (!action && method === 'PATCH') {
    json(res, { item: saveTemplate(await body(req), user, id) });
  } else if (!action && method === 'DELETE') {
    const own = getOwnTemplate(id, user);
    if (!own || own.id !== id) fail('仅作者可删除原稿。', 403);
    if (['pending', 'approve'].includes(own.reviewState)) fail('请先撤回投稿，再删除原稿。', 409);
    db.prepare('DELETE FROM marketplace_items WHERE id=? AND authorId=?').run(id, user.id);
    json(res, { ok: true });
  } else return false;
  return true;
}
