import * as T from 'three';

const vertexShader=/* glsl */`
  uniform mat4 mirrorVP;
  varying vec3 floorPoint;
  varying vec4 reflection;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.0);
    floorPoint=world.xyz;
    reflection=mirrorVP*world;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`;

const fragmentShader=/* glsl */`
  uniform bool tunnel;
  uniform float gloss, axle;
  uniform sampler2D reflected;
  uniform vec2 resolution;
  varying vec3 floorPoint;
  varying vec4 reflection;

  // Each layer uses premultiplied colour until the final tone mapping.
  void over(inout vec4 base,vec3 colour,float a){
    base=base*(1.0-a)+vec4(colour*a,a);
  }
  float marks(float coordinate,float stepSize){
    float t=coordinate/stepSize;
    float dist=abs(fract(t+.5)-.5);
    float width=max(fwidth(t),.00001);
    return (1.0-smoothstep(.12,1.12,dist/width))*(1.0-smoothstep(.16,.50,width));
  }
  void main(){
    vec2 p=floorPoint.xz;
    vec2 centered=p-vec2(axle*.5,0.0);
    vec3 eye=cameraPosition-floorPoint;
    float radius=length(centered*vec2(.72,1.0));
    float coverage=1.0-smoothstep(1.2,4.3,radius);
    float facing=clamp(eye.y/length(eye),0.0,1.0);
    float fresnel=pow(1.0-facing,3.0);
    vec4 surface=vec4(0.0);
    float occlusion=exp(-dot(centered*vec2(1.65,5.5),centered*vec2(1.65,5.5)));
    over(surface,vec3(.002,.004,.008),occlusion*(tunnel?.20:.043));
    if(tunnel){
      // The ruler and grid share the axle origin. Derivatives fade the fine
      // subdivisions out towards the horizon instead of aliasing.
      float guide=abs(p.y)-.375;
      float aa=max(fwidth(guide),.00001);
      float ruler=1.0-smoothstep(.12,1.3,abs(guide)/aa);
      float minor=max(marks(p.x,.10),marks(p.y,.10));
      float major=max(marks(p.x,.50),marks(p.y,.50));
      float tick=marks(p.x,.05)*(1.0-smoothstep(.007,.020,abs(guide)));
      float extent=1.0-smoothstep(1.0,1.8,abs(centered.x));
      float opacity=.052*minor+.085*major+extent*(.27*ruler+.22*tick);
      over(surface,vec3(.083,.46,.65),opacity*coverage);
    }
    if(gloss>0.0 && reflection.w>0.0){
      vec2 uv=(reflection.xy/reflection.w)*.5+.5;
      // The longer the ray beyond the specular bounce, the wider the
      // footprint on the rough floor. Approximate the vertical travel by
      // intersecting the reflected ray with the bicycle's centre plane.
      vec2 foot=vec2(clamp(p.x,0.0,axle),0.0);
      float height=length(p-foot)*eye.y/max(.08,max(.58*eye.y,length(cameraPosition.xz-foot)));
      float spread=mix(.0046,.0018,gloss)+height*mix(.068,.036,gloss);
      float lod=clamp(log2(max(1.0,spread*resolution.y)),0.0,5.0);
      vec2 blur=vec2(0.0,.86*spread);
      vec4 echo=.50*textureLod(reflected,uv,lod)
               +.25*textureLod(reflected,uv+blur,lod)
               +.25*textureLod(reflected,uv-blur,lod);
      // The texture was cleared to transparent black. Keep the fractional
      // silhouette from its mip chain, including thin spokes and tread.
      vec3 colour=echo.rgb/max(echo.a,.0001);
      if(tunnel)colour*=vec3(.74,.94,1.08);
      float intensity=(tunnel?.60:.39)*gloss*(.66+.34*fresnel);
      float fade=exp(-height*(tunnel?4.2:6.2))*coverage;
      over(surface,colour,intensity*fade*echo.a);
    }
    gl_FragColor=vec4(surface.rgb/max(.0001,surface.a),surface.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFloor(renderer,scene,model){
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(1,1,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  });
  target.texture.name='Brushed floor / planar reflection';
  const uniforms={
    tunnel:{value:false},gloss:{value:0},axle:{value:1},
    reflected:{value:target.texture},resolution:{value:new T.Vector2()},
    mirrorVP:{value:new T.Matrix4()}
  };
  const surface=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader,fragmentShader,uniforms
  });
  const object=new T.Mesh(new T.PlaneGeometry(32,32),surface);
  object.name='Studio floor';
  object.rotation.x=-Math.PI/2;
  object.position.y=-.004;
  object.renderOrder=-5;
  const aim=new T.Vector3(),size=new T.Vector2(),clearColour=new T.Color();
  const bounds=new T.Box3(new T.Vector3(-.42,-.005,-.45),new T.Vector3());
  const frustum=new T.Frustum();

  function prepare(camera,{quality,tunnel,fast,bare}){
    const floorY=object.position.y;
    object.visible=!bare && camera.position.y>.005;
    uniforms.gloss.value=0;
    if(!object.visible)return;
    const axle=uniforms.axle.value=model.children[7].position.x;
    uniforms.tunnel.value=tunnel;
    if(fast||quality<1)return;

    // Reflect the optical axis and up vector across y = floorY. All bicycle
    // parts lie above this plane, so no oblique near-plane clipping is needed.
    camera.getWorldDirection(aim);
    aim.y*=-1;
    mirror.position.copy(camera.position);
    mirror.position.y=2*floorY-camera.position.y;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirror.up.y*=-1;
    mirror.lookAt(aim.add(mirror.position));
    mirror.near=camera.near;
    mirror.far=camera.far;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.updateMatrixWorld();
    const vp=uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    bounds.max.set(axle+.43,1.30,.45);
    if(!frustum.setFromProjectionMatrix(vp).intersectsBox(bounds))return;

    renderer.getDrawingBufferSize(size);
    const scale=Math.min(1,(quality===2?1152:640)/Math.max(size.x,size.y));
    size.multiplyScalar(scale).round().max(new T.Vector2(1,1));
    target.setSize(size.x,size.y);
    uniforms.resolution.value.copy(size);

    const before=renderer.getRenderTarget();
    const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const {autoUpdate,needsUpdate}=renderer.shadowMap;
    const xr=renderer.xr.enabled,background=scene.background,alpha=renderer.getClearAlpha();
    renderer.getClearColor(clearColour);
    const hidden=[];
    try{
      for(const child of scene.children){
        if(child!==model&&!child.isLight&&child.visible){
          hidden.push(child);
          child.visible=false;
        }
      }
      scene.background=null;
      renderer.xr.enabled=false;
      renderer.shadowMap.autoUpdate=false;
      renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000,0);
      renderer.state.buffers.depth.setMask(true);
      if(!renderer.autoClear)renderer.clear();
      renderer.render(scene,mirror);
      uniforms.gloss.value=quality===2?1:.52;
    }finally{
      renderer.setRenderTarget(before,face,level);
      renderer.setClearColor(clearColour,alpha);
      renderer.shadowMap.autoUpdate=autoUpdate;
      renderer.shadowMap.needsUpdate=needsUpdate;
      renderer.xr.enabled=xr;
      scene.background=background;
      for(const child of hidden)child.visible=true;
    }
  }
  function dispose(){
    target.dispose();surface.dispose();object.geometry.dispose();
  }
  return {object,prepare,dispose};
}
