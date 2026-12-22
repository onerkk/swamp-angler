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
  const inverse={value:new T.Matrix4()},occupied={value:0},seen=new Set();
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
      sh.uniforms.uFrame=inverse;sh.uniforms.uOccupant=occupied;
      sh.vertexShader='uniform mat4 uFrame; varying vec3 vHullSpace;\n'+sh.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        vHullSpace=(uFrame*(modelMatrix*vec4(transformed,1.))).xyz;`);
      sh.fragmentShader='uniform float uOccupant; varying vec3 vHullSpace;\n'+sh.fragmentShader.replace(
        '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        vec3 q=vHullSpace;
        ${scout?`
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
  return visible=>{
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
const NOISE=`float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
// Different scales move at different rates. Keep most of the foam still in
// world space instead of scrolling a texture with the transom.
float bubbles(vec2 p,float t){
  return .48*vn(p*3.1+vec2(.14*t,0.))+.33*vn(p*10.7-.23*t)+.19*vn(p*31.+.18*t);
}`;
const FS=`uniform float uTime,uLight,uSea,uWash; uniform vec3 uCam;
varying vec2 vUv; varying float vA; varying vec3 vW;
${NOISE}
void main(){
  float age=vUv.x;
  float n=bubbles(vW.xz,uTime);
  float phase=age*39.+vUv.y*1.7+n*2.;
  float roll=sin(phase);
  float stripe=vUv.y+(n-.5)*(.52+.62*age)+roll*.13*uWash;
  float w=abs(stripe);
  float edge=1.-smoothstep(.60,1.,abs(vUv.y));
  float crest=1.-smoothstep(.03,.37,w);
  float secondary=1.-smoothstep(.02,.18,abs(stripe+.53));
  // The pressure trough is darker than the unbroken water. Broad prop wash
  // aerates the centre, while the quiet canoe leaves two thin curling eddies.
  float whirl=abs(w-(.34+.22*sin(phase*1.7)));
  float churn=1.-smoothstep(.20,.95,w);
  churn*=.88+.12*sin(phase+uTime*1.1+w*14.);
  float wash=mix(1.-smoothstep(.04,.4,whirl),churn,uSea);
  float peak=mix(crest+.35*secondary,wash,uWash);
  float froth=smoothstep(.57+.13*age,.8+.12*age,n+.225*peak);
  float aerated=peak*(.16+.38*n)+froth*(.54+.17*peak);
  aerated*=mix(.87-.22*uWash,1.,uSea);
  float alpha=vA*edge*clamp(.21+.68*aerated,0.,.94);
  alpha*=1.-smoothstep(48.,110.,distance(vW,uCam));
  alpha*=mix(1.,.68+.32*smoothstep(.24,.68,n),uWash*(1.-uSea));
  if(alpha<.006) discard;
  vec3 water=mix(vec3(.035,.19,.16),vec3(.045,.24,.33),uSea);
  vec3 foam=mix(vec3(.73,.85,.81),vec3(.85,.93,.96),uSea);
  vec3 c=mix(water,foam,clamp(aerated,0.,1.))*(.12+.88*uLight);
  gl_FragColor=vec4(c,alpha);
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
  return {m,g,pos,uv,al,n,life,side,attributes:Object.values(g.attributes),pts:[]}; }
const U={uSea:W.U.uSea,uWash:{value:0},uWind:W.U.uWind,uTime:{value:0},uLight:{value:1},uCam:{value:new T.Vector3()},uBoatV:{value:new T.Vector3()}};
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
  fragmentShader:`uniform float uTime,uLight,uSea;uniform vec3 uDrive,uShadow;
  varying vec2 vUv; varying float vA,vShade; varying vec3 vW;
  ${NOISE}
  void main(){
    float d=vA;
    if(d>.91)discard;
    float n=bubbles(vW.xz,uTime);
    float side=vUv.y;
    float aft=mix(vUv.x,1.-vUv.x,uDrive.z);
    float push=clamp(uDrive.x-side*uDrive.y*.22,0.,1.);
    float flow=smoothstep(-.08,.17,aft)*(1.-smoothstep(.66,1.08,aft));
    float offset=d-.025-(n-.5)*(.083+.22*push);
    float seam=1.-smoothstep(.012,.115+.105*uSea,abs(offset));
    float fizz=smoothstep(.37,.68,n)*seam*push*flow;
    // Calm water laps against the timbers. Keep a broken glint at rest,
    // rather than foaming all the way round a stationary boat.
    float glisten=(1.-smoothstep(.004,.039,abs(offset)))*smoothstep(.46,.74,n);
    float shadeWidth=min(.65,vShade);
    float castShadow=(1.-smoothstep(shadeWidth-.08,shadeWidth+.22,d))*uShadow.z;
    float ambient=.72*exp(-max(0.,d)*5.3);
    float occlusion=1.-(1.-ambient)*(1.-castShadow);
    float froth=clamp(fizz*.94+glisten*.21,0.,1.);
    float opacity=max(occlusion*(1.-smoothstep(.76,.91,d)),froth);
    if(opacity<.007)discard;
    vec3 shade=mix(vec3(.018,.074,.065),vec3(.019,.109,.152),uSea);
    vec3 col=mix(shade,vec3(.78,.90,.91),froth/max(.24,opacity));
    gl_FragColor=vec4(col*(.14+.86*uLight),opacity);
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
  for(const r of all){r.pts.length=0;r.m.visible=false;}
  contact.visible=pts.visible=wasOn=false;
  qg.instanceCount=active=emitAcc=tailAcc=sampleT=lastDir=0;
}
// A provisional head follows the boat every frame. Only seal it into the
// history periodically. Avoid bridging the old bow and new stern in reverse.
function sample(r,t,o,fx,fz,s,dir,turn,power,seal){
  const sg=r.side,beam=o.beam,rev=dir<0;
  const lead=canoe?(rev?1.50:-1.63):(rev?o.stern-.72:o.bow+1.32);
  const tail=canoe?(rev?-2.04:1.49):o.stern-.08;
  const along=sg?lead:tail;
  const across=sg*beam*(rev?.82:canoe?.47:.56);
  const list=r.pts, prev=list[list.length-1];
  const split=prev&&(dir!==lastDir||t-prev.t>.35);
  if(split)prev.k=0;
  let p=prev;
  if(!prev||seal||split){
    p=list.length>=r.n?list.shift():{};list.push(p);
    p.cut=split;
  }
  p.x=o.x-fz*across-fx*along;p.z=o.z+fx*across-fz*along;
  p.rx=-fz;p.rz=fx;p.s=s;p.t=t;p.dir=dir;
  p.k=p.cut?0:power*(sg?1-sg*turn*.25:1);
  p.turn=turn;
}
function build(r,t){
  const list=r.pts;
  while(list.length&&t-list[0].t>r.life)list.shift();
  const n=list.length,sg=r.side;
  if(n<2){r.m.visible=false;return;}
  for(let k=0;k<n;k++){
    const p=list[n-1-k],a=t-p.t;
    const fade=Math.exp(-a/(r.life*.43))*Math.min(1,(r.life-a)*1.6)*Math.min(1,(n-1-k)*.55);
    const spread=sg*p.s*KELVIN*a/(1+.11*a);
    const jet=sg||canoe?0:p.dir*Math.min(1.6,p.s*.13)*(1-Math.exp(-a*2));
    const outward=spread+p.turn*(sg?0:.24)*Math.min(1,a);
    const cx=p.x+p.rx*outward-p.rz*jet,cz=p.z+p.rz*outward+p.rx*jet;
    const hw=sg?(canoe?.25+.09*a:.64+.27*a):
      (canoe?.54+.12*a:.66+1.18*Math.sqrt(a));
    const gain=p.k*fade*(canoe?(sg?.77:.68):(sg?.93:1));
    for(let e=0;e<cols;e++){
      const side=e*2/(cols-1)-1,off=side*hw*(sg||1),j=k*cols+e;
      r.pos[j*3]=cx+p.rx*off;r.pos[j*3+2]=cz+p.rz*off;
      r.pos[j*3+1]=.006+gain*(1-side*side)*(canoe?.033:sg?.135:.079);
      r.uv[j*2]=a/r.life;r.uv[j*2+1]=side;r.al[j]=gain;
    }
  }
  r.g.setDrawRange(0,(n-1)*(cols-1)*6);
  for(const attr of r.attributes){attr.updateRange.count=n*cols*attr.itemSize;attr.needsUpdate=true;}
  r.m.visible=true;
}
function update(dt,t,o){
  if(!o||!o.on){if(wasOn)clear();return;}
  if(wasOn&&(canoe!==!!o.canoe||t<lastTime||Math.hypot(o.x-lastX,o.z-lastZ)>4))clear();
  canoe=!!o.canoe;
  if(!wasOn||lastBeam!==o.beam)setContact(o);
  wasOn=true;lastX=o.x;lastZ=o.z;lastTime=t;lastBeam=o.beam;
  dt=Math.min(dt,.1);
  U.uTime.value=t;U.uLight.value=Math.max(.025,Math.min(1,W.info?W.info.light:1));
  W.camera.getWorldPosition(U.uCam.value);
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
  sampleT-=dt;
  if(s>(canoe?.13:.35)){
    const seal=sampleT<=0;
    if(seal)sampleT=Math.min(.13,1/Math.max(1,s));
    for(const r of all){
      r.life=canoe?4.7:r.side?9:13;
      const gain=!canoe&&!r.side?power*(.64+.36*Math.abs(o.throttle??1)):power;
      sample(r,t,o,fx,fz,s,dir,turn,gain,seal);
    }
    lastDir=dir;
  }
  for(const r of all)build(r,t);
  // Emit from the actual sea level at each rail and the outboard. Sparse
  // droplets at canoe speeds; low outward fans and a frothy jet on plane.
  const Lb=o.stern-o.bow;
  const hullHalf=(o,lz)=>o.beam*Math.min(1,.4+1.5*(lz-o.bow)/Lb);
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

  const deckAt=lz=>(lz<o.bow+Lb*.35?(o.deckBow??.28):(o.deckMain??.15))+(o.y||0);
  const mistDrag=1-Math.exp(-2.2*dt),dropDrag=1-Math.exp(-.3*dt);
  for(let i=active-1;i>=0;i--){ sl[i]-=dt; sv[i*3+1]-=9.8*dt; { const drag=sty[i]>.5?mistDrag:dropDrag;
      sv[i*3]+=(windX-sv[i*3])*drag;sv[i*3+2]+=(windZ-sv[i*3+2])*drag;
      if(sty[i]>.5) sv[i*3+1]=sv[i*3+1]*(1-dt*1.8)+9.8*dt*.85; } sp[i*3]+=sv[i*3]*dt; sp[i*3+1]+=sv[i*3+1]*dt; sp[i*3+2]+=sv[i*3+2]*dt;
    // 落到船身範圍內、低於甲板：打在甲板上散掉（不會穿過船身）
    const dx=sp[i*3]-o.x, dz=sp[i*3+2]-o.z, lz=-(dx*fx+dz*fz), lx=dx*rx+dz*rz;
    // 只有往下掉、剛好落到甲板高度的才算打在甲板上（從船邊水面剛甩起來、還在往上飛的不算，否則一出生就被消掉）
    const onDeck=sv[i*3+1]<0&&lz>o.bow&&lz<o.stern-(canoe?0:.7)&&Math.abs(lx)<hullHalf(o,lz)&&sp[i*3+1]<deckAt(lz);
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
return {update,clear,stats:()=>({ribbons:all.map(r=>({n:r.pts.length,vis:r.m.visible})),spray:active,ptsVis:pts.visible})};
}
if(typeof module!=='undefined'&&module.exports) module.exports={createBoatWake,waterlineDistance,createHullLighting,setScoutTrim};
