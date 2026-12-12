import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {build} from 'vite';

test('V2 initial imports exclude heavy companion renderers', async () => {
  const outDir=await mkdtemp(join(tmpdir(),'moshu-entry-'));
  try {
    const modules = new Map();
    const inspect = {
      name: 'inspect-startup-modules',
      generateBundle(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type === 'chunk') modules.set(output.fileName, Object.keys(output.modules));
        }
      },
    };
    await build({configFile:'web/vite.config.mjs',logLevel:'silent',plugins:[inspect],build:{outDir,manifest:true}});
    const manifest=JSON.parse(await readFile(join(outDir,'.vite/manifest.json'),'utf8'));
    const pending=['index.html'], visited=new Set();
    while(pending.length) {
      const key=pending.pop();
      if (visited.has(key)) continue;
      visited.add(key);
      const chunk=manifest[key];
      assert.ok(!/vendor-(3d|live2d)|(?:Celadon|Three|Live2D)CompanionCanvas/.test(chunk.file),'initial import: '+chunk.file);
      const renderer = (modules.get(chunk.file) || []).find(id =>
        /\/node_modules\/(?:three|@react-three\/fiber|@pixiv\/three-vrm[^/]*|pixi\.js|@pixi\/[^/]+|pixi-live2d[^/]*)\//.test(id.split(sep).join('/')));
      assert.ok(!renderer, 'eager renderer module in '+chunk.file+': '+renderer);
      pending.push(...(chunk.imports || []));
    }
  } finally {await rm(outDir,{recursive:true,force:true});}
});
