/* ===== 冰湖：覆雪冰面與冰洞（雪地材質：Poly Haven snow_02，CC0） ===== */
function createIce(W,c){
'use strict';
const T=THREE, tl=new T.TextureLoader(), rep=(t,n)=>{ t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(n,n); t.anisotropy=4; return t; };
const col=rep(tl.load('snow_Diffuse.jpg'),90); col.encoding=T.sRGBEncoding;
const mat=new T.MeshStandardMaterial({map:col,roughnessMap:rep(tl.load('snow_Rough.jpg'),90),roughness:.82,metalness:0,color:0xffffff,envMapIntensity:1.6,normalMap:rep(tl.load('snow_nor_gl.jpg'),90),normalScale:new T.Vector2(.93,.93)});mat.userData.screenReflection=true;
// 真實結冰湖面：風吹乾淨的地方是深色透明冰（ambientCG Ice003，CC0，裂紋網），其他地方是積雪；用大範圍雜訊自然混合
const iceC=rep(tl.load('ice_Color.jpg'),60); iceC.encoding=T.sRGBEncoding;
// 同一張 64 KiB 的線性雜訊供雪堆、風痕和霜粒共用。固定種子，不消耗遊戲的亂數。
// 雙線性過濾與 mipmap 取代原本逐片元計算的正弦雜訊，也能減少遠處閃爍。
let iceSeed=14217;
const iceRandom=()=>((iceSeed=Math.imul(iceSeed,1664525)+1013904223)>>>0)/4294967296;
const noiseTex=new T.DataTexture(Uint8Array.from({length:128*128*4},()=>iceRandom()*256),128,128,T.RGBAFormat);
noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;
noiseTex.generateMipmaps=true;
noiseTex.minFilter=T.LinearMipmapLinearFilter;
noiseTex.magFilter=T.LinearFilter;
noiseTex.needsUpdate=true;
const campSites=[
  ['folding_wooden_stool', .85,1.05,.3,.36], ['modified_thermos', .52,.5,1,.095],
  ['wooden_bucket_01',-.72,.35,.6,.235], ['barrel_stove',-1.7,1.5,.4,.42]
];
const cutHole={value:new T.Vector3()}, campAxis={value:new T.Vector2(1,0)}, contacts={value:campSites.map(([,x,z])=>new T.Vector3(x,z,0))};
function iceSurfaceShader(sh,cut){
  Object.assign(sh.uniforms,{
    iceMap:{value:iceC},iceNoise:{value:noiseTex},iceHole:cutHole,iceAxis:campAxis,iceContact:contacts,
    iceMoon:W.U.uMoonDir||{value:new T.Vector3(0,1,0)},iceMoonK:W.U.uMoonK||{value:0}
  });
  sh.vertexShader='varying vec3 vIceWorld;\n'+sh.vertexShader;
  sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vIceWorld=(modelMatrix*vec4(transformed,1.0)).xyz;
  vUv=vec2(vIceWorld.x,-vIceWorld.z)*0.075;`);
  sh.fragmentShader=`
  varying vec3 vIceWorld;
  uniform sampler2D iceMap,iceNoise;
  uniform vec3 iceHole,iceMoon;
  uniform vec2 iceAxis;
  uniform vec3 iceContact[4];
  uniform float iceMoonK;
  float seatShade(vec2 pos,vec3 site){
    vec2 d=pos-site.xy;
    return site.z>0.?1.-smoothstep(.16,1.,dot(d,d)*site.z):0.;
  }
  `+sh.fragmentShader;
  if(cut) sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  if(iceHole.z>0.0 && distance(vIceWorld.xz,iceHole.xy)<iceHole.z) discard;`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
  vec2 mIce=vec2(vIceWorld.x,-vIceWorld.z);
  vec3 eyeIce=normalize(cameraPosition-vIceWorld);
  vec3 drift=texture2D(iceNoise,(mIce*.16+.5)/128.).rgb;
  vec2 windUV=mat2(.82,.57,-.57,.82)*mIce;
  vec3 scour=texture2D(iceNoise,(windUV*vec2(.7,1.85)+drift.gb)/128.).rgb;
  vec3 streak=texture2D(iceNoise,(windUV*vec2(17.,33.)+scour.gb*5.8)/128.).rgb;
  vec2 grainUV=windUV*.83+scour.gb*.074;
  // 雪面：同一張實拍雪地用兩種尺寸、兩個方向輪流出現，看不出一格一格重複；深色雜屑只留淡淡一點
  vec3 grains=mapTexelToLinear(texture2D(map,grainUV)).rgb,grainB=mapTexelToLinear(texture2D(map,mat2(.31,-.95,.95,.31)*mIce*.27+.37)).rgb;
  grains=mix(grains,grainB,smoothstep(.36,.62,scour.b));grains=max(grains,vec3(.50,.53,.57)*.82);
  // 風雕雪脊：順風拉長的一道道硬雪，迎風面緩、背風面陡
  vec2 ridgeUV=windUV*vec2(1.5,5.6)/128.+drift.gb*.016;float crA=texture2D(iceNoise,ridgeUV).g,crB=texture2D(iceNoise,ridgeUV+vec2(0.,.0062)).g,fine0=texture2D(iceNoise,ridgeUV*vec2(3.1,3.4)+.3).r,fine1=texture2D(iceNoise,ridgeUV*vec2(3.1,3.4)+vec2(.3,.3066)).r;
  float carve=((crB-crA)+(fine1-fine0)*.38)*smoothstep(75.,18.,length(cameraPosition-vIceWorld));
  vec3 snow=grains*diffuse*(1.05+.23*streak.g)*(1.+.30*carve);
  float depthField=.55*drift.r+.29*scour.r+.09*streak.r+.07*streak.b+(grains.g-.38)*.44;
  depthField+=.15*(streak.r-.5)+.13*(texture2D(iceNoise,windUV*vec2(.41,.77)).b-.5)+.10*(crA-.5);
  float iceK=smoothstep(.472,.572,depthField);
  float ridge=4.*iceK*(1.-iceK);
  // 表面裂紋固定，冰下約十一公分的細紋依折射方向產生視差。
  vec2 iceUV=mIce*.23+(drift.gb-.5)*.055+vec2(.28,.17);
  vec3 glaze=mapTexelToLinear(texture2D(iceMap,iceUV)).rgb;
  vec2 under=mIce-vec2(eyeIce.x,-eyeIce.z)*(.112*inversesqrt(.72+eyeIce.y*eyeIce.y));
  float vein=texture2D(iceMap,mat2(.38,-.92,.92,.38)*under*.59+.41).g;
  float fracture=smoothstep(.09,.42,glaze.g);
  float frost=smoothstep(.27,.64,vein)*(.25+.67*streak.g);
  vec3 frozen=glaze*vec3(.56,.91,1.04)+fracture*vec3(.10,.14,.18);
  frozen+=vec3(.10,.145,.165)*frost*(1.-fracture);
  float wetCut=0., contact=1.;
  if(iceHole.z>0.){
    vec2 delta=vIceWorld.xz-iceHole.xy;
    float distHole=length(delta);
    wetCut=1.-smoothstep(.177,.245,distHole);
    float chips=(1.-smoothstep(.18,.314,distHole))*(.18+.6*streak.b);
    iceK*=1.-chips;
    snow+=vec3(.34,.40,.43)*chips;
    if(distHole<2.8){
      vec2 local=mat2(iceAxis.x,iceAxis.y,-iceAxis.y,iceAxis.x)*delta;
      for(int i=0;i<4;i++) contact-=.69*seatShade(local,iceContact[i]);
    }
  }
  diffuseColor.rgb=mix(snow,frozen,iceK)+snow*ridge*.15;
  // 夜間散射隨冰雪顏色變化，保留深色冰層的明暗。
  totalEmissiveRadiance*=vec3(.124)+diffuseColor.rgb*1.92;`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  float polished=.135+.23*fracture+.19*frost+.085*streak.g;
  roughnessFactor=mix(max(.67,roughnessFactor),polished,iceK);
  roughnessFactor=mix(roughnessFactor,.145,wetCut*.83);`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
  #ifdef TANGENTSPACE_NORMALMAP
    vec3 packedSnow=texture2D(normalMap,grainUV).xyz*2.-1.;
    packedSnow.xy=mat2(.82,-.57,.57,.82)*(packedSnow.xy-.15)*normalScale;
    packedSnow.xy*=mix(.84,.11+.31*fracture+.25*frost,iceK);
    packedSnow.xy+=vec2(.57,.82)*carve*.95*(1.-iceK);
    packedSnow.xy+=(scour.gb-.5)*.033+ridge*(streak.rb-.5)*.079;
    normal=perturbNormal2Arb(-vViewPosition,normal,packedSnow,faceDirection);
  #else
    #include <normal_fragment_maps>
  #endif`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
  vec3 iceN=inverseTransformDirection(normal,viewMatrix);
  float edgeView=1.-clamp(dot(eyeIce,iceN),0.,1.);
  float sheen=edgeView*edgeView*iceK*(1.-roughnessFactor);
  float lunar=0.;
  if(iceMoonK>.001){
    float moonPath=clamp(dot(reflect(-eyeIce,iceN),iceMoon),0.,1.);
    lunar=iceMoonK*(.042*pow(moonPath,14.)+.76*pow(moonPath,290.));
  }
  totalEmissiveRadiance+=vec3(.55,.79,1.)*(sheen*.083+lunar*iceK);
  totalEmissiveRadiance*=contact;
  reflectedLight.indirectDiffuse*=contact;
  reflectedLight.indirectSpecular*=contact;
  reflectedLight.directDiffuse*=mix(1.,contact,.4);`);
}
mat.onBeforeCompile=sh=>iceSurfaceShader(sh,true);
mat.customProgramCacheKey=()=> 'ice-world-sheet-v5';
// 夜裡雪地反射月光與星光，呈藍灰色，不會全黑：依環境亮度補一點自發光
mat.emissive=new T.Color(0x3a4a62); mat.emissiveIntensity=0;
const g=new T.Group(); g.visible=false; W.scene.add(g);
const sheet=new T.Mesh(new T.CircleGeometry(600,96).rotateX(-Math.PI/2),mat); sheet.position.y=.01; sheet.receiveShadow=true; g.add(sheet);
// 冰洞：看得到約 35 公分厚的冰層斷面（上白下藍綠），水面在冰層下，浮著冰沙；洞口一圈是冰鑽帶上來的雪屑
const hole=new T.Group(); hole.visible=false; g.add(hole);
let drilled=false, prog=0, lastKey='';
const wallTex=(()=>{
  const cv=document.createElement('canvas'); cv.width=256; cv.height=128;
  const x=cv.getContext('2d'), gr=x.createLinearGradient(0,0,0,128);
  // 上緣是鑽碎的白冰，約 7 公分以下浸在水中，水線附近明顯變暗。
  gr.addColorStop(0,'#f7fbff'); gr.addColorStop(.04,'#dbf4f9'); gr.addColorStop(.15,'#6daaba');
  gr.addColorStop(.19,'#27495b'); gr.addColorStop(.55,'#174657'); gr.addColorStop(1,'#09202d');
  x.fillStyle=gr; x.fillRect(0,0,256,128);
  for(let i=0;i<370;i++){
    x.fillStyle=iceRandom()>.38?'rgba(237,255,255,.20)':'rgba(3,43,61,.16)';
    x.fillRect(iceRandom()*256,iceRandom()*25,.7+iceRandom()*2,iceRandom()*10);
  }
  for(let i=0;i<95;i++){
    x.fillStyle='rgba(222,253,255,.19)';
    x.fillRect(iceRandom()*256,2+iceRandom()*23,4+iceRandom()*34,.7);
  }
  const t=new T.CanvasTexture(cv); t.encoding=T.sRGBEncoding; return t;
})();
const wallM=new T.MeshStandardMaterial({map:wallTex,roughness:.23,metalness:0,side:T.BackSide,
  emissiveMap:wallTex,emissive:0x426288,emissiveIntensity:0});
const wall=new T.Mesh(new T.CylinderGeometry(.17,.16,.36,64,1,true),wallM);
wall.position.y=-.17; hole.add(wall);
const waterY=-.06, disturbance={value:0};
const poolM=new T.MeshStandardMaterial({color:0x03131d,roughness:.12,metalness:0,envMapIntensity:1.65,emissive:0x071726,emissiveIntensity:0});
const water=new T.Mesh(new T.CircleGeometry(.17,64).rotateX(-Math.PI/2),poolM);
water.position.y=waterY; hole.add(water);
// 大水面在冰湖會隱藏，改在冰洞這個小圓上呈現水線反光和釣線擾動。
poolM.onBeforeCompile=sh=>{
  sh.uniforms.iceTime=W.U.uTime||{value:0}; sh.uniforms.disturbance=disturbance;
  sh.uniforms.iceLight=W.U.uSunDir||{value:new T.Vector3(0,1,0)};
  sh.vertexShader='varying vec2 poolUV;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    poolUV=uv*2.-1.;`);
  sh.fragmentShader='varying vec2 poolUV; uniform float iceTime, disturbance; uniform vec3 iceLight;\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
    float r=length(poolUV);
    float phase=r*18.-iceTime*5.6+.3*sin(poolUV.x*17.+iceTime);
    float ripple=pow(.5+.5*sin(phase),6.)*(1.-smoothstep(.18,.92,r));
    float rim=smoothstep(.75,.95,r)*(1.-smoothstep(.95,.985,r));
    float glimmer=.5+.5*sin(dot(poolUV,vec2(16.,-9.))+iceTime*1.3);
    vec2 lightHit=poolUV+vec2(iceLight.x,-iceLight.z)*(.412/max(.05,iceLight.y));
    float cavity=1.-.58*smoothstep(.54,.97,r);
    float occlusion=1.-.79*smoothstep(.78,1.14,length(lightHit));
    reflectedLight.directDiffuse*=occlusion;
    reflectedLight.directSpecular*=occlusion;
    reflectedLight.indirectDiffuse*=cavity;
    reflectedLight.indirectSpecular*=cavity;
    totalEmissiveRadiance*=cavity;
    totalEmissiveRadiance+=vec3(.31,.62,.76)*(.08*rim*glimmer+.125*ripple*disturbance);
  `);
};
poolM.customProgramCacheKey=()=> 'ice-cut-water-v1';
const slushM=new T.MeshStandardMaterial({color:0xb6d5de,roughness:.36,transparent:true,opacity:.76,emissive:0x324963,emissiveIntensity:0});
// 碎冰沿洞邊緩慢轉動，中間預留浮標和釣線的空間。全部合成一次繪製。
const slush=new T.InstancedMesh(new T.DodecahedronGeometry(1),slushM,19);
{
  const piece=new T.Object3D();
  for(let i=0;i<slush.count;i++){
    const cluster=i<6?.27:i<15?3.52:5.72;
    const a=cluster+iceRandom()*.96, radius=.121+iceRandom()*.03;
    const sz=.004+iceRandom()*.012;
    piece.position.set(Math.cos(a)*radius,iceRandom()*.002,Math.sin(a)*radius);
    piece.rotation.set(iceRandom()*.42,a*3,iceRandom()*.32);
    piece.scale.set(sz,.003+iceRandom()*.006,sz*(.42+.54*iceRandom()));
    piece.updateMatrix(); slush.setMatrixAt(i,piece.matrix);
  }
}
slush.position.y=waterY+.001; hole.add(slush);
// 洞緣沿用完整的裂冰／積雪／法線混合，不再用一整塊白色圓盤蓋住湖面。
const rimM=mat.clone();
rimM.onBeforeCompile=sh=>iceSurfaceShader(sh,false);
rimM.customProgramCacheKey=()=> 'ice-world-rim-v4';
{ const rg=new T.RingGeometry(.17,.285,64,8).rotateX(-Math.PI/2), pp=rg.attributes.position;
  for(let i=0;i<pp.count;i++){ const x=pp.getX(i), z=pp.getZ(i), r=Math.hypot(x,z), a=Math.atan2(z,x);
    const k=Math.max(0,1-(r-.17)/.115), chipped=.65+.2*Math.sin(a*9+.4)+.15*Math.sin(a*17+2);
    pp.setY(i,.0015+.014*Math.sin((1-k)*Math.PI)*k*chipped); }
  rg.computeVertexNormals(); const rim=new T.Mesh(rg,rimM); rim.position.y=.01; rim.receiveShadow=true; hole.add(rim);
  // 小塊鑽出的冰屑，分散放置，保留可見的原冰面。
  for(let i=0;i<11;i++){ const a=i/11*Math.PI*2+iceRandom()*.25, r=.195+iceRandom()*.13, s=.008+iceRandom()*.015, cl=new T.Mesh(new T.IcosahedronGeometry(s,0),slushM);
    cl.scale.set(.75+iceRandom()*.35,.5+iceRandom()*.29,.56+iceRandom()*.5);
    cl.position.set(Math.cos(a)*r,.015+s*.25,Math.sin(a)*r); cl.rotation.y=iceRandom()*6; cl.castShadow=cl.receiveShadow=true; hole.add(cl); } }
const holePos=new T.Vector3();
/* 冰釣營地的真實道具（實物掃描）：折疊木凳、保溫瓶、裝魚的木桶、取暖的鐵桶爐。以冰洞為中心、依玩家朝向擺放：本地 −z 是玩家面向的前方，+x 是右手邊 */
const camp=new T.Group(); g.add(camp);
if(typeof realProp==='function') campSites.forEach(([name,x,z,ry,radius],i)=>realProp(T,name,o=>{
  camp.add(seatProp(T,o,x,.012,z,ry));
  contacts.value[i].z=1/(radius*radius);
}));
// 手搖冰鑽：鑿冰時邊轉邊往下鑽，完成後拔出來
const auger=new T.Group(); auger.visible=false; g.add(auger);
let crankRef=null;
{ const steel=new T.MeshStandardMaterial({color:0x9aa4ac,metalness:.85,roughness:.32}), red=new T.MeshStandardMaterial({color:0xb02a20,metalness:.3,roughness:.45}), grip=new T.MeshStandardMaterial({color:0x1a1a1a,roughness:.8});
  const shaft=new T.Mesh(new T.CylinderGeometry(.018,.018,1.15,10),steel); shaft.position.y=.575; auger.add(shaft);
  // Flighting reaches the wall of the bore. A thin metal edge catches
  // the grazing light as the tool turns, without a second mesh.
  const pos=[],idx=[],turns=5.5,N=220;
  for(let i=0;i<=N;i++){
    const t=i/N,angle=-t*turns*2*Math.PI,x=Math.cos(angle),z=Math.sin(angle);
    for(const [r,dy] of [[.017,0],[.156,.005],[.162,.002],[.162,-.003],[.017,-.006]]){
      pos.push(x*r,t*.55+dy,z*r);
    }
    if(i<N)for(let j=0;j<4;j++){const a=i*5+j;idx.push(a,a+1,a+5,a+5,a+1,a+6);}
  }
  const flight=new T.BufferGeometry();
  flight.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  flight.setIndex(idx);flight.computeVertexNormals();
  // Share the shaft material. The top, cutting edge and underside have
  // outward-facing normals along the entire helix.
  auger.add(new T.Mesh(flight,steel));
  const tip=new T.Mesh(new T.ConeGeometry(.06,.08,10),steel); tip.rotation.x=Math.PI; tip.position.y=-.03; auger.add(tip);
  const crank=new T.Group(); crank.position.y=1.15; auger.add(crank); crankRef=crank;
  const bar=new T.Mesh(new T.CylinderGeometry(.016,.016,.38,8),red); bar.rotation.z=Math.PI/2; bar.position.x=.19; crank.add(bar);
  const k1=new T.Mesh(new T.CylinderGeometry(.022,.022,.12,10),grip); k1.position.set(.38,.06,0); crank.add(k1);
  const top=new T.Mesh(new T.CylinderGeometry(.032,.024,.20,16),grip); top.position.y=.10; crank.add(top);
  auger.traverse(o=>{ o.frustumCulled=false; }); }
let liftT=0;
/* 下雪：冰湖的雨全部換成雪，陰天很重時也會飄小雪 */
const NF=2600, fg=new T.BufferGeometry(), fp=new Float32Array(NF*3), fs=new Float32Array(NF);
for(let i=0;i<NF;i++){ fp[i*3]=(Math.random()-.5)*40; fp[i*3+1]=Math.random()*18; fp[i*3+2]=(Math.random()-.5)*40; fs[i]=Math.random(); }
fg.setAttribute('position',new T.BufferAttribute(fp,3));
const fc=document.createElement('canvas'); fc.width=fc.height=32; { const x=fc.getContext('2d'), gr=x.createRadialGradient(16,16,0,16,16,16); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.5,'rgba(255,255,255,.6)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,32,32); }
const flakes=new T.Points(fg,new T.PointsMaterial({map:new T.CanvasTexture(fc),size:.16,transparent:true,depthWrite:false,opacity:0,fog:false}));
flakes.frustumCulled=false; W.scene.add(flakes); if(W.reflHide) W.reflHide(flakes);
let snowK=0; const fcam=new T.Vector3(), lastSnow=new T.Vector3();
function updSnow(dt){ const on=c.loc()==='ice', want=on?Math.min(1,Math.max(W.U.uRain.value*1.4,(W.U.uCloud.value-.7)*2.2)):0;
  snowK+=(want-snowK)*Math.min(1,dt*.6); flakes.visible=snowK>.02; if(!flakes.visible) return; flakes.material.opacity=Math.min(.95,snowK);
  W.camera.getWorldPosition(fcam); const p=fg.attributes.position.array, t=performance.now()*.001;
  const wind=W.U.uWind?.value||{x:0,y:0,z:0};
  const n=Math.round(NF*(globalThis.window?.__effectBudget?.particleScale??1)*(.25+.75*snowK));
  const dx=fcam.x-lastSnow.x,dz=fcam.z-lastSnow.z;
  if(fg.setDrawRange)fg.setDrawRange(0,n);
  for(let i=0;i<n;i++){
    const j=i*3, drift=wind.z*(5+3*fs[i]);
    p[j+1]-=dt*(.5+fs[i]*.7);
    p[j]+=dt*(wind.x*drift+Math.sin(t*.8+fs[i]*20)*.25)-dx;
    p[j+2]+=dt*(wind.y*drift+Math.cos(t*.6+fs[i]*13)*.2)-dz;
    p[j]-=40*Math.floor((p[j]+20)/40);p[j+2]-=40*Math.floor((p[j+2]+20)/40);
    if(p[j+1]<0){ p[j+1]+=18; p[j]=(Math.random()-.5)*40; p[j+2]=(Math.random()-.5)*40; }
  }
  lastSnow.copy(fcam);
  fg.attributes.position.needsUpdate=true; flakes.position.set(fcam.x,0,fcam.z); }
let strT=0;
function closeHole(){
  drilled=false; prog=liftT=strT=disturbance.value=0;
  auger.visible=hole.visible=camp.visible=false;
  cutHole.value.z=0;
}
function update(dt){
  dt=dt||.016;
  updSnow(dt);
  g.visible=c.loc()==='ice';
  if(!g.visible){ if(drilled||prog>0) closeHole(); return; }
  const k=Math.max(0,.55-(W.info?.light??1));
  mat.emissiveIntensity=rimM.emissiveIntensity=k*.9;
  poolM.emissiveIntensity=wallM.emissiveIntensity=k*1.2;
  slushM.emissiveIntensity=k*1.55;
  const b=c.base(), h=c.head(), state=c.state?.();
  // 冰洞跟營地固定在鑽孔位置。走出範圍時，同一幀就重新對準前方。
  if(drilled&&Math.hypot(b.x-holePos.x,b.z-holePos.z)>2.6) closeHole();
  if(!drilled){
    const key=b.x.toFixed(1)+','+b.z.toFixed(1)+','+h.toFixed(2);
    if(key!==lastKey){ lastKey=key; if(prog>0) closeHole(); }
    const sn=Math.sin(h), cs=Math.cos(h);
    holePos.set(b.x-sn*1.6,0,b.z-cs*1.6);
    camp.rotation.y=h; campAxis.value.set(cs,sn);
  }else{
    const fighting=state==='fight';
    const strength=fighting||state==='bite'?1:state==='wait'?.3:.04;
    disturbance.value+=(strength-disturbance.value)*Math.min(1,dt*6);
    slush.rotation.y+=dt*(.035+.13*disturbance.value);
    slush.position.y=waterY+.001+Math.sin(performance.now()*.0014)*.001;
    // 若玩家馬上放線，先收起冰鑽，避免鑽桿遮到浮標。
    if(liftT>0){
      liftT=state&&state!=='idle'?0:Math.max(0,liftT-dt);
      auger.position.y+=dt*.6; auger.rotation.y+=dt*3; auger.visible=liftT>0;
    }
    if(fighting){
      const tension=c.tens?c.tens():.5;
      strT-=dt;
      if(strT<=0){
        strT=.5-.35*Math.min(1,tension);
        W.addRipple(holePos.x,holePos.z,.15+.2*tension);
        if(tension>.6&&c.splash) c.splash(holePos,tension);
      }
    }
  }
  hole.position.copy(holePos); camp.position.copy(holePos);
  camp.visible=hole.visible=drilled;
  sheet.position.x=b.x; sheet.position.z=b.z;
  cutHole.value.set(holePos.x,holePos.z,drilled?.17:0);
}
/* 鑿冰洞：按住約 2 秒，冰屑四濺，完成後冰洞出現 */
function drill(dt){
  if(drilled) return 1;
  prog=Math.min(1,prog+dt/2);
  auger.visible=true; auger.position.set(holePos.x,.02-prog*.42,holePos.z);
  auger.rotation.y+=dt*9;
  if(c.grind&&Math.random()<dt*10) c.grind();
  if(Math.random()<dt*14&&c.chips) c.chips(holePos);
  if(prog>=1){
    drilled=hole.visible=true; cutHole.value.set(holePos.x,holePos.z,.17);
    liftT=1.2; disturbance.value=1;
    if(c.done) c.done(holePos);
  }
  return prog;
}
const gripTmp=new T.Vector3();
function grip(side,out){ auger.updateMatrixWorld(true); if(side==='R'){ gripTmp.set(.38,.06,0); crankRef.localToWorld(gripTmp); } else { gripTmp.set(0,1.265,0); auger.localToWorld(gripTmp); } out.copy(gripTmp); return out; }
function drilling(){ return auger.visible&&!drilled&&prog>0&&prog<1; }
return {update,waterY,holePos:()=>holePos,drilled:()=>drilled,drill,progress:()=>prog,grip,drilling};
}
