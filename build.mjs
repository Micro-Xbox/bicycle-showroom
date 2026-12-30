// Reuse the self-contained exhibit as the source for its immutable model and
// fallback image, so a clean checkout never depends on Blender or a CDN.
import {build} from 'esbuild';
import {frames} from './src/frames.js';
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const read=path=>readFile(path,'utf8');
const file='exhibits/speedmax/index.html';
const previous=await read(file);
const encoded=key=>previous.match(new RegExp('window\\.'+key+'="([A-Za-z0-9+/=]+)"'))[1];
const glb=encoded('dataGLB'), poster=encoded('fallback');
if(gunzipSync(Buffer.from(glb,'base64')).toString('ascii',0,4)!=='glTF') throw Error('Missing model');
const photos={};
for(const {id} of frames){
  if(id!=='speedmax')photos[id]=await readFile('assets/'+id+'.jpg','base64');
}
const out=await build({entryPoints:['src/viewer.js'],bundle:true,write:false,minify:true,platform:'browser',target:'es2022'});
const readStyle=await read("src/viewer.css");
const html=(await read('src/viewer.html'))
 .replace('__STYLE__',()=>readStyle)
 .replace('__BINARY__',glb)
 .replace('__POSTER__',poster)
 .replace('__ROAD_PHOTOS__',JSON.stringify(photos))
 .replace('__BUNDLE__',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
 .replace('__LICENSE__',await read('node_modules/three/LICENSE'));
await writeFile(file,html);
