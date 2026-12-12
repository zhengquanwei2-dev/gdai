import { existsSync, renameSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { body, json } from './http.mjs';
import {
  db,
  fail,
  id,
  now,
  dataDir,
  projectDir,
  conversationFor,
  listConversations,
  touch,
  tx,
} from './store.mjs';
import { readDraft, writeDraft } from './drafts.mjs';
import { createProjectSnapshot } from './data-recovery.mjs';
import { hasPendingCanvas } from '../integrations/images/index.mjs';
import { hasPendingRealm } from '../integrations/images/realm.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const roots = [
  join(dataDir, 'projects'),
  join(dataDir, 'workbenches', 'image-workbenches'),
];
db.exec(
  'CREATE TABLE IF NOT EXISTS deleted_project_files(rootIndex INTEGER, token TEXT, PRIMARY KEY(rootIndex,token))',
);
function cleanDeleted() {
  for (const { rootIndex, token } of db
    .prepare('SELECT * FROM deleted_project_files')
    .all()) {
    if (!roots[rootIndex] || !uuid.test(token)) continue;
    const path = resolve(roots[rootIndex], '.deleted-' + token);
    if (dirname(path) !== resolve(roots[rootIndex])) continue;
    try {
      rmSync(path, {
        recursive: true,
        force: true,
        maxRetries: 2,
        retryDelay: 50,
      });
      db.prepare(
        'DELETE FROM deleted_project_files WHERE rootIndex=? AND token=?',
      ).run(rootIndex, token);
    } catch {
      /* On Windows an open preview file can stay locked until closed. */
    }
  }
}
cleanDeleted();
function active(k, cid) {
  return db
    .prepare(
      "SELECT 1 FROM tasks WHERE projectId=? AND state IN ('queued','running') " +
        (cid
          ? "AND coalesce(json_extract(params,'$.conversationId'),projectId)=?"
          : '') +
        ' LIMIT 1',
    )
    .get(k, ...(cid ? [cid] : []));
}
function projectHasActiveWork(k) {
  if (active(k)) return true;
  for (const table of ['speech_tasks', 'workflow_assistant_tasks']) {
    if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table) &&
        db.prepare("SELECT id FROM " + table + " WHERE projectId=? AND state IN ('queued','running') LIMIT 1").get(k)) return true;
  }
  return hasPendingCanvas(k) || hasPendingRealm(join(dataDir, 'workbenches'), k);
}
export function newConversation(k, title = '新对话') {
  projectDir(k);
  const trimmed = typeof title === 'string' && title.trim();
  if (!trimmed || trimmed.length > 100) fail('请填写 1 至 100 字的对话名称');
  const cid = id(),
    time = now();
  db.prepare(
    'INSERT INTO conversations(id,projectId,title,createdAt,updatedAt) VALUES(?,?,?,?,?)',
  ).run(cid, k, trimmed, time, time);
  touch(k);
  return conversationFor(k, cid);
}
function setFlag(k, cid, values) {
  const keys = Object.keys(values);
  if (
    keys.length !== 1 ||
    !['pinned', 'archived'].includes(keys[0]) ||
    typeof values[keys[0]] !== 'boolean'
  )
    fail('操作无效');
  const key = keys[0],
    v = Number(values[key]);
  if (key === 'archived' && v && (cid ? active(k, cid) : projectHasActiveWork(k)))
    fail('请等正在运行的任务完成或先停止任务。', 409);
  tx(() => {
    if (cid) {
      db.prepare(
        'UPDATE conversations SET ' + key + '=? WHERE projectId=? AND id=?',
      ).run(v, k, cid);
      if (
        !db
          .prepare(
            'SELECT 1 FROM conversations WHERE projectId=? AND archived=0',
          )
          .get(k)
      )
        newConversation(k);
    } else {
      db.prepare(
        'INSERT INTO project_flags(projectId,' +
          key +
          ') VALUES(?,?) ON CONFLICT(projectId) DO UPDATE SET ' +
          key +
          '=excluded.' +
          key,
      ).run(k, v);
    }
  });
}
function deleteConversation(k, cid) {
  if (active(k, cid)) fail('请等这段对话的任务完成或先停止任务。', 409);
  tx(() => {
    db.prepare(
      'DELETE FROM messages WHERE projectId=? AND conversationId=?',
    ).run(k, cid);
    db.prepare('DELETE FROM project_drafts WHERE projectId=? AND kind=?').run(
      k,
      cid === k ? 'chat' : 'chat/' + cid,
    );
    // Project assets, version snapshots and reproducible image recipes belong to the project.
    const textTasks = db
      .prepare(
        `SELECT id FROM tasks WHERE projectId=? AND coalesce(json_extract(params,'$.conversationId'),projectId)=?
      AND (json_extract(params,'$.mode')='chat' OR (json_extract(params,'$.mode')='auto' AND json_extract(checkpoint,'$.plan.steps')='["chat"]'))`,
      )
      .all(k, cid);
    for (const { id } of textTasks) {
      db.prepare('DELETE FROM task_events WHERE projectId=? AND taskId=?').run(
        k,
        id,
      );
      db.prepare('DELETE FROM tasks WHERE projectId=? AND id=?').run(k, id);
    }
    db.prepare('DELETE FROM conversations WHERE projectId=? AND id=?').run(
      k,
      cid,
    );
    if (
      !db
        .prepare('SELECT 1 FROM conversations WHERE projectId=? AND archived=0')
        .get(k)
    )
      newConversation(k);
  });
}
function deleteProject(k) {
  projectDir(k);
  if (!uuid.test(k)) fail('无效项目');
  if (projectHasActiveWork(k))
    fail('项目中还有任务，请等它完成或先停止任务。', 409);
  const moved = [];
  createProjectSnapshot(k,'trash');
  try {
    tx(() => {
      for (const [index, root] of roots.entries()) {
        const src = resolve(root, k),
          token = id(),
          dst = resolve(root, '.deleted-' + token);
        if (dirname(src) !== resolve(root) || dirname(dst) !== resolve(root))
          fail('项目路径无效');
        if (!existsSync(src)) continue;
        renameSync(src, dst);
        moved.push([src, dst]);
        db.prepare('INSERT INTO deleted_project_files VALUES(?,?)').run(
          index,
          token,
        );
      }
      db.prepare('DELETE FROM task_events WHERE projectId=?').run(k);
      db.prepare('DELETE FROM projects WHERE id=?').run(k);
      if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='model_preferences'").get())
        db.prepare('DELETE FROM model_preferences WHERE owner=?').run('project:' + k);
    });
  } catch (error) {
    for (const [src, dst] of moved.reverse()) renameSync(dst, src);
    throw error;
  }
  cleanDeleted();
}
export async function handleRecords(req, res, k, rest) {
  const preview=/^conversations\/([\da-f-]{36})\/preview$/.exec(rest);
  if(preview&&req.method==='GET'){
    conversationFor(k,preview[1],{allowArchived:true});
    const limit=Math.max(1,Math.min(10000,Number(new URL(req.url,'http://localhost').searchParams.get('limit'))||200));
    const messages=db.prepare('SELECT * FROM (SELECT rowid AS position,* FROM messages WHERE projectId=? AND conversationId=? ORDER BY rowid DESC LIMIT ?) ORDER BY position').all(k,preview[1],limit).map(message=>({...message,assetIds:JSON.parse(message.assetIds)}));
    json(res,{messages,messageCount:db.prepare('SELECT count(*) AS n FROM messages WHERE projectId=? AND conversationId=?').get(k,preview[1]).n});return true;
  }
  const branch=/^conversations\/([\da-f-]{36})\/branch$/.exec(rest);
  if(branch && req.method==='POST') {
    const input=await body(req);conversationFor(k,branch[1]);
    if(input.content!==undefined&&(typeof input.content!=='string'||!input.content.trim()||input.content.length>32000))fail('请填写1至32000字的需求');
    if(active(k,branch[1]))fail('请先停止当前对话的任务，再创建分支。',409);
    const anchor=db.prepare('SELECT rowid,* FROM messages WHERE projectId=? AND conversationId=? AND id=?').get(k,branch[1],input.messageId);
    if(!anchor)fail('找不到分支起点',404);
    const source=db.prepare('SELECT * FROM messages WHERE projectId=? AND conversationId=? AND rowid<=? ORDER BY rowid').all(k,branch[1],anchor.rowid);
    const user=anchor.role==='user'?anchor:[...source].reverse().find(message=>message.role==='user');
    if(!user)fail('找不到要重新回答的需求');
    let created;
    tx(()=>{
      created=newConversation(k,String(input.title||'另一种方案').slice(0,100));
      for(const item of source){
        if(item.id===user.id)break;
        db.prepare('INSERT INTO messages(id,projectId,role,content,assetIds,taskId,createdAt,conversationId) VALUES(?,?,?,?,?,NULL,?,?)').run(id(),k,item.role,item.content,item.assetIds,item.createdAt,created.id);
      }
      writeDraft(k,'chat/'+created.id,{revision:0,data:{text:String(input.content??user.content),assetIds:JSON.parse(user.assetIds),mode:'chat'}});
    });
    json(res,{conversation:created,content:String(input.content??user.content),assetIds:JSON.parse(user.assetIds),sourceMessageId:user.id},201);return true;
  }
  const projectAction = rest === 'record';
  const match = /^conversations(?:\/([\da-f-]{36})(\/draft)?)?$/.exec(rest);
  if (!match && !projectAction) return false;
  projectDir(k);
  const cid = match?.[1];
  if (cid) conversationFor(k, cid, { allowArchived: true });
  if (match?.[2]) {
    const kind = cid === k ? 'chat' : 'chat/' + cid;
    if (req.method === 'GET') json(res, readDraft(k, kind));
    else if (req.method === 'PUT') {
      const input = await body(req, 8 * 1024 * 1024);
      conversationFor(k, cid);
      json(res, writeDraft(k, kind, input));
    } else fail('不支持的操作', 405);
  } else if (match && !cid) {
    if (req.method === 'GET')
      json(res, { conversations: listConversations(k) });
    else if (req.method === 'POST')
      json(res, newConversation(k, (await body(req)).title), 201);
    else fail('不支持的操作', 405);
  } else if (req.method === 'PATCH') {
    const input = await body(req);
    projectDir(k);
    if (cid) conversationFor(k, cid, { allowArchived: true });
    setFlag(k, cid, input);
    json(res, { ok: true });
  } else if (req.method === 'DELETE') {
    const input = await body(req);
    if (input.confirm !== (cid || k)) fail('请确认要删除的记录');
    if (cid) {
      conversationFor(k, cid, { allowArchived: true });
      deleteConversation(k, cid);
    } else deleteProject(k);
    json(res, { ok: true });
  } else fail('不支持的操作', 405);
  return true;
}
