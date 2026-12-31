import {frames,groups} from './catalog.js';
import {measureArea,flowStats} from './aerometrics.js';

const $=s=>document.querySelector(s);
const press=(button,value)=>button.setAttribute('aria-pressed',String(value));
const tuning=['speed','yaw','cd','smoke'];
const storageKey='showroom-quality-v1';
const yawLabel=value=>(value>0?'+':'')+value+'°';

// Use the exact same projection mask as the area measurement. Downsample it
// on a dark background so the outline and the gaps between spokes survive.
function plot({mask,width,height}){
  const canvas=$('#silhouette'),ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!mask)return;
  const source=document.createElement('canvas');
  source.width=width;source.height=height;
  const raw=source.getContext('2d'),pixels=raw.createImageData(width,height);
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue;
    const j=4*i;
    pixels.data[j]=102;pixels.data[j+1]=233;pixels.data[j+2]=255;pixels.data[j+3]=255;
  }
  raw.putImageData(pixels,0,0);
  const ratio=Math.min((canvas.width-12)/width,(canvas.height-12)/height);
  ctx.save();
  ctx.translate(canvas.width/2,canvas.height/2);
  // Match the right and up axes of the camera looking into the airflow.
  ctx.scale(-ratio,-ratio);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,-width/2,-height/2);
  ctx.restore();
}

export function createLab({model,builder,onQuality,onSwitch,onWind,onPlayback,onView}){
  const params=new URLSearchParams(location.search);
  const levels=Array.from(document.querySelectorAll('#levels button:not(#directTrace)')),views=Array.from($('#windViews').children);
  let bike,area,baseline,timer;
  const lab={
    active:false,quality:1,
    paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
    view(i){views.forEach((el,j)=>press(el,i===j))},
    bike(spec){
      bike=spec;
      $('#airframe').value=bike.id;
      if(lab.active)measure();
    }
  };
  function sync(){
    const url=new URL(location.href);
    if(lab.active){
      url.searchParams.set('wind','1');
      for(const key of tuning)url.searchParams.set(key,lab[key]);
    }else{
      for(const key of ['wind',...tuning])url.searchParams.delete(key);
    }
    try{history.replaceState(null,'',url)}catch{}
  }
  function quality(index){
    lab.quality=index;
    $('#quality b').textContent=levels[index].querySelector('b').textContent;
    levels.forEach((btn,j)=>press(btn,index===j));
  }
  function menu(open){
    $('#levels').hidden=!open;
    $('#quality').setAttribute('aria-expanded',String(open));
  }
  try{
    const preferred=localStorage.getItem(storageKey);
    quality(['0','1','2'].includes(preferred)?Number(preferred):1);
  }
  catch{quality(1)}
  $('#quality').onclick=()=>menu($('#levels').hidden);
  levels.forEach((btn,index)=>btn.onclick=()=>{
    menu(false);
    $('#quality').focus();
    if(lab.quality===index)return;
    quality(index);
    try{localStorage.setItem(storageKey,index)}catch{}
    onQuality();
  });
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#qualityBox'))menu(false)});
  document.addEventListener('focusin',e=>{if(!e.target.closest('#qualityBox'))menu(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('#levels').hidden){menu(false);$('#quality').focus()}
  });

  for(const group of groups){
    const el=document.createElement('optgroup');
    el.label=group;
    for(const frame of frames.filter(f=>f.group===group))el.appendChild(new Option(frame.name,frame.id));
    $('#airframe').appendChild(el);
  }
  $('#airframe').onchange=e=>builder.changeFrame(e.target.value);
  views.forEach((btn,j)=>btn.onclick=()=>onView(j));
  function stats(){
    const {force,power,pressure}=flowStats(area,lab.speed,lab.cd);
    $('#pressure').textContent=pressure.toFixed(1);
    $('#area').textContent=area==null?'—':area.toFixed(3);
    $('#force').textContent=area==null?'—':force.toFixed(1);
    $('#power').textContent=area==null?'—':Math.round(power);
    $('#record').disabled=!baseline&&!area;
    $('#record').textContent=baseline?'清除基准':'记录面积基准';
    $('#baseline').hidden=!baseline;
    if(baseline){
      const diff=100*(area/baseline.area-1);
      const change=lab.yaw!==baseline.yaw?'偏航角不同，暂不比较':
        area==null?'计算中…':'面积变化 '+(diff>0?'+':'')+diff.toFixed(1)+'%';
      $('#baseline').innerHTML=baseline.name+' · '+yawLabel(baseline.yaw)+' · '+baseline.area.toFixed(3)+' m²<br><b>'+change+'</b>';
    }
  }
  $('#record').onclick=()=>{
    baseline=baseline?null:{name:bike.name,area,yaw:lab.yaw};
    stats();
  };
  function measure(){
    clearTimeout(timer);
    area=null;
    $('#silhouette').style.opacity='.25';
    stats();
    timer=setTimeout(()=>{
      const data=measureArea(model,lab.yaw);
      area=data.area;
      plot(data);
      $('#silhouette').style.opacity='1';
      stats();
    },135);
  }
  function showMotion(){
    const stopped=lab.paused||!lab.speed||!lab.smoke;
    const label=lab.paused?'播放气流':'暂停气流';
    $('#motionState').textContent=!lab.speed?'无风':!lab.smoke?'流线已隐藏':lab.paused?'已暂停':'气流示意';
    $('#windReadout').classList.toggle('stopped',stopped);
    $('#conditions').textContent=lab.speed+' km/h　·　'+yawLabel(lab.yaw);
    $('#play').disabled=!lab.speed||!lab.smoke;
    $('#play').title=label;
    $('#play').setAttribute('aria-label',label);
    $('#play path').setAttribute('d',lab.paused?'M7 5l11 7-11 7z':'M8 5v14M16 5v14');
  }
  $('#play').onclick=()=>{lab.paused=!lab.paused;showMotion();onPlayback()};
  function read(key){
    const el=$('#'+key);
    const n=lab[key]=el.valueAsNumber;
    el.style.setProperty('--val',100*(n-el.min)/(el.max-el.min)+'%');
    $('output[for="'+key+'"]').textContent={speed:n+' km/h',yaw:yawLabel(n),cd:n.toFixed(2),smoke:n+'%'}[key];
  }
  function adjust(yawChanged){
    showMotion();
    if(yawChanged)measure();else stats();
    onWind(yawChanged);
  }
  for(const key of tuning){
    const el=$('#'+key);
    if(params.get(key)&&Number.isFinite(Number(params.get(key))))el.value=params.get(key);
    read(key);
    el.oninput=()=>{read(key);adjust(key==='yaw')};
    el.onchange=sync;
  }
  $('#zeroYaw').onclick=()=>{$('#yaw').value=0;read('yaw');adjust(true);sync()};
  $('#resetWind').onclick=()=>{
    for(const key of tuning){const el=$('#'+key);el.value=el.defaultValue;read(key)}
    adjust(true);sync();
  };
  function change(active,initial=false){
    if(lab.active===active)return;
    lab.active=active;
    document.body.classList.toggle('tunnel',active);
    press($('#buildMode'),!active);press($('#windMode'),active);
    if(document.body.classList.contains('closed'))$('#toggle').click();
    builder.panelLabel();
    if(!initial)sync();
    if(active){showMotion();measure()}else clearTimeout(timer);
    onSwitch(active);
  }
  $('#windMode').onclick=()=>change(true);
  $('#buildMode').onclick=()=>change(false);
  lab.start=()=>change(params.get('wind')==='1',true);
  return lab;
}
