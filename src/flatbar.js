import * as T from 'three';

const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
const signedPower=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);

// All local coordinates are in mm from the upper headset bearing. The
// Roadlite uses a swept, low one-piece bar. The MTB has a short bolted stem.
export function createFlatBar(id,headX,headY,headAngle){
  const mtb=id==='grandcanyon';
  const width=mtb?380:310,reach=mtb?52:91;
  const head=T.MathUtils.degToRad(headAngle??(mtb?67:72));
  const steerer=d=>[-Math.cos(head)*d,Math.sin(head)*d,0];
  const assembly=new T.Group();
  assembly.name=id+(mtb?' / riser bar':' / fitness bar');
  assembly.position.set(headX*.001,headY*.001,0);
  assembly.scale.setScalar(.001);

  // Accumulate all meshes of one finish together, including the fine
  // grip ribs and bolt recesses, so they share a single draw call.
  const batches=[];
  function finish(name,color,metalness,roughness){
    const material=new T.MeshStandardMaterial({color,metalness,roughness});
    material.name=name;
    const batch={material,vertices:[],indices:[]};
    batches.push(batch);
    return batch;
  }
  const bar=finish(mtb?'Anodised alloy':'Carbon weave',mtb?0x303338:0x1e2227,mtb?.63:.33,.3);
  const black=finish('Satin black hardware',0x16181d,.43,.32);
  const lever=finish('Forged lever blades',0x34383e,.67,.2);
  const steel=finish('Brushed steel',0x95989b,.76,.24);
  const rubber=finish('Elastomer grips',0x202124,.01,.57);
  const ribs=finish('Grip ribs',0x303236,.04,.52);
  const recess=finish('Socket and housing',0x0e0f12,.1,.43);

  // Sweep round or softly squared cross sections along a guide. For round
  // hoses, transport the section from the preceding point through bends.
  function loft({vertices,indices},rows,guide=X,k=1,n=20){
    const path=rows.map(([x,y,z])=>new T.Vector3(x,y,z));
    const start=vertices.length/3;
    for(let i=0;i<rows.length;i++){
      const tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
      if(Math.abs(guide.dot(tangent))>.999)guide=Math.abs(tangent.z)>.9?X:Z;
      const v=tangent.clone().cross(guide).normalize(),u=v.clone().cross(tangent);
      if(k===1)guide=u;
      const [x,y,z,a,b=a]=rows[i];
      for(let j=0;j<n;j++){
        const angle=2*Math.PI*j/n;
        const p=a*signedPower(Math.cos(angle),k),q=b*signedPower(Math.sin(angle),k);
        vertices.push(x+u.x*p+v.x*q,y+u.y*p+v.y*q,z+u.z*p+v.z*q);
        if(i){
          const l=start+(i-1)*n+j,r=start+(i-1)*n+(j+1)%n;
          indices.push(l,r,r+n,l,r+n,l+n);
        }
      }
    }
    for(const end of [0,rows.length-1]){
      const a=(start+end*n)*3,offset=vertices.length/3;
      vertices.push(...vertices.slice(a,a+3*n));
      for(let i=1;i<n-1;i++)indices.push(offset,offset+i+(end?0:1),offset+i+(end?1:0));
    }
  }
  const pin=(m,a,b,r,n=16)=>loft(m,[[...a,r],[...b,r]],X,1,n);
  const headset=(m,rows)=>loft(m,rows.map(([d,r,w])=>[...steerer(d),r,w]),X,mtb?1:.78,32);
  const stack=mtb?24:19;
  headset(black,[[-5,26,24],[1,26,24],[4,24,22],[9,21,20]]);
  for(let d=9;d<stack;d+=5){
    headset(recess,[[d,19],[d+5,19]]);
    headset(bar,[[d+.2,19.8],[d+4.8,19.8]]);
  }
  headset(black,[[stack,20],[stack+2,21],[stack+33,21],[stack+36,19]]);
  headset(bar,[[stack+36,18],[stack+38,17],[stack+39,13]]);
  pin(steel,steerer(stack+39),steerer(stack+39.8),5);
  pin(recess,steerer(stack+39.8),steerer(stack+40),2.8,6);
  const [sx,sy]=steerer(stack+18),cx=sx+reach,cy=sy+(mtb?3:8);
  const point=(x,y,z)=>[cx+x,cy+y,z];
  loft(bar,mtb
    ?[[sx,sy,0,16,16],[sx+14,sy,0,20,15],[cx-20,cy,0,21,15],[cx-9,cy,0,22,19],[cx-2,cy,0,22,19]]
    :[[sx,sy,0,17,16],[sx+19,sy+2,0,19,15],[cx-40,cy-2,0,20,12],[cx-23,cy,0,24,12],[cx-9,cy,0,39,12]],
    Z,.68,24);
  if(mtb){
    // Four faceplate screws plus a pair of transverse steerer pinch bolts.
    loft(black,[[-22,20],[-19,21.5],[19,21.5],[22,20]].map(([z,r])=>[...point(0,0,z),r]),X,1,32);
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        const bolt=x=>point(x,t*15,s*14);
        pin(black,bolt(4),bolt(19),6.3);
        pin(steel,bolt(19),bolt(20),4.1);
        pin(recess,bolt(20),bolt(20.2),2.4,6);
      }
      const [x,y]=steerer(stack+18+s*9);
      pin(black,[x-19,y,-10],[x-19,y,10],6.8);
      pin(steel,[x-19,y,s*10],[x-19,y,s*11],4.2);
      pin(recess,[x-19,y,s*11],[x-19,y,s*11.3],2.3,6);
    }
  }

  for(const s of [-1,1]){
    const sweep=mtb?.152:.117,rise=mtb?.054:.013;
    const start=mtb?117:90;
    const rail=x=>[cx-(mtb?3:5)-(x-start)*sweep,cy+(mtb?18:0)+(x-start)*rise,s*x];
    const mid=mtb
      ?[[0,0,0,15.9],[0,0,45,15.9],[0,1,61,15.3],[-.5,5,75,14],[-1,13,93,13],[-2,17,107,12.5]]
      :[[0,0,0,23,12],[0,0,25,23,12],[-1,0,49,20,11],[-3,0,72,16,11]];
    loft(bar,[...mid.map(([x,y,z,...r])=>[...point(x,y,s*z),...r]),
      [...rail(start),12.2,11.6],[...rail(start+30),11.1],[...rail(width-4),11.1]],X,mtb?1:.82,28);
    const collar=(m,rows,n=24)=>loft(m,rows.map(([d,r])=>[...rail(d),r]),X,1,n);
    // Grip lock ring, shallow grip ribs, and a recessed, replaceable end plug.
    const g=width-(mtb?136:132);
    collar(black,[[g-2,14],[g,16],[g+7,16],[g+8,15]]);
    const local=(x,y,d)=>{
      const [a,b,z]=rail(d);
      return [a+x,b+y,z];
    };
    const lock=x=>local(x,-12,g+3);
    pin(black,lock(-13),lock(1),4.8);
    pin(steel,lock(-14),lock(-13),3.2);
    pin(recess,lock(-14.2),lock(-14),1.8,6);
    collar(rubber,[[g+7,15],[g+10,16],[g+20,15.5],[width-15,15.5],[width-6,16.8],[width-3,16.8]]);
    for(let d=g+16;d<width-16;d+=mtb?4:6){
      collar(ribs,[[d,15.45],[d+.45,16],[d+1.2,16],[d+1.6,15.45]],20);
    }
    collar(black,[[width-3,16.8],[width-1,16.8],[width,15.5]]);
    collar(lever,[[width,12.5],[width+.6,12.5]]);
    pin(recess,rail(width+.6),rail(width+1),3.1,6);

    // The lever blades sweep outboard in front of the fingers. Shape the
    // master cylinders, hinged clamps, bleed cap and paddle pod separately.
    const d=g-28;
    const p=(x,y,z)=>local(x,y,d+z);
    const shape=(m,rows,axis,k=.7)=>loft(m,rows.map(([x,y,z,...r])=>[...p(x,y,z),...r]),axis,k);
    collar(black,[[d-6,13],[d-5,15],[d+6,15],[d+7,13]]);
    pin(black,p(-11,-9,-5),p(-11,-9,6),5.2);
    pin(steel,p(-11,-9,6),p(-11,-9,7),3.3);
    pin(recess,p(-11,-9,7),p(-11,-9,7.3),1.7,6);
    shape(black,[[4,-2,0,7,12],[19,-9,-2,10,11],[37,-19,-4,11,9],[49,-25,-2,10,8],[54,-27,0,8,7]],Z);
    shape(lever,[[16,2,-2,9,2],[24,0,-3,10,2],[36,-7,-4,9,1.8],[40,-10,-4,8,1]],Z);
    pin(steel,p(24,0,-3),p(25,2,-3),2.7);
    pin(black,p(53,-32,0),p(53,-20,0),8);
    pin(steel,p(53,-20,0),p(53,-19,0),4.8);
    pin(recess,p(53,-19,0),p(53,-18.8,0),2.4,6);
    const length=mtb?90:115;
    shape(lever,[[53,-26,0,7,5.5],[58,-30,9,6,5],[62,-34,19,4,5.1],[64,-37,34,3.7,5],
      [63,-37,length*.62,3.8,5.3],[60,-36,length-18,4,5.6],[61,-36,length-8,4.5,5.7],
      [65,-37,length-3,5,5.4],[67,-38,length,3,3.8]],X);
    if(s===1||!mtb){
      shape(black,[[-4,-10,6,10,10],[-3,-21,6,18,19],[-1,-31,6,17,18],[1,-35,6,13,13]],Z);
      pin(lever,p(0,-37,8),p(0,-34,8),8);
      shape(black,[[0,-33,9,6,3.4],[-10,-37,16,6,3],[-24,-37,21,8,4],[-31,-35,24,10,4]],Z);
      shape(lever,[[4,-30,10,4,4],[8,-31,26,4.5,3],[11,-32,37,6,4]],X);
      for(let i=-1;i<=1;i++)pin(ribs,p(-30,-39,24+4*i),p(-31,-31,24+4*i),.9,8);
    }
    // The hose leaves each reservoir through a crimp fitting and sweeps
    // below the stem before entering the side of the headset cover.
    pin(black,p(37,-17,-7),p(39,-18,-17),5.1);
    pin(steel,p(39,-18,-17),p(40,-19,-21),4,8);
    const path=new T.CatmullRomCurve3([
      p(40,-19,-20),p(45,-23,-41),point(56,-41,s*d*.47),point(46,-60,s*45),
      [cx-3,-13,s*28],[23,0,s*20],[6,4,s*15]
    ].map(row=>new T.Vector3(...row)));
    loft(recess,path.getSpacedPoints(44).map(v=>[...v.toArray(),2.45]),Y,1,10);
  }
  for(const {material,vertices,indices} of batches){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);
    mesh.name=material.name;
    assembly.add(mesh);
  }
  return assembly;
}
