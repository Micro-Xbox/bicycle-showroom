import * as T from 'three';

// Reach, headset stack, half-width at the hoods, drop, flare, top chord,
// and rise from the stem clamp to the centre of the bar, all in mm.
const profiles = {
  cross:    [90,18,205,127,16,40,7],
  gravel:   [80,24,212,116,46,43,12],
  aeroad:   [110,12,184,126,18,55,1],
  ultimate: [102,19,197,123,11,43,10],
  endurace: [ 88,29,201,113,16,39,16]
};
const V=(x,y,z)=>new T.Vector3(x,y,z);
const X=V(1,0,0), Z=V(0,0,1);
const power=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
const tau=2*Math.PI;

export function createCockpit(type,headX,headY){
  const [reach,stack,width,drop,flare,chord,rise]=profiles[type];
  const assembly=new T.Group();
  assembly.name=type+' / integrated road cockpit';
  assembly.position.set(headX*.001,headY*.001,0);
  assembly.scale.setScalar(.001);
  const parts=new Map();
  function finish(name,color,metalness,roughness){
    const m=new T.MeshStandardMaterial({color,metalness,roughness});
    m.name=name;parts.set(m,{p:[],i:[]});return m;
  }
  const carbon=finish('Monocoque graphite',0x1d2026,.34,.27);
  const resin=finish('Lacquered carbon',0x111317,.43,.19);
  const tape=finish('Microfibre tape',0x24252a,.02,.57);
  const rubber=finish('Rubber hoods',0x1a1b1f,.04,.46);
  const ridge=finish('Grip detail',0x33353b,.10,.48);
  const alloy=finish('Fasteners',0x84888e,.73,.25);
  const dark=finish('Recess',0x090a0b,.14,.43);

  // Loft a series of rounded sections. The guide vector defines the major
  // axis of the section before projecting onto the tangent's normal plane.
  function loft(mat,stations,guide,round=1,n=20){
    const {p,i}=parts.get(mat),start=p.length/3;
    const path=stations.map(([x,y,z])=>V(x,y,z));
    let reference=guide;
    const frames=path.map((c,k)=>{
      const dir=new T.Vector3().subVectors(path[Math.min(path.length-1,k+1)],path[Math.max(0,k-1)]).normalize();
      const v=dir.clone().cross(reference).normalize(),u=v.clone().cross(dir);
      // Parallel transport keeps continuous seams around vertical bends.
      if(round===1)reference=u.clone();
      const [, , ,a,b=a]=stations[k];
      u.multiplyScalar(a);v.multiplyScalar(b);
      const point=t=>c.clone().addScaledVector(u,power(Math.cos(t),round)).addScaledVector(v,power(Math.sin(t),round));
      for(let j=0;j<n;j++){
        p.push(...point(j*tau/n).toArray());
        if(k){
          const h=start+(k-1)*n+j,l=start+(k-1)*n+(j+1)%n;
          i.push(h,l,l+n,h,l+n,h+n);
        }
      }
      return point;
    });
    for(const k of [0,path.length-1]){
      const rim=p.length/3;
      for(let j=0;j<n;j++)p.push(...frames[k](j*tau/n).toArray());
      for(let j=1;j<n-1;j++)i.push(rim,rim+j+(k?0:1),rim+j+(k?1:0));
    }
    return frames;
  }
  function pin(mat,a,b,r,n=16){
    const guide=Math.abs(a[2]-b[2])>.6*Math.hypot(...a.map((v,k)=>v-b[k]))?X:Z;
    loft(mat,[[...a,r],[...b,r]],guide,1,n);
  }

  // Inclined upper bearing cover, spacers, concealed top cap and hex socket.
  const axis=y=>-.3057*y;
  const shroud=(m,rows)=>loft(m,rows.map(([y,a,b])=>[axis(y),y,0,a,b]),X,.78,32);
  shroud(carbon,[[-4,27,24],[1,27.5,24],[5,24,22],[8,23,21]]);
  for(let y=8;y<stack;y+=5){
    const end=Math.min(y+5,stack);
    shroud(rubber,[[y,22,20],[end,22,20]]);
    shroud(carbon,[[y+.35,23,21],[end-.35,23,21]]);
  }
  const cy=stack+18, y0=cy+rise, x0=axis(cy)+reach;
  shroud(carbon,[[stack,22,20],[stack+2,24,21],[cy+8,24,21],[cy+15,22,20],[cy+17,19,18]]);
  shroud(resin,[[cy+15,18,17],[cy+18,17,16],[cy+19,15,14]]);
  shroud(alloy,[[cy+19,5,5],[cy+19.5,4.8,4.8]]);
  pin(dark,[axis(cy+19),cy+19,0],[axis(cy+20.3),cy+20.3,0],2.6,6);
  loft(carbon,[[axis(cy),cy,0,20,15],[10,cy+1,0,19,15],[32,cy+rise*.47,0,17,13],
    [x0-30,y0-2,0,19,12],[x0-12,y0,0,32,12],[x0,y0,0,39,11]],Z,.68,28);
  const half=chord/2;
  for(const s of [-1,1]){
    const bar=(m,rows,g,e=.82,n=22)=>loft(m,rows.map(([x,y,z,...r])=>[x0+x,y0+y,z*s,...r]),g,e,n);
    bar(carbon,[[0,0,0,half,12],[0,0,30,half,12],[-3,0,60,half-1,11],
      [-5,1,102,half-3,10],[-6,1,width-49,18,11],[-4,1,width-31,15,12],
      [1,0,width-17,13.6,13],[9,0,width-7,13,13],[22,0,width,13,13]],X,.80,32);
    for(const [z,r] of [[width-67,2.2],[width-56,1.8]]){
      pin(dark,[x0-6,y0-8,z*s],[x0-6,y0-10,z*s],r);
    }
    // Spiral edge follows the tape's continuously turning frame through
    // the hook, from the bar top, under the hood, to the plug.
    const spine=[[ -4,1,width-33],[0,1,width-18],[10,0,width-6],[26,0,width-1],
      [49,-2,width],[68,-7,width],[77,-18,width+1],[79,-35,width+2],
      [74,-54,width+4],[63,-drop*.61,width+6],[42,-drop*.79,width+9],
      [15,-drop*.91,width+flare*.82],[-19,-drop*.974,width+flare],[-46,-drop,width+flare]];
    const curve=new T.CatmullRomCurve3(spine.map(([x,y,z])=>V(x0+x,y0+y,z*s)));
    const path=curve.getSpacedPoints(168);
    const wrap=loft(tape,path.map((pt,j)=>[...pt.toArray(),j===0?14.8:15]),V(0,1,.08),1,24);
    const edge=wrap.map((fn,j)=>[...fn(s*tau*curve.getLength()*j/168/20).toArray(),.48]);
    loft(ridge,edge,V(1,.4,.2),1,6);
    const tangent=curve.getTangent(1);
    const tip=d=>path.at(-1).clone().addScaledVector(tangent,d).toArray();
    pin(resin,tip(-2),tip(1),15.4,28);
    pin(ridge,tip(1),tip(2),13.5,28);
    pin(carbon,tip(2),tip(3),11,28);
    pin(dark,tip(3),tip(3.45),3,6);
    bar(resin,[[-5,1,width-40,19,12.6],[-4,1,width-36,18,13],[-4,1,width-32,17,14]],X);
    // Shifter hoods toe inward slightly. Side sweep and ridge depth vary
    // from the flat palm area into the tall forward grip.
    const w=width;
    bar(rubber,[[39,0,w,14,14],[51,0,w,17,16],[70,-1,w-1,18,18],
      [86,1,w-3,18,20],[99,7,w-6,17,24],[111,14,w-9,16,27],
      [121,18,w-11,15,25],[129,22,w-13,12,19],[134,25,w-14,7,11]],Z,.66,30);
    for(let j=0;j<6;j++){
      const x=58+j*5,y=16.6+j*.52,z=w-1-j*.32;
      bar(ridge,[[x-3,y-4,z-14,.74],[x,y-.2,z-6,.7],[x,y,z+6,.7],[x-3,y-4,z+14,.74]],X,.9,8);
    }
    bar(resin,[[122,19,w-11,14,21],[129,22,w-13,12.7,19.6],[134,24,w-14,9,14],[136,25,w-14,5,7]],Z,.75);
    bar(carbon,[[116,5,w-8,13,10],[120,-7,w-6,14,10],[126,-18,w-4,13,8],
      [128,-32,w-2,11,6],[123,-47,w,10,5],[112,-63,w+2,9,5],
      [99,-78,w+4,8,4.8],[89,-92,w+6,8,4.9],[85,-103,w+7,8.3,5.2],[85,-108,w+7,6,3.4]],Z,.68);
    bar(rubber,[[115,-30,w-12,4,4],[110,-44,w-11,5,7],[97,-58,w-9,6,6],[91,-68,w-8,5,4]],Z,.54);
    bar(ridge,[[114,-46,w-15,1,1.2],[106,-54,w-15,1,2],[98,-61,w-14,1,1.6]],Z);
    const axle=d=>[x0+121,y0-7,s*(w-6+d)];
    pin(dark,axle(11),axle(15),5.5,22);
    pin(alloy,axle(15),axle(15.55),3.3);
    pin(dark,axle(15.55),axle(16.1),1.65,6);
  }
  for(const [mat,{p,i}] of parts){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setIndex(i);
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=mat.name;
    assembly.add(mesh);
  }
  return assembly;
}
