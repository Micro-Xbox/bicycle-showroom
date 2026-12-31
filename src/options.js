import {customPaint,rimDepths} from './custom.js';
import {frames} from './catalog.js';
export {frames};
export const series=[
  ['dura','Shimano','Dura-Ace Di2','R9200',12,'Dura-Ace','BR-R9270'],
  ['ultegra','Shimano','Ultegra Di2','R8100',12,'Ultegra','BR-R8170'],
  ['105','Shimano','105 Di2','R7100',12,'105','BR-R7170'],
  ['tiagra','Shimano','Tiagra','4700',10,'Tiagra','BR-4770'],
  ['sora','Shimano','Sora','R3000',9,'机械碟刹 · Sora 方案','拉线制动'],
  ['claris','Shimano','Claris','R2000',8,'机械碟刹 · Claris 方案','拉线制动'],
  ['red','SRAM','RED AXS','AXS',12,'RED','HRD'],
  ['force','SRAM','Force AXS','AXS',12,'Force','HRD'],
  ['rival','SRAM','Rival AXS','AXS',12,'Rival','HRD'],
  ['apex','SRAM','Apex AXS','XPLR',12,'Apex','HRD']
].map(([id,brand,name,code,speeds,brake,caliper])=>({
  id,brand,name,code,speeds,brake,caliper,
  ratio:(id==='apex'?'1':'2')+' × '+speeds,
  braking:speeds<10?'机械碟刹':'液压碟刹'
}));
export const tyres=[
  ['aero','Continental','AERO 111','黑边 · 26 mm','#1d1d21'],
  ['tt','Continental','GP 5000 TT TR','黑边 · 28 mm','#29292c'],
  ['gp','Continental','GP 5000 S TR','棕边 · 28 mm','#ad7443'],
  ['pzero','Pirelli','P ZERO Race TLR','黑边黄标 · 28 mm','#e4b218'],
  ['cx','Schwalbe','X-One Allround','越野黑边 · 33 mm','#26262a'],
  ['gravel','Schwalbe','G-One R','砾石棕边 · 40 mm','#bd8956'],
  ['xc','Maxxis','Rekon Race','XC 棕边 · 57 mm','#bd8453'],
  ['trail','Schwalbe','Magic Mary','山地黑边 · 62 mm','#1d1e21'],
  ['corsa','Vittoria','Corsa PRO','浅棉边 · 28 mm','#d5b68a']
].map(([id,brand,name,detail,color])=>({id,brand,name,detail,color}));
export const wheels=[
  ['disc','85 mm / 封闭轮',85,0],
  ['deep','85 mm / 85 mm',85,85],
  ['mixed','62 mm / 85 mm',62,85],
  ['mid','62 mm / 62 mm',62,62],
  ['low','50 mm / 50 mm',50,50],
  ['35-35','35 mm / 35 mm',35,35],
  ['25-25','25 mm / 25 mm',25,25]
].map(([id,name,front,rear])=>({id,name,front,rear}));
export const paints=[
  {id:'pearl',name:'珠光白',color:0xffffff,swatch:'linear-gradient(135deg,#a9d3ea,#fff 46%,#f8beda)'},
  {id:'black',name:'曜石黑',color:0x212329,swatch:'#222329'},
  {id:'red',name:'竞速红',color:0xe9351d,swatch:'#e93420'},
  {id:'blue',name:'钴蓝',color:0x1549d5,swatch:'#214ed9'}
];
const special=[
  {id:'roth',name:'Road to Roth',color:0xf2f4f3,ink:0x091321},
  {id:'elena',name:'Opus 指纹',color:0xc9e9fc,ink:0x12399f},
  {id:'vb77',name:'VB 77 镜面',color:0x202127,ink:0x07080a},
  {id:'dtswiss',name:'DT Swiss 金格',color:0x152031,ink:0xf1e8d3}
];
export const lists={frame:frames,drive:series,brake:series,wheel:wheels,front:tyres,rear:tyres,paint:[...paints,...special]};
export const initial={frame:'speedmax',drive:'dura',brake:'dura',wheel:'disc',front:'aero',rear:'tt',paint:'pearl'};
export function lookup(field,id){
  if(typeof id==='string'){
    const custom=field==='paint'?customPaint(id):field==='wheel'?rimDepths(id):null;
    if(custom)return custom;
  }
  const list=lists[field];
  return list.find(o=>o.id===id) || list.find(o=>o.id===initial[field]);
}
export function normalize(data){
  return Object.fromEntries(Object.keys(initial).map(key=>[key,lookup(key,data?.[key]).id]));
}
export function configure(state,field,value,paired=false){
  const updated={...state,[field]:value};
  if(field==='frame' && state.frame!==value){
    const bike=lookup('frame',value);
    if(bike.base || special.some(p=>p.id===state.paint))updated.paint=bike.parts.paint;
  }
  if(paired && field==='drive')updated.brake=value;
  if(paired && (field==='rear'||field==='front'))updated.front=updated.rear=value;
  return normalize(updated);
}
export function displayBuild(id){
  const item=lookup('frame',id);
  return normalize({...initial,frame:item.id,...item.parts});
}
export function decode(hash,saved){
  const params=new URLSearchParams(hash.replace(/^#/,''));
  if(Object.keys(initial).some(k=>params.has(k))){
    return normalize({...displayBuild(params.get('frame')),...Object.fromEntries(params)});
  }
  return normalize(Object.fromEntries(new URLSearchParams(saved)));
}
export function summary(s){
  const {frame:bike,drive:d,brake:b,front:f,rear:r,wheel:w,paint:p}=Object.fromEntries(Object.entries(s).map(([k,v])=>[k,lookup(k,v)]));
  const tyre=t=>t.brand+' '+t.name+' · '+t.detail;
  return [['车架','Canyon '+bike.name+' · '+bike.size],['涂装',p.name],['传动',d.brand+' '+d.name+' · '+d.ratio],
    ['刹车',b.brand+' '+b.brake+' · '+b.caliper],['碟片','前 160 mm / 后 140 mm'],
    ['轮组',w.name],['前胎',tyre(f)],['后胎',tyre(r)]];
}
