import * as T from 'three';
import {getBikeBounds,fitBike} from './showcaseFit.js';
import {createRayView} from './rayView.js';

const $=s=>document.querySelector(s);
const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
const params=new URLSearchParams(location.search);
export const directView=params.get('view')==='1'||params.get('rt')==='1';

export function createShowcase({model,camera,renderer,controls,switchView,preset,refresh,background,save}){
  const angles=[1,0,2,4,9],buttons=[...$('#anglesShow').children];
  const status=$('#traceStatus'),box=$('#qualityBox'),stage=$('#stage');
  const descriptions=Array.from(document.querySelectorAll('#levels button:not(#directTrace) small'));
  const defaults=descriptions.map(label=>label.textContent);
  function explain(enabled){
    descriptions.forEach((label,i)=>label.textContent=enabled?([8,16,32][i]+' 次光追采样 / 像素'):defaults[i]);
  }
  const portrait=matchMedia('(orientation: portrait)');
  let bounds,reference=1,frame,lastTime=0,angle=1,warning,fitted=false;
  const view={
    active:false,ray:false,spin:false,dark:false,
    get turned(){return portrait.matches&&document.body.classList.contains('turned')},
    setBike(bike){
      bounds=null;
      $('#bikeName').textContent=bike.name;
    },
    selected(i){
      if(angles.includes(i))angle=i;
      fitted=i>=0&&i<3;
      buttons.forEach((el,j)=>press(el,angles[j]===i));
    },
    fit(i,gutters){
      const w=stage.clientWidth,h=stage.clientHeight;
      const turned=view.turned,small=innerWidth<=600&&portrait.matches;
      const edge=innerHeight<=520?49:innerWidth<=720?64:72;
      const bottom=small?114:edge;
      const pad=turned?{left:bottom/w,right:Math.max(edge,91)/w,top:.025,bottom:.025}:
        {left:.022,right:.022,top:Math.min(.24,edge/h),bottom:Math.min(.25,bottom/h)};
      if(document.body.classList.contains('clean'))Object.assign(pad,{left:.016,right:.016,top:.022,bottom:.022});
      const [az,el]=({0:[27,9],1:[0,2],2:[-158,9]})[i]||[0,2];
      bounds??=getBikeBounds(model);
      const shot=fitBike(bounds,camera,T.MathUtils.degToRad(az),T.MathUtils.degToRad(el),gutters||pad);
      reference=shot.d;
      return shot;
    },
    invalidate(){rays.release();bounds=null},
    cancel(){if(view.active)rays.cancel()},
    paint(fast,options){
      $('#fit').textContent=Math.round(100*reference/controls.getDistance())+'%';
      if(!view.ray)return;
      if(fast||view.spin)message(view.spin?'旋转预览 · 停止后光追':'预览 · 静止后光追');
      else rays.start({...options,dark:view.dark});
    },
    start(){if(directView)change(true,params.get('rt')==='1')},
    manual(){spin(false);view.selected(-1)},
    saveRay(){return rays.present()}
  };
  function sync(){
    const url=new URL(location.href);
    for(const [key,on] of [['view',view.active],['rt',view.active&&view.ray]]){
      if(on)url.searchParams.set(key,'1');else url.searchParams.delete(key);
    }
    try{history.replaceState(null,'',url)}catch{}
  }
  function message(text,progress=null){
    status.hidden=!text;
    $('#traceStatus span').textContent=text;
    $('#traceStatus div').hidden=progress==null;
    $('#traceStatus i').style.width=100*progress+'%';
  }
  function report(n,total,portion,triangles){
    if(!total){message('光追准备中…',0);return}
    const done=n===total;
    status.title=triangles.toLocaleString()+' 个三角面 · 每像素 '+total+' 次采样';
    message((done?'光追完成':'光线追踪')+' · '+n+' / '+total+' 采样',done?null:(n+portion)/total);
  }
  const rays=createRayView(renderer,model,camera,report,e=>{
    console.warn('Ray tracing unavailable',e);
    trace(false);
    message('此设备暂时无法光追，已返回实时预览');
    warning=setTimeout(()=>message(''),6000);
  });
  function trace(on){
    clearTimeout(warning);
    view.ray=on;
    press($('#ray'),on);explain(on);
    if(!on){message('');rays.release()}
    else spin(false);
    sync();refresh();
  }
  function skin(dark){
    view.dark=dark;
    document.body.classList.toggle('lowKey',dark);
    press($('#skin'),dark);
    background(dark);
    refresh();
  }
  function hide(on){
    document.body.classList.toggle('clean',on);
    press($('#clean'),on);
    $('#clean').title=on?'显示工具栏':'隐藏工具栏';
    $('#clean').setAttribute('aria-label',$('#clean').title);
    if(view.active&&fitted)preset(angle,false);
  }
  function change(on,rt=false){
    if(view.active===on)return;
    spin(false);
    view.active=on;view.ray=rt;
    press($('#ray'),rt);explain(rt);
    $('#quality').setAttribute('aria-expanded','false');
    $('#levels').hidden=true;
    document.body.classList.toggle('showcase',on);
    if(on){
      $('#showSettings').appendChild(box);
      angle=1;
      if(!directView||document.activeElement!==document.body)$('#leaveShow').focus({preventScroll:true});
    }else{
      $('#share').before(box);
      document.body.classList.remove('turned');
      press($('#turnView'),false);
      hide(false);
      clearTimeout(warning);message('');
      rays.release();bounds=null;
      if(view.dark)skin(false);
      $('#show').focus({preventScroll:true});
    }
    sync();
    switchView(on);
  }
  function spin(on){
    if(view.spin===on)return;
    cancelAnimationFrame(frame);
    view.spin=on;
    controls.autoRotate=on;controls.autoRotateSpeed=1.8;
    press($('#spin'),on);
    $('#spin').title=on?'停止旋转':'自动旋转';
    $('#spin').setAttribute('aria-label',$('#spin').title);
    if(on){
      view.selected(-1);
      lastTime=performance.now();
      frame=requestAnimationFrame(rotate);
    }else refresh();
  }
  function rotate(time){
    if(!view.spin)return;
    const dt=Math.min(.08,(time-lastTime)/1000);
    if(dt>=.03){controls.update(dt);lastTime=time}
    frame=requestAnimationFrame(rotate);
  }
  function zoom(factor){
    spin(false);
    fitted=false;
    const delta=camera.position.clone().sub(controls.target);
    const distance=T.MathUtils.clamp(delta.length()*factor,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(delta.setLength(distance));
    controls.update();
    refresh();
  }
  function select(i){
    spin(false);
    preset(i);
  }
  buttons.forEach((el,i)=>el.onclick=()=>select(angles[i]));
  $('#fit').onclick=()=>select(angle===4||angle===9?1:angle);
  $('#zoomIn').onclick=()=>zoom(1/1.28);
  $('#zoomOut').onclick=()=>zoom(1.28);
  $('#show').onclick=()=>change(true);
  $('#leaveShow').onclick=()=>change(false);
  $('#directTrace').onclick=()=>change(true,true);
  $('#ray').onclick=()=>trace(!view.ray);
  $('#clean').onclick=()=>hide(!document.body.classList.contains('clean'));
  $('#skin').onclick=()=>skin(!view.dark);
  $('#spin').onclick=()=>spin(!view.spin);
  $('#saveShot').onclick=()=>save(view.saveRay());
  $('#turnView').onclick=()=>{
    press($('#turnView'),document.body.classList.toggle('turned'));
    select(1);
  };
  $('#showFull').hidden=!document.fullscreenEnabled;
  $('#showFull').onclick=()=>$('#full').click();
  addEventListener('keydown',e=>{
    if(!view.active||e.ctrlKey||e.metaKey||e.altKey||!$('#levels').hidden)return;
    if(e.key==='Escape'){
      if(document.body.classList.contains('clean'))hide(false);
      else if(!document.fullscreenElement)change(false);
    }
    if(e.key.toLowerCase()==='h')$('#clean').click();
    if(e.key==='+'||e.key==='=')zoom(1/1.28);
    if(e.key==='-')zoom(1.28);
    if(e.key==='0')$('#fit').click();
  },true);
  // OrbitControls expects unrotated local screen coordinates. Map both
  // fingers independently so touch pinch, panning and orbit stay aligned.
  const canvas=renderer.domElement,remapped=new WeakSet();
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
    canvas.addEventListener(type,e=>{
      if(!view.turned||remapped.has(e))return;
      const copy=new PointerEvent(type,{
        pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,
        bubbles:true,cancelable:true,buttons:e.buttons,button:e.button,
        clientX:stage.clientWidth-e.clientY,clientY:e.clientX,
        shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey
      });
      remapped.add(copy);
      e.stopImmediatePropagation();
      canvas.dispatchEvent(copy);
    },true);
  }
  return view;
}
