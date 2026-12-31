import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFrames,frames} from '../src/frames.js';
import {createTyres} from '../src/tyres.js';
import {packBike} from '../src/rayGeometry.js';

test('World-space BVH respects visible groups, draw ranges and instance transforms',()=>{
  const model=new T.Group(),hidden=new T.Group();
  hidden.visible=false;
  hidden.add(new T.Mesh(new T.BoxGeometry()));
  model.add(hidden);
  model.position.set(2,3,4);
  const box=new T.BoxGeometry(),sourceIndices=box.index.array.slice();
  const materials=box.groups.map(()=>new T.MeshStandardMaterial());
  materials[0].visible=false;
  box.setDrawRange(3,6); // One hidden and one visible triangle.
  const grouped=new T.Mesh(box,materials);
  grouped.position.set(4,0,0);
  model.add(grouped);
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  tri.setAttribute('color',new T.Float32BufferAttribute([.5,.75,1,1,1,1,1,1,1],3));
  tri.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({
    color:new T.Color(.5,.5,.25),vertexColors:true,metalness:.25,roughness:.5
  });
  const instances=new T.InstancedMesh(tri,mat,2);
  instances.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,1));
  instances.setMatrixAt(1,new T.Matrix4().makeRotationY(Math.PI/2).setPosition(0,0,2));
  model.add(instances);
  const {tree,normals,colors,surface,atlas,triangles,dispose}=packBike(model);
  assert.equal(triangles,3);
  assert.deepEqual(box.index.array,sourceIndices);
  assert.equal(tri.index,null);
  const indices=tree.index.image.data,positions=tree.position.image.data;
  const vertexAt=(x,y,z)=>{
    for(let i=0;i<triangles*4;i++)if(i%4!==3){
      const offset=indices[i]*4;
      if(positions[offset]===x&&positions[offset+1]===y&&positions[offset+2]===z)return offset;
    }
    assert.fail('Missing transformed vertex');
  };
  const front=vertexAt(2,3,5),rear=vertexAt(2,3,6);
  assert.deepEqual([...colors.image.data.slice(front,front+4)],[.25,.375,.25,.5]);
  assert.deepEqual([...normals.image.data.slice(front,front+4)],[0,0,1,.25]);
  assert.equal(normals.image.data[rear],1);
  let disposed=0;
  for(const tex of [tree.index,tree.position,tree.bvhBounds,tree.bvhContents,normals,colors,surface,atlas]){
    tex.addEventListener('dispose',()=>disposed++);
  }
  dispose();
  assert.equal(disposed,8);
});

test('Speedmax vector transfers trace once, with separate mask, tyre and decal regions',async t=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const ctx=new Proxy({measureText:()=>({width:100,actualBoundingBoxAscent:70,actualBoundingBoxDescent:5})},
    {get:(o,k)=>o[k]||(()=>{})});
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
  const materials=new Map();
  scene.traverse(m=>{if(m.material)materials.set(m.material.name.slice(0,2),m.material)});
  const system=createFrames(scene,new Set([materials.get('01')]),new Set([materials.get('02')]));
  system.change(frames[0],false);
  createTyres(scene)('xc','gp');
  const map=new T.CanvasTexture({width:384,height:96});
  scene.add(new T.Mesh(new T.PlaneGeometry(.01,.01),new T.MeshBasicMaterial({transparent:true,map})));
  let total=0,marks=0;
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const n=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3;
    if(mesh.name==='Canyon / vector transfer')marks+=n;
    else total+=n*(mesh.isInstancedMesh?mesh.count:1);
  });
  const {tree,surface,atlas,logoRect,triangles,dispose}=packBike(scene);
  assert.equal(triangles,total);
  assert.equal(atlas.wrapS,T.RepeatWrapping);
  assert.equal(atlas.colorSpace,T.SRGBColorSpace);
  assert.ok(logoRect.x<logoRect.z&&logoRect.y<logoRect.w);
  const indices=tree.index.image.data,uv=surface.image.data;
  const counts=[0,0,0,0,0];
  let repeated=false;
  for(let i=0;i<triangles*4;i+=4){
    const k=indices[i]*4,kind=uv[k+2];
    counts[kind]++;
    if(kind===2||kind===3)assert.equal(uv[k+3],kind===2?1:0);
    if(kind===1&&uv[k]>1)repeated=true;
    if(kind===1||kind===4)assert.ok(uv[k+1]<logoRect.y);
  }
  assert.ok(counts.every(count=>count>0));
  assert.equal(counts[2]+counts[3],marks);
  assert.equal(counts[4],2);
  assert.ok(repeated);
  dispose();
});
