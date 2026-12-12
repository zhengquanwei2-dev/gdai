export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type LocaleCode = 'zh-CN' | 'en-US' | 'ja-JP';
export type FontScale = 'normal' | 'large';
export type MotionPref = 'system' | 'reduced' | 'normal';
export type StudioKind = 'chat' | 'image' | 'speech' | 'code' | 'workflow' | 'canvas' | 'files';
export type ModelRole = 'chat' | 'coding' | 'image' | 'speech';

export interface AuthConfig {
  recoveryEnabled?:boolean;
  allowRegistration: boolean;
  requireInviteCode: boolean;
  announcement: string;
  inviteCode?: string;
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  bio: string;
  role: 'admin' | 'user';
  status: 'active' | 'disabled';
  planId: string;
  mustChangePassword: boolean;
  quotaNote: string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  activeSessions?: number;
  projectCount?: number;
  creditBalance?: number;
}

export interface Workspace {
  id: string;
  slug: string;
  name: string;
  ownerUserId: string;
  planId: string;
  memberRole?: string;
  projectCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionItem {
  id: string;
  userId?: string;
  username?: string;
  displayName?: string;
  role?: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface OnboardingState {
  completed: boolean;
  skipped: boolean;
  interests: string[];
  step: number;
}

export interface UserPreferences {
  theme: ThemeMode;
  locale: LocaleCode;
  fontScale: FontScale;
  reducedMotion: MotionPref;
  sidebarCollapsed: boolean;
  onboarding: OnboardingState;
  studioPrefs: Record<string, unknown>;
  shortcuts: Record<string, string>;
  updatedAt?: string;
}

export interface ModelSelectionRef {
  providerId: string;
  modelId: string;
  name?: string;
  revision?: number;
}

export type ProjectModelSelection = Partial<Record<ModelRole, ModelSelectionRef | null>>;

export interface ProjectSummary {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt: string;
  ownerUserId?: string | null;
  workspaceId?: string | null;
  category: string;
  tags: string[];
  description: string;
  coverAssetId?: string | null;
  pinned: number | boolean;
  archived: number | boolean;
  latestMessage?: string | null;
  assetCount: number;
  taskCount: number;
  thumbnail?: string | null;
}

export interface Conversation {
  id: string;
  projectId: string;
  title: string;
  pinned: number;
  archived: number;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  firstPrompt?: string | null;
}

export interface Message {
  id: string;
  projectId: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  assetIds: string[];
  taskId: string | null;
  createdAt: string;
}

export interface Asset {
  id: string;
  projectId: string;
  name: string;
  mime: string;
  url: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface TaskStep {
  label: string;
  time: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  projectTitle?: string;
  requestId: string;
  state: 'queued' | 'running' | 'done' | 'failed' | 'stopped' | 'uncertain' | 'interrupted' | 'missing';
  step?: string;
  phase?: string;
  kind?: string;
  requestedMode?: string;
  sourceStudio?: StudioKind;
  imageBatch?: { quantity?: number };
  speechTask?: { id?: string; state?: string; message?: string; audioUrl?: string; assetId?: string };
  modelObservation?: {
    rounds?: Array<{ round?: number; status?: string; label?: string; summary?: string; text?: string; files?: string[] }>;
    [k: string]: unknown;
  };
  message: string;
  title?: string;
  createdAt: string;
  updatedAt: string;
  steps?: TaskStep[];
  partial?: string;
  stopping?: boolean;
  assetIds: string[];
  conversationId?: string | null;
  versionId?: string;
  previewUrl?: string;
  downloadUrl?: string;
  changedFiles?: string[];
  progress?: {
    nodeId?: string;
    current?: number | null;
    total?: number | null;
    label?: string;
    phase?: string;
    percent?: number | null;
    nodePercent?: number | null;
    completedNodeIds?: string[];
    cachedNodeIds?: string[];
    completedNodes?: number;
    totalNodes?: number;
    estimated?: boolean;
    connected?: boolean;
  } | null;
  modelSelection?: Record<string, ModelSelectionRef>;
  imageRequest?: {
    prompt?: string;
    references?: string[];
    width?: number;
    height?: number;
    quantity?: number;
    workflowName?: string;
    workflowId?: string;
  };
  actions?: {
    detail?: string;
    stop?: string;
    retry?: string;
    events?: string;
  };
}

export interface CodeDraft {
  updatedAt: string;
  entry: string;
  taskId: string;
  files: string[];
}

export interface ProjectDetail extends ProjectSummary {
  requirements: string;
  preview?: string | null;
  previewUrl?: string;
  draftPreviewUrl?: string;
  downloadUrl?: string;
  sourceRevision?: number;
  modelSelection?: ProjectModelSelection;
  conversations: Conversation[];
  messages: Message[];
  assets: Asset[];
  tasks: TaskItem[];
  speechTasks?: SpeechTask[];
  codeDraft?: CodeDraft | null;
}

export interface ProjectSourceFile {
  path: string;
  size?: number;
  bytes?: number;
  binary?: boolean;
}

export interface ProjectVersion {
  id: string;
  number: number;
  createdAt: string;
  entry?: string;
  summary?: string;
  fileCount?: number;
  previewUrl?: string;
  downloadUrl?: string;
}

export interface SpeechParagraph {
  id: string;
  speaker: string;
  text: string;
  voiceId: string;
  speed: number;
  volume: number;
  inputMode: 'intent' | 'literal';
  clarity?: boolean;
  taskId?: string;
  pauseAfterMs?: number;
}

export interface SpeechDraft {
  paragraphs: SpeechParagraph[];
  modelSelection: ModelSelectionRef | null;
  revision: number;
  updatedAt?: string;
}

export interface SpeechTask {
  id: string;
  projectId: string;
  requestId?: string;
  state: string;
  phase: string;
  message: string;
  assetId: string | null;
  assetAvailable?: boolean;
  text?: string;
  voiceId?: string;
  format?: string;
  speed?: number;
  volume?: number;
  inputMode?: string;
  preparedText?: string | null;
  audioUrl?: string;
  assetUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SpeechVoicePreset {
  id: string;
  name: string;
  voiceId: string;
  speed: number;
  volume: number;
  modelSelection?: ModelSelectionRef;
}

export interface ResourceItem {
  id: string;
  type: 'image' | 'audio' | 'video' | 'document' | 'workflow';
  projectId: string | null;
  projectTitle: string;
  name: string;
  mime: string;
  url: string;
  available: boolean;
  bytes?: number | null;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
}

export interface ProviderModel {
  id: string;
  name: string;
  capabilities: ModelRole[];
  source?: string;
  validation?: Record<string, { state: string; checkedAt: string; message: string }>;
}

export interface ProviderConfig {
  id: string;
  name: string;
  adapter: 'openai-compatible' | 'fish-audio';
  baseUrl: string;
  proxyUrl?: string;
  enabled: boolean;
  hasKey: boolean;
  revision: number;
  capabilities: ModelRole[];
  models: ProviderModel[];
  managedByAdmin?: boolean;
  modelStatus?: { state: string; checkedAt?: string; error?: string };
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  source: string;
}

export interface PluginItem {
  id: string;
  name: string;
  url: string;
  hasKey?: boolean;
  revision?: number;
}

export interface StudioCapabilityGuide {
  id: string;
  title: string;
  category: string;
  summary: string;
  requirements?: Array<{ label: string; ok: boolean; detail?: string }>;
  prompt?: string;
  studio?: string;
  scope?: string[];
}

export interface WorkflowLibraryItem {
  id: string;
  name: string;
  revision: number;
  nodeCount: number;
  source?: string;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
  packet?: {
    prompt: Record<string, { class_type: string; inputs: Record<string, unknown>; _meta?: { title?: string } }>;
    positions?: Record<string, { x: number; y: number }>;
    bindings?: Record<string, string>;
    files?: Array<{ key: string; name: string; mime: string; blob: string }>;
  };
}

export interface Plan {
  id: string;
  name: string;
  tier: string;
  monthlyCredits: number;
  dailyCreditCap: number;
  maxConcurrentTasks: number;
  maxStorageBytes: number;
  allowByok: boolean;
  priceCents: number;
  features: string[];
}

export interface QuotaAccount {
  userId: string;
  planId: string;
  creditBalance: number;
  reservedCredits: number;
  availableCredits: number;
  dailyUsedCredits: number;
  dailyResetDate: string;
  monthlyUsedCredits: number;
  monthlyResetMonth: string;
  maxConcurrentTasks: number;
  storageLimitBytes: number;
  updatedAt: string;
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  projectId: string | null;
  taskId: string | null;
  taskState?: string | null;
  kind: string;
  amount: number;
  balanceAfter: number;
  status: string;
  reason: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  settledAt: string | null;
}

export interface BillingOverview {
  account: QuotaAccount;
  plan: Plan;
  storage: {
    projectBytes: number;
    recoveryBytes: number;
    submissionBytes?: number;
    totalBytes: number;
    limitBytes: number;
  };
  costs: Record<string, number>;
  plans: Plan[];
  dailyTrend: Array<{ day: string; used: number; added: number }>;
  ledger: CreditLedgerEntry[];
}

export interface MarketplaceItem {
  id: string;
  kind: 'chat' | 'image' | 'code' | 'speech' | 'workflow';
  slug: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  authorId: string | null;
  authorName: string;
  coverUrl: string;
  payload: Record<string, unknown>;
  featured: boolean;
  remixCount: number;
  visibility: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicMarketplaceItem extends MarketplaceItem {
  official: boolean;
  canRemix: boolean;
  allowIndexing: boolean;
  license: 'display' | 'remix' | 'assets';
  files: Array<{ id: string; name: string; mime: string; url: string }>;
}

export interface ProjectShare {
  id: string;
  projectId: string;
  slug: string;
  url?: string;
  title: string;
  scope: 'preview' | 'readonly' | 'delivery';
  license?: 'display' | 'remix' | 'assets';
  canRemix?: boolean;
  canDownload?: boolean;
  hasPasscode: boolean;
  expiresAt: string | null;
  viewCount: number;
  revokedAt: string | null;
  needsRepublish?: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  kind: 'info' | 'success' | 'warning' | 'error' | 'ticket' | 'billing';
  title: string;
  body: string;
  actionUrl: string;
  readAt: string | null;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  username?: string;
  displayName?: string;
  category: 'bug' | 'feature' | 'billing' | 'account' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'answered' | 'resolved' | 'closed';
  subject: string;
  messageCount?: number;
  diagnostics: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface RecoverySnapshot {
  id: string;
  projectId: string;
  title: string;
  kind: 'backup' | 'trash' | 'asset';
  bytes: number;
  createdAt: string;
  expiresAt: string | null;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    adminUsers: number;
    activeSessions: number;
    projects: number;
    tasks: number;
    assets: number;
    speechTasks: number;
  };
  system: {
    nodeVersion: string;
    platform: string;
    uptimeSeconds: number;
    memoryRssMb: number;
    dataDir: string;
  };
  config: AuthConfig;
  recentAudit: AuditLogEntry[];
}

export interface AuditLogEntry {
  id: number;
  actorId: string | null;
  actorName: string;
  action: string;
  target: string;
  detail: string;
  ip: string;
  createdAt: string;
}

export interface AdminMetricsSeriesPoint {
  bucket: string;
  requests: number;
  errors: number;
  tasksCreated: number;
  tasksDone: number;
  tasksFailed: number;
  creditsSettled: number;
  activeUsers: number;
}

export type CanvasNodeType = 'note' | 'image' | 'palette' | 'checklist' | 'frame';

export interface CanvasChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CanvasNode {
  id: string;
  type: CanvasNodeType;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  text: string;
  tone: 'porcelain' | 'celadon' | 'amber' | 'rose' | 'obsidian';
  assetId?: string;
  imageUrl?: string;
  colors?: string[];
  items?: CanvasChecklistItem[];
}

export interface CanvasEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface ProjectCanvasData {
  projectId: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: { x: number; y: number; zoom: number };
  revision: number;
  updatedAt: string | null;
}

export interface CapabilitiesHealth {
  chatReady: boolean;
  codingReady: boolean;
  imageReady: boolean;
  speechReady: boolean;
  comfyReady: boolean;
  renderHealth?: { state:'unconfigured'|'unavailable'|'incomplete'|'ready'; checkedAt?:string };
  activeProviderCount: number;
  byokActive?: Record<'chat' | 'coding' | 'image' | 'speech' | 'comfy', boolean>;
}

export type ByokRole = 'chat' | 'coding' | 'image' | 'speech' | 'comfy';

export interface ByokSlot {
  enabled: boolean;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  updatedAt: string | null;
}

export interface ByokResponse {
  allowed: boolean;
  planId: string;
  planName: string;
  config: Record<ByokRole, ByokSlot>;
}

export interface CreativeInsights {
  summary: {
    totalProjects: number;
    totalAssets: number;
    totalImageAssets: number;
    totalAudioAssets: number;
    totalMessages: number;
    totalTasks: number;
    totalCanvasBoards: number;
    totalCanvasCards: number;
    totalCodeProjects: number;
    savedWorkflows: number;
    storageBytes: number;
    activeStreakDays: number;
    longestStreakDays: number;
  };
  studioBreakdown: Array<{ id: string; label: string; count: number }>;
  heatmap: Array<{ day: string; count: number; level: 0 | 1 | 2 | 3 | 4 }>;
  milestones: Array<{
    id: string;
    title: string;
    desc: string;
    unlocked: boolean;
    progress: number;
    target: number;
  }>;
}

export interface AdminOpsSystem {
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    uptimeSeconds: number;
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    cpuCount: number;
    loadAvg1m: number;
    osTotalMemMb: number;
    osFreeMemMb: number;
  };
  storage: {
    dbBytes: number;
    projectsBytes: number;
    totalBytes: number;
    assetsCount: number;
    messagesCount: number;
    conversationsCount: number;
  };
  counters: {
    runningTasks: number;
    queuedTasks: number;
    doneTasks: number;
    failedTasks: number;
    failed24h: number;
    openTickets: number;
    activeShares: number;
    marketplaceCount: number;
    totalCreditBalance: number;
    totalReservedCredits: number;
    paidUsers: number;
    newUsers7d: number;
    activeUsers24h: number;
    unreadNotifications: number;
  };
  studioMix: Array<{ studio: string; count: number }>;
  patrol: {
    config: { enabled: boolean; intervalMinutes: number };
    running: boolean;
    lastRunAt: string;
    items: Array<{
      role: string;
      roleLabel: string;
      status: string;
      providerId: string;
      providerName: string;
      modelId: string;
      latencyMs: number;
      error: string;
      checkedAt: string;
    }>;
  } | null;
}

export interface AdminOpsTaskItem {
  id: string;
  kind: 'task' | 'speech';
  projectId: string;
  projectTitle: string;
  ownerUsername: string;
  ownerDisplayName: string;
  studio: 'chat' | 'image' | 'code' | 'speech' | 'workflow';
  state: string;
  step: string;
  message: string;
  previewText: string;
  modelId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOpsTasksResponse {
  summary: {
    total: number;
    running: number;
    queued: number;
    done: number;
    failed: number;
    stopped: number;
    successRate: number;
  };
  byStudio: Array<{ studio: string; count: number; failed: number }>;
  items: AdminOpsTaskItem[];
}

export interface AdminOpsFinanceResponse {
  summary: {
    totalBalance: number;
    totalReserved: number;
    totalMonthlyUsed: number;
    activePaidUsers: number;
    totalIssued: number;
    totalConsumed: number;
    totalRedeemed: number;
    totalRefunded: number;
    totalEntries: number;
    redemptionClaims: number;
  };
  planBreakdown: Array<{
    planId: string;
    name: string;
    priceCents: number;
    userCount: number;
    totalCredits: number;
    monthlyUsed: number;
  }>;
  topConsumers: Array<{
    userId: string;
    username: string;
    displayName: string;
    planId: string;
    creditBalance: number;
    monthlyUsed: number;
    totalSpent: number;
    txCount: number;
  }>;
  ledger: Array<{
    id: string;
    userId: string;
    username: string;
    displayName: string;
    kind: string;
    amount: number;
    balanceAfter: number;
    status: string;
    reason: string;
    projectId: string | null;
    createdAt: string;
  }>;
}

export interface AdminOpsContentResponse {
  shares: Array<{
    id: string;
    projectId: string;
    projectTitle: string;
    ownerUsername: string;
    slug: string;
    title: string;
    scope: string;
    hasPasscode: boolean;
    viewCount: number;
    expiresAt: string | null;
    revokedAt: string | null;
    createdAt: string;
  }>;
  marketplace: Array<{
    id: string;
    kind: string;
    slug: string;
    title: string;
    summary: string;
    category: string;
    authorName: string;
    featured: boolean;
    remixCount: number;
    visibility: string;
    createdAt: string;
    updatedAt: string;
  }>;
  storageTop: Array<{
    id: string;
    title: string;
    ownerUsername: string;
    assetCount: number;
    messageCount: number;
    bytes: number;
    updatedAt: string;
  }>;
}

export interface AdminUserDetailResponse {
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    role: 'user' | 'admin';
    status: 'active' | 'disabled';
    planId: string;
    planName: string;
    quotaNote: string;
    createdAt: string;
    lastLoginAt: string | null;
  };
  quota: {
    planId: string;
    planName: string;
    creditBalance: number;
    reservedCredits: number;
    dailyUsedCredits: number;
    monthlyUsedCredits: number;
    maxConcurrentTasks: number;
  };
  projects: Array<{
    id: string;
    title: string;
    category?: string;
    messageCount: number;
    assetCount: number;
    taskCount: number;
    updatedAt: string;
  }>;
  sessions: Array<{
    id: string;
    ip: string;
    userAgent: string;
    lastUsedAt: string;
    expiresAt: string;
    createdAt: string;
  }>;
  ledger: Array<{
    id: string;
    kind: string;
    amount: number;
    balanceAfter: number;
    status: string;
    reason: string;
    createdAt: string;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    updatedAt: string;
  }>;
  audits: Array<{
    id: number;
    action: string;
    target: string;
    detail: string;
    ip: string;
    createdAt: string;
  }>;
}

export interface AdminOpsPlanItem {
  id: string;
  name: string;
  tier: string;
  monthlyCredits: number;
  dailyCreditCap: number;
  maxConcurrentTasks: number;
  maxStorageBytes: number;
  allowByok: boolean;
  priceCents: number;
  features: string[];
  active: boolean;
  sortOrder: number;
  userCount: number;
}

export interface AdminOpsMaintenanceResponse {
  storage: {
    dbMainBytes: number;
    dbWalBytes: number;
    dbShmBytes: number;
    projectsBytes: number;
  };
  reclaimable: {
    expiredSessions: number;
    otherActiveSessions: number;
    oldReadNotifications: number;
    staleTasks: number;
  };
  tables: Array<{ name: string; rows: number }>;
}
