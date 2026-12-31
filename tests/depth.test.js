import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createWheels} from '../src/hardware.js';

function span(mesh){
  const v=mesh.geometry.attributes.position;
  let min=Infinity,max=0;
  for(let i=0;i<v.count;i++){
    const r=1000*Math.hypot(v.getX(i)+mesh.position.x,v.getY(i)+mesh.position.y);
    min=Math.min(min,r);
    max=Math.max(max,r);
  }
  return [min,max];
}

test('Independent rim depths, spoke attachment and reusable geometry',async()=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const [front,rear]=scene.children.slice(7,9);
  const part=(wheel,name)=>wheel.children.find(m=>m.userData.name===name);
  const rim=wheel=>part(wheel,'85 mm / carbon toroid');
  const disc=part(rear,'Twin lenticular disc');
  const stock=rim(front).geometry, stem=part(front,'Presta stem').position.y;
  const update=createWheels(scene);
  const buffers=new Set();
  for(let d=15;d<=120;d++){
    update({front:d,rear:135-d});
    assert.equal(disc.visible,false);
    for(const [wheel,depth] of [[front,d],[rear,135-d]]){
      buffers.add(rim(wheel).geometry);
      const [inner,outer]=span(rim(wheel));
      assert.ok(Math.abs(311-inner-depth)<.001);
      assert.ok(Math.abs(313.3-outer)<.001);
      for(const name of ['Aero spoke','Nipple','Presta stem']){
        const [near,far]=span(part(wheel,name));
        assert.ok(near<inner&&far>inner&&far-inner<1.1,name);
        if(name==='Aero spoke')assert.ok(Math.abs(near-22.068)<.001);
      }
      if(depth===15||depth===120){
        for(const m of wheel.children.filter(m=>m.visible&&m.isMesh)){
          for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
        }
        for(const m of wheel.children.filter(m=>m.visible&&m.userData.name==='Swiss logotype')){
          const [near,far]=span(m);
          assert.ok(near>inner&&far<311);
        }
      }
    }
  }
  // Two dynamic meshes and the unchanged reference shared at 85 mm.
  assert.equal(buffers.size,3);
  update({front:57,rear:0});
  assert.ok(disc.visible&&!rim(rear).visible);
  update({front:85,rear:85});
  assert.ok(!disc.visible&&rim(rear).visible);
  assert.equal(rim(front).geometry,stock);
  assert.equal(rim(rear).geometry,stock);
  assert.equal(part(front,'Presta stem').position.y,stem);
});
