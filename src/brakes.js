import * as T from 'three';

// Visual families, not fitment specifications. All preserve the original
// front/rear running diameters (160/140 mm) and rotor centre planes.
const designs = {
  dura:    { label:'DURA-ACE', body:0x191a1e, trim:0x62656b },
  ultegra: { label:'ULTEGRA', body:0x464956, trim:0x979ca3, ribs:true },
  '105':   { label:'105',     body:0x292a30, trim:0x696a6d, arms:6, vents:30, split:true },
  tiagra:  { label:'TIAGRA',  body:0x595c60, trim:0xa4a8aa, arms:6, vents:24, steel:true },
  sora:    { label:'SHIMANO', body:0x27282a, trim:0x55575b, arms:6, vents:18, steel:true, cable:true },
  claris:  { label:'SHIMANO', body:0x878a8c, trim:0x222426, arms:5, vents:20, steel:true, cable:true },
  red:     { label:'RED',     body:0x373a3e, trim:0xc4c6c8, arms:7, vents:28, sram:true, split:true },
  force:   { label:'FORCE',   body:0x454358, trim:0x888896, arms:7, vents:28, sram:true },
  rival:   { label:'RIVAL',   body:0x26262b, trim:0x63656c, arms:6, vents:24, sram:true },
  apex:    { label:'APEX',    body:0x38393c, trim:0x878a8e, arms:6, vents:18, sram:true, steel:true }
};
const tau=2*Math.PI;
const radial=(r,a)=>new T.Vector2(r*Math.cos(a),r*Math.sin(a));
function metal(color,m=.72,r=.29) {
  return new T.MeshStandardMaterial({color,metalness:m,roughness:r});
}
function solid(parent,shape,depth,z,mat,bevel=0) {
  const geometry=new T.ExtrudeGeometry(shape,{
    depth,steps:1,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2
  });
  const part=new T.Mesh(geometry,mat);
  part.position.z=z-depth/2;
  parent.add(part);
  return part;
}
function circle(x,y,r) {
  const path=new T.Shape();
  path.absarc(x,y,r,0,tau,false);
  return path;
}
function polygon(vertices) {
  return new T.Shape(vertices.map(v=>new T.Vector2(...v)));
}
function rotor(group,R,d,steel,alloy,dark) {
  // Slot walls, swept webs and hardware are solid geometry, visible edge-on.
  const surface=new T.Shape(), outer=[], inner=[];
  for(let i=0;i<d.vents*8;i++){
    const a=tau*i/(d.vents*8);
    outer.push(radial(R-(d.sram?1.3*(1+Math.cos(i*Math.PI/4)):0),a));
    inner.push(radial(R-16,a));
  }
  surface.setFromPoints(outer);
  surface.holes.push(new T.Path(inner));
  for(let i=0;i<d.vents;i++){
    const a=tau*i/d.vents,span=tau*.28/d.vents;
    const slot=(r,delta)=>radial(R-r,a+span*delta);
    const points=d.sram
      ?[slot(12,-1),slot(5,-.15),slot(5,.85),slot(7,1),slot(13,-.38)]
      :[slot(12,-1),slot(7,-1),slot(4,.58),slot(5,1),slot(10,1),slot(13,-.46)];
    surface.holes.push(new T.Path(points));
  }
  solid(group,surface,1.75,0,steel);
  const hub=circle(0,0,26);
  hub.holes.push(circle(0,0,17));
  const arms=[],bolts=[],sockets=[];
  for(let i=0;i<d.arms;i++){
    const a=tau*i/d.arms;
    const spoke=(r,delta)=>radial(r,a+delta);
    const p=new T.Shape([
      spoke(24,-.31),spoke(34,-.26),spoke(R-20,-.095),spoke(R-15.6,-.08),
      spoke(R-15.6,.17),spoke(R-23,.07),spoke(34,.022),spoke(24,.25)
    ]);
    if(d.split) p.holes.push(new T.Path([spoke(29,-.19),spoke(R-25,-.062),spoke(29,.018)]));
    arms.push(p);
    const c=spoke(R-19.6,.006);
    bolts.push(circle(c.x,c.y,3.22));
    sockets.push(new T.Shape(Array.from({length:6},(_,j)=>radial(1.56,j*tau/6).add(c))));
  }
  const carrier=d.steel?steel:alloy;
  solid(group,hub,2.8,0,carrier,.18);
  solid(group,arms,d.steel?1.75:2.35,0,carrier,.10);
  if(!d.steel){
    solid(group,bolts,3.35,0,steel,.18);
    solid(group,sockets,.12,-1.9,dark);
  }
}
function signature(parent,d,z,w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#eef0f4';
  ctx.font='italic 900 76px Arial, sans-serif';
  ctx.fillText(d.label,192,51,366);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const logo=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }));
  logo.position.z=z;
  parent.add(logo);
}
function caliper(parent,d,R,a,steel,dark) {
  // Outboard face is -Z in the glTF scene. Local X runs along the caliper.
  const face=new T.Group();
  face.setRotationFromMatrix(new T.Matrix4().makeBasis(
    new T.Vector3(-Math.sin(a),Math.cos(a),0),
    new T.Vector3(Math.cos(a),Math.sin(a),0),new T.Vector3(0,0,-1)
  ));
  face.position.set((R-5)*Math.cos(a),(R-5)*Math.sin(a),0);
  parent.add(face);
  const trim=metal(d.trim);
  if(d.cable){
    // Cable actuated conceptual caliper with an external arm and pinch bolt.
    solid(face,circle(0,0,12.8),2.8,18.8,dark,.4);
    solid(face,polygon([[-5,4],[-5,-5],[3,-7],[25,9],[33,17],[29,22],[13,15]]),3.6,21.7,trim,.65);
    solid(face,[circle(0,0,5),circle(28,16,4)],2,24.6,steel,.3);
    solid(face,[circle(0,0,2.3),circle(28,16,1.8)],.25,26,dark);
    solid(face,polygon([[20,10],[29,15],[50,17],[50,18.5],[29,17],[20,12]]),1.3,22,steel);
    solid(face,polygon([[-26,-7],[-9,-7],[-9,7],[-26,7]]),2,17,dark,.45);
    signature(face,d,18.6,15,4.8);
    face.children.at(-1).position.x=-17.5;
    return;
  }
  if(d.arms||d.ribs){
    const outline=d.sram
      ?[[-24,-5],[-18,-10],[11,-10],[23,-3],[19,7],[10,9],[-21,7]]
      :[[-23,-4],[-10,-10],[13,-10],[23,-5],[19,5],[6,10],[-17,8]];
    solid(face,polygon(outline),2.8,17.3,trim,.75);
    solid(face,polygon(outline.map(([x,y])=>[x*.90,y*.71])),1.6,19.25,dark,.42);
    if(d.ribs||d.sram){
      const fins=Array.from({length:6},(_,i)=>{
        const x=-11+i*4;
        return polygon([[x,-13],[x+1,-13],[x+4,-9],[x+3,-9]]);
      });
      solid(face,fins,1.1,16.2,trim,.15);
    }
    if(d.sram){
      solid(face,polygon([[-18,-3],[-14,-3],[-12,3],[-16,3]]),.35,20.55,
        metal(d.label==='RED'?0xe32625:0xbbbfc5,.22));
    }
    signature(face,d,20.9,d.sram?24:31,8.2);
  }else{
    signature(face,d,17.78,22,6.5);
  }
}
export function createBrakes(model) {
  const wheels=[true,false].map(front=>{
    const group=model.children.find(g=>g.name.startsWith(front?'10':'11'));
    if(!group)throw new Error('Missing rotor assembly');
    const baseline=group.children.slice();
    const name=m=>m.userData.name||m.name.replaceAll('_',' ');
    const body=baseline.find(m=>name(m)==='Hydraulic caliper');
    const original=body.material,cache=new Map();
    const replaceable=baseline.filter(m=>!['Centerlock','Locknut','Hydraulic caliper','Piston cap','Caliper tie','Flat mount'].includes(name(m))
      &&!(name(m).startsWith('Ti fastener')&&m.position.z<-.01));
    let current=null;
    return id=>{
      const d=designs[id];
      if(!cache.has(id)){
        const extra=new T.Group();
        extra.name='Brake details '+id;
        extra.scale.setScalar(.001);
        const R=front?80:70;
        const steel=metal(0xb8babd,.81,.28),dark=metal(0x16171a,.43);
        if(d.arms)rotor(extra,R,d,steel,metal(d.body,.6),dark);
        caliper(extra,d,R,front?2.74:.37,steel,dark);
        cache.set(id,{extra,material:id==='dura'?original:metal(d.body,.5,d.cable?.45:.28)});
      }
      const next=cache.get(id);
      if(current===next)return;
      if(current)group.remove(current.extra);
      for(const mesh of replaceable)mesh.visible=!d.arms;
      body.material=next.material;
      group.add(next.extra);
      current=next;
    };
  });
  return function apply(id){
    if(!Object.hasOwn(designs,id))throw new Error('Unknown brake preset: '+id);
    for(const update of wheels)update(id);
  };
}
