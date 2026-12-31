import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {flowStats,measureArea} from '../src/aerometrics.js';

function close(actual,expected,tolerance=0.001) {
  assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`);
}

test('Yaw projects a translated box along the X axis and integrates its width profile',()=>{
  const root=new Group(), model=new Group();
  root.position.set(3,4,5);
  root.add(model);
  model.add(new Mesh(new BoxGeometry(1.5,0.6,0.2)));
  const {area,profile,yMin,dy}=measureArea(model,0);
  close(area,0.12);
  close(yMin+dy,3.7);
  close(profile[Math.floor((4-yMin)/dy)],0.2);
  close(profile.reduce((sum,w)=>sum+w,0)*dy,area,1e-7);
  close(measureArea(model,90).area,0.9);
  close(measureArea(model,45).area,1.7*0.6/Math.sqrt(2));
  model.rotation.y=Math.PI/2;
  close(measureArea(model,0).area,0.9);
});

test('Overlapping solids count once and hidden geometry does not block air',()=>{
  const model=new Group(), hidden=new Group();
  const a=new Mesh(new BoxGeometry(0.3,1,0.2)), b=a.clone();
  b.position.set(1,0,0.1);
  const invisibleMaterial=new Mesh(new BoxGeometry(1,1,1));
  invisibleMaterial.material.visible=false;
  hidden.add(new Mesh(new BoxGeometry(1,1,1)));
  hidden.visible=false;
  model.add(a,b,hidden,invisibleMaterial);
  close(measureArea(model).area,0.3);
  b.visible=false;
  close(measureArea(model).area,0.2);
  model.visible=false;
  assert.equal(measureArea(model).area,0);
});

test('Non-indexed tyre instances respect placement, draw ranges and overlap',()=>{
  const geometry=new BoxGeometry(0.1,0.2,0.2).toNonIndexed();
  const knobs=new InstancedMesh(geometry,new MeshBasicMaterial(),3);
  knobs.setMatrixAt(0,new Matrix4());
  knobs.setMatrixAt(1,new Matrix4().makeTranslation(0,0.3,0));
  knobs.setMatrixAt(2,new Matrix4().makeTranslation(1,0,0));
  close(measureArea(knobs).area,0.08);
  geometry.setDrawRange(0,0);
  assert.equal(measureArea(knobs).area,0);
});

test('Wind speed converts to SI and idealised pressure, drag and power scale consistently',()=>{
  assert.deepEqual(flowStats(0.12,0),{speed:0,pressure:0,force:0,power:0});
  const {speed,pressure,force,power}=flowStats(0.12,36);
  close(speed,10);
  close(pressure,61.25);
  close(force,7.35);
  close(power,73.5);
  close(flowStats(0.12,72).power,8*power);
  close(flowStats(0.12,36,0.5,1).force,3);
});

test('Speedmax GLB gives a reproducible bike-only silhouette at different yaw angles',async t=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const start=performance.now();
  const head=measureArea(scene,0).area;
  const mid=performance.now();
  const angled=measureArea(scene,10).area;
  t.diagnostic(`Head-on ${(mid-start).toFixed(1)} ms, 10° ${(performance.now()-mid).toFixed(1)} ms`);
  close(head,0.121,0.002);
  close(angled,0.245,0.003);
  assert.equal(measureArea(scene,0).area,head);
});
