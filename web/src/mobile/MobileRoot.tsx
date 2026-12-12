import { useState } from 'react';
import { Bell, Moon, Sun } from 'lucide-react';
import { useRouter } from '../core/router';
import { useNotifications, useTheme } from '../core/store';
import { NotificationDrawer } from '../shells/NotificationDrawer';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileChatView } from './MobileChatView';
import { MobileImageView } from './MobileImageView';
import { MobileSpeechView } from './MobileSpeechView';
import { MobileWorksView } from './MobileWorksView';
import { MobileProfileView } from './MobileProfileView';
import { useMobileViewport } from './useMobileViewport';
import './mobile.css';

export function MobileRoot() {
  const { route } = useRouter();
  const routeKey = route.page === 'studio' ? `studio:${route.projectId}:${route.studio}` : route.page;
  useMobileViewport(routeKey);
  const { resolvedTheme, toggleTheme } = useTheme();
  const { unreadNotifications } = useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);

  if (route.page === 'studio') {
    if (route.studio === 'image') return <MobileImageView key={routeKey} projectId={route.projectId} />;
    if (route.studio === 'speech') return <MobileSpeechView key={routeKey} projectId={route.projectId} />;
    if (route.studio === 'chat') return <MobileChatView key={routeKey} projectId={route.projectId} />;
  }

  const works = route.page === 'projects';
  return (
    <div className="m-app">
      <header className="m-topbar">
        <div className="m-topbar-brand">
          <img src="/brand.svg" width={24} height={24} alt="果冻AI" />
          <span className="m-topbar-title">{works ? '我的作品' : '我的'}</span>
        </div>
        <div className="m-topbar-actions">
          <button
            type="button"
            className="m-icon-btn"
            aria-label={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
            onClick={(e) => toggleTheme(e)}
          >
            {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="m-icon-btn"
            aria-label={`打开通知中心（${unreadNotifications} 条未读）`}
            onClick={() => setNotifOpen(true)}
          >
            <Bell size={17} />
            {unreadNotifications > 0 && <span className="m-badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>
      <main className="m-stage" key={routeKey}>
        {works ? <MobileWorksView /> : <MobileProfileView />}
      </main>
      <MobileBottomNav />
      {notifOpen && <NotificationDrawer open={notifOpen} onOpenChange={setNotifOpen} />}
    </div>
  );
}
