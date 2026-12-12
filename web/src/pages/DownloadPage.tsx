import React, { useEffect, useState } from 'react';
import { Download, Globe, MonitorDown, Smartphone, SmartphoneNfc } from 'lucide-react';
import { Badge, Button } from '../ui/Primitives';
import { useRouter } from '../core/router';
import { useToast } from '../core/store';
import './download.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const packages = [
  {
    title: 'Android 原生版',
    version: '7.0.0',
    size: '63.1 MiB',
    detail: '可在手机上保存本地草稿、触屏修图。',
    url: '/app/MoshuStudio-7.0.0-native-release.apk',
    file: '果冻AI-安卓旗舰版-v7.0.0.apk',
    action: '下载原生安装包',
    Icon: Smartphone,
  },
  {
    title: 'Android 轻量版',
    version: '6.1.0',
    size: '0.31 MiB',
    detail: '从手机桌面打开网页版，占用空间小，需联网使用。',
    url: '/app/MoshuStudio-6.1.0-webshell-release.apk',
    file: '果冻AI-安卓轻量版-v6.1.0.apk',
    action: '下载轻量安装包',
    Icon: SmartphoneNfc,
  },
];

export function DownloadPage() {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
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
    setPwaPrompt(null);
    try {
      await pwaPrompt.prompt();
      const res = await pwaPrompt.userChoice;
      if (res.outcome === 'accepted') {
        notify({ tone: 'success', title: '已开始安装果冻 AI' });
      }
    } catch {
      notify({ tone: 'warning', title: '暂时无法安装，请直接打开网页工作台' });
    }
  };

  const web = (
    <article className="gd-download-option">
      <Globe size={23} aria-hidden="true" />
      <div>
        <h2>网页工作台</h2>
        <p>手机、平板和电脑都能用浏览器直接创作。</p>
      </div>
      <div className="gd-download-actions">
        <Button variant={isAndroid ? 'secondary' : 'primary'} onClick={() => navigate({ page: 'home' })}>
          打开网页工作台
        </Button>
        {pwaPrompt && (
          <Button variant="secondary" onClick={handleInstallPwa}>
            <MonitorDown size={16} /> 安装网页应用
          </Button>
        )}
      </div>
    </article>
  );

  return (
    <div className="ms-page gd-download">
      <header>
        <img src="/brand.svg" width="42" height="42" alt="" />
        <h1>果冻AI 客户端下载中心</h1>
      </header>
      <div className="gd-download-list">
        {!isAndroid && web}
        {packages.map(({ title, version, size, detail, url, file, action, Icon }, index) => {
          const recommended = isAndroid && index === 0;
          return (
            <article className="gd-download-option" key={url}>
              <Icon size={23} aria-hidden="true" />
              <div>
                <h2>{title}{recommended && <Badge tone="brand">推荐</Badge>}</h2>
                <p>{detail}</p>
                <small>v{version} · APK · 约 {size}</small>
              </div>
              <div className="gd-download-actions">
                <a className={`ms-btn ms-btn-${recommended ? 'primary' : 'secondary'}`} href={url} download={file}>
                  <Download size={16} aria-hidden="true" /> {action}
                </a>
              </div>
            </article>
          );
        })}
        {isAndroid && web}
      </div>
      <p className="gd-download-note">
        换设备前，先在原设备上登录并将草稿保存到项目。用同一账号打开「我的作品」即可继续编辑。
      </p>
    </div>
  );
}
