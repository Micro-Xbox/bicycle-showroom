import {path,viewBox} from './wordmark.js';
import * as T from 'three';
import {createCockpit} from './cockpit.js';
import {createSaddle} from './saddle.js';

import {frames} from './catalog.js';
import {chassis} from './chassis.js';
export {frames};
export function dimensions(spec){
  const {stay,drop,seat,head,stack,reach}=spec;
  const angle=T.MathUtils.degToRad(spec.seatAngle);
  const bx=Math.sqrt(stay*stay-drop*drop),by=338-drop;
  const hx=bx+reach,hy=by+stack;
  if(!seat)return {bx,by,hx,hy};
  const sx=bx-seat*Math.cos(angle),sy=by+seat*Math.sin(angle);
  const rad=T.MathUtils.degToRad(head);
  return {bx,by,hx,hy,sx,sy,fx:hx+spec.headLength*Math.cos(rad),fy:hy-spec.headLength*Math.sin(rad)};
}
const pow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);

const blend=T.MathUtils.lerp;
const tau=Math.PI*2;

// Join matching elliptical sections. A closed sweep around the front triangle
// preserves a continuous surface at the seat cluster, bottom bracket and head.
function loft(parent,name,rows,material,closed=false,reverse=false){
  const geo=new T.BufferGeometry(),n=rows[0].length,l=rows.length,idx=[];
  geo.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3));
  for(let i=0;i<(closed?l:l-1);i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%l)*n+j,d=((i+1)%l)*n+(j+1)%n;
    idx.push(a,b,c,b,d,c);
  }
  if(!closed)for(let j=1;j<n-1;j++){
    const h=(l-1)*n;
    idx.push(0,j+1,j,h,h+j,h+j+1);
  }
  if(reverse)idx.reverse();
  geo.setIndex(idx);geo.computeVertexNormals();
  const normal=geo.attributes.normal,rgb=[];
  for(let i=0;i<normal.count;i++){
    const rim=1-Math.abs(normal.getZ(i)),tone=normal.getX(i)-normal.getY(i);
    rgb.push(.88+.09*rim-.19*Math.max(0,tone),.88-.12*rim+.05*tone,.944-.04*rim);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const object=new T.Mesh(geo,material);
  object.name=name;parent.add(object);return object;
}

function shellRows(stations){
  return stations.map(([x,y,w,u,v,q])=>{
    const bevel=Math.min(.47,13/Math.hypot(x-u,y-v));
    const path=[[0,0],[.015,.29],[.075,.57],[.18,.76],[.40,.916],[.69,.985],[1,1]];
    const strip=path.map(([r,z])=>[r*bevel,z]);
    const side=[...strip,[.5,1.015],...strip.map(([r,z])=>[1-r,z]).reverse()];
    return [...side,...side.slice(1,-1).reverse().map(([r,z])=>[r,-z])]
      .map(([r,z])=>[blend(x,u,r),blend(y,v,r),z*blend(w,q,r)]);
  });
}

// Rasterise the manufacturer's vector shapes at their native aspect ratio.
// The clear border prevents mip bleed on curved edges at mobile resolutions.
function makeStencil(){
  const c=document.createElement('canvas');
  c.width=4096;c.height=512;
  const g=c.getContext('2d');
  g.fillStyle='black';g.fillRect(0,0,c.width,c.height);
  const [x,y,w,h]=viewBox;
  g.translate(256,48);g.scale(3584/w,416/h);g.translate(-x,-y);
  g.fillStyle='white';
  if(typeof Path2D!=='undefined')g.fill(new Path2D(path));
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=16;
  return texture;
}
function lettering(mesh,material,x,y,ux,uy,vx,vy,world=false){
  const base=mesh.geometry,positions=base.attributes.position,ns=base.attributes.normal;
  // The official wordmark already includes the slant. Keep the two texture
  // axes orthogonal, compensating for the blank border, on both sides.
  const aspect=viewBox[3]/viewBox[2]*(3584/4096)/(416/512);
  const thickness=world?Math.min(1,Math.hypot(vx,vy)/(Math.hypot(ux,uy)*aspect)):1;
  vx=-uy*aspect*thickness;vy=ux*aspect*thickness;
  const xy=[],faces=[],det=ux*vy-uy*vx,signs=[];
  const point=new T.Vector3(),normal=new T.Vector3();
  const transform=world?new T.Matrix3().getNormalMatrix(mesh.matrixWorld):null;
  for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i);normal.fromBufferAttribute(ns,i);
    if(world){
      point.applyMatrix4(mesh.matrixWorld).multiplyScalar(1000);
      normal.applyNormalMatrix(transform);
    }
    const dx=point.x-x,dy=point.y-y;
    let sign=normal.z>.035?1:normal.z<-.035?-1:0;
    if(sign*point.z<0)sign=0; // inward faces of fork legs and armrests
    signs.push(sign);
    xy.push(.5+sign*(dx*vy-dy*vx)/det,.5+(dy*ux-dx*uy)/det);
  }
  const idx=base.index.array;
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[idx[i],idx[i+1],idx[i+2]];
    if(signs[a]&&signs[a]===signs[b]&&signs[a]===signs[c])faces.push(a,b,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',positions);geo.setAttribute('normal',ns);
  geo.setAttribute('uv',new T.Float32BufferAttribute(xy,2));geo.setIndex(faces);
  const mark=new T.Mesh(geo,material);
  mark.name='Canyon / vector transfer';
  mesh.add(mark);
}
function dressOriginal(model,original,letter){
  model.updateMatrixWorld(true);
  const white=letter.clone();white.color.setHex(0xf6f6f7);
  // Project onto the actual curved surfaces instead of flat decal planes.
  for(const [group,prefix,centreX,centreY,dx,dy,width,mat] of [
    [0,'R134',654,502,338,349,78,letter],
    [1,'Wide_stance',985,451,63,-205,28,letter],
    [2,'Splitter_plate',155,871,124,-13,18,white],
    [5,'Aeroshield',1012,967,179,23,25,white]
  ]){
    const parts=original[group].children;
    const baked=parts.find(o=>o.name.includes('stencil'));
    baked.visible=false;
    const surface=parts.find(o=>o.name.startsWith(prefix));
    lettering(surface,mat,centreX,centreY,dx,dy,width,0,true);
  }
}
function roadModel(spec,paint,letter){
  const {id,wb}=spec;
  const aero=id==='aeroad',light=id==='ultimate';
  const {bx,by,hx,hy,sx,sy,fx,fy}=dimensions(spec);
  const shell=new T.Group();
  shell.name=spec.name;shell.scale.setScalar(.001);
  const graphite=new T.MeshStandardMaterial({color:0x222328,roughness:.31,metalness:.44});
  const steel=new T.MeshStandardMaterial({color:0x737477,roughness:.31,metalness:.76});
  function cylinder(name,x,y,z,r,len,material,axis='z',sides=36){
    const m=new T.Mesh(new T.CylinderGeometry(r,r,len,sides),material);
    if(axis==='z')m.rotation.x=Math.PI/2;
    if(axis==='x')m.rotation.z=Math.PI/2;
    m.position.set(x,y,z);m.name=name;shell.add(m);
    if(material===paint){
      const rgb=new Float32Array(m.geometry.attributes.position.count*3);
      rgb.fill(.88);m.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    }
    return m;
  }
  // Each row runs from the outside to the inside of the main triangle.
  const sw=light?17:aero?28:26, tw=light?13:17, hw=light?23:28;
  const chord=light?63:aero?82:78;
  const middle=y=>bx-9+.86*(y-by);
  const rear=y=>bx-.296*(y-by);
  const top=x=>blend(sy,hy-4,(x-sx)/(hx-sx));
  const tube=light?21:aero?26:29;
  const stations=[
    [sx-sw,sy-1,17,sx+sw+9,sy-43,15],
    [sx-12,sy,18,sx+sw+18,sy-32,15],
    [sx+6,sy,18,sx+sw+30,sy-22,15],
    [sx+sw,top(sx+sw),17,sx+sw+41,top(sx+sw+41)-tube-2,14],
    ...[sx+88,sx+176,hx-224,hx-117,hx-81].map(x=>[x,top(x),tw,x,top(x)-tube,tw-2]),
    [hx-49,top(hx-49),21,hx-58,hy-tube-11,17],
    [hx-29,hy-5,24,hx-51,hy-tube-13,18],
    [hx-20,hy-1,25,hx-46,hy-tube-17,19],
    [hx+20,hy,25,hx-42,hy-tube-24,20],
    [hx+hw+4,hy-21,25,hx-36,hy-65,20],
    [fx+hw-18,fy+59,25,hx-35,hy-74,20],
    [fx+hw,fy+2,26,hx-37,hy-80,20],
    [fx-3,fy-1,26,hx-42,hy-86,20],
    [fx-32,fy-3,26,middle(720)-chord/2,720,20],
    [fx-43,fy-9,25,middle(703)-chord/2,703,20],
    ...[670,650,620,570,520,470,422,394,376].map(y=>[middle(y)+chord/2,y,y<430?26:22,middle(y)-chord/2,y,y<430?24:20]),
    [middle(349)+chord/2,349,29,middle(366)-chord/2,366,24],
    [bx+55,by+32,33,bx+27,by+88,25],
    [bx+31,by-6,39,bx+15,by+81,26],
    [bx+22,by-21,40,bx+7,by+77,26],
    [bx+8,by-29,40,bx-1,by+78,26],
    [bx-10,by-30,40,bx-6,by+82,25],
    [bx-24,by-22,39,bx-9,by+91,24],
    [bx-37,by-7,36,rear(377)+sw,377,22],
    [bx-47,by+18,34,rear(388)+sw,388,22],
    [bx-53,by+47,31,rear(401)+sw,401,21]
  ];
  // The trailing edge follows the rear wheel near the seatstay bridge.
  for(const y of [338,372,408,444,478,506,533,558,583,604,623,645,675,706]){
    const inner=Math.min(sy-55,Math.max(y+6,410+.4*(y-338)));
    const arc=Math.sqrt(Math.max(0,(aero?346:353)**2-(y-338)**2));
    const back=Math.max(arc,rear(y)-(aero?37:sw));
    const edge=blend(back,rear(y)-sw,T.MathUtils.smoothstep(y,565,632));
    const width=18+Math.max(0,(475-y)*.07);
    stations.push([edge,y,width,rear(inner)+sw,inner,Math.min(21,width)]);
  }
  stations.push([rear(sy-35)-sw,sy-35,18,rear(sy-48)+sw+4,sy-48,16]);
  const main=loft(shell,'Continuous frame shell',shellRows(stations),paint,true);
  const centre=light?526:518, extent=light?298:330;
  lettering(main,letter,middle(centre)+2,centre,extent*.86,extent,-chord*.92,4);

  function blade(name,sections,vertical=true,exponent=.68,m=paint){
    const rows=sections.map(([x,y,z,r,w])=>Array.from({length:32},(_,i)=>{
      const a=i*tau/32, u=pow(Math.cos(a),exponent)*r,v=pow(Math.sin(a),exponent)*w;
      return [x+(vertical?u:0),y+(vertical?0:u),z+v];
    }));
    return loft(shell,name,rows,m,false,vertical);
  }
  // Seat collar and head bearing split lines.
  blade('Seat clamp',[[sx+1,sy-3,0,sw,17],[sx,sy+1,0,sw-.5,17],[sx-.4,sy+2,0,sw-2,16]],true,.63,graphite);
  blade('Lower headset',[[fx+1,fy-3,0,hw,24],[fx,fy+1,0,hw,25]],true,.7,graphite);
  blade('Fork crown',[[fx+20,680,0,25,33],[fx+11,685,0,30,32],[fx+1,fy-2,0,hw,25]]);
  cylinder('Bottom bracket shell',bx,by,0,28,82,paint);
  const stayTop=light?714:aero?618:628;
  const anchor=rear(stayTop)-4;
  for(const side of [-1,1]){
    const chordF=light?18:aero?25:22;
    const fork=blade('Tapered fork',[
      [wb-1,323,58*side,6,4],[wb-1,325,58*side,11,7],[wb-2,330,58*side,16,8],
      [wb-2,338,58*side,18,9],[wb-8,353,58*side,20,9.6],[wb-32,412,54*side,chordF,10],
      [wb-71,510,47*side,chordF,10],[wb-106,604,41*side,chordF+1,11],
      [fx+23,662,35*side,chordF+3,12],[fx+14,680,26*side,28,13],
      [fx+8,fy-6,17*side,27,12],[fx+5,fy-3,12*side,24,10]
    ],true,light?.81:.61);
    if(!light)lettering(fork,letter,wb-47,448,60,-150,24,5);
    cylinder('Thru axle',wb,338,67*side,6.6,1.2,graphite);
    cylinder('Fork bolt',wb,338,67.8*side,3.6,.7,steel,'z',6);
    blade('Lower stay',[
      [-12,338,77*side,6,5],[-8,338,77*side,12,7],[0,338,77*side,14,8],
      [25,334,77*side,14,8],[89,323,68*side,light?13:16,9],
      [187,306,54*side,light?14:17,10],[267,293,44*side,light?15:18,10],
      [335,283,35*side,18,11],[bx-24,by+6,24*side,24,14],[bx,by,15*side,24,14]
    ],false,.7);
    const stayHalf=light?8:aero?19:16;
    const stages=[0,.035,.085,.23,.43,.61,.73,.84,.91,.96,1];
    const lateral=[77,77,76,73,66,55,48,40,31,20,9];
    const sizes=[15,17,stayHalf+3,stayHalf+2,stayHalf,stayHalf,stayHalf+1,stayHalf+3,stayHalf+4,stayHalf+6,stayHalf];
    blade('Seat stay',stages.map((p,i)=>[anchor*p,blend(338,stayTop,p),lateral[i]*side,sizes[i],(light?6.4:8)+Math.max(0,p-.74)*18]),true,light?.85:.61);
    cylinder('Rear dropout',0,338,77*side,15,15,paint);
    cylinder('Axle cap',0,338,85*side,10,2,graphite);
    cylinder('Axle keyway',0,338,86*side,5,1,steel,'z',6);
    cylinder('BB seal',bx,by,41*side,20,2,graphite);
  }
  // Bottle bosses along the upper face of the down tube and seat tube.
  for(const y of [445,494]){
    const boss=cylinder('Bottle boss',middle(y)-chord/2,y,0,4,5,graphite,'x');
    boss.rotation.z=.71;
    const stud=cylinder('Mount bolt',boss.position.x-2.2,y+1.8,0,2.6,3,steel,'x',6);
    stud.rotation.z=.71;
  }
  for(const y of [465,527])cylinder('Bottle boss',rear(y)+sw,y,0,4,4,graphite,'x');
  return {shell,bar:createCockpit(id,hx,hy),saddle:createSaddle(id,sx,sy)};
}

// Save original vertex coordinates once. Only the straight chain runs change
// length. The arcs on the chainring and cassette stay at their original radii.
function movable(mesh,factor){
  const g=mesh.geometry,attr=g.attributes.position;
  const base=attr.array.slice(),weight=[];
  for(let i=0;i<attr.count;i++)weight.push(factor(attr.getX(i)+mesh.position.x));
  return (dx,dy)=>{
    for(let i=0;i<attr.count;i++)attr.setXY(i,base[3*i]+weight[i]*dx,base[3*i+1]+weight[i]*dy);
    attr.needsUpdate=true;
    g.computeBoundingSphere();g.computeBoundingBox();
  };
}
export function createFrames(model,paints,logos){
  const original=model.children.slice();
  const baseline=original.map(o=>o.position.clone());
  const base=dimensions(frames[0]);
  const chain=original[14].children.map(m=>movable(m,x=>
    T.MathUtils.clamp((x+baseline[14].x-.053)/.245,0,1)));
  const frontShift=original[13].children.filter(m=>m.isMesh).map(m=>movable(m,x=>x>.2?1:0));
  const paint=[...paints][0];
  const alternatives=new T.Group();
  model.add(alternatives);
  let current=null,geometry=null;
  const letter=[...logos][0].clone();
  letter.alphaMap=makeStencil();
  // Fractional mask coverage and mipmaps keep narrow strokes intact.
  letter.transparent=true;
  letter.depthWrite=false;
  letter.alphaTest=.015;
  letter.polygonOffset=true;
  letter.polygonOffsetFactor=-1;
  letter.polygonOffsetUnits=-3;
  logos.add(letter);
  dressOriginal(model,original,letter);
  const cache=new Map();
  function display(bare){
    original.forEach((m,i)=>m.visible=i<7?(!current&&(!bare||i<2)):!bare);
    if(current)current.saddle.visible=current.bar.visible=!bare;
  }
  function change(spec,bare){
    if(current)alternatives.remove(current.shell,current.saddle,current.bar);
    current=null;
    original[0].children.find(m=>m.name==='Frame_series').visible=spec.id!=='roth';
    if(spec.base)spec=frames.find(m=>m.id===spec.base);
    geometry=dimensions(spec);
    if(spec.id!=='speedmax'){
      if(!cache.has(spec.id)){
        const assembly=spec.family==='road'?roadModel(spec,paint,letter)
          :chassis(spec,geometry,paint,letter,loft,lettering,original);
        cache.set(spec.id,assembly);
      }
      current=cache.get(spec.id);
      alternatives.add(current.shell,current.saddle,current.bar);
    }
    const dx=(geometry.bx-base.bx)/1000,dy=(geometry.by-base.by)/1000;
    for(const i of [7,9])original[i].position.x=spec.wb/1000;
    original[11].position.copy(baseline[11]).add(new T.Vector3(dx,dy,0));
    for(const move of [...chain,...frontShift])move(dx,dy);
    display(bare);
  }
  return {change,display};
}
