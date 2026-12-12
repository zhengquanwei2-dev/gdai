import { useRef, useState } from 'react';
import {
  BookOpen, Check, ChevronRight, ClipboardList, Code2, Copy, FileImage, Image as ImageIcon,
  Mic, Pencil, Quote, RefreshCw, Type, Wand2,
} from 'lucide-react';
import { CreditQuote } from '../../core/billing';
import { copyText } from '../../core/clipboard';
import { useRouter } from '../../core/router';
import { useToast } from '../../core/store';
import type { Message, ProjectDetail, TaskItem } from '../../core/types';
import { MarkdownView } from '../../ui/MarkdownView';
import { Modal } from '../../ui/Modal';
import { isStudioDispatchedTask } from '../StudioTaskMonitor';
import { setStudioHandoff, studioPath } from '../studioHandoff';
import type { useChatSubmission } from './ChatSubmission';
import './chat.css';

export function originalQuestions(messages: Message[]) {
  const prompts = new Map<string, Message>();
  const byTask = new Map<string, Message>();
  let last: Message | undefined;
  for (const msg of messages) {
    if (msg.role === 'user') {
      last = msg;
      if (msg.taskId) byTask.set(msg.taskId, msg);
    } else if (msg.role === 'assistant') {
      const question = msg.taskId ? byTask.get(msg.taskId) : last;
      if (question) prompts.set(msg.id, question);
    }
  }
  return prompts;
}

function plainText(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!?(?:\[([^\]\n]+)\])\([^\n)]+\)/g, '$1')
    .replace(/^\s*(?:#{1,6}|>|[-*+])\s+/gm, '')
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    .trim();
}

function TurnInto({ project, message, text, light, close }: {
  project: ProjectDetail;
  message: Message;
  text: string;
  light: boolean;
  close: () => void;
}) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [draft, setDraft] = useState(text);
  const value = draft.trim();
  const plain = plainText(value);
  const pid = project.id;
  const toStudio = (target: 'image' | 'code' | 'speech') => {
    const prompts = {
      image: `根据以下文案设计一张竖版海报。提炼主标题，突出核心信息，保留原文中的事实和数字。\n\n${value}`,
      code: `根据以下内容制作一个适配手机和桌面的完整网页，保留原文中的事实和数字。\n\n${value}`,
      speech: plain.replace(/\n{2,}/g, '\n'),
    };
    const assetId = target === 'image' ? message.assetIds?.find((id) =>
      project.assets.some((asset) => asset.id === id && asset.mime.startsWith('image/')),
    ) : undefined;
    setStudioHandoff({ projectId: pid, target, prompt: prompts[target], assetId, source: 'chat' });
    close();
    navigate(light && target !== 'code' ? { page: 'studio', projectId: pid, studio: target } : studioPath(pid, target));
  };

  const toProduction = (scene: 'social' | 'campaign') => {
    try {
      const title = (plain || value).split('\n')[0].slice(0, 36);
      sessionStorage.setItem('gdai:production', JSON.stringify({
        scene, kind: scene, title, prompt: value, caseIntro: plain || value,
      }));
    } catch {
      notify({ tone: 'error', title: '浏览器无法保存创作单草稿，请复制内容后重试' });
      return;
    }
    close();
    navigate({ page: 'produce' });
  };

  return (
    <Modal open onOpenChange={(open) => { if (!open) close(); }} title="转为创作" description="先带入草稿，提交生成时按工作室报价计费。">
      <textarea className="ms-textarea chat-transfer-text" aria-label="待转换的内容" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="chat-transfers">
        <button type="button" disabled={!value} onClick={() => toProduction('social')}>
          <FileImage size={18} /> 转成图文 <small>图文创作单</small><ChevronRight size={15} />
        </button>
        <button type="button" disabled={!value} onClick={() => toStudio('image')}>
          <ImageIcon size={18} /> 转成海报 <small>生成一张 · <CreditQuote compact kind="image" /></small><ChevronRight size={15} />
        </button>
        <button type="button" disabled={!plain} onClick={() => toStudio('speech')}>
          <Mic size={18} /> 转成配音 <small>每段合成 · <CreditQuote compact kind="speech" /></small><ChevronRight size={15} />
        </button>
        <button type="button" disabled={!value} onClick={() => toStudio('code')}>
          <Code2 size={18} /> 转成网页 <small>生成网页 · <CreditQuote compact kind="code" /></small><ChevronRight size={15} />
        </button>
        <button type="button" disabled={!value} onClick={() => toProduction('campaign')}>
          <ClipboardList size={18} /> 转成创作单 <small>新建草稿</small><ChevronRight size={15} />
        </button>
      </div>
    </Modal>
  );
}

export function ChatMessageTools({ project, message, original, task, onQuote, onRepeat, busy, light = false, children }: {
  project: ProjectDetail;
  message: Message;
  original?: Message;
  task?: TaskItem | null;
  onQuote: (text: string) => void;
  onRepeat: ReturnType<typeof useChatSubmission>['setRepeat'];
  busy: boolean;
  light?: boolean;
  children?: React.ReactNode;
}) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [reading, setReading] = useState(false);
  const [large, setLarge] = useState(false);
  const [transfer, setTransfer] = useState('');
  const selected = useRef('');
  const content = message.content.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').trim();
  const reply = message.role === 'assistant';
  const canRepeat = !isStudioDispatchedTask(task) && task?.state !== 'uncertain';
  const captureSelection = (event: React.MouseEvent) => {
    const row = event.currentTarget.closest('[data-chat-message], .chat-reader');
    const body = row?.querySelector('.ms-md');
    const selection = window.getSelection();
    selected.current = selection && body?.contains(selection.anchorNode) && body.contains(selection.focusNode)
      ? selection.toString().trim() : '';
  };
  const quote = () => {
    setReading(false);
    onQuote(selected.current || content);
    selected.current = '';
  };
  const copy = async () => {
    if (await copyText(content)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } else {
      notify({ tone: 'warning', title: '复制失败，请选中文本后手动复制' });
    }
  };
  return (
    <div className="chat-tools" onMouseDown={captureSelection}>
      {content && <>
        <button type="button" aria-label="复制此条消息" onClick={copy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? '已复制' : '复制'}
        </button>
        <button type="button" aria-label="引用此条消息到输入框" title="引用选中段落或整条消息" onClick={quote}>
          <Quote size={14} /> 引用
        </button>
      </>}
      {content.length >= 260 && (
        <button type="button" onClick={() => setReading(true)}><BookOpen size={14} /> 阅读</button>
      )}
      {message.role === 'user' && canRepeat && (
        <button type="button" aria-label="编辑并重发此条消息" disabled={busy} onClick={() => onRepeat({ action: '编辑并重发', original: message, task: task || undefined })}>
          <Pencil size={14} /> 编辑
        </button>
      )}
      {reply && original && canRepeat && (
        <button type="button" disabled={busy} onClick={() => onRepeat({ action: '重新生成', original, task: task || undefined })}>
          <RefreshCw size={14} /> 重新生成
        </button>
      )}
      {children}
      {reply && content && (
        <button className="chat-convert" type="button" onClick={() => setTransfer(selected.current || content)}>
          <Wand2 size={14} /> 转为创作
        </button>
      )}
      {transfer && <TurnInto project={project} message={message} text={transfer} light={light} close={() => setTransfer('')} />}
      {reading && (
        <Modal open wide onOpenChange={setReading} title={reply ? '阅读回复' : '阅读提问'} description={`${content.length} 字`}>
          <div className={`chat-reader ${large ? 'is-large' : ''}`}>
            <div className="chat-tools">
              <button type="button" aria-pressed={large} onClick={() => setLarge(!large)}><Type size={15} /> 大字</button>
              <button type="button" onClick={quote}><Quote size={15} /> 引用</button>
              <button type="button" onClick={copy}><Copy size={15} /> {copied ? '已复制' : '复制'}</button>
            </div>
            <MarkdownView content={content} />
          </div>
        </Modal>
      )}
    </div>
  );
}
