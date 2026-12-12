import type {
  AdminMetricsSeriesPoint,
  AdminOpsContentResponse,
  AdminOpsFinanceResponse,
  AdminOpsMaintenanceResponse,
  AdminOpsPlanItem,
  AdminOpsSystem,
  AdminOpsTasksResponse,
  AdminOverview,
  AdminUserDetailResponse,
  Asset,
  AuditLogEntry,
  AuthConfig,
  BillingOverview,
  ByokResponse,
  ByokRole,
  CapabilitiesHealth,
  CanvasEdge,
  CanvasNode,
  CreativeInsights,
  MarketplaceItem,
  NotificationItem,
  OnboardingState,
  ProjectCanvasData,
  ProjectDetail,
  ProjectModelSelection,
  ProjectShare,
  ProjectSummary,
  ProjectVersion,
  ProviderConfig,
  RecoverySnapshot,
  ResourceItem,
  SessionItem,
  SkillItem,
  PluginItem,
  SpeechDraft,
  SpeechTask,
  SpeechVoicePreset,
  SupportTicket,
  TaskItem,
  TicketMessage,
  User,
  UserPreferences,
  WorkflowLibraryItem,
  Workspace,
} from './types';

export interface HumanChallengeProof {
  challengeId: string;
  challengeAnswer: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  requestId: string;
  constructor(message: string, status: number, code = 'API_ERROR', requestId = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export interface ApiDiagnosticEntry {
  id: string;
  time: string;
  status: number;
  category: string;
  ok: boolean;
  summary: string;
}

const diagnosticRing: ApiDiagnosticEntry[] = [];
const MAX_DIAGNOSTICS = 12;

function createClientRequestId(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `MS-${hex.slice(0, 6)}`;
}

function classifyPathCategory(path: string): string {
  if (path.startsWith('/api/health')) return '健康检测';
  if (path.startsWith('/api/auth/')) return '账号认证';
  if (path.startsWith('/api/projects')) return '项目管理';
  if (path.startsWith('/api/resources')) return '数字资产';
  if (path.startsWith('/api/tasks')) return '任务中心';
  if (path.startsWith('/api/billing')) return '积分账单';
  if (path.startsWith('/api/marketplace')) return '模板市场';
  if (path.startsWith('/api/admin')) return '运营管理';
  if (path.startsWith('/api/share')) return '公开分享';
  return '工作台接口';
}

function recordDiagnostic(entry: ApiDiagnosticEntry): void {
  diagnosticRing.unshift(entry);
  if (diagnosticRing.length > MAX_DIAGNOSTICS) {
    diagnosticRing.length = MAX_DIAGNOSTICS;
  }
}

export function getRecentDiagnostics(): ApiDiagnosticEntry[] {
  return diagnosticRing.slice();
}

export function clearDiagnostics(): void {
  diagnosticRing.length = 0;
}

export function friendlyApiError(status: number, rawMessage: string, path = ''): string {
  const trimmed = (rawMessage || '').trim();
  const looksTechnical =
    !trimmed ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.startsWith('<') ||
    /ECONN|ETIMEDOUT|SQLITE|TypeError|SyntaxError|ReferenceError|stack|\/opt\/|C:\\/i.test(trimmed) ||
    trimmed.length > 140;

  if (status === 0) {
    return '网络连接失败或请求超时，请检查网络后重试。';
  }
  if (status === 401) {
    if (path.startsWith('/api/auth/login')) {
      return looksTechnical ? '用户名或密码不正确，请核对后重试。' : trimmed;
    }
    return '登录状态已过期，请重新登录。';
  }
  if (status === 403) {
    return looksTechnical ? '当前账号暂无权限执行此操作。' : trimmed;
  }
  if (status === 404) {
    return looksTechnical ? '请求的内容不存在或已被移除。' : trimmed;
  }
  if (status === 409) {
    return looksTechnical ? '当前操作与最新状态冲突，请刷新后重试。' : trimmed;
  }
  if (status === 429) {
    return '操作过于频繁，请稍候片刻后再试。';
  }
  if (status === 503) {
    return '服务正在维护或暂时过载，请稍后重试。';
  }
  if (status >= 500) {
    return '服务暂时遇到异常，请稍后重试（可在排障面板复制请求编号联系支持）。';
  }
  return looksTechnical ? `请求未完成（状态码 ${status}），请稍后重试。` : trimmed;
}

type AuthListener = () => void;
const authExpiredListeners = new Set<AuthListener>();

export function onAuthExpired(fn: AuthListener): () => void {
  authExpiredListeners.add(fn);
  return () => authExpiredListeners.delete(fn);
}

export function notifyAuthExpired(): void {
  try {
    sessionStorage.setItem('moshu:auth-expired', '1');
  } catch {}
  for (const fn of authExpiredListeners) {
    try {
      fn();
    } catch {}
  }
}

interface RequestOpts {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  suppressAuthEvent?: boolean;
}

export const CLIENT_CONTRACT_VERSION = 'fusion-2';

const inflightGets = new Map<string, Promise<unknown>>();
const swrCache = new Map<string, { data: unknown; expiresAt: number }>();
const SWR_TTL_MS = 15_000;
let mutationEpoch = 0;

function isSwrCacheablePath(path: string): boolean {
  return (
    path === '/api/marketplace' ||
    path.startsWith('/api/marketplace?') ||
    path === '/api/billing/overview' ||
    path === '/api/capabilities' ||
    path === '/api/studio-capabilities' ||
    path === '/api/plans' ||
    path === '/api/me/insights'
  );
}

export function invalidateApiCache(prefix = ''): void {
  mutationEpoch += 1;
  if (!prefix) {
    swrCache.clear();
    return;
  }
  for (const k of swrCache.keys()) {
    if (k.startsWith(prefix)) swrCache.delete(k);
  }
}

export async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
  const method = (opts.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    mutationEpoch += 1;
    swrCache.clear();
  }

  const canDedupe = method === 'GET' && !opts.signal && !opts.headers;
  const startedEpoch = mutationEpoch;
  if (canDedupe && isSwrCacheablePath(path)) {
    const cached = swrCache.get(path);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  if (canDedupe && inflightGets.has(path)) {
    return inflightGets.get(path) as Promise<T>;
  }

  const exec = (async (): Promise<T> => {
    const reqId = createClientRequestId();
    const category = classifyPathCategory(path);
    const headers: Record<string, string> = {
      'X-Moshu-Client': CLIENT_CONTRACT_VERSION,
      ...(opts.headers || {}),
    };
    let bodyPayload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (
        opts.body instanceof Blob ||
        opts.body instanceof ArrayBuffer ||
        ArrayBuffer.isView(opts.body) ||
        opts.body instanceof FormData ||
        typeof opts.body === 'string'
      ) {
        bodyPayload = opts.body as BodyInit;
      } else {
        headers['Content-Type'] = 'application/json';
        bodyPayload = JSON.stringify(opts.body);
      }
    }

    let res: Response;
    try {
      res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers,
        body: bodyPayload,
        signal: opts.signal,
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      const msg = friendlyApiError(0, '', path);
      recordDiagnostic({
        id: reqId,
        time: new Date().toISOString(),
        status: 0,
        category,
        ok: false,
        summary: '网络中断或超时',
      });
      throw new ApiError(msg, 0, 'NETWORK_ERROR', reqId);
    }

    if (res.status === 401 && !opts.suppressAuthEvent && !path.startsWith('/api/auth/')) {
      notifyAuthExpired();
    }

    const ct = res.headers.get('content-type') || '';
    const parsed = ct.includes('application/json')
      ? await res.json().catch(() => ({}))
      : await res.text().catch(() => '');

    if (!res.ok) {
      const rawMsg =
        typeof parsed === 'object' && parsed && 'error' in parsed
          ? String((parsed as { error?: string }).error || '')
          : '';
      const errMsg = friendlyApiError(res.status, rawMsg, path);
      const code =
        typeof parsed === 'object' && parsed && 'code' in parsed
          ? String((parsed as { code?: string }).code || 'API_ERROR')
          : 'API_ERROR';
      recordDiagnostic({
        id: reqId,
        time: new Date().toISOString(),
        status: res.status,
        category,
        ok: false,
        summary: errMsg,
      });
      throw new ApiError(errMsg, res.status, code, reqId);
    }

    if (path.startsWith('/api/health')) {
      recordDiagnostic({
        id: reqId,
        time: new Date().toISOString(),
        status: res.status,
        category,
        ok: true,
        summary: '服务运行正常',
      });
    }

    if (canDedupe && isSwrCacheablePath(path) && startedEpoch === mutationEpoch) {
      swrCache.set(path, { data: parsed, expiresAt: Date.now() + SWR_TTL_MS });
    }
    return parsed as T;
  })();

  if (!canDedupe) return exec;

  const pending = exec.finally(() => {
    if (inflightGets.get(path) === pending) inflightGets.delete(path);
  });
  inflightGets.set(path, pending);
  return pending;
}

export const api = {
  // --- Health ---
  health: (signal?: AbortSignal) =>
    request<{ ok: boolean; service: string; timestamp: string; uptimeSeconds: number }>('/api/health', {
      signal,
      suppressAuthEvent: true,
    }),

  // --- Auth & Account ---
  me: (signal?: AbortSignal) =>
    request<{ authenticated: boolean; user: User | null; config: AuthConfig }>('/api/auth/me', {
      signal,
      suppressAuthEvent: true,
    }),
  authChallenge: (purpose: 'login' | 'register' | 'password-reset') =>
    request<{ id: string; purpose: 'login' | 'register' | 'password-reset'; question: string; expiresAt: string }>(
      `/api/auth/challenge?purpose=${purpose}`,
      { suppressAuthEvent: true },
    ),
  login: (username: string, password: string, humanChallenge: HumanChallengeProof) =>
    request<{ user: User; token: string; config: AuthConfig }>('/api/auth/login', {
      method: 'POST',
      body: { username, password, humanChallenge },
      suppressAuthEvent: true,
    }),
  register: (payload: { username: string; password: string; displayName?: string; email?: string; inviteCode?: string; termsAccepted: true; legalVersions: { terms: string; privacy: string; aiDisclaimer: string }; humanChallenge: HumanChallengeProof }) =>
    request<{ user: User; token: string; config: AuthConfig }>('/api/auth/register', {
      method: 'POST',
      body: payload,
      suppressAuthEvent: true,
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: {} }),
  requestPasswordReset: (body: { username: string; contact?: string; note?: string; humanChallenge: HumanChallengeProof }) =>
    request<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body,
      suppressAuthEvent: true,
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
  updateProfile: (patch: { displayName?: string; email?: string; bio?: string; avatarUrl?: string }) =>
    request<{ user: User }>('/api/auth/profile', { method: 'PATCH', body: patch }),
  listMySessions: () => request<{ sessions: SessionItem[] }>('/api/auth/sessions'),
  revokeMySession: (id: string) =>
    request<{ ok: boolean; revoked: number }>(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listWorkspaces: () => request<{ workspaces: Workspace[] }>('/api/workspaces'),
  createWorkspace: (name: string) =>
    request<{ workspace: Workspace }>('/api/workspaces', { method: 'POST', body: { name } }),

  // --- Bootstrap & Settings ---
  bootstrap: (signal?: AbortSignal) =>
    request<{
      projects: ProjectSummary[];
      settings: Record<string, unknown> & { skills?: SkillItem[]; plugins?: PluginItem[] };
      modelDefaults: ProjectModelSelection;
      capabilitiesHealth?: CapabilitiesHealth;
      runtime: { mode: string; previewPort: number; signedPreview?: boolean };
    }>('/api/bootstrap', { signal }),
  getSettings: () => request<Record<string, unknown>>('/api/settings'),
  updateSettings: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>('/api/settings', { method: 'PUT', body: data }),
  testConnection: (kind: 'chat' | 'coding' | 'image' | 'comfy', payload: Record<string, unknown>) =>
    request<{ ok: boolean; message?: string }>(`/api/test/${kind}`, { method: 'POST', body: payload }),

  // --- User Preferences & Onboarding ---
  getPreferences: () => request<UserPreferences>('/api/me/preferences'),
  savePreferences: (patch: Partial<UserPreferences>) =>
    request<UserPreferences>('/api/me/preferences', { method: 'PUT', body: patch }),
  saveOnboarding: (patch: Partial<OnboardingState>) =>
    request<{ onboarding: OnboardingState }>('/api/me/onboarding', { method: 'PUT', body: patch }),
  getByok: () => request<ByokResponse>('/api/me/byok'),
  saveByok: (
    patch: Partial<
      Record<ByokRole, { enabled?: boolean; baseUrl?: string; model?: string; apiKey?: string; clearKey?: boolean }>
    >,
  ) => request<ByokResponse & { ok: boolean }>('/api/me/byok', { method: 'PUT', body: patch }),
  testByok: (payload: { role: ByokRole; baseUrl?: string; apiKey?: string; model?: string }) =>
    request<{ ok: boolean; message: string }>('/api/me/byok/test', { method: 'POST', body: payload }),

  // --- Notifications ---
  listNotifications: () =>
    request<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  markNotificationRead: (id: string) =>
    request<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', body: {} }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST', body: {} }),

  // --- Projects ---
  listProjects: () => request<{ projects: ProjectSummary[] }>('/api/projects'),
  createProject: (payload: {
    title: string;
    category?: string;
    tags?: string[];
    description?: string;
    workspaceId?: string;
    requestId?: string;
  }) => request<ProjectDetail>('/api/projects', { method: 'POST', body: payload }),
  getProject: (id: string, params?: { conversationId?: string; messageLimit?: number; messageScope?: string }, signal?: AbortSignal) => {
    const q = new URLSearchParams();
    if (params?.conversationId) q.set('conversationId', params.conversationId);
    if (params?.messageLimit) q.set('messageLimit', String(params.messageLimit));
    if (params?.messageScope) q.set('messageScope', params.messageScope);
    const qs = q.toString() ? `?${q}` : '';
    return request<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}${qs}`, { signal });
  },
  updateProject: (
    id: string,
    patch: { title?: string; category?: string; tags?: string[]; description?: string; coverAssetId?: string | null },
  ) => request<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  updateProjectFlags: (id: string, flags: { pinned?: boolean; archived?: boolean }) =>
    request<Record<string, unknown>>(`/api/projects/${encodeURIComponent(id)}/record`, {
      method: 'PATCH',
      body: flags,
    }),
  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}/record`, {
      method: 'DELETE',
      body: { confirm: id },
    }),
  duplicateProject: (projectId: string) =>
    request<{ project: ProjectSummary }>(`/api/projects/${encodeURIComponent(projectId)}/duplicate`, {
      method: 'POST',
      body: {},
    }),
  updateRequirements: (id: string, text: string) =>
    request<{ text: string }>(`/api/projects/${encodeURIComponent(id)}/requirements`, {
      method: 'PUT',
      body: { text },
    }),

  // --- Conversations & Chat Tasks ---
  createConversation: (projectId: string, title?: string) =>
    request<{ id: string; title: string }>(`/api/projects/${encodeURIComponent(projectId)}/conversations`, {
      method: 'POST',
      body: { title: title || '新对话' },
    }),
  updateConversation: (projectId: string, convId: string, patch: { title?: string; pinned?: boolean; archived?: boolean }) =>
    request<Record<string, unknown>>(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(convId)}`,
      { method: 'PATCH', body: patch },
    ),
  deleteConversation: (projectId: string, convId: string) =>
    request<{ ok: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(convId)}`,
      { method: 'DELETE', body: { confirm: convId } },
    ),
  sendMessage: (
    projectId: string,
    payload: {
      content: string;
      mode?: string;
      conversationId?: string;
      assetIds?: string[];
      skillId?: string;
      pluginIds?: string[];
      modelSelection?: ProjectModelSelection;
      options?: Record<string, unknown>;
      requestId?: string;
    },
  ) => request<TaskItem>(`/api/projects/${encodeURIComponent(projectId)}/messages`, { method: 'POST', body: payload }),
  stopTask: (projectId: string, taskId: string) =>
    request<TaskItem>(`/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/stop`, {
      method: 'POST',
      body: {},
    }),
  retryTask: (projectId: string, taskId: string, payload: Record<string, unknown> = {}) =>
    request<TaskItem>(`/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/retry`, {
      method: 'POST',
      body: payload,
    }),

  // --- Assets & Uploads & Media Pipeline ---
  uploadAsset: async (projectId: string, file: File): Promise<Asset> => {
    const buf = await file.arrayBuffer();
    return request<Asset>(`/api/projects/${encodeURIComponent(projectId)}/uploads`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
      },
      body: new Uint8Array(buf),
    });
  },
  uploadAssetWithProgress: (
    projectId: string,
    file: File,
    onProgress?: (pct: number) => void,
  ): Promise<Asset> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = `/api/projects/${encodeURIComponent(projectId)}/uploads`;
      xhr.open('POST', url, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-Moshu-Client', CLIENT_CONTRACT_VERSION);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress?.(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      xhr.onload = () => {
        const reqId = createClientRequestId();
        let parsed: unknown = {};
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) {
          mutationEpoch += 1;
          swrCache.clear();
          onProgress?.(100);
          resolve(parsed as Asset);
          return;
        }
        if (xhr.status === 401) {
          notifyAuthExpired();
        }
        const rawMsg =
          typeof parsed === 'object' && parsed && 'error' in parsed
            ? String((parsed as { error?: string }).error || '')
            : '';
        const errMsg = friendlyApiError(xhr.status, rawMsg, url);
        recordDiagnostic({
          id: reqId,
          time: new Date().toISOString(),
          status: xhr.status,
          category: '数字资产',
          ok: false,
          summary: errMsg,
        });
        reject(new ApiError(errMsg, xhr.status, 'UPLOAD_ERROR', reqId));
      };
      xhr.onerror = () => {
        const reqId = createClientRequestId();
        const errMsg = friendlyApiError(0, '', url);
        recordDiagnostic({
          id: reqId,
          time: new Date().toISOString(),
          status: 0,
          category: '数字资产',
          ok: false,
          summary: '上传过程中网络中断',
        });
        reject(new ApiError(errMsg, 0, 'NETWORK_ERROR', reqId));
      };
      xhr.send(file);
    }),
  uploadBlob: async (projectId: string, blob: Blob, filename: string): Promise<Asset> => {
    const buf = await blob.arrayBuffer();
    return request<Asset>(`/api/projects/${encodeURIComponent(projectId)}/uploads`, {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(filename),
      },
      body: new Uint8Array(buf),
    });
  },
  deleteAsset: (projectId: string, assetId: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}`, {
      method: 'DELETE',
    }),
  getAudioPeaks: (projectId: string, assetId: string) =>
    request<{ durationSec: number; peaks: number[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}/peaks`,
    ),
  mixdownSpeech: (
    projectId: string,
    payload: {
      title?: string;
      format?: 'mp3' | 'wav';
      segments: Array<{ assetId: string; trimStartSec?: number; trimEndSec?: number; pauseAfterMs?: number; gainDb?: number }>;
    },
  ) =>
    request<{ asset: Asset }>(`/api/projects/${encodeURIComponent(projectId)}/speech/mixdown`, {
      method: 'POST',
      body: payload,
    }),

  // --- Code Source, Preview & Versions ---
  listSourceFiles: (projectId: string, scope: 'source' | 'draft-source' = 'source') =>
    request<{ files: Array<{ path: string; size?: number; binary?: boolean }>; entry?: string; revision?: number }>(
      `/api/projects/${encodeURIComponent(projectId)}/${scope === 'draft-source' ? 'draft-source' : 'source'}`,
    ),
  readSourceFile: (projectId: string, filePath: string, scope: 'source' | 'draft-source' = 'source') =>
    request<{ path: string; content: string; revision?: number }>(
      `/api/projects/${encodeURIComponent(projectId)}/${scope === 'draft-source' ? 'draft-source' : 'source'}/${filePath
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`,
    ),
  writeSourceFile: (projectId: string, filePath: string, content: string, baseRevision?: number) =>
    request<{ path: string; revision?: number }>(
      `/api/projects/${encodeURIComponent(projectId)}/source/${filePath.split('/').map(encodeURIComponent).join('/')}`,
      { method: 'PUT', body: { content, ...(baseRevision !== undefined ? { baseRevision } : {}) } },
    ),
  deleteSourceFile: (projectId: string, filePath: string) =>
    request<{ ok: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/source/${filePath.split('/').map(encodeURIComponent).join('/')}`,
      { method: 'DELETE' },
    ),
  getPreviewToken: (projectId: string, scope: 'live' | 'draft' = 'live') =>
    request<{ url: string; entry: string }>(
      `/api/projects/${encodeURIComponent(projectId)}/preview-token?scope=${scope}`,
    ),
  getDiagnostics: (projectId: string) =>
    request<{ issues?: Array<{ file?: string; line?: number; message: string; severity?: string }>; ok?: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/diagnostics`,
    ),
  listVersions: (projectId: string) =>
    request<{ versions: ProjectVersion[] }>(`/api/projects/${encodeURIComponent(projectId)}/versions`),
  restoreVersion: (projectId: string, versionId: string) =>
    request<ProjectVersion>(
      `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST', body: { requestId: crypto.randomUUID() } },
    ),

  // --- Speech Studio ---
  getSpeechDraft: (projectId: string) =>
    request<SpeechDraft>(`/api/projects/${encodeURIComponent(projectId)}/speech-draft`),
  saveSpeechDraft: (projectId: string, draft: Partial<SpeechDraft> & { baseRevision?: number }) =>
    request<SpeechDraft>(`/api/projects/${encodeURIComponent(projectId)}/speech-draft`, { method: 'PUT', body: draft }),
  listSpeechTasks: (projectId: string, limit = 40) =>
    request<{ tasks: SpeechTask[]; nextCursor: string | null }>(
      `/api/projects/${encodeURIComponent(projectId)}/speech?limit=${limit}`,
    ),
  submitSpeech: (projectId: string, payload: Record<string, unknown>) =>
    request<SpeechTask>(`/api/projects/${encodeURIComponent(projectId)}/speech`, { method: 'POST', body: payload }),
  stopSpeech: (projectId: string, taskId: string) =>
    request<SpeechTask>(`/api/projects/${encodeURIComponent(projectId)}/speech/${encodeURIComponent(taskId)}/stop`, {
      method: 'POST',
      body: {},
    }),
  retrySpeech: (projectId: string, taskId: string, quotedCredits?: number) =>
    request<SpeechTask>(`/api/projects/${encodeURIComponent(projectId)}/speech/${encodeURIComponent(taskId)}/retry`, {
      method: 'POST',
      body: { quotedCredits },
    }),
  submitSpeechBatch: (projectId: string, payload: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/projects/${encodeURIComponent(projectId)}/speech-batches`, {
      method: 'POST',
      body: payload,
    }),
  listVoicePresets: () => request<{ presets: SpeechVoicePreset[] }>('/api/speech-voice-presets'),
  createVoicePreset: (payload: Record<string, unknown>) =>
    request<SpeechVoicePreset>('/api/speech-voice-presets', { method: 'POST', body: payload }),
  deleteVoicePreset: (id: string) =>
    request<{ ok: boolean }>(`/api/speech-voice-presets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listProviderVoices: (providerId: string, search = '') =>
    request<{ voices: Array<{ id: string; name: string; description?: string; previewUrl?: string }>; hasMore?: boolean }>(
      `/api/providers/${encodeURIComponent(providerId)}/voices${search ? `?search=${encodeURIComponent(search)}` : ''}`,
    ),

  // --- Workflows ---
  listWorkflows: () => request<{ items: WorkflowLibraryItem[] }>('/api/workflows'),
  getWorkflow: (id: string) => request<WorkflowLibraryItem>(`/api/workflows/${encodeURIComponent(id)}`),
  saveWorkflow: (payload: Record<string, unknown>) =>
    request<WorkflowLibraryItem>('/api/workflows', { method: 'POST', body: payload }),
  deleteWorkflow: (id: string) =>
    request<{ ok: boolean }>(`/api/workflows/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // --- Global Tasks, Resources, Recovery ---
  listGlobalTasks: (params?: { state?: string; kind?: string; q?: string; projectId?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.state) q.set('state', params.state);
    if (params?.kind) q.set('kind', params.kind);
    if (params?.q) q.set('q', params.q);
    if (params?.projectId) q.set('projectId', params.projectId);
    if (params?.limit) q.set('limit', String(params.limit));
    return request<{ tasks: TaskItem[]; nextCursor: string | null }>(`/api/tasks?${q}`);
  },
  listGlobalResources: (params?: { type?: string; q?: string; projectId?: string; limit?: number; cursor?: string }) => {
    const q = new URLSearchParams();
    if (params?.type) q.set('type', params.type);
    if (params?.q) q.set('q', params.q);
    if (params?.projectId) q.set('projectId', params.projectId);
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.cursor) q.set('cursor', params.cursor);
    return request<{ resources: ResourceItem[]; nextCursor: string | null }>(`/api/resources?${q}`);
  },
  copyResourceToProject: (assetId: string, projectId: string, requestId = `cp-${crypto.randomUUID()}`) =>
    request<ResourceItem>(`/api/resources/${encodeURIComponent(assetId)}/copy`, {
      method: 'POST',
      body: { projectId, requestId },
    }),
  listRecovery: () => request<{ snapshots: RecoverySnapshot[]; retentionDays: number }>('/api/recovery'),
  restoreSnapshot: (id: string) =>
    request<{ projectId: string; assetId?: string }>(`/api/recovery/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: {},
    }),
  backupProject: (projectId: string) =>
    request<{ id: string; title: string; createdAt: string }>(
      `/api/projects/${encodeURIComponent(projectId)}/backup`,
      { method: 'POST', body: {} },
    ),
  getStorageReport: () =>
    request<{ projects: Array<{ id: string; title: string; bytes: number }>; recoveryBytes: number }>('/api/storage'),

  // --- Providers, Skills, Plugins, Capabilities ---
  listProviders: () => request<{ providers: ProviderConfig[] }>('/api/providers'),
  createProvider: (payload: Record<string, unknown>) =>
    request<ProviderConfig>('/api/providers', { method: 'POST', body: payload }),
  updateProvider: (id: string, payload: Record<string, unknown>) =>
    request<ProviderConfig>(`/api/providers/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteProvider: (id: string) =>
    request<{ ok: boolean }>(`/api/providers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  discoverProviderModels: (id: string) =>
    request<{ models: ProviderConfig['models']; state: string; error?: string }>(
      `/api/providers/${encodeURIComponent(id)}/discover-models`,
      { method: 'POST', body: {} },
    ),
  checkProvider: (id: string) =>
    request<{ ok: boolean; message: string }>(`/api/providers/${encodeURIComponent(id)}/check`, {
      method: 'POST',
      body: {},
    }),
  getModelDefaults: () => request<ProjectModelSelection>('/api/model-defaults'),
  updateModelDefaults: (patch: ProjectModelSelection) =>
    request<ProjectModelSelection>('/api/model-defaults', { method: 'PUT', body: patch }),
  getModelPatrol: () =>
    request<{
      config: { enabled: boolean; intervalMinutes: number };
      running: boolean;
      lastRunAt: string;
      items: Array<{
        role: 'chat' | 'coding' | 'image' | 'speech';
        roleLabel: string;
        status: 'healthy' | 'unhealthy' | 'pending' | 'unconfigured';
        providerId: string;
        providerName: string;
        modelId: string;
        latencyMs: number;
        error: string;
        checkedAt: string;
      }>;
    }>('/api/admin/model-patrol'),
  updateModelPatrol: (patch: { enabled?: boolean; intervalMinutes?: number }) =>
    request<{
      config: { enabled: boolean; intervalMinutes: number };
      running: boolean;
      lastRunAt: string;
      items: Array<{
        role: 'chat' | 'coding' | 'image' | 'speech';
        roleLabel: string;
        status: 'healthy' | 'unhealthy' | 'pending' | 'unconfigured';
        providerId: string;
        providerName: string;
        modelId: string;
        latencyMs: number;
        error: string;
        checkedAt: string;
      }>;
    }>('/api/admin/model-patrol', { method: 'PUT', body: patch }),
  runModelPatrol: () =>
    request<{
      config: { enabled: boolean; intervalMinutes: number };
      running: boolean;
      lastRunAt: string;
      items: Array<{
        role: 'chat' | 'coding' | 'image' | 'speech';
        roleLabel: string;
        status: 'healthy' | 'unhealthy' | 'pending' | 'unconfigured';
        providerId: string;
        providerName: string;
        modelId: string;
        latencyMs: number;
        error: string;
        checkedAt: string;
      }>;
    }>('/api/admin/model-patrol/run', { method: 'POST', body: {} }),
  updateProjectModelSelection: (projectId: string, patch: ProjectModelSelection) =>
    request<ProjectModelSelection>(`/api/projects/${encodeURIComponent(projectId)}/model-selection`, {
      method: 'PUT',
      body: patch,
    }),
  getStudioCatalog: () => request<Record<string, unknown>>('/api/studio-catalog'),
  createSkill: (payload: { name?: string; description?: string; source: string }) =>
    request<SkillItem>('/api/skills', { method: 'POST', body: payload }),
  deleteSkill: (id: string) => request<{ ok: boolean }>(`/api/skills/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createPlugin: (payload: { name: string; url: string; apiKey?: string }) =>
    request<PluginItem>('/api/plugins', { method: 'POST', body: payload }),
  deletePlugin: (id: string) =>
    request<{ ok: boolean }>(`/api/plugins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  discoverPlugin: (id: string) =>
    request<{ tools?: Array<{ name: string; description?: string; inputSchema?: unknown }>; error?: string }>(
      `/api/plugins/${encodeURIComponent(id)}/discover`,
      { method: 'POST', body: {} },
    ),

  // --- Billing & Credits ---
  getBillingOverview: () => request<BillingOverview>('/api/billing/overview'),
  redeemCode: (code: string) =>
    request<{ ok: boolean; creditsAdded: number; planId: string | null }>('/api/billing/redeem', {
      method: 'POST',
      body: { code },
    }),

  // --- Marketplace & Sharing ---
  listMarketplace: (params?: { kind?: string; category?: string; q?: string; mine?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.kind) q.set('kind', params.kind);
    if (params?.category) q.set('category', params.category);
    if (params?.q) q.set('q', params.q);
    if (params?.mine) q.set('mine', '1');
    return request<{ items: MarketplaceItem[]; categories: string[] }>(`/api/marketplace?${q}`);
  },
  createMarketplaceItem: (payload: Record<string, unknown>) =>
    request<{ item: MarketplaceItem }>('/api/marketplace', { method: 'POST', body: payload }),
  remixMarketplaceItem: (id: string, options: { original?: boolean } = {}) =>
    request<{ project: ProjectDetail; studio: string; template: MarketplaceItem }>(
      `/api/marketplace/${encodeURIComponent(id)}/remix`,
      { method: 'POST', body: options },
    ),
  deleteMarketplaceItem: (id: string) =>
    request<{ ok: boolean }>(`/api/marketplace/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listProjectShares: (projectId: string) =>
    request<{ shares: ProjectShare[] }>(`/api/projects/${encodeURIComponent(projectId)}/shares`),
  createProjectShare: (
    projectId: string,
    payload: {
      title?: string;
      scope?: 'preview' | 'readonly' | 'delivery';
      license?: ProjectShare['license'];
      assetIds?: string[];
      versionId?: string;
      passcode?: string;
      expiresInDays?: number;
    },
  ) =>
    request<{ share: ProjectShare }>(`/api/projects/${encodeURIComponent(projectId)}/shares`, {
      method: 'POST',
      body: payload,
    }),
  revokeProjectShare: (projectId: string, shareId: string) =>
    request<{ ok: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/shares/${encodeURIComponent(shareId)}`,
      { method: 'DELETE' },
    ),
  getPublicShare: (slug: string, passcode?: string) =>
    request<{
      locked: boolean;
      slug?: string;
      title?: string;
      share?: {
        slug: string;
        title: string;
        scope: string;
        license?: ProjectShare['license'];
        canRemix?: boolean;
        canDownload?: boolean;
        viewCount: number;
        createdAt: string;
        expiresAt: string | null;
        authorName?: string;
      };
      project?: {
        id: string;
        title: string;
        description: string;
        updatedAt: string;
        previewUrl: string | null;
        assetsCount: number;
        authorName?: string;
        images?: Array<{ id?: string; name?: string; url: string; thumbUrl?: string; mime?: string }>;
        audio?: Array<{ id?: string; name?: string; title?: string; url: string; durationSec?: number; mime?: string }>;
        messages?: Array<{ id?: string; role: string; content: string; createdAt?: string }>;
      };
      authorName?: string;
      files?: Array<{ id: string; name: string; mime: string; url: string }>;
      images?: Array<{ id?: string; name?: string; url: string; thumbUrl?: string; mime?: string }>;
      audio?: Array<{ id?: string; name?: string; title?: string; url: string; durationSec?: number; mime?: string }>;
      messages?: Array<{ id?: string; role: string; content: string; createdAt?: string }>;
    }>(`/api/public/shares/${encodeURIComponent(slug)}`, {
      method: passcode ? 'POST' : 'GET',
      ...(passcode ? { body: { passcode } } : {}),
      suppressAuthEvent: true,
    }),
  remixPublicShare: (slug: string, passcode?: string) =>
    request<{ project: ProjectSummary; studio?: string }>(
      `/api/public/shares/${encodeURIComponent(slug)}/remix`,
      {
        method: 'POST',
        body: passcode ? { passcode } : {},
      },
    ),

  // --- Support Tickets ---
  listTickets: () => request<{ tickets: SupportTicket[] }>('/api/support/tickets'),
  createTicket: (payload: {
    subject: string;
    body: string;
    category: SupportTicket['category'];
    priority: SupportTicket['priority'];
    diagnostics?: Record<string, unknown>;
  }) => request<{ ticket: SupportTicket; messages: TicketMessage[] }>('/api/support/tickets', { method: 'POST', body: payload }),
  getTicketDetail: (id: string) =>
    request<{ ticket: SupportTicket; messages: TicketMessage[] }>(`/api/support/tickets/${encodeURIComponent(id)}`),
  replyTicket: (id: string, messageBody: string) =>
    request<{ message: TicketMessage }>(`/api/support/tickets/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: { body: messageBody },
    }),

  // --- Admin Console ---
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminMetrics: (hours = 48) =>
    request<{
      series: AdminMetricsSeriesPoint[];
      runtime: { uptimeSeconds: number; rssMb: number; heapUsedMb: number; heapTotalMb: number; nodeVersion: string; platform: string };
    }>(`/api/admin/metrics?hours=${hours}`),
  adminListUsers: (q = '') =>
    request<{ users: User[] }>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  adminCreateUser: (payload: { username: string; displayName?: string; password: string; role: 'user' | 'admin' }) =>
    request<{ user: User }>('/api/admin/users', { method: 'POST', body: payload }),
  adminUpdateUser: (id: string, patch: { role?: string; status?: string; displayName?: string; quotaNote?: string }) =>
    request<{ user: User }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  adminDeleteUser: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminResetPassword: (id: string, newPassword: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: { newPassword },
    }),
  adminRevokeSessions: (id: string) =>
    request<{ ok: boolean; revoked: number }>(`/api/admin/users/${encodeURIComponent(id)}/revoke-sessions`, {
      method: 'POST',
      body: {},
    }),
  adminAdjustCredits: (id: string, payload: { delta?: number; planId?: string; reason?: string }) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/credits`, { method: 'POST', body: payload }),
  adminListSessions: () => request<{ sessions: SessionItem[] }>('/api/admin/sessions'),
  adminKickSession: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminListProjects: () =>
    request<{
      projects: Array<{
        id: string;
        title: string;
        category?: string;
        ownerUsername?: string;
        ownerDisplayName?: string;
        messageCount: number;
        assetCount: number;
        taskCount: number;
        updatedAt: string;
      }>;
    }>('/api/admin/projects'),
  adminUpdateConfig: (cfg: Partial<AuthConfig>) =>
    request<{ config: AuthConfig }>('/api/admin/config', { method: 'PUT', body: cfg }),
  adminAuditLogs: (limit = 120) => request<{ logs: AuditLogEntry[] }>(`/api/admin/audit?limit=${limit}`),
  adminListBillingCodes: () =>
    request<{
      redemptionCodes: Array<{
        code: string;
        credits: number;
        planId: string | null;
        maxUses: number;
        usedCount: number;
        note: string;
        disabled?: number;
        expiresAt?: string | null;
        createdAt: string;
      }>;
      inviteCodes: Array<{
        code: string;
        maxUses: number;
        usedCount: number;
        bonusCredits: number;
        note: string;
        disabled?: number;
        expiresAt?: string | null;
        createdAt: string;
      }>;
    }>('/api/admin/billing/codes'),
  adminCreateRedemptionCode: (payload: {
    count?: number;
    credits: number;
    planId?: string | null;
    maxUses?: number;
    note?: string;
    expiresInDays?: number;
    prefix?: string;
    code?: string;
  }) =>
    request<{ created: Array<{ code: string; credits: number }> }>('/api/admin/billing/redemption-codes', {
      method: 'POST',
      body: payload,
    }),
  adminToggleRedemptionCode: (code: string, patch: { disabled?: boolean; note?: string }) =>
    request<{ item: Record<string, unknown> }>(`/api/admin/billing/redemption-codes/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: patch,
    }),
  adminCreateInviteCode: (payload: {
    count?: number;
    maxUses?: number;
    bonusCredits?: number;
    note?: string;
    expiresInDays?: number;
    code?: string;
  }) =>
    request<{ created: Array<{ code: string }> }>('/api/admin/billing/invite-codes', {
      method: 'POST',
      body: payload,
    }),
  adminToggleInviteCode: (code: string, patch: { disabled?: boolean; note?: string }) =>
    request<{ item: Record<string, unknown> }>(`/api/admin/billing/invite-codes/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: patch,
    }),
  adminListTickets: (status = '') =>
    request<{ tickets: SupportTicket[] }>(`/api/admin/tickets${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminUpdateTicket: (id: string, patch: { status?: string; priority?: string }) =>
    request<{ ticket: SupportTicket }>(`/api/admin/tickets/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),

  // --- Admin Enterprise Ops Center ---
  adminOpsSystem: () => request<AdminOpsSystem>('/api/admin/ops/system'),
  adminOpsTasks: (params?: { state?: string; studio?: string; q?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.state && params.state !== 'all') qs.set('state', params.state);
    if (params?.studio && params.studio !== 'all') qs.set('studio', params.studio);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<AdminOpsTasksResponse>(`/api/admin/ops/tasks${suffix}`);
  },
  adminOpsStopTask: (kind: 'task' | 'speech', projectId: string, taskId: string) =>
    request<{ ok: boolean; id: string; kind: string }>(
      `/api/admin/ops/tasks/${kind}/${encodeURIComponent(projectId)}/${encodeURIComponent(taskId)}/stop`,
      { method: 'POST', body: {} },
    ),
  adminOpsFinance: (params?: { kind?: string; q?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.kind && params.kind !== 'all') qs.set('kind', params.kind);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<AdminOpsFinanceResponse>(`/api/admin/ops/finance${suffix}`);
  },
  adminOpsContent: () => request<AdminOpsContentResponse>('/api/admin/ops/content'),
  adminOpsRevokeShare: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/ops/shares/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminOpsUpdateMarketplace: (id: string, patch: { featured?: boolean; visibility?: 'public' | 'hidden' }) =>
    request<{ ok: boolean; id: string; featured: boolean; visibility: string }>(
      `/api/admin/ops/marketplace/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch },
    ),
  adminOpsDeleteMarketplace: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/ops/marketplace/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminOpsUserDetail: (id: string) =>
    request<AdminUserDetailResponse>(`/api/admin/ops/users/${encodeURIComponent(id)}/detail`),
  adminOpsBroadcast: (payload: {
    target: 'all' | 'paid' | 'admins' | 'user';
    targetUserId?: string;
    kind: 'info' | 'success' | 'warning' | 'error' | 'billing';
    title: string;
    body?: string;
    actionUrl?: string;
  }) =>
    request<{ ok: boolean; sentCount: number; target: string }>('/api/admin/ops/broadcast', {
      method: 'POST',
      body: payload,
    }),
  adminOpsBroadcastHistory: () =>
    request<{ history: Array<{ id: number; actorName: string; target: string; detail: string; createdAt: string }> }>(
      '/api/admin/ops/broadcast/history',
    ),
  adminOpsBatchCredits: (payload: {
    cohort: 'all' | 'free' | 'pro' | 'studio' | 'enterprise' | 'selected';
    userIds?: string[];
    delta: number;
    reason: string;
    notify?: boolean;
  }) =>
    request<{ ok: boolean; affected: number; delta: number; cohort: string }>(
      '/api/admin/ops/users/batch-credits',
      { method: 'POST', body: payload },
    ),
  adminOpsPlans: () =>
    request<{ plans: AdminOpsPlanItem[]; costs: Record<string, number> }>('/api/admin/ops/plans'),
  adminOpsUpdatePlan: (
    id: string,
    patch: Partial<{
      name: string;
      monthlyCredits: number;
      dailyCreditCap: number;
      maxConcurrentTasks: number;
      maxStorageBytes: number;
      allowByok: boolean;
      priceCents: number;
      features: string[];
      active: boolean;
    }>,
  ) =>
    request<{ ok: boolean; id: string }>(`/api/admin/ops/plans/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
    }),
  adminOpsSyncPlanQuotas: (id: string) =>
    request<{ ok: boolean; planId: string; affected: number }>(
      `/api/admin/ops/plans/${encodeURIComponent(id)}/sync-quotas`,
      { method: 'POST', body: {} },
    ),
  adminOpsMaintenance: () => request<AdminOpsMaintenanceResponse>('/api/admin/ops/maintenance'),
  adminOpsRunMaintenance: (
    action: 'prune_sessions' | 'prune_notifications' | 'stop_stale_tasks' | 'wal_checkpoint' | 'kick_other_sessions',
  ) =>
    request<{ ok: boolean; action: string; affected: number; message: string }>(
      '/api/admin/ops/maintenance/run',
      { method: 'POST', body: { action } },
    ),
  adminOpsCreateMarketplace: (payload: {
    title: string;
    kind: 'chat' | 'image' | 'code' | 'speech' | 'workflow';
    category: string;
    summary: string;
    prompt?: string;
    tags?: string[];
    featured?: boolean;
  }) =>
    request<{ ok: boolean; id: string; slug: string }>('/api/admin/ops/marketplace', {
      method: 'POST',
      body: payload,
    }),
  adminOpsDeleteProject: (projectId: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/ops/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    }),
  adminOpsBatchUsersAction: (payload: {
    action: 'enable' | 'disable' | 'promote_admin' | 'demote_user';
    userIds: string[];
  }) =>
    request<{ ok: boolean; action: string; affected: number }>('/api/admin/ops/users/batch-action', {
      method: 'POST',
      body: payload,
    }),
  adminOpsRevokeUserSessions: (userId: string) =>
    request<{ ok: boolean; revoked: number; preservedCurrent: boolean }>(
      `/api/admin/ops/users/${encodeURIComponent(userId)}/revoke-other-sessions`,
      { method: 'POST', body: {} },
    ),

  // --- Infinite Moodboard Canvas & Creative Insights ---
  getProjectCanvas: (projectId: string) =>
    request<ProjectCanvasData>(`/api/projects/${encodeURIComponent(projectId)}/canvas`),
  saveProjectCanvas: (
    projectId: string,
    payload: { nodes: CanvasNode[]; edges: CanvasEdge[]; viewport: { x: number; y: number; zoom: number } },
  ) =>
    request<{ ok: boolean; revision: number; updatedAt: string }>(`/api/projects/${encodeURIComponent(projectId)}/canvas`, {
      method: 'PUT',
      body: payload,
    }),
  getCreativeInsights: () => request<CreativeInsights>('/api/me/insights'),
};
