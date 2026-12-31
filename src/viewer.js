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
async function main(){
 const canvas=document.createElement('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 stage.appendChild(canvas);
 // Native multisampling stays enabled while interacting. At rest we also
 // oversample thin spokes, letter edges and clearcoat highlights. Bound the
 // buffer by both device limits and a pixel budget for high-DPI phones.
 canvas.style.width=canvas.style.height='100%';
 const gl=renderer.getContext(),maxEdge=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
 let fast=false,settle;
 function sample(){
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!w||!h)return;
   const target=fast?Math.min(1.6,devicePixelRatio):Math.max(2,Math.min(3.5,devicePixelRatio*1.4));
   const budget=fast?2200000:5600000;
   const ratio=Math.min(target,Math.sqrt(budget/(w*h)),maxEdge/Math.max(w,h));
   if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
     renderer.setDrawingBufferSize(w,h,ratio);
 }
 function interactive(){
   fast=true;
   clearTimeout(settle);
   settle=setTimeout(()=>{fast=false;queue()},155);
 }
 sample();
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
  const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l);
 }
 light(0xfff8f3,1.58,-3,5,3);light(0xe2eeff,1.1,4,1.5,1);
 light(0xf7faff,1.6,.2,4,-3);
 const bytes=Uint8Array.from(atob(window.dataGLB),c=>c.charCodeAt(0));delete window.dataGLB;
 const binary=gunzipSync(bytes);
 const file=await new GLTFLoader().parseAsync(binary.buffer,'');
 const model=file.scene;scene.add(model);
 const shadows=new T.Group();scene.add(shadows);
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
 function point(i){
  const [x,y,z,az,el,w,h]=presets[i];
  const H=stage.clientHeight,W=stage.clientWidth;
  const near=[3,4,6,7,8,9].includes(i);
  const top=near?14:Math.min(92,H*.18);
  const bottom=Math.min(116,H*.24);
  const view=Math.max(w*H/(W*.97),h*H/(H-top-bottom));
  const distance=view/(2*Math.tan(camera.fov*pi/360));
  const a=az*pi/180,b=el*pi/180;
  const up=new T.Vector3(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b));
  const t=new T.Vector3(x,y,z).addScaledVector(up,(top-bottom)*view/(2*H));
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
  renderer.render(scene,camera);
 }
 function queue(){if(!pending){pending=true;requestAnimationFrame(draw)}}
 function jump(i,animate=true){
  focus=i;
  const tab=i===9||i===5?-1:i===8?6:i>5?i-1:i;
  tabs.forEach((el,j)=>active(el,j===tab));
  $('#studio').classList.toggle('closeup',[3,4,6,7,8,9].includes(i));
  const v=camera.position.clone().sub(controls.target);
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
 controls.addEventListener('start',()=>{interactive();motion=null;tabs.forEach(b=>active(b,false))});
 function isolate(on){
  bare=on;active(frame,bare);frames.display(bare);
  frame.title=bare?'显示整车':'仅看车架';frame.setAttribute('aria-label',frame.title);shadows.visible=!bare;
 }
 function show(i){isolate(false);jump(i)}
 frame.onclick=()=>{isolate(!bare);jump(bare?5:0)};
 $('#reset').onclick=()=>show(0);
 tabs.forEach((b,i)=>b.onclick=()=>show([0,1,2,3,4,6,focus===7?8:7][i]));
 const drivetrain=createDrivetrain(model), gearing=createGearing(model), brakes=createBrakes(model);
 const wheels=createWheels(model), tyres=createTyres(model);
 const frames=createFrames(model,paints,logos);
 function apply(s,prev){
  if(s.frame!==prev.frame){
   const bike=lookup('frame',s.frame);
   frames.change(bike,bare);
   fitViews(bike);
   for(const obj of shadows.children.slice(-2))obj.position.x=bike.wb/1000;
   shadows.children[0].position.x=bike.wb/2000-.025;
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
  queue();
 }
 if(document.fullscreenEnabled)$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
 else $('#full').style.display='none';
 canvas.addEventListener('dblclick',()=>jump(focus));
 let width=stage.clientWidth,height=stage.clientHeight;
 new ResizeObserver(()=>{
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h||(width===w&&height===h))return;
  width=w;height=h;
  camera.aspect=w/h;camera.updateProjectionMatrix();jump(focus,false);
 }).observe(stage);
 connect({apply,focus:i=>i===5||i===9?jump(i):show(i)});
 jump(0,false);
 requestAnimationFrame(()=>{loader.hidden=true;window.modelLoaded=true});
}
main().catch(err=>{
 console.error(err);
 $('#studio').classList.add('static');
 const image=new Image();
 image.id='fallback';
 stage.replaceChildren(image);
 loader.innerText='当前为车型示意图，仍可编辑清单。3D 需 WebGL 2。';
 connect({
   apply(s,prev){
     if(s.frame===prev.frame)return;
     image.src='data:image/jpeg;base64,'+(window.photos[s.frame]||window.fallback);
     image.alt='Canyon '+lookup('frame',s.frame).name+' 展示搭配';
   },
   focus(){}
 });
});
