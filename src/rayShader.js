import {BVHShaderGLSL} from 'three-mesh-bvh';
import {rayCoat} from './special.js';

export const screenVertex=/* glsl */`
varying vec2 screenUV;
void main(){
  screenUV=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`;

export const displayFragment=/* glsl */`
uniform sampler2D image;
varying vec2 screenUV;
void main(){
  vec3 radiance=texture2D(image,screenUV).rgb;
  gl_FragColor=vec4(4.*radiance*radiance,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Whitted-style tracing. Primary, shadow and secondary rays all intersect
// the world-space triangle mesh. The studio floor is an analytic plane.
export function rayFragment(paint){
  const finish=rayCoat(paint);
  return /* glsl */`
  precision highp usampler2D;
  #define BVH_STACK_DEPTH 44
  #define TRI_INTERSECT_EPSILON 0.0000007
  ${BVHShaderGLSL.bvh_struct_definitions}
  ${BVHShaderGLSL.common_functions}
  ${BVHShaderGLSL.bvh_ray_functions}
  ${finish}
  uniform BVH bike;
  uniform sampler2D normals,colors,surface,atlas,previous;
  uniform vec4 logoRect;
  uniform vec3 logoInk;
  uniform vec2 invSize,jitter;
  uniform mat4 cameraWorld,invProjection,invRoot;
  uniform int iteration;
  uniform bool dark;
  varying vec2 screenUV;

  vec3 backdrop(vec3 d){
    float a=smoothstep(-.065,.22,d.y);
    return dark?mix(vec3(.051,.066,.089),vec3(.006,.009,.015),a):
      mix(vec3(.97,1.,1.04),vec3(.27,.305,.36),a);
  }
  // Distant luminous panels in studio space, integrated over a rough lobe.
  vec3 environment(vec3 d,float rough){
    float w=rough*rough;
    float overhead=smoothstep(.79-w*.28,.84+w*.12,d.y);
    float edge=smoothstep(.75-.16*w,.80+w*.1,abs(d.x))*
               (1.-smoothstep(.12,.22+w*.26,abs(d.z-.16)));
    float strip=exp(-abs(d.y-.35)*13.)*smoothstep(.5,.95,-d.z);
    return mix(vec3(.14,.16,.21),vec3(.60,.67,.76),.5+.5*d.y)
      +overhead*vec3(3.2,3.35,3.55)+edge*vec3(3.2,3.12,3.)+strip*vec3(4.,4.7,5.);
  }
  vec3 spread(vec3 axis,float width,vec2 u){
    vec3 tangent=normalize(cross(axis,abs(axis.y)<.98?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 bitangent=cross(axis,tangent);
    return normalize(axis+width*sqrt(u.x)*(cos(6.2831853*u.y)*tangent+sin(6.2831853*u.y)*bitangent));
  }
  float highlight(vec3 reflection,vec3 axis,float rough){
    float spread=.048+.6*rough*rough;
    return exp((dot(reflection,axis)-1.)/(spread*spread))*.018/(.004+spread*spread);
  }
  // Quasi-random lens and area-light samples, shifted per pixel.
  vec4 sequence(){
    vec3 q=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    vec4 offset=fract((q.xxyz+q.yzzx)*q.zyxy);
    return fract(float(iteration)*vec4(.754877666,.569840296,.41421356,.618033988)+offset);
  }

  void main(){
    vec2 uv=screenUV+invSize*jitter;
    vec3 origin,d;
    ndcToCameraRay(2.*uv-1.,cameraWorld,invProjection,origin,d);
    d=normalize(d);
    vec3 radiance=vec3(0.),weight=vec3(1.);
    vec3 key=normalize(vec3(-.51,1.,.57));
    vec3 rim=normalize(vec3(.68,.62,-.83));
    vec3 fill=normalize(vec3(.8,.25,.7));
    vec4 seq=sequence();
    const float EPS=.000035;
    int bounce=0;
    // Allow for alpha cut-outs on brake and transmission decals.
    for(int pass=0;pass<5;pass++){
      uvec4 ids=uvec4(0);
      vec3 face=vec3(0.),bary=vec3(0.);
      float side=0.,dist=1e8;
      bool hit=bvhIntersectFirstHit(bike,origin,d,ids,face,bary,side,dist);
      float plane=d.y<-.00001?(-.0008-origin.y)/d.y:-1.;
      bool ground=plane>0. && (!hit||plane<dist);
      if(!ground&&!hit){
        radiance+=weight*(bounce==0?backdrop(d):environment(d,.25));
        break;
      }
      vec3 p=origin+(ground?plane:dist)*d;
      vec3 n,base;
      float metal,rough;
      if(ground){
        n=vec3(0.,1.,0.);face=n;
        base=backdrop(d);metal=0.;rough=.19;
      }else{
        vec4 packedN=textureSampleBarycoord(normals,bary,ids.xyz);
        vec4 paint=textureSampleBarycoord(colors,bary,ids.xyz);
        vec4 panel=textureSampleBarycoord(surface,bary,ids.xyz);
        n=dot(packedN.xyz,packedN.xyz)>.00001?normalize(packedN.xyz):face;
        if(dot(n,face)<0.)n=-n;
        if(dot(n,d)>=0.)n=face;
        base=paint.rgb;rough=clamp(paint.w,.085,1.);metal=clamp(packedN.w,0.,1.);
        int kind=int(panel.z+.5);
        if(panel.w>.5){
          ${finish.includes('vViewPosition')?'vViewPosition=-d;':''}
          coat(1000.*(invRoot*vec4(p,1.)).xyz,base,rough,metal);
        }
        if(kind==1||kind==4){
          vec4 decal=textureLod(atlas,panel.xy,0.);
          if(kind==4&&decal.a<.42){origin=p+d*EPS;continue;}
          base*=decal.rgb;
        }else if(kind==2||kind==3){
          float logo=textureLod(atlas,clamp(panel.xy,logoRect.xy,logoRect.zw),0.).r;
          base=mix(base,kind==2?logoInk:vec3(.924),smoothstep(.1,.65,logo));
        }
      }
      vec3 start=p+face*EPS;
      vec3 L=spread(key,.175,seq.xy);
      float visibility=1.;
      if(dot(n,L)>0. && (!ground||length(p.xz-vec2(.5,0.))<2.8)){
        if(bvhIntersectFirstHit(bike,start,L,ids,face,bary,side,dist))visibility=0.;
      }
      vec3 refl=reflect(d,n);
      float cosine=clamp(dot(n,-d),0.,1.);
      vec3 fresnel=mix(mix(vec3(.04),base,metal),vec3(.86),pow(1.-cosine,5.));
      if(ground){
        float reflectance=(dark?.53:.56)*(.48+.52*pow(1.-cosine,2.));
        float fade=exp(-.68*length(p.xz-vec2(.51,0.)));
        float strength=reflectance*fade;
        vec3 diffuse=base*(.99-.28*fade)*(1.-.34*(1.-visibility));
        radiance+=weight*diffuse*(1.-strength);
        weight*=strength;
        if(strength<.001)break;
      }else{
        vec3 diffuse=base*(1.-metal)*(
          vec3(.34,.37,.43)*(.92+.3*n.y)+vec3(.79,.746,.71)*max(0.,dot(n,key))*visibility+
          vec3(.3,.36,.45)*max(0.,dot(n,rim))+vec3(.23,.245,.26)*max(0.,dot(n,fill)));
        vec3 spec=fresnel*(vec3(1.1,1.06,1.)*highlight(refl,key,rough)*visibility+
            vec3(1.38,1.58,1.83)*highlight(refl,rim,rough)+vec3(.61)*highlight(refl,fill,rough));
        radiance+=weight*(diffuse*(1.-fresnel)+spec);
        weight*=fresnel*(1.-.64*rough);
      }
      if(bounce==1){
        radiance+=weight*environment(refl,rough);
        break;
      }
      origin=start;
      d=spread(refl,(ground?.021:.55*rough*rough),seq.zw);
      if(dot(n,d)<=0.)d=refl;
      seq=fract(seq.wxyz+.37);
      bounce++;
    }
    vec3 average=clamp(radiance,0.,4.);
    if(iteration>0){
      vec3 prev=texture2D(previous,screenUV).rgb;
      average=mix(4.*prev*prev,average,1./(float(iteration)+1.));
    }
    // Square-root encoding preserves dark details on RGBA8-only hardware.
    gl_FragColor=vec4(.5*sqrt(average),1.);
  }`;
}
