import { getPlayerState } from '../core/audio';
import { playChime, speakText, stopSpeech } from '../core/sound';
import type { TaskItem } from '../core/types';
import { isOrbPaused } from './orbMotion';
import { getOrbPrefs, type OrbAppearance } from './orbPrefs';
import type { OrbActionId } from './orbTypes';

export type OrbCue = {
  occasion: 'attention' | 'complete' | 'start' | 'studio' | 'poke' | 'chat';
  action: OrbActionId;
  text: string;
};

export function allowsOrbCue(frequency: OrbAppearance, occasion: OrbCue['occasion']) {
  if (occasion === 'chat' || occasion === 'poke') return true;
  if (frequency === 'home') return false;
  if (occasion === 'attention') return true;
  if (occasion === 'complete') return frequency !== 'low';
  return frequency === 'high';
}

const listeners = new Set<(cue: OrbCue) => void>();
const recentTasks = new Map<string, string>();
const speechId = 'orb-task-status';
let lastAttentionAt = -Infinity;
let lastStatusAt = -Infinity;
let observingSince = Date.now();

export function subscribeOrbCues(listener: (cue: OrbCue) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function requestOrbCue(cue: OrbCue) {
  for (const listener of listeners) listener(cue);
}

export function resetOrbFeedback() {
  recentTasks.clear();
  observingSince = Date.now();
  lastAttentionAt = lastStatusAt = -Infinity;
  stopSpeech(speechId);
}

// A project toast and the user event stream may report the same failure.
// The toast already carries details. Only read short, non-sensitive status text.
function status(cue: OrbCue, chime: 'error' | 'reminder' | 'complete') {
  if (!allowsOrbCue(getOrbPrefs().appearanceFrequency, cue.occasion) || isOrbPaused()) return;
  const now = Date.now();
  if (cue.occasion === 'attention') {
    if (now - lastAttentionAt < 1800) return;
    lastAttentionAt = now;
  }
  requestOrbCue(cue);
  // Keep the user's playback and its position, including while paused.
  if (now - lastStatusAt < 1000 || getPlayerState().track) return;
  lastStatusAt = now;
  if (!speakText(cue.text, { id: speechId, title: '小果冻提醒', automatic: true, onError: () => {} })) {
    playChime(chime);
  }
}

export function orbAttention(tone: 'warning' | 'error', severe = false) {
  const action = severe ? 'angry' : tone === 'error' ? 'refuse' : 'notify';
  status({ occasion: 'attention', action, text: '有一条提醒需要处理' },
    tone === 'error' ? 'error' : 'reminder');
}

export function orbTaskFeedback(taskId?: string, state?: string) {
  if (!taskId || !state || state === 'snapshot') return;
  const phase = state === 'running' || state === 'queued' ? 'start' : state;
  if (recentTasks.get(taskId) === phase) return;
  recentTasks.delete(taskId);
  recentTasks.set(taskId, phase);
  if (recentTasks.size > 256) recentTasks.delete(recentTasks.keys().next().value!);

  if (phase === 'start') {
    if (!allowsOrbCue(getOrbPrefs().appearanceFrequency, 'start') || isOrbPaused()) return;
    requestOrbCue({ occasion: 'start', action: 'think', text: '任务已开始' });
  } else if (phase === 'done') {
    status({ occasion: 'complete', action: 'success', text: '任务已完成' }, 'complete');
  } else if (['failed', 'interrupted', 'uncertain', 'missing'].includes(phase)) {
    status({ occasion: 'attention', action: 'refuse', text: '任务需要处理，请查看任务记录' }, 'error');
  }
}

// Snapshots cover speech/workflow jobs and transitions missed during a reconnect.
// A speech job spawned by chat has its own record. Announce only the parent.
export function reviewOrbTaskSnapshot(tasks: TaskItem[]) {
  for (const task of tasks) {
    if (task.kind === 'speech' && task.requestId?.startsWith('chat:')) continue;
    const previous = recentTasks.get(task.id);
    if (!previous && !(Date.parse(task.createdAt) >= observingSince)) {
      recentTasks.set(task.id, task.state === 'queued' || task.state === 'running' ? 'start' : task.state);
      continue;
    }
    // A snapshot requested before a terminal SSE event can arrive after it.
    if (previous && previous !== 'start' && task.kind !== 'speech' && task.kind !== 'workflow-assistant' &&
        (task.state === 'queued' || task.state === 'running')) continue;
    orbTaskFeedback(task.id, task.state);
  }
}
