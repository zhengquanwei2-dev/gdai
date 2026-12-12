const cache = new Map();
const prefix = 'moshu:source-reading:v1:';

export function readSourceMemory(projectId, storage = globalThis.sessionStorage) {
  if (cache.has(projectId)) return cache.get(projectId);
  let value;
  try { value = JSON.parse(storage?.getItem(prefix + projectId) || 'null'); } catch {}
  const memory = value && typeof value === 'object'
    ? { branch: value.branch === 'draft' ? 'draft' : 'source', branches: value.branches || {}, files: value.files || {} }
    : { branch: 'source', branches: {}, files: {} };
  cache.set(projectId, memory);
  return memory;
}

export function saveSourceMemory(projectId, memory, storage = globalThis.sessionStorage) {
  if (!projectId || !memory) return;
  cache.set(projectId, memory);
  // Bound the journal; it stores reading coordinates, never source file contents.
  const entries = Object.entries(memory.files).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 100);
  memory.files = Object.fromEntries(entries);
  try { storage?.setItem(prefix + projectId, JSON.stringify(memory)); } catch {}
}

export function sourceChange(previous, next) {
  if (previous === next) return null;
  let from = 0, oldEnd = previous.length, newEnd = next.length;
  while (from < oldEnd && from < newEnd && previous[from] === next[from]) from++;
  while (oldEnd > from && newEnd > from && previous[oldEnd - 1] === next[newEnd - 1]) { oldEnd--; newEnd--; }
  return { from, to: oldEnd, insert: next.slice(from, newEnd) };
}

export function mapSourcePosition(position, change, length) {
  if (!change) return Math.min(length, Math.max(0, position || 0));
  const value = position <= change.from ? position : position >= change.to
    ? position + change.insert.length - (change.to - change.from)
    : change.from + Math.min(position - change.from, change.insert.length);
  return Math.min(length, Math.max(0, value));
}
