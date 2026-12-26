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
// A bright panorama records the camera exposure at capture, not the solar
// elevation in the game. A single clock gates the sky, the light and its glints.
function outdoorSun(h){
  const t=Math.max(0,Math.min(1,Math.min(h-6,18.4-h)/.32));
  return t*t*(3-2*t);
}
function createReal(W,P,initialSet,initialHour){
'use strict';
const T=THREE, U=W.U;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// 同一腳架拍攝的三張湖景，依序是破曉、日出後及入夜。
const SETS={
 lake:{pre:'env_',meta:{dawn:{u:.3633,el:6.33,exp:.62,lc:[1.0,.72,.52],li:1.2,light:.7},day:{u:.3496,el:5.62,exp:1.0,lc:[1.0,.96,.90],li:2.4,light:1},night:{u:.6865,el:44.3,exp:.60,lc:[.55,.62,.85],li:.5,light:.3}}},
 ice:{pre:'ice_',meta:{dawn:{u:.6191,el:17.05,exp:.9,lc:[.9,.93,.97],li:1.4,light:.85},day:{u:.5996,el:28.3,exp:1.0,lc:[1.0,.96,.9],li:2.5,light:1},night:{u:.6191,el:17.05,exp:.9,lc:[.55,.62,.85],li:.5,light:.3}}},
 sea:{pre:'sea_',meta:{dawn:{u:.3623,el:4.92,exp:.305,lc:[1.0,.72,.5],li:1.3,light:.7},day:{u:.3447,el:48.16,exp:.568,lc:[1.0,.95,.88],li:2.6,light:1},night:{u:.3486,el:17.23,exp:1.343,lc:[.6,.68,.9],li:.45,light:.35}}}};
let SET='', META=SETS.lake.meta, started=false, shownSet='', photoOn=1;
const moisture={value:0};let lastWetTime=0;
const YAW=.25; U.uYaw.value=YAW;
const mgr=new T.LoadingManager();
const tl=new T.TextureLoader(mgr);
const prep=t=>{ t.generateMipmaps=false; t.minFilter=T.LinearFilter; t.magFilter=T.LinearFilter; t.wrapS=T.RepeatWrapping; t.wrapT=T.ClampToEdgeWrapping; return t; };
// 海面倒影要用模糊的天空：全景小圖帶完整的縮圖層級
const soft=t=>{t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t;};
const tex={}, env={};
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
  (window.__NET?window.__NET.blob(url):fetch(url).then(r=>{ if(!r.ok) throw new Error('http '+r.status); return r.blob(); }))
    .then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}))
    .then(bm=>{ let im=bm; try{ if(window.__imageBudget&&window.__imageBudget.resize){ im=window.__imageBudget.resize(bm); if(im!==bm&&bm.close) bm.close(); } }catch(_){ im=bm; }
      try{ im.__assetURL=String(url).split('/').pop(); }catch(_){}
      t.image=im; t.flipY=false; t.preFlipped=true; t.needsUpdate=true; try{ if(W.renderer&&W.renderer.initTexture) W.renderer.initTexture(t); }catch(_){}
      end(); if(onLoad) onLoad(t); })
    .catch(()=>{ end(); tl.load(url,x=>{ t.image=x.image; t.flipY=true; t.preFlipped=false; t.needsUpdate=true; if(onLoad) onLoad(t); },undefined,onErr); });
  return t; }
// Sea daylight also supplies the cloud density field for the other maps.
// A shared texture remains live when the player returns to the lake.
let cloudPending=true,cloudFailed=false,cloudPhoto=null;
function disposePhoto(photo){
  photo.band?.dispose();
  if(photo.full!==U.uCloudPlate.value)photo.full?.dispose();
  if(cloudPhoto===photo)cloudPhoto=null;
  photo.hz?.dispose();
}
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
  if(!photo.full&&id==='sea_day'&&!cloudFailed){
    photo.full=U.uCloudPlate.value;
    if(cloudPending)cloudPhoto=photo;
    else done();
  }
  if(!photo.full){photo.full=prep(panoLoad(prefix+k+'_full.jpg',done,failed));if(SET==='sea')soft(photo.full);}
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
function useSet(name){ if(name===SET)return;SET=name; META=SETS[name].meta;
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
// Reuse the photographic cumulus field. Only its blue-to-red contrast
// contributes to cloud density, so the baked sun never becomes a second disc.
U.uCloudPlate.value=soft(prep(panoLoad('sea_day_full.jpg',()=>{
  cloudPending=false;
  if(cloudPhoto&&++cloudPhoto.n===2)cloudPhoto.ready=true;
  cloudPhoto=null;
  U.uCloudReady.value=1;W.invalidateEnvironment();
},()=>{
  cloudPending=false;cloudFailed=true;
  if(cloudPhoto)cloudPhoto.retryAt=Date.now()+5000;
  cloudPhoto=null;
})));
/* Start the saved view before requesting woodland props or speculative fish. */
if(Number.isFinite(initialHour)){
  const [a,b]=sched(initialHour);
  loadKey(a);loadKey(b);
}
/* 目前這個地點、這個時段要用的實拍照片是不是都載好了（換地點時黑幕等這個） */
/* 現在這個時段的天空照片（素材排隊時算急件） */
W.photoFiles=(h,next)=>{ const [a,b,m]=sched(h),pre=SETS[SET].pre; return (next?[b]:m>.02||a===b?[a,b]:[a]).flatMap(k=>[pre+k+'_band.jpg',pre+k+'_full.jpg']); };
/* 某個地點、某個時段會用到的照片：還在湖邊時先存好出海要用的 */
W.photoFilesFor=(set,h)=>{ const [a,b]=sched(h),pre=SETS[set]?.pre; return pre==null?[]:[...new Set([a,b])].flatMap(k=>[pre+k+'_band.jpg',pre+k+'_full.jpg']); };
W.photoReady=h=>{ try{ const [a,b]=sched(h); loadKey(a); loadKey(b); const A=tex[SET+'_'+a], B=tex[SET+'_'+b]; return !!(A&&A.ready&&B&&B.ready); }catch(e){ return true; } };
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
  /* 深夜係數：18:25 起轉暗，20:24～04:06 為深夜，日出前逐漸轉亮。照片曝光、光照一起壓暗，天空與水面反射一致 */
  const H=((h%24)+24)%24, ss=(a0,a1,x)=>{ const t=Math.min(1,Math.max(0,(x-a0)/(a1-a0))); return t*t*(3-2*t); };
  const nk=H>=12?ss(18.42,20.4,H):1-ss(4.1,5.96,H), deep=SET==='sea'?.04:SET==='lake'?.14:.07; U.uNight.value=nk; U.uNightDeep.value=deep;
  const night=L(+(a==='night'),+(b==='night')), day=L(+(a==='day'),+(b==='day'));
  sunDir(META.day,U.uPhotoDayDir.value);
  U.uPhotoPhase.value.set(+(SET==='lake'),day,night);
  // The near snag is at column 2751 by day and 2714 at dawn. Register
  // the two exposures before blending the shore, its reflection and haze.
  const dawnOffset=SET==='lake'?-37/8192:0;
  U.uPanoOffset.value.set(a==='dawn'?dawnOffset:0,b==='dawn'?dawnOffset:0,dawnOffset);
  let sunVisibility=outdoorSun(H);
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
  // Crossfade from warm low sunlight to cool skylight and suppress highlights
  // from long-exposure source plates as soon as direct light is lost.
  const li=L(MA.li,MB.li)*(1-wx.cloud*.75-wx.rain*.15)*(1-.6*nk)*(.63+.37*Math.max(sunVisibility,night));
  return {dir, sunVisibility, lc:[L(MA.lc[0],MB.lc[0])*li,L(MA.lc[1],MB.lc[1])*li,L(MA.lc[2],MB.lc[2])*li],
    exp:Math.exp(L(Math.log(MA.exp),Math.log(MB.exp)))*(1-wx.cloud*.15), light:L(MA.light,MB.light)*(1-wx.cloud*.3)*(1-.55*nk)};
});

/* ---------- 碼頭：實拍風化木板材質 ---------- */
const rep=(t,x,y,srgb)=>{ t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(x,y); t.anisotropy=8; if(srgb) t.encoding=T.sRGBEncoding; return t; };
const dDiff=tl.load('dock_diff.jpg'), dNor=tl.load('dock_nor.jpg'), dRough=tl.load('dock_rough.jpg');
if(P.dockMats){ const {plankMat,postMat,beamMat}=P.dockMats;
  Object.assign(plankMat,{map:rep(dDiff,.078,1.035,true),normalMap:rep(dNor,.078,1.035),roughnessMap:rep(dRough,.078,1.035),roughness:1}); plankMat.needsUpdate=true;   // 一片木板只對到照片上一塊板子，少掉一節一節的接縫
  // 木樁和橫樑：同一張照片、不同的鋪法。圖片下載完才會補進每一份複本（直接複製還沒載好的貼圖，複本永遠是空的，木樁就只剩一片素色）
  const woodV=createTextureVariants(T,tl),wood=(f,srgb,k)=>{const t=woodV(f,.4,k);if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;};
  [postMat,beamMat].forEach((m,i)=>{Object.assign(m,{map:wood('dock_diff.jpg',true,1.6+i*1e-4),normalMap:wood('dock_nor.jpg',false,1.6+i*1e-4),roughnessMap:wood('dock_rough.jpg',false,1.6+i*1e-4),roughness:1,color:new T.Color(.75,.72,.68)});m.needsUpdate=true;});
  // 木樁：泡水多年的圓木樁——深褐、木紋直向、霧面不反光（原本用木板照片橫貼，加上反射天空，看起來像金屬管）
  { const pm=postMat; pm.map.rotation=Math.PI/2; pm.normalMap.rotation=Math.PI/2; pm.map.repeat.set(1.6,.5); pm.normalMap.repeat.set(1.6,.5); pm.roughnessMap=null;
    pm.color=new T.Color(.42,.34,.27); pm.roughness=.96; pm.metalness=0; pm.envMapIntensity=.25; pm.needsUpdate=true; } }

/* ---------- 岸邊泥灘（實拍泥土落葉材質） ---------- */
const mud={map:rep(tl.load('mud_diff.jpg'),1.12,1.12,true),normalMap:rep(tl.load('mud_nor.jpg'),1.12,1.12),roughnessMap:rep(tl.load('mud_rough.jpg'),1.12,1.12)};
W.mudTex=mud.map;const mudMat=new T.MeshStandardMaterial(Object.assign({roughness:1,vertexColors:true,envMapIntensity:.58},mud));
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
/* 岸上的土：同一張泥土照片用兩種比例疊起來，看不出重複；太紅的地方拉回灰褐；長青苔和短草的地方換成草皮照片，邊緣跟著地面紋理參差 */
{const prev=mudMat.onBeforeCompile,key=mudMat.customProgramCacheKey(),turf={value:rep(tl.load('models/wonders/tex/grass_d.jpg'),1,1,true)};
 mudMat.customProgramCacheKey=()=>key+'-soil';
 mudMat.onBeforeCompile=function(sh,r){prev.call(this,sh,r);sh.uniforms.uTurf=turf;sh.uniforms.uFill=W.U.uFill;
  sh.vertexShader='varying vec3 vSoil;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvSoil=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader='uniform sampler2D uTurf;uniform vec3 uFill;varying vec3 vSoil;float sh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float sn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh2(i),sh2(i+vec2(1.,0.)),f.x),mix(sh2(i+vec2(0.,1.)),sh2(i+1.),f.x),f.y);}\n'+sh.fragmentShader.replace('#include <map_fragment>',`
   {vec3 a0=mapTexelToLinear(texture2D(map,vUv)).rgb,a1=mapTexelToLinear(texture2D(map,vUv.yx*.41+.37)).rgb,so=mix(a0,a1,.42);float n=sn2(vSoil.xz*.42+3.)*.62+sn2(vSoil.xz*1.35)*.38,l=dot(so,vec3(.3,.55,.15));
    so=mix(vec3(l),so,.52)*vec3(.98,.95,.88)*(.82+.40*sn2(vSoil.xz*.19+8.));
    vec3 tf=mapTexelToLinear(texture2D(uTurf,vSoil.xz*.52)).rgb*.62+mapTexelToLinear(texture2D(uTurf,vSoil.zx*.17+.4)).rgb*.38;
    float g=smoothstep(.34,.60,n+(l-.12)*.9)*smoothstep(.10,.42,vSoil.y);so=mix(so,tf*vec3(.60,.86,.42),g*.78);
    diffuseColor.rgb*=so;}`).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*uFill*2.1;');};}
// The bank is drawn before the lake. Only the submerged part can be hidden
// by water. In particular, camera elevation no longer decides where land ends.
const cove=lakeCove(T),groundY=cove.surface;
const bank=new T.Mesh(cove.geometry,mudMat);
bank.name='CoveBank';bank.receiveShadow=true;bank.userData.lake=true;
bank.visible=!(W.isSea&&W.isSea());bank.renderOrder=-3;
W.scene.add(bank);W.drawVisibility?.shore(bank);
W.coveGround={cove,mat:mudMat,mesh:bank};
W.coveShoreZ=x=>x>=-43&&x<=45?cove.shoreZ(x):Infinity;
W.coveTrees=coveTrees(cove);
{const reeds=coveSedges(T,cove,U);reeds.visible=bank.visible;W.scene.add(reeds);W.reedMesh=reeds;W.drawVisibility?.add(reeds,.65);}
U.uCoveField.value=cove.tex;U.uCoveUV.value.copy(cove.uvMap);
if(W.fishingPhysics){
  const box=(l,r,z)=>W.fishingPhysics.addBox({x:l,y:-1,z},{x:r,y:4,z:69},()=>bank.visible,'岸');
  // Keep the narrow, steep flanks of the inlet navigable.
  box(-43,-10.6,-12.6);box(12.7,45,-12.6);
  const cuts=[-10.6,-10,-9.45,-8.7,-7.8,-6.6,-5,1.05,7.1,8.7,9.9,10.8,11.55,12.1,12.7];
  for(let i=1;i<cuts.length;i++){
    const l=cuts[i-1],r=cuts[i];
    box(l,r,cove.shoreZ((l+r)*.5)-.15);
  }
}

/* ---------- 掃描 3D 模型 ---------- */
if(T.GLTFLoader){
  const gl=new T.GLTFLoader(mgr),loaded=new Map();
  const load=(file,ready)=>{
    if(!loaded.has(file))loaded.set(file,new Promise((resolve,reject)=>gl.load(file,resolve,undefined,reject)));
    loaded.get(file).then(ready,error=>console.warn('Bank asset',file,error));
  };
  const place=(file,list)=>load(file,g=>{ g.scene.traverse(o=>{ if(o.isMesh&&o.material){ o.material.envMapIntensity=1; } });
    for(const it of list){ const c=g.scene.clone(true); c.position.set(it[0],it[1],it[2]); c.rotation.set(it[4]||0,it[3]||0,it[5]||0); c.scale.setScalar(it[6]||1); c.userData.lake=true; c.visible=!(W.isSea&&W.isSea());
      if(/fern|shrub/.test(file)){
        c.updateMatrixWorld(true);
        for(const part of c.children){
          const b=new T.Box3().setFromObject(part),pt=b.getCenter(new T.Vector3());
          const soil=groundY(pt.x,pt.z);
          if(soil<-.08){part.visible=false;continue;}
          part.position.y+=(soil-b.min.y-.08)/c.scale.y;
        }
      }
      if(/trunk|stump|branches/.test(file)){
        c.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(c),height=bb.max.y-bb.min.y;
        const immersion=file.includes('branches')?.1+height*.2:Math.max(.42,height*.2);
        c.position.y+=Math.min(it[1],-immersion)-bb.min.y;
        c.traverse(m=>{if(!m.isMesh)return;const wet=mat=>{const k=mat.clone(),prev=k.onBeforeCompile;k.roughness=Math.max(.72,k.roughness||.8);
          k.onBeforeCompile=sh=>{if(prev)prev(sh);sh.vertexShader='varying float vWetY;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWetY=(modelMatrix*vec4(transformed,1.0)).y;');
            sh.fragmentShader='varying float vWetY;\n'+sh.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb*=mix(.58,1.0,smoothstep(-.08,.24,vWetY));\n#include <dithering_fragment>');};k.customProgramCacheKey=()=> 'shore-wet';return k;};
          m.material=Array.isArray(m.material)?m.material.map(wet):wet(m.material);});
      }
      W.scene.add(c);if(/trunk|stump|branches/.test(file)){W.optics.add(c);W.submerged.add(c,{staticLake:true});W.fishingPhysics.addObject(c,()=>c.visible,"倒木樹枝");} } });
  place('dead_tree_trunk_02.glb',[[-5.8,-.2,-9.5,.6,0,.05,1.1],[7.5,-.25,-16,-1.1,1.18,.25,1.0],[-13,-.15,-22,2.2,-.42,.55,1.35],[2,-.3,-26,.2,.9,-.7,.85]]);   // 同一根枯木：傾角、倒向、粗細都不同，不會看出是複製的
  place('tree_stump_01.glb',[[3.9,-.14,-7.6,1,0,0,1.0],[-8.2,-.12,-14,2,0,0,1.3],[10,-.18,-24,0,0,0,1.4],[-3,-.2,-30,1.2,0,0,1.5]]);
  place('tree_stump_02.glb',[[-3.4,-.12,-5.2,.4,0,0,.8],[12.5,-.12,-11,1.7,0,0,1.1],[5.5,-.15,-34,2.5,0,0,1.6]]);
  place('dry_branches_medium_01.glb',[[-1.6,.03,-13,.4,0,0,1.6],[4.6,.03,-19,1.2,0,0,1.8],[-4.0,.03,-20,2.6,0,0,1.5],[1.2,.03,-9,2.0,0,0,1.2]]);
  place('fern_02.glb',[[-9.2,.36,-4.6,0,0,0,1.6],[-11.2,.42,-8.2,1,0,0,1.8],[-8.8,.28,-9.6,2,0,0,1.4],[12,.4,-6,1.5,0,0,1.6],[14,.45,-10,.3,0,0,1.7]]);
  // Draw a single set of instances per species. Use a repeatable seed per
  // asset so network timing cannot move entire stands when revisiting.
  const shoreBatch=(file,kind,count,seed)=>{
    load(file,g=>{
      const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const bundles=new Map(),tmp=new T.Object3D();
      for(let i=0;i<count;i++){
        const side=i%5,back=side===0;
        let x=(rnd()-.5)*81,z;
        if(back)x=(rnd()-.5)*54;
        if(Math.abs(x)<2.2)x+=x<0?-3:3;
        if(side===1)x=(rnd()<.5?-1:1)*(11.5+6*rnd())+1.05;
        const base=cove.shoreZ(x);
        z=back?5+rnd()*7:base+rnd()*3.4;
        const y=groundY(x,z);if(lakeTrails.dist(x,z)<.7||y<.05||Math.abs(x)<3&&z>5.5||Math.abs(x+7.6)<4.2&&z>8&&z<14)continue;
        const model=g.scene.children[i%Math.min(g.scene.children.length,3)];
        if(!model)continue;
        if(!bundles.has(model)){
          const clone=model.clone(true);clone.position.set(0,0,0);
          const w=new T.Group();w.add(clone);w.updateMatrixWorld(true);
          const bb=new T.Box3().setFromObject(w);
          if(bb.isEmpty())continue;
          const ct=bb.getCenter(new T.Vector3());
          clone.position.set(-ct.x,-bb.min.y,-ct.z);
          const h=bb.max.y-bb.min.y;
          bundles.set(model,{w,h,mats:[],colors:[]});
        }
        const batch=bundles.get(model);
        const size=.34+rnd()*.51;
        cove.shade(x,z,size*.86,.41);
        const sc=size/Math.max(.01,batch.h);
        tmp.position.set(x,y-(.08*size+.02),z);
        tmp.scale.set(sc*(.85+rnd()*.42),sc,sc*(.86+rnd()*.34));
        tmp.rotation.set(0,rnd()*Math.PI*2,0);tmp.updateMatrix();
        batch.mats.push(tmp.matrix.clone());
        const k=.68+rnd()*.4;
        batch.colors.push(kind==='grass'?new T.Color(.76*k,k,.72*k):new T.Color(.50*k,.72*k,.40*k));
      }
      for(const batch of bundles.values()){
        for(const im of instanceCopies(T,batch.w,batch.mats)){
          // Extra copies use the pre-decimated scans even when one plant is near.
          im.geometry=window.__GEOLOD?.variant(im.geometry,'far')||im.geometry;
          im.name='Bank-'+kind;
          const m=im.material=im.material.clone();
          m.envMapIntensity=.65;m.roughness=.94;
          if(m.transparent){
            // The compressed grass atlases have black margins
            // instead of alpha. Reconstruct coverage before writing depth.
            m.transparent=false;m.depthWrite=true;m.alphaTest=.11;
            m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
              float leafL=max(diffuseColor.r,diffuseColor.g);
              diffuseColor.a*=smoothstep(.001,.022,leafL);
              diffuseColor.rgb*=mix(3.55,1.06,smoothstep(.01,.21,leafL));`);};
            m.customProgramCacheKey=()=> 'cove-foliage';
          }
          batch.colors.forEach((c,i)=>im.setColorAt(i,c));
          im.receiveShadow=true;im.renderOrder=-2;im.userData.lake=true;im.userData.veg=true;
          im.visible=bank.visible;W.scene.add(im);W.drawVisibility?.add(im);
          if(W.reflHide)W.reflHide(im);
        }
      }
    });
  };
  /* 岸邊的石頭：和溶洞外牆同一種灰岩。三堆大石加上沿岸散落的碎石，大小照自然崩落的比例（少數大、多數小） */
  loadRocks(T,'lake',s=>{
    const dims=s.stones.map(o=>{const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();return g.boundingBox.getSize(new T.Vector3());});
    const pile=[[0,0,2.5,4],[1.95,.55,1.75,1],[-1.65,.85,1.55,5],[.75,1.75,1.15,0],[-.95,-1.35,1.35,2],[2.75,-.75,.95,6],[-2.55,-.35,.8,3],[.95,-1.15,.62,1],[-.45,1.55,.5,6]];
    for(const [px,pz,turn,k] of [[-7.2,-6,.5,.92],[-9.8,-10.6,2,.86],[10.2,-7,1,.88]]){
      const g=new T.Group(),co=Math.cos(turn),si=Math.sin(turn);g.name='BankRocks';
      pile.forEach(([dx,dz,w0,i],n)=>{const w=w0*k,x=px+dx*k*co+dz*k*si,z=pz-dx*k*si+dz*k*co,h=dims[i].y*w,soil=groundY(x,z),y=Math.max(soil+h*.24,h*(w>1.2?.10:-.10));
        if(soil<y-h*.75&&w<1.2)return;
        g.add(placeRock(T,s,i,[x,y,z],w,turn+n*2.1,(n%3-1)*.10,(n%2-.5)*.14));
        if(soil<y-h*.45)g.add(placeRock(T,s,(i+3)%7,[x+.1*w,(soil+y-h*.5)*.5,z-.1*w],[w*1.35,Math.max(w,(y-soil)*1.9),w*1.35],n*1.3));   // 水深的地方：底下還有一顆，石頭不會懸在水裡
        cove.shade(x,z,w*.62,.62);});
      g.userData.lake=true;g.visible=!(W.isSea&&W.isSea());W.scene.add(g);W.optics.add(g);W.submerged.add(g,{staticLake:true,solid:true});W.fishingPhysics.addObject(g,()=>g.visible,'岸邊岩石');
    }
    let seed=307;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),mats=s.stones.map(()=>[]),tints=s.stones.map(()=>[]),tmp=new T.Object3D();
    for(let i=0;i<46;i++){
      let x=(rnd()-.5)*81;if(Math.abs(x)<2.2)x+=x<0?-3:3;if(i%5===1)x=(rnd()<.5?-1:1)*(11.5+6*rnd())+1.05;
      const z=cove.shoreZ(x)+.2+rnd()*2.38,y=groundY(x,z);if(y<-.1||lakeTrails.dist(x,z)<1.3)continue;
      const w=.34+rnd()**3*2.5,t=i%7,h=dims[t].y*w,k=.80+rnd()*.34;cove.shade(x,z,w*.66,.72);
      tmp.position.set(x,y+h*.20,z);tmp.scale.set(w*(.9+rnd()*.25),w*(.9+rnd()*.3),w*(.9+rnd()*.25));tmp.rotation.set((rnd()-.5)*.3,rnd()*6.283,(rnd()-.5)*.3,'YXZ');tmp.updateMatrix();
      mats[t].push(tmp.matrix.clone());tints[t].push(new T.Color(k,k*.99,k*.97));
    }
    s.stones.forEach((o,t)=>{if(!mats[t].length)return;const im=new T.InstancedMesh(o.geometry,s.material,mats[t].length);mats[t].forEach((m,i)=>{im.setMatrixAt(i,m);im.setColorAt(i,tints[t][i]);});
      im.name='Bank-stone';im.frustumCulled=false;im.castShadow=im.receiveShadow=true;im.renderOrder=-2;im.userData.lake=true;im.userData.veg=true;im.visible=bank.visible;W.scene.add(im);W.drawVisibility?.add(im);
      let tries=0;const slim=()=>{const g=rockLevel(o.geometry,1);if(g!==o.geometry)im.geometry=g;else if(++tries<40)setTimeout(slim,1500);};slim();});   // 碎石用中間版就夠細
  },error=>console.warn('Bank stones',error),mgr);
  shoreBatch('grass_medium_01.glb','grass',68,95);
  shoreBatch('grass_medium_02.glb','grass',50,196);
  place('shrub_02.glb',[[-13,0,-5,.5,0,0,1.25],[15,0,-8,1.05,0,0,1.1],[-6.5,0,10,.8,0,0,1.1],[8,0,11,2.2,0,0,1]]);
  place('fern_02.glb',[[-3.6,0,7.4,0,0,0,1.5],[4.2,0,8,1.2,0,0,1.6],[-9,0,8.6,2,0,0,1.4]]);

}
return {sched,useSet};
}
