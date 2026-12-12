import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { copyFileSync, lstatSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { addAsset, db, fail, newProject, now, project, projectDir, single, tx } from '../store.mjs';
import { body, json, mime, namedFile, safeFile, sendFile } from '../http.mjs';
import { ensureBaseline, getVersion, versionDir } from '../versions.mjs';
import { createPreviewToken, verifyPreviewToken } from '../security/preview-sandbox.mjs';
import { assertProjectAccess, checkRateLimit, ensureUserWorkspace, isAdmin } from '../security/tenant.mjs';
import { runMigrations } from '../db/migrations.mjs';

const uuid = /^[a-f0-9-]{36}$/;
const assetMimes = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/webm',
  'audio/x-wav',
  'audio/mp3',
  'audio/flac',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'text/vtt',
  'application/x-subrip',
  'text/plain',
  'text/markdown',
  'text/html',
  'application/pdf',
]);
const previewExtensions = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.png',
  '.jpeg',
  '.jpg',
  '.webp',
  '.gif',
  '.svg',
  '.woff2',
  '.ico',
  '.mp3',
  '.wav',
  '.ogg',
  '.mp4',
  '.webm',
  '.vtt',
]);

function initialize() {
  runMigrations();
  db.exec(`CREATE TABLE IF NOT EXISTS delivery_share_manifests(
    shareId TEXT PRIMARY KEY REFERENCES project_shares(id) ON DELETE CASCADE,
    manifestJson TEXT NOT NULL
  )`);
}

function snapshotRoot(row) {
  return join(projectDir(row.projectId), 'delivery-shares', row.id);
}

function hashPasscode(raw) {
  if (!raw) return '';
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(raw, salt, 32).toString('hex');
}

function checkPasscode(row, raw) {
  if (!row.passcodeHash) return true;
  if (typeof raw !== 'string' || !raw || raw.length > 128) return false;
  const [salt, expected] = row.passcodeHash.split(':');
  if (!salt || !/^[a-f0-9]{64}$/.test(expected || '')) return false;
  return timingSafeEqual(scryptSync(raw.trim(), salt, 32), Buffer.from(expected, 'hex'));
}

function shareBySlug(slug) {
  initialize();
  const row = db
    .prepare(
      `SELECT s.*, m.manifestJson FROM project_shares s
    LEFT JOIN delivery_share_manifests m ON m.shareId=s.id WHERE s.slug=?`,
    )
    .get(slug);
  if (!row || row.revokedAt) fail('该分享链接不存在或已撤销', 404);
  if (row.expiresAt && row.expiresAt <= now()) fail('该分享链接已过期', 410);
  if (!row.manifestJson) fail('这个旧链接没有明确的公开作品。请创作者重新分享。', 410);
  return { row, manifest: JSON.parse(row.manifestJson) };
}

function shareAccess(row, token) {
  if (!row.passcodeHash) return true;
  const claims = verifyPreviewToken(token);
  return claims?.k === 's' && claims.p === row.slug && claims.v === row.id;
}

function publicFiles(row, manifest, token) {
  const query = token === 'public' ? '' : '?access=' + encodeURIComponent(token);
  return manifest.assets.map(({ id, name, mediaType }) => ({
    id,
    name,
    mime: mediaType,
    url: '/api/public/shares/' + row.slug + '/assets/' + id + query,
  }));
}

// Older delivery snapshots included both downloads and remixing.
function sharePermissions(manifest) {
  const license = manifest.license ?? 'assets';
  return { license, canRemix: license !== 'display', canDownload: license === 'assets' };
}

function publicShareInfo(row) {
  return {
    id: row.id,
    projectId: row.projectId,
    slug: row.slug,
    url: '/share/' + row.slug,
    title: row.title,
    scope: row.scope,
    ...sharePermissions(row.manifestJson ? JSON.parse(row.manifestJson) : { license: 'display' }),
    hasPasscode: Boolean(row.passcodeHash),
    expiresAt: row.expiresAt,
    viewCount: row.viewCount,
    createdAt: row.createdAt,
    revokedAt: row.revokedAt,
    needsRepublish: !row.manifestJson,
  };
}

function assertCanPublish(proj, user) {
  const workspace =
    proj.workspaceId && db.prepare('SELECT ownerUserId FROM workspaces WHERE id=?').get(proj.workspaceId);
  if (!isAdmin(user) && (workspace?.ownerUserId || proj.ownerUserId) !== user.id)
    fail('仅工作区所有者可以管理公开分享', 403);
}

function createShare(proj, user, input) {
  if (input.assetIds !== undefined && (!Array.isArray(input.assetIds) || input.assetIds.length > 40))
    fail('请选择最多 40 个公开作品文件', 422);
  const selected = [...new Set(input.assetIds || [])];
  if (selected.some((assetId) => typeof assetId !== 'string' || !uuid.test(assetId)))
    fail('选择的公开作品无效', 422);
  const assets = selected.map((id) => {
    const asset = single('assets', id);
    if (asset?.projectId !== proj.id) fail('素材不存在', 404);
    const mediaType = asset.mime?.split(';')[0].toLowerCase().trim();
    if (!assetMimes.has(mediaType)) fail('不支持公开此文件类型', 422);
    return { id, name: asset.name, mediaType, path: asset.path };
  });
  const scope = ['preview', 'readonly', 'delivery'].includes(input.scope) ? input.scope : 'preview';
  const license = input.license ?? (scope === 'delivery' ? 'assets' : 'display');
  if (!['display', 'remix', 'assets'].includes(license)) fail('请选择有效的分享权限', 422);
  const version = input.versionId
    ? getVersion(proj.id, input.versionId)
    : scope === 'preview' && !assets.length && proj.preview
      ? ensureBaseline(proj.id)
      : null;
  if (input.versionId && !version?.entry) fail('所选版本没有网页入口', 422);
  if (!assets.length && !version?.entry) fail('请选择要公开的作品或已保存的网页版本', 422);
  const versionFiles = version?.entry
    ? version.files.filter((file) => previewExtensions.has(extname(file).toLowerCase()))
    : [];
  if (version?.entry && !versionFiles.includes(version.entry)) fail('网页版本没有可公开的入口', 422);
  if (typeof input.passcode === 'string' && input.passcode.length > 128) fail('访问口令过长', 422);
  const createdAt = now();
  const days = input.expiresInDays == null ? null : Number(input.expiresInDays);
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 365))
    fail('有效天数应为 1 到 365', 422);
  const row = {
    id: randomUUID(),
    projectId: proj.id,
    ownerUserId: user.id,
    slug: randomBytes(12).toString('base64url'),
    title:
      String(input.title || proj.title)
        .trim()
        .slice(0, 100) || '项目交付',
    scope,
    passcodeHash: hashPasscode(typeof input.passcode === 'string' ? input.passcode.trim() : ''),
    expiresAt: days === null ? null : new Date(Date.now() + days * 86400 * 1000).toISOString(),
    createdAt,
    viewCount: 0,
    revokedAt: null,
    manifestJson: null,
  };
  const manifest = {
    license,
    authorName: user.displayName || user.username || '果冻AI 创作者',
    assets: assets.map(({ id, name, mediaType }) => ({ id, name, mediaType })),
    htmlAssetId: assets.find((asset) => asset.mediaType === 'text/html')?.id || null,
    version: version?.entry ? { id: version.id, entry: version.entry, files: versionFiles } : null,
  };
  const root = snapshotRoot(row);
  let contentBytes = 0;
  function copy(source, destination) {
    const stat = lstatSync(source, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.isSymbolicLink()) fail('所选作品文件不存在', 404);
    contentBytes += stat.size;
    if (contentBytes > 80 * 1024 * 1024) fail('单次公开作品总大小不能超过 80 MiB', 413);
    mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
    copyFileSync(source, destination);
  }
  try {
    for (const asset of assets) copy(asset.path, join(root, 'assets', asset.id));
    if (manifest.version) {
      const source = join(versionDir(proj.id, manifest.version.id), 'source');
      for (const file of versionFiles) copy(safeFile(source, file), join(root, 'website', file));
    }
    row.manifestJson = JSON.stringify(manifest);
    tx(() => {
      db.prepare(
        `INSERT INTO project_shares(id,projectId,ownerUserId,slug,title,scope,passcodeHash,expiresAt,viewCount,revokedAt,createdAt)
        VALUES(?,?,?,?,?,?,?,?,0,NULL,?)`,
      ).run(
        row.id,
        row.projectId,
        row.ownerUserId,
        row.slug,
        row.title,
        scope,
        row.passcodeHash,
        row.expiresAt,
        row.createdAt,
      );
      db.prepare('INSERT INTO delivery_share_manifests VALUES(?,?)').run(row.id, row.manifestJson);
    });
  } catch (err) {
    rmSync(root, { recursive: true, force: true });
    throw err;
  }
  return publicShareInfo(row);
}

function cloneShare(row, manifest, user) {
  const workspace = ensureUserWorkspace(user);
  return tx(() => {
    const created = newProject(row.title + ' (复刻)', undefined, {
      ownerUserId: user.id,
      workspaceId: workspace?.id || null,
    });
    const source = snapshotRoot(row);
    for (const asset of manifest.assets) {
      addAsset({
        projectId: created.id,
        name: asset.name,
        mime: asset.mediaType,
        buffer: readFileSync(safeFile(join(source, 'assets'), asset.id)),
      });
    }
    const webRoot = join(projectDir(created.id), 'source');
    if (manifest.version) {
      for (const file of manifest.version.files) {
        const destination = join(webRoot, file);
        mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
        copyFileSync(safeFile(join(source, 'website'), file), destination);
      }
    } else if (manifest.htmlAssetId) {
      mkdirSync(webRoot, { recursive: true, mode: 0o700 });
      copyFileSync(safeFile(join(source, 'assets'), manifest.htmlAssetId), join(webRoot, 'index.html'));
    }
    const entry = manifest.version?.entry || (manifest.htmlAssetId ? 'index.html' : null);
    if (entry) db.prepare('UPDATE projects SET preview=? WHERE id=?').run(entry, created.id);
    const studio = entry
      ? 'code'
      : manifest.assets.some((a) => a.mediaType.startsWith('audio/'))
        ? 'speech'
        : manifest.assets.some((a) => a.mediaType.startsWith('image/'))
          ? 'image'
          : 'files';
    return { project: project(created.id), studio };
  });
}

export async function handleDeliveryShares(req, res, url, auth) {
  const publicRoute = url.pathname.match(/^\/api\/public\/shares\/([A-Za-z0-9_-]{6,48})(?:\/(.*))?$/);
  if (publicRoute) {
    const [, slug, action = ''] = publicRoute;
    const { row, manifest } = shareBySlug(slug);
    if (!action && ['GET', 'POST'].includes(req.method)) {
      const raw = req.method === 'POST' ? (await body(req, 4096)).passcode : '';
      if (row.passcodeHash && req.method === 'POST')
        checkRateLimit(req, 'share-unlock:' + slug, 15, 10 * 60 * 1000);
      if (!checkPasscode(row, raw)) {
        json(res, { locked: true, slug, title: row.title, scope: row.scope });
        return true;
      }
      const token = row.passcodeHash
        ? createPreviewToken({ kind: 's', projectId: slug, versionId: row.id })
        : 'public';
      const entry = manifest.version?.entry || (manifest.htmlAssetId ? 'index.html' : '');
      const previewUrl = entry
        ? '/api/public/shares/' +
          slug +
          '/preview/' +
          token +
          '/' +
          entry.split('/').map(encodeURIComponent).join('/')
        : null;
      const files = publicFiles(row, manifest, token);
      const images = files.filter((asset) => asset.mime.startsWith('image/'));
      const audio = files.filter((asset) => asset.mime.startsWith('audio/'));
      const videos = files.filter((asset) => asset.mime.startsWith('video/'));
      db.prepare('UPDATE project_shares SET viewCount=viewCount+1 WHERE id=?').run(row.id);
      json(res, {
        locked: false,
        authorName: manifest.authorName,
        files,
        images,
        audio,
        videos,
        share: {
          slug,
          title: row.title,
          scope: row.scope,
          ...sharePermissions(manifest),
          viewCount: row.viewCount + 1,
          createdAt: row.createdAt,
          expiresAt: row.expiresAt,
        },
        project: {
          title: row.title,
          description: '',
          updatedAt: row.createdAt,
          previewUrl,
          assetsCount: files.length,
          files,
          images,
          audio,
          videos,
        },
      });
      return true;
    }
    if (action === 'remix' && req.method === 'POST') {
      if (!auth?.user) fail('请先登录果冻AI 账号后再复刻项目', 401);
      if (!sharePermissions(manifest).canRemix) fail('作者仅允许查看作品', 403);
      checkRateLimit(req, 'share-remix:' + slug, 15, 10 * 60 * 1000);
      if (!checkPasscode(row, (await body(req, 4096)).passcode)) fail('访问口令不正确', 403);
      json(res, cloneShare(row, manifest, auth.user), 201);
      return true;
    }
    const assetRoute = action.match(/^assets\/([a-f0-9-]{36})$/);
    const previewRoute = action.match(/^preview\/([A-Za-z0-9_.-]+)\/(.+)$/);
    if (assetRoute && ['GET', 'HEAD'].includes(req.method)) {
      const asset = manifest.assets.find(({ id }) => id === assetRoute[1]);
      if (!asset) fail('素材不存在', 404);
      if (!shareAccess(row, url.searchParams.get('access'))) fail('请先输入访问口令', 403);
      const download = url.searchParams.has('download');
      const { canDownload } = sharePermissions(manifest);
      if (download && !canDownload) fail('作者未开放原文件下载', 403);
      const inline = !download && /^(?:image|audio|video)\//.test(asset.mediaType);
      if (!inline && !canDownload && req.headers['sec-fetch-mode'] === 'navigate')
        fail('请在分享页预览作品', 403);
      sendFile(req, res, safeFile(join(snapshotRoot(row), 'assets'), asset.id), {
        'Content-Type': inline ? asset.mediaType : canDownload ? 'application/octet-stream' : 'text/plain; charset=utf-8',
        'Content-Disposition': namedFile(asset.name, inline || !canDownload ? 'inline' : 'attachment'),
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      });
      return true;
    }
    if (previewRoute && ['GET', 'HEAD'].includes(req.method)) {
      const [, token, raw] = previewRoute;
      if (!shareAccess(row, token)) fail('请先输入访问口令', 403);
      let path;
      try {
        path = decodeURIComponent(raw);
      } catch {
        fail('文件不存在', 404);
      }
      const root = snapshotRoot(row);
      const file = manifest.version?.files.includes(path)
        ? safeFile(join(root, 'website'), path)
        : !manifest.version && manifest.htmlAssetId && path === 'index.html'
          ? safeFile(join(root, 'assets'), manifest.htmlAssetId)
          : null;
      if (!file) fail('文件不存在', 404);
      const scheme =
        String(req.headers['x-forwarded-proto'] || 'http')
          .split(',')[0]
          .trim() === 'https'
          ? 'https'
          : 'http';
      const base =
        new URL(scheme + '://' + req.headers.host).origin +
        '/api/public/shares/' +
        slug +
        '/preview/' +
        token +
        '/';
      sendFile(req, res, file, {
        'Content-Type': mime[extname(path).toLowerCase()] || 'application/octet-stream',
        'Content-Security-Policy': [
          'sandbox allow-scripts',
          "default-src 'none'",
          "frame-ancestors 'self'",
          "base-uri 'none'",
          "form-action 'none'",
          `script-src 'unsafe-inline' ${base}`,
          `style-src 'unsafe-inline' ${base}`,
          `img-src data: ${base}`,
          `font-src data: ${base}`,
          `media-src data: blob: ${base}`,
        ].join('; '),
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
      });
      return true;
    }
    fail('该分享页面不存在', 404);
  }
  const projectRoute = url.pathname.match(/^\/api\/projects\/([a-f0-9-]{36})\/shares(?:\/([a-f0-9-]{36}))?$/);
  if (!projectRoute) return false;
  initialize();
  const [, projectId, shareId] = projectRoute;
  const proj = assertProjectAccess(auth?.user, projectId);
  assertCanPublish(proj, auth.user);
  if (!shareId && req.method === 'GET') {
    const rows = db
      .prepare(
        `SELECT s.*, m.manifestJson FROM project_shares s
      LEFT JOIN delivery_share_manifests m ON m.shareId=s.id WHERE s.projectId=? ORDER BY s.createdAt DESC`,
      )
      .all(projectId);
    json(res, { shares: rows.map(publicShareInfo) });
    return true;
  }
  if (!shareId && req.method === 'POST') {
    checkRateLimit(req, 'publish:' + projectId, 25, 60 * 60 * 1000);
    json(res, { share: createShare(proj, auth.user, await body(req, 16384)) }, 201);
    return true;
  }
  if (shareId && req.method === 'DELETE') {
    db.prepare('UPDATE project_shares SET revokedAt=? WHERE id=? AND projectId=?').run(
      now(),
      shareId,
      projectId,
    );
    json(res, { ok: true });
    return true;
  }
  fail('分享操作不可用', 405);
}
