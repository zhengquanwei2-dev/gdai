const percentOf = (value, ceiling = 100) => typeof value === 'number' && Number.isFinite(value)
  ? Math.max(0, Math.min(ceiling, Math.floor(value))) : null;

// Keep the task's status visible when switching canvases, but never mark a
// node in another workflow merely because its local node ID happens to match.
export function workflowProgress(job, { workflowId, taskWorkflowId = '', graph = {} } = {}) {
  const p = job?.progress || {};
  const owner = job?.imageRequest?.workflowId || taskWorkflowId;
  const matchesWorkflow = !!(job && workflowId && owner === workflowId);
  const running = !!job && ['queued', 'running'].includes(job.state);
  const connected = p.connected !== false;
  const phase = job?.state === 'done' ? 'done'
    : job?.stopping ? 'stopping'
    : job && !running ? job.state
    : p.phase || (job?.state === 'queued' ? 'queued' : 'waiting');
  const active = running && !job.stopping && phase === 'running' && connected;
  const candidate = String(p.nodeId || '');
  const hasNode = matchesWorkflow && Object.hasOwn(graph || {}, candidate);
  const nodeId = active && hasNode ? candidate : '';
  const failedNodeId = (phase === 'failed' || p.phase === 'failed') && hasNode ? candidate : '';
  const filterNodes = (values) => matchesWorkflow && Array.isArray(values)
    ? [...new Set(values.map(String))].filter(id => Object.hasOwn(graph || {}, id)) : [];
  const completedNodeIds = filterNodes(p.completedNodeIds);
  const cachedNodeIds = filterNodes(p.cachedNodeIds);
  let percent = job?.state === 'done' ? 100 : percentOf(p.percent, 99);
  if (percent === null && phase === 'queued') percent = 0;
  let nodePercent = percentOf(p.nodePercent);
  if (nodePercent === null && typeof p.current === 'number' && typeof p.total === 'number' && p.total > 0)
    nodePercent = percentOf(p.current / p.total * 100);
  if (!nodeId) nodePercent = null;
  const title = hasNode ? graph[candidate]?._meta?.title || graph[candidate]?.class_type || candidate : '';
  const nodeLabel = nodeId
    ? title + (nodePercent !== null ? ' · ' + nodePercent + '%' : ' · 处理中')
    : failedNodeId ? title + ' · 执行失败' : '';
  const estimated = job?.state !== 'done' && percent !== null && percent > 0;
  const percentLabel = percent === null ? '等待进度回报'
    : '整体 ' + percent + '%' + (estimated ? '（按节点估算）' : '');
  const message = !connected && running
    ? '实时节点连接暂时中断，正在重连；结果仍会自动检查'
    : phase === 'saving' ? '节点已执行完成，正在收取并保存结果'
    : job?.message || (phase === 'queued' ? '等待执行' : '');
  return {
    visible: !!job, matchesWorkflow, active, nodeId, failedNodeId,
    completedNodeIds, cachedNodeIds, percent, percentLabel, nodePercent,
    nodeLabel, message, phase, estimated, connected,
    completedNodes: Number.isFinite(p.completedNodes) ? Math.max(0, p.completedNodes) : completedNodeIds.length,
    totalNodes: Number.isFinite(p.totalNodes) ? Math.max(0, p.totalNodes) : 0,
  };
}
