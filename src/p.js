/* ===== 月光灣：霜汐的故事 ===== */
const MOON_STORY=[
 {t:'序章・月下的人魚',b:'「你終於來了。我叫霜汐，是守護月潮的人魚。很久以前，這片濕地還是連著大海的河口……可是現在，我的七片月鱗散落在湖裡，沒有它們，我回不了海。」<br><br>「月鱗會吸引在月光下覓食的魚。請你在月夜的月光灣釣魚，幫我把它們找回來。」'},
 {t:'第一片・潮汐的記憶',b:'「每逢滿月，潮水會從海上漲進河口，我就順著月光回家。那時候的水是鹹的，夜裡會發光……就像你現在看到的這樣，只是比現在亮上一百倍。」'},
 {t:'第二片・提燈的漁人',b:'「有個老漁人，每晚都在碼頭掛一盞燈給我。我們從沒說過話，但我知道那盞燈是為我點的。你常站的那座碼頭，就是他當年一塊一塊釘起來的。」'},
 {t:'第三片・堤防',b:'「後來人們築起了堤防。潮水再也進不來，河口慢慢淤成沼澤。最後一次滿月那晚，水面的月光被堤防切斷，我就被困在這裡了。」'},
 {t:'第四片・月鱗的由來',b:'「每一片月鱗，都收著一小段月光。被困住的那一夜我哭了很久，眼淚落下的地方，鱗片也跟著剝落、沉進湖底。」'},
 {t:'第五片・幽靈魚',b:'「你釣過那種會發光的幽靈魚吧？牠們是我的眼淚變成的。牠們一直在湖裡游，替我記得回家的路。」'},
 {t:'第六片・月神鯉',b:'「最後一片月鱗被月神鯉吞下了。牠是月光灣的守護者，不肯把鱗片交給任何人，因為牠怕我一離開，這裡就再也沒有月光。」<br><br>「請你在月夜釣起月神鯉。牠很強，比你見過的任何魚都強。」'},
 {t:'終章・月光之路',b:'「七片月鱗都回來了……你看，水面上的月光連成一條路了。」<br><br>「謝謝你。從今以後，我可以順著月光往返大海與這片濕地。如果你在海上看見我，別驚訝。」<br><br>「這支月神之竿送給你。月神鯉會繼續守護這裡，月夜時牠還會出現——下次，別讓牠失望。」'}];

// The six rocks are lake scenery. Tying them to the nocturnal NPC would let a
// boat park where the rocks appear at dusk. Keep the same footprint while the
// scan is downloading, or if the device cannot load the model.
function installMoonReef(T,W,G,position){
  const reef=new T.Group();
  reef.name='MoonBayReef'; reef.userData.lake=true;
  reef.position.copy(position); reef.visible=(G.loc||'lake')==='lake';
  W.scene.add(reef);
  /* Generated with tools/bake-moon-stones.cjs. Sampled from the six original scans (18 bearings × 9 inner rings and two poles). */
  // Each pair is a radius in 1/40 units of half-extent and a diffuse level in 3/255.
  // Same footprint at every stage, even before the Draco decoder arrives.
  const packed=[
    'ouyyBxDFvusvmoishwhvhvhvjtnupvsuvtyyywsuxuFuEpsrmsjshygtfrgwhvmuJAzousstqupzvvHsIuutnyjwirhufpfthuxrHoIwtnonnqpyvvFwGuxwozltkxmykpixvuwoFqFrztstqysxzzKwGuzwsyozozrztuwwzmGrDvABxypzpuwBwCTCLuDrxysuvsEBDqFpIlGxxuvwuznzpDzAxsMCKyFBzwAxGxMrLuIwKAwtvvuzpzqBpCFFGEDBCFAFBEABxyzABzBAzvxwwxwBuzrvuAFGCCBGyDxFwExBxDwAuBtCtzvBvAwCwByDADvD',
    'vzuBsDrCqyrBrDrBsywzAvDrFyEyByzwwzuAuFtttBsHsDsGtCtBrytrAvzCyECsxgoomhljojliskuxuBuzpymultnrwzuEtFyGqviygBfygzhlsowhwmrsmxlvkymAsxtysCxCoqhpewdBdEgtqmAczgrxlylzkzmBsxuzvzAznvhseycBdDgApkKhFotBnulymxnwvwBwyuMvnvivevdzdAjBstYuUyyurupxpwqszxPqLpNorvkugvfzgzpyyAIBFrDBAyxyxxBxJzNxKzGxxxqumqltmyzABAABAzxpzxAzAyCyDBDwCABBzAyAwAvyxzAu',
    'AxFsxluosrrlsmumxkzjBkBqzoxnwnwmxvAxFAIvwpqrnrlnmmrjAkJkLyDrysvntprqrnsmDtKtzoqtlrjnkonoylMlJmEpyrutqrpqprrsEsBgHvuxnujskpnqFsInEoClBttpqtpsqvtAzjxmEizuqulumtttMtGtDnCjEnyqutuuxxAtvlxjCkLzxzquswBuTuIrFoFlKsGrBwCvEqBmvmBpGnQoMBFBIAOqRmQuNwPwMjOBNsMqJlCkzjImJoLsHnGoGqFmIqInKsJoJoIqInHlGjIoIqBlBmDoEpEnFwFrBoBpDqDuCqCpCoCoBnAnAmzo',
    'gubsasasasatbtdsgpiplsqtsuswqwlygtfsesbt8s8s9tatcshwkvCIAxEyHyJAGBxAlBfweuas8t8u9uatdsirBwytwvytBuCCtuuzuAkvfxar9waxawcvfsCvEtyswsxuzqBwstsssonvjzgwczaxcxfyzBEvGwCsxtzsEsBtuvtqsnGEnuCtfwhDjAlwFrEuGuFvDvEzOzKzAxusCwLtInxnyrBAqszpEuGqKuMRLJLxXHQCJxGxNyMoHpypAoDuEvDtDACECHEBGEIENBICHAHzIxJxBqDzEEEDBwzyzwyyzzzzABBBAyzyzAAAByBACxyx',
    'yABDzAwAwyyCAEyxuwtutvuuxyzwCBEBFzGyDAsAsCrBsyvCxzzzxvvwvutwuyyAEzFuIyGuByqEmBkFmDwECCFxHvBAywuxxEAwHyDrKuIwsEmEjBiCrFEDGvGlGwCrBtDBHEHyCpEyHxGtqCmAizhBvACBCuBlAsywzxBtLvDpAtCoFrMzqCpAkxkzwyzyAwzowxxBxwDtICFuCpFsIxRywCvyrzpxAvAAAABCzzyyBuHBBuCyIyGzJyNwHEBBzyBvDDDBCEEBFCCzBAEIBByxzvCxGzKBIzCDCFDEBDBEBECDCGADzCzDyByAzCADCFFJFGBH',
    'qAwBvEuCrCrFtFsGsCrEuJtFtCtGvEuDtFtDuAAvFAzCsErBtGsBsCtFpFoqtCwDBCHDJCDBxzyoFsJsCxxGrJmtnupBrJmwrxrtwwDrEpypurvoBlFqGywvrBkrlwpAvAqumynuqvwsCnunsnvpCnGoGtyxtvpAlqswyzoulvlwowtuHoujrmBlDsEBJxEzywuBnuurAxpsmtmwoyvwLtyoulGpBsxABDLBBByyyyCvCBsxoypxryzwLAAsCqHIDCyCzDCBCGyHyFEHCBuCsAtBxCGFDHCBExBCAByBABBGBFzEzFAGBGCGABBDDEDMDGFOEMBF'
  ];
  const alphabet='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  const proxy=new T.Group();
  const detail=(()=>{
    // One small seamless granite grain, reused for stone colour and relief.
    const n=64, data=new Uint8Array(n*n*4),noise=new Float32Array(n*n);
    let state=4307;
    for(let i=0;i<noise.length;i++)noise[i]=((state=Math.imul(state,16807)>>>0)/4294967296)-.5;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let height=0;
      for(let k=1;k<=16;k*=2){
        const u=x/k,v=y/k,a=Math.floor(u),b=Math.floor(v),tx=u-a,ty=v-b,mask=n/k-1;
        const sample=(i,j)=>noise[(i&mask)+n*(j&mask)];
        height+=((1-tx)*sample(a,b)+tx*sample(a+1,b))*(1-ty)+((1-tx)*sample(a,b+1)+tx*sample(a+1,b+1))*ty;
      }
      const i=(x+y*n)*4;
      data[i]=data[i+1]=data[i+2]=Math.min(255,Math.max(50,177+height*61));
      data[i+3]=255;
    }
    const tile=new T.DataTexture(data,n,n,T.RGBAFormat);
    tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(4,4);
    tile.generateMipmaps=true;tile.minFilter=T.LinearMipmapLinearFilter;tile.magFilter=T.LinearFilter;tile.needsUpdate=true;
    return tile;
  })();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,envMapIntensity:.52,
    map:detail,bumpMap:detail,bumpScale:.009});
  // Local mesh bounds from rock_moss_set_01.glb, including node offsets.
  const bounds=[
    [-3.914,-.6566,-3.8238,-1.6764,.8161,-.455],
    [-1.2731,-.4656,-3.7672,1.3823,.7964,-.5035],
    [1.982,-.4109,-3.1464,4.0906,.6888,-1.0668],
    [-3.6503,-.661,.6898,-1.5226,1.1073,2.6545],
    [-.7107,-.5726,.1263,1.1067,.6329,3.1249],
    [1.5992,-.5281,.0971,3.7252,.7338,2.8544]
  ];
  for(const [index,[x,y,z,X,Y,Z]] of bounds.entries()){
    const geo=new T.BufferGeometry(),points=[],uv=[],colors=[],faces=[],tint=new T.Color();
    const at=(j,i)=>j===0?0:j===10?163:1+(j-1)*18+i%18;
    // Polar UV discs put an unbroken patch of granite across each upper face.
    for(let j=0;j<=10;j++)for(let i=0;i<((j===0||j===10)?1:18);i++){
      const sample=2*at(j,i),a=i*Math.PI/9,t=j*Math.PI/10;
      const radius=alphabet.indexOf(packed[index][sample])/40;
      const light=alphabet.indexOf(packed[index][sample+1])*3/255;
      points.push(Math.cos(a)*Math.sin(t)*radius,Math.cos(t)*radius,Math.sin(a)*Math.sin(t)*radius);
      const ring=Math.min(j,10-j)/10;
      uv.push(ring*Math.cos(a),ring*Math.sin(a));
      tint.setRGB(light,light*.86,light*.60).convertSRGBToLinear().multiplyScalar(1.43);
      colors.push(tint.r,tint.g,tint.b);
    }
    for(let j=0;j<10;j++)for(let i=0;i<18;i++){
      const a=at(j,i),b=at(j,i+1),c=at(j+1,i),d=at(j+1,i+1);
      if(j>0)faces.push(a,b,c);
      if(j<9)faces.push(c,b,d);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(faces);
    geo.center();
    const size=geo.boundingBox.getSize(new T.Vector3());
    geo.scale((X-x)/size.x,(Y-y)/size.y,(Z-z)/size.z);geo.computeVertexNormals();
    const rock=new T.Mesh(geo,mat);
    rock.name='MoonBayStone'+index;
    rock.position.set((X+x)/2,(Y+y)/2,(Z+z)/2);
    proxy.add(rock);
  }
  function place(model){
    model.scale.setScalar(1.3); model.position.y=-.35;
    reef.add(model);
  }
  place(proxy);
  W.optics?.add(reef); W.submerged?.add(reef,{staticLake:true});
  const ph=W.fishingPhysics;
  const rocks=ph.addObject(reef,()=>reef.visible&&(G.loc||'lake')==='lake','月光灣礁石');
  if(T.GLTFLoader) new T.GLTFLoader().load('rock_moss_set_01.glb',g=>{
    if(!g?.scene?.getObjectByProperty('isMesh',true))return;
    W.submerged?.remove?.(reef); W.optics?.remove?.(reef);
    reef.remove(proxy);
    for(const rock of proxy.children)rock.geometry.dispose();
    detail.dispose(); mat.dispose();
    place(g.scene);
    ph.measure(rocks);
    W.optics?.add(reef); W.submerged?.add(reef,{staticLake:true});
  },undefined,()=>{ /* Keep the six visible collision proxies on failure. */ });
  return reef;
}

function createMoonBay(W,c){
'use strict';
const T=THREE, S=W.scene, G=c.G, SV=c.save; SV.moon=SV.moon||{met:false,sc:0,read:-1,done:false}; const MS=SV.moon;
const ss=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
/* 月亮：NASA 月球影像（公有領域），位置依時間與月相即時計算 */
const MD=new T.Vector3(-Math.sin(.35)*Math.cos(.22),Math.sin(.22),-Math.cos(.35)*Math.cos(.22)).normalize();
const moonTex=new T.TextureLoader().load('moon.jpg'); moonTex.encoding=T.sRGBEncoding;
const moon=new T.Mesh(new T.SphereGeometry(1,32,24),new T.MeshBasicMaterial({map:moonTex,color:new T.Color(1.7,1.7,1.75),fog:false,transparent:false,depthWrite:false,toneMapped:false}));
moon.rotation.y=-1.2; moon.renderOrder=-2; moon.frustumCulled=false; S.add(moon);
/* 月相：依真實日期算月齡（朔望月 29.53 天），以陽光方向即時照亮球體 */
const SYN=29.530588853, NEW0=Date.UTC(2000,0,6,18,14);
// 結局演出時可以暫時指定月相（滿月），演完恢復真實月相
let phaseFix=null;
const phase=()=>phaseFix!=null?phaseFix:((((Date.now()-NEW0)/864e5)/SYN)%1+1)%1, illum=()=>(1-Math.cos(2*Math.PI*phase()))/2;
const PH_EMO=['🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘'], phEmo=()=>PH_EMO[Math.round(phase()*8)%8];
window.__MOONPH={phase,illum,emo:phEmo,dir:(h,out)=>moonDir(h,out),fix:v=>{ phaseFix=v; },dir:(h,out)=>moonDir(h,out)};
const uL={value:new T.Vector3(0,0,1)};
moon.material.onBeforeCompile=sh=>{ sh.uniforms.uL=uL;
  sh.vertexShader='varying vec3 vNw;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNw=normalize(mat3(modelMatrix)*normal);');
  sh.fragmentShader='uniform vec3 uL;\nvarying vec3 vNw;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n  float lit_=smoothstep(-0.06,0.12,dot(normalize(vNw),uL));\n  diffuseColor.rgb*=mix(0.035,1.0,lit_);'); };
const toV=new T.Vector3(), rgt=new T.Vector3(), upY=new T.Vector3(0,1,0);
/* 月亮真實軌跡：月亮比太陽晚升（月相×24 小時），依台灣緯度 23.7° 算時角→高度角、方位角。
   世界座標與星空相同：往 −Z 是南、+Z 是北、−X 是東。 */
const LAT=23.7*Math.PI/180, DEC=8*Math.PI/180;
function moonDir(hour,out){ const H=((hour-12-phase()*24)/24)*2*Math.PI;            // 時角：0＝正南上中天
  const sa=Math.sin(LAT)*Math.sin(DEC)+Math.cos(LAT)*Math.cos(DEC)*Math.cos(H), alt=Math.asin(sa);
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(LAT)-Math.tan(DEC)*Math.cos(LAT));   // 由南起算、往西為正
  const ch=Math.cos(alt); return out.set(-Math.sin(az)*ch*-1,Math.sin(alt),-Math.cos(az)*ch); }
const hc=document.createElement('canvas'); hc.width=hc.height=128; { const x=hc.getContext('2d'), g=x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'rgba(200,220,255,.55)'); g.addColorStop(.35,'rgba(150,180,255,.18)'); g.addColorStop(1,'rgba(120,150,255,0)'); x.fillStyle=g; x.fillRect(0,0,128,128); }
const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(hc),blending:T.AdditiveBlending,depthWrite:false,fog:false,transparent:true}));
halo.renderOrder=-2; S.add(halo);
/* 霜汐：坐在岩石上的美人魚（岩石用 Poly Haven 掃描模型） */
const spot=(typeof SPOTS!=='undefined'&&SPOTS.find(s=>s.id==='moon'))||{pos:[-10,-40],head:.35};
const fw=new T.Vector3(-Math.sin(spot.head),0,-Math.cos(spot.head)), rt=new T.Vector3(Math.cos(spot.head),0,-Math.sin(spot.head));
const NP=new T.Vector3(spot.pos[0],0,spot.pos[1]).addScaledVector(fw,11).addScaledVector(rt,3.5);
installMoonReef(T,W,G,NP);
// Face the player from the gap between rocks 2 and 5. The active tail
// sweeps a larger radius than the torso when following the player's boat.
NP.x-=.32; NP.z-=.30;
const npc=new T.Group(); npc.position.copy(NP); npc.visible=false; S.add(npc);
// 夜裡的霜汐：用自己的貼圖發光（天越暗越亮），旁邊再放一盞月光，照出臉、頭髮和鱗片的立體感
const merMats=[], moonL=new T.PointLight(0xc8d8ff,0,10,1.3); moonL.position.set(1.2,2.6,1.6); npc.add(moonL);
const moonL2=new T.PointLight(0x8fb0ff,0,7,1.5); moonL2.position.set(-1.4,1.4,-1.0); npc.add(moonL2);
function merNight(){ const lt=W.info?W.info.light:1, k=Math.max(0,.65-lt); merMats.forEach(m=>m.emissiveIntensity=.046+k*.20); moonL.intensity=k*2.6; moonL2.intensity=k*1.6; }
/* Keep the waterline and dialogue anchor stable as the swimmer arrives.
   The rescue GLB is the same sculpt with uncompressed geometry. */
let mer3=null,merRig=null,merClock=0;
function installSwimmer(g){
  if(mer3)return;
  const o=g.scene; o.traverse(x=>{ if(x.isMesh){ const mp=x.material.map; if(mp){ mp.generateMipmaps=false; mp.minFilter=T.LinearFilter; } x.material=new T.MeshStandardMaterial({map:mp||null,vertexColors:!mp&&!!x.geometry.attributes.color,roughness:.42,metalness:.08,emissive:new T.Color(0xe4ecff),emissiveMap:mp||null,emissiveIntensity:.15});  x.frustumCulled=false; } });
  o.updateMatrixWorld(true); const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()), s=1.9/Math.max(sz.y,1e-6); o.scale.setScalar(s);
  o.updateMatrixWorld(true); const b2=new T.Box3().setFromObject(o), c2=b2.getCenter(new T.Vector3()); o.position.set(-c2.x,-.92-b2.min.y,-c2.z);
  mer3=new T.Group(); mer3.add(o); npc.add(mer3); mer3.updateMatrixWorld(true); try{ if(window.__MER){ const ctl=window.__MER.rig(o); merMats.push(ctl.mesh.material); let wv=0;
      merRig={pose:p=>{ ctl.swim(Math.min(.6,p.tail*2.2)); if(p.breathe>.015) ctl.talk(.3); ctl.head(p.headYaw,p.headPitch); if(p.tail>.17&&(wv-=p.dt)<=0){ wv=9; ctl.wave(); ctl.smile(4); } }}; }   // 霜汐：完整骨架與表情，靠近時微笑揮手、說話時嘴巴會動
    else merRig=autoRig(o,'tail'); }catch(e){ console.warn('mer rig',e); }
  /* 魚尾垂進水裡的部分交給水下層，水線附近加上濕潤反光 */
  if(W.optics) W.optics.add(o); if(W.submerged) W.submerged.add(o,{solid:true});
}
if(T.GLTFLoader){
  const loader=new T.GLTFLoader();
  loader.load('models/mermaid_v2.glb',installSwimmer,undefined,()=>{
    loader.load('models/moon_rescue.glb',installSwimmer,undefined,()=>console.warn('Moon Bay swimmer offline'));
  });
}
const glow=new T.Sprite(new T.SpriteMaterial({map:halo.material.map,color:0x66ccff,blending:T.AdditiveBlending,depthWrite:false,transparent:true})); glow.scale.set(4,4,1); glow.position.y=.47; npc.add(glow);
/* 對話介面 */
const st=document.createElement('style'); st.textContent=`
body{--talk-y:calc(var(--act-base) + var(--act-size) / 2)}
#moonTalk{position:fixed;right:var(--talk-right);bottom:calc(var(--talk-y) - 31px);z-index:6;width:62px;height:62px;padding:0;border-radius:50%;border:1px solid rgba(160,210,255,.6);background:radial-gradient(circle at 40% 35%,rgba(90,130,210,.95),rgba(50,40,120,.95));color:#eaf4ff;font-weight:800;font-size:11px;line-height:1.1;box-shadow:0 0 16px rgba(110,180,255,.55);font-family:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;white-space:nowrap}
/* 保留角色上方的泡泡，夾在上方儀表與下方船控之間。只改 transform，不在每幀讀取排版。 */
#moonSay{
  --ml:max(12px,env(safe-area-inset-left,0px));--mr:max(12px,env(safe-area-inset-right,0px));
  --mt:calc(max(var(--hudY,145px),env(safe-area-inset-top,0px) + 145px) + 52px);--mb:calc(env(safe-area-inset-bottom,0px) + 330px);
  --room:calc(100vw - var(--ml) - var(--mr));
  --dx:clamp(0px,var(--sx,50vw) - var(--ml) - 50%,var(--room) - 100%);
  --dy:clamp(0px,var(--sy,40vh) - var(--mt) - 100%,100vh - var(--mt) - var(--mb) - 100%);
  position:fixed;z-index:15;left:var(--ml);top:var(--mt);width:max-content;max-width:min(32em,var(--room));
  transform:translate(var(--dx),var(--dy));padding:8px 13px;border-radius:14px;background:rgba(14,22,40,.87);
  border:1px solid rgba(190,215,255,.35);color:#e9f1ff;font:14px/1.6 "Noto Serif TC",serif;text-align:center;text-wrap:balance;
  pointer-events:none;opacity:0;transition:opacity .35s;text-shadow:0 1px 3px #000
}
body.voyaging:not(.navOpen) #moonSay{--mt:calc(max(var(--hudY,105px),env(safe-area-inset-top,0px) + 105px) + 52px);--mb:calc(env(safe-area-inset-bottom,0px) + 248px)}
@media(orientation:portrait) and (max-height:600px){
  body:not(.voyaging) #moonSay,body.navOpen #moonSay{--mr:calc(122px + env(safe-area-inset-right,0px));--mb:calc(env(safe-area-inset-bottom,0px) + 218px)}
}
@media(orientation:portrait) and (max-height:520px){
  #moonSay{padding:4px 8px;line-height:1.35}
}
@media(orientation:landscape) and (max-height:540px){
  /* 展開選單或持竿時保留搖桿與操作鍵之間的空間。航行時改用羅盤與相機之間的空間。 */
  #moonSay{
    --ml:calc(max(16px,env(safe-area-inset-left,0px)) + 106px);--mr:calc(env(safe-area-inset-right,0px) + 202px);
    top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 30px);transform:translateX(var(--dx))
  }
  body.voyaging:not(.navOpen) #moonSay{
    --ml:calc(max(12px,env(safe-area-inset-left,0px)) + 204px);--mr:calc(max(12px,env(safe-area-inset-right,0px)) + 130px);
    top:calc(env(safe-area-inset-top,0px) + 10px);bottom:auto
  }
}
body.fighting #moonSay{
  left:50%;top:calc(env(safe-area-inset-top,0px) + 52px);bottom:auto;transform:translateX(-50%);max-width:min(32em,80vw)
}
body:is(.sheetOn,.attide,.athome,.cine,.ending,.merDeparture,.underwater,.catching,.intro) :is(#moonTalk,#moonSay),
#moonTalk.hidden,#moonBox.hidden{display:none}#moonTalk.dot::after{content:'';position:absolute;top:4px;right:6px;width:10px;height:10px;border-radius:50%;background:#ffd56a}#moonTalk .ic{font-size:24px}
body:has(#moonBox:not(.hidden)) #toast{top:calc(env(safe-area-inset-top,0px) + 6px)}
#moonBox{position:fixed;inset:0;z-index:25;background:rgba(4,10,24,.72);display:flex;align-items:flex-end;justify-content:center}
#moonBox .mb{width:min(560px,100%);max-height:84vh;overflow:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:linear-gradient(180deg,rgba(18,30,58,.98),rgba(12,18,34,.98));border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));color:#e6f0ff;border-top:1px solid rgba(150,200,255,.35)}
#moonBox h3{margin:0 0 6px;font-size:19px;display:flex;justify-content:space-between;align-items:center;color:#cfe6ff}
#moonBox .ch{margin:14px 0;padding:12px 14px;border-radius:14px;background:rgba(120,170,255,.08);line-height:1.75;font-size:15px}
#moonBox .ch b{display:block;color:#ffd56a;margin-bottom:4px;font-size:14px}#moonBox .ch.lock{opacity:.55;padding:10px 14px}#moonBox .ch.lock b{color:#9fb8d8}#moonBox .ch small{color:#9fb8d8;font-size:12px}#moonBox .ch.tip{background:rgba(255,213,106,.1);border:1px solid rgba(255,213,106,.35)}#moonBox .ch.tip b{color:#ffd56a}#moonBox .ch em{font-style:normal;font-weight:800;color:#ffe9a8}#moonBox .pg{font-size:13px;color:#9fb8d8}`;
document.head.appendChild(st);
const tb=document.createElement('button'); tb.id='moonTalk'; tb.className='hidden'; tb.innerHTML='<span class="ic">🧜‍♀️</span>霜汐'; tb.setAttribute('aria-label','與霜汐說話'); document.body.appendChild(tb);
const box=document.createElement('div'); box.id='moonBox'; box.className='hidden'; box.innerHTML='<div class="mb"></div>'; document.body.appendChild(box);
const unlocked=()=>MS.done?7:MS.met?Math.min(6,MS.sc):0;
function render(){ const n=unlocked(), sc=Math.min(7,MS.sc);
  const pips='🌙'.repeat(sc)+'○'.repeat(7-sc);
  let h=`<h3>霜汐<button class="sbtn" data-m="x">✕</button></h3><div class="pg">月鱗 ${sc}/7　${pips}</div>`;
  if(window.__MERGIFT&&window.__MERGIFT.count()) h+=`<div style="margin:8px 0"><button class="sbtn pri" data-m="album">🖼 月鱗畫像（${((window.__SAVE&&window.__SAVE.merGift)||[]).length}/${window.__MERGIFT.count()}）</button></div>`;   /* 送她回家時留下的畫像 */
  if(!MS.done){ const next=MS.sc>=6?'最後一片在<em>月神鯉</em>的肚子裡。在月光灣的深夜釣起牠。':'在<em>月光灣</em>的<em>深夜（約 19:48～04:48）</em>釣魚，每釣到一條魚有 45% 機率從魚肚裡找到一片月鱗。';
    h+=`<div class="ch tip"><b>🧭 怎麼找月鱗</b>${next}<br><small>找到後回來找霜汐，就會解鎖下一段故事。</small></div>`; }
  for(let i=n;i>=0;i--) h+=`<div class="ch"><b>${MOON_STORY[i].t}</b>${MOON_STORY[i].b}<br>${window.AnglerVoice?.button('moon-'+i)||''}</div>`;
  for(let i=n+1;i<MOON_STORY.length;i++){ const name=i===7?'終章・？？？':MOON_STORY[i].t, cond=i===7?'集齊 7 片月鱗後解鎖':i===6?`找到第 6 片月鱗後解鎖`:`找到第 ${i} 片月鱗後解鎖`;
    h+=`<div class="ch lock"><b>🔒 ${name}</b><small>${cond}</small></div>`; }
  box.firstChild.innerHTML=h; }
tb.addEventListener('click',()=>{ window.AnglerVoice?.stop('bay');if(!MS.met){ MS.met=true; c.toast('🌙 任務：在月夜的月光灣釣魚，找回 7 片月鱗','good',3200); }
  MS.read=unlocked(); c.persist(); render(); box.classList.remove('hidden'); tb.classList.remove('dot'); });
box.addEventListener('click',e=>{ if(e.target===box||e.target.closest('[data-m]'))window.AnglerVoice?.stop('page');if(e.target===box||e.target.closest('[data-m=x]')) box.classList.add('hidden'); if(e.target.closest('[data-m=album]')){ box.classList.add('hidden'); if(window.__MERGIFT) window.__MERGIFT.album(); } });

let act=0;
const active=()=>c.zoneId()==='moon'&&c.period()==='night'&&(G.loc||'lake')!=='sea';
function koiK(){ if(!active()) return 0; return MS.done?1.5:MS.sc>=6?40:0; }
function onCatch(fd){ if(!fd||fd.item||!active()||!MS.met) return;
  if(MS.sc<6&&fd.sp.id!=='moonkoi'&&Math.random()<.25+.3*illum()){ MS.sc++; c.persist(); tb.classList.add('dot'); setTimeout(()=>scaleFx(MS.sc),1200); }
  else if(fd.sp.id==='moonkoi'&&!MS.done&&MS.sc>=6){ MS.sc=7; MS.done=true; c.persist(); c.giveRod(); tb.classList.add('dot');
    setTimeout(()=>{ scaleFx(7); c.toast('🌙 第七片月鱗！月光連成了一條路……去找霜汐吧','good',4000); },1200); } }
/* 找到月鱗：發光的鱗片在畫面中央浮現、旋轉放大，再飛向霜汐按鈕 */
const fx=document.createElement('div'); fx.id='scaleFx'; fx.innerHTML='<i></i><b></b>'; document.body.appendChild(fx);
const st2=document.createElement('style'); st2.textContent=`#scaleFx{position:fixed;left:50%;top:42%;z-index:26;pointer-events:none;display:none;transform:translate(-50%,-50%)}
#scaleFx i{display:block;width:84px;height:110px;margin:0 auto;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:radial-gradient(ellipse at 40% 30%,#ffffff,#cfe6ff 35%,#7fb6ff 70%,rgba(80,140,255,0) 72%);box-shadow:0 0 30px 10px rgba(140,190,255,.8),0 0 70px 20px rgba(120,160,255,.4)}
#scaleFx b{display:block;margin-top:14px;text-align:center;color:#eaf4ff;font-size:22px;font-weight:900;text-shadow:0 0 12px rgba(120,170,255,.9);white-space:nowrap}
#scaleFx.go{display:block;animation:scF 2.6s ease-in-out forwards}#scaleFx.go i{animation:scS 2.6s ease-in-out forwards}
@keyframes scS{0%{transform:scale(.2) rotate(-30deg);opacity:0}20%{transform:scale(1.15) rotate(10deg);opacity:1}35%{transform:scale(1) rotate(0)}100%{transform:scale(.9) rotate(360deg)}}
@keyframes scF{0%,70%{left:50%;top:42%;opacity:1}100%{left:calc(100% - var(--talk-right) - 31px);top:calc(100% - var(--talk-y));opacity:0;transform:translate(-50%,-50%) scale(.3)}}`;
document.head.appendChild(st2);
function scaleFx(n){ fx.querySelector('b').textContent=`🌙 月鱗 ${Math.min(7,n)}/7`; fx.classList.remove('go'); void fx.offsetWidth; fx.classList.add('go');
  if(c.Snd&&c.Snd.fanfare) c.Snd.fanfare(1); if(c.vib) c.vib([30,40,30,40,90]); setTimeout(()=>fx.classList.remove('go'),2700);
  if(n<7) setTimeout(()=>c.toast('找到新的月鱗！去聽霜汐的故事','good',2600),2300); }
let endGlow=0;
const cam=new T.Vector3();
// 靠近月光灣時，霜汐會轉頭看你、輕輕擺尾，並依故事進度主動說話（頭上的對話泡泡）
const say=document.createElement('div'); say.id='moonSay'; say.setAttribute('role','status');
document.body.appendChild(say);
const SAYV=new T.Vector3(); let sayT=0, sayI=0, sayNear=false, sayLast='', sayOn=0;
function sayLines(){ const S=window.__STORY, d=id=>!!(S&&S.done&&S.done(id)), end=c.save&&c.save.story&&c.save.story.ending;
  if(end) return ['我回來看看你。海很好，爸爸（滄淵）也很好。','林秋月說，她在海的那一邊，也看得見碼頭的燈。','今晚的月潮，是為你亮的。','老漁人的椅子……你一直替他擦得很乾淨呢。'];
  const L=[]; if(d('lantern')) L.push('林秋月最近常常坐在浮萍灣，望著碼頭的方向。','謝謝你，把那盞燈帶給她（林秋月）。');
  if(d('c5')) L.push('河口的門外面就是海。我已經四十年沒聞過海的味道了。','如果你在海上遇見很大很大的影子……別怕他。','他（滄淵）其實不兇。他只是一直在找人。');
  else if(d('c3')) L.push('颱風那年倒下的樹，到現在還橫在湖裡。','他（老漁人）說過，總有一天會有人把手記找齊。','浮萍灣那邊……夜裡別划太近。');
  else L.push('……你也是來看燈的嗎？','這座湖，以前每個滿月都會有一盞燈。','你身上，有老漁人手記的味道。');
  return L; }
function updSay(dt,dist,show){ const want=show&&dist<20; if(want&&!sayNear){ sayNear=true; sayT=.6; } if(!want&&sayNear){ window.AnglerVoice?.stop('bay');sayNear=false; sayT=0; say.style.opacity=0; }
  if(!sayNear) return; sayT-=dt; if(sayT<=0){ const L=sayLines(); let t=L[sayI%L.length]; if(t===sayLast&&L.length>1){ sayI++; t=L[sayI%L.length]; } sayI++; sayLast=t;
    if(box.classList.contains('hidden')&&!document.body.matches('.cine,.ending,.catching,.sheetOn,.athome')&&!window.AnglerVoice?.current())
      window.AnglerVoice?.say(window.VoiceScript?.lookup(t),'bay',4.8);
    say.textContent=t; say.style.opacity=1; sayOn=4.8; sayT=8.5; }
  sayOn-=dt; if(sayOn<=0){ say.style.opacity=0; return; }
  SAYV.set(NP.x,NP.y+2.55,NP.z).project(W.camera);
  // 轉身時仍保留正在說的字幕，避免投影到相機後面而消失。
  say.style.setProperty('--sx',SAYV.z<1?Math.round((SAYV.x+1)*.5*innerWidth)+'px':'50vw');
  say.style.setProperty('--sy',SAYV.z<1?Math.round((1-SAYV.y)*.5*innerHeight)+'px':'40vh'); }
function update(dt){ W.camera.getWorldPosition(cam); merNight();
  const nk=W.U.uNight?W.U.uNight.value:0, cl=W.U.uCloud?W.U.uCloud.value:0, vis=nk*(1-.8*Math.min(1,cl));
  moonDir(c.hour?c.hour():22,MD); const above=MD.y>-.02;
  const th=2*Math.PI*phase(), il=illum(); toV.copy(MD).negate(); rgt.crossVectors(MD,upY).normalize();
  uL.value.copy(toV).multiplyScalar(-Math.cos(th)).addScaledVector(rgt,Math.sin(th)).normalize();
  W.U.uMoonDir.value.copy(MD); W.U.uMoonK.value=vis*Math.max(0,il)*(above?Math.min(1,MD.y*8+.2):0); if(W.U.uMoonCol) W.U.uMoonCol.value.set(0,0,0);   // 關掉天空著色器裡的程序化滿月，避免從暗面透出
  moon.visible=halo.visible=!W.U.uReel?.value.x&&vis>.02&&il>.03&&above; if(moon.visible){ moon.position.copy(cam).addScaledVector(MD,780); moon.scale.setScalar(26); { const k=Math.min(1,vis*1.3); moon.material.color.setRGB(1.7*k,1.7*k,1.75*k); }
    halo.position.copy(cam).addScaledVector(MD,770); halo.scale.set(150,150,1); halo.material.opacity=vis*(.25+.75*il); }
  act+=((active()?1:0)-act)*Math.min(1,dt*.8);
  { const ended=c.save&&c.save.story&&c.save.story.ending, nightK=Math.max(0,Math.min(1,(.25-W.info.day)*5)), want=ended&&c.G&&c.G.loc==='lake'?.35*nightK:0;   // 月潮回來後：湖上夜晚永遠帶著淡淡的生物螢光
    endGlow+=(want-endGlow)*Math.min(1,dt*.5); W.U.uBio.value=Math.max(act,endGlow); }
  merClock+=dt; npc.visible=act>.05&&!c.G?.merShow&&!window.__ENDON?.()&&!c.G?.cinePan; if(npc.visible){ if(mer3)mer3.rotation.y=Math.atan2(cam.x-NP.x,cam.z-NP.z); { const tt=merClock, dd=Math.hypot(cam.x-NP.x,cam.z-NP.z), nearK=Math.max(0,Math.min(1,(22-dd)/10)), talk=sayOn>0?1:0;
      if(mer3) mer3.position.y=W.swell(NP.x,NP.z,c.G.t)+Math.sin(tt*1.1)*.031*(1+nearK);   // 在水裡輕輕上下浮動
      if(merRig) merRig.pose({dt,t:tt,tail:.1+.12*nearK,tailF:1.6+.8*nearK,breathe:.012+.01*talk,headPitch:.06+.12*talk*Math.abs(Math.sin(tt*2.2))+.04*Math.sin(tt/2.3),headYaw:.15*Math.sin(tt/3.1)*(1-nearK),headRoll:.1*nearK*Math.sin(tt*.8)}); } glow.material.opacity=.095*act*(0.8+0.2*Math.sin(performance.now()*.002)); }
  updSay(dt,Math.hypot(cam.x-NP.x,cam.z-NP.z),npc.visible&&act>.5&&!(window.__ENDON&&window.__ENDON())&&!(c.G&&c.G.state==='home'));
  const near=npc.visible&&Math.hypot(cam.x-NP.x,cam.z-NP.z)<35; tb.classList.toggle('hidden',!near||act<.5);
  if(near&&MS.read<unlocked()) tb.classList.add('dot'); }
return {update,onCatch,koiK,active,scaleFx};
}
