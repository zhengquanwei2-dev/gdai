import { api } from '../core/api';
import type { Asset, CanvasNode, StudioKind } from '../core/types';

export interface StudioHandoffPayload {
  projectId: string;
  target: StudioKind;
  assetId?: string;
  filePath?: string;
  prompt?: string;
  createdAt: number;
}

let pendingHandoff: StudioHandoffPayload | null = null;

export function setStudioHandoff(payload: Omit<StudioHandoffPayload, 'createdAt'>) {
  pendingHandoff = { ...payload, createdAt: Date.now() };
}

export function consumeStudioHandoff(projectId: string, target: StudioKind): StudioHandoffPayload | null {
  if (!pendingHandoff) return null;
  if (pendingHandoff.projectId !== projectId || pendingHandoff.target !== target) return null;
  if (Date.now() - pendingHandoff.createdAt > 30_000) {
    pendingHandoff = null;
    return null;
  }
  const value = pendingHandoff;
  pendingHandoff = null;
  return value;
}

/**
 * Appends an image asset cleanly onto the project's cloud Infinite Whiteboard
 * without overwriting any existing nodes or edges.
 */
export async function pinAssetToProjectCanvas(projectId: string, asset: Asset): Promise<void> {
  const existing = await api.getProjectCanvas(projectId).catch(() => ({
    nodes: [] as CanvasNode[],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    revision: 0,
  }));
  const nodes = Array.isArray(existing.nodes) ? existing.nodes : [];
  const offset = (nodes.length % 6) * 34;
  const maxX = nodes.length ? Math.max(...nodes.map((n) => n.x + n.w)) : 40;
  const placeX = nodes.length ? Math.min(maxX + 36, 980 + offset) : 80 + offset;
  const nextNode: CanvasNode = {
    id: `n-img-${Date.now().toString(36)}`,
    type: 'image',
    x: placeX,
    y: 96 + offset,
    w: 272,
    h: 228,
    title: asset.name,
    text: '跨工坊贴入素材',
    tone: 'porcelain',
    assetId: asset.id,
    imageUrl: asset.url,
  };
  await api.saveProjectCanvas(projectId, {
    nodes: [...nodes, nextNode],
    edges: existing.edges || [],
    viewport: existing.viewport || { x: 0, y: 0, zoom: 1 },
  });
}
