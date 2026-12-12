import { existsSync } from 'node:fs';
import { db, now, tx, fail, touch, addAsset, assetsFor, single, newProject } from '../store.mjs';
import { body, json, namedFile } from '../http.mjs';
import {
  assertProjectAccess,
  canEditProjectRow,
  checkRateLimit,
  ensureUserWorkspace,
  projectScopeClause,
} from '../security/tenant.mjs';
import { TASK_CREDIT_COSTS } from './billing.mjs';
import { submit, stopTask } from '../tasks.mjs';
import { submitSpeech, stopSpeech } from '../speech.mjs';
import { sendSpeechArchive } from '../speech-media.mjs';

db.exec(
  [
    'CREATE TABLE IF NOT EXISTS production_versions(projectId TEXT REFERENCES projects ON DELETE CASCADE, revision INTEGER, requestId TEXT, document TEXT NOT NULL, createdAt TEXT, PRIMARY KEY(projectId,revision), UNIQUE(projectId,requestId))',
    'CREATE TABLE IF NOT EXISTS production_jobs(projectId TEXT REFERENCES projects ON DELETE CASCADE, revision INTEGER, requestId TEXT, role TEXT, taskId TEXT, createdAt TEXT, PRIMARY KEY(projectId,requestId))',
    'CREATE TABLE IF NOT EXISTS production_brands(owner TEXT REFERENCES users ON DELETE CASCADE, id TEXT, version INTEGER, document TEXT, PRIMARY KEY(owner,id))',
    'CREATE TABLE IF NOT EXISTS production_styles(owner TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE, document TEXT NOT NULL)',
    `CREATE TABLE IF NOT EXISTS production_usage(
    projectId TEXT, revision INTEGER, userId TEXT REFERENCES users ON DELETE CASCADE, event TEXT, createdAt TEXT,
    FOREIGN KEY (projectId,revision) REFERENCES production_versions(projectId,revision) ON DELETE CASCADE,
    PRIMARY KEY(projectId,revision,userId,event))`,
    'CREATE INDEX IF NOT EXISTS production_usage_time ON production_usage(createdAt)',
  ].join(';'),
);

const common = ['title', 'brand', 'person', 'place', 'price', 'date'];
const textKeys = ['copy', 'social', 'script'];
const sizes = { square: [1080, 1080], feed: [1080, 1350], story: [1080, 1920], wide: [1920, 1080] };
const visual = [...common, 'color', 'font', 'hero', 'logo', 'cropX', 'cropY', 'templateId'];
const dependencies = {
  copy: [...common, 'copy'],
  social: [...common, 'social'],
  script: [...common, 'script'],
  ...Object.fromEntries(Object.keys(sizes).map((k) => [k, visual])),
  page: [...visual, 'items', 'copy', 'action', 'kind', 'scene'],
  image: [...common, 'color'],
  voice: [...common, 'script', 'voiceId'],
  srt: [...common, 'script', 'voiceId'],
};
const names = {
  copy: '主文案.txt',
  social: '社交平台.txt',
  script: '口播稿.txt',
  page: 'index.html',
  srt: '字幕.srt',
};
const styleFields = { color: 7, tone: 100, font: 20, voiceId: 200 };
const brandFields = { ...styleFields, brand: 60, avoid: 300, audience: 120, logo: 200000 };
const fields = {
  ...brandFields,
  title: 100,
  person: 80,
  place: 100,
  scene: 40,
  price: 60,
  date: 80,
  prompt: 4000,
  templateId: 100,
  kind: 40,
  hero: 36,
  items: 1200,
  action: 80,
  copy: 4000,
  social: 4000,
  script: 4000,
  cropX: 4,
  cropY: 4,
};
function normalize(data, schema) {
  const result = {};
  for (const [key, limit] of Object.entries(schema)) {
    const value = String(data?.[key] ?? '').trim();
    if (value.length > limit) fail('部分内容过长，请精简后再保存。');
    result[key] = value;
  }
  if (result.color && !/^#[a-f\d]{6}$/i.test(result.color)) fail('请选择有效颜色。');
  if (result.font && !['sans', 'serif', 'kai'].includes(result.font)) fail('请选择有效字体。');
  if (result.logo && !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(result.logo))
    fail('请重新上传品牌标志。');
  return result;
}
function saveStyle(user, input) {
  if (input.remove) {
    db.prepare('DELETE FROM production_styles WHERE owner=?').run(user.id);
    return null;
  }
  const style = normalize(input, styleFields);
  if (!style.color || !style.font) fail('请选择主题色和字体。');
  db.prepare('INSERT OR REPLACE INTO production_styles VALUES(?,?)').run(user.id, JSON.stringify(style));
  return style;
}
function brandKit(user, input) {
  const doc = normalize(input, brandFields);
  if (!doc.brand) fail('请填写品牌名称。');
  const id = input.id || crypto.randomUUID();
  if (!/^[a-f0-9-]{36}$/.test(id)) fail('品牌编号无效。');
  const row = db.prepare('SELECT version FROM production_brands WHERE owner=? AND id=?').get(user.id, id);
  if ((row?.version || 0) !== (input.version || 0)) fail('品牌已更新，请刷新。', 409);
  if (input.remove) {
    db.prepare('DELETE FROM production_brands WHERE owner=? AND id=?').run(user.id, id);
    return { removed: true };
  }
  if (!row && db.prepare('SELECT count(*) n FROM production_brands WHERE owner=?').get(user.id).n >= 20)
    fail('最多保留 20 套品牌。');
  const version = (row?.version || 0) + 1;
  db.prepare('INSERT OR REPLACE INTO production_brands VALUES(?,?,?,?)').run(
    user.id,
    id,
    version,
    JSON.stringify(doc),
  );
  return { ...doc, id, version };
}
function latest(pid, revision) {
  const row =
    revision === undefined
      ? db
          .prepare('SELECT * FROM production_versions WHERE projectId=? ORDER BY revision DESC LIMIT 1')
          .get(pid)
      : db.prepare('SELECT * FROM production_versions WHERE projectId=? AND revision=?').get(pid, revision);
  if (!row && revision !== undefined) fail('找不到这一版。', 404);
  return row
    ? { failed: [], ...JSON.parse(row.document), revision: row.revision, createdAt: row.createdAt }
    : { revision: 0, brief: {}, outputs: {}, stale: [], failed: [] };
}
function checkVersion(pid, input) {
  if (!/^[a-f\d-]{36}$/.test(input.requestId)) fail('缺少操作编号。');
  const old = latest(pid);
  if (input.expected !== old.revision) fail('内容已在其他窗口更新，请刷新后再试。', 409);
  return old;
}
function facts(b) {
  return [b.brand, b.title, b.person, b.place, b.price, b.date].filter(Boolean).join(' · ');
}
function output(pid, brief, key, value) {
  if (key === 'image') {
    const [asset] = assetsFor(pid, [String(value)]);
    const ext = asset.mime.match(/^image\/(png|jpeg|webp|gif)$/)?.[1];
    if (!ext) fail('请选择项目中的图片。');
    return { id: asset.id, name: '精修图.' + ext, mime: asset.mime };
  }
  if (key === 'voice') {
    const [a] = assetsFor(pid, [String(value)]);
    if (!/^audio\/(mpeg|mp3|wav|x-wav)$/.test(a.mime)) fail('请选择配音文件。');
    return { id: a.id, name: a.mime.includes('wav') ? '配音.wav' : '配音.mp3', mime: a.mime };
  }
  let name = names[key],
    mime = 'text/plain',
    buffer;
  if (textKeys.includes(key)) {
    if (!brief[key]) fail('请先填写文案或口播稿。');
    buffer = Buffer.from(facts(brief) + '\n\n' + brief[key]);
  } else if (key === 'page' || key === 'srt') {
    if (typeof value !== 'string' || !value.trim() || value.length > (key === 'page' ? 3500000 : 50000))
      fail('页面或字幕内容无效。');
    if (key === 'page') mime = 'text/html';
    buffer = Buffer.from(value);
  } else if (Object.hasOwn(sizes, key)) {
    if (typeof value !== 'string' || !value.startsWith('data:image/png;base64,')) fail('请重新生成海报。');
    buffer = Buffer.from(value.slice(22), 'base64');
    const [w, h] = sizes[key];
    if (
      buffer.length < 32 ||
      buffer.length > 6 * 1024 * 1024 ||
      buffer.readUInt32BE(0) !== 0x89504e47 ||
      buffer.readUInt32BE(16) !== w ||
      buffer.readUInt32BE(20) !== h
    )
      fail('海报尺寸或文件错误。');
    name = '海报-' + w + 'x' + h + '.png';
    mime = 'image/png';
  } else fail('不支持的交付类型。');
  const a = addAsset({ projectId: pid, name, mime, buffer, metadata: { production: key } });
  return { id: a.id, name, mime };
}
function selectedFields(values, allowed) {
  if (!Array.isArray(values) || values.length > allowed.length || values.some((key) => !allowed.includes(key)))
    fail('创作单的选项无效。');
  return [...new Set(values)];
}
function save(pid, input) {
  const seen = db
    .prepare('SELECT revision FROM production_versions WHERE projectId=? AND requestId=?')
    .get(pid, input.requestId || '');
  if (seen) return latest(pid, seen.revision);
  const old = checkVersion(pid, input);
  let { brief, outputs, stale, failed } = old;
  if (input.restore) {
    ({ brief, outputs, stale, failed } = latest(pid, input.restore));
    assetsFor(
      pid,
      Object.values(outputs).map((a) => a.id),
    );
  } else {
    brief = normalize(input.brief, fields);
    if (!brief.title) fail('请填写作品标题。');
    if (input.brief.authored !== undefined)
      brief.authored = selectedFields(input.brief.authored, [...textKeys, 'items', 'action']);
    if (input.brief.targets !== undefined)
      brief.targets = selectedFields(input.brief.targets, [...textKeys, ...Object.keys(sizes), 'page']);
    const refs = input.brief?.attachments || [];
    if (!Array.isArray(refs) || refs.length > 12 || refs.some((key) => typeof key !== 'string'))
      fail('素材列表无效。');
    assetsFor(pid, refs);
    brief.attachments = refs;
    if (brief.hero && !/^image\/(png|jpeg|webp|gif)$/.test(assetsFor(pid, [brief.hero])[0].mime))
      fail('请选择项目中的图片。');
    const changed = Object.keys(outputs).filter(
      (k) =>
        dependencies[k].some((f) => (old.brief[f] ?? '') !== brief[f]) ||
        (k === 'page' && brief.templateId === 'opening-invite' && old.brief.script !== brief.script),
    );
    if (input.outputs?.voice) {
      const source = db
        .prepare(
          `SELECT j.revision FROM production_jobs j JOIN speech_tasks s ON s.id=j.taskId
        WHERE j.projectId=? AND j.role='voice' AND s.state='done' AND s.assetId=?`,
        )
        .get(pid, input.outputs.voice);
      if (source) {
        const spoken = latest(pid, source.revision).brief;
        if (dependencies.voice.some((key) => (spoken[key] ?? '') !== brief[key]))
          fail('口播稿或声音已修改，请重新配音。', 409);
      }
    }
    if (input.outputs?.voice && input.outputs.voice !== outputs.voice?.id && outputs.srt) changed.push('srt');
    const missed = input.failed ?? [];
    if (
      !Array.isArray(missed) ||
      missed.length > 8 ||
      missed.some(
        (key) => typeof key !== 'string' || !(Object.hasOwn(sizes, key) || key === 'page' || key === 'srt'),
      )
    )
      fail('待补做的文件类型无效。');
    const pending = new Set([...failed, ...missed]);
    const flagged = new Set([...stale, ...changed, ...missed.filter((key) => Object.hasOwn(outputs, key))]);
    for (const [key, value] of Object.entries(input.outputs || {})) {
      outputs[key] = output(pid, brief, key, value);
      flagged.delete(key);
      pending.delete(key);
    }
    failed = [...pending];
    stale = [...flagged];
  }
  const revision = old.revision + 1;
  db.prepare('INSERT INTO production_versions VALUES(?,?,?,?,?)').run(
    pid,
    revision,
    input.requestId,
    JSON.stringify({ brief, outputs, stale, failed, refined: input.refined }),
    now(),
  );
  touch(pid);
  return latest(pid, revision);
}

function importDraft(user, input) {
  const { requestId, heroDataUrl, outputs } = input;
  if (typeof requestId !== 'string' || !/^[a-f\d-]{36}$/.test(requestId)) fail('缺少草稿编号。');
  const { id: pid } = newProject(input.brief?.title, requestId, {
    ownerUserId: user.id,
    workspaceId: ensureUserWorkspace(user).id,
    category: '全套出品',
  });
  // The client may have lost the HTTP response after the whole import committed.
  const seen = db.prepare('SELECT revision FROM production_versions WHERE projectId=? AND requestId=?').get(pid, requestId);
  if (seen) return { projectId: pid, revision: seen.revision };
  const brief = { ...input.brief, attachments: [], hero: '' };
  if (heroDataUrl) {
    if (typeof heroDataUrl !== 'string' || heroDataUrl.length > 4 * 1024 * 1024 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(heroDataUrl)) fail('请重新选择草稿主图。');
    const buffer = Buffer.from(heroDataUrl.slice(23), 'base64');
    if (buffer.length < 32 || buffer.readUInt16BE(buffer.length - 2) !== 0xffd9) fail('草稿主图不完整。');
    brief.hero = addAsset({ projectId: pid, name: '草稿主图.jpg', mime: 'image/jpeg', buffer,
      metadata: { kind: 'upload' } }).id;
  }
  const saved = save(pid, { requestId, expected: 0, brief, outputs });
  if (typeof input.trialId === 'string' && /^[a-f0-9-]{36}$/.test(input.trialId)) {
    db.prepare('UPDATE showcase_trials SET projectId=? WHERE id=? AND projectId IS NULL').run(pid, input.trialId);
  }
  return { projectId: pid, revision: saved.revision };
}

function refine(pid, input) {
  const { requestId, expected, target, assetId, text, html } = input;
  if (typeof requestId !== 'string' || !/^[a-f\d-]{36}$/.test(requestId)) fail('缺少精修编号。');
  const seen = db.prepare('SELECT revision FROM production_versions WHERE projectId=? AND requestId=?').get(pid, requestId);
  if (seen) return { revision: seen.revision };
  const { brief, revision } = checkVersion(pid, input);
  if (!revision) fail('请先保存创作单。');
  const outputs = {};
  if (textKeys.includes(target)) {
    if (typeof text !== 'string' || !text.trim()) fail('请选择一段文字。');
    brief[target] = text;
    brief.authored = [...new Set([...(brief.authored || []), target])];
    outputs[target] = true;
  } else if (target === 'page') {
    outputs.page = html;
  } else if (target === 'image' || target === 'voice') {
    outputs[target] = assetId;
    if (target === 'voice' && typeof text === 'string' && text.trim()) {
      brief.script = text;
      brief.authored = [...new Set([...(brief.authored || []), 'script'])];
    }
  } else fail('无法将此类型的成品加入交付清单。');
  const saved = save(pid, { requestId, expected, brief, outputs, refined: target });
  return { revision: saved.revision };
}
const modes = {
  copy: 'chat',
  social: 'chat',
  script: 'chat',
  strategy: 'chat',
  review: 'chat',
  image: 'image',
  code: 'code',
  voice: 'speech',
};
const directions = {
  copy: '写一份适合展示页的主文案，100 字内，只输出正文。',
  social: '写三条风格不同的社交平台文案，标明适合的平台。',
  script: '写一段不超过 150 字、可直接朗读的口播稿。按创作场景保留用户给出的人物和事实，只输出正文。',
  strategy: '作为策划，建议一个可执行的创作方向、传播渠道和行动引导。',
  review: '作为校对，逐项比对文案和口播稿与事实，指出不一致和禁用词，并给出修改建议。',
  image: '按作品场景创作主题主视觉。画面不要有任何文字、数字、商标或水印，文字将单独排版。',
  code: '基于需求生成独立可交互的单页网站，移动端优先，避免外部依赖，不要外传数据。',
};
function jobs(pid) {
  const current = latest(pid).brief;
  return db
    .prepare('SELECT * FROM production_jobs WHERE projectId=? ORDER BY rowid DESC LIMIT 35')
    .all(pid)
    .map((job) => {
      const speech = job.role === 'voice';
      const t = speech
        ? db.prepare('SELECT * FROM speech_tasks WHERE projectId=? AND id=?').get(pid, job.taskId)
        : single('tasks', job.taskId);
      if (!t) return { ...job, state: 'missing', message: '任务不存在' };
      const text =
        t.state === 'done' && !speech
          ? db
              .prepare(
                "SELECT content FROM messages WHERE projectId=? AND taskId=? AND role='assistant' ORDER BY rowid DESC LIMIT 1",
              )
              .get(pid, t.id)?.content
          : '';
      const assetId = speech ? t.assetId : JSON.parse(t.checkpoint).assetIds?.[0];
      const original = speech ? latest(pid, job.revision).brief : null;
      const matchesScript =
        original && dependencies.voice.every((field) => (original[field] ?? '') === (current[field] ?? ''));
      return {
        ...job,
        matchesScript,
        state: t.state,
        message: t.message,
        text: text?.slice(0, 5000) || '',
        assetId,
      };
    });
}
function start(pid, input) {
  if (!Object.hasOwn(modes, input.role)) fail('请选择创作角色。');
  const mode = modes[input.role];
  const existing = db
    .prepare('SELECT taskId FROM production_jobs WHERE projectId=? AND requestId=?')
    .get(pid, input.requestId || '');
  if (existing) return jobs(pid);
  if (input.cost !== TASK_CREDIT_COSTS[mode]) fail('费用已变化，请再次确认。', 409);
  const { brief: b, revision } = checkVersion(pid, input);
  if (!revision) fail('请先保存创作单。');
  const previous = jobs(pid).find((j) => j.role === input.role && ['running', 'queued'].includes(j.state));
  if (previous) fail('此项还在处理，稍后可查看结果。', 409);
  const requestId = 'produce:' + input.requestId;
  const scenes = new Map([
    ['campaign', '商业发布'], ['social', '社媒图文'], ['travel', '旅行手记'], ['personal', '个人视觉'],
    ['event', '活动邀请'], ['story', '有声故事'], ['site', '互动网页'], ['game', '网页小游戏'],
  ]);
  const content = [
    directions[input.role],
    '创作要求 ' + b.prompt,
    '以下是用户确认的最新信息，优先于历史内容。省略空白项，避免添加未提供的人名、价格、地点和日期。',
    '场景 ' + (scenes.get(b.scene) || b.kind || '商业发布'),
    '品牌 ' + b.brand,
    '标题 ' + b.title,
    '人物 ' + (b.person || ''),
    '地点 ' + (b.place || ''),
    '价格 ' + b.price,
    '日期 ' + b.date,
    '受众 ' + b.audience,
    '风格 ' + b.tone,
    '品牌色 ' + b.color,
    '字体 ' + (b.font || 'sans'),
    '禁用 ' + b.avoid,
    '行动引导 ' + b.action,
    ...(['code', 'review', 'social', 'script'].includes(input.role) ? [b.copy, b.social, b.script] : []),
  ].join('\n');
  const task =
    mode === 'speech'
      ? submitSpeech(pid, { requestId, text: b.script, voiceId: b.voiceId, inputMode: 'literal' })
      : submit(pid, {
          requestId,
          mode,
          content,
          assetIds: [...new Set([...b.attachments, ...(b.hero ? [b.hero] : [])])],
          options: { sourceStudio: 'production' },
        });
  db.prepare('INSERT INTO production_jobs VALUES(?,?,?,?,?,?)').run(
    pid,
    revision,
    input.requestId,
    input.role,
    task.id,
    now(),
  );
  return jobs(pid);
}
function recordUsage(pid, revision, userId, event) {
  db.prepare('INSERT OR IGNORE INTO production_usage VALUES(?,?,?,?,?)').run(
    pid,
    revision,
    userId,
    event,
    now(),
  );
}
function adoption(pid, input, userId) {
  const version = latest(pid);
  if (version.revision !== input.revision) fail('已有新版，请刷新确认。', 409);
  if (
    typeof input.adopted !== 'boolean' ||
    !Object.keys(version.outputs).some((k) => !version.stale.includes(k))
  )
    fail('请先生成有效成品。');
  if (input.adopted) recordUsage(pid, input.revision, userId, 'adopted');
  else
    db.prepare(
      "DELETE FROM production_usage WHERE projectId=? AND revision=? AND userId=? AND event='adopted'",
    ).run(pid, input.revision, userId);
  return { adopted: input.adopted };
}
async function download(res, pid, url, userId) {
  const current = latest(pid, Number(url.searchParams.get('revision')));
  const keys = [...new Set((url.searchParams.get('items') || '').split(','))];
  const entries = keys.map((key) => {
    if (!Object.hasOwn(current.outputs, key) || current.stale.includes(key))
      fail('请先更新选中的作品。', 409);
    const item = current.outputs[key];
    const [asset] = assetsFor(pid, [item.id]);
    if (!existsSync(asset.path)) fail('有文件被移除，请重新生成。', 404);
    return { name: item.name, path: asset.path };
  });
  entries.push({
    name: '交付清单.txt',
    text: '果冻AI · 第 ' + current.revision + ' 版\n' + entries.map((e) => e.name).join('\n'),
  });
  res.once('finish', () => {
    try {
      recordUsage(pid, current.revision, userId, 'export');
    } catch {
      console.warn('未能记录本次交付下载');
    }
  });
  res.writeHead(200, {
    'Content-Type': 'application/zip',
    'Content-Disposition': namedFile('果冻AI-作品-v' + current.revision + '.zip'),
    'Cache-Control': 'no-store',
  });
  await sendSpeechArchive(res, entries);
}

export async function handleProduction(req, res, url, user) {
  const match = url.pathname.match(
    /^\/api\/production(?:\/(brands|style|import|[a-f\d-]{36})(?:\/(jobs|stop|download|adoption|refine))?)?$/,
  );
  if (!match) return false;
  if (!user) fail('请登录后继续。', 401);
  const [, pid, action] = match;
  const write = req.method === 'POST';
  if (!write && req.method !== 'GET') fail('请求方法不支持。', 405);
  if (write) checkRateLimit(req, 'production:' + user.id, 60, 60000);
  if (!pid && !write) {
    const scope = projectScopeClause(user);
    const projects = db
      .prepare(
        'SELECT p.id,p.title,p.updatedAt,max(v.revision) revision FROM projects p JOIN production_versions v ON p.id=v.projectId WHERE ' +
          scope.sql +
          ' GROUP BY p.id ORDER BY p.updatedAt DESC LIMIT 50',
      )
      .all(...scope.params);
    const brands = db
      .prepare('SELECT * FROM production_brands WHERE owner=?')
      .all(user.id)
      .map((r) => ({ ...JSON.parse(r.document), id: r.id, version: r.version }));
    const style = db.prepare('SELECT document FROM production_styles WHERE owner=?').get(user.id);
    json(res, { brands, projects, costs: TASK_CREDIT_COSTS, style: style ? JSON.parse(style.document) : null });
  } else if (pid === 'import' && write && !action) {
    const input = await body(req, 40 * 1024 * 1024);
    json(res, tx(() => importDraft(user, input)));
  } else if (pid === 'style' && write && !action) {
    const input = await body(req, 4096);
    json(res, tx(() => saveStyle(user, input)));
  } else if (pid === 'brands' && write) {
    const input = await body(req);
    json(
      res,
      tx(() => brandKit(user, input)),
    );
  } else {
    const project = assertProjectAccess(user, pid, { write });
    if (write && action && action !== 'refine' && project.ownerUserId !== user.id)
      fail('仅项目所有者可以在超级创作使用积分或停止生成。', 403);
    if (write) {
      const input = await body(req, !action ? 36 * 1024 * 1024 : action === 'refine' ? 8 * 1024 * 1024 : 8192);
      if (action === 'refine') json(res, tx(() => refine(pid, input)));
      else if (action === 'adoption')
        json(
          res,
          tx(() => adoption(pid, input, user.id)),
        );
      else if (action === 'jobs')
        json(
          res,
          tx(() => start(pid, input)),
        );
      else if (action === 'stop') {
        const job = jobs(pid).find((j) => j.taskId === input.taskId);
        if (!job) fail('任务不存在。', 404);
        if (job.role === 'voice') stopSpeech(pid, job.taskId);
        else stopTask(pid, job.taskId);
        json(res, jobs(pid));
      } else if (!action)
        json(
          res,
          tx(() => save(pid, input)),
        );
      else fail('无效操作。');
    } else if (action === 'download') await download(res, pid, url, user.id);
    else if (action === 'jobs') json(res, jobs(pid));
    else {
      const history = db
        .prepare(
          "SELECT revision,createdAt,json_extract(document,'$.refined') AS refined FROM production_versions WHERE projectId=? ORDER BY revision DESC LIMIT 60",
        )
        .all(pid);
      const current = latest(pid);
      const adopted = !!db
        .prepare(
          "SELECT 1 FROM production_usage WHERE projectId=? AND revision=? AND userId=? AND event='adopted'",
        )
        .get(pid, current.revision, user.id);
      json(res, {
        ...current,
        adopted,
        history,
        jobs: jobs(pid),
        costs: TASK_CREDIT_COSTS,
        dependencies,
        canEdit: canEditProjectRow(user, project),
        canSpend: project.ownerUserId === user.id,
      });
    }
  }
  return true;
}
