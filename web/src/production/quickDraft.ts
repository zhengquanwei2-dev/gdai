import { trackQuick } from '../core/showcaseMetrics';
import type { Brief, Ratio } from './art';

export type QuickMode = 'poster' | 'text' | 'page' | 'suite' | 'speech';
export type QuickDraft = {
  id: string;
  updatedAt: number;
  mode: QuickMode;
  ratio: Ratio;
  brief: Brief;
  imageKey: string;
  exported?: boolean;
  adopted?: boolean;
};

const draftKey = 'gdai:quick-draft';
const imagePrefix = 'gdai:quick-image:';
const pendingKey = 'gdai:quick-import';
const lifetime = 7 * 24 * 60 * 60 * 1000;

export function readQuickDraft(): QuickDraft | null {
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return null;
    const draft = JSON.parse(raw) as QuickDraft;
    if (
      !draft?.id ||
      typeof draft.brief?.title !== 'string' ||
      typeof draft.brief.prompt !== 'string' ||
      !['poster', 'text', 'page', 'suite', 'speech'].includes(draft.mode) ||
      !['feed', 'square', 'wide', 'story'].includes(draft.ratio) ||
      (draft.imageKey && !draft.imageKey.startsWith(imagePrefix))
    ) return null;
    if (Date.now() - draft.updatedAt > lifetime) {
      localStorage.removeItem(draftKey);
      if (draft.imageKey) localStorage.removeItem(draft.imageKey);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function readQuickImage(draft: QuickDraft): string {
  if (!draft.imageKey) return '';
  const data = localStorage.getItem(draft.imageKey);
  if (!data?.startsWith('data:image/jpeg;base64,')) throw Error('草稿图片已丢失，请重新选择图片。');
  return data;
}

export function clearQuickDraft() {
  const draft = readQuickDraft();
  if (!draft) return;
  localStorage.removeItem(draftKey);
  if (draft.imageKey) localStorage.removeItem(draft.imageKey);
  sessionStorage.removeItem(pendingKey);
  window.dispatchEvent(new Event(draftKey));
}

// Replace the image only after the new draft has been persisted. Text edits never re-encode it.
export function saveQuickDraft(draft: QuickDraft, imageData?: string): QuickDraft {
  const previous = readQuickDraft();
  const next = { ...draft, updatedAt: Date.now() };
  if (imageData !== undefined) {
    next.imageKey = imageData ? imagePrefix + crypto.randomUUID() : '';
    if (imageData) localStorage.setItem(next.imageKey, imageData);
  }
  try {
    localStorage.setItem(draftKey, JSON.stringify(next));
  } catch (error) {
    if (imageData) localStorage.removeItem(next.imageKey);
    throw error;
  }
  if (previous?.imageKey && previous.imageKey !== next.imageKey) localStorage.removeItem(previous.imageKey);
  window.dispatchEvent(new Event(draftKey));
  return next;
}

export function quickImportPath(draft: QuickDraft) {
  const pendingImport = sessionStorage.getItem(pendingKey);
  if (pendingImport) {
    try {
      const marker = JSON.parse(pendingImport);
      if (marker.id === draft.id && marker.updatedAt === draft.updatedAt && /^[a-f0-9-]{36}$/.test(marker.requestId)) {
        return '/produce?quick=' + marker.requestId;
      }
    } catch {
      // A damaged marker must not block saving the local draft.
    }
  }
  const requestId = crypto.randomUUID();
  sessionStorage.setItem(pendingKey, JSON.stringify({ requestId, id: draft.id, updatedAt: draft.updatedAt }));
  return '/produce?quick=' + requestId;
}

const pending = new Map<string, Promise<string>>();

export async function migrateGuestDraft(userId: string): Promise<string | null> {
  const requestId = new URLSearchParams(location.search).get('quick');
  if (!requestId || !userId) return null;
  const raw = sessionStorage.getItem(pendingKey);
  if (!raw) return null;
  const marker = JSON.parse(raw);
  if (marker.requestId !== requestId) return null;
  const key = userId + ':' + requestId;
  const running = pending.get(key);
  if (running) return running;
  const draft = readQuickDraft();
  if (!draft || marker.id !== draft.id || marker.updatedAt !== draft.updatedAt) {
    throw Error('本机草稿已更改或清除，请回到首页重新打开。');
  }
  const heroDataUrl = readQuickImage(draft);
  async function migrate(source: QuickDraft) {
    const [{ request }, { prepareQuickOutputs }, { loadImg }] = await Promise.all([
      import('../core/api'), import('./quickOutputs'), import('./art'),
    ]);
    const image = heroDataUrl ? await loadImg(heroDataUrl) : undefined;
    const { brief, outputs } = prepareQuickOutputs(source, image);
    const result = await request<{ projectId: string }>('/api/production/import', {
      method: 'POST',
      body: { requestId, brief, heroDataUrl, outputs, trialId: source.id },
    });
    if (!result?.projectId) throw Error('保存未完成，请刷新重试。');
    trackQuick('quick_import');
    const current = readQuickDraft();
    if (current?.id === source.id && current.updatedAt === source.updatedAt) clearQuickDraft();
    return result.projectId;
  }
  const operation = migrate(draft).finally(() => pending.delete(key));
  pending.set(key, operation);
  return operation;
}
