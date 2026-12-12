import React, { useState } from 'react';
import { Bell, CheckCheck, FolderClosed, Moon, Pause, Play, Sparkles, Sun, User, X } from 'lucide-react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import { useAudioControl, useNotifications, useTheme } from '../core/store';
import { Button, formatRelativeTime } from '../ui/Primitives';
import { MobileBottomSheet } from './MobileBottomSheet';
import { MobileHomeView } from './MobileHomeView';
import { MobileChatView } from './MobileChatView';
import { MobileImageView } from './MobileImageView';
import { MobileSpeechView } from './MobileSpeechView';
import { MobileWorksView } from './MobileWorksView';
import { MobileProfileView } from './MobileProfileView';
import { useMobileViewport } from './useMobileViewport';
import './mobile.css';

export function MobileRoot() {
  const { route, navigate } = useRouter();
  const routeKey = route.page === 'studio' ? `studio:${route.projectId}:${route.studio}` : route.page;
  useMobileViewport(routeKey);
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notifications, unreadNotifications, refreshNotifications } = useNotifications();
  const { track: currentTrack, playing, togglePlay, closePlayer } = useAudioControl();
  const [notifOpen, setNotifOpen] = useState(false);

  // Fullscreen focused studio routes
  if (route.page === 'studio') {
    if (route.studio === 'image') return <MobileImageView projectId={route.projectId} />;
    if (route.studio === 'speech') return <MobileSpeechView projectId={route.projectId} />;
    return <MobileChatView projectId={route.projectId} />;
  }

  const activeTab = route.page === 'projects' ? 'works' : route.page === 'settings' ? 'me' : 'home';

  const pageTitle = activeTab === 'works' ? '我的作品' : activeTab === 'me' ? '我的' : '果冻AI';

  const bottomNavContent = (
    <>
      {currentTrack && (
        <div className="m-mini-audio" role="region" aria-label="音频播放条">
          <button
            type="button"
            className="m-icon-btn"
            aria-label={playing ? '暂停播放' : '继续播放'}
            onClick={togglePlay}
            style={{ width: 32, height: 32, background: 'var(--brand)', color: 'var(--ink-on-brand)', borderColor: 'transparent' }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <span style={{ flex: 1, minWidth: 0, fontSize: '0.84rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentTrack.title}
          </span>
          <button type="button" className="m-icon-btn" aria-label="关闭播放器" onClick={closePlayer} style={{ width: 30, height: 30 }}>
            <X size={14} />
          </button>
        </div>
      )}
      <nav className="m-tabbar" aria-label="底部主导航">
        <button
          type="button"
          className={`m-tab-btn ${activeTab === 'home' ? 'is-active' : ''}`}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          onClick={() => navigate({ page: 'home' })}
        >
          <Sparkles size={19} />
          <span>创作</span>
        </button>
        <button
          type="button"
          className={`m-tab-btn ${activeTab === 'works' ? 'is-active' : ''}`}
          aria-current={activeTab === 'works' ? 'page' : undefined}
          onClick={() => navigate({ page: 'projects' })}
        >
          <FolderClosed size={19} />
          <span>作品</span>
        </button>
        <button
          type="button"
          className={`m-tab-btn ${activeTab === 'me' ? 'is-active' : ''}`}
          aria-current={activeTab === 'me' ? 'page' : undefined}
          onClick={() => navigate({ page: 'settings', section: 'account' })}
        >
          <User size={19} />
          <span>我的</span>
        </button>
      </nav>
    </>
  );

  return (
    <div className="m-app">
      {/* Slim Native Topbar */}
      <header className="m-topbar">
        <div className="m-topbar-brand">
          <img src="/brand.svg" width={24} height={24} alt="果冻AI" />
          <span className="m-topbar-title">{pageTitle}</span>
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
            aria-label="打开通知消息"
            onClick={() => setNotifOpen(true)}
          >
            <Bell size={17} />
            {unreadNotifications > 0 && <span className="m-badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Home renders its own unified scrollable stage + docked composer above the tabbar so NOTHING ever overlaps! */}
      {activeTab === 'home' ? (
        <MobileHomeView bottomNav={bottomNavContent} />
      ) : (
        <>
          <main className="m-stage" key={activeTab}>
            {activeTab === 'works' ? <MobileWorksView /> : <MobileProfileView />}
          </main>
          <div className="m-bottom-region">{bottomNavContent}</div>
        </>
      )}

      {/* Notifications Bottom Sheet */}
      <MobileBottomSheet open={notifOpen} onClose={() => setNotifOpen(false)} title="消息通知">
        {unreadNotifications > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              await api.markAllNotificationsRead().catch(() => {});
              await refreshNotifications();
            }}
          >
            <CheckCheck size={14} /> 全部标为已读
          </Button>
        )}
        {notifications.length === 0 ? (
          <p style={{ margin: '12px 0', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
            暂时没有新通知
          </p>
        ) : (
          notifications.slice(0, 20).map((n) => (
            <div key={n.id} className="m-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ fontSize: '0.9rem' }}>{n.title}</strong>
              {n.body && <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{n.body}</span>}
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{formatRelativeTime(n.createdAt)}</span>
            </div>
          ))
        )}
      </MobileBottomSheet>
    </div>
  );
}
