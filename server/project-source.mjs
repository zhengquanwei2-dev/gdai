import {
  existsSync,
  readdirSync,
  statSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  unlinkSync,
} from 'node:fs';
import { join, dirname, extname, resolve, sep } from 'node:path';
import { safeFile, json, body } from './http.mjs';
import { db, fail, touch, single } from './store.mjs';

const textExtensions = new Set(
  '.html .htm .css .scss .js .mjs .cjs .ts .tsx .jsx .vue .svelte .json .md .txt .csv .yaml .yml .xml .svg .py .sql .sh .toml .go .rs .java .c .cpp .h .php .rb'.split(
    ' ',
  ),
);
function visible(name) {
  return (
    !name.startsWith('.') && !['node_modules', '__pycache__'].includes(name)
  );
}

function safeTargetPath(root, relative) {
  const parts = String(relative || '')
    .replace(/\\/g, '/')
    .split('/')
    .filter(Boolean);
  if (!parts.length || parts.some((p) => p === '..' || p === '.' || !visible(p))) {
    fail('文件路径不合法', 400);
  }
  const cleanRel = parts.join('/');
  const resolvedRoot = resolve(root);
  const full = resolve(resolvedRoot, cleanRel);
  if (!full.startsWith(resolvedRoot + sep)) {
    fail('路径越界', 400);
  }
  return { cleanRel, full };
}

export async function handleProjectSource(req, res, { projectId, rest, folder }) {
  const match = /^(source|draft-source)(?:\/(.*))?$/.exec(rest);
  if (!match) return false;
  const scope = match[1];
  const root = join(folder, scope);
  if (existsSync(root) && lstatSync(root).isSymbolicLink())
    fail('找不到项目源码', 404);

  if (req.method === 'GET') {
    if (!match[2]) {
      const files = [];
      function walk(dir, prefix) {
        for (const item of readdirSync(dir, { withFileTypes: true })) {
          if (!visible(item.name) || item.isSymbolicLink()) continue;
          const p = prefix + item.name;
          if (item.isDirectory()) walk(join(dir, item.name), p + '/');
          else if (item.isFile()) {
            const st = statSync(join(dir, item.name));
            files.push({
              path: p,
              size: st.size,
              text: textExtensions.has(extname(p).toLowerCase()),
            });
          }
        }
      }
      if (existsSync(root)) walk(root, '');
      json(res, {
        files: files.sort((a, b) => a.path.localeCompare(b.path, 'zh-CN')),
      });
    } else {
      const relative = decodeURIComponent(match[2]);
      if (relative.split('/').some((part) => !visible(part)))
        fail('文件不存在', 404);
      const file = safeFile(root, relative);
      if (!textExtensions.has(extname(file).toLowerCase()))
        fail('这是二进制文件，请下载源码查看', 415);
      if (statSync(file).size > 1024 * 1024)
        fail('文件较大，请下载源码查看', 413);
      json(res, { path: relative, content: readFileSync(file, 'utf8') });
    }
    return true;
  }

  if (req.method === 'PUT' && scope === 'source' && match[2]) {
    const relative = decodeURIComponent(match[2]);
    const { cleanRel, full } = safeTargetPath(root, relative);
    if (!textExtensions.has(extname(cleanRel).toLowerCase())) {
      fail('仅支持编辑文本源码文件', 415);
    }
    const input = await body(req, 2 * 1024 * 1024);
    const content = typeof input?.content === 'string' ? input.content : '';
    mkdirSync(dirname(full), { recursive: true });
    if (input?.createOnly !== undefined && typeof input.createOnly !== 'boolean') fail('创建选项无效',400);
    try {
      writeFileSync(full, content, { encoding: 'utf8', flag: input?.createOnly ? 'wx' : 'w' });
    } catch (error) {
      if (input?.createOnly && error.code === 'EEXIST') fail('该源码文件已存在',409);
      throw error;
    }
    if (projectId) {
      const proj = single('projects', projectId);
      if (proj && (cleanRel === 'index.html' || (!proj.preview && cleanRel.endsWith('.html')))) {
        db.prepare('UPDATE projects SET preview=? WHERE id=?').run(cleanRel, projectId);
      }
      touch(projectId);
    }
    json(res, {
      path: cleanRel,
      size: Buffer.byteLength(content, 'utf8'),
    });
    return true;
  }

  if (req.method === 'DELETE' && scope === 'source' && match[2]) {
    const relative = decodeURIComponent(match[2]);
    const { cleanRel, full } = safeTargetPath(root, relative);
    if (!existsSync(full) || !statSync(full).isFile()) {
      fail('文件不存在', 404);
    }
    unlinkSync(full);
    if (projectId) touch(projectId);
    json(res, { ok: true, path: cleanRel });
    return true;
  }

  return false;
}
