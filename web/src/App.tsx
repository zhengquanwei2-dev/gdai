import React, { Suspense, useEffect, useState } from 'react';
import { AppStoreProvider, AudioPlayerProvider, ThemeProvider, ToastProvider, useAuth, useProjects } from './core/store';
import { lazyWithRetry } from './core/lazyWithRetry';
import { preloadRoute, routeLoaders } from './core/routePreload';
import { I18nProvider } from './core/i18n';
import { RouterProvider, routePageTitle, useRouter } from './core/router';
import { ToastStack } from './ui/ToastStack';
import { TooltipProvider } from './ui/Tooltip';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { PageSkeleton } from './ui/Skeleton';
import { setOrbScene, type OrbSceneKind } from './orb/orbDirector';
import { useMobileMode } from './mobile/useMobileMode';

const PublicShowcase = lazyWithRetry(() => import('./showcase/PublicShowcase'), 'showcase');
const Production = lazyWithRetry(() => import('./production/Production'), 'production');
const DesktopAppShell = lazyWithRetry(() => import('./shells/AppShell').then((m) => ({ default: m.AppShell })), 'desktop-shell');
const DesktopHomePage = lazyWithRetry(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })), 'desktop-home');
const MobileRoot = lazyWithRetry(() => import('./mobile/MobileRoot').then((m) => ({ default: m.MobileRoot })), 'mobile-root');
const MobileAuthView = lazyWithRetry(() => import('./mobile/MobileAuthView').then((m) => ({ default: m.MobileAuthView })), 'mobile-auth');

const AuthPage = lazyWithRetry(routeLoaders.auth, 'auth-page');
const ProjectsPage = lazyWithRetry(routeLoaders.projects, 'projects-page');
const ResourcesPage = lazyWithRetry(routeLoaders.resources, 'resources-page');
const MarketplacePage = lazyWithRetry(routeLoaders.marketplace, 'marketplace-page');
const CapabilitiesPage = lazyWithRetry(routeLoaders.capabilities, 'capabilities-page');
const BillingPage = lazyWithRetry(routeLoaders.billing, 'billing-page');
const SupportPage = lazyWithRetry(routeLoaders.support, 'support-page');
const SettingsPage = lazyWithRetry(routeLoaders.settings, 'settings-page');
const PublicSharePage = lazyWithRetry(routeLoaders.share, 'public-share');
const DownloadPage = lazyWithRetry(routeLoaders.download, 'download-page');
const PolicyPage = lazyWithRetry(routeLoaders.policy, 'policy-page');
const OnboardingOverlay = lazyWithRetry(routeLoaders.onboarding, 'onboarding-overlay');
const StudioWorkspace = lazyWithRetry(routeLoaders.studio, 'studio-workspace');
const AdminConsolePage = lazyWithRetry(routeLoaders.admin, 'admin-console');

function AppRouterView() {
  const { booting, user, preferences } = useAuth();
  const { projects } = useProjects();
  const { route, navigate } = useRouter();
  const isMobile = useMobileMode();
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    if (!user || isMobile) return;
    // Idle prefetch StudioWorkspace so first project entry is instant and resilient
    const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let timer: number | undefined;
    let idleId: number | undefined;
    const warm = () => {
      preloadRoute('studio');
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(warm, { timeout: 2500 });
    } else {
      timer = window.setTimeout(warm, 2200);
    }
    return () => {
      if (idleId !== undefined && typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [user]);

  useEffect(() => {
    if (!booting && (route.page==='discover'||(!user && route.page==='home'))) {
      document.title = '果冻AI · 从灵感到一整套作品';
    } else if (!booting && user && route.page === 'produce') {
      document.title = routePageTitle(route);
    } else if (!booting && (!user || route.page === 'auth') && route.page !== 'share' && route.page !== 'download' && route.page !== 'policy') {
      document.title = '账号登录 · 果冻AI';
    }
  }, [booting, user, route]);

  useEffect(() => {
    const nextScene: OrbSceneKind =
      route.page === 'studio'
        ? route.studio
        : (['home', 'projects', 'resources', 'marketplace', 'capabilities', 'billing', 'support', 'settings', 'admin', 'auth', 'download'].includes(route.page)
            ? (route.page as OrbSceneKind)
            : 'home');
    setOrbScene(nextScene);
  }, [route]);

  useEffect(() => {
    if (
      !isMobile &&
      user &&
      preferences?.onboarding &&
      !preferences.onboarding.completed &&
      !preferences.onboarding.skipped &&
      route.page === 'home'
    ) {
      setOnboardingOpen(true);
    }
  }, [isMobile, user, preferences, route.page]);

  // Public unauthenticated routes
  if (route.page === 'policy') {
    return (
      <Suspense fallback={<PageSkeleton variant="boot" label="正在载入法律与隐私说明…" />}>
        <PolicyPage document={route.document} />
      </Suspense>
    );
  }
  if (route.page === 'share') {
    return (
      <Suspense fallback={<PageSkeleton variant="boot" label="正在载入公开分享作品…" />}>
        <PublicSharePage slug={route.slug} />
      </Suspense>
    );
  }
  if (route.page === 'download' && (!user || isMobile)) {
    return (
      <Suspense fallback={<PageSkeleton variant="boot" label="正在载入下载页…" />}>
        <DownloadPage />
      </Suspense>
    );
  }

  if (booting) {
    return <PageSkeleton variant="boot" label="正在连接果冻AI 工作空间…" />;
  }

  if (route.page==='discover' || (!user && route.page==='home' && !new URLSearchParams(location.search).has('invite'))) {
    return <Suspense fallback={<PageSkeleton variant="boot" label="正在打开作品库…" />}>
      <PublicShowcase discover={route.page==='discover'} signedIn={!!user}
        onWorkspace={()=>navigate(user?{page:'home'}:{page:'auth'})}
        onLogin={()=>navigate({page:'auth'})}
        onStart={seed=>{
          sessionStorage.setItem('gdai:production',JSON.stringify(seed));
          if (!user) sessionStorage.setItem('gdai:return-to','/produce');
          navigate(user?{page:'produce'}:{page:'auth'});
        }}/>
    </Suspense>;
  }
  if(user && route.page==='produce'){
    return <Suspense fallback={<PageSkeleton variant="boot" label="正在整理创作单…" />}>
      <Production key={route.projectId||'new'} projectId={route.projectId}/>
    </Suspense>;
  }

  if (!user || route.page === 'auth') {
    return (
      <Suspense fallback={<PageSkeleton variant="boot" label="正在载入登录页…" />}>
        {isMobile ? <MobileAuthView /> : <AuthPage />}
      </Suspense>
    );
  }

  const useMobileShell = isMobile && (
    route.page === 'home' ||
    route.page === 'projects' ||
    (route.page === 'settings' && route.section === 'account') ||
    (route.page === 'studio' && ['chat', 'image', 'speech'].includes(route.studio))
  );
  if (useMobileShell) {
    return (
      <Suspense fallback={<PageSkeleton variant="boot" label="正在进入果冻AI 轻享版…" />}>
        <MobileRoot />
      </Suspense>
    );
  }

  const crumbLabel = (() => {
    switch (route.page) {
      case 'home':
        return '开始创作';
      case 'projects':
        return '项目库';
      case 'resources':
        return '数字资产';
      case 'marketplace':
        return '模板市场';
      case 'capabilities':
        return '技能与 MCP';
      case 'billing':
        return '积分与方案';
      case 'support':
        return '工单帮助';
      case 'settings':
        return '偏好设置';
      case 'admin':
        return '运营后台';
      case 'download':
        return '客户端下载';
      case 'studio': {
        const p = projects.find((x) => x.id === route.projectId);
        return p ? p.title : '项目工作台';
      }
      default:
        return '果冻AI';
    }
  })();

  return (
    <>
      <Suspense fallback={<PageSkeleton variant="boot" label="正在载入果冻AI 工作台…" />}>
        <DesktopAppShell crumb={crumbLabel}>
          <Suspense
            fallback={
              <PageSkeleton
                variant={route.page === 'studio' ? 'studio' : route.page === 'home' ? 'workspace' : 'list'}
                label="正在按需载入模块…"
              />
            }
          >
            {route.page === 'home' && <DesktopHomePage />}
            {route.page === 'projects' && <ProjectsPage />}
            {route.page === 'resources' && <ResourcesPage />}
            {route.page === 'marketplace' && <MarketplacePage />}
            {route.page === 'capabilities' && <CapabilitiesPage />}
            {route.page === 'billing' && <BillingPage />}
            {route.page === 'support' && <SupportPage />}
            {route.page === 'settings' && (
              <SettingsPage section={route.section} onReplayOnboarding={() => setOnboardingOpen(true)} />
            )}
            {route.page === 'download' && <DownloadPage />}
            {route.page === 'studio' && <StudioWorkspace projectId={route.projectId} studio={route.studio} />}
            {route.page === 'admin' && <AdminConsolePage section={route.section} />}
          </Suspense>
        </DesktopAppShell>
      </Suspense>

      {onboardingOpen && (
        <Suspense fallback={null}>
          <OnboardingOverlay open={onboardingOpen} onOpenChange={setOnboardingOpen} />
        </Suspense>
      )}
    </>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AudioPlayerProvider>
              <TooltipProvider>
                <RouterProvider>
                  <AppStoreProvider>
                    <AppRouterView />
                    <ToastStack />
                  </AppStoreProvider>
                </RouterProvider>
              </TooltipProvider>
            </AudioPlayerProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
