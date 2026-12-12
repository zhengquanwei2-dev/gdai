import { request } from '../core/api';
import type { StudioKind } from '../core/types';
import { setStudioHandoff, studioPath } from '../studios/studioHandoff';
import type { Brief } from './art';

export type RefinementCandidate = {
  target: 'copy' | 'social' | 'script' | 'image' | 'voice' | 'page';
  text?: string;
  html?: string;
  assetId?: string;
};

type Refinement = {
  id: string;
  revision: number;
  studio: StudioKind;
  target: RefinementCandidate['target'];
  title: string;
};

const storageKey = (projectId: string) => 'gdai:refine:' + projectId;
const inMemory = new Map<string, Refinement>();

export function startRefinement(
  projectId: string,
  revision: number,
  studio: StudioKind,
  brief: Brief,
  assetId?: string,
) {
  const id = crypto.randomUUID();
  const target = studio === 'chat' ? 'copy' : studio === 'code' ? 'page' : studio === 'speech' ? 'voice' : 'image';
  const data: Refinement = { id, revision, studio, target, title: brief.title };
  try {
    sessionStorage.setItem(storageKey(projectId), JSON.stringify(data));
    inMemory.delete(projectId);
  } catch {
    inMemory.set(projectId, data);
  }
  const facts = [brief.title, brief.person, brief.place, brief.date, brief.price, brief.brand].filter(Boolean);
  const prompt = studio === 'speech'
    ? brief.script
    : [facts.join(' · '), brief.copy, brief.prompt].filter(Boolean).join('\n');
  setStudioHandoff({
    projectId, target: studio, source: 'produce', refinementId: id, prompt, assetId,
    assetIds: [...new Set([...(assetId ? [assetId] : []), ...brief.attachments])],
  });
  const url = new URL(studioPath(projectId, studio), location.origin);
  url.searchParams.set('refinement', id);
  return url.pathname + url.search;
}

export function readRefinement(projectId: string): Refinement | null {
  try {
    const id = new URLSearchParams(location.search).get('refinement');
    if (!id) return null;
    const context = inMemory.get(projectId) || JSON.parse(sessionStorage.getItem(storageKey(projectId)) || 'null');
    return context?.id === id && Number.isInteger(context.revision) && context.revision > 0 ? context : null;
  } catch {
    return null;
  }
}

export async function returnRefinement(projectId: string, candidate: RefinementCandidate) {
  const context = readRefinement(projectId);
  if (!context) throw Error('精修关联已过期，请从创作单重新进入工坊。');
  const saved = await request<{ revision: number }>(`/api/production/${projectId}/refine`, {
    method: 'POST',
    body: { ...candidate, expected: context.revision, requestId: context.id },
  });
  if (readRefinement(projectId)?.id === context.id) {
    if (!inMemory.delete(projectId)) sessionStorage.removeItem(storageKey(projectId));
  }
  return `/produce/${projectId}?delivery=${saved.revision}`;
}
