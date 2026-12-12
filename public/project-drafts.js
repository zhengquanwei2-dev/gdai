// The browser journal covers the interval between an edit and the server acknowledgement.
const open = new Map();
const writer = crypto.randomUUID();
function display(slot, message) {
  slot.status = message;
  const el = document.querySelector('[data-draft-status]');
  if (el?.dataset.draftStatus === slot.path) {
    el.textContent = message;
    el.dataset.conflict = slot.conflict ? 'yes' : '';
  }
}
function journal(slot) {
  try {
    if (slot.dirty)
      localStorage.setItem(
        slot.key,
        JSON.stringify({
          data: slot.data,
          revision: slot.revision,
          time: Date.now(),
        }),
      );
    else localStorage.removeItem(slot.key);
  } catch {
    /* Large drafts are still written to the project database. */
  }
}
function previous(prefix) {
  const list = [];
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix)) {
        try {
          list.push({ key, ...JSON.parse(localStorage.getItem(key)) });
        } catch {}
      }
  } catch {}
  return list.sort((a, b) => b.time - a.time);
}
export async function openDraft(path, api) {
  let slot = open.get(path);
  if (slot?.dirty || slot?.running) return slot;
  const remote = await api(path);
  if (open.get(path)?.dirty) return open.get(path);
  const prefix = 'moshu:pending-draft:' + path + ':';
  slot = {
    path,
    api,
    key: prefix + writer,
    ...remote,
    dirty: false,
    status: remote.data ? '草稿已保存' : '',
  };
  open.set(path, slot);
  const [pending] = previous(prefix);
  if (pending) {
    slot.key = pending.key;
    if (JSON.stringify(pending.data) === JSON.stringify(remote.data)) {
      journal(slot);
    } else {
      slot.data = pending.data;
      slot.dirty = true;
      slot.revision = pending.revision;
      slot.conflict = pending.revision !== remote.revision;
      if (slot.conflict) display(slot, '草稿有另一个版本 · 选择保留');
      else void flush(slot);
    }
  }
  return slot;
}
export function saveDraft(slot, data) {
  if (!slot) return;
  if (JSON.stringify(slot.data) === JSON.stringify(data)) return;
  slot.data = structuredClone(data);
  slot.dirty = true;
  journal(slot);
  if (slot.conflict) return;
  display(slot, '正在保存草稿…');
  clearTimeout(slot.timer);
  slot.timer = setTimeout(() => flush(slot), 180);
}
export async function flush(slot) {
  if (!slot?.dirty || slot.conflict || slot.running) return;
  clearTimeout(slot.timer);
  slot.running = true;
  try {
    while (slot.dirty) {
      const submitted = slot.data;
      const saved = await slot.api(slot.path, {
        method: 'PUT',
        body: { data: submitted, revision: slot.revision },
      });
      slot.revision = saved.revision;
      slot.dirty = slot.data !== submitted;
      journal(slot);
    }
    display(slot, '草稿已保存');
  } catch (err) {
    if (err.status === 409) {
      let remote;
      try {
        remote = await slot.api(slot.path);
      } catch {
        display(slot, '草稿待同步 · 点击重试');
        return;
      }
      if (JSON.stringify(remote.data) === JSON.stringify(slot.data)) {
        slot.revision = remote.revision;
        slot.dirty = false;
        journal(slot);
        display(slot, '草稿已保存');
      } else {
        slot.conflict = true;
        display(slot, '草稿有另一个版本 · 选择保留');
      }
    } else display(slot, '草稿待同步 · 点击重试');
  } finally {
    slot.running = false;
  }
}
export async function resolveDraft(path, useLocal) {
  const slot = open.get(path);
  if (!slot) return;
  if (!slot.conflict) return flush(slot);
  const remote = await slot.api(path);
  slot.conflict = false;
  slot.revision = remote.revision;
  if (useLocal) {
    journal(slot);
    await flush(slot);
  } else {
    slot.data = remote.data;
    slot.dirty = false;
    journal(slot);
    display(slot, '草稿已保存');
  }
}
export function showStatus(slot) {
  if (slot) display(slot, slot.status);
}
export function flushDrafts() {
  for (const slot of open.values()) void flush(slot);
}
addEventListener('pagehide', flushDrafts);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushDrafts();
});
