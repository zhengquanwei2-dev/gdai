import { useMobileIndicator } from '../core/motion';
import { Compass, FolderClosed, Sparkles, UserRound } from 'lucide-react';
import { isPlainLeftClick, routeToPath, useRouter, type AppRoute } from '../core/router';
import { useAuth, useNotifications } from '../core/store';
import './mobileNavigation.css';

const tabs = [
  { label: '创作', icon: Sparkles, to: { page: 'home' } },
  { label: '发现', icon: Compass, to: { page: 'discover' } },
  { label: '作品', icon: FolderClosed, to: { page: 'projects' } },
  { label: '我的', icon: UserRound, to: { page: 'settings', section: 'account' } },
] as const;

function activePage(page: AppRoute['page']) {
  if (page === 'marketplace') return 'discover';
  if (page === 'resources') return 'projects';
  if (['settings', 'billing', 'support', 'admin', 'download', 'capabilities'].includes(page)) return 'settings';
  return page === 'studio' || page === 'produce' ? 'home' : page;
}

export function MobileBottomNav() {
  const { user } = useAuth();
  const { route, navigate } = useRouter();
  const { unreadNotifications } = useNotifications();
  const active = activePage(route.page);
  const nav = useMobileIndicator(active);
  return (
    <nav ref={nav} className="gdai-mobile-nav" aria-label="底部主导航">
      {tabs.map(({ label, icon: Icon, to }) => {
        const selected = active === to.page;
        const unread = to.page === 'settings' && unreadNotifications > 0;
        return (
          <a
            key={to.page}
            href={routeToPath(to)}
            aria-current={selected ? 'page' : undefined}
            aria-label={unread ? `我的，${unreadNotifications} 条未读通知` : label}
            onClick={(event) => {
              if (!isPlainLeftClick(event)) return;
              event.preventDefault();
              if (!user && (to.page === 'settings' || to.page === 'projects')) {
                try { sessionStorage.setItem('gdai:return-to', routeToPath(to)); } catch {}
                navigate({ page: 'auth' });
                return;
              }
              if (routeToPath(to) !== routeToPath(route)) navigate(to);
            }}
          >
            <span className="gdai-tab-icon">
              <Icon size={20} strokeWidth={selected ? 2.3 : 1.8} aria-hidden="true" />
              {unread && <i aria-hidden="true" />}
            </span>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
