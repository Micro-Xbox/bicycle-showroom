import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// X is forward. Seat tube and saddle dimensions are authored in millimetres.
export function createSaddle(type,seatX,seatY,angle=73.5) {
  const assembly=new T.Group();
  assembly.name=type+' / seat assembly';
  assembly.scale.setScalar(.001);
  const axis=y=>seatX-(y-seatY)/Math.tan(angle*Math.PI/180);
  const cx=axis(947)-12;
  const point=(x,y,z)=>new T.Vector3(x,y,z);
  const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const carbon=finish(0x202126,.32,.34), gloss=finish(0x15161b,.46,.2);
  const alloy=finish(0x393a40,.75,.31), silver=finish(0xb4b6bc,.79,.27);
  const leather=finish(0x252629,.035,.56), rubber=finish(0x101114,.03,.61);
  const trim=finish(0x4b4d52,.16,.44);
  const add=(name,g,m,x=0,y=0,z=0)=>{
    const obj=new T.Mesh(g,m);
    obj.position.set(x,y,z);obj.name=name;assembly.add(obj);return obj;
  };
  function block(name,x,y,z,a,b,c,r,mat) {
    return add(name,new RoundedBoxGeometry(a,b,c,2,r),mat,x,y,z);
  }
  function pin(name,x,y,z,r,len,mat,facets=24) {
    const m=add(name,new T.CylinderGeometry(r,r,len,facets),mat,x,y,z);
    m.rotation.x=Math.PI/2;
  }
  function arc(name,points,r,mat,steps=22) {
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>point(x+cx,y,z)));
    add(name,new T.TubeGeometry(curve,steps,r,10,false),mat);
  }
  // Vary post chord and setback toward the head. The two Endurace blades
  // join just inside the frame, then separate before the clamp.
  const split=type==='endurace', aero=type==='aeroad';
  const profiles=split ? [-1,1] : [0];
  for(const leaf of profiles){
    const rows=[
      [seatY-16,0,0,1],[seatY,0,0,1],[seatY+18,0,1.3,1],
      [Math.max(seatY+24,883),0,1.9,1],[911,0,2,1],
      [920,-1,2,1],[928,-4,1.6,1.04],[934,-8,1,1.16],
      [940,-10,0,1.23]
    ].filter(([y],i,a)=>!i||y>a[i-1][0]);
    const pos=[],idx=[], n=32;
    rows.forEach(([y,sweep,gap,flare],row)=>{
      const x=axis(y)+sweep+leaf*(7+gap);
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n, s=Math.sin(a), c=Math.cos(a);
        const rounded=(t,p)=>Math.sign(t)*Math.pow(Math.abs(t),p);
        const dx=split ? 7*rounded(c,.53) : aero ? 23.5*rounded(c,.77) : Math.max(-14,16*c-2);
        const z=split ? 12.5*rounded(s,.50) : aero ? 11*rounded(s,.77)*(1+.24*c) : 13*s;
        pos.push(x+dx,y,z*flare);
        if(row) {
          const k=row*n+j,l=row*n+(j+1)%n;
          idx.push(k-n,k,l,l,l-n,k-n);
        }
      }
    });
    // Cap the mast ends with separate vertices for the sharp rim.
    for(const row of [0,rows.length-1]) {
      const base=pos.length/3;
      pos.push(...pos.slice(row*n*3,(row+1)*n*3));
      for(let j=1;j<n-1;j++){
        if(row)idx.push(base,base+j+1,base+j);
        else idx.push(base,base+j,base+j+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();
    add(split?'VCLS carbon spring':aero?'Aero mast':'D-section post',g,leaf===1?gloss:carbon);
  }
  // Saddlerail cradle with a serrated tilt joint.
  const width=aero?37:34;
  block('Tilt joint',cx+1,936,0,width,16,31,6,carbon);
  pin('Pivot',cx+1,937,0,8.1,33,alloy);
  block('Lower cradle',cx,942,0,41,9,48,3.6,gloss);
  block('Rail clamp',cx,951,0,37,8,47,3.4,alloy);
  for(const side of [-1,1]) {
    pin('Pivot rim',cx+1,937,16.5*side,5.8,1.1,silver);
    pin('Socket',cx+1,937,17.2*side,3.5,.32,rubber,6);
    for(const offset of [-12,12]){
      pin('Retaining screw',cx+offset,951,23.3*side,2.7,1.1,silver);
      pin('Hex recess',cx+offset,951,23.92*side,1.7,.32,rubber,6);
    }
    const rail=[[ -86,975,45],[-78,964,42],[-61,953,31],[-42,947,23],[-23,947,21.5],
                [26,947,21.5],[53,949,19],[73,959,14],[94,971,10]];
    arc('Carbon rail',rail.map(([x,y,z])=>[x,y,z*side]),3.7,gloss,42);
    block('Rail anchor',cx-82,971,side*44,23,13,13,5,carbon);
    block('Nose anchor',cx+94,971,side*10,20,9,10,4,carbon);
  }

  // Each station gives X, external half-width, channel half-width, top
  // height and section depth. The halves meet only beyond the cut-out.
  const fit=type==='endurace'?1.05:type==='aeroad'?.965:1;
  const profile=[
    [-110,0,0,986,0],[-108,21,0,991,11],[-104,37,0,995,18],
    [-96,53,0,998,23],[-86,64,0,999.8,26],[-76,70,0,1000,27],
    [-70,71,7,999,27],[-59,71,11,997,27],[-42,66,13,993,26],
    [-23,54,13.5,990,25],[0,40,12,987,23],[20,31,10,986,21],
    [40,26,8,986,20],[62,24,6,987,20],[73,23.8,4,987.5,20],
    [79,23.5,0,988,20],[93,23,0,988,20],[110,22,0,988,19],
    [120,20,0,987,17],[127,15,0,985,13],[130,9,0,982,8],[131,0,0,978,0]
  ];
  const stations=[];
  // Hermite interpolation with monotonic slopes at channel extremities.
  for(let i=0;i<profile.length-1;i++){
    const a=profile[Math.max(0,i-1)], b=profile[i], c=profile[i+1], d=profile[Math.min(profile.length-1,i+2)];
    for(let j=0;j<4;j++){
      const t=j/4;
      stations.push(b.map((v,k)=>{
        const delta=c[k]-v;
        const m=(p,q)=>p*q<=0?0:2*p*q/(p+q);
        return v+delta*t*t*(3-2*t)+m(v-a[k],delta)*t*(1-t)**2-m(delta,d[k]-c[k])*t*t*(1-t);
      }));
    }
  }
  stations.push(profile.at(-1));
  for(const side of [-1,1]){
    const pos=[], faces=[[],[],[]];
    stations.forEach(([x,w,g,top,h],i)=>{
      const f=Math.min(g/6,1);
      const row=[
        [0,.93],[0,.48],[.025*f,.23+.12*f],[.1,.17+.03*f],
        [.23,.08],[.39,.022],[.54,0],[.69,.03],[.81,.095],
        [.90,.19],[.97,.34],[1,.50],[.994,.63],
        [.96,.74],[.92,.785],[.885,.805],[.863,.835],
        [.78,.91],[.61,.972],[.39,1],[.15,.987],[.035,.966]
      ];
      const n=row.length;
      row.forEach(([t,v],j)=>{
        pos.push(cx+x,top-v*h,side*(g+(w*fit-g)*t));
        if(!i||(j<2&&g===0&&stations[i-1][2]===0))return;
        const k=i*n+j,l=i*n+(j+1)%n;
        const list=faces[j>=16||j===0?1:j===14?2:0];
        if(side===1)list.push(k-n,l-n,k,k,l-n,l);
        else list.push(k-n,k,l-n,k,l,l-n);
      });
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(faces.flat());
    let start=0;
    faces.forEach((indices,index)=>{g.addGroup(start,indices.length,index);start+=indices.length;});
    g.computeVertexNormals();
    add('Short nose / split channel',g,[leather,gloss,trim]);
  }
  return assembly;
}
