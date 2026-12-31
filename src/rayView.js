import * as T from 'three';
import {packBike} from './rayGeometry.js';
import {screenVertex,displayFragment,rayFragment} from './rayShader.js';

function halton(n,base){
  let f=1,v=0;
  while(n){f/=base;v+=f*(n%base);n=Math.floor(n/base)}
  return v;
}
const uniformMap=values=>Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]));

export function createRayView(renderer,model,camera,report,fail){
  const gl=renderer.getContext();
  const floatOK=renderer.extensions.has('EXT_color_buffer_float');
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:screenVertex,fragmentShader:displayFragment,
    uniforms:{image:{value:null}},depthTest:false,depthWrite:false
  }));
  screen.frustumCulled=false;
  const display=screen.material;
  let data,shader,targets,frame,timer,fence;
  function cancel(){
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if(fence)gl.deleteSync(fence);
    fence=null;
    display.uniforms.image.value=null;
  }
  function release(){
    cancel();
    if(targets)for(const target of targets)target.dispose();
    shader?.dispose();data?.dispose();
    targets=shader=data=null;
  }
  function present(){
    if(!display.uniforms.image.value)return false;
    screen.material=display;
    renderer.render(screen,camera);
    return true;
  }
  function build({paint,ink}){
    if(renderer.capabilities.maxTextureSize<4096)throw new Error('Texture size limit');
    data=packBike(model);
    const uniforms=uniformMap({
      bike:data.tree,normals:data.normals,colors:data.colors,surface:data.surface,
      atlas:data.atlas,logoRect:data.logoRect,logoInk:ink.clone(),
      invSize:new T.Vector2(),jitter:new T.Vector2(),cameraWorld:camera.matrixWorld,
      invProjection:camera.projectionMatrixInverse,invRoot:model.matrixWorld.clone().invert(),
      previous:null,iteration:0,dark:false
    });
    shader=new T.ShaderMaterial({
      uniforms,vertexShader:screenVertex,fragmentShader:rayFragment(paint),
      toneMapped:false,depthTest:false,depthWrite:false
    });
    targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{
      type:floatOK?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false
    }));
  }
  function guarded(task){
    try{task()}catch(e){release();fail(e)}
  }
  function run(options){
    if(!data)build(options);
    const {quality:q,dark}=options;
    const {clientWidth:w,clientHeight:h}=renderer.domElement;
    const limit=[.9,1.65,2.8][q]*1e6;
    const ratio=Math.min([1,1.5,2][q],Math.max(1,devicePixelRatio),Math.sqrt(limit/(w*h)),
      renderer.capabilities.maxTextureSize/Math.max(w,h));
    const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
    const samples=[8,16,32][q];
    const cols=Math.ceil(width/352),rows=Math.ceil(height/256),tiles=cols*rows;
    const u=shader.uniforms;
    for(const target of targets)target.setSize(width,height);
    u.invSize.value.set(1/width,1/height);
    u.dark.value=dark;
    let iteration=0,tile=0;
    const next=()=>{frame=requestAnimationFrame(()=>guarded(step))};
    function step(){
      // Don't queue lots of expensive draws if the GPU is already busy.
      if(fence){
        const status=gl.clientWaitSync(fence,0,0);
        if(status===gl.TIMEOUT_EXPIRED){next();return}
        gl.deleteSync(fence);fence=null;
        if(status===gl.WAIT_FAILED)throw new Error('GPU sync lost');
        if(tile===tiles){
          display.uniforms.image.value=targets[iteration%2].texture;
          present();
          iteration++;tile=0;
          report(iteration,samples,0,data.triangles);
          if(iteration===samples)return;
        }
      }
      const current=targets[iteration%2];
      const x=tile%cols,y=Math.floor(tile/cols);
      current.scissor.set(x*352,y*256,Math.min(width-x*352,352),Math.min(height-y*256,256));
      current.scissorTest=true;
      u.previous.value=targets[1-iteration%2].texture;
      u.iteration.value=iteration;
      u.jitter.value.set(halton(iteration+1,2)-.5,halton(iteration+1,3)-.5);
      screen.material=shader;
      const original=renderer.debug.onShaderError;
      let error;
      renderer.debug.onShaderError=(ctx,program,vs,fs)=>{error=ctx.getShaderInfoLog(fs)||ctx.getProgramInfoLog(program)||'Shader failed'};
      try{
        renderer.setRenderTarget(current);
        renderer.render(screen,camera);
      }finally{
        renderer.setRenderTarget(null);
        renderer.debug.onShaderError=original;
      }
      if(error)throw new Error(error);
      if(!iteration&&!tile&&gl.getError()!==gl.NO_ERROR)throw new Error('WebGL ray buffers unavailable');
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(!fence)throw new Error('GPU unavailable');
      gl.flush();
      report(iteration,samples,tile/tiles,data.triangles);
      tile++;
      next();
    }
    next();
  }
  function start(options){
    cancel();
    report(0,0);
    timer=setTimeout(()=>guarded(()=>run(options)),data?45:180);
  }
  return {start,cancel,release,present};
}
