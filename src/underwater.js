/* ===== 水下鏡頭 =====
   魚靠近餌的時候，鏡頭潛到水裡。這裡照光在水中真正的走法來畫：
   ・水面從下往上看是一面鏡子（全反射），只有波面夠斜、或接近正上方時才看得到天空（折射、斯涅爾窗）
   ・水會吸光：紅光先消失，越遠越融進水色；朝上看比較亮，朝太陽那側更亮
   ・太陽折射進水裡，被波浪聚成一條條光柱，打在水底、石頭、魚背上就是同一組光紋
   每個地方的水不一樣：湖是綠的、有水草；暖海有珊瑚；大洋看不到底；冰湖頭頂是一整片冰；火山外海的黑沙冒著氣泡。 */
const UW_GLSL=`
uniform vec3 uwExt,uwScat,uwSun;uniform vec4 uwK,uwPing;uniform sampler2D uwCau;   // uwK：時間、陽光強度、水底深度、環境亮度
float uwCaustic(vec3 p,float soft){
  vec2 q=p.xz-uwSun.xz/max(.3,uwSun.y)*p.y;                                  // 沿著折射後的陽光往回找，是水面上哪一點聚的光
  float a=texture2D(uwCau,q*.23+vec2(uwK.x*.023,uwK.x*.016),soft).r,b=texture2D(uwCau,mat2(.8,.6,-.6,.8)*q*.19-vec2(uwK.x*.018,-uwK.x*.021),soft).r;
  return pow(min(a,b)*2.3,1.7);}
vec3 uwWater(vec3 d,float y){                                                 // 往這個方向看到的水色
  float up=d.y,s=max(dot(d,uwSun),0.);
  return uwScat*uwK.w*(mix(.20,1.,smoothstep(-.95,.12,up))+1.25*smoothstep(.02,.85,up)+uwK.y*(.55*s*s*s+1.1*pow(s,14.)))*exp(min(0.,y+1.3)*uwExt*.9);}
vec3 uwEcho(vec3 p){if(uwPing.w<=0.)return vec3(0.);float r=distance(p,uwPing.xyz)-uwPing.w,a=exp(-r*r*26.)+.30*smoothstep(-2.2,0.,r)*step(r,0.);   // 聲納：前緣一圈亮，後面拖一段餘光
  return vec3(.16,.85,.74)*a*exp(-uwPing.w*.17)*(.30+.5*uwK.w);}
vec3 uwFog(vec3 c,vec3 p){vec3 d=p-cameraPosition;float L=length(d);d/=max(L,1e-4);float far=smoothstep(7.,26.,L);vec3 t=exp(-uwExt*L*(1.+1.6*far))*(1.-far*far);return c*t+uwWater(d,mix((p.y+cameraPosition.y)*.5,cameraPosition.y,far))*(1.-t)+uwEcho(p);}   // 遠處一定完全融進水色，水底和水面才不會切出一條線
`;
/* 每種水：水色、每公尺吸光、水深、底質 */
const UW_PLACES={
  lake:   {scat:[0.092,0.172,0.100],ext:[0.4,0.2,0.31],deep:2.75,bed:'mud',weeds:1,litter:1,stones:'lake',fish:['bluegill','crappie','reba','perch']},
  lily:   {scat:[0.100,0.168,0.086],ext:[0.41,0.215,0.34],deep:2.45,bed:'mud',weeds:1,litter:1,pads:16,stones:'lake',fish:['bluegill','crappie','reba','perch']},
  deep:   {scat:[0.062,0.138,0.105],ext:[0.4,0.175,0.235],deep:4.2,bed:'mud',weeds:.35,litter:.6,stones:'lake',fish:['bluegill','crappie','reba','perch']},
  cave:   {scat:[0.016,0.100,0.110],ext:[0.24,0.085,0.075],deep:3.4,wall:[5.5,.42],bed:'gravel',weeds:0,litter:0,stones:'lake',dim:.42,fish:['reba','perch']},
  ice:    {scat:[0.098,0.195,0.208],ext:[0.3,0.115,0.115],deep:3.1,bed:'mud',weeds:.3,litter:.5,stones:'lake',ice:1,fish:['perch','crappie']},
  reef:   {scat:[0.055,0.3,0.375],ext:[0.25,0.07,0.056],deep:3.5,bed:'sand',coral:330,stones:'reef',fish:['amber','grouper2','mahi','sail']},
  karst:  {scat:[0.06,0.255,0.255],ext:[0.28,0.092,0.098],deep:3.6,bed:'sand',coral:240,stones:'reef',fish:['amber','grouper2']},
  blue:   {scat:[0.022,0.155,0.33],ext:[0.24,0.055,0.028],deep:60,bed:null,fish:['mahi','sail','amber','mahi']},
  fjord:  {scat:[0.036,0.145,0.155],ext:[0.34,0.125,0.115],deep:4.6,wall:[7,.22],bed:'gravel',stones:'lake',fish:['amber','grouper2']},
  berg:   {scat:[0.034,0.185,0.262],ext:[0.24,0.066,0.046],deep:60,bed:null,floes:1,fish:['amber']},
  volcano:{scat:[0.060,0.195,0.235],ext:[0.28,0.085,0.070],deep:3.8,bed:'black',stones:'lake',vents:1,fish:['amber','grouper2']}
};
const UW_LIKE={wood:'lake',dock:'lake',moon:'deep',atoll:'reef',arch:'karst',grotto:'reef',basalt:'karst'};
const uwPlaceOf=id=>UW_PLACES[id]?id:UW_LIKE[id]||null;

function createUnderwater(W,P,opts){
'use strict';
const c=opts||{},T=THREE,R=W.renderer,WON=c.WON||window.__WON||{},gl2=R.capabilities.isWebGL2;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,rand=(a,b)=>a+Math.random()*(b-a),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const tier=()=>window.__effectTier||window.__GFX||'high',low=()=>tier()==='low',high=()=>tier()==='high';
const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.03,60);scene.add(cam);
const tl=new T.TextureLoader(),pic=(f,srgb)=>{const t=tl.load(f);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(srgb)t.encoding=T.sRGBEncoding;return t;};
const wonTex=(f,srgb)=>WON.tex?WON.tex(f,srgb):pic('models/wonders/tex/'+f,srgb);
const X={uwExt:{value:new T.Vector3()},uwScat:{value:new T.Vector3()},uwSun:{value:new T.Vector3(0,1,0)},uwK:{value:new T.Vector4(0,1,2.7,1)},uwPing:{value:new T.Vector4(0,0,0,0)},uwCau:{value:wonTex('caustic.webp')}};

/* 讓任何材質泡進水裡：吸光、水色、光紋 */
const soaked=new WeakSet();
function soak(m,opts2){
  const opt=opts2||{};if(!m||soaked.has(m)||!m.isMaterial)return m;soaked.add(m);const before=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);m.fog=false;
  m.onBeforeCompile=(s,r)=>{if(before)before.call(m,s,r);Object.assign(s.uniforms,X);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vUw;').replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 q_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q_=instanceMatrix*q_;
      #endif
      vUw=(modelMatrix*q_).xyz;}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vUw;'+UW_GLSL)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      {float g_=uwCaustic(vUw,clamp(-vUw.y*.35-.4,0.,2.5));reflectedLight.directDiffuse*=mix(1.,.34+1.75*g_,clamp(-vUw.y*1.6,0.,1.)*${(opt.caustic??1).toFixed(2)});
      vec3 dim_=exp(min(0.,vUw.y)*uwExt*.55);reflectedLight.directDiffuse*=dim_;reflectedLight.indirectDiffuse*=dim_;}`)
      .replace('#include <tonemapping_fragment>','gl_FragColor.rgb=uwFog(gl_FragColor.rgb,vUw);\n#include <tonemapping_fragment>');};
  m.customProgramCacheKey=()=>key()+'|uw'+(opt.caustic??1);m.needsUpdate=true;return m;
}
const cloned=new WeakMap();
function soakClone(m){let k=cloned.get(m);if(!k){k=m.clone();k.onBeforeCompile=m.onBeforeCompile;k.customProgramCacheKey=m.customProgramCacheKey;cloned.set(m,soak(k));}return k;}
const each=(root,f)=>root.traverse(o=>{if(o.isMesh&&o.material)o.material=Array.isArray(o.material)?o.material.map(f):f(o.material);});

/* ---------- 四周的水 ---------- */
const SKYDOME='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const bg=new T.Mesh(new T.SphereGeometry(40,32,20),new T.ShaderMaterial({uniforms:X,vertexShader:SKYDOME,fragmentShader:UW_GLSL+'varying vec3 vD;void main(){gl_FragColor=vec4(uwWater(normalize(vD),cameraPosition.y),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}',side:T.BackSide,depthWrite:false}));
bg.renderOrder=-9;bg.frustumCulled=false;scene.add(bg);
const hemi=new T.HemisphereLight(0xffffff,0x101010,1);scene.add(hemi);
const sun=new T.DirectionalLight(0xffffff,1);scene.add(sun,sun.target);
{const s=sun.shadow,q=s.camera;s.mapSize.set(1024,1024);q.left=q.bottom=-4.2;q.right=q.top=4.2;q.near=.5;q.far=14;s.bias=-.0012;s.normalBias=.02;s.radius=3;}
const lamp=new T.PointLight(0xffe2b8,0,7,1.6);cam.add(lamp);lamp.position.set(.5,.9,.3);

/* ---------- 頭頂的水面 ---------- */
const mirror=new T.WebGLRenderTarget(4,4,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding}),mcam=new T.PerspectiveCamera(),mmat=new T.Matrix4(),noMirror=[];
const SU=Object.assign({},W.U,X,{uwMir:{value:mirror.texture},uwMat:{value:mmat},uwMirOn:{value:0},uwRip:W.WU?W.WU.uWaveTex:{value:null},uwBedC:{value:new T.Vector3(.1,.09,.06)},uwIce:{value:0},uwDrop:{value:new T.Vector4(0,0,-9,0)}});
const surf=new T.Mesh(new T.PlaneGeometry(70,70,low()?70:140,low()?70:140).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:SU,side:T.DoubleSide,extensions:{derivatives:true},
  vertexShader:`uniform float uTime,uSea,uwIce;uniform vec3 uWind;${waterWaveGLSL()}
    varying vec3 vW;varying vec2 vG;void main(){vec4 w=modelMatrix*vec4(position,1.);vec3 s=waterSample(w.xz,uTime,uWind,uSea)*(1.-uwIce);w.y+=s.y;vG=s.xz;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SH.common+UW_GLSL+`uniform sampler2D uwMir,uwRip;uniform mat4 uwMat;uniform float uwMirOn,uwIce;uniform vec3 uwBedC;uniform vec4 uwDrop;varying vec3 vW;varying vec2 vG;
    vec2 rip(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c)*((texture2D(uwRip,mat2(c,s,-s,c)*p).xy-.5)*2.);}
    void main(){
      vec3 V=normalize(vW-cameraPosition);float far=length(vW-cameraPosition);vec3 col;
      if(uwIce>.5){
        // 冰層底面：乳白的冰透著天光，裂紋、凍住的氣泡；餌線那裡是鑿開的洞
        vec2 p=vW.xz;float cr=texture2D(uwCau,p*.11).r*.6+texture2D(uwCau,p.yx*.047+.3).r*.6,bub=smoothstep(.62,.80,texture2D(uwCau,p*.83+.17).r)*texture2D(uwCau,p*.21).r,cloud=noise2(p*.6)*.6+noise2(p*2.3)*.4;
        float hole=1.-smoothstep(.20,.29,length(p)+.03*noise2(p*9.)),rim=smoothstep(.75,.24,length(p));
        vec3 ice=uwScat*uwK.w*(1.5+1.6*cloud+1.7*pow(cr,2.2)+.9*bub)*vec3(1.05,1.,.98)+uwScat*uwK.w*vec3(3.2,2.4,2.1)*rim*rim;
        col=mix(ice,uLightCol*uLightK*.55+vec3(.25,.34,.42)*uwK.w,hole);col=uwFog(col,vW);
      }else{
        vec2 g=vG;float fine=exp(-far*.16);g+=(rip(vW.xz*.21+uTime*vec2(.021,.013),.4)*.17+rip(vW.xz*.57-uTime*vec2(.034,-.027),1.9)*.14*fine+rip(vW.xz*1.55+uTime*vec2(-.05,.06),2.7)*.10*fine)*(1.15+2.1*uWind.z+.9*uSea);
        {vec2 e=vW.xz-uwDrop.xy;float r=length(e),a=uTime-uwDrop.z,w=exp(-pow((r-a*.55)*5.,2.))*exp(-a*1.1)*uwDrop.w;g+=e/max(r,.02)*w*sin((r-a*.55)*34.)*.8;}
        vec3 N=normalize(vec3(-g.x,1.,-g.y));float ci=clamp(dot(V,N),.002,1.),k=1.-1.7769*(1.-ci*ci);
        vec3 rf=reflect(V,N);rf.y=min(rf.y,-.02);rf=normalize(rf);
        vec3 under;
        if(uwMirOn>.5){vec4 m=uwMat*vec4(vW,1.);vec2 uv=m.xy/m.w+N.xz*vec2(.42,.55)*clamp(2.2/far,.12,1.);under=texture2D(uwMir,clamp(uv,.002,.998)).rgb;under=pow(under,vec3(2.2));under=mix(under,uwWater(rf,vW.y),.10);}
        else{float t=min((uwK.z+vW.y)/-rf.y,30.);vec3 a=exp(-uwExt*t);under=uwBedC*uwK.w*a+uwWater(rf,-uwK.z*.5)*(1.-a);under=uwFog(under,vW);}
        col=under;
        if(k>0.){float q=sqrt(k);vec3 A=normalize(1.333*V+(q-1.333*ci)*N);A.y=max(A.y,.004);
          float F=.02+.98*pow(1.-q,5.);
          envSoft=3.4;vec3 sky=uPhoto>.5?photoEnv(A):skyBase(A,false,true);sky+=uSunCol*uSunVis*(pow(max(dot(A,uSunDisk),0.),900.)*26.+pow(max(dot(A,uSunDisk),0.),60.)*.9);
          sky=min(sky,vec3(9.))*1.15;vec3 t=exp(-uwExt*far);sky=sky*t+uwWater(V,vW.y)*(1.-t);
          col=mix(sky,under,mix(1.,F,smoothstep(0.,.10,k)));}
      }
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`}));
surf.frustumCulled=false;scene.add(surf);noMirror.push(surf);

/* ---------- 水底 ---------- */
let place='lake',E=UW_PLACES.lake;
const bottomY=(x,z)=>{const r=Math.hypot(x,z);return -E.deep+.26*Math.sin(x*.4+.6)*Math.cos(z*.33)+.15*Math.sin(x*1.1+z*.7)+.05*Math.sin(x*2.9-z*2.2)+(E.wall?(r>E.wall[0]?(r-E.wall[0])*E.wall[1]*(1+.5*Math.sin(Math.atan2(z,x)*5+1)):0):r>8?(r-8)*.055:0);};
const bedU={uBedA:{value:null},uBedB:{value:null},uBedT:{value:new T.Vector4(.55,.9,0,0)},uBedTint:{value:new T.Vector3(1,1,1)}};   // 兩張貼圖的尺寸、沙紋、藻
const bedMat=new T.MeshStandardMaterial({roughness:.95,envMapIntensity:.25});
bedMat.onBeforeCompile=s=>{Object.assign(s.uniforms,bedU,{uNz2:W.WU?W.WU.uWaveTex:{value:null}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBp=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBp;uniform sampler2D uBedA,uBedB,uNz2;uniform vec4 uBedT;uniform vec3 uBedTint;float nB(vec2 p){return texture2D(uNz2,p*.0137).z*.55+texture2D(uNz2,p*.041+.37).z*.45;}')
    .replace('#include <map_fragment>',`
      vec2 bp=vBp.xz;float mA=nB(bp*2.6),mB=nB(bp*.9+3.7),pick=smoothstep(.40,.66,mA*.55+mB*.55);
      vec3 a_=pow(texture2D(uBedA,bp*uBedT.x).rgb,vec3(2.2)),b_=pow(texture2D(uBedB,mat2(.83,.56,-.56,.83)*bp*uBedT.y).rgb,vec3(2.2));
      float nr=1.-smoothstep(.7,2.6,distance(vUw,cameraPosition)),fine=1.;                                     // 貼近水底時補一層更細的砂粒，不然一張圖放大到糊掉
      if(nr>.01){vec2 fp=mat2(.76,-.65,.65,.76)*bp*uBedT.x*5.3;vec3 f_=pow(texture2D(uBedA,fp).rgb,vec3(2.2)),m_=pow(texture2D(uBedA,fp,5.).rgb,vec3(2.2));fine=mix(1.,clamp(dot(f_,vec3(.4))/max(dot(m_,vec3(.4)),.01),.35,1.9),nr*.85);}
      vec3 bed=mix(a_,b_,pick)*uBedTint*(.72+.62*mB)*fine;
      bed=mix(bed,bed*vec3(.62,.86,.40)+vec3(.006,.012,.002),uBedT.w*smoothstep(.35,.75,nB(bp*1.7+9.)));       // 薄薄一層藻
      diffuseColor.rgb*=bed;`)
    .replace('#include <normal_fragment_maps>',`
      {float hA=dot(a_,vec3(.4)),hB=dot(b_,vec3(.4)),h_=mix(hA,hB,pick)*.055+(fine-1.)*.0022;                                       // 由貼圖明暗推出顆粒的高低
      vec2 rd=vec2(.93,.36);float ph=dot(bp,rd)*15.+sin(bp.x*1.3+bp.y*.7)*1.6+mB*5.;h_+=uBedT.z*(.5+.5*sin(ph+.55*sin(ph)))*.020*smoothstep(.25,.6,mA+.2);
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 rA=cross(dy,normal),rB=cross(normal,dx);float dt=dot(dx,rA);vec3 gr=sign(dt)*(dFdx(h_)*rA+dFdy(h_)*rB);normal=normalize(abs(dt)*normal-gr);}`);};
bedMat.customProgramCacheKey=()=>'uwbed';soak(bedMat);
const bedGeo=(()=>{const g=new T.BufferGeometry(),P=[0,0,0],I=[],R0=72,S=96;for(let r=1;r<=R0;r++)for(let i=0;i<S;i++){const a=i/S*6.28318,d=30*Math.pow(r/R0,1.75);P.push(Math.cos(a)*d,0,Math.sin(a)*d);}
  for(let i=0;i<S;i++)I.push(0,1+(i+1)%S,1+i);for(let r=1;r<R0;r++)for(let i=0;i<S;i++){const j=(i+1)%S,a=1+(r-1)*S+i,b=1+(r-1)*S+j,q=1+r*S+i,d=1+r*S+j;I.push(a,b,q,b,d,q);}g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);return g;})();
const bed=new T.Mesh(bedGeo,bedMat);bed.receiveShadow=true;bed.frustumCulled=false;scene.add(bed);
const BEDS={
  mud:()=>({A:W.mudTex||wonTex('sand_d.jpg',true),B:pic('models/home/clean_pebbles_Diffuse.jpg',true),t:[.42,.80,.0,.85],tint:[.92,.86,.70]}),
  gravel:()=>({A:pic('models/home/clean_pebbles_Diffuse.jpg',true),B:wonTex('lime_d.jpg',true),t:[.70,.34,.0,.30],tint:[.80,.82,.80]}),
  sand:()=>({A:wonTex('sand_d.jpg',true),B:pic('models/home/coral_gravel_Diffuse.jpg',true),t:[.40,.62,1,.10],tint:[1.75,1.72,1.62]}),
  black:()=>({A:wonTex('sand_d.jpg',true),B:wonTex('lava_d.jpg',true),t:[.40,.30,1,.0],tint:[.36,.35,.37]})
};

/* ---------- 水草、落葉、睡蓮葉（貼圖：真實葉片掃描，tools/underwater/weeds.py） ---------- */
let sheet=null;const UWeed={uGone:{value:.55},uLook:{value:new T.Vector4(0,0,-1,1.5)}};   // 視線方向、魚離鏡頭多遠
function leafMaterial(kind){
  if(!sheet){sheet=pic('models/underwater/weeds.webp',true);sheet.wrapS=sheet.wrapT=T.ClampToEdgeWrapping;sheet.flipY=false;}
  const m=new T.MeshStandardMaterial({map:sheet,alphaTest:.42,side:T.DoubleSide,roughness:kind==='litter'?.9:.55,envMapIntensity:.6,vertexColors:false});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,UWeed,{uTime:W.U.uTime,uWind:W.U.uWind});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aSway;attribute vec4 aLook;uniform float uTime;uniform vec3 uWind;varying vec4 vLook;varying float vH;varying float vNear;').replace('#include <begin_vertex>',`#include <begin_vertex>
      {vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float id=o.x*1.31+o.z*.83+aSway.y*6.,h=aSway.x,sg=.10+.22*uWind.z;                 // 水草隨著一波波湧動一起倒，再各自輕晃
      float push=sin(uTime*.55+o.x*.35+o.z*.22)*.6+sin(uTime*.31+o.z*.4)*.4;
      transformed.x+=h*h*(.20*push+sg*.5*sin(uTime*.9+id)+.05*sin(uTime*2.1+id*2.+h*4.));transformed.z+=h*h*(.12*push+sg*.4*cos(uTime*.8+id*1.3)+.04*sin(uTime*1.8+id+h*5.));
      vLook=aLook;vH=h;vNear=distance((modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz,cameraPosition);}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vLook;varying float vH;varying float vNear;uniform float uGone;uniform vec4 uLook;')
      .replace('#include <alphatest_fragment>',`{float n_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vNear<uGone*(.45+n_*.8))discard;float c_=dot(normalize(vUw-cameraPosition),uLook.xyz);if(vNear<uLook.w&&c_>.955-.05*n_)discard;}   // 貼到鏡頭的、擋在魚前面的讓開
      {vec2 a=dFdx(vUv)*1024.,b=dFdy(vUv)*1024.;diffuseColor.a*=1.+.14*max(0.,.5*log2(max(dot(a,a),dot(b,b))));}
      #include <alphatest_fragment>`)
      .replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=vLook.rgb*mix(${kind==='litter'?'1.,1.':'.42,1.15'},smoothstep(0.,.7,vH));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n${kind==='litter'?'':'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.85,1.,.35)*uwK.w*(.10+.55*uwK.y*pow(max(dot(normalize(vUw-cameraPosition),uwSun),0.),3.)+.16*uwCaustic(vUw,1.)*uwK.y);'}`);};   // 葉子很薄：逆光時透出黃綠色
  m.customProgramCacheKey=()=>'uwleaf'+(kind==='litter'?1:0);return soak(m,{caustic:.8});
}
const cellUV={strip:(i,t,v)=>[.004+t*.992,(i*96+4+v*88)/1024],leaf:(i,t,v)=>[(i*256+4+t*248)/1024,(388+v*120)/1024],whorl:(i,t,v)=>[(i*256+3+t*250)/1024,(515+v*250)/1024],litter:(i,t,v)=>[(i*256+3+t*250)/1024,(771+v*250)/1024]};
function builder(){const P=[],U=[],S=[],I=[];return{n:()=>P.length/3,v(p,u,s){P.push(...p);U.push(...u);S.push(...s);},f(...i){I.push(...i);},done(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('aSway',new T.Float32BufferAttribute(S,2));g.setIndex(I);g.computeVertexNormals();return g;}};}
/* 苦草：一叢從同一個基部長出十來片帶狀長葉，上半段順著水流倒下。高度＝1 */
function ribbonClump(seed,lod){
  let s=seed*911+7;const rnd=()=>(s=s*16807%2147483647)/2147483647,b=builder(),N=lod?6:12,M=lod?5:11,TAU=6.28318;
  for(let k=0;k<N;k++){const az=k*2.39996+rnd()*.6,len=.55+.62*rnd(),w=(.0095+.006*rnd())*(lod?1.6:1),lean=.10+.32*rnd(),bend=.25+.75*rnd(),tw=(rnd()-.5)*2.2,cell=Math.floor(rnd()*4),x0=Math.cos(az)*.03*rnd(),z0=Math.sin(az)*.03*rnd(),base=b.n(),id=rnd();let x=x0,y=0,z=z0;
    for(let j=0;j<=M;j++){const t=j/M,e=Math.PI/2-lean*(.4+t)-bend*t*t*1.1,d=len/M;if(j){x+=Math.cos(az)*Math.cos(e)*d;z+=Math.sin(az)*Math.cos(e)*d;y+=Math.max(.02,Math.sin(e))*d;}
      const a=az+Math.PI/2+tw*t,sx=Math.cos(a)*w,sz=Math.sin(a)*w,cols=lod?2:3;for(let c0=0;c0<cols;c0++){const v=c0/(cols-1),q=(v-.5)*2,dip=cols===3&&c0===1?-w*.45:0;b.v([x+sx*q+Math.cos(az)*dip,y,z+sz*q+Math.sin(az)*dip],cellUV.strip(cell,t,v),[y,id]);}
      if(j){const c1=lod?2:3;for(let c0=0;c0<c1-1;c0++){const p=base+(j-1)*c1+c0,q=p+c1;b.f(p,q,p+1,p+1,q,q+1);}}}}
  return b.done();
}
/* 眼子菜：直立的莖，互生的半透明長橢圓葉，越往上越密 */
function pondweed(seed,lod){
  let s=seed*733+29;const rnd=()=>(s=s*16807%2147483647)/2147483647,b=builder(),K=lod?2:4;
  for(let k=0;k<K;k++){const a0=rnd()*6.28,ox=Math.cos(a0)*.07*rnd(),oz=Math.sin(a0)*.07*rnd(),H=.62+.38*rnd(),lx=(rnd()-.5)*.22,lz=(rnd()-.5)*.22,id=rnd(),at=t=>[ox+lx*t*t,H*t,oz+lz*t*t],M=lod?4:8,base=b.n();
    for(let j=0;j<=M;j++){const p=at(j/M);for(let i=0;i<3;i++){const a=i*2.0944;b.v([p[0]+Math.cos(a)*.0028,p[1],p[2]+Math.sin(a)*.0028],[.30,(3*96+48)/1024],[p[1],id]);}if(j)for(let i=0;i<3;i++){const a=base+(j-1)*3+i,c0=base+(j-1)*3+(i+1)%3;b.f(a,a+3,c0,c0,a+3,c0+3);}}
    const L=lod?9:17;for(let i=0;i<L;i++){const t=.10+.90*Math.pow(i/(L-1),.86),p=at(Math.min(1,t)),az=i*2.6+rnd()*.7,len=(.085+.045*rnd())*(1-.35*Math.pow(t,6)),up=.15+.75*t+(rnd()-.5)*.35,cell=Math.floor(rnd()*4),n=lod?1:3,o=b.n(),w=len*.19;
      for(let j=0;j<=n;j++){const u=j/n,r=u*len,dr=up-u*u*.9,x=p[0]+Math.cos(az)*r*Math.cos(dr*.8),z=p[2]+Math.sin(az)*r*Math.cos(dr*.8),y=p[1]+Math.sin(dr*.8)*r;for(const q of[-1,1]){const wave=Math.sin(u*9+i)*.006;b.v([x-Math.sin(az)*w*q,y+wave*q,z+Math.cos(az)*w*q],cellUV.leaf(cell,u,q*.5+.5),[y,id]);}if(j){const a=o+(j-1)*2;b.f(a,a+2,a+1,a+1,a+2,a+3);}}}}
  return b.done();
}
/* 聚藻：莖上一輪一輪的羽狀細葉，頂端密、底下稀 */
function milfoil(seed,lod){
  let s=seed*577+11;const rnd=()=>(s=s*16807%2147483647)/2147483647,b=builder(),K=lod?2:4;
  for(let k=0;k<K;k++){const a0=rnd()*6.28,ox=Math.cos(a0)*.09*rnd(),oz=Math.sin(a0)*.09*rnd(),H=.55+.45*rnd(),lx=(rnd()-.5)*.35,lz=(rnd()-.5)*.35,id=rnd(),at=t=>[ox+lx*t*t,H*t,oz+lz*t*t],N=lod?11:24,o0=b.n();
    for(let j=0;j<=5;j++){const p=at(j/5);for(const q of[-1,1])b.v([p[0]+q*.0022,p[1],p[2]],[.30,(48+q)/1024],[p[1],id]);if(j){const a=o0+(j-1)*2;b.f(a,a+2,a+1,a+1,a+2,a+3);}}
    for(let i=0;i<N;i++){const t=.06+.94*Math.pow((i+.5)/N,.80),p=at(t),r=(.034+.020*rnd())*(1-.62*Math.pow(t,9)),cup=.35+.9*t*t,cell=Math.floor(rnd()*4),tilt=rnd()*6.28,o=b.n(),y=p[1];
      b.v([p[0],y,p[2]],cellUV.whorl(cell,.5,.5),[y,id]);for(let q=0;q<6;q++){const a=q*1.0472+tilt,g=q*1.0472;b.v([p[0]+Math.cos(a)*r,y+r*cup*.7,p[2]+Math.sin(a)*r],cellUV.whorl(cell,.5+.5*Math.cos(g),.5+.5*Math.sin(g)),[y,id]);b.f(o,o+1+(q+1)%6,o+1+q);}}}
  return b.done();
}
const flatLeaf=cell=>{const b=builder();for(let j=0;j<=4;j++)for(const q of[0,1]){const t=j/4;b.v([t-.5,.03*Math.sin(t*3.1)+.05*Math.pow(Math.abs(t-.5)*2,2),(q-.5)*.98],cellUV.litter(cell,t,q),[0,0]);}for(let j=0;j<4;j++){const a=j*2;b.f(a,a+1,a+2,a+1,a+3,a+2);}return b.done();};
function crop(geo,mat,items,shadow){   // items：[x,y,z,尺寸xz,尺寸y,方位,傾斜,色r,g,b]
  if(!items.length)return null;const g=new T.BufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);const look=new Float32Array(items.length*4),im=new T.InstancedMesh(g,mat,items.length),m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  items.forEach((p,i)=>{im.setMatrixAt(i,m4.compose(new T.Vector3(p[0],p[1],p[2]),q.setFromEuler(e.set(p[6]*Math.cos(i),p[5],p[6]*Math.sin(i),'YXZ')),new T.Vector3(p[3],p[4],p[3])));look.set([p[7],p[8],p[9],1],i*4);});
  g.setAttribute('aLook',new T.InstancedBufferAttribute(look,4));im.frustumCulled=false;im.castShadow=!!shadow;im.receiveShadow=true;return im;
}

/* ---------- 每個地方的佈置：第一次到才做 ---------- */
const sets=new Map(),physics=new FishingPhysics();let here=null;
const LEAF={val:null,pond:null,mil:null,litter:null};
function seeded(n){let s=n;return()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);}
function weeds(root,k){
  const rnd=seeded(311),q=(low()?.45:tier()==='mid'?.7:1)*k,mat=leafMaterial('weed'),L={v:[[],[]],p:[[],[]],m:[[],[]]};
  const thick=(x,z)=>.5+.5*Math.sin(x*.62+Math.sin(z*.41)*1.9)*Math.sin(z*.57+Math.sin(x*.37)*1.6);
  for(let i=0,n=0;i<4200&&n<330*q;i++){
    const a=rnd()*6.283,r=1.15+Math.pow(rnd(),.75)*10.5,x=Math.cos(a)*r,z=Math.sin(a)*r;if(thick(x,z)<.30+.32*rnd())continue;n++;
    const y=bottomY(x,z)-.03,near=r<3.4,room=-y-.12,tall=near?.42+.5*rnd():.8+1.35*rnd(),kind=rnd()<.52?'v':rnd()<.55?'p':'m',h=Math.min(tall*(kind==='v'?1.15:.95),room),w=kind==='v'?.85+.4*rnd():.9+.5*rnd(),g=.75+.5*rnd(),old=rnd();
    const col=kind==='v'?[g*(.95+.35*old),g*1.12,g*.72]:kind==='p'?[g*(.78+.3*old),g*.80,g*.60]:[g*(.95+.5*old),g*1.05,g*.80];
    L[kind][r<4.6?0:1].push([x,y,z,w*Math.max(.55,h*.8),h,rnd()*6.283,.10*rnd(),...col]);}
  const make={v:ribbonClump,p:pondweed,m:milfoil};
  for(const kind in L)for(const lod of[0,1])for(let v=0;v<2;v++){const im=crop(make[kind](v+1,lod),mat,L[kind][lod].filter((_,i)=>i%2===v),!lod&&high());if(im)root.add(im);}
}
function litter(root,k){const rnd=seeded(97),L=[[],[],[],[]],mat=leafMaterial('litter');
  for(let i=0;i<(low()?40:110)*k;i++){const a=rnd()*6.283,r=.3+Math.pow(rnd(),.7)*8,x=Math.cos(a)*r,z=Math.sin(a)*r,w=.07+.075*rnd(),t=.35+.55*rnd();L[i%4].push([x,bottomY(x,z)+.012,z,w,w*1.4,rnd()*6.283,(rnd()-.5)*.35,t*.80,t*.72,t*.60]);}
  L.forEach((q,i)=>{const im=crop(flatLeaf(i),mat,q);if(im)root.add(im);});}
/* 換成簡化過的幾何；簡化檔還沒到就先用原檔，到了再換 */
function slim(m,l){let n=0;const full=m.geometry,go=()=>{const g=rockLevel(full,l);if(g!==full)m.geometry=g;else if(++n<30)setTimeout(go,1500);};go();}
/* 水底的石頭：和岸上同一種岩石 */
function stones(root,kind,dark){loadRocks(T,kind,s=>{
  const mat=soak(rockSkin(s.material.clone(),s.kind,null)),own={stones:s.stones,material:mat},rnd=seeded(53),list=[];mat.envMapIntensity=.45;if(dark)mat.color.setScalar(.34);
  for(const [x,z,w] of [[2.2,-2.0,1.5],[-3.3,1.6,1.9],[-1.6,-4.6,2.7],[4.6,3.4,2.2]])for(const [dx,dz,k] of [[0,0,1],[.72,.30,.52],[-.55,.52,.40],[.18,-.70,.33],[.95,-.42,.22]])list.push([x+dx*w,z+dz*w,w*k]);
  for(let i=0;i<20;i++){const a=i*2.4+rnd()*.8,r=1.7+Math.sqrt(i/20)*8.6;list.push([Math.cos(a)*r,Math.sin(a)*r,.16+rnd()*rnd()*1.0]);}
  list.forEach(([x,z,w],i)=>{const m=placeRock(T,own,i,[x,bottomY(x,z)+(kind==='reef'?-.02:.10)*w,z],w,i*2.17,(rnd()-.5)*.24,(rnd()-.5)*.24);if(w<.7)m.castShadow=false;slim(m,1);root.add(m);physics.addObject(m,()=>root.visible,'水下岩石');});
  /* 鋪在底上的小礫石：讓水底有高低，不是一張貼平的圖 */
  new T.GLTFLoader().load('models/tide/rubble.glb',g=>{const S=[];g.scene.traverse(o=>{if(o.isMesh)S.push(o.geometry);});const n=low()?26:70;S.slice(0,5).forEach((geo,k)=>{const im=new T.InstancedMesh(geo,mat,n),m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
    for(let i=0;i<n;i++){const a=rnd()*6.283,r=.15+Math.pow(rnd(),.62)*6.5,x=Math.cos(a)*r,z=Math.sin(a)*r,w=.018+Math.pow(rnd(),3)*.13;im.setMatrixAt(i,m4.compose(new T.Vector3(x,bottomY(x,z)+w*.10,z),q.setFromEuler(e.set(rnd()*.6,rnd()*6.28,rnd()*.6)),new T.Vector3(w,w*(.8+rnd()*.5),w)));}
    im.frustumCulled=false;im.receiveShadow=true;root.add(im);});},undefined,()=>{});
},()=>{});}
function branches(root){new T.GLTFLoader().load('dry_branches_medium_01.glb',g=>{const mats=new Map();for(const [x,z,width,ry] of [[-1.8,-1.4,3.1,.8],[3,2,2.5,2.1]]){
  const o=g.scene.clone(true),wrap=new T.Group();wrap.add(o);wrap.updateMatrixWorld(true);const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),k=width/Math.max(size.x,size.z,.001);o.position.sub(box.getCenter(new T.Vector3()));wrap.scale.setScalar(k);wrap.rotation.y=ry;wrap.position.set(x,bottomY(x,z)+size.y*k*.32,z);
  each(o,m=>{if(!mats.has(m)){const q=m.clone();q.roughness=.9;q.envMapIntensity=.45;q.color.multiplyScalar(.62);mats.set(m,soak(q));}return mats.get(m);});o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;slim(m,1);}});root.add(wrap);physics.addObject(wrap,()=>root.visible,'水下沉木岩石');}},undefined,()=>{});}
function reef(root,n,s){
  const stub={optics:{add(){}},submerged:{add(){}}},cr=createCorals(T,stub,{path:'models/wonders/',close:true,range:()=>low()?[.4,1.2,3,7]:tier()==='mid'?[.9,2.2,5,10]:[1.4,3.4,7.5,12]});
  const deep=E.deep,p=cr.plant({near:root,w:{id:'uw'+place,map:[0,0,26]}},(x,z)=>-bottomY(x,z),(x,z)=>Math.hypot(x,z)<.9?0:5,low()?Math.round(n*.5):n);s.coral=p;}
/* 睡蓮葉：從底下看是一片片深色的圓，葉脈透著光，長長的葉柄垂到湖底 */
function pads(root,n){
  const rnd=seeded(71),mat=soak(new T.MeshStandardMaterial({color:0x2c4a1c,roughness:.6,side:T.DoubleSide,envMapIntensity:.4}),{caustic:0}),prev=mat.onBeforeCompile,key=mat.customProgramCacheKey;
  mat.onBeforeCompile=(sh,r)=>{prev(sh,r);sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPad=position.xz;').replace('#include <common>','#include <common>\nvarying vec2 vPad;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vPad;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float r=length(vPad),a=atan(vPad.y,vPad.x),v=smoothstep(.16,.0,abs(sin(a*8.+.4*sin(r*9.)))*(.35+r));totalEmissiveRadiance+=mix(vec3(.030,.058,.008),vec3(.12,.15,.03),v*(1.-r*.6))*uwK.w*(.35+.75*uwK.y);}');};mat.customProgramCacheKey=()=>key()+'pad';
  const disc=new T.CircleGeometry(1,30,.16,6.0);disc.rotateX(-Math.PI/2);const im=new T.InstancedMesh(disc,mat,n),st=new T.InstancedMesh(new T.CylinderGeometry(.0045,.006,1,5,6,true),soak(new T.MeshStandardMaterial({color:0x5a4a22,roughness:.7})),n),m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  for(let i=0;i<n;i++){const a=rnd()*6.283,r=1.1+Math.sqrt(rnd())*5.5,x=Math.cos(a)*r,z=Math.sin(a)*r,w=.13+.15*rnd(),bx=x+(rnd()-.5)*.8,bz=z+(rnd()-.5)*.8,by=bottomY(bx,bz),d=new T.Vector3(x-bx,-.01-by,z-bz),l=d.length();
    im.setMatrixAt(i,m4.compose(new T.Vector3(x,-.012,z),q.setFromEuler(e.set((rnd()-.5)*.08,rnd()*6.28,(rnd()-.5)*.08)),new T.Vector3(w,1,w)));st.setMatrixAt(i,m4.compose(new T.Vector3((x+bx)/2,(by-.01)/2,(z+bz)/2),q.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,l,1)));}
  im.frustumCulled=st.frustumCulled=false;im.castShadow=true;root.add(im,st);}
/* 浮冰：頭頂的一塊塊冰，水下的部分透著藍光 */
let iceMat=null,icePair=null;
function floes(root){loadRocks(T,'lake',s=>{const m=soak(new T.MeshPhysicalMaterial({color:0xcfe8f4,roughness:.34,clearcoat:.5,clearcoatRoughness:.3,envMapIntensity:1,normalMap:s.material.normalMap}),{caustic:.5}),rnd=seeded(19);m.emissive=new T.Color(.05,.13,.17);
  iceMat=m;
  /* 冰山露出水面的只有一成：水下是往下收窄的大冰塊，所以石形倒過來、拉長 */
  const put=(i,x,z,w,tall,to)=>{const g=new T.Group(),k=placeRock(T,{stones:s.stones,material:m},i,[0,0,0],w,rnd()*6.28,(rnd()-.5)*.25,(rnd()-.5)*.25);g.add(k);g.rotation.x=Math.PI;g.scale.y=tall;g.position.set(x,.07*w,z);(to||root).add(g);if(w>3)physics.addObject(g,()=>root.visible&&!!roam,'冰山',true);};
  icePair=new T.Group();root.add(icePair);icePair.rotation.y=-camA0;put(0,-8.8,2.3,8.5,1.35,icePair);put(3,-13,-6.2,12,1.2,icePair);
  for(let i=0;i<11;i++){const a=i*2.4+rnd(),r=3.6+Math.sqrt(i/11)*13;put(i+1,Math.cos(a)*r,Math.sin(a)*r,.9+rnd()*rnd()*4,1.15);}},()=>{});}

/* 冰洞漏下來的那一柱光 */
function hole(root){const m=new T.Mesh(new T.CylinderGeometry(.21,.62,2.6,28,1,true),new T.ShaderMaterial({uniforms:X,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec3 vP;varying vec3 vN2;varying float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN2=normalize(mat3(modelMatrix)*normal);vY=uv.y;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:UW_GLSL+'varying vec3 vP;varying vec3 vN2;varying float vY;void main(){vec3 d=normalize(vP-cameraPosition);float e=pow(abs(dot(d,vN2)),1.6),f=.75+.5*texture2D(uwCau,vec2(atan(vN2.x,vN2.z)*.35+uwK.x*.01,uwK.x*.006),3.).r;gl_FragColor=vec4((uwScat*.75+vec3(.02,.025,.028))*uwK.w*e*f*vY*vY*exp(-uwExt*distance(vP,cameraPosition)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));m.position.y=-1.3;m.renderOrder=4;m.frustumCulled=false;root.add(m);noMirror.push(m);}

/* ---------- 懸浮物、氣泡、光柱 ---------- */
const PU=Object.assign({uSize:{value:900},uLit:{value:1}},X);
const snow=(()=>{const n=low()?420:1100,g=new T.BufferGeometry(),p=new Float32Array(n*3),q=new Float32Array(n*2);for(let i=0;i<n;i++){p[i*3]=Math.random();p[i*3+1]=Math.random();p[i*3+2]=Math.random();q[i*2]=Math.random();q[i*2+1]=Math.random();}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('aR',new T.BufferAttribute(q,2));
  const m=new T.Points(g,new T.ShaderMaterial({uniforms:PU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`uniform vec4 uwK;attribute vec2 aR;uniform float uSize;varying float vA;varying vec3 vP;
    void main(){float t=uwK.x;vec3 B=vec3(5.6,3.2,5.6),w=position*B+vec3(t*.021+sin(t*.23+aR.x*40.)*.05,-t*.010*(.4+aR.y)+sin(t*.31+aR.y*30.)*.03,t*.013+cos(t*.19+aR.x*50.)*.05);
      vec3 c=cameraPosition;w=mod(w-c+B*.5,B)-B*.5+c;float d=distance(w,c);vP=w;vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;
      float r=.0011+.0021*aR.x*aR.x*aR.x;gl_PointSize=clamp(uSize*(r+.0032*abs(1./max(d,.12)-1./1.6)*.55)/max(-v.z,.05),1.3,46.);                     // 太近的失焦成一團淡淡的光斑
      float blur=clamp(uSize*r/max(-v.z,.05)/gl_PointSize,0.,1.);vA=(w.y>-.02||w.y<-uwK.z)?0.:mix(.05,1.,blur*blur)*smoothstep(2.8,1.6,d)*smoothstep(.10,.3,d)*(.35+.65*aR.y);}`,
    fragmentShader:UW_GLSL+`varying float vA;varying vec3 vP;uniform float uLit;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||vA<.004)discard;float l=.35+1.5*uwCaustic(vP,1.5)*uwK.y;gl_FragColor=vec4((uwScat*3.2+vec3(.05))*uwK.w*l*uLit,vA*(1.-r*r)*.8);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`}));m.frustumCulled=false;m.renderOrder=6;return m;})();scene.add(snow);noMirror.push(snow);
const BU=Object.assign({uSize:{value:900},uSrc:{value:Array.from({length:4},()=>new T.Vector4(0,-9,0,0))}},X);
const foam=(()=>{const n=low()?60:150,g=new T.BufferGeometry(),p=new Float32Array(n*3),q=new Float32Array(n*2);for(let i=0;i<n;i++){p[i*3]=Math.random();p[i*3+1]=Math.random();p[i*3+2]=Math.random();q[i*2]=i%4;q[i*2+1]=Math.random();}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('aR',new T.BufferAttribute(q,2));
  const m=new T.Points(g,new T.ShaderMaterial({uniforms:BU,transparent:true,depthWrite:false,vertexShader:`uniform vec4 uwK;attribute vec2 aR;uniform float uSize;uniform vec4 uSrc[4];varying float vA;varying vec3 vP;
    void main(){vec4 s=aR.x<.5?uSrc[0]:aR.x<1.5?uSrc[1]:aR.x<2.5?uSrc[2]:uSrc[3];float H=-s.y,sp=.22+.16*position.z,u=fract(position.y+uwK.x*sp/max(H,.4)),sway=.03+.10*u;
      vec3 w=vec3(s.x+(position.x-.5)*.10*(1.+3.*u)+sin(uwK.x*3.+position.y*40.+u*14.)*sway,s.y+u*H,s.z+(position.z-.5)*.10*(1.+3.*u)+cos(uwK.x*2.7+position.x*40.+u*12.)*sway);
      vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;float r=(.0018+.0062*aR.y*aR.y)*(.7+.6*u);gl_PointSize=clamp(uSize*r/max(-v.z,.05),1.5,60.);vP=w;vA=step(aR.y,s.w)*step(.001,s.w)*smoothstep(1.,.96,u)*smoothstep(.12,.3,-v.z);}`,
    fragmentShader:UW_GLSL+`varying float vA;varying vec3 vP;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.||vA<.01)discard;float edge=smoothstep(.55,1.,r),hi=smoothstep(.34,.0,length(q-vec2(-.28,-.42))),lo=smoothstep(.5,.0,length(q-vec2(.2,.62)))*.5;   // 氣泡：邊緣全反射發亮、上方一點高光
      vec3 c=uwScat*uwK.w*(1.2+5.*edge)+vec3(.9,.97,1.)*uwK.w*(hi+lo)*(.5+uwK.y);gl_FragColor=vec4(uwFog(c,vP),vA*clamp(.10+.75*edge+hi+lo,0.,1.));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`}));m.frustumCulled=false;m.renderOrder=5;return m;})();scene.add(foam);
/* 光柱：沿著視線一步步往前走，每一步算「這一點往太陽方向回推，水面聚了多少光」，加總起來就是從水面斜射下來的一道道光。
   分三段（魚前面、魚附近、遠處），各自和場景比深度，所以光柱會被魚和石頭擋住 */
const shafts=[[.25,1.1,4,.6,4.3,.58],[1.1,2.8,6,1.3,4.5,.56],[2.8,10.5,14,2.9,5.3,.46]].map(([a,b,n,z,lod,top])=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:Object.assign({uW:{value:new T.Vector2(a,b)}},X),transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:UW_GLSL+(gl2?'#define UWLOD(q) texture2DLodEXT(uwCau,q,'+lod.toFixed(1)+').r\n':'#define UWLOD(q) texture2D(uwCau,q,'+(lod-.4).toFixed(1)+').r\n')+`varying vec3 vP;uniform vec2 uW;void main(){vec3 d=normalize(vP-cameraPosition);float s=max(dot(d,uwSun),0.),n=.5+.55*(fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*floor(mod(uwK.x*60.,64.)),vec2(.06711056,.00583715))))-.5),st=(uW.y-uW.x)/${n}.;
      vec2 tilt=uwSun.xz/max(.3,uwSun.y),mv=vec2(uwK.x*.0085,uwK.x*.005);vec3 g=vec3(0.);float hit=0.,all=1e-4;
      for(int i=0;i<${n};i++){float L=uW.x+(float(i)+n)*st;vec3 p=cameraPosition+d*L;if(p.y>-.02||p.y<-uwK.z)continue;
        float a=UWLOD((p.xz-tilt*p.y)*.15+mv);vec3 t=exp(-uwExt*(L-p.y*1.1))*smoothstep(0.,-.5,p.y);g+=t;hit+=smoothstep(.17,${top},a)*t.g;all+=t.g;}
      float beam=pow(clamp((hit/all-.16)*2.5,0.,1.),1.5);                              // 只留比平均亮的部分：一道一道的光，而不是一片霧
      vec3 hue=mix(uwScat,vec3(max(uwScat.g,uwScat.b)),.22);gl_FragColor=vec4(hue*(uwK.w*uwK.y)*g*st*beam*(.30+.50*s*s+.6*pow(s,8.)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`}));m.position.z=-z;m.userData.d=z;m.frustumCulled=false;m.renderOrder=4;cam.add(m);noMirror.push(m);return m;});

/* ---------- 釣組：遊戲裡那支浮標的水下部分、微彎的子線、開口的咬鉛、鉤、扭動的蚯蚓 ---------- */
const rig=new T.Group();scene.add(rig);const BAIT=new T.Vector3(0,-1.32,0),V3=(x,y,z)=>new T.Vector3(x,y,z);
let floatBody=null;
function dressFloat(){if(floatBody)rig.remove(floatBody);floatBody=(P.bobber||new T.Group()).clone(true);floatBody.visible=true;floatBody.position.set(0,0,0);floatBody.rotation.set(0,0,0);floatBody.scale.setScalar(2);floatBody.traverse(o=>{o.visible=true;o.layers.set(0);if(o.isMesh)o.castShadow=true;});each(floatBody,soakClone);rig.add(floatBody);}
const steel=soak(new T.MeshStandardMaterial({color:0xaeb4ba,metalness:.95,roughness:.28,envMapIntensity:1.4})),lead=soak(new T.MeshStandardMaterial({color:0x5d6166,metalness:.55,roughness:.55}));
{const L=new T.CatmullRomCurve3([V3(0,-.20,0),V3(.006,-.5,.004),V3(.003,-.95,-.003),V3(-.004,-1.16,.002),V3(0,-1.262,0)]);
  const line=new T.Mesh(new T.TubeGeometry(L,40,.0011,5),soak(new T.MeshPhysicalMaterial({color:0xdfe9e8,roughness:.12,transparent:true,opacity:.42,clearcoat:1,envMapIntensity:1.5})));rig.add(line);
  for(const [y,r] of [[-.93,.0105],[-.965,.0085]]){const s=new T.Mesh(new T.SphereGeometry(r,16,12),lead);s.position.set(.003,y,-.003);s.scale.y=1.12;rig.add(s);const slit=new T.Mesh(new T.BoxGeometry(r*2.02,r*2.3,r*.16),soak(new T.MeshStandardMaterial({color:0x1d1f21,roughness:.9})));slit.position.copy(s.position);slit.position.z+=r*.55;slit.scale.z=2.2;rig.add(slit);}
  const J=[V3(0,-1.262,0),V3(0,-1.275,0),V3(0,-1.305,0),V3(.0008,-1.322,0),V3(.0055,-1.3345,0),V3(.0125,-1.337,0),V3(.0188,-1.331,0),V3(.0205,-1.3205,0),V3(.0202,-1.312,0)];
  rig.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(J),46,.00105,8),steel));const eye=new T.Mesh(new T.TorusGeometry(.0026,.0009,8,18),steel);eye.position.y=-1.2595;rig.add(eye);const tip=new T.Mesh(new T.ConeGeometry(.00108,.007,8),steel);tip.position.set(.0201,-1.3085,0);rig.add(tip);const barb=new T.Mesh(new T.ConeGeometry(.0007,.0055,6),steel);barb.position.set(.0190,-1.3145,0);barb.rotation.z=2.6;rig.add(barb);}
const wormU={uW:{value:0}},worm=(()=>{const C2=new T.CatmullRomCurve3([V3(-.010,-1.283,.004),V3(.003,-1.300,-.003),V3(-.002,-1.318,.002),V3(.008,-1.336,.002),V3(.020,-1.334,-.002),V3(.026,-1.348,.004),V3(.018,-1.368,.006),V3(.026,-1.386,-.002),V3(.016,-1.404,.003)]),g=new T.TubeGeometry(C2,140,.0040,10),p=g.attributes.position,u=g.attributes.uv,v=V3(0,0,0),q=V3(0,0,0);
  for(let i=0;i<p.count;i++){const t=u.getX(i);C2.getPoint(t,q);v.fromBufferAttribute(p,i).sub(q);const ring=1+.10*Math.sin(t*330),clit=1+.30*Math.exp(-Math.pow((t-.30)*15,2)),end=Math.pow(Math.min(1,Math.min(t*14,(1-t)*9)),.5);v.multiplyScalar(ring*clit*(.35+.65*end)*(1-.22*t));p.setXYZ(i,q.x+v.x,q.y+v.y,q.z+v.z);}g.computeVertexNormals();
  const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.38,clearcoat:.6,clearcoatRoughness:.3,envMapIntensity:.8});m.onBeforeCompile=s=>{s.uniforms.uW=wormU.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uW;varying float vT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvT=uv.x;{float e=max(0.,abs(uv.x-.42)-.16)*2.;transformed.x+=e*(sin(uW*3.1+uv.x*9.)*.007+sin(uW*7.3+uv.x*17.)*.002);transformed.z+=e*cos(uW*2.6+uv.x*8.)*.007;}').replace('#include <uv_pars_vertex>','#include <uv_pars_vertex>\n');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vT;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.40,.105,.075),vec3(.56,.23,.17),.5+.5*sin(vT*330.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.30,.20),exp(-pow((vT-.30)*15.,2.))*.75);diffuseColor.rgb*=.75+.5*vT;');};m.customProgramCacheKey=()=>'worm';
  return new T.Mesh(g,soak(m));})();worm.castShadow=true;rig.add(worm);

// 美人魚：用角色設定圖的正面／背面去背圖，在水中永遠面向鏡頭，尾巴與頭髮有擺動
const merTL=new T.TextureLoader(), merUni={uSwim:{value:0},uAmp:{value:0}}; let merG=null;
function merSprite(){ if(merG) return merG; const g=new T.Group();
  const mk=(file,ry)=>{ const t=merTL.load(file); t.encoding=T.sRGBEncoding; t.anisotropy=4;
    const m=new T.MeshStandardMaterial({map:t,alphaTest:.4,roughness:.55,metalness:.1,emissive:new T.Color(0x0a2a3a),emissiveIntensity:.35});
    m.onBeforeCompile=s=>{ s.uniforms.uSwim=merUni.uSwim; s.vertexShader='uniform float uSwim;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ty_ = clamp(0.48 - uv.y, 0.0, 1.0);\ntransformed.x += sin(uSwim*2.2 - uv.y*7.0)*ty_*ty_*0.16;\nfloat hy_ = smoothstep(0.55, 0.95, uv.y)*abs(position.x)*4.0;\ntransformed.x += sin(uSwim*1.3 + uv.y*5.0)*hy_*0.012;'); };
    const me=new T.Mesh(new T.PlaneGeometry(.497,1,10,48),m);   /* 新設定圖的寬高比（張開雙手） */ me.rotation.y=ry; me.frustumCulled=false; g.add(me); };
  mk('mer_front2.png',0); mk('mer_back2.png',Math.PI); g.userData.mer=true; merG=g; return g; }


/* ---------- 換地點 ---------- */
function dress(id){
  if(here&&here.id===id)return;if(here)here.root.visible=false;place=id;E=UW_PLACES[id];
  bed.visible=!!E.bed;if(E.bed){const p=bedGeo.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,bottomY(p.getX(i),p.getZ(i)));p.needsUpdate=true;bedGeo.computeVertexNormals();
    const b=BEDS[E.bed]();bedU.uBedA.value=b.A;bedU.uBedB.value=b.B;bedU.uBedT.value.set(...b.t);bedU.uBedTint.value.set(...b.tint);SU.uwBedC.value.set(...b.tint).multiplyScalar(.16);}
  SU.uwIce.value=E.ice?1:0;
  here=sets.get(id);if(here){here.root.visible=true;sets.delete(id);sets.set(id,here);return;}
  for(const [k,old] of sets){if(sets.size<2)break;sets.delete(k);scene.remove(old.root);old.coral?.dispose?.();old.root.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.geometry)m.geometry.dispose();if(/^Coral/.test(m.name)&&m.material)m.material.dispose();});}   // 手機記憶體有限：只留最近兩處的水底
  const root=new T.Group();root.name='Underwater-'+id;scene.add(root);here={id,root};sets.set(id,here);
  if(E.weeds)weeds(root,E.weeds);if(E.litter){litter(root,E.litter);branches(root);}if(E.stones)stones(root,E.stones,E.bed==='black');if(E.coral)reef(root,E.coral,here);if(E.pads)pads(root,E.pads);if(E.floes)floes(root);if(E.ice)hole(root);
}
/* 魚身上的反光：用這裡的水做一張環境貼圖，不是岸上的天空 */
let envKey='',envMap=null;
function reflectWater(){
  const key=place+Math.round(X.uwK.value.w*6)+Math.round(X.uwK.value.y*4)+Math.round(X.uwSun.value.x*3);if(key===envKey)return;envKey=key;
  const s=new T.Scene();s.add(new T.Mesh(new T.SphereGeometry(5,32,20),new T.ShaderMaterial({uniforms:X,side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:UW_GLSL+'varying vec3 v;void main(){vec3 d=normalize(v);float w=smoothstep(.58,.74,d.y);gl_FragColor=vec4(uwWater(d,-1.3)*1.5+w*uwK.w*(vec3(.55,.75,.8)+uwScat*4.)+vec3(3.,2.8,2.3)*uwK.y*pow(max(dot(d,uwSun),0.),180.),1.);\n#include <encodings_fragment>\n}'})));
  const g=new T.PMREMGenerator(R),t=R.toneMapping,rt=R.getRenderTarget();try{R.toneMapping=T.NoToneMapping;const r=g.fromScene(s,.03);if(envMap)envMap.dispose();envMap=r;}finally{R.toneMapping=t;R.setRenderTarget(rt);g.dispose();s.children[0].geometry.dispose();s.children[0].material.dispose();}
}

/* ---------- 魚 ---------- */
let roam=null,lampK=1;   // roam：水下探索（鏡頭由 dive.js 開），這時沒有釣組、沒有正在靠近的魚
let on=false,fish=null,uni=null,fd=null,prog=0,biteT=-1,camA=0,yaw=0,tt=0,cameraReady=false;
const S=new T.Vector3(),C=new T.Vector3(),dirv=new T.Vector3(),perp=new T.Vector3(),pos=new T.Vector3(),prev=new T.Vector3(),focus=new T.Vector3(),aim=new T.Vector3(),look=new T.Vector3();
const focus0=new T.Vector3();let camA0=0;const shoal=[];let shoalRetry=0;   // 背景的魚用自己的動作參數，不影響靠近餌的那一條
function clearShoal(){for(const a of shoal){scene.remove(a.group);a.group.traverse(m=>{if(m.isMesh){m.geometry.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(k=>k.dispose());}});}shoal.length=0;shoalRetry=0;}
function populateShoal(){
  if(!fd||!window.__MDL)return;const ids=E.fish,count=Math.min(low()?3:tier()==='mid'?5:8,ids.length*(ids.length<3?2:3));
  for(let i=shoal.length;i<count;i++){const id=ids[i%ids.length],sp=P.SPECIES.find(s=>s.id===id);if(!sp||!window.__MDL.fishReady(id))continue;const f=window.__MDL.fish(sp);if(!f)continue;
    each(f.group,m=>soak(m));f.group.scale.setScalar(.16+(i%4)*.075);scene.add(f.group);shoal.push({...f,angle:i*2.399,radius:2.4+(i%3)*.85,phase:i*1.71,speed:.065+(i%4)*.013});}
}
function shoalTick(dt){
  shoalRetry-=dt;if(shoalRetry<=0&&shoal.length<8){shoalRetry=1.2;populateShoal();}
  for(const a of shoal){a.angle+=dt*a.speed;const x=Math.cos(a.angle)*a.radius,z=Math.sin(a.angle)*a.radius,target=look.set(x,Math.max(bottomY(x,z),-3)+.65+.25*Math.sin(tt*.45+a.phase),z),safe=a.last?physics.move(a.last,target,.08).pos:physics.resolve(target,.08);
    a.group.position.set(safe.x,safe.y,safe.z);a.last=a.group.position.clone();a.group.rotation.set(0,-a.angle-Math.PI/2,Math.sin(tt*.6+a.phase)*.035);a.uni.uSwim.value+=dt*(4+a.speed*15);a.uni.uAmp.value=.035;}
}
/* 美人魚：有 3D 模型就用有骨架的真模型（水下趴平游泳），沒有才用平面圖。其他魚也一樣，模型晚到就在水裡直接換上（update） */
let real=false,swapT=0;
const modelReady=()=>!!(window.__MDL&&window.__MDL.fishReady(fd.sp.id));
function makeFish(){
  const old=fish;real=modelReady();
  if(fd.sp.special==='mermaid'&&!real){fish=merSprite();uni=merUni;each(fish,m=>soak(m));}
  else{let src=null;try{if(real)src=window.__MDL.fish(fd.sp);}catch(e){}
    if(src){uni=src.uni;fish=src.group;each(fish,m=>soak(m));}else{real=false;src=P.getFish(fd.sp);uni=src.uni;fish=src.group.clone();each(fish,soakClone);}}
  fish.traverse(o=>{o.frustumCulled=false;if(o.isMesh)o.castShadow=true;});fish.visible=true;fish.scale.setScalar(fd.L);scene.add(fish);
  if(old){fish.position.copy(old.position);fish.quaternion.copy(old.quaternion);scene.remove(old);}
  if(!real)window.__MDL?.want?.(fd.sp.id);swapT=0;
}
function start(fdIn){
  end();fd=fdIn;dress(wantPlace());dressFloat();
  makeFish();
  const a0=Math.random()*Math.PI*2,R0=3.2+fd.L*2;S.set(Math.cos(a0)*R0,BAIT.y+rand(-.5,.3),Math.sin(a0)*R0);
  dirv.subVectors(BAIT,S);dirv.y=0;dirv.normalize();perp.set(-dirv.z,0,dirv.x);C.copy(BAIT).addScaledVector(dirv,-(fd.L*(fd.sp.sh.snout?.72:.5)+.02));C.y=BAIT.y-.02;
  camA=Math.atan2(perp.z,perp.x)+rand(-.35,.35);{const q=X.uwSun.value,s=Math.cos(camA)*q.x+Math.sin(camA)*q.z;if(s>.12){camA+=Math.PI;}}   // 鏡頭朝著太陽那一側：魚的輪廓有光，光柱也在畫面裡
  prog=0;biteT=-1;worm.visible=true;pos.copy(S);prev.copy(S);yaw=Math.atan2(-dirv.z,dirv.x);tt=0;cameraReady=false;on=true;exWas=0;camA0=camA;if(icePair)icePair.rotation.y=-camA0;focus0.copy(C);SU.uwDrop.value.set(0,0,W.U.uTime.value,.35);populateShoal();
}
function end(){if(roam){roam=null;rig.visible=true;lampK=1;X.uwPing.value.w=0;fit();}on=false;clearShoal();if(fish){scene.remove(fish);fish=null;}}
const lc=new T.Vector3();
function light(){
  X.uwExt.value.set(...E.ext).multiplyScalar(roam&&E.ext[1]>.12?.70:1);                      // 探索時混濁的淡水看得遠一點，不然魚都躲在霧裡
  const day=clamp(W.info.day,0,1),L=clamp(W.info.light,0,1.2),night=1-day,sd=night>.5?W.U.uMoonDir.value:W.U.uSunDir.value,h=Math.max(sd.y,.12),l=Math.hypot(sd.x,sd.z)||1e-4,si=Math.min(1,l/Math.hypot(l,h))/1.333;
  X.uwSun.value.set(sd.x/l*si,Math.sqrt(1-si*si),sd.z/l*si);                                    // 陽光折射進水裡：再低的太陽，水裡看也在四十八度以內
  const clear=1-.8*clamp(W.U.uCloud.value,0,1),strong=Math.max(night*.30*(.3+.7*W.U.uMoonK.value),clear*(.25+.75*sstep(0,.45,sd.y)))*(E.ice?.16:1),amb=Math.max(.24,L*(1-.42*night))*(E.dim||1);
  X.uwK.value.set(W.U.uTime.value,strong,E.deep,amb);const k=W.U.uLightCol.value,m=Math.max(k.x,k.y,k.z,1e-3);lc.set(k.x/m,k.y/m,k.z/m);
  X.uwScat.value.set(...E.scat).multiply(look.set(.72+.28*lc.x,.72+.28*lc.y,.72+.28*lc.z)).multiply(night>.5?aim.set(.55,.80,1.15):aim.set(1,1,1));
  sun.color.setRGB(lc.x,lc.y,lc.z);sun.intensity=amb*(.5+2.6*strong);sun.target.position.set(focus.x,-2,focus.z);sun.position.copy(sun.target.position).addScaledVector(X.uwSun.value,7);
  const s=X.uwScat.value,q=Math.max(s.x,s.y,s.z);hemi.color.setRGB(.38+.62*s.x/q,.38+.62*s.y/q,.38+.62*s.z/q);hemi.groundColor.setRGB(.20,.19,.15).lerp(hemi.color,.25);hemi.intensity=amb*1.15;if(iceMat)iceMat.emissive.setRGB(.05,.13,.17).multiplyScalar(Math.max(.04,amb*amb));{const n=1-sstep(.05,.5,day);lamp.intensity=(.55-n*.08+(E.dim?.45*(1-.5*n):0))*lampK;lamp.color.setRGB(1,.93-.06*n,.86-.18*n);}
}
function roamStart(){
  end();dress(wantPlace());roam=true;rig.visible=false;tt=0;exWas=0;on=true;fit();focus.set(0,-1.2,0);light();if(icePair)icePair.rotation.y=0;SU.uwDrop.value.set(0,0,W.U.uTime.value,1);for(const b of BU.uSrc.value)b.set(0,-1,0,0);
  return{cam,scene,soak,each,physics,bottomY,deep:E.deep,open:!E.bed,ice:!!E.ice,place,sun:X.uwSun.value,bubbles:BU.uSrc.value,ping:X.uwPing.value,lamp(v){lampK=v;}};
}
function roamTick(dt){
  tt+=dt;light();dress(place);physics.refresh();cam.updateMatrixWorld(true);cam.getWorldDirection(look);focus.copy(cam.position).addScaledVector(look,1.8);UWeed.uLook.value.set(look.x,look.y,look.z,.5);
  bg.position.copy(cam.position);surf.position.set(Math.round(cam.position.x),0,Math.round(cam.position.z));wetCoral(Math.atan2(-look.x,-look.z));
}
function wetCoral(yaw){if(!here.coral)return;here.coral.update(cam.position,yaw,Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.max(1,cam.aspect)));
  if(!here.wet)here.root.traverse(m=>{if(/^Coral/.test(m.name)&&m.material){here.wet=1;soak(m.material);}});}
function update(dt){
  if(!on)return;if(roam)return roamTick(dt);tt+=dt;light();dress(place);physics.refresh();shoalTick(dt);const now=W.U.uTime.value,day=clamp(W.info.day,0,1);wormU.uW.value=biteT>=0?now*2.2:now;
  if(!real&&(swapT+=dt)>.5){swapT=0;if(modelReady())makeFish();}
  // 魚的動作
  if(biteT<0){if(prog<1){const e=sstep(0,1,prog);pos.copy(S).lerp(C,e).addScaledVector(perp,Math.sin(e*Math.PI*1.6)*.35*(1-e));pos.y+=Math.sin(e*5)*.05;}else pos.copy(C).addScaledVector(dirv,Math.sin(tt*3)*.03-.05);}
  else{biteT+=dt;const k=Math.min(1,biteT/.15);pos.copy(C).addScaledVector(dirv,.05*k);if(biteT>.15)worm.visible=false;if(biteT>.3){const s=biteT-.3;pos.addScaledVector(perp,s*.7).addScaledVector(dirv,-s*.2);pos.y-=s*.15;}}
  const safe=physics.move(prev,pos,Math.max(.04,Math.min(.4,fd.L*.16))).pos;pos.set(safe.x,safe.y,safe.z);
  const vx=pos.x-prev.x,vz=pos.z-prev.z,sp=Math.hypot(vx,vz)/Math.max(dt,1e-4);
  const hold=biteT<0?prog>=1:biteT<.3;                                             // 停在餌前面的時候嘴要一直朝著餌，不能跟著前後晃動轉來轉去
  if(hold||sp>.02){const ty=hold?Math.atan2(-dirv.z,dirv.x):Math.atan2(-vz,vx);let d=ty-yaw;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;yaw+=d*Math.min(1,dt*4);}
  fish.position.copy(pos);fish.rotation.set(0,yaw,clamp((pos.y-prev.y)/Math.max(dt,1e-4)*.4,-.3,.3));prev.copy(pos);
  if(fish.userData.mer){const cx=cam.position.x-pos.x,cz=cam.position.z-pos.z,cl=Math.hypot(cx,cz)||1,vl=Math.hypot(vx,vz)||1e-5,away=sp>.05&&(vx*cx+vz*cz)/(cl*vl)<-.4;fish.rotation.set(0,Math.atan2(cx,cz)+(away?Math.PI:0),clamp(-(vx*cz-vz*cx)/cl*8,-.25,.25));fish.position.y+=Math.sin(tt*1.4)*.04;}
  uni.uSwim.value+=dt*(5+sp*14);uni.uAmp.value=.035+clamp(sp*.05,0,.08)+(biteT>=0&&biteT<.6?.06:0);
  rig.rotation.z=Math.sin(tt*.8)*.02;rig.rotation.x=Math.sin(tt*.63+1)*.015;rig.position.y=E.ice?0:Math.sin(tt*1.3)*.012-(biteT>=0?Math.min(.10,biteT*.5):0);
  // 氣泡：白天水草會冒氧氣泡，火山外海有噴氣口，咬餌的瞬間魚嘴旁也有一串
  const B=BU.uSrc.value,spot=(i,da,r,up,w)=>{const x=focus0.x+Math.cos(camA0+Math.PI+da)*r,z=focus0.z+Math.sin(camA0+Math.PI+da)*r;B[i].set(x,Math.max(bottomY(x,z),-6)+up,z,w);};
  if(E.vents){spot(0,.42,1.5,0,1);spot(1,-.55,2.3,0,1);spot(2,.05,3.4,0,.9);}else{const w=E.weeds?.30*day:0;spot(0,.5,1.9,.5,w);spot(1,-.6,2.6,.6,w);B[2].set(0,-1,0,0);}B[3].set(C.x,C.y,C.z,biteT>=0&&biteT<2.2?1-biteT/2.2:0);
  // 鏡頭：比魚低一點點，讓水面進到畫面上半
  camA+=dt*.035;focus.copy(BAIT).lerp(pos,.94);const cd=underwaterViewDistance(fd.L,cam.aspect,cam.fov,pos.distanceTo(BAIT));
  aim.set(focus.x+Math.cos(camA)*cd,focus.y-.02*cd+Math.sin(tt*.7)*.018,focus.z+Math.sin(camA)*cd);aim.y=clamp(aim.y,bottomY(aim.x,aim.z)+.28,-.30);
  if(!cameraReady){cam.position.copy(aim);cameraReady=true;}else cam.position.lerp(aim,1-Math.exp(-dt*3.2));cam.lookAt(look.set(focus.x,focus.y-.045*cd,focus.z));cam.updateMatrixWorld(true);UWeed.uLook.value.set(focus.x-cam.position.x,focus.y-cam.position.y,focus.z-cam.position.z,0);{const v=UWeed.uLook.value,l=Math.hypot(v.x,v.y,v.z)||1;v.set(v.x/l,v.y/l,v.z/l,l-fd.L*.25);}bg.position.copy(cam.position);surf.position.set(Math.round(cam.position.x),0,Math.round(cam.position.z));
  wetCoral(Math.atan2(cam.position.x-focus.x,cam.position.z-focus.z));
}
const up=new T.Vector3(),fwd=new T.Vector3(),bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),px=new T.Vector2();
function reflect(){
  R.getDrawingBufferSize(px);const k=Math.min(1,(high()?900:560)/Math.max(px.x,px.y)),w=Math.max(2,Math.round(px.x*k)),h=Math.max(2,Math.round(px.y*k));if(mirror.width!==w||mirror.height!==h)mirror.setSize(w,h);
  cam.getWorldDirection(fwd);up.set(0,1,0).applyQuaternion(cam.quaternion);mcam.position.set(cam.position.x,-cam.position.y,cam.position.z);mcam.up.set(up.x,-up.y,up.z).negate();mcam.lookAt(look.set(cam.position.x+fwd.x,-cam.position.y-fwd.y,cam.position.z+fwd.z));
  mcam.near=cam.near;mcam.far=cam.far;mcam.projectionMatrix.copy(cam.projectionMatrix);mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mcam.updateMatrixWorld(true);mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert();mmat.copy(bias).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
  const old=R.getRenderTarget(),ex=R.toneMappingExposure,vis=noMirror.map(m=>m.visible);noMirror.forEach(m=>m.visible=false);shoal.forEach(a=>a.group.visible=false);bg.position.copy(mcam.position);
  try{R.toneMappingExposure=-1;R.setRenderTarget(mirror);R.clear();R.render(scene,mcam);}finally{R.toneMappingExposure=ex;R.setRenderTarget(old);noMirror.forEach((m,i)=>m.visible=vis[i]);shoal.forEach(a=>a.group.visible=true);bg.position.copy(cam.position);}
}
function render(){
  const q=R.getDrawingBufferSize(px),t=Math.tan(cam.fov*Math.PI/360);PU.uSize.value=BU.uSize.value=q.y/(2*t);
  shafts.forEach((m,i)=>{m.visible=(!low()||i===2)&&X.uwK.value.y>.02;m.scale.set(2*m.userData.d*t*cam.aspect,2*m.userData.d*t,1);});
  sun.castShadow=!low();R.shadowMap.needsUpdate=!low();
  reflectWater();scene.environment=envMap&&window.__effectBudget?.environment!==false?envMap.texture:null;
  SU.uwMirOn.value=!low()&&!E.ice?1:0;if(SU.uwMirOn.value){reflect();R.shadowMap.needsUpdate=false;}
  // 水下有自己的曝光：水面上的曝光是配合天空亮度調的，直接沿用會讓夜裡比白天還亮
  const ex=R.toneMappingExposure;R.toneMappingExposure=waterExposure(ex);R.beginBudget?.(3,9e6);R.asyncShaders=true;try{R.render(scene,cam);}finally{R.asyncShaders=false;R.toneMappingExposure=ex;}
}
let exWas=0;
function waterExposure(ex){const day=clamp(W.info.day,0,1),jump=exWas>0?ex/exWas-1:0;exWas=ex;return(.78-.16*sstep(.55,1,day))*(jump>.5?1+Math.min(1.4,jump):1);}   // 閃電那一瞬間，水裡也會亮一下
/* 等魚的空檔先把水下備好：場景、貼圖、著色器一次只做一小件，真的潛下去時就不會頓一下。回傳 true 代表沒事可做了 */
let prepDone=[new WeakSet(),new WeakSet()],prepAt='',prepFish=new Set();
const wantPlace=()=>uwPlaceOf(c.place?c.place():'')||(W.isSea&&W.isSea()?'reef':'lake');
function warm(m,k){
  const lazy=R.asyncShaders;R.asyncShaders=true;   // 只送出編譯、不等它好：等魚時才不會每 0.2 秒頓一下
  try{R.compile({isScene:true,environment:envMap?envMap.texture:null,fog:null,background:null,overrideMaterial:null,traverseVisible:f=>scene.traverseVisible(f),traverse:f=>f({material:k,isInstancedMesh:m.isInstancedMesh,isSkinnedMesh:m.isSkinnedMesh,geometry:m.geometry,receiveShadow:m.receiveShadow,instanceColor:m.instanceColor,skeleton:m.skeleton,morphTargetInfluences:m.morphTargetInfluences})},cam);}finally{R.asyncShaders=lazy;}
}
function prepare(){
  if(on)return true;const id=wantPlace();
  if(prepAt!==id){dress(id);sun.castShadow=!low();light();reflectWater();prepAt=id;return false;}
  let job=null;scene.traverseVisible(m=>{if(job||!m.material)return;for(const k of Array.isArray(m.material)?m.material:[m.material])if(!prepDone[m.isInstancedMesh?1:0].has(k)){job=[m,k];return;}});
  if(!job&&window.__MDL){const loc=W.isSea&&W.isSea()?'sea':'lake',sp=P.SPECIES.find(q=>!prepFish.has(q.id)&&!q.special&&((q.loc||'lake')===loc||q.loc==='both')&&window.__MDL.fishReady(q.id));   // 這片水域會出現的魚，著色器也一種一種先編好
    if(sp){prepFish.add(sp.id);const f=window.__MDL.fish(sp);if(f)f.group.traverse(m=>{if(m.isMesh&&m.material)for(const k of Array.isArray(m.material)?m.material:[m.material]){soak(k);warm(m,k);}});return false;}}
  if(!job)return true;
  const [m,k]=job,seen=prepDone[m.isInstancedMesh?1:0];seen.add(k);
  const bag=k.uniforms?Object.values(k.uniforms).map(u=>u&&u.value):[k.map,k.normalMap,k.roughnessMap,k.aoMap,k.alphaMap,k.emissiveMap,k.metalnessMap];
  if(prepWait<40&&bag.some(t=>t&&t.isTexture&&!t.isRenderTargetTexture&&t!==mirror.texture&&!(t.image&&(t.image.width||t.image.data)))){prepWait++;seen.delete(k);return false;}   // 圖還沒下載完，晚點再來
  prepWait=0;
  {const t=bag.find(t=>t&&t.isTexture&&t!==mirror.texture&&t.image&&!sent.has(t));if(t){sent.add(t);R.initTexture?.(t);seen.delete(k);return false;}}   // 一次只傳一張貼圖
  warm(m,k);
  return false;
}
let prepWait=0,sent=new WeakSet();
R.domElement.addEventListener('webglcontextrestored',()=>{envKey='';prepDone=[new WeakSet(),new WeakSet()];prepAt='';prepFish=new Set();sent=new WeakSet();});
const fit=()=>{const tall=cam.aspect<1;cam.fov=roam?(tall?70:58):(tall?54:46);cam.updateProjectionMatrix();};
function resize(w,h){cam.aspect=w/h;fit();}
return{scene,cam,start,end,prepare,roam:roamStart,roaming:()=>!!roam,update,resize,render,active:()=>on,setProgress:a=>{prog=clamp(a,0,1);},bite:()=>{if(on&&biteT<0){biteT=0;SU.uwDrop.value.set(0,0,W.U.uTime.value,1);}},place:()=>place};
}
if(typeof module!=='undefined'&&module.exports)module.exports={UW_PLACES,UW_LIKE,uwPlaceOf,UW_GLSL};
