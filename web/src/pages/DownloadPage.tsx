import React, { useEffect, useMemo, useState } from 'react';
import { Download, Globe, MonitorDown, Smartphone } from 'lucide-react';
import { Badge, Button } from '../ui/Primitives';
import { useRouter } from '../core/router';
import { useToast } from '../core/store';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type VisitorOs = 'android' | 'ios' | 'macos' | 'windows' | 'other';

function detectVisitorOs(): VisitorOs {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/mac os x|macintosh/i.test(ua)) return 'macos';
  if (/windows|win32|win64/i.test(ua)) return 'windows';
  return 'other';
}

const OS_LABEL: Record<VisitorOs, string> = {
  android: 'Android',
  ios: 'iOS',
  macos: 'macOS',
  windows: 'Windows',
  other: '当前设备',
};

export function DownloadPage() {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const visitorOs = useMemo(() => detectVisitorOs(), []);
  const isAndroid = visitorOs === 'android';
  const isWebMatched = visitorOs === 'windows' || visitorOs === 'macos' || visitorOs === 'ios';
  const [pwaPrompt, setPwaPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPwaPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!pwaPrompt) return;
    await pwaPrompt.prompt();
    const res = await pwaPrompt.userChoice;
    if (res.outcome === 'accepted') {
      notify({ tone: 'success', title: '果冻AI 桌面应用已添加至您的设备' });
      setPwaPrompt(null);
    }
  };

  return (
    <div className="ms-page">
      <div
        className="ms-card ms-card-pad"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
          borderRadius: 24,
          background: 'radial-gradient(420px circle at 12% 20%, color-mix(in srgb, var(--brand) 14%, transparent), transparent 65%), var(--bg-glass)',
          backdropFilter: 'blur(20px) saturate(1.4)',
          border: '1px solid var(--border-strong)',
          boxShadow: 'var(--card-sheen), var(--shadow-float)',
        }}
      >
        <InlineOrbAvatar size={88} elevated initialAction="upload" clickAction="celebrate" label="果冻AI 多端助手" />
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Badge tone="brand">多端云端实时同步</Badge>
            {visitorOs !== 'other' && (
              <Badge tone="success">已识别当前平台：{OS_LABEL[visitorOs]}</Badge>
            )}
          </div>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.65rem' }}>果冻AI 客户端下载中心</h1>
          <p className="ms-hint" style={{ margin: 0 }}>
            电脑网页版与安卓客户端共享同一账号，所有项目、历史对话与作品自动云端同步。
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate({ page: 'home' })}>
          直接进入网页工作台
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>
        <article
          className="ms-card ms-card-pad"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            borderColor: isAndroid ? 'var(--brand)' : undefined,
            boxShadow: isAndroid ? '0 0 0 1px var(--brand-border)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Smartphone size={22} style={{ color: 'var(--brand)' }} />
            <Badge tone={isAndroid ? 'success' : 'brand'}>
              {isAndroid ? '适配当前设备 · Android 旗舰推荐' : 'Android 旗舰版 · v7.0.0'}
            </Badge>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Android 原生旗舰版</h2>
          <p className="ms-hint" style={{ margin: 0, flex: 1 }}>
            原生丝滑手势、本地草稿自动保存与更流畅的涂抹修图体验，随时随地与电脑端无缝衔接。
          </p>
          <a className="ms-btn ms-btn-primary" href="/app/MoshuStudio-7.0.0-native-release.apk" download="果冻AI-安卓旗舰版-v7.0.0.apk">
            <Download size={15} /> 下载原生安装包
          </a>
        </article>

        <article
          className="ms-card ms-card-pad"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            borderColor: isAndroid ? 'var(--brand-border)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Smartphone size={22} style={{ color: 'var(--accent-bronze)' }} />
            <Badge tone={isAndroid ? 'brand' : 'bronze'}>
              {isAndroid ? 'Android 轻量备选 · 0.3 MB' : '极速轻量 · 0.3 MB'}
            </Badge>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Android 极速轻量版</h2>
          <p className="ms-hint" style={{ margin: 0, flex: 1 }}>
            安装包仅 0.3 MB，不占手机空间，打开即自动同步果冻AI 网页端最新六大创作工坊。
          </p>
          <a className="ms-btn ms-btn-secondary" href="/app/MoshuStudio-6.1.0-webshell-release.apk" download="果冻AI-安卓轻量版-v6.1.0.apk">
            <Download size={15} /> 下载轻量安装包
          </a>
        </article>

        <article
          className="ms-card ms-card-pad"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            borderColor: isWebMatched ? 'var(--brand)' : undefined,
            boxShadow: isWebMatched ? '0 0 0 1px var(--brand-border)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Globe size={22} style={{ color: 'var(--brand)' }} />
            <Badge tone={isWebMatched ? 'brand' : 'success'}>
              {isWebMatched ? `适配当前设备 · ${OS_LABEL[visitorOs]} 推荐` : '全平台即开即用'}
            </Badge>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>网页工作台 (Windows / macOS / iOS)</h2>
          <p className="ms-hint" style={{ margin: 0, flex: 1 }}>
            大屏自动开启多窗格 IDE 与节点画布，推荐使用桌面浏览器体验完整六大创作工坊（移动端专属体验持续打磨中）。
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(['windows', 'macos', 'ios'] as const).map((os) => (
              <Badge key={os} tone={visitorOs === os ? 'brand' : 'neutral'}>
                {OS_LABEL[os]}
              </Badge>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {pwaPrompt && (
              <Button variant="primary" onClick={handleInstallPwa}>
                <MonitorDown size={15} /> 一键安装桌面应用 (PWA)
              </Button>
            )}
            <Button variant={isWebMatched && !pwaPrompt ? 'primary' : 'secondary'} onClick={() => navigate({ page: 'home' })}>
              打开统一工作台
            </Button>
          </div>
        </article>
      </div>
    </div>
  );
}
