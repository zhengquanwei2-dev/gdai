import {build} from 'esbuild';
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),pub=resolve(here,'../../public'),src=resolve(here,'realm-source');
await build({
 absWorkingDir:here,entryPoints:['realm-entry.jsx'],outfile:resolve(pub,'image-model/app.js'),bundle:true,minify:true,jsx:'automatic',charset:'utf8',
 alias:{'@':src},define:{'process.env.NODE_ENV':'"production"'},
 plugins:[{name:'realm-api-path',setup(b){
   b.onLoad({filter:/[\\/]components[\\/]client-api\.ts$/},args=>({contents:readFileSync(args.path,'utf8').replace('await fetch(url,','await fetch(window.moshuRealmApi(url),'),loader:'ts'}));
   b.onLoad({filter:/WorkbenchClient\.tsx$/},args=>({contents:readFileSync(args.path,'utf8').replace(/setSourceImageIds\(\[nextSourceImageId\]\);\s*setSourcePreviews\(\[\]\);/,'setSourceImageIds([nextSourceImageId]); setSourcePreviews(window.moshuSourcePreview ? [window.moshuSourcePreview] : []);'),loader:'tsx'}));
 }}]
});
copyFileSync(resolve(src,'app/globals.css'),resolve(pub,'image-model/style.css'));
copyFileSync(resolve(src,'LICENSE'),resolve(pub,'image-model/LICENSE'));
// Adapt the verified v0.26.0 release to a subpath. Keep the actual canvas, renderer and workflow dispatcher.
const bundle=resolve(pub,'image-comfy/assets/index-D7M-UjEH.js');
let js=readFileSync(bundle,'utf8');
const marker='}]);ltt();document.body.style.fontFamily';
if(js.includes(marker)){
 js=js.replace(marker,'}],{basename:"/studio/comfy"});ltt();document.body.style.fontFamily')
    .replace(/(["'`])\/(icons|images|presets|workflows|plugins)\//g,'$1/studio/comfy/$2/')
    .replaceAll('"/logo.svg"','"/studio/comfy/logo.svg"')
    .replaceAll('"infinite-canvas:ai_config_store"','("infinite-canvas:ai_config_store:"+window.moshuProject)')
    .replaceAll('name:"infinite-canvas",storeName:"app_state"','name:"infinite-canvas-"+window.moshuProject,storeName:"app_state"');
 writeFileSync(bundle,js);
} else if(!js.includes('{basename:"/studio/comfy"});ltt();')) throw new Error('Infinite Canvas bundle differs from v0.26.0.');
js=js.replaceAll('url(/logo.svg)','url(/studio/comfy/logo.svg)')
     .replaceAll('name:"infinite-canvas",storeName:', 'name:"infinite-canvas-"+window.moshuProject,storeName:')
     .replaceAll('fetch("/api/collab/network-ip")','fetch("/studio/comfy/network-ip")');
writeFileSync(bundle,js);
copyFileSync(resolve(here,'comfy-entry.html'),resolve(pub,'image-comfy/index.html'));

