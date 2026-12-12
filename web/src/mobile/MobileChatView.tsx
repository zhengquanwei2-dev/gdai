import { reduceMotion } from '../core/motion';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProjectShareDialog } from '../ui/ProjectShareDialog';
import {
  ArrowLeft,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Mic,
  MoreHorizontal,
  Paperclip,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { api, ApiError } from '../core/api';
import { CreditQuote, CreditReceipt, creditKindName, useCreditQuote } from '../core/billing';
import { AiContentNotice } from '../ui/AiContentNotice';
import { copyText } from '../core/clipboard';
import { usePersistentDraft } from '../core/draftStore';
import { useRouter } from '../core/router';
import { useSseStream } from '../core/sse';
import { useAuth, useBilling, useToast } from '../core/store';
import type { ProjectDetail, TaskItem } from '../core/types';
import { consumeStudioHandoff, setStudioHandoff, studioPath } from '../studios/studioHandoff';
import { StudioModelPicker } from '../studios/StudioModelPicker';
import { MarkdownView, type ExtractedArtifact } from '../ui/MarkdownView';
import { JellyMascotMark } from '../ui/JellyMascotMark';
import { Button, formatRelativeTime } from '../ui/Primitives';
import { MobileBottomSheet } from './MobileBottomSheet';

export function MobileChatView({ projectId }: { projectId: string }) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { user } = useAuth();
  const { refreshBilling } = useBilling();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [retryTask, setRetryTask] = useState<TaskItem | null>(null);
  const [attachedIds, setAttachedIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState('');
  const [streamText, setStreamText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewArtifact, setPreviewArtifact] = useState<ExtractedArtifact | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const locked = useRef(false);
  const pending = useRef(new Map<string, string>());

  const { value: input, setValue: setInput, clear: clearInput } = usePersistentDraft(`m-chat:${projectId}`);

  useEffect(() => {
    const el = chatInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.min(104, Math.max(36, el.scrollHeight));
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 104 ? 'auto' : 'hidden';
  }, [input]);

  const loadProject = useCallback(async () => {
    try {
      const p = await api.getProject(projectId);
      setProject(p);
    } catch (err) {
      notify({ tone: 'error', title: '加载对话失败', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [projectId, notify]);

  useEffect(() => {
    setLoading(true);
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    const handoff = consumeStudioHandoff(projectId, 'chat');
    if (!handoff) return;
    const prompt = handoff.prompt?.trim();
    if (prompt) setInput((prev) => prev.trim() === prompt ? prev : [prev, prompt].filter(Boolean).join('\n\n'));
    const ids = handoff.assetIds || (handoff.assetId ? [handoff.assetId] : []);
    if (ids.length) setAttachedIds((prev) => [...new Set([...prev, ...ids])]);
  }, [projectId, setInput]);

  useSseStream(
    `/api/projects/${encodeURIComponent(projectId)}/events`,
    (ev) => {
      if (ev.kind === 'chunk' && typeof ev.message === 'string') {
        setStreamText((prev) => prev + ev.message);
      } else if (ev.kind === 'task' || ev.kind === 'done' || ev.kind === 'error') {
        if (ev.state === 'done' || ev.state === 'failed' || ev.state === 'stopped') {
          setStreamText('');
        }
        loadProject();
      }
    },
    () => loadProject(),
  );

  const activeConvId = project?.conversations?.[0]?.id || projectId;
  const messages = useMemo(() => {
    if (!project) return [];
    return (project.messages || []).filter(
      (m) => (!m.conversationId || m.conversationId === activeConvId) && (m.role === 'user' || m.role === 'assistant'),
    );
  }, [project, activeConvId]);

  const tasks = useMemo(() => (project?.tasks || []).filter(
    (task) => !task.conversationId || task.conversationId === activeConvId,
  ), [project, activeConvId]);
  const runningTask = tasks.find((t) => t.state === 'running' || t.state === 'queued');
  const lastMessageByTask = useMemo(() => {
    const last = new Map<string, string>();
    for (const msg of messages) if (msg.taskId) last.set(msg.taskId, msg.id);
    return last;
  }, [messages]);

  // Surface latest failed task even when no assistant message was saved for it
  const orphanFailedTask = useMemo(() => {
    if (runningTask || !tasks.length) return null;
    const latest = [...tasks].sort((a, b) => Date.parse(b.updatedAt || b.createdAt || '') - Date.parse(a.updatedAt || a.createdAt || ''))[0];
    if (!latest || latest.state !== 'failed') return null;
    return lastMessageByTask.has(latest.id) ? null : latest;
  }, [tasks, runningTask, lastMessageByTask]);

  const runningStatusLabel = useMemo(() => {
    if (!runningTask) return '';
    const raw = (runningTask.message || '').trim();
    if (!raw || raw.length > 12) return '小果冻正在思考回复…';
    return raw;
  }, [runningTask]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: reduceMotion() ? 'instant' : 'smooth' });
  }, [messages.length, streamText, runningTask?.id]);

  const own = !project?.ownerUserId || project.ownerUserId === user?.id;
  const retryKind = retryTask?.requestedMode || retryTask?.kind || 'auto';
  // Only image editor batches reserve credits per image. Auto dispatch always uses one unit.
  const retryQuantity = retryKind === 'image' ? Math.max(1, Math.min(4, retryTask?.imageBatch?.quantity || 1)) : 1;
  const sendQuote = useCreditQuote('auto');
  const retryQuote = useCreditQuote(retryKind, retryQuantity);
  const blocked = (quote: typeof sendQuote) => quote.total == null || (own && (quote.insufficient || quote.dailyExceeded));
  const busy = sending || Boolean(runningTask);
  const canSend = !busy && !uploading && !retryTask && !!project && !!input.trim() && !blocked(sendQuote);
  const canRetry = !busy && !!retryTask && !blocked(retryQuote);

  const submit = async (retry: TaskItem | null) => {
    if (locked.current || !project || !(retry ? canRetry : canSend)) return;
    locked.current = true;
    setSending(true);
    setStreamText('');
    try {
      if (retry) {
        // Retry mutates the original task without an idempotency key. Never replay a stale attempt.
        const current = await api.getProject(projectId);
        setProject(current);
        const task = current.tasks.find((item) => item.id === retry.id);
        setRetryTask(null);
        if (task?.state !== 'failed' || task.updatedAt !== retry.updatedAt) {
          notify({ tone: 'warning', title: '任务状态已更新，请核对结果后再操作' });
          return;
        }
        await api.retryTask(projectId, retry.id);
      } else {
        const payload = {
          content: input.trim(), conversationId: activeConvId, mode: 'auto',
          assetIds: attachedIds, options: { sourceStudio: 'chat' },
        };
        const key = JSON.stringify(payload);
        const requestId = pending.current.get(key) || crypto.randomUUID();
        pending.current.set(key, requestId);
        await api.sendMessage(projectId, { ...payload, requestId });
        pending.current.delete(key);
        if (chatInputRef.current?.value === input) clearInput();
        setAttachedIds((ids) => ids.filter((id) => !attachedIds.includes(id)));
      }
      void refreshBilling();
      await loadProject();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
        setRetryTask(null);
        notify({ tone: 'warning', title: '暂时无法确认提交结果', description: '请先核对对话和积分流水，避免重复提交。' });
        void loadProject();
        void refreshBilling();
      } else {
        notify({ tone: 'error', title: retry ? '重试失败' : '发送失败', description: (err as Error).message });
      }
    } finally {
      locked.current = false;
      setSending(false);
    }
  };

  const handleUploadImage = async (files: FileList | null) => {
    if (!files?.length || !project || uploading) return;
    setUploading(true);
    for (const f of Array.from(files).slice(0, 3)) {
      try {
        const up = await api.uploadAsset(project.id, f);
        setAttachedIds((prev) => [...prev, up.id]);
        notify({ tone: 'success', title: `已添加图片「${f.name}」` });
      } catch (err) {
        notify({ tone: 'error', title: '上传图片失败', description: (err as Error).message });
      }
    }
    setUploading(false);
    await loadProject();
  };

  const openStudio = () => {
    try { sessionStorage.setItem(`gdai:chat:active:${projectId}`, activeConvId); } catch {}
    setStudioHandoff({ projectId, source: 'chat', target: 'chat', prompt: input, assetIds: attachedIds });
    navigate(studioPath(projectId, 'chat'));
  };

  const [shareOpen, setShareOpen] = useState(false);
  const handleShare = () => { setMenuOpen(false); setShareOpen(true); };

  const handleBackHome = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    navigate({ page: 'home' });
  };

  return (
    <div className="m-studio-page">
      <ProjectShareDialog project={shareOpen ? project : null} onClose={() => setShareOpen(false)} />
      {/* Compact Sticky Chat Header */}
      <header className="m-topbar">
        <div className="m-topbar-brand" style={{ flex: 1 }}>
          <button type="button" className="m-icon-btn" aria-label="返回首页" onClick={handleBackHome}>
            <ArrowLeft size={18} />
          </button>
          <span className="m-topbar-title">{project?.title || '极简对话'}</span>
        </div>
        <div className="m-topbar-actions">
          <Button size="sm" disabled={uploading || sending} onClick={openStudio}>高级编辑</Button>
          <button type="button" className="m-icon-btn" aria-label="更多操作" onClick={() => setMenuOpen(true)}>
            <MoreHorizontal size={18} />
          </button>
        </div>
      </header>

      {/* Message Stream */}
      <div ref={scrollRef} className="m-studio-scroll">
        {loading ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-muted)' }}>正在加载对话…</div>
        ) : messages.length === 0 && !runningTask && !orphanFailedTask ? (
          <div style={{ margin: 'auto', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '24px 12px' }}>
            <JellyMascotMark size={56} mood="happy" />
            <strong style={{ fontSize: '1.08rem' }}>和小果冻聊聊你的想法</strong>
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', maxWidth: 280 }}>
              可以直接发文字、传手机照片提问，生成的网页也能在手机上全屏试玩。
            </span>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const msgAssets = (msg.assetIds || [])
                .map((aid) => project?.assets.find((a) => a.id === aid))
                .filter(Boolean);
              const linkedTask = msg.taskId && lastMessageByTask.get(msg.taskId) === msg.id
                ? tasks.find((t) => t.id === msg.taskId) : null;
              return (
                <div key={msg.id} className={`m-msg ${msg.role === 'user' ? 'is-user' : ''}`}>
                  <div className="m-bubble">
                    {msgAssets.length > 0 && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                        {msgAssets.map((a) =>
                          a && a.mime.startsWith('image/') ? (
                            <img
                              key={a.id}
                              src={`/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(a.id)}/thumb?w=480`}
                              alt={a.name}
                              style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 12, display: 'block' }}
                            />
                          ) : null,
                        )}
                      </div>
                    )}
                    <MarkdownView
                      content={msg.content}
                      onOpenArtifact={(art) => setPreviewArtifact(art)}
                    />
                  </div>
                  <div className="m-msg-bar">
                    <span>{formatRelativeTime(msg.createdAt)}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyText(msg.content);
                        if (ok) {
                          setCopiedId(msg.id);
                          window.setTimeout(() => setCopiedId((c) => (c === msg.id ? '' : c)), 1500);
                        }
                      }}
                    >
                      {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === msg.id ? '已复制' : '复制'}
                    </button>
                    {msg.role === 'assistant' && msg.content.trim().length > 10 && (
                      <button
                        type="button"
                        onClick={() => {
                          const plain = msg.content.replace(/```[\s\S]*?```/g, '').replace(/[#*_>`]/g, '').trim();
                          setStudioHandoff({ projectId, target: 'speech', prompt: plain.slice(0, 1500) });
                          navigate({ page: 'studio', projectId, studio: 'speech' });
                        }}
                      >
                        <Mic size={13} /> 转配音
                      </button>
                    )}
                    {linkedTask && linkedTask !== runningTask && (
                      <CreditReceipt taskId={linkedTask.id} state={linkedTask.state} />
                    )}
                    {linkedTask?.state === 'failed' && (
                      <button
                        type="button"
                        style={{ color: 'var(--danger)' }}
                        disabled={busy}
                        onClick={() => setRetryTask(linkedTask)}
                      >
                        <RefreshCw size={13} /> 重试
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {runningTask && (
              <div className="m-msg">
                <div className="m-bubble is-thinking">
                  <div className="m-thinking-row" style={{ marginBottom: streamText ? 8 : 0 }}>
                    <span className="m-thinking-status">
                      <Loader2 size={15} className="ms-spin-icon" aria-hidden="true" />
                      <span>{runningStatusLabel}</span>
                    </span>
                    <button
                      type="button"
                      className="m-stop-btn"
                      disabled={runningTask.stopping}
                      onClick={() => api.stopTask(projectId, runningTask.id).then(loadProject).catch((err) => {
                        notify({ tone: 'error', title: '停止失败', description: (err as Error).message });
                      })}
                    >
                      <Square size={11} aria-hidden="true" />
                      <span>停止</span>
                    </button>
                  </div>
                  {streamText && <MarkdownView content={streamText} />}
                </div>
                <CreditReceipt taskId={runningTask.id} state={runningTask.state} className="ms-hint" />
              </div>
            )}

            {orphanFailedTask && (
              <div className="m-msg">
                <div className="m-bubble is-error">
                  <div className="m-thinking-row">
                    <span style={{ flex: 1, minWidth: 0, fontSize: '0.84rem', color: 'var(--danger)', fontWeight: 600, lineHeight: 1.45 }}>
                      {orphanFailedTask.message || '本次回复未能完成'}
                    </span>
                    <button
                      type="button"
                      className="m-stop-btn"
                      style={{ background: 'var(--bg-surface)', color: 'var(--brand)', border: '1px solid var(--brand-border)' }}
                      disabled={busy}
                      onClick={() => setRetryTask(orphanFailedTask)}
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      <span>重试</span>
                    </button>
                  </div>
                </div>
                <CreditReceipt taskId={orphanFailedTask.id} state={orphanFailedTask.state} className="ms-hint" />
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Docked Frosted Chat Composer */}
      <form className="m-chat-dock" onSubmit={(event) => { event.preventDefault(); void submit(null); }}>
        <div style={{ width: 'min(560px, 100%)', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="m-msg-bar" role="status">
            <span>智能调度 · {own ? <CreditQuote kind="auto" /> : `${sendQuote.label} · 由项目所有者支付`}</span>
            {sendQuote.total == null && <button type="button" onClick={refreshBilling}>重新报价</button>}
            {uploading && <span>上传图片中…</span>}
          </div>
          {attachedIds.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {attachedIds.map((id) => (
                <span key={id} className="ms-badge ms-badge-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  图片附件
                  <button
                    type="button"
                    aria-label="移除附件"
                    onClick={() => setAttachedIds((prev) => prev.filter((x) => x !== id))}
                    style={{ color: 'inherit', display: 'inline-flex' }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="m-composer-pill-box">
            <label className="m-icon-btn" title="上传手机图片" style={{ cursor: 'pointer', border: 0, background: 'transparent' }}>
              <Paperclip size={18} aria-hidden="true" />
              <span className="m-sr-only">上传手机图片</span>
              <input type="file" accept="image/*" multiple hidden disabled={uploading} onChange={(e) => { handleUploadImage(e.target.files); e.currentTarget.value = ''; }} />
            </label>
            <textarea
              ref={chatInputRef}
              className="m-composer-input"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="发消息给小果冻…"
              aria-label="输入消息"
            />
            <button type="submit" className="m-send-btn" aria-label="发送消息" disabled={!canSend}>
              {sending ? <Sparkles size={16} /> : <Send size={16} />}
            </button>
          </div>
        </div>
        <AiContentNotice />
      </form>

      <MobileBottomSheet open={!!retryTask} onClose={() => { if (!sending) setRetryTask(null); }} title="确认重试">
        {retryTask && (
          <div style={{ display: 'grid', gap: 12 }}>
            <strong>按原设置重试 · {creditKindName(retryKind)}{retryKind === 'image' && ` · ${retryQuantity} 张`}</strong>
            <span className="ms-hint">上次任务 · <CreditReceipt taskId={retryTask.id} state={retryTask.state} /></span>
            <div role="status">
              本次重试 · {own
                ? <CreditQuote kind={retryKind} quantity={retryQuantity} />
                : `${retryQuote.label} · 由项目所有者支付`}
              {retryQuote.total == null && <Button size="sm" onClick={refreshBilling}>重新报价</Button>}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Button disabled={sending} onClick={() => setRetryTask(null)}>取消</Button>
              <Button variant="primary" style={{ flex: 1 }} disabled={!canRetry} onClick={() => void submit(retryTask)}>
                {sending ? '正在核对任务…' : '确认重试'}
              </Button>
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {/* More Actions Bottom Sheet */}
      <MobileBottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="当前对话选项">
        {project && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>切换对话模型</span>
              <StudioModelPicker role="chat" project={project} onChanged={loadProject} compact />
            </div>
            <div className="m-list-group">
              <button
                type="button"
                className="m-list-row"
                onClick={() => { setMenuOpen(false); navigate({ page: 'studio', projectId, studio: 'image' }); }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><ImageIcon size={18} style={{ color: 'var(--brand)' }} /> 切换到「随手出图」</span>
              </button>
              <button
                type="button"
                className="m-list-row"
                onClick={() => { setMenuOpen(false); navigate({ page: 'studio', projectId, studio: 'speech' }); }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Mic size={18} style={{ color: 'var(--brand)' }} /> 切换到「轻量配音」</span>
              </button>
              <button type="button" className="m-list-row" onClick={handleShare}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Share2 size={18} style={{ color: 'var(--brand)' }} /> 生成公开分享链接</span>
              </button>
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {/* Fullscreen Live HTML/SVG Artifact Preview */}
      {previewArtifact && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="网页作品全屏试玩"
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'var(--bg-canvas)', display: 'flex', flexDirection: 'column' }}
        >
          <div className="m-topbar">
            <strong className="m-topbar-title">{previewArtifact.title}</strong>
            <Button size="sm" variant="secondary" onClick={() => setPreviewArtifact(null)}>
              <X size={15} /> 关闭试玩
            </Button>
          </div>
          <iframe
            title={previewArtifact.title}
            sandbox="allow-scripts"
            srcDoc={previewArtifact.code}
            style={{ flex: 1, width: '100%', border: 0, background: '#ffffff' }}
          />
        </div>
      )}
    </div>
  );
}
