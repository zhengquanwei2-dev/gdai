import { useEffect, useRef, useState } from 'react';
import { Paperclip, Quote, RefreshCw, Send, X } from 'lucide-react';
import { api } from '../../core/api';
import { CreditQuote, useCreditQuote } from '../../core/billing';
import { clearDraftText, readDraftText, usePersistentDraft } from '../../core/draftStore';
import { useActiveTasks, useAuth, useToast } from '../../core/store';
import type { Message, ProjectDetail, TaskItem } from '../../core/types';
import { Modal } from '../../ui/Modal';
import { Button } from '../../ui/Primitives';

export const chatModes = { auto: '智能调度', chat: '纯对话', code: '网页编程', image: '生成图片' };
export type ChatMode = keyof typeof chatModes;

type Resubmit = {
  action: '编辑并重发' | '重新生成' | '重新尝试' | '继续生成';
  original?: Message;
  task?: TaskItem;
};

type Submission = {
  content: string;
  mode: string;
  assetIds: string[];
  retryId?: string;
};

export function useChatSubmission({ project, convId, mode, busy, onRefresh, onSent, onStart, onError }: {
  project: ProjectDetail;
  convId: string;
  mode: ChatMode;
  busy: boolean;
  onRefresh: () => Promise<void>;
  onSent: () => void;
  onStart?: () => void;
  onError?: () => void;
}) {
  const { notify } = useToast();
  const { refreshTasks } = useActiveTasks();
  const { user } = useAuth();
  const scope = `chat:${project.id}:${convId}`;
  const { value: input, setValue: setInput, clear } = usePersistentDraft(scope);
  const citation = usePersistentDraft(`quote:${scope}`);
  const [attachedIds, setAttachedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState('');
  const [repeat, setRepeat] = useState<Resubmit | null>(null);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const locked = useRef(false);
  const latest = useRef({ scope, input, citation: citation.value });
  latest.current = { scope, input, citation: citation.value };

  const sending = submitting === scope;
  const quoted = citation.value ? `> ${citation.value.replace(/\n/g, '\n> ')}\n\n` : '';
  const content = (quoted + input.trim()).trim();
  const { insufficient } = useCreditQuote(mode);
  const own = !project.ownerUserId || project.ownerUserId === user?.id;
  const disabled = Boolean(submitting || busy || (own && insufficient));
  const canSend = !disabled && Boolean(input.trim()) && content.length <= 32000;

  useEffect(() => {
    setAttachedIds([]);
    setRepeat(null);
  }, [scope]);

  const submit = async (payload: Submission, fromComposer = false) => {
    if (locked.current || busy) return;
    locked.current = true;
    setSubmitting(scope);
    onStart?.();
    try {
      if (payload.retryId) {
        await api.retryTask(project.id, payload.retryId);
      } else {
        // Reusing the request id on network failure lets the server deduplicate a lost response.
        const key = JSON.stringify([scope, payload]);
        if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
        await api.sendMessage(project.id, {
          content: payload.content,
          mode: payload.mode,
          assetIds: payload.assetIds,
          conversationId: convId,
          options: { sourceStudio: 'chat' },
          requestId: pending.current.id,
        });
        pending.current = null;
      }
      if (latest.current.scope === scope) {
        if (fromComposer) {
          if (latest.current.input === input) clear();
          if (latest.current.citation === citation.value) citation.clear();
          setAttachedIds((ids) => ids.filter((id) => !payload.assetIds.includes(id)));
        }
        setRepeat(null);
        onSent();
      } else if (fromComposer) {
        if (readDraftText(scope) === input) clearDraftText(scope);
        if (readDraftText(`quote:${scope}`) === citation.value) clearDraftText(`quote:${scope}`);
      }
      const [refreshed] = await Promise.allSettled([onRefresh(), refreshTasks()]);
      if (refreshed.status === 'rejected') notify({ tone: 'warning', title: '已发送，请刷新查看进度' });
    } catch (error) {
      onError?.();
      notify({ tone: 'error', title: payload.retryId ? '重试失败' : '发送失败', description: (error as Error).message });
    } finally {
      locked.current = false;
      setSubmitting('');
    }
  };

  const handleSend = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (canSend) void submit({ content, mode, assetIds: attachedIds }, true);
  };
  const quotePreview = (
    <>
      {citation.value && (
        <div className="chat-citation">
          <Quote size={15} />
          <details>
            <summary>{citation.value.slice(0, 100)}</summary>
            <div>{citation.value}</div>
          </details>
          <button type="button" aria-label="移除引用" onClick={citation.clear}><X size={16} /></button>
        </div>
      )}
      {content.length > 32000 && <span role="alert" className="chat-limit">含引用已超过 32000 字，请缩短内容。</span>}
    </>
  );
  const repeatModal = repeat && (
    <ChatResubmit
      request={repeat}
      mode={mode}
      project={project}
      own={own}
      onClose={() => setRepeat(null)}
      busy={Boolean(submitting || busy)}
      submit={submit}
    />
  );
  return {
    input, setInput, attachedIds, setAttachedIds, handleSend, sending, canSend,
    setQuote: citation.setValue, quotePreview, repeatModal, setRepeat,
  };
}

function ChatResubmit({ request, mode, project, own, busy, submit, onClose }: {
  request: Resubmit;
  mode: ChatMode;
  project: ProjectDetail;
  own: boolean;
  busy: boolean;
  submit: (payload: Submission) => Promise<void>;
  onClose: () => void;
}) {
  const { original, action, task } = request;
  const retry = action === '重新尝试';
  const edit = action === '编辑并重发';
  const [text, setText] = useState(original?.content || '请接着上面的内容继续输出，跳过已写部分。');
  const originalMode = task?.requestedMode;
  const kind = retry ? originalMode || mode : originalMode && Object.hasOwn(chatModes, originalMode) ? originalMode : mode;
  const { insufficient } = useCreditQuote(kind);
  const attachments = (original?.assetIds || []).map((id) => project.assets.find((asset) => asset.id === id));
  const canSubmit = !busy && !(own && insufficient) && (retry || Boolean(text.trim() && text.trim().length <= 32000));
  const send = () => {
    if (!canSubmit) return;
    void submit({
      mode: kind, content: text.trim(), retryId: retry ? task?.id : undefined,
      assetIds: attachments.flatMap((asset) => asset ? [asset.id] : []),
    });
  };
  return (
    <Modal
      open
      onOpenChange={(open) => { if (!open && !busy) onClose(); }}
      title={action}
      description={retry ? '按原任务设置重试。' : '新回复将追加到当前对话，原记录保留。'}
      footer={<>
        <Button disabled={busy} onClick={onClose}>取消</Button>
        <Button variant="primary" disabled={!canSubmit} onClick={send}>
          {edit ? <Send size={15} /> : <RefreshCw size={15} />} {edit ? '发送新版本' : `确认${action}`}
        </Button>
      </>}
    >
      <div className="chat-resubmit">
        {edit ? (
          <textarea
            className="ms-textarea" rows={6} aria-label="编辑用户消息" autoFocus value={text} disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (!e.nativeEvent.isComposing && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                send();
              }
            }}
          />
        ) : <div className="chat-original">{retry && !original ? task?.message : text}</div>}
        {attachments.map((asset, index) => (
          <span key={asset?.id || index}><Paperclip size={13} /> {asset?.name || '原附件已移除'}</span>
        ))}
        {text.trim().length > 32000 && <span className="chat-limit">最多可发送 32000 字</span>}
        <div className="chat-price"><strong>{chatModes[kind as ChatMode] || '原任务'}</strong><CreditQuote kind={kind} /></div>
      </div>
    </Modal>
  );
}
