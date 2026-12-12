import { ApiError, request } from '../core/api';
import type { Asset, StudioKind } from '../core/types';

export interface StudioHandoffPayload {
  projectId: string;
  target: StudioKind;
  source?: StudioKind | 'produce';
  refinementId?: string;
  assetId?: string;
  assetIds?: string[];
  filePath?: string;
  prompt?: string;
  speed?: number;
  createdAt: number;
}

// Keep navigation data scoped to the current tab, including when storage is unavailable.
const fallback = new Map<string, StudioHandoffPayload>();

export function studioPath(projectId: string, target: StudioKind) {
  const path = `/studio/${encodeURIComponent(projectId)}`;
  const params = new URLSearchParams({ view: 'studio' });
  if (typeof window !== 'undefined' && window.location.pathname.replace(/^\/v2\//, '/').startsWith(`${path}/`)) {
    const refinement = new URLSearchParams(window.location.search).get('refinement');
    if (refinement) params.set('refinement', refinement);
  }
  return `${path}/${target}?${params}`;
}

export function setStudioHandoff(payload: Omit<StudioHandoffPayload, 'createdAt'>) {
  const key = `gdai:handoff:${payload.projectId}:${payload.target}`;
  const value = { ...payload, assetId: payload.assetId || payload.assetIds?.[0], createdAt: Date.now() };
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    fallback.delete(key);
  } catch {
    fallback.set(key, value);
  }
}

export function consumeStudioHandoff(projectId: string, target: StudioKind): StudioHandoffPayload | null {
  const key = `gdai:handoff:${projectId}:${target}`;
  let value = fallback.get(key);
  fallback.delete(key);
  try {
    const stored = sessionStorage.getItem(key);
    if (stored) sessionStorage.removeItem(key);
    if (!value && stored) value = JSON.parse(stored);
  } catch {}
  if (!value) return null;
  if (value.projectId !== projectId || value.target !== target || !Number.isFinite(value.createdAt)) return null;
  if (Date.now() - value.createdAt > 30_000) return null;
  return value;
}

// The server appends to the latest board atomically. A lost response can be retried with the same ID.
export async function pinAssetToProjectCanvas(projectId: string, asset: Asset): Promise<void> {
  const operationId = crypto.randomUUID();
  const pin = () => request(`/api/projects/${encodeURIComponent(projectId)}/canvas/pins`, {
    method: 'POST',
    body: { assetId: asset.id, operationId },
  });
  try {
    await pin();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 0 || navigator.onLine === false) throw err;
    await pin();
  }
}
