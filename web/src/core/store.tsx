import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { api, invalidateApiCache, onAuthExpired } from './api';
import { isBrandStorageKey, readBrandStorage, writeBrandStorage } from './storage';
import { isSoundEnabled, playChime, setSoundEnabledState } from './sound';
import { useSseStream } from './sse';
import { orbAgentError, orbPlay, orbWhisper } from '../orb/orbBridge';
import type {
  AuthConfig,
  BillingOverview,
  CapabilitiesHealth,
  FontScale,
  MotionPref,
  NotificationItem,
  OnboardingState,
  ProjectModelSelection,
  ProjectSummary,
  ResolvedTheme,
  TaskItem,
  ThemeMode,
  User,
  UserPreferences,
  Workspace,
} from './types';

// ======================== TOAST STORE ========================
export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastContextValue {
  toasts: ToastItem[];
  notify: (toast: Omit<ToastItem, 'id'> | string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (input: Omit<ToastItem, 'id'> | string) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: ToastItem =
        typeof input === 'string' ? { id, tone: 'info', title: input } : { ...input, id };
      if (item.tone === 'success') {
        orbPlay('success');
      } else if (item.tone === 'warning') {
        orbPlay('refuse');
      } else if (item.tone === 'error') {
        const severe = /401|403|429|500|502|503|风控|无权限|拒绝/i.test(`${item.title} ${item.description || ''}`);
        orbAgentError(severe);
      }
      setToasts((prev) => [...prev.slice(-3), item]);
      const ttl = item.durationMs ?? (item.actionLabel ? 8000 : 4200);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, ttl);
    },
    [],
  );

  const value = useMemo(() => ({ toasts, notify, dismiss }), [toasts, notify, dismiss]);
  return <ToastContext value={value}>{children}</ToastContext>;
}

export function useToast() {
  const ctx = use(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

export type AccentPalette = 'celadon' | 'indigo' | 'amber' | 'plum' | 'cinnabar';

// ======================== THEME & ACCESSIBILITY STORE ========================
interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  accent: AccentPalette;
  fontScale: FontScale;
  motionPref: MotionPref;
  zenMode: boolean;
  soundEnabled: boolean;
  setTheme: (m: ThemeMode, fromRemote?: boolean) => void;
  setAccent: (a: AccentPalette) => void;
  toggleTheme: (ev?: React.MouseEvent | { clientX: number; clientY: number }) => void;
  setFontScale: (s: FontScale, fromRemote?: boolean) => void;
  setMotionPref: (m: MotionPref, fromRemote?: boolean) => void;
  toggleZenMode: () => void;
  setSoundEnabled: (v: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const v = readBrandStorage('theme') as ThemeMode | null;
    if (v === 'light' || v === 'dark' || v === 'system') return v;
    return 'system';
  });
  const [sysDark, setSysDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [fontScale, setFontScaleState] = useState<FontScale>(() =>
    readBrandStorage('scale') === 'large' ? 'large' : 'normal',
  );
  const [motionPref, setMotionPrefState] = useState<MotionPref>(() => {
    const v = readBrandStorage('motion') as MotionPref | null;
    if (v === 'reduced' || v === 'normal' || v === 'system') return v;
    return 'system';
  });
  const [accent, setAccentState] = useState<AccentPalette>(() => {
    const v = readBrandStorage('accent') as AccentPalette | null;
    if (v && ['celadon', 'indigo', 'amber', 'plum', 'cinnabar'].includes(v)) return v;
    return 'celadon';
  });
  const [zenMode, setZenMode] = useState(false);
  const [soundEnabled, setSoundEnabledLocal] = useState<boolean>(() => isSoundEnabled());

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (ev: MediaQueryListEvent) => setSysDark(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === 'system' ? (sysDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = resolvedTheme;
    html.style.colorScheme = resolvedTheme;
    html.dataset.scale = fontScale;
    html.dataset.motion = motionPref;
    html.dataset.accent = accent;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', resolvedTheme === 'dark' ? '#0b0f0e' : '#f6f7f5');
    }
  }, [resolvedTheme, fontScale, motionPref, accent]);

  const setTheme = useCallback((m: ThemeMode, fromRemote = false) => {
    setThemeState(m);
    writeBrandStorage('theme', m, { mirrorLegacy: true });
    if (!fromRemote) writeBrandStorage('theme:ts', String(Date.now()), { mirrorLegacy: true });
    if (!fromRemote && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moshu:pref-change', { detail: { theme: m } }));
    }
  }, []);

  const setAccent = useCallback((a: AccentPalette) => {
    setAccentState(a);
    orbPlay('surprise');
    writeBrandStorage('accent', a, { mirrorLegacy: true });
    playChime('switch');
  }, []);

  const setSoundEnabled = useCallback((v: boolean) => {
    setSoundEnabledLocal(v);
    setSoundEnabledState(v);
    if (v) playChime('success');
  }, []);

  const toggleTheme = useCallback(
    (ev?: React.MouseEvent | { clientX: number; clientY: number }) => {
      const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
      playChime('switch');
      const html = document.documentElement;
      const reduced =
        motionPref === 'reduced' ||
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      const startVT = (
        document as Document & {
          startViewTransition?: (cb: () => void) => { finished: Promise<void> };
        }
      ).startViewTransition;

      if (!startVT || reduced) {
        setTheme(next);
        return;
      }

      const x = ev && 'clientX' in ev && ev.clientX > 0 ? ev.clientX : window.innerWidth * 0.14;
      const y = ev && 'clientY' in ev && ev.clientY > 0 ? ev.clientY : window.innerHeight * 0.88;
      const maxR = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      html.style.setProperty('--iris-x', `${Math.round(x)}px`);
      html.style.setProperty('--iris-y', `${Math.round(y)}px`);
      html.style.setProperty('--iris-r', `${Math.ceil(maxR)}px`);
      html.classList.add('ms-theme-iris');

      const vt = startVT.call(document, () => {
        flushSync(() => {
          setTheme(next);
          html.dataset.theme = next;
        });
      });
      orbPlay('surprise');
      vt.finished.finally(() => {
        html.classList.remove('ms-theme-iris');
      });
    },
    [resolvedTheme, motionPref, setTheme],
  );

  const toggleZenMode = useCallback(() => {
    setZenMode((z) => {
      const next = !z;
      orbPlay(next ? 'smug' : 'bow');
      return next;
    });
  }, []);

  const setFontScale = useCallback((s: FontScale, fromRemote = false) => {
    setFontScaleState(s);
    writeBrandStorage('scale', s, { mirrorLegacy: true });
    if (!fromRemote && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moshu:pref-change', { detail: { fontScale: s } }));
    }
  }, []);

  const setMotionPref = useCallback((m: MotionPref, fromRemote = false) => {
    setMotionPrefState(m);
    writeBrandStorage('motion', m, { mirrorLegacy: true });
    if (!fromRemote && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moshu:pref-change', { detail: { reducedMotion: m } }));
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isBrandStorageKey(e.key, 'theme') && (e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system')) {
        setThemeState(e.newValue);
      } else if (isBrandStorageKey(e.key, 'scale') && (e.newValue === 'normal' || e.newValue === 'large')) {
        setFontScaleState(e.newValue);
      } else if (isBrandStorageKey(e.key, 'motion') && (e.newValue === 'system' || e.newValue === 'reduced' || e.newValue === 'normal')) {
        setMotionPrefState(e.newValue);
      } else if (
        isBrandStorageKey(e.key, 'accent') &&
        (e.newValue === 'celadon' || e.newValue === 'indigo' || e.newValue === 'amber' || e.newValue === 'plum' || e.newValue === 'cinnabar')
      ) {
        setAccentState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      accent,
      fontScale,
      motionPref,
      zenMode,
      soundEnabled,
      setTheme,
      setAccent,
      toggleTheme,
      setFontScale,
      setMotionPref,
      toggleZenMode,
      setSoundEnabled,
    }),
    [theme, resolvedTheme, accent, fontScale, motionPref, zenMode, soundEnabled, setTheme, setAccent, toggleTheme, setFontScale, setMotionPref, toggleZenMode, setSoundEnabled],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

// ======================== GLOBAL MINI AUDIO PLAYER ========================
export interface AudioTrack {
  id: string;
  title: string;
  subtitle?: string;
  src: string;
}

interface AudioControlContextValue {
  track: AudioTrack | null;
  playing: boolean;
  playTrack: (t: AudioTrack) => void;
  togglePlay: () => void;
  seek: (sec: number) => void;
  closePlayer: () => void;
}

interface AudioProgressContextValue {
  currentTime: number;
  duration: number;
}

const AudioControlContext = createContext<AudioControlContextValue | null>(null);
const AudioProgressContext = createContext<AudioProgressContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onDur = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => setPlaying(false);
    const onError = () => {
      if (!audio.getAttribute('src')) return;
      setPlaying(false);
      notify({ tone: 'warning', title: '音频暂时无法播放', description: '音频文件可能仍在生成或链接已失效，请稍后重试。' });
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onDur);
    audio.addEventListener('durationchange', onDur);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onDur);
      audio.removeEventListener('durationchange', onDur);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [notify]);

  const playTrack = useCallback((next: AudioTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    setTrack(next);
    if (audio.src !== new URL(next.src, window.location.origin).href) {
      audio.src = next.src;
    }
    audio.play().catch(() => {});
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }, [track]);

  const seek = useCallback((sec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, sec));
  }, []);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setTrack(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const controlValue = useMemo(
    () => ({ track, playing, playTrack, togglePlay, seek, closePlayer }),
    [track, playing, playTrack, togglePlay, seek, closePlayer],
  );
  const progressValue = useMemo(() => ({ currentTime, duration }), [currentTime, duration]);
  return (
    <AudioControlContext value={controlValue}>
      <AudioProgressContext value={progressValue}>{children}</AudioProgressContext>
    </AudioControlContext>
  );
}

export function useAudioControl() {
  const ctx = use(AudioControlContext);
  if (!ctx) throw new Error('useAudioControl must be used inside AudioPlayerProvider');
  return ctx;
}

export function useAudioProgress() {
  const ctx = use(AudioProgressContext);
  if (!ctx) throw new Error('useAudioProgress must be used inside AudioPlayerProvider');
  return ctx;
}

export function useAudioPlayer() {
  const control = useAudioControl();
  const progress = useAudioProgress();
  return { ...control, ...progress };
}

// ======================== DEDICATED HIGH-FREQUENCY SLICES ========================
interface TasksContextValue {
  activeTasks: TaskItem[];
  refreshTasks: () => Promise<void>;
}

interface NotificationsContextValue {
  notifications: NotificationItem[];
  unreadNotifications: number;
  refreshNotifications: () => Promise<void>;
}

interface AuthContextValue {
  booting: boolean;
  user: User | null;
  authConfig: AuthConfig;
  preferences: UserPreferences | null;
  refreshAll: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  setAuthenticatedUser: (u: User | null, cfg?: AuthConfig) => void;
  updateOnboarding: (patch: Partial<OnboardingState>) => Promise<void>;
  logout: () => Promise<void>;
}

interface ProjectsContextValue {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string | null) => void;
  projects: ProjectSummary[];
  projectsError: string;
  refreshProjects: () => Promise<boolean>;
}

interface BillingContextValue {
  billing: BillingOverview | null;
  billingError: string;
  refreshBilling: () => Promise<boolean>;
}

interface CapabilitiesContextValue {
  modelDefaults: ProjectModelSelection;
  capabilitiesHealth: CapabilitiesHealth | null;
  online: boolean;
  refreshBootstrap: () => Promise<void>;
}

const TasksContext = createContext<TasksContextValue | null>(null);
const NotificationsContext = createContext<NotificationsContextValue | null>(null);
const AuthContext = createContext<AuthContextValue | null>(null);
const ProjectsContext = createContext<ProjectsContextValue | null>(null);
const BillingContext = createContext<BillingContextValue | null>(null);
const CapabilitiesContext = createContext<CapabilitiesContextValue | null>(null);

// ======================== APP WORKSPACE & AUTH STORE ========================
interface AppContextValue {
  booting: boolean;
  user: User | null;
  authConfig: AuthConfig;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string | null) => void;
  projects: ProjectSummary[];
  projectsError: string;
  modelDefaults: ProjectModelSelection;
  capabilitiesHealth: CapabilitiesHealth | null;
  billing: BillingOverview | null;
  billingError: string;
  preferences: UserPreferences | null;
  notifications: NotificationItem[];
  unreadNotifications: number;
  activeTasks: TaskItem[];
  online: boolean;
  refreshAll: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  refreshProjects: () => Promise<boolean>;
  refreshBilling: () => Promise<boolean>;
  refreshNotifications: () => Promise<void>;
  refreshTasks: () => Promise<void>;
  setAuthenticatedUser: (u: User | null, cfg?: AuthConfig) => void;
  updateOnboarding: (patch: Partial<OnboardingState>) => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useToast();
  const { setTheme, setFontScale, setMotionPref } = useTheme();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    allowRegistration: true,
    requireInviteCode: false,
    announcement: '',
  });
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsError, setProjectsError] = useState('');
  const [modelDefaults, setModelDefaults] = useState<ProjectModelSelection>({});
  const [capabilitiesHealth, setCapabilitiesHealth] = useState<CapabilitiesHealth | null>(null);
  const [billing, setBilling] = useState<BillingOverview | null>(null);
  const [billingError, setBillingError] = useState('');
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [activeTasks, setActiveTasks] = useState<TaskItem[]>([]);
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const userRef = useRef<User | null>(user);
  userRef.current = user;
  const authExpiredHandledRef = useRef(false);

  const clearSessionState = useCallback(() => {
    setUser(null);
    setProjects([]);
    setProjectsError('');
    setBilling(null);
    setBillingError('');
    setNotifications([]);
    setUnreadNotifications(0);
    setWorkspaces([]);
    setActiveWorkspaceId(null);
    setActiveTasks([]);
    setPreferences(null);
    invalidateApiCache();
  }, []);

  const broadcastAuthSync = useCallback((type: 'login' | 'logout', userId?: string) => {
    try {
      window.localStorage.setItem(
        'gdai:auth-sync',
        JSON.stringify({ type, userId: userId || '', ts: Date.now() }),
      );
    } catch {}
  }, []);

  const refreshProjects = useCallback(async (): Promise<boolean> => {
    try {
      const res = await api.listProjects();
      setProjects(res.projects || []);
      setProjectsError('');
      return true;
    } catch (err) {
      setProjectsError((err as Error)?.message || '项目列表加载失败，请稍后重试');
      return false;
    }
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const boot = await api.bootstrap();
      setProjects(boot.projects || []);
      setProjectsError('');
      setModelDefaults(boot.modelDefaults || {});
      if (boot.capabilitiesHealth) setCapabilitiesHealth(boot.capabilitiesHealth);
    } catch {}
  }, []);

  const refreshBilling = useCallback(async (): Promise<boolean> => {
    try {
      const b = await api.getBillingOverview();
      setBilling(b);
      setBillingError('');
      return true;
    } catch (err) {
      setBillingError((err as Error)?.message || '积分与方案信息加载失败，请稍后重试');
      return false;
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const n = await api.listNotifications();
      setNotifications(n.notifications || []);
      setUnreadNotifications(n.unreadCount || 0);
    } catch {}
  }, []);

  const refreshTasks = useCallback(async () => {
    try {
      const t = await api.listGlobalTasks({ limit: 30 });
      setActiveTasks(t.tasks || []);
    } catch {}
  }, []);

  const hydrateWorkspace = useCallback(async () => {
    const [bootRes, wsRes, billingRes, prefsRes, notifRes, taskRes] = await Promise.allSettled([
      api.bootstrap(),
      api.listWorkspaces(),
      api.getBillingOverview(),
      api.getPreferences(),
      api.listNotifications(),
      api.listGlobalTasks({ limit: 30 }),
    ]);

    if (bootRes.status === 'fulfilled') {
      setProjects(bootRes.value.projects || []);
      setModelDefaults(bootRes.value.modelDefaults || {});
      if (bootRes.value.capabilitiesHealth) setCapabilitiesHealth(bootRes.value.capabilitiesHealth);
    }
    if (wsRes.status === 'fulfilled') {
      setWorkspaces(wsRes.value.workspaces || []);
      setActiveWorkspaceId((prev) => prev || wsRes.value.workspaces?.[0]?.id || null);
    }
    if (billingRes.status === 'fulfilled') {
      setBilling(billingRes.value);
      setBillingError('');
    } else {
      setBillingError((billingRes.reason as Error)?.message || '积分与方案信息加载失败，请稍后重试');
    }
    if (prefsRes.status === 'fulfilled') {
      const p = prefsRes.value;
      setPreferences(p);
      let localTheme: ThemeMode | null = null;
      let localTs = 0;
      const raw = readBrandStorage('theme') as ThemeMode | null;
      if (raw === 'light' || raw === 'dark' || raw === 'system') localTheme = raw;
      localTs = Number(readBrandStorage('theme:ts') || '0');
      const remoteTs = p.updatedAt ? Date.parse(p.updatedAt) : 0;
      if (localTheme && localTs > remoteTs && localTheme !== p.theme) {
        setTheme(localTheme, true);
        api.savePreferences({ theme: localTheme }).catch(() => {});
      } else if (p.theme) {
        setTheme(p.theme, true);
      }
      if (p.fontScale) setFontScale(p.fontScale, true);
      if (p.reducedMotion) setMotionPref(p.reducedMotion, true);
    }
    if (notifRes.status === 'fulfilled') {
      setNotifications(notifRes.value.notifications || []);
      setUnreadNotifications(notifRes.value.unreadCount || 0);
    }
    if (taskRes.status === 'fulfilled') {
      setActiveTasks(taskRes.value.tasks || []);
    }
  }, [setTheme, setFontScale, setMotionPref]);

  const refreshAll = useCallback(async () => {
    try {
      const me = await api.me();
      setAuthConfig(me.config || { allowRegistration: true, requireInviteCode: false, announcement: '' });
      if (me.authenticated && me.user) {
        authExpiredHandledRef.current = false;
        setUser(me.user);
        await hydrateWorkspace();
      } else {
        clearSessionState();
      }
    } catch {
      // keep existing state when offline
    } finally {
      setBooting(false);
    }
  }, [hydrateWorkspace, clearSessionState]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      orbPlay('bounce');
      orbWhisper('网络已恢复连线', 2200);
      if (!userRef.current) {
        refreshAll();
      }
    };
    const onOffline = () => {
      setOnline(false);
      orbPlay('dizzy');
      orbWhisper('网络暂时断开…', 2600);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshAll]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'gdai:auth-sync' || !e.newValue) return;
      try {
        const evt = JSON.parse(e.newValue) as { type?: string };
        if (evt.type === 'logout') {
          clearSessionState();
        } else if (evt.type === 'login') {
          authExpiredHandledRef.current = false;
          refreshAll();
        }
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [clearSessionState, refreshAll]);

  useEffect(() => {
    refreshAll();
    return onAuthExpired(() => {
      if (authExpiredHandledRef.current) return;
      authExpiredHandledRef.current = true;
      try {
        const curPath = `${window.location.pathname}${window.location.search}`;
        if (!/^(\/v2)?\/(auth|login|signin|register|signup|share)(\/|$)/.test(window.location.pathname)) {
          sessionStorage.setItem('gdai:return-to', curPath);
        }
      } catch {}
      clearSessionState();
      notify({ tone: 'warning', title: '登录状态已失效，请重新登录' });
    });
  }, [refreshAll, clearSessionState, notify]);

  // Persist local theme / fontScale / reducedMotion changes to user preferences in cloud
  useEffect(() => {
    if (!user) return;
    let timer: number | undefined;
    let pending: Partial<UserPreferences> = {};
    const onPrefChange = (ev: Event) => {
      const detail = (ev as CustomEvent<Partial<UserPreferences>>).detail;
      if (!detail) return;
      pending = { ...pending, ...detail };
      setPreferences((prev) => (prev ? { ...prev, ...detail } : prev));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const patch = pending;
        pending = {};
        api.savePreferences(patch).catch(() => {});
      }, 250);
    };
    window.addEventListener('moshu:pref-change', onPrefChange);
    return () => {
      window.removeEventListener('moshu:pref-change', onPrefChange);
      window.clearTimeout(timer);
    };
  }, [user]);

  // Live user SSE notifications + live global task queue & billing sync
  const taskSyncTimerRef = useRef<number | null>(null);
  const billingSyncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (taskSyncTimerRef.current) window.clearTimeout(taskSyncTimerRef.current);
      if (billingSyncTimerRef.current) window.clearTimeout(billingSyncTimerRef.current);
    };
  }, []);

  useSseStream(
    user ? '/api/events/user' : null,
    (msg) => {
      if (msg.kind === 'notification' && msg.notification) {
        const item = msg.notification as NotificationItem;
        setNotifications((prev) => [item, ...prev.slice(0, 49)]);
        setUnreadNotifications((c) => c + 1);
        notify({ tone: item.kind === 'error' ? 'error' : 'info', title: item.title, description: item.body });
      }
      if (msg.kind === 'task_sync') {
        if (taskSyncTimerRef.current) window.clearTimeout(taskSyncTimerRef.current);
        taskSyncTimerRef.current = window.setTimeout(() => {
          refreshTasks();
        }, 480);
        if (msg.state && ['done', 'failed', 'stopped', 'uncertain'].includes(msg.state)) {
          invalidateApiCache('/api/billing');
          invalidateApiCache('/api/projects');
          if (billingSyncTimerRef.current) window.clearTimeout(billingSyncTimerRef.current);
          billingSyncTimerRef.current = window.setTimeout(() => {
            refreshBilling();
            refreshProjects();
          }, 780);
        }
      }
    },
    () => {
      invalidateApiCache('/api/billing');
      invalidateApiCache('/api/projects');
      refreshTasks();
      refreshNotifications();
      refreshBilling();
      refreshProjects();
    },
  );

  const setAuthenticatedUser = useCallback(
    (u: User | null, cfg?: AuthConfig) => {
      if (cfg) setAuthConfig(cfg);
      if (u) {
        authExpiredHandledRef.current = false;
        setUser(u);
        broadcastAuthSync('login', u.id);
        hydrateWorkspace();
      } else {
        clearSessionState();
        broadcastAuthSync('logout');
      }
    },
    [hydrateWorkspace, clearSessionState, broadcastAuthSync],
  );

  const updateOnboarding = useCallback(async (patch: Partial<OnboardingState>) => {
    const res = await api.saveOnboarding(patch);
    setPreferences((prev) =>
      prev
        ? { ...prev, onboarding: res.onboarding }
        : {
            theme: 'system',
            locale: 'zh-CN',
            fontScale: 'normal',
            reducedMotion: 'system',
            sidebarCollapsed: false,
            onboarding: res.onboarding,
            studioPrefs: {},
            shortcuts: {},
          },
    );
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    setAuthenticatedUser(null);
  }, [setAuthenticatedUser]);

  const value = useMemo<AppContextValue>(
    () => ({
      booting,
      user,
      authConfig,
      workspaces,
      activeWorkspaceId,
      setActiveWorkspaceId,
      projects,
      projectsError,
      modelDefaults,
      capabilitiesHealth,
      billing,
      billingError,
      preferences,
      notifications,
      unreadNotifications,
      activeTasks,
      online,
      refreshAll,
      refreshBootstrap,
      refreshProjects,
      refreshBilling,
      refreshNotifications,
      refreshTasks,
      setAuthenticatedUser,
      updateOnboarding,
      logout,
    }),
    [
      booting,
      user,
      authConfig,
      workspaces,
      activeWorkspaceId,
      projects,
      projectsError,
      modelDefaults,
      capabilitiesHealth,
      billing,
      billingError,
      preferences,
      notifications,
      unreadNotifications,
      activeTasks,
      online,
      refreshAll,
      refreshBootstrap,
      refreshProjects,
      refreshBilling,
      refreshNotifications,
      refreshTasks,
      setAuthenticatedUser,
      updateOnboarding,
      logout,
    ],
  );

  // Refresh tasks & notifications quietly when user returns to foreground tab
  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshTasks();
        refreshNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user, refreshTasks, refreshNotifications]);

  const tasksSlice = useMemo(() => ({ activeTasks, refreshTasks }), [activeTasks, refreshTasks]);
  const notifSlice = useMemo(
    () => ({ notifications, unreadNotifications, refreshNotifications }),
    [notifications, unreadNotifications, refreshNotifications],
  );
  const authSlice = useMemo<AuthContextValue>(
    () => ({
      booting,
      user,
      authConfig,
      preferences,
      refreshAll,
      refreshBootstrap,
      setAuthenticatedUser,
      updateOnboarding,
      logout,
    }),
    [booting, user, authConfig, preferences, refreshAll, refreshBootstrap, setAuthenticatedUser, updateOnboarding, logout],
  );
  const projectsSlice = useMemo<ProjectsContextValue>(
    () => ({ workspaces, activeWorkspaceId, setActiveWorkspaceId, projects, projectsError, refreshProjects }),
    [workspaces, activeWorkspaceId, projects, projectsError, refreshProjects],
  );
  const billingSlice = useMemo<BillingContextValue>(
    () => ({ billing, billingError, refreshBilling }),
    [billing, billingError, refreshBilling],
  );
  const capabilitiesSlice = useMemo<CapabilitiesContextValue>(
    () => ({ modelDefaults, capabilitiesHealth, online, refreshBootstrap }),
    [modelDefaults, capabilitiesHealth, online, refreshBootstrap],
  );

  return (
    <AuthContext value={authSlice}>
      <ProjectsContext value={projectsSlice}>
        <BillingContext value={billingSlice}>
          <CapabilitiesContext value={capabilitiesSlice}>
            <TasksContext value={tasksSlice}>
              <NotificationsContext value={notifSlice}>
                <AppContext value={value}>{children}</AppContext>
              </NotificationsContext>
            </TasksContext>
          </CapabilitiesContext>
        </BillingContext>
      </ProjectsContext>
    </AuthContext>
  );
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AppStoreProvider');
  return ctx;
}

export function useProjects() {
  const ctx = use(ProjectsContext);
  if (!ctx) throw new Error('useProjects must be used inside AppStoreProvider');
  return ctx;
}

export function useBilling() {
  const ctx = use(BillingContext);
  if (!ctx) throw new Error('useBilling must be used inside AppStoreProvider');
  return ctx;
}

export function useCapabilities() {
  const ctx = use(CapabilitiesContext);
  if (!ctx) throw new Error('useCapabilities must be used inside AppStoreProvider');
  return ctx;
}

export function useActiveTasks() {
  const ctx = use(TasksContext);
  if (!ctx) throw new Error('useActiveTasks must be used inside AppStoreProvider');
  return ctx;
}

export function useNotifications() {
  const ctx = use(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used inside AppStoreProvider');
  return ctx;
}

export function useApp() {
  const ctx = use(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppStoreProvider');
  return ctx;
}
