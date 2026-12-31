import * as T from 'three';

const matching=(parts,names)=>parts.filter(m=>names.includes(m.userData.name));
const named=(group,names)=>matching(group.children,names);

// The 622 mm wheel has a 311 mm bead seat. The reference rim's inside edge
// is at 226 mm. Each moving mesh has one reusable buffer for the entire range.
const bead=.311, referenceDepth=85;
const rim='85 mm / carbon toroid';
const transfers=['Rim ID','Series ID','A insignia','DT monogram','Swiss logotype'];

function reshapePart(mesh){
  const name=mesh.userData.name, original=mesh.geometry;
  const printed=transfers.includes(name), shell=name===rim;
  const {x:cx,y:cy}=mesh.position;
  const source=original.attributes.position;
  const target=original.clone();
  // Even the 313.3 mm rim lip sits within this sphere at every depth.
  // Keep culling cheap while the slider moves. Exact boxes are lazy.
  target.boundingSphere=new T.Sphere(mesh.position.clone().negate(),.315);
  const pos=target.attributes.position.setUsage(T.DynamicDrawUsage);
  const normal=target.attributes.normal, baseNormal=original.attributes.normal;
  if(shell)normal.setUsage(T.DynamicDrawUsage);
  const radius=new Float32Array(pos.count);
  const weight=new Float32Array(pos.count);
  for(let i=0;i<source.count;i++){
    const r=radius[i]=Math.hypot(source.getX(i)+cx,source.getY(i)+cy);
    // Spokes consist of two rings of vertices, one at the hub and one
    // inside the nipple. Keep the hub ring and shoulder completely fixed.
    if(shell||printed)weight[i]=Math.max(0,(bead-r)/.085);
    else if(name==='Nipple'||(name==='Aero spoke'&&r>.2))weight[i]=1;
  }
  return depth=>{
    if(depth===referenceDepth){mesh.geometry=original;return}
    const shift=(referenceDepth-depth)/1000, scale=depth/referenceDepth;
    // Reduce the width of the lettering with its height on shallow rims.
    const width=Math.min(scale,1.14);
    for(let i=0;i<source.count;i++){
      if(!weight[i])continue;
      const x=source.getX(i)+cx,y=source.getY(i)+cy;
      const r=radius[i]+shift*weight[i];
      if(printed){
        const u=x*width;
        pos.setXY(i,u-cx,Math.sign(y)*Math.sqrt(r*r-u*u)-cy);
      }else{
        const ratio=r/radius[i];
        pos.setXY(i,x*ratio-cx,y*ratio-cy);
        if(shell){
          const nx=baseNormal.getX(i),ny=baseNormal.getY(i),nz=baseNormal.getZ(i)*scale;
          const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
          normal.setXYZ(i,nx/length,ny/length,nz/length);
        }
      }
    }
    pos.needsUpdate=true;
    if(shell)normal.needsUpdate=true;
    target.boundingBox=null;
    mesh.geometry=target;
  };
}

function spokeWheel(parts){
  const adjust=matching(parts,[rim,...transfers,'Nipple','Aero spoke']).map(reshapePart);
  const valves=matching(parts,['Presta stem','Valve core'])
    .map(m=>({m,y:m.position.y}));
  let previous;
  return depth=>{
    if(depth===previous)return;
    for(const part of parts)part.visible=!!depth;
    if(depth){
      for(const update of adjust)update(depth);
      for(const {m,y} of valves)m.position.y=y+(referenceDepth-depth)/1000;
    }
    previous=depth;
  };
}

export function createWheels(model){
  const [front,rear]=model.children.slice(7,9);
  const disc=named(rear,['DT monogram','Swiss logotype','Bead tape','Twin lenticular disc','ARC','1100','Axial stripe','Access door','Valve patch']);
  const frontParts=named(front,[...transfers,rim,'Bead tape','Aero spoke','Spoke shoulder','Nipple','Presta stem','Valve core']);
  // Both original axles already have their own hubs, including the rear.
  const rearParts=frontParts.map(m=>m.clone());
  rear.add(...rearParts);
  const frontWheel=spokeWheel(frontParts), rearWheel=spokeWheel(rearParts);
  return ({front:f,rear:r})=>{
    frontWheel(f);
    rearWheel(r);
    for(const part of disc)part.visible=!r;
  };
}

// The reference chain rides on the 15-tooth sprocket. Preserve its Z position
// and spread the remaining visible cogs between it and the cassette ends.
export function createGearing(model){
  const [crank,cassette,mech]=model.children.slice(11,14);
  const inner=named(crank,['Dura-Ace 40 T','Inner ring','Inner spider','Chainring boss']);
  const frontMech=named(mech,['FD bracket','FD-R9250 motor','Front chain guide','Servo marking']);
  const fasteners=named(mech,['Ti fastener','Allen keyway']);
  const cogs=cassette.children.filter(m=>m.userData.name.startsWith('R9200'));
  const initial=cogs.map(m=>m.position.z);
  const hardware=named(cassette,['Spacer','Sprocket tab']);
  const reduced=new T.Group();
  const material=new T.MeshStandardMaterial({color:0x505259,metalness:.64,roughness:.34});
  const barrel=new T.Mesh(new T.CylinderGeometry(.017,.017,.04,32),material);
  barrel.rotation.x=Math.PI/2;
  barrel.position.z=-.004;
  reduced.add(barrel);
  cassette.add(reduced);
  const support=[];
  for(let i=0;i<8;i++){
    const spider=new T.Group();
    const radius=[34,30,27,24,21,19,17,15][i]*.00202-.009;
    for(let a=0;a<6;a++){
      const angle=a*Math.PI/3;
      const tab=new T.Mesh(new T.BoxGeometry(radius-.013,.008,.0016),material);
      tab.position.set((radius+.015)*.5*Math.cos(angle),(radius+.015)*.5*Math.sin(angle),0);
      tab.rotation.z=angle;
      spider.add(tab);
    }
    support.push(spider);
    reduced.add(spider);
  }
  return ({id,speeds})=>{
    for(const m of inner)m.visible=id!=='apex';
    if(id==='apex')for(const m of frontMech)m.visible=false;
    // The two fastener meshes contain hardware on both derailleurs. Remove
    // the forward faces alone in single-chainring mode.
    for(const m of fasteners){
      if(!m.userData.full){
        const full=m.geometry, short=full.clone(), idx=full.index.array, pos=full.attributes.position;
        const faces=[];
        for(let i=0;i<idx.length;i+=3)
          if(pos.getX(idx[i])+m.position.x<.2)faces.push(idx[i],idx[i+1],idx[i+2]);
        short.setIndex(faces);
        m.userData.full=full;m.userData.short=short;
      }
      m.geometry=id==='apex'?m.userData.short:m.userData.full;
    }
    for(const m of hardware)m.visible=speeds===12;
    reduced.visible=speeds<12;
    const omit=[8,10,4,2].slice(0,12-speeds);
    const kept=cogs.map((_,i)=>i).filter(i=>!omit.includes(i)), anchor=kept.indexOf(7);
    for(const [i,cog] of cogs.entries()){
      const j=kept.indexOf(i);
      cog.visible=j!==-1;
      cog.position.z=speeds===12?initial[i]:j<=anchor
        ?T.MathUtils.lerp(initial[0],initial[7],j/anchor)
        :T.MathUtils.lerp(initial[7],initial[11],(j-anchor)/(speeds-1-anchor));
      if(support[i]){support[i].visible=cog.visible;support[i].position.z=cog.position.z;}
    }
  };
}
