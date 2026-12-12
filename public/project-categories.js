const STORAGE_KEY = 'moshu:project-categories:v1';
const FILTER_KEY = 'moshu:project-category-filter:v1';

export const UNASSIGNED_GROUP_ID = '__unassigned__';
export const UNASSIGNED_GROUP_LABEL = '未定义';

export const CATEGORY_COLORS = [
  { id: 'jade', label: '青瓷绿', hex: '#0c6b58' },
  { id: 'gold', label: '鎏金琥珀', hex: '#b0823b' },
  { id: 'indigo', label: '靛青蓝', hex: '#4f46e5' },
  { id: 'rose', label: '胭脂红', hex: '#c84b5c' },
  { id: 'teal', label: '松石青', hex: '#0e7490' },
  { id: 'slate', label: '远山灰', hex: '#64748b' },
];

const validColorIds = new Set(CATEGORY_COLORS.map((c) => c.id));

function safeRead(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function loadCategoryState() {
  const fallback = { groups: [], assignments: {}, collapsed: {}, groupedView: true };
  const raw = safeRead(STORAGE_KEY);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    const groups = Array.isArray(parsed?.groups)
      ? parsed.groups
          .filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string' && g.name.trim())
          .map((g) => ({
            id: g.id,
            name: g.name.trim().slice(0, 24),
            color: validColorIds.has(g.color) ? g.color : 'jade',
          }))
      : [];
    const groupIds = new Set(groups.map((g) => g.id));
    const assignments = {};
    if (parsed?.assignments && typeof parsed.assignments === 'object') {
      for (const [pid, gid] of Object.entries(parsed.assignments)) {
        if (typeof gid === 'string' && groupIds.has(gid)) assignments[pid] = gid;
      }
    }
    const collapsed = {};
    if (parsed?.collapsed && typeof parsed.collapsed === 'object') {
      for (const [gid, val] of Object.entries(parsed.collapsed)) {
        if ((gid === UNASSIGNED_GROUP_ID || groupIds.has(gid)) && val === true) collapsed[gid] = true;
      }
    }
    return {
      groups,
      assignments,
      collapsed,
      groupedView: parsed?.groupedView !== false,
    };
  } catch {
    return fallback;
  }
}

export function saveCategoryState(state) {
  safeWrite(STORAGE_KEY, JSON.stringify(state));
}

export function listCategoryGroups() {
  return loadCategoryState().groups;
}

export function getProjectCategoryId(projectId) {
  if (!projectId) return UNASSIGNED_GROUP_ID;
  const state = loadCategoryState();
  const assigned = state.assignments[projectId];
  if (assigned && state.groups.some((g) => g.id === assigned)) return assigned;
  return UNASSIGNED_GROUP_ID;
}

export function getProjectCategory(projectId) {
  const state = loadCategoryState();
  const assigned = projectId ? state.assignments[projectId] : '';
  const group = assigned ? state.groups.find((g) => g.id === assigned) : null;
  if (group) return { ...group, isDefault: false };
  return { id: UNASSIGNED_GROUP_ID, name: UNASSIGNED_GROUP_LABEL, color: 'slate', isDefault: true };
}

export function createCategoryGroup(name, color = 'jade') {
  const clean = String(name || '').trim().slice(0, 24);
  if (!clean) throw new Error('请输入分类名称');
  if (clean === UNASSIGNED_GROUP_LABEL || clean === '全部') {
    throw new Error(`「${clean}」为系统保留名称，请换一个名称`);
  }
  const state = loadCategoryState();
  if (state.groups.some((g) => g.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error(`已存在名为「${clean}」的分类`);
  }
  const next = {
    id: 'cat_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name: clean,
    color: validColorIds.has(color) ? color : 'jade',
  };
  state.groups.push(next);
  saveCategoryState(state);
  return next;
}

export function renameCategoryGroup(groupId, name, color) {
  const clean = String(name || '').trim().slice(0, 24);
  if (!clean) throw new Error('请输入分类名称');
  if (clean === UNASSIGNED_GROUP_LABEL || clean === '全部') {
    throw new Error(`「${clean}」为系统保留名称，请换一个名称`);
  }
  const state = loadCategoryState();
  const target = state.groups.find((g) => g.id === groupId);
  if (!target) throw new Error('未找到该分类');
  if (state.groups.some((g) => g.id !== groupId && g.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error(`已存在名为「${clean}」的分类`);
  }
  target.name = clean;
  if (color && validColorIds.has(color)) target.color = color;
  saveCategoryState(state);
  return target;
}

export function deleteCategoryGroup(groupId) {
  const state = loadCategoryState();
  const existed = state.groups.some((g) => g.id === groupId);
  if (!existed) return false;
  state.groups = state.groups.filter((g) => g.id !== groupId);
  for (const [pid, gid] of Object.entries(state.assignments)) {
    if (gid === groupId) delete state.assignments[pid];
  }
  delete state.collapsed[groupId];
  saveCategoryState(state);
  if (getSelectedCategoryFilter() === groupId) setSelectedCategoryFilter('all');
  return true;
}

export function assignProjectCategory(projectId, groupId) {
  if (!projectId) return;
  const state = loadCategoryState();
  if (!groupId || groupId === UNASSIGNED_GROUP_ID) {
    delete state.assignments[projectId];
  } else if (state.groups.some((g) => g.id === groupId)) {
    state.assignments[projectId] = groupId;
  } else {
    delete state.assignments[projectId];
  }
  saveCategoryState(state);
}

export function getSelectedCategoryFilter() {
  const raw = safeRead(FILTER_KEY) || 'all';
  if (raw === 'all' || raw === UNASSIGNED_GROUP_ID) return raw;
  const state = loadCategoryState();
  return state.groups.some((g) => g.id === raw) ? raw : 'all';
}

export function setSelectedCategoryFilter(filterId) {
  safeWrite(FILTER_KEY, filterId || 'all');
}

export function isGroupedLayout() {
  return loadCategoryState().groupedView;
}

export function setGroupedLayout(enabled) {
  const state = loadCategoryState();
  state.groupedView = !!enabled;
  saveCategoryState(state);
}

export function isGroupCollapsed(groupId) {
  return !!loadCategoryState().collapsed[groupId];
}

export function toggleGroupCollapsed(groupId) {
  const state = loadCategoryState();
  if (state.collapsed[groupId]) delete state.collapsed[groupId];
  else state.collapsed[groupId] = true;
  saveCategoryState(state);
  return !!state.collapsed[groupId];
}

export function colorHex(colorId) {
  return CATEGORY_COLORS.find((c) => c.id === colorId)?.hex || '#64748b';
}
