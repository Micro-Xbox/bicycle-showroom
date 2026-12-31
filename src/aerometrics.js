import {Box3, Matrix4} from 'three';

// Wind in the bike's XZ plane. The model uses metres and Y is vertical.
// Orthographic silhouette, independent of the showroom camera and display quality.
export function measureArea(model, yawDegrees=0) {
  const yaw=yawDegrees*Math.PI/180, sin=Math.sin(yaw), cos=Math.cos(yaw);
  const projection=new Matrix4().set(-sin,0,cos,0, 0,1,0,0, cos,0,sin,0, 0,0,0,1);
  const bounds=new Box3(), box=new Box3(), transform=new Matrix4(), instance=new Matrix4();
  const meshes=[];
  let capacity=0;
  model.updateWorldMatrix(true,true);
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh || !mesh.geometry.attributes.position) return;
    const source=mesh.isInstancedMesh ? mesh : mesh.geometry;
    if(!source.boundingBox) source.computeBoundingBox();
    transform.multiplyMatrices(projection,mesh.matrixWorld);
    bounds.union(box.copy(source.boundingBox).applyMatrix4(transform));
    capacity=Math.max(capacity,mesh.geometry.attributes.position.count);
    meshes.push(mesh);
  });
  const nominalStep=1/1200;
  if(bounds.isEmpty()) return {area:0,profile:new Float32Array(),yMin:0,dy:nominalStep};
  const {min,max}=bounds;
  const dy=Math.max(nominalStep,(max.x-min.x)/2048,(max.y-min.y)/2048);
  const width=Math.ceil((max.x-min.x)/dy)+2, height=Math.ceil((max.y-min.y)/dy)+2;
  const mask=new Uint8Array(width*height);
  const u=new Float32Array(capacity), v=new Float32Array(capacity);
  const yMin=min.y-dy;

  // Coordinates relative to pixel centres. Sweep the long edge against the two
  // short edges, filling half-open spans to combine all overlapping triangles.
  function triangle(a,b,c) {
    let t;
    if(v[a]>v[b]) { t=a; a=b; b=t; }
    if(v[b]>v[c]) { t=b; b=c; c=t; }
    if(v[a]>v[b]) { t=a; a=b; b=t; }
    const start=Math.ceil(v[a]), end=Math.ceil(v[c]);
    if(start===end) return;
    const long=(u[c]-u[a])/(v[c]-v[a]);
    const low=(u[b]-u[a])/(v[b]-v[a]), high=(u[c]-u[b])/(v[c]-v[b]);
    for(let y=start;y<end;y++) {
      const x0=u[a]+(y-v[a])*long;
      const x1=y<v[b] ? u[a]+(y-v[a])*low : u[b]+(y-v[b])*high;
      const left=y*width+Math.ceil(Math.min(x0,x1));
      const right=y*width+Math.ceil(Math.max(x0,x1));
      for(let i=left;i<right;i++) mask[i]=1;
    }
  }
  for(const mesh of meshes) {
    const {index,attributes:{position},drawRange,groups}=mesh.geometry;
    const n=index ? index.count : position.count;
    const ranges=Array.isArray(mesh.material) ? groups : [{start:0,count:n}];
    for(let i=0;i<(mesh.isInstancedMesh ? mesh.count : 1);i++) {
      transform.multiplyMatrices(projection,mesh.matrixWorld);
      if(mesh.isInstancedMesh) {
        mesh.getMatrixAt(i,instance);
        transform.multiply(instance);
      }
      const m=transform.elements;
      for(let j=0;j<position.count;j++) {
        const x=position.getX(j), y=position.getY(j), z=position.getZ(j);
        u[j]=(m[0]*x+m[4]*y+m[8]*z+m[12]-min.x)/dy+0.5;
        v[j]=(m[1]*x+m[5]*y+m[9]*z+m[13]-min.y)/dy+0.5;
      }
      for(const group of ranges) {
        const material=Array.isArray(mesh.material) ? mesh.material[group.materialIndex] : mesh.material;
        if(!material?.visible || (material.transparent && !material.opacity)) continue;
        const first=Math.max(drawRange.start,group.start);
        const end=Math.min(n,drawRange.start+drawRange.count,group.start+group.count);
        if(index) {
          const ids=index.array;
          for(let j=first;j+2<end;j+=3) triangle(ids[j],ids[j+1],ids[j+2]);
        } else {
          for(let j=first;j+2<end;j+=3) triangle(j,j+1,j+2);
        }
      }
    }
  }
  // The profile contains blocked widths (m), bottom first, in strips of height dy.
  const profile=new Float32Array(height);
  let total=0;
  for(let row=0;row<height;row++) {
    let occupied=0;
    for(let i=row*width,end=i+width;i<end;i++) occupied+=mask[i];
    profile[row]=occupied*dy;
    total+=occupied;
  }
  return {area:total*dy*dy,profile,yMin,dy,mask,width,height};
}

// Idealised drag estimate with assumed Cd, no rider. SI units: m/s, Pa, N, W.
export function flowStats(area,speedKmh,cd=1,density=1.225) {
  const speed=speedKmh/3.6;
  const pressure=0.5*density*speed*speed;
  const force=pressure*cd*area;
  return {speed,pressure,force,power:force*speed};
}
