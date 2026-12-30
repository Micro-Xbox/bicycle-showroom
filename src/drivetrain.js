import * as T from 'three';

// Cosmetic alternatives. The sprockets, chain path and the two axle centres
// stay registered to the reference GLB. Design dimensions below use mm.
const spec = {
  // series, arm, spider, accent, label, roughness, crank profile, lettering width
  claris:  ['CLARIS',   0x3e4248,0x303438,0x929599,0xe4e6e6,.44,0,65],
  sora:    ['SORA',     0x171a1f,0x24272b,0x575d62,0xbcc3c8,.31,0,54],
  tiagra:  ['TIAGRA',   0x545b63,0x30363c,0xa0a6a9,0xf5f6f7,.32,1,68],
  '105':   ['105',      0x15181e,0x272b30,0x666a70,0xd7d9dd,.34,1,45],
  ultegra: ['ULTEGRA',  0x343941,0x1e2227,0x777e86,0xd7dce1,.24,2,80],
  apex:    ['APEX',     0x292d33,0x3a3c41,0x82878c,0xe9ebee,.47,3,53],
  rival:   ['RIVAL',    0x2a3039,0x191b20,0x798593,0xe1e6e8,.37,3,57],
  force:   ['FORCE',    0x272837,0x1c1b2a,0x8e95b7,0xcfd6fa,.28,4,61],
  red:     ['RED',      0x14161a,0x35363c,0xb2b7be,0xe7ebef,.20,4,43]
};
const angle = -10 * Math.PI / 180;

// A baked-in, high contrast transfer for both sides of the crank and the
// derailleur. Tight ink bounds keep the markings clear when viewed at scale.
function transfers(label, sram, ink) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + ink.toString(16).padStart(6, '0');
  function word(text, x, y, w, h) {
    ctx.save();
    ctx.font = 'italic 900 100px Arial, sans-serif';
    const m = ctx.measureText(text);
    ctx.translate(x, y);
    ctx.scale(w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
              h / m.actualBoundingBoxAscent);
    ctx.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    ctx.restore();
  }
  if (sram) {
    word('SRAM', 7, 8, 185, 32);
    if (label === 'RED') {
      ctx.fillStyle = '#ea3038';
      ctx.fillRect(209, 24, 285, 11);
      ctx.fillStyle = '#e7ebef';
    }
    word(label, 6, 48, 497, 72);
  } else {
    word(label, 6, 15, 497, 98);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({map, transparent:true, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1});
}

function plate(points, finish) {
  const path = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
  const geom = new T.ExtrudeGeometry(path, {
    depth:9, bevelEnabled:true, bevelSegments:3, bevelThickness:1.2, bevelSize:1.15
  });
  return new T.Mesh(geom, finish);
}

function buildCrank(style, width, body, hub, trim, ink) {
  const crank = new T.Group();
  crank.scale.setScalar(.001);
  const sram = style >= 3;
  const spoke = [
    [[14,-16],[63,-9],[87,-18],[91,16],[60,10],[17,15]],
    [[17,-15],[52,-10],[76,-15],[86,-23],[92,17],[58,11],[22,11]],
    [[14,-14],[65,-11],[84,-27],[94,13],[81,18],[52,14],[24,18]],
    [[11,-20],[54,-11],[92,-13],[92,14],[48,14],[10,18]],
    [[15,-19],[43,-14],[74,-16],[89,-24],[93,23],[50,13],[20,21]]
  ][style];
  for (const a of [30,112,214,295]) {
    const support = new T.Group();
    support.rotation.z = a*Math.PI/180;
    const web = plate(spoke, hub);
    web.position.z = 48.5;
    support.add(web);
    const facet = plate([[26,-8],[71,-8],[86,style === 4 ? -17 : -9],[78,-3],[42,-3]], trim);
    facet.scale.z = .09;
    facet.position.z = 59;
    support.add(facet);
    if (sram || style === 0) {
      const seat = new T.Mesh(new T.CylinderGeometry(6,6,1.7,28),trim);
      seat.rotation.x = Math.PI/2;
      seat.position.set(56,0,59.5);
      const bolt = new T.Mesh(new T.CylinderGeometry(3.3,3.3,2,6),body);
      bolt.rotation.x = Math.PI/2;
      bolt.position.copy(seat.position);
      support.add(seat,bolt);
    }
    crank.add(support);
  }

  // The crank face gently rises towards the pedal. Each profile row gives
  // distance along the arm, half-breadth and axial coordinate of the outer face.
  const section = [
    [-19,5,69],[-15,14,73],[-6,20,75],[14,21,76],[38,[15,18,20,16,17][style],77],
    [84,[14,16,18,15,16][style],78.3],[131,15,79.7],[159,16,80.4],
    [169,15,80],[178,9,77],[181,3,74]
  ];
  const outline = [[0,0],[.66,0],[.90,-.11],[1,-.34],[1,-.68],
    [.87,-.9],[.46,-1],[-.46,-1],[-.87,-.9],[-1,-.68],[-1,-.34],
    [-.90,-.11],[-.66,0]];
  const geometry = new T.BufferGeometry(), vertices=[], indices=[];
  const N=outline.length;
  section.forEach(([x,y,z],i)=>{
    const depth = i === 0 || i === section.length-1 ? 9 : (x<100 ? 23 : 20);
    for (let j=0;j<N;j++) {
      vertices.push(x,y*outline[j][0],z+depth*outline[j][1]);
      if (i) {
        const a=(i-1)*N+j,b=(i-1)*N+(j+1)%N;
        indices.push(a,a+N,b,b,a+N,b+N);
      }
    }
  });
  const end = vertices.length/3-N;
  for(let j=1;j<N-1;j++)indices.push(0,j,j+1,end,end+j+1,end+j);
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  for (const side of [1,-1]) {
    const arm = new T.Group();
    arm.rotation.order='ZYX';
    arm.rotation.z=angle;
    if(side<0)arm.rotation.y=Math.PI;
    arm.add(new T.Mesh(geometry,body));
    const mark = new T.Mesh(new T.PlaneGeometry(width,sram?15:12),ink);
    mark.rotation.y=-.029;
    mark.position.set(77,0,78.56);
    arm.add(mark);
    crank.add(arm);
  }
  return crank;
}

export function createDrivetrain(model) {
  const [crank,mech] = ['12','14'].map(prefix =>
    model.children.find(o=>o.name.startsWith(prefix)));
  const original = new Map();
  for (const group of [crank,mech]) {
    for (const item of group.children) {
      original.set(item,{name:item.userData.name, material:item.material, visible:item.visible});
    }
  }
  // Cache only variants the visitor actually requests.
  const variants = new Map();
  let current;
  function build(id) {
    const [series,armColor,hubColor,detailColor,inkColor,roughness,style,width] = spec[id];
    const metal = (color,rough=roughness) => new T.MeshStandardMaterial({
      color, metalness:.48, roughness:rough
    });
    const arm=metal(armColor), hub=metal(hubColor), trim=metal(detailColor,.29);
    const sram=style>=3;
    const logo=transfers(series,sram,inkColor);
    const assembly=buildCrank(style,width,arm,hub,trim,logo);
    const badge=new T.Mesh(new T.PlaneGeometry(width*.0004,.0058),logo);
    badge.rotation.z=.35;
    badge.position.set(-.013,-.063,.09235);
    crank.add(assembly);
    mech.add(badge);
    return {assembly,badge,sram,arm,hub,trim};
  }
  return function apply(id) {
    if(current)current.assembly.visible=current.badge.visible=false;
    if(Object.hasOwn(spec,id)&&!variants.has(id))variants.set(id,build(id));
    current=variants.get(id);
    for (const [item,{name,material,visible}] of original) {
      item.material=material;
      item.visible=visible;
      if (!current)continue;
      const {arm,hub,trim,sram}=current;
      switch(name) {
        case 'Spider': case 'Fluted crank web': case 'Hollowtech arm':
        case 'Dura-Ace signature': case 'Di2 trim': item.visible=false;break;
        case 'Servo marking': item.visible=!sram;break;
        case 'Pulley cage': case 'Parallelogram': case 'FD-R9250 motor':
        case 'Axle cap': item.material=arm;break;
        case 'Electronic servo': case 'Di2 bezel': case 'Power meter':
        case 'Hollowglide outer': item.material=hub;break;
        case 'Cage rib': case 'Shadow lip': case 'Polished bevel':item.material=trim;break;
      }
    }
    if(current)current.assembly.visible=current.badge.visible=true;
  };
}
