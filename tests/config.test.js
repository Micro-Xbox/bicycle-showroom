import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {initial,normalize,series,summary,configure,decode,wheels,tyres} from '../src/options.js';
import {createGearing,createWheels} from '../src/hardware.js';
import {createDrivetrain} from '../src/drivetrain.js';
import {createBrakes} from '../src/brakes.js';
import {createTyres} from '../src/tyres.js';

test('Mixed builds, linked selections and URL validation',()=>{
  let state=configure(initial,'drive','red',true);
  assert.equal(state.brake,'red');
  state=configure(state,'drive','105',false);
  assert.equal(state.brake,'red');
  state=configure(state,'front','gp',true);
  state=configure(state,'rear','corsa');
  assert.equal(state.front,'gp');
  assert.equal(state.rear,'corsa');
  assert.deepEqual(decode('#'+new URLSearchParams(state),'drive=sora'),state);
  assert.deepEqual(decode('',new URLSearchParams(state)),state);
  assert.deepEqual(normalize({drive:'toString',brake:'<no>',paint:'broken'}),initial);
  assert.match(summary(state).flat().join(' '),/Shimano 105 Di2.*SRAM RED/);
});

test('Real GLB supports all groups, brakes, rims and tyres, including restoration', async()=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  // Headless stub for Canvas2D textures only. Keep all Three.js mesh operations.
  const ctx=new Proxy({measureText:()=>({width:100,actualBoundingBoxLeft:0,actualBoundingBoxRight:100,
    actualBoundingBoxAscent:75,actualBoundingBoxDescent:5})},{get:(o,k)=>o[k]||(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const drive=createDrivetrain(scene), gearing=createGearing(scene), brakes=createBrakes(scene);
  const wheel=createWheels(scene), tyre=createTyres(scene);
  const mesh=(i,n)=>scene.children[i-1].children.find(m=>m.userData.name===n);
  for(const option of [...series,series[0]]){
    drive(option.id);gearing(option);brakes(option.id);
    assert.equal(mesh(12,'Dura-Ace signature').visible,option.id==='dura');
    assert.equal(mesh(14,'Front chain guide').visible,option.id!=='apex');
    assert.equal(mesh(12,'Inner ring').visible,option.id!=='apex');
    const cogs=scene.children[12].children.filter(o=>o.visible&&o.userData.name?.startsWith('R9200'));
    assert.equal(cogs.length,option.speeds);
    assert.equal(new Set(cogs.map(c=>c.position.z)).size,option.speeds);
    assert.equal(scene.children[9].children.filter(o=>o.name.startsWith('Brake details ')).length,1);
  }
  for(const option of [...wheels,wheels[0]]){
    wheel(option);
    assert.equal(mesh(9,'Twin lenticular disc').visible,!option.rear);
    assert.equal(mesh(9,'Aero spoke').visible,!!option.rear);
    assert.equal(mesh(9,'Tyre wordmark').visible,false);
  }
  for(const f of tyres)for(const r of tyres){
    tyre(f.id,r.id);
    assert.equal(mesh(8,'Aero vortex generators').visible,f.id==='aero');
    assert.equal(mesh(9,'Aero vortex generators').visible,r.id==='aero');
  }
  scene.traverseVisible(o=>{
    if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
  });
});
