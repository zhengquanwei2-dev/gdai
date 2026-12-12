import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
export function createBridge({ db, studioOrigin, secret, email }) {
  const saved = db.collection('moshu_project_links'),
    conversations = db.collection('conversations'),
    messages = db.collection('messages');
  const valid = (id) => typeof id === 'string' && /^[\w-]{1,120}$/.test(id) && id !== 'new';
  const stableId = (value) => {
    const hex = createHash('sha256').update(value).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  };
  const modelModes = ['auto', 'chat', 'code', 'image', 'comfy'];
  const pending = new Map();
  async function studio(path, body) {
    const r = await fetch(studioOrigin + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    const item = await r.json();
    if (!r.ok)
      throw new Error(
        typeof item.error === 'string' ? item.error : item.message || `模枢返回 ${r.status}`,
      );
    return item;
  }
  async function projectFor(cid, title) {
    const entry = await saved.findOne({ _id: cid });
    if (entry) return entry.project;
    if (!pending.has(cid))
      pending.set(
        cid,
        (async () => {
          const p = await studio('/api/projects', { title: title.slice(0, 42) || 'LibreChat 项目' });
          await saved.updateOne({ _id: cid }, { $setOnInsert: { project: p.id } }, { upsert: true });
          return p.id;
        })().finally(() => pending.delete(cid)),
      );
    return pending.get(cid);
  }
  async function importProject(pid) {
    if (!valid(pid)) throw new Error('项目编号无效');
    const p = await studio('/api/projects/' + pid),
      u = await db.collection('users').findOne({ email }, { projection: { _id: 1 } });
    if (!u) throw new Error('个人账号尚未就绪');
    const user = u._id.toString(),
      cid = (await saved.findOne({ project: pid }))?._id || stableId('project:' + pid);
    await saved.updateOne({ _id: cid }, { $setOnInsert: { project: pid } }, { upsert: true });
    const ts = new Date(p.updatedAt || Date.now());
    await conversations.updateOne(
      { user, conversationId: cid },
      {
        $setOnInsert: {
          createdAt: new Date(p.createdAt || ts),
          endpoint: 'Moshu',
          model: 'auto',
          messages: [],
          isArchived: false,
          isTemporary: false,
        },
        $set: { title: p.title, updatedAt: ts },
      },
      { upsert: true },
    );
    let parent = '00000000-0000-0000-0000-000000000000';
    const native = await messages.find({ user, conversationId: cid }).sort({ createdAt: 1 }).toArray();
    const used = new Set();
    for (const m of p.messages || []) {
      if (!['user', 'assistant'].includes(m.role)) continue;
      const isUser = m.role === 'user';
      const content = String(m.content || '');
      const when = new Date(m.createdAt || ts);
      const id = stableId('message:' + m.id);
      const existing = native.find(
        (n) =>
          !used.has(n.messageId) &&
          (n.messageId === id ||
            (n.isCreatedByUser === isUser &&
              n.text?.startsWith(content) &&
              Math.abs(new Date(n.createdAt) - when) < 600000)),
      );
      if (existing) {
        parent = existing.messageId;
        used.add(parent);
        continue;
      }
      await messages.updateOne(
        { user, conversationId: cid, messageId: id },
        {
          $setOnInsert: {
            user,
            conversationId: cid,
            messageId: id,
            parentMessageId: parent,
            sender: isUser ? 'User' : '小枢',
            isCreatedByUser: isUser,
            createdAt: when,
            updatedAt: when,
            text: content,
            content: [{ type: 'text', text: content }],
            endpoint: 'Moshu',
            model: 'auto',
            unfinished: false,
            error: false,
          },
        },
        { upsert: true },
      );
      parent = id;
    }
    return cid;
  }
  async function complete(req, res) {
    if (req.headers.authorization !== 'Bearer ' + secret) {
      res.writeHead(401);
      return res.end();
    }
    const respond = (status, value) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(value));
    };
    if (req.url.startsWith('/v1/models'))
      return respond(200, {
        object: 'list',
        data: modelModes.map((id) => ({ id, object: 'model', owned_by: 'moshu' })),
      });
    if (req.method !== 'POST' || !req.url.startsWith('/v1/chat/completions'))
      return respond(404, { error: { message: '未知接口' } });
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 24 * 1024 * 1024) throw new Error('输入文件过大，请在模枢项目中上传');
      chunks.push(c);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString()),
      last = data.messages?.findLast((m) => m.role === 'user');
    if (!last) throw new Error('消息中缺少用户输入');
    const parts = Array.isArray(last.content) ? last.content : [{ type: 'text', text: last.content }];
    const prompt = parts
      .filter((p) => p.type === 'text')
      .map((p) => p.text)
      .join('\n');
    const cid = req.headers['x-moshu-conversation'];
    if (!valid(cid)) throw new Error('LibreChat 缺少会话编号');
    const pid = await projectFor(cid, prompt),
      base = '/api/projects/' + encodeURIComponent(pid),
      assetIds = [];
    for (const item of parts.filter((p) => p.type === 'image_url')) {
      const m = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([a-z\d+/=\s]+)$/i.exec(
        item.image_url?.url || '',
      );
      if (!m) throw new Error('请从模枢工作台上传这张参考图');
      const r = await fetch(studioOrigin + base + '/uploads', {
        method: 'POST',
        headers: { 'Content-Type': m[1], 'X-Filename': 'reference.' + m[1].split('/')[1] },
        body: Buffer.from(m[2], 'base64'),
      });
      if (!r.ok) throw new Error('模枢未能保存参考图');
      assetIds.push((await r.json()).id);
    }
    const mid = req.headers['x-moshu-message'];
    const requestId = valid(mid) ? stableId(cid + ':' + mid) : randomUUID();
    const task = await studio(base + '/messages', {
      content: prompt,
      assetIds,
      mode: modelModes.includes(data.model) ? data.model : 'auto',
      requestId,
    });
    const deadline = Date.now() + 20 * 60 * 1000;
    let project, job;
    do {
      project = await studio(base);
      job = project.tasks.find((j) => j.id === task.id);
      if (!job) throw new Error('模枢项目中找不到此任务');
      if (!['queued', 'running'].includes(job.state)) break;
      await delay(850);
    } while (Date.now() < deadline);
    if (job.state !== 'done') throw new Error(job.message || '请在模枢项目中查看任务进度');
    let output =
      project.messages.findLast((m) => m.role === 'assistant' && m.taskId === job.id)?.content ||
      job.message ||
      '任务已完成。';
    if (job.assetIds?.length || job.previewUrl)
      output += '\n\n[查看项目作品](' + studioOrigin + '/#/project/' + pid + ')';
    const id = 'chatcmpl-' + task.id,
      created = Math.floor(Date.now() / 1000),
      model = data.model || 'auto';
    if (!data.stream)
      return respond(200, {
        id,
        object: 'chat.completion',
        created,
        model,
        choices: [{ index: 0, message: { role: 'assistant', content: output }, finish_reason: 'stop' }],
      });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    for (const [delta, reason] of [
      [{ role: 'assistant', content: output }, null],
      [{}, 'stop'],
    ])
      res.write(
        'data: ' +
          JSON.stringify({
            id,
            object: 'chat.completion.chunk',
            created,
            model,
            choices: [{ index: 0, delta, finish_reason: reason }],
          }) +
          '\n\n',
      );
    res.end('data: [DONE]\n\n');
  }
  return {
    complete,
    importProject,
    projectForConversation: async (id) =>
      valid(id) ? (await saved.findOne({ _id: id }))?.project : null,
  };
}
