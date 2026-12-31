import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createCockpit} from './cockpit.js';
import {createFlatBar} from './flatbar.js';
import {createSaddle} from './saddle.js';
import {addSuspension} from './suspension.js';

// Additional families share the same wheel and drivetrain attachment points.
// Sections are local to the tube centreline. The fourth and fifth columns
// specify independent in-plane and lateral radii for hydroformed profiles.
export function chassis(spec,d,paint,letter,loft,lettering,original){
 const {id,wb,head,seatAngle,mtb,flat,city,tt,gravel,cx,ebike,shock,fork,step}=spec;
 const {bx,by,sx,sy,hx,hy,fx,fy}=d;
 const shell=new T.Group();
 shell.name=spec.name;shell.scale.setScalar(.001);
 const finish=(color,roughness=.35,metalness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const dark=finish(0x1d2024),steel=finish(0x8a9198,.25,.8),rubber=finish(0x111315,.68,.02);
 const gold=finish(0xbb8744,.27,.72);
 function tube(name,path,mat=paint,shape=.81){
  return loft(shell,name,path.map(([x,y,z,r,w=r],i)=>{
   const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   const profile=t=>Math.sign(t)*Math.abs(t)**shape;
   return Array.from({length:24},(_,j)=>{
    const p=Math.PI*j/12,u=r*profile(Math.cos(p));
    return [x-u*Math.sin(angle),y+u*Math.cos(angle),z+w*profile(Math.sin(p))];
   });
  }),mat);
 }
 // Batch all tiny fasteners, rails and cable runs by material. Their local
 // coordinates are in mm and do not change with the viewer's parts options.
 const details=new Map();
 function part(g,m){
   if(!details.has(m))details.set(m,[]);
   if(m===paint){
     const c=new Float32Array(g.attributes.position.count*3);c.fill(.92);
     g.setAttribute('color',new T.BufferAttribute(c,3));
   }
   details.get(m).push(g);
 }
 function bolt(x,y,z,r,width,m=dark,n=24,axis=[0,0,1]){
   const g=new T.CylinderGeometry(r,r,width,n);
   const dir=new T.Vector3(...axis).normalize();
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir));
   part(g.translate(x,y,z),m);
 }
 function fastener(x,y,z,dir,size=1){
   const disc=(d,r,h,m,n=24)=>bolt(x+dir[0]*d*size,y+dir[1]*d*size,z+dir[2]*d*size,r*size,h*size,m,n,dir);
   disc(0,5.2,3.6,dark);disc(1.9,4,1.2,steel);disc(2.55,1.8,.25,rubber,6);
 }
 function rail(path,r,m=dark){
   const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
   part(new T.TubeGeometry(curve,Math.max(8,path.length*4),r,10,false),m);
 }
 function batches(){
   for(const [m,geometries] of details){
     const geo=mergeGeometries(geometries);
     const mesh=new T.Mesh(geo,m);mesh.name='Frame fittings';shell.add(mesh);
     geometries.forEach(g=>g.dispose());
   }
 }
 const ang=seatAngle*Math.PI/180;
 const post=y=>sx+(sy-y)/Math.tan(ang);
 const front=y=>hx+(hy-y)/Math.tan(head*Math.PI/180);
 const tubeSeat=tt?38:mtb?21:gravel?19:18;
 const dt=tt?46:ebike?44:mtb?33:gravel?28:city?25:26;
 const join=hy-Math.min(91,spec.headLength*.72);
 const dx=front(join)-bx,dy=join-by;
 const base=(t,offset=0)=>[bx+dx*t,by+dy*t+offset,0];
 const bend=mtb?44:tt?0:ebike?22:10;
 const down=tube('Down tube',[
   [bx-7,by-3,0,32,36],[...base(.07,-bend*.39),dt+4,34],[...base(.17,-bend*.86),dt+2,29],
   [...base(.25,-bend),dt,ebike?34:24],[...base(.53,-bend*.64),dt-2,ebike?34:22],
   [...base(.8,-bend*.24),dt,ebike?32:22],[...base(.93,-3),dt+5,25],[...base(1),dt+1,25]
 ],paint,ebike?.55:tt?.48:.77);
 const turn=Math.atan2(dy+bend*1.35,dx);
 // Leave room for both radiused edges on narrow round gravel/city tubes.
 // The 7.1:1 mark occupies 87.5% of the padded texture in the long axis.
 const span=2*(dt-2)*.9;
 const len=Math.min(Math.hypot(dx,dy)*.68,span*(348.2/49)/.875);
 const centre=base(.54,-bend*.62);
 lettering(down,letter,centre[0],centre[1],len*Math.cos(turn),len*Math.sin(turn),-dt*1.78*Math.sin(turn),dt*1.78*Math.cos(turn));
 // Standard 64 mm centre spacing. Follow the bend of the down tube
 // so both socket heads sit flush even on the sculpted mountain models.
 if(!tt&&!step&&id!=='sender-cfr'){
   for(const t of [.404,.404+64/Math.hypot(dx,dy)]){
     const dir=[-Math.sin(turn),Math.cos(turn),0];
     const taper=Math.abs(t-.53)/.28;
     const [x,y]=base(t,-bend*(.64+(.53-t)*1.35));
     fastener(x+dir[0]*(dt-2+taper*2),y+dir[1]*(dt-2+taper*2),0,dir);
   }
 }
 const hR=tt?36:mtb?30:26;
 tube('Tapered head tube',[[fx,fy,0,hR+1,27],[front(fy+12),fy+12,0,hR+1,27],[front(hy-18),hy-18,0,hR,24],[hx,hy,0,hR,24]]);
 tube('Crown race',[[front(fy-4),fy-4,0,hR-1,25],[fx,fy+1,0,hR,25]],dark);
 const seatRows=[];
 for(let i=0;i<=18;i++){
   const t=i/18,y=by+(sy-by)*t;
   const r=tubeSeat+Math.max(0,1-4*t)*13;
   const arc=Math.sqrt(Math.max(0,(tt?345:mtb?375:gravel?355:342)**2-(y-338)**2));
   const x=post(y),sweep=shock?Math.sin(Math.PI*t)*25:0;
   const back=Math.max(x-r+sweep,arc);
   const edge=Math.max(back+23,x+r+sweep);
   seatRows.push([(back+edge)/2,y,0,(edge-back)/2,18+16*Math.pow(1-t,5)]);
 }
 tube('Seat tube / rear tyre cutout',seatRows,paint,tt?.52:.78);
 tube('Seat collar',[[post(sy-8),sy-8,0,tubeSeat-.5,18],[post(sy-6),sy-6,0,tubeSeat+1,19],
   [sx,sy,0,tubeSeat+1,19],[post(sy+2),sy+2,0,tubeSeat-.5,18]],dark);
 if(!tt){
   const clamp=sx-tubeSeat+2;
   bolt(clamp,sy-3,0,5.8,21,dark);
   fastener(clamp,sy-3,10,[0,0,1],.86);
 }
 if(!mtb&&!cx&&!step){
   const dir=[Math.sin(ang),Math.cos(ang),0];
   for(const y of [by+221,by+221+64*Math.sin(ang)]){
     fastener(post(y)+tubeSeat/Math.sin(ang),y,0,dir);
   }
 }
 const ty=sy-(mtb?48:cx?2:20),tx=post(ty);
 const high=hy-(tt?17:mtb?30:24);
 const tr=tt?20:mtb?22:city?18:14;
 const topLine=(t,extra=0)=>[T.MathUtils.lerp(tx,hx,t),T.MathUtils.lerp(ty,high,t)+extra,0];
 if(step){
   // The step-through has a second, slim tube which curves out of the
   // seat tower and meets the headset above the main diagonal.
   const y=by+173;
   tube('Low step rail',[[post(y),y,0,15,16],[bx+35,y+2,0,13,13],[bx+63,y+6,0,13,13],
     [bx+89,y+17,0,13,13],[bx+119,y+39,0,13,13],[hx-35,hy-56,0,14,14],[hx,hy-23,0,17,19]]);
   for(const t of [.32,.49]){
     const x=bx+119+(hx-35-bx-119)*t;
     const yy=T.MathUtils.lerp(y+39,hy-56,t);
     fastener(x-9,yy+10,0,[-.69,.723,0],.85);
   }
 }else{
   const arch=cx?50:mtb?-19:0;
   tube('Top tube',[[tx-6,ty,0,tr+4,18],[...topLine(.11,arch*.74),tr+1,17],
     [...topLine(.19,arch),tr,16],[...topLine(.36,arch*.8),tr-1,16],
     [...topLine(.82,arch*.16),tr,18],[...topLine(.94),tr+4,21],[hx+5,high,0,tr+5,23]],paint,tt?.55:.8);
   if(id==='speedmax-cf'){
     // The long-course CF has a raised bento box behind the risers.
     const at=(t,r=0)=>topLine(t,tr+r);
     tube('Aero nutrition box',[[...at(.40,3),6,12],[...at(.445,16),20,20],
       [...at(.50,26),30,23],[...at(.85,27),31,23],[...at(.89,25),29,22]],dark,.4);
     tube('Bento closure',[[...at(.50,56),2,21],[...at(.85,58),2,22],[...at(.885,55),2,21]],rubber,.35);
     tube('Nutrition opening',[[...at(.60,60),3,11],[...at(.74,60),3,12]],dark,.45);
     const [x,y]=at(.63,64);
     bolt(x,y,0,7,6,rubber,24,[0,1,0]);
   }else if(gravel&&!cx||tt||mtb&&!shock){
     const v=Math.atan2(high-ty,hx-tx);
     const dir=[-Math.sin(v),Math.cos(v),0];
     for(const t of [.615,.615+64/Math.hypot(hx-tx,high-ty)]){
       const [x,y]=topLine(t,arch*(.16+(.82-t)*1.4));
       fastener(x+tr*dir[0],y+tr*dir[1],0,dir,.82);
     }
   }
 }
 const jointY=shock?sy-83:mtb?ty+5:cx?ty-6:tt?sy-167:sy-(city?78:gravel?108:90);
 const jointX=post(jointY)+(shock?28:0);
 bolt(bx,by,0,31,82,paint);
 bolt(bx,by,0,22,85);
 for(const side of [-1,1]){
   bolt(bx,by,side*41.3,26,1.2,dark);
   bolt(bx,by,side*42.3,25,.8,rubber);
   bolt(bx,by,side*43.1,19,.9,steel);
   bolt(bx,by,side*44,16,1,rubber);
 }
 if(ebike){
   tube('Drive unit',[[bx-37,by-4,0,29,38],[bx-2,by-4,0,49,41],[bx+53,by+14,0,46,38],[bx+87,by+47,0,30,35]],dark,.6);
   bolt(bx,by,-42,31,4,rubber);bolt(bx,by,-44,8,4,steel);
   const [px,py]=base(.36,-bend*.86);
   bolt(px,py,-34,8,3,rubber);
 }
 for(const side of [-1,1]){
   const off=z=>z*side;
   tube('Chainstay',[[0,338,off(75),14,8],[55,332,off(73),13,9],
     [bx*.54,by+16,off(mtb?65:54),mtb?20:15,12],[bx*.83,by-2,off(38),19,14],[bx,by,off(26),24,15]]);
   // Through-axle cap, washer, hex insert and the small replaceable hanger.
   bolt(0,338,off(75),15.6,16,paint);bolt(0,338,off(83.3),11.9,1.6,dark);
   bolt(0,338,off(84.5),9.8,1.4,steel);bolt(0,338,off(85.6),8.9,1.3,dark);
   bolt(0,338,off(86.4),4,1,rubber,6);
   if(side>0){
     tube('Derailleur hanger',[[0,338,76,11,4],[-8,318,77,8,5],[-19,306,77,8,5]],dark);
     fastener(-17,308,82,[0,0,1],1.25);
   }
   if(mtb&&side===1){
     tube('Chainstay guard',[[40,341,74,6,8],[bx*.34,by+39,69,9,11],
       [bx*.54,by+35,65,8,12],[bx*.74,by+21,47,6,10]],rubber,.59);
   }
   const attachX=jointX-(shock?72:0), r=tt?17:mtb?14:10;
   tube('Seatstay',[[0,338,off(75),13,8],[attachX*.27,338+(jointY-338)*.29,off(73),r,8],
     [attachX*.75,338+(jointY-338)*.77,off(mtb?59:43),r,9],
     [attachX*.92,338+(jointY-338)*.94,off(shock?40:24),r+3,10],
     [attachX,jointY,off(shock?35:9),r+4,11]]);
   if(shock){
     tube('Rocker link',[[attachX-5,jointY,off(34),17,7],[jointX,jointY+5,off(32),22,8],[jointX+59,jointY+25,off(19),14,6]],dark);
     for(const [x,y] of [[attachX,jointY],[jointX,jointY+4],[jointX+59,jointY+25],[bx-44,by+5],[52,333]]){
       bolt(x,y,off(35),12,15);bolt(x,y,off(44),7,4,steel);bolt(x,y,off(46),4,1,rubber,6);
     }
   }
 }
 if(shock){
   const x=jointX+59,y=jointY+25;
   const end=spec.fork>=170?[bx+69,by+61]:[hx-162,high-96];
   const at=(t,r)=>[T.MathUtils.lerp(x,end[0],t),T.MathUtils.lerp(y,end[1],t),0,r];
   tube('Shock shaft',[at(0,12),at(1,12)],gold,1);
   tube('Damper body',[at(.37,19),at(.45,22),at(.84,22),at(.98,15)],dark,1);
   for(const t of [.39,.5,.75,.82])tube('Damper band',[at(t,22.6),at(t+.02,22.6)],steel,1);
   if(spec.fork>=170){
     const spring=[];
     for(let i=0;i<=220;i++){
       const [u,v]=at(.09+.77*i/220,0),theta=i*Math.PI/10;
       spring.push(new T.Vector3(u+26*Math.cos(theta),v,26*Math.sin(theta)));
     }
     shell.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(spring),220,4,8,false),finish(0xc3401c)));
   }
   const [ex,ey]=end;
   const anchor=spec.fork>=170?[bx+81,by+38]:topLine(.72);
   tube('Shock mount',[[ex,ey,0,15,18],[anchor[0],anchor[1],0,33,24]]);
   bolt(ex,ey,0,10,48);bolt(ex,ey,0,5,49,steel);
 }
 if(fork){
   addSuspension(shell,spec,d,paint);
 }else{
   tube('Fork crown',[[fx+7,fy-23,0,hR+2,35],[fx,fy-3,0,hR,25]]);
   for(const side of [-1,1]){
     const at=(t,r,w)=>[T.MathUtils.lerp(wb,fx,t)-Math.sin(Math.PI*t)*9,T.MathUtils.lerp(338,fy-10,t),side*(58-31*t**3),r,w];
     const chord=tt?29:gravel?22:19;
     const forkBlade=tube('Fork blade',[at(-.03,10,7),at(0,16,9),at(.26,chord-2,10),at(.71,chord,11),at(.91,chord+3,13),at(1,chord+1,18)],paint,tt?.55:.74);
     if(id.includes('grizl'))for(const t of [.25,.43,.61]){
       const [x,y,z]=at(t);bolt(x,y,z+side*11,5.5,3,dark);bolt(x,y,z+side*13,3,2,steel,6);
     }
     if(tt){
       const [x,y]=at(.4);
       lettering(forkBlade,letter,x,y,(wb-fx)*.44,(345-fy)*.44,26,8);
     }
     bolt(wb,338,side*66,10,3,dark);bolt(wb,338,side*68,8.2,1.5,steel);
     bolt(wb,338,side*69,7.5,1,dark);bolt(wb,338,side*70,3.4,1,rubber,6);
   }
 }
 if(step||ebike){
   const radius=step?341:352;
   const top=338+radius;
   // Wraparound aluminium mudguards with turned lips and steel stays.
   for(const center of [0,wb]){
     const start=center?73:42,end=center?209:step?156:173;
     const curve=Array.from({length:57},(_,i)=>{
       const theta=T.MathUtils.degToRad(start+(end-start)*i/56);
       return [center+radius*Math.cos(theta),338+radius*Math.sin(theta),0,4,step?26:34];
     });
     tube('Mudguard',curve,dark,.54);
     for(const side of [-1,1]){
       rail(curve.map(([x,y])=>[x,y,side*(step?24:32)]),2.8,rubber);
       const [x,y]=curve[center?47:52],z=side*(step?23:30);
       rail([[center+(center?-18:10),358,side*(center?61:76)],[(center+x)/2,(340+y)/2,side*49],[x,y,z]],2.1);
       fastener(x,y,z,[0,0,side],.84);
     }
   }
   for(const side of [-1,1]){
     const z=side*54;
     rail([[-189,top+22,z],[96,top+22,z],[124,top+16,z],[204,top-38,z]],6.1);
     rail([[-146,top+20,z],[-135,top-52,z],[16,365,side*77],[54,394,side*73],[56,top-21,z],[60,top+22,z]],5);
     bolt(15,368,side*77,8,10,dark);fastener(15,368,side*83,[0,0,side]);
   }
   for(const x of [-176,-69,53,111])bolt(x,top+22,0,5.3,108,dark);
   bolt(-177,top+5,0,9,66,dark);bolt(-184,top+5,0,6,55,finish(0x9b1724));
   rail([[hx+30,hy+34,35],[hx+111,hy+22,56],[hx+112,hy-71,57],[fx+15,fy+9,20]],2.3,rubber);
 }
 batches();
 let bar;
 if(tt){
   bar=new T.Group();
   bar.name='Basebar / aero extensions';
   bar.position.set((hx-850)/1000,(hy-750)/1000,0);
   // Frame swaps hide the stock cockpit; do not inherit that group state.
   for(const source of [original[4],original[5]]){
     const module=source.clone();module.visible=true;bar.add(module);
   }
   if(id==='speedmax-cf'){
     const riser=bar.children[0].children.find(m=>m.name==='Mono_riser');
     if(riser){
       riser.scale.z=.48;riser.position.z=.05;
       const left=riser.clone();left.position.z=-.05;bar.children[0].add(left);
     }
   }
 }else{
   bar=flat?createFlatBar(mtb?'grandcanyon':'roadlite',hx,hy,head)
     :createCockpit(cx?'cross':'gravel',hx,hy);
 }
 const saddle=createSaddle(tt?'aeroad':mtb||city?'utility':'gravel',sx,sy,seatAngle);
 if(mtb){
   // Lower the saddle towards the actual collar without moving the collar.
   const ratio=spec.fork>=170?.58:.89;
   saddle.scale.y*=ratio;saddle.position.y=sy*(1-ratio)*.001;
 }
 return {shell,bar,saddle};
}
