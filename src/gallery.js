import {frames} from './catalog.js';
import {path,viewBox} from './wordmark.js';

const $=selector=>document.querySelector(selector);
$('figcaption strong').innerHTML='<svg role="img" aria-label="Canyon" viewBox="'+viewBox.join(' ')+'"><path d="'+path+'"/></svg>';
const dialog=$('#catalog'), search=$('#search'), results=$('#results');
const angles=[...document.querySelectorAll('#angles button')];
const presets=[...document.querySelectorAll('.presets a:not(#resume)')].map(a=>[a,a.hash.slice(1)]);
const original={
  speedmax:['为长距离铁三设计','从一体式休息把到座后的水壶架，补给系统沿车身中线布置。'],
  aeroad:['压低迎风面积','从正侧面看，宽阔的下管、扁平的座管和低位后上叉勾勒出 Aeroad 的气动轮廓。'],
  ultimate:['看轻量爬坡车的后三角','和 Aeroad CFR 相比，Ultimate CFR 的管型更纤细，后上叉接点也更高。'],
  endurace:['为长途骑行留出舒适空间','转到背面，观察 Endurace 的分体式座管，再切到弯把视角看握位。']
};
const drives={
  dura:'Dura-Ace Di2',ultegra:'Ultegra Di2',105:'105 Di2',tiagra:'Tiagra',sora:'Sora',claris:'Claris',
  red:'SRAM RED AXS',force:'SRAM Force AXS',rival:'SRAM Rival AXS',apex:'SRAM Apex AXS'
};
function wheelLabel(wheel){
  const preset={disc:'85-disc',deep:'85-85',low:'50-50',mixed:'62-85',mid:'62-62'};
  const [f,r]=(preset[wheel]||wheel).split('-');
  if(f===r)return '前后 '+f+' mm';
  return '前 '+f+' mm · 后'+(r==='disc'?'封闭轮':' '+r+' mm');
}
function photo(id,side){
  if(original[id])return 'assets/'+id+(side?'-profile':'')+'.jpg';
  return 'assets/frames/'+id+'.jpg';
}

const all='全部', groups=[all,...new Set(frames.map(b=>b.group))];
const visible=group=>group===all?frames:frames.filter(b=>b.group===group);
const short={'铁三与计时':'铁三','砾石与越野':'砾石','城市与旅行':'城市','联名限定':'联名'};
let current, group=all, filter=all, side=0;
function tabs(container,choose){
  for(const groupName of groups){
    const button=document.createElement('button');
    button.dataset.group=groupName;
    const n=visible(groupName).length;
    button.setAttribute('aria-label',groupName+'，'+n+' 款');
    button.innerHTML='<span>'+groupName+'</span><span>'+(short[groupName]||groupName)+'</span><small>'+n+'</small>';
    button.onclick=()=>choose(groupName);
    container.append(button);
  }
  return groupName=>{
    for(const button of container.children)button.setAttribute('aria-pressed',String(button.dataset.group===groupName));
  };
}
const topTabs=tabs($('main .groups'),g=>select(g===all||current.group===g?current:visible(g)[0],g));
const searchTabs=tabs($('#catalog .groups'),g=>{filter=g;renderResults()});

function renderPhoto(){
  const id=current.id;
  $('#angles').hidden=!original[id];
  angles.forEach((button,i)=>button.setAttribute('aria-pressed',String(side===i)));
  const img=$('#bike');
  img.src=photo(id,side);
  img.classList.toggle('roomy',Boolean(original[id]||current.tt||current.base==='aeroad'));
  img.alt='Canyon '+current.name+' '+(original[id]&&side===0?'斜侧':'正侧')+'面，点击进入 3D 配车室';
}
function display(){
  current=frames.find(b=>b.id===location.hash.slice(1))||frames[0];
  const savedGroup=history.state?.galleryGroup;
  group=current.group===savedGroup?savedGroup:all;
  const list=visible(group), {name,id,kind,hint,parts,url}=current;
  topTabs(group);
  $('#position').textContent=String(list.indexOf(current)+1).padStart(2,'0')+' / '+list.length;
  $('#kind').textContent=kind;
  const [family,...suffix]=name.split(' '), heading=$('h1');
  const em=document.createElement('em');
  em.textContent=suffix.join(' ');
  heading.replaceChildren(family+' ',em);
  heading.classList.toggle('long',name.length>19);
  document.title='Canyon '+name+' · 自行车展厅';
  renderPhoto();
  for(const link of document.querySelectorAll('.entries a, figure a'))link.hash='frame='+id;
  for(const [a,params] of presets)a.hash='frame='+id+'&'+params;
  const [title,description]=original[id]||[kind,hint];
  $('section h2').textContent=title;
  const note=current.group==='联名限定'?'联名款涂装为近似还原，图案和颜色可能与实车有差异。':'';
  $('section p').textContent=description.replace(/。?$/,'。')+note+'进入 3D 配车室，用光谱选色，分别调整前后轮框高。';
  $('#size').textContent=current.size;
  $('#wb').textContent=current.wb.toLocaleString('en-US')+' mm';
  $('#wheels').textContent=wheelLabel(parts.wheel);
  $('#drive').textContent=drives[parts.drive||'dura']||parts.drive;
  $('#source').hidden=!url;
  if(url)$('#source').href=url;
}
function select(bike,nextGroup){
  if(bike!==current||nextGroup!==group)history.pushState({galleryGroup:nextGroup},'','#'+bike.id);
  display();
}
function step(delta){
  const list=visible(group);
  select(list[(list.indexOf(current)+delta+list.length)%list.length],group);
}
$('#previous').onclick=()=>step(-1);
$('#next').onclick=()=>step(1);
angles.forEach((button,i)=>button.onclick=()=>{side=i;renderPhoto()});

function normalize(value){
  return value.toLowerCase().replace(/[\s:_-]+/g,'');
}
function renderResults(){
  searchTabs(filter);
  const terms=search.value.trim().split(/\s+/).map(normalize);
  const matches=visible(filter).filter(bike=>{
    const text=normalize(['Canyon',bike.name,bike.group,bike.kind,bike.hint].join(' '));
    return terms.every(t=>text.includes(t));
  });
  $('#count').textContent=matches.length?matches.length+' 款车架':'没有匹配的车架，请换个关键词或选择「全部」。';
  const cards=matches.map(bike=>{
    const a=document.createElement('a');
    a.href='#'+bike.id;
    if(current===bike)a.setAttribute('aria-current','true');
    const img=new Image();
    img.alt='';img.loading='lazy';img.src=photo(bike.id,true);
    const label=document.createElement('strong');
    label.textContent=bike.name;
    const info=document.createElement('span');
    info.textContent=bike.kind+' · '+bike.size+' 码';
    a.append(img,label,info);
    a.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      dialog.close();
      select(bike,filter);
    };
    return a;
  });
  results.replaceChildren(...cards);
  results.scrollTop=0;
}
$('#browse').onclick=()=>{
  search.value='';
  filter=all;
  renderResults();
  dialog.showModal();
  if(matchMedia('(pointer:fine)').matches)search.focus();
};
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  const box=dialog.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
};
search.oninput=renderResults;
search.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing)results.firstElementChild?.click();
};
addEventListener('keydown',e=>{
  if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(e.key==='ArrowLeft')step(-1);
  if(e.key==='ArrowRight')step(1);
});
addEventListener('popstate',display);
addEventListener('hashchange',display);
addEventListener('pageshow',()=>{
  try{$('#resume').hidden=!localStorage.getItem('speedmax-config-1')}catch{}
});
display();
