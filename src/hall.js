/* ===== 標本館：大型標本照真實大小展示的獨立大廳 =====
   小屋天花板只有 2.9 公尺，大白鯊、旗魚這類掛不下。這裡是一座 9 公尺高、長廊式的木造大廳：
   一公尺以上的標本照真實長度，橫向用雙鋼索、直立用展座，左右兩排沿著中央走道排開，下面立一塊名牌。
   廳內明暗與接觸陰影於佈展時計算，靜態模型沿用原始細節，重複擺設依視錐決定繪製數量。
   操作：拖曳轉頭；「◀ ▶」在標本之間移動，鏡頭會滑到那一隻前面 */
function createTrophyHall(W){
'use strict';
const T=THREE, R=W.renderer, scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.05,200);
scene.background=new T.Color(0x14100c); scene.fog=new T.Fog(0x14100c,30,90);
const HW=8, HH=9;   // 半寬、高
let built=false, on=false, len=40, items=[], idx=0, sig='', yaw=0, pitch=0, yawT=0, pitchT=0, camZ=0, camZT=0, camX=0, camXT=0;
const tl=new T.TextureLoader();
const roomG=new T.Group(), fishG=new T.Group(); scene.add(roomG,fishG);
const materials=new Set(), maps=new Set(), solids=new Set();
let revision=0, pending=[], focusTimer, aim=-1, distanceFov=0, retryAt=0;
function owned(m){ materials.add(m); return m; }
function cleanup(){
  // Only free resources owned by the old layout. Cached GLBs and fish maps
  // also serve the cabin / live fish and must survive a collection change.
  for(const root of [roomG,fishG,decoG]){
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.isSprite){maps.add(o.material.map);materials.add(o.material);}
      if(o.isMesh&&!o.userData.hallProp)solids.add(o.geometry);
    });
    root.clear();
  }
  for(const set of [solids,materials,maps]){for(const r of set)r.dispose();set.clear();}
  tagList.length=0;pending.length=0;propGroups.clear();revision++;
}
function texture(path,rx=1,ry=1,srgb=true){
  const t=tl.load(path);maps.add(t);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);
  t.anisotropy=8;if(srgb)t.encoding=T.sRGBEncoding;return t;
}
function pbr(name,rx,ry,extra){
  const map=(f,s)=>texture('models/home/'+name+'_'+f+'.jpg',rx,ry,s);
  const m=owned(new T.MeshStandardMaterial({map:map('diff',true),normalMap:map('nor',false),
    roughnessMap:map('rough',false),roughness:1,metalness:0,...extra}));
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\n roughnessFactor = max(0.59, roughnessFactor);');};
  return m;
}
function box(parts,mat,w,h,d,x,y,z,rz=0){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.z=rz;parts.push(mesh);
}
function batch(parts,root){
  const out=mergeMeshesByMaterial(T,parts);
  for(const m of parts)m.geometry.dispose();
  for(const m of out)root.add(m);
}
// Bake light pools, ceiling falloff and occlusion into the static room.
// Cost depends on surface area only at layout time. No per-fish light loop
// or shader recompilation when a model finishes loading.
function surface(w,h,mat,x,y,z,rx,ry,shade){
  const geo=new T.PlaneGeometry(w,h,Math.ceil(w*4),Math.ceil(h*4));
  geo.rotateX(rx);geo.rotateY(ry);geo.translate(x,y,z);
  const p=geo.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const v=shade(p.getX(i),p.getY(i),p.getZ(i));
    c[3*i]=v;c[3*i+1]=v*.94;c[3*i+2]=v*.86;
  }
  geo.setAttribute('color',new T.BufferAttribute(c,3));mat.vertexColors=true;
  roomG.add(new T.Mesh(geo,mat));
}
function carpet(){
  // Woven crimson runner, double selvedge and a small diamond braid.
  const cv=document.createElement('canvas');cv.width=cv.height=512;
  const g=cv.getContext('2d');g.fillStyle='#93363a';g.fillRect(0,0,512,512);
  for(const side of [0,1]){
    g.save();if(side){g.translate(512,0);g.scale(-1,1);}
    for(const [x,w,col] of [[0,47,'#58171d'],[7,31,'#793026'],[4,3,'#bd8545'],[39,3,'#dfa861'],[50,2,'#c99154']]){
      g.fillStyle=col;g.fillRect(x,0,w,512);
    }
    g.strokeStyle='#dfa861';g.lineWidth=2;
    for(let y=0;y<512;y+=32){
      g.beginPath();g.moveTo(22,y);g.lineTo(35,y+16);g.lineTo(22,y+32);g.lineTo(9,y+16);g.closePath();g.stroke();
      g.fillStyle='#b78445';g.fillRect(19,y+13,6,6);
    }
    g.restore();
  }
  g.fillStyle='rgba(35,9,7,.18)';
  for(let i=0;i<512;i+=4){g.fillRect(0,i,512,1);g.fillRect(i,0,1,512);}
  const t=new T.CanvasTexture(cv);maps.add(t);t.encoding=T.sRGBEncoding;t.anisotropy=8;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1,(len+4)/2.2);
  return owned(new T.MeshStandardMaterial({color:0x9d8881,map:t,roughness:1,bumpScale:.002,
    bumpMap:texture('models/home/fabric_pattern_07_Diffuse.jpg',1,(len+4)/2.2,false)}));
}
function buildRoom(){
  const L=len+8,mid=2-len/2,floorM=pbr('wood_floor_deck',HW*2/2.2,L/2.2),wallM=pbr('wood_plank_wall',L/2.6,HH/2.6),
    endM=pbr('wood_plank_wall',HW*2/2.6,HH/2.6),ceilM=pbr('roof_planks',HW*2/3,L/3),beamM=pbr('dark_wood',4,.25);
  const trim=owned(new T.MeshStandardMaterial({color:0x916332,roughness:.41,metalness:.38})), parts=[];
  const pool=(z,period)=>Math.pow(.5+.5*Math.cos(2*Math.PI*z/period),3);
  // Limit each floor sample to nearby displays, even in a long collection.
  const zones=new Map(),empty=[];
  for(const it of items){
    const span=2.8*(.8+.54*it.rec.L);
    for(let j=Math.floor(it.z-span);j<=Math.floor(it.z+span);j++){
      if(!zones.has(j))zones.set(j,[]);
      zones.get(j).push(it);
    }
  }
  const ground=(x,y,z)=>{
    const edge=Math.min(HW-Math.abs(x),6-z,z+len+2),line=Math.abs(x);
    let v=.52+.68*pool(z,8)*Math.exp(-x*x*.095)+.20*Math.exp(-x*x*.22);
    for(const it of zones.get(Math.floor(z))||empty){
      const dz=z-it.z,zz=dz/(.8+.54*it.rec.L);
      if(Math.abs(zz)>2.8)continue;
      const dx=x-it.side*4.8;
      v+=1.08*Math.exp(-.46*dx*dx-zz*zz);
      v*=1-.64*Math.exp(-1.8*(dx-.35*it.side)**2-3*zz*zz);
      v*=1-.82*Math.exp(-6*((x-it.side*3)**2+dz*dz));
    }
    return v*(1-.79*Math.exp(-Math.max(0,edge)*3))*(line<1.15?1.12:1);
  };
  surface(2*HW,L,floorM,0,0,mid,-Math.PI/2,0,ground);
  surface(2.2,len+4,carpet(),0,.012,mid,-Math.PI/2,0,ground);
  const wash=(x,y,z)=>{
    const edge=Math.min(y,HH-y,HW-Math.abs(x)<.01?Math.min(6-z,z+len+2):HW-Math.abs(x));
    const light=HW-Math.abs(x)<.01&&z<.99?pool(z+2,6):.5;
    return (.73+(.52+3.05*light)*Math.exp(-.41*(y-3.25)**2))*(1-.7*Math.exp(-3*edge));
  };
  for(const s of [-1,1]){
    surface(L,HH,wallM,s*HW,HH/2,mid,0,-s*Math.PI/2,wash);
    surface(2*HW,HH,endM,0,HH/2,s>0?6:-len-2,0,s>0?Math.PI:0,wash);
    for(const y of [.16,1,5.65]){
      box(parts,beamM,.14,.18,L,s*(HW-.07),y,mid);
      box(parts,trim,.15,.023,L,s*(HW-.08),y+.056,mid);
    }
    for(let z=1;z>-len-2;z-=6)box(parts,beamM,.17,HH,.23,s*(HW-.086),HH/2,z);
    // A continuous timber rail directly over the axes of both slings.
    box(parts,beamM,.30,.35,L,s*(HW-3.2),HH-.75,mid);
    box(parts,beamM,.18,.22,L,s*(HW-4.4),HH-.69,mid);
  }
  surface(2*HW,L,ceilM,0,HH,mid,Math.PI/2,0,(x,y,z)=>1.35+1.21*pool(z,8)*Math.exp(-x*x*.12));
  for(let z=4;z>-len-2;z-=4)box(parts,beamM,HW*2,.35,.3,0,HH-.4,z);
  batch(parts,roomG);contacts();
}
// Fixed key, fill and bounce. The two side keys keep highlights on the
// dorsal edge instead of blowing out silver bellies with 10 overlapping spots.
const hemiL=new T.HemisphereLight(0xfff4e3,0x8d7563,.71),ambL=new T.AmbientLight(0xd4deee,.15);
const key=new T.DirectionalLight(0xffead0,.82),fill=new T.DirectionalLight(0xe5ecff,.73);
key.position.set(6,9,2);fill.position.set(-6,9,-2);scene.add(hemiL,ambL,key,fill);
let cable,ferrule;
function plate(t1,t2){ const cv=document.createElement('canvas'); cv.width=512; cv.height=160; const g=cv.getContext('2d'); g.fillStyle='#c8a050'; g.fillRect(0,0,512,160); g.strokeStyle='#6b4a1a'; g.lineWidth=8; g.strokeRect(6,6,500,148);
  g.fillStyle='#2a1a08'; g.textAlign='center'; g.font='bold 54px serif'; g.fillText(t1,256,70); g.font='32px serif'; g.fillText(t2,256,125); const tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding; return tx; }
const decoG=new T.Group(); scene.add(decoG); const GL=T.GLTFLoader?new T.GLTFLoader():null, mcache={};
const TAGS={sofa:'🛋️ 點沙發坐下',seat:'點腳凳坐下',shelf:'📚 點書櫃翻手記',chest:'🧰 點寶箱打開',light:'💡 點油燈開關燈'};
function tagSprite(t){ const cv=document.createElement('canvas'); cv.width=512; cv.height=112; const g=cv.getContext('2d'); g.fillStyle='rgba(20,14,8,.82)'; const r=52; g.beginPath(); g.moveTo(r,4); g.arcTo(508,4,508,108,r); g.arcTo(508,108,4,108,r); g.arcTo(4,108,4,4,r); g.arcTo(4,4,508,4,r); g.fill(); g.strokeStyle='rgba(255,213,106,.7)'; g.lineWidth=4; g.stroke();
  g.fillStyle='#ffe9a8'; g.font='bold 48px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,256,58); const tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding;
  const sp=new T.Sprite(new T.SpriteMaterial({map:tx,depthTest:false,transparent:true})); sp.scale.set(1.1,.24,1); sp.renderOrder=10; return sp; }
// Instancing in Three r128 needs a per-copy bounds test. Never replace ray
// targets or alpha-blended glass, and upload matrices only as visibility changes.
const propGroups=new Map(),visibleSet=new T.Frustum(),vp=new T.Matrix4();
function groupProp(o){
  o.updateMatrixWorld(true);
  o.traverse(m=>{
    if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||Array.isArray(m.material)||m.material.transparent)return;
    const geom=m.geometry,k=geom.uuid+'@'+m.material.uuid;
    let set=propGroups.get(k);
    if(!set){set={members:[],group:null};propGroups.set(k,set);}
    if(!geom.boundingSphere)geom.computeBoundingSphere();
    set.members.push({mesh:m,show:false,sphere:geom.boundingSphere.clone().applyMatrix4(m.matrixWorld)});
  });
}
function drawProps(){
  cam.updateMatrixWorld(true);
  visibleSet.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const set of propGroups.values()){
    const a=set.members;
    if(a.length<2)continue;
    let changed=false;
    if(!set.group||set.group.instanceMatrix.count<a.length){
      if(set.group){roomG.remove(set.group);set.group.dispose();}
      const src=a[0].mesh;
      const im=set.group=new T.InstancedMesh(src.geometry,src.material,a.length);
      im.userData.hallProp=true;im.frustumCulled=false;im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      roomG.add(im);changed=true;
      for(const p of a)p.mesh.visible=false;
    }
    for(const p of a){
      const show=visibleSet.intersectsSphere(p.sphere);
      if(show!==p.show){changed=true;p.show=show;}
    }
    if(changed){
      let count=0;
      for(const p of a)if(p.show)set.group.setMatrixAt(count++,p.mesh.matrixWorld);
      set.group.instanceMatrix.needsUpdate=true;set.group.count=count;set.group.visible=count>0;
    }
  }
}
function contacts(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,.97],[.39,.92],[.51,.56],[.72,.18],[1,0]])g.addColorStop(r,'rgba(24,11,5,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const shadow=new T.CanvasTexture(canvas);maps.add(shadow);
  const mat=owned(new T.MeshBasicMaterial({map:shadow,color:0x100a06,transparent:true,depthWrite:false}));
  const patches=[];
  function pad(x,z,w,d){
    const p=new T.Mesh(new T.PlaneGeometry(w,d),mat);
    p.rotation.x=-Math.PI/2;p.position.set(x,.016,z);patches.push(p);
  }
  for(const it of items)pad(it.side*3,it.z,1.5,1.5);
  for(const side of [-1,1]){
    pad(side*3,1,1.7,1.5);pad(side*1.6,3.4,1.4,1.2);
    pad(side*(HW-.74),2.2,1.35,1.35);pad(side*(HW-.74),-len-.8,1.35,1.35);
    pad(side*(HW-.45),4.5,1,2.9);
  }
  for(let z=-4;z>-len;z-=12){pad(-HW+.6,z,1.4,1.3);pad(HW-.6,z-3,1.35,1.8);}
  pad(0,4.6,4,2.1);pad(0,3.2,1.65,1.65);pad(0,-len-1.2,2.2,1.4);
  batch(patches,roomG);
}
function safeUV(m){
  // Atlas islands are disjoint. With multisample AA a pixel centre can
  // land *outside* the triangle, extrapolating into the next tile.
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    for(const stage of ['vertex','fragment']){
      const name='uv_pars_'+stage;
      shader[stage+'Shader']=shader[stage+'Shader'].replace('#include <'+name+'>',
        T.ShaderChunk[name].replace('varying vec2 vUv;', 'centroid varying vec2 vUv;'));
    }
  };
  m.customProgramCacheKey=()=>key+'-centroid';
}
const tagList=[];
function deco(name,x,y,z,ry,width,use){ if(!GL) return; const rev=revision;const go=g=>{ if(rev!==revision||!g)return; const o=g.scene.clone(true); if(use) o.userData.use=use; o.traverse(m=>{ if(m.isMesh){ m.userData.hallProp=true; m.frustumCulled=!m.isSkinnedMesh; if(m.material&&m.material.map) m.material.map.anisotropy=8; } });
    o.rotation.y=ry||0; o.updateMatrixWorld(true); let b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); o.scale.setScalar(width/Math.max(.01,Math.max(sz.x,sz.z))); o.updateMatrixWorld(true); b.setFromObject(o);
    o.position.set(x-(b.min.x+b.max.x)/2,y-b.min.y,z-(b.min.z+b.max.z)/2); decoG.add(o);
    if(!use)groupProp(o);
    if(use&&TAGS[use]&&!(use==='light'&&name!=='vintage_oil_lamp')&&!(use==='seat'&&x>0)){ const t=tagSprite(TAGS[use]); t.position.set(x,y+(b.max.y-b.min.y)+.35,z); t.userData.ph=Math.random()*6; t.userData.use=use; t.userData.target=o; decoG.add(t); tagList.push(t); } };
  if(mcache[name]) mcache[name].then(go); else { mcache[name]=new Promise(r=>GL.load('models/home/'+name+'.glb',r,undefined,()=>{delete mcache[name];r(null);})); mcache[name].then(go); } }
/* 大廳的擺設：入口是一組沙發休息區與書櫃；走道上方每 8 公尺一盞吊燈；兩側牆上每 6 公尺一盞壁燈；盆栽、木箱、寶箱點綴 */
function furnish(){ while(decoG.children.length) decoG.remove(decoG.children[0]); tagList.length=0;
  deco('sofa_02',0,0,4.6,Math.PI,2.2,'sofa'); deco('coffee_table_round_01',0,0,3.2,0,.9); deco('Ottoman_01',-1.6,0,3.4,.4,.7,'seat'); deco('Ottoman_01',1.6,0,3.4,-.4,.7,'seat');
  deco('wooden_bookshelf_worn',-HW+.4,0,4.5,Math.PI/2,1.6,'shelf'); deco('wooden_bookshelf_worn',HW-.4,0,4.5,-Math.PI/2,1.6,'shelf');
  deco('potted_plant_01',-HW+.7,0,2.2,0,.7); deco('potted_plant_01',HW-.7,0,2.2,0,.7); deco('potted_plant_01',-HW+.7,0,-len-.8,0,.7); deco('potted_plant_01',HW-.7,0,-len-.8,0,.7);
  deco('treasure_chest',0,0,-len-1.2,0,1.2,'chest');
  deco('bronze_whale_statue',-3.0,0,1.0,Math.PI/2,1.37); deco('wine_barrel_01',3.0,0,1.0,0,.86); deco('bronze_shark_statue',3.0,.985,1.0,-Math.PI/2,.76);   /* 入口兩側：青銅鯨魚像（落地）、橡木桶上的青銅鯊魚像（實物掃描） */ deco('side_table_01',1.75,0,4.75,0,.55); deco('vintage_oil_lamp',1.75,.62,4.75,0,.22,'light');
  for(let z=0;z>-len;z-=8) deco('lantern_chandelier_01',0,HH-2.2,z,0,1.3,'light');
  for(let z=-2;z>-len;z-=6){ deco('industrial_wall_lamp',-HW+.15,3.4,z,Math.PI/2,.5); deco('industrial_wall_lamp',HW-.15,3.4,z,-Math.PI/2,.5); }
  const S=window.__SAVE||{}, pics=(S.merGift||[]).map(f=>'media/mergift/'+f); const fallback=['env_dawn_full.jpg','env_day_full.jpg','env_night_full.jpg'];
  const frameM=owned(new T.MeshStandardMaterial({color:0x3a2412,roughness:.5,metalness:.2}));
  for(let k=0;k<6;k++){ const side=k%2?1:-1, z=1.4-Math.floor(k/2)*1.9-(k>1?0:0), src=pics[k]||fallback[k%3], sq=!!pics[k], w=sq?1.1:1.6, h=sq?1.1:.8;
    const fr=new T.Mesh(new T.BoxGeometry(.06,h+.14,w+.14),frameM); fr.position.set(side*(HW-.04),2.2,z); decoG.add(fr);
    const tx=texture(src); const pic=new T.Mesh(new T.PlaneGeometry(w,h),owned(new T.MeshStandardMaterial({map:tx,roughness:.6}))); pic.rotation.y=-side*Math.PI/2; pic.position.set(side*(HW-.075),2.2,z); decoG.add(pic); }
  for(let z=-4;z>-len;z-=12){ deco('wooden_crate_01',-HW+.6,0,z,.2,.6); deco('planter_box_01',HW-.6,0,z-3,0,.9); } }
/* 依存檔的標本清單排版：一公尺以上的標本照真實長度，左右交錯吊掛 */
function layout(){ const S=window.__SAVE||{}, list=((S.home&&S.home.mounts)||[]).filter(r=>r&&r.L>=1).sort((a,b)=>b.L-a.L), M=window.__MDL, SP=(window.__PROPS&&window.__PROPS.SPECIES)||[];
  const s2=JSON.stringify([S.merGift,list.map(r=>[r.id,r.L,r.w,r.d])]); if(s2===sig&&built) return; sig=s2;
  cleanup(); items=[];
  cable=owned(new T.MeshStandardMaterial({color:0x282422,roughness:.62,metalness:.35}));
  ferrule=owned(new T.MeshStandardMaterial({color:0x905323,roughness:.38,metalness:.43}));
  // 左右兩排各自往裡排：每一隻佔牠的長度加 3 公尺走動空間
  const cur=[-1,-1]; list.forEach((rec,i)=>{ const side=i%2?1:-1, k=side<0?0:1, sp=SP.find(s=>s.id===rec.id); if(!sp) return; const zc=cur[k]-rec.L/2-1.5; cur[k]-=rec.L+3; items.push({rec,sp,side,z:zc}); });
  len=Math.max(24,-Math.min(cur[0],cur[1])+6); buildRoom(); furnish();
  items.forEach((it,i)=>{ const {rec,sp,side,z}=it, x=side*(HW-3.2);
    /* 名牌座：真實的橡木酒桶（Poly Haven wine_barrel_01，實物掃描），銅牌斜靠在桶面上。以前是用方塊拼的木箱 */
    const bx=x-side*1.8; deco('wine_barrel_01',bx,0,z,side<0?Math.PI/2:-Math.PI/2,.86);
    const pl=new T.Mesh(new T.PlaneGeometry(.8,.25),new T.MeshBasicMaterial({map:plate(sp.name,(rec.w>=100?Math.round(rec.w).toLocaleString()+' kg':CatchRecords.weight(rec.w,1))+'・'+CatchRecords.length(rec.L)),side:T.DoubleSide}));
    pl.rotation.order='YXZ'; pl.rotation.set(-.5,side<0?Math.PI/2:-Math.PI/2,0); pl.position.set(bx-side*.1,1.1,z); fishG.add(pl);   /* 銅牌朝向走道 */
    const back=new T.Mesh(new T.BoxGeometry(.02,.2,.5),new T.MeshStandardMaterial({color:0x3a2416,roughness:.7})); back.position.set(bx+side*.02,1.05,z); back.rotation.z=side*.5; fishG.add(back);   /* 撐住銅牌的小木片 */
    owned(pl.material);maps.add(pl.material.map);owned(back.material);
    if(i<10)deco('hanging_industrial_lamp',x-side*1.2,HH-1.78,z,0,.55);
    it.ready=false;it.x=x;pending.push(it);M?.want?.(sp.id); }); built=true; }
// Upright specimens use the recorded total height. Support them from
// below at actual vertices on their tails instead of hanging from the head.
function uprightExhibit(it){return /^(mermaid|seaking|seahorse)$/.test(it.sp.id);}
function pedestal(it,g,b,parts){
  const horse=it.sp.id==='seahorse',v=new T.Vector3(),feet=horse?[null]:[null,null];
  g.traverse(m=>{
    if(!m.isMesh)return;
    const p=m.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);
      const k=horse||v.z<it.z?0:1;
      if(!feet[k]||v.y<feet[k].y)feet[k]=v.clone();
    }
  });
  const h=b.min.y-.115,rx=Math.max(.35,.5*(b.max.x-b.min.x)+.15),
    rz=Math.max(.40,.5*(b.max.z-b.min.z)+.12);
  function ring(y,h,a,b,mat){
    const o=new T.Mesh(new T.CylinderGeometry(a,b,h,40),mat);
    o.scale.set(rx,1,rz);o.position.set(it.x,y,it.z);parts.push(o);
  }
  ring(.046,.092,.98,1,cable);
  ring(.10,.016,.97,.97,ferrule);
  ring((h+.03)*.5,h-.18,.84,.95,cable);
  ring(h-.064,.03,.935,.89,ferrule);
  ring(h-.025,.05,1,1,cable);
  for(const pt of feet){
    if(!pt)continue;
    const stem=new T.Mesh(new T.CylinderGeometry(.014,.021,pt.y-h+.02,12),ferrule);
    stem.position.set(pt.x,(h+pt.y)*.5,pt.z);parts.push(stem);
    const socket=new T.Mesh(new T.CylinderGeometry(.04,.053,.025,18),ferrule);
    socket.position.set(pt.x,h+.012,pt.z);parts.push(socket);
  }
}
function place(it){
  const M=window.__MDL;
  if(it.ready||!M)return;
  if(!M.fishReady(it.sp.id)){M.want?.(it.sp.id);return;}
  let f;try{f=M.fish(it.sp,true);}catch(e){return;}
  if(!f?.group)return;
  const g=f.group;
  g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);g.updateMatrixWorld(true);
  let b=new T.Box3().setFromObject(g);
  const sz=b.getSize(new T.Vector3()),longX=sz.x>=sz.z;
  const upright=uprightExhibit(it);
  g.scale.setScalar(it.rec.L/Math.max(.01,upright?sz.y:longX?sz.x:sz.z));
  g.rotation.y=upright?-it.side*Math.PI/2:longX?Math.PI/2:0;
  g.updateMatrixWorld(true);b.setFromObject(g);
  const c=b.getCenter(new T.Vector3()),h=b.max.y-b.min.y;
  const y=Math.max(1.25+h/2,Math.min(HH-1.2-h/2,1.95+h*.3));
  g.position.set(it.x-c.x,y-c.y,it.z-c.z);
  g.traverse(o=>{
    if(!o.isMesh)return;
    o.frustumCulled=!o.isSkinnedMesh;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      owned(m);
      // Respect authored normals and the species' scale finish. Finite
      // differences across the atlas would turn unrelated islands into scars.
      if(!m.normalMap&&m.map&&o.geometry.attributes.uv&&!m.userData.packedAtlas&&!m.userData.fishScales){
        m.bumpMap=m.map;m.bumpScale=.002;
      }
      if(m.userData.packedAtlas&&R.capabilities.isWebGL2)safeUV(m);
      if(m.isMeshPhysicalMaterial){m.clearcoat=.24;m.clearcoatRoughness=.38;}
      m.roughness=Math.max(.48,m.roughness);m.metalness=Math.min(.23,m.metalness);
      if(m.map&&!m.userData.packedAtlas)m.map.anisotropy=8;
    }
  });
  fishG.add(g);g.updateMatrixWorld(true);
  // Double suspension with a bronze ferrule at each end. Locate each
  // attachment on the curved back, below the continuous overhead timber.
  const rc=new T.Raycaster(),parts=[];
  if(upright){
    b.setFromObject(g);it.breadth=b.max.z-b.min.z;pedestal(it,g,b,parts);
  }else for(const s of [-.21,.21]){
    const top=HH-.89;
    let rz=it.z+s*it.rec.L,hit=null;
    for(const factor of [1,.73,.4,0]){
      rz=it.z+s*it.rec.L*factor;
      rc.set(new T.Vector3(it.x,top,rz),new T.Vector3(0,-1,0));
      hit=rc.intersectObject(g,true)[0];if(hit)break;
    }
    const bot=hit?hit.point.y-.016:y;
    const wire=new T.Mesh(new T.CylinderGeometry(.008,.008,Math.max(.06,top-bot),8),cable);
    wire.position.set(it.x,(top+bot)*.5,rz);parts.push(wire);
    for(const a of [top-.07,bot+.03]){
      const socket=new T.Mesh(new T.CylinderGeometry(.021,.026,.09,10),ferrule);
      socket.position.set(it.x,a,rz);parts.push(socket);
    }
    box(parts,ferrule,.32,.045,.15,it.x,top-.046,rz);
  }
  batch(parts,fishG);
  it.ready=true;it.y=y;
  if(aim===idx&&items[idx]===it)aimCamera(it);
}
function loadNext(){
  const m=window.__MDL;
  if(!pending.length||!m)return;
  // Stage CPU-heavy Draco placements rather than attaching every mesh
  // during one render. Prioritize whichever display the user selected.
  const active=items[idx];
  const it=active&&!active.ready&&m.fishReady(active.sp.id)?active:pending.find(i=>m.fishReady(i.sp.id));
  if(!it){
    const now=performance.now();
    if(now>=retryAt){
      retryAt=now+2000;
      for(const item of pending)m.want?.(item.sp.id);
    }
    return;
  }
  place(it);
  if(it.ready)pending.splice(pending.indexOf(it),1);
}
/* 介面 */
const ui=document.createElement('div'); ui.id='hallUI'; ui.innerHTML='<div class="hj"><i></i></div><div class="ht"></div><div class="hn"></div><div class="hb"><button data-k="prev" aria-label="上一件"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.500 5-7 7 7 7"/></svg></button><button data-k="exit"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 11.500 12 4l8.500 7.500M6 10v10h12V10"/></svg>回小屋</button><button data-k="next" aria-label="下一件"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.500 5 7 7-7 7"/></svg></button></div>'; document.body.appendChild(ui);
const st=document.createElement('style'); st.textContent=`#hallUI{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:30;display:none;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
#hallUI .hj{position:fixed;left:22px;bottom:calc(env(safe-area-inset-bottom,0px) + 112px);width:110px;height:110px;border-radius:50%;background:rgba(20,14,8,.22);border:1px solid rgba(255,213,106,.28);pointer-events:auto;touch-action:none}#hallUI .hj i{position:absolute;left:33px;top:33px;width:44px;height:44px;border-radius:50%;background:rgba(255,233,168,.55)}@media (orientation:landscape){#hallUI .hj{left:calc(env(safe-area-inset-left,0px) + 18px);bottom:calc(env(safe-area-inset-bottom,0px) + 54px)}}   /* 搖桿縮小、變淡、橫向時貼在左下角，不再擋住吊著的標本 */
#hallUI .ht{position:fixed;left:50%;top:30%;transform:translateX(-50%);max-width:84vw;padding:10px 16px;border-radius:14px;background:rgba(20,14,8,.85);color:#ffe9a8;font-size:15px;line-height:1.6;text-align:center;opacity:0;transition:opacity .4s;pointer-events:none}#hallUI .ht.on{opacity:1}
#hallUI .hn{padding:6px 14px;border-radius:999px;background:rgba(20,14,8,.72);color:#ffe9a8;font-size:14px;font-weight:800}#hallUI .hb{display:flex;overflow:hidden;pointer-events:auto;border-radius:18px;background:var(--panel);border:1px solid var(--panel-edge);box-shadow:inset 0 1px rgba(255,255,255,.13),0 3px 10px rgba(4,18,20,.28)}
#hallUI button{display:flex;align-items:center;justify-content:center;gap:8px;min-width:66px;min-height:52px;padding:0 18px;border:0;border-radius:0;background:none;color:var(--ink);font:600 15px/1 inherit;font-family:inherit}#hallUI button+button{box-shadow:inset 1px 0 var(--hair)}#hallUI button:active{background:rgba(133,213,188,.26)}#hallUI button svg{pointer-events:none}
body.inHall #hallUI{display:flex}body.inHall #homeUI,body.inHall #top,body.inHall #top2,body.inHall #top3,body.inHall #joy,body.inHall #bCam{display:none!important}`; document.head.appendChild(st);
const nameEl=ui.querySelector('.hn'), joyEl=ui.querySelector('.hj'), knob=joyEl.querySelector('i'); let joy={x:0,y:0,id:null};
function joyAt(e){ const r=joyEl.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), d=Math.min(1,Math.hypot(dx,dy)/50), a=Math.atan2(dy,dx); joy.x=Math.cos(a)*d; joy.y=Math.sin(a)*d; knob.style.transform=`translate(${joy.x*40}px,${joy.y*40}px)`; }
joyEl.addEventListener('pointerdown',e=>{ joy.id=e.pointerId; joyEl.setPointerCapture(e.pointerId); joyAt(e); e.stopPropagation(); });
joyEl.addEventListener('pointermove',e=>{ if(joy.id===e.pointerId) joyAt(e); });
const joyEnd=e=>{ if(joy.id!==e.pointerId) return; joy.id=null; joy.x=joy.y=0; knob.style.transform=''; }; joyEl.addEventListener('pointerup',joyEnd); joyEl.addEventListener('pointercancel',joyEnd);
function aimCamera(it){
  const sz=R.getSize(viewSize), asp=sz.x/Math.max(1,sz.y), vf=(asp<1?72:58)*Math.PI/360;
  const upright=uprightExhibit(it);
  const reach=upright?Math.max(it.rec.L,(it.breadth||.4*it.rec.L)/asp):it.rec.L/asp;
  const d=Math.max(upright?2.4:3,Math.min(HW-.6,reach*.62/Math.tan(vf)+(upright?.54:1.2)));
  camXT=it.x-it.side*d;camZT=it.z;yawT=it.side<0?Math.PI/2:-Math.PI/2;
  pitchT=Math.max(-.1,Math.min(.35,Math.atan2((it.y||2.2)-1.65,d)));
  distanceFov=Math.min(108,Math.max(0,360/Math.PI*Math.atan(reach*.576/d)));
}
function manual(){aim=-1;distanceFov=0;clearTimeout(focusTimer);}
const viewSize=new T.Vector2();
function focus(i){manual();if(!items.length){ nameEl.textContent='還沒有一公尺以上的標本'; camZT=-4; camXT=0; yawT=0; pitchT=0; return; } idx=(i+items.length)%items.length; const it=items[idx];
  aim=idx;aimCamera(it);if(seated){seated=false;camYT=1.65;}
  nameEl.textContent=`${idx+1}／${items.length}　${it.sp.name}　${Math.round(it.rec.L*100)} cm`; }
ui.addEventListener('click',e=>{ const k=e.target.closest('[data-k]'); if(!k) return; const a=k.dataset.k; if(a==='exit') exit(); else focus(idx+(a==='next'?1:-1)); });
// 拖曳轉頭：在標本館裡攔下畫布的觸控，不讓小屋收到
const tipEl=ui.querySelector('.ht'); let tipT=null; function tip(t,ms){ tipEl.textContent=t; tipEl.classList.add('on'); clearTimeout(tipT); tipT=setTimeout(()=>tipEl.classList.remove('on'),ms||2800); }
let camY=1.65, camYT=1.65, seated=false, dim=false, velX=0, velZ=0, nearT=0; const WF=window.WalkFeel?window.WalkFeel({stride:.72,vol:.55}):{update:()=>({dx:0,dy:0,roll:0,pitch:0})}; const lightsAll=[];
function use(id,o){ const H=window.__HOME, r=(k)=>{ try{ return H&&H.furnUse?H.furnUse(k):null; }catch(e){ return null; } };
  if(id==='sofa'||id==='seat'){manual(); const b=new T.Box3().setFromObject(o), c=b.getCenter(new T.Vector3()); camXT=c.x; camZT=c.z-(id==='sofa'?.1:0); camYT=b.min.y+(id==='sofa'?1.12:1.05); yawT=0; pitchT=.12; seated=true;
    tip(id==='sofa'?'窩進沙發，抬頭看著滿屋子的戰利品……':'坐下來歇一會兒',2600); if(id==='sofa'){ const res=r('sofa'); if(res&&res.msg) setTimeout(()=>tip(res.msg,3400),2700); } return; }
  if(id==='shelf'){ const res=r('shelf'); tip(res&&res.msg?res.msg.replace(/^📚 /,''):'書架上都是老漁人的手記',4200); return; }
  if(id==='chest'){ const res=r('chest'); tip(res&&res.msg?res.msg:'寶箱裡塞滿了老漁人的舊漁具',3400); return; }
  if(id==='light'){ dim=!dim; lightsAll.forEach(l=>{ l.intensity=l.userData.base*(dim?(l===ambL||l===hemiL?.18:.74):1); }); tip(dim?'燈調暗了，只剩標本上方的頂燈':'燈全開',1600); } }
function pick(e){ const r=el.getBoundingClientRect(), v=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1), rc=new T.Raycaster(); rc.setFromCamera(v,cam);
  const h=rc.intersectObject(decoG,true)[0]; if(!h||h.distance>9) return; let o=h.object; while(o&&!(o.userData&&o.userData.use)) o=o.parent; if(o) use(o.userData.use,o.userData.target||o); }
let drag=null; const el=R.domElement;
el.addEventListener('pointerdown',e=>{ if(!on) return; drag={x:e.clientX,y:e.clientY,yaw:yawT,pitch:pitchT}; e.stopImmediatePropagation(); },true);
el.addEventListener('pointermove',e=>{ if(!on||!drag) return; manual(); yawT=drag.yaw-(e.clientX-drag.x)*.006; pitchT=Math.max(-.6,Math.min(.9,drag.pitch-(e.clientY-drag.y)*.006)); e.stopImmediatePropagation(); },true);
el.addEventListener('pointerup',e=>{ if(!on) return; if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) pick(e); drag=null; e.stopImmediatePropagation(); },true);
el.addEventListener('click',e=>{ if(on) e.stopImmediatePropagation(); },true);
const bgm=new Audio('end_piano.mp3'); bgm.loop=true; bgm.volume=0; let fadeT=null;
function fadeTo(v,stop){ clearInterval(fadeT); fadeT=setInterval(()=>{ const d=v-bgm.volume; if(Math.abs(d)<.02){ bgm.volume=v; clearInterval(fadeT); if(stop) bgm.pause(); return; } bgm.volume=Math.max(0,Math.min(1,bgm.volume+Math.sign(d)*.02)); },60); }
function music(on2){ const S=window.__SAVE||{}; if(on2&&S.sound!==false){ bgm.play().catch(()=>{}); fadeTo(.32); } else fadeTo(0,true); }
function enter(){ on=true; music(true); lightsAll.length=0; [hemiL,ambL,key,fill].forEach(l=>{ l.userData.base=l.userData.base||l.intensity; lightsAll.push(l); }); seated=false; camY=camYT=1.65; manual();velX=velZ=0;layout(); document.body.classList.add('inHall'); camX=camXT=0; camZ=camZT=3; yaw=yawT=0; pitch=pitchT=.1; idx=0; focusTimer=setTimeout(()=>{if(on)focus(0);},400); }
function exit(){ manual();joy.id=null;joy.x=joy.y=0;knob.style.transform='';drag=null;on=false; music(false); document.body.classList.remove('inHall'); }
function render(dt){ if(!on) return; const tt=performance.now()/1000; tagList.forEach(t=>{ if(t.parent) t.position.y+=Math.sin(tt*2+t.userData.ph)*.0015; }); loadNext();
  if((joy.x||joy.y)&&seated){ seated=false; camYT=1.65; }   /* 推搖桿就站起來 */
  /* 移動有慣性、用真人步行速度（約 1.7 m/s）：搖桿是推多少走多快；按上一隻／下一隻是走過去（起步加速、快到時放慢），不再用滑的。
     走路手感用這一幀「實際移動的距離」算：以前搖桿那段先把位置寫進去才量距離，量到 0，所以自己走反而像飄 */
  const px=camX, pz=camZ; let tvx=0, tvz=0;
  if(joy.x||joy.y){ manual(); const fx=-Math.sin(yaw), fz=-Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw); tvx=(fx*-joy.y+rx*joy.x)*1.7; tvz=(fz*-joy.y+rz*joy.x)*1.7; }
  else { const dx=camXT-camX, dz=camZT-camZ, d=Math.hypot(dx,dz); if(d>.01){ const sp=Math.min(1.7,d*1.5+.15); tvx=dx/d*sp; tvz=dz/d*sp; } else { camX=camXT; camZ=camZT; } }
  const ka=Math.min(1,dt*4.5); velX+=(tvx-velX)*ka; velZ+=(tvz-velZ)*ka; if(!(joy.x||joy.y)&&Math.hypot(camXT-camX,camZT-camZ)<=.01){ velX=velZ=0; }
  camX=Math.max(-HW+.8,Math.min(HW-.8,camX+velX*dt)); camZ=Math.max(-len-1.5,Math.min(5.2,camZ+velZ*dt)); if(joy.x||joy.y){ camXT=camX; camZT=camZ; }
  const wf=WF.update(dt,seated?0:Math.hypot(camX-px,camZ-pz),Math.abs(camX)<1.1?'carpet':'wood');
  /* 自己走動時，下方名牌改成「眼前那一隻」：以前一直停在最後按到的那隻（看著龍膽石斑卻寫扁頭鯰） */
  if(aim<0&&(joy.x||joy.y||Math.abs(yawT-yaw)>.01)&&items.length&&(nearT-=dt)<0){ nearT=.25; let best=-1, bs=1e9; const fx=-Math.sin(yaw), fz=-Math.cos(yaw);
    items.forEach((it,i)=>{ const dx=it.x-camX, dz=it.z-camZ, d=Math.hypot(dx,dz); if(d<.1) return; const c=(dx*fx+dz*fz)/d; if(c<.5) return; const sc=d*(2-c); if(sc<bs){ bs=sc; best=i; } });
    if(best>=0&&best!==idx){ idx=best; const it=items[idx]; nameEl.textContent=`${idx+1}／${items.length}　${it.sp.name}　${Math.round(it.rec.L*100)} cm`; } }   /* 中央走道是地毯，兩側是木地板 */
  yaw+=(yawT-yaw)*Math.min(1,dt*6); pitch+=(pitchT-pitch)*Math.min(1,dt*6);
  const s=R.getSize(viewSize),aspect=s.x/Math.max(1,s.y);
  if(aim>=0&&Math.abs(cam.aspect-aspect)>.0001)aimCamera(items[aim]);
  const fov=Math.max(s.x<s.y?72:58,distanceFov);
  if(cam.aspect!==aspect||cam.fov!==fov){
    cam.aspect=aspect;cam.fov=Math.abs(cam.fov-fov)<.02?fov:cam.fov+(fov-cam.fov)*Math.min(1,6*dt);cam.updateProjectionMatrix();
  }
  camY+=(camYT-camY)*Math.min(1,dt*3); cam.position.set(camX+Math.cos(yaw)*wf.dx,camY+wf.dy,camZ-Math.sin(yaw)*wf.dx); cam.rotation.order='YXZ'; cam.rotation.set(pitch+wf.pitch,yaw,wf.roll);
  drawProps();
  const prev=R.getRenderTarget(), ex=R.toneMappingExposure, tm=R.toneMapping; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=.87; R.setRenderTarget(null); try{ R.render(scene,cam); } finally { R.toneMappingExposure=ex; R.toneMapping=tm; R.setRenderTarget(prev); } }   /* 標本館自己的曝光，不受外面晝夜影響 */
function faceUse(id){ let t=null; decoG.traverse(o=>{ if(!t&&o.userData&&o.userData.use===id) t=o; }); if(!t) return null; const c=new T.Box3().setFromObject(t).getCenter(new T.Vector3());
  camXT=camX=Math.max(-HW+.8,Math.min(HW-.8,c.x)); camZT=camZ=Math.min(5.2,c.z-3.2); yawT=yaw=Math.atan2(-(c.x-camX),-(c.z-camZ)); pitchT=pitch=-.25; cam.position.set(camX,camY,camZ); cam.rotation.set(pitch,yaw,0); cam.updateMatrixWorld(true);
  const v=c.clone().project(cam), r=el.getBoundingClientRect(); return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height}; }
return {enter,exit,render,faceUse,active:()=>on,info:()=>items.map(it=>({id:it.rec.id,ready:it.ready,x:+(it.x||0).toFixed(1),y:+(it.y||0).toFixed(1),z:+it.z.toFixed(1)})).concat([{cam:[+camX.toFixed(1),+camZ.toFixed(1)],len}])};
}
if(typeof module!=='undefined'&&module.exports) module.exports={createTrophyHall};
