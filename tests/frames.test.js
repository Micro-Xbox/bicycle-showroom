import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFrames,dimensions,frames} from '../src/frames.js';
import {initial,normalize,configure,summary,decode,displayBuild} from '../src/options.js';
test('Original links, partial model links and mixed builds',()=>{
  assert.deepEqual(decode('#drive=105&brake=force','frame=ultimate'),{...initial,drive:'105',brake:'force'});
  assert.equal(decode('#frame=unknown','').frame,'speedmax');
  for(const item of frames){
    assert.deepEqual(decode('#frame='+item.id,'drive=claris'),displayBuild(item.id));
    const prev=normalize({drive:'apex',brake:'105',paint:'blue',front:'gp',rear:'tt',wheel:'low'});
    const next=configure(prev,'frame',item.id);
    assert.deepEqual(next,{...prev,frame:item.id,paint:item.base?item.id:prev.paint});
    assert.deepEqual(decode('#'+new URLSearchParams(next),''),next);
    assert.deepEqual(summary(next)[0],['车架','Canyon '+item.name+' · '+item.size]);
  }
});
test('Frame swaps move axle, brake and chain, with exact Speedmax restoration',async()=>{
 const html=readFileSync('exhibits/speedmax/index.html','utf8');
 const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
 const mats=new Map();
 scene.traverse(m=>{if(m.material)mats.set(m.material.name.slice(0,2),m.material)});
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(o,k)=>o[k]||(()=>{})})})};
 const system=createFrames(scene,new Set([mats.get('01')]),new Set([mats.get('02')]));
 const chain=scene.children[14].children[0].geometry.attributes.position.array;
 const original=chain.slice();
 for(const item of [...frames,frames[1],frames[0]]){
   const road=(item.base||item.id)!=='speedmax';
   system.change(item,false);
   const group=scene.children[15];
   assert.equal(group.children.length,road?3:0);
   const {bx,by}=dimensions(item);
   for(const i of [7,9])assert.ok(Math.abs(scene.children[i].position.x*1000-item.wb)<.001);
   assert.ok(Math.abs(scene.children[11].position.x*1000-bx)<.001);
   assert.ok(Math.abs(scene.children[11].position.y*1000-by)<.001);
   assert.equal(scene.children[6].visible,!road);
   if(!road)assert.deepEqual(chain,original);
   group.traverse(o=>{
     if(o.isMesh)for(const a of Object.values(o.geometry.attributes))
       assert.ok(a.array.every(Number.isFinite),o.name);
   });
   system.display(true);
   if(road)assert.deepEqual(group.children.map(o=>o.visible),[true,false,false]);
   assert.equal(scene.children[0].visible,!road);
   assert.ok(scene.children.slice(2,15).every(o=>!o.visible));
 }
});

test('Stock decals use the official contour and TT cockpit survives cross-model switching',async()=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const mats=new Map();
  scene.traverse(m=>{if(m.material)mats.set(m.material.name.slice(0,2),m.material)});
  const {path}=await import('../src/wordmark.js');
  let contour='';
  globalThis.Path2D=class {constructor(svg){contour=svg}};
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(o,k)=>o[k]||(()=>{})})})};
  const system=createFrames(scene,new Set([mats.get('01')]),new Set([mats.get('02')]));
  assert.equal(contour,path);
  assert.ok(contour.length>500);
  for(const i of [0,1,2,5]){
    const group=scene.children[i];
    const decal=group.getObjectByName('Canyon / vector transfer');
    assert.ok(decal.geometry.index.count>10);
    assert.equal(decal.material.transparent,true);
    assert.ok(decal.geometry.attributes.uv.array.every(Number.isFinite));
    assert.ok(!group.children.find(m=>m.name.includes('stencil')).visible);
  }
  const select=(id,bare=false)=>system.change(frames.find(f=>f.id===id),bare);
  select('aeroad',true);
  for(const id of ['speedmax-cf','speedmax-cfr-tt']){
    select(id,true);
    system.display(false);
    const cockpit=scene.children[15].children[2];
    let meshes=0;
    cockpit.traverseVisible(m=>{if(m.isMesh)meshes++});
    assert.ok(meshes>18,id);
  }
  select('roth');
  assert.ok(!scene.getObjectByName('Frame_series').visible);
  select('speedmax');
  assert.ok(scene.getObjectByName('Frame_series').visible);
});
