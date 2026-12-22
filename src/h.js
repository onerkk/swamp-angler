/* ===== 真實場景：360° 實拍環境、HDR 光照、掃描 3D 模型（素材：Poly Haven，CC0） ===== */
// 湖景的日間照片拍於日出後，直接使用照片亮點會讓正午的太陽停在 5.62°。
// 以原本的日出方位為起點，日照、天空和水面共用一條太陽軌跡。夜間另由月相控制倒影。
function lakeSolarPath(h, dawnBearing){
  const progress=Math.min(1,Math.max(0,(h-6)/12.4));
  const elevation=62*Math.PI/180*Math.sin(Math.PI*progress);
  const bearing=dawnBearing-Math.PI*(progress-.035);
  const fade=progress===1?0:Math.min(1,elevation/.083);
  return {bearing,elevation,visibility:fade*fade*(3-2*fade)};
}
function createReal(W,P,initialSet){
'use strict';
const T=THREE, U=W.U;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// 同一腳架拍攝的三張湖景，依序是破曉、日出後及入夜。
const SETS={
 lake:{pre:'env_',mask:'env_mask.png',meta:{dawn:{u:.3633,el:6.33,exp:.62,lc:[1.0,.72,.52],li:1.2,light:.7},day:{u:.3496,el:5.62,exp:1.0,lc:[1.0,.96,.90],li:2.4,light:1},night:{u:.6865,el:44.3,exp:.60,lc:[.55,.62,.85],li:.5,light:.3}}},
 ice:{pre:'ice_',mask:'ice_mask.png',meta:{dawn:{u:.6191,el:17.05,exp:.9,lc:[.9,.93,.97],li:1.4,light:.85},day:{u:.5996,el:28.3,exp:1.0,lc:[1.0,.96,.9],li:2.5,light:1},night:{u:.6191,el:17.05,exp:.9,lc:[.55,.62,.85],li:.5,light:.3}}},
 sea:{pre:'sea_',mask:'sea_mask.png',meta:{dawn:{u:.3623,el:4.92,exp:.305,lc:[1.0,.72,.5],li:1.3,light:.7},day:{u:.3447,el:48.16,exp:.568,lc:[1.0,.95,.88],li:2.6,light:1},night:{u:.3486,el:17.23,exp:1.343,lc:[.6,.68,.9],li:.45,light:.35}}}};
let SET='', META=SETS.lake.meta, started=false, shownSet='', photoOn=1;
const moisture={value:0};let lastWetTime=0;
const YAW=.25; U.uYaw.value=YAW;
const mgr=new T.LoadingManager();
const tl=new T.TextureLoader(mgr);
const prep=t=>{ t.generateMipmaps=false; t.minFilter=T.LinearFilter; t.magFilter=T.LinearFilter; t.wrapS=T.RepeatWrapping; t.wrapT=T.ClampToEdgeWrapping; return t; };
const tex={}, env={}, masks={};
// 遠處水面的霧色帶：取全景照片地平線上方 0.5°～6° 那一段，每個方位取平均，再左右各模糊約 17°，做成 256×1 的色帶。
// 照片裡遠山、樹叢剪影的邊緣不會再讓水面霧色一刀變色
function hazeStrip(img,flipped){ const N=256, H=img.height, ya=Math.round(H*(1-.300)), yb=Math.round(H*(1-.208)), y0=flipped?H-yb:ya, y1=flipped?H-ya:yb,   /* 預先上下翻過的圖：同一段地平線在鏡像的位置 */ cv=document.createElement('canvas'); cv.width=N; cv.height=Math.max(1,y1-y0);
  const g=cv.getContext('2d'); g.drawImage(img,0,y0,img.width,y1-y0,0,0,N,cv.height); const d=g.getImageData(0,0,N,cv.height).data, col=new Float32Array(N*3);
  for(let x=0;x<N;x++) for(let y=0;y<cv.height;y++) for(let c=0;c<3;c++) col[x*3+c]+=d[(y*N+x)*4+c]/cv.height;
  const out=new Uint8Array(N*4), R=12; for(let x=0;x<N;x++){ for(let c=0;c<3;c++){ let s=0; for(let k=-R;k<=R;k++) s+=col[((x+k+N)%N)*3+c]; out[x*4+c]=Math.round(s/(2*R+1)); } out[x*4+3]=255; }
  const t=new T.DataTexture(out,N,1,T.RGBAFormat); t.wrapS=T.RepeatWrapping; t.wrapT=T.ClampToEdgeWrapping; t.minFilter=t.magFilter=T.LinearFilter; t.needsUpdate=true; return t; }
/* 全景照片在背景執行緒解碼：天空的全景帶是 8192×1366 的 JPEG，原本用 <img> 載入，要到第一次送進顯示卡時才在主執行緒解碼，
   一張就卡一秒左右（實機診斷：開場與換時段時的「貼圖上傳 1108ms」）。改成 fetch → createImageBitmap（背景解碼）→ 立刻預先上傳。
   ImageBitmap 上傳不吃 flipY，所以解碼時先上下翻好、flipY 設成 false。不支援就退回原本的載入方式 */
function panoLoad(url,onLoad,onErr){
  if(typeof createImageBitmap!=='function'||typeof fetch!=='function') return tl.load(url,onLoad,undefined,onErr);
  const t=new T.Texture(); t.format=T.RGBFormat; try{ mgr.itemStart(url); }catch(_){}
  const end=()=>{ try{ mgr.itemEnd(url); }catch(_){} };
  fetch(url).then(r=>{ if(!r.ok) throw new Error('http '+r.status); return r.blob(); })
    .then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}))
    .then(bm=>{ let im=bm; try{ if(window.__imageBudget&&window.__imageBudget.resize){ im=window.__imageBudget.resize(bm); if(im!==bm&&bm.close) bm.close(); } }catch(_){ im=bm; }
      try{ im.__assetURL=String(url).split('/').pop(); }catch(_){}
      t.image=im; t.flipY=false; t.preFlipped=true; t.needsUpdate=true; try{ if(W.renderer&&W.renderer.initTexture) W.renderer.initTexture(t); }catch(_){}
      end(); if(onLoad) onLoad(t); })
    .catch(()=>{ end(); tl.load(url,x=>{ t.image=x.image; t.flipY=true; t.preFlipped=false; t.needsUpdate=true; if(onLoad) onLoad(t); },undefined,onErr); });
  return t; }
function disposePhoto(photo){photo.band?.dispose();photo.full?.dispose();photo.hz?.dispose();}
function loadKey(k,fullOnly=false){
  const id=SET+'_'+k,previous=tex[id];
  if(previous?.retryAt){
    if(Date.now()<previous.retryAt)return;
    disposePhoto(previous);
  }else if(previous&&(fullOnly||previous.band))return;
  // A midday lake needs only the compact dawn dome for the clipped mountain detail.
  // Reuse that texture when the normal transition later requests the large band.
  const photo=tex[id]=previous&&!previous.retryAt?previous:{ready:false,n:0},prefix=SETS[SET].pre;
  const failed=()=>{if(tex[id]===photo)photo.retryAt=Date.now()+5000;};
  const done=()=>{if(++photo.n===2)photo.ready=true;};
  if(!photo.full)photo.full=prep(panoLoad(prefix+k+'_full.jpg',done,failed));
  if(fullOnly)return;
  photo.band=prep(panoLoad(prefix+k+'_band.jpg',t=>{
    if(tex[id]!==photo)return;
    try{photo.hz=hazeStrip(t.image,!!t.preFlipped);}catch(error){console.warn('haze strip',error);}
    done();
  },failed));
}
const envRetry={};
function loadEnv(k){
  const id=SET+'_'+k;
  if(env[id]!==undefined||!T.RGBELoader||Date.now()<(envRetry[id]||0))return;
  env[id]=null;
  new T.RGBELoader(mgr).setDataType(T.UnsignedByteType).load(SETS[SET].pre+k+'.hdr',t=>{
    env[id]=t;W.invalidateEnvironment();
  },undefined,()=>{delete env[id];envRetry[id]=Date.now()+5000;});
}
function useSet(name){ if(name===SET)return;SET=name; META=SETS[name].meta; if(!masks[name]) masks[name]=prep(tl.load(SETS[name].mask)); U.uMask.value=masks[name];
  for(const id in tex){if(!id.startsWith(name+'_')){disposePhoto(tex[id]);delete tex[id];}}
  W.invalidateEnvironment(); }
useSet(initialSet||'lake');

function sched(h){
  const H=((h%24)+24)%24;
  const L=[[4.5,'night','dawn'],[6.0,'dawn','dawn'],[6.6,'dawn','day'],[8.0,'day','day'],[16.5,'day','dawn'],[18.0,'dawn','dawn'],[18.6,'dawn','night'],[20.0,'night','night']];
  let i=L.length-1; for(let k=0;k<L.length;k++) if(H>=L[k][0]) i=k;
  const s=L[i], e=L[(i+1)%L.length][0], len=((e-s[0])+24)%24||24, t=(((H-s[0])+24)%24)/len;
  return [s[1],s[2],s[1]===s[2]?0:t*t*(3-2*t)];
}
const dA=new T.Vector3(), dB=new T.Vector3(), dir=new T.Vector3();
const sunDir=(m,o)=>{ const th=(m.u-YAW)*Math.PI*2, e=m.el*Math.PI/180; return o.set(Math.sin(th)*Math.cos(e),Math.sin(e),-Math.cos(th)*Math.cos(e)); };
// 實拍陰天天空：輕陰（Kloofendal Overcast）與厚雲雨天（Overcast Soil），依雲量、雨量淡入
{ const ld=f=>{ const t=tl.load(f); t.wrapS=T.RepeatWrapping; t.wrapT=T.ClampToEdgeWrapping; t.minFilter=T.LinearFilter; t.generateMipmaps=false; return t; };
  U.uOvcA.value=ld('sky_ovc_light.jpg'); U.uOvcB.value=ld('sky_ovc_heavy.jpg'); }
/* 目前這個地點、這個時段要用的實拍照片是不是都載好了（換地點時黑幕等這個） */
W.photoReady=h=>{ try{ const [a,b]=sched(h), A=tex[SET+'_'+a], B=tex[SET+'_'+b]; return !!(A&&A.ready&&B&&B.ready); }catch(e){ return true; } };
W.setPhotoHook((h,wx)=>{
  // Thin surface film accumulates during rain, evaporates more slowly once the sun returns.
  const now=U.uTime.value, dt=clamp(now-lastWetTime,0,.25);lastWetTime=now;
  const wet=SET==='lake'?Math.min(1,wx.rain*1.6):0;
  moisture.value+=(wet-moisture.value)*(1-Math.exp(-dt*(wet>moisture.value?.38:.012+.02*U.uDay.value)));
  { const k=Math.min(1,Math.max(0,(wx.cloud-.35)/.4)+wx.rain*.6); U.uOvcK.value+=(k-U.uOvcK.value)*.08; }
  const [a,b,m]=sched(h);
  loadKey(a);loadKey(b);
  if(SET==='lake'&&(a==='day'||b==='day'))loadKey('dawn',true);
  const relief=tex.lake_dawn?.full;
  U.uLakeRelief.value=relief?.image?relief:null;
  U.uHasRelief.value=U.uLakeRelief.value?1:0;
  if(window.__effectBudget?.environment!==false){loadEnv(a);loadEnv(b);}
  const A=tex[SET+'_'+a], B=tex[SET+'_'+b];
  /* 新地點的實拍照片還沒下載好：以前直接沿用上一個地點的照片，所以剛到海上會看到湖邊的樹林（還被拉得糊糊的）。
     現在還沒好就先用程式算的天空頂著，照片一到再換上；換地點的黑幕也會等照片好了才拉開（見 d.js fadeOutWhenReady） */
  if(!A||!A.ready||!B||!B.ready){ if(shownSet&&shownSet!==SET&&started){ U.uPhoto.value=0; shownSet=''; } return null; }
  if(shownSet!==SET){ shownSet=SET; if(started) U.uPhoto.value=photoOn; }
  if(!started){ started=true; W.setPhotoActive(); photoOn=U.uPhoto.value||1; }
  U.uBandA.value=A.band; U.uFullA.value=A.full; U.uBandB.value=B.band; U.uFullB.value=B.full; U.uPMix.value=m; U.uHzA.value=A.hz||A.band; U.uHzB.value=B.hz||B.band;
  U.uRadianceA.value=env[SET+'_'+a]||null;U.uRadianceB.value=env[SET+'_'+b]||null;U.uRadianceReady.value=U.uRadianceA.value&&U.uRadianceB.value?1:0;
  const MA=META[a], MB=META[b], L=(x,y)=>x+(y-x)*m;
  sunDir(MA,dA); sunDir(MB,dB); dir.copy(dA).lerp(dB,m).normalize();
  /* 深夜係數：19:20 起天色轉暗，21:00～04:00 為深夜，05:00 前天亮。照片曝光、光照一起壓暗，天空與水面反射一致 */
  const H=((h%24)+24)%24, ss=(a0,a1,x)=>{ const t=Math.min(1,Math.max(0,(x-a0)/(a1-a0))); return t*t*(3-2*t); };
  const nk=H>=12?ss(19.3,21,H):1-ss(4,5,H), deep=SET==='sea'?.04:SET==='lake'?.14:.07; U.uNight.value=nk; U.uNightDeep.value=deep;
  const night=L(+(a==='night'),+(b==='night')), day=L(+(a==='day'),+(b==='day'));
  sunDir(META.day,U.uPhotoDayDir.value);
  U.uPhotoPhase.value.set(+(SET==='lake'),day,night);
  // The near snag is at column 2751 by day and 2714 at dawn. Register
  // the two exposures before blending the shore, its reflection and haze.
  const dawnOffset=SET==='lake'?-37/8192:0;
  U.uPanoOffset.value.set(a==='dawn'?dawnOffset:0,b==='dawn'?dawnOffset:0,dawnOffset);
  let sunVisibility=1-night;
  if(SET==='lake'){
    const {bearing,elevation,visibility}=lakeSolarPath(H,(META.dawn.u-YAW)*Math.PI*2);
    const r=Math.cos(elevation);
    dir.set(r*Math.sin(bearing),Math.sin(elevation),-r*Math.cos(bearing));
    // Once the sun has set, blend the key light towards the night panorama.
    sunDir(META.night,dB);
    dir.lerp(dB,night).normalize();
    sunVisibility=visibility;
  }
  // The world owns the filtered environment: never overwrite it with a null/stale HDR map.
  const li=L(MA.li,MB.li)*(1-wx.cloud*.75-wx.rain*.15)*(1-.6*nk);
  return {dir, sunVisibility, lc:[L(MA.lc[0],MB.lc[0])*li,L(MA.lc[1],MB.lc[1])*li,L(MA.lc[2],MB.lc[2])*li],
    exp:Math.exp(L(Math.log(MA.exp),Math.log(MB.exp)))*(1-wx.cloud*.15), light:L(MA.light,MB.light)*(1-wx.cloud*.3)*(1-.55*nk)};
});

/* ---------- 碼頭：實拍風化木板材質 ---------- */
const rep=(t,x,y,srgb)=>{ t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(x,y); t.anisotropy=8; if(srgb) t.encoding=T.sRGBEncoding; return t; };
const dDiff=tl.load('dock_diff.jpg'), dNor=tl.load('dock_nor.jpg'), dRough=tl.load('dock_rough.jpg');
if(P.dockMats){ const {plankMat,postMat,beamMat}=P.dockMats;
  Object.assign(plankMat,{map:rep(dDiff,.55,.09,true),normalMap:rep(dNor,.55,.09),roughnessMap:rep(dRough,.55,.09),roughness:1}); plankMat.needsUpdate=true;   // 一片木板只對到照片上一塊板子，少掉一節一節的接縫
  for(const m of [postMat,beamMat]){ Object.assign(m,{map:rep(dDiff.clone(),.4,1.6,true),normalMap:rep(dNor.clone(),.4,1.6),roughnessMap:rep(dRough.clone(),.4,1.6),roughness:1,color:new T.Color(.75,.72,.68)});
    m.map.needsUpdate=m.normalMap.needsUpdate=m.roughnessMap.needsUpdate=true; m.needsUpdate=true; }
  // 木樁：泡水多年的圓木樁——深褐、木紋直向、霧面不反光（原本用木板照片橫貼，加上反射天空，看起來像金屬管）
  { const pm=postMat; pm.map.rotation=Math.PI/2; pm.normalMap.rotation=Math.PI/2; pm.map.repeat.set(1.6,.5); pm.normalMap.repeat.set(1.6,.5); pm.roughnessMap=null;
    pm.color=new T.Color(.42,.34,.27); pm.roughness=.96; pm.metalness=0; pm.envMapIntensity=.25; pm.needsUpdate=true; } }

/* ---------- 岸邊泥灘（實拍泥土落葉材質） ---------- */
const mud={map:rep(tl.load('mud_diff.jpg'),5,5,true),normalMap:rep(tl.load('mud_nor.jpg'),5,5),roughnessMap:rep(tl.load('mud_rough.jpg'),5,5)};
const mudMat=new T.MeshStandardMaterial(Object.assign({roughness:1},mud));
// Rain-darkened grain and soil. Reuse texture luminance to leave a broken, glossier film
// in the darker parts of the material. Preserve any earlier board UV randomisation.
function rainFilm(mat){
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-rain-film';
  mat.onBeforeCompile=function(sh,renderer){
    previous.call(this,sh,renderer);
    sh.uniforms.uFilm=moisture;
    sh.fragmentShader='uniform float uFilm;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float wetFilm=uFilm*(.60+.4*(1.0-smoothstep(.02,.26,dot(diffuseColor.rgb,vec3(.26,.64,.1)))));
    diffuseColor.rgb*=1.0-.28*wetFilm;
    roughnessFactor=mix(roughnessFactor,.22,wetFilm);`);
  };
}
if(P.dockMats)for(const mat of [P.dockMats.plankMat,P.dockMats.beamMat,P.dockMats.postMat])rainFilm(mat);
rainFilm(mudMat);
const BANKS=[];
function bank(cx,cz,w,d,side){ const g=new T.PlaneGeometry(w,d,60,60); g.rotateX(-Math.PI/2); const p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const x=p.getX(i), z=p.getZ(i), edge=side*x+Math.sin(z*.55)*1.1+Math.sin(z*1.7+1)*.35;
    p.setY(i,-.45+.95*sstep(-w*.32,w*.22,-edge)+.06*Math.sin(x*2.1+z*1.3)+.04*Math.sin(x*5.3-z*3.1)); }
  g.computeVertexNormals(); const m=new T.Mesh(g,mudMat); m.position.set(cx,0,cz); m.userData.lake=true; m.visible=!(W.isSea&&W.isSea()); W.scene.add(m); BANKS.push(m); }
/* 碼頭周圍的岸（一整片馬蹄形）：以前左右各一塊長方形泥灘（邊緣直直切斷），碼頭尾端後面是一片水，回頭看是「漂在水上的碼頭＋遠處的照片」。
   現在碼頭從一段真的泥岸伸出來：岸線在碼頭下方出水，到碼頭尾端剛好跟木板同高，往後升成土坡擋住後方；
   兩側往前彎成小灣，位置跟原本左右兩塊泥灘的水線一致（上面的石頭、倒木、蕨類不用搬），外緣緩緩沒入水裡，沒有切斷的邊 */
{ const CX=1.05, x0=-44, x1=46, z0=-17, z1=70, w=x1-x0, d=z1-z0, cx=(x0+x1)/2, cz=(z0+z1)/2, g=new T.PlaneGeometry(w,d,150,145); g.rotateX(-Math.PI/2); const p=g.attributes.position, uv=g.attributes.uv;
  const keep=new Uint8Array(p.count);
  W.coveShoreZ=x=>shoreZ(x);   /* 小灣的水線（給搏魚時把魚擋在水裡用） */
  const shoreZ=x=>Math.max(-13.5,2.9-17*Math.pow(Math.abs(x-CX)/11.2,6))+Math.sin(x*.55)*.45+Math.sin(x*1.7+1)*.16;
  for(let i=0;i<p.count;i++){ const x=p.getX(i)+cx, z=p.getZ(i)+cz, zs=shoreZ(x), sl=(shoreZ(x+.25)-shoreZ(x-.25))/.5, dist=(z-zs)/Math.sqrt(1+sl*sl);
    const A=.95+.32*sstep(12,5,Math.abs(x-CX)), outer=sstep(0,1,Math.min((x-x0)/8,(x1-x)/8,(z1-z)/8));
    let y=-.45+A*sstep(-2.6,3.3,dist)+2.6*sstep(8,45,dist)*sstep(2,8,z)+(.05*Math.sin(x*2.1+z*1.3)+.035*Math.sin(x*5.3-z*3.1))*sstep(0,3,dist);
    y-=3.4*sstep(-1.2,-4.2,dist);   /* 淺灘往外很快變深，切口落在 3 公尺以下的深水裡，水色會把它蓋掉，看不到鋸齒邊 */
    y=-3.85+(y+3.85)*outer; p.setY(i,y); keep[i]=(dist>-4.8&&outer>.02)?1:0; uv.setXY(i,uv.getX(i)*w/11,uv.getY(i)*d/13); }
  /* 水很清，水下的地形會整片透出來像陸地：只保留岸上和離水線 2.8 公尺內的淺灘，其餘（小灣中央、外緣）的三角形直接拿掉 */
  { const ix=g.index.array, out=[]; for(let t=0;t<ix.length;t+=3){ if(keep[ix[t]]||keep[ix[t+1]]||keep[ix[t+2]]) out.push(ix[t],ix[t+1],ix[t+2]); } g.setIndex(out); }
  g.computeVertexNormals(); const m=new T.Mesh(g,mudMat); m.position.set(cx,0,cz); m.receiveShadow=true; m.userData.lake=true; m.visible=!(W.isSea&&W.isSea()); W.scene.add(m); BANKS.push(m);
  if(W.fishingPhysics&&W.fishingPhysics.addBox){ const PHY=W.fishingPhysics, on=()=>m.visible; PHY.addBox({x:x0,y:-1,z:4.6},{x:x1,y:4,z:z1},on,"岸"); PHY.addBox({x:x0,y:-1,z:-12.5},{x:-10.6,y:4,z:4.6},on,"岸"); PHY.addBox({x:12.8,y:-1,z:-12.5},{x:x1,y:4,z:4.6},on,"岸"); } }

// The water shader allows submerged fish through and does not write depth.
// Draw the bank first so water hides the submerged cut edge from high angles.
for(const shore of BANKS)shore.renderOrder=-3;

/* ---------- 掃描 3D 模型 ---------- */
if(T.GLTFLoader){
  const gl=new T.GLTFLoader(mgr);
  const place=(file,list)=>gl.load(file,g=>{ g.scene.traverse(o=>{ if(o.isMesh&&o.material){ o.material.envMapIntensity=1; } });
    for(const it of list){ const c=g.scene.clone(true); c.position.set(it[0],it[1],it[2]); c.rotation.set(it[4]||0,it[3]||0,it[5]||0); c.scale.setScalar(it[6]||1); c.userData.lake=true; c.visible=!(W.isSea&&W.isSea());
      if(/trunk|stump|branches|rock/.test(file)){
        c.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(c),height=bb.max.y-bb.min.y;
        const immersion=file.includes('branches')?.1+height*.2:file.includes('rock')?.22:Math.max(.42,height*.2);
        c.position.y+=Math.min(it[1],-immersion)-bb.min.y;
        c.traverse(m=>{if(!m.isMesh)return;const wet=mat=>{const k=mat.clone(),prev=k.onBeforeCompile;k.roughness=Math.max(.72,k.roughness||.8);
          k.onBeforeCompile=sh=>{if(prev)prev(sh);sh.vertexShader='varying float vWetY;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWetY=(modelMatrix*vec4(transformed,1.0)).y;');
            sh.fragmentShader='varying float vWetY;\n'+sh.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb*=mix(.58,1.0,smoothstep(-.08,.24,vWetY));\n#include <dithering_fragment>');};k.customProgramCacheKey=()=> 'shore-wet';return k;};
          m.material=Array.isArray(m.material)?m.material.map(wet):wet(m.material);});
      }
      W.scene.add(c);if(/trunk|stump|branches|rock/.test(file)){W.optics.add(c);W.submerged.add(c);} if(/trunk|stump|branches|rock/.test(file)) W.fishingPhysics.addObject(c,()=>c.visible,file.includes("rock")?"岸邊岩石":"倒木樹枝"); } });
  place('dead_tree_trunk_02.glb',[[-5.8,-.2,-9.5,.6,0,.05,1.1],[7.5,-.25,-16,-1.1,0,0,1.0],[-13,-.15,-22,2.2,0,0,1.2],[2,-.3,-26,.2,0,0,1.3]]);
  place('tree_stump_01.glb',[[3.9,-.14,-7.6,1,0,0,1.0],[-8.2,-.12,-14,2,0,0,1.3],[10,-.18,-24,0,0,0,1.4],[-3,-.2,-30,1.2,0,0,1.5]]);
  place('tree_stump_02.glb',[[-3.4,-.12,-5.2,.4,0,0,.8],[12.5,-.12,-11,1.7,0,0,1.1],[5.5,-.15,-34,2.5,0,0,1.6]]);
  place('dry_branches_medium_01.glb',[[-1.6,.03,-13,.4,0,0,1.6],[4.6,.03,-19,1.2,0,0,1.8],[-4.0,.03,-20,2.6,0,0,1.5],[1.2,.03,-9,2.0,0,0,1.2]]);
  place('rock_moss_set_01.glb',[[-7.2,-.25,-6,.5,0,0,.8],[-9.8,0,-10.6,2,0,0,.7],[10.2,-.2,-7,1,0,0,.75]]);
  place('fern_02.glb',[[-9.2,.36,-4.6,0,0,0,1.6],[-11.2,.42,-8.2,1,0,0,1.8],[-8.8,.28,-9.6,2,0,0,1.4],[12,.4,-6,1.5,0,0,1.6],[14,.45,-10,.3,0,0,1.7]]);
  /* 岸邊散植（Poly Haven CC0）：每株單獨取出，射線貼地種在泥灘陸地側 */
  const ZONES=[[-15.5,-9.5,-12.5,-1.5],[12.5,17.5,-14.5,-3.5]], BACK=[[-15.8,-14.3,-12.5,-1.5],[16,17.3,-14.5,-3.5]], rc=new T.Raycaster(), dn=new T.Vector3(0,-1,0);
  let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return (seed-1)/2147483646; };
  function groundY(x,z){ rc.set(new T.Vector3(x,6,z),dn); const h=rc.intersectObjects(BANKS,false)[0]; return h?h.point.y:null; }
  const scatter=(file,n,hMin,hMax,zones,minY)=>gl.load(file,g=>{
    const kinds=g.scene.children.filter(o=>{ let m=false; o.traverse(x=>{ if(x.isMesh) m=true; }); return m; }).map(o=>{
      const w=new T.Group(); const c=o.clone(true); w.add(c); w.updateMatrixWorld(true); const b=new T.Box3().setFromObject(w), ct=b.getCenter(new T.Vector3());
      c.position.x-=ct.x; c.position.z-=ct.z; c.position.y-=b.min.y; return {w,h:b.max.y-b.min.y}; });
    if(!kinds.length) return;
    // 同一種植物的所有株改用實例化：位置、大小、方向和亂數順序都跟以前一樣，只是一種一次畫完
    const perKind=new Map(), tmp=new T.Object3D();
    for(let i=0;i<n;i++){ const z=zones[i%zones.length], x=z[0]+rnd()*(z[1]-z[0]), zz=z[2]+rnd()*(z[3]-z[2]), y=groundY(x,zz);
      if(y===null||y<minY) continue; const k=kinds[Math.floor(rnd()*kinds.length)];
      tmp.scale.setScalar((hMin+rnd()*(hMax-hMin))/Math.max(k.h,1e-3)); tmp.position.set(x,y-.02,zz); tmp.rotation.set(0,rnd()*Math.PI*2,0); tmp.updateMatrix();
      if(!perKind.has(k)) perKind.set(k,[]); perKind.get(k).push(tmp.matrix.clone()); }
    for(const [k,mats] of perKind){ k.w.traverse(o=>{ if(o.isMesh){ o.castShadow=false; if(o.material){ o.material.envMapIntensity=.9; } } });
      { const pts=new Float32Array(mats.length*3); mats.forEach((mx,i)=>{ pts[i*3]=mx.elements[12]; pts[i*3+1]=mx.elements[13]; pts[i*3+2]=mx.elements[14]; }); k.pts=pts; }
      instanceCopies(T,k.w,mats).forEach(im=>{ im.userData.lake=true; im.userData.veg=true; im.userData.lodPts=k.pts;   /* 每一株的位置，給遠近切換算距離 */ im.visible=!(W.isSea&&W.isSea()); W.scene.add(im); if(window.__resourcePolicy?.mobile&&W.reflHide) W.reflHide(im); }); } });
    // 手機上岸邊小草不畫進倒影：倒影解析度低，本來就只是一抹綠，省下整個倒影繪製的一大半
  scatter('grass_medium_01.glb',34,.3,.6,ZONES,.12);
  scatter('grass_medium_02.glb',14,.35,.7,ZONES,.12);
  scatter('shrub_03.glb',10,.6,1.1,ZONES,.2);
  scatter('fir_sapling_medium.glb',7,3.5,5.5,BACK,.25);
  place('shrub_02.glb',[[-12.8,.46,-5.6,.5,0,0,1.2],[-13.4,.46,-11,2,0,0,1.0],[15,.46,-8,1,0,0,1.1]]);
  /* 碼頭後方那段岸上的植物：草靠水邊、灌木在中段、小樹在坡上；碼頭正後方留一條 3 公尺寬的空地當小路 */
  { const REAR=[[-19,-2.2,6.5,13],[2.2,19,6.5,13]], REARB=[[-20,-3,12,23],[3,20,12,23]];
    scatter('grass_medium_01.glb',22,.3,.6,REAR,.3); scatter('grass_medium_02.glb',10,.35,.7,REAR,.3);
    scatter('shrub_03.glb',6,.6,1.1,REARB,.6); scatter('fir_sapling_medium.glb',5,3.5,5.5,REARB,.8);
    const gy=(x,z,d)=>{ const y=groundY(x,z); return y===null?d:y; };
    place('shrub_02.glb',[[-6.5,gy(-6.5,10,.9),10,.8,0,0,1.1],[8,gy(8,11.5,.9),11.5,2.2,0,0,1.0]]);
    place('fern_02.glb',[[-3.6,gy(-3.6,7.4,.8),7.4,0,0,0,1.5],[4.2,gy(4.2,8,.8),8,1.2,0,0,1.6],[-9,gy(-9,8.6,.8),8.6,2,0,0,1.4]]); }
}
return {sched,useSet};
}
