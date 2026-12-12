import type { AppRoute } from './router';

export const routeLoaders = {
  auth: () => import('../pages/AuthPage').then((m) => ({ default: m.AuthPage })),
  policy: () => import('../pages/PolicyPage').then((m) => ({ default: m.PolicyPage })),
  projects: () => import('../pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
  resources: () => import('../pages/ResourcesPage').then((m) => ({ default: m.ResourcesPage })),
  marketplace: () => import('../pages/MarketplacePage').then((m) => ({ default: m.MarketplacePage })),
  capabilities: () => import('../pages/CapabilitiesPage').then((m) => ({ default: m.CapabilitiesPage })),
  billing: () => import('../pages/BillingPage').then((m) => ({ default: m.BillingPage })),
  support: () => import('../pages/SupportPage').then((m) => ({ default: m.SupportPage })),
  settings: () => import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
  share: () => import('../pages/PublicSharePage').then((m) => ({ default: m.PublicSharePage })),
  download: () => import('../pages/DownloadPage').then((m) => ({ default: m.DownloadPage })),
  studio: () => import('../studios/StudioWorkspace').then((m) => ({ default: m.StudioWorkspace })),
  admin: () => import('../pages/AdminConsolePage').then((m) => ({ default: m.AdminConsolePage })),
  onboarding: () => import('../pages/OnboardingOverlay').then((m) => ({ default: m.OnboardingOverlay })),
} as const;

type PreloadKey = keyof typeof routeLoaders;
const preloaded = new Set<PreloadKey>();

export function preloadRoute(page: AppRoute['page'] | 'onboarding'): void {
  if (page === 'home') return;
  const key = page as PreloadKey;
  if (!(key in routeLoaders) || preloaded.has(key)) return;
  preloaded.add(key);
  routeLoaders[key]().catch(() => {
    preloaded.delete(key);
  });
}
