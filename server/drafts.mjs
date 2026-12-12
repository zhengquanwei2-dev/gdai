import { db, fail, tx } from './store.mjs';

export function readDraft(projectId, kind) {
  const row = db
    .prepare(
      'SELECT revision,data FROM project_drafts WHERE projectId=? AND kind=?',
    )
    .get(projectId, kind);
  return row
    ? { revision: row.revision, data: JSON.parse(row.data) }
    : { revision: 0, data: null };
}

export function writeDraft(projectId, kind, { data, revision }) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    fail('草稿内容或版本无效');
  return tx(() => {
    if (readDraft(projectId, kind).revision !== revision)
      fail('另一窗口已更新这份草稿', 409);
    const next = revision + 1;
    db.prepare(
      'INSERT INTO project_drafts VALUES(?,?,?,?) ON CONFLICT(projectId,kind) DO UPDATE SET revision=excluded.revision,data=excluded.data',
    ).run(projectId, kind, next, JSON.stringify(data));
    return { revision: next, data };
  });
}
