import {createShowcase,directView} from './showcase.js';
import {createLab} from './lab.js';
import {createTunnel} from './compositor.js';
import {createFloor} from './floor.js';
import {createFrames} from './frames.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import {setup} from './controls.js';
import {lookup} from './options.js';
import {createBrakes} from './brakes.js';
import {specialPaint} from './special.js';
import {lightLogo} from './custom.js';
import {createTyres,tyreRadius} from './tyres.js';
import {createDrivetrain} from './drivetrain.js';
import {createWheels,createGearing} from './hardware.js';

const $=s=>document.querySelector(s), stage=$('#stage'), loader=$('#load'),frame=$('#frame');
const tabs=Array.from(document.querySelectorAll('nav button'));
const active=(el,state)=>el.setAttribute('aria-pressed',state?'true':'false');
const pi=Math.PI;
const connect=setup();
if(directView){
 document.body.classList.add('showcase');
 loader.textContent='加载整车…';
}else if(new URLSearchParams(location.search).get('wind')==='1'){
 document.body.classList.add('tunnel');
 loader.textContent='加载 3D 风洞…';
}
async function main(){
 const canvas=document.createElement('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 stage.appendChild(canvas);
 // Native multisampling stays enabled while interacting. At rest we also
 // oversample thin spokes, letter edges and clearcoat highlights. Bound the
 // buffer by both device limits and a pixel budget for high-DPI phones.
 canvas.style.width=canvas.style.height='100%';
 const gl=renderer.getContext(),maxEdge=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
 let fast=false,settle,lab,view,state,frontRadius,rearRadius;
 function sample(){
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!w||!h)return;
   const q=lab.quality,wind=lab.active&&!view.active;
   const still=Math.min([2,3.5,4][q],Math.max([1.35,2,2.65][q],devicePixelRatio*[1,1.4,1.65][q]));
   const target=fast?Math.min(wind?1.25:1.6,devicePixelRatio):still;
   const budget=1e6*(wind?(fast?.85:[1.05,1.65,2.45][q]):(fast?2.2:[2.8,5.6,7.4][q]));
   const pixels=view.active&&view.ray?Math.min(budget,2.8e6):budget;
   const ratio=Math.min(target,Math.sqrt(pixels/(w*h)),maxEdge/Math.max(w,h));
   if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
     renderer.setDrawingBufferSize(w,h,ratio);
 }
 function interactive(){
   fast=true;
   clearTimeout(settle);
   settle=setTimeout(()=>{fast=false;queue()},155);
 }
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(16,stage.clientWidth/stage.clientHeight,.008,60);
 camera.position.set(.53,.55,6);
 const controls=new OrbitControls(camera,canvas);
 controls.target.set(.52,.55,0);controls.minDistance=.33;controls.maxDistance=18;
 controls.zoomSpeed=1.06;controls.rotateSpeed=.65;controls.enableDamping=false;
 controls.screenSpacePanning=true;controls.update();
 const pmrem=new T.PMREMGenerator(renderer);
 const room=new RoomEnvironment();
 scene.environment=pmrem.fromScene(room,.035).texture;
 scene.environmentIntensity=.65;room.dispose();pmrem.dispose();
 function light(color,k,x,y,z){
  const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l);return l;
 }
 const key=light(0xfff8f3,1.58,-3,5,3),fill=light(0xe2eeff,1.1,4,1.5,1);
 const rim=light(0xf7faff,1.6,.2,4,-3);
 key.target.position.set(.51,.43,0);
 scene.add(key.target);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 key.castShadow=true;
 const shadow=key.shadow;
 Object.assign(shadow.camera,{left:-1.48,right:1.48,bottom:-1.32,top:1.32,near:.2,far:13});
 shadow.camera.updateProjectionMatrix();
 shadow.normalBias=.0016;
 shadow.bias=-.00018;
 shadow.intensity=.78;
 let shadowDirty=true;
 function lighting(tunnel){
   scene.environmentIntensity=tunnel?.78:.65;
   key.color.setHex(tunnel?0xf3f9ff:0xfff8f3);
   key.intensity=tunnel?1.85:1.58;
   fill.color.setHex(tunnel?0x81caff:0xe2eeff);
   fill.intensity=tunnel?1.65:1.1;
   rim.color.setHex(tunnel?0x55eaff:0xf7faff);
   rim.position.set(.2,tunnel?1.45:4,-3);
   rim.intensity=tunnel?4.8:1.6;
   receiver.material.opacity=tunnel ? .43 : .185;
   shadowDirty=true;
 }
 const bytes=Uint8Array.from(atob(window.dataGLB),c=>c.charCodeAt(0));delete window.dataGLB;
 const binary=gunzipSync(bytes);
 const file=await new GLTFLoader().parseAsync(binary.buffer,'');
 const model=file.scene;scene.add(model);
 const shadows=new T.Group();scene.add(shadows);
 const floor=createFloor(renderer,scene,model);
 scene.add(floor.object);
 const receiver=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShadowMaterial({opacity:.185,depthWrite:false}));
 receiver.receiveShadow=true;
 receiver.rotation.x=-pi/2;
 receiver.position.set(.5,-.002,0);
 shadows.add(receiver);
 const grad=document.createElement('canvas');grad.width=grad.height=256;
 const ctx=grad.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,125);
 for(const [step,a] of [[0,.96],[.25,.74],[.5,.45],[.7,.18],[1,0]])g.addColorStop(step,'rgba(24,26,30,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
 const map=new T.CanvasTexture(grad);
 function ellipse(x,y,z,w,d,opacity){
  const obj=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,opacity,transparent:true,depthWrite:false,toneMapped:false}));
  obj.position.set(x,y,z);obj.rotation.x=-pi/2;shadows.add(obj);
 }
 ellipse(.48,-.003,-.025,2.18,.65,.118);
 for(let x of [0,1.013]){ellipse(x,-.001,0,.72,.23,.22);ellipse(x,0,0,.29,.12,.5)}
 const paints=new Set(),logos=new Set();
 model.traverse(o=>{
  if(!o.isMesh)return;
  let m=o.material;
  if(m.name.startsWith('01 '))paints.add(m);
  if(m.name.startsWith('02 '))logos.add(m);
  if(m.name.startsWith('19 ')||m.name.startsWith('20 '))m.roughness=.45;
 });
 const originalViews=[
  [.535,.55,0,23,8,1.74,1.23],[.5065,.55,0,0,1.8,1.81,1.19],[.49,.55,0,-159,10,1.78,1.25],
  [.934,.91,0,34,24,.72,.5],[.282,.285,.045,10,8,.778,.42],
  [.557,.52,0,24,11,1.25,.72],[.995,.35,-.04,193,6,.274,.21],
  [1.058,.641,0,9,6,.37,.155],[0,.64,0,7,7,.39,.164]];
 let presets=originalViews;
 function fitViews(bike){
   if((bike.base||bike.id)==='speedmax'){presets=originalViews;return}
   const wb=bike.wb/1000,reach=(Math.sqrt(bike.stay**2-bike.drop**2)+bike.reach)/1000;
   const ht=(338-bike.drop+bike.stack)/1000;
   const width=wb+(bike.mtb?.86:.802),y=bike.tt?.554:bike.mtb?.53:.51;
   const cockpit=bike.tt?[reach+.132,ht+.155,0,34,24,.78,.55]:
     bike.flat?[reach+.055,ht+.035,0,50,28,.81,.49]:[reach+.105,ht,0,32,22,.671,.46];
   presets=[
     [wb/2+.03,y,0,23,8,width-.06,y*2+.14],[wb/2,y,0,0,1.4,width,y*2+.1],[wb/2-.02,y,0,-159,10,width,y*2+.14],
     cockpit,originalViews[4],[wb/2+.035,.55,0,22,9,wb+.22,.756],[wb-.018,.35,-.04,193,6,.274,.21],
     [wb+.045,.641,0,9,6,.37,.155],originalViews[8]
   ];
 }
 let focus=0,bare=false,motion=null,pending=false;
 function windCamera(view){
  const bike=lookup('frame',state.frame);
  const half=bike.wb/2000,size=half*2+.96;
  const [az,el,w,h]=[
    [0,4,size,1.34],[33,14,size,1.42],
    [90-lab.yaw,3,1.06+size*Math.abs(Math.sin(lab.yaw*pi/180)),1.43],
    [0,88,size,1.16]
  ][view];
  return [half,.55,0,az,el,w,h];
 }
 function point(i){
  if(view.active&&i<3)return view.fit(i);
  const [x,y,z,az,el,w,h]=i>=10?windCamera(i-10):presets[i];
  const H=stage.clientHeight,W=stage.clientWidth;
  if(i<3&&!bare){
    // Fit the configured silhouette between the actual overlay controls.
    const tools=$('.upper');
    const above=Math.min(.27,(tools.offsetTop+tools.offsetHeight+4)/H);
    const below=Math.min(.39,(H-$('#palette').offsetTop+3)/H);
    return view.fit(i,{left:.033,right:.033,top:above,bottom:below});
  }
  const near=[3,4,6,7,8,9].includes(i);
  if(view.active&&near)view.fit(1);
  const top=near?14:Math.min(92,H*.18);
  const bottom=i>=10?Math.min(84,H*.2):Math.min(116,H*.24);
  const span=Math.max(w*H/(W*.97),h*H/(H-top-bottom));
  const distance=span/(2*Math.tan(camera.fov*pi/360));
  const a=az*pi/180,b=el*pi/180;
  const up=new T.Vector3(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b));
  const t=new T.Vector3(x,y,z).addScaledVector(up,(top-bottom)*span/(2*H));
  return {t,d:distance,a,b};
 }
 function draw(){
  pending=false;
  if(motion){
   interactive();
   const {start,from,to}=motion;
   let p=Math.min((performance.now()-start)/475,1);p=p*p*(3-2*p);
   const t=from.t.clone().lerp(to.t,p),d=T.MathUtils.lerp(from.d,to.d,p);
   const a=from.a+Math.atan2(Math.sin(to.a-from.a),Math.cos(to.a-from.a))*p,b=T.MathUtils.lerp(from.b,to.b,p);
   controls.target.copy(t);
   camera.position.setFromSphericalCoords(d,pi/2-b,a).add(t);
   if(p>=1)motion=null;
   controls.update();
   if(motion)queue();
  }
  // Preserve depth precision for thin graphics when zooming out.
  camera.near=controls.getDistance()*.045;
  camera.updateProjectionMatrix();
  sample();
  if(shadowDirty){
   const edge=Math.min([1024,2048,3072][lab.quality],renderer.capabilities.maxTextureSize);
   if(edge!==shadow.mapSize.x){
     shadow.dispose();shadow.map=null;
     shadow.mapSize.set(edge,edge);
   }
   model.traverseVisible(mesh=>{
     if(mesh.isMesh&&!mesh.material.transparent){
       mesh.castShadow=true;mesh.receiveShadow=true;
     }
   });
   renderer.shadowMap.needsUpdate=true;
   shadowDirty=false;
  }
  const wind=lab.active&&!view.active;
  const moving=fast||view.spin;
  floor.prepare(camera,{quality:lab.quality,tunnel:wind,fast:moving||view.ray,bare});
  if(wind)tunnel.capture(scene,camera,moving);
  else renderer.render(scene,camera);
  if(view.active)view.paint(moving,{quality:lab.quality,paint:state.paint,ink:[...logos][0].color});
 }
 function queue(){
   if(!pending){
     view?.cancel();
     pending=true;
     requestAnimationFrame(draw);
   }
 }
 function jump(i,animate=true){
  focus=i;lab.view(i-10);
  if(view.active)view.selected(i);
  const tab=i===9||i===5?-1:i===8?6:i>5?i-1:i;
  tabs.forEach((el,j)=>active(el,j===tab));
  $('#studio').classList.toggle('closeup',[3,4,6,7,8,9].includes(i));
  const v=camera.position.clone().sub(controls.target);
  camera.aspect=stage.clientWidth/stage.clientHeight;
  camera.near=.008;
  const to=point(i);
  controls.maxDistance=Math.max(15,to.d*2);
  if(!animate||matchMedia('(prefers-reduced-motion:reduce)').matches){
   motion=null;
   controls.target.copy(to.t);camera.position.setFromSphericalCoords(to.d,pi/2-to.b,to.a).add(to.t);
   controls.update();queue();
  }else{
   motion={start:performance.now(),from:{t:controls.target.clone(),a:Math.atan2(v.x,v.z),b:Math.asin(v.y/v.length()),d:v.length()},to};
   queue();
  }
 }
 canvas.addEventListener('pointermove',e=>{if(e.buttons)interactive()});
 for(const event of ['pointermove','input']){
   $('#options').addEventListener(event,e=>{
     if((e.buttons||event==='input')&&e.target.closest('.tones,input[type=range]'))interactive();
   });
 }
 controls.addEventListener('change',queue);
 controls.addEventListener('start',()=>{if(view.active)view.manual();interactive();motion=null;lab.view(-1);tabs.forEach(b=>active(b,false))});
 function isolate(on){
  if(on!==bare)shadowDirty=true;
  bare=on;active(frame,bare);frames.display(bare);
  frame.title=bare?'显示整车':'仅看车架';frame.setAttribute('aria-label',frame.title);shadows.visible=!bare;
 }
 function show(i){isolate(false);jump(i)}
 frame.onclick=()=>{isolate(!bare);jump(bare?5:0)};
 $('#reset').onclick=()=>show(lab.active?10:0);
 tabs.forEach((b,i)=>b.onclick=()=>show([0,1,2,3,4,6,focus===7?8:7][i]));
 const drivetrain=createDrivetrain(model), gearing=createGearing(model), brakes=createBrakes(model);
 const wheels=createWheels(model), tyres=createTyres(model);
 const frames=createFrames(model,paints,logos);
 function apply(s,prev){
  state=s;
  const changed=Object.keys(s).some(k=>k!=='paint'&&s[k]!==prev[k]);
  if(changed)shadowDirty=true;
  if(s.frame!==prev.frame){
   const bike=lookup('frame',s.frame);
   frames.change(bike,bare);
   fitViews(bike);
   for(const obj of shadows.children.slice(-2))obj.position.x=bike.wb/1000;
   shadows.children[1].position.x=bike.wb/2000-.025;
  }
  if(s.drive!==prev.drive){drivetrain(s.drive);gearing(lookup('drive',s.drive))}
  if(s.brake!==prev.brake)brakes(s.brake);
  if(s.wheel!==prev.wheel)wheels(lookup('wheel',s.wheel));
  if(s.front!==prev.front||s.rear!==prev.rear)tyres(s.front,s.rear);
  if(s.frame!==prev.frame||s.front!==prev.front||s.rear!==prev.rear){
   const bike=lookup('frame',s.frame);
   // Ground both contact patches, even for mixed wheel sizes or tyre widths.
   const scale=size=>size===27.5?584/622:1;
   const f=scale(bike.wheel),r=scale(bike.rearWheel||bike.wheel);
   model.children[7].scale.set(f,f,1);model.children[8].scale.set(r,r,1);
   const front=f*tyreRadius(s.front),rear=r*tyreRadius(s.rear);
   frontRadius=front*.001;rearRadius=rear*.001;
   const tilt=Math.asin((front-rear)/bike.wb);
   model.rotation.z=tilt;
   model.position.set(.338*Math.sin(tilt),rear*.001-.338*Math.cos(tilt),0);
   presets[7]=[bike.wb/1000+.052,(2*front-30)/1000,0,9,6,.37,.174];
   presets[8]=[0,(2*rear-30)/1000,0,7,7,.39,.18];
   // Interpolate to the middle of the down tube and account for the
   // pitch of a mixed wheelset, retaining the current frame-only mode.
   const bx=Math.sqrt(bike.stay**2-bike.drop**2);
   const cx=bx+bike.reach*.54,cy=338-bike.drop+bike.stack*.46;
   const badge=new T.Vector3(cx/1000,cy/1000,.022).applyEuler(model.rotation).add(model.position);
   presets[9]=[badge.x,badge.y,badge.z,7,4,.57,.435];
  }
  if(s.frame!==prev.frame||s.paint!==prev.paint){
   const {color,ink}=lookup('paint',s.paint);
   paints.forEach(m=>{
    if(m.vertexColors!==(s.paint==='pearl')){m.vertexColors=s.paint==='pearl';m.needsUpdate=true}
    m.color.setHex(color);
    specialPaint(m,ink?s.paint:null,model);
   });
   logos.forEach(m=>m.color.setHex(ink??(lightLogo(color)?0xe4e6e8:0x15131a)));
  }
  if(view&&view.active)view.invalidate();
  if(changed&&lab){
    lab.bike(lookup('frame',s.frame));
    view.setBike(lookup('frame',s.frame));
    if(view.active)jump(1,false);
    else if(lab.active){
      rebuildFlow();
      if(s.frame!==prev.frame)jump(focus,false);
    }
  }
  queue();
 }
 const tunnel=createTunnel(renderer);
 let travel=0,lastTick=0,windRAF=null,previousView=0,previousBare=false;
 function rebuildFlow(){
   const rims=lookup('wheel',state.wheel);
   tunnel.flow.rebuild({
     bike:lookup('frame',state.frame),frontRadius,rearRadius,
     frontDepth:rims.front,rearDepth:rims.rear,yaw:lab.yaw,quality:lab.quality
   });
 }
 function requestWind(){
   if(windRAF==null&&lab.active&&!view.active&&!document.hidden)windRAF=requestAnimationFrame(tick);
 }
 function tick(now){
   windRAF=null;
   const run=!lab.paused&&lab.speed>0&&lab.smoke>0;
   if(run&&lastTick&&now-lastTick<30){requestWind();return}
   if(run&&lastTick)travel+=Math.min(.1,(now-lastTick)/1000)*lab.speed/30;
   lastTick=run?now:0;
   tunnel.flow.update(travel);
   if(!pending)tunnel.draw(camera);
   if(run)requestWind();
 }
 function onWind(rebuild){
   if(rebuild){
     rebuildFlow();
     if(focus===12){interactive();jump(12,false)}
   }
   tunnel.flow.object.visible=lab.speed>0&&lab.smoke>0;
   tunnel.flow.setOpacity(lab.smoke/100);
   if(!tunnel.flow.object.visible||lab.paused)lastTick=0;
   requestWind();
 }
 function stopWind(){
   cancelAnimationFrame(windRAF);
   windRAF=null;
   lastTick=0;
 }
 function onPlayback(){
   if(lab.paused)stopWind();
   else requestWind();
 }
 function onSwitch(active){
   lighting(active);
   if(active){
     previousView=focus;previousBare=bare;
     isolate(false);
     jump(10,false);
     onWind(true);
   }else{
     stopWind();
     tunnel.release();
     isolate(previousBare);
     jump(previousView,false);
   }
 }
 function onQuality(){
   shadowDirty=true;
   if(lab.active&&!view.active)rebuildFlow();
   queue();
 }
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden){lastTick=0;requestWind()}
 });
 if(document.fullscreenEnabled)$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
 else $('#full').style.display='none';
 canvas.addEventListener('dblclick',()=>view.active?$('#fit').click():jump(focus));
 let backView=0,backBare=false;
 function switchView(on){
   clearTimeout(settle);fast=false;motion=null;
   document.body.classList.toggle('tunnel',lab.active&&!on);
   lighting(lab.active&&!on);
   if(on){
     if(lab.active){stopWind();tunnel.release()}
     backView=focus;backBare=bare;
     isolate(false);
     jump(1,false);
   }else{
     isolate(backBare);
     jump(backView,false);
     if(lab.active)onWind(true);
   }
 }
 function background(dark){
   lighting(false);
   if(dark){
     rim.intensity=3.8;rim.color.setHex(0xc5e2ff);
     fill.color.setHex(0xaed3ff);
   }
 }
 function save(hasRay){
   if(!hasRay)renderer.render(scene,camera);
   const anchor=document.createElement('a');
   anchor.download='Canyon-'+state.frame+(hasRay?'-RT':'')+'.png';
   // The real-time studio uses a transparent canvas over CSS. Include the
   // studio backdrop in exports, with no UI or sampling badges.
   const out=document.createElement('canvas');
   out.width=canvas.width;out.height=canvas.height;
   const g=out.getContext('2d');
   const ramp=g.createLinearGradient(0,0,0,out.height);
   ramp.addColorStop(0,view.dark?'#141a22':'#e2e6ec');
   ramp.addColorStop(.7,view.dark?'#42515f':'#fafbfc');
   ramp.addColorStop(1,view.dark?'#202932':'#e2e6ec');
   g.fillStyle=ramp;g.fillRect(0,0,out.width,out.height);
   g.drawImage(canvas,0,0);
   out.toBlob(blob=>{
     if(!blob)return;
     const url=URL.createObjectURL(blob);
     anchor.href=url;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   });
 }
 let width=stage.clientWidth,height=stage.clientHeight;
 new ResizeObserver(()=>{
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h||(width===w&&height===h))return;
  width=w;height=h;
  camera.aspect=w/h;camera.updateProjectionMatrix();jump(focus,false);
 }).observe(stage);
 const builder=connect({apply,focus:i=>{
   if(lab.active||view.active)return;
   if(i===5||i===9)jump(i);else show(i);
 }});
 lab=createLab({model,builder,onSwitch,onWind,onPlayback,onQuality,onView:i=>jump(10+i)});
 view=createShowcase({renderer,model,camera,controls,switchView,preset:jump,background,save,
   refresh(){motion=null;queue()}
 });
 const bike=lookup('frame',state.frame);
 lab.bike(bike);view.setBike(bike);
 lab.start();
 view.start();
 if(!lab.active&&!view.active)jump(0,false);
 requestAnimationFrame(()=>{loader.hidden=true;window.modelLoaded=true});
}
main().catch(err=>{
 console.error(err);
 document.body.classList.remove('tunnel','showcase');
 $('#studio').classList.add('static');
 const image=new Image();
 image.id='fallback';
 stage.replaceChildren(image);
 loader.innerText='3D 和风洞需要 WebGL 2。当前可查看示意图并编辑清单。';
 connect({
   apply(s,prev){
     if(s.frame===prev.frame)return;
     image.src='data:image/jpeg;base64,'+(window.photos[s.frame]||window.fallback);
     image.alt='Canyon '+lookup('frame',s.frame).name+' 展示搭配';
   },
   focus(){}
 });
});
