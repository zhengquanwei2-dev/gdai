import React, { useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva';
import {
  AlertTriangle,
  Brush,
  Check,
  Clock,
  Columns2,
  Dices,
  Download,
  Eraser,
  LayoutGrid,
  LayoutDashboard,
  Loader2,
  Lock,
  MessageSquare,
  Palette,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../core/api';
import { copyText } from '../../core/clipboard';
import { usePersistentDraft } from '../../core/draftStore';
import { playChime } from '../../core/sound';
import { useActiveTasks, useAuth, useCapabilities, useToast } from '../../core/store';
import { useRouter } from '../../core/router';
import type { Asset, ProjectDetail } from '../../core/types';
import { Badge, Button, SegmentedTabs } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { CompareSlider, extractImagePalette, fireConfetti } from '../../ui/InteractiveFX';
import {
  ImageHistogram,
  type ProceduralArtStyle,
  exportContactSheetBlob,
  renderProceduralArtBlob,
} from './ImageProTools';
import { StudioTaskMonitor, classifyTaskStudio, isTaskActive, isTaskFailedState } from '../StudioTaskMonitor';
import { StudioModelPicker } from '../StudioModelPicker';
import { consumeStudioHandoff, pinAssetToProjectCanvas, setStudioHandoff } from '../studioHandoff';
import { orbPlay, orbStartListening } from '../../orb/orbBridge';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';
import { CloverStarLoader } from '../../ui/CloverStarLoader';

const FILM_PRESETS = [
  { id: 'orig', label: '原图直出', brightness: 100, contrast: 100, saturate: 100, sepia: 0 },
  { id: 'celadon', label: '宋瓷青韵', brightness: 104, contrast: 96, saturate: 88, sepia: 10 },
  { id: 'kodak', label: '柯达暖胶', brightness: 106, contrast: 112, saturate: 118, sepia: 22 },
  { id: 'fuji', label: '富士冷调', brightness: 102, contrast: 108, saturate: 94, sepia: 4 },
  { id: 'mono', label: '黑白银盐', brightness: 102, contrast: 126, saturate: 0, sepia: 8 },
  { id: 'cinema', label: '电影高反差', brightness: 96, contrast: 132, saturate: 114, sepia: 14 },
];

const NEGATIVE_PRESETS = [
  { label: '低画质/模糊', text: '低画质，模糊，失焦，低分辨率' },
  { label: '畸形手指/多余肢体', text: '畸形手指，多余肢体，比例失调，解剖错误' },
  { label: '水印/文字', text: '水印，文字，签名，二维码，边框' },
  { label: '过曝/噪点', text: '过曝，噪点，色斑，伪影，过饱和' },
];

const RATIOS = [
  { id: '1:1', label: '1:1 方图', w: 1024, h: 1024, iconW: 12, iconH: 12 },
  { id: '3:4', label: '3:4 竖版', w: 896, h: 1152, iconW: 11, iconH: 14 },
  { id: '4:3', label: '4:3 横版', w: 1152, h: 896, iconW: 14, iconH: 11 },
  { id: '16:9', label: '16:9 电影', w: 1344, h: 768, iconW: 16, iconH: 9 },
  { id: '9:16', label: '9:16 海报', w: 768, h: 1344, iconW: 9, iconH: 15 },
  { id: '3:2', label: '3:2 摄影', w: 1216, h: 832, iconW: 15, iconH: 10 },
  { id: '2:3', label: '2:3 书封', w: 832, h: 1216, iconW: 10, iconH: 15 },
  { id: '21:9', label: '21:9 电影宽屏', w: 1536, h: 640, iconW: 17, iconH: 8 },
];

interface ImageAssetParams {
  prompt?: string;
  negativePrompt?: string;
  seed?: string;
  ratioId?: string;
  styleLabel?: string;
  quantity?: number;
}

function matchRatioIdFromDims(w?: number, h?: number): string | undefined {
  if (!w || !h || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return undefined;
  const target = w / h;
  let bestId: string | undefined;
  let bestDiff = Infinity;
  for (const r of RATIOS) {
    const diff = Math.abs(target - r.w / r.h);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestId = r.id;
    }
  }
  return bestDiff <= 0.18 ? bestId : undefined;
}

const PROMPT_HISTORY_KEY = 'moshu:image-prompt-history';

function loadPromptHistory(): string[] {
  try {
    const raw = localStorage.getItem(PROMPT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8);
  } catch {
    return [];
  }
}

function savePromptHistory(items: string[]): void {
  try {
    localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {}
}

const STYLE_CHIPS = [
  { label: '宋瓷留白', text: '东方宋代雅瓷美学，柔和自然窗光，大量留白，克制低饱和釉色，商业静物摄影' },
  { label: '杂志大片', text: '高端时尚杂志封面光影，中画幅细腻质感，高级建筑几何背景，景深克制' },
  { label: '电影剧照', text: '35mm 柯达胶片颗粒，青金双色轮廓光，宽银幕电影叙事氛围，柔焦远景' },
  { label: '新中式空间', text: '宋式极简原木茶室建筑室内摄影，宣纸格栅透出柔和晨光，空气静谧通透' },
  { label: '产品棚拍', text: '极简无影棚商业产品广告摄影，柔和漫反射高光，材质纹理清晰锐利' },
];

interface StrokeRecord {
  tool: 'brush' | 'eraser';
  size: number;
  points: number[];
}

export function ImageStudio({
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
  const { user } = useAuth();
  const { capabilitiesHealth } = useCapabilities();
  const { refreshTasks } = useActiveTasks();
  const images = useMemo(
    () => project.assets.filter((a) => a.mime.startsWith('image/')),
    [project.assets],
  );

  const [mode, setMode] = useState<'generate' | 'mask' | 'grade' | 'poster'>('generate');
  const [mobilePane, setMobilePane] = useState<'controls' | 'stage'>('controls');
  const { value: prompt, setValue: setPrompt } = usePersistentDraft(`img-prompt:${project.id}`);
  const [promptHistory, setPromptHistory] = useState<string[]>(() => loadPromptHistory());
  const [negativePrompt, setNegativePrompt] = useState('');
  const [ratio, setRatio] = useState('1:1');
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [seed, setSeed] = useState('');
  const [lockSeed, setLockSeed] = useState(false);
  const [stageBg, setStageBg] = useState<'gallery' | 'darkroom' | 'checker'>('gallery');
  const [selectedAssetId, setSelectedAssetId] = useState<string>(() => images[0]?.id || '');
  const [compareMode, setCompareMode] = useState(false);
  const [batchGridMode, setBatchGridMode] = useState(false);
  const [useReference, setUseReference] = useState(false);
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = useState(28);
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const brushSizeRef = useRef(brushSize);
  brushSizeRef.current = brushSize;
  const [strokes, setStrokes] = useState<StrokeRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  // Real-time Color Grading + Palette Extractor + Poster Studio state
  const [grade, setGrade] = useState({ brightness: 100, contrast: 100, saturate: 100, sepia: 0 });
  const [bakingGrade, setBakingGrade] = useState(false);
  const [palette, setPalette] = useState<string[]>([]);
  const [posterTheme, setPosterTheme] = useState<'gallery' | 'rice' | 'obsidian'>('gallery');
  const [posterTitle, setPosterTitle] = useState('东方雅瓷 · 静物志');
  const [posterSub, setPosterSub] = useState('JELLY AI ATELIER EXHIBITION · 2026');
  const [posterSeal, setPosterSeal] = useState('果冻制');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [creatingDemoArt, setCreatingDemoArt] = useState(false);
  const [exportingSheet, setExportingSheet] = useState(false);
  const [activeDims, setActiveDims] = useState<{ w: number; h: number } | null>(null);
  const [pinningToCanvas, setPinningToCanvas] = useState(false);
  const [settingCoverId, setSettingCoverId] = useState<string | null>(null);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [sideBySideOpen, setSideBySideOpen] = useState(false);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);
  const seenImageIdsRef = useRef<Set<string>>(new Set(images.map((i) => i.id)));

  // Extract associated prompt & generation params for each image from metadata, linked image task, or originating user message
  const assetParamsMap = useMemo(() => {
    const map = new Map<string, ImageAssetParams>();
    const taskByAssetId = new Map<string, ProjectDetail['tasks'][number]>();
    for (const t of project.tasks || []) {
      for (const aid of t.assetIds || []) {
        if (!taskByAssetId.has(aid)) taskByAssetId.set(aid, t);
      }
    }
    const userMsgByTaskId = new Map<string, string>();
    for (const m of project.messages || []) {
      if (m.role === 'user' && m.taskId && m.content?.trim()) {
        userMsgByTaskId.set(m.taskId, m.content.trim());
      }
    }
    const validRatioIds = new Set(RATIOS.map((r) => r.id));
    for (const img of images) {
      const meta = (img.metadata || {}) as Record<string, unknown>;
      const linkedTask = taskByAssetId.get(img.id);
      const req = (linkedTask?.imageRequest || {}) as Record<string, unknown>;
      const msgContent = linkedTask ? userMsgByTaskId.get(linkedTask.id) : undefined;

      const metaPrompt = [meta.prompt, meta.positivePrompt, meta.userPrompt, meta.text].find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      );
      const reqPrompt = typeof req.prompt === 'string' && req.prompt.trim().length > 0 ? req.prompt.trim() : undefined;
      const msgPrompt = msgContent ? msgContent.split('\n负向排除：')[0].trim() : undefined;
      const resolvedPrompt = metaPrompt?.trim() || reqPrompt || (msgPrompt || undefined);

      const metaNeg = [meta.negativePrompt, meta.negative_prompt, req.negativePrompt].find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      );
      const msgNeg =
        msgContent && msgContent.includes('\n负向排除：')
          ? msgContent.split('\n负向排除：').slice(1).join('\n负向排除：').trim()
          : undefined;
      const resolvedNeg = metaNeg?.trim() || (msgNeg || undefined);

      const rawSeed = meta.seed ?? req.seed;
      const resolvedSeed =
        typeof rawSeed === 'number' && Number.isFinite(rawSeed)
          ? String(rawSeed)
          : typeof rawSeed === 'string' && rawSeed.trim().length > 0
            ? rawSeed.trim()
            : undefined;

      const explicitRatio = [meta.ratio, meta.aspectRatio, req.ratio, req.aspectRatio].find(
        (v): v is string => typeof v === 'string' && validRatioIds.has(v.trim()),
      );
      const numW = Number(meta.width ?? req.width);
      const numH = Number(meta.height ?? req.height);
      const resolvedRatio = explicitRatio?.trim() || matchRatioIdFromDims(numW, numH);

      const explicitStyle = [meta.stylePreset, meta.style, req.stylePreset, req.style].find(
        (v): v is string => typeof v === 'string' && STYLE_CHIPS.some((sc) => sc.label === v.trim()),
      );
      const detectedStyle =
        explicitStyle?.trim() ||
        (resolvedPrompt ? STYLE_CHIPS.find((sc) => resolvedPrompt.includes(sc.text))?.label : undefined);

      const rawQty = Number(meta.quantity ?? req.quantity);
      const resolvedQty = rawQty === 1 || rawQty === 2 || rawQty === 4 ? rawQty : undefined;

      if (resolvedPrompt || resolvedNeg || resolvedSeed || resolvedRatio || detectedStyle || resolvedQty) {
        map.set(img.id, {
          prompt: resolvedPrompt,
          negativePrompt: resolvedNeg,
          seed: resolvedSeed,
          ratioId: resolvedRatio,
          styleLabel: detectedStyle,
          quantity: resolvedQty,
        });
      }
    }
    return map;
  }, [images, project.tasks, project.messages]);

  const assetPromptMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [id, params] of assetParamsMap.entries()) {
      if (params.prompt) map.set(id, params.prompt);
    }
    return map;
  }, [assetParamsMap]);

  const validBatchAssets = useMemo(
    () =>
      selectedBatchIds
        .map((id) => images.find((img) => img.id === id))
        .filter((img): img is Asset => Boolean(img)),
    [selectedBatchIds, images],
  );

  const toggleBatchSelect = (assetId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId],
    );
  };

  // Keyboard gallery navigation (← / → switch image, Space toggles A/B compare, Esc exits compare/grid)
  useEffect(() => {
    if (!active || images.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return;
      }
      if ((e.code === 'Space' || e.key === ' ') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (images.length >= 2 && !sideBySideOpen) {
          e.preventDefault();
          setCompareMode((prev) => {
            const next = !prev;
            if (next) setBatchGridMode(false);
            return next;
          });
        }
        return;
      }
      if (e.key === 'Escape') {
        if (compareMode) setCompareMode(false);
        else if (batchGridMode) setBatchGridMode(false);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const idx = images.findIndex((x) => x.id === selectedAssetId);
        if (idx < 0) return;
        const nextIdx = e.key === 'ArrowLeft' ? (idx - 1 + images.length) % images.length : (idx + 1) % images.length;
        setSelectedAssetId(images[nextIdx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, images, selectedAssetId, compareMode, batchGridMode, sideBySideOpen]);

  // Consume cross-studio handoff whenever ImageStudio mounts OR becomes active again
  useEffect(() => {
    if (!active) return;
    const handoff = consumeStudioHandoff(project.id, 'image');
    if (handoff?.assetId) {
      setSelectedAssetId(handoff.assetId);
      setBatchGridMode(false);
    }
    if (handoff?.prompt?.trim()) {
      setPrompt(handoff.prompt.trim());
    }
  }, [project.id, active, setPrompt]);

  // Auto-select newly arrived images after an async generation completes!
  useEffect(() => {
    const known = seenImageIdsRef.current;
    const newcomers = images.filter((i) => !known.has(i.id));
    if (newcomers.length > 0) {
      const latest = newcomers[newcomers.length - 1];
      setSelectedAssetId(latest.id);
      for (const n of newcomers) known.add(n.id);
    }
  }, [images, syncSeq]);

  const imageTasks = useMemo(
    () =>
      [...(project.tasks || [])]
        .filter((t) => classifyTaskStudio(t) === 'image')
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)),
    [project.tasks],
  );
  const activeImageTask = useMemo(() => imageTasks.find((t) => isTaskActive(t.state)) || null, [imageTasks]);
  const latestNonActiveImageTask = useMemo(() => {
    if (activeImageTask) return null;
    const top = imageTasks[0];
    if (!top || dismissedTaskId === top.id) return null;
    if (isTaskFailedState(top.state)) return top;
    if (top.state === 'done' && Date.now() - Date.parse(top.updatedAt || top.createdAt) < 45_000) return top;
    return null;
  }, [imageTasks, activeImageTask, dismissedTaskId]);
  const monitoredImageTask = activeImageTask || latestNonActiveImageTask;
  const imageModelUnconfigured = capabilitiesHealth !== null && !capabilitiesHealth.imageReady;
  const openModelSettings = () => {
    if (user?.role === 'admin') navigate({ page: 'admin', section: 'models' });
    else navigate({ page: 'settings', section: 'byok' });
  };

  const filterCss = `brightness(${grade.brightness}%) contrast(${grade.contrast}%) saturate(${grade.saturate}%) sepia(${grade.sepia}%)`;
  const isGraded =
    grade.brightness !== 100 || grade.contrast !== 100 || grade.saturate !== 100 || grade.sepia !== 0;

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const konvaStageRef = useRef<Konva.Stage | null>(null);
  const maskLayerRef = useRef<Konva.Layer | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef<StrokeRecord[]>(strokes);
  strokesRef.current = strokes;

  const activeAsset: Asset | undefined =
    images.find((i) => i.id === selectedAssetId) || images[images.length - 1];
  const activeAssetParams = activeAsset ? assetParamsMap.get(activeAsset.id) : undefined;
  const canReuseActiveParams = Boolean(
    activeAsset && (activeAssetParams || (activeDims && matchRatioIdFromDims(activeDims.w, activeDims.h))),
  );
  const compareAsset: Asset | undefined =
    images.length >= 2 ? images.find((i) => i.id !== activeAsset?.id) : undefined;

  useEffect(() => {
    if (!selectedAssetId && images.length > 0) {
      setSelectedAssetId(images[images.length - 1].id);
    }
  }, [images, selectedAssetId]);

  useEffect(() => {
    if (!activeAsset?.url) {
      setPalette([]);
      setActiveDims(null);
      return;
    }
    let alive = true;
    const probe = new window.Image();
    probe.onload = () => {
      if (alive && probe.naturalWidth && probe.naturalHeight) {
        setActiveDims({ w: probe.naturalWidth, h: probe.naturalHeight });
      }
    };
    probe.src = activeAsset.url;
    extractImagePalette(activeAsset.url, 5).then((colors) => {
      if (alive) setPalette(colors);
    });
    return () => {
      alive = false;
    };
  }, [activeAsset?.url]);

  const handlePinToWhiteboard = async (targetAsset?: Asset) => {
    const asset = targetAsset || activeAsset;
    if (!asset || pinningToCanvas) return;
    setPinningToCanvas(true);
    try {
      await pinAssetToProjectCanvas(project.id, asset);
      notify({
        tone: 'success',
        title: '已将图像发往本项目灵感白板',
        description: asset.name,
        actionLabel: '前往白板查看',
        onAction: () => navigate({ page: 'studio', projectId: project.id, studio: 'canvas' }),
      });
    } catch (err) {
      notify({ tone: 'error', title: '发往灵感白板失败', description: (err as Error).message });
    } finally {
      setPinningToCanvas(false);
    }
  };

  const handleSetProjectCover = async (asset: Asset) => {
    if (settingCoverId) return;
    setSettingCoverId(asset.id);
    try {
      await api.updateProject(project.id, { coverAssetId: asset.id });
      await onRefresh();
      notify({ tone: 'success', title: '已设为项目封面', description: asset.name });
    } catch (err) {
      notify({ tone: 'error', title: '设置项目封面失败', description: (err as Error).message });
    } finally {
      setSettingCoverId(null);
    }
  };

  const handleReuseParams = (asset: Asset) => {
    const params = assetParamsMap.get(asset.id);
    const resolvedRatio =
      params?.ratioId ||
      (asset.id === activeAsset?.id && activeDims ? matchRatioIdFromDims(activeDims.w, activeDims.h) : undefined);

    const restored: string[] = [];
    if (params?.prompt) {
      setPrompt(params.prompt);
      restored.push('提示词');
    }
    if (params?.negativePrompt) {
      setNegativePrompt(params.negativePrompt);
      restored.push('负向排除');
    }
    if (resolvedRatio) {
      setRatio(resolvedRatio);
      restored.push(`画幅 ${resolvedRatio}`);
    }
    if (params?.seed && !lockSeed) {
      setSeed(params.seed);
      restored.push(`种子 ${params.seed}`);
    }
    if (params?.styleLabel) {
      setSelectedStyle(params.styleLabel);
      const chip = STYLE_CHIPS.find((sc) => sc.label === params.styleLabel);
      if (chip && !params.prompt) {
        setPrompt((prev) => (prev.includes(chip.text) ? prev : prev.trim() ? `${prev.trim()}，${chip.text}` : chip.text));
      }
      restored.push(`风格「${params.styleLabel}」`);
    }
    if (params?.quantity) {
      setQuantity(params.quantity);
      restored.push(`批次 ${params.quantity} 张`);
    }

    if (restored.length === 0) {
      notify({ tone: 'info', title: '该图片暂无可复用的生成参数' });
      return;
    }

    if (mode === 'grade' || mode === 'poster') setMode('generate');
    if (window.innerWidth <= 960) setMobilePane('controls');
    notify({
      tone: 'success',
      title: '已复用同款参数',
      description: `已恢复：${restored.join(' · ')}`,
    });
  };

  const handleBatchDownload = () => {
    if (validBatchAssets.length === 0) return;
    validBatchAssets.forEach((asset, idx) => {
      window.setTimeout(() => {
        const a = document.createElement('a');
        a.href = asset.url;
        a.download = asset.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 240);
    });
    notify({ tone: 'success', title: `正在依次下载 ${validBatchAssets.length} 张所选图片` });
  };

  const handleBakeGradedImage = async () => {
    if (!activeAsset || bakingGrade) return;
    setBakingGrade(true);
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('无法读取源图像'));
        img.src = activeAsset.url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 512;
      canvas.height = img.naturalHeight || 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('画布初始化失败');
      ctx.filter = filterCss;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('导出失败'))), 'image/png'),
      );
      const baseName = activeAsset.name.replace(/\.[^.]+$/, '');
      const saved = await api.uploadBlob(project.id, blob, `${baseName}-graded.png`);
      setSelectedAssetId(saved.id);
      setGrade({ brightness: 100, contrast: 100, saturate: 100, sepia: 0 });
      fireConfetti();
      notify({ tone: 'success', title: '调色成片已保存至项目资产库' });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '导出调色图失败', description: (err as Error).message });
    } finally {
      setBakingGrade(false);
    }
  };

  const handleCreateDemoArt = async (style: ProceduralArtStyle = 'celadon') => {
    if (creatingDemoArt) return;
    setCreatingDemoArt(true);
    try {
      const { blob, filename, label } = await renderProceduralArtBlob(style);
      const saved = await api.uploadBlob(project.id, blob, filename);
      setSelectedAssetId(saved.id);
      if (window.innerWidth <= 960) setMobilePane('stage');
      playChime('success');
      fireConfetti();
      notify({ tone: 'success', title: `已生成 1024×768「${label}」艺术样图，可立即调色与排版！` });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setCreatingDemoArt(false);
    }
  };

  const handleExportContactSheet = async () => {
    if (images.length < 2 || exportingSheet) return;
    setExportingSheet(true);
    try {
      const blob = await exportContactSheetBlob(images, project.title);
      const saved = await api.uploadBlob(project.id, blob, `contact-sheet-${Date.now().toString().slice(-4)}.png`);
      setSelectedAssetId(saved.id);
      playChime('success');
      fireConfetti();
      notify({ tone: 'success', title: `已合成 ${Math.min(6, images.length)} 图作品集拼图总览并存入资产库！` });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setExportingSheet(false);
    }
  };

  const handleExportPoster = async () => {
    if (!activeAsset || exportingPoster) return;
    setExportingPoster(true);
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('无法读取源图像'));
        img.src = activeAsset.url;
      });
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const bg = posterTheme === 'obsidian' ? '#121917' : posterTheme === 'rice' ? '#f5efe2' : '#ffffff';
      const ink = posterTheme === 'obsidian' ? '#eef4f2' : '#101916';
      const subInk = posterTheme === 'obsidian' ? '#9cb2aa' : '#53645e';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const pad = 76;
      const artH = 920;
      const artW = W - pad * 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, artW, artH);
      ctx.clip();
      ctx.filter = filterCss;
      const scale = Math.max(artW / (img.naturalWidth || 1), artH / (img.naturalHeight || 1));
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, pad + (artW - dw) / 2, pad + (artH - dh) / 2, dw, dh);
      ctx.restore();

      ctx.fillStyle = ink;
      ctx.font = '700 46px "Songti SC", "Noto Serif SC", Georgia, serif';
      ctx.fillText(posterTitle || '东方雅瓷', pad, pad + artH + 108);

      ctx.fillStyle = subInk;
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(posterSub || 'JELLY AI · GDAI', pad, pad + artH + 158);

      if (posterSeal.trim()) {
        const sealW = 84;
        const sealH = 44;
        const sx = W - pad - sealW;
        const sy = pad + artH + 92;
        ctx.strokeStyle = '#b42318';
        ctx.lineWidth = 3;
        ctx.strokeRect(sx, sy, sealW, sealH);
        ctx.fillStyle = '#b42318';
        ctx.font = '700 20px "Songti SC", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(posterSeal.slice(0, 4), sx + sealW / 2, sy + 29);
        ctx.textAlign = 'left';
      }

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('导出海报失败'))), 'image/png'),
      );
      const saved = await api.uploadBlob(project.id, blob, `poster-${Date.now().toString().slice(-4)}.png`);
      setSelectedAssetId(saved.id);
      playChime('success');
      orbPlay('bounce');
      notify({ tone: 'success', title: '高清展馆海报（1080×1350）已存入项目资产库！' });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '导出海报失败', description: (err as Error).message });
    } finally {
      setExportingPoster(false);
    }
  };

  // Mount interactive Konva Stage when visible, activeAsset exists, and not in compare/grid/grade/poster mode
  useEffect(() => {
    const container = stageWrapRef.current;
    if (!active || !container || !activeAsset || compareMode || batchGridMode || mode === 'grade' || mode === 'poster') return;
    if (container.clientWidth === 0) return;

    konvaStageRef.current?.destroy();
    const width = Math.max(280, Math.min(760, container.clientWidth - 32));
    const height = Math.max(260, Math.min(540, container.clientHeight - 32));

    const stage = new Konva.Stage({ container, width, height });
    const imgLayer = new Konva.Layer();
    const maskLayer = new Konva.Layer();
    stage.add(imgLayer);
    stage.add(maskLayer);
    konvaStageRef.current = stage;
    maskLayerRef.current = maskLayer;

    let kImgNode: Konva.Image | null = null;
    let drawRect: { x: number; y: number; w: number; h: number } | null = null;

    const computeDrawRect = (stageW: number, stageH: number) => {
      const natW = Math.max(1, imgEl.naturalWidth || stageW);
      const natH = Math.max(1, imgEl.naturalHeight || stageH);
      const scale = Math.min(stageW / natW, stageH / natH);
      const drawW = natW * scale;
      const drawH = natH * scale;
      return {
        x: (stageW - drawW) / 2,
        y: (stageH - drawH) / 2,
        w: drawW,
        h: drawH,
      };
    };

    const imgEl = new window.Image();
    imgEl.crossOrigin = 'anonymous';
    imgEl.onload = () => {
      const curW = stage.width();
      const curH = stage.height();
      const nextRect = computeDrawRect(curW, curH);
      drawRect = nextRect;
      kImgNode = new Konva.Image({
        image: imgEl,
        x: nextRect.x,
        y: nextRect.y,
        width: nextRect.w,
        height: nextRect.h,
      });
      imgLayer.destroyChildren();
      imgLayer.add(kImgNode);
      imgLayer.batchDraw();
    };
    imgEl.src = activeAsset.url;

    const redrawStrokes = (list: StrokeRecord[]) => {
      maskLayer.destroyChildren();
      for (const s of list) {
        maskLayer.add(
          new Konva.Line({
            points: s.points,
            stroke: s.tool === 'eraser' ? '#000000' : 'rgba(57, 190, 153, 0.62)',
            strokeWidth: s.size,
            tension: 0.45,
            lineCap: 'round',
            lineJoin: 'round',
            globalCompositeOperation: s.tool === 'eraser' ? 'destination-out' : 'source-over',
          }),
        );
      }
      maskLayer.batchDraw();
    };
    redrawStrokes(strokesRef.current);

    stage.on('mousedown touchstart', () => {
      if (mode !== 'mask') return;
      drawingRef.current = true;
      const pos = stage.getPointerPosition();
      if (!pos) return;
      const next: StrokeRecord = { tool: toolRef.current, size: brushSizeRef.current, points: [pos.x, pos.y] };
      const updated = [...strokesRef.current, next];
      strokesRef.current = updated;
      setStrokes(updated);
      redrawStrokes(updated);
    });

    stage.on('mousemove touchmove', () => {
      if (!drawingRef.current || mode !== 'mask') return;
      const pos = stage.getPointerPosition();
      if (!pos || !strokesRef.current.length) return;
      const copy = [...strokesRef.current];
      const last = { ...copy[copy.length - 1], points: [...copy[copy.length - 1].points, pos.x, pos.y] };
      copy[copy.length - 1] = last;
      strokesRef.current = copy;
      redrawStrokes(copy);
    });

    const endDraw = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      setStrokes([...strokesRef.current]);
    };
    stage.on('mouseup touchend mouseleave', endDraw);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const w = Math.max(260, Math.min(760, container.clientWidth - 32));
            const h = Math.max(220, Math.min(540, container.clientHeight - 32));
            if (container.clientWidth > 0 && (Math.abs(stage.width() - w) > 8 || Math.abs(stage.height() - h) > 8)) {
              stage.width(w);
              stage.height(h);
              if (kImgNode && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
                const prevRect = drawRect;
                const nextRect = computeDrawRect(w, h);
                kImgNode.position({ x: nextRect.x, y: nextRect.y });
                kImgNode.size({ width: nextRect.w, height: nextRect.h });
                drawRect = nextRect;
                if (prevRect && prevRect.w > 0 && prevRect.h > 0 && strokesRef.current.length > 0) {
                  const sx = nextRect.w / prevRect.w;
                  const sy = nextRect.h / prevRect.h;
                  const scaleSize = (sx + sy) / 2;
                  const rescaled: StrokeRecord[] = strokesRef.current.map((s) => {
                    const pts: number[] = [];
                    for (let i = 0; i < s.points.length; i += 2) {
                      pts.push(
                        nextRect.x + (s.points[i] - prevRect.x) * sx,
                        nextRect.y + (s.points[i + 1] - prevRect.y) * sy,
                      );
                    }
                    return { ...s, size: Math.max(4, s.size * scaleSize), points: pts };
                  });
                  strokesRef.current = rescaled;
                  setStrokes(rescaled);
                  redrawStrokes(rescaled);
                }
                imgLayer.batchDraw();
              }
              stage.batchDraw();
            }
          })
        : null;
    ro?.observe(container);

    return () => {
      ro?.disconnect();
      stage.destroy();
      konvaStageRef.current = null;
      maskLayerRef.current = null;
    };
  }, [active, activeAsset?.id, activeAsset?.url, compareMode, batchGridMode, mode, mobilePane]);

  const handleGenerate = async () => {
    const text = prompt.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    orbPlay('paint');
    setPromptHistory((prev) => {
      const next = [text, ...prev.filter((item) => item !== text)].slice(0, 8);
      savePromptHistory(next);
      return next;
    });
    try {
      const dim = RATIOS.find((r) => r.id === ratio) || RATIOS[0];
      const assetIds: string[] = [];
      if (mode === 'mask' && activeAsset) {
        assetIds.push(activeAsset.id);
        if (maskLayerRef.current && strokes.length > 0) {
          const dataUrl = maskLayerRef.current.toDataURL({ pixelRatio: 1 });
          const blob = await (await fetch(dataUrl)).blob();
          const uploadedMask = await api.uploadBlob(project.id, blob, `mask-${Date.now()}.png`);
          assetIds.push(uploadedMask.id);
        }
      } else if (mode === 'generate' && useReference && activeAsset) {
        assetIds.push(activeAsset.id);
      }
      await api.sendMessage(project.id, {
        content: negativePrompt.trim() ? `${text}\n负向排除：${negativePrompt.trim()}` : text,
        mode: 'image',
        assetIds,
        options: {
          imageEditor: true,
          sourceStudio: 'image',
          width: dim.w,
          height: dim.h,
          quantity,
          ...(seed.trim() ? { seed: Number(seed) || seed.trim() } : {}),
        },
      });
      setDismissedTaskId(null);
      if (window.innerWidth <= 960) setMobilePane('stage');
      notify({ tone: 'success', title: `已提交 ${quantity} 张图像生成任务（${dim.w}×${dim.h}）` });
      await Promise.all([onRefresh(), refreshTasks()]);
    } catch (err) {
      notify({ tone: 'error', title: '提交生图失败', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`ms-image-grid ms-image-mobile-${mobilePane}`}>
      <div className="ms-studio-mobile-subtabs" role="tablist" aria-label="图像暗房视图切换">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'controls'}
          className={`ms-tab ${mobilePane === 'controls' ? 'is-active' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setMobilePane('controls')}
        >
          参数与生成
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'stage'}
          className={`ms-tab ${mobilePane === 'stage' ? 'is-active' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setMobilePane('stage')}
        >
          画布舞台 ({images.length})
        </button>
      </div>
      {/* Left Control Panel */}
      <aside className="ms-image-controls" aria-label="生图与局部重绘参数">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <StudioModelPicker role="image" project={project} onChanged={onRefresh} />
        </div>
        <SegmentedTabs
          ariaLabel="图像工坊模式"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'generate', label: '文生图' },
            { value: 'mask', label: '遮罩' },
            { value: 'grade', label: '调色' },
            { value: 'poster', label: '海报' },
          ]}
        />

        {mode === 'poster' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="ms-field">
              <span className="ms-label">展馆画框材质</span>
              <SegmentedTabs
                ariaLabel="切换海报画框材质"
                value={posterTheme}
                onChange={setPosterTheme}
                options={[
                  { value: 'gallery', label: '美术馆白' },
                  { value: 'rice', label: '宣纸暖调' },
                  { value: 'obsidian', label: '黑曜典藏' },
                ]}
              />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="post-title">主标题（衬线体）</label>
              <input id="post-title" className="ms-input" maxLength={26} value={posterTitle} onChange={(e) => setPosterTitle(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="post-sub">副标题 / 策展说明</label>
              <input id="post-sub" className="ms-input" maxLength={44} value={posterSub} onChange={(e) => setPosterSub(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="post-seal">朱砂印章落款（选填）</label>
              <input id="post-seal" className="ms-input" maxLength={4} value={posterSeal} onChange={(e) => setPosterSeal(e.target.value)} placeholder="例如：果冻制" />
            </div>
            <Button variant="primary" disabled={!activeAsset || exportingPoster} onClick={handleExportPoster}>
              <Save size={15} /> {exportingPoster ? '渲染导出中…' : '导出 1080×1350 高清海报'}
            </Button>
            <p className="ms-hint" style={{ margin: 0 }}>
              自动叠加当前胶片调色滤镜、东方衬线主副标题与传统朱砂方印，一键存为项目成品。
            </p>
          </div>
        ) : mode === 'grade' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {activeAsset && <ImageHistogram src={activeAsset.url} filterCss={filterCss} />}
            <div className="ms-field">
              <span className="ms-label">胶片与影调预设</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {FILM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`ms-chip ${
                      grade.brightness === preset.brightness &&
                      grade.contrast === preset.contrast &&
                      grade.saturate === preset.saturate &&
                      grade.sepia === preset.sepia
                        ? 'is-active'
                        : ''
                    }`}
                    onClick={() =>
                      setGrade({
                        brightness: preset.brightness,
                        contrast: preset.contrast,
                        saturate: preset.saturate,
                        sepia: preset.sepia,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {[
              { key: 'brightness' as const, label: '曝光亮度', min: 50, max: 160, unit: '%' },
              { key: 'contrast' as const, label: '画面对比度', min: 60, max: 160, unit: '%' },
              { key: 'saturate' as const, label: '色彩饱和度', min: 0, max: 180, unit: '%' },
              { key: 'sepia' as const, label: '复古胶片暖调', min: 0, max: 80, unit: '%' },
            ].map((item) => (
              <div key={item.key} className="ms-field">
                <label className="ms-label" htmlFor={`grade-${item.key}`}>
                  <span>{item.label}</span>
                  <span className="ms-hint" style={{ fontFamily: 'var(--font-mono)' }}>
                    {grade[item.key]}
                    {item.unit}
                  </span>
                </label>
                <input
                  id={`grade-${item.key}`}
                  type="range"
                  min={item.min}
                  max={item.max}
                  value={grade[item.key]}
                  onChange={(e) => setGrade((g) => ({ ...g, [item.key]: Number(e.target.value) }))}
                />
              </div>
            ))}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="secondary"
                style={{ flex: 1 }}
                disabled={!isGraded}
                onClick={() => setGrade({ brightness: 100, contrast: 100, saturate: 100, sepia: 0 })}
              >
                <RotateCcw size={14} /> 重置参数
              </Button>
              <Button
                variant="primary"
                style={{ flex: 1.4 }}
                disabled={!activeAsset || !isGraded || bakingGrade}
                onClick={handleBakeGradedImage}
              >
                <Save size={14} /> {bakingGrade ? '导出成片中…' : '保存调色成片'}
              </Button>
            </div>
            <p className="ms-hint" style={{ margin: 0 }}>
              右侧支持左右拖动拉幕（或方向键）实时对比原图与调色效果，一键无损导出新图片至项目资产库。
            </p>
          </div>
        ) : (
        <>

        <div className="ms-field">
          <label className="ms-label" htmlFor="img-prompt">
            <span>画面描述（Prompt）</span>
            <span className="ms-hint">{prompt.length} 字</span>
          </label>
          <textarea
            id="img-prompt"
            className="ms-textarea"
            style={{ minBlockSize: 108 }}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (e.target.value.trim().length > 0) orbStartListening();
            }}
            placeholder="描述画面主体、材质、光线、镜头景别与情绪氛围…"
          />
          {promptHistory.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span className="ms-hint" style={{ fontSize: '0.73rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} aria-hidden="true" /> 最近提示词
                </span>
                <button
                  type="button"
                  className="ms-hint"
                  style={{ fontSize: '0.72rem', cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => {
                    setPromptHistory([]);
                    savePromptHistory([]);
                  }}
                >
                  清空
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {promptHistory.map((item, idx) => (
                  <button
                    key={`${idx}-${item.slice(0, 16)}`}
                    type="button"
                    className="ms-chip"
                    title={item}
                    style={{
                      maxWidth: '100%',
                      minBlockSize: 26,
                      fontSize: '0.73rem',
                      padding: '0 9px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    onClick={() => setPrompt(item)}
                  >
                    {item.length > 18 ? `${item.slice(0, 18)}…` : item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="ms-field">
          <span className="ms-label">美学风格预设</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {STYLE_CHIPS.map((sc) => {
              const isStyleActive = selectedStyle === sc.label || prompt.includes(sc.text);
              return (
                <button
                  key={sc.label}
                  type="button"
                  className={`ms-chip ${isStyleActive ? 'is-active' : ''}`}
                  aria-pressed={isStyleActive}
                  onClick={() => {
                    setSelectedStyle(sc.label);
                    setPrompt((prev) => {
                      if (prev.includes(sc.text)) return prev;
                      return prev.trim() ? `${prev.trim()}，${sc.text}` : sc.text;
                    });
                  }}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="ms-field">
          <span className="ms-label">画幅比例（8 种专业比例）</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
            {RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`ms-chip ${ratio === r.id ? 'is-active' : ''}`}
                style={{ width: '100%', justifyContent: 'center' }}
                aria-pressed={ratio === r.id}
                onClick={() => setRatio(r.id)}
              >
                <span
                  className="ms-ratio-box"
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: r.iconW,
                    height: r.iconH,
                    border: '1.5px solid currentColor',
                    borderRadius: 2,
                    flexShrink: 0,
                  }}
                />
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="img-qty">批次数量</label>
            <select id="img-qty" className="ms-select" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
              <option value={1}>1 张</option>
              <option value={2}>2 张</option>
              <option value={4}>4 张四宫格</option>
            </select>
          </div>
          <div className="ms-field">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
              <label className="ms-label" htmlFor="img-seed" style={{ margin: 0 }}>随机种子</label>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {!lockSeed && (
                  <button
                    type="button"
                    aria-label="随机生成种子"
                    title="生成随机种子"
                    onClick={() => setSeed(String(Math.floor(100000 + Math.random() * 899999999)))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '1px 5px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.7rem',
                      color: 'var(--ink-secondary)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                    }}
                  >
                    <Dices size={11} aria-hidden="true" /> 随机
                  </button>
                )}
                {seed.trim().length > 0 && (
                  <button
                    type="button"
                    aria-pressed={lockSeed}
                    aria-label={lockSeed ? '解除锁定种子' : '锁定当前种子'}
                    title={lockSeed ? '已锁定种子，再次点击解锁' : '锁定当前种子以便复现画面'}
                    onClick={() => setLockSeed((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      background: lockSeed ? 'var(--brand)' : 'var(--bg-subtle)',
                      color: lockSeed ? 'var(--ink-on-brand)' : 'var(--ink-secondary)',
                      border: `1px solid ${lockSeed ? 'var(--brand)' : 'var(--border-subtle)'}`,
                      cursor: 'pointer',
                    }}
                  >
                    {lockSeed ? <Lock size={11} aria-hidden="true" /> : <Unlock size={11} aria-hidden="true" />}
                    {lockSeed ? '已锁定' : '锁定种子'}
                  </button>
                )}
              </div>
            </div>
            <input
              id="img-seed"
              className="ms-input"
              readOnly={lockSeed}
              value={seed}
              onChange={(e) => {
                const next = e.target.value;
                setSeed(next);
                if (!next.trim()) setLockSeed(false);
              }}
              placeholder="留空自动"
              style={
                lockSeed
                  ? {
                      borderColor: 'var(--brand)',
                      background: 'var(--brand-soft)',
                      fontFamily: 'var(--font-mono)',
                    }
                  : { fontFamily: 'var(--font-mono)' }
              }
            />
          </div>
        </div>

        <div className="ms-field">
          <label className="ms-label" htmlFor="img-neg">负向排除（选填）</label>
          <input id="img-neg" className="ms-input" value={negativePrompt} onChange={(e) => setNegativePrompt(e.target.value)} placeholder="例如：模糊、畸变、水印文字" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }} role="group" aria-label="快捷负向排除词预设">
            {NEGATIVE_PRESETS.map((np) => {
              const isNegActive = negativePrompt.includes(np.text);
              return (
                <button
                  key={np.label}
                  type="button"
                  className={`ms-chip ${isNegActive ? 'is-active' : ''}`}
                  aria-pressed={isNegActive}
                  style={{ minBlockSize: 26, fontSize: '0.73rem', padding: '0 9px' }}
                  onClick={() => {
                    setNegativePrompt((prev) => {
                      if (prev.includes(np.text)) {
                        return prev
                          .replace(np.text, '')
                          .replace(/[，,]\s*[，,]+/g, '，')
                          .replace(/^[，,\s]+|[，,\s]+$/g, '');
                      }
                      const trimmed = prev.trim().replace(/[，,]+$/, '');
                      return trimmed ? `${trimmed}，${np.text}` : np.text;
                    });
                  }}
                >
                  {isNegActive ? '✓ ' : '+ '}
                  {np.label}
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'generate' && activeAsset && (
          <label
            className="ms-card"
            style={{
              padding: '8px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              cursor: 'pointer',
              borderColor: useReference ? 'var(--brand)' : undefined,
              background: useReference ? 'var(--brand-soft)' : undefined,
            }}
          >
            <input
              type="checkbox"
              checked={useReference}
              onChange={(e) => setUseReference(e.target.checked)}
              aria-label="以当前画布图片作为图生图参考"
            />
            <img
              src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(activeAsset.id)}/thumb?w=96`}
              alt=""
              style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>以当前图作为参考（图生图）</div>
              <div className="ms-hint" style={{ fontSize: '0.72rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeAsset.name}
              </div>
            </div>
          </label>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="ms-btn ms-btn-secondary" style={{ flex: 1, cursor: 'pointer' }}>
            <Upload size={15} /> 上传参考图
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const a = await api.uploadAsset(project.id, f);
                setSelectedAssetId(a.id);
                setMode('mask');
                notify({ tone: 'success', title: '参考图已载入暗房画布' });
                await onRefresh();
              }}
            />
          </label>
          <Button variant="primary" style={{ flex: 1.4 }} disabled={!prompt.trim() || submitting} onClick={handleGenerate}>
            <Sparkles size={15} /> {submitting ? '提交中…' : `生成图片 (${quantity * 15} 积分)`}
          </Button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="ms-hint" style={{ fontSize: '0.74rem' }}>零积分生成示例样图（支持即刻调色与海报排版）</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Button variant="ghost" size="sm" disabled={creatingDemoArt} onClick={() => handleCreateDemoArt('celadon')}>
              <Palette size={13} /> 宋瓷山岚
            </Button>
            <Button variant="ghost" size="sm" disabled={creatingDemoArt} onClick={() => handleCreateDemoArt('bauhaus')}>
              <Palette size={13} /> 包豪斯几何
            </Button>
            <Button variant="ghost" size="sm" disabled={creatingDemoArt} onClick={() => handleCreateDemoArt('aurora')}>
              <Palette size={13} /> 黑曜极光
            </Button>
          </div>
        </div>
        </>
        )}
      </aside>

      {/* Right Interactive Exhibition & Masking Stage */}
      <section className="ms-image-stage" aria-label="多图层暗房画布与展厅">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '8px 14px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {activeAsset && (
              <InlineOrbAvatar
                size={46}
                elevated
                scene="image"
                initialAction="paint"
                waiting={Boolean(activeImageTask)}
                waitingStyle="cross"
                openQuickChat
                label="图像暗房 AI 绘师"
              />
            )}
            {mode === 'mask' && activeAsset && (
              <>
                <Button size="sm" variant={tool === 'brush' ? 'primary' : 'secondary'} onClick={() => setTool('brush')}>
                  <Brush size={14} /> 遮罩画笔
                </Button>
                <Button size="sm" variant={tool === 'eraser' ? 'primary' : 'secondary'} onClick={() => setTool('eraser')}>
                  <Eraser size={14} /> 橡皮
                </Button>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                  <span>笔刷 {brushSize}px</span>
                  <input
                    type="range"
                    min={8}
                    max={80}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    aria-label="调整遮罩笔刷大小"
                  />
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!strokes.length}
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                >
                  <RotateCcw size={14} /> 撤销
                </Button>
                <Button size="sm" variant="ghost" disabled={!strokes.length} onClick={() => setStrokes([])}>
                  <Trash2 size={14} /> 清空遮罩
                </Button>
              </>
            )}
            {mode !== 'mask' && (
              <Badge tone="brand">
                {activeAsset && activeDims
                  ? `暗房画布 · ${activeDims.w} × ${activeDims.h}`
                  : `生图目标 · ${RATIOS.find((r) => r.id === ratio)?.label}`}
              </Badge>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', maxWidth: '100%' }}>
            {images.length >= 1 && (
              <Button
                size="sm"
                variant={batchGridMode ? 'primary' : 'secondary'}
                onClick={() => {
                  setBatchGridMode((v) => !v);
                  setCompareMode(false);
                }}
              >
                <LayoutGrid size={14} /> 多图画廊 ({images.length})
              </Button>
            )}
            {compareAsset && (
              <>
                <Button
                  size="sm"
                  variant={compareMode ? 'primary' : 'secondary'}
                  title="切换双图 A/B 滑块对比（快捷键 Space）"
                  onClick={() => {
                    setCompareMode((v) => !v);
                    setBatchGridMode(false);
                  }}
                >
                  <Columns2 size={14} /> A/B 对比
                </Button>
                <Button size="sm" variant="secondary" disabled={exportingSheet} onClick={handleExportContactSheet}>
                  <Save size={14} /> {exportingSheet ? '拼图中…' : '导出拼图总览'}
                </Button>
              </>
            )}
            <SegmentedTabs
              ariaLabel="切换展厅背景"
              value={stageBg}
              onChange={setStageBg}
              options={[
                { value: 'gallery', label: '展厅' },
                { value: 'darkroom', label: '暗房' },
                { value: 'checker', label: '透明棋盘' },
              ]}
            />
            {activeAsset && (
              <>
                {canReuseActiveParams && (
                  <Button
                    size="sm"
                    variant="ghost"
                    title="一键复用该图片的提示词、画幅比例、随机种子与风格预设"
                    onClick={() => handleReuseParams(activeAsset)}
                  >
                    <SlidersHorizontal size={14} /> 复用参数
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={project.coverAssetId === activeAsset.id ? 'secondary' : 'ghost'}
                  disabled={settingCoverId === activeAsset.id}
                  onClick={() => handleSetProjectCover(activeAsset)}
                >
                  <Star size={14} /> {project.coverAssetId === activeAsset.id ? '当前封面' : '设为封面'}
                </Button>
                <Button size="sm" variant="ghost" disabled={pinningToCanvas} onClick={() => handlePinToWhiteboard(activeAsset)}>
                  <LayoutDashboard size={14} /> 发往白板
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStudioHandoff({ projectId: project.id, target: 'chat', assetId: activeAsset.id });
                    navigate({ page: 'studio', projectId: project.id, studio: 'chat' });
                  }}
                >
                  <MessageSquare size={14} /> 对话引用
                </Button>
                <a className="ms-btn ms-btn-secondary ms-btn-sm" href={activeAsset.url} download={activeAsset.name}>
                  <Download size={14} /> 原图
                </a>
              </>
            )}
          </div>
        </div>

        {/* Multi-select Batch Operations Bar */}
        {validBatchAssets.length >= 1 && (
          <div
            role="region"
            aria-label="画廊多选批量操作栏"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '8px 14px',
              background: 'var(--brand-soft)',
              borderBottom: '1px solid var(--brand-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone="brand">已选 {validBatchAssets.length} 张</Badge>
              <span className="ms-hint" style={{ fontSize: '0.78rem', color: 'var(--ink-primary)' }}>
                {validBatchAssets.length === 2
                  ? '可直接点击「并排对比」检视两张成片细节'
                  : '勾选 2 张图片可启用并排对比'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={handleBatchDownload}>
                <Download size={14} /> 批量下载 ({validBatchAssets.length})
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={validBatchAssets.length !== 2}
                title={validBatchAssets.length === 2 ? '打开 2 图并排对比视图' : '请选择 2 张图片后进行并排对比'}
                onClick={() => setSideBySideOpen(true)}
              >
                <Columns2 size={14} /> 并排对比
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedBatchIds([])}>
                <X size={14} /> 清空选择
              </Button>
            </div>
          </div>
        )}

        {/* Inline Unconfigured Hint + Real-Time Generation Monitor */}
        {(imageModelUnconfigured || monitoredImageTask) && (
          <div style={{ padding: '10px 14px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {monitoredImageTask && (
              <StudioTaskMonitor
                task={monitoredImageTask}
                studioLabel="图像暗房"
                onStop={async (tid) => {
                  await api.stopTask(project.id, tid);
                  await Promise.all([onRefresh(), refreshTasks()]);
                }}
                onRetry={async (tid) => {
                  setDismissedTaskId(null);
                  await api.retryTask(project.id, tid);
                  await Promise.all([onRefresh(), refreshTasks()]);
                }}
                onOpenSettings={openModelSettings}
                onDismiss={() => setDismissedTaskId(monitoredImageTask.id)}
                onPrimaryAction={
                  monitoredImageTask.state === 'done' && monitoredImageTask.assetIds?.[0]
                    ? () => {
                        setSelectedAssetId(monitoredImageTask.assetIds[monitoredImageTask.assetIds.length - 1]);
                        setDismissedTaskId(monitoredImageTask.id);
                      }
                    : undefined
                }
                primaryActionLabel="查看最新成片"
              />
            )}
            {imageModelUnconfigured && !monitoredImageTask && (
              <div role="status" className="ms-studio-notice">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <AlertTriangle size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} aria-hidden="true" />
                  <span>尚未配置云端生图密钥（上传参考图、示例样图、调色与海报排版均可直接免费体验）。</span>
                </span>
                <Button size="sm" variant="secondary" onClick={openModelSettings}>
                  <Settings size={13} /> 配置生图接口
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Canvas or Batch Grid or A/B Slider */}
        <div
          className={`ms-stage-canvas-wrap ${stageBg === 'darkroom' ? 'bg-darkroom' : stageBg === 'checker' ? 'bg-checker' : ''}`}
          style={{ position: 'relative' }}
        >
          {activeImageTask && (
            <div
              role="status"
              aria-live="polite"
              style={{
                position: 'absolute',
                insetBlockEnd: 16,
                insetInline: 16,
                zIndex: 12,
                maxWidth: 440,
                marginInline: 'auto',
                padding: '14px 18px',
                borderRadius: 'var(--radius-md)',
                background: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
                backdropFilter: 'blur(14px)',
                border: '1px solid var(--brand-border)',
                boxShadow: 'var(--shadow-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <CloverStarLoader
                size="sm"
                scene="image"
                label="暗房显影渲染中"
                sublabel={activeImageTask.message || '星瓣正在逐层绘制画面，成片将自动呈现于画布中央'}
              />
              <Badge tone="brand" style={{ flexShrink: 0 }}>{RATIOS.find((r) => r.id === ratio)?.label}</Badge>
            </div>
          )}
          {!activeAsset ? (
            <div style={{ textAlign: 'center', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
              <InlineOrbAvatar
                size={96}
                elevated
                scene="image"
                initialAction="paint"
                waiting={Boolean(activeImageTask)}
                waitingStyle="cross"
                openQuickChat
                label="图像暗房 AI 绘师"
              />
              <strong style={{ fontSize: '1.06rem' }}>
                {activeImageTask ? '正在绘制首批画面，请稍候…' : '暗房画布已就绪，静候起稿'}
              </strong>
              <span className="ms-hint">
                {activeImageTask
                  ? '您也可以先切换到其他工坊继续工作，出图完成后右上角与标签绿点会立即提醒您。'
                  : '在左侧输入画面描述生成作品，或上传本地参考图 / 生成高清样图体验调色与海报排版。'}
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <label className="ms-btn ms-btn-secondary ms-btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> 上传本地图片
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const a = await api.uploadAsset(project.id, f);
                      setSelectedAssetId(a.id);
                      notify({ tone: 'success', title: '图片已载入暗房画布' });
                      await onRefresh();
                    }}
                  />
                </label>
                <Button size="sm" variant="secondary" disabled={creatingDemoArt} onClick={() => handleCreateDemoArt('celadon')}>
                  <Palette size={14} /> {creatingDemoArt ? '绘制中…' : '生成示例样图'}
                </Button>
              </div>
            </div>
          ) : batchGridMode && images.length >= 1 ? (
            <div
              aria-label="项目多图网格对比视图"
              style={{
                width: '100%',
                height: '100%',
                overflowY: 'auto',
                padding: 16,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(228px, 1fr))',
                gap: 14,
                alignContent: 'start',
              }}
            >
              {[...images].reverse().map((img) => {
                const isSelected = img.id === activeAsset?.id;
                const isBatchChecked = selectedBatchIds.includes(img.id);
                const isCover = project.coverAssetId === img.id;
                const imgPrompt = assetPromptMap.get(img.id) || '';
                return (
                  <div
                    key={img.id}
                    className="ms-card"
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      borderColor: isBatchChecked || isSelected ? 'var(--brand)' : undefined,
                      boxShadow: isBatchChecked
                        ? '0 0 0 2px var(--brand)'
                        : isSelected
                          ? '0 0 0 2px var(--brand-soft)'
                          : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <label
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        zIndex: 3,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 26,
                        height: 26,
                        borderRadius: 7,
                        background: isBatchChecked ? 'var(--brand)' : 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
                        border: '1px solid var(--border-strong)',
                        color: isBatchChecked ? 'var(--ink-on-brand)' : 'var(--ink-primary)',
                        cursor: 'pointer',
                        boxShadow: 'var(--shadow-xs)',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isBatchChecked}
                        onChange={() => toggleBatchSelect(img.id)}
                        aria-label={`选择图片 ${img.name}`}
                        style={{ width: 15, height: 15, accentColor: 'var(--brand)', cursor: 'pointer' }}
                      />
                    </label>
                    {isCover && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          zIndex: 3,
                          padding: '2px 7px',
                          borderRadius: 99,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: 'var(--brand)',
                          color: 'var(--ink-on-brand)',
                        }}
                      >
                        项目封面
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAssetId(img.id);
                        setBatchGridMode(false);
                      }}
                      style={{ padding: 0, border: 'none', background: 'var(--bg-subtle)', aspectRatio: '4 / 3', overflow: 'hidden', cursor: 'pointer' }}
                    >
                      <img
                        src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(img.id)}/thumb?w=480`}
                        alt={img.name}
                        width={480}
                        height={360}
                        loading="lazy"
                        decoding="async"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </button>
                    <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {img.name}
                      </span>
                      {imgPrompt && (
                        <span
                          className="ms-hint"
                          title={imgPrompt}
                          style={{
                            fontSize: '0.72rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {imgPrompt}
                        </span>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        {assetParamsMap.has(img.id) && (
                          <Button
                            size="sm"
                            variant="secondary"
                            style={{ paddingInline: 7, minBlockSize: 26, fontSize: '0.72rem' }}
                            title="一键复用提示词、画幅比例、随机种子与风格预设"
                            aria-label={`复用 ${img.name} 的生成参数`}
                            onClick={() => handleReuseParams(img)}
                          >
                            <SlidersHorizontal size={12} /> 复用参数
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant={isCover ? 'secondary' : 'ghost'}
                          style={{ width: 26, height: 26, minBlockSize: 26 }}
                          aria-label={`将 ${img.name} 设为项目封面`}
                          title={isCover ? '当前已是项目封面' : '设为项目封面'}
                          disabled={settingCoverId === img.id}
                          onClick={() => handleSetProjectCover(img)}
                        >
                          <Star size={12} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          style={{ width: 26, height: 26, minBlockSize: 26 }}
                          aria-label={`将 ${img.name} 发往灵感白板`}
                          title="发往灵感白板"
                          disabled={pinningToCanvas}
                          onClick={() => handlePinToWhiteboard(img)}
                        >
                          <LayoutDashboard size={12} />
                        </Button>
                        <a
                          className="ms-btn ms-btn-ghost ms-btn-icon"
                          style={{ width: 26, height: 26, minBlockSize: 26, marginInlineStart: 'auto' }}
                          href={img.url}
                          download={img.name}
                          aria-label={`下载 ${img.name}`}
                          title="下载原图"
                        >
                          <Download size={12} />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : mode === 'poster' ? (
            <div
              className="ms-poster-stage"
              style={{
                background: posterTheme === 'obsidian' ? '#121917' : posterTheme === 'rice' ? '#f5efe2' : '#ffffff',
                color: posterTheme === 'obsidian' ? '#eef4f2' : '#101916',
                padding: 22,
                border: '1px solid var(--border-default)',
              }}
            >
              <div style={{ width: '100%', aspectRatio: '4 / 3', overflow: 'hidden', borderRadius: 4, background: '#0e1412' }}>
                <img
                  src={activeAsset.url}
                  alt={posterTitle}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', filter: filterCss }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingTop: 18 }}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: '1.28rem', letterSpacing: '0.02em' }}>
                    {posterTitle || '东方雅瓷'}
                  </strong>
                  <span style={{ fontSize: '0.72rem', letterSpacing: '0.12em', opacity: 0.72 }}>
                    {posterSub || 'JELLY AI ATELIER'}
                  </span>
                </div>
                {posterSeal.trim() && <span className="ms-red-seal">{posterSeal.slice(0, 4)}</span>}
              </div>
            </div>
          ) : mode === 'grade' ? (
            <CompareSlider
              beforeSrc={activeAsset.url}
              afterSrc={activeAsset.url}
              beforeLabel="原图"
              afterLabel="实时调色"
              afterFilter={filterCss}
            />
          ) : compareMode && compareAsset ? (
            <CompareSlider
              beforeSrc={compareAsset.url}
              afterSrc={activeAsset.url}
              beforeLabel={compareAsset.name}
              afterLabel={activeAsset.name}
            />
          ) : (
            <div ref={stageWrapRef} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
          )}
        </div>

        {/* Bottom Filmstrip Gallery */}
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-surface)',
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            overflowX: 'auto',
          }}
        >
          <span className="ms-hint" style={{ flexShrink: 0 }}>项目图片 ({images.length})</span>
          {activeImageTask && (
            <div className="ms-filmstrip-shimmer" aria-label="正在生成新图片">
              <Loader2 size={16} className="ms-spin-icon" aria-hidden="true" />
              <span>生成中</span>
            </div>
          )}
          {images.map((img) => {
            const isBatchChecked = selectedBatchIds.includes(img.id);
            const imgPrompt = assetPromptMap.get(img.id);
            return (
              <div key={img.id} style={{ position: 'relative', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAssetId(img.id);
                    setStrokes([]);
                  }}
                  title={imgPrompt ? `${img.name} · ${imgPrompt.slice(0, 60)}` : img.name}
                  aria-label={`选择图片 ${img.name}`}
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 10,
                    overflow: 'hidden',
                    display: 'block',
                    border:
                      isBatchChecked || img.id === activeAsset?.id
                        ? '2.5px solid var(--brand)'
                        : '1px solid var(--border-hairline)',
                  }}
                >
                  <img
                    src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(img.id)}/thumb?w=160`}
                    alt={img.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </button>
                <button
                  type="button"
                  aria-label={`${isBatchChecked ? '取消多选' : '多选'} ${img.name}`}
                  aria-pressed={isBatchChecked}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleBatchSelect(img.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: 3,
                    left: 3,
                    width: 18,
                    height: 18,
                    borderRadius: 5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--border-strong)',
                    background: isBatchChecked ? 'var(--brand)' : 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
                    color: isBatchChecked ? 'var(--ink-on-brand)' : 'transparent',
                    padding: 0,
                  }}
                >
                  <Check size={11} aria-hidden="true" />
                </button>
              </div>
            );
          })}
          {palette.length > 0 && (
            <div className="ms-palette-strip" style={{ marginInlineStart: 'auto', minWidth: 0, maxWidth: '100%' }}>
              <span className="ms-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Palette size={13} /> 主色卡
              </span>
              {palette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className="ms-swatch-btn"
                  title={`点击复制色值 ${hex}`}
                  onClick={async () => {
                    const ok = await copyText(hex);
                    if (ok) {
                      notify({ tone: 'info', title: `已复制色值 ${hex}` });
                    } else {
                      notify({ tone: 'error', title: '复制失败', description: `无法复制色值 ${hex}，请手动复制` });
                    }
                  }}
                >
                  <span className="ms-swatch-dot" style={{ background: hex }} aria-hidden="true" />
                  <span>{hex}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Side-by-Side 2-Image Comparison Modal */}
      <Modal
        open={sideBySideOpen && validBatchAssets.length === 2}
        onOpenChange={setSideBySideOpen}
        title="双图并排对比"
        description={
          validBatchAssets.length === 2
            ? `${validBatchAssets[0].name}  vs  ${validBatchAssets[1].name}`
            : undefined
        }
        wide
        footer={
          <Button variant="primary" onClick={() => setSideBySideOpen(false)}>
            关闭对比
          </Button>
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 16,
          }}
        >
          {validBatchAssets.slice(0, 2).map((img, idx) => {
            const imgPrompt = assetPromptMap.get(img.id) || '';
            const isCover = project.coverAssetId === img.id;
            return (
              <div
                key={img.id}
                className="ms-card"
                style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Badge tone="brand">对比图 {idx === 0 ? 'A' : 'B'}</Badge>
                  <span
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {img.name}
                  </span>
                </div>
                <div
                  style={{
                    background: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    overflow: 'hidden',
                    display: 'grid',
                    placeItems: 'center',
                    aspectRatio: '4 / 3',
                  }}
                >
                  <img
                    src={img.url}
                    alt={img.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                </div>
                {imgPrompt && (
                  <p className="ms-hint" style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.5 }}>
                    {imgPrompt}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {assetParamsMap.has(img.id) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        handleReuseParams(img);
                        setSideBySideOpen(false);
                      }}
                    >
                      <SlidersHorizontal size={13} /> 复用参数
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={isCover ? 'secondary' : 'ghost'}
                    disabled={settingCoverId === img.id}
                    onClick={() => handleSetProjectCover(img)}
                  >
                    <Star size={13} /> {isCover ? '当前封面' : '设为封面'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pinningToCanvas}
                    onClick={() => handlePinToWhiteboard(img)}
                  >
                    <LayoutDashboard size={13} /> 发往白板
                  </Button>
                  <a className="ms-btn ms-btn-ghost ms-btn-sm" href={img.url} download={img.name}>
                    <Download size={13} /> 下载
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
