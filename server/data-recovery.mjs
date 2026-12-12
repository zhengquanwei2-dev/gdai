import {cpSync,existsSync,lstatSync,mkdirSync,readdirSync,readFileSync,writeFileSync,rmSync,renameSync} from 'node:fs';
import {join,relative,resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {db,dataDir,id,now,fail,tx,touch} from './store.mjs';
import {json,body} from './http.mjs';
import {notifyProject} from './task-events.mjs';
import {hasPendingCanvas} from '../integrations/images/index.mjs';
import {hasPendingRealm} from '../integrations/images/realm.mjs';
import {
  assertProjectAccess,
  assertSnapshotAccess,
  isAdmin,
  projectScopeClause,
} from './security/tenant.mjs';
const root=join(dataDir,'recovery');
const tables=['projects','project_flags','conversations','messages','assets','tasks','project_drafts','project_versions','speech_tasks','speech_drafts','speech_batches','speech_batch_items','workflow_assistant_tasks','workflow_assistant_events','workflow_assistant_applications','resource_copies','model_preferences','task_events'];
db.exec('CREATE TABLE IF NOT EXISTS recovery_snapshots(id TEXT PRIMARY KEY,projectId TEXT,title TEXT,kind TEXT,bytes INTEGER,createdAt TEXT,expiresAt TEXT)');
const existsTable=table=>!!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
function filesIn(folder) {
  const result=[];
  function walk(dir){if(!existsSync(dir))return;if(lstatSync(dir).isSymbolicLink())fail('备份校验失败：不支持符号链接',422);for(const item of readdirSync(dir,{withFileTypes:true})){if(item.isSymbolicLink())fail('备份校验失败：不支持符号链接',422);const path=join(dir,item.name);if(item.isDirectory())walk(path);else if(item.isFile())result.push(path);}}
  walk(folder);return result;
}
function digest(file){return createHash('sha256').update(readFileSync(file)).digest('hex');}
export function verifySnapshotFiles(folder) {
  const actual=filesIn(folder).map(file=>relative(folder,file).split(sep).join('/')).sort();
  let manifest;
  try{manifest=JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8'));}catch{fail('备份校验失败，未改动当前数据。',422);}
  if(!Array.isArray(manifest))fail('备份校验失败，未改动当前数据。',422);
  const expected=manifest.map(item=>item.path).concat('manifest.json').sort();
  if(new Set(expected).size!==expected.length||JSON.stringify(actual)!==JSON.stringify(expected))fail('备份校验失败：文件清单不一致，未改动当前数据。',422);
  for(const item of manifest){const path=resolve(folder,item.path);if(!path.startsWith(resolve(folder)+sep)||!existsSync(path)||!lstatSync(path).isFile()||lstatSync(path).size!==item.bytes||digest(path)!==item.sha256)fail('备份校验失败，未改动当前数据。',422);}
  return manifest;
}
export function createProjectSnapshot(projectId,kind='backup') {
  const project=db.prepare('SELECT * FROM projects WHERE id=?').get(projectId);if(!project)fail('项目不存在',404);
  if(db.prepare("SELECT 1 FROM tasks WHERE projectId=? AND state IN ('running','queued')").get(projectId)
    || existsTable('speech_tasks')&&db.prepare("SELECT 1 FROM speech_tasks WHERE projectId=? AND state IN ('running','queued')").get(projectId)
    || existsTable('workflow_assistant_tasks')&&db.prepare("SELECT 1 FROM workflow_assistant_tasks WHERE projectId=? AND state IN ('running','queued')").get(projectId)
    ||hasPendingCanvas(projectId)||hasPendingRealm(join(dataDir,'workbenches'),projectId))fail('请先等待或停止项目中的任务再备份。',409);
  const key=id(),folder=join(root,key),temporary=folder+'.tmp';mkdirSync(temporary,{recursive:true});
  try{
    const rows={};for(const table of tables){if(!existsTable(table))continue;
      rows[table]=table==='projects'?[project]:table==='model_preferences'?db.prepare('SELECT * FROM model_preferences WHERE owner=?').all('project:'+projectId):table==='speech_batch_items'?db.prepare('SELECT * FROM speech_batch_items WHERE batchId IN (SELECT id FROM speech_batches WHERE projectId=?)').all(projectId):db.prepare('SELECT * FROM '+table+' WHERE projectId=?').all(projectId);
    }
    for(const [label,path] of [['project',join(dataDir,'projects',projectId)],['workbench',join(dataDir,'workbenches','image-workbenches',projectId)]])if(existsSync(path))cpSync(path,join(temporary,label),{recursive:true,filter:source=>!lstatSync(source).isSymbolicLink()});
    writeFileSync(join(temporary,'records.json'),JSON.stringify({version:1,projectId,rows}));
    const manifest=filesIn(temporary).map(file=>({path:relative(temporary,file).split(sep).join('/'),bytes:lstatSync(file).size,sha256:digest(file)}));
    writeFileSync(join(temporary,'manifest.json'),JSON.stringify(manifest));renameSync(temporary,folder);
    const createdAt=now(),expiresAt=kind==='trash'?new Date(Date.now()+30*86400000).toISOString():null;
    const snapCols = new Set(db.prepare('PRAGMA table_info(recovery_snapshots)').all().map(c => c.name));
    if (snapCols.has('ownerUserId')) {
      db.prepare('INSERT INTO recovery_snapshots(id,projectId,title,kind,bytes,createdAt,expiresAt,ownerUserId,workspaceId) VALUES(?,?,?,?,?,?,?,?,?)').run(key,projectId,project.title,kind,manifest.reduce((sum,item)=>sum+item.bytes,0),createdAt,expiresAt,project.ownerUserId||null,project.workspaceId||null);
    } else {
      db.prepare('INSERT INTO recovery_snapshots VALUES(?,?,?,?,?,?,?)').run(key,projectId,project.title,kind,manifest.reduce((sum,item)=>sum+item.bytes,0),createdAt,expiresAt);
    }
    return {id:key,title:project.title,createdAt,expiresAt};
  }catch(error){rmSync(temporary,{recursive:true,force:true});throw error;}
}
export function restoreProjectSnapshot(key) {
  const snapshot=db.prepare('SELECT * FROM recovery_snapshots WHERE id=?').get(key);if(!snapshot)fail('备份不存在',404);
  if(snapshot.kind!=='asset'&&db.prepare('SELECT 1 FROM projects WHERE id=?').get(snapshot.projectId))fail('原项目仍存在。为避免覆盖，请先删除原项目到回收站，再恢复所需版本。',409);
  const folder=join(root,key);verifySnapshotFiles(folder);
  const document=JSON.parse(readFileSync(join(folder,'records.json'),'utf8'));
  if(document.version!==1||document.projectId!==snapshot.projectId)fail('备份格式不受支持',422);
  if(snapshot.kind==='asset') {
    if(!db.prepare('SELECT 1 FROM projects WHERE id=?').get(snapshot.projectId))fail('请先恢复这个作品所属的项目。',409);
    const asset=document.asset;
    if(db.prepare('SELECT 1 FROM assets WHERE id=?').get(asset.id))fail('作品已存在，无需重复恢复。',409);
    const destination=join(dataDir,'projects',snapshot.projectId,'assets',asset.id);
    if(existsSync(destination))fail('作品目标文件已存在，请先核对。',409);
    try {
      cpSync(join(folder,'asset'),destination);
      tx(()=>{
        db.prepare('INSERT INTO assets(id,projectId,name,mime,path,metadata,createdAt) VALUES(?,?,?,?,?,?,?)').run(asset.id,asset.projectId,asset.name,asset.mime,asset.projectId+'/assets/'+asset.id,asset.metadata,asset.createdAt);
        for(const item of document.references){const row=db.prepare('SELECT assetIds FROM messages WHERE id=? AND projectId=?').get(item,snapshot.projectId);if(row)db.prepare('UPDATE messages SET assetIds=? WHERE id=?').run(JSON.stringify([...new Set([...JSON.parse(row.assetIds),asset.id])]),item);}
        for(const row of db.prepare('SELECT id,checkpoint FROM tasks WHERE projectId=?').all(snapshot.projectId)){const cp=JSON.parse(row.checkpoint);if(!cp.deletedAssetIds?.includes(asset.id))continue;cp.deletedAssetIds=cp.deletedAssetIds.filter(id=>id!==asset.id);cp.assetIds=[...new Set([...(cp.assetIds||[]),asset.id])];db.prepare('UPDATE tasks SET checkpoint=? WHERE id=?').run(JSON.stringify(cp),row.id);}
      });
    }catch(error){rmSync(destination,{force:true});throw error;}
    touch(snapshot.projectId);notifyProject(snapshot.projectId);
    return {projectId:snapshot.projectId,assetId:asset.id};
  }
  const moved=[];
  try {
    for(const [label,path] of [['project',join(dataDir,'projects',snapshot.projectId)],['workbench',join(dataDir,'workbenches','image-workbenches',snapshot.projectId)]]){
      if(!existsSync(join(folder,label)))continue;if(existsSync(path))fail('恢复目标目录已存在，请先核对本地文件。',409);
      moved.push(path);cpSync(join(folder,label),path,{recursive:true});
    }
    tx(()=>{for(const table of tables){if(!document.rows[table]?.length)continue;if(!existsTable(table))fail('当前版本缺少恢复所需的数据表');const columns=db.prepare('PRAGMA table_info('+table+')').all().map(column=>column.name);
      for(const row of document.rows[table]){const keys=Object.keys(row).filter(key=>!['task_events','workflow_assistant_events'].includes(table)||key!=='seq');if(keys.some(key=>!columns.includes(key)))fail('备份字段与当前版本不兼容');db.prepare('INSERT INTO '+table+'('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').run(...keys.map(key=>row[key]));}}
    });
  }catch(error){for(const path of moved)rmSync(path,{recursive:true,force:true});throw error;}
  touch(snapshot.projectId);notifyProject(snapshot.projectId);
  return {projectId:snapshot.projectId};
}
export function retainDeletedAsset(asset) {
  if(!existsSync(asset.path))return;
  const key=id(),folder=join(root,key);mkdirSync(folder,{recursive:true});
  try{
    cpSync(asset.path,join(folder,'asset'));
    const references=db.prepare('SELECT id,assetIds FROM messages WHERE projectId=?').all(asset.projectId).filter(row=>JSON.parse(row.assetIds).includes(asset.id)).map(row=>row.id);
    writeFileSync(join(folder,'records.json'),JSON.stringify({version:1,projectId:asset.projectId,asset,references}));
    const manifest=filesIn(folder).map(file=>({path:relative(folder,file).split(sep).join('/'),sha256:digest(file),bytes:lstatSync(file).size}));
    writeFileSync(join(folder,'manifest.json'),JSON.stringify(manifest));
    const projRow = db.prepare('SELECT * FROM projects WHERE id=?').get(asset.projectId);
    const snapCols = new Set(db.prepare('PRAGMA table_info(recovery_snapshots)').all().map(c => c.name));
    if (snapCols.has('ownerUserId')) {
      db.prepare('INSERT INTO recovery_snapshots(id,projectId,title,kind,bytes,createdAt,expiresAt,ownerUserId,workspaceId) VALUES(?,?,?,?,?,?,?,?,?)').run(key,asset.projectId,asset.name,'asset',manifest.reduce((sum,item)=>sum+item.bytes,0),now(),new Date(Date.now()+30*86400000).toISOString(),projRow?.ownerUserId||null,projRow?.workspaceId||null);
    } else {
      db.prepare('INSERT INTO recovery_snapshots VALUES(?,?,?,?,?,?,?)').run(key,asset.projectId,asset.name,'asset',manifest.reduce((sum,item)=>sum+item.bytes,0),now(),new Date(Date.now()+30*86400000).toISOString());
    }
  }catch(error){rmSync(folder,{recursive:true,force:true});throw error;}
}
export function purgeExpiredSnapshots() {
  const ts = now();
  const expired = db
    .prepare('SELECT id FROM recovery_snapshots WHERE expiresAt IS NOT NULL AND expiresAt <= ?')
    .all(ts);
  let removed = 0;
  for (const snap of expired) {
    try {
      rmSync(join(root, snap.id), { recursive: true, force: true });
      db.prepare('DELETE FROM recovery_snapshots WHERE id=?').run(snap.id);
      removed += 1;
    } catch {}
  }
  return removed;
}

export async function handleRecovery(req,res,path,user = null) {
  if(path==='/api/recovery'&&req.method==='GET'){
    const snapCols = new Set(db.prepare('PRAGMA table_info(recovery_snapshots)').all().map(c => c.name));
    const snapshots = user && !isAdmin(user) && snapCols.has('ownerUserId')
      ? db.prepare('SELECT * FROM recovery_snapshots WHERE ownerUserId=? ORDER BY createdAt DESC LIMIT 100').all(user.id)
      : db.prepare('SELECT * FROM recovery_snapshots ORDER BY createdAt DESC LIMIT 100').all();
    json(res,{snapshots,retentionDays:30});return true;
  }
  const match=/^\/api\/recovery\/([a-f\d-]{36})\/restore$/.exec(path);
  if(match&&req.method==='POST'){
    if (user) assertSnapshotAccess(user, match[1]);
    json(res,restoreProjectSnapshot(match[1]));return true;
  }
  const backup=/^\/api\/projects\/([a-f\d-]{36})\/backup$/.exec(path);
  if(backup&&req.method==='POST'){
    if (user) assertProjectAccess(user, backup[1]);
    json(res,createProjectSnapshot(backup[1]));return true;
  }
  if(path==='/api/storage'&&req.method==='GET'){
    const scope = user ? projectScopeClause(user, { alias: 'p' }) : null;
    const projectRows = scope
      ? db.prepare(`SELECT p.id,p.title FROM projects p WHERE ${scope.sql}`).all(...scope.params)
      : db.prepare('SELECT id,title FROM projects').all();
    const snapCols = new Set(db.prepare('PRAGMA table_info(recovery_snapshots)').all().map(c => c.name));
    const recoveryBytes = user && !isAdmin(user) && snapCols.has('ownerUserId')
      ? db.prepare('SELECT coalesce(sum(bytes),0) AS total FROM recovery_snapshots WHERE ownerUserId=?').get(user.id).total
      : db.prepare('SELECT coalesce(sum(bytes),0) AS total FROM recovery_snapshots').get().total;
    json(res,{projects:projectRows.map(project=>({...project,bytes:filesIn(join(dataDir,'projects',project.id)).reduce((sum,file)=>sum+lstatSync(file).size,0)})),recoveryBytes});return true;
  }
  return false;
}
