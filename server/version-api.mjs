import { join } from 'node:path';
import { body, json, namedFile, sendFile } from './http.mjs';
import { worker } from './providers.mjs';
import { handleProjectSource } from './project-source.mjs';
import { fail } from './store.mjs';
import {
  getVersion,
  restoreVersion,
  versionDir,
  versionList,
} from './versions.mjs';
import { buildSignedPreviewUrl } from './security/preview-sandbox.mjs';

const archives = new Map();
export async function handleVersionApi(
  req,
  res,
  { projectId, rest, previewPort, user },
) {
  if (rest === 'versions' && req.method === 'GET') {
    json(res, { versions: versionList(projectId) });
    return true;
  }
  const match =
    /^versions\/([a-f\d-]{36})\/(preview\/|download|restore|source(?:\/.*)?)$/.exec(
      rest,
    );
  if (!match) return false;
  const [, vid, action] = match;
  const version = getVersion(projectId, vid);
  if (req.method === 'GET' && action === 'preview/') {
    if (!version.entry) fail('此版本没有网页入口', 404);
    const signedUrl = buildSignedPreviewUrl({
      kind: 'v',
      projectId,
      versionId: vid,
      entry: version.entry,
      userId: user?.id || '',
    });
    res.writeHead(302, {
      Location: signedUrl,
      'Cache-Control': 'no-store',
    });
    res.end();
    return true;
  }
  const folder = versionDir(projectId, vid);
  if (req.method === 'GET' && action === 'download') {
    let work = archives.get(vid);
    if (!work) {
      work = worker({ op: 'zip', projectDir: folder }).finally(() =>
        archives.delete(vid),
      );
      archives.set(vid, work);
    }
    await work;
    sendFile(req, res, join(folder, 'export.zip'), {
      'Content-Disposition': namedFile('moshu-v' + version.number + '.zip'),
      'Cache-Control': 'no-store',
    });
    return true;
  }
  if (req.method === 'GET' && action.startsWith('source'))
    return handleProjectSource(req, res, { rest: action, folder });
  if (req.method === 'POST' && action === 'restore') {
    const data = await body(req);
    json(res, restoreVersion(projectId, vid, data.requestId), 201);
    return true;
  }
  return false;
}
