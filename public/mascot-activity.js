// Captions are selected from public lifecycle events. No prompt, model output,
// plugin name, project path or provider error is interpolated into the mascot.
const posture = {
  idle: 'idle', typing: 'typing', queued: 'waiting', thinking: 'waiting',
  speaking: 'working', tool: 'working', coding: 'working', painting: 'working',
  wiring: 'working', success: 'success', failure: 'failure', stopped: 'idle', review: 'review',
};
const cue = (scene, label, detail) => ({ scene, state: posture[scene], label, detail });
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const activeWorkflow = new Set(['preparing', 'resources', 'planning', 'nodes']);

function workflow(a) {
  switch (a.phase) {
    case 'preparing': return cue('thinking', '准备搭建工作流', '收到需求，准备读取节点和模型清单。');
    case 'resources': return cue('thinking', '正在查点资源', '先翻工具箱，看看有哪些节点和模型。');
    case 'planning': return cue('thinking', '正在设计工作流', '先排好搭建顺序，节点会逐个出现在画布上。');
    case 'nodes': return cue('wiring', '正在搭建画布', count(a.count) && a.count > 0 ? '画布上已有 ' + a.count + ' 个节点。' : '画布已展开，等第一个节点就位。');
    case 'checked': return cue('success', '工作流草稿就绪', '这张图还没运行，可以先检查节点和连线。');
    case 'missing': return cue('review', '工作流需要核对', count(a.count) && a.count > 0 ? '有 ' + a.count + ' 项需要处理，详情在画布下方。' : '先看看画布下方列出的待处理事项。');
    case 'cancelled': return cue('stopped', '已取消搭建', '原来的画布没有改动。');
    case 'failure': return cue('failure', '工作流未搭建完成', '原来的画布没有改动，具体原因在工作流助手里。');
    default: return null;
  }
}

function programming(label) {
  for (const [pattern, title, detail] of [
    [/^列出项目文件(?:\s|$)/, '正在清点文件', '先看看项目抽屉里有什么。'],
    [/^读取文件(?:\s|$)/, '正在读代码', '翻到源码这一页。'],
    [/^写入文件(?:\s|$)/, '正在写代码', '键盘开工，改动正写进项目文件。'],
    [/^移除文件(?:\s|$)/, '正在移除文件', '编码助手正在执行文件操作。'],
    [/^运行 JavaScript 断言(?:\s|$)/, '正在测试代码', '让刚写好的代码过一道检查。'],
    [/^正在保存项目文件$/, '正在保存代码', '改动正在写入项目。'],
    [/^正在下载并校验 OpenHands 编码服务$|^正在启动此项目的 OpenHands$/, '正在启动编码助手', '工具准备好后才会处理代码。'],
  ]) if (pattern.test(label)) return cue('coding', title, detail);
  return cue('coding', '正在处理代码', '编码助手正在处理这个项目。');
}

function running(t) {
  if (t.stopping) return cue('stopped', '正在停止任务', '已收到停止请求，正在等当前操作收尾。');
  if (t.state === 'queued' || t.step === 'queued') return cue('queued', '任务在排队', '票拿好了，等工作台叫号。');
  if (t.step === 'speech' || t.requestedMode === 'speech') return cue('thinking', '正在生成配音', '语音服务正在合成这段文案，生成状态以服务反馈为准。');
  // The latest status belongs to this invocation. Old tool steps and old model
  // output may still be in its checkpoint after a retry or another tool round.
  const last = typeof t.message === 'string' ? t.message : (Array.isArray(t.steps) ? t.steps.at(-1)?.label : '') || '';
  if (/^(?:正在调用 |调用插件(?:\s|$))/.test(last)) return cue('tool', '正在调用工具', '扳手出勤，等工具送回结果。');
  if (t.step === 'code') return programming(last);
  if (t.step === 'image') {
    if (last === '图片已保存，可以继续使用') return cue('painting', '图片已保存', '本轮结果已放进项目。');
    return cue('painting', '正在生成图片', '画笔上岗，等图像服务交回作品。');
  }
  if (t.step === 'comfy') {
    if (last === '图片已保存，可以继续使用') return cue('wiring', '工作流结果已保存', '图片已放进项目。');
    const p = t.progress;
    if (p && count(p.current) && count(p.total) && p.total > 0 && p.current <= p.total) return cue('wiring', '正在运行工作流', '当前节点：' + p.current + ' / ' + p.total + ' 步。');
    return cue('wiring', '正在运行工作流', '已进入工作流执行阶段，按节点反馈更新。');
  }
  if (['chat', 'planning', 'plan'].includes(t.step)) {
    const round = Array.isArray(t.modelObservation?.rounds) ? t.modelObservation.rounds.at(-1) : null;
    if (round?.phase === 'reply' && round.status === 'running' && Number.isFinite(round.firstTextAt)) return cue('speaking', '正在回复', '文字到啦，回答正在逐段出现。');
    // A prior round may have emitted words before requesting a tool. Do not
    // confuse that partial text with the first token of the next round.
    if (round?.phase === 'reply' && round.status === 'done' && round.finishReason !== 'tool_calls') return cue('thinking', '正在整理答复', '模型已返回结果，正在整理。');
    if (/^工具(?:已完成|返回错误) /.test(last)) return cue('thinking', '正在整理工具反馈', '工具已返回，正在等模型继续。');
    if (!round && last === '正在回复' && typeof t.partial === 'string' && t.partial.length) return cue('speaking', '正在回复', '文字到啦，回答正在逐段出现。');
    if (round?.phase === 'reply' && round.status === 'running') return cue('thinking', '正在等模型回复', '天线竖好，等这一轮的第一段文字。');
    if (t.step !== 'chat') return cue('thinking', '正在理解需求', '正在判断如何处理这次需求。');
    return cue('thinking', '正在准备答复', '整理好本轮消息，再请模型接话。');
  }
  return cue('thinking', '任务进行中', '等待工作台报告下一步。');
}

export function describeActivity({ task, typing = false, activity = null } = {}) {
  const local = activity?.kind === 'workflow' ? workflow(activity) : null;
  if (local && activeWorkflow.has(activity.phase)) return local;
  if (task?.state === 'running' || task?.state === 'queued') return running(task);
  if (local) return local;
  if (task?.state === 'uncertain') return cue('review', '结果待核对', '先核对上游结果，避免重复提交。');
  if (typing) return cue('typing', '等你发来', '天线朝你，按发送再开工。');
  switch (task?.state) {
    case 'done': return cue('success', '任务已完成', '收工！结果可以查看了。');
    case 'failed': return cue('failure', '任务未完成', '可在执行记录里查看原因。');
    case 'stopped': case 'cancelled': return cue('stopped', '任务已停止', '可在任务记录里查看停止前的进度。');
    default: return cue('idle', '小枢待命', '天线立好了，随时听你安排。');
  }
}

// A workspace reports only its own work. Auto-routed jobs use their actual
// executing step or saved result kind once the original request says "auto".
export function selectWorkspaceTask(project, view = 'chat', conversationId = project?.id) {
  if (!project) return undefined;
  const active = task => ['running', 'queued'].includes(task?.state);
  if (view === 'speech') {
    const tasks = [...(project.speechTasks || [])].sort((a,b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const task = [...tasks].reverse().find(active) || tasks.at(-1);
    return task && { ...task, step: 'speech', requestedMode: 'speech', characterSpeechTask: true };
  }
  const kind = task => {
    if (['image', 'comfy', 'code', 'chat', 'speech'].includes(task.step)) return task.step;
    if (task.versionId || task.legacyVersion || task.requestedMode === 'code') return 'code';
    if (['image','comfy','chat'].includes(task.requestedMode)) return task.requestedMode;
    const assets = (project.assets || []).filter(asset => task.assetIds?.includes(asset.id));
    if (assets.some(asset => asset.metadata?.engine === 'comfy')) return 'comfy';
    if (assets.some(asset => asset.mime?.startsWith('image/'))) return 'image';
    return 'chat';
  };
  const expected = {image:'image',workflow:'comfy',code:'code',chat:'chat'}[view];
  const tasks = (project.tasks || []).filter(task => (kind(task) === expected || view==='chat'&&task.requestedMode==='auto') && (view !== 'chat' || (task.conversationId ?? project.id) === conversationId));
  return [...tasks].reverse().find(active) || tasks.at(-1);
}

export function createActivityPresentation({ now = () => Date.now(), celebrationMs = 1800 } = {}) {
  const records = new Map();
  return ({ scope = 'home', task, activity, typing = false, playback } = {}) => {
    const stamp = now(), previous = records.get(scope);
    const taskKey = task?.id || '';
    const localComplete = activity?.kind === 'workflow' && activity.phase === 'checked';
    let until = previous?.until || 0;
    if ((task?.state === 'done' && taskKey && previous?.taskKey === taskKey && ['running','queued'].includes(previous.state)) ||
      (localComplete && previous?.activity && activeWorkflow.has(previous.activity))) until = stamp + celebrationMs;
    if (previous?.taskKey !== taskKey || (task?.state !== 'done' && !localComplete)) until = 0;
    records.set(scope, { taskKey, state: task?.state, activity: activity?.phase, until });
    if (records.size > 200) records.delete(records.keys().next().value);
    const celebrating = until > stamp;
    const shownTask = task?.state === 'done' && !celebrating ? undefined : task;
    const shownActivity = localComplete && !celebrating ? null : activity;
    let description = describeActivity({ task: shownTask, activity: shownActivity, typing });
    const taskWorking = ['running','queued'].includes(task?.state);
    const localWorking = activity?.kind === 'workflow' && activeWorkflow.has(activity.phase);
    if (!taskWorking && !localWorking && !['failure','review'].includes(description.scene)) {
      if (playback?.state === 'playing') description = cue('speaking','正在播放配音','正在播放真实音频，嘴型跟随声音。');
      else if (playback?.state === 'buffering') description = cue('thinking','语音正在缓冲','等待音频可播放后再开口。');
      else if (playback?.state === 'preparing') description = cue('thinking','正在准备语音','正在等待语音服务返回音频。');
      else if (playback?.state === 'paused') description = cue('idle','语音已暂停','可以在播放器里继续播放。');
    }
    return { description, settleAfter: celebrating ? until - stamp : 0 };
  };
}
