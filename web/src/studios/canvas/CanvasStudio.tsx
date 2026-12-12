import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Code2,
  Download,
  FolderOpen,
  Frame,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Maximize2,
  Palette,
  Plus,
  Redo2,
  Save,
  SquareDashedMousePointer,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api, ApiError } from '../../core/api';
import { copyText } from '../../core/clipboard';
import { useRouter } from '../../core/router';
import { playChime } from '../../core/sound';
import { useToast } from '../../core/store';
import type { Asset, CanvasEdge, CanvasNode, CanvasNodeType, ProjectDetail } from '../../core/types';
import { Badge, Button } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { orbPlay } from '../../orb/orbBridge';
import { setStudioHandoff, studioPath } from '../studioHandoff';
import './canvas.css';

const NODE_TYPE_LABELS: Record<CanvasNodeType, string> = {
  frame: '分区',
  note: '便签',
  palette: '色板',
  image: '贴图',
  checklist: '清单',
};

const TONE_STYLES: Record<CanvasNode['tone'], { bg: string; border: string; ink: string; label: string }> = {
  porcelain: {
    bg: 'var(--canvas-tone-porcelain-bg, #ffffff)',
    border: 'var(--canvas-tone-porcelain-border, rgba(16,25,22,0.14))',
    ink: 'var(--canvas-tone-porcelain-ink, #101916)',
    label: '宣纸白',
  },
  celadon: {
    bg: 'var(--canvas-tone-celadon-bg, #e3f2ed)',
    border: 'var(--canvas-tone-celadon-border, rgba(12,107,83,0.34))',
    ink: 'var(--canvas-tone-celadon-ink, #0b382b)',
    label: '天青釉',
  },
  amber: {
    bg: 'var(--canvas-tone-amber-bg, #fef5df)',
    border: 'var(--canvas-tone-amber-border, rgba(154,74,9,0.3))',
    ink: 'var(--canvas-tone-amber-ink, #4d2606)',
    label: '琥珀金',
  },
  rose: {
    bg: 'var(--canvas-tone-rose-bg, #fdecf0)',
    border: 'var(--canvas-tone-rose-border, rgba(190,18,60,0.28))',
    ink: 'var(--canvas-tone-rose-ink, #5c0b21)',
    label: '朱砂粉',
  },
  obsidian: {
    bg: 'var(--canvas-tone-obsidian-bg, #16201d)',
    border: 'var(--canvas-tone-obsidian-border, rgba(57,190,153,0.35))',
    ink: 'var(--canvas-tone-obsidian-ink, #eef4f2)',
    label: '黑曜墨',
  },
};

function makeStarterMoodboard(project: ProjectDetail): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const firstImg = project.assets.find((a) => a.mime.startsWith('image/'));
  const nodes: CanvasNode[] = [
    {
      id: 'n-frame-1',
      type: 'frame',
      x: 36,
      y: 36,
      w: 668,
      h: 416,
      title: '01 · 品牌美学方向与主视觉基调',
      text: '东方瓷釉克制留白 × 现代数字交互秩序',
      tone: 'celadon',
    },
    {
      id: 'n-note-1',
      type: 'note',
      x: 68,
      y: 108,
      w: 236,
      h: 156,
      title: '核心情绪关键词',
      text: '• 宋代天青哑光釉面\n• 晨光窗影与微暖宣纸\n• 高对比无障碍可读性\n• 流畅微动效秩序',
      tone: 'porcelain',
    },
    {
      id: 'n-palette-1',
      type: 'palette',
      x: 68,
      y: 286,
      w: 236,
      h: 136,
      title: '东方雅瓷主色板',
      text: '主色 / 辅色 / 点缀金 / 朱砂印',
      tone: 'porcelain',
      colors: ['#0C6B53', '#39BE99', '#F5F7F5', '#D6B267', '#B42318'],
    },
    ...(firstImg
      ? [
          {
            id: 'n-img-1',
            type: 'image' as const,
            x: 418,
            y: 108,
            w: 256,
            h: 224,
            title: firstImg.name,
            text: '项目核心视觉参考',
            tone: 'porcelain' as const,
            assetId: firstImg.id,
            imageUrl: firstImg.url,
          },
        ]
      : [
          {
            id: 'n-note-2',
            type: 'note' as const,
            x: 418,
            y: 108,
            w: 256,
            h: 180,
            title: '构图与镜头语言',
            text: '85mm 浅景深静物构图，上方留白 35% 承载衬线大标题与传统方印。',
            tone: 'amber' as const,
          },
        ]),
    {
      id: 'n-check-1',
      type: 'checklist',
      x: 804,
      y: 104,
      w: 264,
      h: 248,
      title: '02 · 交付验收里程碑',
      text: '',
      tone: 'porcelain',
      items: [
        { id: 'c1', text: '确定视觉主色调与字号层级', done: true },
        { id: 'c2', text: '完成网页 IDE 响应式沙箱预览', done: true },
        { id: 'c3', text: '输出暗房调色海报与主色卡', done: false },
        { id: 'c4', text: '生成公开只读分享链接交付评审', done: false },
      ],
    },
  ];
  const edges: CanvasEdge[] = [
    { id: 'e-1', from: 'n-note-1', to: firstImg ? 'n-img-1' : 'n-note-2', label: '视觉映射' },
    { id: 'e-2', from: firstImg ? 'n-img-1' : 'n-note-2', to: 'n-check-1', label: '推进交付' },
  ];
  return { nodes, edges };
}

function makeArchitectureBoard(): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  return {
    nodes: [
      { id: 'a1', type: 'note', x: 60, y: 120, w: 220, h: 140, title: '用户灵感输入', text: '首页指挥台 / 模板市场一键复刻 / 灵感增幅器', tone: 'celadon' },
      { id: 'a2', type: 'note', x: 350, y: 60, w: 230, h: 132, title: '视觉与暗房引擎', text: '智能遮罩重绘 · 胶片调色 · 海报排版 · 色卡提取', tone: 'porcelain' },
      { id: 'a3', type: 'note', x: 350, y: 220, w: 230, h: 132, title: '网页编程与沙箱', text: '在线代码编辑 · 实时对比 · 多端安全预览', tone: 'amber' },
      { id: 'a4', type: 'checklist', x: 660, y: 110, w: 250, h: 210, title: '多端发布交付', text: '', tone: 'obsidian', items: [
        { id: 'm1', text: 'PC 1440px & 移动端 390px 自适应', done: true },
        { id: 'm2', text: '公开只读分享页 + 口令保护', done: true },
        { id: 'm3', text: 'ZIP 源码包与高清海报导出', done: false },
      ] },
    ],
    edges: [
      { id: 'ae1', from: 'a1', to: 'a2', label: '视觉创作' },
      { id: 'ae2', from: 'a1', to: 'a3', label: '工程构建' },
      { id: 'ae3', from: 'a2', to: 'a4', label: '资产归档' },
      { id: 'ae4', from: 'a3', to: 'a4', label: '上线发布' },
    ],
  };
}

export function CanvasStudio({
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
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [viewport, setViewport] = useState({ x: 10, y: 8, zoom: 0.92 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectOne = (id: string) => setSelectedIds(id ? [id] : []);
  const [selectMode, setSelectMode] = useState(false);
  const [marquee, setMarquee] = useState<{ left: number; top: number; width: number; height: number }>();
  const [ratio, setRatio] = useState('auto');
  const [exportArea, setExportArea] = useState<'all' | 'selected'>('all');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const selected = useMemo(() => nodes.filter((node) => selectedIds.includes(node.id)), [nodes, selectedIds]);
  const selectedNode = selected.length === 1 ? selected[0] : null;
  const exportSelection = exportArea === 'selected' && selected.length > 0;
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const [exportingPng, setExportingPng] = useState(false);
  const [assetDrawerOpen, setAssetDrawerOpen] = useState(false);
  const [historyPast, setHistoryPast] = useState<Array<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>>([]);
  const [historyFuture, setHistoryFuture] = useState<Array<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const loadedOnceRef = useRef(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const revisionRef = useRef(revision);
  revisionRef.current = revision;
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const inFlight = useRef<Promise<{ revision: number }> | null>(null);
  const conflictRef = useRef(false);
  const draftKey = `gdai:canvas-draft:${project.id}`;
  const lastEditSnapRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });
  const projectImages = useMemo(
    () => project.assets.filter((a) => a.mime.startsWith('image/')),
    [project.assets],
  );

  const fitToView = useCallback((targetNodes: CanvasNode[] = nodes) => {
    const stage = stageRef.current;
    if (!targetNodes.length) {
      setViewport({ x: 16, y: 16, zoom: 1 });
      return;
    }
    const minX = Math.min(...targetNodes.map((n) => n.x));
    const minY = Math.min(...targetNodes.map((n) => n.y));
    const maxX = Math.max(...targetNodes.map((n) => n.x + n.w));
    const maxY = Math.max(...targetNodes.map((n) => n.y + n.h));
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(160, maxY - minY);
    const sw = stage?.clientWidth || 920;
    const sh = stage?.clientHeight || 580;
    const pad = Math.min(40, sw * .06, sh * .06);
    const zoom = Math.max(0.25, Math.min(1.05, Number(Math.min((sw - pad * 2) / bw, (sh - pad * 2) / bh).toFixed(2))));
    const x = Math.round((sw - bw * zoom) / 2 - minX * zoom);
    const y = Math.round((sh - bh * zoom) / 2 - minY * zoom);
    setViewport({ x, y, zoom });
  }, [nodes]);

  useEffect(() => {
    let alive = true;
    loadedOnceRef.current = false;
    setLoadState('loading');
    api.getProjectCanvas(project.id).then((res) => {
      if (!alive) return;
      loadedOnceRef.current = true;
      setLoadState('ready');
      setRevision(res.revision);
      setSaveError('');
      conflictRef.current = false;
      setConflict(false);
      setSelectedIds([]);
      // A page may have closed while a revisioned write was in progress.
      let draft: { nodes: CanvasNode[]; edges: CanvasEdge[]; viewport: typeof viewport; baseRevision: number } | null = null;
      try {
        draft = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
      } catch { /* Storage is optional. */ }
      if (draft && Number.isSafeInteger(draft.baseRevision) && Array.isArray(draft.nodes) && Array.isArray(draft.edges) && draft.viewport &&
          (JSON.stringify(draft.nodes) !== JSON.stringify(res.nodes) || JSON.stringify(draft.edges) !== JSON.stringify(res.edges))) {
        setNodes(draft.nodes);
        setEdges(draft.edges);
        setViewport(draft.viewport);
        setDirty(true);
        if (draft.baseRevision !== res.revision) {
          setRevision(draft.baseRevision);
          setConflict(true);
          conflictRef.current = true;
        }
      } else if (!res.nodes.length && !res.revision) {
        const starter = makeStarterMoodboard(project);
        setNodes(starter.nodes);
        setEdges(starter.edges);
        setDirty(true);
        window.requestAnimationFrame(() => fitToView(starter.nodes));
      } else {
        try { sessionStorage.removeItem(draftKey); } catch {}
        setNodes(res.nodes);
        setEdges(res.edges);
        setViewport(res.viewport);
        setDirty(false);
      }
    }).catch(() => { if (alive) setLoadState('failed'); });
    return () => { alive = false; };
  }, [project.id, draftKey, loadAttempt]);

  useEffect(() => {
    if (!active || !loadedOnceRef.current || dirtyRef.current || inFlight.current) return;
    let alive = true;
    api.getProjectCanvas(project.id).then((res) => {
      if (!alive || dirtyRef.current || res.revision <= revisionRef.current) return;
      setNodes(res.nodes);
      setEdges(res.edges);
      setSelectedIds((ids) => ids.filter((id) => res.nodes.some((node) => node.id === id)));
      setRevision(res.revision);
      setHistoryPast([]);
      setHistoryFuture([]);
    }).catch(() => {});
    return () => { alive = false; };
  }, [project.id, syncSeq, active]);

  const placeProjectImageOnBoard = (asset: Asset) => {
    const stage = stageRef.current;
    const sw = stage?.clientWidth || 720;
    const sh = stage?.clientHeight || 480;
    const worldX = Math.round((sw / 2 - viewport.x) / viewport.zoom - 136);
    const worldY = Math.round((sh / 2 - viewport.y) / viewport.zoom - 114);
    const nextNode: CanvasNode = {
      id: `n-img-${Date.now().toString(36)}`,
      type: 'image',
      x: worldX,
      y: worldY,
      w: 272,
      h: 228,
      title: asset.name,
      text: '从项目资产库贴入',
      tone: 'porcelain',
      assetId: asset.id,
      imageUrl: asset.url,
    };
    if (!commitChange([...nodes, nextNode])) return;
    selectOne(nextNode.id);
    setAssetDrawerOpen(false);
    notify({ tone: 'success', title: `已将「${asset.name}」贴入白板中央` });
  };

  const commitChange = useCallback(
    (nextNodes: CanvasNode[], nextEdges: CanvasEdge[] = edges) => {
      if (nextNodes.length > 300 || nextEdges.length > 500) {
        notify({ tone: 'warning', title: '每张白板最多可放置 300 张卡片、500 条连线' });
        return;
      }
      setHistoryPast((prev) => [...prev.slice(-29), { nodes, edges }]);
      setHistoryFuture([]);
      setNodes(nextNodes);
      setEdges(nextEdges);
      setDirty(true);
      return true;
    },
    [nodes, edges, notify],
  );

  const handleUndo = useCallback(() => {
    if (!historyPast.length) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryFuture((f) => [{ nodes, edges }, ...f.slice(0, 29)]);
    setHistoryPast((p) => p.slice(0, -1));
    setNodes(prev.nodes);
    setEdges(prev.edges);
    setDirty(true);
  }, [historyPast, nodes, edges]);

  const handleRedo = useCallback(() => {
    if (!historyFuture.length) return;
    const next = historyFuture[0];
    setHistoryPast((p) => [...p.slice(-29), { nodes, edges }]);
    setHistoryFuture((f) => f.slice(1));
    setNodes(next.nodes);
    setEdges(next.edges);
    setDirty(true);
  }, [historyFuture, nodes, edges]);

  const handleSave = useCallback(async (silent = false) => {
    if (!loadedOnceRef.current || inFlight.current || conflictRef.current || !dirtyRef.current) return;
    const payload = { nodes, edges, viewport, baseRevision: revisionRef.current };
    const request = api.saveProjectCanvas(project.id, payload);
    inFlight.current = request;
    setSaving(true);
    setSaveError('');
    try {
      const res = await request;
      revisionRef.current = res.revision;
      setRevision(res.revision);
      if (nodesRef.current === nodes && edgesRef.current === edges && viewportRef.current === viewport) {
        setDirty(false);
        dirtyRef.current = false;
        try { sessionStorage.removeItem(draftKey); } catch {}
      }
      if (!silent) {
        playChime('switch');
        orbPlay('affirm');
        notify({ tone: 'success', title: `白板已云端保存（v${res.revision} · ${nodes.length} 张卡片）` });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        conflictRef.current = true;
        setConflict(true);
      } else setSaveError((err as Error).message || '白板保存失败');
    } finally {
      inFlight.current = null;
      setSaving(false);
    }
  }, [project.id, nodes, edges, viewport, notify, draftKey]);

  useEffect(() => {
    if (!loadedOnceRef.current || !dirty || saving || saveError || conflict) return;
    const timer = window.setTimeout(() => void handleSave(true), 2200);
    return () => window.clearTimeout(timer);
  }, [dirty, saving, saveError, conflict, handleSave]);

  useEffect(() => {
    const flush = () => {
      if (!loadedOnceRef.current || !dirtyRef.current) return;
      const payload = { nodes: nodesRef.current, edges: edgesRef.current, viewport: viewportRef.current,
        baseRevision: revisionRef.current };
      const body = JSON.stringify(payload);
      try { sessionStorage.setItem(draftKey, body); } catch {}
      if (conflictRef.current || inFlight.current) return;
      void fetch(`/api/projects/${encodeURIComponent(project.id)}/canvas`, {
        method: 'PUT', credentials: 'same-origin', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' }, body,
      }).then((response) => {
        if (response.ok && sessionStorage.getItem(draftKey) === body) sessionStorage.removeItem(draftKey);
      }).catch(() => {});
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [project.id, draftKey]);

  const loadCloudVersion = async () => {
    setSaving(true);
    try {
      const latest = await api.getProjectCanvas(project.id);
      setHistoryPast((previous) => [...previous.slice(-29), { nodes: nodesRef.current, edges: edgesRef.current }]);
      setHistoryFuture([]);
      setNodes(latest.nodes);
      setEdges(latest.edges);
      setViewport(latest.viewport);
      setRevision(latest.revision);
      setSelectedIds([]);
      setDirty(false);
      setConflict(false);
      conflictRef.current = false;
      try { sessionStorage.removeItem(draftKey); } catch {}
      notify({ tone: 'info', title: '已载入云端版本，点击撤销可找回本地编辑' });
    } catch (err) {
      notify({ tone: 'error', title: '云端白板加载失败', description: (err as Error).message });
    } finally { setSaving(false); }
  };

  const removeSelection = useCallback(() => {
    if (!selected.length) return;
    commitChange(nodes.filter((node) => !selectedIds.includes(node.id)),
      edges.filter((edge) => !selectedIds.includes(edge.from) && !selectedIds.includes(edge.to)));
    setSelectedIds([]);
  }, [selected, nodes, edges, selectedIds, commitChange]);

  // Keyboard shortcuts (Ctrl+S, Ctrl+Z, Ctrl+Shift+Z, Delete) — only when Canvas tab is active
  useEffect(() => {
    if (!active || loadState !== 'ready' || assetDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        selectOne('');
        setSelectMode(false);
        setConnectMode(false);
        setConnectFromId('');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(nodes.map((node) => node.id));
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        fitToView();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected.length) {
        e.preventDefault();
        removeSelection();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, loadState, assetDrawerOpen, handleSave, handleUndo, handleRedo, fitToView, nodes, selected, removeSelection]);

  const addCard = (type: CanvasNodeType) => {
    const id = `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const col = nodes.length % 3;
    const baseX = Math.round(48 + col * 268);
    const baseY = Math.round(472 + Math.floor(nodes.length / 6) * 180);
    const firstImg = projectImages[0];
    const card: CanvasNode =
      type === 'image'
        ? {
            id,
            type: 'image',
            x: baseX,
            y: baseY,
            w: 260,
            h: 220,
            title: firstImg?.name || '图片参考卡',
            text: '点击右侧切换任意项目图片',
            tone: 'porcelain',
            assetId: firstImg?.id,
            imageUrl: firstImg?.url,
          }
        : type === 'palette'
          ? {
              id,
              type: 'palette',
              x: baseX,
              y: baseY,
              w: 248,
              h: 132,
              title: '配色灵感卡',
              text: '点击色块即可复制 HEX',
              tone: 'porcelain',
              colors: ['#0C6B53', '#1D4ED8', '#D6B267', '#BE123C', '#121917'],
            }
          : type === 'checklist'
            ? {
                id,
                type: 'checklist',
                x: baseX,
                y: baseY,
                w: 260,
                h: 200,
                title: '创作清单',
                text: '',
                tone: 'porcelain',
                items: [
                  { id: 't1', text: '细化创意构思', done: false },
                  { id: 't2', text: '产出视觉/代码原型', done: false },
                ],
              }
            : type === 'frame'
              ? {
                  id,
                  type: 'frame',
                  x: baseX - 20,
                  y: baseY - 20,
                  w: 440,
                  h: 300,
                  title: '新主题策展分区',
                  text: '拖拽卡片放入此分区归类',
                  tone: 'celadon',
                }
              : {
                  id,
                  type: 'note',
                  x: baseX,
                  y: baseY,
                  w: 240,
                  h: 156,
                  title: '新灵感便签',
                  text: '在此记录创意、脚本或交互构想…',
                  tone: 'amber',
                };
    if (!commitChange(type === 'frame' ? [card, ...nodes] : [...nodes, card])) return;
    selectOne(id);
    playChime('pop');
  };

  const updateNode = (id: string, patch: Partial<CanvasNode>) => {
    const now = Date.now();
    const last = lastEditSnapRef.current;
    if (last.id !== id || now - last.at > 800) {
      setHistoryPast((prev) => [...prev.slice(-29), { nodes, edges }]);
      setHistoryFuture([]);
    }
    lastEditSnapRef.current = { id, at: now };
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    setDirty(true);
  };

  const autoArrange = () => {
    const frames = nodes.filter((n) => n.type === 'frame');
    const regular = nodes.filter((n) => n.type !== 'frame');
    const laidOut = regular.map((n, idx) => ({
      ...n,
      x: 64 + (idx % 3) * 304,
      y: 64 + Math.floor(idx / 3) * 240,
    }));
    commitChange([...frames, ...laidOut]);
    setViewport({ x: 0, y: 0, zoom: 1 });
    notify({ tone: 'info', title: '已按三列网格自动整理白板卡片' });
  };

  const startDragCard = (e: React.PointerEvent, node: CanvasNode) => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.stopPropagation();
    if (!connectMode && (selectMode || e.shiftKey || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setSelectedIds((ids) => ids.includes(node.id) ? ids.filter((id) => id !== node.id) : [...ids, node.id]);
      return;
    }
    const editing = (e.target as HTMLElement).closest('input, textarea, button, select');
    if (!connectMode && (editing || !selectedIds.includes(node.id))) selectOne(node.id);
    if (editing && !connectMode) return;

    if (connectMode) {
      if (!connectFromId) {
        setConnectFromId(node.id);
        notify({ tone: 'info', title: `已选中起点「${node.title || '卡片'}」，请点击目标卡片完成连线` });
      } else if (connectFromId !== node.id) {
        const edgeId = `e-${connectFromId}-${node.id}`;
        if (!edges.some((ed) => ed.from === connectFromId && ed.to === node.id)) {
          commitChange(nodes, [...edges, { id: edgeId, from: connectFromId, to: node.id, label: '关联' }]);
          playChime('pop');
        }
        setConnectFromId('');
        setConnectMode(false);
      }
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const moving = new Map((selectedIds.includes(node.id) ? selected : [node]).map((item) => [item.id, item]));
    let moved = false;
    const snap = (value: number) => Math.round(value / 16) * 16;
    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < 3) return;
      const dx = snap(node.x + (event.clientX - startX) / viewport.zoom) - node.x;
      const dy = snap(node.y + (event.clientY - startY) / viewport.zoom) - node.y;
      if (!moved && !dx && !dy) return;
      moved = true;
      setNodes((current) => current.map((item) => {
        const original = moving.get(item.id);
        return original ? { ...item, x: original.x + dx, y: original.y + dy } : item;
      }));
      setDirty(true);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      if (moved) {
        setHistoryPast((prev) => [...prev.slice(-29), { nodes, edges }]);
        setHistoryFuture([]);
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startPanStage = (e: React.PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || !(e.target as HTMLElement).dataset.canvasBg) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const selecting = selectMode || e.shiftKey;
    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    if (!e.shiftKey) selectOne('');
    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (!selecting) {
        setViewport({ ...viewport, x: viewport.x + x - startX, y: viewport.y + y - startY });
        return;
      }
      const left = Math.min(startX, x);
      const top = Math.min(startY, y);
      const width = Math.abs(x - startX);
      const height = Math.abs(y - startY);
      setMarquee({ left, top, width, height });
      const hits = nodes.filter((node) => {
        const nx = node.x * viewport.zoom + viewport.x;
        const ny = node.y * viewport.zoom + viewport.y;
        return nx <= left + width && nx + node.w * viewport.zoom >= left &&
          ny <= top + height && ny + node.h * viewport.zoom >= top;
      }).map((node) => node.id);
      setSelectedIds(e.shiftKey ? [...new Set([...selectedIds, ...hits])] : hits);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      setMarquee(undefined);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Fit the complete board or selection inside the chosen output ratio.
  const exportMoodboardPng = async () => {
    if (exportingPng) return;
    const cards = exportSelection ? selected : nodes;
    if (cards.length === 0) {
      notify({ tone: 'warning', title: '当前白板为空，请先添加卡片后再导出 PNG' });
      return;
    }
    setExportingPng(true);
    try {
      const left = Math.min(...cards.map((node) => node.x));
      const top = Math.min(...cards.map((node) => node.y));
      const width = Math.max(...cards.map((node) => node.x + node.w)) - left;
      const height = Math.max(...cards.map((node) => node.y + node.h)) - top;
      const [rx, ry] = ratio === 'auto' ? [width + 96, height + 96] : ratio.split(':').map(Number);
      const units = Math.max((width + 96) / rx, (height + 96) / ry);
      const W = rx * units;
      const H = ry * units;
      const minX = left - (W - width) / 2;
      const minY = top - (H - height) / 2;
      const scale = Math.min(2, 4096 / Math.max(W, H));
      const canvas = document.createElement('canvas');
      const outputUnits = Math.max(1, Math.floor(units * scale));
      canvas.width = ratio === 'auto' ? Math.max(1, Math.round(W * scale)) : rx * outputUnits;
      canvas.height = ratio === 'auto' ? Math.max(1, Math.round(H * scale)) : ry * outputUnits;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('暂时无法创建画布');
      ctx.scale(canvas.width / W, canvas.height / H);

      // Preload all image cards cleanly
      const loadedImages = new Map<string, HTMLImageElement>();
      await Promise.all(
        cards
          .filter((n) => n.type === 'image' && n.imageUrl)
          .map(
            (n) =>
              new Promise<void>((resolve) => {
                const img = new window.Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                  loadedImages.set(n.id, img);
                  resolve();
                };
                img.onerror = () => resolve();
                img.src = n.imageUrl!;
              }),
          ),
      );

      // Background + dot grid
      ctx.fillStyle = '#f5f7f5';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(16,25,22,0.12)';
      const spacing = Math.max(24, Math.max(W, H) / 200);
      for (let gx = 20; gx < W; gx += spacing) {
        for (let gy = 20; gy < H; gy += spacing) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      const orderedNodes = [
        ...cards.filter((n) => n.type === 'frame'),
        ...cards.filter((n) => n.type !== 'frame'),
      ];

      // Draw cards (frames behind regular cards)
      for (const n of orderedNodes) {
        const x = n.x - minX;
        const y = n.y - minY;
        const t = TONE_STYLES[n.tone] || TONE_STYLES.porcelain;
        ctx.save();
        ctx.fillStyle = n.type === 'frame' ? 'rgba(227,242,237,0.45)' : t.bg;
        ctx.strokeStyle = t.border;
        ctx.lineWidth = n.type === 'frame' ? 1.8 : 1.6;
        if (n.type === 'frame') ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.roundRect(x, y, n.w, n.h, 14);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.clip();

        // Title
        ctx.fillStyle = t.ink;
        ctx.font = '700 15px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.fillText(n.title || '灵感卡', x + 16, y + 30, n.w - 32);

        if (n.type === 'frame' && n.text) {
          ctx.globalAlpha = 0.78;
          ctx.font = '400 12.5px "PingFang SC", system-ui, sans-serif';
          ctx.fillText(n.text, x + 16, y + 52, n.w - 32);
        } else if (n.type === 'palette' && n.colors?.length) {
          const gap = 8;
          const sw = Math.max(28, Math.floor((n.w - 32 - gap * (n.colors.length - 1)) / n.colors.length));
          n.colors.forEach((hex, idx) => {
            const sx = x + 16 + idx * (sw + gap);
            ctx.fillStyle = hex;
            ctx.beginPath();
            ctx.roundRect(sx, y + 48, sw, 52, 6);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.fillRect(sx + 2, y + 84, sw - 4, 14);
            ctx.fillStyle = '#101916';
            ctx.font = '600 9px monospace';
            const canvasHex = `#${hex.replace('#', '').slice(0, 6).toUpperCase()}`;
            ctx.fillText(canvasHex, sx + 4, y + 94, sw - 6);
          });
        } else if (n.type === 'image') {
          const img = loadedImages.get(n.id);
          const boxX = x + 14;
          const boxY = y + 44;
          const boxW = n.w - 28;
          const boxH = n.h - 58;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, 10);
          ctx.clip();
          if (img && img.naturalWidth > 0) {
            const scale = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            ctx.drawImage(img, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
          } else {
            ctx.fillStyle = 'rgba(16,25,22,0.08)';
            ctx.fillRect(boxX, boxY, boxW, boxH);
          }
          ctx.restore();
        } else if (n.type === 'checklist' && n.items?.length) {
          ctx.font = '400 13px "PingFang SC", system-ui, sans-serif';
          n.items.slice(0, 8).forEach((it, idx) => {
            const iy = y + 54 + idx * 24;
            ctx.strokeStyle = it.done ? '#0c6b53' : t.border;
            ctx.fillStyle = it.done ? '#0c6b53' : 'transparent';
            ctx.beginPath();
            ctx.roundRect(x + 16, iy - 11, 14, 14, 3);
            if (it.done) ctx.fill();
            ctx.stroke();
            if (it.done) {
              ctx.fillStyle = '#ffffff';
              ctx.font = '700 10px sans-serif';
              ctx.fillText('✓', x + 19, iy);
            }
            ctx.fillStyle = t.ink;
            ctx.globalAlpha = it.done ? 0.62 : 1;
            ctx.font = '400 13px "PingFang SC", system-ui, sans-serif';
            ctx.fillText(it.text.slice(0, 28), x + 38, iy, n.w - 54);
            ctx.globalAlpha = 1;
          });
        } else if (n.text) {
          ctx.font = '400 13px "PingFang SC", system-ui, sans-serif';
          n.text.split('\n').slice(0, 7).forEach((line, idx) => {
            ctx.fillText(line.slice(0, 36), x + 16, y + 58 + idx * 20, n.w - 32);
          });
        }
        ctx.restore();
      }

      // Draw edges + arrowheads + label pills above cards for total clarity
      for (const ed of edges) {
        const a = cards.find((n) => n.id === ed.from);
        const b = cards.find((n) => n.id === ed.to);
        if (!a || !b) continue;
        const x1 = a.x - minX + a.w;
        const y1 = a.y - minY + a.h / 2;
        const x2 = b.x - minX;
        const y2 = b.y - minY + b.h / 2;
        const cx = (x1 + x2) / 2;
        ctx.save();
        ctx.strokeStyle = '#0c6b53';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(cx, y1, cx, y2, x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Arrowhead
        ctx.fillStyle = '#0c6b53';
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 8, y2 - 4.5);
        ctx.lineTo(x2 - 8, y2 + 4.5);
        ctx.closePath();
        ctx.fill();
        if (ed.label) {
          const lx = cx;
          const ly = (y1 + y2) / 2;
          ctx.font = '700 11px "PingFang SC", system-ui, sans-serif';
          const tw = ctx.measureText(ed.label).width + 14;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = 'rgba(12,107,83,0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(lx - tw / 2, ly - 10, tw, 20, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0c6b53';
          ctx.textAlign = 'center';
          ctx.fillText(ed.label, lx, ly + 4);
        }
        ctx.restore();
      }

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('导出白板 PNG 失败'))), 'image/png'),
      );
      const dlUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = dlUrl;
      link.download = exportSelection ? 'gdai-selection.png' : 'gdai-moodboard.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
      const missing = cards.filter((node) => node.type === 'image' && node.imageUrl && !loadedImages.has(node.id));
      try {
        await api.uploadBlob(project.id, blob, `${exportSelection ? '白板选区' : '灵感白板'}-${Date.now()}.png`);
        await onRefresh();
      } catch (err) {
        notify({ tone: 'warning', title: 'PNG 已下载，项目归档失败', description: (err as Error).message });
        return;
      }
      playChime('success');
      orbPlay('bounce');
      notify({
        tone: missing.length ? 'warning' : 'success',
        title: `高清白板情绪板已下载（${canvas.width}×${canvas.height} · ${cards.length} 张卡片）`,
        description: missing.length ? `${missing.length} 张图片加载失败，导出时保留了空位` : '已同步至项目资产库',
      });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setExportingPng(false);
    }
  };


  const handleBrainstormCards = () => {
    const baseMaxX = nodes.length ? Math.max(...nodes.map((n) => n.x + n.w)) + 44 : 40;
    const baseY = nodes.length ? Math.min(...nodes.map((n) => n.y)) : 40;
    const topic = project.title || '新创意主题';
    const stamp = Date.now();
    const fresh: CanvasNode[] = [
      {
        id: `n-idea-${stamp}-1`,
        type: 'note',
        x: baseMaxX,
        y: baseY,
        w: 268,
        h: 176,
        title: `✨ 创意切入点 · ${topic.slice(0, 10)}`,
        text: `1. 一句话打动人心的主标题\n2. 突出真实使用场景与质感细节\n3. 用反差光影或极简留白制造第一眼记忆点`,
        tone: 'celadon',
      },
      {
        id: `n-idea-${stamp}-2`,
        type: 'palette',
        x: baseMaxX,
        y: baseY + 196,
        w: 268,
        h: 132,
        title: '小果冻推荐氛围配色',
        text: '',
        colors: ['#0C6B53', '#4CD4AE', '#F4EFE6', '#C88A3B'],
        tone: 'amber',
      },
      {
        id: `n-idea-${stamp}-3`,
        type: 'note',
        x: baseMaxX + 292,
        y: baseY,
        w: 256,
        h: 176,
        title: '视觉与互动落地方案',
        text: `• 图像暗房：生成柔雾微光主视觉海报\n• 编程 IDE：做成带互动切换的单页展示\n• 配音台：配一段 45 秒温暖旁白`,
        tone: 'porcelain',
      },
    ];
    const nextNodes = [...nodes, ...fresh];
    const nextEdges = [
      ...edges,
      { id: `e-idea-${stamp}`, from: fresh[0].id, to: fresh[2].id, label: '视觉落地' },
    ];
    if (!commitChange(nextNodes, nextEdges)) return;
    selectOne(fresh[0].id);
    window.requestAnimationFrame(() => fitToView(nextNodes));
    orbPlay('sparkle');
    playChime('pop');
    notify({ tone: 'success', title: '小果冻已为你添上 3 张灵感与配色卡片！' });
  };

  const sendCanvasToStudio = (target: 'image' | 'code', focusNode?: CanvasNode | null) => {
    const sourceNodes = selected.length ? selected : nodes;
    const paletteHexes = sourceNodes
      .filter((n) => n.type === 'palette' && n.colors?.length)
      .flatMap((n) => n.colors || [])
      .slice(0, 6);
    const sourceText = focusNode
      ? [
          focusNode.title,
          focusNode.text,
          focusNode.colors?.length ? `参考配色：${focusNode.colors.join('、')}` : '',
          focusNode.items?.length ? focusNode.items.map((it) => it.text).join('；') : '',
        ]
          .filter(Boolean)
          .join('，')
      : sourceNodes
          .filter((n) => n.type === 'note' || n.type === 'frame')
          .slice(0, 4)
          .map((n) => `${n.title}：${n.text}`)
          .join('\n');
    const colorHint = paletteHexes.length ? `\n品牌参考配色：${paletteHexes.join('、')}` : '';
    const prompt =
      target === 'image'
        ? `高级商业视觉海报，主题「${project.title}」。${sourceText || '东方瓷釉与磨砂果冻质感，留白考究，自然光影'}${colorHint}`
        : `请根据以下灵感白板内容，为「${project.title}」生成一个高级感、支持明暗主题与顺滑交互的单页展示网站：\n${sourceText || project.title}${colorHint}`;
    const assetIds = sourceNodes.flatMap((node) => node.assetId ? [node.assetId] : []).slice(0, 16);
    setStudioHandoff({ projectId: project.id, source: 'canvas', target, prompt: prompt.slice(0, 2000), assetIds });
    orbPlay('magic');
    notify({
      tone: 'success',
      title: target === 'image' ? '已带入白板灵感前往图像暗房' : '已带入白板灵感前往编程 IDE',
    });
    navigate(studioPath(project.id, target));
  };

  if (loadState !== 'ready') return (
    <div className="gd-canvas-message" role="status">
      {loadState === 'loading' ? '正在加载白板…' : <>白板加载失败
        <Button size="sm" variant="secondary" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>重新加载</Button>
      </>}
    </div>
  );

  return (
    <div className="gd-canvas" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {(conflict || saveError) && <div className="gd-canvas-message" role="alert">
        {conflict ? <>
          云端白板有更新。载入后可撤销以找回本地编辑。
          <Button size="sm" variant="secondary" disabled={saving} onClick={loadCloudVersion}>载入云端版本</Button>
        </> : <>
          {saveError}
          <Button size="sm" variant="secondary" disabled={saving} onClick={() => handleSave()}>重试保存</Button>
        </>}
      </div>}
      <div className="ms-wf-toolbar ms-canvas-toolbar" tabIndex={0} role="toolbar" aria-label="灵感白板工具栏">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Button size="sm" variant={selectMode ? 'primary' : 'secondary'} aria-pressed={selectMode}
            title="点选多张卡片，或在空白处拖动框选。也可按住 Shift 操作。"
            onClick={() => { setSelectMode((value) => !value); setConnectMode(false); setConnectFromId(''); }}>
            <SquareDashedMousePointer size={14} />{selectMode ? '结束框选' : '框选'}
          </Button>
          <Button size="sm" variant="primary" onClick={handleBrainstormCards}>
            <Sparkles size={14} /> 小果冻出点子
          </Button>
          <Button size="sm" variant="secondary" onClick={() => addCard('note')}>
            <StickyNote size={14} /> 便签
          </Button>
          <Button size="sm" variant="secondary" onClick={() => addCard('image')}>
            <ImageIcon size={14} /> 贴图
          </Button>
          {projectImages.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setAssetDrawerOpen(true)}>
              <FolderOpen size={14} /> 从项目选图 ({projectImages.length})
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => addCard('palette')}>
            <Palette size={14} /> 色板
          </Button>
          <Button size="sm" variant="secondary" onClick={() => addCard('checklist')}>
            <CheckSquare size={14} /> 清单
          </Button>
          <Button size="sm" variant="secondary" onClick={() => addCard('frame')}>
            <Frame size={14} /> 分区
          </Button>
          <Button size="sm" variant="secondary" onClick={() => sendCanvasToStudio('image', selectedNode)}>
            <ImageIcon size={14} /> 送去生图
          </Button>
          <Button size="sm" variant="secondary" onClick={() => sendCanvasToStudio('code', selectedNode)}>
            <Code2 size={14} /> 做成网页
          </Button>
          <Button
            size="sm"
            variant={connectMode ? 'primary' : 'secondary'}
            onClick={() => {
              setSelectMode(false);
              setConnectMode((v) => !v);
              setConnectFromId('');
            }}
          >
            <Link2 size={14} /> {connectMode ? '取消连线' : '连线'}
          </Button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Button size="icon" variant="ghost" aria-label="撤销" title="撤销 (Ctrl+Z)" disabled={!historyPast.length} onClick={handleUndo}>
            <Undo2 size={14} />
          </Button>
          <Button size="icon" variant="ghost" aria-label="重做" title="重做 (Ctrl+Shift+Z)" disabled={!historyFuture.length} onClick={handleRedo}>
            <Redo2 size={14} />
          </Button>
          <Button size="sm" variant="secondary" onClick={autoArrange}>
            <LayoutGrid size={14} /> 整理
          </Button>
          <select
            className="ms-select"
            style={{ width: 'auto', minWidth: 140, minBlockSize: 32, fontSize: '0.8rem' }}
            aria-label="载入示范白板模板"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value === 'moodboard') {
                const s = makeStarterMoodboard(project);
                commitChange(s.nodes, s.edges);
                window.requestAnimationFrame(() => fitToView(s.nodes));
                notify({ tone: 'info', title: '已载入「品牌视觉情绪板」模板' });
              } else if (e.target.value === 'arch') {
                const s = makeArchitectureBoard();
                commitChange(s.nodes, s.edges);
                window.requestAnimationFrame(() => fitToView(s.nodes));
                notify({ tone: 'info', title: '已载入「产品架构路线图」模板' });
              }
              e.target.value = '';
            }}
          >
            <option value="">白板模板…</option>
            <option value="moodboard">品牌视觉情绪板</option>
            <option value="arch">产品架构路线图</option>
          </select>
          <select className="ms-select" aria-label="导出范围" value={exportSelection ? 'selected' : 'all'}
            onChange={(event) => setExportArea(event.target.value === 'all' ? 'all' : 'selected')}>
            <option value="all">整张白板</option>
            <option value="selected" disabled={!selected.length}>选区（{selected.length}）</option>
          </select>
          <select className="ms-select" aria-label="导出比例" value={ratio} onChange={(event) => setRatio(event.target.value)}>
            <option value="auto">原始比例</option>
            {['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <Button size="sm" variant="secondary" disabled={exportingPng || !nodes.length} onClick={exportMoodboardPng}>
            <Download size={14} /> {exportingPng ? '导出中…' : '导出 PNG'}
          </Button>
          {!dirty && revision > 0 && !saving ? (
            <Badge tone="success">已云端同步 v{revision}</Badge>
          ) : (
            <Button size="sm" variant="primary" disabled={saving || conflict} onClick={() => handleSave()}>
              <Save size={14} /> {saving ? '保存中…' : '保存白板'}
            </Button>
          )}
        </div>
      </div>

      <Modal
        open={assetDrawerOpen}
        onOpenChange={setAssetDrawerOpen}
        title="从本项目资产库选图贴入白板"
        description="点击任意图片卡片即可一键贴入当前视口中央，支持拖拽排版与连线"
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))', gap: 10, maxHeight: 380, overflowY: 'auto' }}>
          {projectImages.map((asset) => (
            <button
              key={asset.id}
              type="button"
              className="ms-card ms-card-interactive"
              style={{ padding: 8, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }}
              onClick={() => placeProjectImageOnBoard(asset)}
            >
              <img
                src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(asset.id)}/thumb?w=280`}
                alt={asset.name}
                style={{ width: '100%', height: 96, objectFit: 'cover', borderRadius: 6 }}
              />
              <span style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {asset.name}
              </span>
            </button>
          ))}
        </div>
      </Modal>

      {/* Main Infinite Canvas + Context-Aware Right Property Inspector (auto-hides when nothing selected!) */}
      <div className={`ms-wf-body ${!selectedNode || selectMode || marquee ? 'is-simple' : ''}`}>
        <div
          ref={stageRef}
          data-canvas-bg="1"
          data-selecting={selectMode || connectMode}
          onPointerDown={startPanStage}
          onWheel={(e) => {
            if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            setViewport((vp) => ({
              ...vp,
              zoom: Math.max(0.35, Math.min(2.2, +(vp.zoom + delta).toFixed(2))),
            }));
          }}
          style={{
            position: 'relative',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            touchAction: 'none',
            cursor: connectMode || selectMode ? 'crosshair' : 'grab',
            backgroundColor: 'var(--bg-canvas)',
            backgroundImage: 'radial-gradient(var(--border-strong) 1.15px, transparent 1.15px)',
            backgroundSize: `${Math.round(24 * viewport.zoom)}px ${Math.round(24 * viewport.zoom)}px`,
            backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          }}
          aria-label="无限灵感白板画布区域"
        >
          {/* Transformed World Layer */}
          <div
            data-canvas-bg="1"
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {/* SVG Bezier Connectors (Rendered ABOVE cards so pill labels are never hidden behind frames!) */}
            <svg
              style={{ position: 'absolute', inset: 0, width: 3200, height: 2400, overflow: 'visible', pointerEvents: 'none', zIndex: 25 }}
              aria-hidden="true"
            >
              <defs>
                <marker id="ms-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--brand)" />
                </marker>
              </defs>
              {edges.map((ed) => {
                const a = nodes.find((n) => n.id === ed.from);
                const b = nodes.find((n) => n.id === ed.to);
                if (!a || !b) return null;
                const x1 = a.x + a.w;
                const y1 = a.y + a.h / 2;
                const x2 = b.x;
                const y2 = b.y + b.h / 2;
                const cx = (x1 + x2) / 2;
                const cy = (y1 + y2) / 2;
                const labelW = ed.label ? Math.max(46, ed.label.length * 12 + 16) : 0;
                return (
                  <g key={ed.id}>
                    <path
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke="var(--brand)"
                      strokeWidth="2.2"
                      strokeDasharray="6 4"
                      markerEnd="url(#ms-arrow)"
                    />
                    {ed.label && (
                      <g>
                        <rect
                          x={cx - labelW / 2}
                          y={cy - 11}
                          width={labelW}
                          height={22}
                          rx={11}
                          fill="var(--bg-surface)"
                          stroke="var(--brand-border)"
                          strokeWidth="1"
                        />
                        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--brand)">
                          {ed.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Interactive Cards */}
            {nodes.map((node) => {
              const tone = TONE_STYLES[node.tone] || TONE_STYLES.porcelain;
              const isSelected = selectedIds.includes(node.id) || node.id === connectFromId;
              const isFrame = node.type === 'frame';
              return (
                <div
                  key={node.id}
                  data-canvas-card={node.id}
                  data-selected={isSelected}
                  onPointerDown={(e) => startDragCard(e, node)}
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: node.y,
                    width: node.w,
                    minHeight: node.h,
                    userSelect: selectMode ? 'none' : undefined,
                    zIndex: isFrame ? 1 : isSelected ? 20 : 10,
                    background: isFrame ? `color-mix(in srgb, ${tone.bg} 48%, transparent)` : tone.bg,
                    color: tone.ink,
                    border: isSelected ? '2px solid var(--brand)' : isFrame ? `1.5px dashed ${tone.border}` : `1px solid ${tone.border}`,
                    borderRadius: 16,
                    padding: 14,
                    boxShadow: isFrame ? 'none' : isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    cursor: connectMode || selectMode ? 'crosshair' : 'move',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <input
                      value={node.title}
                      aria-label="卡片标题"
                      maxLength={120}
                      onChange={(e) => updateNode(node.id, { title: e.target.value })}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontWeight: 800,
                        fontSize: isFrame ? '0.95rem' : '0.88rem',
                        color: 'inherit',
                        width: '100%',
                        outline: 'none',
                      }}
                    />
                    <Badge tone={isFrame ? 'brand' : 'neutral'}>{NODE_TYPE_LABELS[node.type] || node.type}</Badge>
                  </div>

                  {node.type === 'note' && (
                    <textarea
                      value={node.text}
                      aria-label="便签正文"
                      maxLength={4000}
                      onChange={(e) => updateNode(node.id, { text: e.target.value })}
                      style={{
                        flex: 1,
                        minHeight: 82,
                        border: 'none',
                        background: 'transparent',
                        resize: 'none',
                        fontSize: '0.82rem',
                        lineHeight: 1.55,
                        color: 'inherit',
                        outline: 'none',
                      }}
                    />
                  )}

                  {node.type === 'frame' && (
                    <span style={{ fontSize: '0.78rem', opacity: 0.75 }}>{node.text}</span>
                  )}

                  {node.type === 'image' && (
                    <div style={{ flex: 1, borderRadius: 10, overflow: 'hidden', background: 'rgba(0,0,0,0.06)', minHeight: 140, display: 'grid', placeItems: 'center' }}>
                      {node.imageUrl ? (
                        <img src={node.imageUrl} alt={node.title} style={{ width: '100%', height: 156, objectFit: 'cover', pointerEvents: 'none' }} />
                      ) : (
                        <span className="ms-hint">请在右侧选择项目图片</span>
                      )}
                    </div>
                  )}

                  {node.type === 'palette' && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
                      {(node.colors || []).map((hex, i) => {
                        const displayHex = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
                        return (
                          <button
                            key={`${hex}-${i}`}
                            type="button"
                            title={`点击复制 ${displayHex}`}
                            aria-label={`复制色值 ${displayHex}`}
                            onClick={async (e) => {
                              e.stopPropagation();
                              const ok = await copyText(displayHex);
                              if (ok) {
                                notify({ tone: 'info', title: `已复制色值 ${displayHex}` });
                              } else {
                                notify({ tone: 'error', title: '复制失败', description: `无法复制色值 ${displayHex}，请手动复制` });
                              }
                            }}
                            style={{
                              flex: 1,
                              minWidth: 58,
                              height: 54,
                              borderRadius: 8,
                              background: hex,
                              border: '1px solid rgba(0,0,0,0.14)',
                              display: 'flex',
                              alignItems: 'flex-end',
                              justifyContent: 'center',
                              padding: '4px 4px 5px',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.62rem',
                                fontWeight: 600,
                                letterSpacing: '0.02em',
                                lineHeight: 1.2,
                                fontFamily: 'var(--font-mono)',
                                background: 'rgba(255,255,255,0.92)',
                                color: '#101916',
                                padding: '2px 4px',
                                borderRadius: 4,
                                boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {displayHex}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {node.type === 'checklist' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(node.items || []).map((it) => (
                        <label key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={it.done}
                            onChange={(e) =>
                              updateNode(node.id, {
                                items: (node.items || []).map((x) => (x.id === it.id ? { ...x, done: e.target.checked } : x)),
                              })
                            }
                          />
                          <span style={{ textDecoration: it.done ? 'line-through' : 'none', opacity: it.done ? 0.6 : 1 }}>
                            {it.text}
                          </span>
                        </label>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={(node.items?.length || 0) >= 24}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateNode(node.id, {
                            items: [...(node.items || []), { id: `c-${Date.now()}`, text: '新增里程碑子项', done: false }],
                          });
                        }}
                      >
                        <Plus size={12} /> 添加任务项
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {marquee && <div aria-hidden="true" className="gd-canvas-marquee" style={marquee} />}
          {(selectMode || selected.length > 1) && <div className="gd-canvas-selection ms-card">
            <span>已选 {selected.length} 张</span>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(nodes.map((node) => node.id))}>全选</Button>
            <Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => fitToView(selected)}>聚焦</Button>
            <Button size="icon" variant="ghost" disabled={!selected.length} aria-label="删除选中卡片" onClick={removeSelection}><Trash2 size={15} /></Button>
            <Button size="icon" variant="ghost" aria-label="取消选择" onClick={() => { setSelectMode(false); selectOne(''); }}><X size={15} /></Button>
          </div>}
          {/* Floating Bottom-Left Zoom & Fit HUD */}
          <div
            className="ms-card"
            style={{
              position: 'absolute',
              bottom: 14,
              left: 14,
              zIndex: 30,
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <Button size="icon" variant="ghost" aria-label="缩小画布" onClick={() => setViewport((vp) => ({ ...vp, zoom: Math.max(0.35, +(vp.zoom - 0.15).toFixed(2)) }))}>
              <ZoomOut size={14} />
            </Button>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', minWidth: 42, textAlign: 'center' }}>
              {Math.round(viewport.zoom * 100)}%
            </span>
            <Button size="icon" variant="ghost" aria-label="放大画布" onClick={() => setViewport((vp) => ({ ...vp, zoom: Math.min(2.2, +(vp.zoom + 0.15).toFixed(2)) }))}>
              <ZoomIn size={14} />
            </Button>
            <Button size="icon" variant="ghost" aria-label="自适应全览居中" title="自适应全览" onClick={() => fitToView(nodes)}>
              <Maximize2 size={14} />
            </Button>
          </div>
        </div>

        {/* Context-Aware Right Property Inspector (Only shown when a card is selected) */}
        {selectedNode && !selectMode && !marquee && (
        <aside
          className="ms-canvas-inspector"
          aria-label="白板卡片属性检查器"
          style={{
            borderInlineStart: '1px solid var(--border-hairline)',
            background: 'var(--bg-surface)',
            padding: 16,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <Badge tone="brand">已选中 · {NODE_TYPE_LABELS[selectedNode.type] || selectedNode.type}</Badge>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="删除选中卡片"
                    onClick={removeSelection}
                  >
                    <Trash2 size={15} style={{ color: 'var(--danger)' }} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="收起属性面板"
                    onClick={() => selectOne('')}
                  >
                    <X size={15} />
                  </Button>
                </div>
              </div>

              <div className="ms-field">
                <span className="ms-label">一键联动其他工坊</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Button size="sm" variant="primary" onClick={() => sendCanvasToStudio('image', selectedNode)}>
                    <ImageIcon size={13} /> 送去生图
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => sendCanvasToStudio('code', selectedNode)}>
                    <Code2 size={13} /> 做成网页
                  </Button>
                </div>
              </div>

              <div className="ms-field">
                <span className="ms-label">纸张与材质色调</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(Object.keys(TONE_STYLES) as Array<CanvasNode['tone']>).map((tKey) => (
                    <button
                      key={tKey}
                      type="button"
                      className={`ms-chip ${selectedNode.tone === tKey ? 'is-active' : ''}`}
                      onClick={() => updateNode(selectedNode.id, { tone: tKey })}
                    >
                      {TONE_STYLES[tKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="ms-field">
                  <label className="ms-label" htmlFor="cn-w">宽度 (px)</label>
                  <input
                    id="cn-w"
                    className="ms-input"
                    type="number"
                    min={160}
                    max={860}
                    value={selectedNode.w}
                    onChange={(e) => updateNode(selectedNode.id, { w: Number(e.target.value) || 240 })}
                  />
                </div>
                <div className="ms-field">
                  <label className="ms-label" htmlFor="cn-h">最小高 (px)</label>
                  <input
                    id="cn-h"
                    className="ms-input"
                    type="number"
                    min={100}
                    max={680}
                    value={selectedNode.h}
                    onChange={(e) => updateNode(selectedNode.id, { h: Number(e.target.value) || 150 })}
                  />
                </div>
              </div>

              {selectedNode.type === 'image' && (
                <div className="ms-field">
                  <label className="ms-label" htmlFor="cn-img-pick">绑定项目图片</label>
                  <select
                    id="cn-img-pick"
                    className="ms-select"
                    value={selectedNode.assetId || ''}
                    onChange={(e) => {
                      const img = projectImages.find((a) => a.id === e.target.value);
                      if (img) updateNode(selectedNode.id, { assetId: img.id, imageUrl: img.url, title: img.name });
                    }}
                  >
                    <option value="">选择项目图片…</option>
                    {projectImages.map((img) => (
                      <option key={img.id} value={img.id}>{img.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="ms-hint" style={{ fontSize: '0.78rem' }}>
                按住 Shift 可多选或框选。拖拽时自动对齐 16 px 网格，按 Ctrl+Z 撤销。
              </div>
        </aside>
        )}
      </div>
    </div>
  );
}
