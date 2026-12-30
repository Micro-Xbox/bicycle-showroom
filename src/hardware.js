import * as T from 'three';

const named=(group,names)=>group.children.filter(m=>names.includes(m.userData.name));

// Keep the rim's outer edge at the tyre bead. Remap spoke ends and the inner
// edge together, preserving the unscaled hub and the curvature of the decals.
export function createWheels(model){
  const [front,rear]=model.children.slice(7,9);
  const disc=named(rear,['DT monogram','Swiss logotype','Bead tape','Twin lenticular disc','ARC','1100','Axial stripe','Access door','Valve patch']);
  const frontParts=named(front,['Rim ID','Series ID','A insignia','DT monogram','Swiss logotype','Bead tape','85 mm / carbon toroid','Aero spoke','Spoke shoulder','Nipple','Presta stem','Valve core']);
  const rearParts=frontParts.map(m=>m.clone());
  rearParts.push(...named(front,['DICUT 180']).map(m=>m.clone()));
  rear.add(...rearParts);
  const originals=new Map([...frontParts,...rearParts].map(m=>[m,m.geometry]));
  const cache=new Map();
  function geometry(part,depth){
    const original=originals.get(part);
    if(depth===85)return original;
    const key=original.uuid+':'+depth;
    if(cache.has(key))return cache.get(key);
    const g=original.clone(), attr=g.attributes.position;
    const name=part.userData.name, d=(85-depth)/1000;
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i)+part.position.x, y=attr.getY(i)+part.position.y;
      const r=Math.hypot(x,y);
      let shift=0;
      if(['Nipple','Presta stem','Valve core'].includes(name))shift=d;
      else if(name==='Aero spoke')shift=d*T.MathUtils.clamp((r-.023)/.203,0,1);
      else if(r>.18)shift=d*T.MathUtils.clamp((.313-r)/.087,0,1);
      if(shift)attr.setXY(i,attr.getX(i)+x*shift/r,attr.getY(i)+y*shift/r);
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    cache.set(key,g);
    return g;
  }
  return ({front:f,rear:r})=>{
    for(const part of frontParts)part.geometry=geometry(part,f);
    for(const part of disc)part.visible=!r;
    for(const part of rearParts){
      part.visible=!!r;
      if(r)part.geometry=geometry(part,r);
    }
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
