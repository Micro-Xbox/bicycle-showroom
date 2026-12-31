import * as T from 'three';
import {createFlow} from './streamlines.js';

// Only the smoke moves between frames. Cache the illuminated bike AND its
// resolved depth so the animated ribbons can pass in front of and behind it.
export function createTunnel(renderer){
  const flow=createFlow(),air=new T.Scene(),quad=new T.Scene();
  air.add(flow.object);
  const uniforms={bike:{value:null},depth:{value:null}};
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthFunc:T.AlwaysDepth,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D bike,depth;
      varying vec2 vUv;
      void main(){
        vec4 object=texture2D(bike,vUv);
        vec2 p=(vUv-vec2(.52,.51))*vec2(1.54,2.36);
        float halo=exp(-2.1*dot(p,p));
        vec3 room=mix(vec3(.004,.009,.018),vec3(.041,.094,.149),halo);
        room+=vec3(.003,.014,.024)*exp(-abs(vUv.y-.31)*9.);
        gl_FragColor=vec4(object.rgb+room*(1.-object.a),1.);
        gl_FragDepth=texture2D(depth,vUv).x;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  pass.frustumCulled=false;
  quad.add(pass);
  const gl=renderer.getContext(),hdr=renderer.extensions.has('EXT_color_buffer_float');
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const count=Array.from(samples).find(n=>n>0&&n<=4)||0;
  let target=null;
  function release(){
    target?.dispose();target=null;
    uniforms.bike.value=uniforms.depth.value=null;
  }
  function draw(camera){
    if(!target)return;
    renderer.render(quad,camera);
    if(flow.object.visible){
      renderer.autoClear=false;
      try{renderer.render(air,camera)}finally{renderer.autoClear=true}
    }
  }
  return {
    flow,draw,release,
    capture(scene,camera,fast){
      const {width,height}=renderer.domElement;
      const samples=fast?0:count;
      if(!target||target.width!==width||target.height!==height||target.samples!==samples){
        release();
        target=new T.WebGLRenderTarget(width,height,{
          type:hdr?T.HalfFloatType:T.UnsignedByteType,samples,
          depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)
        });
        uniforms.bike.value=target.texture;uniforms.depth.value=target.depthTexture;
      }
      renderer.setRenderTarget(target);
      try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
      draw(camera);
    }
  };
}
