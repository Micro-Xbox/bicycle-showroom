import * as T from 'three';

// The local Y axis points up the stanchions. Local X is perpendicular to
// the steerer, so the rake, crown positions and travel follow the headset.
export function addSuspension(shell,spec,geometry,paint){
  const {wb,head,name,fork:travel}=spec;
  const {fx,fy,hx,hy}=geometry;
  const angle=T.MathUtils.degToRad(90-head),cos=Math.cos(angle),sin=Math.sin(angle);
  const local=(x,y)=>[(x-wb)*cos+(y-338)*sin,(y-338)*cos-(x-wb)*sin];
  const [steer,height]=local(fx,fy),top=local(hx,hy)[1];
  const dual=/Sender|Torque AL DH/.test(name);
  const slim=travel<=80||/Pathlite|Grizl/.test(name);
  const gold=/CFR|Torque|Spectral CF/.test(name);
  const radius=spec.wheel===24?303:spec.wheel===27.5?349:spec.wheel===29?373:346;
  const tube=dual?20:travel>=170?19:travel>=140?18:slim?14.5:16;
  const leg=tube+3.3,spread=dual?66:slim?55:60;
  const x=Math.max(-34,steer*(dual?.75:.54));
  const crown=height-19,seal=crown-13-travel;
  const fork=new T.Group();
  fork.name=(dual?'Dual crown':'Suspension fork')+' / '+travel+' mm';
  fork.position.set(wb,338,0);
  fork.rotation.z=angle;
  shell.add(fork);

  const parts=[];
  function finish(label,color,metalness,roughness){
    const material=new T.MeshStandardMaterial({color,metalness,roughness});
    material.name=label;
    const part={material,vertices:[],indices:[]};
    parts.push(part);
    return part;
  }
  const cast=finish('Magnesium lowers',0x212329,.38,.31);
  const alloy=finish('Forged crown',0x13151a,.54,.23);
  const chrome=finish('Stanchions',gold?0xd3a659:0xb6bcc5,.79,.20);
  const steel=finish('Brushed bolts',0x8e9399,.75,.24);
  const seals=finish('Dust wipers',0x0f1114,.04,.53);
  const decal=finish('Travel marking',0xd1d3d6,.16,.39);
  const adjuster=finish('Compression dial',0x2366ae,.58,.23);
  const rebound=finish('Rebound dial',0xa9261b,.49,.33);

  // Rows are [x,y,z,radius in X,second radius]. Sections run up Y for
  // legs or along Z for bridges. Keep hard cap edges with separate normals.
  function loft({vertices:p,indices:q},rows,across=false,n=28){
    const start=p.length/3;
    const direction=across?1:2;
    const forward=rows.at(-1)[across?2:1]>rows[0][across?2:1]?1:-1;
    const winding=(direction===1?1:-1)*forward;
    rows.forEach(([a,b,c,r,w=r],k)=>{
      for(let j=0;j<n;j++){
        const theta=j*Math.PI*2/n, u=Math.cos(theta)*r,v=winding*Math.sin(theta)*w;
        p.push(a+u,b+(across?v:0),c+(across?0:v));
        if(k){
          const l=start+(k-1)*n+j,h=start+(k-1)*n+(j+1)%n;
          q.push(l,h,h+n,l,h+n,l+n);
        }
      }
    });
    for(const k of [0,rows.length-1]){
      const off=(start+k*n)*3,cap=p.length/3;
      p.push(...p.slice(off,off+n*3));
      for(let j=1;j<n-1;j++)q.push(cap,cap+j+(k?0:1),cap+j+(k?1:0));
    }
  }
  const bolt=(m,a,b,z,z2,r,n=16)=>loft(m,[[a,b,z,r],[a,b,z2,r]],true,n);
  loft(alloy,[[steer,height-13,0,21],[steer,height-4,0,24],[steer,height,0,25],[steer,height+3,0,24]]);
  loft(seals,[[steer,height-3,0,24.5],[steer,height-1,0,25.4]]);
  function bridge(h,upper=false){
    const z=spread,r=upper?9:12;
    const end=[[x,h,z+5,15,r],[x,h,z-5,18,r+1],[(x+steer)*.5,h+1,z*.55,17,r-2],
      [steer,h,18,20,r],[steer,h,0,23,r+1]];
    const other=end.slice(0,-1).reverse().map(([a,b,c,...rest])=>[a,b,-c,...rest]);
    loft(alloy,[...other,...end.reverse()],true);
  }
  bridge(crown);
  if(dual)bridge(top+11,true);

  // The brace clears the tyre at centre and blends into both castings
  // beneath the wipers. Short-travel gravel forks have much less headroom.
  const peak=Math.min(radius+(slim?22:26),height-39),foot=Math.min(seal-30,peak-46);
  const brace=[[x+6,foot,spread,12,17],[x+11,foot+8,spread-6,11,15],
    [x+18,peak-17,spread-17,9,12],[x+20,peak-6,spread-25,9,9],
    [x+21,peak-1,spread-35,8,8],[x+21,peak,0,8,8]];
  loft(cast,[...brace.slice(0,-1).map(([a,b,c,...rest])=>[a,b,-c,...rest]),...brace.reverse()],true);

  for(const s of [-1,1]){
    const z=s*spread;
    const post=(m,rows,n=32)=>loft(m,rows.map(([h,r])=>[x,h,z,r]),false,n);
    const cap=dual?top+11:crown;
    post(chrome,[[seal-3,tube],[cap+3,tube]]);
    post(alloy,[[crown-14,tube+1],[crown-11,tube+3],[crown+9,tube+3],[crown+12,tube+1]]);
    if(dual){
      post(seals,[[height+22,tube+1],[height+25,tube+6],[height+48,tube+6],[height+52,tube+1]]);
      post(alloy,[[cap-11,tube+1],[cap-9,tube+3],[cap+9,tube+3],[cap+11,tube+1]]);
      for(const h of [cap,crown]){
        bolt(steel,x,h,z+s*(tube+2),z+s*(tube+4),4.2);
        bolt(seals,x,h,z+s*(tube+4),z+s*(tube+4.4),2.5,6);
      }
    }
    post(steel,[[cap+11,tube-3],[cap+13,tube-4]]);
    post(s>0?adjuster:alloy,[[cap+13,11],[cap+16,11],[cap+18,9]],12);
    post(seals,[[cap+18,3.2],[cap+18.2,3.2]],6);
    post(seals,[[seal-9,leg+1],[seal-5,leg+1.8],[seal-2,leg+.8],[seal,tube+.4]]);
    post(alloy,[[seal-12,leg+1.3],[seal-8,leg+1.3]]);
    if(s>0)post(rebound,[[seal+3,tube+.7],[seal+5,tube+.7]]);
    loft(cast,[[x,-13,z,12,11],[x,-10,z,15,13],[x,20,z,leg-2,leg-3],[x,69,z,leg,leg],
      [x,seal-43,z,leg],[x,seal-23,z,leg+1],[x,seal-12,z,leg+1]]);
    // The leading portion of the foot forms the through-axle boss.
    loft(cast,[[x*.52,-13,z,Math.abs(x)*.53+5,9],[x*.53,-6,z,Math.abs(x)*.53+11,12],
      [x*.56,8,z,Math.abs(x)*.53+11,13],[x*.77,24,z,leg+1,12],[x,42,z,leg-3,9]]);
    const face=s*(spread+12);
    bolt(cast,0,0,s*49,face,14,28);
    bolt(steel,0,0,s*58,face+s,9.5,24);
    bolt(alloy,0,0,face+s,face+s*2,8,24);
    bolt(seals,0,0,face+s*2,face+s*2.3,4.3,6);
    post(s>0?rebound:alloy,[[-19,6],[-18,8],[-13,8]],14);

    // Wrap the fork's travel number and paired chevrons directly around
    // the outboard face. No external font or texture is required.
    const origin=seal-116,r=leg+.23;
    function mark(material,u,v,w,h,skew=.16){
      const {vertices,indices}=material;
      for(let j=0;j<=6;j++){
        const y=v+h*j/6,theta=y/r;
        const a=x-r*Math.sin(theta),c=s*(spread+r*Math.cos(theta));
        const b=origin+s*(u+skew*y),k=vertices.length/3;
        vertices.push(a,b,c,a,b+s*w,c);
        if(j)indices.push(k-2,k-1,k+1,k-2,k+1,k);
      }
    }
    const segments=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'];
    const strokes=[[0,10,15,3],[12,0,3,11],[12,-11,3,11],[0,-13,15,3],[0,-11,3,11],[0,0,3,11],[0,-1.5,15,3]];
    const label=String(Math.round(travel));
    [...label].forEach((digit,i)=>{
      for(const char of segments[digit]){
        const [u,v,w,h]=strokes[char.charCodeAt(0)-97];
        mark(decal,u+19*(i-label.length*.5)+2,v,w,h);
      }
    });
    for(const d of [-44,-37,34,41])mark(steel,d,-14,3,28,.3);
  }
  // Post-mount lugs on the rotor side, reaching the existing 160 mm brake.
  for(const d of [40,83]){
    loft(cast,[[x,d-15,-spread,11,8],[x-11,d-5,-spread,16,9],
      [x-15,d+3,-spread,21,9],[x,d+15,-spread,11,8]]);
    bolt(steel,x-29,d,-spread-7,-spread-10,4.5);
    bolt(seals,x-29,d,-spread-10,-spread-10.4,2.3,6);
  }
  for(const {material,vertices,indices} of parts){
    if(!vertices.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);
    mesh.name=material.name;
    fork.add(mesh);
  }
  return fork;
}
