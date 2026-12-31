import {customPaint,hsvToHex,toHSV,minDepth,maxDepth} from './custom.js';
import {lookup,wheels} from './options.js';

export function spectrum(root,initial,change){
  const editor=document.createElement('div');
  editor.className='spectrum';
  editor.innerHTML=`
   <div class="tones" tabindex="0" role="group" aria-label="饱和度与明度，左右和上下方向键调整">
    <i></i>
   </div>
   <input type="range" aria-label="色相" min="0" max="359" step="1" id="hue">
   <div class="colourRow"><span class="chip"></span><label>HEX<input id="hex" maxlength="7" autocomplete="off" spellcheck="false" aria-label="HEX 色号"></label>
   <span class="hsv"></span></div>
   <div class="swatches" aria-label="推荐颜色"></div>`;
  root.appendChild(editor);
  const q=s=>editor.querySelector(s),sv=q('.tones'),hue=q('#hue'),hex=q('#hex');
  let [h,s,v]=toHSV(initial.color);
  // Start a neutral finish at a useful hue without moving its SV cursor.
  let neutral=s===0;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function draw(apply=true){
    const id=hsvToHex(h,s,v);
    sv.style.setProperty('--hue',h);
    sv.firstElementChild.style.left=100*s+'%';
    sv.firstElementChild.style.top=100*(1-v)+'%';
    hue.value=Math.round(h)%360;
    hue.style.setProperty('--hue',h);
    hex.value='#'+id.toUpperCase();
    hex.removeAttribute('aria-invalid');
    q('.chip').style.background='#'+id;
    q('.hsv').textContent=Math.round(h)+'° · '+Math.round(s*100)+'% · '+Math.round(v*100)+'%';
    if(apply)change(id);
  }
  function point(e){
    const box=sv.getBoundingClientRect();
    s=clamp((e.clientX-box.left)/box.width);v=clamp(1-(e.clientY-box.top)/box.height);
    neutral=false;draw();
  }
  sv.onpointerdown=e=>{if(e.button!==0)return;sv.setPointerCapture(e.pointerId);point(e)};
  sv.onpointermove=e=>{if(sv.hasPointerCapture(e.pointerId))point(e)};
  sv.onkeydown=e=>{
    const delta={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const step=e.shiftKey?.1:.01;
    s=clamp(s+step*delta[0]);v=clamp(v+step*delta[1]);neutral=false;draw();
  };
  hue.oninput=()=>{
    h=+hue.value;
    if(neutral){s=.85;v=.95;neutral=false}
    draw();
  };
  function set(id){
    const color=customPaint(id);
    if(!color)return false;
    [h,s,v]=toHSV(color.color,h);neutral=s===0||v===0;draw();return true;
  }
  const parse=()=>hex.value.trim().replace(/^#/,'');
  hex.oninput=()=>{
    if(parse().length===6&&!set(parse()))hex.setAttribute('aria-invalid','true');
  };
  function finish(){
    const id=parse();
    if(id.length===3&&set(id.replace(/./g,'$&$&')))return;
    draw(false);
  }
  hex.onblur=finish;
  hex.onkeydown=e=>{if(e.key==='Enter')hex.blur()};
  hex.onfocus=()=>hex.select();
  for(const swatch of ['fc4733','ff861d','e9d439','a0dc3c','33c9a3','22bef5','6646ee','e633ab','ebe6cf','66686e']){
    const button=document.createElement('button');
    button.style.background='#'+swatch;button.title='#'+swatch.toUpperCase();
    button.setAttribute('aria-label',button.title);button.onclick=()=>set(swatch);
    q('.swatches').appendChild(button);
  }
  draw(false);
}

export function depthEditor(root,initial,change){
  const editor=document.createElement('div');
  editor.className='depthEditor';
  const bounds='min="'+minDepth+'" max="'+maxDepth+'" step="1"';
  const row=(side,label)=>`<div class="depthRow" data-side="${side}">
    <div><b>${label}</b><label><input type="number" inputmode="numeric" aria-label="${label}框高数值" ${bounds}> mm</label></div>
    <input type="range" aria-label="${label}框高" ${bounds}>
  </div>`;
  editor.innerHTML=`
   <div class="wheelMode"><label><input id="syncDepth" type="checkbox">前后等高</label>
   <label><input id="discWheel" type="checkbox">封闭后轮</label></div>
   ${row('front','前轮')}${row('rear','后轮')}
   <div class="limits"><span>${minDepth} mm</span><span>${maxDepth} mm</span></div>
   <div class="quickDepth"></div>`;
  root.appendChild(editor);
  const lock=editor.querySelector('#syncDepth'),disc=editor.querySelector('#discWheel');
  const values={front:initial.front,rear:initial.rear||initial.front};
  disc.checked=!initial.rear;
  const rows=Array.from(editor.querySelectorAll('.depthRow'));
  const quick=editor.querySelector('.quickDepth');
  const shortcuts=[wheels.at(-1),wheels.at(-2),...wheels.slice(0,-2).reverse()];
  for(const item of shortcuts){
    const button=document.createElement('button');
    button.dataset.id=item.id;
    button.textContent=item.front+' / '+(item.rear||'封闭');
    button.onclick=()=>{
      lock.checked=false;disc.checked=!item.rear;
      values.front=item.front;values.rear=item.rear||values.rear;
      sync(true);
    };
    quick.appendChild(button);
  }
  function sync(apply=false){
    const rear=disc.checked?0:values.rear;
    for(const row of rows){
      const side=row.dataset.side,disabled=side==='rear'&&disc.checked;
      const num=row.querySelector('input[type=number]'),range=row.querySelector('input[type=range]');
      range.value=values[side];
      if(document.activeElement!==num)num.value=values[side];
      range.style.setProperty('--fill',100*(values[side]-minDepth)/(maxDepth-minDepth)+'%');
      num.disabled=range.disabled=disabled;
      row.classList.toggle('disabled',disabled);
    }
    let id=values.front+'-'+(rear||'disc');
    for(const el of quick.children){
      const item=lookup('wheel',el.dataset.id);
      const on=item.front===values.front&&item.rear===rear;
      el.setAttribute('aria-pressed',String(on));
      if(on)id=item.id;
    }
    if(apply)change(id);
  }
  lock.onchange=()=>{
    if(lock.checked){disc.checked=false;values.rear=values.front}
    sync(true);
  };
  disc.onchange=()=>{if(disc.checked)lock.checked=false;sync(true)};
  for(const row of rows){
    for(const input of row.querySelectorAll('input')){
      input.oninput=()=>{
        const n=input.valueAsNumber;
        if(!Number.isInteger(n)||n<minDepth||n>maxDepth)return;
        values[row.dataset.side]=n;
        if(lock.checked)values.rear=values.front=n;
        sync(true);
      };
      if(input.type==='number'){
        input.onblur=()=>{input.value=values[row.dataset.side]};
        input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
        input.onfocus=()=>input.select();
      }
    }
  }
  sync();
}
