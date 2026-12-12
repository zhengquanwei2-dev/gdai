import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {pettingDetector} from '../public/character-petting.js';
const temporary=await mkdtemp(join(tmpdir(),'moshu-media-contract-'));
process.env.MOSHU_DATA=temporary;
const store=await import('../server/store.mjs');
const {handleMediaPreview}=await import('../server/media-preview.mjs');
const {handleClientContract}=await import('../server/client-contract.mjs');
const {deleteAsset}=await import('../server/asset-api.mjs');
let writes=0;
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(handleClientContract(req,res,url))return;if(await handleMediaPreview(req,res,url))return;if(req.method==='POST')writes++;res.end('ok');}catch(e){res.writeHead(e.status||500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}));}}).listen(0,'127.0.0.1');
await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));store.db.close();await rm(temporary,{recursive:true,force:true});});
test('thumbnail caches deduplicated original-preserving images; deleted sources cannot use cached derivatives',async()=>{
  const project=store.newProject('缩略图验收'),buffer=await sharp({create:{width:1200,height:800,channels:3,background:'#559966'}}).png().toBuffer();
  const asset=store.addAsset({projectId:project.id,name:'花园.png',mime:'image/png',buffer,metadata:{}});
  const path=store.single('assets',asset.id).path,hash=()=>readFile(path).then(b=>createHash('sha256').update(b).digest('hex'));
  const before=await hash(),url=origin+'/api/resources/'+asset.id+'/thumbnail?width=320';
  const responses=await Promise.all([fetch(url),fetch(url)]);for(const response of responses){assert.equal(response.status,200);const image=await sharp(Buffer.from(await response.arrayBuffer())).metadata();assert.equal(image.width,320);assert.equal(image.height,213);assert.equal(image.format,'webp');}
  assert.equal(await hash(),before);assert.equal((await readdir(join(temporary,'cache','thumbnails'))).length,1);
  assert.equal((await fetch(url.replace('320','321'))).status,400);
  deleteAsset(project.id,asset.id);assert.equal((await fetch(url)).status,404);
});
test('corrupt images report preview error without changing the source',async()=>{
  const project=store.newProject('坏图'),asset=store.addAsset({projectId:project.id,name:'坏图.png',mime:'image/png',buffer:Buffer.from('not a png'),metadata:{}});
  assert.equal((await fetch(origin+'/api/resources/'+asset.id+'/thumbnail')).status,422);
  assert.equal((await readFile(store.single('assets',asset.id).path)).toString(),'not a png');
});
test('old browser writes are rejected before mutation; current browser and read-only access remain usable',async()=>{
  const response=await fetch(origin+'/api/projects',{method:'POST',headers:{'sec-fetch-site':'same-origin'},body:'{}'});
  assert.equal(response.status,409);assert.equal((await response.json()).code,'CLIENT_UPGRADE_REQUIRED');assert.equal(writes,0);
  assert.equal((await fetch(origin+'/api/projects',{method:'POST',headers:{'sec-fetch-site':'same-origin','X-Moshu-Client':'fusion-2'},body:'{}'})).status,200);assert.equal(writes,1);
  assert.equal((await fetch(origin+'/api/client-contract')).status,200);assert.equal((await fetch(origin+'/api/projects')).status,200);
});
test('petting needs deliberate strokes and respects inactivity, cooldown, and reduced-motion disable',()=>{
  const detector=pettingDetector();const stroke=(start,enabled=true)=>[.2,.5,.8,.5,.2,.5,.8,.5,.2,.5].map((x,i)=>detector.move(x,.3,start+i*90,enabled));
  assert.equal(stroke(0).filter(Boolean).length,1);assert.equal(stroke(1000).some(Boolean),false);assert.equal(stroke(6000,false).some(Boolean),false);assert.equal(stroke(8000).filter(Boolean).length,1);
  detector.reset();assert.equal(detector.move(.5,.9,15000),false);
});
test('uncertain homepage project creation reuses one persisted request identity',()=>{
  const requestId=store.id(),before=store.listProjects().length;
  const first=store.newProject('花园需求',requestId),second=store.newProject('花园需求',requestId);
  assert.equal(first.id,second.id);assert.equal(store.listProjects().length,before+1);
  assert.notEqual(store.newProject('另一个首页草稿',store.id()).id,first.id);
});
