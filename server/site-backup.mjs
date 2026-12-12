import {cpSync,existsSync,lstatSync,mkdirSync,readdirSync,readFileSync,writeFileSync,rmSync,renameSync,statfsSync} from 'node:fs';
import {join,relative,sep,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {db,dataDir,id,now,fail} from './store.mjs';
import {verifySnapshotFiles} from './data-recovery.mjs';
import {hasPendingCanvas} from '../integrations/images/index.mjs';
import {hasPendingRealm} from '../integrations/images/realm.mjs';
import {json} from './http.mjs';

const backupRoot=join(dataDir,'backups'), restoredRoot=join(dataDir,'restored-sites');
const skipped=new Set(['backups','restored-sites','studio.sqlite','studio.sqlite-wal','studio.sqlite-shm','manifest.json','backup-info.json']);
function walk(folder) {
  if(lstatSync(folder).isSymbolicLink())fail('备份不支持符号链接',422);
  return readdirSync(folder,{withFileTypes:true}).flatMap(item=>{
    const path=join(folder,item.name);if(item.isSymbolicLink())fail('备份不支持符号链接',422);
    return item.isDirectory()?walk(path):item.isFile()?[path]:[];
  });
}
function assertIdle() {
  for(const table of ['tasks','speech_tasks','workflow_assistant_tasks'])if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)
    &&db.prepare("SELECT 1 FROM "+table+" WHERE state IN ('running','queued') LIMIT 1").get())fail('请等待或停止生成任务后再备份。',409);
  for(const p of db.prepare('SELECT id FROM projects').all())if(hasPendingCanvas(p.id)||hasPendingRealm(join(dataDir,'workbenches'),p.id))fail('请等待图像任务结束后再备份。',409);
}
function verifyDatabase(folder) {
  const check=new DatabaseSync(join(folder,'studio.sqlite'),{readOnly:true});
  try {
    if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||check.prepare('PRAGMA foreign_key_check').all().length)fail('备份数据库校验失败',422);
    for(const asset of check.prepare('SELECT id,projectId FROM assets').all())if(!existsSync(join(folder,'projects',asset.projectId,'assets',asset.id)))fail('备份缺少作品文件',422);
    if(check.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workflow_library'").get()) {
      for(const row of check.prepare('SELECT packet FROM workflow_library').all())for(const media of JSON.parse(row.packet).files||[])if(media.blob&&(!/^[a-f\d]{64}$/.test(media.blob)||!existsSync(join(folder,'workflow-media',media.blob.slice(0,2),media.blob))))fail('备份缺少工作流独立素材',422);
    }
    return {projects:check.prepare('SELECT count(*) AS n FROM projects').get().n,messages:check.prepare('SELECT count(*) AS n FROM messages').get().n,assets:check.prepare('SELECT count(*) AS n FROM assets').get().n};
  }finally{check.close();}
}
export function createSiteBackup() {
  assertIdle();mkdirSync(backupRoot,{recursive:true});
  const key=id(),temporary=join(backupRoot,key+'.tmp'),folder=join(backupRoot,key);
  const sources=readdirSync(dataDir).filter(name=>!skipped.has(name));
  const bytes=sources.reduce((total,name)=>{const path=join(dataDir,name);return total+(lstatSync(path).isDirectory()?walk(path).reduce((sum,file)=>sum+lstatSync(file).size,0):lstatSync(path).size);},lstatSync(join(dataDir,'studio.sqlite')).size);
  const disk=statfsSync(dataDir);if(disk.bavail*disk.bsize<bytes+16*1024*1024)fail('磁盘剩余空间不足，请先清理空间或将数据迁移到其他磁盘。',507);
  mkdirSync(temporary);
  try {
    // Synchronous snapshot/copy prevents this process from accepting writes halfway through.
    db.prepare('VACUUM INTO ?').run(join(temporary,'studio.sqlite'));
    for(const name of sources){const source=join(dataDir,name);if(lstatSync(source).isSymbolicLink())fail('备份不支持符号链接');cpSync(source,join(temporary,name),{recursive:true});}
    const counts=verifyDatabase(temporary),createdAt=now();
    writeFileSync(join(temporary,'backup-info.json'),JSON.stringify({version:1,id:key,createdAt,counts,localOnly:true,containsEncryptedCredentials:true}));
    const manifest=walk(temporary).map(file=>({path:relative(temporary,file).split(sep).join('/'),bytes:lstatSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')}));
    writeFileSync(join(temporary,'manifest.json'),JSON.stringify(manifest));
    verifySnapshotFiles(temporary);renameSync(temporary,folder);
    return {id:key,createdAt,counts,bytes:manifest.reduce((sum,item)=>sum+item.bytes,0)};
  }catch(error){rmSync(temporary,{recursive:true,force:true});throw error;}
}
export function listSiteBackups() {
  if(!existsSync(backupRoot))return [];
  return readdirSync(backupRoot).filter(name=>/^[a-f\d-]{36}$/.test(name)).flatMap(name=>{try{return [JSON.parse(readFileSync(join(backupRoot,name,'backup-info.json'),'utf8'))];}catch{return [];}}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export function restoreSiteBackup(key) {
  if(!/^[a-f\d-]{36}$/.test(key))fail('无效备份');
  const folder=join(backupRoot,key);if(!existsSync(folder))fail('备份不存在',404);
  verifySnapshotFiles(folder);verifyDatabase(folder);
  mkdirSync(restoredRoot,{recursive:true});const destination=join(restoredRoot,key),temporary=destination+'.tmp';
  if(existsSync(destination)||existsSync(temporary))fail('这个独立恢复目录已存在，当前数据没有被覆盖。',409);
  try{cpSync(folder,temporary,{recursive:true});verifySnapshotFiles(temporary);const counts=verifyDatabase(temporary);renameSync(temporary,destination);return {path:resolve(destination),counts,activeDataUnchanged:true};}
  catch(error){rmSync(temporary,{recursive:true,force:true});throw error;}
}
export function handleSiteBackup(req,res,path) {
  if(path==='/api/site-backups'&&req.method==='GET'){json(res,{backups:listSiteBackups()});return true;}
  if(path==='/api/site-backups'&&req.method==='POST'){json(res,createSiteBackup(),201);return true;}
  const match=/^\/api\/site-backups\/([a-f\d-]{36})\/restore$/.exec(path);
  if(match&&req.method==='POST'){json(res,restoreSiteBackup(match[1]));return true;}return false;
}
