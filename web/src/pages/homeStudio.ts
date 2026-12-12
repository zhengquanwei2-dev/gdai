import type { StudioKind } from '../core/types';
import type { QuickMode } from '../production/quickDraft';

export const studioOptions: Array<{ id: StudioKind; label: string; category: string; description: string }> = [
  { id: 'chat', label: 'AI 对话', category: '深度对话', description: '整理资料、写作、分析和继续追问' },
  { id: 'image', label: 'AI 绘图', category: '图像暗房', description: '制作海报、封面与创意图片' },
  { id: 'speech', label: 'AI 配音', category: '配音旁白', description: '试听音色、编辑台词与字幕' },
  { id: 'code', label: 'AI 网页', category: '网页设计', description: '制作能预览和分享的互动网页' },
  { id: 'workflow', label: '工作流', category: '节点工作流', description: '组合步骤并逐项检查生成结果' },
  { id: 'canvas', label: '灵感白板', category: '无限白板', description: '摆放素材、延展想法和串联创作' },
  { id: 'files', label: '项目素材', category: '项目资产', description: '整理图片、声音和其他项目文件' },
];

const modes = new Set<QuickMode>(['poster', 'text', 'page', 'suite', 'speech']);
const studioIds = new Set<StudioKind>(studioOptions.map((item) => item.id));
const launchDb = 'gdai-launch-attachments-v1';
const launchStore = 'attachments';

export type LaunchInput = {
  prompt: string;
  mode: QuickMode;
  image: File | null;
  studio?: StudioKind;
  resumeId?: string;
};

function launchDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器无法暂存图片'));
      return;
    }
    const request = indexedDB.open(launchDb, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(launchStore)) db.createObjectStore(launchStore, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('图片暂存失败'));
  });
}

function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return launchDatabase().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(launchStore, mode);
    const request = action(tx.objectStore(launchStore));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('图片暂存失败'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('图片暂存失败'));
    };
  }));
}

export function readLaunch(): LaunchInput {
  const params = new URLSearchParams(window.location.search);
  const candidateMode = params.get('mode') as QuickMode | null;
  const candidateStudio = params.get('studio') as StudioKind | null;
  return {
    prompt: (params.get('prompt') || '').slice(0, 4000),
    mode: candidateMode && modes.has(candidateMode) ? candidateMode : 'suite',
    image: null,
    studio: candidateStudio && studioIds.has(candidateStudio) ? candidateStudio : undefined,
    resumeId: params.get('resume') || undefined,
  };
}

export async function storeLaunch(input: { prompt: string; image: File | null; mode: QuickMode }): Promise<string> {
  const params = new URLSearchParams();
  const prompt = input.prompt.trim().slice(0, 4000);
  if (prompt) params.set('prompt', prompt);
  params.set('mode', input.mode);
  if (input.image) {
    const id = crypto.randomUUID();
    await withStore('readwrite', (store) => store.put({ id, file: input.image, storedAt: Date.now() }));
    params.set('resume', id);
  }
  return `/?${params.toString()}`;
}

export async function readLaunchImage(id: string): Promise<File | null> {
  const record = await withStore<{ id: string; file: File; storedAt: number } | undefined>('readonly', (store) => store.get(id));
  if (!record || Date.now() - record.storedAt > 24 * 60 * 60 * 1000) {
    if (record) await clearLaunchImage(id);
    return null;
  }
  return record.file instanceof File ? record.file : null;
}

export function clearLaunchImage(id: string): Promise<undefined> {
  return withStore<undefined>('readwrite', (store) => store.delete(id));
}
