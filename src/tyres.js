import * as T from 'three';

const tyres = {
  aero:  { width:26, wall:'#27292b', ink:'#ecebe6', accent:'#ffb439', brand:'Continental', model:'AERO 111', compound:0x17191b, roughness:.56 },
  tt:    { width:28, wall:'#232426', ink:'#edece7', accent:'#ffad26', brand:'Continental', model:'GRAND PRIX 5000 TT TR', compound:0x1b1c1f, roughness:.61 },
  gp:    { width:28, wall:'#b17c50', ink:'#241812', accent:'#3f261a', brand:'Continental', model:'GRAND PRIX 5000 S TR', compound:0x212223, roughness:.59 },
  pzero: { width:28, wall:'#212124', ink:'#f3f3ef', accent:'#ffdc11', brand:'PIRELLI', model:'P ZERO™  RACE TLR', compound:0x121416, roughness:.52 },
  corsa: { width:28, wall:'#e4c794', ink:'#27231f', accent:'#c72922', brand:'Vittoria', model:'CORSA PRO', compound:0x1c1a19, roughness:.64 }
};

// Cross section of the original bead and sidewall, in mm. Both sides have
// independent UV directions so the lettering reads correctly on either face.
function casingGeometry() {
  const section = [[307,11.8],[312,13.48],[315,13.78],[319.5,13.85],
    [323.4,13.62],[325.1,13.12],[325.3,12.55],[313,11.6],[307,11.8]];
  const pos=[], uv=[], tri=[], segments=192, n=section.length;
  for (const side of [1,-1]) {
    for (let i=0; i<=segments; i++) {
      const a=(i/segments-.25)*Math.PI*2;
      section.forEach(([r,z],j)=>{
        const k=pos.length/3;
        pos.push(side*r*Math.sin(a)/1000,r*Math.cos(a)/1000,side*z/1000);
        uv.push(2*i/segments, Math.max(0,(r-313)/12.5));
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
  if(id==='gp'||id==='corsa') {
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
  if(id==='pzero') {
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
  text(width+' – 622    /    700 × '+width+' C',2490,228,18,ink,'bold');
  text('TUBELESS READY',780,168,14,ink,'bold');
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=T.RepeatWrapping;
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function createTyres(model) {
  const frontGroup=model.children.find(o=>o.name.startsWith('08'));
  const rearGroup=model.children.find(o=>o.name.startsWith('09'));
  const geometry=casingGeometry(), transfers=new Map();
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
    let current;
    return id=>{
      if(id===current) return;
      const spec=tyres[id];
      if(!spec) throw new RangeError('Unknown tyre '+id);
      if(!transfers.has(id)) transfers.set(id,makeTransfer(id));
      wall.material.map=transfers.get(id);
      if(!current) wall.material.needsUpdate=true;
      // In glTF the axle is the local Z axis. Leave the contact patch and
      // rim diameter unchanged while changing only the tyre section width.
      for(const part of [tread,wall,mould,deflectors]) part.scale.z=spec.width/27.96;
      tread.material.color.setHex(spec.compound);
      tread.material.roughness=spec.roughness;
      deflectors.visible=id==='aero';
      current=id;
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
