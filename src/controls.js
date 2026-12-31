import {spectrum,depthEditor} from './editors.js';
import {groups} from './catalog.js';
import {frames,displayBuild,configure,summary,lookup,series,tyres,paints,decode} from './options.js';

const $=s=>document.querySelector(s);
const key='speedmax-config-1';
const selected=(el,v)=>el.setAttribute('aria-pressed',String(v));
function readSaved(){
  try{return localStorage.getItem(key)||''}catch{return ''}
}
const titles={frame:'车架',drive:'套件',brake:'刹车',wheel:'轮组',tyre:'轮胎',paint:'涂装'};
const lens='<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>';
function button(label,pressed,fn){
  const btn=document.createElement('button');
  btn.innerHTML=label;
  selected(btn,pressed);
  btn.onclick=fn;
  return btn;
}
function frameIcon(item){
  const {id,base,mtb,tt,step,shock,flat}=item;
  const [seat,head,junction,thickness]={
    speedmax:['22 10','55 9','24 19',6],
    aeroad:['19 10','52 5','22 20',4.6],
    ultimate:['19 12','52 6','20 15',3.2],
    endurace:['19 10','52 5','22 19',3.8]
  }[base||id]||(mtb?['21 17','51 5','22 19',4.4]:['20 12','52 6','21 18',tt?6:3.6]);
  const top=step?'M':'L';
  return '<svg class="frameIcon" aria-hidden="true" viewBox="0 0 72 46"><path d="M4 36 29 41 '+seat+top+head+' 65 36 M4 36 '+junction+'"/><path d="M29 41 55 14" style="stroke-width:'+thickness+'"/><path d="M'+seat+'l-2-7 M'+head+(flat?'l-6 0':'l7-1')+'"/>'+(shock?'<path d="M23 24l14 -6"/>':'')+'</svg>';
}
export function setup(){
  let state=decode(location.hash,readSaved());
  let category='frame', mode=state.drive===state.brake?'kit':'solo', tyreSide='front';
  let brand=lookup('drive',state.drive).brand;
  let frameGroup=lookup('frame',state.frame).group;
  let observer=null,saveTimer;
  function paletteState(){
    for(const el of palette.querySelectorAll('[data-paint]'))selected(el,el.dataset.paint===state.paint);
    const p=lookup('paint',state.paint);
    palette.lastElementChild.textContent=p.name;
    palette.lastElementChild.style.setProperty('--chip',p.swatch||'#'+p.color.toString(16).padStart(6,'0'));
    selected($('#spectrumButton'),category==='paint');
  }
  // Keep the pointer captured by the same editor while dragging. Geometry
  // changes immediately and the address bar updates after the final input.
  function edit(value){
    const prev=state;
    state=configure(state,category,value);
    observer?.apply(state,prev);
    if(category==='paint')paletteState();
    clearTimeout(saveTimer);saveTimer=setTimeout(save,100);
  }
  function flushEdits(){if(saveTimer)save()}
  addEventListener('pagehide',flushEdits);

  const parts=$('#parts'), options=$('#options'), palette=$('#palette'), sheet=$('#sheet');
  for(const event of ['change','pointerup','focusout','click']){
    options.addEventListener(event,flushEdits);
  }
  let timer;
  function notify(s){
    const toast=$('#toast');
    (sheet.open?sheet:document.body).appendChild(toast);
    toast.textContent=s;toast.hidden=false;clearTimeout(timer);
    timer=setTimeout(()=>toast.hidden=true,2200);
  }
  const data=()=>new URLSearchParams(state).toString();
  function save(){
    clearTimeout(saveTimer);saveTimer=null;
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
    return {frame:1,paint:0,drive:4,brake:6,wheel:1,tyre:tyreSide==='rear'?8:7}[category];
  }
  function setCategory(k){
    category=k;
    if(k==='frame')frameGroup=lookup('frame',state.frame).group;
    if(k==='wheel'&&$('#frame').getAttribute('aria-pressed')==='true')jump(1);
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
        const keepBare=k==='frame'&&$('#frame').getAttribute('aria-pressed')==='true';
        update(configure(state,k,o.id,paired),keepBare?5:detail());
      });
    el.className='choice';el.dataset.id=o.id;
    options.appendChild(el);
  }
  const focusLabel={frame:'车标特写',drive:'传动特写',brake:'刹车特写',tyre:'胎壁特写',wheel:'整车侧视',paint:'整车预览'};
  function refresh(){
    const focused=document.activeElement;
    const preserve=options.contains(focused)?[focused.dataset.id,focused.dataset.mode]:null;
    const top=$('#scroll').scrollTop;
    const bike=lookup('frame',state.frame);
    const [model,...suffix]=bike.name.split(' × ')[0].toUpperCase().split(' ');
    $('#home').hash=bike.id;
    document.title=bike.name+' · 3D 自行车配车室';
    $('.title h1').innerHTML=model+' <em>'+suffix.join(' ')+'</em>';
    $('.eyebrow').textContent='CANYON　/　'+bike.name.toUpperCase();
    $('nav').children[3].textContent=bike.tt?'休息把':bike.flat?'平把':'弯把';
    const drive=lookup('drive',state.drive),brake=lookup('brake',state.brake);
    $('#description').textContent=drive.brand+' '+drive.name+'　·　'+drive.ratio;
    $('#selection').textContent=state.drive===state.brake?drive.name:'自选混搭 · '+drive.name;
    for(const el of parts.children)selected(el,el.dataset.part===category);
    paletteState();
    options.dataset.category=category;
    options.innerHTML='<div class="optionsTitle">'+({frame:'Canyon · '+frames.length+' 款精选',drive:'传动套件',brake:'前后刹车',wheel:'自定义框高',paint:'光谱选色',tyre:'外胎规格'})[category]+
      '<button id="focus">'+lens+focusLabel[category]+'</button></div>';
    $('#focus').onclick=()=>jump(category==='frame'?9:detail());
    if(category==='frame'){
      const labels=['铁三 / TT','公路','砾石 / CX','山地','城市','联名限定'];
      segment(groups.map((g,i)=>[g,labels[i]]),frameGroup,g=>{
        frameGroup=g;$('#scroll').scrollTop=0;
      },'frameGroups');
      for(const item of frames.filter(f=>f.group===frameGroup)){
        const [name,partner]=item.name.split(' × ');
        choice(item,partner||name,partner?name+' · 联名限定':item.kind+' · '+item.wb+' mm',frameIcon(item));
      }
      if(frameGroup===bike.group){
        note(bike.size+' 码 · '+bike.hint+'。'+(bike.base?'联名涂装为近似还原。':''));
        const link=document.createElement('a');
        link.className='source';link.href=bike.url;link.target='_blank';link.rel='noopener';
        link.textContent='查看 Canyon 官方资料 ↗';
        options.appendChild(link);
      }
      note('换车架会保留配件。联名款会自动载入专属涂装。');
    }else if(category==='paint'){
      spectrum(options,lookup('paint',state.paint),edit);
      if(bike.base){
        const restore=button('恢复联名涂装',false,()=>update(configure(state,'paint',bike.id)));
        restore.className='restorePaint';options.appendChild(restore);
      }
      note('拖动色带调整色相，方块内左右调饱和度、上下调明度。也可直接输入 HEX 色号。');
    }else if(category==='drive'||category==='brake'){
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
      depthEditor(options,lookup('wheel',state.wheel),edit);
      note('拖动滑块或输入毫米数。调节框高会保留前后胎和刹车。');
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
  const picker=button('光谱',false,()=>{
    if($('#builder').hidden)$('#toggle').click();
    setCategory('paint');
  });
  picker.id='spectrumButton';picker.title='打开光谱选色器';
  palette.append(picker,document.createElement('span'));
  $('#defaults').onclick=()=>{
    mode='kit';tyreSide='front';brand='Shimano';
    update(displayBuild(state.frame),0);
    setCategory('frame');notify('已恢复当前车型的展示搭配');
  };
  $('#toggle').onclick=()=>{
    const closed=document.body.classList.toggle('closed');
    $('#builder').hidden=closed;
    $('#toggle').setAttribute('aria-expanded',String(!closed));
    panelLabel();
  };
  function panelLabel(){
    const lab=document.body.classList.contains('tunnel'),closed=$('#builder').hidden;
    const label=lab?(closed?'风洞参数':'收起参数'):(closed?'自定义配车':'收起配车');
    $('#toggle span').textContent=label;
    $('#toggle').setAttribute('aria-label',label);
    $('#toggle').setAttribute('aria-controls',lab?'windPanel':'builder');
  }
  function openSheet(){
    $('#list').innerHTML=summary(state).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
    $('#copyFallback').hidden=true;
    if(!sheet.open)sheet.showModal();
  }
  $('#details').onclick=openSheet;
  $('#close').onclick=()=>sheet.close();
  const sharedUrl=()=> (location.protocol==='file:'?'https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/'+location.search:location.href.split('#')[0])+'#'+data();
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
    update(next,0);setCategory('frame');
  });
  refresh();
  if(location.hash.includes('='))save();
  else $('#saved').textContent=readSaved()?'已载入本机配置':'可分享当前方案';
  return api=>{
    observer=api;
    api.apply(state,{});
    return {
      panelLabel,
      changeFrame(id){
        update(configure(state,'frame',id));
        setCategory('frame');
      }
    };
  };
}
