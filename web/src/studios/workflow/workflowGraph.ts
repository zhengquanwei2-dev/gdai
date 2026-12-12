import { request } from '../../core/api';
import type { TaskItem } from '../../core/types';

export type ComfyNodeDef = {
  class_type: string;
  inputs: Record<string, unknown>;
  _meta?: { title?: string };
};

export type WorkflowGraph = Record<string, ComfyNodeDef>;
export type WorkflowRecipe = {
  workflow: WorkflowGraph;
  referenceNodes: Record<string, string>;
  workflowName: string;
};

export type WorkflowIssue = { nodeId: string | null; input: string | null; message: string };

export function preflight(graph: WorkflowGraph) {
  return request<{ valid: boolean; order: string[]; issues: WorkflowIssue[] }>('/api/workflows/preflight', {
    method: 'POST',
    body: { graph },
  });
}

export function readRecipe(projectId: string, taskId: string) {
  return request<WorkflowRecipe>(
    `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/workflow-recipe`,
  );
}

export function isGraph(value: unknown): value is WorkflowGraph {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.length <= 400 && entries.every(([id, node]) => (
    /^[\w.:-]{1,120}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id) &&
    typeof node?.class_type === 'string' && node.class_type.trim() &&
    node.inputs && typeof node.inputs === 'object' && !Array.isArray(node.inputs) &&
    (node._meta?.title == null || typeof node._meta.title === 'string')
  ));
}

export function taskNodeId(task: TaskItem | null) {
  if (!task || task.state === 'done') return null;
  const reported = task.message?.match(/(?:节点|node)\s*#\s*([\w.:-]+)/i)?.[1];
  return (task.state === 'failed' && reported) || task.progress?.nodeId || null;
}

export function isImageInput(node: ComfyNodeDef) {
  return node.class_type === 'LoadImage' || node.class_type === 'LoadImageMask';
}

function isOutput(node: ComfyNodeDef) {
  return ['SaveImage', 'PreviewImage', 'Image Saver Simple'].includes(node.class_type) || node._meta?.title === 'output_image';
}

function upstreamIds(node: ComfyNodeDef) {
  return Object.values(node.inputs)
    .filter((value): value is [string, number] => Array.isArray(value) && value.length === 2 && typeof value[0] === 'string')
    .map(([source]) => source);
}

// Keep IDs stable for ComfyUI's cache. Only the nearest reachable output and
// its dependencies belong in a retry, even on graphs with multiple outputs.
export function retryBranch(graph: WorkflowGraph, failedId: string, bindings: Record<string, string>) {
  if (!Object.hasOwn(graph, failedId)) return null;
  const downstream = new Map<string, string[]>();
  for (const [id, node] of Object.entries(graph)) {
    for (const parent of upstreamIds(node)) {
      if (!downstream.has(parent)) downstream.set(parent, []);
      downstream.get(parent)!.push(id);
    }
  }
  const reachable = new Set([failedId]);
  let output = '';
  for (const id of reachable) {
    if (isOutput(graph[id])) {
      output = id;
      break;
    }
    for (const child of downstream.get(id) || []) reachable.add(child);
  }
  if (!output) return null;
  const needed = new Set([output]);
  for (const id of needed) {
    if (!Object.hasOwn(graph, id)) return null;
    for (const parent of upstreamIds(graph[id])) needed.add(parent);
  }
  return {
    graph: Object.fromEntries(Object.entries(graph).filter(([id]) => needed.has(id))),
    bindings: Object.fromEntries(Object.entries(bindings).filter(([id]) => needed.has(id))),
    output,
  };
}
