import { useRef, useState } from 'react';
import {
  AudioLines, CircleHelp, Code2, Compass, CreditCard, FolderOpen, Image, LogOut,
  Settings2, ShieldCheck, Sparkles, Workflow, Download, type LucideIcon,
} from 'lucide-react';
import { api } from '../core/api';
import { routeToPath, useRouter } from '../core/router';
import { useAuth, useProjects, useToast } from '../core/store';
import type { StudioKind } from '../core/types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Primitives';
import { studioPath, setStudioHandoff } from '../studios/studioHandoff';
import { init } from '../production/art';
import type { QuickMode } from '../production/quickDraft';
import { storeLaunch, studioOptions } from './homeStudio';

const studioIcons: Record<StudioKind, LucideIcon> = {
  chat: Sparkles, image: Image, speech: AudioLines, code: Code2,
  workflow: Workflow, canvas: Compass, files: FolderOpen,
};

type LaunchInput = { prompt: string; mode: QuickMode; image: File | null };
type Attempt = { key: string; requestId: string; projectId?: string; assetId?: string };

function titleFrom(prompt: string, fallback: string) {
  const first = prompt.trim().replace(/\s+/g, ' ').split(/[。！？!?,，;；\n]/)[0];
  return Array.from(first || fallback).slice(0, 30).join('');
}

export default function StudioLauncher({ open, account, input, selected, onClose, openAssistant }: {
  account: boolean;
  input: LaunchInput;
  selected?: StudioKind;
  open: boolean;
  onClose: () => void;
  openAssistant: () => void;
}) {
  const { user, logout } = useAuth();
  const { refreshProjects } = useProjects();
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [target, setTarget] = useState<StudioKind>(selected || 'chat');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState('');
  const attempt = useRef<Attempt | null>(null);
  const current = studioOptions.find((item) => item.id === target) || studioOptions[0];

  function go(path: string) {
    onClose();
    navigate(path);
  }

  async function launchStudio(nextTarget: StudioKind | 'produce' = target) {
    if (!user) {
      try {
        const path = new URL(await storeLaunch(input), location.origin);
        path.searchParams.set('studio', nextTarget);
        const returnTo = path.pathname + path.search;
        navigate(`/auth?returnTo=${encodeURIComponent(returnTo)}&cancelTo=${encodeURIComponent(returnTo)}`);
      } catch {
        notify({ tone: 'warning', title: '素材暂存失败，请先移除图片再登录' });
      }
      return;
    }

    const assetKey = input.image ? `${input.image.name}:${input.image.size}:${input.image.lastModified}` : '';
    const key = `${nextTarget}:${input.prompt.trim()}:${assetKey}`;
    if (!attempt.current || attempt.current.key !== key) {
      attempt.current = { key, requestId: crypto.randomUUID() };
    }
    const operation = attempt.current;
    setBusy(true);
    setError('');
    try {
      setStep('正在准备项目…');
      if (!operation.projectId) {
        const project = await api.createProject({
          title: titleFrom(input.prompt, nextTarget === 'produce' ? '全套作品' : current.label),
          category: nextTarget === 'produce' ? '全套出品' : studioOptions.find((item) => item.id === nextTarget)?.category,
          description: input.prompt.trim().slice(0, 2000),
          requestId: operation.requestId,
        });
        operation.projectId = project.id;
      }
      if (input.image && !operation.assetId) {
        setStep('正在上传参考图片…');
        const asset = await api.uploadAsset(operation.projectId, input.image);
        operation.assetId = asset.id;
      }

      if (nextTarget === 'produce') {
        const brief = init({ prompt: input.prompt.trim(), title: titleFrom(input.prompt, '我的作品') });
        if (operation.assetId) brief.attachments = [operation.assetId];
        sessionStorage.setItem(`gdai:production:${operation.projectId}`, JSON.stringify({ brief, revision: 0 }));
        void refreshProjects();
        navigate(`/produce/${encodeURIComponent(operation.projectId)}`);
        return;
      }

      setStudioHandoff({
        projectId: operation.projectId,
        target: nextTarget,
        prompt: input.prompt.trim(),
        assetId: operation.assetId,
      });
      void refreshProjects();
      navigate(studioPath(operation.projectId, nextTarget));
    } catch (cause) {
      const message = (cause as Error)?.message || '项目暂时无法打开，请重试。';
      setError(message);
      setStep('');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    onClose();
    navigate('/');
  }

  const menu = [
    { label: '我的作品', icon: FolderOpen, path: routeToPath({ page: 'projects' }) },
    { label: '素材库', icon: Image, path: routeToPath({ page: 'resources' }) },
    { label: '小果冻设置', icon: Sparkles, path: routeToPath({ page: 'settings', section: 'mascot' }) },
    { label: '外观与账号', icon: Settings2, path: routeToPath({ page: 'settings', section: 'appearance' }) },
    { label: '积分与方案', icon: CreditCard, path: routeToPath({ page: 'billing' }) },
    { label: '帮助与反馈', icon: CircleHelp, path: routeToPath({ page: 'support' }) },
    { label: '客户端下载', icon: Download, path: routeToPath({ page: 'download' }) },
    ...(user?.role === 'admin' ? [{ label: '管理后台', icon: ShieldCheck, path: routeToPath({ page: 'admin', section: 'overview' }) }] : []),
  ];

  return <Modal open={open} onOpenChange={(open) => !open && onClose()}
    title={account ? '个人菜单' : '选择创作工作室'}
    description={account ? `${user?.displayName || user?.username || '果冻 AI 用户'}` : '同一份想法可以从任意工作室开始。项目会自动保存。'} wide>
    {account ? <div className="gd-launch-account">
      {menu.map(({ label, icon: Icon, path }) => <button key={label} type="button" onClick={() => go(path)}>
        <Icon size={18} /><span>{label}</span></button>)}
      <button type="button" className="gd-launch-logout" onClick={() => void handleLogout()}>
        <LogOut size={18} /><span>退出登录</span></button>
    </div> : <>
      <div className="gd-launch-input">
        <strong>{input.prompt.trim() || (input.image ? '已添加一张参考图' : '从一句想法开始')}</strong>
        <span>{input.image ? `已附图片 ${input.image.name}` : '可以从对话、图片、声音、网页或白板开始'}</span>
      </div>
      <div className="gd-launch-grid">
        {studioOptions.map((item) => {
          const Icon = studioIcons[item.id];
          return <button key={item.id} type="button" className="gd-launch-option"
            aria-pressed={target === item.id} onClick={() => setTarget(item.id)}>
            <span className="gd-launch-option-icon"><Icon size={20} /></span>
            <span><strong>{item.label}</strong><small>{item.description}</small></span>
          </button>;
        })}
      </div>
      {error && <p className="gd-launch-error" role="alert">{error}</p>}
      {busy && <p className="gd-launch-progress" role="status">{step}</p>}
      <div className="gd-launch-footer">
        <button type="button" className="gd-launch-help" onClick={() => { onClose(); openAssistant(); }}>先整理我的想法</button>
        <Button variant="primary" disabled={busy} onClick={() => void launchStudio()}>
          {busy ? '正在打开…' : user ? `在${current.label}中继续` : '登录后继续'}
        </Button>
      </div>
    </>}
  </Modal>;
}
