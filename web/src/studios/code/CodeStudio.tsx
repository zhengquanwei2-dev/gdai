import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import {
  AlertTriangle,
  Blocks,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileDiff,
  History,
  Maximize2,
  Monitor,
  Palette,
  PanelLeft,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../core/api';
import { usePersistentDraft } from '../../core/draftStore';
import { useActiveTasks, useAuth, useTheme, useToast } from '../../core/store';
import { useRouter } from '../../core/router';
import { useUnsavedGuard } from '../../core/useUnsavedGuard';
import { ProjectShareDialog } from '../../ui/ProjectShareDialog';
import type { ProjectDetail, ProjectVersion } from '../../core/types';
import { Badge, Button, formatRelativeTime } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

const CodeAuditModal = lazy(() => import('./CodeAuditModal').then((m) => ({ default: m.CodeAuditModal })));
const CssThemeInspectorModal = lazy(() =>
  import('./CssThemeInspectorModal').then((m) => ({ default: m.CssThemeInspectorModal })),
);
import { StudioModelPicker } from '../StudioModelPicker';
import { StudioTaskMonitor, classifyTaskStudio, isTaskActive, isTaskFailedState } from '../StudioTaskMonitor';
import { consumeStudioHandoff } from '../studioHandoff';
import { orbPlay, orbStartWaiting } from '../../orb/orbBridge';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';

async function loadLangExt(path: string): Promise<Extension> {
  const lower = path.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const m = await import('@codemirror/lang-html');
    return m.html();
  }
  if (lower.endsWith('.css')) {
    const m = await import('@codemirror/lang-css');
    return m.css();
  }
  if (lower.endsWith('.json')) {
    const m = await import('@codemirror/lang-json');
    return m.json();
  }
  if (lower.endsWith('.md')) {
    const m = await import('@codemirror/lang-markdown');
    return m.markdown();
  }
  if (lower.endsWith('.py')) {
    const m = await import('@codemirror/lang-python');
    return m.python();
  }
  const m = await import('@codemirror/lang-javascript');
  return m.javascript({ jsx: true, typescript: lower.endsWith('.ts') || lower.endsWith('.tsx') });
}

const STARTER_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>果冻AI 作品预览</title>
  <style>
    :root {
      --bg: #f5f7f5;
      --surface: #ffffff;
      --brand: #0c6b53;
      --ink: #101916;
      --muted: #4b5d56;
      --border: #dce3df;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      grid-template-rows: auto 1fr auto;
      font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
      background: var(--bg);
      color: var(--ink);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 18px clamp(18px, 4vw, 48px);
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }
    .brand { font-weight: 800; color: var(--brand); letter-spacing: 0.02em; }
    main {
      width: min(860px, 100%);
      margin: 0 auto;
      padding: clamp(28px, 6vw, 64px) 20px;
      display: grid;
      gap: 20px;
      align-content: start;
    }
    .hero {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: clamp(24px, 4vw, 40px);
    }
    h1 {
      margin: 0 0 12px;
      font-size: clamp(1.5rem, 3vw, 2.2rem);
      color: var(--brand);
    }
    p { margin: 0; line-height: 1.7; color: var(--muted); }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 20px;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    .card:hover { transform: translateY(-2px); border-color: var(--brand); }
    footer {
      text-align: center;
      padding: 18px;
      font-size: 0.84rem;
      color: var(--muted);
      border-top: 1px solid var(--border);
    }
    @media (prefers-reduced-motion: reduce) {
      .card { transition: none; }
      .card:hover { transform: none; }
    }
  </style>
</head>
<body>
  <header>
    <span class="brand">果冻AI</span>
    <span>实时网页沙箱</span>
  </header>
  <main>
    <section class="hero">
      <h1>你的东方瓷釉交互作品已就绪</h1>
      <p>修改左侧源码并按 Ctrl+S 保存，右侧多端实时预览将同步热更新。点击工具栏「调色」可直接更换全站色板。</p>
    </section>
    <section class="cards" aria-label="核心特性">
      <article class="card">
        <h2>响应式网格</h2>
        <p>内置流式自适应排版，在桌面、平板与手机视口下均保持整洁层次。</p>
      </article>
      <article class="card">
        <h2>语义与无障碍</h2>
        <p>遵循标准 HTML5 地标与减动效规范，工程健康体检默认满分通过。</p>
      </article>
    </section>
  </main>
  <footer>由果冻AI 网页编程工坊驱动</footer>
</body>
</html>`;

const COMPONENT_SNIPPETS = [
  {
    name: '瓷釉玻璃卡片',
    tag: 'HTML',
    code: `\n<article class="card" style="backdrop-filter:blur(12px);border:1px solid rgba(12,107,83,.2);border-radius:18px;padding:24px">\n  <h3>瓷釉卡片标题</h3>\n  <p>高雅克制的正文说明内容。</p>\n</article>\n`,
  },
  {
    name: '响应式导航栏',
    tag: 'HTML',
    code: `\n<nav style="display:flex;justify-content:space-between;align-items:center;padding:16px 24px;border-bottom:1px solid #e4e8e6">\n  <strong>果冻AI 作品</strong>\n  <div style="display:flex;gap:16px"><a href="#works">作品</a><a href="#about">关于</a></div>\n</nav>\n`,
  },
  {
    name: '一键深浅主题切换脚本',
    tag: 'JS',
    code: `\nfunction toggleDarkMode() {\n  const d = document.documentElement;\n  d.style.filter = d.dataset.dark ? '' : 'invert(0.92) hue-rotate(180deg)';\n  d.dataset.dark = d.dataset.dark ? '' : '1';\n}\n`,
  },
  {
    name: '柔和悬浮动效样式',
    tag: 'CSS',
    code: `\n.card { transition: transform .22s cubic-bezier(.22,1,.36,1), box-shadow .22s ease; }\n.card:hover { transform: translateY(-4px); box-shadow: 0 14px 32px rgba(12,107,83,.12); }\n`,
  },
];

interface PreviewConsoleHint {
  id: string;
  level: 'error' | 'warn';
  source: string;
  line?: number;
  message: string;
  kind: 'runtime' | 'syntax';
  time?: string;
}

function analyzeActiveFileSyntax(filePath: string, source: string): PreviewConsoleHint[] {
  if (!filePath || !source.trim()) return [];
  const lower = filePath.toLowerCase();
  const hints: PreviewConsoleHint[] = [];

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const scriptOpens = (source.match(/<script\b(?![^>]*\/\s*>)[^>]*>/gi) || []).length;
    const scriptCloses = (source.match(/<\/script\s*>/gi) || []).length;
    if (scriptOpens !== scriptCloses) {
      hints.push({
        id: 'html-unclosed-script',
        level: 'error',
        source: filePath,
        message: `<script> 标签数量不匹配（起始 ${scriptOpens} 个，闭合 ${scriptCloses} 个），可能导致脚本未执行。`,
        kind: 'syntax',
      });
    }

    const styleOpens = (source.match(/<style\b(?![^>]*\/\s*>)[^>]*>/gi) || []).length;
    const styleCloses = (source.match(/<\/style\s*>/gi) || []).length;
    if (styleOpens !== styleCloses) {
      hints.push({
        id: 'html-unclosed-style',
        level: 'error',
        source: filePath,
        message: `<style> 标签数量不匹配（起始 ${styleOpens} 个，闭合 ${styleCloses} 个），可能导致样式失效。`,
        kind: 'syntax',
      });
    }

    if ((/<html\b/i.test(source) || /<!doctype\s+html>/i.test(source)) && !/<\/html\s*>/i.test(source)) {
      hints.push({
        id: 'html-missing-close',
        level: 'warn',
        source: filePath,
        message: '未检测到文档闭合标签 </html>。',
        kind: 'syntax',
      });
    }

    if (/<body\b/i.test(source) && !/<\/body\s*>/i.test(source)) {
      hints.push({
        id: 'body-missing-close',
        level: 'warn',
        source: filePath,
        message: '未检测到主体闭合标签 </body>。',
        kind: 'syntax',
      });
    }

    // Dry-parse inline classic <script> blocks with new Function (skip src=, non-JS types, and ES modules)
    const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    let match: RegExpExecArray | null;
    let blockIdx = 0;
    while ((match = scriptRe.exec(source)) !== null) {
      blockIdx += 1;
      const attrs = match[1] || '';
      const body = match[2] || '';
      if (!body.trim()) continue;
      if (/\bsrc\s*=/i.test(attrs)) continue;
      const typeMatch = attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i);
      const scriptType = typeMatch ? typeMatch[1].toLowerCase() : '';
      if (
        scriptType &&
        !['text/javascript', 'application/javascript', 'text/ecmascript'].includes(scriptType)
      ) {
        continue;
      }
      if (/^\s*(?:import|export)\b/m.test(body)) continue;
      try {
        // eslint-disable-next-line no-new-func
        new Function(body);
      } catch (err) {
        const lineNum = source.slice(0, match.index).split('\n').length;
        hints.push({
          id: `html-inline-js-${blockIdx}`,
          level: 'error',
          source: filePath,
          line: lineNum,
          message: `内联脚本语法错误：${(err as Error).message}`,
          kind: 'syntax',
        });
      }
    }
  } else if (lower.endsWith('.js') || lower.endsWith('.cjs') || lower.endsWith('.mjs')) {
    if (!/^\s*(?:import|export)\b/m.test(source)) {
      try {
        // eslint-disable-next-line no-new-func
        new Function(source);
      } catch (err) {
        hints.push({
          id: 'js-syntax-error',
          level: 'error',
          source: filePath,
          message: `JS 语法错误：${(err as Error).message}`,
          kind: 'syntax',
        });
      }
    }
  } else if (lower.endsWith('.json')) {
    try {
      JSON.parse(source);
    } catch (err) {
      hints.push({
        id: 'json-syntax-error',
        level: 'error',
        source: filePath,
        message: `JSON 解析错误：${(err as Error).message}`,
        kind: 'syntax',
      });
    }
  } else if (lower.endsWith('.css')) {
    const stripped = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    const opens = (stripped.match(/\{/g) || []).length;
    const closes = (stripped.match(/\}/g) || []).length;
    if (opens !== closes) {
      hints.push({
        id: 'css-brace-mismatch',
        level: 'warn',
        source: filePath,
        message: `CSS 花括号未成对闭合（{ 共 ${opens} 个，} 共 ${closes} 个）。`,
        kind: 'syntax',
      });
    }
  }

  return hints;
}

export function CodeStudio({
  project,
  onRefresh,
  syncSeq = 0,
  active = true,
}: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
  syncSeq?: number;
  active?: boolean;
}) {
  const { resolvedTheme } = useTheme();
  const { notify } = useToast();
  const { user } = useAuth();
  const { refreshTasks } = useActiveTasks();
  const { navigate } = useRouter();

  const [files, setFiles] = useState<Array<{ path: string; size?: number }>>([]);
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeFile, setActiveFile] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [savedContent, setSavedContent] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const dirtyBuffersRef = useRef<Map<string, string>>(new Map());
  const savedContentsRef = useRef<Map<string, string>>(new Map());
  const [dirtyFiles, setDirtyFiles] = useState<Set<string>>(() => new Set());
  const projectPrefix = `/studio/${encodeURIComponent(project.id)}/`;
  const projectPrefixV2 = `/v2/studio/${encodeURIComponent(project.id)}/`;
  useUnsavedGuard(
    dirty || dirtyFiles.size > 0,
    '当前代码文件有尚未保存的改动，离开后未提交的编辑可能会丢失，确定继续吗？',
    (nextPath) => {
      if (!nextPath) return true;
      if (nextPath.startsWith(projectPrefix) || nextPath.startsWith(projectPrefixV2)) return false;
      return true;
    },
  );
  const [saving, setSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [previewKey, setPreviewKey] = useState(0);
  const [viewport, setViewport] = useState<'auto' | '1280' | '768' | '375'>('auto');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchCacheVer, setSearchCacheVer] = useState(0);
  const fileCacheRef = useRef<Map<string, string>>(new Map());
  const pendingJumpLineRef = useRef<number | null>(null);
  const [layoutMode, setLayoutMode] = useState<'split' | 'preview'>('split');
  const [filesOpen, setFilesOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1360 : true,
  );
  const [mobilePane, setMobilePane] = useState<'preview' | 'code' | 'files'>('preview');
  const [pendingDeletePath, setPendingDeletePath] = useState<string | null>(null);
  const [splitPct, setSplitPct] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('moshu:split:code-preview'));
      if (Number.isFinite(saved) && saved >= 30 && saved <= 72) return Math.round(saved);
    } catch {}
    return 50;
  });
  const [diffOpen, setDiffOpen] = useState(false);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [cssInspectorOpen, setCssInspectorOpen] = useState(false);
  const ideGridRef = useRef<HTMLDivElement | null>(null);
  const [diagnostics, setDiagnostics] = useState<Array<{ file?: string; line?: number; message: string }>>([]);
  const [runtimeErrors, setRuntimeErrors] = useState<PreviewConsoleHint[]>([]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const { value: aiPrompt, setValue: setAiPrompt } = usePersistentDraft(`code-ai:${project.id}`);
  const [aiBusy, setAiBusy] = useState(false);
  const [dismissedCodeTaskId, setDismissedCodeTaskId] = useState<string | null>(null);
  const [recentlyChangedFiles, setRecentlyChangedFiles] = useState<string[]>([]);
  const [remoteUpdatedNotice, setRemoteUpdatedNotice] = useState(false);

  const cmHostRef = useRef<HTMLDivElement | null>(null);
  const cmViewRef = useRef<EditorView | null>(null);
  const suppressDirtyRef = useRef(false);
  const syncedCodeTaskRef = useRef<string>('');
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const activeFileRef = useRef(activeFile);
  activeFileRef.current = activeFile;

  // Consume cross-studio handoff whenever CodeStudio mounts OR becomes active again
  useEffect(() => {
    if (!active) return;
    const handoff = consumeStudioHandoff(project.id, 'code');
    if (handoff?.filePath) {
      setActiveFile(handoff.filePath);
    }
    if (handoff?.prompt?.trim()) {
      setAiPrompt(handoff.prompt.trim());
    }
  }, [project.id, active]);

  const codeTasks = useMemo(
    () =>
      [...(project.tasks || [])]
        .filter((t) => classifyTaskStudio(t) === 'code')
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)),
    [project.tasks],
  );
  const activeCodeTask = useMemo(() => codeTasks.find((t) => isTaskActive(t.state)) || null, [codeTasks]);
  const latestDoneCodeTask = useMemo(() => codeTasks.find((t) => t.state === 'done') || null, [codeTasks]);
  const monitoredCodeTask = useMemo(() => {
    if (activeCodeTask) return activeCodeTask;
    const top = codeTasks[0];
    if (!top || dismissedCodeTaskId === top.id) return null;
    if (isTaskFailedState(top.state)) return top;
    if (top.state === 'done' && Date.now() - Date.parse(top.updatedAt || top.createdAt) < 45_000) return top;
    return null;
  }, [codeTasks, activeCodeTask, dismissedCodeTaskId]);

  const openModelSettings = () => {
    if (user?.role === 'admin') navigate({ page: 'admin', section: 'models' });
    else navigate({ page: 'settings', section: 'byok' });
  };

  const refreshPreview = useCallback(async () => {
    setRuntimeErrors([]);
    try {
      const res = await api.getPreviewToken(project.id, 'live');
      setPreviewUrl(res.url);
      setPreviewKey((k) => k + 1);
    } catch {
      setPreviewUrl('');
    }
  }, [project.id]);

  // Capture sandbox runtime errors posted via window.postMessage({ type: 'moshu-preview-error', ... })
  useEffect(() => {
    setRuntimeErrors([]);
  }, [project.id]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || data.type !== 'moshu-preview-error') return;
      const msg =
        typeof data.message === 'string' && data.message.trim()
          ? data.message.trim()
          : '预览沙箱发生未捕获的运行时错误';
      const src =
        typeof data.source === 'string'
          ? data.source
          : typeof data.filename === 'string'
            ? data.filename
            : '预览沙箱';
      const ln =
        typeof data.line === 'number'
          ? data.line
          : typeof data.lineno === 'number'
            ? data.lineno
            : undefined;
      const lvl = data.level === 'warn' ? 'warn' : 'error';
      const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
      setRuntimeErrors((prev) => {
        const last = prev[0];
        if (last && last.message === msg && last.line === ln) return prev;
        const entry: PreviewConsoleHint = {
          id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          level: lvl,
          source: src,
          line: ln,
          message: msg,
          kind: 'runtime',
          time,
        };
        return [entry, ...prev].slice(0, 30);
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const syntaxHints = useMemo(
    () => analyzeActiveFileSyntax(activeFile, content),
    [activeFile, content],
  );

  const previewConsoleItems = useMemo(
    () => [...runtimeErrors, ...syntaxHints],
    [runtimeErrors, syntaxHints],
  );

  const loadFiles = useCallback(async () => {
    let hasHtmlEntry = false;
    try {
      const res = await api.listSourceFiles(project.id);
      const list = res.files || [];
      setFiles(list);
      hasHtmlEntry = list.some((f) => /\.html?$/i.test(f.path));
      const cur = activeFileRef.current;
      if (list.length > 0 && (!cur || !list.some((f) => f.path === cur))) {
        const preferred = list.find((f) => f.path === 'index.html') || list[0];
        setActiveFile(preferred.path);
      }
    } catch {
      setFiles([]);
    }
    if (hasHtmlEntry) {
      refreshPreview();
    } else {
      setPreviewUrl('');
    }
    api
      .getDiagnostics(project.id)
      .then((d) => setDiagnostics(d.issues || []))
      .catch(() => {});
  }, [project.id, refreshPreview]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const reloadActiveFileFromServer = useCallback(async (targetPath: string) => {
    if (!targetPath) return;
    try {
      const res = await api.readSourceFile(project.id, targetPath);
      const nextText = res.content || '';
      dirtyBuffersRef.current.delete(targetPath);
      savedContentsRef.current.set(targetPath, nextText);
      setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
      setContent(nextText);
      setSavedContent(nextText);
      setDirty(false);
      setRemoteUpdatedNotice(false);
      const view = cmViewRef.current;
      if (view && view.state.doc.toString() !== nextText) {
        suppressDirtyRef.current = true;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: nextText },
        });
        suppressDirtyRef.current = false;
      }
    } catch {}
  }, [project.id]);

  // TRUE AUTO-SYNC: When an AI coding task completes, automatically reload file tree, changed file content & sandbox preview!
  useEffect(() => {
    if (!latestDoneCodeTask) return;
    const sig = `${latestDoneCodeTask.id}:${latestDoneCodeTask.updatedAt}`;
    if (!syncedCodeTaskRef.current) {
      syncedCodeTaskRef.current = sig;
      return;
    }
    if (syncedCodeTaskRef.current === sig) return;
    syncedCodeTaskRef.current = sig;

    const changed = Array.isArray(latestDoneCodeTask.changedFiles) ? latestDoneCodeTask.changedFiles : [];
    if (changed.length > 0) setRecentlyChangedFiles(changed);

    loadFiles().then(() => {
      const target = activeFile && (!changed.length || changed.includes(activeFile)) ? activeFile : changed[0] || activeFile;
      if (!target) return;
      if (target !== activeFile) {
        setActiveFile(target);
      } else if (!dirtyRef.current) {
        reloadActiveFileFromServer(target);
      } else {
        setRemoteUpdatedNotice(true);
      }
    });
  }, [latestDoneCodeTask, syncSeq, loadFiles, activeFile, reloadActiveFileFromServer]);

  const jumpToEditorLine = useCallback((lineNo: number) => {
    const view = cmViewRef.current;
    if (!view) return;
    const clamped = Math.max(1, Math.min(lineNo, view.state.doc.lines));
    const lineInfo = view.state.doc.line(clamped);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      scrollIntoView: true,
    });
    view.focus();
  }, []);

  useEffect(() => {
    fileCacheRef.current.clear();
    dirtyBuffersRef.current.clear();
    savedContentsRef.current.clear();
    setDirtyFiles(new Set());
    setDirty(false);
    setSearchCacheVer((v) => v + 1);
  }, [project.id]);

  useEffect(() => {
    if (!activeFile) return;
    fileCacheRef.current.set(activeFile, content);
  }, [activeFile, content]);

  // Preload all project files when Cross-File Search modal opens
  useEffect(() => {
    if (!searchOpen) return;
    let alive = true;
    const missing = files.filter((f) => !fileCacheRef.current.has(f.path));
    if (missing.length === 0) {
      setSearchCacheVer((v) => v + 1);
      return;
    }
    setSearchLoading(true);
    Promise.allSettled(
      missing.map(async (f) => {
        const res = await api.readSourceFile(project.id, f.path);
        fileCacheRef.current.set(f.path, res.content || '');
      }),
    )
      .then(() => {
        if (!alive) return;
        setSearchCacheVer((v) => v + 1);
      })
      .finally(() => {
        if (alive) setSearchLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [searchOpen, files, project.id]);

  const crossFileResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const needle = searchCaseSensitive ? q : q.toLowerCase();
    const out: Array<{ path: string; line: number; snippet: string }> = [];
    for (const f of files) {
      const text = f.path === activeFile ? content : fileCacheRef.current.get(f.path);
      if (typeof text !== 'string') continue;
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const hay = searchCaseSensitive ? raw : raw.toLowerCase();
        if (hay.includes(needle)) {
          out.push({ path: f.path, line: i + 1, snippet: raw.trim().slice(0, 140) || '(空行)' });
          if (out.length >= 200) return out;
        }
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, searchCaseSensitive, files, activeFile, content, searchCacheVer]);

  const handleJumpSearchResult = (targetPath: string, lineNo: number) => {
    setSearchOpen(false);
    setLayoutMode('split');
    setMobilePane('code');
    if (targetPath === activeFile) {
      window.requestAnimationFrame(() => jumpToEditorLine(lineNo));
    } else {
      pendingJumpLineRef.current = lineNo;
      setActiveFile(targetPath);
    }
  };

  useEffect(() => {
    if (!activeFile) return;
    setOpenTabs((prev) => (prev.includes(activeFile) ? prev : [...prev, activeFile]));
    const cachedBuffered = dirtyBuffersRef.current.get(activeFile);
    if (cachedBuffered !== undefined) {
      setContent(cachedBuffered);
      setSavedContent(savedContentsRef.current.get(activeFile) ?? '');
      setDirty(true);
    }
    let alive = true;
    api
      .readSourceFile(project.id, activeFile)
      .then((res) => {
        if (!alive) return;
        const serverText = res.content || '';
        savedContentsRef.current.set(activeFile, serverText);
        setSavedContent(serverText);
        const buffered = dirtyBuffersRef.current.get(activeFile);
        let nextText = serverText;
        let isFileDirty = false;
        if (buffered !== undefined) {
          if (buffered === serverText) {
            dirtyBuffersRef.current.delete(activeFile);
            setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
          } else {
            nextText = buffered;
            isFileDirty = true;
          }
        }
        fileCacheRef.current.set(activeFile, nextText);
        setContent(nextText);
        setDirty(isFileDirty);
        const view = cmViewRef.current;
        if (view && view.state.doc.toString() !== nextText) {
          suppressDirtyRef.current = true;
          view.dispatch({
            changes: { from: 0, to: view.state.doc.length, insert: nextText },
          });
          suppressDirtyRef.current = false;
        }
        if (pendingJumpLineRef.current !== null) {
          const ln = pendingJumpLineRef.current;
          pendingJumpLineRef.current = null;
          window.requestAnimationFrame(() => jumpToEditorLine(ln));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [project.id, activeFile, jumpToEditorLine]);

  const handleSave = useCallback(async () => {
    if (!activeFile || saving) return;
    setSaving(true);
    try {
      await api.writeSourceFile(project.id, activeFile, content);
      dirtyBuffersRef.current.delete(activeFile);
      savedContentsRef.current.set(activeFile, content);
      setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
      setSavedContent(content);
      setDirty(false);
      orbPlay('code');
      notify({ tone: 'success', title: `已保存 ${activeFile}` });
      await refreshPreview();
      api
        .getDiagnostics(project.id)
        .then((d) => setDiagnostics(d.issues || []))
        .catch(() => {});
    } catch (err) {
      notify({ tone: 'error', title: '保存失败', description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }, [project.id, activeFile, content, saving, notify, refreshPreview]);

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;
  const langCompartmentRef = useRef(new Compartment());

  // Mount CodeMirror 6 cleanly when activeFile or theme changes; lazy-load only active file's language grammar
  useEffect(() => {
    const host = cmHostRef.current;
    if (!host || !activeFile) return;
    cmViewRef.current?.destroy();
    let cancelled = false;

    const cmTheme = EditorView.theme(
      {
        '&': {
          backgroundColor: resolvedTheme === 'dark' ? '#101715' : '#ffffff',
          color: resolvedTheme === 'dark' ? '#e7f1ed' : '#101916',
        },
        '.cm-gutters': {
          backgroundColor: resolvedTheme === 'dark' ? '#141e1b' : '#f5f7f5',
          color: resolvedTheme === 'dark' ? '#9eb5ac' : '#4a5c55',
          borderRight: '1px solid var(--border-hairline)',
        },
        '.cm-activeLine': {
          backgroundColor: resolvedTheme === 'dark' ? 'rgba(57,190,153,0.08)' : 'rgba(12,107,83,0.06)',
        },
      },
      { dark: resolvedTheme === 'dark' },
    );

    const langComp = langCompartmentRef.current;
    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        highlightSelectionMatches(),
        langComp.of([]),
        cmTheme,
        EditorView.contentAttributes.of({ 'aria-label': `源码编辑器 ${activeFile}` }),
        keymap.of([
          {
            key: 'Mod-s',
            run: () => {
              handleSaveRef.current();
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
        ]),
        EditorView.updateListener.of((upd) => {
          if (upd.docChanged) {
            const nextDoc = upd.state.doc.toString();
            setContent(nextDoc);
            if (!suppressDirtyRef.current) {
              const curPath = activeFileRef.current;
              if (curPath) {
                const baseSaved = savedContentsRef.current.get(curPath);
                if (baseSaved !== undefined && nextDoc === baseSaved) {
                  dirtyBuffersRef.current.delete(curPath);
                  setDirty(false);
                } else {
                  dirtyBuffersRef.current.set(curPath, nextDoc);
                  setDirty(true);
                }
                setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
              } else {
                setDirty(true);
              }
            }
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    view.scrollDOM.setAttribute('tabindex', '0');
    view.scrollDOM.setAttribute('aria-label', `源码编辑滚动区 ${activeFile}`);
    cmViewRef.current = view;

    loadLangExt(activeFile)
      .then((ext) => {
        if (!cancelled && cmViewRef.current === view) {
          view.dispatch({ effects: langComp.reconfigure(ext) });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      view.destroy();
      cmViewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile, resolvedTheme]);

  // Ctrl+S & Ctrl+Shift+F shortcuts inside IDE (only when CodeStudio tab is active!)
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, handleSave]);

  const createStarterSite = async () => {
    try {
      await api.writeSourceFile(project.id, 'index.html', STARTER_HTML);
      await onRefresh();
      await loadFiles();
      setActiveFile('index.html');
      notify({ tone: 'success', title: '已初始化 starter index.html 与实时预览' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleAiEdit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    try {
      setDismissedCodeTaskId(null);
      await api.sendMessage(project.id, {
        content: aiPrompt.trim(),
        mode: 'code',
        options: { sourceStudio: 'code' },
      });
      setAiPrompt('');
      notify({ tone: 'info', title: '已派发给小果冻编程助手，下方可实时追踪写入进度' });
      orbPlay('code');
      await Promise.all([onRefresh(), refreshTasks()]);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setAiBusy(false);
    }
  };

  const formatActiveFile = () => {
    if (!activeFile) return;
    let formatted = content;
    if (activeFile.endsWith('.json')) {
      try {
        formatted = JSON.stringify(JSON.parse(content), null, 2) + '\n';
      } catch {
        notify({ tone: 'warning', title: 'JSON 语法有误，无法自动格式化' });
        return;
      }
    } else {
      formatted = content
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+$/g, ''))
        .join('\n');
    }
    const view = cmViewRef.current;
    if (view && formatted !== view.state.doc.toString()) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted } });
      notify({ tone: 'success', title: `已整理 ${activeFile} 排版` });
    } else {
      notify({ tone: 'info', title: '当前代码格式已整洁' });
    }
  };

  const diffRows = useMemo(() => {
    const a = savedContent.split('\n');
    const b = content.split('\n');
    const maxLen = Math.max(a.length, b.length);
    const out: Array<{ line: number; kind: 'same' | 'add' | 'del'; text: string }> = [];
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        if (a[i] !== undefined) out.push({ line: i + 1, kind: 'same', text: a[i] });
      } else {
        if (a[i] !== undefined) out.push({ line: i + 1, kind: 'del', text: a[i] });
        if (b[i] !== undefined) out.push({ line: i + 1, kind: 'add', text: b[i] });
      }
    }
    return out;
  }, [savedContent, content]);

  const diffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const r of diffRows) {
      if (r.kind === 'add') added++;
      if (r.kind === 'del') removed++;
    }
    return { added, removed };
  }, [diffRows]);

  const insertSnippet = (code: string) => {
    const view = cmViewRef.current;
    if (!view) return;
    const pos = view.state.selection.main.head;
    view.dispatch({ changes: { from: pos, to: pos, insert: code } });
    setSnippetsOpen(false);
    notify({ tone: 'success', title: '已插入代码片段至光标处' });
  };

  const exportStandaloneHtml = async () => {
    try {
      const htmlRes = await api.readSourceFile(project.id, 'index.html');
      let out = htmlRes.content || '';
      try {
        const cssRes = await api.readSourceFile(project.id, 'style.css');
        if (cssRes.content) {
          out = out.replace(/<link[^>]+style\.css[^>]*>/i, `<style>\n${cssRes.content}\n</style>`);
        }
      } catch {}
      try {
        const jsRes = await api.readSourceFile(project.id, 'app.js');
        if (jsRes.content) {
          out = out.replace(/<script[^>]+app\.js[^>]*><\/script>/i, `<script>\n${jsRes.content}\n</script>`);
        }
      } catch {}
      const blob = new Blob([out], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title}-standalone.html`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      orbPlay('bounce');
      notify({ tone: 'success', title: '已打包导出独立单页 HTML' });
    } catch {
      notify({ tone: 'warning', title: '请先创建 index.html 入口文件' });
    }
  };

  const startResizeSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    const grid = ideGridRef.current;
    if (!grid) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    document.documentElement.dataset.splitDragging = 'true';
    const rect = grid.getBoundingClientRect();
    const sidebarW = filesOpen ? 204 : 0;
    const avail = Math.max(320, rect.width - sidebarW);
    let latestPct = splitPct;
    const onMove = (ev: PointerEvent) => {
      const pct = Math.max(30, Math.min(72, ((ev.clientX - rect.left - sidebarW) / avail) * 100));
      latestPct = Math.round(pct);
      setSplitPct(latestPct);
    };
    const onUp = () => {
      delete document.documentElement.dataset.splitDragging;
      try {
        localStorage.setItem('moshu:split:code-preview', String(latestPct));
      } catch {}
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const lineCount = useMemo(() => (content ? content.split('\n').length : 0), [content]);
  const iframeWidth =
    viewport === '375' ? 375 : viewport === '768' ? 768 : viewport === '1280' ? 1280 : '100%';

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {(monitoredCodeTask || remoteUpdatedNotice) && (
        <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-hairline)', background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {monitoredCodeTask && (
            <StudioTaskMonitor
              task={monitoredCodeTask}
              studioLabel="编程 IDE"
              onStop={async (tid) => {
                await api.stopTask(project.id, tid);
                await Promise.all([onRefresh(), refreshTasks()]);
              }}
              onRetry={async (tid) => {
                setDismissedCodeTaskId(null);
                await api.retryTask(project.id, tid);
                await Promise.all([onRefresh(), refreshTasks()]);
              }}
              onOpenSettings={openModelSettings}
              onDismiss={() => setDismissedCodeTaskId(monitoredCodeTask.id)}
              onPrimaryAction={
                monitoredCodeTask.state === 'done'
                  ? () => {
                      const target = monitoredCodeTask.changedFiles?.[0];
                      if (target) setActiveFile(target);
                      refreshPreview();
                      setDismissedCodeTaskId(monitoredCodeTask.id);
                    }
                  : undefined
              }
              primaryActionLabel={
                monitoredCodeTask.changedFiles?.length
                  ? `查看 ${monitoredCodeTask.changedFiles[0]}（共 ${monitoredCodeTask.changedFiles.length} 个文件）`
                  : '刷新实时预览'
              }
            />
          )}
          {activeCodeTask?.modelObservation?.rounds && activeCodeTask.modelObservation.rounds.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
              <Badge tone="brand">实时编码轮次 #{activeCodeTask.modelObservation.rounds.length}</Badge>
              <span>
                {activeCodeTask.modelObservation.rounds[activeCodeTask.modelObservation.rounds.length - 1]?.label ||
                  activeCodeTask.modelObservation.rounds[activeCodeTask.modelObservation.rounds.length - 1]?.summary ||
                  '正在分析并写入源码文件…'}
              </span>
            </div>
          )}
          {remoteUpdatedNotice && activeFile && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: '0.82rem' }} role="status">
              <span>小果冻已更新云端「{activeFile}」，您当前有未保存的本地编辑。</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <Button size="sm" variant="primary" onClick={() => reloadActiveFileFromServer(activeFile)}>
                  载入云端新版
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoteUpdatedNotice(false)}>
                  保留我的版本
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="ms-ide-mobile-tabs" role="tablist" aria-label="移动端编程视图切换">
        {(
          [
            ['preview', '实时预览'],
            ['code', '源码编辑'],
            ['files', `文件 (${files.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mobilePane === id}
            className={`ms-tab ${mobilePane === id ? 'is-active' : ''}`}
            onClick={() => setMobilePane(id)}
          >
            {label}
          </button>
        ))}
      </div>

    <div
      ref={ideGridRef}
      className={`ms-ide-grid ${layoutMode === 'preview' ? 'is-preview-only' : ''} ${!filesOpen ? 'no-files' : ''} ms-ide-mobile-${mobilePane}`}
      style={
        {
          ['--ide-left' as string]: `${splitPct}fr`,
          ['--ide-right' as string]: `${100 - splitPct}fr`,
        } as React.CSSProperties
      }
    >
      {/* Left File Explorer */}
      {layoutMode === 'split' && (
      <aside className={`ms-ide-files ${!filesOpen ? 'is-desktop-hidden' : ''}`} aria-label="源码文件树">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
          <strong style={{ fontSize: '0.86rem' }}>项目文件 ({files.length})</strong>
          <div style={{ display: 'flex', gap: 4 }}>
            <Button size="icon" variant="ghost" aria-label="新建源码文件" onClick={() => setNewFileOpen(true)}>
              <Plus size={15} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="查看历史版本"
              onClick={async () => {
                setVersionsOpen(true);
                try {
                  const v = await api.listVersions(project.id);
                  setVersions(v.versions || []);
                } catch {}
              }}
            >
              <History size={15} />
            </Button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {files.length === 0 ? (
            <div style={{ padding: '20px 12px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="ms-hint" style={{ fontSize: '0.8rem' }}>尚无源码文件</span>
              <span className="ms-hint" style={{ fontSize: '0.73rem' }}>可在右侧生成或点 + 新建</span>
            </div>
          ) : (
            files.map((f) => (
              <div key={f.path} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className={`ms-nav-item ${activeFile === f.path ? 'is-active' : ''}`}
                  style={{ flex: 1, minBlockSize: 34, fontSize: '0.83rem' }}
                  onClick={() => setActiveFile(f.path)}
                >
                  <FileCode2 size={14} style={{ flexShrink: 0 }} />
                  <span className="ms-nav-item-label">{f.path}</span>
                  {recentlyChangedFiles.includes(f.path) && (
                    <span className="ms-tab-ready-dot" title="刚由 AI 更新" aria-label="刚由 AI 更新" />
                  )}
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`删除 ${f.path}`}
                  onClick={() => setPendingDeletePath(f.path)}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            ))
          )}
        </div>
      </aside>
      )}

      {/* Center Code Editor */}
      {layoutMode === 'split' && (
      <section className="ms-ide-editor" aria-label="代码编辑器">
        <div className="ms-ide-editor-bar" tabIndex={0} role="toolbar" aria-label="编辑器操作栏">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 }}>
            <Button
              size="icon"
              variant="ghost"
              className="ms-desktop-only"
              aria-label={filesOpen ? '收起文件树' : '展开文件树'}
              title={filesOpen ? '收起文件树' : '展开文件树'}
              onClick={() => setFilesOpen((v) => !v)}
            >
              <PanelLeft size={15} />
            </Button>
            <strong style={{ fontSize: '0.84rem', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeFile || '未打开文件'}
            </strong>
            {dirty && <Badge tone="warning">未保存</Badge>}
            {diagnostics.length > 0 && (
              <Badge tone="danger">
                <AlertTriangle size={12} /> {diagnostics.length}
              </Badge>
            )}
          </div>
          <div className="ms-ide-editor-actions">
            <Button
              size="sm"
              variant="ghost"
              disabled={!files.length}
              onClick={() => setSearchOpen(true)}
              title="跨文件全局搜索 (Ctrl+Shift+F)"
              aria-label="全局搜索"
            >
              <Search size={13} /> <span className="ms-ide-tool-label">全局搜索</span>
            </Button>
            <Button size="sm" variant="ghost" disabled={!files.length} onClick={() => setCssInspectorOpen(true)} title="可视化修改 CSS 颜色" aria-label="调色">
              <Palette size={13} /> <span className="ms-ide-tool-label">调色</span>
            </Button>
            <Button size="sm" variant="ghost" disabled={!files.length} onClick={() => setAuditOpen(true)} title="工程与无障碍健康体检" aria-label="体检">
              <ShieldCheck size={13} /> <span className="ms-ide-tool-label">体检</span>
            </Button>
            <Button size="sm" variant="ghost" disabled={!activeFile} onClick={() => setSnippetsOpen(true)} title="插入快捷组件片段" aria-label="片段">
              <Blocks size={13} /> <span className="ms-ide-tool-label">片段</span>
            </Button>
            <Button size="sm" variant="ghost" disabled={!activeFile} onClick={formatActiveFile} title="格式化排版" aria-label="排版">
              <Sparkles size={13} /> <span className="ms-ide-tool-label">排版</span>
            </Button>
            <Button size="sm" variant="ghost" disabled={!activeFile} onClick={() => setDiffOpen(true)} title="查看与上次保存的代码差异" aria-label="对比">
              <FileDiff size={13} /> <span className="ms-ide-tool-label">对比</span>
              {(diffStats.added > 0 || diffStats.removed > 0) && (
                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>
                  +{diffStats.added}/-{diffStats.removed}
                </span>
              )}
            </Button>
            <Button size="sm" variant="primary" disabled={!activeFile || !dirty || saving} onClick={handleSave}>
              <Save size={14} /> {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        </div>

        {/* VS Code-style Open File Tabs Bar */}
        {openTabs.length > 0 && (
          <div
            role="group"
            aria-label="已打开源码标签"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              padding: '4px 8px 0',
              background: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-hairline)',
              overflowX: 'auto',
            }}
          >
            {openTabs.map((tabPath) => {
              const isCur = tabPath === activeFile;
              return (
                <div
                  key={tabPath}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px 5px 10px',
                    borderRadius: '8px 8px 0 0',
                    background: isCur ? 'var(--bg-surface)' : 'transparent',
                    border: isCur ? '1px solid var(--border-hairline)' : '1px solid transparent',
                    borderBottomColor: isCur ? 'var(--bg-surface)' : 'transparent',
                    marginBottom: -1,
                    fontSize: '0.78rem',
                    fontFamily: 'var(--font-mono)',
                    flexShrink: 0,
                  }}
                >
                  <button
                    type="button"
                    aria-current={isCur ? 'true' : undefined}
                    onClick={() => setActiveFile(tabPath)}
                    style={{
                      fontWeight: isCur ? 700 : 500,
                      color: isCur ? 'var(--brand)' : 'var(--ink-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <span>{tabPath}</span>
                    {dirtyFiles.has(tabPath) && (
                      <span
                        title="有未保存改动"
                        aria-label="未保存"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--warning)',
                          display: 'inline-block',
                        }}
                      />
                    )}
                  </button>
                  {openTabs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`关闭标签 ${tabPath}`}
                      onClick={() => {
                        const rest = openTabs.filter((x) => x !== tabPath);
                        setOpenTabs(rest);
                        if (isCur) setActiveFile(rest[0] || '');
                      }}
                      style={{ color: 'var(--ink-muted)', display: 'inline-flex' }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {files.length === 0 ? (
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
            <FileCode2 size={34} style={{ color: 'var(--brand)', opacity: 0.9 }} />
            <div>
              <strong style={{ fontSize: '1.05rem', display: 'block', marginBottom: 4 }}>想做一个什么网页？点张卡片直接起步</strong>
              <span className="ms-hint" style={{ maxWidth: 420, display: 'inline-block' }}>
                选中任意场景自动填入描述，发送后小果冻会写出完整页面并在右侧实时预览。
              </span>
            </div>
            <div className="ms-chat-starter-grid" style={{ maxWidth: 620 }}>
              {[
                {
                  title: '品牌产品展示官网',
                  desc: '含高级磨砂首屏、卖点卡片、价格对比与联系入口',
                  prompt: '帮我制作一个极简东方果冻质感的产品展示官网，包含首屏大标题、3 个核心卖点卡片、套餐方案对比与明暗双主题切换。',
                },
                {
                  title: '活动发布会邀请函',
                  desc: '含倒计时、嘉宾议程、亮点卡片与在线报名表单',
                  prompt: '帮我做一个新品发布会互动邀请函网页，含活动倒计时、时间轴议程、亮点展示区和可提交反馈的预约表单。',
                },
                {
                  title: '个人作品集与名片',
                  desc: '含个人简介、分类作品筛选墙与联系方式一键复制',
                  prompt: '帮我制作一个杂志感个人作品集网页，含个人介绍、可按分类筛选的作品画廊卡片、以及一键复制微信/邮箱按钮。',
                },
                {
                  title: '实用效率小工具',
                  desc: '如极简番茄钟、待办清单或日常记账计算器',
                  prompt: '帮我做一个极简清雅风格的桌面番茄钟与今日待办网页应用，含环形倒计时动画、专注/休息切换和本地自动保存。',
                },
              ].map((sc) => (
                <button
                  key={sc.title}
                  type="button"
                  className="ms-chat-starter-card"
                  onClick={() => {
                    setAiPrompt(sc.prompt);
                    orbPlay('sparkle');
                    window.document.getElementById('ide-ai-input')?.focus();
                  }}
                >
                  <span className="ms-chat-starter-icon" aria-hidden="true">
                    <Sparkles size={16} />
                  </span>
                  <span className="ms-chat-starter-body">
                    <strong>{sc.title}</strong>
                    <span>{sc.desc}</span>
                  </span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button size="sm" variant="primary" onClick={createStarterSite}>
                一键生成示范网页
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setNewFileOpen(true)}>
                <Plus size={14} /> 新建空白文件
              </Button>
            </div>
          </div>
        ) : (
          <div ref={cmHostRef} className="ms-cm-host" />
        )}

        <form
          onSubmit={handleAiEdit}
          style={{
            padding: '8px 12px',
            borderTop: '1px solid var(--border-hairline)',
            background: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <StudioModelPicker role="coding" project={project} onChanged={onRefresh} compact />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: '1 1 200px' }}>
              <span className="ms-hint" style={{ fontSize: '0.72rem', flexShrink: 0 }}>快捷指令：</span>
              {['优化移动端响应式排版', '补充深浅主题切换', '增加平滑悬停微动效'].map((tip) => (
                <button
                  key={tip}
                  type="button"
                  className="ms-chip"
                  style={{ minBlockSize: 26, fontSize: '0.74rem', padding: '0 9px', flexShrink: 0 }}
                  onClick={() => setAiPrompt(tip)}
                >
                  {tip}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <InlineOrbAvatar
              size={46}
              elevated
              scene="code"
              initialAction="code"
              waiting={Boolean(activeCodeTask)}
              waitingStyle="spin"
              openQuickChat
              label="编程 IDE AI 结对助手"
            />
            <input
              id="ide-ai-input"
              className="ms-input"
              style={{ minBlockSize: 34, fontSize: '0.83rem', minWidth: 260, flex: '1 1 320px' }}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="输入修改需求，如「改为主色天青并加暗色切换」…"
              aria-label="小果冻结对编程指令"
            />
            <Button type="submit" size="sm" variant="primary" disabled={aiBusy || Boolean(activeCodeTask) || !aiPrompt.trim()}>
              <Send size={13} /> {activeCodeTask ? '编程执行中…' : aiBusy ? '派发中…' : '让小果冻修改'}
            </Button>
          </div>
        </form>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '5px 12px',
            borderTop: '1px solid var(--border-hairline)',
            background: 'var(--bg-subtle)',
            fontSize: '0.74rem',
            color: 'var(--ink-muted)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          <span>{lineCount} 行 · {content.length} 字符</span>
          <span>Ctrl+S 保存 · Ctrl+Shift+F 全局搜索</span>
        </div>

        {diagnostics.length > 0 && (
          <div style={{ maxHeight: 110, overflowY: 'auto', padding: '8px 12px', borderTop: '1px solid var(--border-hairline)', background: 'var(--warning-soft)', fontSize: '0.8rem' }}>
            {diagnostics.map((d, idx) => (
              <div key={idx}>
                <strong>{d.file || '诊断'}</strong>
                {d.line ? `:${d.line}` : ''} — {d.message}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Draggable Split Resizer Handle */}
      {layoutMode === 'split' && (
        <div
          className="ms-split-resizer ms-desktop-only"
          role="separator"
          aria-orientation="vertical"
          aria-label="左右拖动调整代码与预览比例"
          aria-valuenow={splitPct}
          aria-valuemin={30}
          aria-valuemax={72}
          tabIndex={0}
          onPointerDown={startResizeSplit}
          onDoubleClick={() => setSplitPct(50)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(30, p - 4));
            if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(72, p + 4));
          }}
        />
      )}

      {/* Right HTTPS Signed Sandbox Responsive Preview */}
      <section className="ms-ide-preview" aria-label="多端实时沙箱预览">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', padding: '8px 12px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-hairline)', gap: 6 }}>
          <div className="ms-ide-viewport-switcher" role="group" aria-label="切换预览视口宽度" style={{ flexWrap: 'wrap' }}>
            {(
              [
                { id: 'auto', label: '自适应', icon: <Monitor size={13} /> },
                { id: '1280', label: '1280px', icon: <Monitor size={13} /> },
                { id: '768', label: '768px', icon: <Tablet size={13} /> },
                { id: '375', label: '375px', icon: <Smartphone size={13} /> },
              ] as const
            ).map((vp) => (
              <Button
                key={vp.id}
                size="sm"
                variant={viewport === vp.id ? 'primary' : 'ghost'}
                aria-pressed={viewport === vp.id}
                aria-label={`预览视口 ${vp.label}`}
                style={{ minBlockSize: 28, padding: '2px 8px', fontSize: '0.75rem' }}
                onClick={() => setViewport(vp.id)}
              >
                {vp.icon} {vp.label}
              </Button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant="secondary"
              aria-label="公开分享预览链接"
              title="生成公开只读预览链接"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={14} /> 公开分享
            </Button>
            <Button size="icon" variant="ghost" aria-label="导出独立单页 HTML" title="打包导出单页 HTML" onClick={exportStandaloneHtml}>
              <Download size={15} />
            </Button>
            <Button
              size="icon"
              variant={layoutMode === 'preview' ? 'primary' : 'ghost'}
              aria-label={layoutMode === 'preview' ? '恢复分屏代码编辑' : '放大预览视图'}
              title={layoutMode === 'preview' ? '恢复分屏代码编辑' : '全宽预览'}
              onClick={() => setLayoutMode((m) => (m === 'split' ? 'preview' : 'split'))}
            >
              {layoutMode === 'preview' ? <Columns2 size={15} /> : <Maximize2 size={15} />}
            </Button>
            <Button size="icon" variant="ghost" aria-label="刷新预览" onClick={refreshPreview}>
              <RefreshCw size={15} />
            </Button>
            {previewUrl && (
              <a className="ms-btn ms-btn-ghost ms-btn-icon" href={previewUrl} target="_blank" rel="noopener noreferrer" aria-label="新窗口打开预览">
                <ExternalLink size={15} />
              </a>
            )}
          </div>
        </div>

        <div
          className="ms-ide-preview-stage"
          style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'flex-start', padding: viewport === 'auto' ? 0 : 14, overflow: 'auto' }}
        >
          {previewUrl ? (
            viewport === '375' ? (
              <div className="ms-device-bezel" style={{ width: 399, flexShrink: 0, marginInline: 'auto' }}>
                <div className="ms-device-notch" aria-hidden="true" />
                <iframe
                  key={previewKey}
                  title={`${project.title} 实时预览 (375px)`}
                  src={previewUrl}
                  style={{
                    width: 375,
                    flex: 1,
                    border: 'none',
                    borderRadius: 22,
                    background: '#ffffff',
                    marginInline: 'auto',
                  }}
                />
                <div className="ms-device-homebar" aria-hidden="true" />
              </div>
            ) : (
              <iframe
                key={previewKey}
                title={`${project.title} 实时预览`}
                src={previewUrl}
                style={{
                  width: iframeWidth,
                  flexShrink: 0,
                  marginInline: 'auto',
                  height: '100%',
                  border: viewport === 'auto' ? 'none' : '1px solid var(--border-strong)',
                  borderRadius: viewport === 'auto' ? 0 : 16,
                  background: '#ffffff',
                  boxShadow: viewport === 'auto' ? 'none' : 'var(--shadow-md)',
                }}
              />
            )
          ) : (
            <div style={{ margin: 'auto', textAlign: 'center', padding: 24, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
              <span className="ms-hint">
                {files.length === 0
                  ? '初始化或新建 index.html 后，此处将实时呈现多端预览'
                  : '尚无可预览网页入口（需包含 index.html）'}
              </span>
              {files.length > 0 && (
                <Button size="sm" variant="secondary" onClick={createStarterSite}>
                  一键创建可预览首页
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Preview Console & Client-side Syntax Hints */}
        <div
          style={{
            borderTop: '1px solid var(--border-hairline)',
            background: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '5px 12px',
              minBlockSize: 34,
            }}
          >
            <button
              type="button"
              className="ms-chip"
              aria-expanded={consoleOpen}
              aria-controls="ms-ide-preview-console"
              onClick={() => setConsoleOpen((v) => !v)}
              style={{
                minBlockSize: 26,
                padding: '0 10px',
                fontSize: '0.75rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                borderColor:
                  previewConsoleItems.some((it) => it.level === 'error')
                    ? 'color-mix(in srgb, var(--danger) 48%, transparent)'
                    : previewConsoleItems.length > 0
                      ? 'color-mix(in srgb, var(--warning) 48%, transparent)'
                      : undefined,
                background:
                  previewConsoleItems.some((it) => it.level === 'error')
                    ? 'var(--danger-soft)'
                    : previewConsoleItems.length > 0
                      ? 'var(--warning-soft)'
                      : undefined,
                color:
                  previewConsoleItems.some((it) => it.level === 'error')
                    ? 'var(--danger)'
                    : previewConsoleItems.length > 0
                      ? 'var(--warning)'
                      : 'var(--ink-secondary)',
              }}
            >
              {previewConsoleItems.length === 0 ? (
                <CheckCircle2 size={13} aria-hidden="true" style={{ color: 'var(--brand)' }} />
              ) : (
                <AlertTriangle size={13} aria-hidden="true" />
              )}
              <span>
                <Terminal size={12} aria-hidden="true" style={{ verticalAlign: '-1px', marginRight: 4 }} />
                预览控制台 · {previewConsoleItems.length === 0 ? '0 警告' : `${previewConsoleItems.length} 条提示`}
              </span>
              {consoleOpen ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronUp size={13} aria-hidden="true" />}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {runtimeErrors.length > 0 && (
                <Button size="sm" variant="ghost" style={{ minBlockSize: 24, fontSize: '0.73rem' }} onClick={() => setRuntimeErrors([])}>
                  清空运行日志
                </Button>
              )}
              <span className="ms-hint" style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}>
                {activeFile || '实时沙箱'}
              </span>
            </div>
          </div>

          {consoleOpen && (
            <div
              id="ms-ide-preview-console"
              role="region"
              aria-label="预览控制台与静态语法提示列表"
              style={{
                maxHeight: 168,
                overflowY: 'auto',
                padding: '8px 12px',
                borderTop: '1px solid var(--border-hairline)',
                background: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: '0.78rem',
              }}
            >
              {previewConsoleItems.length === 0 ? (
                <div className="ms-hint" style={{ padding: '4px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={14} style={{ color: 'var(--brand)', flexShrink: 0 }} aria-hidden="true" />
                  <span>当前预览运行正常，源码静态检查 0 警告。</span>
                </div>
              ) : (
                previewConsoleItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      padding: '6px 8px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface)',
                      border: `1px solid ${
                        item.level === 'error'
                          ? 'color-mix(in srgb, var(--danger) 32%, transparent)'
                          : 'color-mix(in srgb, var(--warning) 34%, transparent)'
                      }`,
                    }}
                  >
                    <Badge tone={item.level === 'error' ? 'danger' : 'warning'}>
                      {item.kind === 'runtime' ? '运行' : item.level === 'error' ? '语法' : '提示'}
                    </Badge>
                    <div style={{ minWidth: 0, flex: 1, lineHeight: 1.45 }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                        {item.source}
                        {item.line ? `:${item.line}` : ''}
                        {item.time ? ` · ${item.time}` : ''}
                      </div>
                      <div style={{ color: 'var(--ink-primary)', wordBreak: 'break-word' }}>{item.message}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* Cross-File Global Search Modal (Ctrl+Shift+F) */}
      <Modal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        title="跨文件全局搜索"
        description={`在项目全部 ${files.length} 个源码文件中检索关键词，点击结果直接跳转定位（快捷键 Ctrl+Shift+F）`}
        wide
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
              <Search
                size={14}
                aria-hidden="true"
                style={{ position: 'absolute', insetInlineStart: 10, insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
              />
              <input
                className="ms-input"
                autoFocus
                style={{ paddingInlineStart: 32 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="输入函数名、样式类、变量或文案关键词…"
                aria-label="跨文件搜索关键词"
              />
            </div>
            <button
              type="button"
              className={`ms-chip ${searchCaseSensitive ? 'is-active' : ''}`}
              aria-pressed={searchCaseSensitive}
              onClick={() => setSearchCaseSensitive((v) => !v)}
              title="区分大小写"
            >
              Aa 区分大小写
            </button>
            <Badge tone={crossFileResults.length > 0 ? 'brand' : 'neutral'}>
              {searchLoading ? '索引文件中…' : `${crossFileResults.length} 处匹配`}
            </Badge>
          </div>

          <div
            style={{
              maxHeight: 360,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {!searchQuery.trim() ? (
              <div className="ms-hint" style={{ padding: '18px 8px', textAlign: 'center' }}>
                输入任意关键词，即时检索所有已加载及项目云端源码文件。
              </div>
            ) : searchLoading && crossFileResults.length === 0 ? (
              <div className="ms-hint" style={{ padding: '18px 8px', textAlign: 'center' }}>
                正在读取项目源码文件…
              </div>
            ) : crossFileResults.length === 0 ? (
              <div className="ms-hint" style={{ padding: '18px 8px', textAlign: 'center' }}>
                未找到包含「{searchQuery.trim()}」的代码行。
              </div>
            ) : (
              crossFileResults.map((hit, idx) => (
                <button
                  key={`${hit.path}:${hit.line}:${idx}`}
                  type="button"
                  onClick={() => handleJumpSearchResult(hit.path, hit.line)}
                  className="ms-card ms-card-interactive"
                  style={{
                    padding: '8px 12px',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--brand)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <FileCode2 size={13} aria-hidden="true" />
                      {hit.path}
                    </span>
                    <Badge>第 {hit.line} 行</Badge>
                  </div>
                  <code
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.76rem',
                      color: 'var(--ink-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      display: 'block',
                    }}
                  >
                    {hit.snippet}
                  </code>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Public Preview Share Modal */}
      <ProjectShareDialog project={shareOpen ? project : null} onClose={() => setShareOpen(false)} />

      {/* New File Modal */}
      <Modal open={newFileOpen} onOpenChange={setNewFileOpen} title="新建源码文件">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = newFileName.trim().replace(/^\/+/, '');
            if (!clean) return;
            const starter = clean.endsWith('.html')
              ? STARTER_HTML
              : clean.endsWith('.css')
                ? ':root {\n  --accent: #0c6b53;\n}\n'
                : clean.endsWith('.json')
                  ? '{\n  "name": "moshu-app",\n  "version": "1.0.0"\n}\n'
                  : clean.endsWith('.js')
                    ? '// 果冻AI 脚本入口\nconsole.log("Ready");\n'
                    : '';
            await api.writeSourceFile(project.id, clean, starter);
            setNewFileName('');
            setNewFileOpen(false);
            await loadFiles();
            setActiveFile(clean);
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="nf-path">相对路径</label>
            <input id="nf-path" className="ms-input" required value={newFileName} onChange={(e) => setNewFileName(e.target.value)} placeholder="例如 app.js 或 styles/main.css" />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['styles/theme.css', 'components.js', 'data.json', 'README.md'].map((preset) => (
              <button key={preset} type="button" className="ms-chip" onClick={() => setNewFileName(preset)}>
                + {preset}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setNewFileOpen(false)}>取消</Button>
            <Button type="submit" variant="primary">创建文件</Button>
          </div>
        </form>
      </Modal>

      {auditOpen && (
        <Suspense fallback={null}>
          <CodeAuditModal
            open={auditOpen}
            onOpenChange={setAuditOpen}
            projectId={project.id}
            files={files}
          />
        </Suspense>
      )}

      {cssInspectorOpen && (
        <Suspense fallback={null}>
          <CssThemeInspectorModal
            open={cssInspectorOpen}
            onOpenChange={setCssInspectorOpen}
            projectId={project.id}
            files={files}
            onApplied={async () => {
              await loadFiles();
              if (activeFile) {
                const fresh = await api.readSourceFile(project.id, activeFile).catch(() => null);
                if (fresh) {
                  const freshText = fresh.content || '';
                  dirtyBuffersRef.current.delete(activeFile);
                  savedContentsRef.current.set(activeFile, freshText);
                  setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
                  setContent(freshText);
                  setSavedContent(freshText);
                  setDirty(false);
                  const view = cmViewRef.current;
                  if (view) {
                    suppressDirtyRef.current = true;
                    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: freshText } });
                    suppressDirtyRef.current = false;
                  }
                }
              }
            }}
          />
        </Suspense>
      )}

      {/* Component Snippets Modal */}
      <Modal
        open={snippetsOpen}
        onOpenChange={setSnippetsOpen}
        title="东方瓷釉快捷代码片段"
        description="点击一键插入当前光标位置，加速交互原型搭建"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {COMPONENT_SNIPPETS.map((sn) => (
            <div key={sn.name} className="ms-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.9rem' }}>{sn.name}</strong>
                  <Badge tone="brand">{sn.tag}</Badge>
                </div>
                <div className="ms-hint" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', marginTop: 4 }}>
                  {sn.code.trim().split('\n')[0].slice(0, 56)}…
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={() => insertSnippet(sn.code)}>
                插入
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {/* Live Diff Modal */}
      <Modal
        open={diffOpen}
        onOpenChange={setDiffOpen}
        title={`实时差异对比 · ${activeFile || '未选择'}`}
        description={`与上次云端保存版本对比（+${diffStats.added} 行新增，-${diffStats.removed} 行移除）`}
        wide
        footer={
          <>
            {dirty && (
              <Button
                variant="secondary"
                onClick={() => {
                  const view = cmViewRef.current;
                  if (view) {
                    suppressDirtyRef.current = true;
                    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: savedContent } });
                    suppressDirtyRef.current = false;
                  }
                  if (activeFile) {
                    dirtyBuffersRef.current.delete(activeFile);
                    setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
                  }
                  setContent(savedContent);
                  setDirty(false);
                  setDiffOpen(false);
                  notify({ tone: 'info', title: '已还原未保存修改' });
                }}
              >
                <RotateCcw size={14} /> 还原修改
              </Button>
            )}
            <Button variant="primary" onClick={() => setDiffOpen(false)}>关闭</Button>
          </>
        }
      >
        {diffStats.added === 0 && diffStats.removed === 0 ? (
          <div className="ms-card" style={{ padding: 20, textAlign: 'center', color: 'var(--ink-secondary)' }}>
            当前文件内容与云端已保存版本完全一致，暂无差异。
          </div>
        ) : (
          <div className="ms-diff-table" tabIndex={0} aria-label="代码逐行差异对比列表">
            {diffRows.map((row, idx) => (
              <div key={idx} className={`ms-diff-line ${row.kind === 'add' ? 'is-add' : row.kind === 'del' ? 'is-del' : ''}`}>
                <span style={{ color: 'var(--ink-muted)', userSelect: 'none' }}>{row.line}</span>
                <span style={{ fontWeight: 800, color: row.kind === 'add' ? '#15803d' : row.kind === 'del' ? '#b91c1c' : 'var(--ink-muted)' }}>
                  {row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}
                </span>
                <span>{row.text}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Version History Modal */}
      <Modal open={versionsOpen} onOpenChange={setVersionsOpen} title="项目代码版本时间轴" description="一键回滚至任意历史快照版本">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {versions.length === 0 ? (
            <div className="ms-hint">暂无已归档的版本快照</div>
          ) : (
            versions.map((v) => (
              <div key={v.id} className="ms-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <strong>版本 v{v.number}</strong>
                  <div className="ms-hint">{v.summary || v.entry || '快照'} · {formatRelativeTime(v.createdAt)}</div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await api.restoreVersion(project.id, v.id);
                    notify({ tone: 'success', title: `已恢复到版本 v${v.number}` });
                    setVersionsOpen(false);
                    await loadFiles();
                  }}
                >
                  恢复此版本
                </Button>
              </div>
            ))
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDeletePath)}
        onOpenChange={(v) => { if (!v) setPendingDeletePath(null); }}
        title="确认删除源码文件"
        description={`确定删除文件「${pendingDeletePath || ''}」吗？`}
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!pendingDeletePath) return;
          const target = pendingDeletePath;
          await api.deleteSourceFile(project.id, target);
          dirtyBuffersRef.current.delete(target);
          savedContentsRef.current.delete(target);
          setDirtyFiles(new Set(dirtyBuffersRef.current.keys()));
          if (activeFile === target) setActiveFile('');
          setOpenTabs((prev) => prev.filter((x) => x !== target));
          setPendingDeletePath(null);
          await loadFiles();
        }}
      />
    </div>
    </div>
  );
}
