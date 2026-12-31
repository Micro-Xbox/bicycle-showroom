import * as T from 'three';

const {clamp,lerp,smoothstep}=T.MathUtils;
const fract=x=>x-Math.floor(x);

// A geometric smoke-rake illustration, independent of the force estimate.
// Distances are metres. Use the same axle heights and tilt as the viewer.
function guides(bike,front,rear){
  const wb=bike.wb/1000;
  const bx=Math.sqrt(bike.stay**2-bike.drop**2)/1000;
  const by=lerp(rear,front,bx/wb)-bike.drop/1000;
  const hx=bx+bike.reach/1000,hy=by+bike.stack/1000;
  const seat=bike.seat/1000,angle=bike.seatAngle*Math.PI/180;
  const sx=bx-seat*Math.cos(angle),sy=by+seat*Math.sin(angle);
  const saddle=bike.mtb?.89:.985;
  const tx=bike.tt?.247:sx-(saddle-sy)/Math.tan(angle);
  const tubes=[];
  function add(x,y,u,v,r,w=.135){
    const dx=u-x,dy=v-y;
    tubes.push({x,y,dx,dy,k:1/(dx*dx+dy*dy),r2:r*r,w2:w*w});
  }
  add(bx,by,hx+.026,hy-.083,bike.tt||bike.ebike?.114:.078);
  add(bx,by,tx,saddle,.085);
  add(.01,rear,sx+.03,sy-.094,.068);
  if(!bike.step)add(sx,sy-.014,hx,hy-.017,.076);
  add(tx-.113,saddle,tx+.125,saddle-.012,.089,.19);
  add(hx,hy,wb,front,bike.mtb?.103:.087,.17);
  if(bike.tt){
    add(hx-.04,hy+.147,hx+.398,hy+.265,.126,.225);
    add(hx,hy+.012,hx+.21,hy+.029,.072,.216);
    if((bike.base||bike.id)==='speedmax')add(-.034,1.054,.149,1.035,.079);
  }else{
    add(hx+.04,hy+.045,hx+(bike.flat?.09:.211),hy+.066,.088,bike.flat?.40:.22);
  }
  return tubes;
}

function fill(geometry,params){
  const {bike,frontRadius:front=.338,rearRadius:rear=.338,
    frontDepth=62,rearDepth=62,yaw=0,quality=1}=params;
  const level=clamp(Math.round(quality),0,2);
  const main=[15,19,23][level], lanes=[32,48,68][level], n=[112,160,224][level];
  const verts=lanes*(n+1)*2;
  const attr=(name,size)=>{
    let a=geometry.getAttribute(name);
    if(!a){
      a=new T.BufferAttribute(new Float32Array(verts*size),size);
      geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    }
    a.needsUpdate=true;
    return a.array;
  };
  const xyz=attr('position',3),tangent=attr('direction',3),data=attr('rake',4);
  if(!geometry.index){
    const index=new Uint16Array(lanes*n*6);
    for(let i=0,k=0;i<lanes;i++)for(let j=0;j<n;j++){
      const a=2*(i*(n+1)+j);
      index[k++]=a;index[k++]=a+1;index[k++]=a+2;
      index[k++]=a+2;index[k++]=a+1;index[k++]=a+3;
    }
    geometry.setIndex(new T.BufferAttribute(index,1));
  }
  const rad=T.MathUtils.degToRad(yaw),c=Math.cos(rad),s=Math.sin(rad);
  const wb=bike.wb/1000,half=wb*.5;
  const tubes=guides(bike,front,rear);
  const wheels=[[wb,front,frontDepth],[0,rear,rearDepth]];
  const length=4.2;
  for(let i=0;i<lanes;i++){
    const tracer=i>=main,seed=fract((i+1)*.618034),phase=seed*6.283;
    const level=tracer?fract((i+1)*.381966):((i+.44)+.11*Math.sin(7.4*i))/main;
    const h=.029+level*1.192;
    const lateral=(fract(.417+i*.754877)-.5)*(tracer?.82:.24);
    const laneStart=2*i*(n+1);
    let travel=0;
    for(let j=0;j<=n;j++){
      const u=length*(.5-j/n);
      const x=half+c*u-s*lateral,z=s*u+c*lateral;
      let up=0,out=0,energy=0;
      // Smooth transverse displacement around tyres. The deeper the rim,
      // the more smoke is diverted to either side of the wheel plane.
      for(const [cx,r,depth] of wheels){
        const rx=(x-cx)/r,ry=(h-r)/r;
        const blockage=depth===0?1:.12+.48*depth/120;
        const edge=Math.abs(ry)-.72;
        const influence=Math.exp(-1.72*rx*rx-z*z/.060);
        const lift=influence*Math.exp(-3.1*edge*edge);
        up+=ry*lift*(.067+.041*blockage);
        out+=influence*(.045+.097*blockage)*Math.exp(-1.14*ry*ry);
        energy+=lift*(.58+.24*blockage);
      }
      // Capsule guides around frame tubes, cockpit and saddle.
      for(const tube of tubes){
        const dx=x-tube.x,dy=h-tube.y;
        const t=clamp((dx*tube.dx+dy*tube.dy)*tube.k,0,1);
        const px=dx-t*tube.dx,py=dy-t*tube.dy;
        const d2=(px*px+py*py)/tube.r2+z*z/tube.w2;
        if(d2>7)continue;
        const influence=Math.exp(-d2);
        up+=py*influence*.78;
        out+=influence*.061;
        energy+=influence*.52;
      }
      // Small coherent eddies trailing the wheels and saddle. Fade the
      // perturbation downstream and constrain smoke to the tunnel floor.
      const wake=smoothstep(-x,-.16,.52)*smoothstep(x,-1.5,-.44)
        *Math.exp(-z*z/.24)*(1-smoothstep(h,1.03,1.27));
      const wave=11*u+9*h+5*lateral;
      up+=wake*(.021*Math.sin(wave)+.008*Math.sin(wave*2.7+phase));
      const lateralShift=out*Math.tanh(z/.045)+wake*.024*Math.cos(wave*.91);
      const px=x-lateralShift*s,py=h+.116*Math.tanh(up/.116)*smoothstep(h,0,.154);
      const pz=z+lateralShift*c;
      const a=laneStart+2*j;
      const speed=1+.39*Math.min(1,energy)-wake*.21;
      if(j)travel+=Math.hypot(px-xyz[3*a-6],py-xyz[3*a-5],pz-xyz[3*a-4])/speed;
      for(let k=a;k<=a+1;k++){
        xyz[3*k]=px;xyz[3*k+1]=py;xyz[3*k+2]=pz;
        data[4*k]=k===a?-1:1;
        data[4*k+1]=travel;
        data[4*k+2]=Math.min(1,energy);
        data[4*k+3]=tracer?-seed:seed;
      }
    }
    for(let j=0;j<=n;j++){
      const k=3*(laneStart+j*2),a=j?k-6:k,b=j<n?k+6:k;
      for(let q=0;q<3;q++)tangent[k+q]=tangent[k+3+q]=xyz[b+q]-xyz[a+q];
    }
  }
  geometry.computeBoundingSphere();
}

// Camera-facing triangle strips permit smooth subpixel edges on both mobile
// and desktop WebGL. Animation changes one uniform, never the geometry.
export function createFlow(){
  const uniforms={distanceTravelled:{value:0},intensity:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec3 direction;
      attribute vec4 rake;
      varying vec4 field;
      varying float fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 normal=cross(normalize(mat3(modelViewMatrix)*direction),normalize(-p.xyz));
        float width=clamp(-p.z*.0019,.003,.023);
        p.xyz+=normal/max(length(normal),.001)*rake.x*width;
        gl_Position=projectionMatrix*p;
        field=rake;
        fade=smoothstep(.04,.30,length(normal))*smoothstep(.2,1.25,-p.z)
          *smoothstep(0.,.19,rake.y);
      }`,
    fragmentShader:`
      varying vec4 field;
      varying float fade;
      uniform float distanceTravelled,intensity;
      void main(){
        float tracer=1.-step(0.,field.w);
        float seed=abs(field.w);
        float period=.69+.78*seed;
        float elapsed=distanceTravelled*(.93+.145*seed)-field.y+seed*13.;
        float tail=mod(elapsed+.007,period)-.007;
        float pulse=smoothstep(-.007,.002,tail)*exp(-max(0.,tail)*mix(10.,21.,tracer));
        float across=abs(field.x);
        float aa=max(.028,.55*fwidth(field.x));
        float w=mix(.107,.069,tracer)+.064*pulse;
        float core=(1.-smoothstep(max(0.,w-aa),w+aa,across))*min(1.,w/aa);
        float glow=exp(-across*across*5.6);
        float flux=field.z;
        float base=(.255+.15*seed+.105*flux)*(1.-tracer);
        float a=(base+pulse*.78)*(core+.165*glow);
        if(a<.002)discard;
        vec3 rgb=mix(vec3(.018,.46,.93),vec3(.005,1.,.73),smoothstep(.04,.65,flux));
        rgb=mix(rgb,vec3(1.,.76,.31),.84*smoothstep(.73,1.,flux));
        rgb=mix(rgb,vec3(.88,1.,1.),pulse*.91);
        gl_FragColor=vec4(rgb,clamp(a*intensity*fade,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const object=new T.Mesh(new T.BufferGeometry(),material);
  object.name='Wind tunnel / smoke rake';
  object.frustumCulled=false;
  let quality;
  return {
    object,
    rebuild(params){
      if(params.quality!==quality){
        quality=params.quality;
        object.geometry.dispose();
        object.geometry=new T.BufferGeometry();
      }
      fill(object.geometry,params);
    },
    update(distance){uniforms.distanceTravelled.value=distance},
    setOpacity(factor){uniforms.intensity.value=clamp(factor,0,1)},
    dispose(){object.geometry.dispose();material.dispose()}
  };
}
