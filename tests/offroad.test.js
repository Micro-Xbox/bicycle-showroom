import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Matrix4,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createTyres,tyreRadius} from '../src/tyres.js';
import {createWheels} from '../src/hardware.js';

test('Off-road tyres fit the bead, reach the selected diameter and swap independently', async()=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const ctx=new Proxy({measureText:()=>({width:100,actualBoundingBoxAscent:70,actualBoundingBoxDescent:5})},
    {get:(o,k)=>o[k]||(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const wheels=createWheels(scene),tyres=createTyres(scene);
  const [front,rear]=scene.children.slice(7,9);
  const active=wheel=>wheel.children.filter(m=>m.name.startsWith('Offroad / ')&&m.visible);
  const v=new Vector3(),m=new Matrix4();
  for(const [id,width] of [['cx',33],['gravel',40],['xc',57],['trail',62]]){
    tyres(id,id);
    wheels({front:15,rear:120});
    assert.equal(tyreRadius(id),311+width);
    const [tyre]=active(front);
    const [wall,,knobs]=tyre.children;
    assert.equal(active(front).length,1);
    assert.equal(active(rear).length,1);
    assert.equal(tyre.name,'Offroad / '+id);
    assert.ok(knobs.isInstancedMesh);
    assert.notEqual(tyre,active(rear)[0]);
    let bead=false,half=0,outer=0;
    const profile=wall.geometry.attributes.position;
    for(let i=0;i<profile.count;i++){
      v.fromBufferAttribute(profile,i).multiplyScalar(1000);
      if(Math.abs(Math.hypot(v.x,v.y)-311)<.001)bead=true;
      half=Math.max(half,Math.abs(v.z));
    }
    assert.ok(bead);
    const p=knobs.geometry.attributes.position;
    for(let i=0;i<knobs.count;i++){
      knobs.getMatrixAt(i,m);
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(m).multiply(knobs.scale).multiplyScalar(1000);
        outer=Math.max(outer,Math.hypot(v.x,v.y));
        half=Math.max(half,Math.abs(v.z));
      }
    }
    assert.ok(Math.abs(outer-tyreRadius(id))<.001);
    assert.ok(Math.abs(half*2-width)<.001,id+' width '+half*2);
    tyres('aero',id);
    assert.equal(active(front).length,0);
    assert.equal(active(rear).length,1);
    assert.equal(tyreRadius('aero'),338);
    tyres(id,'tt');
    assert.equal(active(front)[0],tyre);
    assert.equal(active(rear).length,0);
  }
});
