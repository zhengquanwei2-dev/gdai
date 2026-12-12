import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, db, fail } from '../store.mjs';
import { json } from '../http.mjs';
import { projectScopeClause } from '../security/tenant.mjs';

function isoDay(d) {
  return d.toISOString().slice(0, 10);
}

export async function handleAnalyticsApi(req, res, url, authCtx) {
  if (url.pathname !== '/api/me/insights' || req.method !== 'GET') return false;
  const user = authCtx?.user;
  if (!user) fail('请先登录果冻AI 账号', 401);

  const scope = projectScopeClause(user);
  const where = scope?.sql ? `WHERE ${scope.sql}` : '';
  const params = Array.isArray(scope?.params) ? scope.params : [];

  const projects = db
    .prepare(`SELECT p.id, p.title, p.preview, p.createdAt, p.updatedAt FROM projects p ${where}`)
    .all(...params);
  const projectIds = projects.map((p) => p.id);

  // Build 84-day (12-week) activity calendar map
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const dayCounts = new Map();
  const daysOrdered = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000);
    const key = isoDay(d);
    dayCounts.set(key, 0);
    daysOrdered.push(key);
  }
  const bumpDay = (ts, weight = 1) => {
    if (!ts) return;
    const key = String(ts).slice(0, 10);
    if (dayCounts.has(key)) dayCounts.set(key, dayCounts.get(key) + weight);
  };

  for (const p of projects) bumpDay(p.createdAt, 1);

  let totalMessages = 0;
  let totalAssets = 0;
  let totalImageAssets = 0;
  let totalAudioAssets = 0;
  let totalTasks = 0;
  let totalSpeechTasks = 0;
  let totalCanvasCards = 0;
  let totalCanvasBoards = 0;
  let totalCodeProjects = projects.filter((p) => Boolean(p.preview)).length;
  let storageBytes = 0;

  const studioCounts = {
    chat: 0,
    code: totalCodeProjects,
    image: 0,
    speech: 0,
    workflow: 0,
    canvas: 0,
  };

  if (projectIds.length > 0) {
    const ph = projectIds.map(() => '?').join(',');

    const msgs = db
      .prepare(`SELECT createdAt FROM messages WHERE projectId IN (${ph}) AND role='user'`)
      .all(...projectIds);
    totalMessages = msgs.length;
    studioCounts.chat += msgs.length;
    for (const m of msgs) bumpDay(m.createdAt, 1);

    const assets = db
      .prepare(`SELECT id, projectId, mime, createdAt FROM assets WHERE projectId IN (${ph})`)
      .all(...projectIds);
    totalAssets = assets.length;
    for (const a of assets) {
      bumpDay(a.createdAt, 1);
      if (String(a.mime || '').startsWith('image/')) {
        totalImageAssets++;
        studioCounts.image++;
      } else if (String(a.mime || '').startsWith('audio/')) {
        totalAudioAssets++;
        studioCounts.speech++;
      }
      try {
        const diskPath = join(dataDir, 'projects', a.projectId, 'assets', a.id);
        if (existsSync(diskPath)) storageBytes += statSync(diskPath).size;
      } catch {}
    }

    const tasks = db
      .prepare(`SELECT params, createdAt FROM tasks WHERE projectId IN (${ph})`)
      .all(...projectIds);
    totalTasks = tasks.length;
    for (const t of tasks) {
      bumpDay(t.createdAt, 1);
      let mode = '';
      try {
        mode = String(JSON.parse(t.params || '{}').mode || '');
      } catch {}
      if (mode === 'code') studioCounts.code++;
      else if (mode === 'image') studioCounts.image++;
      else if (mode === 'comfy') studioCounts.workflow++;
    }

    try {
      const sp = db
        .prepare(`SELECT createdAt FROM speech_tasks WHERE projectId IN (${ph})`)
        .all(...projectIds);
      totalSpeechTasks = sp.length;
      studioCounts.speech += sp.length;
      for (const s of sp) bumpDay(s.createdAt, 1);
    } catch {}

    try {
      const canvases = db
        .prepare(`SELECT nodesJson, updatedAt FROM project_canvas WHERE projectId IN (${ph})`)
        .all(...projectIds);
      for (const c of canvases) {
        const nodes = JSON.parse(c.nodesJson || '[]');
        if (nodes.length > 0) {
          totalCanvasBoards++;
          totalCanvasCards += nodes.length;
          studioCounts.canvas += nodes.length;
          bumpDay(c.updatedAt, 2);
        }
      }
    } catch {}
  }

  try {
    const acts = db
      .prepare('SELECT createdAt FROM creative_activity WHERE userId=? ORDER BY id DESC LIMIT 400')
      .all(user.id);
    for (const a of acts) bumpDay(a.createdAt, 1);
  } catch {}

  // Compute current & longest streak
  let longestStreakDays = 0;
  let runningStreak = 0;
  for (const d of daysOrdered) {
    if ((dayCounts.get(d) || 0) > 0) {
      runningStreak++;
      if (runningStreak > longestStreakDays) longestStreakDays = runningStreak;
    } else {
      runningStreak = 0;
    }
  }
  let activeStreakDays = 0;
  for (let i = daysOrdered.length - 1; i >= 0; i--) {
    const count = dayCounts.get(daysOrdered[i]) || 0;
    if (count > 0) {
      activeStreakDays++;
    } else if (i < daysOrdered.length - 1) {
      break;
    }
  }

  let savedWorkflows = 0;
  try {
    savedWorkflows = db
      .prepare('SELECT count(*) AS n FROM workflow_library WHERE ownerUserId=? OR ?')
      .get(user.id, user.role === 'admin' ? 1 : 0).n;
    studioCounts.workflow += savedWorkflows;
  } catch {}

  const heatmap = daysOrdered.map((day) => {
    const count = dayCounts.get(day) || 0;
    const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
    return { day, count, level };
  });

  const milestones = [
    {
      id: 'first-project',
      title: '灵感启程',
      desc: '创建或复刻首个云端创作项目',
      unlocked: projects.length >= 1,
      progress: Math.min(1, projects.length),
      target: 1,
    },
    {
      id: 'code-craft',
      title: '网页工匠',
      desc: '构建至少 1 个带实时沙箱预览的网页项目',
      unlocked: totalCodeProjects >= 1,
      progress: Math.min(1, totalCodeProjects),
      target: 1,
    },
    {
      id: 'darkroom-artist',
      title: '暗房调色师',
      desc: '在项目中沉淀 2 份以上视觉图像作品',
      unlocked: totalImageAssets >= 2,
      progress: Math.min(2, totalImageAssets),
      target: 2,
    },
    {
      id: 'canvas-architect',
      title: '白板建筑师',
      desc: '在无限灵感白板中编排 3 张以上创意卡片',
      unlocked: totalCanvasCards >= 3,
      progress: Math.min(3, totalCanvasCards),
      target: 3,
    },
    {
      id: 'voice-director',
      title: '声景导演',
      desc: '完成至少 1 次音频合成或配音母带归档',
      unlocked: totalAudioAssets + totalSpeechTasks >= 1,
      progress: Math.min(1, totalAudioAssets + totalSpeechTasks),
      target: 1,
    },
    {
      id: 'prolific-creator',
      title: '高产创作者',
      desc: '累计创作活动达到 10 次以上',
      unlocked: projects.length + totalAssets + totalMessages + totalCanvasCards >= 10,
      progress: Math.min(10, projects.length + totalAssets + totalMessages + totalCanvasCards),
      target: 10,
    },
  ];

  json(res, {
    summary: {
      totalProjects: projects.length,
      totalAssets,
      totalImageAssets,
      totalAudioAssets,
      totalMessages,
      totalTasks: totalTasks + totalSpeechTasks,
      totalCanvasBoards,
      totalCanvasCards,
      totalCodeProjects,
      savedWorkflows,
      storageBytes,
      activeStreakDays,
      longestStreakDays,
    },
    studioBreakdown: [
      { id: 'code', label: '网页 IDE', count: studioCounts.code },
      { id: 'image', label: '图像暗房', count: studioCounts.image },
      { id: 'canvas', label: '灵感白板', count: studioCounts.canvas },
      { id: 'chat', label: '智能对话', count: studioCounts.chat },
      { id: 'speech', label: '多轨配音', count: studioCounts.speech },
      { id: 'workflow', label: '节点工作流', count: studioCounts.workflow },
    ],
    heatmap,
    milestones,
  });
  return true;
}
