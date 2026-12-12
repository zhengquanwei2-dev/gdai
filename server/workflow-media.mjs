import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, fail } from './store.mjs';

const root = join(dataDir, 'workflow-media');
const digestPattern = /^[a-f0-9]{64}$/;
export function workflowMediaPath(digest) {
  if (!digestPattern.test(digest || '')) fail('工作流素材不存在', 404);
  return join(root, digest.slice(0, 2), digest);
}
export function persistWorkflowMedia(buffer) {
  const digest = createHash('sha256').update(buffer).digest('hex');
  const path = workflowMediaPath(digest);
  mkdirSync(join(root, digest.slice(0, 2)), { recursive: true });
  if (!existsSync(path)) {
    const temporary = path + '.' + process.pid + '.tmp';
    writeFileSync(temporary, buffer, { mode: 0o600 });
    renameSync(temporary, path);
  }
  return { blob: digest, size: buffer.length };
}
export function verifyWorkflowMedia(file) {
  let size;
  try { size = statSync(workflowMediaPath(file.blob)).size; }
  catch { fail('工作流独立素材已缺失，请重新导入或补选。', 404); }
  if (size !== file.size) fail('工作流素材不完整，请重新导入。', 409);
  return file;
}
export function readWorkflowMedia(file) {
  verifyWorkflowMedia(file);
  return readFileSync(workflowMediaPath(file.blob));
}
