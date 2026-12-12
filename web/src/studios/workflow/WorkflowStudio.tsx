import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Position,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  Download,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Play,
  Plus,
  Save,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Workflow as WorkflowIcon,
} from 'lucide-react';
import { api } from '../../core/api';
import { readDraftText, writeDraftText } from '../../core/draftStore';
import { useActiveTasks, useAuth, useCapabilities, useToast } from '../../core/store';
import { useRouter } from '../../core/router';
import type { ProjectDetail, WorkflowLibraryItem } from '../../core/types';
import { Badge, Button, SegmentedTabs } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { StudioTaskMonitor, classifyTaskStudio, isTaskActive, isTaskFailedState } from '../StudioTaskMonitor';
import { pinAssetToProjectCanvas, setStudioHandoff } from '../studioHandoff';

type ComfyNodeDef = {
  class_type: string;
  inputs: Record<string, unknown>;
  _meta?: { title?: string };
};

const DEFAULT_SDXL_GRAPH: Record<string, ComfyNodeDef> = {
  '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'sd_xl_base_1.0.safetensors' }, _meta: { title: '模型加载器' } },
  '2': { class_type: 'CLIPTextEncode', inputs: { text: '一只哑光天青瓷茶盏，晨光窗影，东方极简静物摄影', clip: ['1', 1] }, _meta: { title: '正向画面描述' } },
  '3': { class_type: 'CLIPTextEncode', inputs: { text: '低质量，模糊，水印，畸变', clip: ['1', 1] }, _meta: { title: '负向排除词' } },
  '4': { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 }, _meta: { title: '画幅尺寸' } },
  '5': { class_type: 'KSampler', inputs: { seed: 42, steps: 26, cfg: 6.5, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 1, model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['4', 0] }, _meta: { title: '采样器 KSampler' } },
  '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] }, _meta: { title: 'VAE 解码' } },
  '7': { class_type: 'SaveImage', inputs: { filename_prefix: 'moshu_atelier', images: ['6', 0] }, _meta: { title: '保存成品图' } },
};

const PRESET_PIPELINES: Record<string, { name: string; graph: Record<string, ComfyNodeDef> }> = {
  sdxl: {
    name: 'SDXL 商业棚拍管线',
    graph: DEFAULT_SDXL_GRAPH,
  },
  img2img: {
    name: '图生图风格重绘管线',
    graph: {
      '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'sd_xl_base_1.0.safetensors' }, _meta: { title: '模型加载器' } },
      '2': { class_type: 'LoadImage', inputs: { image: 'reference.png' }, _meta: { title: '载入参考图' } },
      '3': { class_type: 'VAEEncode', inputs: { pixels: ['2', 0], vae: ['1', 2] }, _meta: { title: '潜空间编码' } },
      '4': { class_type: 'CLIPTextEncode', inputs: { text: '东方瓷釉质感、柔和晨光、极简商业重构', clip: ['1', 1] }, _meta: { title: '重绘描述' } },
      '5': { class_type: 'KSampler', inputs: { seed: 108, steps: 24, cfg: 6.0, denoise: 0.58, model: ['1', 0], positive: ['4', 0], latent_image: ['3', 0] }, _meta: { title: '重绘采样器' } },
      '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] }, _meta: { title: 'VAE 解码' } },
      '7': { class_type: 'SaveImage', inputs: { filename_prefix: 'moshu_restyle', images: ['6', 0] }, _meta: { title: '保存成品图' } },
    },
  },
  upscale: {
    name: '高清 2× 超分细节修复',
    graph: {
      '1': { class_type: 'LoadImage', inputs: { image: 'source.png' }, _meta: { title: '输入原图' } },
      '2': { class_type: 'UpscaleModelLoader', inputs: { model_name: '4x-UltraSharp.pth' }, _meta: { title: '超分模型' } },
      '3': { class_type: 'ImageUpscaleWithModel', inputs: { upscale_model: ['2', 0], image: ['1', 0] }, _meta: { title: '高清放大' } },
      '4': { class_type: 'ImageSharpen', inputs: { sharpen_radius: 1, sigma: 0.8, alpha: 0.4, image: ['3', 0] }, _meta: { title: '质感微锐化' } },
      '5': { class_type: 'SaveImage', inputs: { filename_prefix: 'moshu_4k', images: ['4', 0] }, _meta: { title: '输出 4K 成品' } },
    },
  },
};

const PORT_LABELS: Record<string, string> = {
  model: '模型',
  clip: '语义编码',
  vae: '解码器',
  positive: '正向提示',
  negative: '负向提示',
  latent_image: '潜空间',
  samples: '采样结果',
  images: '成品图像',
  image: '输入图像',
  pixels: '像素源',
  upscale_model: '超分模型',
};

const PARAM_LABELS: Record<string, string> = {
  text: '提示词内容',
  ckpt_name: '底模权重文件',
  width: '画幅宽度 (px)',
  height: '画幅高度 (px)',
  batch_size: '单次张数',
  seed: '随机种子',
  steps: '采样步数',
  cfg: '提示词引导系数 (CFG)',
  sampler_name: '采样算法',
  scheduler: '噪声调度器',
  denoise: '重绘幅度 (0~1)',
  filename_prefix: '输出文件前缀',
  sharpen_radius: '锐化半径',
  sigma: '高斯平滑系数',
  alpha: '锐化强度',
  model_name: '放大模型文件',
};

const NODE_CATALOG: Array<{
  category: string;
  class_type: string;
  title: string;
  desc: string;
  inputs: Record<string, unknown>;
}> = [
  { category: '模型加载', class_type: 'CheckpointLoaderSimple', title: '底模加载器', desc: '载入 SDXL / Flux 等基础生成权重', inputs: { ckpt_name: 'sd_xl_base_1.0.safetensors' } },
  { category: '模型加载', class_type: 'LoraLoader', title: 'LoRA 风格挂件', desc: '叠加品牌画风或角色一致性权重', inputs: { lora_name: 'oriental_porcelain_v1.safetensors', strength_model: 0.75, strength_clip: 0.75 } },
  { category: '提示词', class_type: 'CLIPTextEncode', title: 'CLIP 文本提示词', desc: '将中文/英文画面描述编码为条件向量', inputs: { text: '东方瓷釉静物摄影，柔和晨光，极简留白' } },
  { category: '画布与采样', class_type: 'EmptyLatentImage', title: '空白潜空间画幅', desc: '设定目标分辨率与单次出图张数', inputs: { width: 1024, height: 1024, batch_size: 1 } },
  { category: '画布与采样', class_type: 'KSampler', title: '核心采样器 KSampler', desc: '控制步数、CFG、种子与重绘强度', inputs: { seed: 42, steps: 24, cfg: 6.5, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 1 } },
  { category: '图像处理', class_type: 'ImageUpscaleWithModel', title: '超分模型放大', desc: '将成片无损提升至 2× / 4× 高清分辨率', inputs: {} },
  { category: '图像处理', class_type: 'ImageSharpen', title: '质感微锐化', desc: '增强釉面纹理与边缘清晰度', inputs: { sharpen_radius: 1, sigma: 0.8, alpha: 0.45 } },
  { category: '图像处理', class_type: 'VAEDecode', title: 'VAE 图像解码', desc: '将采样后的潜空间解码为可见像素', inputs: {} },
  { category: '输出保存', class_type: 'SaveImage', title: '保存成品图像', desc: '自动归档输出至当前项目资产库', inputs: { filename_prefix: 'moshu_output' } },
];

function inferInputSlot(sourceNode: ComfyNodeDef | undefined, targetNode: ComfyNodeDef | undefined, sourceId: string): string {
  const srcType = (sourceNode?.class_type || '').toLowerCase();
  const tgtType = (targetNode?.class_type || '').toLowerCase();
  const existing = targetNode?.inputs || {};

  if (srcType.includes('checkpoint') || srcType.includes('lora')) {
    if (tgtType.includes('cliptext')) return 'clip';
    if (tgtType.includes('vae')) return 'vae';
    return 'model';
  }
  if (srcType.includes('cliptext')) {
    if (!Array.isArray(existing.positive)) return 'positive';
    return 'negative';
  }
  if (srcType.includes('emptylatent') || srcType.includes('vaeencode')) return 'latent_image';
  if (srcType.includes('ksampler')) return 'samples';
  if (srcType.includes('upscalemodelloader')) return 'upscale_model';
  if (srcType.includes('vaedecode') || srcType.includes('loadimage') || srcType.includes('image')) {
    if (tgtType.includes('saveimage')) return 'images';
    if (tgtType.includes('vaeencode')) return 'pixels';
    return 'image';
  }
  return `input_${sourceId}`;
}

function comfyToFlow(
  graph: Record<string, ComfyNodeDef>,
  activeNodeId: string | null = null,
  completedIds: Set<string> = new Set(),
  modeLabel = '演练中…',
  savedPositions: Record<string, { x: number; y: number }> = {},
): { nodes: Node[]; edges: Edge[] } {
  const ids = Object.keys(graph);
  // Topological column layout so connectors flow cleanly left-to-right with zero wire/label collisions
  const depthMap = new Map<string, number>();
  const computeDepth = (id: string, visiting = new Set<string>()): number => {
    if (depthMap.has(id)) return depthMap.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const def = graph[id];
    let maxParent = -1;
    for (const val of Object.values(def?.inputs || {})) {
      if (Array.isArray(val) && typeof val[0] === 'string' && graph[val[0]]) {
        maxParent = Math.max(maxParent, computeDepth(val[0], visiting));
      }
    }
    const d = maxParent + 1;
    depthMap.set(id, d);
    return d;
  };
  ids.forEach((id) => computeDepth(id));
  const colRows = new Map<number, string[]>();
  for (const id of ids) {
    const col = depthMap.get(id) ?? 0;
    const arr = colRows.get(col) || [];
    arr.push(id);
    colRows.set(col, arr);
  }

  const nodes: Node[] = ids.map((id) => {
    const def = graph[id];
    const col = depthMap.get(id) ?? 0;
    const siblings = colRows.get(col) || [id];
    const row = siblings.indexOf(id);
    const yOffset = siblings.length === 1 ? 140 : 30 + row * 150;
    const isPulsing = activeNodeId === id;
    const isDone = !isPulsing && completedIds.has(id);
    return {
      id,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      initialWidth: 224,
      initialHeight: 68,
      position: savedPositions[id] || { x: 36 + col * 320, y: yOffset },
      data: {
        label: (
          <div style={{ padding: '4px 6px', textAlign: 'left' }}>
            <strong style={{ fontSize: '0.86rem', color: 'var(--ink-primary)', display: 'block' }}>
              {def._meta?.title || def.class_type}
            </strong>
            <div style={{ fontSize: '0.7rem', color: isDone ? 'var(--success)' : 'var(--ink-muted)', marginTop: 2 }}>
              #{id}{isPulsing ? ` · ${modeLabel}` : isDone ? ' · ✓ 已完成' : ''}
            </div>
          </div>
        ),
      },
      style: {
        borderRadius: 12,
        border: isPulsing
          ? '2px solid var(--brand)'
          : isDone
            ? '1.5px solid var(--success)'
            : '1px solid var(--brand-border)',
        background: isPulsing
          ? 'var(--brand-soft)'
          : isDone
            ? 'color-mix(in srgb, var(--success) 8%, var(--bg-surface))'
            : 'var(--bg-surface)',
        color: 'var(--ink-primary)',
        width: 224,
        boxShadow: isPulsing ? '0 0 0 4px var(--brand-soft)' : 'var(--shadow-xs)',
      },
    };
  });

  const edges: Edge[] = [];
  for (const [targetId, def] of Object.entries(graph)) {
    for (const [inputName, val] of Object.entries(def.inputs || {})) {
      if (Array.isArray(val) && val.length >= 2 && typeof val[0] === 'string' && graph[val[0]]) {
        edges.push({
          id: `e-${val[0]}-${targetId}-${inputName}`,
          source: val[0],
          target: targetId,
          type: 'smoothstep',
          label: PORT_LABELS[inputName] || inputName,
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          labelBgStyle: { fill: 'var(--bg-surface)', fillOpacity: 0.94, stroke: 'var(--border-hairline)', strokeWidth: 1 },
          labelStyle: { fontSize: 11, fontWeight: 600, fill: 'var(--ink-secondary)' },
          animated: true,
          style: { stroke: '#0c6b53', strokeWidth: 1.8 },
        });
      }
    }
  }
  return { nodes, edges };
}

interface WorkflowDraftPayload {
  name?: string;
  graph?: Record<string, ComfyNodeDef>;
  positions?: Record<string, { x: number; y: number }>;
}

function readWorkflowDraft(projectId: string): WorkflowDraftPayload | null {
  try {
    const raw = readDraftText(`workflow:${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkflowDraftPayload;
    if (parsed && parsed.graph && typeof parsed.graph === 'object' && !Array.isArray(parsed.graph) && Object.keys(parsed.graph).length > 0) {
      return parsed;
    }
  } catch {}
  return null;
}

export function WorkflowStudio({
  project,
  onRefresh,
  syncSeq = 0,
  active: _active = true,
}: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
  syncSeq?: number;
  active?: boolean;
}) {
  const { notify } = useToast();
  const { user } = useAuth();
  const { capabilitiesHealth } = useCapabilities();
  const { refreshTasks } = useActiveTasks();
  const { navigate } = useRouter();
  const initialDraft = useMemo(() => readWorkflowDraft(project.id), [project.id]);
  const [library, setLibrary] = useState<WorkflowLibraryItem[]>([]);
  const [viewMode, setViewMode] = useState<'canvas' | 'simple'>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 960 ? 'simple' : 'canvas',
  );
  const [workflowName, setWorkflowName] = useState(() => initialDraft?.name || 'SDXL 商业棚拍管线');
  const [graph, setGraph] = useState<Record<string, ComfyNodeDef>>(() => initialDraft?.graph || DEFAULT_SDXL_GRAPH);
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => Object.keys(initialDraft?.graph || DEFAULT_SDXL_GRAPH)[0] || '2');
  const [posVersion, setPosVersion] = useState(0);
  const [running, setRunning] = useState(false);
  const [nodePickerOpen, setNodePickerOpen] = useState(false);
  const [nodeQuery, setNodeQuery] = useState('');
  const [comfyGuideOpen, setComfyGuideOpen] = useState(false);
  const [simNodeId, setSimNodeId] = useState<string | null>(null);
  const [simCompletedIds, setSimCompletedIds] = useState<string[]>([]);
  const [simulating, setSimulating] = useState(false);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);

  const workflowTasks = useMemo(
    () =>
      [...(project.tasks || [])]
        .filter((t) => classifyTaskStudio(t) === 'workflow')
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)),
    [project.tasks],
  );
  const activeWorkflowTask = useMemo(() => workflowTasks.find((t) => isTaskActive(t.state)) || null, [workflowTasks]);
  const monitoredWorkflowTask = useMemo(() => {
    if (activeWorkflowTask) return activeWorkflowTask;
    const top = workflowTasks[0];
    if (!top || dismissedTaskId === top.id) return null;
    if (isTaskFailedState(top.state)) return top;
    if (top.state === 'done' && Date.now() - Date.parse(top.updatedAt || top.createdAt) < 60_000) return top;
    return null;
  }, [workflowTasks, activeWorkflowTask, dismissedTaskId]);

  const workflowOutputs = useMemo(() => {
    const comfyTaskAssetIds = new Set(workflowTasks.flatMap((t) => t.assetIds || []));
    return project.assets.filter(
      (a) => a.mime.startsWith('image/') && (a.metadata?.engine === 'comfy' || comfyTaskAssetIds.has(a.id)),
    );
  }, [project.assets, workflowTasks, syncSeq]);

  const liveActiveNodeId = activeWorkflowTask?.progress?.nodeId || simNodeId;
  const liveCompletedSet = useMemo(() => {
    const s = new Set<string>(simCompletedIds);
    for (const id of activeWorkflowTask?.progress?.completedNodeIds || []) s.add(String(id));
    for (const id of activeWorkflowTask?.progress?.cachedNodeIds || []) s.add(String(id));
    return s;
  }, [simCompletedIds, activeWorkflowTask?.progress]);

  const initialFlow = useMemo(
    () => comfyToFlow(initialDraft?.graph || DEFAULT_SDXL_GRAPH, null, undefined, '', initialDraft?.positions || {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [nodes, setNodes, onNodesChangeRaw] = useNodesState(initialFlow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialFlow.edges);
  const didMountGraphRef = useRef(false);
  const positionsRef = useRef<Record<string, { x: number; y: number }>>(
    Object.fromEntries(initialFlow.nodes.map((n) => [n.id, n.position])),
  );
  const workflowDraftDirtyRef = useRef(false);
  const workflowDraftTimerRef = useRef<number | null>(null);
  const workflowHydratedProjectRef = useRef<string>(project.id);
  const latestDraftRef = useRef({
    projectId: project.id,
    name: workflowName,
    graph,
  });
  latestDraftRef.current = { projectId: project.id, name: workflowName, graph };

  const flushWorkflowDraft = useCallback(() => {
    if (workflowDraftTimerRef.current !== null) {
      window.clearTimeout(workflowDraftTimerRef.current);
      workflowDraftTimerRef.current = null;
    }
    if (!workflowDraftDirtyRef.current) return;
    workflowDraftDirtyRef.current = false;
    const snap = latestDraftRef.current;
    try {
      writeDraftText(
        `workflow:${snap.projectId}`,
        JSON.stringify({
          name: snap.name,
          graph: snap.graph,
          positions: positionsRef.current,
        }),
      );
    } catch {}
  }, []);

  // Restore saved workflow graph & positions cleanly when switching projects
  useEffect(() => {
    if (workflowHydratedProjectRef.current === project.id) return;
    flushWorkflowDraft();
    workflowHydratedProjectRef.current = project.id;
    const saved = readWorkflowDraft(project.id);
    const nextGraph = saved?.graph || DEFAULT_SDXL_GRAPH;
    const nextName = saved?.name || 'SDXL 商业棚拍管线';
    const nextPositions = saved?.positions || {};
    positionsRef.current = { ...nextPositions };
    workflowDraftDirtyRef.current = false;
    setWorkflowName(nextName);
    setGraph(nextGraph);
    setSelectedNodeId(Object.keys(nextGraph)[0] || '2');
  }, [project.id, flushWorkflowDraft]);

  // Debounced 800ms local persistence for workflow edits & node drags
  const firstDraftRenderRef = useRef(true);
  useEffect(() => {
    if (firstDraftRenderRef.current) {
      firstDraftRenderRef.current = false;
      return;
    }
    workflowDraftDirtyRef.current = true;
    if (workflowDraftTimerRef.current !== null) window.clearTimeout(workflowDraftTimerRef.current);
    workflowDraftTimerRef.current = window.setTimeout(() => {
      workflowDraftTimerRef.current = null;
      flushWorkflowDraft();
    }, 800);
    return () => {
      if (workflowDraftTimerRef.current !== null) {
        window.clearTimeout(workflowDraftTimerRef.current);
        workflowDraftTimerRef.current = null;
      }
    };
  }, [project.id, workflowName, graph, posVersion, flushWorkflowDraft]);

  // Flush pending workflow edits on unmount or browser reload
  useEffect(() => {
    const onBeforeUnload = () => flushWorkflowDraft();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushWorkflowDraft();
    };
  }, [flushWorkflowDraft]);

  // Persist dragged node coordinates in positionsRef so parameter edits never reset canvas layout!
  const onNodesChange: typeof onNodesChangeRaw = useCallback(
    (changes) => {
      onNodesChangeRaw(changes);
      let moved = false;
      for (const ch of changes) {
        if (ch.type === 'position' && ch.position) {
          positionsRef.current[ch.id] = { x: ch.position.x, y: ch.position.y };
          moved = true;
        }
      }
      if (moved) setPosVersion((v) => v + 1);
    },
    [onNodesChangeRaw],
  );

  useEffect(() => {
    if (!didMountGraphRef.current) {
      didMountGraphRef.current = true;
      return;
    }
    const next = comfyToFlow(
      graph,
      liveActiveNodeId,
      liveCompletedSet,
      activeWorkflowTask ? '算力执行中…' : '演练中…',
      positionsRef.current,
    );
    for (const n of next.nodes) {
      if (!positionsRef.current[n.id]) positionsRef.current[n.id] = n.position;
    }
    setNodes(next.nodes);
    setEdges(next.edges);
  }, [graph, liveActiveNodeId, liveCompletedSet, activeWorkflowTask, setNodes, setEdges]);

  const loadLibrary = useCallback(async () => {
    try {
      const res = await api.listWorkflows();
      setLibrary(res.items || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const updateNodeInput = (nodeId: string, key: string, value: unknown) => {
    setGraph((prev) => ({
      ...prev,
      [nodeId]: {
        ...prev[nodeId],
        inputs: {
          ...prev[nodeId].inputs,
          [key]: value,
        },
      },
    }));
  };

  const comfyConfigured = Boolean(capabilitiesHealth?.comfyReady);

  const runDrySimulation = async () => {
    setComfyGuideOpen(false);
    if (simulating) return;
    setSimulating(true);
    setSimCompletedIds([]);
    const ids = Object.keys(graph);
    notify({ tone: 'info', title: '开始零积分可视化模拟演练（不会调用显卡或扣除积分）' });
    const done: string[] = [];
    for (const nid of ids) {
      setSimNodeId(nid);
      setSelectedNodeId(nid);
      await new Promise((r) => window.setTimeout(r, 420));
      done.push(nid);
      setSimCompletedIds([...done]);
    }
    setSimNodeId(null);
    setSimulating(false);
    notify({ tone: 'success', title: `拓扑演练通过（共 ${ids.length} 个节点）— 接入 ComfyUI 后即可真机出图` });
  };

  const handleRun = async () => {
    if (!comfyConfigured) {
      setComfyGuideOpen(true);
      return;
    }
    setRunning(true);
    try {
      setDismissedTaskId(null);
      await api.sendMessage(project.id, {
        content: `运行工作流：${workflowName}`,
        mode: 'comfy',
        options: { workflow: graph, workflowName, sourceStudio: 'workflow' },
      });
      notify({ tone: 'success', title: `工作流「${workflowName}」已提交至 ComfyUI 执行队列` });
      await Promise.all([onRefresh(), refreshTasks()]);
    } catch (err) {
      notify({ tone: 'error', title: '执行工作流失败', description: (err as Error).message });
    } finally {
      setRunning(false);
    }
  };

  const handleSaveToLib = async () => {
    try {
      await api.saveWorkflow({
        name: workflowName,
        packet: { prompt: graph, positions: positionsRef.current, bindings: {}, files: [] },
        metadata: {},
      });
      notify({ tone: 'success', title: `已保存「${workflowName}」到永久工作流库` });
      loadLibrary();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, ComfyNodeDef>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        positionsRef.current = {};
        setGraph(parsed);
        setWorkflowName(file.name.replace(/\.json$/i, ''));
        setSelectedNodeId(Object.keys(parsed)[0] || '');
        notify({ tone: 'success', title: `已导入工作流（${Object.keys(parsed).length} 个节点）` });
      }
    } catch {
      notify({ tone: 'error', title: 'JSON 格式无效，请导入 ComfyUI API JSON' });
    }
  };

  const onConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target) return;
      const srcId = conn.source;
      const tgtId = conn.target;
      const curGraph = graphRef.current;
      const targetSnapshot = curGraph[tgtId];
      if (!targetSnapshot) return;
      const assignedSlot = inferInputSlot(curGraph[srcId], targetSnapshot, srcId);
      setGraph((prev) => {
        const targetDef = prev[tgtId];
        if (!targetDef) return prev;
        return {
          ...prev,
          [tgtId]: {
            ...targetDef,
            inputs: {
              ...targetDef.inputs,
              [assignedSlot]: [srcId, 0],
            },
          },
        };
      });
      setEdges((eds) =>
        addEdge(
          {
            ...conn,
            type: 'smoothstep',
            animated: true,
            label: PORT_LABELS[assignedSlot] || assignedSlot || undefined,
            style: { stroke: '#0c6b53', strokeWidth: 2 },
          },
          eds,
        ),
      );
      notify({ tone: 'info', title: `已写入节点连线 #${srcId} → #${tgtId}${assignedSlot ? ` (${PORT_LABELS[assignedSlot] || assignedSlot})` : ''}` });
    },
    [setEdges, notify],
  );

  const onEdgesDelete = useCallback((deleted: Edge[]) => {
    if (!deleted.length) return;
    setGraph((prev) => {
      const next = { ...prev };
      for (const edge of deleted) {
        const tgt = next[edge.target];
        if (!tgt?.inputs) continue;
        const nextInputs = { ...tgt.inputs };
        for (const [k, v] of Object.entries(nextInputs)) {
          if (Array.isArray(v) && String(v[0]) === String(edge.source)) {
            delete nextInputs[k];
          }
        }
        next[edge.target] = { ...tgt, inputs: nextInputs };
      }
      return next;
    });
  }, []);

  const deleteNodeById = (nodeId: string) => {
    if (!graph[nodeId]) return;
    setGraph((prev) => {
      const next: Record<string, ComfyNodeDef> = {};
      for (const [id, def] of Object.entries(prev)) {
        if (id === nodeId) continue;
        const cleanInputs: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(def.inputs || {})) {
          if (Array.isArray(v) && String(v[0]) === nodeId) continue;
          cleanInputs[k] = v;
        }
        next[id] = { ...def, inputs: cleanInputs };
      }
      return next;
    });
    delete positionsRef.current[nodeId];
    const remaining = Object.keys(graph).filter((id) => id !== nodeId);
    setSelectedNodeId(remaining[0] || '');
    notify({ tone: 'info', title: `已删除节点 #${nodeId} 并清理关联连线` });
  };

  const addNodeFromCatalog = (tpl: (typeof NODE_CATALOG)[number]) => {
    const existingNums = Object.keys(graph)
      .map((k) => Number(k))
      .filter((n) => Number.isFinite(n));
    const nextId = String((existingNums.length ? Math.max(...existingNums) : 0) + 1);
    setGraph((prev) => ({
      ...prev,
      [nextId]: {
        class_type: tpl.class_type,
        inputs: { ...tpl.inputs },
        _meta: { title: `${tpl.title} #${nextId}` },
      },
    }));
    setSelectedNodeId(nextId);
    setNodePickerOpen(false);
    notify({ tone: 'success', title: `已添加节点「${tpl.title}」(#${nextId})` });
  };

  const handleAutoLayout = () => {
    positionsRef.current = {};
    const next = comfyToFlow(graph, liveActiveNodeId, liveCompletedSet, activeWorkflowTask ? '算力执行中…' : '演练中…');
    for (const n of next.nodes) positionsRef.current[n.id] = n.position;
    setNodes(next.nodes);
    setEdges(next.edges);
    notify({ tone: 'info', title: '已按拓扑列自动整理画布排版' });
  };

  const selectedNode = graph[selectedNodeId];

  return (
    <div className="ms-wf-root">
      {/* SINGLE Clean Unified Toolbar (eliminates the old 5-toolbar 240px stack!) */}
      <div className="ms-wf-toolbar" tabIndex={0} role="toolbar" aria-label="工作流工具栏">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="ms-input"
            style={{ width: 'min(200px, 52vw)', minBlockSize: 34, fontWeight: 700, flex: '0 0 auto' }}
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            aria-label="工作流名称"
          />
          <select
            className="ms-select"
            style={{ width: 'auto', minBlockSize: 34 }}
            aria-label="切换内置工作流预设"
            value=""
            onChange={async (e) => {
              const val = e.target.value;
              if (val in PRESET_PIPELINES) {
                const preset = PRESET_PIPELINES[val];
                positionsRef.current = {};
                setGraph(preset.graph);
                setWorkflowName(preset.name);
                setSelectedNodeId(Object.keys(preset.graph)[0] || '');
                return;
              }
              if (val) {
                try {
                  const full = await api.getWorkflow(val);
                  if (full.packet?.prompt) {
                    positionsRef.current = (full.packet.positions as Record<string, { x: number; y: number }>) || {};
                    setGraph(full.packet.prompt as Record<string, ComfyNodeDef>);
                    setWorkflowName(full.name);
                    setSelectedNodeId(Object.keys(full.packet.prompt)[0] || '');
                  }
                } catch (err) {
                  notify({ tone: 'error', title: '加载工作流失败', description: (err as Error).message });
                }
              }
            }}
          >
            <option value="">切换预设模板…</option>
            <optgroup label="内置旗舰预设">
              <option value="sdxl">SDXL 商业棚拍管线</option>
              <option value="img2img">图生图风格重绘管线</option>
              <option value="upscale">高清 2× 超分细节修复</option>
            </optgroup>
            {library.length > 0 && (
              <optgroup label="我的工作流库">
                {library.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.nodeCount} 节点)
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <SegmentedTabs
            ariaLabel="切换工作流视图模式"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'canvas', label: '专业节点画布', icon: <WorkflowIcon size={14} /> },
              { value: 'simple', label: '极简表单模式', icon: <Sliders size={14} /> },
            ]}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" onClick={() => setNodePickerOpen(true)}>
            <Plus size={14} /> 添加节点
          </Button>
          <Button size="sm" variant="secondary" onClick={handleAutoLayout} title="自动整齐排版">
            <LayoutGrid size={14} /> 整理
          </Button>
          <label className="ms-btn ms-btn-secondary ms-btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> 导入流程
            <input type="file" accept=".json" hidden onChange={(e) => handleImportJson(e.target.files?.[0] || null)} />
          </label>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const blob = new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${workflowName}.json`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            <Download size={14} /> 导出流程
          </Button>
          <Button size="sm" variant="secondary" onClick={handleSaveToLib}>
            <Save size={14} /> 存入库
          </Button>
          <Button size="sm" variant="primary" disabled={running || simulating} onClick={handleRun}>
            <Play size={14} /> {simulating ? '模拟演练中…' : running ? '提交中…' : comfyConfigured ? '运行工作流 (20 积分)' : '免费模拟演练'}
          </Button>
        </div>
      </div>

      {monitoredWorkflowTask && (
        <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border-hairline)', background: 'var(--bg-subtle)' }}>
          <StudioTaskMonitor
            task={monitoredWorkflowTask}
            studioLabel="节点工作流"
            onStop={async (tid) => {
              await api.stopTask(project.id, tid);
              await Promise.all([onRefresh(), refreshTasks()]);
            }}
            onRetry={async (tid) => {
              setDismissedTaskId(null);
              await api.retryTask(project.id, tid);
              await Promise.all([onRefresh(), refreshTasks()]);
            }}
            onOpenSettings={() =>
              user?.role === 'admin'
                ? navigate({ page: 'admin', section: 'models' })
                : navigate({ page: 'settings', section: 'byok' })
            }
            onDismiss={() => setDismissedTaskId(monitoredWorkflowTask.id)}
            onPrimaryAction={
              monitoredWorkflowTask.state === 'done' && monitoredWorkflowTask.assetIds?.[0]
                ? () => {
                    setStudioHandoff({
                      projectId: project.id,
                      target: 'image',
                      assetId: monitoredWorkflowTask.assetIds[monitoredWorkflowTask.assetIds.length - 1],
                    });
                    navigate({ page: 'studio', projectId: project.id, studio: 'image' });
                  }
                : undefined
            }
            primaryActionLabel="在图像暗房查看成片"
          />
        </div>
      )}

      {!comfyConfigured && (
        <div className="ms-studio-notice" style={{ margin: '8px 14px 0' }} role="status">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <AlertTriangle size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} />
            {capabilitiesHealth?.renderHealth?.state==='unavailable'?'暂时无法连接渲染服务。':capabilitiesHealth?.renderHealth?.state==='incomplete'?'渲染服务缺少内置模板需要的节点或模型。':'暂未接入渲染服务。'}可继续编辑、导出或免费演练。
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              user?.role === 'admin'
                ? navigate({ page: 'admin', section: 'models' })
                : navigate({ page: 'settings', section: 'byok' })
            }
          >
            <Settings size={13} /> 配置算力服务
          </Button>
        </div>
      )}

      {/* Body: Full-Bleed XYFlow Canvas + Inspector OR Simple Parameter Form */}
      <div className={`ms-wf-body ${viewMode === 'simple' ? 'is-simple' : ''}`}>
        {viewMode === 'canvas' ? (
          <>
            <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 460 }}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onEdgesDelete={onEdgesDelete}
                onConnect={onConnect}
                onNodeClick={(_, n) => setSelectedNodeId(n.id)}
                fitView
                proOptions={{ hideAttribution: true }}
              >
                <Background gap={20} size={1} />
                <MiniMap
                  pannable
                  zoomable
                  nodeColor="#0c6b53"
                  maskColor="rgba(12, 107, 83, 0.08)"
                />
                <Controls />
              </ReactFlow>
            </div>

            <aside
              aria-label="节点参数检查器"
              style={{
                borderInlineStart: '1px solid var(--border-hairline)',
                background: 'var(--bg-surface)',
                padding: 16,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {selectedNode ? (
                <>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Badge tone="brand">节点 #{selectedNodeId}</Badge>
                      {Object.keys(graph).length > 1 && (
                        <Button size="sm" variant="danger" onClick={() => deleteNodeById(selectedNodeId)}>
                          <Trash2 size={12} /> 删除节点
                        </Button>
                      )}
                    </div>
                    <h2 style={{ margin: '8px 0 2px', fontSize: '1rem' }}>
                      {selectedNode._meta?.title || selectedNode.class_type}
                    </h2>
                    <div className="ms-hint">{selectedNode.class_type}</div>
                  </div>
                  {Object.entries(selectedNode.inputs || {}).map(([k, val]) => {
                    if (Array.isArray(val)) {
                      return (
                        <div key={k} className="ms-card" style={{ padding: '8px 10px', fontSize: '0.82rem' }}>
                          <strong>{PORT_LABELS[k] || k}</strong> ← 链接自节点 #{String(val[0])}
                        </div>
                      );
                    }
                    const isPromptKey = /text|prompt|positive|negative|caption/i.test(k);
                    const isLong = isPromptKey || (typeof val === 'string' && val.length > 36);
                    return (
                      <div key={k} className="ms-field">
                        <label className="ms-label" htmlFor={`wf-${selectedNodeId}-${k}`}>
                          <span>{PARAM_LABELS[k] || k}</span>
                          {PARAM_LABELS[k] && <span className="ms-hint" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>{k}</span>}
                        </label>
                        {isLong ? (
                          <textarea
                            id={`wf-${selectedNodeId}-${k}`}
                            className="ms-textarea"
                            rows={4}
                            value={String(val ?? '')}
                            onChange={(e) => updateNodeInput(selectedNodeId, k, e.target.value)}
                          />
                        ) : (
                          <input
                            id={`wf-${selectedNodeId}-${k}`}
                            className="ms-input"
                            type={typeof val === 'number' ? 'number' : 'text'}
                            value={String(val ?? '')}
                            onChange={(e) =>
                              updateNodeInput(
                                selectedNodeId,
                                k,
                                typeof val === 'number' ? Number(e.target.value) : e.target.value,
                              )
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="ms-hint">点击左侧画布中的任意节点以检查或修改其输入参数。</div>
              )}
            </aside>
          </>
        ) : (
          /* Simple Form Mode — Human-Readable First, Technical Knobs Collapsed */
          <div style={{ overflowY: 'auto', padding: 20 }}>
            <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: '1.05rem' }}>极简创作表单</h2>
                  <Badge tone="brand">{comfyConfigured ? '运行20 积分 / 次' : '免费模拟演练模式'}</Badge>
                </div>
                <p className="ms-hint" style={{ margin: 0 }}>
                  只需填写你想要的画面描述和尺寸，复杂专业参数已为你自动配好并折叠收起。
                </p>
                {(() => {
                  const BASIC_KEYS = new Set(['text', 'prompt', 'positive', 'negative', 'width', 'height', 'steps']);
                  const basicItems: Array<{ nid: string; title: string; key: string; val: unknown }> = [];
                  const advancedItems: Array<{ nid: string; title: string; key: string; val: unknown }> = [];
                  for (const [nid, def] of Object.entries(graph)) {
                    const nodeTitle = def._meta?.title || def.class_type;
                    for (const [k, v] of Object.entries(def.inputs || {})) {
                      if (Array.isArray(v)) continue;
                      if (BASIC_KEYS.has(k.toLowerCase())) {
                        basicItems.push({ nid, title: nodeTitle, key: k, val: v });
                      } else {
                        advancedItems.push({ nid, title: nodeTitle, key: k, val: v });
                      }
                    }
                  }
                  const friendlyLabel = (item: { title: string; key: string }) => {
                    const k = item.key.toLowerCase();
                    if (k === 'text' || k === 'prompt') {
                      return /负|反|negative/i.test(item.title) ? '不想出现的元素（选填）' : '画面描述（你想画什么）';
                    }
                    if (k === 'width') return '画面宽度（像素）';
                    if (k === 'height') return '画面高度（像素）';
                    if (k === 'steps') return '精绘精细度（步数，推荐 20–30）';
                    return PARAM_LABELS[item.key] || item.key;
                  };
                  return (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {basicItems.map((item) => {
                          const isLong = typeof item.val === 'string' && (item.val.length > 32 || /text|prompt|positive|negative/i.test(item.key));
                          return (
                            <div key={`${item.nid}-${item.key}`} className="ms-field">
                              <label className="ms-label" htmlFor={`sf-${item.nid}-${item.key}`}>
                                <span>{friendlyLabel(item)}</span>
                              </label>
                              {isLong ? (
                                <textarea
                                  id={`sf-${item.nid}-${item.key}`}
                                  className="ms-textarea"
                                  rows={3}
                                  value={String(item.val ?? '')}
                                  onChange={(e) => updateNodeInput(item.nid, item.key, e.target.value)}
                                />
                              ) : (
                                <input
                                  id={`sf-${item.nid}-${item.key}`}
                                  className="ms-input"
                                  type={typeof item.val === 'number' ? 'number' : 'text'}
                                  value={String(item.val ?? '')}
                                  onChange={(e) =>
                                    updateNodeInput(item.nid, item.key, typeof item.val === 'number' ? Number(e.target.value) : e.target.value)
                                  }
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {advancedItems.length > 0 && (
                        <details style={{ paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
                          <summary style={{ cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                            展开专业进阶参数（{advancedItems.length} 项，普通创作无需修改）
                          </summary>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 12 }}>
                            {advancedItems.map((item) => (
                              <div key={`${item.nid}-${item.key}`} className="ms-field">
                                <label className="ms-label" htmlFor={`sf-adv-${item.nid}-${item.key}`}>
                                  <span>{PARAM_LABELS[item.key] || item.key}</span>
                                </label>
                                <input
                                  id={`sf-adv-${item.nid}-${item.key}`}
                                  className="ms-input"
                                  type={typeof item.val === 'number' ? 'number' : 'text'}
                                  value={String(item.val ?? '')}
                                  onChange={(e) =>
                                    updateNodeInput(item.nid, item.key, typeof item.val === 'number' ? Number(e.target.value) : e.target.value)
                                  }
                                />
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Workflow Output Strip (Auto-synced when ComfyUI finishes) */}
      {workflowOutputs.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 14px',
            borderTop: '1px solid var(--border-hairline)',
            background: 'var(--bg-surface)',
            overflowX: 'auto',
          }}
        >
          <span className="ms-hint" style={{ flexShrink: 0, fontWeight: 600 }}>工作流成片 ({workflowOutputs.length})</span>
          {workflowOutputs.slice(-6).reverse().map((asset) => (
            <div
              key={asset.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 8px 4px 4px',
                borderRadius: 10,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-subtle)',
                flexShrink: 0,
              }}
            >
              <img
                src={`/api/projects/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(asset.id)}/thumb?w=120`}
                alt={asset.name}
                style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 6 }}
              />
              <div style={{ display: 'flex', gap: 4 }}>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStudioHandoff({ projectId: project.id, target: 'image', assetId: asset.id });
                    navigate({ page: 'studio', projectId: project.id, studio: 'image' });
                  }}
                >
                  <ImageIcon size={12} /> 暗房
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await pinAssetToProjectCanvas(project.id, asset);
                    notify({
                      tone: 'success',
                      title: '已贴入灵感白板',
                      actionLabel: '查看白板',
                      onAction: () => navigate({ page: 'studio', projectId: project.id, studio: 'canvas' }),
                    });
                  }}
                >
                  <LayoutDashboard size={12} /> 白板
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Node Picker Modal */}
      <Modal
        open={nodePickerOpen}
        onOpenChange={setNodePickerOpen}
        title="添加工作流节点"
        description="按类别搜索并添加常用 ComfyUI 节点至当前画布"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            className="ms-input"
            value={nodeQuery}
            onChange={(e) => setNodeQuery(e.target.value)}
            placeholder="搜索节点名称或类型（如 LoRA、采样器、超分）…"
            aria-label="搜索节点"
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
            {NODE_CATALOG.filter((n) => {
              const q = nodeQuery.trim().toLowerCase();
              if (!q) return true;
              return `${n.category} ${n.title} ${n.class_type} ${n.desc}`.toLowerCase().includes(q);
            }).map((tpl) => (
              <button
                key={`${tpl.class_type}-${tpl.title}`}
                type="button"
                className="ms-card ms-card-interactive"
                style={{ padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4 }}
                onClick={() => addNodeFromCatalog(tpl)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.86rem' }}>{tpl.title}</strong>
                  <Badge tone="brand">{tpl.category}</Badge>
                </div>
                <span className="ms-hint" style={{ fontSize: '0.74rem' }}>{tpl.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Honest ComfyUI Unconfigured Guidance + Dry-Run Modal */}
      <Modal
        open={comfyGuideOpen}
        onOpenChange={setComfyGuideOpen}
        title="当前无法使用真实渲染"
        description="可以检查渲染服务，或先免费演练。演练只检查节点连接，不会生成图片。"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ms-card" style={{ padding: 12, background: 'var(--bg-subtle)', fontSize: '0.84rem', lineHeight: 1.6 }}>
            • <strong>真机渲染</strong>：支持接入本地 `http://127.0.0.1:8188` 或云端 ComfyUI 地址，运行结果自动沉淀至本项目资产库。<br />
            • <strong>模拟演练</strong>：不消耗任何积分，按拓扑顺序高亮校验当前 {Object.keys(graph).length} 个节点的连线路径。
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={runDrySimulation}>
              <Sparkles size={14} /> 零积分模拟演练
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setComfyGuideOpen(false);
                if (user?.role === 'admin') navigate({ page: 'admin', section: 'models' });
                else navigate({ page: 'settings', section: 'byok' });
              }}
            >
              <Settings size={14} /> 去配置 ComfyUI 服务
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
