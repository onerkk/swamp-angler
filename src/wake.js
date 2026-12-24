/* Hull contact, spreading wakes and spray share the lake/sea wave clock.
   History is kept in metres in world space, including while backing or coasting. */
// Half-breadths in metres from the normalized hulls at their loaded draft.
// Keep the aft edge square, unlike the pointed bow. The outboard is a
// separate, narrow submerged shape, not an extension of the whole transom.
const canoeSections=[[-2.08,0],[-1.8,.18],[-1.4,.37],[-1,.51],[-.6,.59],[-.2,.64],[.4,.67],[.8,.65],[1.2,.61],[1.53,.55]];
const scoutSections=[[-2.04,0],[-1.8,.105],[-1.4,.245],[-.85,.365],[-.42,.51],[-.16,.665],[.24,.71],[1.1,.725],[2.38,.73]];
function waterlineDistance(x,z,canoe,beam){
  const rows=canoe?canoeSections:scoutSections;
  const last=rows.length-1;
  let i=1;
  while(i<last&&z>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],scale=beam/(canoe?.67:.92);
  const t=Math.min(1,Math.max(0,(z-a[0])/(b[0]-a[0])));
  const dx=Math.abs(x)-(a[1]+(b[1]-a[1])*t)*scale;
  const dz=Math.max(rows[0][0]-z,z-rows[last][0]);
  const distance=Math.min(0,Math.max(dx,dz))+Math.hypot(Math.max(dx,0),Math.max(dz,0));
  return canoe?distance:Math.min(distance,Math.hypot(x*1.75,z-2.72)-.188);
}
// The 114 mm aft deck must stay above calm water when the bow rises.
// Lift the loaded hull progressively while retaining filtered swell motion.
function setScoutTrim(yacht,b,motion,head,turn,speed,plane){
  yacht.position.set(b.x,motion.y-.06+.055*plane,b.z);
  yacht.rotation.set(motion.pitch*(1-.36*plane)+.045*plane+.016*motion.impact,
    head,motion.roll*.77-(turn||0)*.16*speed,'YXZ');
}
// Shade the scan in metres in its own loaded frame. The seats and shoes
// are small enough that a mobile shadow map alone can leave an air gap.
function createHullLighting(T,boat,root,scout){
  const inverse={value:new T.Matrix4()},occupied={value:0},deckLight={value:0},seen=new Set();
  root.traverseVisible(o=>{
    if(!o.isMesh||o.isSkinnedMesh)return;
    const m=o.material;
    if(!m?.isMeshStandardMaterial||m.transparent||scout&&!/^Scout_(Base|Other)/.test(m.name))return;
    o.receiveShadow=true;
    if(seen.has(m))return;
    seen.add(m);
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+(scout?'|scout-contact':'|wood-contact');
    m.onBeforeCompile=function(sh,r){
      previous.call(this,sh,r);
      sh.uniforms.uFrame=inverse;sh.uniforms.uOccupant=occupied;sh.uniforms.uCourtesy=deckLight;
      sh.vertexShader='uniform mat4 uFrame; varying vec3 vHullSpace;\n'+sh.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        vHullSpace=(uFrame*(modelMatrix*vec4(transformed,1.))).xyz;`);
      sh.fragmentShader='uniform float uOccupant,uCourtesy; varying vec3 vHullSpace;\n'+sh.fragmentShader.replace(
        '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        vec3 q=vHullSpace;
        ${scout?`
          // Recessed warm deck light and the cool instrument panel. Restrict
          // spill to the inside of the cockpit, using the existing hull pass.
          if(uCourtesy>0.){
            vec3 gap=(q-vec3(0.,.37,.56))*vec3(1.32,1.57,.70);
            float cockpit=1.-smoothstep(.68,.80,abs(q.x));
            float stepLight=cockpit/(1.+4.*dot(gap,gap));
            vec3 helm=(q-vec3(-.1,.82,.27))*vec3(2.,2.4,2.);
            float dash=1./(1.+12.*dot(helm,helm));
            totalEmissiveRadiance+=diffuseColor.rgb*uCourtesy*
              (stepLight*vec3(.55,.245,.072)+dash*vec3(.028,.25,.34));
          }
          vec3 feet=q-vec3(-.135,.106,.689);
          vec3 seat=q-vec3(-.135,.755,1.049);
          // The white gelcoat receives less sky below the rails and near
          // the console. Its outer face picks up reflected sea light.
          float floorBand=1.-smoothstep(.13,.34,q.y);
          vec2 base=max(abs(vec2(q.x,q.z+.12))-vec2(.35,.59),vec2(0.));
          float pocket=1.-smoothstep(.01,.31,length(base));
          float rail=smoothstep(.46,.79,abs(q.x));
          diffuseColor.rgb*=vec3(.76,.795,.82)*(1.-floorBand*(.30*pocket+.19*rail));
          float wet=(1.-smoothstep(.04,.20,q.y))*max(rail,smoothstep(1.6,2.2,abs(q.z)));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.72,.79),wet);
        `:`
          vec3 feet=q-vec3(0.,-.183,-.894);
          vec3 seat=q-vec3(0.,.178,-.222);
          // Water-darkened planks just above the draft. Keep the inside
          // dry and retain the grain and original tangent-space normals.
          float wet=max(smoothstep(.36,.56,abs(q.x)),smoothstep(1.24,1.6,abs(q.z)))
            *(1.-smoothstep(.018,.102,q.y))*smoothstep(-.13,-.024,q.y);
          diffuseColor.rgb*=1.-.47*wet;
        `}
        roughnessFactor=mix(roughnessFactor,.29,.72*wet);
        feet.x=abs(feet.x)-.113;
        feet*=vec3(8.,16.,4.5);
        seat*=vec3(3.5,16.,4.);
        float contactShade=max(1.-smoothstep(.06,1.,dot(feet,feet)),1.-smoothstep(.06,1.,dot(seat,seat)));
        diffuseColor.rgb*=1.-.65*contactShade*uOccupant;`);
    };
    m.needsUpdate=true;
  });
  return (visible,night=0)=>{
    deckLight.value=night;
    boat.updateWorldMatrix(true,false);
    inverse.value.copy(boat.matrixWorld).invert();
    occupied.value=visible?1:0;
  };
}
function createBoatWake(W){
'use strict';
const T=THREE, S=W.scene, KELVIN=Math.tan(19.5*Math.PI/180);
const VS=`attribute vec2 aUv; attribute float aA; varying vec2 vUv; varying float vA; varying vec3 vW;
uniform vec3 uWind;
uniform float uTime, uSea;
#ifdef WATERLINE
attribute vec2 aOut;
uniform vec3 uShadow, uTrim;
varying float vShade;
#endif
${waterWaveGLSL()}
void main(){
  vUv=aUv; vA=aA;
  vec4 w=modelMatrix*vec4(position,1.0);
  float edge=1.0-smoothstep(118.0,149.0,length(w.xz-cameraPosition.xz));
  w.y+=waterSample(w.xz,uTime,uWind,uSea).y*edge;
  #ifdef WATERLINE
  // How much of the hull is wet here, given the pitch/roll and local wave?
  float water=w.y-.004-uTrim.x+uTrim.y*position.z-uTrim.z*position.x;
  vA-=clamp(water,-.16,.16)*mix(.38,.76,uSea);
  vShade=max(0.,dot(aOut,uShadow.xy));
  #endif
  vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`;
const NOISE=`// 離原點幾百公尺時，座標乘上大數字會超出單精度，雜訊變成一塊塊方格。先把格子編號繞回小範圍再雜湊
float h21(vec2 p){ p=mod(p,289.); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
// Different scales move at different rates. Keep most of the foam still in
// world space instead of scrolling a texture with the transom.
float bubbles(vec2 p,float t){
  return .48*vn(p*3.1+vec2(.14*t,0.))+.33*vn(p*10.7-.23*t)+.19*vn(p*31.+.18*t);
}`;
const FS=`uniform float uTime,uSea,uWash; uniform vec3 uFoam;
varying vec2 vUv; varying float vA; varying vec3 vW;
${NOISE}
void main(){
  float age=vUv.x;
  float q=vUv.y;
  float n=bubbles(vW.xz,uTime);
  float eddy=sin(age*43.+q*1.9+n*3.);
  float drift=(n-.5)*(.34+.32*age);
  float stripe=q+drift+.092*eddy;
  float edge=1.-smoothstep(.65,1.,abs(q));
  // Separate the glint on the steep outer face from the shaded trough.
  // The smaller inner wave breaks into scallops as the wake travels out.
  float front=1.-smoothstep(.022,.18,abs(stripe-.035));
  float trough=1.-smoothstep(.02,.28,abs(stripe+.19));
  float ripple=1.-smoothstep(.012,.105,abs(stripe+.49+.09*eddy));
  float crest=front*(.76+.19*eddy)+.52*ripple;
  // Two converging sheets shed from a square transom. Short curved waves
  // cross between them. A propeller adds a turbulent core to the same mesh.
  float width=abs(q+drift*1.65);
  float fork=abs(width-(.63-.28*smoothstep(.0,.35,age)+.095*eddy));
  float wave=sin(age*59.+q*q*5.3+1.9*n);
  float lace=1.-smoothstep(.04,.27,fork);
  float curl=smoothstep(.52,.97,wave)*(1.-smoothstep(.21,.82,width));
  float core=(1.-smoothstep(.23,.93,width))*(.81+.19*eddy);
  float wash=mix(.62*lace+.63*curl,.78*core+.37*lace+.26*curl,uSea);
  float peak=mix(crest,wash,uWash);
  float shade=mix(trough,.63*(1.-smoothstep(.62,.98,width)),uWash);
  // Thin mixed foam becomes small isolated bubbles. Never scroll the grain
  // with the camera or the boat. The faint wake remains after it coasts.
  float grain=smoothstep(.39,.66,n);
  float foam=smoothstep(.63+.14*age,.83+.13*age,n+.29*peak);
  float light=peak*(.29+.38*grain)+foam*(.32+.24*peak);
  light*=mix(.81,1.,uSea);
  float dark=shade*(1.-.74*min(1.,light))*.37;
  float alpha=vA*edge*min(1.,light+dark);
  alpha*=1.-smoothstep(48.,110.,distance(vW,cameraPosition));
  if(alpha<.006)discard;
  vec3 color=mix(vec3(.045,.155,.17),uFoam,clamp(light/(light+dark),0.,1.));
  gl_FragColor=vec4(color,alpha);
}`;
const mobile=typeof window!=='undefined'&&window.__resourcePolicy?.mobile;
const cols=mobile?5:7;
function trail(n,life,side){
  const pos=new Float32Array(n*cols*3), uv=new Float32Array(n*cols*2), al=new Float32Array(n*cols), idx=[];
  for(let i=0;i<n-1;i++)for(let e=0;e<cols-1;e++){
    const a=i*cols+e,b=a+1,c=a+cols,d=c+1;idx.push(a,b,c,b,d,c);
  }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('aUv',new T.BufferAttribute(uv,2)); g.setAttribute('aA',new T.BufferAttribute(al,1)); g.setIndex(idx);
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e5);
  for(const attr of Object.values(g.attributes)) attr.setUsage(T.DynamicDrawUsage);
  const m=new T.Mesh(g,side?mat:washMat);m.name=side?'bowWave':'sternWash'; m.frustumCulled=false; m.renderOrder=3; m.userData.flatOnWater=true; m.visible=false; S.add(m);
  return {m,g,pos,uv,al,n,life,side,attributes:Object.values(g.attributes),count:0,head:-1,
    // A provisional head is overwritten every frame. Older samples are
    // never moved or reallocated when the ring wraps or a wake dissipates.
    pts:Array.from({length:n},()=>({x:0,z:0,rx:0,rz:0,s:0,t:0,k:0,turn:0,dir:0,cut:false}))}; }
const U={uSea:W.U.uSea,uWash:{value:0},uWind:W.U.uWind,uTime:{value:0},uLight:{value:1},uFoam:{value:new T.Vector3()},uBoatV:{value:new T.Vector3()}};
const mat=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide});
const washMat=new T.ShaderMaterial({uniforms:{...U,uWash:{value:1}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide});
const arms=[trail(138,9,-1),trail(138,9,1)],wash=trail(180,13,0);
const all=[...arms,wash];
/* 船頭水花：兩種粒子
   1. 水滴：很小（3～9 公分），沿著飛行方向拉成細長的動態模糊線條、半透明，大量成串——真實的浪花是一束束細水絲，不是棉花團
   2. 水霧：大而淡的霧團，被風吹散、慢慢變大變淡，留在空中讓船從旁邊穿過
   每顆粒子是一片朝向鏡頭、沿速度方向拉長的四邊形（實例化繪製），大小用真實公尺 */
const NP=mobile?510:1024, sp=new Float32Array(NP*3), sv=new Float32Array(NP*3), sl=new Float32Array(NP), ssz=new Float32Array(NP), sty=new Float32Array(NP), sl0=new Float32Array(NP); sl.fill(-1);
const qg=new T.InstancedBufferGeometry(); qg.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]),3)); qg.setIndex([0,1,2,0,2,3]);
const iP=new T.InstancedBufferAttribute(sp,3), iV=new T.InstancedBufferAttribute(sv,3), iL=new T.InstancedBufferAttribute(sl,1), iS=new T.InstancedBufferAttribute(ssz,1), iT=new T.InstancedBufferAttribute(sty,1), iL0=new T.InstancedBufferAttribute(sl0,1);
const sprayAttributes=[iP,iV,iL,iS,iT,iL0];
sprayAttributes.forEach(a=>a.setUsage(T.DynamicDrawUsage));
qg.setAttribute('iP',iP); qg.setAttribute('iV',iV); qg.setAttribute('iL',iL); qg.setAttribute('iS',iS); qg.setAttribute('iT',iT); qg.setAttribute('iL0',iL0); qg.instanceCount=0; qg.boundingSphere=new T.Sphere(new T.Vector3(),1e5);
const pm=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
  vertexShader:`uniform vec3 uBoatV; attribute vec3 iP; attribute vec3 iV; attribute float iL; attribute float iS; attribute float iT; attribute float iL0; varying vec2 vQ; varying float vA; varying float vT; varying float vSeed;
  void main(){ vQ=position.xy; vT=iT; if(iL<0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vA=0.0; return; }
    float age=1.0-iL/max(iL0,.01);
    vSeed=fract(iL0*13.7+iS*31.3);
    /* 動態模糊要看「相對於你（在船上）」的速度：以前用世界速度，船以每秒十幾公尺前進時，幾乎靜止在空中的水全被拉成一條條發亮的長線 */
    vec4 c=viewMatrix*vec4(iP,1.0); vec3 vv=(viewMatrix*vec4(iV-uBoatV,0.0)).xyz; vec2 d=vv.xy; float sp=length(d);
    vec2 ax=sp>.05?d/sp:vec2(0.0,1.0), ay=vec2(-ax.y,ax.x);
    float size=iS*(iT>.5?(1.0+age*.72):1.0);
    // 水滴：沿速度方向拉長（相當於約 1/25 秒的動態模糊），寬度就是水滴大小；水霧：圓而大
    float len=iT>.5?size:min(size*2.2,size+sp*.012), wid=iT>.5?size:size*.75;
    c.xy+=ax*position.x*len+ay*position.y*wid;
    gl_Position=projectionMatrix*c;
    vA=(iT>.5?.11*(1.0-age):.62)*smoothstep(0.0,.08,iL)*(1.0-smoothstep(.85,1.0,age)); }`,
  fragmentShader:`uniform float uLight; varying vec2 vQ; varying float vA; varying float vT; varying float vSeed;
  float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
  void main(){ float r=dot(vQ,vQ); if(r>1.0) discard;
    /* 一團水不是一個圓點：邊緣用雜訊撕成不規則的水團、中間厚、外圍碎成細沫；水霧也有濃淡 */
    vec2 q=vQ*2.6+vSeed*17.0; float n=nn(q)*.6+nn(q*2.3+3.1)*.4;
    float edge=smoothstep(.15,.85,n+(1.0-r)*.75-.35);
    float a=vA*(vT>.5?exp(-r*2.0)*(.55+.45*n):edge*(1.0-r*.6));
    // 水本身是透明的：亮處是天光的反射，水滴帶一點海水的藍綠
    vec3 col=mix(vec3(.80,.90,.95),vec3(.97,.99,1.0),vT)*(.12+.87*uLight);
    gl_FragColor=vec4(col,a); }`});
const pts=new T.Mesh(qg,pm); pts.frustumCulled=false; pts.renderOrder=4; pts.userData.flatOnWater=true; pts.visible=false; S.add(pts);
// A water-following contact mesh. The depth test leaves the exposed hull
// alone but darkens the water under the rails and obscures the submerged
// outboard. Distances are measured from each GLB's waterline in metres.
const contactGeo=new T.PlaneGeometry(2,2,28,46).rotateX(-Math.PI/2);
const cp=contactGeo.attributes.position;
const ca=new T.BufferAttribute(new Float32Array(cp.count),1);
const cu=new T.BufferAttribute(new Float32Array(cp.count*2),2);
const outward=new T.BufferAttribute(new Float32Array(cp.count*2),2);
contactGeo.setAttribute('aOut',outward);contactGeo.setAttribute('aA',ca);contactGeo.setAttribute('aUv',cu);
const shadow=new T.Vector3(),trim=new T.Vector3();
const contactMat=new T.ShaderMaterial({
  uniforms:{...U,uDrive:{value:new T.Vector3()},uShadow:{value:shadow},uTrim:{value:trim}},
  vertexShader:'\n#define WATERLINE\n'+VS,
  transparent:true,depthWrite:false,side:T.DoubleSide,
  fragmentShader:`uniform float uTime,uLight,uSea;uniform vec3 uDrive,uShadow,uFoam;
  varying vec2 vUv; varying float vA,vShade; varying vec3 vW;
  ${NOISE}
  void main(){
    float d=vA;
    if(d>.91)discard;
    float n=bubbles(vW.xz,uTime);
    float side=vUv.y;
    float aft=mix(vUv.x,1.-vUv.x,uDrive.z);
    float push=clamp(uDrive.x-side*uDrive.y*.22,0.,1.);
    float flow=smoothstep(-.06,.19,aft)*(1.-smoothstep(.75,1.09,aft));
    float offset=d-.028-(n-.5)*(.067+.17*push);
    float seam=1.-smoothstep(.01,.106+.097*uSea,abs(offset));
    float fizz=smoothstep(.39,.72,n)*seam*push*flow;
    // Refraction brightens the outer rim of the meniscus. Break it with
    // small laps against the planks, including around the square transom.
    float rim=1.-smoothstep(.003,.029+.017*push,abs(offset-.055));
    float glisten=rim*(.16+.84*smoothstep(.28,.71,n));
    float shadeWidth=min(.65,vShade);
    float castShadow=(1.-smoothstep(shadeWidth-.08,shadeWidth+.22,d))*uShadow.z;
    float ambient=.88*exp(-max(0.,d)*6.8);
    float occlusion=1.-(1.-ambient)*(1.-castShadow);
    float froth=clamp(fizz*.72+glisten*(.24+.36*push),0.,1.);
    float opacity=max(occlusion*(1.-smoothstep(.76,.91,d)),froth);
    if(opacity<.007)discard;
    vec3 shade=mix(vec3(.018,.067,.061),vec3(.019,.09,.123),uSea);
    vec3 col=mix(shade*(.14+.86*uLight),uFoam,froth/max(.23,opacity));
    gl_FragColor=vec4(col,opacity);
  }`});
const contact=new T.Mesh(contactGeo,contactMat);
contact.name='waterline';contact.frustumCulled=false;contact.renderOrder=2;
contact.userData.flatOnWater=true;contact.visible=false;S.add(contact);
if(W.reflHide)for(const mesh of [contact,pts,...all.map(r=>r.m)])W.reflHide(mesh);
let canoe=false;
function setContact(o){
  const bow=canoe?-2.08:-2.04,stern=canoe?1.53:2.38;
  const distance=(x,z)=>waterlineDistance(x,z,canoe,o.beam);
  // Rebuild only when the model changes. Distance and its gradient give the
  // contact edge and outward normal for the moving sun shadow in one pass.
  for(let i=0;i<cp.count;i++){
    const x=(contactGeo.attributes.uv.getX(i)*2-1)*(o.beam+1.12);
    const z=bow-1.12+(1-contactGeo.attributes.uv.getY(i))*(stern-bow+(canoe?2.24:2.84));
    const dx=distance(x+.02,z)-distance(x-.02,z),dz=distance(x,z+.02)-distance(x,z-.02);
    const norm=Math.max(.0001,Math.hypot(dx,dz));
    outward.setXY(i,dx/norm,dz/norm);
    cp.setXYZ(i,x,.004,z);ca.setX(i,distance(x,z));cu.setXY(i,(z-bow)/(stern-bow),Math.sign(x));
  }
  outward.needsUpdate=cp.needsUpdate=ca.needsUpdate=cu.needsUpdate=true;
}
let active=0,emitAcc=0,tailAcc=0,sampleT=0,wasOn=false,lastX=0,lastZ=0,lastTime=-1,lastDir=0,lastBeam=0;
function put(x,y,z,vx,vy,vz,life,size,type){
  if(active>=NP)return;
  const i=active++;sp[i*3]=x;sp[i*3+1]=y;sp[i*3+2]=z;sv[i*3]=vx;sv[i*3+1]=vy;sv[i*3+2]=vz;
  sl[i]=sl0[i]=life;ssz[i]=size;sty[i]=type;
}
function clear(){
  for(const r of all){r.count=0;r.head=-1;r.m.visible=false;}
  contact.visible=pts.visible=wasOn=false;
  qg.instanceCount=active=emitAcc=tailAcc=sampleT=lastDir=0;
}
// A provisional head follows the boat every frame. Only seal it into the
// history periodically. Avoid bridging the old bow and new stern in reverse.
function sample(r,t,o,fx,fz,s,dir,turn,power,seal){
  const sg=r.side,beam=o.beam,rev=dir<0;
  const lead=canoe?(rev?1.50:-1.63):(rev?o.stern-.72:o.bow+1.32);
  const tail=canoe?(rev?-2.04:1.49):o.stern-.29;
  const along=sg?lead:tail;
  const across=sg*beam*(rev?.82:canoe?.47:.56);
  const list=r.pts,prev=r.count?list[r.head]:null;
  const split=prev&&(dir!==lastDir||t-prev.t>.35);
  if(split)prev.k=0;
  let p=prev;
  if(!prev||seal||split){
    r.head=(r.head+1)%r.n;r.count=Math.min(r.count+1,r.n);
    p=list[r.head];p.cut=!!split;
  }
  p.x=o.x-fz*across-fx*along;p.z=o.z+fx*across-fz*along;
  p.rx=-fz;p.rz=fx;p.s=s;p.t=t;p.dir=dir;
  p.k=p.cut?0:power*(sg?1-sg*turn*.25:1);
  p.turn=turn;
}
function build(r,t){
  const list=r.pts;
  while(r.count&&t-list[(r.head+1+r.n-r.count)%r.n].t>r.life)r.count--;
  const n=r.count,sg=r.side;
  if(n<2){r.m.visible=false;return;}
  for(let k=0;k<n;k++){
    const p=list[(r.head+r.n-k)%r.n],a=t-p.t;
    const end=Math.min(1,(r.life-a)*1.6,(n-1-k)*.55);
    const fade=Math.exp(-a/(r.life*(canoe?.55:.46)))*end;
    const spread=sg*p.s*KELVIN*a/(1+.11*a);
    const jet=sg||canoe?0:p.dir*Math.min(1.6,p.s*.13)*(1-Math.exp(-a*2));
    const outward=spread+p.turn*(sg?0:.24)*Math.min(1,a);
    const cx=p.x+p.rx*outward-p.rz*jet,cz=p.z+p.rz*outward+p.rx*jet;
    const hw=sg?(canoe?.28+.17*a:.78+.4*a):
      (canoe?(p.dir<0?.21:.72)+.21*a:.74+1.75*Math.sqrt(a));
    const gain=Math.min(1.24,p.k)*fade*(sg?1:canoe?.92:1);
    const lift=gain*(canoe?.046:sg?.16:.105);
    for(let e=0;e<cols;e++){
      const side=e*2/(cols-1)-1,off=side*hw*(sg||1),j=k*cols+e;
      r.pos[j*3]=cx+p.rx*off;r.pos[j*3+2]=cz+p.rz*off;
      // A narrow raised shoulder and a concave trough. Displace the wave
      // before the shared swell is applied by the vertex shader.
      const profile=sg?1-Math.min(1,Math.abs(side)*1.86):1-side*side;
      r.pos[j*3+1]=.005+lift*profile;
      r.uv[j*2]=a/r.life;r.uv[j*2+1]=side;r.al[j]=gain;
    }
  }
  r.g.setDrawRange(0,(n-1)*(cols-1)*6);
  for(const attr of r.attributes){attr.updateRange.count=n*cols*attr.itemSize;attr.needsUpdate=true;}
  r.m.visible=true;
}
function hullHalf(o,lz){
  return o.beam*Math.min(1,.4+1.5*(lz-o.bow)/(o.stern-o.bow));
}
function update(dt,t,o){
  if(!o||!o.on){if(wasOn)clear();return;}
  if(wasOn&&(canoe!==!!o.canoe||t<lastTime||Math.hypot(o.x-lastX,o.z-lastZ)>4))clear();
  canoe=!!o.canoe;
  if(!wasOn||lastBeam!==o.beam)setContact(o);
  wasOn=true;lastX=o.x;lastZ=o.z;lastTime=t;lastBeam=o.beam;
  dt=Math.min(dt,.1);
  U.uTime.value=t;U.uLight.value=Math.max(.025,Math.min(1,W.info?W.info.light:1));
  // A cool sky at night, warmer glints at low sun. Avoid clipping at noon.
  const light=U.uLight.value,day=W.U.uDay?.value??1,sunY=W.U.uSunDir?.value.y??1;
  const warm=Math.max(0,1-Math.abs(sunY)*2.5)*day*(W.U.uSunVis?.value??1);
  U.uFoam.value.set(.67+.2*day+.13*warm,.86+.06*day-.06*warm,.98-.16*warm)
    .multiplyScalar(.19+.81*Math.sqrt(light));
  const fx=-Math.sin(o.head),fz=-Math.cos(o.head),rx=-fz,rz=fx;
  const s=Math.abs(o.speed),dir=o.speed<0?-1:1;
  const turn=dir*Math.max(-1,Math.min(1,(o.turn||0)*1.3));
  const speed=Math.min(1,s/(canoe?2.15:12)),power=Math.sqrt(speed);
  U.uBoatV.value.set(fx*o.speed,0,fz*o.speed);
  const sun=W.U.uSunDir?.value;
  if(sun){
    const reach=(canoe?.42:.72)/Math.max(.42,sun.y);
    const direct=(W.U.uSunVis?.value??1)*(W.U.uDay?.value??1)*Math.max(0,Math.min(1,sun.y*6));
    shadow.set(-(sun.x*rx+sun.z*rz)*reach,(sun.x*fx+sun.z*fz)*reach,.33*direct);
  }
  trim.set((o.y??W.swell(o.x,o.z,t))+(canoe?0:.05),o.pitch||0,o.roll||0);
  contact.position.set(o.x,0,o.z);contact.rotation.y=o.head;contact.visible=true;
  contactMat.uniforms.uDrive.value.set(Math.max(power,.25*Math.abs(turn)),turn,dir<0?1:0);
  if(s>(canoe?.13:.35)){
    // Carry fractional intervals across frames. Cap the rate so at 16.5 m/s
    // even a full 13 s history fits the original 180-row prop wash.
    const interval=canoe?.094:Math.max(.074,Math.min(.12,1/Math.max(1,s)));
    sampleT+=dt;
    const seal=sampleT>=interval;
    if(seal)sampleT%=interval;
    for(const r of all){
      r.life=canoe?5.4:r.side?9:13;
      const gain=!canoe&&!r.side?power*(.64+.36*Math.abs(o.throttle??1)):power;
      sample(r,t,o,fx,fz,s,dir,turn,gain,seal);
    }
    lastDir=dir;
  }else sampleT=0;
  for(const r of all)build(r,t);
  // Emit from the actual sea level at each rail and the outboard. Sparse
  // droplets at canoe speeds; low outward fans and a frothy jet on plane.
  const Lb=o.stern-o.bow;
  if(s>(canoe?1.2:2.2)){
    const budget=mobile?.68:1;
    emitAcc+=dt*(canoe?21:300)*speed*budget+(o.slam||0)*42;
    if(!canoe)tailAcc+=dt*258*speed*budget*Math.abs(o.throttle??1);
    for(let pass=0;pass<2;pass++){
      const tail=pass===1,count=Math.floor(tail?tailAcc:emitAcc);
      if(tail)tailAcc-=count;else emitAcc-=count;
      for(let i=0;i<count;i++){
        const sg=Math.random()<.5?-1:1,along=Math.random();
        const lz=tail?o.stern-.10:dir<0?o.stern-(canoe?.15:.82)-along*.56:o.bow+Lb*(.23+.24*along);
        const lx=tail?sg*Math.random()*.17:sg*hullHalf(o,lz);
        const x=o.x+rx*lx-fx*lz,z=o.z+rz*lx-fz*lz;
        const mist=!canoe&&Math.random()<(tail?.35:.27);
        const side=sg*(tail?.27+Math.random()*.95:canoe?.32+Math.random()*.52:1.2+Math.random()*2.5)*(1-turn*sg*.22);
        const up=(canoe?.6+Math.random()*.48:.65+Math.random()*(tail?2.25:2.75)+3*(o.slam||0))*power;
        const fwd=tail?-dir*(1+Math.random()*2):o.speed*(.17+Math.random()*.36);
        const size=canoe?.009+Math.random()*.013:mist?.11+Math.random()*.16:.013+Math.random()*.032;
        put(x,W.swell(x,z,t)+.022,z,rx*side+fx*fwd,up,rz*side+fz*fwd,mist?.3+Math.random()*.27:.64+Math.random()*.36,size,mist?1:0);
      }
    }
  }
  const wind=U.uWind.value;
  const windX=wind.x*wind.z*8,windZ=wind.y*wind.z*8;
  const mistDrag=1-Math.exp(-2.2*dt),dropDrag=1-Math.exp(-.3*dt);
  for(let i=active-1;i>=0;i--){ sl[i]-=dt; sv[i*3+1]-=9.8*dt; { const drag=sty[i]>.5?mistDrag:dropDrag;
      sv[i*3]+=(windX-sv[i*3])*drag;sv[i*3+2]+=(windZ-sv[i*3+2])*drag;
      if(sty[i]>.5) sv[i*3+1]=sv[i*3+1]*(1-dt*1.8)+9.8*dt*.85; } sp[i*3]+=sv[i*3]*dt; sp[i*3+1]+=sv[i*3+1]*dt; sp[i*3+2]+=sv[i*3+2]*dt;
    // 落到船身範圍內、低於甲板：打在甲板上散掉（不會穿過船身）
    const dx=sp[i*3]-o.x, dz=sp[i*3+2]-o.z, lz=-(dx*fx+dz*fz), lx=dx*rx+dz*rz;
    // 只有往下掉、剛好落到甲板高度的才算打在甲板上（從船邊水面剛甩起來、還在往上飛的不算，否則一出生就被消掉）
    const deck=(lz<o.bow+Lb*.35?(o.deckBow??.28):(o.deckMain??.15))+(o.y||0);
    const onDeck=sv[i*3+1]<0&&lz>o.bow&&lz<o.stern-(canoe?0:.7)&&Math.abs(lx)<hullHalf(o,lz)&&sp[i*3+1]<deck;
    if(sl[i]<=0||onDeck||(sv[i*3+1]<0&&sp[i*3+1]<W.swell(sp[i*3],sp[i*3+2],t)-.015)){
      // Keep active instances contiguous so phones upload and draw only live spray.
      const j=--active;
      if(i!==j){
        for(let q=0;q<3;q++){sp[i*3+q]=sp[j*3+q];sv[i*3+q]=sv[j*3+q];}
        sl[i]=sl[j];ssz[i]=ssz[j];sty[i]=sty[j];sl0[i]=sl0[j];
      }
    }
  }
  pts.visible=active>0;qg.instanceCount=active;
  if(active)for(const attr of sprayAttributes){
    attr.updateRange.count=active*attr.itemSize;attr.needsUpdate=true;
  }
}
return {update,clear,stats:()=>({ribbons:all.map(r=>({n:r.count,vis:r.m.visible})),spray:active,ptsVis:pts.visible})};
}
if(typeof module!=='undefined'&&module.exports) module.exports={createBoatWake,waterlineDistance,createHullLighting,setScoutTrim};
