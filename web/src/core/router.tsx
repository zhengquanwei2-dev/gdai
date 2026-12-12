import React, { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { StudioKind } from './types';
import { ConfirmModal } from '../ui/Modal';
import { syncPageMetadata } from './pageMetadata';

export type AppRoute =
  | { page: 'home' }
  | { page: 'discover'; caseId?: string }
  | { page: 'produce'; projectId?: string }
  | { page: 'auth' }
  | { page: 'policy'; document: 'terms' | 'privacy' | 'ai-disclaimer' }
  | { page: 'projects' }
  | { page: 'studio'; projectId: string; studio: StudioKind }
  | { page: 'resources' }
  | { page: 'marketplace' }
  | { page: 'capabilities' }
  | { page: 'billing' }
  | { page: 'support' }
  | { page: 'settings'; section: string }
  | { page: 'admin'; section: string }
  | { page: 'share'; slug: string }
  | { page: 'download' };

const BASE_PREFIX = typeof window !== 'undefined' && window.location.pathname.startsWith('/v2') ? '/v2' : '';

function stripBase(pathname: string): string {
  if (BASE_PREFIX && pathname.startsWith(BASE_PREFIX)) {
    const rest = pathname.slice(BASE_PREFIX.length);
    return rest || '/';
  }
  return pathname || '/';
}

const VALID_STUDIOS = new Set<StudioKind>(['chat', 'image', 'speech', 'code', 'workflow', 'canvas', 'files']);

export function parseLocation(pathname: string, hash: string): AppRoute {
  // Automatically translate legacy #/... hash URLs cleanly
  if (hash && hash.startsWith('#/')) {
    const clean = hash.slice(1).split('?')[0];
    const segs = clean.split('/').filter(Boolean);
    if (segs[0] === 'project' && segs[1]) {
      const st = VALID_STUDIOS.has(segs[2] as StudioKind) ? (segs[2] as StudioKind) : 'chat';
      return { page: 'studio', projectId: decodeURIComponent(segs[1]), studio: st };
    }
    if (segs[0] === 'projects') return { page: 'projects' };
    if (segs[0] === 'resources') return { page: 'resources' };
    if (segs[0] === 'extensions' || segs[0] === 'capabilities') return { page: 'capabilities' };
    if (segs[0] === 'settings') return { page: 'settings', section: segs[1] || 'account' };
    if (segs[0] === 'admin') return { page: 'admin', section: segs[1] || 'overview' };
  }

  const p = stripBase(pathname);
  const segs = p.split('/').filter(Boolean);
  if (!segs.length || segs[0] === 'index.html') return { page: 'home' };

  switch (segs[0]) {
    case 'discover': {
      if (!segs[1]) return { page: 'discover' };
      try {
        return { page: 'discover', caseId: decodeURIComponent(segs[1]) };
      } catch {
        return { page: 'discover' };
      }
    }
    case 'produce': return {page:'produce', projectId:segs[1]};
    case 'terms':
      return { page: 'policy', document: 'terms' };
    case 'privacy':
      return { page: 'policy', document: 'privacy' };
    case 'ai-disclaimer':
      return { page: 'policy', document: 'ai-disclaimer' };
    case 'auth':
    case 'login':
    case 'signin':
    case 'register':
    case 'signup':
      return { page: 'auth' };
    case 'projects':
      return { page: 'projects' };
    case 'studio':
    case 'project':
      if (segs[1]) {
        const st = VALID_STUDIOS.has(segs[2] as StudioKind) ? (segs[2] as StudioKind) : 'chat';
        return { page: 'studio', projectId: decodeURIComponent(segs[1]), studio: st };
      }
      return { page: 'projects' };
    case 'resources':
    case 'assets':
    case 'files':
      return { page: 'resources' };
    case 'marketplace':
    case 'templates':
    case 'market':
      return { page: 'marketplace' };
    case 'capabilities':
    case 'extensions':
    case 'skills':
    case 'plugins':
    case 'mcp':
      return { page: 'capabilities' };
    case 'billing':
    case 'plans':
    case 'pricing':
      return { page: 'billing' };
    case 'support':
    case 'help':
    case 'tickets':
      return { page: 'support' };
    case 'settings':
      return { page: 'settings', section: segs[1] || 'account' };
    case 'admin':
      return { page: 'admin', section: segs[1] || 'overview' };
    case 'share':
      if (segs[1]) return { page: 'share', slug: decodeURIComponent(segs[1]) };
      return { page: 'home' };
    case 'download':
      return { page: 'download' };
    default:
      return { page: 'home' };
  }
}

export function routeToPath(route: AppRoute): string {
  if (route.page === 'discover') {
    const suffix = route.caseId ? `/${encodeURIComponent(route.caseId)}` : '';
    return `${BASE_PREFIX}/discover${suffix}`;
  }
  if(route.page==='produce') return BASE_PREFIX+'/produce'+(route.projectId?'/'+encodeURIComponent(route.projectId):'');
  let rel = '/';
  switch (route.page) {
    case 'home':
      rel = '/';
      break;
    case 'auth':
      rel = '/auth';
      break;
    case 'policy':
      rel = `/${route.document}`;
      break;
    case 'projects':
      rel = '/projects';
      break;
    case 'studio':
      rel = `/studio/${encodeURIComponent(route.projectId)}/${route.studio}`;
      break;
    case 'resources':
      rel = '/resources';
      break;
    case 'marketplace':
      rel = '/marketplace';
      break;
    case 'capabilities':
      rel = '/capabilities';
      break;
    case 'billing':
      rel = '/billing';
      break;
    case 'support':
      rel = '/support';
      break;
    case 'settings':
      rel = `/settings/${route.section || 'account'}`;
      break;
    case 'admin':
      rel = `/admin/${route.section || 'overview'}`;
      break;
    case 'share':
      rel = `/share/${encodeURIComponent(route.slug)}`;
      break;
    case 'download':
      rel = '/download';
      break;
  }
  return `${BASE_PREFIX}${rel}`;
}

export function routePageTitle(route: AppRoute): string {
  if (route.page==='discover') return '案例库 · 果冻AI';
  if (route.page==='produce') return '超级创作 · 果冻AI';
  const suffix = '果冻AI';
  switch (route.page) {
    case 'home':
      return `果冻 AI · 图文、海报、配音与网页创作`;
    case 'auth':
      return `账号登录 · ${suffix}`;
    case 'policy':
      return `${route.document === 'terms' ? '使用条款' : route.document === 'privacy' ? '隐私说明' : 'AI 内容免责声明'} · ${suffix}`;
    case 'projects':
      return `项目库 · ${suffix}`;
    case 'studio': {
      const names: Record<StudioKind, string> = {
        chat: '深度对话',
        image: '图像暗房',
        speech: '多轨配音台',
        code: '编程 IDE',
        workflow: '工作流',
        canvas: '灵感白板',
        files: '项目资产',
      };
      return `${names[route.studio]} · ${suffix}`;
    }
    case 'resources':
      return `云端资产 · ${suffix}`;
    case 'marketplace':
      return `模板市场 · ${suffix}`;
    case 'capabilities':
      return `能力扩展 · ${suffix}`;
    case 'billing':
      return `积分与方案 · ${suffix}`;
    case 'support':
      return `支持工单 · ${suffix}`;
    case 'settings':
      return `偏好设置 · ${suffix}`;
    case 'admin':
      return `运营后台 · ${suffix}`;
    case 'share':
      return `作品分享 · ${suffix}`;
    case 'download':
      return `客户端下载 · ${suffix}`;
  }
}

export type NavigationGuard = (nextPath?: string) => string | null | undefined;

interface RouterContextValue {
  route: AppRoute;
  navigate: (to: AppRoute | string, opts?: { replace?: boolean; force?: boolean }) => void;
  goBack: () => void;
  registerGuard: (guard: NavigationGuard) => () => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseLocation(window.location.pathname, window.location.hash),
  );

  const transitioningRef = useRef(false);
  const guardsRef = useRef<Set<NavigationGuard>>(new Set());
  const [pendingNav, setPendingNav] = useState<
    | {
        kind: 'nav';
        to: AppRoute | string;
        opts?: { replace?: boolean; force?: boolean };
        message: string;
      }
    | {
        kind: 'back';
        message: string;
      }
    | null
  >(null);

  const registerGuard = useCallback((guard: NavigationGuard) => {
    guardsRef.current.add(guard);
    return () => {
      guardsRef.current.delete(guard);
    };
  }, []);

  const performNavigate = useCallback((to: AppRoute | string, opts?: { replace?: boolean }) => {
    const professionalStudio = typeof to !== 'string' && to.page === 'studio' &&
      new URLSearchParams(window.location.search).get('view') === 'studio';
    const nextPath = typeof to === 'string'
      ? (to.startsWith('/v2') || to.startsWith('http') ? to : `${BASE_PREFIX}${to.startsWith('/') ? to : '/' + to}`)
      : routeToPath(to) + (professionalStudio ? '?view=studio' : '');
    if (opts?.replace) {
      window.history.replaceState(null, '', nextPath);
    } else {
      window.history.pushState(null, '', nextPath);
    }
    const parsed = parseLocation(window.location.pathname, '');
    const reduced =
      document.documentElement.dataset.motion === 'reduced' ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const startVT = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      }
    ).startViewTransition;

    const isMobileShell =
      document.documentElement.classList.contains('is-mobile-app') || window.innerWidth <= 820;

    const focusMain = () => {
      window.scrollTo(0, 0);
      if (isMobileShell) {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        return;
      }
      const main = document.getElementById('ms-main-content');
      if (main) {
        main.scrollTop = 0;
        main.focus({ preventScroll: true });
      }
    };

    if (
      startVT &&
      !isMobileShell &&
      !reduced &&
      !transitioningRef.current &&
      !document.documentElement.classList.contains('ms-theme-iris')
    ) {
      transitioningRef.current = true;
      try {
        const vt = startVT.call(document, () => {
          flushSync(() => setRoute(parsed));
        });
        vt.finished
          .catch(() => {})
          .finally(() => {
            transitioningRef.current = false;
            focusMain();
          });
      } catch {
        transitioningRef.current = false;
        setRoute(parsed);
        window.requestAnimationFrame(focusMain);
      }
    } else {
      setRoute(parsed);
      window.requestAnimationFrame(focusMain);
    }
  }, []);

  const navigate = useCallback((to: AppRoute | string, opts?: { replace?: boolean; force?: boolean }) => {
    const nextPath = typeof to === 'string'
      ? (to.startsWith('/v2') || to.startsWith('http') ? to : `${BASE_PREFIX}${to.startsWith('/') ? to : '/' + to}`)
      : routeToPath(to);
    const nextBasePath = nextPath.split('?')[0].split('#')[0];
    if (!opts?.force && nextBasePath !== window.location.pathname) {
      for (const g of guardsRef.current) {
        const msg = g(nextBasePath);
        if (msg) {
          setPendingNav({ kind: 'nav', to, opts, message: msg });
          return;
        }
      }
    }
    performNavigate(to, opts);
  }, [performNavigate]);

  // Canonicalize alias URLs (e.g. /login -> /auth, /assets -> /resources, /skills -> /capabilities) cleanly
  useEffect(() => {
    const canonical = routeToPath(route);
    const currentBase = window.location.pathname;
    if (/\/(register|signup)\/?$/.test(currentBase)) return;
    if (canonical && currentBase !== canonical && !currentBase.startsWith('/v2/assets')) {
      const qs = window.location.search || '';
      const fragment = window.location.hash.startsWith('#/') ? '' : window.location.hash;
      window.history.replaceState(null, '', `${canonical}${qs}${fragment}`);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goBack = useCallback(() => {
    for (const g of guardsRef.current) {
      const msg = g(undefined);
      if (msg) {
        setPendingNav({ kind: 'back', message: msg });
        return;
      }
    }
    if (window.history.length > 1) window.history.back();
    else navigate({ page: 'home' });
  }, [navigate]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      for (const g of guardsRef.current) {
        const msg = g(undefined);
        if (msg) {
          e.preventDefault();
          e.returnValue = msg;
          return msg;
        }
      }
      return undefined;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  useEffect(() => {
    const onPop = () => {
      setRoute(parseLocation(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  useEffect(() => {
    syncPageMetadata(stripBase(window.location.pathname), routePageTitle(route));
  }, [route]);

  const value = useMemo(() => ({ route, navigate, goBack, registerGuard }), [route, navigate, goBack, registerGuard]);
  return (
    <RouterContext value={value}>
      {children}
      <ConfirmModal
        open={Boolean(pendingNav)}
        onOpenChange={(v) => {
          if (!v) setPendingNav(null);
        }}
        title="有尚未保存的改动"
        description={pendingNav?.message || '当前页面存在未保存改动，离开后改动将不会自动提交。'}
        confirmLabel="仍要离开"
        danger
        onConfirm={() => {
          if (!pendingNav) return;
          const target = pendingNav;
          setPendingNav(null);
          if (target.kind === 'back') {
            if (window.history.length > 1) window.history.back();
            else performNavigate({ page: 'home' });
          } else {
            performNavigate(target.to, target.opts);
          }
        }}
      />
    </RouterContext>
  );
}

/** Supports Ctrl/Cmd/Middle-click opening real href in a new tab while keeping smooth SPA left-click transitions */
export function isPlainLeftClick(e: React.MouseEvent<HTMLAnchorElement>): boolean {
  return !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
}

export function useRouter(): RouterContextValue {
  const ctx = use(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
