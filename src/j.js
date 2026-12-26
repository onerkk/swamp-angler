/* ===== 出海與美景：遊艇、海豚、鯨魚、鯊魚、飛魚、彩虹、鳥群、流星雨、黃金時刻 ===== */
const SCENES={rainbow:'彩虹',flock:'歸鳥成群',meteor:'流星雨',golden:'黃金時刻',dolphin:'海豚群',whale:'鯨魚',shark:'鯊魚巡游',flyfish:'飛魚掠海',...ANCIENT};
// The Scout deck is only 11 cm above the model waterline. When the stern
// squats, ordinary depth testing draws ocean waves through the cockpit.
// Widths measured inside the gunwales of the normalized six-metre hull.
function maskYachtDeck(T,yacht){
  const rail=[[-2.06,.48],[-1.82,.652],[-1.54,.7],[-.8,.758],[.15,.78],[1.1,.807],[2.31,.807],[2.4,.688]];
  const edge=[];
  for(const [z,x] of rail)edge.push(new T.Vector2(x,z));
  for(const [z,x] of rail.reverse())edge.push(new T.Vector2(-x,z));
  const geo=new T.ShapeGeometry(new T.Shape(edge)).rotateX(Math.PI/2);
  const mask=new T.Mesh(geo,new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide}));
  mask.name='ScoutDeckMask';mask.position.y=.468;
  // Opaque hull and the driver draw before the depth mask. Ocean, wake,
  // transparent windscreen and all other surfaces keep their normal order.
  yacht.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.renderOrder=-2;});
  mask.renderOrder=-1;
  yacht.add(mask);
  yacht.userData.deckMasked=true;
}
function createSea(W,P,AT,c){
'use strict';
const T=THREE, S=W.scene, G=c.G, $=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, rand=(a,b)=>a+Math.random()*(b-a), sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const tv=new T.Vector3(), tv2=new T.Vector3(), tv3=new T.Vector3(), cw=new T.Vector3();
const fwd=(a,o)=>o.set(-Math.sin(a),0,-Math.cos(a));
const base=()=>G.base;
function gradTex(top,bot,mid){ const d=new Uint8Array(4*64); for(let i=0;i<64;i++){ const t=i/63, k=sstep(mid-.12,mid+.12,t); for(let j=0;j<3;j++) d[i*4+j]=bot[j]+(top[j]-bot[j])*k; d[i*4+3]=255; }
  const t=new T.DataTexture(d,1,64,T.RGBAFormat); t.encoding=T.sRGBEncoding; t.magFilter=T.LinearFilter; t.needsUpdate=true; return t; }

/* ---------- 遊艇（船頭甲板、柚木地板、不鏽鋼欄杆） ---------- */
const WAKE=createBoatWake(W),scoutWake={};
const fallbackHull={bow:-2.65,stern:2.65,beam:2.1};
const skipper=createBoatAngler(T);
let scoutLighting=null;
const yacht=new T.Group(); yacht.visible=false; S.add(yacht); yacht.userData.stations={fishing:{x:1.08,z:.5,deck:1.69,yaw:-Math.PI/2},helm:{x:0,z:.5,deck:1.69,yaw:0}};
{ const out=[[-1.6,2],[-1.6,-2],[-1.15,-4.5],[0,-6.3],[1.15,-4.5],[1.6,-2],[1.6,2]];
  const shp=new T.Shape(); out.forEach((p,i)=>i?shp.lineTo(p[0],-p[1]):shp.moveTo(p[0],-p[1]));
  const white=new T.MeshPhysicalMaterial({color:0xf4f4f0,roughness:.25,clearcoat:.9,clearcoatRoughness:.1});
  const hull=new T.Mesh(new T.ExtrudeGeometry(shp,{depth:1.6,bevelEnabled:true,bevelThickness:.08,bevelSize:.08,bevelSegments:3}),white); hull.rotation.x=-Math.PI/2; hull.position.y=0; yacht.add(hull);
  const stripe=new T.Mesh(new T.ExtrudeGeometry(shp,{depth:.12,bevelEnabled:false}),new T.MeshPhysicalMaterial({color:0x1d3f7a,roughness:.3,clearcoat:.8}));
  stripe.rotation.x=-Math.PI/2; stripe.position.y=1.2; stripe.scale.set(1.012,1.012,1); yacht.add(stripe);
  const teakT=new T.TextureLoader().load('dock_diff.jpg'); teakT.encoding=T.sRGBEncoding; teakT.wrapS=teakT.wrapT=T.RepeatWrapping; teakT.repeat.set(2,4);
  const inner=new T.Shape(); out.forEach((p,i)=>{ const x=p[0]*.9, z=-(p[1]*.94); i?inner.lineTo(x,z):inner.moveTo(x,z); });
  const deck=new T.Mesh(new T.ShapeGeometry(inner),new T.MeshStandardMaterial({map:teakT,color:0xc89a6a,roughness:.7})); deck.rotation.x=-Math.PI/2; deck.position.y=1.69; yacht.add(deck);
  const steel=new T.MeshStandardMaterial({color:0xe6e9ec,metalness:1,roughness:.15});
  const rp=out.slice(0,7).map(p=>new T.Vector3(p[0]*.93,2.45,p[1]*.95));
  yacht.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rp),80,.025,8),steel));
  rp.forEach((p,i)=>{ if(i===3) return; const s=new T.Mesh(new T.CylinderGeometry(.018,.018,.78,8),steel); s.position.set(p.x,2.07,p.z); yacht.add(s); });
  yacht.traverse(o=>{ o.frustumCulled=false; }); }

/* ---------- 船體避讓：所有靠近遊艇的東西都要在船殼外 ---------- */
let HX=1.6, HZ0=-6.3, HZ1=2;
function setHull(x,z0,z1){ HX=x; HZ0=z0; HZ1=z1; }
function hullLocal(p){ const b=base(), h=G.head, cs=Math.cos(h), sn=Math.sin(h), dx=p.x-b.x, dz=p.z-b.z; return [dx*cs-dz*sn, dx*sn+dz*cs, cs, sn, b]; }
function hullClear(p,m){ if(!yacht.visible) return false; const [lx,lz,cs,sn,b]=hullLocal(p), x0=-HX-m, x1=HX+m, z0=HZ0-m, z1=HZ1+m;
  if(!(lx>x0&&lx<x1&&lz>z0&&lz<z1)) return false;
  const dl=[lx-x0,x1-lx,lz-z0,z1-lz], k=dl.indexOf(Math.min(...dl)); let nx=lx, nz=lz;
  if(k===0) nx=x0; else if(k===1) nx=x1; else if(k===2) nz=z0; else nz=z1;
  p.x=b.x+nx*cs+nz*sn; p.z=b.z-nx*sn+nz*cs; return true; }
function hullOut(p,o){ const b=base(); if(!yacht.visible){ o.set(p.x-b.x,0,p.z-b.z); if(o.lengthSq()<1e-4) o.set(0,0,-1); return o.normalize(); }
  const [lx,lz,cs,sn]=hullLocal(p); let vx=lx-clamp(lx,-HX,HX), vz=lz-clamp(lz,HZ0,HZ1);
  if(vx*vx+vz*vz<1e-6){ vx=lx<0?-1:1; vz=0; } const l=Math.hypot(vx,vz); vx/=l; vz/=l; return o.set(vx*cs+vz*sn,0,-vx*sn+vz*cs); }

if(window.__MDL){ window.__MDL.attachYacht(yacht,setHull,SPOTS); }
/* Persistent visible reefs and hull collision; open ocean has no phantom reef. */
function atReef(){return loc==='sea'&&SPOTS[G.spot].id==='reef';}   // 秘境有自己的地形，不放這組礁石
const reefRoot=new T.Group(); reefRoot.visible=false; S.add(reefRoot);
/* 四組礁灰岩：到了礁岩釣點才下載。每組一顆主岩、兩三顆崩落的小岩，水下還有一層礁盤托著 */
let reefAsk=0;
function askReef(){
  if(reefAsk||!T.GLTFLoader)return;reefAsk=1;
  loadRocks(T,'reef',s=>{reefAsk=2;
    for(const [x,z,w,i,ry] of [[-7,-14,3.5,1,.4],[5,-21,4.6,0,2.1],[-11,-29,3.1,5,3.6],[11,-36,5.2,2,5.0]]){
      const g=new T.Group();g.name='ReefRocks';g.position.set(x,0,z);g.add(placeRock(T,s,i,[0,-.12,0],w,ry));
      g.add(placeRock(T,s,i+3,[w*.62,-.30,w*.22],w*.42,ry+1.9,.08),placeRock(T,s,i+4,[-w*.50,-.36,w*.40],w*.34,ry+4.1,0,.10));
      const base=new T.Group();base.position.copy(g.position);base.add(placeRock(T,s,i+2,[w*.05,-w*.52-.42,w*.05],[w*1.65,w*1.15,w*1.65],ry+.8));
      reefRoot.add(g,base);W.fishingPhysics.addObject(g,atReef,'礁岩');
      for(const q of [g,base]){W.optics.add(q);W.submerged.add(q,{solid:true});}
    }
  },()=>{reefAsk=0;});
}
const hullCollider=W.fishingPhysics.addBox({x:-HX,y:-.8,z:HZ0},{x:HX,y:1.7,z:HZ1},()=>yacht.visible,'船體');
hullCollider.update=()=>{const b=hullCollider.boxes[0];b.min={x:-HX,y:-.8,z:HZ0};b.max={x:HX,y:yacht.userData.stations.fishing.deck,z:HZ1};b.frame={x:G.base.x,z:G.base.z,head:G.head};
};
/* ---------- 海豚 ---------- */
const dTex=gradTex([62,74,90],[214,220,226],.42);
const dMat=new T.MeshPhysicalMaterial({map:dTex,roughness:.35,clearcoat:.8,clearcoatRoughness:.2});
function makeDolphin(){ const g=new T.Group();
  const b=new T.Mesh(new T.SphereGeometry(1,24,16),dMat); b.scale.set(.2,.21,1); g.add(b);
  const sn=new T.Mesh(new T.CylinderGeometry(.03,.06,.22,10),dMat); sn.rotation.x=Math.PI/2; sn.position.set(0,-.04,1.02); g.add(sn);
  const fs=new T.Shape(); fs.moveTo(0,0); fs.quadraticCurveTo(.05,.28,-.18,.36); fs.quadraticCurveTo(-.1,.15,-.3,0); fs.lineTo(0,0);
  const fin=new T.Mesh(new T.ShapeGeometry(fs),dMat); fin.rotation.y=Math.PI/2; fin.position.set(0,.17,.1); g.add(fin);
  const fl=new T.Shape(); fl.moveTo(0,0); fl.quadraticCurveTo(.2,-.1,.38,-.22); fl.quadraticCurveTo(.15,-.18,0,-.08); fl.quadraticCurveTo(-.15,-.18,-.38,-.22); fl.quadraticCurveTo(-.2,-.1,0,0);
  const tail=new T.Mesh(new T.ShapeGeometry(fl),dMat); tail.rotation.x=-Math.PI/2; tail.position.set(0,0,-.92); g.add(tail);
  for(const s of [1,-1]){ const p=new T.Mesh(new T.SphereGeometry(1,10,6),dMat); p.scale.set(.16,.02,.07); p.position.set(s*.2,-.1,.35); p.rotation.y=s*.6; g.add(p); }
  g.scale.setScalar(1); g.visible=false; g.traverse(o=>{ o.frustumCulled=false; }); S.add(g); return g; }
const dolphins=[]; for(let i=0;i<(window.__GFX==='low'?7:12);i++) dolphins.push({g:makeDolphin(),ph:0,t:0,on:false});
if(window.__MDL) dolphins.forEach(o=>o.rig=window.__MDL.attach(o.g,'dolphin',{len:2.4,target:'+z',clip:'Swim',onLoad:()=>{W.optics.add(o.g);W.submerged.add(o.g,{solid:true});}}));

/* ---------- 鯨魚（座頭鯨） ---------- */
const wTex=gradTex([34,40,48],[180,186,190],.35);
const wMat=new T.MeshPhysicalMaterial({map:wTex,roughness:.55,clearcoat:.4,side:T.DoubleSide});
const whale=new T.Group(); whale.visible=false; whale.rotation.order='YXZ'; S.add(whale);
{ const b=new T.Mesh(new T.SphereGeometry(1,32,20),wMat); b.scale.set(1.6,1.5,7); whale.add(b);
  for(const s of [1,-1]){ const f=new T.Mesh(new T.SphereGeometry(1,12,8),wMat); f.scale.set(2.6,.12,.5); f.position.set(s*2.4,-.6,2.5); f.rotation.set(0,s*.5,s*-.3); whale.add(f); } }
// 座頭鯨（使用者提供側面、俯視設定圖生成）：模型原本頭朝上，載入後自動綁骨，再轉成水平、頭朝 +z
let whaleBounds=null;let whaleRig=null; const WP={};
let whaleLoaded=false; function loadWhale(){ if(whaleLoaded||!T.GLTFLoader) return; whaleLoaded=true;   // 鯨魚模型：第一次出海才下載
 new T.GLTFLoader().load('models/whale2.glb',g=>{ const o=g.scene; o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; if(m.material){ m.material.roughness=.46; m.material.metalness=0; m.material.envMapIntensity=.76; } } });
  o.updateMatrixWorld(true); const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); o.scale.setScalar(13/Math.max(sz.y,1e-6)); o.updateMatrixWorld(true);
  const b2=new T.Box3().setFromObject(o), c2=b2.getCenter(new T.Vector3()); o.position.set(-c2.x,-c2.y,-c2.z);
  const holder=new T.Group(); holder.add(o); holder.updateMatrixWorld(true); try{ whaleRig=autoRig(o,'tail'); }catch(e){ console.warn('whale rig',e); }
  // whale2's dorsal ridge is on -Z. Send the nose to +Z and
  // the pale undersides of the flippers down, not up through the surface.
  const turn=new T.Group();turn.rotation.x=Math.PI/2;turn.add(holder);
  whale.children.forEach(ch=>{ ch.visible=false; }); whale.add(turn); whale.userData.real=true;W.optics.add(whale);W.submerged.add(whale,{solid:true});whaleBounds=marineBodyBounds(T,whale); },undefined,()=>{ if(window.__MDL) window.__MDL.attach(whale,'whale',{len:13,target:'+z',onLoad:()=>{W.optics.add(whale);W.submerged.add(whale,{solid:true});whaleBounds=marineBodyBounds(T,whale);}}); }); }
/* 鯨魚的水花系統：水滴（受重力落回海面）、水霧（噴氣與落水後的白霧，飄散變淡）、海面泡沫圈（往外擴散） */
const dropTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(16,16,0,16,16,16); rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(.45,'rgba(240,248,255,.75)'); rg.addColorStop(1,'rgba(230,240,250,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
function partSys(N,size,opacity,grav,drag){ const pos=new Float32Array(N*3), vel=new Float32Array(N*3), life=new Float32Array(N); const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3));
  const m=new T.PointsMaterial({map:dropTex,size,transparent:true,opacity,depthWrite:false,color:0xf2f8ff}); const pts=new T.Points(g,m); pts.frustumCulled=false; S.add(pts); let head=0;
  pts.onAfterRender=()=>{m.size=size;};pts.onBeforeRender=(r)=>{const rt=r.getRenderTarget();m.size=size*(rt?rt.height/r.domElement.height:1);};
  for(let i=0;i<N;i++) pos[i*3+1]=-999;
  return {mat:m,emit(x,y,z,n,spd,up,spread,lf){ for(let k=0;k<n;k++){ const i=head; head=(head+1)%N; const a=Math.random()*6.283, r=Math.random()*spread;
      pos[i*3]=x+Math.cos(a)*r; pos[i*3+1]=y+Math.random()*.5; pos[i*3+2]=z+Math.sin(a)*r;
      const hs=spd*(.3+Math.random()*.7); vel[i*3]=Math.cos(a)*hs; vel[i*3+1]=up*(.55+Math.random()*.6); vel[i*3+2]=Math.sin(a)*hs; life[i]=lf*(.6+Math.random()*.6); } },
    tick(dt,wind){ let any=false; for(let i=0;i<N;i++){ if(life[i]<=0) continue; any=true; life[i]-=dt; vel[i*3+1]-=grav*dt; const dk=Math.exp(-drag*dt); vel[i*3]=vel[i*3]*dk+(wind||0)*dt; vel[i*3+2]*=dk; vel[i*3+1]*=grav>3?1:dk;
        pos[i*3]+=vel[i*3]*dt; pos[i*3+1]+=vel[i*3+1]*dt; pos[i*3+2]+=vel[i*3+2]*dt; if(life[i]<=0||pos[i*3+1]<-.3) { life[i]=0; pos[i*3+1]=-999; } }
      if(any) g.attributes.position.needsUpdate=true; pts.visible=any; } }; }
// 霧氣貼圖：不規則的雲絮（多個小團疊成），不是一顆顆圓球
const mistTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d');
  for(let i=0;i<14;i++){ const x=16+Math.random()*32, y=16+Math.random()*32, r=6+Math.random()*12, rg=g.createRadialGradient(x,y,0,x,y,r); rg.addColorStop(0,'rgba(255,255,255,.28)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.fillRect(0,0,64,64); }
  return new T.CanvasTexture(cv); })();
/* 水花：每個粒子是一小簇水珠和水絲（四種樣子、各自旋轉、越飛越散），不是一顆圓球 */
const sprayTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
  for(let q=0;q<4;q++){const ox=(q%2)*128,oy=(q>>1)*128;g.save();g.beginPath();g.rect(ox+1,oy+1,126,126);g.clip();
    const cx=ox+64,cy=oy+64;for(let i=0;i<5;i++){const x=cx+rand(-22,22),y=cy+rand(-22,22),r=rand(14,34),m=g.createRadialGradient(x,y,0,x,y,r);m.addColorStop(0,'rgba(255,255,255,.17)');m.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=m;g.fillRect(ox,oy,128,128);}
    g.strokeStyle='#fff';for(let i=0;i<9;i++){const a=rand(0,6.28),r=rand(6,26),l=rand(8,26),b=a+rand(-.5,.5);g.globalAlpha=rand(.2,.55);g.lineWidth=rand(.5,1.5);g.beginPath();g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);g.quadraticCurveTo(cx+Math.cos(a)*(r+l*.5),cy+Math.sin(a)*(r+l*.5),cx+Math.cos(b)*(r+l),cy+Math.sin(b)*(r+l));g.stroke();}
    g.fillStyle='#fff';for(let i=0;i<150;i++){const a=rand(0,6.28),r=56*Math.pow(Math.random(),.72);g.globalAlpha=rand(.35,1);g.beginPath();g.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,(.35+1.5*Math.pow(Math.random(),3))*(1.25-r/80),0,7);g.fill();}
    g.restore();}g.globalAlpha=1;return new T.CanvasTexture(cv);})();
function spraySys(N,grav,drag){
  const pos=new Float32Array(N*3),look=new Float32Array(N*4),vel=new Float32Array(N*3),life=new Float32Array(N),full=new Float32Array(N),base=new Float32Array(N),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aLook',new T.BufferAttribute(look,4));
  const m=new T.ShaderMaterial({uniforms:{map:{value:sprayTex},color:{value:new T.Color(1,1,1)},uScale:{value:800}},transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 aLook;uniform float uScale;varying vec4 l;void main(){l=aLook;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=aLook.y<.004?0.:max(1.5,aLook.x*uScale/max(-v.z,.1));}',
    fragmentShader:'uniform sampler2D map;uniform vec3 color;varying vec4 l;void main(){vec2 p=gl_PointCoord-.5;float c=cos(l.z),s=sin(l.z);p=mat2(c,s,-s,c)*p;if(max(abs(p.x),abs(p.y))>.49)discard;float a=texture2D(map,(p+.5+vec2(mod(l.w,2.),floor(l.w*.5)))*.5).a*l.y;if(a<.012)discard;gl_FragColor=vec4(color,a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});
  m.color=m.uniforms.color.value;const pts=new T.Points(g,m);pts.frustumCulled=false;pts.visible=false;S.add(pts);
  // 倒影是另一張小圖：粒子大小要照那張圖的高度算，不然水面上會映出一片片大圓盤
  pts.onBeforeRender=(r,s,cam)=>{const rt=r.getRenderTarget(),h=rt?rt.height:r.domElement.height;m.uniforms.uScale.value=h/2*Math.abs(cam.projectionMatrix.elements[5]);};let head=0;for(let i=0;i<N;i++)pos[i*3+1]=-999;
  return{mat:m,emit(x,y,z,n,spd,up,spread,lf,size=.85,dx=0,dz=0){n=Math.max(1,Math.round(n*(window.__effectBudget?.particleScale??1)));for(let k=0;k<n;k++){const i=head;head=(head+1)%N;const a=Math.random()*6.283,r=Math.random()*spread,hs=spd*(.3+Math.random()*.7),w=Math.random();
      pos[i*3]=x+Math.cos(a)*r;pos[i*3+1]=y+Math.random()*Math.min(.5,size*.4);pos[i*3+2]=z+Math.sin(a)*r;vel[i*3]=Math.cos(a)*hs+dx*(.4+.8*w);vel[i*3+1]=up*(.35+Math.random()*.85);vel[i*3+2]=Math.sin(a)*hs+dz*(.4+.8*w);
      full[i]=life[i]=lf*(.6+Math.random()*.6);base[i]=size*(.45+.95*Math.random());look[i*4+2]=Math.random()*6.283;look[i*4+3]=Math.floor(Math.random()*3.999);}},
    tick(dt,wind){let any=false;const dk=Math.exp(-drag*dt);for(let i=0;i<N;i++){if(life[i]<=0)continue;any=true;life[i]-=dt;vel[i*3+1]-=grav*dt;vel[i*3]=vel[i*3]*dk+(wind||0)*dt;vel[i*3+2]*=dk;
        pos[i*3]+=vel[i*3]*dt;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;const k=1-life[i]/full[i];
        if(life[i]<=0||pos[i*3+1]<-.35){life[i]=0;pos[i*3+1]=-999;look[i*4+1]=0;continue;}look[i*4]=base[i]*(.55+1.25*k);look[i*4+1]=Math.min(1,k*14)*Math.pow(1-k,1.15)*.95;}
      if(any){g.attributes.position.needsUpdate=true;g.attributes.aLook.needsUpdate=true;}pts.visible=any;}};
}
const SPRAY=spraySys(1800,9.8,.45), MIST=partSys(900,2.6,.16,1.2,.9); MIST.mat.map=mistTex; MIST.mat.needsUpdate=true;
const foamTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=256; const g=cv.getContext('2d');
  for(let i=0;i<900;i++){ const a=Math.random()*6.283, r=70+Math.random()*55*Math.random()+Math.random()*40, x=128+Math.cos(a)*r*.95, y=128+Math.sin(a)*r*.95, s2=1+Math.random()*4; g.fillStyle=`rgba(255,255,255,${.15+Math.random()*.5})`; g.beginPath(); g.arc(x,y,s2,0,7); g.fill(); }
  const rg=g.createRadialGradient(128,128,10,128,128,128); rg.addColorStop(0,'rgba(255,255,255,.35)'); rg.addColorStop(.6,'rgba(255,255,255,.12)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.fillRect(0,0,256,256); return new T.CanvasTexture(cv); })();
const foams=[]; for(let i=0;i<4;i++){ const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:foamTex,transparent:true,opacity:0,depthWrite:false,color:0xf4fbff})); m.visible=false; m.renderOrder=2; S.add(m); foams.push({m,t:9,dur:1,r0:1,r1:1}); }
if(W.reflHide){foams.forEach(f=>W.reflHide(f.m));}
function foam(x,z,r0,r1,dur){ const f=foams.find(q=>q.t>=q.dur)||foams[0]; Object.assign(f,{t:0,dur,r0,r1}); f.m.position.set(x,W.swell(x,z,G.t)+.02,z); f.m.rotation.y=Math.random()*6.28; f.m.visible=true; }
/* 海豚留下的白浪痕：順著游動方向拉長、慢慢散開。一次畫完，不管幾條都是一次繪製 */
const TRAIL=(()=>{const N=40,g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  const a=new T.InstancedBufferAttribute(new Float32Array(N*4),4),b=new T.InstancedBufferAttribute(new Float32Array(N*4),4);a.setUsage(T.DynamicDrawUsage);b.setUsage(T.DynamicDrawUsage);g.setAttribute('aAt',a);g.setAttribute('aBy',b);
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{map:{value:foamTex},uC:{value:new T.Color(1,1,1)}},transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 aAt,aBy;varying vec2 q;varying float k;void main(){q=uv;k=aAt.w;vec3 p=position;float c=cos(aBy.x),s=sin(aBy.x);vec2 e=vec2(p.x*aBy.z,p.z*aBy.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(aAt.x+e.x*c+e.y*s,aAt.y,aAt.z-e.x*s+e.y*c,1.);}',
    fragmentShader:'uniform sampler2D map;uniform vec3 uC;varying vec2 q;varying float k;void main(){vec4 t=texture2D(map,q);float a=t.a*k;if(a<.004)discard;gl_FragColor=vec4(uC*(.86+.14*t.r),a);}'}));
  m.frustumCulled=false;m.renderOrder=2;m.visible=false;m.name='pod-trail';S.add(m);return{m,a,b,N,list:Array.from({length:N},()=>({t:9,dur:1})),head:0};})();
function streak(x,z,v,len,wide,dur){const f=TRAIL.list[TRAIL.head=(TRAIL.head+1)%TRAIL.N];Object.assign(f,{x,z,yaw:Math.atan2(v.x,v.z)+rand(-.12,.12),len,wide,dur,t:0});}
function updTrail(dt){let any=0;TRAIL.list.forEach((f,i)=>{f.t+=dt;const k=f.t/f.dur;if(k>=1){TRAIL.a.setW(i,0);return;}any=1;const e=1-(1-k)*(1-k);TRAIL.a.setXYZW(i,f.x,W.swell(f.x,f.z,G.t)+.025,f.z,Math.min(1,f.t*9)*(1-k)**1.4*.85);TRAIL.b.setXYZW(i,f.yaw,f.len*(1+.55*e),f.wide*(.55+1.5*e),0);});
  TRAIL.m.visible=!!any;if(any){TRAIL.a.needsUpdate=TRAIL.b.needsUpdate=true;TRAIL.m.material.uniforms.uC.value.copy(SPRAY.mat.color);}}
let podSound=0;const d3=(v,a)=>v.x*Math.cos(a)-v.z*Math.sin(a);
function updFoam(dt){updTrail(dt); for(const f of foams){ if(f.t>=f.dur){ f.m.visible=false; continue; } f.t+=dt;f.m.position.y=W.swell(f.m.position.x,f.m.position.z,G.t)+.02; const k=f.t/f.dur, r=f.r0+(f.r1-f.r0)*(1-Math.pow(1-k,2)); f.m.scale.set(r*2,1,r*2); f.m.material.opacity=.9*(1-k); } }
// 噴氣：一道往上衝、被風吹斜、慢慢散開的白霧柱
function blow(x,z){const water=W.swell(x,z,G.t); for(let k=0;k<6;k++) setTimeout(()=>{ SPRAY.emit(x,water+.35,z,110,.55,13,.25,1.9); MIST.emit(x,water+.6+k*.6,z,26,.6,6.5,.35,3.6); },k*70); if(!c.Snd.world?.('blow',{x,y:1,z},{gain:.85,ref:16,max:320,rate:.82,echo:.8})) c.Snd.splash?.(.5,{x,z}); }
// 巨大落水：放射狀水牆、四散水滴、白霧、泡沫圈、海面漣漪、船身震動
function crash(x,z,big){ SPRAY.emit(x,.5,z,big?520:260,big?9:6,big?13:9,big?4:2.5,2.4); SPRAY.emit(x,.5,z,big?200:90,3,big?20:13,1.5,2.8);
  MIST.emit(x,.8,z,big?160:80,3.2,big?3.2:2,big?4:2.5,3.6); foam(x,z,big?3:2,big?22:12,big?9:6); foam(x,z,1,big?12:7,big?6:4);
  for(let i=0;i<3;i++) setTimeout(()=>W.addRipple(x,z,big?2.5:1.5),i*250);
  if(c.Snd.splash){ c.Snd.splash(big?2.6:1.6); if(big) setTimeout(()=>c.Snd.splash(1.8),180); }
  const d=Math.hypot(x-cw.x,z-cw.z); if(big&&d<80){ G.gShake=Math.max(G.gShake||0,1.6*(1-d/90)); if(navigator.vibrate) try{ navigator.vibrate([90,40,140]); }catch(e){} } }

/* ---------- 鯊魚背鰭 ---------- */
const sfMat=new T.MeshStandardMaterial({color:0x40464e,roughness:.45,side:T.DoubleSide});
const sfin=new T.Group();sfin.rotation.order="YXZ"; sfin.visible=false; S.add(sfin);
{ const s=new T.Shape(); s.moveTo(.35,0); s.quadraticCurveTo(.2,.45,-.15,.75); s.quadraticCurveTo(-.12,.35,-.4,0); s.lineTo(.35,0);

  const m=new T.Mesh(new T.ExtrudeGeometry(s,{depth:.04,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:2}),sfMat); m.rotation.y=Math.PI/2; m.position.y=-.1; sfin.add(m); m.scale.setScalar(1.3); }
let finRig=null;
if(window.__MDL){ finRig=window.__MDL.attach(sfin,'gwhite',{len:4.2,target:'+x',top:.34,clip:'Swim',onLoad:()=>{W.optics.add(sfin);W.submerged.add(sfin,{solid:true});}}); }

for(const root of [whale,sfin,...dolphins.map(o=>o.g)]){W.optics.add(root);W.submerged.add(root);}
/* ---------- 飛魚 ---------- */
const ffMat=new T.MeshPhysicalMaterial({map:gradTex([40,70,120],[230,236,240],.5),metalness:.6,roughness:.25,clearcoat:.6,side:T.DoubleSide});
const flyers=[]; for(let i=0;i<7;i++){ const g=new T.Group(); const b=new T.Mesh(new T.SphereGeometry(1,12,8),ffMat); b.scale.set(.05,.05,.2); g.add(b);
  for(const s of [1,-1]){ const w=new T.Mesh(new T.PlaneGeometry(.22,.12),ffMat); w.rotation.x=-Math.PI/2; w.position.set(s*.13,.01,.05); g.add(w); }
  g.visible=false;g.rotation.order='YXZ';S.add(g);
  flyers.push({g,t:0,on:false});
  if(window.__MDL)window.__MDL.attach(g,'flyfish',{len:.37,target:'+z',onLoad:()=>{
    W.optics.add(g);W.submerged.add(g);
  }});
}

/* ---------- 彩虹、鳥群、流星 ---------- */
const rainbow=createRainbow(T,W);
const birdMat=new T.MeshStandardMaterial({color:0x35322d,roughness:.9,side:T.DoubleSide});
const birdG=new T.BufferGeometry(); birdG.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.5,.08,-.15,-.05,0,-.05, 0,0,0,.5,.08,-.15,.05,0,-.05],3));
const flock=[]; for(let i=0;i<18;i++){ const m=new T.Mesh(birdG,birdMat); m.visible=false; m.scale.setScalar(1.6); S.add(m); flock.push(m); }
const gullRigs=flock.map((m,i)=>window.__MDL?.attach(m,'gull',{len:.39,target:'+z',speed:1.7+.24*Math.sin(i*7.4)}));
const metMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false});
const mets=[]; for(let i=0;i<6;i++){ const m=new T.Mesh(new T.PlaneGeometry(1,1),metMat.clone()); m.visible=false; m.renderOrder=4; S.add(m); mets.push({m,t:9}); }

/* ---------- 地點切換 ---------- */
let loc='lake';
function setLoc(l){ loc=l; G.loc=l; const sea=l==='sea', ice=l==='ice'; if(sea) loadWhale(); W.setSea(sea); if(W.setIce) W.setIce(ice); if(window.__MDL) window.__MDL.preload(l);
  S.children.forEach(o=>{ if(o.userData&&o.userData.lake) o.visible=l==='lake'; });
  if(window.__REAL&&window.__REAL.useSet) window.__REAL.useSet(l);
  yacht.visible=sea; endAll(); if(sea){ evT=6; forced='dolphin'; }
  if(sea){ c.save.seaTrips=(c.save.seaTrips||0)+1; c.persist(); } }

/* ---------- 美景事件 ---------- */
const ev={id:null,t:0,dur:0,shot:false,data:{}}; let evT=rand(20,40), lastRain=0, forced=null, lakeT=0;
const banner=$('scene');
/* 遠古巨獸（src/ancients.js）：借用這裡的鯨魚、水花與泡沫 */
const AN=createAncients(W,c,{crash,blow,foam,streak,SPRAY,MIST,hullClear,cw,sync(){},banner(name){tell(name,4500);},
  whale:{real:()=>!!whale.userData.real,show(v,reset){whale.visible=v;whale.scale.setScalar(reset||!v?1:.64);},at(x,y,z,yaw,pitch,roll){whale.position.set(x,y,z);whale.rotation.set(pitch,yaw,roll);},pose(t,tail,arch){whaleRig?.pose({t,tail,tailF:1,tailX:true,tailBend:0,arch,breathe:0});}},
  prey:{show(v){const g=flyers[0]?.g;if(g){g.visible=v;g.scale.setScalar(v?2.1:1);}},at(x,y,z,yaw,pitch,roll){const g=flyers[0]?.g;if(g){g.position.set(x,y,z);g.rotation.set(pitch,yaw,roll);}}}});
window.__ANC=AN;
const swellAll=(x,z,t)=>W.swell(x,z,t)+AN.lift(x,z,t);   // 船身另外吃到落水推過來的那圈湧浪
/* 海豚、鯨、鯊、飛魚需要開闊的水面：四周 45 公尺內有岩壁（海蝕洞、峰林水道、峽灣邊）就不出現 */
function roomy(){const w=window.__WON;if(!w||!w.siteAt)return true;const b=base();for(let a=0;a<6.28;a+=.785)for(const r of[12,28,45]){const x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r;if(w.siteAt(x,z)&&w.room(x,z)<2.5)return false;}return true;}
let roomAt=0,seeAt=0,lostT=0;
/* 這一幕現在看得到嗎：在洞裡、村裡、屋裡、水下，或那個方向被山壁擋住就不發生 */
const SEE=()=>window.__SENSE,sunAz=()=>{const s=W.U.uSunDisk.value;return Math.atan2(-s.x,-s.z);};
function visible(id){
  const E=SEE();if(!E)return true;if(E.away())return false;
  if(id==='meteor')return E.sees(E.heading(),.30);
  if(id==='golden')return E.sky()>.55&&E.clear(sunAz(),Math.max(.03,Math.asin(Math.max(0,W.U.uSunDisk.value.y))),160);
  if(id==='rainbow')return E.sees(sunAz()+Math.PI,.26);
  if(id==='flock')return E.sees(E.heading(),.28);
  return E.sky()>.55;
}
/* 鏡頭該對著哪裡：{ok 在畫面裡, turn 不在的話往哪邊轉} */
function aim(){
  const E=SEE();if(!E||!ev.id)return{ok:true,turn:''};const id=ev.id;
  if(id==='meteor'){const top=tv3.set(0,.62,.5).unproject(W.camera).sub(W.camera.getWorldPosition(cw)).normalize(),el=Math.asin(top.y);return el>.12&&E.sees(E.heading(),Math.min(el,.6))?{ok:true,turn:''}:{ok:false,turn:'上'};}
  if(id==='golden'){let d=sunAz()-E.heading();d=Math.atan2(Math.sin(d),Math.cos(d));return Math.abs(d)<1.25?{ok:true,turn:''}:{ok:false,turn:d>0?'左':'右'};}
  if(id==='rainbow'){let best=null;const a=sunAz()+Math.PI,el=Math.asin(W.U.uSunDisk.value.y);for(let k=-5;k<=5;k++){const w=k*.27,y=Math.cos(w)*.733-el;if(y<.03)continue;const f=E.frame(E.far(a+Math.sin(w)*.733/Math.max(.5,Math.cos(y)),y),0);if(f.ok)return f;if(k===0||!best)best=f;}return best||{ok:false,turn:'左'};}
  let at=null;
  if(id==='flock')at=tv3.copy(ev.data.o);
  else if(id==='dolphin'){let n=0;tv3.set(0,0,0);for(const o of dolphins)if(o.on){tv3.add(o.g.position);n++;}at=n?tv3.multiplyScalar(1/n).setY(.6):null;}
  else if(id==='whale')at=whale.visible?tv3.copy(whale.position):tv3.set(ev.data.p.x,2,ev.data.p.z);
  else if(id==='shark')at=tv3.copy(sfin.position);
  else if(id==='flyfish'){for(const f of flyers)if(f.g.visible){const r=E.frame(tv3.copy(f.g.position));if(r.ok)return r;at=tv3;}}
  else if(ANCIENT[id])at=AN.focus(tv3);
  return at?E.frame(at):{ok:true,turn:''};
}
let aimed={ok:true,turn:''};
function canEv(id,day,wx){
  if(ANCIENT[id])return false;   // 遠古巨獸另外抽，機率低得多
  if(/^(dolphin|flyfish|whale|shark)$/.test(id)&&!roomy())return false;
  if(!visible(id))return false;
  const sea=loc==='sea', p=c.period();
  if(id==='rainbow') return bowShows(W.U.uSunDisk.value.y)&&W.U.uSunVis.value>.2&&wx.c<.75&&(lastRain>0||wx.r>.04&&wx.r<.45);   // 要剛下過雨、太陽夠低、背後有陽光
  if(id==='flock') return (p==='day'||p==='dusk'||p==='dawn')&&wx.r<.3;
  if(id==='meteor') return p==='night'&&wx.c<.4;
  if(id==='golden') return (p==='dusk'||p==='dawn')&&wx.c<.5;
  if(id==='dolphin'||id==='flyfish') return sea&&day>.3&&wx.r<.6;
  if(id==='whale') return sea&&wx.r<.8;
  if(id==='shark') return sea;
  return false; }
function startEv(id){ Object.assign(ev,{id,t:0,shot:false,data:{}}); const b=base();
  // The yacht angler faces outboard. Sample the view once so the animals
  // cross the original field of view without turning with the camera.
  const view=W.camera.getWorldDirection(tv);
  const hd=Math.hypot(view.x,view.z)>.01?Math.atan2(-view.x,-view.z):G.head;
  if(id==='rainbow'){ ev.dur=75; }
  else if(id==='flock'){ ev.dur=28; const side=Math.random()<.5?1:-1, d=rand(80,140);
    ev.data={o:fwd(hd,new T.Vector3()).multiplyScalar(d).add(b).add(new T.Vector3(Math.cos(hd)*side*120,rand(28,45),-Math.sin(hd)*side*120)),v:new T.Vector3(-Math.cos(hd)*side*9,0,Math.sin(hd)*side*9)};
    flock.forEach((m,i)=>{
      const rank=Math.ceil(i/2),along=rank*2.15+rand(-.6,.6),cross=rank*(i%2?1:-1)*1.63+rand(-.65,.65);
      m.visible=true;m.userData.off=new T.Vector3(Math.cos(hd)*side*along+Math.sin(hd)*cross,rand(-1.5,1.5),-Math.sin(hd)*side*along+Math.cos(hd)*cross);
      m.userData.ph=rand(0,6.28);
    }); }
  else if(id==='meteor'){ ev.dur=40; }
  else if(id==='golden'){ ev.dur=40; }
  else if(id==='dolphin'){ ev.dur=26; const side=Math.random()<.5?1:-1, d=rand(18,32);
    ev.data={p:fwd(hd+side*.9,new T.Vector3()).multiplyScalar(d).add(b),v:fwd(hd-side*Math.PI/2,new T.Vector3()).multiplyScalar(6)};
    const pod=podLayout(dolphins.length);
    dolphins.forEach((o,i)=>{
      const q=pod[i];Object.assign(o,q);
      o.off=new T.Vector3(Math.cos(hd)*q.front*Math.sign(d3(ev.data.v,hd))+Math.sin(hd)*q.across,0,-Math.sin(hd)*q.front*Math.sign(d3(ev.data.v,hd))+Math.cos(hd)*q.across);
      o.on=true;o.height=undefined;if(o.rig)o.rig.bend=z=>podBend(o,o.t,z,6);
    }); }
  else if(id==='whale'){ ev.dur=34; const a=hd+rand(-.35,.35), p=fwd(a,new T.Vector3()).multiplyScalar(rand(28,38)).add(b), dir=a+Math.PI/2*(Math.random()<.5?1:-1); ev.data={p,dir,stage:0}; }
  else if(id==='shark'){ ev.dur=22; ev.data={a:rand(0,6.28),r:rand(9,15)}; sfin.visible=true; }
  else if(id==='flyfish'){ ev.dur=8; flyers.forEach(f=>{ f.on=true; f.t=-rand(0,4); f.p=fwd(hd+rand(-.6,.6),new T.Vector3()).multiplyScalar(rand(8,20)).add(b); f.a=hd+rand(-1.5,1.5); }); }
  else if(ANCIENT[id]){ev.dur=AN.start(id);if(!ev.dur){ev.id=null;return;}}
  tell(SCENES[id==='mosa'?'whale':id],3500);}
let title='',said='';
function tell(name,ms){title=name;said='';banner.classList.remove('mini');clearTimeout(banner._t);banner._t=setTimeout(()=>banner.classList.add('mini'),ms);hint();}
/* 每 0.3 秒看一次：東西在畫面裡才亮相機、才說「按 📷」；不在就說往哪邊看。面板打開、正在說話時整條收起來 */
function hint(){
  if(!ev.id)return;const E=SEE(),off=!!E?.busy();aimed=aim();const t=ev.shot?'已收錄 ✓':aimed.ok?'按 📷 拍下來':aimed.turn==='上'?'抬頭看':aimed.turn==='下'?'往下看':'往'+aimed.turn+'邊看';
  banner.classList.toggle('hidden',off);$('bCam').classList.toggle('pulse',!off&&aimed.ok&&!ev.shot);
  if(title+t!==said){said=title+t;banner.innerHTML=(ev.shot?'📸 ':'✨ ')+title+'<small>'+t+'</small>';}
}
function endAll(){ ev.id=null; AN.end(); banner.classList.add('hidden'); $('bCam').classList.remove('pulse'); rainbow.update(0); flock.forEach(m=>m.visible=false); dolphins.forEach(o=>{ o.on=false; o.g.visible=false; });
  whale.visible=false; if(!chase) sfin.visible=false; flyers.forEach(f=>{ f.on=false; f.g.visible=false; }); mets.forEach(m=>m.m.visible=false); }
function updEv(dt,t,wx,day){
  if(c.G&&c.G.state==='home'){ if(ev.id) endAll(); return; }   // 在小屋裡不會發生、也不會提示外面的事件
  W.camera.getWorldPosition(cw);const sprayLight=Math.max(.08,Math.min(1,W.info.light));SPRAY.mat.color.setRGB(.75*sprayLight,.86*sprayLight,sprayLight);MIST.mat.color.copy(SPRAY.mat.color);for(const f of foams)f.m.material.color.copy(SPRAY.mat.color); SPRAY.tick(dt,0); MIST.tick(dt,1.2); updFoam(dt); AN.tick(dt);
  if(!ev.id){ evT-=dt; if(evT<=0){ evT=loc==='sea'?rand(30,60):rand(45,90); if(c.underwater()) return; if(SEE()&&(SEE().away()||SEE().busy())){evT=6;return;}   /* 正在說話、逛村子、開著面板：等一下再說 */
      { const a=AN.asked(day,wx)||AN.pick(day,wx); if(a){ startEv(a); if(ev.id) return; } }
      if(forced&&canEv(forced,day,wx)){ startEv(forced); forced=null; return; } forced=null;
      const ids=Object.keys(SCENES).filter(id=>canEv(id,day,wx)); if(ids.length) startEv(ids[Math.floor(Math.random()*ids.length)]); } return; }
  if((roomAt-=dt)<0){roomAt=.6;if(/^(dolphin|flyfish|whale|shark)$/.test(ev.id)&&!roomy()){endAll();return;}}   // 船開進洞裡或水道，海豚就留在外海
  if((seeAt-=dt)<0){seeAt=.3;const E=SEE();if(E){const gone=E.away()||E.sky()<.45||/^(meteor|golden|rainbow)$/.test(ev.id)&&!E.busy()&&!visible(ev.id);lostT=gone?lostT+.3:0;if(lostT>1.1){lostT=0;endAll();return;}}hint();}
  ev.t+=dt; const k=ev.t/ev.dur, d=ev.data;
  if(ANCIENT[ev.id])AN.update(ev.t,dt);
  else if(ev.id==='rainbow'){ if(!rainbow.update(sstep(0,.12,k)*(1-sstep(.84,1,k))*(1-.8*wx.c))&&k>.02){endAll();return;} }
  else if(ev.id==='flock'){
    d.o.addScaledVector(d.v,dt);
    flock.forEach((m,i)=>{
      const phase=t*.85+m.userData.ph,lift=Math.sin(phase),gust=Math.sin(t*.67+i*.21);
      m.position.copy(d.o).add(m.userData.off);
      m.position.y+=.63*lift+1.4*gust;
      m.lookAt(tv.copy(m.position).add(d.v).setY(m.position.y+.54*Math.cos(phase)+.94*Math.cos(t*.67+i*.21)));
      m.rotateZ(.12*gust+.13*lift);
      if(gullRigs[i])gullRigs[i].tempo=.87+.29*lift;
      if(!m.userData.real)m.scale.y=1.6*Math.sin(t*10+m.userData.ph);
    });
  }
  else if(ev.id==='meteor'){ if(window.__SKY&&Math.random()<dt*2.6) window.__SKY.spawn(Math.random()<.12); }
  else if(ev.id==='dolphin'){
    d.p.addScaledVector(d.v,dt);const hx=d.v.x/6,hz=d.v.z/6;let heard=0;
    for(const o of dolphins){
      if(!o.on)continue;
      const g=o.g,previous=o.height;
      o.t+=dt;const [h,vy]=podHeight(o,o.t);o.height=h;
      const drift=.34*Math.sin(.55*o.t+o.group),bank=.05*Math.cos(.55*o.t+o.group);
      tv.copy(d.p).add(o.off);tv.x+=drift*hz;tv.z-=drift*hx;
      const water=W.swell(tv.x,tv.z,t);
      g.position.set(tv.x,water+h,tv.z);
      hullClear(g.position,1.4);g.visible=true;const p=g.position;
      g.rotation.set(-Math.atan2(vy,6),Math.atan2(d.v.x,d.v.z)+bank,-bank*1.6,'YXZ');
      if(o.rig)o.rig.tempo=h<-.3?1.5:.7;
      // 身體有一段正穿過水面：沿著那一段一直帶起水膜與細沫
      const near=p.distanceToSquared(cw),reach=Math.min(1,Math.abs(h)/.42);
      if(reach<1&&near<3600&&Math.random()<dt*(o.kind==='roll'?16:34)){const z=(vy>0?-1:1)*(1-reach)*.9+rand(-.5,.5);SPRAY.emit(p.x+hx*z,water+.03,p.z+hz*z,o.kind==='roll'?1:3,.45,.9+.7*Math.abs(vy)/3,.16,.62,o.kind==='roll'?.34:.52,hx*1.6,hz*1.6);}
      const up=previous!==undefined&&previous<-.12&&h>=-.12,down=previous!==undefined&&previous>=-.12&&h<-.12;
      if(up){
        // 頭一出水先呼氣：一小團霧
        const q=.85;MIST.emit(p.x+hx*q,water+.32,p.z+hz*q,9,.35,1.7,.10,.9);
        P.splash(p.x+hx*.9,water,p.z+hz*.9,o.kind==='roll'?6:14,o.kind==='roll'?.38:.62,hx,hz);SPRAY.emit(p.x+hx*.7,water+.03,p.z+hz*.7,o.kind==='roll'?4:13,.6,o.kind==='roll'?1:1.9,.16,.7,o.kind==='roll'?.36:.55,hx*2.6,hz*2.6);
        streak(p.x+hx*.3,p.z+hz*.3,d.v,o.kind==='roll'?1.5:2.3,o.kind==='roll'?.55:.95,2.4);W.addRipple(p.x,p.z,.24);
      }
      if(down){
        const big=o.kind==='high'?1.7:o.kind==='leap'?1:.4;
        P.splash(p.x+hx*.7,water,p.z+hz*.7,Math.round(20*big),.55+.42*big,hx,hz);SPRAY.emit(p.x+hx*.6,water+.03,p.z+hz*.6,Math.round(17*big),1.05,1.7+1.2*big,.26,.85,.62,hx*2.2,hz*2.2);
        streak(p.x+hx*.7,p.z+hz*.7,d.v,1.9+.9*big,.9+.5*big,3.1);W.addRipple(p.x+hx*.7,p.z+hz*.7,.26+.26*big);
        if(near<900&&(podSound-=1)<0&&!heard++){podSound=2;c.Snd.splash(.32+.22*big,p);if(Math.random()<.6)c.Snd.world?.('blow',{x:p.x,y:.3,z:p.z},{gain:.26,ref:7,rate:1.5,gap:.5});}
      }
    }
  }
  else if(ev.id==='whale'){ const p=d.p, tt=ev.t, dx=Math.sin(d.dir), dz=Math.cos(d.dir), at=(k)=>tv2.set(p.x+dx*k,0,p.z+dz*k);
    // Integrate phase rather than multiplying the absolute clock by
    // each new cadence, which would snap the flukes between stroke poses.
    if(whaleRig){
      const pulse=sstep(13.4,16.4,tt)*(1-sstep(16.6,17.9,tt));
      const sound=sstep(23.8,26.2,tt)*(1-sstep(26.3,28.4,tt));
      d.beat=(d.beat||0)+dt*(1.34+2.5*pulse+.6*sound);
      whaleRig.pose({t:d.beat,tail:.11+.18*pulse,tailF:1,tailX:true,
        tailBend:-.11*sound,arch:-.15*pulse+.19*sstep(17,18.1,tt)*(1-sstep(18.2,19.5,tt)),breathe:0});
    }
    // 1. 兩次換氣：背脊浮出水面、噴起高高的白霧柱
    if(tt>3&&d.stage===0){ d.stage=1; const q=whale.localToWorld(new T.Vector3(0,0,4)); blow(q.x,q.z); foam(q.x,q.z,1,5,4); }
    if(tt>9.3&&d.stage===1){ d.stage=2; const q=whale.localToWorld(new T.Vector3(0,0,4)); blow(q.x,q.z); foam(q.x,q.z,1,5,4); }
    if(tt<13){ const seg=tt<6.5?(tt-.8)/5.7:(tt-6.8)/5.7, q=at(tt<6.5?-10+tt*1.1:-4+(tt-6.8)*1.1), up=Math.sin(Math.max(0,Math.min(1,seg))*Math.PI);
      whale.visible=seg>0&&seg<1; const bounds=whaleBounds||(whaleBounds=marineBodyBounds(T,whale)),water=W.swell(q.x,q.z,t);whale.position.set(q.x,water-bounds.max.y-.4+((bounds.max.y-bounds.min.y)*.22+.4)*up,q.z); whale.rotation.set(.08-.16*seg,d.dir,0); if(whale.visible&&Math.random()<dt*12) SPRAY.emit(q.x,water,q.z,6,1.5,1.2,3,1); }
    // 2. 海面下翻起白浪：要躍出水面了（鏡頭自動轉過去）
    const bp=at(8);
    if(tt>13.5&&d.stage===2){ d.stage=3; whale.visible=false; if(window.__FACE) window.__FACE(new T.Vector3(bp.x,3,bp.z),{dur:6,pitch:.12}); foam(bp.x,bp.z,1,7,5); if(c.toast&&!SEE()?.busy()) c.toast('🐋 鯨魚要躍出水面了！','good',2200); }
    if(tt>13.5&&tt<16) { if(Math.random()<dt*24) SPRAY.emit(bp.x,W.swell(bp.x,bp.z,t),bp.z,8,2,2.5,3,1); }
    // 3. 躍身擊浪：幾乎整隻衝出海面、在空中翻身、側身重重砸回海裡
    if(tt>16&&tt<20.2){ const q=(tt-16)/3.6, qq=Math.min(1,q), y=-9+4*12*qq*(1-qq)+ (q>1?-(q-1)*20:0), fw=6*qq;
      whale.visible=true; whale.position.set(bp.x+dx*fw,W.swell(bp.x+dx*fw,bp.z+dz*fw,t)+y,bp.z+dz*fw); whale.rotation.order='YXZ'; whale.rotation.set(-1.45+1.9*qq,d.dir,1.5*sstep(.2,1,qq));
      if(q>.066&&d.stage===3){ d.stage=4; crash(bp.x,bp.z,false); }
      if(qq>.066&&qq<.6&&Math.random()<dt*34) SPRAY.emit(whale.position.x+(Math.random()-.5)*2,Math.max(.5,whale.position.y+(Math.random()-.5)*8),whale.position.z+(Math.random()-.5)*2,10,1.6,1,1.6,1.6);
      if(q>.72&&d.stage===4){ d.stage=5; const cp=tv3.set(bp.x+dx*4.5,0,bp.z+dz*4.5); crash(cp.x,cp.z,true); } }
    else if(tt>=20.2&&tt<23) whale.visible=false;
    // Continue using the articulated whale throughout the terminal dive.
    if(tt>21.8&&tt<31.5){
      const bounds=whaleBounds||(whaleBounds=marineBodyBounds(T,whale));
      soundWhale(WP,tt,bounds.max.y-bounds.min.y,bounds.max.y);
      const q=at(WP.distance),water=W.swell(q.x,q.z,t);
      whale.visible=true;whale.rotation.set(WP.pitch,d.dir,.045*Math.sin(tt));
      whale.position.set(q.x,water+WP.level,q.z);
      if(tt>=23.65&&d.stage===5){
        d.stage=6;const head=whale.localToWorld(new T.Vector3(0,0,4));blow(head.x,head.z);
      }
      if(tt>25){
        const tail=whale.localToWorld(tv3.set(0,0,-5.8));
        if(tail.y>water&&Math.random()<dt*18)SPRAY.emit(tail.x,tail.y-.2,tail.z,6,.65,.4,1.5,1.25);
        if(tt>27&&tail.y<water&&d.stage===6){
          d.stage=7;W.addRipple(tail.x,tail.z,1.2);foam(tail.x,tail.z,1,5,3);c.Snd.splash(.9,tail);
        }
      }
    }else if(tt>=31.5)whale.visible=false;
  }
  else if(ev.id==='shark'&&!chase){
    const b=base(),angle=d.a+.22*ev.t,r=d.r+.58*Math.sin(.78*ev.t);
    sfin.position.set(b.x+Math.cos(angle)*r,0,b.z+Math.sin(angle)*r);
    sfin.position.y=W.swell(sfin.position.x,sfin.position.z,t)-.12+.09*Math.sin(1.3*ev.t);
    hullClear(sfin.position,.6);
    // The attached shark faces +X. Aim at the tangent of its path.
    sfin.rotation.set(-.084,-angle-Math.PI*.5+Math.atan2(.452*Math.cos(.78*ev.t),.22*r),.024*Math.sin(ev.t));
    if(finRig)finRig.tempo=.82+.18*Math.cos(ev.t*.78);
    sfin.visible=true;
    if(Math.random()<dt*3)AT.ring(sfin.position.x,sfin.position.z,.35);
  }
  else if(ev.id==='flyfish'){
    for(const f of flyers){
      if(!f.on)continue;
      const prev=f.t;
      f.t+=dt;
      if(f.t<0){f.g.visible=false;continue;}
      const q=Math.min(1,f.t/1.4);
      const x=f.p.x-Math.sin(f.a)*12*q,z=f.p.z-Math.cos(f.a)*12*q,h=W.swell(x,z,t);
      if(prev<0)P.splash(f.p.x,h,f.p.z,4,.3);
      // Glide, bank, then fold down towards the next crest.
      const lift=3.1*q*(1-q)*(1.19-.42*q);
      const slope=3.1*(1.19-3.22*q+1.26*q*q)/12;
      f.g.position.set(x,h+lift-.04,z);hullClear(f.g.position,.4);
      f.g.rotation.set(-Math.atan(slope),f.a+Math.PI,.21*Math.sin(q*5+f.a));
      f.g.visible=q<1;
      if(q===1){f.t=-rand(.5,2.5);P.splash(x,h,z,6,.4);W.addRipple(x,z,.14);f.p.set(x,0,z);}
    }
  }
  if(ev.t>=ev.dur) endAll();
}
/* ---------- 鯊魚搶魚（出海時） ---------- */
let chase=null, stolenF=false;
function onHook(fd,get){ chase=null; stolenF=false; lure={fd,get,t:0,ok:threatWants(fd,{easy:!!window.__ASSIST?.active?.(),repel:!!(window.__ECO&&window.__ECO.fxOn('repel')),loc})}; }
let lure=null;
function updChase(dt){
  /* 還沒引來：搏鬥拖過安全時間，才開始有機會被注意到 */
  if(!chase){ if(!lure||!lure.ok||loc!=='sea'||G.state!=='fight') return; lure.t+=dt; if(Math.random()>=threatChance('sea',lure.t,dt,{big:lure.fd.w>12,rank:window.__TAL?window.__TAL.rank('sea'):0})) return;
    const f=lure.get(),b=base(),a=Math.atan2(f.x-b.x,f.z-b.z)+rand(-.9,.9),d=THREAT.sea.from; lure.ok=false; chase={get:lure.get,t:0,p:new T.Vector3(f.x+Math.sin(a)*d,0,f.z+Math.cos(a)*d)};
    const w=window.__WON; if(w?.siteAt?.(chase.p.x,chase.p.z)&&w.room(chase.p.x,chase.p.z)<2){ chase=null; return; }   // 那裡是岩壁就不來了
    sfin.visible=true; c.toast('⚠️ 拖太久了，鯊魚被引過來了！快把魚拉上來','bad',3200); c.vib([60,60,60]); return; }
  chase.t+=dt;
  const f=chase.get(); tv.subVectors(f,chase.p); tv.y=0; const d=tv.length(); tv.normalize(); chase.p.addScaledVector(tv,Math.min(d,(d>9?THREAT.sea.speed:1.5)*dt)); hullClear(chase.p,.6);
  sfin.position.copy(chase.p);sfin.position.y=W.swell(sfin.position.x,sfin.position.z,G.t); sfin.rotation.set(0,Math.atan2(tv.x,tv.z)-Math.PI/2,.044*Math.sin(2*G.t));if(finRig)finRig.tempo=1.35; if(Math.random()<dt*4) AT.ring(chase.p.x,chase.p.z,.4);
  if(!chase.q&&d<9){ chase.q=true; const back=tv.clone(); if(window.__KK) window.__KK.offerDodge(()=>{ if(chase) chase.p.addScaledVector(back,-12); if(G.f) G.f.d=Math.max(2.8,G.f.d-3); }); }
  if(d<1.2){ chase=null; sfin.visible=false; if(window.__KK) window.__KK.snatch(f.clone(),()=>{ stolenF=true; }); else stolenF=true; } }
function endChase(){ chase=null; lure=null; if(ev.id!=='shark') sfin.visible=false; }

/* ---------- 拍照收集 ---------- */
const photoReceipts=new WeakSet();
function photoTarget(scope){return{scene:scope,event:(scope==='sea'||scope==='lake')&&ev.id?{id:ev.id,state:ev.data,aim:aim()}:null,ghost:window.__GHOST?.photoTarget?.()||false};}
function recordPhoto(scene,target=photoTarget(scene)){
 if(scene!=='sea'&&scene!=='lake')return null;
 if(window.__GHOST?.onPhoto?.(target.ghost))c.toast('……照片裡好像多了什麼','warn',2400);
 const shot=target.event;if(!shot||!SCENES[shot.id])return null;
 if(shot.aim&&!shot.aim.ok){const w=shot.aim.turn;c.toast('這張沒拍到'+SCENES[shot.id]+(w==='上'?'，抬頭再拍一次':w==='下'?'，往下看再拍一次':w?'，往'+w+'邊轉再拍一次':''),'warn',2600);return{message:'這張沒拍到'+SCENES[shot.id]};}
 const sv=c.save;sv.scenes=sv.scenes||{};
 if(photoReceipts.has(shot.state)){if(window.__STORY)window.__STORY.onScene(shot.id);return{message:'已收錄：'+SCENES[shot.id]};}
 photoReceipts.add(shot.state);const first=!sv.scenes[shot.id];sv.scenes[shot.id]=(sv.scenes[shot.id]||0)+1;
 const rw=first?1000:200;sv.coins+=rw;c.persist();c.setCoins();
 if(ev.data===shot.state&&ev.id===shot.id){ev.shot=true;hint();}
 if(window.__STORY)window.__STORY.onScene(shot.id);
 c.Snd.coin();c.toast((first?'📸 新美景收錄：':'📸 美景照片：')+SCENES[shot.id]+'　🪙'+rw,'good',2400);
 return{message:'已收錄：'+SCENES[shot.id]+'　🪙'+rw};
}

let marineWakeT=0;
function update(dt,t){
  reefRoot.visible=atReef();if(reefRoot.visible)askReef();
  const wx=c.wx(), day=W.info.day;
  if(wx.r>.4) lastRain=60; else lastRain=Math.max(0,lastRain-dt);
  updEv(dt,t,wx,day); updChase(dt);
  if((marineWakeT-=dt)<=0){marineWakeT=.45;for(const root of [whale,sfin,...dolphins.map(o=>o.g)]){if(!root.visible)continue;const water=W.swell(root.position.x,root.position.z,t),b=marineBodyBounds(T,root).applyMatrix4(root.matrixWorld);if(b.min.y<water&&b.max.y>water){W.addRipple(root.position.x,root.position.z,root===whale?1.2:.35);foam(root.position.x,root.position.z,root===whale?1.8:.3,root===whale?3.5:.9,1.5);}}}
  lakeT-=dt; if(lakeT<=0){ lakeT=.25; const sea=(G.loc||loc)!=='lake'; S.children.forEach(o=>{ if(o.userData&&o.userData.lake){ const want=!sea&&(!W.caveDeep||!!o.userData.cave); if(o.visible!==want) o.visible=want; } }); }
  if(yacht.visible){
    const b=base(),v=G.boatV||0,k=Math.min(1,Math.abs(v)/22),plane=k*k*(3-2*k);
    const motion=hullMotion(yacht.userData.buoyancy??={},swellAll,b.x,b.z,G.head,t,dt,plane,false);
    setScoutTrim(yacht,b,motion,G.head,G.boatW,k,plane);
    if(yacht.userData.hull&&!yacht.userData.deckMasked){
      maskYachtDeck(T,yacht);
      scoutLighting=createHullLighting(T,yacht,yacht,true);
    }
    scoutLighting?.(G.boatExterior,Math.max(W.caveDark||0,Math.min(1,W.U.uNight.value*2)));
    const hull=yacht.userData.hull||fallbackHull;
    let slamK=0;
    if(motion.impact>.15&&!motion.hit){
      motion.hit=true;
      slamK=motion.impact;
    }else if(motion.impact<.06)motion.hit=false;
    scoutWake.on=loc==='sea';scoutWake.x=b.x;scoutWake.z=b.z;
    scoutWake.y=yacht.position.y;scoutWake.pitch=yacht.rotation.x;scoutWake.roll=yacht.rotation.z;
    scoutWake.head=G.head;scoutWake.speed=v;scoutWake.turn=G.boatW;scoutWake.throttle=G.boatDrive;
    scoutWake.bow=hull.bow;scoutWake.stern=hull.stern;scoutWake.beam=hull.beam;
    scoutWake.deckBow=hull.deckBow;scoutWake.deckMain=hull.deckMain;scoutWake.slam=slamK;
    WAKE.update(dt,t,scoutWake);
    skipper.update({boat:yacht,yacht:true,crew:!!G.crewReal,visible:G.boatExterior,dt,time:t,speed:v,turn:G.boatW,
      day:W.U.uDay.value,exposure:W.renderer.toneMappingExposure});
    const station=yacht.userData.stations[G.boatStation==='helm'?'helm':'fishing'],pose=yachtAnglerPose(T,yacht,station);G.angler=G.angler||new T.Vector3();G.angler.copy(pose.position);G.fishingYaw=pose.yaw;W.player.position.copy(pose.position);
  }else{if(yacht.userData.buoyancy)yacht.userData.buoyancy.ready=false;G.angler=null;G.fishingYaw=0;
    const rowing=loc==='lake'&&SPOTS[G.spot]?.kayak;
    WAKE.update(dt,t,rowing?W.skiffWake:null);
  }
}
return {hunting:()=>chase?Math.hypot(chase.get().x-chase.p.x,chase.get().z-chase.p.z):-1,event:()=>ev.id,crew:skipper.pose,reefReady:()=>!atReef()||reefAsk===2,gulls:()=>ev.id==='flock'?flock.filter(m=>m.visible):[],yacht,recordPhoto,photoTarget,hullClear,hullOut,hullDims:()=>({HX,HZ0,HZ1}),setLoc,update,onHook,endChase,stolen:()=>{ const v=stolenF; stolenF=false; return v; },loc:()=>loc};
}
