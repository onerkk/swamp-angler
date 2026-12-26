/* ===== 外海水面 =====
   以前的海面拿同一張波紋貼圖往一個方向推，看起來像一條河；天空倒影每個像素都重算一次整片天空，手機只剩二十幾格。
   現在分三件事：
   1. 細浪：每格把一百道真的波（各自的方向、各自的速度，速度由波長決定）加總成一張坡度圖。波紋會自己生滅、交錯，不會整片平移。
      風向轉動時只改每道波的強弱，不轉座標，離原點再遠也不會側滑。
   2. 天空倒影：整片天空先畫成一張小圖，水面依粗糙度取模糊層級。解析不到的小波會把雲的倒影抹開，不會出現一塊塊白斑。
   3. 顏色：在線性光裡混合倒影與水色，依照實拍的海面調整。 */

/* 一百道波：[整數波數 m, n]。A 組 0.7～7 公尺，B 組 6～70 公分 */
const RIPPLE_TILE=[19.7,2.9],RIPPLE_COUNT=[46,50];
function rippleSeeds(){
  let s=20261226;const rnd=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  const sets=[[2.9,27],[4.1,46]].map(([lo,hi],g)=>{
    const used=new Set(),out=[],count=RIPPLE_COUNT[g];
    for(let i=0;out.length<count&&i<count*20;i++){
      const j=out.length,K=lo*Math.pow(hi/lo,(j+rnd()*.9)/count),a=j*2.399963+rnd()*.7+i*.31;
      const m=Math.round(K*Math.cos(a)),n=Math.round(K*Math.sin(a)),key=m+','+n;
      if((!m&&!n)||used.has(key))continue;used.add(key);
      const len=Math.hypot(m,n),k=2*Math.PI*len/RIPPLE_TILE[g];
      out.push({m,n,ux:m/len,uz:n/len,k,w:Math.sqrt(9.81*k+7.28e-5*k*k*k),speed:0,phase:rnd()*6.2831853,gain:.72+.56*rnd()});
    }
    for(const q of out)q.speed=q.w/q.k;
    return out;
  });
  return sets;
}
/* 海面坡度的總變異數與風速的關係是量出來的（Cox–Munk）：0.003＋0.00512×風速。分給三段波長 */
function rippleVariance(U,sea){const all=(.003+.00512*Math.max(0,U))*(sea?1:.62);return{a:all*.34,b:all*.36,c:all*.30};}
/* 每道波現在的坡度振幅：順風的強、逆風的弱，跑得比風快的吹不起來 */
function rippleSlopes(set,share,wx,wz,U){
  let sum=0;const W=set.map(q=>{const l=.5+.5*(q.ux*wx+q.uz*wz),raise=waterRaised(q.speed,Math.max(U,.9));const w=(.12+.88*l*l)*(.04+.96*raise)*q.gain;sum+=w;return w;});
  const full=set.reduce((a,q)=>a+q.gain,0)*.42;                         // 大家都吹得起來時的總量；不足的部分就是平靜
  return W.map(w=>Math.sqrt(2*share*w/Math.max(sum,full)));
}

function createRippleField(T,renderer,U){
  const size=window.__resourcePolicy?.mobile&&window.__effectTier==='low'?128:256;
  const rt=new T.WebGLRenderTarget(size,size,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,depthBuffer:false,stencilBuffer:false});
  rt.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const sets=rippleSeeds(),NA=sets[0].length,NB=sets[1].length,data=new Float32Array((NA+NB)*4);
  const scale=new T.Vector4(1/RIPPLE_TILE[0],1/RIPPLE_TILE[1],1,1),rest=new T.Vector4(.004,.004,.004,0);
  const mat=new T.ShaderMaterial({uniforms:{uW:{value:data},uInv:{value:new T.Vector2(1,1)}},depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform vec4 uW[${NA+NB}];uniform vec2 uInv;varying vec2 vUv;
      void main(){vec2 a=vec2(0.),b=vec2(0.);
        for(int i=0;i<${NA};i++){vec4 w=uW[i];a+=w.xy*(w.w*cos(dot(w.xy,vUv)+w.z));}
        for(int i=${NA};i<${NA+NB};i++){vec4 w=uW[i];b+=w.xy*(w.w*cos(dot(w.xy,vUv)+w.z));}
        gl_FragColor=vec4(a*uInv.x,b*uInv.y)+.5;}`});
  const scene=new T.Scene(),cam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene.add(quad);
  let last=NaN,wind=[NaN,NaN,NaN,NaN],amp=[[],[]];
  function update(t,sea){
    if(t===last)return;last=t;const w=U.uWind.value;
    if(w.x!==wind[0]||w.y!==wind[1]||w.z!==wind[2]||sea!==wind[3]){
      wind=[w.x,w.y,w.z,sea];const len=Math.hypot(w.x,w.y),wx=len>.001?w.x/len:1,wz=len>.001?w.y/len:0,U10=Math.max(0,12*w.z),v=rippleVariance(U10,sea);
      amp=[rippleSlopes(sets[0],v.a,wx,wz,U10),rippleSlopes(sets[1],v.b,wx,wz,U10)];
      const sig=amp.map(a=>Math.sqrt(a.reduce((s,x)=>s+x*x*.5,0)*.5+1e-8));           // 單一軸的標準差
      scale.z=9.4*sig[0];scale.w=9.4*sig[1];mat.uniforms.uInv.value.set(1/scale.z,1/scale.w);
      rest.set(2*sig[0]*sig[0],2*sig[1]*sig[1],v.c,0);
    }
    let o=0;for(let g=0;g<2;g++){const S=sets[g],A=amp[g];for(let i=0;i<S.length;i++,o+=4){const q=S[i],kx=6.2831853*q.m,kz=6.2831853*q.n;
      data[o]=kx;data[o+1]=kz;data[o+2]=(q.phase-q.w*t)%6.2831853;data[o+3]=A[i]/(6.2831853*Math.hypot(q.m,q.n));}}
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate,async=renderer.asyncShaders;
    renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;renderer.asyncShaders=false;
    try{renderer.setRenderTarget(rt);renderer.render(scene,cam);}finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=need;renderer.asyncShaders=async;}
  }
  return{texture:rt.texture,scale,rest,update,reset(){last=NaN;}};
}

/* 天空倒影圖：橫軸方位、縱軸仰角（開根號，地平線附近最細） */
function createSkyMap(T,renderer,U,common){
  const rt=new T.WebGLRenderTarget(1024,256,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.ClampToEdgeWrapping,generateMipmaps:true,depthBuffer:false,stencilBuffer:false});
  const mat=new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:common+`varying vec2 vUv;void main(){envSoft=0.;float a=(vUv.x-.5)*6.2831853,e=vUv.y*vUv.y*1.5707963;
      vec3 d=vec3(sin(a)*cos(e),max(.004,sin(e)),-cos(a)*cos(e));vec3 c=envRay(vec3(0.),d,false,true);gl_FragColor=vec4(sqrt(clamp(c*.25,0.,1.)),1.);}`});
  const scene=new T.Scene(),cam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene.add(quad);
  let at=-1e9,key='';
  function update(now,force){
    const k=[U.uSea.value,U.uPhoto.value,Math.round(U.uDay.value*24),Math.round(U.uNight.value*16),Math.round(U.uOvcK.value*12),Math.round(U.uSunDisk.value.y*40),U.uFullA.value?.uuid,U.uFullB.value?.uuid,Math.round(U.uPMix.value*16)].join();
    {const w=U.uSea.value>.5?512:1024;if(rt.width!==w){rt.setSize(w,w/4);force=true;}}   // 湖比較平靜，遠山的倒影要清楚一點
    if(!force&&k===key&&now-at<1.2&&now>=at)return;if(!force&&now-at<.2&&now>=at)return;at=now;key=k;
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate,async=renderer.asyncShaders;
    renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;renderer.asyncShaders=false;
    try{renderer.setRenderTarget(rt);renderer.render(scene,cam);}finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=need;renderer.asyncShaders=async;}
  }
  return{texture:rt.texture,update,reset(){at=-1e9;key='';}};
}

/* 水面著色器共用：細浪坡度＋解析不到的粗糙度 */
const RIPPLE_GLSL=`
uniform sampler2D uSpec;uniform vec4 uSpecK,uSpecV;
// 回傳坡度；rough＝這個像素解析不到的坡度變異數
vec2 rippleSlope(vec2 p,float foot,float cross,float k,out float rough){
  const mat2 A=mat2(.7986,.6018,-.6018,.7986),B=mat2(.2588,.9659,-.9659,.2588);
  vec2 ua=p*uSpecK.x,ub=p*uSpecK.y;
  vec2 a=(texture2D(uSpec,ua).xy-.5)+(texture2D(uSpec,A*ua*.743+vec2(.37,.11)).xy-.5)*A;
  vec2 b=(texture2D(uSpec,ub).zw-.5)+(texture2D(uSpec,B*ub*.671+vec2(.19,.73)).zw-.5)*B;
  float f=max(cross,foot*.16);
  float la=clamp(log2(f*2.4/.72)*.31+.0,0.,1.),lb=clamp(log2(f*2.4/.063)*.288,0.,1.);
  rough=(uSpecV.x*la+uSpecV.y*lb+uSpecV.z)*k*k;
  return (a*uSpecK.z+b*uSpecK.w)*.7071*k;
}`;
const SKYMAP_GLSL=`
uniform sampler2D uSkyMap;
vec3 skyMap(vec3 d,float lod){float e=asin(clamp(d.y,0.,1.));vec3 c=textureLod(uSkyMap,vec2(atan(d.x,-d.z)*.15915494+.5,sqrt(e*.63661977)),lod).rgb;return c*c*4.;}`;

const OCEAN_VS=`
uniform float uTime,uSea;uniform vec3 uWind;
varying vec3 vW;varying vec3 vSw;
WAVES
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);vSw=vec3(0.);
  #ifdef NEAR
  vec3 s=waterSample(wp.xz,uTime,uWind,uSea);float edge=1.-smoothstep(118.,149.,length(position.xz));
  wp.y+=s.y*edge;vSw=s*edge;
  #endif
  vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;
}`;

const OCEAN_FS=`
precision highp float;
uniform float uTime,uSunVis,uDay,uNight,uRain,uDetail,uWaterLOD,uCShadow,uSea,uReef,uLightK,uExpo,uPhoto,uFogDen,uMist,uMoonK,uReflOn,uSubmergedOn,uGlowTide,uRipCount;
uniform vec3 uSunDir,uSunDisk,uLightCol,uMoonDir,uZenith,uHorizon,uWind,uSeaCol,uPhotoPhase,uIsleGlow;
uniform vec2 uCloudOff,uSubmergedSize,uDrift;uniform vec4 uBoat,uIsle,uIsleBed,uLamp;uniform vec4 uRip[12];uniform mat4 uReflMat;
uniform sampler2D uRefl,uSubmerged,uIsleTex,uLakeBed,uWaveTex;
varying vec3 vW;varying vec3 vSw;
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uWaveTex,(i+f+.5)*.001953125,0.).a;}
vec3 TM(vec3 x){if(uPhoto<.5)return x;x*=uExpo;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
/* 顯示色彩 ⇄ 場景光：天空本來就比水色亮好幾倍，要還原成光的強弱才能混 */
vec3 toLight(vec3 c){return c/(1.18-min(c,vec3(1.1)));}
vec3 toShow(vec3 l){return 1.18*l/(1.+l);}
RIPPLES
SKYMAP
vec2 gX,gY;   // 泡沫在分支裡取樣，要自己帶像素間距
float foamTex(vec2 u,float s){return textureGrad(uWaveTex,u,gX*s,gY*s).b;}
float caustic(vec2 p,float t,float foot){vec2 u=p*.21+vec2(t*.021,t*.013),v=mat2(.8,.6,-.6,.8)*p*.163+vec2(-t*.017,t*.019);float l=log2(max(foot*88.,1.)),c=min(textureLod(uLakeBed,u,l).a,textureLod(uLakeBed,v,l).a)*1.75;return c*c*.95+.06*c;}
void main(){
  vec3 Vv=cameraPosition-vW;float dist=length(Vv);vec3 V=Vv/dist;
  #ifndef NEAR
  if(length(vW.xz-cameraPosition.xz)<139.)discard;
  #endif
  vec2 p=vW.xz;
  vec2 dx=dFdx(p),dy=dFdy(p);gX=dx;gY=dy;float foot=max(length(dx),length(dy)),thin=min(length(dx),length(dy)),area=abs(dx.x*dy.y-dx.y*dy.x),cross=min(thin,area/max(foot,1e-5));
  float solarY=max(0.,uSunDir.y);
  /* 秘境附近的岸距、水深、天空可見度、水下發光 */
  float isleK=0.,shore=60.,depth=24.,open=1.,glowK=0.;
  if(uIsle.w>.001){
    vec2 q=(p-uIsle.xy)*uIsle.z+.5,rim=min(q,1.-q);isleK=uIsle.w*smoothstep(.004,.07,min(rim.x,rim.y));
    if(isleK>0.){vec3 a=textureLod(uIsleTex,vec2(clamp(q.x*.5,.0006,.4994),q.y),0.).rgb,b=textureLod(uIsleTex,vec2(clamp(q.x*.5+.5,.5006,.9994),q.y),0.).rgb;
      shore=mix(60.,a.r*32.-8.,isleK);depth=mix(24.,a.g*20.,isleK);open=mix(1.,a.b*a.b,isleK);glowK=b.g*isleK;}
  }
  /* 風吹過的地方細碎、沒風的地方平滑，一大片一大片慢慢移動 */
  float gust=noise2((p-uDrift)*.019)*.62+noise2((p-uDrift*1.3)*.061)*.38,paw=smoothstep(.24,.78,gust);
  float shelter=mix(1.,mix(.34,1.,smoothstep(.12,.8,open)),isleK);
  float k=mix(.66,1.26,paw)*shelter*(1.-.18*uRain),rough;
  vec2 fine=rippleSlope(p,foot,cross,k,rough),g=vSw.xz*(1.-.55*smoothstep(1.2,6.,foot))+fine;
  float wind=clamp(uWind.z,0.,1.),stir=0.;
  #ifdef NEAR
  for(int i=0;i<12;i++){
    if(float(i)>=uRipCount)break;
    vec4 r=uRip[i];vec2 dv=p-r.xy;float age=r.z,energy=min(1.,r.w),radius=age*(.59+.43*energy)+.035,d2=dot(dv,dv),reach=radius+.48;
    if(d2<reach*reach){float d=sqrt(d2+1e-5),x=d-radius,bl=smoothstep(.04,.46,dot(abs(dv/d),vec2(foot))),band=.17+.09*energy+.055*age+.12*bl,f=x/band,tail=f+.8+age*.55;
      float wk=exp(-f*f)*sin(f*3.75)-.52*(1.-bl)*exp(-tail*tail)*sin(tail*5.2),st=(.67*r.w/(1.+.68*r.w))*exp(-age*(.56+.42*wind))/(1.+age*.85)*(1.-.54*bl);g+=dv*(wk*st/d);stir+=abs(wk)*st;}
  }
  #endif
  if(uRain>.01){
    /* 雨點把海面打成細密的凹點，遠處變成一片霧霧的粗糙 */
    float near=1.-smoothstep(10.,34.,dist);
    if(near>0.&&uDetail>.5)for(int n=0;n<2;n++){vec2 q=p*(n==0?5.1:8.7)+float(n)*7.3,ci=floor(q),cf=q-ci-.5;float h=hash21(ci+float(n)*13.1),cy=uTime*(.9+h*.7)+h*7.,ph=fract(cy);vec2 sd=ci+floor(cy)*vec2(.71,2.3),o=vec2(hash21(sd+3.1),hash21(sd+7.7))-.5,dv=cf-o*.4;float d=length(dv)+1e-4,x=d-ph*.28;
      g+=dv/d*sin(x*46.)*exp(-x*x*420.)*(1.-ph)*uRain*.62*near*(1.-smoothstep(.39,.5,max(abs(cf.x),abs(cf.y))));}
    rough+=uRain*.022;
  }
  vec3 N=normalize(vec3(-g.x,1.,-g.y));
  float sig=sqrt(rough),NV=max(dot(N,V),.012);
  float F=(.02+.98*pow(1.-NV,5.*exp(-2.69*sig)))/(1.+22.7*pow(sig,1.5));
  vec3 R=reflect(-V,N);
  /* 貼近海平線看過去，只看得到朝向自己的浪坡：映出來的是比較高、比較藍的天空，所以遠海比天邊深 */
  R.y=abs(R.y)+sig*1.55*(1.-smoothstep(.02,.42,V.y));R=normalize(R);
  float lod=clamp(log2(max(sig*170.,1.)),1.4,6.);
  vec3 refl=skyMap(R,lod)*mix(vec3(.90,.96,1.),vec3(1.),1.-uPhotoPhase.y)*open;
  if(uReflOn>.5){
    vec2 look=V.xz/max(.001,length(V.xz)),side=vec2(look.y,-look.x),lw=p-uBoat.xy;
    float hull=1.-smoothstep(5.,12.,dot(lw,lw)),low=clamp(V.y,.012,1.),far=150./(150.+dist);
    vec2 tilt=mix(N.xz,-(vSw.xz+fine*.35),.72);
    float rise=max(2.*dot(tilt,look),-low*.94)*far,turn=2.*dot(tilt,side)*low*far,spread=.9*sig*far;
    vec4 here=uReflMat*vec4(vW.x,vW.y*hull,vW.z,1.),lift=uReflMat*vec4(0.,dist,0.,0.),slide=uReflMat*vec4(side.x*dist,0.,side.y*dist,0.)*turn;
    vec4 q0=here+lift*(rise+spread*.45)+slide,q1=here+lift*(rise-spread*.35)+slide,q2=here+lift*(rise+spread*1.5)+slide;
    vec2 u0=q0.xy/max(q0.w,.001),u1=q1.xy/max(q1.w,.001),u2=q2.xy/max(q2.w,.001),over=max(vec2(0.),abs(u0-.5)-.5);
    vec4 rc=texture2D(uRefl,clamp(u0,.002,.998))*.42+texture2D(uRefl,clamp(u1,.002,.998))*.30+texture2D(uRefl,clamp(u2,.002,.998))*.28;
    float a=rc.a*(1.-smoothstep(.08,.22,max(over.x,over.y)))*step(.001,q0.w)*(1.-.35*uRain);
    if(a>.003){vec3 c=pow(max(rc.rgb/max(rc.a,.02),0.),vec3(2.2));refl=mix(refl,TM(c)*.94,clamp(a,0.,1.));F+=(1.-F)*a*hull*.12;}
  }else if(isleK>0.){
    vec2 rd=normalize(R.xz+1e-4);float hit=0.;
    for(int i=0;i<3;i++){float L=6.+float(i*i)*16.;vec2 mu=(p+rd*L-uIsle.xy)*uIsle.z+.5;if(mu.x>.002&&mu.x<.998&&mu.y>.002&&mu.y<.998)hit=max(hit,smoothstep(.27,.23,textureLod(uIsleTex,vec2(mu.x*.5,mu.y),0.).r)*(1.-smoothstep(.35,1.1,R.y*L/40.)));}
    refl=mix(refl,TM(mix(uHorizon,uZenith,.5)*vec3(.30,.28,.24)*mix(.35,1.,open)),hit*.85*isleK);
  }
  /* 水的本色：深海是水分子散射回來的藍綠，浪頭薄的地方透光 */
  float light=(.13+.87*uLightK)*(.46+.56*sqrt(solarY)*uSunVis+.10*(1.-uSunVis))*(1.-.36*uRain),crest=clamp(.5+vSw.y*1.1+dot(g,V.xz)*.55,0.,1.);
  vec3 deep=mix(uSeaCol*vec3(1.5,1.30,1.12)+vec3(.0125,.0175,.0120),vec3(.020,.110,.132),uReef);   // 實拍近海：紅 .02～.06、綠 .08～.14、藍 .10～.16（線性）
  float grey=dot(deep,vec3(.26,.59,.15));deep=mix(deep,grey*vec3(.80,.97,1.10),clamp(.55*uRain+.32*(1.-uSunVis)*uDay,0.,.85));
  vec3 body=deep*light*(.80+.42*crest);
  float back=pow(max(0.,dot(-V,normalize(vec3(uSunDir.x,.10,uSunDir.z)))),3.);
  body+=vec3(.006,.092,.078)*smoothstep(.42,1.,crest)*(.10+.95*back)*uSunVis*uLightK*min(1.,.25+abs(vSw.y)*2.2)*mix(1.,.6,uReef);
  vec3 Nl=normalize(vec3(-(vSw.x+fine.x*.4),1.,-(vSw.z+fine.y*.4))),ray=refract(-V,Nl,.75);float inv=1./max(-ray.y,.36);
  if(uReef>.01&&dist<125.&&isleK<.5){
    /* 珊瑚淺場：沙地、海草、碎礁 */
    vec2 pr=p+ray.xz*4.8*inv;float shelf=.67*noise2(pr*.072+7.3)+.33*noise2(pr*.23+vec2(1.7,-.8)),bank=.62*noise2(pr*.31)+.38*noise2(pr*.97+3.1),coral=smoothstep(.46,.69,bank);
    float dp=mix(2.35,9.6,smoothstep(.30,.76,shelf))-.94*coral,path=dp*inv;vec2 bp=p+ray.xz*path;
    vec3 bed=mix(mix(vec3(.68,.63,.49),vec3(.17,.19,.091),smoothstep(.33,.60,bank)*(1.-coral)),vec3(.084,.073,.058),coral);float ca=0.;
    if(dist<36.&&uDetail>.5){float lb=log2(max(foot*195.,1.)),gr=dot(mix(textureLod(uLakeBed,bp*.38,lb).rgb,textureLod(uLakeBed,mat2(.21,-.14,.14,.21)*bp,lb-.6).rgb,.4),vec3(.33,.38,.29)),nr=1.-smoothstep(12.,36.,dist);
      bed*=mix(1.,clamp(.06+2.13*gr,.5,1.44),nr);ca=(caustic((bp+dp*uSunDir.xz*.69)*.82,uTime,foot)*1.5-.12)*solarY*uSunVis*nr*(1.-smoothstep(.04,.21,foot));}
    vec3 tr=exp(-vec3(.47,.139,.127)*(path+dp*.7));
    body=mix(body,tr*bed*light*(.45+.47*solarY*uSunVis+.73*ca)+(1.-tr)*mix(vec3(.012,.165,.160),deep,smoothstep(2.8,10.,dp))*light,uReef*(1.-smoothstep(28.,125.,dist)));
  }
  if(isleK>.001){
    float solarI=solarY*uSunVis,dp=max(.03,min(depth,max(.05,shore*1.15+.12))+vSw.y*.5),lit=(.10+.90*uLightK)*open*mix(1.,.34,uNight);
    if(dp<22.||glowK>.004){
      vec2 bp=p+ray.xz*dp*inv;float sA=noise2(bp*.052+3.1),sB=noise2(bp*.17-1.7),pt=smoothstep(.50,.68,sA*.62+sB*.38),soft=exp(-dp*.30),ca=0.;
      vec3 bed=uIsleBed.rgb*(.84+.30*sB);bed=mix(bed,bed*vec3(.30,.36,.30),pt*.85);
      if(soft>.10&&dist<45.&&uDetail>.5){float lb=log2(max(foot*170.,1.));bed*=mix(1.,clamp(.45+1.25*dot(textureLod(uLakeBed,bp*.33,lb).rgb,vec3(.33,.38,.29)),.5,1.35),soft*(1.-smoothstep(20.,45.,dist)));ca=caustic(bp*.62,uTime,foot)*1.5*solarI*exp(-dp*.22)*smoothstep(0.,1.2,dp)*.8;}
      vec3 tr=exp(-vec3(.42,.115,.085)*uIsleBed.w*(dp*inv+dp*.6)),ins=mix(vec3(.016,.135,.138),deep,smoothstep(1.5,11.,dp));
      vec3 sh=TM(bed*tr*lit*(.42+.6*solarI+1.5*ca))+ins*(1.-tr)*light*open*mix(1.,.34,uNight)*(.86+.28*crest);
      vec3 toL=uLamp.xyz-vec3(p.x,0.,p.y);sh+=(bed*tr*tr+ins*.30*(1.-tr))*vec3(1.,.74,.46)*uLamp.w*(.62/(1.+dot(toL,toL)*.055));
      body=mix(body*mix(1.,open,isleK),sh,isleK*smoothstep(21.,13.,dp));
      if(glowK>.004){float sh2=.62+.34*caustic(bp*.5,uTime*.8,foot)+.30*noise2(p*.23+uTime*.05),up=.25+.75*pow(max(0.,V.y),.55),lean=clamp(1.+2.6*dot(N.xz,V.xz),.45,1.7);
        body+=mix(uIsleGlow,uIsleGlow*vec3(.4,.62,1.),smoothstep(1.5,9.,dp))*pow(glowK,2.1)*sh2*up*lean*.98;F*=1.-.22*glowK;}
    }else body*=mix(1.,open,isleK);
  }
  if(uSubmergedOn>.5){
    vec2 look=V.xz/max(.001,length(V.xz)),bend=vec2(dot(N.xz,vec2(look.y,-look.x)),dot(N.xz,look)),su=gl_FragCoord.xy/uSubmergedSize+bend*vec2(uSubmergedSize.y/uSubmergedSize.x,1.)*.014;
    vec4 s=texture2D(uSubmerged,clamp(su,.001,.999));
    if(s.a>.002){vec3 seen=TM(pow(max(s.rgb/s.a,0.),vec3(2.2)));body=mix(body,mix(seen,body*.6+seen*.3,.30),s.a*.88);}
  }
  F*=1.-.10*uRain;
  vec3 col=toShow(mix(toLight(body),toLight(refl),clamp(F,0.,.98)));
  /* 太陽在浪坡上的閃光：坡度剛好把陽光送進眼睛的機率。遠處合成一道光路，近處一點一點閃 */
  float csh=uDetail>.5?1.-.85*uCShadow*smoothstep(.45,.75,noise2(p*.011-uCloudOff*1.6)):1.;
  if(uSunVis>.02&&uSunDir.y>.0){
    vec3 H=normalize(V+uSunDir);float hy=max(H.y,.05);vec2 need=-H.xz/hy;
    float wide=rough*.5+.0016,d2=dot(need-g,need-g),broad=exp(-dot(need-g*.3,need-g*.3)/(2.*(wide+.004)))/(6.283*(wide+.004));
    float D=exp(-d2/(2.*wide))/(6.283*wide);
    if(broad>.02&&foot<2.5){
      /* 比像素還小的浪面：每一點各自閃一下 */
      vec2 tiny=(textureLod(uSpec,p*uSpecK.y*1.9+.31,max(0.,log2(foot*110.)-2.2)).zw-.5)*uSpecK.w*2.3+(textureLod(uSpec,p*uSpecK.y*.77,max(0.,log2(foot*88.)-2.)).zw-.5)*uSpecK.w*1.7;
      vec2 e=need-g-tiny;float s2=.00042+rough*.045;D=mix(D,exp(-dot(e,e)/(2.*s2))/(6.283*s2)*.62+D*mix(.10,.42,smoothstep(.01,.12,foot)),smoothstep(2.5,.6,foot));
    }
    float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.);
    vec3 sun=uLightCol*uSunVis*csh*open*(1.-.8*uRain)*(D*Fh/(4.*max(V.y,.10)*hy*hy*hy*hy));
    col+=max(vec3(0.),1.-col)*TM(min(sun*.62,vec3(14.)));
  }
  if(uMoonK>.01){float md=max(dot(R,uMoonDir),0.);col+=vec3(.78,.84,1.)*(pow(md,240.)*.42+pow(md,32.)*.030)*uMoonK*(.25+.75*F)*open;}
  /* 泡沫 */
  float foam=0.;
  #ifdef NEAR
  if(wind>.36){
    /* 風大才有白浪頭：破在浪峰順風的一側，留下慢慢散開的網紋 */
    float top=smoothstep(.10,.52,vSw.y+dot(vSw.xz,normalize(uWind.xy+1e-4))*-1.6),cover=top*smoothstep(.36,.95,wind)*smoothstep(.38,.74,noise2((p-uDrift*.6)*.13+uTime*.05))*(1.-smoothstep(70.,140.,dist));
    if(cover>.02){float l=foamTex((p-uDrift*.5)*.16,.16),m=foamTex((p-uDrift*.5)*.53+.4,.53);foam=smoothstep(1.-cover*.72,1.32-cover*.72,l*.68+m*.42);}
  }
  #endif
  if(isleK>.001&&shore<9.5){
    /* 礁岸：湧浪一波一波推上來又退下去，同一時刻只有幾段岸在翻白；退下後水面留著泡沫網 */
    float calm=smoothstep(.15,.75,open),ph=noise2(p*.043+3.)*6.283+noise2(p*.13)*1.6,surge=.5+.5*sin(uTime*.79+ph),busy=smoothstep(.36,.70,noise2(p*.052+11.)*.72+noise2(p*.17-4.)*.28);
    float reach=(.35+2.5*surge*(.35+.65*busy))*(.75+1.1*wind),wash=exp(-pow(max(0.,shore)/reach,1.7))*(.13+.87*busy)*(.30+.70*surge)*(.74+.40*noise2(p*.93+uTime*.21)),lacek=smoothstep(8.6+3.*wind,.4,shore)*(.07+.33*busy+.22*wind)*(1.-.35*surge);
    float cover=clamp((wash+lacek)*calm+(1.-calm)*.16*smoothstep(.7,.05,shore),0.,.96);
    if(cover>.02){vec2 sl=vec2(sin(uTime*.79+ph),cos(uTime*.79+ph))*.22;float l=foamTex((p+sl)*.105,.105),m=foamTex((p-sl*.6)*.37+.23,.37),c=foamTex(p*1.31+sl*.3,1.31);
      float t=1.-cover;foam=max(foam,smoothstep(t*.95,t*.95+.30,l*.50+m*.34+c*.20)*isleK*mix(.45,1.,calm)*mix(.3,1.,open)*(.55+.45*smoothstep(.1,.7,cover)));}
  }
  foam=clamp(max(foam,smoothstep(.105,.38,stir)*.42),0.,.95);
  if(foam>.003){float fl=(.60+.40*max(dot(N,uSunDir),0.)*uSunVis*csh);vec3 white=TM((mix(uHorizon,uZenith,.45)*.62+uLightCol*(solarY*.62+.10)*uSunVis*csh)*fl)*mix(1.,open,isleK);
    if(uPhoto>.5)white=max(white,vec3(.70,.745,.76)*uLightK*open*(.80+.20*fl));col=mix(col,white,foam*.93);}
  if(uGlowTide>.004){
    float bn=noise2(p*1.9+vec2(uTime*.21,-uTime*.17))*noise2(p*.31-uTime*.04),cr=smoothstep(.10,.55,dot(g,V.xz)+vSw.y*.8),ds=min(1.,stir*6.)+smoothstep(2.6,.1,abs(shore-.6))*.8*isleK+cr*.45,sp=smoothstep(.62,.9,noise2(p*13.+uTime*.6))*.5;
    col+=vec3(.03,.42,1.)*(ds*(.35+1.1*bn)+sp*ds+smoothstep(.34,.6,bn)*.10)*uGlowTide*(1.-smoothstep(30.,170.,dist));
  }
  /* 空氣：越遠越融進天邊的顏色，海平線仍然看得出來 */
  float haze=1.-exp(-dist*(.00042+uFogDen*.045+uRain*.0016+max(0.,uMist-.18)*.0011));
  col=mix(col,skyMap(vec3(-V.x,.022,-V.z),2.6),clamp(haze,0.,.93)*mix(1.,open,isleK));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

function createOcean({T,renderer,U,WU,common}){
  const field=createRippleField(T,renderer,U),sky=createSkyMap(T,renderer,U,common),drift=new T.Vector2();
  Object.assign(WU,{uSpec:{value:field.texture},uSpecK:{value:field.scale},uSpecV:{value:field.rest},uSkyMap:{value:sky.texture},uDrift:{value:drift}});
  const vs=OCEAN_VS.replace('WAVES',waterWaveGLSL()),fs=OCEAN_FS.replace('RIPPLES',RIPPLE_GLSL).replace('SKYMAP',SKYMAP_GLSL);
  const make=near=>new T.ShaderMaterial({name:near?'外海':'外海遠',uniforms:WU,vertexShader:vs,fragmentShader:fs,defines:near?{NEAR:1}:{},depthWrite:false});
  const near=make(true),far=make(false);
  function update(dt,t,sea,force){
    /* 風帶著泡沫與貓掌風走：把每一刻的位移累加起來，風向轉了也不會跳 */
    const w=U.uWind.value;drift.x+=w.x*w.z*12*.24*dt;drift.y+=w.y*w.z*12*.24*dt;
    if(Math.abs(drift.x)>4096||Math.abs(drift.y)>4096)drift.set(0,0);
    field.update(t,sea);sky.update(t,force);
  }
  return{near,far,update,field,sky,photo(){near.toneMapped=far.toneMapped=false;near.needsUpdate=far.needsUpdate=true;sky.reset();},reset(){field.reset();sky.reset();}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={rippleSeeds,rippleVariance,rippleSlopes,RIPPLE_TILE,RIPPLE_COUNT,RIPPLE_GLSL,OCEAN_FS,OCEAN_VS};
