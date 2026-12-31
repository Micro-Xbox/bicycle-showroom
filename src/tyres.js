import * as T from 'three';

const tyres = {
  aero:  { width:26, wall:'#27292b', ink:'#ecebe6', accent:'#ffb439', brand:'Continental', model:'AERO 111', compound:0x17191b, roughness:.56 },
  tt:    { width:28, wall:'#232426', ink:'#edece7', accent:'#ffad26', brand:'Continental', model:'GRAND PRIX 5000 TT TR', compound:0x1b1c1f, roughness:.61 },
  gp:    { width:28, wall:'#b17c50', ink:'#241812', accent:'#3f261a', brand:'Continental', model:'GRAND PRIX 5000 S TR', compound:0x212223, roughness:.59 },
  pzero: { width:28, wall:'#212124', ink:'#f3f3ef', accent:'#ffdc11', brand:'PIRELLI', model:'P ZERO™  RACE TLR', compound:0x121416, roughness:.52 },
  corsa: { width:28, wall:'#e4c794', ink:'#27231f', accent:'#c72922', brand:'Vittoria', model:'CORSA PRO', compound:0x1c1a19, roughness:.64 },
  cx:    { width:33, wall:'#26262a', ink:'#edecea', accent:'#2f79c7', brand:'SCHWALBE', model:'X-ONE ALLROUND', compound:0x19191d, roughness:.75, height:2.8, count:156 },
  gravel:{ width:40, wall:'#bd8956', ink:'#241910', accent:'#39271b', brand:'SCHWALBE', model:'G-ONE R', compound:0x222125, roughness:.71, height:1.7, count:216 },
  xc:    { width:57, wall:'#bd8453', ink:'#1b1714', accent:'#ba3217', brand:'MAXXIS', model:'REKON RACE', compound:0x242327, roughness:.8, height:3.2, count:114 },
  trail: { width:62, wall:'#1d1e21', ink:'#f5f3f0', accent:'#226ec4', brand:'SCHWALBE', model:'MAGIC MARY', compound:0x1d1d21, roughness:.87, height:6, count:76 }
};

// The five original tyres use the same 338 mm GLB envelope. New casings
// extend from the 622 mm bead seat to the top of the central tread blocks.
export function tyreRadius(id){
  const spec=tyres[id];
  return spec?.height?311+spec.width:338;
}

// Cross section of the original bead and sidewall, in mm. Both sides have
// independent UV directions so the lettering reads correctly on either face.
function casingGeometry(section=[[307,11.8],[312,13.48],[315,13.78],[319.5,13.85],
  [323.4,13.62],[325.1,13.12],[325.3,12.55],[313,11.6],[307,11.8]],height=12.5,mirrored=true) {
  const pos=[], uv=[], tri=[], segments=192, n=section.length;
  for (const side of mirrored?[1,-1]:[1]) {
    for (let i=0; i<=segments; i++) {
      const a=(i/segments-.25)*Math.PI*2;
      section.forEach(([r,z],j)=>{
        const k=pos.length/3;
        pos.push(side*r*Math.sin(a)/1000,r*Math.cos(a)/1000,side*z/1000);
        uv.push(2*i/segments, Math.max(0,(r-313)/height));
        if(i<segments && j<n-1) tri.push(k,k+n,k+n+1,k,k+n+1,k+1);
      });
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}

// The artwork repeats twice around a tyre. Keep the rubber and lettering on
// the same surface rather than stacking thin decals above the curved mesh.
function makeTransfer(id) {
  const spec=tyres[id], canvas=document.createElement('canvas');
  canvas.width=4096; canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=spec.wall;
  ctx.fillRect(0,0,4096,64);
  if(['gp','corsa','gravel','xc'].includes(id)) {
    ctx.strokeStyle='rgba(52,22,12,0.1)';
    for (const dir of [-1,1]) {
      ctx.beginPath();
      for(let i=-80; i<4176; i+=4) {
        ctx.moveTo(i,0); ctx.lineTo(i+dir*64,64);
      }
      ctx.stroke();
    }
  }
  const text=(s,x,width,height,color,style='italic 900')=>{
    ctx.font=style+' 48px Arial, sans-serif';
    const size=ctx.measureText(s);
    const above=size.actualBoundingBoxAscent, below=size.actualBoundingBoxDescent;
    ctx.save();
    ctx.translate(x,34);
    ctx.scale(width/size.width,height/(above+below));
    ctx.fillStyle=color;
    ctx.fillText(s,0,(above-below)/2);
    ctx.restore();
  };
  const {brand,model,ink,accent,width}=spec;
  // Move the type clear of the fork at the top of the wheel.
  ctx.translate(206,0);
  if(spec.height) {
    ctx.save();
    ctx.translate(0,32);
    ctx.scale(1,33/width);
    ctx.translate(0,-32);
    text(brand,1540,350,31,id==='xc'?accent:ink,'italic 900');
    ctx.fillStyle=accent;ctx.fillRect(1908,19,7,29);
    text(model,1938,id==='gravel'?264:422,28,ink);
    ctx.restore();
  } else if(id==='pzero') {
    text(brand,1680,226,27,accent,'900');
    ctx.fillStyle=accent;
    ctx.fillRect(1684,15,221,4);
    text(model,1936,408,32,accent);
  } else if(id==='corsa') {
    text(brand,1730,218,34,ink);
    ctx.fillStyle=accent;
    ctx.fillRect(1958,18,7,32);
    text(model,1980,286,32,ink);
  } else {
    text(brand,1640,266,29,ink);
    ctx.fillStyle=accent;
    ctx.fillRect(1924,19,5,30);
    text(model,1946,id==='aero'?240:465,31,ink);
  }
  const sizing=id==='xc'?'29 × 2.25':id==='trail'?'29 × 2.40':'700 × '+width+' C';
  text(width+' – 622    /    '+sizing,2490,228,18,ink,'bold');
  text('TUBELESS READY',780,168,14,ink,'bold');
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=T.RepeatWrapping;
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

// One repeat comprises a centre block and two mirrored lanes. Angles locate
// the lanes on the tyre's elliptical crown. Dimensions are in millimetres.
// [angle, length, width, height, yaw, phase]
const patterns={
  cx:    [[0,6.5,5,2.8,.22,0],[.39,6,4.8,3,.45,.46],[.86,7,5,3.1,-.2,.08]],
  gravel:[[0,4.7,5.2,1.7,.35,0],[.35,5.8,5.4,2,.55,.5],[.78,6.4,6.3,2.6,-.26,.15]],
  xc:    [[0,8,12,3.2,.16,0],[.38,10,9,3.7,.58,.53],[.83,13,9.5,4.5,-.14,.1]],
  trail: [[0,16,17,6,.22,0],[.44,14,11,6,.46,.48],[.79,19,11,6.8,-.11,.04]]
};

// A reusable tapered block with a narrow chamfer around the contact face.
// Its base extends inside the casing so the shoulder never floats.
function blockGeometry(){
  const points=[],indices=[];
  const outline=[[-5,-3],[-3,-5],[3,-5],[5,-3],[5,3],[3,5],[-3,5],[-5,3]];
  for(const [y,s] of [[-.47,.1],[.83,.087],[1,.075]]){
    for(const [x,z] of outline)points.push(x*s,y,z*s);
  }
  for(let i=0;i<16;i++){
    const j=i%8===7?i-7:i+1;
    indices.push(i,i+8,j,j,i+8,j+8);
  }
  for(let i=17;i<23;i++)indices.push(16,i+1,i);
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3));
  shape.setIndex(indices);
  const flat=shape.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function offroadTyre(id,texture,block){
  const spec=tyres[id],radius=tyreRadius(id),half=spec.width/2,h=(spec.width-spec.height)/2;
  const section=a=>[311+h*(1+Math.cos(a)),half*Math.sin(a)];
  const join=1.08,wall=[[307,11.8],[311,13.45],[313,13.8]];
  for(let i=1;i<=8;i++){
    const a=i*Math.PI/16;
    wall.push([313+(h-2)*(1-Math.cos(a)),13.8+(half-13.8)*Math.sin(a)]);
  }
  for(let i=1;i<=5;i++)wall.push(section(Math.PI/2+(join-Math.PI/2)*i/5));
  const crown=Array.from({length:25},(_,i)=>section(join*(1-i/12)));
  const tyre=new T.Group();
  tyre.name='Offroad / '+id;
  const rubber=new T.MeshStandardMaterial({color:spec.compound,roughness:spec.roughness});
  const sidewall=new T.MeshStandardMaterial({map:texture,roughness:.68});
  tyre.add(new T.Mesh(casingGeometry(wall,wall.at(-1)[0]-313),sidewall),
    new T.Mesh(casingGeometry(crown,1,false),rubber));

  // Prepare each lane once and instance its blocks around the axle. Clamp
  // the outermost bevel to the selected diameter, including angled corners.
  const lanes=[];
  const v=new T.Vector3(),vertex=block.attributes.position;
  for(const [a,length,width,height,yaw,phase] of patterns[id]){
    for(const side of a?[1,-1]:[1]){
      const [r,z]=section(side*a);
      const normal=Math.atan2(h*Math.sin(side*a),half*Math.cos(a));
      const pair=[];
      for(const direction of [1,-1]){
        const twist=yaw*(a?side:direction);
        const base=new T.Matrix4().makeRotationX(normal)
          .multiply(new T.Matrix4().makeRotationY(twist))
          .scale(new T.Vector3(length*(direction>0?1:.88),height,width))
          .setPosition(0,r,z);
        let inward=0;
        for(let j=0;j<vertex.count;j++){
          v.fromBufferAttribute(vertex,j).applyMatrix4(base);
          inward=Math.max(inward,v.y-Math.sqrt(radius*radius-v.x*v.x));
        }
        base.setPosition(0,r-inward,z);
        pair.push(base);
      }
      lanes.push({pair,phase});
    }
  }
  const knobs=new T.InstancedMesh(block,rubber,spec.count*lanes.length);
  knobs.name='Tread / '+spec.model;
  knobs.scale.setScalar(.001);
  const rot=new T.Matrix4();
  let n=0;
  for(let i=0;i<spec.count;i++)for(const {pair,phase} of lanes){
    rot.makeRotationZ(-(i+phase)*Math.PI*2/spec.count);
    knobs.setMatrixAt(n++,rot.multiply(pair[i%2]));
  }
  tyre.add(knobs);
  return tyre;
}

export function createTyres(model) {
  const frontGroup=model.children.find(o=>o.name.startsWith('08'));
  const rearGroup=model.children.find(o=>o.name.startsWith('09'));
  const geometry=casingGeometry(), transfers=new Map(), offroad=new Map();
  let block;
  const mesh=(group,name)=>group.children.find(o=>o.userData.name===name);
  const fins=mesh(frontGroup,'Aero vortex generators');
  const rearFins=fins.clone();
  rearFins.name='Rear_Aero_vortex_generators';
  rearGroup.add(rearFins);

  function prepare(group,front) {
    const tread=mesh(group,front?'AERO 111':'GP 5000 TT TR');
    const wall=mesh(group,front?'Front / casing':'Rear / casing');
    const mould=mesh(group,'Mould line');
    const deflectors=front?fins:rearFins;
    for(const key of ['Tyre wordmark','Tyre model','ETRTO']) mesh(group,key).visible=false;
    tread.material=tread.material.clone();
    wall.geometry=geometry;
    wall.material=new T.MeshStandardMaterial({roughness:.57,metalness:.02});
    let current,mounted;
    const choices=new Map();
    return id=>{
      if(id===current) return;
      const spec=tyres[id];
      if(!spec) throw new RangeError('Unknown tyre '+id);
      if(!transfers.has(id)) transfers.set(id,makeTransfer(id));
      if(mounted)mounted.visible=false;
      mould.visible=tread.visible=wall.visible=!spec.height;
      deflectors.visible=id==='aero';
      current=id;
      if(spec.height){
        if(!choices.has(id)){
          if(!offroad.has(id))offroad.set(id,offroadTyre(id,transfers.get(id),block??=blockGeometry()));
          mounted=front?offroad.get(id):offroad.get(id).clone();
          group.add(mounted);
          choices.set(id,mounted);
        }
        mounted=choices.get(id);
        mounted.visible=true;
        return;
      }
      if(!wall.material.map)wall.material.needsUpdate=true;
      wall.material.map=transfers.get(id);
      // In glTF the axle is the local Z axis. Leave the contact patch and
      // rim diameter unchanged while changing only the tyre section width.
      for(const part of [tread,wall,mould,deflectors]) part.scale.z=spec.width/27.96;
      tread.material.color.setHex(spec.compound);
      tread.material.roughness=spec.roughness;
    };
  }
  const front=prepare(frontGroup,true), rear=prepare(rearGroup,false);
  function apply(frontId='aero',rearId='tt') {
    front(frontId);
    rear(rearId);
  }
  apply();
  return apply;
}
