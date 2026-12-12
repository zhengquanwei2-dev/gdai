import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, fail, projectDir, single, codeDraft } from '../store.mjs';
import { getVersion, versionDir } from '../versions.mjs';
import { safeFile, sendFile } from '../http.mjs';

let cachedSigningSecret = null;

function signingSecret() {
  if (cachedSigningSecret) return cachedSigningSecret;
  if (process.env.MOSHU_PREVIEW_SECRET) {
    cachedSigningSecret = Buffer.from(process.env.MOSHU_PREVIEW_SECRET, 'utf8');
    return cachedSigningSecret;
  }
  const secretPath = join(dataDir, 'preview-signing.key');
  if (!existsSync(secretPath)) {
    writeFileSync(secretPath, randomBytes(32), { mode: 0o600 });
  }
  cachedSigningSecret = readFileSync(secretPath);
  return cachedSigningSecret;
}

/**
 * Issues an HMAC-SHA256 signed short-lived token scoped strictly to one
 * project (and optional version/draft). Works identically over HTTP localhost
 * and remote HTTPS reverse-proxy deployments without exposing raw project IDs.
 */
export function createPreviewToken({
  kind = 'p',
  projectId,
  versionId = '',
  userId = '',
  ttlSeconds = 3600,
}) {
  const payload = {
    k: kind,
    p: projectId,
    ...(versionId ? { v: versionId } : {}),
    ...(userId ? { u: userId } : {}),
    exp: Math.floor(Date.now() / 1000) + Math.max(60, Math.min(86400, ttlSeconds)),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', signingSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyPreviewToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = createHmac('sha256', signingSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed?.p || !['p', 'd', 'v', 's'].includes(parsed.k)) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildSignedPreviewUrl({ kind = 'p', projectId, versionId = '', entry, userId = '' }) {
  const token = createPreviewToken({ kind, projectId, versionId, userId });
  const encodedEntry = String(entry || 'index.html')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  return `/preview/${kind}/${token}/${encodedEntry}`;
}

/**
 * Handles GET/HEAD /preview/(p|d|v)/<signed-token>/<relative-path> directly on
 * the main server origin (HTTPS-safe!) with strict sandboxed CSP isolation.
 */
export function handleSignedPreview(req, res, url) {
  const m = url.pathname.match(/^\/preview\/(p|d|v)\/([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\/(.*)$/);
  if (!m) return false;
  if (!['GET', 'HEAD'].includes(req.method)) fail('预览仅支持读取请求', 405);

  const [, kind, token, relativeRaw] = m;
  const claims = verifyPreviewToken(token);
  if (!claims || claims.k !== kind || !claims.u) {
    fail('预览令牌无效或已过期，请刷新预览。', 403);
  }

  const projectId = claims.p;
  const versionId = claims.v || '';

  const entry =
    kind === 'v'
      ? getVersion(projectId, versionId).entry
      : kind === 'd'
        ? codeDraft(projectId)?.entry
        : single('projects', projectId)?.preview;

  if (!entry) fail('尚无可预览网页', 404);

  const rootDir =
    kind === 'v'
      ? join(versionDir(projectId, versionId), 'source')
      : join(projectDir(projectId), kind === 'd' ? 'draft-source' : 'source');

  let decodedRel = '';
  try {
    decodedRel = decodeURIComponent(relativeRaw || '');
  } catch {
    fail('预览路径无效', 400);
  }

  const file = safeFile(rootDir, decodedRel || entry);
  const proto = String(req.headers['x-forwarded-proto'] || (req.socket?.encrypted ? 'https' : 'http')).split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1').split(',')[0].trim();
  const fullPrefix = `${proto}://${host}/preview/${kind}/${token}/`;
  const policy = [
    'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads',
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' ${fullPrefix}`,
    `style-src 'unsafe-inline' ${fullPrefix}`,
    `img-src data: blob: ${fullPrefix}`,
    `font-src data: ${fullPrefix}`,
    `media-src data: blob: ${fullPrefix}`,
    `connect-src ${fullPrefix}`,
    "base-uri 'self'",
    "frame-ancestors 'self'",
  ].join('; ');

  sendFile(req, res, file, {
    'Content-Security-Policy': policy,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  return true;
}
