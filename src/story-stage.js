/* Story lighting, staged scenery and physical focus. Nothing is attached to the
   angler's camera. All three sets share lake metres and the existing reflections. */
function createMoonStage({T,renderer:R,scene,camera,U,sunLight,hemi,mode,finish}){
  const group=new T.Group(),sets=new T.Group();
  group.name='Moon Tide';group.add(sets);scene.add(group);
  const reel=U.uReel.value,light=U.uReelSun.value;
  const loader=new T.TextureLoader(),gl=new T.GLTFLoader(),assets=new Set();
  let gone=false,clock=0,shot=-1,dawn=0,storm=0,flash=0;
  const intro=mode==='intro',ending=mode==='ending',invite=mode==='invite';
  function own(v){assets.add(v);return v;}
  function tex(url){
    const a=own(loader.load(url));
    a.wrapS=a.wrapT=T.RepeatWrapping;
    return a;
  }
  U.uReelMoon.value=tex('moon.jpg');
  const timber=tex('models/home/wood_plank_wall_diff.jpg');
  timber.encoding=T.sRGBEncoding;
  const grain=tex('models/home/wood_plank_wall_nor.jpg');
  const plank=tex('models/home/dark_wood_diff.jpg');
  plank.encoding=T.sRGBEncoding;
  const iron=tex('models/home/roof_planks_rough.jpg');
  const crane=new T.Group();crane.position.set(12,0,-99);crane.rotation.y=-Math.atan2(12,99);
  group.add(crane);
  const loadSet=(name,parent,x,y,z)=>{
    gl.load('models/story/'+name+'.glb',g=>{
      const o=g.scene;
      o.traverse(m=>{
        if(!m.isMesh)return;
        const a=m.material;
        if(gone){a.dispose();m.geometry.dispose();return;}
        own(a);own(m.geometry);m.receiveShadow=true;
        if(a.name==='WarmGlass'){
          a.emissive.setHex(0xff8e34);a.emissiveIntensity=1.85;
        }else if(['Cedar','Pitch'].includes(a.name)){
          a.map=a.name==='Cedar'?timber:plank;a.normalMap=grain;
          a.normalScale.set(.65,.65);a.roughness=.71;
        }else if(a.name==='Tin'||a.name==='Bronze'||a.name==='Slate'){
          a.roughnessMap=iron;a.roughness=.78;a.metalness=.47;
        }
      });
      if(!gone){o.position.set(x,y,z);parent.add(o);}
    },undefined,()=>console.warn('Missing story set',name));
  };
  if(!invite){
    loadSet('quay',sets,0,0,0);
    loadSet('inlet',sets,.25,0,6.9);
    if(ending)loadSet('hoist',crane,0,0,0);
  }
  const ports=new T.PointLight(0xff923e,0,6.5,1.8);
  ports.position.set(.4,2.49,5.25);group.add(ports);
  const rim=new T.DirectionalLight(0x8ccfff,1.27);
  rim.position.set(-2,.79,-1);group.add(rim);
  const optics=storyLens(T,R,camera);
  const tide=ending?storyBreakingWave(T,crane,own):null;
  const air=storyMist(T,group,own);
  const wash=!intro?storyWash(T,group,own,U):null;
  const practical=ending?storyPractical(T,group,own,plank,crane):null;
  const p=new T.Vector3(),look=new T.Vector3(),focus=new T.Vector3();
  const cool=new T.Color(0xb4dbff),warm=new T.Color(0xffc175);
  const cSun=new T.Color(),cSky=new T.Color(),cBounce=new T.Color();
  const mix=(a,b,x)=>a+(b-a)*x;
  const pulse=(time,at)=>Math.exp(-Math.max(0,time-at)*8)*(time>=at?1:0);
  const rack=new T.Vector2();
  function update(i,t,dt,eye,target,k,cast){
    if(gone)return;
    clock+=dt;
    const cut=i!==shot;shot=i;
    if(eye){p.copy(eye);look.copy(target);}
    else{camera.getWorldPosition(p);camera.getWorldDirection(look);look.multiplyScalar(i===2?.77:i===3?.44:i===4?.34:4).add(p);}
    storm=ending&&i>=11&&i<=13?1:0;
    flash=storm?Math.min(1,i===11?pulse(t,6.19)+pulse(t,6.48)*.68:i===12?pulse(t,3)+pulse(t,8.08):pulse(t,2.29)):0;
    dawn=ending?(i<18?0:i===18?.32+.26*k:i<21?.58:i===21?.64+.23*k:i===22?.91:1):intro?.83:0;
    reel.set(1,dawn,storm,flash);
    // The sea, the estuary and the lake share one rising moon.
    light.set(-.246,.226,-1).normalize();
    if(invite)light.copy(U.uMoonDir.value).normalize();
    if(dawn>0)light.set(.071,.076+dawn*.071,-1).normalize();
    if(i===23&&ending)light.set(.09,.133,-1).normalize();
    sets.visible=!invite&&(intro||i>=5);
    crane.visible=ending&&(i===4||i===5);
    ports.intensity=!sets.visible?0:dawn>.8?.26:2.4;
    rim.color.copy(cool).lerp(warm,dawn);
    rim.intensity=(ending&&i===22?.57:.56+.79*dawn)+flash*2.3;
    rim.position.set(-.52,.32,-1);
    if(dawn>.1)rim.position.set(.1,.33,-1);
    if(ending&&i>=18&&i<=21)rim.position.set(-.48,.46,-1);
    tide?.update(i,t);
    wash?.update(cast,i,t,clock,ending);
    practical?.update(cast,i,t,p);
    air.update(p,look,clock,storm,dawn,ending?i:-1);
    focus.copy(look);
    if(ending&&i===19)focus.set(mix(-.085,.42,k),mix(1.11,1.297,k),mix(-2.75,-2.7,k));
    let dist=focus.distanceTo(p);
    if(ending&&i===2&&t<=5.48)dist=p.distanceTo(cast.lampG.position);
    const iris=ending?[0,3.2,5,.7,2,1.5,1.6,4.3,4.1,6.6,4.2,4.2,2.8,4.5,4.6,4.7,4.1,2,2,5.7,3,3,4.3,1][i]:intro?1.38:3.8;
    if(cut||Math.abs(rack.x-dist)>Math.max(1,dist*.65))rack.set(dist,iris);else rack.lerp(focus2.set(dist,iris),-Math.expm1(-dt*11));

  }
  const focus2=new T.Vector2();
  function render(draw){
    // Save the actual frame's lighting, including weather and the quality tier.
    cSun.copy(sunLight.color);cSky.copy(hemi.color);cBounce.copy(hemi.groundColor);
    const direct=sunLight.intensity,ambient=hemi.intensity,exposure=R.toneMappingExposure;
    const moon=U.uMoonK.value;
    try{
      U.uMoonK.value=0;
      sunLight.color.copy(cool).lerp(warm,dawn);
      sunLight.intensity=.19+.19*dawn;
      hemi.color.setRGB(.29+.32*dawn,.45+.19*dawn,.66);
      hemi.groundColor.setRGB(.043+.25*dawn,.086+.14*dawn,.112+.05*dawn);
      hemi.intensity=.47+.26*dawn;
      R.toneMappingExposure=(ending&&shot===22?.84:.93+.03*dawn)+.21*flash;
      optics.draw(draw,rack,reel,clock,ending&&shot===23);
    }finally{
      sunLight.color.copy(cSun);sunLight.intensity=direct;
      hemi.color.copy(cSky);hemi.groundColor.copy(cBounce);hemi.intensity=ambient;
      R.toneMappingExposure=exposure;U.uMoonK.value=moon;
    }
  }
  function dispose(){
    if(gone)return;
    gone=true;scene.remove(group);reel.set(0,0,0,0);U.uReelMoon.value=null;
    optics.dispose();
    for(const asset of assets)asset.dispose();
    assets.clear();finish();
  }
  return {update,render,dispose};
}

// Use a depth texture from the same beauty pass. Keep the focal plane sharp.
// A missing depth attachment falls back to the normal colour pass.
function storyLens(T,R,camera){
  const tier=globalThis.window?.__effectTier;
  const samples=tier==='low'?6:tier==='mid'?9:12;
  const size=new T.Vector2();
  let bypass=!R.capabilities.isWebGL2&&!R.extensions.has('WEBGL_depth_texture');
  const rt=new T.WebGLRenderTarget(2,2,{encoding:R.outputEncoding,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  rt.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);
  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={colour:{value:rt.texture},depth:{value:rt.depthTexture},inv:{value:new T.Vector2()},
    clipZ:{value:new T.Vector2()},focus:{value:new T.Vector2()},reel:{value:null},tm:{value:0},endCard:{value:0}};
  const mat=new T.ShaderMaterial({defines:{LENS_SAMPLES:samples},uniforms:u,depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:'varying vec2 pix;void main(){pix=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 pix;
      uniform sampler2D colour,depth;
      uniform vec2 inv,clipZ,focus;
      uniform vec4 reel;
      uniform float tm,endCard;
      float noiseP(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      float depthZ(vec2 u){float d=texture2D(depth,u).r;return clipZ.x*clipZ.y/(clipZ.y-d*(clipZ.y-clipZ.x));}
      void main(){
        float d=depthZ(pix);
        float delta=abs(1.-focus.x/max(.05,d));
        float coc=focus.y*smoothstep(.10,.98,delta);
        float fog=smoothstep(10.,116.,d)*(1.-smoothstep(168.,460.,d));
        vec3 src=texture2D(colour,pix).rgb;
        vec3 acc=src;float weight=1.;
        vec3 gleam=vec3(0.);
        float phi=noiseP(gl_FragCoord.xy)*6.283;
        vec2 p=vec2(cos(phi),sin(phi));
        for(int i=0;i<LENS_SAMPLES;i++){
          p=mat2(-.73737,-.67549,.67549,-.73737)*p;
          float r=sqrt((float(i)+.5)/float(LENS_SAMPLES));
          vec2 off=inv*p*r;
          vec2 at=pix+off*max(.63,coc);
          vec3 a=texture2D(colour,at).rgb;
          float lum=dot(a,vec3(.2,.7,.1));
          float w=1.+3.*smoothstep(.7,1.,lum);
          if(coc>1.&&d>focus.x&&depthZ(at)<focus.x*1.15)w*=.08;
          acc+=a*w;weight+=w;
          vec3 nearLight=texture2D(colour,pix+off*(4.+18.*r)).rgb;
          gleam+=max(nearLight-.66,0.)*(1.-.54*r);
        }
        vec3 col=mix(src,acc/weight,smoothstep(.05,1.15,coc));
        vec3 mist=mix(vec3(.239,.385,.483),vec3(.86,.63,.47),reel.y);
        col=mix(col,mist,fog*.49);
        col+=gleam*(.043-.020*reel.y)*(12./float(LENS_SAMPLES));
        vec2 uv=(pix-.5)*1.5;
        col*=1.-.245*dot(uv,uv);
        float y=dot(col,vec3(.24,.66,.1));
        col=mix(vec3(y),col,1.075-.29*reel.z);
        col+=vec3(-.014,.011,.026)*(1.-smoothstep(.03,.41,y));
        col+=vec3(.028,.006,-.025)*smoothstep(.35,.94,y);
        col*=1.-.57*endCard;
        col+=(noiseP(gl_FragCoord.xy+floor(tm*22.))-.5)*.011;
        gl_FragColor=vec4(col,1.);
      }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;post.add(quad);
  function draw(beauty,rack,reel,clock,credits){
    if(bypass){beauty();return;}
    const prev=R.getRenderTarget();
    try{
      R.getDrawingBufferSize(size);
      const w=size.x,h=size.y;
      if(!w||!h)return;
      if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
      R.setRenderTarget(rt);
      const gl=R.getContext();
      if(!rt.userDataChecked){
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No depth framebuffer');
        rt.userDataChecked=true;
      }
      beauty();
      u.clipZ.value.set(camera.near,camera.far);u.focus.value.copy(rack);u.reel.value=reel;
      u.inv.value.set(1/w,1/h).multiplyScalar(Math.max(.6,Math.min(w,h)/570));
      u.tm.value=clock;u.endCard.value=credits?1:0;
      R.setRenderTarget(prev);R.render(post,ortho);
    }catch(e){R.setRenderTarget(prev);bypass=true;console.warn('Lens disabled',e);beauty();}
  }
  return {draw,dispose(){rt.dispose();mat.dispose();quad.geometry.dispose();}};
}

function storyMist(T,group,own){
  const n=44, mesh=new T.InstancedMesh(own(new T.PlaneGeometry(1,1)),own(new T.ShaderMaterial({
    uniforms:{time:{value:0},size:{value:new T.Vector2()},tone:{value:new T.Color()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,
    vertexShader:`
      varying vec2 vUv;varying float id;varying float dist;
      void main(){vUv=uv;
        vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        id=instanceMatrix[3].x+instanceMatrix[3].z;
        dist=-center.z;
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 vUv;varying float id;varying float dist;
      uniform float time;uniform vec2 size;uniform vec3 tone;
      float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);}
      void main(){vec2 q=vUv*2.-1.;
        vec2 p=vec2(vUv.x*6.-time*.083,vUv.y*1.65)+id;
        float f=.6*n(p)+.25*n(p*2.4+time*.13)+.15*n(p*6.);
        float a=(1.-smoothstep(.02,1.,dot(q,q)))*smoothstep(.14,.87,f)*smoothstep(4.,13.,dist);
        gl_FragColor=vec4(tone,a*size.x);
        #include <encodings_fragment>
      }`
  })),n);
  if(mesh.dispose)own(mesh);
  mesh.frustumCulled=false;mesh.renderOrder=3;group.add(mesh);
  const m=new T.Matrix4(),u=mesh.material.uniforms;
  let seed=292;
  function r(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  for(let j=0;j<n;j++){
    const x=(r()-.5)*93,z=-r()*120+13;
    mesh.setMatrixAt(j,m.makeScale(11+r()*33,1.17+r()*2.18,1).setPosition(x,.48+r()*.69,z));
  }
  return {update(p,look,t,storm,dawn,i){
    u.time.value=t;u.size.value.x=.21+.11*storm;
    u.tone.value.setRGB(.087+.39*dawn,.21+.13*dawn,.28+.053*dawn);
  }};
}

// The gate faces +Z in local coordinates. Model the head difference, overturning
// crest and entrained air separately from the distant water normal map.
function storyBreakingWave(T,root,own){
  const t={value:0};
  const glsl=`
    float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.zyx+31.3);return fract((v.x+v.y)*v.z);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
    uniform float time;
    varying vec2 stream;varying float rise;
  `;
  const g=own(new T.PlaneGeometry(2,1,72,96));
  const m=own(new T.ShaderMaterial({uniforms:{time:t},transparent:true,depthWrite:true,side:T.DoubleSide,
    vertexShader:glsl+`
    void main(){
      float a=max(time,0.),x=position.x;
      float z=uv.y*(1.+min(18.,a*6.9));
      float surge=1.-smoothstep(1.,5.,a)*.76;
      float r=smoothstep(0.,1.,a*2.1);
      float w=1.92+.235*z+.41*n(vec2(z*1.6-a*5.,1.));
      float q=x*w;
      float l=z-a*5.9+.38*sin(q*3.)+.22*sin(q*8.);
      float curl=exp(-l*l*.78)*.82;
      float noise=n(vec2(q*3.1,z*2.2-10.*a));
      float bore=surge*(.42+noise*.63+.18*sin(q*3.5-z*2.+a*8.))*exp(-.2*z);
      rise=(bore+curl+.16*noise)*r*(1.-smoothstep(.25,1.,abs(x)))*(1.-smoothstep(-.46,.97,l));
      stream=vec2(q,z);
      float y=rise-.033-.19*smoothstep(.02,1.,l)-.29*smoothstep(14.,19.,z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,y,z+.57,1.);
    }`,
    fragmentShader:glsl+`
    void main(){
      vec2 p=stream+vec2(.068,.49)*rise;
      float a=time;
      vec2 run=p*.93-vec2(.03,4.35)*a;
      float l=n(run*2.)+.55*n(run*4.5)+.34*n(p*11.-a*7.7);
      float lace=n(p*23.+l-a*11.)*.35+n(run*6.9)*.45+.21*n(run*3.);
      float cap=smoothstep(.46,1.35,l*.57+rise*.59+lace*.6);
      vec3 col=mix(vec3(.004,.017,.031),vec3(.024,.101,.132),cap*.7);
      float flecks=.54*n(p*35.-a*19.)+.28*n(p*76.-a*14.)+.18*n(p*170.+a);
      col+=vec3(.39,.54,.66)*smoothstep(.65,1.12,lace+.23*cap+.28*flecks)*(.14+.86*cap);
      col+=vec3(.13,.19,.22)*smoothstep(.61,.91,flecks)*cap;
      float mask=smoothstep(.006,.24,rise)*(1.-smoothstep(12.,18.,p.y));
      if(mask<.04)discard;
      gl_FragColor=vec4(col,mask);
      #include <encodings_fragment>
    }`}));
  const wave=new T.Mesh(g,m);wave.frustumCulled=false;wave.renderOrder=3;root.add(wave);
  // Broken sheets follow separate parabolic trajectories as each pier falls.
  const count=2480,geom=own(new T.BufferGeometry()),seeds=new Float32Array(count*4);
  let seed=1294;
  for(let j=0;j<seeds.length;j++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    seeds[j]=seed/4294967296;
  }
  geom.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
  geom.setAttribute('seed',new T.BufferAttribute(seeds,4));
  const drops=new T.Points(geom,own(new T.ShaderMaterial({
    uniforms:{time:t},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      attribute vec4 seed;varying float life;
      void main(){
        float s=sign(seed.x-.275);
        float age=time-.2-1.3*seed.y-.23*seed.w;
        float y=age*(1.8+6.65*seed.z-4.905*age);
        vec3 a=vec3(s*(2.24+seed.y+(seed.w-.55)*5.6*age),y,1.8+(1.+8.7*seed.x)*age);
        // A second spray band travels with the crest and falls back into
        // the forward foam. Each droplet keeps its own launch time.
        if(seed.x>.55){
          float q=(seed.x-.775)*8.89;
          age=time-.042-1.9*seed.y;
          float start=seed.y*1.9;
          float side=q*(1.56+start*.98);
          y=.56+age*(.88+2.32*seed.z-4.905*age);
          a=vec3(side+q*age*1.3,y,.91+5.9*start-.38*sin(side*3.)+age*(4.1+3.26*seed.w));
          if(age<0.)y=-1.;
        }
        vec4 view=modelViewMatrix*vec4(a,1.);
        gl_Position=projectionMatrix*view;
        life=smoothstep(0.,.24,y)*max(.0,1.-age*.49);
        gl_PointSize=clamp((15.+78.*pow(seed.w,3.))/max(1.,-view.z),1.,11.);
      }`,
    fragmentShader:`varying float life;void main(){
      float a=(1.-smoothstep(.025,.23,dot(gl_PointCoord-.5,gl_PointCoord-.5)))*life;
      if(a<.03)discard;
      gl_FragColor=vec4(.73,.895,1.,a*.82);
    }`
  })));
  drops.frustumCulled=false;drops.renderOrder=6;root.add(drops);
  return {update(i,time){
    t.value=i===4?time-8.44:time+6.56;
    wave.visible=(i===4||i===5)&&t.value>0;
    drops.visible=wave.visible&&t.value<3.5;
  }};
}

// Follow the displaced water, including its timebase and wind. The wash is
// depth tested against the body and the rising edge gets a thin silver crest.
function storyWash(T,root,own,U){
  const geo=own(new T.PlaneGeometry(1,1,72,28));
  function ring(radius){
    const m=own(new T.ShaderMaterial({uniforms:{uTime:U.uTime,uWind:U.uWind,uSea:U.uSea,
      radius:{value:radius},force:{value:0},phase:{value:0}},
      side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:waterWaveGLSL()+`
        uniform float radius,force,phase,uTime,uSea;
        uniform vec3 uWind;
        varying vec3 surf;
        varying float swellK;
        void main(){
          float a=uv.x*6.283185;
          float r=uv.y;
          float j=.057*sin(5.*a+phase)+.033*sin(9.*a-phase*2.)+.02*sin(16.*a+phase*4.);
          vec2 off=vec2(cos(a),sin(a))*(.49+r*3.46+j)*radius;
          vec3 p=(modelMatrix*vec4(off.x,0.,off.y,1.)).xyz;
          float h=waterSample(p.xz,uTime,uWind,uSea).y;
          float theta=r*26.-phase*4.2+.11*sin(6.*a+phase*3.)+j*6.;
          float crest=pow(.5+.5*cos(theta),4.);
          float trim=exp(-abs(r-.175-j*.34)*21.);
          swellK=(.044+.104*force)*trim+(.041+.091*force)*crest*(1.-r);
          p.y=h+.009+swellK*radius;
          surf=vec3(off/radius,r);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform float force,phase;
        varying vec3 surf;
        varying float swellK;
        float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.zyx+33.33);return fract((v.x+v.z)*v.y);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
        void main(){
          float r=surf.z;
          float foam=.65*n(surf.xy*15.-phase*1.25)+.35*n(surf.xy*41.+phase*2.);
          float k=smoothstep(.013,.12,swellK);
          float wash=smoothstep(.42,.86,foam+.29*k)*(.41+force*.4);
          vec3 col=mix(vec3(.013,.075,.095),vec3(.34,.56,.72),wash+.09*k);
          float mask=(.074+.52*k+.32*wash)*(1.-smoothstep(.28,1.,r))*smoothstep(.0,.095,r);
          gl_FragColor=vec4(col,mask);
          #include <encodings_fragment>
        }`}));
    const o=new T.Mesh(geo,m);o.frustumCulled=false;o.visible=false;o.renderOrder=4;root.add(o);
    return (subject,tm,strength,scale=1)=>{
      o.visible=!!subject;
      if(!o.visible)return;
      subject.getWorldPosition(o.position);o.position.y=0;
      m.uniforms.phase.value=tm;
      m.uniforms.force.value=strength;
      m.uniforms.radius.value=radius*scale;
    };
  }
  const lord=ring(.93),daughter=ring(.145),child=ring(.201);
  return {update(cast,shot,t,clock,ending){
    const {king,merG,merW,heng}=cast||{};
    const deep=king?.position.y??-10;
    lord(king?.parent&&deep>-4.47&&king,clock,shot===1&&t<7.4?.82:shot===15&&t<5?.96:.32,deep<0?1.27:1.);
    daughter(merG?.parent&&merG.visible&&merW.position.y>-1.48&&merW,clock,
      shot===17||!ending&&shot!==3?.88:.22,shot===17?1.6:1);
    child(ending&&heng?.parent&&[7,10,14,15,16,17].includes(shot)&&heng,clock,.08);
  }};
}

// Lantern hardware shares the same coordinate frame as the prop, not the camera.
function storyPractical(T,root,own,plank,crane){
  const metal=own(new T.MeshStandardMaterial({color:0x493828,metalness:.67,roughness:.38}));
  const wood=own(new T.MeshStandardMaterial({map:plank,color:0x9c8065}));
  const stand=new T.Group(),pad=new T.Group();
  function rod(parent,x,y,z,r,h,material=metal){
    const o=new T.Mesh(own(new T.CylinderGeometry(r,r,h,14)),material);
    o.position.set(x,y,z);parent.add(o);return o;
  }
  rod(stand,.155,-.24,0,.021,1.047);
  rod(stand,.07,.275,0,.016,.23).rotation.z=1.571;
  rod(stand,0,.238,0,.013,.094);
  rod(stand,.155,-.735,0,.067,.085);
  rod(pad,0,-.296,0,.228,.073,wood);
  rod(pad,0,-.697,0,.134,.823,wood);
  rod(pad,0,-.337,0,.173,.046);
  rod(pad,0,-.495,0,.146,.029);
  const harbor=new T.PointLight(0xffad55,0,6.3,1.48);
  crane.add(harbor);harbor.position.set(0,3.87,2.45);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),r=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [pos,a] of [[0,1],[.08,.87],[.22,.35],[.48,.113],[.8,.023],[1,0]])r.addColorStop(pos,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=r;ctx.fillRect(0,0,96,96);
  const tex=own(new T.CanvasTexture(canvas));
  function halo(parent,size){
    const m=own(new T.SpriteMaterial({map:tex,color:0xffb55b,opacity:.58,fog:false,depthWrite:false,blending:T.AdditiveBlending}));
    const sp=new T.Sprite(m);sp.scale.set(size,size,1);sp.renderOrder=6;
    parent.add(sp);return sp;
  }
  for(const sign of [-1,1])halo(crane,2.42).position.set(sign*4.31,5.58,1.69);
  root.add(stand,pad);
  const glows=[halo(root,1.35),halo(root,.73)],offset=new T.Vector3();
  return {update(cast,i,t,p){
    const {lampG,lamp2}=cast||{};
    stand.visible=!!lampG?.parent&&i<=2;
    pad.visible=!!lampG?.parent&&(i===8||i===9||i===10||i===16||i===17);
    if(stand.visible){stand.position.copy(lampG.position);stand.quaternion.copy(lampG.quaternion);}
    if(pad.visible)pad.position.copy(lampG.position);
    harbor.intensity=i===4?1.8+.3*Math.sin(t*2.3):0;
    for(let j=0;j<2;j++){
      const o=j?lamp2:lampG,g=glows[j],lamp=o?.children[0];
      g.visible=!!o?.parent&&o.visible&&lamp?.intensity>0;
      if(!g.visible)continue;
      const a=g.position.copy(o.position);
      a.y-=j?.021:.04;
      a.addScaledVector(offset.subVectors(p,a).normalize(),j?.069:.132);
      g.material.color.copy(lamp.color);
      g.material.opacity=Math.min(.45,.24+.18*lamp.intensity)*(.94+.048*Math.sin(t*8.4)+.03*Math.cos(t*11.1));
    }
  }};
}
