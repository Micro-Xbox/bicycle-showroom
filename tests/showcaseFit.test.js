import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Box3,BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,InstancedMesh,
  Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {getBikeBounds,fitBike} from '../src/showcaseFit.js';

function fitted(bounds,width,height,az,el,padding,zoom=1){
  const camera=new PerspectiveCamera(16,width/height,.01,60);
  camera.zoom=zoom;
  camera.updateProjectionMatrix();
  const {t,d,a,b}=fitBike(bounds,camera,az*Math.PI/180,el*Math.PI/180,padding);
  camera.position.setFromSphericalCoords(d,Math.PI/2-b,a).add(t);
  camera.lookAt(t);
  camera.updateMatrixWorld();
  return camera;
}

// Project the actual vertices through Three's camera, independent of the
// fitter. Whichever pair of edges constrains the view must touch both gutters.
function check(box,padding){
  const {min,max}=box;
  const left=(1+min.x)/2-padding.left,right=(1-max.x)/2-padding.right;
  const top=(1-max.y)/2-padding.top,bottom=(1+min.y)/2-padding.bottom;
  assert.ok(Math.min(left,right,top,bottom)>-1e-7,'model stays within all four gutters');
  assert.ok(Math.min(left+right,top+bottom)<1e-6,'at least one dimension fills its available space');
  assert.ok(Math.abs(left-right)<.001&&Math.abs(top-bottom)<.001,'centered in the available area');
  assert.ok(min.z>-1&&max.z<1,'within clip planes');
}

test('Speedmax stays tightly framed across aspect ratios, angles and asymmetric overlays',async()=>{
  const html=readFileSync('exhibits/speedmax/index.html','utf8');
  const bin=gunzipSync(Buffer.from(html.match(/window\.dataGLB="([^"]+)"/)[1],'base64'));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bin).buffer,'');
  const parts=getBikeBounds(scene);
  const v=new Vector3(),matrix=new Matrix4();
  for(const [w,h,az,el] of [
    [390,844,0,1.8],[1440,860,23,8],[844,390,-159,10],[320,860,85,3],
    [900,900,65,9],[1160,700,0,87]
  ]){
    const padding={left:.04,right:.03,top:24/h,bottom:52/h};
    const camera=fitted(parts,w,h,az,el,padding);
    const box=new Box3();
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)box.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(matrix));
    });
    check(box,padding);
  }
});

test('Nested, scaled tyre instances fit exactly and hidden parts are ignored',()=>{
  const root=new Group(),assembly=new Group(),matrix=new Matrix4();
  const tyre=new InstancedMesh(new BoxGeometry(.35,.06,.07),new MeshBasicMaterial(),3);
  root.add(assembly);
  assembly.add(tyre);
  root.position.set(1.5,2,-4);
  assembly.rotation.z=.4;
  tyre.scale.set(.91,1,.65);
  tyre.setMatrixAt(0,matrix.makeTranslation(-.65,-.25,.01));
  tyre.setMatrixAt(1,matrix.makeTranslation(.65,-.25,0));
  tyre.setMatrixAt(2,matrix.makeTranslation(.03,.25,-.14));
  const extra=new Mesh(new BoxGeometry(14,14,14));
  extra.visible=false;
  assembly.add(extra);
  const padding={left:.08,right:.02,top:.06,bottom:.15};
  const camera=fitted(getBikeBounds(root),1100,640,-52,22,padding,1.35);
  const box=new Box3(),v=new Vector3(),pos=tyre.geometry.attributes.position;
  for(let i=0;i<tyre.count;i++){
    tyre.getMatrixAt(i,matrix);
    for(let j=0;j<pos.count;j++){
      v.fromBufferAttribute(pos,j).applyMatrix4(matrix).applyMatrix4(tyre.matrixWorld);
      box.expandByPoint(v.project(camera));
    }
  }
  check(box,padding);
});

test('Only visible indexed triangles inside the draw range affect the fit',()=>{
  const geom=new BufferGeometry();
  geom.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,.2,1,0,8,9,0,7,-5,0],3));
  geom.setIndex([0,1,3,0,1,2,1,2,4]);
  geom.addGroup(0,6,0);
  geom.addGroup(6,3,1);
  geom.setDrawRange(3,6);
  const mesh=new Mesh(geom,[new MeshBasicMaterial(),new MeshBasicMaterial({visible:false})]);
  const padding={left:.02,right:.04,top:.12,bottom:.18};
  const camera=fitted(getBikeBounds(mesh),800,450,15,-5,padding);
  const box=new Box3();
  for(let i=0;i<3;i++){
    box.expandByPoint(new Vector3().fromBufferAttribute(geom.attributes.position,i).project(camera));
  }
  check(box,padding);
});
