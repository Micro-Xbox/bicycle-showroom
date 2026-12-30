import {initial,configure,summary,lookup,series,tyres,paints,wheels,decode} from './options.js';

const $=s=>document.querySelector(s);
const key='speedmax-config-1';
const selected=(el,v)=>el.setAttribute('aria-pressed',String(v));
function readSaved(){
  try{return localStorage.getItem(key)||''}catch{return ''}
}
const titles={drive:'套件',brake:'刹车',wheel:'轮组',tyre:'轮胎'};
const lens='<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>';
function button(label,pressed,fn){
  const btn=document.createElement('button');
  btn.innerHTML=label;
  selected(btn,pressed);
  btn.onclick=fn;
  return btn;
}
export function setup(){
  let state=decode(location.hash,readSaved());
  let category='drive', mode=state.drive===state.brake?'kit':'solo', tyreSide='front';
  let brand=lookup('drive',state.drive).brand;
  let observer=null;
  const parts=$('#parts'), options=$('#options'), palette=$('#palette'), sheet=$('#sheet');
  let timer;
  function notify(s){
    const toast=$('#toast');
    (sheet.open?sheet:document.body).appendChild(toast);
    toast.textContent=s;toast.hidden=false;clearTimeout(timer);
    timer=setTimeout(()=>toast.hidden=true,2200);
  }
  const data=()=>new URLSearchParams(state).toString();
  function save(){
    const encoded=data();
    try{localStorage.setItem(key,encoded);$('#saved').textContent='已保存在本机'}
    catch{$('#saved').textContent='仅本次预览'}
    try{history.replaceState(null,'','#'+encoded)}catch{}
  }
  function jump(i){observer?.focus(i)}
  function update(next,view){
    const prev=state;
    state=next;
    if(category==='brake'&&state.drive!==state.brake)mode='solo';
    save();refresh();
    observer?.apply(state,prev);
    if(view!==undefined)jump(view);
  }
  function field(){
    return category==='tyre'?(tyreSide==='both'?'front':tyreSide):category;
  }
  function detail(){
    return {drive:4,brake:6,wheel:1,tyre:tyreSide==='rear'?8:7}[category];
  }
  function setCategory(k){
    category=k;
    brand=lookup(field(),state[field()]).brand;
    $('#scroll').scrollTop=0;
    refresh();
  }
  function segment(pairs,value,fn,cls=''){
    const group=document.createElement('div');
    group.className='seg '+cls;
    for(const [id,label] of pairs){
      const el=button(label,value===id,()=>{fn(id);refresh()});
      el.dataset.mode=id;
      group.appendChild(el);
    }
    options.appendChild(group);
  }
  function note(text){
    const p=document.createElement('p');p.className='note';p.textContent=text;
    options.appendChild(p);
  }
  function choice(o,name,hint,icon='',suffix=''){
    const k=field(), paired=category==='drive'?mode==='kit':category==='tyre'&&tyreSide==='both';
    const on=state[k]===o.id&&(!paired||(state[k==='drive'?'brake':'rear']===o.id));
    const el=button(icon+'<span class="name">'+name+'<small>'+hint+'</small></span>'+
      (suffix?'<span class="ratio">'+suffix+'</span>':'')+'<i class="dot"></i>',on,()=>{
        update(configure(state,k,o.id,paired),detail());
      });
    el.className='choice';el.dataset.id=o.id;
    options.appendChild(el);
  }
  const focusLabel={drive:'传动特写',brake:'刹车特写',tyre:'胎壁特写',wheel:'整车侧视'};
  function refresh(){
    const focused=document.activeElement;
    const preserve=options.contains(focused)?[focused.dataset.id,focused.dataset.mode]:null;
    const top=$('#scroll').scrollTop;
    const drive=lookup('drive',state.drive),brake=lookup('brake',state.brake);
    $('#description').textContent=drive.brand+' '+drive.name+'　·　'+drive.ratio;
    $('#selection').textContent=state.drive===state.brake?drive.name:'自选混搭 · '+drive.name;
    for(const el of parts.children)selected(el,el.dataset.part===category);
    for(const el of palette.querySelectorAll('button'))selected(el,el.dataset.paint===state.paint);
    palette.lastElementChild.textContent=lookup('paint',state.paint).name;
    options.dataset.category=category;
    options.innerHTML='<div class="optionsTitle">'+({drive:'传动套件',brake:'前后刹车',wheel:'框高 · 前轮 / 后轮',tyre:'外胎规格'})[category]+
      '<button id="focus">'+lens+focusLabel[category]+'</button></div>';
    $('#focus').onclick=()=>jump(detail());
    if(category==='drive'||category==='brake'){
      const kit=category==='drive';
      if(kit)segment([['kit','整套 · 含刹车'],['solo','仅传动']],mode,v=>mode=v);
      segment([['Shimano','SHIMANO'],['SRAM','SRAM']],brand,v=>brand=v,'brand');
      const cards=document.createElement('div');
      cards.className='series';
      for(const o of series.filter(v=>v.brand===brand)){
        if(kit)choice(o,o.name,[o.brand==='Shimano'?o.code:null,o.speeds<12?'机械变速':'电子变速',mode==='kit'?o.braking:null].filter(Boolean).join(' · '),'',o.ratio);
        else choice(o,o.brake,[o.caliper,o.speeds<10?'通用夹器':o.braking].join(' · '));
        cards.appendChild(options.lastElementChild);
      }
      options.appendChild(cards);
      if(kit)note(mode==='kit'?'选择系列时，变速、曲柄与刹车一起切换。':'已保留刹车 · '+brake.brand+' '+brake.brake);
      else note('碟片直径固定为前 160 mm、后 140 mm。选刹车不会改变传动。');
    }else if(category==='tyre'){
      segment([['front','前胎'],['rear','后胎'],['both','前后同款']],tyreSide,v=>tyreSide=v);
      for(const o of tyres)choice(o,o.name,o.brand+' · '+o.detail,'<i class="tread" style="--wall:'+o.color+'"></i>');
      note('前胎 · '+lookup('front',state.front).name+'　后胎 · '+lookup('rear',state.rear).name);
    }else{
      const rim=d=>'<i style="--rim:'+(d?Math.round(d/12):16)+'px"></i>';
      for(const o of wheels)choice(o,o.name,o.rear?'前后辐条轮':'前辐条轮 · 后封闭轮','<div class="rims">'+rim(o.front)+rim(o.rear)+'</div>');
      note('切换轮组保留当前前后胎与刹车。');
    }
    if(preserve){
      const el=[...options.querySelectorAll('button')].find(e=>e.dataset.id===preserve[0]&&e.dataset.mode===preserve[1]);
      el?.focus({preventScroll:true});
    }
    $('#scroll').scrollTop=top;
  }
  for(const [id,label] of Object.entries(titles)){
    const el=button(label,false,()=>setCategory(id));
    el.dataset.part=id;parts.appendChild(el);
  }
  for(const {id,name,swatch} of paints){
    const el=button('',false,()=>update(configure(state,'paint',id)));
    el.dataset.paint=id;el.title=name;el.setAttribute('aria-label',name);el.style.background=swatch;
    palette.appendChild(el);
  }
  palette.appendChild(document.createElement('span'));
  $('#defaults').onclick=()=>{
    mode='kit';tyreSide='front';brand='Shimano';
    update({...initial},0);
    setCategory('drive');notify('已恢复 Dura-Ace 原配');
  };
  $('#toggle').onclick=()=>{
    const closed=document.body.classList.toggle('closed');
    $('#builder').hidden=closed;
    $('#toggle').setAttribute('aria-expanded',String(!closed));
    $('#toggle span').textContent=closed?'自定义配车':'收起配车';
  };
  function openSheet(){
    $('#list').innerHTML=summary(state).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
    $('#copyFallback').hidden=true;
    if(!sheet.open)sheet.showModal();
  }
  $('#details').onclick=openSheet;
  $('#close').onclick=()=>sheet.close();
  const sharedUrl=()=> (location.protocol==='file:'?'https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/':location.href.split('#')[0])+'#'+data();
  async function copy(text,success){
    try{
      await navigator.clipboard.writeText(text);notify(success);
    }catch{
      openSheet();
      const box=$('#copyFallback');box.hidden=false;box.value=text;box.focus();box.select();
      notify('已选中文字，可手动复制');
    }
  }
  $('#copy').onclick=()=>copy(summary(state).map(row=>row.join('　')).join('\n')+'\n外观试配，未验证兼容性。','已复制配置清单');
  $('#share').onclick=$('#link').onclick=()=>copy(sharedUrl(),'已复制配车链接');
  if(location.protocol==='file:')$('#home').href='https://micro-xbox.github.io/bicycle-showroom/';
  addEventListener('hashchange',()=>{
    const next=decode(location.hash,readSaved());
    mode=next.drive===next.brake?'kit':'solo';
    update(next,0);setCategory('drive');
  });
  refresh();
  if(location.hash.includes('drive='))save();
  else $('#saved').textContent=readSaved()?'已载入本机配置':'可分享当前方案';
  return api=>{observer=api;api.apply(state,{})};
}
