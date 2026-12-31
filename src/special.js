import {Matrix4} from 'three';

// Project the paint in millimetres in the bike's coordinate system. This
// keeps motifs continuous over separately lofted tubes, including both sides
// of a fork. The root matrix cancels the pitch from mixed tyre sizes.
const common=`
varying vec3 frameMM;
float ink(float distanceToEdge){
  float halfPixel=max(0.001,0.5*fwidth(distanceToEdge));
  return 1.0-smoothstep(-halfPixel,halfPixel,distanceToEdge);
}
// Filter narrow strokes to their average coverage under minification.
float rules(float cycles,float duty){
  float footprint=max(fwidth(cycles),0.001);
  float d=abs(fract(cycles)-0.5);
  float coverage=1.0-smoothstep(0.5*(duty-footprint),0.5*(duty+footprint),d);
  return mix(coverage,duty,smoothstep(0.32,0.88,footprint));
}
`;

const finishes={
  roth:`
void coat(in vec3 p,inout vec3 rgb,inout float rough,inout float metal){
  vec2 xy=p.xy;
  float x=xy.x,y=xy.y;
  float fork=step(874.0,x)*step(y,659.0);
  float rear=1.0-smoothstep(294.0,395.0,x);
  float diagonal=step(457.0,x)*(1.0-fork);
  float centre=mix(551.0,432.0+0.58*(x-545.0),diagonal);
  centre=mix(532.0,centre,1.0-fork);
  float distance=abs(y-centre);
  float amplitude=1.0-smoothstep(mix(40.0,85.0,rear),mix(115.0,144.0,rear),distance);
  float slope=mix(0.25,0.46,diagonal);
  float cycle=(x+distance*slope+0.045*abs(p.z))/mix(12.4,10.5,fork);
  float widths=mix(0.16,0.58,amplitude);
  float beam=rules(cycle,widths);
  float crossing=rules((x-distance*slope*0.8)/11.5,0.41);
  beam=max(beam,crossing*(1.0-smoothstep(1.0,38.0,distance)));
  float fade=1.0-smoothstep(601.0,638.0,y);
  fade*=smoothstep(329.0,386.0,y)*smoothstep(31.0,108.0,x);
  float aero=smoothstep(467.0,504.0,x)*(1.0-fork);
  float sweep=1.0-smoothstep(671.0,699.0,y);
  float band=mix(fade,sweep*smoothstep(318.0,386.0,y),aero);
  vec3 teal=mix(vec3(0.008,0.80,0.65),vec3(0.002,0.27,0.51),smoothstep(310.0,697.0,y));
  rgb=mix(rgb,teal,beam*band);
  float cap=ink(777.0-0.081*x-y);
  rgb=mix(rgb,vec3(0.006,0.011,0.014),cap);
  rough=mix(0.26,0.38,cap);
}
`,
  elena:`
// Oval whorls are individually positioned at tube ends and junctions.
// The anisotropic ripple permits nested ridges without crossing contours.
vec3 whorl(vec3 ground,vec2 p,vec2 centre,vec2 scaleXY,float angle,vec3 tint){
  float c=cos(angle),s=sin(angle);
  vec2 q=mat2(c,s,-s,c)*(p-centre)/scaleXY;
  q.y+=0.07*sin(q.x*6.0)+0.11*sin(q.x*3.1+q.y*1.7);
  q.x+=0.13*sin(3.7*q.y+0.5);
  float d=length(q);
  float ridges=rules(11.0*d,0.42);
  float printMask=ink(d-1.0)*mix(1.0,ridges,smoothstep(0.13,0.38,d));
  return mix(ground,tint,printMask*0.95);
}
void coat(in vec3 p,inout vec3 rgb,inout float rough,inout float metal){
  vec2 uv=p.xy;
  vec3 pink=vec3(1.0,0.045,0.31);
  vec3 sky=vec3(0.005,0.50,0.88);
  vec3 violet=vec3(0.20,0.025,0.72);
  vec3 mint=vec3(0.012,0.89,0.58);
  vec3 yellow=vec3(1.0,0.62,0.018);
  rgb=mix(rgb,vec3(0.67,0.92,0.74),(1.0-smoothstep(25.0,464.0,p.x)));
  rgb=mix(rgb,vec3(0.88,0.73,0.96),(1.0-smoothstep(350.0,745.0,p.x))*smoothstep(505.0,746.0,p.y));
  rgb=mix(rgb,vec3(0.53,0.56,0.96),smoothstep(513.0,858.0,p.y)*smoothstep(550.0,740.0,p.x));
  rgb=mix(rgb,vec3(1.0,0.87,0.16),smoothstep(859.0,912.0,p.x)*(1.0-smoothstep(480.0,643.0,p.y)));
  rgb=whorl(rgb,uv,vec2(264,705),vec2(57,61),0.58,pink);
  rgb=whorl(rgb,uv,vec2(297,619),vec2(66,42),0.95,sky);
  rgb=whorl(rgb,uv,vec2(338,499),vec2(51,121),-0.28,pink);
  rgb=whorl(rgb,uv,vec2(360,420),vec2(39,77),-0.05,yellow);
  rgb=whorl(rgb,uv,vec2(91,426),vec2(88,48),-0.62,mint);
  rgb=whorl(rgb,uv,vec2(171,502),vec2(59,58),0.43,violet);
  rgb=whorl(rgb,uv,vec2(263,294),vec2(56,88),0.79,yellow);
  rgb=whorl(rgb,uv,vec2(180,306),vec2(78,56),0.5,pink);
  rgb=whorl(rgb,uv,vec2(451,796),vec2(68,53),0.5,yellow);
  rgb=whorl(rgb,uv,vec2(561,786),vec2(84,64),0.23,pink);
  rgb=whorl(rgb,uv,vec2(693,811),vec2(74,58),0.7,sky);
  rgb=whorl(rgb,uv,vec2(799,764),vec2(56,56),0.1,yellow);
  rgb=whorl(rgb,uv,vec2(749,703),vec2(48,61),0.32,mint);
  rgb=whorl(rgb,uv,vec2(872,622),vec2(50,50),0.62,violet);
  rgb=whorl(rgb,uv,vec2(915,517),vec2(48,108),-0.29,sky);
  rgb=whorl(rgb,uv,vec2(957,409),vec2(53,63),-0.4,pink);
  // The pale cyan strip behind the wordmark keeps the dark type legible.
  float axis=p.x-395.0-0.86*(p.y-268.0);
  float strip=ink(abs(axis)-47.0)*smoothstep(342.0,407.0,p.y)*(1.0-smoothstep(623.0,675.0,p.y));
  rgb=mix(rgb,vec3(0.41,0.87,0.99),strip*0.76);
  rgb=whorl(rgb,uv,vec2(440,383),vec2(63,49),-1.08,violet);
  rgb=whorl(rgb,uv,vec2(647,515),vec2(45,87),-0.53,yellow);
  rough=0.28;
  metal=0.21;
}
`,
  vb77:`
float tileSeed(vec2 p){
  vec3 q=fract(p.xyx*vec3(0.1031,0.11369,0.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
void coat(in vec3 p,inout vec3 rgb,inout float rough,inout float metal){
  // Mirror squares run parallel to each tube rather than the ground.
  float along=dot(p.xy-vec2(428.0,263.0),vec2(0.676,0.737));
  float across=dot(p.xy-vec2(428.0,263.0),vec2(-0.737,0.676));
  float mainTube=step(460.0,p.x)*step(p.y,682.0)*step(abs(across),61.0);
  float top=step(702.0,p.y);
  vec2 coords=mix(vec2(p.x+p.y,p.y-p.x)*0.7071,
      vec2(p.x+0.14*p.y,p.y-0.14*p.x),top);
  coords=mix(coords,vec2(along,across),mainTube);
  vec2 unit=coords/9.8;
  vec2 cell=floor(unit);
  float noise=tileSeed(cell);
  float feather=tileSeed(cell+437.0);
  float density=mix(0.044,0.0,smoothstep(240.0,414.0,p.x));
  density=mix(density,smoothstep(350.0,361.0,p.x)*(1.0-smoothstep(560.0,571.0,p.x)),top);
  density=mix(density,smoothstep(83.0,210.0,along)*(1.0-smoothstep(506.0,524.0,along)),mainTube);
  float mask=step(feather, density);
  float foil=mask*rules(unit.x,0.933)*rules(unit.y,0.933);
  vec3 base=mix(vec3(0.019,0.032,0.076),rgb,smoothstep(412.0,712.0,p.x));
  float glint=pow(max(0.0,cos(14.0*normalize(vViewPosition).x+42.0*noise)),24.0);
  float value=mix(0.31,0.94,noise)+0.58*glint;
  rgb=mix(base,vec3(value)*vec3(0.97,0.99,1.0),foil);
  rough=mix(0.39,0.16,foil);
  metal=mix(0.35,0.67,foil);
}
`,
  dtswiss:`
void coat(in vec3 p,inout vec3 rgb,inout float rough,inout float metal){
  // Lower fork: two offset columns of warm, satin gold.
  vec2 uv=p.xy-vec2(1062.0,338.0);
  vec2 fork=vec2(dot(uv,vec2(0.884,0.467)),dot(uv,vec2(-0.467,0.884)));
  float leg=ink(927.0-p.x)*ink(fork.y-214.0)*ink(26.0-fork.y);
  float column=ink(fork.x+6.0);
  float row=rules(fork.y/39.0,0.5);
  float gold=leg*mix(row,1.0-row,column);
  gold=max(gold,ink(abs(fork.y-222.0)-2.4)*ink(925.0-p.x));
  // Narrow race stripes on the stay, head junction and cockpit end.
  vec2 top=vec2(p.x,p.y-0.14*p.x);
  gold=max(gold,ink(abs(top.y-697.0)-2.0)*ink(abs(top.x-729.0)-52.0));
  gold=max(gold,ink(abs(top.y-703.0)-1.4)*ink(abs(top.x-730.0)-51.0));
  float stay=(p.x+p.y)*0.707;
  gold=max(gold,ink(abs(stay-382.0)-4.0)*ink(254.0-p.x));
  gold=max(gold,ink(abs(stay-396.0)-2.0)*ink(254.0-p.x));
  float collar=ink(abs(p.y-714.0)-2.25)*ink(792.0-p.x);
  gold=max(gold,collar);
  rgb=mix(rgb,vec3(0.95,0.71,0.30),gold);
  rough=mix(0.29,0.24,gold);
  metal=mix(0.48,0.68,gold);
}
`
};

const active=new WeakMap();
export function specialPaint(material,id,model){
  const current=active.get(material);
  if(!Object.hasOwn(finishes,id)){
    if(current){
      material.onBeforeCompile=current.compile;
      material.customProgramCacheKey=current.cacheKey;
      active.delete(material);
      material.needsUpdate=true;
    }
    return;
  }
  if(current?.id===id && current.model===model)return;
  const compile=current?.compile||material.onBeforeCompile;
  const cacheKey=current?.cacheKey||material.customProgramCacheKey;
  const prefix=current?.prefix||cacheKey.call(material);
  const inverse=new Matrix4();
  active.set(material,{id,compile,cacheKey,prefix,model});
  material.customProgramCacheKey=()=>prefix+':finish:'+id;
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    shader.uniforms.finishRoot={
      get value(){return model?inverse.copy(model.matrixWorld).invert():inverse}
    };
    shader.vertexShader='varying vec3 frameMM;\nuniform mat4 finishRoot;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nframeMM=1000.0*(finishRoot*modelMatrix*vec4(transformed,1.0)).xyz;'
    );
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',
      common+finishes[id]+'\nvoid main() {').replace('#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\ncoat(frameMM,diffuseColor.rgb,roughnessFactor,metalnessFactor);'
    );
  };
  material.needsUpdate=true;
}

// The ray pass evaluates the same procedural paint at the world-space hit.
// Estimate a pixel footprint explicitly; derivatives inside divergent paths
// are undefined and would break the fine stripes on secondary rays.
export function rayCoat(id){
  if(!Object.hasOwn(finishes,id))return 'void coat(vec3 p,inout vec3 c,inout float r,inout float m){}';
  return (common+finishes[id])
    .replace('varying vec3 frameMM;', 'vec3 vViewPosition;')
    .replace('fwidth(distanceToEdge)','0.45')
    .replace('fwidth(cycles)','0.055');
}
