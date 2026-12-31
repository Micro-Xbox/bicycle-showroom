import {Box3,Matrix4,Vector3} from 'three';

// Cache just transforms, ranges and conservative boxes. The vertex data stays
// in the model's buffers. Rebuild this list after a component or visibility change.
export function getBikeBounds(model){
  const parts=[],instance=new Matrix4();
  model.updateWorldMatrix(true,true);
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,material}=mesh;
    const {attributes:{position},index,drawRange,groups}=geometry;
    if(!position)return;
    const count=index?index.count:position.count;
    const ranges=Array.isArray(material)?groups:[{start:0,count}];
    for(const range of ranges){
      const mat=Array.isArray(material)?material[range.materialIndex]:material;
      if(!mat?.visible||(mat.transparent&&mat.opacity===0))continue;
      const first=Math.max(range.start,drawRange.start);
      const limit=Math.min(count,range.start+range.count,drawRange.start+drawRange.count);
      const end=limit-(limit-first)%3;
      if(end<=first)continue;
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
        const world=mesh.matrixWorld.clone();
        if(mesh.isInstancedMesh){
          mesh.getMatrixAt(i,instance);
          world.multiply(instance);
        }
        const box=new Box3().copy(geometry.boundingBox).applyMatrix4(world);
        parts.push({position,index:index?.array,first,end,world,box});
      }
    }
  });
  return parts;
}

// Project the most promising part first. Only visit another mesh's vertices
// if its box could extend the silhouette. Decals and drivetrain
// details rarely need scanning even when the camera moves around the bike.
function support(parts,dir,limits,out){
  const {x,y,z}=dir;
  let candidate=0;
  for(let i=0;i<parts.length;i++){
    const {min,max}=parts[i].box;
    limits[i]=x*(x>0?max.x:min.x)+y*(y>0?max.y:min.y)+z*(z>0?max.z:min.z);
    if(limits[i]>limits[candidate])candidate=i;
  }
  let best=-Infinity;
  const point=new Vector3();
  for(let step=0;step<parts.length;step++){
    const i=(candidate+step)%parts.length;
    if(limits[i]<=best)continue;
    const {position,index,first,end,world}=parts[i];
    // Pull the support direction into local space, including nonuniform scale.
    const m=world.elements;
    const u=m[0]*x+m[1]*y+m[2]*z;
    const v=m[4]*x+m[5]*y+m[6]*z;
    const w=m[8]*x+m[9]*y+m[10]*z;
    let extent=-Infinity,vertex=0;
    for(let j=first;j<end;j++){
      const k=index?index[j]:j;
      const s=u*position.getX(k)+v*position.getY(k)+w*position.getZ(k);
      if(s>extent){extent=s;vertex=k}
    }
    const value=extent+m[12]*x+m[13]*y+m[14]*z;
    if(value>best){
      best=value;
      point.fromBufferAttribute(position,vertex).applyMatrix4(world);
    }
  }
  return {value:best,depth:point.dot(out)};
}

// a and b are the orbit azimuth and elevation in radians. Padding is a
// fraction of the full viewport width or height, appropriate for UI overlays.
export function fitBike(parts,camera,a,b,{left=0,right=0,top=0,bottom=0}={}){
  if(!parts.length)return {t:new Vector3(),d:1,a,b};
  const limits=new Float64Array(parts.length);
  const out=new Vector3().setFromSphericalCoords(1,Math.PI/2-b,a);
  const across=new Vector3(Math.cos(a),0,-Math.sin(a));
  const up=new Vector3().crossVectors(out,across);
  const h=Math.tan(camera.fov*Math.PI/360)/camera.zoom,w=h*camera.aspect;
  const project=dir=>support(parts,dir,limits,out);
  const front=project(out).value;
  const z=(front-project(out.clone().negate()).value)/2;
  // For a camera at depth D, a vertex (x,z) is inside a pair of frustum
  // planes when lo*(D-z) <= x - targetX <= hi*(D-z). The two extreme
  // vertices determine the smallest feasible D and the target's interval.
  function span(axis,lo,hi){
    const mid=(lo+hi)/2;
    const upper=slope=>project(axis.clone().addScaledVector(out,slope));
    const lower=slope=>project(axis.clone().addScaledVector(out,slope).negate());
    let plus=upper(hi),minus=lower(lo);
    const distance=(plus.value+minus.value)/(hi-lo);
    function center(D){
      const min=plus.value-D*hi,max=-minus.value-D*lo;
      // On the looser axis, center the actual projected silhouette. Shrink
      // the two planes symmetrically until both touch the model. Recheck
      // when perspective causes a different extreme vertex to take over.
      let radius=(hi-lo)/2;
      for(let n=0;n<3;n++){
        const gap=2*radius*D-plus.value-minus.value;
        if(Math.abs(gap)<1e-7)break;
        radius-=gap/(2*D-plus.depth-minus.depth);
        plus=upper(mid+radius);
        minus=lower(mid-radius);
      }
      const offset=(plus.value-minus.value)/2-mid*D;
      return Math.max(min,Math.min(max,offset));
    }
    return {distance,center};
  }
  const x=span(across,w*(2*left-1),w*(1-2*right));
  const y=span(up,h*(2*bottom-1),h*(1-2*top));
  const D=Math.max(x.distance,y.distance,front+camera.near);
  const t=out.clone().multiplyScalar(z).addScaledVector(across,x.center(D)).addScaledVector(up,y.center(D));
  return {t,d:D-z,a,b};
}
