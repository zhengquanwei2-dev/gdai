import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Search, X } from 'lucide-react';
import type { Message, ProjectDetail } from '../../core/types';
import { formatRelativeTime } from '../../ui/Primitives';
import { isStudioDispatchedTask } from '../StudioTaskMonitor';

export function initialConversation(project: ProjectDetail) {
  try {
    const last = sessionStorage.getItem(`gdai:chat:active:${project.id}`);
    if (last && project.conversations.some((c) => c.id === last)) return last;
  } catch {
    // Private browsing can disable session storage.
  }
  return project.conversations.find((c) => !c.archived)?.id || project.conversations[0]?.id || project.id;
}

export function useChatScroll(projectId: string, convId: string, count: number, partial?: string) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [jumpVisible, setJumpVisible] = useState(false);
  const [target, setTarget] = useState<Message | null>(null);

  const jumpToEnd = () => {
    follow.current = true;
    setTarget(null);
    setJumpVisible(false);
    const container = scrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  };
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    setJumpVisible(!follow.current);
  };
  useEffect(() => {
    if (!convId) return;
    try {
      sessionStorage.setItem(`gdai:chat:active:${projectId}`, convId);
    } catch {
      // Switching threads still works without storage.
    }
    follow.current = true;
    setJumpVisible(false);
  }, [projectId, convId]);

  useEffect(() => {
    if (!target || (target.conversationId || projectId) !== convId) return;
    const row = scrollRef.current?.querySelector<HTMLElement>(`[data-chat-message="${CSS.escape(target.id)}"]`);
    if (!row) return;
    follow.current = false;
    row.scrollIntoView({ block: 'start' });
    row.focus({ preventScroll: true });
    onScroll();
    const timer = window.setTimeout(() => setTarget(null), 2600);
    return () => window.clearTimeout(timer);
  }, [target, convId, projectId]);

  useEffect(() => {
    if (follow.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [convId, count, partial]);

  const jumpButton = jumpVisible && (
    <div className="chat-jump">
      <button type="button" className="ms-btn ms-btn-secondary ms-btn-sm" onClick={jumpToEnd}>
        <ArrowDown size={14} /> 回到最新消息
      </button>
    </div>
  );
  return { scrollRef, onScroll, jumpButton, jumpToEnd, setTarget, targetId: target?.id };
}

type SearchResult = { id: string; title: string; message?: Message; match: number };

function excerpt(value: string, match: number, length: number) {
  const start = Math.max(0, match - 20);
  const end = match + length;
  return (
    <>
      {start > 0 && '…'}{value.slice(start, match)}<mark>{value.slice(match, end)}</mark>
      {value.slice(end, end + 44)}{value.length > end + 44 && '…'}
    </>
  );
}

export function ChatHistory({ project, onSelect, children, titles, includeStudioEvents }: {
  project: ProjectDetail;
  onSelect: (id: string, message?: Message) => void;
  children: ReactNode;
  titles?: Record<string, string>;
  includeStudioEvents?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(40);
  const term = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!term) return [];
    const matches: SearchResult[] = [];
    const names = new Map<string, string>();
    for (const conv of project.conversations) {
      const name = titles?.[conv.id] || conv.title || '项目对话';
      const title = conv.archived ? `${name}（已归档）` : name;
      names.set(conv.id, title);
      const match = name.toLowerCase().indexOf(term);
      if (match >= 0) matches.push({ id: conv.id, title, match });
    }
    const excluded = new Set(project.tasks.filter(isStudioDispatchedTask).map((t) => t.id));
    for (let i = project.messages.length - 1; i >= 0; i--) {
      const message = project.messages[i];
      if (message.role === 'system' || (!includeStudioEvents && message.taskId && excluded.has(message.taskId))) continue;
      const match = message.content.toLowerCase().indexOf(term);
      if (match < 0) continue;
      const id = message.conversationId || project.id;
      matches.push({ id, title: names.get(id) || '项目对话', message, match });
    }
    return matches;
  }, [project, term, titles, includeStudioEvents]);

  return (
    <>
      <label className="chat-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          aria-label="搜索对话标题和消息"
          placeholder="搜索标题或消息"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setLimit(40); }}
        />
        {query && <button type="button" aria-label="清空搜索" onClick={() => setQuery('')}><X size={14} /></button>}
      </label>
      {!term ? children : (
        <div className="chat-history-results">
          <span role="status" className="ms-hint">{results.length ? `找到 ${results.length} 项` : '没有匹配的对话或消息'}</span>
          {results.slice(0, limit).map(({ id, title, message, match }) => (
            <button type="button" key={message ? `m:${message.id}` : `c:${id}`} onClick={() => onSelect(id, message)}>
              <strong>{message ? title : excerpt(title, match, term.length)}</strong>
              {message && <>
                <span>{excerpt(message.content, match, term.length)}</span>
                <small>{message.role === 'user' ? '你' : '小果冻'} · {formatRelativeTime(message.createdAt)}</small>
              </>}
            </button>
          ))}
          {results.length > limit && <button type="button" onClick={() => setLimit(limit + 40)}>更多结果</button>}
        </div>
      )}
    </>
  );
}
