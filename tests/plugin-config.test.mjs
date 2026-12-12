import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('plugin revisions preserve encrypted old snapshots and never expose saved credentials',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'moshu-plugin-config-'));process.env.MOSHU_DATA=folder;
  const store=await import('../server/store.mjs'),{updatePlugin}=await import('../server/plugin-config.mjs');
  t.after(()=>{store.db.close();rmSync(folder,{recursive:true,force:true});});
  const config=store.settings();config.plugins=[{id:'remote',name:'Remote',url:'https://tools.example/mcp',apiKey:'fixture-private-token',revision:1}];store.saveSettings(config);
  const submitted=store.sealSecret(JSON.stringify(store.settings().plugins));
  const revised=updatePlugin('remote',{name:'Updated',url:'https://new.example/mcp',revision:1,apiKey:''});
  assert.equal(revised.revision,2);assert.equal(revised.hasKey,true);assert.equal(revised.apiKey,undefined);
  assert.equal(store.db.prepare('SELECT document FROM settings').get().document.includes('fixture-private-token'),false);
  const old=JSON.parse(store.openSecret(submitted))[0];assert.equal(old.url,'https://tools.example/mcp');assert.equal(old.revision,1);assert.equal(old.apiKey,'fixture-private-token');
  assert.throws(()=>updatePlugin('remote',{name:'Stale',url:'https://stale.example',revision:1}),/其他页面更新/);
  const cleared=updatePlugin('remote',{name:'Cleared',url:'https://new.example/mcp',revision:2,clearKey:true});assert.equal(cleared.hasKey,false);assert.equal(cleared.revision,3);
  assert.equal(store.settings().plugins[0].apiKey,undefined);
});
