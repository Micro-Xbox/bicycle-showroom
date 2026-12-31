// One official product page per featured frame. Geometry in mm/degrees.
// Components and finishes below are showroom selections, not OEM specs.
import catalog from './canyon.json' with {type:'json'};
const categories={tt:'铁三与计时',road:'公路',gravel:'砾石与越野',mtb:'山地',city:'城市与旅行'};
const editions={
  speedmax:['铁人三项','一体式休息把与前后补水系统','pearl','disc','aero','dura','tt'],
  'speedmax-cf':['铁人三项','较高的前端与分体式延伸把','e94e22','deep','gp','105'],
  'speedmax-cfr-tt':['个人计时','陡座管、计时前端与深截面下管','2c455e','disc','aero','dura','tt'],
  aeroad:['气动竞赛','气动管型、低位后上叉与扁平弯把','red','mid','aero','dura','tt'],
  ultimate:['轻量爬坡','纤细管型、高位后上叉与窄座管','blue','low','corsa','dura'],
  endurace:['长途耐力','抬高的握位与分体式弹性座管','black','mixed','pzero','dura'],
  grail:['砾石竞赛','宽间隙前叉与外撇弯把','74974d','45-45','gravel','red'],
  'grizl-cf-rift':['砾石探险','40 mm 行程避震前叉与外撇弯把','eab562','30-30','gravel','apex'],
  inflite:['公路越野','抬高的扛车肩位与高位后上叉','b96289','42-42','cx','force'],
  grandcanyon:['硬尾山地','宽把与 120 mm 行程避震前叉','269490','23-23','xc','apex'],
  'lux-world-cup-cfr':['XC 全避震','轻量竞赛后桥与 120 mm 行程前叉','cf4628','25-25','xc','apex'],
  'sender-cfr':['速降','双肩前叉、螺旋弹簧后避震与前大后小的轮组','d7da46','30-30','trail','apex'],
  roadlite:['平把健身','一体式平把与低位后上叉','7d88bc','26-26','gp','105'],
  'citylite-step-through':['城市通勤','开放式低跨车架与舒适平把','dcaa96','22-22','gravel','apex'],
  'pathlite-on-suv':['电助力旅行','宽下管、电助力结构与 120 mm 行程避震前叉','45634f','19-19','xc','apex']
};
function frame(data){
  const {id,group:family}=data;
  const [wb,drop,stay,stack,reach,seat,head,headLength,seatAngle]=data.dims;
  const mtb=family==='mtb',city=family==='city',tt=family==='tt',gravel=family==='gravel';
  const [kind,hint,paint,wheel,front,drive,rear=front]=editions[id];
  return {wheel:28,size:'M',...data,family,group:categories[family],kind,hint,
    wb,drop,stay,stack,reach,seat,head,headLength,seatAngle,flat:city||mtb,
    step:id.includes('step-through'),mtb,city,tt,gravel,cx:id==='inflite',
    parts:{paint,wheel,front,rear,drive,brake:drive}};
}
export const frames=catalog.map(frame);
export const groups=Object.values(categories);

// The collaboration bikes use their corresponding chassis and a dedicated
// procedural finish. Speedmax CF SLX and CFR share the M-size dimensions.
const collaborations=[
  ['roth','speedmax','Speedmax CF SLX × Challenge Roth','铁人三项','Road to Roth 的黑白底色与青色激光线条','257953-canyon-launches-new-speedmax-road-to-roth-edition-with-chance-to-enter-the-sold-out-challenge-roth-2026',{drive:'force',wheel:'80-disc'}],
  ['elena','aeroad','Aeroad CFR × Elena Salmistraro','气动竞赛','MyCanyon Opus 的指纹纹理和明亮色块','247706-mathieu-van-der-poel-chooses-wild-aeroad-cfr-bike-for-tirreno-adriatico',{wheel:'55-55'}],
  ['vb77','grail','Grail CFR × Valtteri Bottas','砾石竞赛','VB 77 的深蓝后叉和迪斯科镜面方格','252479-canyon-and-valtteri-bottas-partner-up-to-bring-disco-vibes-to-the-limited-edition-grail-cfr-vb-77',{wheel:'54-54'}],
  ['dtswiss','grail','Grail CFR × DT Swiss','砾石竞赛','Canyon × DT Swiss All-Terrain Racing 车队的深色车身与金色方格','260021-new-canyon-x-dt-swiss-all-terrain-racing-team-launched',{wheel:'50-50'}]
];
groups.push('联名限定');
for(const [id,base,name,kind,hint,article,setup] of collaborations){
  const bike=frames.find(f=>f.id===base);
  const parts={...bike.parts,...setup,paint:id};
  parts.brake=parts.drive;
  frames.push({...bike,id,base,name,kind,hint,parts,group:'联名限定',url:'https://media-centre.canyon.com/en-INT/'+article+'/'});
}
