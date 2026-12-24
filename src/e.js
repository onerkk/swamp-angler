/* ===== 第 2 段 · 水下鏡頭、釣具店、等級與任務 ===== */
const SH2 = {};
SH2.bgVS = `
varying vec3 vD;
void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }
`;
SH2.bgFS = `
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uBot;
varying vec3 vD;
void main(){
  float y = vD.y;
  vec3 c = y > 0.0 ? mix(uMid, uTop, pow(clamp(y, 0.0, 1.0), 0.7)) : mix(uMid, uBot, pow(clamp(-y, 0.0, 1.0), 0.6));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}
`;
SH2.surfVS = `
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
SH2.surfFS = `
uniform float uTime;
uniform vec3 uCol;
uniform vec3 uFog;
uniform float uDen;
varying vec3 vW;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), u.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), u.x), u.y); }
void main(){
  vec2 p = vW.xz;
  float w = nn(p*1.3 + vec2(uTime*0.3, uTime*0.2))*0.6 + nn(p*3.1 - vec2(uTime*0.4, -uTime*0.25))*0.4;
  float dw = smoothstep(0.55, 0.62, nn(p*0.35 + vec2(3.0, 7.0))*0.7 + nn(p*4.0)*0.3);
  vec3 c = uCol*(0.55 + 0.7*w)*(1.0 - 0.75*dw);
  float d = length(cameraPosition - vW);
  c = mix(c, uFog, 1.0 - exp(-d*uDen*0.55));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}
`;

function createUnderwater(W, P){
'use strict';
const T=THREE, R=W.renderer;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, rand=(a,b)=>a+Math.random()*(b-a);
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const lin=h=>new T.Color(h).convertSRGBToLinear();
function hashI(x,y){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967296; }
function vn(x,y){ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hashI(xi,yi), b=hashI(xi+1,yi), c=hashI(xi,yi+1), d=hashI(xi+1,yi+1); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
function fbm(x,y,o){ let s=0,a=.5,n=0; for(let i=0;i<o;i++){ s+=a*vn(x,y); n+=a; x=x*2.03+17.1; y=y*2.03+9.7; a*=.5; } return s/n; }
function dataTex(w,h,fn,srgb){ const d=new Uint8Array(w*h*4), o=[0,0,0,255];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ o[3]=255; fn(x/w,y/h,o); const i=(y*w+x)*4; for(let k=0;k<4;k++){ const v=o[k]; d[i+k]=v<0?0:v>255?255:v; } }
  const t=new T.DataTexture(d,w,h,T.RGBAFormat); t.wrapS=t.wrapT=T.RepeatWrapping; t.magFilter=T.LinearFilter; t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true; if(srgb!==false) t.encoding=T.sRGBEncoding; t.needsUpdate=true; return t; }

const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.03,90); scene.add(cam);
const fog=new T.FogExp2(new T.Color(),.17); scene.fog=fog;
const bgU={uTop:{value:new T.Color()},uMid:{value:new T.Color()},uBot:{value:new T.Color()}};
const bg=new T.Mesh(new T.SphereGeometry(60,32,16),new T.ShaderMaterial({uniforms:bgU,vertexShader:SH2.bgVS,fragmentShader:SH2.bgFS,side:T.BackSide,depthWrite:false}));
bg.renderOrder=-5; bg.frustumCulled=false; scene.add(bg);
const hemi=new T.HemisphereLight(0xffffff,0x101010,1); scene.add(hemi);
const sunL=new T.DirectionalLight(0xffffff,.6); sunL.position.set(3,10,2); scene.add(sunL);
const camLight=new T.PointLight(0xcfe8d8,0,4,1.5); cam.add(camLight);

// 由下往上看的水面
const surfU={uTime:W.U.uTime,uCol:{value:new T.Color()},uFog:{value:new T.Color()},uDen:{value:.17}};
const surf=new T.Mesh(new T.PlaneGeometry(120,120),new T.ShaderMaterial({uniforms:surfU,vertexShader:SH2.surfVS,fragmentShader:SH2.surfFS,side:T.DoubleSide,depthWrite:false}));
surf.rotation.x=Math.PI/2; scene.add(surf);

// 湖底（泥沙、焦散光紋）
const bottomY=(x,z)=>{ const r=Math.hypot(x,z); return -2.65+.28*Math.sin(x*.4)*Math.cos(z*.33)+.2*Math.sin(x*1.3+z*.7)+(r>10?(r-10)*.09:0); };
const mud=dataTex(256,256,(u,v,o)=>{ const n=fbm(u*8,v*8,4), peb=sstep(.68,.74,fbm(u*40,v*40,2)), k=.6+.6*n;
  o[0]=(70+40*peb)*k; o[1]=(64+34*peb)*k; o[2]=(40+30*peb)*k; });
mud.repeat.set(10,10);
const bgeo=new T.PlaneGeometry(70,70,80,80); bgeo.rotateX(-Math.PI/2);
{ const p=bgeo.attributes.position; for(let i=0;i<p.count;i++) p.setY(i,bottomY(p.getX(i),p.getZ(i))); bgeo.computeVertexNormals(); }
const cau={value:new T.Color(0,0,0)};
const TLu=new T.TextureLoader(), pbrT=(n,rep)=>{ const f=k=>{ const t=TLu.load('models/home/'+n+'_'+k+'.jpg'); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rep,rep); if(k==='Diffuse') t.encoding=T.sRGBEncoding; return t; }; return {map:f('Diffuse'),normalMap:f('nor_gl'),roughnessMap:f('Rough')}; };
const BED={lake:pbrT('clean_pebbles',18),sea:pbrT('coral_gravel',14)};   // 湖底與海底改用實拍的卵石、珊瑚砂貼圖
const botMat=new T.MeshStandardMaterial(Object.assign({roughness:1,color:new T.Color(0xb0aa97).convertSRGBToLinear()},BED.lake));
// Local habitat uses wet scanned wood and stone. Aquatic ribbon leaves are built below.
const plants=new T.Group(); scene.add(plants); const plantList=[];
const habitatRoot=new T.Group(); scene.add(habitatRoot); const habitatPhysics=new FishingPhysics();
if(T.GLTFLoader){ const loader=new T.GLTFLoader();
  const habitat=(file,placements)=>loader.load(file,g=>{ for(const [x,z,width,ry] of placements){
    const o=g.scene.clone(true),wrap=new T.Group();wrap.add(o);wrap.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    const scale=width/Math.max(size.x,size.z,.001);o.position.sub(center);wrap.scale.setScalar(scale);wrap.rotation.y=ry;
    wrap.position.set(x,bottomY(x,z)+size.y*scale*.32,z);
    o.traverse(m=>{if(m.isMesh){const wet=mt=>{const k=mt.clone();k.roughness=Math.max(.75,k.roughness||.8);k.envMapIntensity=.55;return k;};m.material=Array.isArray(m.material)?m.material.map(wet):wet(m.material);}});
    habitatRoot.add(wrap);habitatPhysics.addObject(wrap,()=>true,'水下沉木岩石');
  }});
  habitat('dry_branches_medium_01.glb',[[-1.8,-1.4,3.1,.8],[3,2,2.5,2.1]]);
}
botMat.onBeforeCompile=s=>{ s.uniforms.uTime=W.U.uTime; s.uniforms.uCau=cau;
  s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed, 1.0)).xyz;');
  s.fragmentShader='uniform float uTime;\nuniform vec3 uCau;\nvarying vec3 vWp;\nfloat cau_(vec2 p, float t){ vec2 q = p*1.1; float c = 0.0; for(int i = 0; i < 3; i++){ q += vec2(sin(q.y*1.7 + t*0.9), cos(q.x*1.5 - t*0.7))*0.6; c += pow(abs(sin(q.x + q.y)), 10.0); q *= 1.7; } return c; }\n'
    +s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += uCau*cau_(vWp.xz, uTime)*diffuseColor.rgb;'); };
scene.add(new T.Mesh(bgeo,botMat));

// 水草
const wg=new T.PlaneGeometry(.075,1,2,10); wg.translate(0,.5,0);
{ const p=wg.attributes.position; for(let i=0;i<p.count;i++){ const y=p.getY(i); p.setX(i,p.getX(i)*(1-y*.85)); p.setZ(i,Math.sin(y*Math.PI)*.12); } wg.computeVertexNormals(); }
const weedMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.7,side:T.DoubleSide});
weedMat.onBeforeCompile=s=>{ s.uniforms.uTime=W.U.uTime; s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
 `#include <begin_vertex>
 float wp_ = 0.0;
 #ifdef USE_INSTANCING
 wp_ = instanceMatrix[3].x*1.3 + instanceMatrix[3].z*0.8;
 #endif
 transformed.x += sin(uTime*0.9 + wp_)*position.y*position.y*0.18;
 transformed.z += cos(uTime*0.7 + wp_*1.3)*position.y*position.y*0.1;`); };
const NW=640, weeds=new T.InstancedMesh(wg,weedMat,NW);
{ const m4=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), p=new T.Vector3(), s=new T.Vector3();
  for(let i=0;i<NW;i++){ const a=Math.random()*6.283, r=.75+Math.pow(Math.random(),.7)*9, x=Math.cos(a)*r, z=Math.sin(a)*r;
    e.set((Math.random()-.5)*.3,Math.random()*6.283,(Math.random()-.5)*.3); q.setFromEuler(e); p.set(x,bottomY(x,z)-.05,z); s.set(1,rand(.5,2.6),1);
    m4.compose(p,q,s); weeds.setMatrixAt(i,m4); const t=Math.random(); weeds.setColorAt(i,new T.Color().setRGB(lerp(.16,.34,t),lerp(.3,.5,t),lerp(.07,.14,t))); } }
scene.add(weeds);
/* 水底的石頭：湖裡是湖岸同一種灰岩，海裡是礁灰岩；三堆大石加上散落的小石，第一次進水下鏡頭才載入 */
const stoneRoots={lake:null,sea:null};
function bedStones(sea){
  const key=sea?'sea':'lake';for(const k in stoneRoots)if(stoneRoots[k])stoneRoots[k].visible=k===key;if(stoneRoots[key]||!T.GLTFLoader)return;
  const root=stoneRoots[key]=new T.Group();root.name='BedStones-'+key;scene.add(root);
  loadRocks(T,sea?'reef':'lake',s=>{
    const own={stones:s.stones,material:rockSkin(s.material.clone(),s.kind)};own.material.envMapIntensity=.55;   // 主場景那份材質會把水下的部分交給水面繪製，這裡整個人在水裡，要用自己的一份
    const list=[];for(const [x,z,w] of [[1.9,-2.2,1.5],[-3.2,1.5,1.8],[-1.4,-5,2.5]])for(const [dx,dz,k] of [[0,0,1],[.72,.30,.52],[-.55,.52,.40],[.18,-.70,.33],[.95,-.42,.22]])list.push([x+dx*w,z+dz*w,w*k]);
    for(let i=0;i<20;i++){const a=i*2.4+rand(-.4,.4),r=2.2+Math.sqrt(i/20)*8.6;list.push([Math.cos(a)*r,Math.sin(a)*r,.18+Math.pow(Math.random(),2)*1.0]);}
    list.forEach(([x,z,w],i)=>{const m=placeRock(T,own,i,[x,bottomY(x,z)+(sea?-.02:.10)*w,z],w,i*2.17,rand(-.12,.12),rand(-.12,.12));m.castShadow=m.receiveShadow=false;root.add(m);habitatPhysics.addObject(m,()=>root.visible,'水下岩石');});
  },()=>{scene.remove(root);stoneRoots[key]=null;});
}
const barkTex=dataTex(64,128,(u,v,o)=>{ const n=fbm(u*14,v*3,3), k=.55+.6*n; o[0]=58*k; o[1]=46*k; o[2]=34*k; });
// Scanned branches above replace the straight cylinder placeholder.

// 懸浮微粒
const NP=700, pp=new Float32Array(NP*3);
for(let i=0;i<NP;i++){ pp[i*3]=rand(-8,8); pp[i*3+1]=rand(-3.4,-.1); pp[i*3+2]=rand(-8,8); }
const pgeo=new T.BufferGeometry(); pgeo.setAttribute('position',new T.BufferAttribute(pp,3));
const soft=dataTex(32,32,(u,v,o)=>{ const d=Math.max(0,1-Math.hypot(u-.5,v-.5)*2); o[0]=o[1]=o[2]=255; o[3]=255*d*d; },false);
const pm=new T.PointsMaterial({size:.022,map:soft,transparent:true,depthWrite:false,opacity:.3});
const parts=new T.Points(pgeo,pm); parts.frustumCulled=false; scene.add(parts);

// 光束
const rayTex=dataTex(32,128,(u,v,o)=>{ o[0]=o[1]=o[2]=255; o[3]=255*Math.pow(Math.sin(u*Math.PI),2)*Math.pow(v,1.6); },false);
const rays=[];
for(let i=0;i<8;i++){ const m=new T.Mesh(new T.PlaneGeometry(.8+Math.random()*1.4,18),new T.MeshBasicMaterial({map:rayTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide,opacity:.1}));
  m.position.set(rand(-7,7),-9,rand(-7,7)); m.rotation.order='YXZ'; m.userData.ph=Math.random()*6; scene.add(m); rays.push(m); }

// 釣組：浮標底部、子線、咬鉛、魚鉤、蚯蚓
const rig=new T.Group(); scene.add(rig);
{ const l=new T.Mesh(new T.CylinderGeometry(.0014,.0014,1.3,4),new T.MeshBasicMaterial({color:0xcfd8d8,transparent:true,opacity:.55})); l.position.y=-.65; rig.add(l);
  const b=new T.Mesh(new T.SphereGeometry(.063,16,8,0,Math.PI*2,Math.PI/2,Math.PI/2),new T.MeshStandardMaterial({color:0xe8e4da,roughness:.4})); b.scale.y=1.3; b.position.y=-.005; rig.add(b);
  const s=new T.Mesh(new T.SphereGeometry(.013,10,8),new T.MeshStandardMaterial({color:0x6a6e72,metalness:.8,roughness:.4})); s.position.y=-.95; rig.add(s);
  const h=new T.Mesh(new T.TorusGeometry(.014,.0018,6,14,Math.PI*1.3),new T.MeshStandardMaterial({color:0xb8bcc0,metalness:1,roughness:.2})); h.position.y=-1.3; h.rotation.z=Math.PI*.6; rig.add(h); }
const V3=(x,y,z)=>new T.Vector3(x,y,z);
const worm=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V3(0,-1.27,0),V3(.02,-1.3,.01),V3(0,-1.33,-.01),V3(-.025,-1.35,0),V3(-.01,-1.39,.02),V3(.02,-1.41,0)]),24,.0065,6),
  new T.MeshStandardMaterial({color:0xa8574d,roughness:.35}));
rig.add(worm);
const BAIT=new T.Vector3(0,-1.32,0);
// 美人魚：用角色設定圖的正面／背面去背圖，在水中永遠面向鏡頭，尾巴與頭髮有擺動
const merTL=new T.TextureLoader(), merUni={uSwim:{value:0},uAmp:{value:0}}; let merG=null;
function merSprite(){ if(merG) return merG; const g=new T.Group();
  const mk=(file,ry)=>{ const t=merTL.load(file); t.encoding=T.sRGBEncoding; t.anisotropy=4;
    const m=new T.MeshStandardMaterial({map:t,alphaTest:.4,roughness:.55,metalness:.1,emissive:new T.Color(0x0a2a3a),emissiveIntensity:.35});
    m.onBeforeCompile=s=>{ s.uniforms.uSwim=merUni.uSwim; s.vertexShader='uniform float uSwim;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ty_ = clamp(0.48 - uv.y, 0.0, 1.0);\ntransformed.x += sin(uSwim*2.2 - uv.y*7.0)*ty_*ty_*0.16;\nfloat hy_ = smoothstep(0.55, 0.95, uv.y)*abs(position.x)*4.0;\ntransformed.x += sin(uSwim*1.3 + uv.y*5.0)*hy_*0.012;'); };
    const me=new T.Mesh(new T.PlaneGeometry(.497,1,10,48),m);   /* 新設定圖的寬高比（張開雙手） */ me.rotation.y=ry; me.frustumCulled=false; g.add(me); };
  mk('mer_front2.png',0); mk('mer_back2.png',Math.PI); g.userData.mer=true; merG=g; return g; }

// 魚
let on=false, fish=null, uni=null, fd=null, prog=0, biteT=-1, camA=0, yaw=0, tt=0, cameraReady=false;
const S=new T.Vector3(), C=new T.Vector3(), dirv=new T.Vector3(), perp=new T.Vector3(), pos=new T.Vector3(), prev=new T.Vector3(), focus=new T.Vector3();
const cDark=lin('#09140f'), cMid=lin('#385849'), cSea=lin('#225a70'), cTint=lin('#3c4a1c'), tmpC=new T.Color();
// Independent background fish keep their own animation uniforms and never replace the hooked fish.
const shoal=[]; let shoalRetry=0;
function clearShoal(){ for(const a of shoal){scene.remove(a.group);a.group.traverse(m=>{if(m.isMesh){m.geometry.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(mt=>mt.dispose());}});}shoal.length=0;shoalRetry=0; }
function populateShoal(){
  if(!fd||!window.__MDL) return;
  const sea=W.isSea&&W.isSea(),ids=sea?['amber','grouper2','mahi','sail']:['bluegill','crappie','reba','perch'];
  const count=window.__GFX==='low'?3:window.__GFX==='mid'?5:8;
  for(let i=shoal.length;i<count;i++){
    const id=ids[i%ids.length],sp=P.SPECIES.find(s=>s.id===id);if(!sp||!window.__MDL.fishReady(id))continue;
    const f=window.__MDL.fish(sp);if(!f)continue;
    f.group.scale.setScalar(.16+(i%4)*.075);scene.add(f.group);
    shoal.push({...f,angle:i*2.399,radius:2.4+(i%3)*.85,phase:i*1.71,speed:.065+(i%4)*.013});
  }
}
function shoalTick(dt){
  shoalRetry-=dt;if(shoalRetry<=0&&shoal.length<8){shoalRetry=1.2;populateShoal();}
  for(const a of shoal){a.angle+=dt*a.speed;const x=Math.cos(a.angle)*a.radius,z=Math.sin(a.angle)*a.radius;
    const target=new T.Vector3(x,bottomY(x,z)+.65+.25*Math.sin(tt*.45+a.phase),z);
    const safe=a.last?habitatPhysics.move(a.last,target,.08).pos:habitatPhysics.resolve(target,.08);a.group.position.set(safe.x,safe.y,safe.z);a.last=a.group.position.clone();
    a.group.rotation.set(0,-a.angle-Math.PI/2,Math.sin(tt*.6+a.phase)*.035);
    a.uni.uSwim.value+=dt*(4+a.speed*15);a.uni.uAmp.value=.035;
  }
}
function start(fdIn){
  end(); fd=fdIn; const merReal=fd.sp.special==='mermaid'&&window.__MDL&&window.__MDL.fishReady(fd.sp.id); if(fd.sp.special==='mermaid'&&!merReal){ fish=merSprite(); uni=merUni; } else {   /* 美人魚：有 3D 模型就用有骨架的真模型（水下趴平游泳），沒有才用平面圖 */ let src=null; try{ if(window.__MDL&&window.__MDL.fishReady(fd.sp.id)) src=window.__MDL.fish(fd.sp); }catch(e){}   // 用真實的 3D 魚模型（有骨架），不是簡化的魚
    if(src){ uni=src.uni; fish=src.group; } else { src=P.getFish(fd.sp); uni=src.uni; fish=src.group.clone(); } fish.traverse(o=>{ o.frustumCulled=false; if(o.isMesh&&o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ m.fog=true; }); } }); }
  fish.visible=true; fish.scale.setScalar(fd.L); scene.add(fish);
  const a0=Math.random()*Math.PI*2, R0=3.2+fd.L*2;
  S.set(Math.cos(a0)*R0,BAIT.y+rand(-.5,.3),Math.sin(a0)*R0);
  dirv.subVectors(BAIT,S); dirv.y=0; dirv.normalize(); perp.set(-dirv.z,0,dirv.x);
  C.copy(BAIT).addScaledVector(dirv,-(fd.L*(fd.sp.sh.snout?.72:.5)+.02)); C.y=BAIT.y-.02;
  camA=Math.atan2(perp.z,perp.x)+rand(-.35,.35); prog=0; biteT=-1; worm.visible=true;
  pos.copy(S); prev.copy(S); yaw=Math.atan2(-dirv.z,dirv.x); tt=0; cameraReady=false; on=true; populateShoal(); scene.environment=W.scene.environment;
}
function end(){ on=false; clearShoal(); if(fish){ scene.remove(fish); fish=null; } }
function update(dt){
  if(!on) return; tt+=dt; habitatPhysics.refresh();
  const L=Math.max(clamp(W.info.light,0,1.2),.62), day=W.info.day;   // 夜裡水下鏡頭保留月光亮度，才看得清楚魚
  const sea=W.isSea&&W.isSea(); weeds.visible=!sea; plants.visible=!sea; bedStones(sea); { const bd=sea?BED.sea:BED.lake; if(botMat.map!==bd.map){ Object.assign(botMat,bd); botMat.needsUpdate=true; } } const mid=tmpC.copy(cDark).lerp(sea?cSea:cMid,clamp(L,0,1));
  fog.density+=((sea?.065:.115)-fog.density)*Math.min(1,dt*3); shoalTick(dt); surfU.uDen.value=fog.density; { const tt=performance.now()/1000; plantList.forEach(p=>{ p.w.rotation.z=Math.sin(tt*.7+p.ph)*.08; p.w.rotation.x=Math.cos(tt*.55+p.ph)*.06; }); }   // 能見度約 10 公尺，看得到魚從遠處游過來
  fog.color.copy(mid); bgU.uMid.value.copy(mid); bgU.uTop.value.copy(mid).multiplyScalar(2.4).add(cTint.clone().multiplyScalar(L*.6)); bgU.uBot.value.copy(mid).multiplyScalar(.35);
  surfU.uCol.value.copy(mid).multiplyScalar(5); surfU.uFog.value.copy(mid);
  hemi.color.setRGB(.36,.44,.37); hemi.intensity=.7+L*.35; hemi.groundColor.setRGB(.12,.105,.075);
  const lc=W.U.uLightCol.value; sunL.color.setRGB(lc.x*.65,lc.y*.65,lc.z*.65); sunL.intensity=.3+L*.6;
  cau.value.setRGB(.58,.68,.48).multiplyScalar(L*.65*clamp(day,0,1));
  pm.color.copy(mid).multiplyScalar(4); camLight.intensity=(1-day)*.9;
  parts.position.y=Math.sin(tt*.1)*.1; parts.rotation.y=tt*.01;
  // 魚的動作
  if(biteT<0){
    if(prog<1){ const e=sstep(0,1,prog); pos.copy(S).lerp(C,e).addScaledVector(perp,Math.sin(e*Math.PI*1.6)*.35*(1-e)); pos.y+=Math.sin(e*5)*.05; }
    else { pos.copy(C).addScaledVector(dirv,Math.sin(tt*3)*.03-.05); }
  } else {
    biteT+=dt; const k=Math.min(1,biteT/.15); pos.copy(C).addScaledVector(dirv,.05*k);
    if(biteT>.15) worm.visible=false;
    if(biteT>.3){ const s=biteT-.3; pos.addScaledVector(perp,s*.7).addScaledVector(dirv,-s*.2); pos.y-=s*.15; }
  }
  const safe=habitatPhysics.move(prev,pos,Math.max(.04,Math.min(.4,fd.L*.16))).pos;pos.set(safe.x,safe.y,safe.z);
  const vx=pos.x-prev.x, vz=pos.z-prev.z, sp=Math.hypot(vx,vz)/Math.max(dt,1e-4);
  if(sp>.02){ let ty=Math.atan2(-vz,vx), d=ty-yaw; while(d>Math.PI) d-=6.283; while(d<-Math.PI) d+=6.283; yaw+=d*Math.min(1,dt*4); }
  fish.position.copy(pos); fish.rotation.set(0,yaw,clamp((pos.y-prev.y)/Math.max(dt,1e-4)*.4,-.3,.3)); prev.copy(pos);
  if(fish.userData.mer){ const cx=cam.position.x-pos.x, cz=cam.position.z-pos.z, cl=Math.hypot(cx,cz)||1, vl=Math.hypot(vx,vz)||1e-5;
    const away=sp>.05&&(vx*cx+vz*cz)/(cl*vl)<-.4;
    fish.rotation.set(0,Math.atan2(cx,cz)+(away?Math.PI:0),clamp(-(vx*cz-vz*cx)/cl*8,-.25,.25)); fish.position.y+=Math.sin(tt*1.4)*.04; }
  uni.uSwim.value+=dt*(5+sp*14); uni.uAmp.value=.035+clamp(sp*.05,0,.08)+(biteT>=0&&biteT<.6?.06:0);
  worm.rotation.y=Math.sin(tt*3)*.25; rig.rotation.z=Math.sin(tt*.8)*.02;
  // 鏡頭
  camA+=dt*.035; focus.copy(BAIT).lerp(pos,.94); const cd=underwaterViewDistance(fd.L,cam.aspect,cam.fov,pos.distanceTo(BAIT));
  const aim=new T.Vector3(focus.x+Math.cos(camA)*cd,focus.y+.24+Math.sin(tt*.7)*.018,focus.z+Math.sin(camA)*cd);
  if(!cameraReady){cam.position.copy(aim);cameraReady=true;}else cam.position.lerp(aim,1-Math.exp(-dt*3.2)); cam.lookAt(focus);
  bg.position.copy(cam.position);
  for(const r of rays){ r.rotation.set(0,Math.atan2(cam.position.x-r.position.x,cam.position.z-r.position.z),.18); r.material.opacity=.09*L*(.6+.4*Math.sin(tt*.5+r.userData.ph)); r.material.color.setRGB(.8,1,.75); }
}
function resize(w,h){ cam.aspect=w/h; cam.fov=w<h?54:46; cam.updateProjectionMatrix(); }
return { scene,cam,start, end, update, resize, active:()=>on, setProgress:a=>{ prog=clamp(a,0,1); }, bite:()=>{ if(on&&biteT<0) biteT=0; }, render:()=>{scene.environment=W.scene.environment;W.radiance.render(scene,cam);} };
}

/* ---------- 釣具與魚餌資料 ---------- */
const GEAR={
 rod:[{name:'入門碳竿',price:0,lv:1,cast:30,tens:1,col:'#1d4fb8'},{name:'中調碳竿',price:1500,lv:3,cast:36,tens:.92,col:'#1f6e48'},
      {name:'高模數競技竿',price:6000,lv:6,cast:42,tens:.85,col:'#141418',gold:true},{name:'傳奇手工竿',price:20000,lv:10,cast:50,tens:.78,col:'#8e1a20',gold:true},{name:'人魚之竿',price:0,lv:1,cast:54,tens:.72,col:'#dfeef4',gold:true,req:'mer3'},{name:'月神之竿',price:0,lv:1,cast:60,tens:.64,col:'#bcd8ff',gold:true,req:'moon'},
      {name:'碳纖船釣重竿',price:90000,lv:34,cast:56,tens:.68,col:'#23262b'},{name:'深海重型竿',price:220000,lv:44,cast:58,tens:.6,col:'#0f2d4a',gold:true},{name:'老漁人的竹節竿',price:0,lv:1,cast:62,tens:.55,col:'#b8945c',gold:true,req:'oldrod'}],
 line:[{name:'尼龍線 6 lb',price:0,lv:1,s:4.2},{name:'尼龍線 10 lb',price:800,lv:2,s:5.0},{name:'碳纖線 14 lb',price:3000,lv:4,s:6.0},
       {name:'PE 編織線 20 lb',price:9000,lv:7,s:7.2},{name:'PE 編織線 30 lb',price:25000,lv:11,s:8.6},
       {name:'PE 編織線 50 lb',price:60000,lv:30,s:10.0},{name:'PE 編織線 80 lb',price:150000,lv:42,s:11.6}],
 reel:[{name:'2000 型紡車輪',price:0,lv:1,spd:1.9,drag:1},{name:'3000 型紡車輪',price:1200,lv:3,spd:2.2,drag:.85},
       {name:'4000 型高速輪',price:5000,lv:5,spd:2.6,drag:.7},{name:'碳纖旗艦輪',price:16000,lv:9,spd:3.0,drag:.55},
       {name:'重型鼓式捲線器',price:80000,lv:30,spd:3.3,drag:.48},{name:'頂級鼓式捲線器',price:200000,lv:44,spd:3.6,drag:.42}]};
/* 畫面方向：自動（跟著手機）／直向／橫向。鎖定方向要在全螢幕（或安裝到主畫面）下才有效，所以切換時順便開全螢幕 */
const oToast=(m,k,ms)=>{ if(window.__orientToast) window.__orientToast(m,k,ms); };   /* 這段在全域執行，存檔與提示要從全域取（直接用 save 會出現 save is not defined） */
window.__applyOrient=(mode,gesture)=>{ const so=screen.orientation; if(!so||!so.lock){ if(mode!=='auto') oToast('這個瀏覽器不能鎖定方向，請用手機的「自動旋轉」切換','warn',3200); return; }
  if(mode==='auto'){ try{ so.unlock(); }catch(_){} oToast('畫面方向：跟著手機轉','good',1400); return; }
  const go=()=>so.lock(mode==='land'?'landscape':'portrait').then(()=>oToast('畫面方向：'+(mode==='land'?'橫向':'直向'),'good',1400)).catch(()=>oToast('要先開全螢幕或把遊戲加到主畫面，才能鎖定方向','warn',3200));
  if(!document.fullscreenElement&&gesture&&document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(go,go); else go(); };
document.addEventListener('fullscreenchange',()=>{ const m=(window.__SAVE||{}).orient||'auto'; if(m!=='auto'&&document.fullscreenElement&&screen.orientation&&screen.orientation.lock) screen.orientation.lock(m==='land'?'landscape':'portrait').catch(()=>{}); });
{ const sb=document.getElementById('startBtn'); if(sb) sb.addEventListener('click',()=>{ const m=(window.__SAVE||{}).orient||'auto'; if(m!=='auto') window.__applyOrient(m,true); }); }   /* 開始遊戲時套用上次選的方向（需要手勢） */
// 依取得條件找裝備編號（Boss 獎勵發竿用）
window.__GEARIDX=(k,req)=>GEAR[k].findIndex(x=>x.req===req);
window.__GEARDEF=GEAR;   /* 擁有者補償用：依等級發裝備 */
const BAITS=[
 {id:'worm',name:'蚯蚓',icon:'🪱',price:0,pack:0,lv:1,desc:'什麼魚都吃一點，用不完',aff:{prawn:1.5},rare:0,wait:1},
 {id:'corn',name:'甜玉米',icon:'🌽',price:60,pack:10,lv:1,desc:'鯉魚、草魚、鯽魚、印度鯪愛吃，咬口快',aff:{reba:2.2,bluegill:1.6,crappie:1.3,crucian:2.2,tilapia:1.8,carp:2.5,grasscarp:2.2,silvercarp:1.2,clarias:.5,mekong:1.5,yperch:.8,whitefish:.8,rabbit:1.8,scat:1.4},rare:-.2,wait:.75},
 {id:'ragworm',name:'沙蠶',icon:'🪱',price:0,pack:0,lv:1,shop:false,desc:'潮間帶挖來的沙蠶，海釣的萬用餌：黑鯛、真鯛、石斑、沙梭都愛',aff:{porgy:2.2,redbream:2,grouper:1.6,grouper2:1.4,knifejaw:1.8,emperor:1.6,wrasse:2,flathead:1.3,cobia:1.2,amber:1.2,maori:1.5,puffer:2.2,scat:1.6,rabbit:.8,lobster:1.6}},
 {id:'shrimp',name:'活蝦',icon:'🦐',price:180,pack:10,lv:2,desc:'鱖魚、鯰魚、黑鯛、真鯛、江鱈的最愛',aff:{perch:2.2,channel:2,flathead:1.4,clarias:1.8,blackcarp:2,carp:1.2,porgy:2.2,redbream:2,emperor:1.8,burbot:1.8,wrasse:1.2,yperch:1.8,whitefish:1.6,eel:1.6,laketrout:1.2,clownfish:1.6,copperband:1.6,bluetang:1.2,seahorse:1.8,blenny:1.4,angelfish:1.2,maori:2.2,puffer:1.6,scat:1.3,tarpon:1.4,lobster:1.8,prawn:1.4},rare:.35,wait:1},
 {id:'soft',name:'軟蟲路亞',icon:'🐛',price:240,pack:10,lv:3,desc:'專攻黑鱸和弓鰭魚',aff:{lmbass:2.6,smbass:2.6,bowfin:1.5,snakehead:1.8,peacock:1.5,tarpon:2.2},rare:.4,wait:1.05},
 {id:'live',name:'活魚餌',icon:'🐟',price:600,pack:5,lv:5,desc:'小魚幾乎不碰，大型掠食魚才會咬',aff:{wahoo:2.4,flathead:3,gar:3,bowfin:2,channel:1.6,snakehead:2.2,peacock:2.4,arapaima:3,spgar:2,clarias:.6,cobia:2,yellowfin:1.5,sawara:1.5,emperor:1.2,char:1.6,burbot:1.5,bluegill:.2,crappie:.2,reba:.2,crucian:.2,tilapia:.3,eel:2.5,taimen:2.5,laketrout:2,gt:2.2,swordfish:1.8,mekong:.3,yperch:.3,whitefish:.3,threadfin:2},rare:1.0,wait:1.4},
 {id:'spoon',lure:'spoon',name:'金屬亮片',icon:'🥄',price:900,pack:15,lv:4,desc:'中速穩定收線，閃光吸引掠食魚（路亞：自己收線操作）',aff:{perch:2,lmbass:1.8,smbass:1.8,amber:1.6,ribbon:2,peacock:1.8,snakehead:1.2,spgar:1.2,sawara:2.2,skipjack:2,yellowfin:1.2,char:1.4,laketrout:1.8,taimen:1.6,yperch:1.2,gt:1.2,threadfin:1.4},rare:.4,wait:1},
 {id:'crank',lure:'crank',name:'曲柄硬餌',icon:'🐠',price:1400,pack:15,lv:6,desc:'快速收線會下潛，黑鱸、金目鱸最愛（需要好捲線器）',aff:{lmbass:2.5,smbass:2.2,barra:2,gar:1.5,grouper:1.5,mahi:1.4,peacock:2.2,spgar:1.2,arapaima:1.2,emperor:1.2,cobia:1.4,gt:1.6,taimen:1.4},rare:.5,wait:1},
 {id:'minnow',lure:'minnow',name:'米諾',icon:'🐟',price:1800,pack:15,lv:8,desc:'抽一下、停一下，模仿受傷小魚，大型掠食魚無法抗拒',aff:{smbass:2.2,barra:2.2,lmbass:1.6,tuna:1.6,mahi:1.8,marlin:1.4,peacock:2.6,snakehead:1.6,spgar:1.6,arapaima:1.5,yellowfin:1.8,sawara:1.6,skipjack:1.4,cobia:1.5,gt:2.4,taimen:2,laketrout:1.6,swordfish:1.2,threadfin:1.6},rare:.6,wait:1},
 {id:'moon',name:'月光餌',icon:'🌙',price:1500,pack:3,lv:3,desc:'散發微光的神秘餌，傳說中的生物會被吸引',aff:{mermaid:7,ghost:12,golden:12,seabeast:10},rare:.6,wait:1.3}];
const BOAT_COST={coins:25000,scale:30,bone:10,pearl:2};   // 修復老漁人的漁船
const xpNext=lv=>Math.round(120*Math.pow(lv,1.75));   // 升級曲線：Lv 10 約 6,700、Lv 20 約 22,600
/* 等級里程碑：每級解鎖什麼（升級提示與 ⭐ 面板共用） */
const LV_TITLES={10:'見習漁人',20:'湖畔好手',30:'老練漁夫',40:'傳說釣手',50:'守湖宗師'};
const LV_EVENTS={5:'主線第三章「暴風雨之後」',8:'主線第四章「湖心的秘密」',10:'主線第五章「冰下的歌聲」',15:'大師挑戰：巨型鱷雀鱔',18:'主線終章「深淵之王」、大師挑戰：鯰魚之王',20:'大師挑戰：旗魚王',24:'大師挑戰：滄淵',25:'大師挑戰：大白鯊女王',
  28:'大師挑戰：沉鐘（巨骨舌魚）',30:'新裝備：PE 50 lb、重型鼓式捲線器',32:'大師挑戰：石佛（湄公河巨鯰）',34:'新裝備：碳纖船釣重竿',35:'大師挑戰：冰湖之狼',38:'大師挑戰：礁洞之主',42:'大師挑戰：斷線者、新裝備：PE 80 lb',44:'新裝備：頂級鼓式捲線器、深海重型竿',46:'大師挑戰：黑潮之王',50:'大師挑戰：夜行劍客',53:'大師挑戰：月下銀王',60:'大師挑戰：老青'};
function lvGains(lv){ const g=[]; if(lv>=5) g.push('天賦點 +1'); { const n=ENH_LV.indexOf(lv); if(n>0) g.push('強化上限提高到 +'+n+(n>10?'（需要潮心石）':'')); } if(LV_TITLES[lv]) g.push('稱號「'+LV_TITLES[lv]+'」'); if(LV_EVENTS[lv]) g.push(LV_EVENTS[lv]); return g; }
window.__LVINFO={gains:lvGains,titles:LV_TITLES,xpNext:lv=>xpNext(lv)};

function createMeta(c){
'use strict';
const {save,persist,toast,Snd,SPECIES,RAR,P,setCoins,vib,PRESETS,setHour}=c;
const $=id=>document.getElementById(id);
save.gear=save.gear||{rod:[0],line:[0],reel:[0]}; save.eq=save.eq||{rod:0,line:0,reel:0}; save.baits=save.baits||{};
save.bait=save.bait||'worm'; save.xp=save.xp||0; save.lv=save.lv||1; save.quests=save.quests||[];
if(save.uw===undefined) save.uw=true; if(save.vibe===undefined) save.vibe=true;
const sheet=$('sheet'), shT=$('shT'), shB=$('shB');
const ECO=createEco({save,persist,toast,Snd,P,SPECIES,RAR,setCoins:()=>setCoins(),applyRod:()=>applyRod()}); window.__ECO=ECO;
let cur=null, shopTab='rod', resetArm=false, dexSel=null;
const fmtW=CatchRecords.weight;
const dexCount=(sp,d)=>CatchRecords.count(d,sp.loc==='tide'?'隻':'尾');
const dexStyle=sp=>sp.loc==='tide'?(TIDE_SURFACE[sp.id]?'泥面捕捉':'挖掘採集'):styOf(sp.id).n;
const dexBest=(sp,d)=>sp.loc==='tide'?'最長 '+CatchRecords.length(d.bl):'最重 '+fmtW(d.bw);
const PERN={dawn:'清晨',dusk:'黃昏',night:'夜晚'};

// 這個釣點現在去得了嗎（跟釣點地圖用同一套判斷：主線開放＋有需要的船）
function spotOK(i){ const s=SPOTS[i], why=window.__STORY?window.__STORY.lock(i):(save.lv<s.lv||(s.req==='mer1'&&!(save.mer&&save.mer.n>=1)));
  return !why&&!((s.kayak&&!save.kayak)||(s.yacht&&!save.yacht)); }
// 這種魚可以去哪裡釣：回傳地點文字；目前去不了任何一個出沒釣點就回傳 null
function whereOf(sp){ const L=sp.loc||'lake';
  const ok=SPOTS.map((s,i)=>i).filter(i=>!SPOTS[i].wonder&&spotOK(i)&&((SPOTS[i].loc||'lake')===L||(L==='both'&&SPOTS[i].loc!=='ice')||(SPOTS[i].loc==='ice'&&sp.ice))&&(!sp.spots||sp.spots.includes(SPOTS[i].id)));
  if(!ok.length) return null; if(sp.spots) return ok.map(i=>SPOTS[i].name).join('、');
  return L==='sea'?'海上':L==='ice'?'冰湖':'濕地任一處'; }
function newQuest(ex){
  const lv=save.lv, per=['dawn','dusk','night'][Math.floor(Math.random()*3)];
  const pool={
    count:()=>{ const n=3+Math.floor(lv*.6); return {n,txt:`釣到任意魚 ${n} 尾`}; },
    rare:()=>{ const n=lv<4?1:2; return {n,min:1,txt:`釣到稀有以上的魚 ${n} 尾`}; },
    weight:()=>{ const n=Math.round(3+lv*2.5); return {n,txt:`累計漁獲重量 ${n} kg`}; },
    sp:()=>{ const cs=SPECIES.map(s=>[s,whereOf(s)]).filter(([s,w])=>w&&!s.special&&!s.noSell&&s.rar<=Math.min(4,Math.floor(lv/3)+1)&&s.lvl[0]<=lv*1.5+10);   // 魚的等級太高（太難釣）就先不出成任務
      const [s,w]=cs[Math.floor(Math.random()*cs.length)]||[SPECIES.find(x=>x.id==='bluegill'),'木碼頭'], n=s.rar>=2?1:2; return {n,id:s.id,txt:`釣到${s.name} ${n} 尾（${w}）`}; },
    per:()=>{ const n=2+Math.floor(lv/4); return {n,per,txt:`在${PERN[per]}釣到魚 ${n} 尾`}; },
    perfect:()=>{ const n=2+Math.floor(lv/5); return {n,txt:`完美揚竿 ${n} 次`}; },
    release:()=>({n:2,txt:'放生 2 尾魚'}),
    ice:()=>{ const n=2+Math.floor(lv/8); return {n,txt:`在冰湖釣到魚 ${n} 尾`}; }};
  const keys=Object.keys(pool).filter(k=>!ex.includes(k)&&(k!=='ice'||lv>=10)), k=keys[Math.floor(Math.random()*keys.length)];
  const q=Object.assign({k,prog:0},pool[k]()); const diff={count:1,rare:1.6,weight:1.2,sp:1.5,per:1.2,perfect:1.3,release:.8,ice:1.4}[k];
  q.reward=Math.round((60+lv*45)*diff/10)*10; q.xp=Math.round(xpNext(lv)*.06*diff); return q;   // 任務經驗依這一級所需經驗按比例給
}
const QDIFF={count:1,rare:1.6,weight:1.2,sp:1.5,per:1.2,perfect:1.3,release:.8,ice:1.4};
(save.quests||[]).forEach(q=>{ const want=Math.round(xpNext(save.lv)*.06*(QDIFF[q.k]||1)); if(!q.xp||q.xp<want*.5) q.xp=want; });   // 舊任務的經驗用新公式重算
function fillQuests(){ while(save.quests.length<3) save.quests.push(newQuest(save.quests.map(q=>q.k))); persist(); }
function addXP(x){ x=Math.round(x*(1+(window.__TAL&&window.__TAL.titleFx?window.__TAL.titleFx('xp'):0))); save.xp+=x; while(save.xp>=xpNext(save.lv)){ save.xp-=xpNext(save.lv); save.lv++; const lv=save.lv;
  if(LV_TITLES[lv]){ save.titles=save.titles||[]; if(save.titles.indexOf(LV_TITLES[lv])<0) save.titles.push(LV_TITLES[lv]); }
  const gs=lvGains(lv); setTimeout(()=>{ toast('升級！Lv '+lv+(gs.length?'<br><small>'+gs.join('、')+'</small>':''),'good',3600); Snd.fanfare(2); vib([40,40,80]); },1600); } }
{ save.titles=save.titles||[]; Object.keys(LV_TITLES).forEach(k=>{ if(save.lv>=+k&&save.titles.indexOf(LV_TITLES[k])<0) save.titles.push(LV_TITLES[k]); }); }   // 舊存檔補發等級稱號
function gear(){ const g0=ECO.enhance({rod:GEAR.rod[save.eq.rod]||GEAR.rod[0], line:GEAR.line[save.eq.line]||GEAR.line[0], reel:GEAR.reel[save.eq.reel]||GEAR.reel[0]}); return window.__TAL?window.__TAL.apply(g0):g0; }
function applyRod(){ const r=GEAR.rod[save.eq.rod]||GEAR.rod[0]; P.setRodLook(r.col,!!r.gold); ECO.applySkins(); }
function curBait(){ return BAITS.find(b=>b.id===save.bait)||BAITS[0]; }
function useBait(){ const b=curBait(); if(b.id==='worm') return b; const n=save.baits[b.id]||0;
  if(n<=0){ save.bait='worm'; persist(); syncHUD(); toast(b.name+'用完了，改用蚯蚓','warn'); return BAITS[0]; }
  save.baits[b.id]=n-1; persist(); syncHUD(); return b; }
function syncHUD(){
  $('lvN').textContent=save.lv; $('xpF').style.width=Math.min(100,save.xp/xpNext(save.lv)*100).toFixed(1)+'%';
  const b=curBait(); $('baitI').textContent=b.icon; $('baitN').textContent=b.name; $('baitC').textContent=b.id==='worm'?'∞':(save.baits[b.id]||0);
  $('bQuest').classList.toggle('dotn',save.quests.some(q=>q.prog>=q.n));
}
function onCatch(fd,o){
  const xp=Math.round((fd.lvl+3)*RAR[fd.sp.rar].mult*(fd.xpMul||1)); addXP(xp);
  if(window.__G&&window.__G.loc==='ice') save.iceN=(save.iceN||0)+1;
  for(const q of save.quests){ if(q.prog>=q.n) continue; let d=0;
    if(q.k==='count') d=1; else if(q.k==='rare') d=fd.sp.rar>=q.min?1:0; else if(q.k==='weight') d=fd.w;
    else if(q.k==='sp') d=fd.sp.id===q.id?1:0; else if(q.k==='per') d=o.per===q.per?1:0; else if(q.k==='perfect') d=o.perfect?1:0; else if(q.k==='ice') d=(window.__G&&window.__G.loc==='ice')?1:0;
    if(d>0){ q.prog=Math.min(q.n,q.prog+d); if(q.prog>=q.n){ const t=q.txt; setTimeout(()=>toast('任務完成：'+t,'good',2200),2600); } } }
  ECO.drop(fd); persist(); syncHUD(); return xp;
}
function onRelease(){ for(const q of save.quests) if(q.k==='release'&&q.prog<q.n){ q.prog++; if(q.prog>=q.n) toast('任務完成：'+q.txt,'good',2200); } persist(); syncHUD(); }
function claim(i){ const q=save.quests[i]; if(!q||q.prog<q.n) return; save.coins+=q.reward; addXP(q.xp); save.quests.splice(i,1); fillQuests(); setCoins(); Snd.coin(); toast(`領取 🪙 ${q.reward} 與 ${q.xp} 經驗`,'good'); }

const row=(name,sub,right,col)=>`<div class="row"${col?` style="--rc:${col}"`:''}>${col?'<span class="dot"></span>':''}<div class="nm"><b>${name}</b><small>${sub}</small></div><div class="rt">${right}</div></div>`;
const atHomeNow=()=>document.body.classList.contains('athome');   /* 人在老漁人的小屋裡（不是在任何釣點） */
function render(){
  let h='';
  if(cur==='shop'){
    shT.textContent='釣具店';
    h+='<div class="tabs">'+[['rod','釣竿'],['line','釣線'],['reel','捲線器'],['bait','魚餌'],['enh','🔨 強化'],['item','🧳 道具'],['skin','🎨 外觀'],['market','📈 魚市']].map(t=>`<button class="tab${shopTab===t[0]?' on':''}" data-a="tab" data-v="${t[0]}">${t[1]}</button>`).join('')+'</div>';
    h+=`<div class="note">🪙 ${save.coins.toLocaleString()}，Lv ${save.lv}</div>`+ECO.matLine();
    if(['enh','item','skin','market'].includes(shopTab)) h+=ECO.render(shopTab,GEAR);
    else if(shopTab!=='bait'){
      h+=GEAR[shopTab].map((it,i)=>{ const own=save.gear[shopTab].includes(i), eq=save.eq[shopTab]===i, lock=save.lv<it.lv||(it.req==='mer3'&&!(save.mer&&save.mer.n>=3))||(it.req==='moon'&&!(save.moon&&save.moon.done))||(it.req==='oldrod'&&!(save.boss&&save.boss.oldblue));
        const sub=shopTab==='rod'?`拋投 ${it.cast} m，拉扯張力 −${Math.round((1-it.tens)*100)}%`:shopTab==='line'?`強度 ${it.s.toFixed(1)}，越高越不容易斷`:`收線 ${it.spd} m/s，爆線累積 −${Math.round((1-it.drag)*100)}%`;
        const btn=eq?'<span class="eqd">使用中</span>':own?`<button class="sbtn" data-a="eq" data-v="${i}">裝備</button>`:lock?`<span class="lk">${it.req==='moon'?'完成月光灣的故事':it.req==='oldrod'?'釣起「老青」':it.req?'美人魚第 3 次相遇':'Lv '+it.lv+' 解鎖'}</span>`:`<button class="sbtn pri" data-a="buy" data-v="${i}">🪙 ${it.price.toLocaleString()}</button>`;
        return row(it.name,sub,btn); }).join('');
    } else {
      h+=BAITS.map((b,i)=>{ const n=b.id==='worm'?'∞':(save.baits[b.id]||0), lock=save.lv<b.lv, using=save.bait===b.id;
        let btn=''; if(b.shop===false){ if(!n) return ''; } else if(b.id!=='worm') btn+=lock?`<span class="lk">Lv ${b.lv} 解鎖</span>`:`<button class="sbtn" data-a="bb" data-v="${i}">+${b.pack} 🪙${b.price}</button>`;
        btn+=using?'<span class="eqd">使用中</span>':(b.id==='worm'||n>0)?`<button class="sbtn pri" data-a="ub" data-v="${i}">使用</button>`:'';
        return row(`${b.icon} ${b.name} <small class="cnt">×${n}</small>`,b.desc,`<div class="bb">${btn}</div>`); }).join('');
    }
  } else if(cur==='quest'){
    shT.textContent='任務';
    h+='<div class="note">完成後點領取，會立刻補上新任務</div>';
    h+=save.quests.map((q,i)=>{ const done=q.prog>=q.n, pg=q.k==='weight'?`${q.prog.toFixed(1)}/${q.n}`:`${q.prog}/${q.n}`;
      return `<div class="row qrow"><div class="nm"><b>${q.txt}</b><small>${pg}，獎勵 🪙 ${q.reward} 與 ${q.xp} 經驗</small><span class="pbar"><i style="width:${Math.min(100,q.prog/q.n*100)}%"></i></span></div>`+
        `<div class="rt">${done?`<button class="sbtn pri" data-a="claim" data-v="${i}">領取</button>`:''}</div></div>`; }).join('');
  } else if(cur==='log'){
    shT.textContent='漁獲圖鑑';
    const found=SPECIES.filter(s=>save.dex[s.id]).length;
    h+=`<div class="tabs" style="margin-bottom:6px"><button class="tab${logMode!=='list'?' on':''}" data-a="logmode" data-v="dex">📖 圖鑑</button><button class="tab${logMode==='list'?' on':''}" data-a="logmode" data-v="list">🧾 魚獲紀錄</button></div>`;
    if(logMode==='list'){ h+=logList(); } else {
    h+=`<div class="note">已發現 ${found}/${SPECIES.length} 種，總漁獲 ${save.total} 尾${window.__VAR?'　｜　變異個體 '+window.__VAR.count()+' 格（🤍'+window.__VAR.countOf('albino')+' 🖤'+window.__VAR.countOf('melan')+' 💛'+window.__VAR.countOf('gold')+'）':''}</div>`;
    const dsp=dexSel&&SPECIES.find(s=>s.id===dexSel);
    if(dsp){ h=dexPage(dsp); }
    else { const RG=[['all','全部'],['lake','湖'],['ice','冰湖'],['sea','海'],['tide','潮間帶']], rg=window.__DEXRG||'all', inRg=sp=>rg==='all'||(sp.loc||'lake')===rg||(rg==='lake'&&sp.loc==='both')||(rg==='sea'&&sp.loc==='both');
    h+='<div class="tabs" style="flex-wrap:wrap;margin-bottom:6px">'+RG.map(([k,n])=>{ const L=SPECIES.filter(s=>k==='all'||(s.loc||'lake')===k||(s.loc==='both'&&(k==='lake'||k==='sea'))); return `<button class="tab${rg===k?' on':''}" data-a="dexrg" data-v="${k}">${n} ${L.filter(s=>save.dex[s.id]).length}/${L.length}</button>`; }).join('')+'</div>';
    h+='<div class="note" style="font-size:12px">點任一種查看詳細資料</div>';
    h+=SPECIES.filter(inRg).map(sp=>{ const d=save.dex[sp.id], r=RAR[sp.rar];
      return `<div class="dexrow" data-a="dex" data-v="${sp.id}"><img class="dexth" data-th="${sp.id}" alt="" src="${DEXV.cached(sp.id,!!d)||DEXV.BLANK}">`+row(d?sp.name+(window.__VAR?' '+window.__VAR.dots(sp.id):''):'？？？',`${r.name}，LVL ${sp.lvl[0]}–${sp.lvl[1]}，${dexStyle(sp)}`,d?`${dexCount(sp,d)}<br><small>${dexBest(sp,d)}</small>`:'<small>未釣獲</small>',r.col)+'</div>'; }).join(''); }
  }
  } else if(cur==='home'){
    const HM=window.__HOME, hd=HM.data(), t=HM.tank(), nm=id=>(SPECIES.find(s=>s.id===id)||{}).name||id, dt=d=>CatchRecords.date(d)?.toLocaleDateString('zh-TW')||'';
    shT.textContent='老漁人的小屋'; h+='<button class="sbtn" data-a="mapBack">← 返回釣點</button>';
    const fl=(arr,water)=>arr.length?arr.map((f,i)=>row(nm(f.id)+(f.g?' <small class="cnt">'+f.g+'</small>':''),`${CatchRecords.length(f.L)}・${fmtW(f.w)}・${f.at||''} ${dt(f.d)}`,`<button class="sbtn" data-a="hrel" data-v="${water}:${i}">放回湖裡</button>`)).join(''):'<div class="note" style="font-size:12px">還是空的。釣到魚時按「🏠 帶回家」就會放進來。</div>';
    h+=`<div class="note">${t.n}（淡水）${hd.fresh.length}/${t.cap}・最大可放 ${Math.round(t.maxL*100)} 公分${hd.chiller?'・已裝冷水機':''}</div>`+fl(hd.fresh,'fresh');
    if(hd.seaTank) h+=`<div class="note">海水缸 ${hd.sea.length}/${HM.seaT().cap}・最大可放 ${Math.round(HM.seaT().maxL*100)} 公分</div>`+fl(hd.sea,'sea');
    h+=`<div class="note">標本牆 ${hd.mounts.length}/${HM.MOUNT_MAX}</div>`+(hd.mounts.length?hd.mounts.map((f,i)=>row('🖼 '+nm(f.id),`${CatchRecords.length(f.L)}・${fmtW(f.w)}・${f.at||''} ${dt(f.d)}`,`<button class="sbtn" data-a="hrel" data-v="mounts:${i}">取下</button>`)).join(''):'<div class="note" style="font-size:12px">放不進水族箱的大魚，可以花錢做成標本掛在牆上。</div>');
    h+='<div class="note">小屋設備</div>'; const nx=HM.TANKS[hd.tier+1];
    if(nx) h+=row('換成'+nx.n,`容量 ${nx.cap} 條、最大可放 ${Math.round(nx.maxL*100)} 公分`,`<button class="sbtn pri" data-a="hbuy" data-v="tier">🪙 ${nx.price.toLocaleString()}</button>`);
    if(!hd.chiller) h+=row('冷水機','裝了才能養冰湖的魚',`<button class="sbtn pri" data-a="hbuy" data-v="chiller">🪙 ${HM.CHILLER.price.toLocaleString()}</button>`);
    if(hd.seaTank){ const sn=HM.SEA_TANKS[(hd.seaTier||0)+1]; if(sn) h+=row('海水缸換成'+sn.n,`容量 ${sn.cap} 條、最大可放 ${Math.round(sn.maxL*100)} 公分`,`<button class="sbtn pri" data-a="hbuy" data-v="seaTier">🪙 ${sn.price.toLocaleString()}</button>`); }
    if(!hd.seaTank) h+=row('海水缸','另一個水族箱，專門養海水魚',!save.yacht?'<span class="lk">需要漁船</span>':`<button class="sbtn pri" data-a="hbuy" data-v="sea">🪙 ${HM.SEA_TANK.price.toLocaleString()}</button>`);
    // 家具：每件顯示目前效果、能不能用、下一級；在小屋裡才能使用，升級哪裡都可以
    h+='<div class="note">家具（在小屋裡點家具也能使用與升級）</div>'; const home=document.body.classList.contains('athome');
    HM.FURN.forEach(d=>{ const F=HM.furnInfo(d.id), nx=F.next, st='★'.repeat(F.lv+1)+'☆'.repeat(d.lv.length-1-F.lv);
      const useB=d.id==='fire'?'':home?`<button class="sbtn${F.st.ok?' pri':''}" data-a="fuse" data-v="${d.id}">${d.act}</button>`:'';
      const upB=nx?`<button class="sbtn${(save.lv||1)>=nx.need&&save.coins>=nx.p?' pri':''}" data-a="fup" data-v="${d.id}">升級 🪙${nx.p.toLocaleString()}</button>`:'<span class="lk">最高級</span>';
      h+=row(`${d.i} ${d.n} <small style="color:#e8b84a">${st}</small>`,`${F.cur.d}${d.id!=='fire'&&d.id!=='rock'?'・'+F.st.txt:''}${nx?'<br>下一級「'+nx.n+'」：'+nx.d+'（Lv '+nx.need+'）':''}`,`<div class="bb">${useB}${upB}</div>`); });
  } else if(cur==='set'){
    shT.textContent='設定';
    const audioOn=Snd.isOn(),volume=Number.isFinite(save.voiceVol)?Math.min(100,Math.max(0,save.voiceVol)):88;
    h+=row('音效','音樂、環境聲、語音總開關',`<button class="sbtn${audioOn?' pri':''}" data-a="tg" data-v="sound">${audioOn?'開':'關'}</button>`);
    h+=row('環繞聲','聽得出瀑布、海鷗、浪在前後左右哪一邊。戴耳機選「耳機」；用手機喇叭外放選「喇叭」，左右會更清楚',`<button class="sbtn pri" data-a="tg" data-v="hrtf">${save.hrtf!==false?'耳機':'喇叭'}</button>`);
    h+=`<section id="voicePanel" aria-label="語音設定">
       <label class="vrow"><strong>劇情與角色語音</strong><input id="voiceOn" type="checkbox" role="switch" ${save.voice!==false?'checked':''}></label>
       <label class="vrow">收魚與放生短句<input id="voiceCatch" type="checkbox" role="switch" ${save.voiceCatch!==false?'checked':''}></label>
       <label class="vrow vlevel">音量<input type="range" id="voiceVol" min="0" max="100" value="${volume}"><output id="voiceLevel" for="voiceVol">${volume}%</output></label>
       <div class="vrow"><select id="voiceSample" aria-label="選擇試聽角色">
         <option value="mer-1">霜汐</option><option value="ending-36">滄淵</option>
         <option value="lantern-1">林秋月</option><option value="intro-4">老漁人</option>
         <option value="fish-record-1">釣客</option><option value="intro-0">旁白</option>
       </select><button type="button" class="sbtn pri" id="voiceTry">試聽</button></div>
       <small id="voiceHelp" aria-live="polite"></small>
    </section>`;
    h+='<div class="note">切換時段</div><div class="tabs">'+PRESETS.map((p,i)=>`<button class="tab" data-a="time" data-v="${i}">${p[1]}</button>`).join('')+'</div>';
    { const gq=save.gfx||'auto'; h+='<div class="note">畫質</div><div class="tabs">'+[['auto','自動'],['high','高'],['mid','中'],['low','低']].map(([k,n])=>`<button class="tab${gq===k?' on':''}" data-a="gfx" data-v="${k}">${n}</button>`).join('')+'</div><div class="note" style="font-size:12px">遊戲幀率上限 120 FPS，實際幀率取決於裝置與場景。所有畫質都保留全部特效（倒影、陰影、霧、光束、雨、水下光影）。高：特效全開、最高解析度。中、低：同樣的特效改用較省的版本（較低解析度、較少雨滴與水花、倒影與陰影較低頻率更新），換取流暢。自動（建議）：依實際幀率在這些等級之間調整，只改解析度與數量，不會造成切換卡頓。手機自動模式也限制貼圖記憶體；高畫質貼圖於下次開啟時載入。</div>'+`<div id="gfxLive" class="note" style="font-size:12px">${window.__gfxStatus?graphicsStatusText(window.__gfxStatus):'畫質初始化中'}</div>`; }
    { const n=window.__DIAG?window.__DIAG.count():0; h+=`<div class="note">問題回報（本次執行記錄 ${n} 筆錯誤）</div><div class="tabs"><button class="tab" data-a="diag" data-v="copy">📋 複製診斷摘要</button><button class="tab" data-a="diag" data-v="download">下載完整報告</button><button class="tab" data-a="diag" data-v="clear">清除記錄</button></div><div class="note" style="font-size:12px">摘要少於 1,000 字，適合貼訊息；完整報告包含前次中斷操作、貼圖尺寸、繪圖負載與錯誤堆疊。沒有 JS 錯誤不代表沒有系統中斷。</div>`; }
    h+='<div class="note">畫面方向（直向、橫向都能玩；自動＝跟著手機轉）</div><div class="tabs">'+[['auto','自動'],['port','直向'],['land','橫向']].map(m=>`<button class="tab${(save.orient||'auto')===m[0]?' on':''}" data-a="orient" data-v="${m[0]}">${m[1]}</button>`).join('')+'</div>';
    h+='<div class="note">天氣</div><div class="tabs">'+[['auto','自動'],['clear','晴'],['breezy','有風'],['cloudy','陰'],['drizzle','毛毛雨'],['rain','雨'],['storm','雷雨'],['fog','霧']].map(w=>`<button class="tab${(save.wxMode||'auto')===w[0]?' on':''}" data-a="wx" data-v="${w[0]}">${w[1]}</button>`).join('')+'</div>';
    h+='<div class="note">釣魚難度（越難，金幣與經驗越多）</div><div class="tabs">'+Object.keys(DIFF).map(k=>`<button class="tab${(save.diff||'normal')===k?' on':''}" data-a="diff" data-v="${k}">${DIFF[k].n}</button>`).join('')+'</div>';
    h+='<div class="note">魚訊放大視窗（自動：休閒、標準開，硬派、專家關）</div><div class="tabs">'+[['auto','自動'],['on','開'],['off','關']].map(m=>`<button class="tab${(save.mag||'auto')===m[0]?' on':''}" data-a="mag" data-v="${m[0]}">${m[1]}</button>`).join('')+'</div>';
    const tg=(k,name,sub,onv)=>row(name,sub,`<button class="sbtn${onv?' pri':''}" data-a="tg" data-v="${k}">${onv?'開':'關'}</button>`);
    h+=tg('taa','抗鋸齒（TAA）','鏡頭靜止時把細枝、蘆葦、釣線的鋸齒和閃爍磨平（只在高畫質）',save.taa!==false);
    h+=tg('rays','光束','晨昏時陽光從天空與枯樹縫隙透出的光柱、小屋窗戶光（只在高畫質）',save.rays!==false);
    h+=tg('fps','顯示 FPS','左下角顯示實際遊戲幀率與最長幀耗時，每半秒更新',save.fps!==false);
    h+=tg('vibe','震動','咬餌、拉扯時的手機震動',save.vibe!==false);
    { const st=window.__CLOUD?window.__CLOUD.status():{state:'nocfg'};
      if(st.state==='in'){ h+=row('☁️ 雲端存檔','已登入 '+st.name+'<br><span style="color:'+(st.sync==='error'?'#ffb4a8':st.sync==='pending'?'#efc04c':'#9fe0b0')+'">'+(st.detail||'')+'</span>',`<button class="sbtn" data-a="cloud" data-v="out">登出</button>`);
        h+=row('🔄 立即同步','馬上把進度存到雲端，並從雲端讀回來核對。換手機、清除瀏覽紀錄之前按一下，看到「已確認」才算存好',`<button class="sbtn pri" data-a="cloud" data-v="sync">立即同步</button>`); }
      else if(st.state==='waiting') h+=row('☁️ 雲端存檔',`<span role="status">${st.detail}</span>`,`<button class="sbtn" disabled aria-busy="true">${st.label}</button>`);
      else if(st.state==='out') h+=row('☁️ 雲端存檔',st.detail||'登入 Google 後會先比對本機與雲端的進度，方便換裝置繼續玩。',`<button class="sbtn pri" data-a="cloud" data-v="in">${st.detail?'重新連線':'Google 登入'}</button>`);
      else h+=row('☁️ 雲端存檔','Google 登入尚未設定',`<span class="lk">尚未設定</span>`);
      if(st.state==='in') h+=row('🛟 救回存檔','進度不見時用：檢查雲端存檔、雲端備份、本機備份，救回進度最高的那份',`<button class="sbtn" data-a="cloud" data-v="rescue">檢查並救回</button>`);
      if(st.state==='in'&&window.__CLOUD.compensate&&st.owner) h+=row('🩹 一次性補償','存檔救不回時用：恢復到遺失前的 Lv 63、金幣、主線、魚王、裝備、標本館',`<button class="sbtn" data-a="cloud" data-v="comp">恢復進度</button>`);
      if(st.state==='in'&&window.__CLOUD.isTest&&window.__CLOUD.isTest()) h+=row('🧪 測試帳號','把正式版目前的進度複製過來覆蓋測試存檔（金幣維持 999,999）',`<button class="sbtn" data-a="cloud" data-v="copy">複製正式進度</button>`);
      h+=row('📘 新手指引','重新看一次每個按鈕的用途',`<button class="sbtn" data-a="tut">重看</button>`);
      h+=row('📲 安裝到桌面',PWA.installed()?'已安裝成 App，從桌面開啟時進度一樣保留':'像 App 一樣從手機桌面開啟，進度與瀏覽器共用',PWA.installed()?`<span class="lk">已安裝</span>`:`<button class="sbtn pri" data-a="pwa">安裝</button>`); }
    h+=row('💎 靜月之光・水晶小店','看看作者的水晶手鍊實拍，喜歡再到蝦皮逛逛。',`<button class="sbtn pri" data-a="shop">看實拍</button>`);
    h+=tg('uw','水下鏡頭','魚靠近餌時切到水下看牠咬餌',save.uw!==false);
    h+=tg('scare','驚嚇效果','夜裡偶爾會有嚇人的事……心臟不好或小朋友玩請關閉',!save.noScare);
    h+=tg('imm','沉浸模式','隱藏上方大部分介面，只留設定和動作按鈕',!!save.imm);
    h+='<div class="note">真實魚模型：Barramundi Fish © Microsoft 2017，CC0 授權（Khronos glTF Sample Assets）</div>';
    h+='<div class="note">動物與魚類 3D 模型（原創及外部素材，Sketchfab 來源依原 CC BY 4.0 或所列授權）<br>'+(window.__MDL?window.__MDL.credits():'')+'</div>';
    h+='<div class="note">木船「Wooden Boat」by donnichols（Sketchfab，CC BY 4.0）</div>';
    h+='<div class="note">泥灘消波塊「Tetrapod」by Akihiko Tarutani、擱淺小船「FishingBoat」by Godot2000、「Old Boat」by donnichols（Sketchfab，CC BY 4.0）</div>';
    h+='<div class="note">釣竿與捲線器模型：「Canna Da Pesca」by topfrank2013（Sketchfab，CC BY 4.0）</div>';
    h+='<div class="note">實拍湖景、HDR 光照、碼頭與泥灘材質、枯木樹樁岩石蕨類模型、家具與道具、標本館木料：Poly Haven（CC0）</div>';
    h+=row('重置存檔','金幣、等級、裝備、圖鑑全部清除',`<button class="sbtn danger" data-a="reset">${resetArm?'再按一次確認':'重置'}</button>`);
  }
  else if(cur==='spot'){
    shT.textContent='釣點';
    if(window.__HOME&&window.__HOME.unlocked()){ const HM=window.__HOME, hd=HM.data(), t=HM.tank();
      h+=row('🏠 老漁人的小屋',`${t.n} ${hd.fresh.length}/${t.cap}${hd.seaTank?'・海水缸 '+hd.sea.length+'/'+HM.seaT().cap:''}・標本 ${hd.mounts.length}/${HM.MOUNT_MAX}`,'<div class="bb"><button class="sbtn" data-a="homeP">管理</button>'+(atHomeNow()?'<span class="eqd">目前位置</span>':'<button class="sbtn pri" data-a="homeGo">回家</button>')+'</div>'); }   /* 人在小屋時，小屋才是目前位置 */
    if(!save.kayak) h+=row('🛶 獨木舟','買了才能划到湖裡的其他釣點','<button class="sbtn pri" data-a="kayak">🪙 800</button>');
    if(!save.yacht){ const ok=window.__STORY&&window.__STORY.done('c5'), m=save.mat||{}, need=BOAT_COST, have=k=>(m[k]||0)>=need[k];
      h+=ok?row('🛥️ 修復老漁人的漁船',`停在河口船塢的舊漁船，修好就能出海。需要 🪙 ${need.coins.toLocaleString()}、魚鱗 ${need.scale}（有 ${m.scale||0}）、魚骨 ${need.bone}（有 ${m.bone||0}）、珍珠 ${need.pearl}（有 ${m.pearl||0}）`,`<button class="sbtn pri" data-a="yacht"${save.coins>=need.coins&&have('scale')&&have('bone')&&have('pearl')?'':' disabled'}>修復</button>`)
          :row('🔒 ？？？的漁船','完成主線第六章「月潮」後，霜汐會告訴你它在哪裡','<span class="lk">第六章後</span>'); }
    { const tl=window.__TIDE, hh=(window.__G&&window.__G.hour)||0, low=tl&&tl.low(hh), nx=tl?tl.nextLow(hh):0;   // 潮間帶：退潮時才能去
      h+=row('🦀 蚵仔寮潮間帶',low?'退潮中！看泥面痕跡，挖文蛤、赤嘴蛤、竹蟶、海瓜子、沙蟹':'滿潮中，下次退潮 '+String(Math.floor(nx%24)).padStart(2,'0')+':'+(nx%1?'30':'00'),low?'<button class="sbtn pri" data-a="tide">下灘</button>':'<span class="lk">等退潮</span>'); }
    { const xp=window.__XPL&&window.__XPL.stats();   // 秘境另有海圖，釣點列表只放原本的水域
      if(xp) h+=row('🧭 秘境海圖',`大海與湖岸藏著 ${WONDERS.length} 處世界奇景。已發現 ${xp.seen} 處，古代密寶 ${xp.relic}/9`,'<button class="sbtn pri" data-a="chart">打開</button>'); }
    h+=SPOTS.map((s,i)=>{ if(s.wonder&&c.curSpot()!==i) return ''; const why=window.__STORY?window.__STORY.lock(i):null, lock=window.__STORY?!!why:(save.lv<s.lv||(s.req==='mer1'&&!(save.mer&&save.mer.n>=1))), need=(s.kayak&&!save.kayak)||(s.yacht&&!save.yacht), here=!atHomeNow()&&c.curSpot()===i;
      const btn=here?'<span class="eqd">目前位置</span>':lock?`<span class="lk">${why||(s.req?'需要美人魚的認可':'Lv '+s.lv+' 解鎖')}</span>`:need?`<span class="lk">${s.yacht?'需要遊艇':'需要獨木舟'}</span>`:`<button class="sbtn pri" data-a="go" data-v="${i}">${s.yacht?'出海':atHomeNow()?'出門':s.kayak?'划過去':'回碼頭'}</button>`;
      return row(lock?'🔒 '+(s.req?'？？？':s.name):(s.yacht?'🛥️ ':s.kayak?'🛶 ':s.loc==='ice'?'❄️ ':'🪵 ')+s.name,lock?(s.req?'只在月光下才看得見的地方':'跟著老漁人的手記前進，就會找到這裡'):s.sub,btn); }).join('');
  }
  shB.innerHTML=h; if(cur==='set')refreshVoices();
  if(cur==='shop'&&shopTab==='skin')requestAnimationFrame(()=>ECO.preview());
  { const dsp=cur==='log'&&dexSel&&SPECIES.find(s=>s.id===dexSel); if(dsp) DEXV.show(dsp,$('dexCv'),!!save.dex[dsp.id]); else { DEXV.stop(); if(cur==='log') DEXV.thumbs(SPECIES.map(s=>[s,!!save.dex[s.id]])); } }
}
// 圖鑑詳細頁：未釣獲只給出沒線索，釣獲後顯示完整資料
const TIME_N={dawn:'清晨',day:'白天',dusk:'傍晚',night:'夜晚'}, STAT_N=[['pow','力量'],['spd','速度'],['agi','靈活'],['stam','耐力'],['jump','跳躍']];
const SPECIAL_N={golden:'傳說魚：極少出現，月光灣機率較高',moonkoi:'傳說魚：只在月光灣的特殊夜晚現身',king:'終章 Boss：深淵之王'};
function dexWhere(sp){ const L=sp.loc||'lake';
  if(L==='tide')return {area:'蚵仔寮泥灘・潮間帶',best:[]};
  const ok=SPOTS.filter(s=>!s.wonder&&((s.loc||'lake')===L||(s.loc==='ice'&&sp.ice)));
  const best=ok.filter(s=>(s.aff[sp.id]||0)>=1.3).sort((a,b)=>b.aff[sp.id]-a.aff[sp.id]).map(s=>s.name);
  const area=L==='both'?'濕地湖區、海上':L==='sea'?'海上（需要漁船）':L==='ice'?'冰湖':'濕地湖區'+(sp.ice?'、冰湖':'');
  if(sp.spots){ const only=SPOTS.filter(s=>sp.spots.includes(s.id)).map(s=>s.name); return {area:'只在'+only.join('、')+'出現',best:[]}; }   // 釣點專屬魚種
  return {area,best}; }
function dexPage(sp){ const d=save.dex[sp.id], r=RAR[sp.rar], wh=dexWhere(sp), tm=sp.time||{};
  const tmax=Math.max(...Object.values(tm),0), bestT=Object.keys(TIME_N).filter(k=>tm[k]&&tm[k]>=tmax*.9).map(k=>TIME_N[k]).join('、')||'不限';
  let h=`<button class="sbtn" data-a="dexback">← 返回列表</button>`;
  h+=`<div class="dexview${d?'':' sil'}"><canvas id="dexCv"></canvas><small>${d?'拖曳旋轉':'剪影'}</small></div>`;
  h+=`<div class="dexhd" style="--rc:${r.col}"><div><b>${d?sp.name:'？？？'}</b><small>${r.name}${d?'｜'+sp.sci:''}</small></div></div>`;
  if(sp.loc==='tide'){
    const time=LOW_TIDE_WINDOWS.map(([a,b])=>[a,b].map(v=>String(v).padStart(2,'0')+':00').join('–')).join('、');
    h+=`<div class="dexsec">${wh.area}<br>遊戲退潮時段　${time}<br>${dexStyle(sp)}・${TIDE_DIG[sp.id]?.desc||'靠近後點選泥面上的生物。'}</div>`;
    if(!d)return h+'<div class="dexsec dim">採集後會解鎖完整資料。</div>';
    const prices=sp.len.map(cm=>tideSale(sp.id,cm/100)).join('–');
    const first=CatchRecords.date(d.f);
    return h+`<div class="dexsec">${sp.desc||''}</div><div class="dexgrid"><span>體長</span><b>${sp.len.join('–')} 公分</b><span>完整個體售價</span><b>🪙 ${prices}</b><span>採集紀錄</span><b>${dexCount(sp,d)}</b><span>最長紀錄</span><b>${CatchRecords.length(d.bl)}</b>${first?'<span>首次採集</span><b>'+first.toLocaleDateString('zh-TW')+'</b>':''}</div>`;
  }
  h+=`<div class="dexsec">出沒地點：${wh.area}${wh.best.length?'<br>最佳釣點：'+wh.best.join('、'):''}<br>活躍時段：${bestT}${sp.special&&SPECIAL_N[sp.special]?'<br>'+SPECIAL_N[sp.special]:''}</div>`;
  if(!d){ h+='<div class="dexsec dim">還沒釣到這種魚，釣到後會解鎖外觀、介紹與完整資料。</div>'; return `<div style="--rc:${r.col}">${h}</div>`; }
  const W=x=>sp.k*Math.pow(x/100,3), wl=W(sp.len[0])*.9, wu=W(sp.len[1])*1.12, val=w=>Math.round(sp.price*Math.pow(w+.3,.85)*r.mult*.4);
  h+=`<div class="dexsec">${sp.desc||''}</div>`;
  if(window.__VAR&&!sp.special&&!sp.noSell) h+=window.__VAR.dexRow(sp.id);
  if(window.__layerOf&&!sp.special) h+=`<div class="dexsec" style="opacity:.85">🎚️ 常在水層：${window.__LAYER_N[window.__layerOf(sp)]}</div>`;
  h+=`<div class="dexgrid"><span>體長</span><b>${sp.len[0]}–${sp.len[1]} 公分</b><span>體重</span><b>${fmtW(wl)}–${fmtW(wu)}</b><span>等級</span><b>LVL ${sp.lvl[0]}–${sp.lvl[1]}</b><span>參考售價</span><b>${sp.noSell?'保育類・不可販售':'🪙 '+val(wl).toLocaleString()+'–'+val(wu).toLocaleString()}</b><span>拉扯型態</span><b>${styOf(sp.id).n}</b></div>`;
  if(sp.f){ h+='<div class="dexsec">'+STAT_N.map(([k,n])=>{ const mx=Math.max(...SPECIES.map(s=>s.f?s.f[k]||0:0),.01), v=Math.min(1,(sp.f[k]||0)/mx);
    return `<div class="dexbar"><span>${n}</span><i><em style="width:${(v*100).toFixed(0)}%"></em></i></div>`; }).join('')+'</div>'; }
  h+=`<div class="dexgrid"><span>累計釣獲</span><b>${dexCount(sp,d)}</b><span>最重紀錄</span><b>${fmtW(d.bw)}</b>${d.bl?`<span>最長紀錄</span><b>${Math.round(d.bl*100)} 公分</b>`:''}${CatchRecords.date(d.f)?`<span>首次釣獲</span><b>${CatchRecords.date(d.f).toLocaleDateString('zh-TW')}</b>`:''}</div>`;
  return `<div style="--rc:${r.col}">${h}</div>`; }
// 圖鑑 3D 預覽：用遊戲裡同一個魚模型（真實模型優先），以主渲染器畫到離屏目標再複製到頁面畫布；
// 只在詳細頁開著時運作，關閉即停止。未釣獲顯示黑色剪影。
const DEXV=(()=>{ const T=THREE, R=c.W.renderer; let scene,cam,rt,cv,ctx,img,buf,holder,obj,sp0,caught,raf=0,last=0,yaw=.55,pitch=.12,drag=null,idle=0,real=false,chk=0;
  const sil=new T.MeshBasicMaterial({color:0x000000});
  function ensure(){ if(scene) return; scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xe8f2ff,0x40382c,1.15));
    const k=new T.DirectionalLight(0xffffff,1.7); k.position.set(2,3,4); scene.add(k);
    const f=new T.DirectionalLight(0xa8ccff,.7); f.position.set(-3,1,-3); scene.add(f);
    cam=new T.PerspectiveCamera(28,1,.01,50); holder=new T.Group(); holder.position.y=5; scene.add(holder); }
  const isReal=id=>!!(window.__MDL&&window.__MDL.fishReady&&window.__MDL.fishReady(id));
  let specimen=null,phase=0;
  function fitClone(sp,animate=false){
    const source=c.P.getFish(sp).group;
    if(animate)specimen=window.__MDL?.swimmer?.(source);
    const o=animate&&specimen?specimen.group:source.clone(true); o.visible=true; o.position.set(0,0,0); o.rotation.set(0,0,0); o.scale.set(1,1,1);
    o.traverse(x=>{ x.visible=true; x.frustumCulled=false; });
    const bx=new T.Box3().setFromObject(o), sz=bx.getSize(new T.Vector3()), ct=bx.getCenter(new T.Vector3()), s=1/Math.max(sz.x,sz.y,sz.z,1e-3);
    o.scale.setScalar(s); o.position.copy(ct).multiplyScalar(-s); const w=new T.Group(); w.add(o); return w; }
  function releaseSpecimen(){
    if(specimen){specimen.dispose();specimen=null;}
    if(obj){holder.remove(obj);obj=null;}
  }
  function build(){releaseSpecimen();
    real=isReal(sp0.id); obj=fitClone(sp0,caught); holder.add(obj); }
  function size(){ const dpr=Math.min(2,window.devicePixelRatio||1), W=Math.max(2,Math.round(cv.clientWidth*dpr)), H=Math.max(2,Math.round(cv.clientHeight*dpr));
    if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; img=ctx.createImageData(W,H); buf=new Uint8Array(W*H*4);
      if(rt) rt.dispose(); rt=new T.WebGLRenderTarget(W,H,{depthBuffer:true}); rt.texture.encoding=T.sRGBEncoding; cam.aspect=W/H; cam.updateProjectionMatrix(); } }
  function frame(t){ raf=requestAnimationFrame(frame); if(!cv||!cv.isConnected){ stop(); return; } if(t-last<33) return; const dt=Math.min(.1,(t-last)/1000); last=t;
    if((chk+=dt)>1&&!real&&window.__MDL&&window.__MDL.fishReady&&window.__MDL.fishReady(sp0.id)){ chk=0; build(); }   // 真實模型晚一步載好就換上
    if(!drag&&(idle+=dt)>1.5) yaw+=dt*.36;
    if(specimen&&!drag){phase+=dt*4.8;specimen.pose(dt,phase,.045+.012*Math.sin(phase*.4));}
    size(); obj.rotation.set(pitch,yaw,0); const W=cv.width,H=cv.height, dist=1.25/Math.tan(cam.fov*Math.PI/360)/Math.max(.8,Math.min(1.6,cam.aspect))*.5;
    cam.position.set(0,5,dist); cam.lookAt(0,5,0); scene.overrideMaterial=caught?null:sil;
    const pRT=R.getRenderTarget(), pSc=R.getScissorTest(), cc=R.getClearColor(new T.Color()), ca=R.getClearAlpha();
    R.setScissorTest(false); R.setRenderTarget(rt); R.setClearColor(0x000000,0); R.clear(); R.render(scene,cam);
    R.readRenderTargetPixels(rt,0,0,W,H,buf); R.setRenderTarget(pRT); R.setScissorTest(pSc); R.setClearColor(cc,ca);
    const row=W*4; for(let y=0;y<H;y++) img.data.set(buf.subarray((H-1-y)*row,(H-y)*row),y*row);   // 讀出來是上下顛倒的
    ctx.putImageData(img,0,0); }
  function bind(){ const P=e=>e.touches?e.touches[0]:e;
    cv.onpointerdown=e=>{ drag={x:e.clientX,y:e.clientY,yaw,pitch}; idle=0; cv.setPointerCapture&&cv.setPointerCapture(e.pointerId); };
    cv.onpointermove=e=>{ if(!drag) return; yaw=drag.yaw+(e.clientX-drag.x)*.012; pitch=Math.max(-.9,Math.min(.9,drag.pitch+(e.clientY-drag.y)*.008)); };
    cv.onpointerup=cv.onpointercancel=()=>{ drag=null; idle=0; }; }
  function show(sp,el,isCaught){ if(!el) return; ensure(); if(isCaught&&window.__MDL&&window.__MDL.want) window.__MDL.want(sp.id); const same=sp0===sp&&caught===isCaught; sp0=sp; caught=isCaught; cv=el; ctx=cv.getContext('2d'); img=null; cv.width=cv.height=0;
    if(!same||!obj){ build(); yaw=.55; pitch=.12; } chk=0; idle=0; bind(); if(!raf){ last=0; raf=requestAnimationFrame(frame); } }
  function stop(){ if(raf) cancelAnimationFrame(raf); raf=0; cv=null;drag=null;releaseSpecimen(); }
  // 列表縮圖：一幀畫一隻，畫好存成圖片快取；真實模型之後才載好會自動重畫
  const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', TW=168, TH=84, cache={};
  let trt,tq=[],traf=0,tcv,tctx,tbuf,timg;
  const key=(id,cg)=>id+(cg?'1':'0');
  function cached(id,cg){ const e=cache[key(id,cg)]; return e&&e.url; }
  function thumb1(sp,cg){ ensure(); if(!trt){ trt=new T.WebGLRenderTarget(TW,TH,{depthBuffer:true}); trt.texture.encoding=T.sRGBEncoding;
      tcv=document.createElement('canvas'); tcv.width=TW; tcv.height=TH; tctx=tcv.getContext('2d'); tbuf=new Uint8Array(TW*TH*4); timg=tctx.createImageData(TW,TH); }
    const o=fitClone(sp); o.rotation.set(.06,.22,0); const tg=new T.Group(); tg.position.y=-5; tg.add(o); scene.add(tg); holder.visible=false;
    const ca=new T.PerspectiveCamera(26,TW/TH,.01,50); ca.position.set(0,-5,1.16); ca.lookAt(0,-5,0); scene.overrideMaterial=cg?null:sil;
    const pRT=R.getRenderTarget(), pSc=R.getScissorTest(), cc=R.getClearColor(new T.Color()), cA=R.getClearAlpha();
    R.setScissorTest(false); R.setRenderTarget(trt); R.setClearColor(0x000000,0); R.clear(); R.render(scene,ca);
    R.readRenderTargetPixels(trt,0,0,TW,TH,tbuf); R.setRenderTarget(pRT); R.setScissorTest(pSc); R.setClearColor(cc,cA);
    scene.remove(tg); holder.visible=true; scene.overrideMaterial=null;
    const rw=TW*4; for(let y=0;y<TH;y++) timg.data.set(tbuf.subarray((TH-1-y)*rw,(TH-y)*rw),y*rw); tctx.putImageData(timg,0,0);
    return tcv.toDataURL('image/png'); }
  function tstep(){ traf=0; let n=0;
    while(tq.length&&n<1){ const [sp,cg]=tq.shift(), k=key(sp.id,cg), e=cache[k], rl=isReal(sp.id);
      if(e&&(e.real||!rl)) continue;   // 已有且不需要升級成真實模型
      try{ cache[k]={url:thumb1(sp,cg),real:rl}; }catch(err){ console.warn('thumb',sp.id,err); continue; }
      const im=document.querySelector('img[data-th="'+sp.id+'"]'); if(im&&cur==='log'&&!dexSel) im.src=cache[k].url; n++; }
    if(tq.length&&cur==='log'&&!dexSel) traf=requestAnimationFrame(tstep); else tq=[]; }
  function thumbs(list){ tq=list.slice(); if(!traf) traf=requestAnimationFrame(tstep); }
  return {show,stop,thumbs,cached,BLANK}; })();
// 魚獲紀錄：每一尾都留下魚種、尺寸、釣點、時段、天氣、餌、釣法、釣棚與去向，可以排序比較
let logMode='dex', logSort='new';
const ZN={dock:'木碼頭',lily:'浮萍灣',wood:'倒木區',deep:'深水中央',moon:'月光灣',reef:'近海礁岩',blue:'遠洋深藍',ice:'冰湖'};
const perOf=h=>h>=5&&h<8?'清晨':h>=8&&h<17?'白天':h>=17&&h<19.5?'黃昏':'夜晚';
function logList(){ const L=Array.isArray(save.catchLog)?save.catchLog.filter(r=>r&&typeof r.id==="string"):[]; if(!L.length) return '<div class="note">還沒有紀錄。從這次更新開始，每釣起一尾都會記在這裡。</div>';
  const sorts={new:(a,b)=>b.t-a.t,w:(a,b)=>b.w-a.w,L:(a,b)=>b.L-a.L,sp:(a,b)=>a.id<b.id?-1:a.id>b.id?1:b.w-a.w,z:(a,b)=>(a.z||'').localeCompare(b.z||'')||b.w-a.w}; L.sort(sorts[logSort]||sorts.new);
  let o='<div class="tabs" style="flex-wrap:wrap">'+[['new','最新'],['w','最重'],['L','最長'],['sp','魚種'],['z','釣點']].map(([k,n])=>`<button class="tab${logSort===k?' on':''}" data-a="logsort" data-v="${k}">${n}</button>`).join('')+'</div>';
  o+=`<div class="note" style="font-size:12px">共 ${L.length} 筆（最多保留 300 筆）</div>`;
  const PH=window.__photoGet?window.__photoGet():{};
  o+=L.slice(0,120).map(r=>{ const sp=SPECIES.find(s=>s.id===r.id), b=BAITS.find(x=>x.id===r.b), d=CatchRecords.date(r.t);
    const when=d?`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`:'';
    const method=[r.m,(r.m==='浮標'||r.m==='沉底')&&['淺棚','中層','深棚'][r.dp]].filter(Boolean).join('・');
    const notes=[ZN[r.z]||r.z,Number.isFinite(r.h)&&perOf(r.h),r.wx,b?.name,method,Number.isFinite(r.ft)&&'搏魚 '+Math.round(r.ft)+' 秒'].filter(Boolean).join('・');
    const tag=(r.new?'<b style="color:#7ff0a8">首次</b> ':'')+(r.rec?'<b style="color:#ffd56a">新紀錄</b> ':'');
    const img=PH[r.t]?`<img src="${PH[r.t]}" style="width:100%;max-width:220px;border-radius:8px;margin-top:4px;display:block">`:'';
    return row(`${sp?sp.name:r.id} ${tag}`,`${fmtW(r.w)}・${CatchRecords.length(r.L)}<br><small>${notes}</small>${img}`,`<small>${r.out||''}<br>${when}</small>`); }).join('');
  return o; }
function open(k){
  if(cur==='set'&&k!=='set')window.AnglerVoice?.stop('try');
  cur=k;if(k==='log')dexSel=null;resetArm=false;
  try{render();sheet.classList.remove('hidden');document.body.classList.add('sheetOn');}
  catch(error){close();throw error;}
  if(k==='set'){ window.AnglerVoice?.warm([voiceSample()]); window.__CLOUD?.warmLogin?.(); }
}
window.__openSheet=k=>open(k);
function voiceSample(){
  const id=$('voiceSample').value;
  return window.VoiceScript?.get(id)||window.CatchVoice?.lines.find(x=>x.id===id);
}
function refreshVoices(){
  const help=$('voiceHelp');
  if(!help)return;
  const enabled=save.voice!==false,master=Snd.isOn();
  const v=window.AnglerVoice,waiting=v?.pendingSample(),playing=v?.group()==='try';
  if(waiting||playing)$('voiceSample').value=waiting||v.current();
  $('voiceLevel').textContent=$('voiceVol').value+'%';
  $('voiceCatch').disabled=!master||!enabled;
  $('voiceTry').disabled=!master||!enabled||+$('voiceVol').value===0;
  $('voiceTry').textContent=waiting?'取消':playing?'停止':'試聽';
  help.textContent=!master?'請先打開上方的音效總開關。':!enabled?'語音已關閉，保留字幕與配樂。':+$('voiceVol').value===0?'音量為零，調高即可試聽。':
    waiting?'等霜汐說完，就會開始試聽。':'說話時自動降低配樂與環境聲。';
}
if(window.AnglerVoice)window.AnglerVoice.refreshPreview=refreshVoices;
shB.addEventListener('input',e=>{
  if(e.target.id!=='voiceVol')return;
  save.voiceVol=+e.target.value;window.AnglerVoice?.update();refreshVoices();
});
shB.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='voiceSample'){
    window.AnglerVoice?.stop('try');
    window.AnglerVoice?.warm([voiceSample()]);
    return;
  }
  if(el.id==='voiceOn')save.voice=el.checked;
  else if(el.id==='voiceCatch'){
    save.voiceCatch=el.checked;
    if(!el.checked){window.AnglerVoice?.stop('fish');window.AnglerVoice?.stop('release');}
  }else if(el.id==='voiceVol')save.voiceVol=+el.value;
  else return;
  window.AnglerVoice?.update();refreshVoices();persist();
});
shB.addEventListener('click',e=>{
  if(e.target.id!=='voiceTry')return;
  Snd.init();
  const v=window.AnglerVoice;
  if(v?.pendingSample()||v?.group()==='try'){v.stop('try');return;}
  if(!v?.say(voiceSample(),'try'))toast('請確認音效與語音音量','warn',2100);
});
function close(){ window.AnglerVoice?.stop('try');sheet.classList.add('hidden'); document.body.classList.remove('sheetOn'); cur=null; DEXV.stop(); }
$('bShop').addEventListener('click',()=>open('shop'));
$('bQuest').addEventListener('click',()=>open('quest'));
$('bLog').addEventListener('click',()=>open('log'));
$('bSet').addEventListener('click',()=>open('set'));
window.__SHEET={refresh:k=>{ if(cur===k) render(); }};
$('bMap').addEventListener('click',()=>open('spot'));
$('baitChip').addEventListener('click',()=>{ shopTab='bait'; open('shop'); });
$('shX').addEventListener('click',close);
sheet.addEventListener('click',e=>{ if(e.target===sheet) close(); });
shB.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]'); if(!b) return; const a=b.dataset.a, v=b.dataset.v; Snd.init(); if(a==='diag'&&window.__DIAG){ if(v==='copy') window.__DIAG.copy().then(ok=>toast(ok?'已複製精簡摘要，可以直接貼上':'複製失敗，請截圖設定頁','good',2200)); else if(v==='download'){window.__DIAG.download();toast('已送出完整診斷報告','good',1800);}else { window.__DIAG.clear(); toast('已清除錯誤記錄','good',1200); } render(); return; }
  if(a==='orient'){ window.__orientToast=toast; save.orient=v; persist(); if(window.__applyOrient) window.__applyOrient(v,true); render(); return; }
  if(a==='gfx'){ save.gfx=v; persist(); if(window.__applyGfx) window.__applyGfx(v); toast('畫質：'+({auto:'自動',high:'高',mid:'中',low:'低'})[v],'good',1200); render(); return; } if(ECO.click(a,v,GEAR)){ render(); syncHUD(); return; }
  if(a==='tab') shopTab=v;
  else if(a==='buy'){ const it=GEAR[shopTab][+v]; if(save.coins<it.price){ toast('金幣不夠','bad'); return; }
    save.coins-=it.price; save.gear[shopTab].push(+v); save.eq[shopTab]=+v; persist(); setCoins(); Snd.coin(); toast('已購買並裝備：'+it.name,'good'); applyRod(); }
  else if(a==='eq'){ save.eq[shopTab]=+v; persist(); applyRod(); }
  else if(a==='bb'){ const bt=BAITS[+v]; if(save.coins<bt.price){ toast('金幣不夠','bad'); return; }
    save.coins-=bt.price; save.baits[bt.id]=(save.baits[bt.id]||0)+bt.pack; persist(); setCoins(); Snd.coin(); }
  else if(a==='ub'){ save.bait=BAITS[+v].id; persist(); toast('改用'+BAITS[+v].name); }
  else if(a==='claim') claim(+v);
  else if(a==='homeP'){ cur='home'; render(); shB.scrollTop=0; return; }
  else if(a==='homeGo'){ close(); if(window.__goHome) window.__goHome(); return; }
  else if(a==='mapBack'){ cur='spot'; render(); return; }
  else if(a==='hrel'){ const [wt,i]=v.split(':'), f=window.__HOME.release(wt,+i); if(f) toast(wt==='mounts'?'取下了標本，牆上空出一個位置':'把'+((SPECIES.find(s=>s.id===f.id)||{}).name||'魚')+'放回湖裡了','good'); render(); return; }
  else if(a==='fup'){ const m=window.__HOME.furnUp(v); if(m) toast(m,'bad'); else { toast('升級好了：'+window.__HOME.furnInfo(v).cur.n,'good'); if(window.__HOMEFURN) window.__HOMEFURN(); } render(); syncHUD(); return; }
  else if(a==='fuse'){ if(v==='rock'&&window.__HOME.furnInfo('rock').cur.pick){ close(); if(window.__HOMETAP) window.__HOMETAP('rock'); return; } const r=window.__HOME.furnUse(v); if(r.msg) toast(r.msg,r.kind||'good',r.kind?1800:3200); if(v==='rock'&&window.__HOMEFURN) window.__HOMEFURN(); render(); syncHUD(); return; }
  else if(a==='hbuy'){ const m=window.__HOME.buy(v); toast(m||'買好了，已經裝進小屋',m?'bad':'good'); render(); syncHUD(); return; }
  else if(a==='dex'){ dexSel=v; render(); shB.scrollTop=0; return; }
  else if(a==='dexrg'){ window.__DEXRG=v; render(); shB.scrollTop=0; return; }
  else if(a==='logmode'){ logMode=v; dexSel=null; render(); shB.scrollTop=0; return; }
  else if(a==='logsort'){ logSort=v; render(); return; }
  else if(a==='mag'){ save.mag=v; persist(); render(); return; }
  else if(a==='dexback'){ dexSel=null; render(); return; }
  else if(a==='wx'){ save.wxMode=v; persist(); }
  else if(a==='kayak'){ if(save.coins<800){ toast('金幣不夠','bad'); return; } save.coins-=800; save.kayak=true; persist(); setCoins(); Snd.coin(); toast('買了獨木舟！可以划到其他釣點了','good'); }
  else if(a==='yacht'){ const need=BOAT_COST, m=save.mat=save.mat||{};   // 修復條件寫在動作本身
    if(!(window.__STORY&&window.__STORY.done('c5'))){ toast('還不知道漁船在哪裡（完成第六章後）','warn',2200); return; }
    if(save.coins<need.coins){ toast('金幣不夠','bad'); return; } if((m.scale||0)<need.scale||(m.bone||0)<need.bone||(m.pearl||0)<need.pearl){ toast('修船素材不夠','bad'); return; }
    save.coins-=need.coins; m.scale-=need.scale; m.bone-=need.bone; m.pearl-=need.pearl; save.yacht=true; persist(); setCoins(); Snd.coin(); toast('🛥️ 老漁人的漁船修好了！可以出海了','good',3000); }
  else if(a==='go'){ close(); c.goSpot(+v); return; }
  else if(a==='chart'){ close(); window.__XPL&&window.__XPL.openAtlas('map'); return; }
  else if(a==='tide'){ close(); if(window.__goTide) window.__goTide(); return; }
  else if(a==='home'){ close(); if(window.__goHome) window.__goHome(); return; }
  else if(a==='time'){ setHour(PRESETS[+v][0]); toast(PRESETS[+v][1]); }
  else if(a==='tg'){ if(v==='sound'){ Snd.set(!Snd.isOn()); save.sound=Snd.isOn(); } else if(v==='hrtf'){ save.hrtf=save.hrtf===false; window.SpatialSound?.headphones(save.hrtf); } else if(v==='imm'){ save.imm=!save.imm; document.body.classList.toggle('immersive',save.imm); } else if(v==='scare'){ save.noScare=!save.noScare; } else if(v==='fps'){save.fps=save.fps===false;if(window.__setFPSVisible)window.__setFPSVisible(save.fps);} else save[v]=!(save[v]!==false); persist(); }
  else if(a==='diff'){ save.diff=v; persist(); toast('釣魚難度：'+DIFF[v].n); }
  else if(a==='shop'){ if(window.__SHOP) window.__SHOP(); return; }
  else if(a==='cloud'){ if(v==='in') window.__CLOUD.login(); else if(v==='rescue') window.__CLOUD.rescue(); else if(v==='sync') window.__CLOUD.syncNow(); else if(v==='comp') window.__CLOUD.compensate(); else if(v==='copy') window.__CLOUD.copyMain(); else window.__CLOUD.logout(); }
  else if(a==='tut'){ const sh=document.getElementById('sheet'); if(sh) sh.classList.add('hidden'); setTimeout(()=>startTutorial(true),300); return; }
  else if(a==='pwa'){ PWA.install().then(r=>{ if(r==='ios') toast('iPhone：按 Safari 的「分享」→「加入主畫面」','',4200); else if(r==='manual') toast('瀏覽器選單 ⋮ →「加到主畫面」或「安裝應用程式」','',4200); else if(r==='installed') toast('已經安裝了','',1600); }); }
  else if(a==='reset'){ if(!resetArm) resetArm=true; else { try{ localStorage.removeItem(window.__SAVE_KEY||'swampAngler.v1'); }catch(_){} if(window.__DIAG)window.__DIAG.action('navigation','user-reset');location.reload(); return; } }
  render(); syncHUD();
});
fillQuests(); applyRod(); syncHUD(); document.body.classList.toggle('immersive',!!save.imm);
return { gear, useBait, onCatch, onRelease, syncHUD, addXP };
}
