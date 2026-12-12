import { useMemo, useSyncExternalStore } from 'react';
import type { AppRoute } from '../core/router';
import type { ProjectSummary, StudioKind } from '../core/types';

export const studioLabels = {
  chat: '对话',
  image: '图像',
  speech: '配音',
  code: '网页编程',
  workflow: '工作流',
  canvas: '灵感白板',
  files: '项目文件',
} satisfies Record<StudioKind, string>;

const categoryStudios = new Map<string, StudioKind>([
  ['商业视觉', 'image'], ['电影人像', 'image'], ['空间美学', 'image'], ['图像暗房', 'image'],
  ['配音旁白', 'speech'], ['品牌配音', 'speech'], ['播客节目', 'speech'], ['语音合成', 'speech'],
  ['网页产品', 'code'], ['网页设计', 'code'], ['数据看板', 'code'], ['效率应用', 'code'], ['官网落地页', 'code'],
  ['图像工作流', 'workflow'], ['节点工作流', 'workflow'], ['高清精修', 'workflow'],
  ['无限白板', 'canvas'], ['项目资产', 'files'],
]);
for (const [studio, label] of Object.entries(studioLabels)) {
  categoryStudios.set(label, studio as StudioKind);
  categoryStudios.set(studio, studio as StudioKind);
}

export type ProjectLocation = { studio: StudioKind | 'produce'; at: number };
type ProjectRoute = Extract<AppRoute, { page: 'studio' | 'produce' }>;
type Project = Pick<ProjectSummary, 'id' | 'category'>;

// The active account owns this snapshot. A new map also refreshes already-rendered links.
let locations = new Map<string, ProjectLocation>();
const subscribers = new Set<() => void>();

export function setProjectLocations(next: Map<string, ProjectLocation>) {
  locations = next;
  subscribers.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

export function projectRoute(project: Project): ProjectRoute {
  const { id: projectId } = project;
  const category = project.category?.trim();
  const last = locations.get(projectId)?.studio;
  if (category === '全套出品' || category === '超级创作' || last === 'produce') {
    return { page: 'produce', projectId };
  }
  return { page: 'studio', projectId, studio: last ?? categoryStudios.get(category) ?? 'chat' };
}

export function projectRouteLabel(project: Project): string {
  const route = projectRoute(project);
  return route.page === 'produce' ? '全套出品' : studioLabels[route.studio];
}

export function useProjectLocations() {
  return useSyncExternalStore(subscribe, () => locations);
}

export function useRecentProjects(projects: ProjectSummary[]) {
  const snapshot = useProjectLocations();
  return useMemo(() => {
    const activity = (p: ProjectSummary) => Math.max(snapshot.get(p.id)?.at ?? 0, Date.parse(p.updatedAt) || 0);
    return projects.filter((p) => !p.archived).sort((a, b) => activity(b) - activity(a));
  }, [projects, snapshot]);
}
