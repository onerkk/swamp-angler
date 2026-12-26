/* ===== 真實 3D 模型（Sketchfab CC-BY，作者見設定頁） ===== */
const REAL_DIR='models/';
// 魚：[檔名, 模型裡頭朝哪個軸, 選項]
const RFISH={bluegill:['bluegill','+x'],crappie:['crappie','+x'],lmbass:['lmbass','+z'],smbass:['smbass','+z'],channel:['channel','+z'],flathead:['flathead','+z'],
  gar:['gar','+z'],barra:['barra','+x'],golden:['fish_golden','+x',{gold:1}],ghost:['fish_ghost','+x',{ghost:1}],grouper:['grouper','+x'],tuna:['tuna','+z'],marlin:['marlin','-z'],
  ribbon:['ribbon','+z',{one:1}],seaking:['king_v2','up',{king:1}],mermaid:['mermaid6','up',{mer:1}],trout:['trout','+z'],pike:['pike','+z'],reba:['fish_reba','+z'],bowfin:['fish_bowfin','+x'],perch:['fish_mandarin','+x'],amber:['fish_amber','-x'],mahi:['fish_mahi','+z'],sail:['fish_sail','+z'],moonkoi:['fish_moonkoi','+x',{moon:1}],shark:['tigershark','+z'],gwhite:['gwhite','+z'],
  crucian:['fish_crucian','-x'],tilapia:['fish_tilapia','+z'],snakehead:['fish_snakehead','+x'],peacock:['fish_peacock','+z'],
  clarias:['fish_clarias','+x'],spgar:['fish_spgar','-x'],carp:['fish_carp','-x'],silvercarp:['fish_silvercarp','+z'],grasscarp:['fish_grasscarp','+z'],blackcarp:['fish_blackcarp','+x'],arapaima:['fish_arapaima','+z'],
  char:['fish_char','+x'],burbot:['fish_burbot','+x'],porgy:['fish_porgy','-x'],parrot:['fish_parrot','+x'],redbream:['fish_redbream','-x'],emperor:['fish_emperor','+x'],cobia:['fish_cobia','+z'],hardclam:['fish_hardclam','+z'],gomphina:['fish_gomphina','+z'],tellin:['fish_tellin','+z'],razor:['fish_razor','+z'],ghostcrab:['fish_ghostcrab','+z'],fiddler:['fish_fiddler','+z'],mudskip:['fish_mudskip','+z'],ragworm:['fish_ragworm','+z'],hermit:['fish_hermit','+z'],barracuda:['fish_barracuda','+z'],grouper2:['fish_grouper2','+x'],bigeye:['fish_bigeye','+z'],stingray:['fish_stingray','+z'],amberjack:['fish_amberjack','+z'],knifejaw:['fish_knifejaw','+z'],halibut:['fish_halibut','+z'],sunfish:['fish_sunfish','+z'],wrasse:['fish_wrasse','+z'],skipjack:['fish_skipjack','-x'],sawara:['fish_sawara','+x'],yellowfin:['fish_yellowfin','-x'],
  eel:['fish_eel','-x'],mekong:['fish_mekong','+z'],yperch:['fish_yperch','+z'],whitefish:['fish_whitefish','+x'],laketrout:['fish_laketrout','+z'],taimen:['fish_taimen','+z'],gt:['fish_gt','-x'],swordfish:['fish_swordfish','+z'],
  clownfish:['fish_clownfish','+z'],bluetang:['fish_bluetang','+z'],blenny:['fish_blenny','-x'],angelfish:['fish_angelfish','-x'],copperband:['fish_copperband','+z'],threadfin:['fish_threadfin','+x'],seabeast:['fish_seabeast','+z'],seahorse:['fish_seahorse','up',{upYaw:Math.PI}],lobster:['crust_lobster','-x'],prawn:['crust_prawn','-x'],wahoo:['fish_wahoo','+x'],
  scat:['fish_scat','+z'],tarpon:['fish_tarpon','-x'],maori:['fish_maori','+x'],puffer:['fish_puffer','+x'],rabbit:['fish_rabbit','+z']};
const RHEAD={gwhite:'+z',tigershark:'+z',dolphin:'+z',whale:'+z',gator:'+x',eagle:'+z',gull:'-x',yacht:'-z',flyfish:'-x'};
const RSETS={lake:['fish_bowfin','fish_reba','fish_mandarin','bluegill','crappie','lmbass','smbass','channel','flathead','gar','barra','fish_golden','gator','eagle'],
  ice:['trout','pike','bluegill','crappie'],
  tide:['fish_hardclam','fish_gomphina','fish_tellin','fish_razor','fish_ghostcrab','fish_fiddler','fish_mudskip','fish_ragworm','fish_hermit'],
  sea:['crust_lobster','fish_wahoo','fish_maori','fish_puffer','fish_amber','fish_barracuda','fish_grouper2','fish_bigeye','fish_stingray','fish_amberjack','fish_knifejaw','fish_halibut','fish_sunfish','fish_mahi','fish_sail','yacht','gwhite','dolphin','whale','gull','grouper','tuna','marlin','ribbon','tigershark','flyfish','king_v2']};
const RCREDIT=[['北極紅點鮭、江鱈、石斑、龍膽石斑、青魚、絲鰺、海雞母、河豚、飛扁、土魠、塘蝨、線鱧、鱖魚、白鮭、鸚哥魚、青嘴龍占、藍鰓太陽魚、黑斑刺蓋太陽魚','物種曲面、鰭條與色素貼圖','濕地垂釣'],
  ['黃金錦鯉、月神鯉、月光幽靈魚、龍蝦與泰國蝦','獨立建模','濕地垂釣'],
  ['霜汐、滄淵與神話海馬獸','角色造型、尾部及骨架調整','濕地垂釣'],
  ['青甘鰺、巴拉金梭魚、大眼鮪、石鯛、赤魟、大比目魚與雨傘旗魚','依專案原有貼圖重建體形與鰭','濕地垂釣'],
  ['淡水神仙魚','Pterophyllum scalare','濕地垂釣（程序建模）'],['大白鯊','Great White Shark','SealifeFan3'],['虎鯊','Tiger Shark','ra_in_coat'],['海豚','Bottlenose Dolphin','popcornbag'],['座頭鯨','Humpback Whale','ostapblendercg'],
  ['鱷魚','American Alligator','JeremyGrayson'],['白頭海鵰','Bald Eagle','ucdavisterc'],['海鷗','Seagull','Dayvable'],['釣魚艇',"2004 17' Scout - Center Console",'BoatUS Foundation'],
  ['大口黑鱸','Largemouth bass','faerbogdan99'],['小口黑鱸','Smallmouth bass','faerbogdan99'],
  ['斑點叉尾鮰','Channel catfish','faerbogdan99'],['扁頭鯰','Flathead Catfish','faerbogdan99'],['鱷雀鱔','Alligator Gar','Jay_Tano'],
  ['黑鮪魚','Bluefin Tuna','voltairevill'],['旗魚','Blue Marlin','Gotta_go_evi'],['飛魚','Exocoetidae','victorberdug'],
  ['金目鱸','Barramundi fish','ryan_saputra'],['白帶魚','hairtail fish','lingsound'],['第一人稱雙手','First Person arms','bumstrum'],['虹鱒','Rainbow Trout','ucdavisterc'],['白斑狗魚','Northern Pike','Nullifiedit'],['曲柄硬餌','Fishing lure Chubby 38','Zverev'],['亮片・米諾','Fishing Lures / Fishing Lures #2','xeofox'],['印度鯪・鬼頭刀・雨傘旗魚・吳郭魚・孔雀鱸・海鱺・曲紋唇魚・湄公河巨鯰・黃金鱸・湖紅點鮭・哲羅鮭・劍旗魚・公子小丑魚・擬刺尾鯛・長吻蝴蝶魚・神話海馬獸・變身苦・星點臭肚','依玩家設定圖以 Hunyuan3D-2mv 生成（Apache 2.0）','Tencent'],['霜汐（美人魚）','依玩家設定圖以 Hunyuan3D-2mv 生成（Apache 2.0）','Tencent'],['滄淵','依玩家設定圖以 Hunyuan3D-2mv 生成（Apache 2.0）','Tencent'],['真鯛・黑鯛・正鰹・黃鰭鮪・鱸鰻・鬚鳚・紅甘（紅甘鰺）・鯽魚・鯉魚','實物掃描 CC0','ffishAsia-and-floraZia'],['巨骨舌魚（沉鐘）','Pirarucu','jriver1'],['海馬','Seahorse（標本掃描）','RISDNaturelab'],['斑點雀鱔・弓鰭魚','Spotted Gar / Bowfin（標本掃描，程式拉直）','MTSUichthyology'],['鰱魚・草魚','Silver Carp / Grass carp','faerbogdan99'],['浪人鰺（斷線者）・大眼海鰱（月下銀王）','實物掃描 CC0（CC0 ロウニンアジ／イセゴイ）','ffishAsia-and-floraZia']];

// Original geometry, species-specific pigment and tangent-space skin relief.
const LOFT_FISH=new Set('char burbot grouper grouper2 blackcarp threadfin maori puffer wahoo sawara clarias snakehead perch whitefish parrot emperor bluegill crappie'.split(' '));
const GLOW=[];
const BAKED=new Set(['fish_clownfish','fish_bluetang','fish_copperband','fish_seabeast','fish_mekong','fish_yperch','fish_laketrout','fish_taimen','fish_swordfish','fish_cobia','fish_wrasse','fish_tilapia','fish_peacock','fish_reba','fish_mahi','seaking','king_v2']);   // 依設定圖烘焙貼圖的模型
function createModels(W){
'use strict';
const T=THREE, loader=new T.GLTFLoader(), files={}, waiters={}, mixers=[];
const ang=a=>({'+x':0,'-z':Math.PI/2,'-x':Math.PI,'+z':-Math.PI/2})[a];
/* 貼圖預先上傳：模型下載好之後，貼圖要到「第一次被畫出來」那一幀才送進顯示卡，一張 1024～2048 的貼圖會讓那一幀卡幾十毫秒——
   而魚第一次被畫出來，正好是上鉤搏魚的那一刻。改成下載好就排隊，在沒有搏魚的空檔每 0.3 秒送一張，之後出場就不卡。
   依設定圖烘焙的舊模型（BAKED）之後還會改取樣方式，不預傳，避免傳兩次 */
const warmQ=[]; let warmTimer=0;
function warmTextures(g,f){ try{ if(BAKED.has(f)||!W.renderer||!W.renderer.initTexture) return; if(W.qualityTextures) W.qualityTextures(g.scene);
    const seen=new Set(); g.scene.traverse(m=>{ if(!m.isMesh) return; (Array.isArray(m.material)?m.material:[m.material]).forEach(mt=>{ if(!mt) return; for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap']){ const t=mt[k]; if(t&&t.image&&!seen.has(t)){ seen.add(t); warmQ.push(t); } } }); });
    if(!warmTimer) warmTimer=setInterval(()=>{ const G=window.__G, st=G&&G.state; if(st==='fight'||st==='bite'||st==='land'||st==='charge'||st==='cast'||document.hidden) return;
      const t=warmQ.shift(); if(!t){ clearInterval(warmTimer); warmTimer=0; return; } try{ W.renderer.initTexture(t); }catch(e){} },300); }catch(e){} }
function load(f){
  if(files[f]?.g||files[f]?.loading||Date.now()<(files[f]?.retryAt||0))return;
  const old=files[f],e=files[f]={g:null,loading:true};
  const ok=g=>{e.g=g;e.loading=false;warmTextures(g,f);(waiters[f]||[]).forEach(fn=>{try{fn(g);}catch(err){console.warn('real',f,err);}});delete waiters[f];};
  if(f==='mermaid6'&&window.__SIREN){window.__SIREN.load(g=>{if(g)ok(g);else{e.loading=false;e.tries=(old?.tries||0)+1;e.retryAt=Date.now()+5000;if(waiters[f]?.length&&e.tries<8)setTimeout(()=>load(f),5200*e.tries);}});return;}   // 霜汐和月光灣、劇情共用同一份模型
  // 有人在等的模型不能只試一次：以前船的模型失敗後沒有人再要一次，整場都是備用的方塊船
  loader.load(REAL_DIR+f+'.glb',ok,undefined,()=>{e.loading=false;e.tries=(old?.tries||0)+1;e.retryAt=Date.now()+5000;if(waiters[f]?.length&&e.tries<8)setTimeout(()=>load(f),5200*e.tries);});
}
const ready=f=>files[f]&&files[f].g;
function onReady(f,fn){ if(ready(f)) fn(files[f].g); else (waiters[f]=waiters[f]||[]).push(fn); }
function preload(set){
  for(const key of RSETS[set]||[]){
    if(!W.entryWork||set==='tide'||!['lake','sea','ice'].includes(set)||
       window.__G?.state!=='intro'||key==='yacht'||key==='bluegill'){
      load(key);
    }else{
      W.entryWork.add(()=>{if(window.__G?.loc===set)load(key);},'fish');
    }
  }
}

/* 擺尾著色器：跟程序化魚同一套，頭在 +X、身長 1 */
function bendify(m,uni,K){ K=K||1; m.onBeforeCompile=s=>{ s.uniforms.uSwim=uni.uSwim; s.uniforms.uAmp=uni.uAmp;
  s.vertexShader='uniform float uSwim;\nuniform float uAmp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat bx_=clamp(0.5-position.x,0.0,1.6);\ntransformed.z+=sin(uSwim+position.x*5.5)*bx_*bx_*uAmp*'+K.toFixed(2)+';'); }; }
/* 魚的骨架：沿身體（頭在 +X、身長 1）依身形建立脊椎，頂點依前後位置平滑分配權重；
   每格依 uSwim、uAmp 算出身體波形，換成每節骨頭的轉角。一般魚左右擺尾，扁平的魚（魟、比目魚）上下波動 */
const FLAT=new Set(['halibut']), FRIGS=new Set();
// 特殊游法：魟（左右胸鰭像翅膀上下拍動）、翻車魚（上下兩片大鰭左右划水，身體幾乎不擺）
const SWIMK={lobster:'lobster',prawn:'prawn',stingray:'ray',sunfish:'mola',ghostcrab:'crab',fiddler:'crab',hermit:'crab',hardclam:'stiff',gomphina:'stiff',tellin:'stiff',razor:'stiff'};   // 螃蟹：兩側的腳一起划動；貝類：殼不彎
const BX=[.46,.28,.1,-.08,-.25,-.4];
// 螃蟹、寄居蟹、海瓜子的貼圖在細腳、殼緣會投影到原圖的白色背景：把接近純白的部分挖掉，不再出現一塊塊白色
const CUTWHITE=new Set(['ghostcrab','fiddler','hermit','tellin','gomphina','hardclam']);
const cutWhite=sh=>{ sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n if(min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))>0.86&&max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))<0.08) discard;'); };
function rigFish(grp,uni,K,mode,id=''){
  // An upright seahorse bends at the neck and tail base. Keep the curled tip together.
  const upright=mode==='horse',dragon=id==='seabeast';
  const joints=upright?[.45,.31,.18,.06,-.08,-.19,-.28]:
    /^(eel|ribbon|ragworm|burbot|clarias|seabeast)$/.test(id)?Array.from({length:12},(_,i)=>.46-.08*i):BX;
  const bones=joints.map(()=>new T.Bone());
  for(let i=0;i<bones.length;i++){
    const d=i?joints[i]-joints[i-1]:joints[i];
    if(upright)bones[i].position.set(i?0:-.06,d,0);
    else bones[i].position.x=d;
    if(i)bones[i-1].add(bones[i]);
  }
  grp.add(bones[0]); const all=[...bones], band=joints===BX?.06:.039, extra={}, profile=swimProfile(id);
  // 量出身體範圍：魟看左右寬度，翻車魚看上下高度
  // A labelled patch in the original loft atlas carries a complete pectoral
  // fan. Measure its insertion before binding, independent of body depth.
  const loft=typeof LOFT_FISH!=='undefined'&&LOFT_FISH.has(id);
  let wz=0, hy=0, shoulder=0, tips=0, px=0, py=0, pz=0, roots=0;
  const finUV=(uv,i)=>uv.getX(i)>.66&&uv.getX(i)<.842&&uv.getY(i)>.618&&uv.getY(i)<.802;

  grp.children.forEach(m=>{ if(!m.isMesh) return; const P=m.geometry.attributes.position; for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=Math.abs(P.getZ(i));
    wz=Math.max(wz,z); hy=Math.max(hy,Math.abs(y));
    if(loft){
      const uv=m.geometry.attributes.uv;
      if(uv&&finUV(uv,i)&&uv.getY(i)<.625){px+=x;py+=y;pz+=z;roots++;}
    }
    if(x>.08&&x<.25&&y>0&&y<.05) shoulder=Math.max(shoulder,z);
    if(x>-.18&&x<.22&&y<.025) tips=Math.max(tips,z);
  } });
  const addB=(parent,x,y,z)=>{ const b=new T.Bone(); b.position.set(x,y,z); parent.add(b); all.push(b); return all.length-1; };
  if(mode==='ray'||mode==='crab'){ const r0=wz*(mode==='crab'?.42:.28), r1=wz*.62; extra.L=[addB(bones[2],0,0,r0)]; extra.L.push(addB(all[extra.L[0]],0,0,r1-r0)); extra.R=[addB(bones[2],0,0,-r0)]; extra.R.push(addB(all[extra.R[0]],0,0,-(r1-r0))); extra.r0=r0; extra.r1=r1; }
  if(mode==='ray'){
    // Separate leading and trailing rays allow the wave to cross the disc front to back.
    for(const side of [extra.L,extra.R]){
      const sign=side===extra.L?1:-1;
      side.push(addB(bones[2],0,0,sign*extra.r0));
      side.push(addB(all[side[2]],0,0,sign*(extra.r1-extra.r0)));
    }
  }
  if(upright)extra.dorsal=addB(bones[3],-.057,0,0);
  if(mode==='mola'){ const y0=hy*.42; extra.D=addB(bones[2],0,y0,0); extra.A=addB(bones[2],0,-y0,0); extra.y0=y0; }
  if(mode==='stiff'){ extra.H=addB(bones[0],0,0,0); }
  // Only rig projecting pectorals. A flush fin painted on the flank should not pull the belly out.
  if(roots){
    px/=roots;py/=roots;pz/=roots;
    let pivot=0;
    for(let j=1;j<joints.length;j++)if(Math.abs(joints[j]-px)<Math.abs(joints[pivot]-px))pivot=j;
    extra.P=[1,-1].map(s=>addB(bones[pivot],px-joints[pivot],py,s*pz));
  }else if(mode==='fish'&&shoulder>.018&&tips>1.17*shoulder&&id!=='ribbon'){
    // The 12-joint spine has its third bone at .30 instead of .10. Attach the
    // shoulder to the nearest section so it follows the trunk during a turn.
    const pivot=joints===BX?2:4;
    extra.P=[1,-1].map(side=>addB(bones[pivot],.16-joints[pivot],-hy*.16,side*shoulder*.9));
  }
  // Restrict breathing to the sides behind the head, away from mouth, eyes and fin tips.
  if(mode==='fish'&&shoulder>.018&&!/^(gwhite|shark|ragworm|ribbon|swordfish|marlin|sail)$/.test(id)){
    const pivot=joints===BX?1:2;
    extra.gillX=roots?px+.018:.26;
    extra.gill=addB(bones[pivot],extra.gillX-joints[pivot],0,0);
    if(!dragon&&(loft||/^(lmbass|smbass|bluegill|crappie|barra|golden|moonkoi|ghost|carp|perch|crucian|trout|grouper2?|tilapia|clownfish)$/.test(id))){
      extra.jaw=addB(bones[0],-.09,-hy*.14,0);
    }
  }
  if(mode==='crab'&&grp.userData.bigClaw){ // 大螯在哪一側：比較前半身左右兩邊的頂點數量，多的那邊就是大螯
    let zp=0,zn=0; grp.children.forEach(m=>{ if(!m.isMesh) return; const P=m.geometry.attributes.position; for(let i=0;i<P.count;i++){ if(P.getX(i)>.02){ if(P.getZ(i)>0) zp++; else zn++; } } });
    extra.clawSide=zp>zn?1:-1; extra.C=addB(bones[1],0,0,extra.clawSide*wz*.25); }   // 貝殼：上殼掛在殼頂的鉸鏈上，可以開合
  grp.updateMatrixWorld(true);
  const skel=new T.Skeleton(all);
  grp.children.filter(o=>o.isMesh&&!o.isSkinnedMesh).forEach(m=>{ const g=m.geometry, P=g.attributes.position, n=P.count, si=new Uint16Array(n*4), sw=new Float32Array(n*4);
    for(let i=0;i<n;i++){ const x=P.getX(i), y=P.getY(i), z=P.getZ(i); const along=upright?y:x; let k=0; while(k<joints.length-1&&along<joints[k+1]) k++; let w=1, j=k;
      // Blend on both sides of a joint so a vertex crossing it never jumps from 100% to 50%.
      if(k>0&&along>joints[k]-band){j=k-1; w=.5+.5*(joints[k]-along)/band;}
      else if(k<joints.length-1&&along<joints[k+1]+band){j=k+1; w=.5+.5*(along-joints[k+1])/band;}
      let f=0, fb=0;
      if(roots){
        const uv=g.attributes.uv;
        if(uv&&finUV(uv,i)){
          // Full fin blade rotates on the shoulder. The root remains welded.
          const t=Math.max(0,Math.min(1,(uv.getY(i)*1024-636)/150));
          f=t*t*(3-2*t);fb=extra.P[z>0?0:1];
        }
      }else if(extra.P){
        const t=Math.max(0,Math.min(1,(Math.abs(z)-shoulder*1.02)/(tips-shoulder*1.02)));
        f=t*t*(3-2*t)*Math.max(0,Math.min(1,(x+.21)*14,(.245-x)*16,(.06-y)*26));
        fb=extra.P[z>0?0:1];
      }
      if(upright){
        f=Math.max(0,Math.min(1,(-x-.108)*26,(.15-y)*22,(y+.12)*21));
        fb=extra.dorsal;
      }
      if(extra.jaw!==undefined&&x>.37){
        f=Math.max(0,Math.min(1,(x-.37)*10,(-y/hy-.03)*4));
        fb=extra.jaw;
      }
      if(mode==='ray'&&Math.abs(z)>extra.r0){
        const az=Math.abs(z),side=z>0?extra.L:extra.R;
        const reach=Math.min(1,(az-extra.r0)/(wz*.14));
        const tip=Math.max(0,Math.min(1,(az-extra.r1)/(wz*.24)+.5));
        const back=Math.max(0,Math.min(1,(.35-x)/.43));
        const a=i*4;
        if(reach<1){
          si[a]=k;si[a+1]=j;si[a+2]=side[0];si[a+3]=side[2];
          sw[a]=w*(1-reach);sw[a+1]=(1-w)*(1-reach);sw[a+2]=(1-back)*reach;sw[a+3]=back*reach;
        }else{
          si.set(side,a);sw[a]=(1-back)*(1-tip);sw[a+1]=(1-back)*tip;sw[a+2]=back*(1-tip);sw[a+3]=back*tip;
        }
        continue;
      }
      if(mode==='crab'){ const az=Math.abs(z), side=z>0?extra.L:extra.R; if(az>extra.r0){ f=Math.min(1,(az-extra.r0)/(wz*.12)); fb=az>extra.r1?side[1]:side[0]; } }
      if(mode==='mola'){ const ay=Math.abs(y); if(ay>extra.y0){ f=Math.min(1,(ay-extra.y0)/(hy*.1)); fb=y>0?extra.D:extra.A; } }
      if(extra.C!=null&&x>.02&&z*extra.clawSide>wz*.28){ f=Math.min(1,(z*extra.clawSide-wz*.28)/(wz*.12)); fb=extra.C; }
      if(mode==='stiff'&&y>hy*.04){ f=Math.min(1,(y-hy*.04)/(hy*.08)); fb=extra.H; }
      let breath=0;
      if(extra.gill!==undefined&&Math.abs(x-extra.gillX)<.08){
        const u=(x-extra.gillX)/.08,v=(y+hy*.08)/(hy*.52+.001);
        const falloff=Math.max(0,1-u*u-v*v);
        breath=falloff*falloff*Math.min(1,Math.abs(z)/shoulder)*(1-f);
        si[i*4+3]=extra.gill;sw[i*4+3]=breath;
      }
      si[i*4]=k; si[i*4+1]=j; si[i*4+2]=fb;
      sw[i*4]=w*(1-f-breath); sw[i*4+1]=(1-w)*(1-f-breath); sw[i*4+2]=f; }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const mats=(Array.isArray(m.material)?m.material:[m.material]); mats.forEach(mm=>{ mm.onBeforeCompile=grp.userData.cutWhite?cutWhite:()=>{}; if(grp.userData.cutWhite){ mm.side=T.DoubleSide; mm.customProgramCacheKey=()=>'cutw'; mm.metalness=0; mm.roughness=.62; mm.envMapIntensity=.4; }   /* 甲殼與貝殼：霧面，不像金屬反光 */ if(mm.userData.fishScales)scaleFinish(mm);mm.skinning=true; mm.needsUpdate=true; });
    const sm=new T.SkinnedMesh(g,m.material); sm.frustumCulled=false; grp.remove(m); grp.add(sm); grp.updateMatrixWorld(true); sm.bind(skel,new T.Matrix4()); });
  const crustK=mode==='lobster'||mode==='prawn';
  // Precompute the two coefficients of the slope on each segment. The largest
  // difference between successive slopes bounds the bend at ANY phase.
  const wave=[];
  let peak=0,lastS=0,lastC=0;
  for(let i=0;i<=joints.length;i++){
    const x=joints[i]??-.5,d=.5-x,a=Math.pow(d,profile.power);
    const s=a*Math.sin(d*profile.travel),c=a*Math.cos(d*profile.travel);
    if(i){
      const length=joints[i-1]-x,ds=(s-lastS)/length,dc=(c-lastC)/length;
      const prev=wave[i-2];
      peak=Math.max(peak,Math.hypot(ds-(prev?.s||0),dc-(prev?.c||0)));
      wave.push({s:ds,c:dc});
    }
    lastS=s;lastC=c;
  }
  profile.bendLimit=1.12/Math.max(.001,peak);
  const r={BX:joints,dragon,grp,uni,profile,wave,K:crustK?0:mode==='mola'?K*.25:mode==='ray'?K*.35:mode==='crab'?K*.06:mode==='stiff'?K*.02:K,flat:mode==='flat'||mode==='ray',mode,bones,all,extra,idle:0}; if(crustK) r.crust=buildCrust(T,r,mode); grp.userData.rig=r; trackRig(r); return r; }
function trackRig(r){
  // Cached fish can return long after the idle timeout, including those preloaded in the logbook.
  r.grp.addEventListener('added',()=>{r.idle=0;FRIGS.add(r);});
  FRIGS.add(r);
}
// Scale rows stay in bind-pose coordinates and travel with the skin. Fade to the photograph
// when a scale is only a few pixels wide. No extra texture, render pass or light source.
function scaleFinish(m){
  const id=m.userData.speciesFinish||'';
  const koi=/^(golden|moonkoi|ghost)$/.test(id);
  const rows=/^(yellowfin|tuna|skipjack|mahi|sail|marlin|trout)$/.test(id)?'76.,103.':'44.,65.';
  const reefTail=id==='clownfish'||id==='bluetang';
  const special=koi||reefTail||id==='seabeast'||id==='stingray'||id==='sunfish'||id==='ribbon';
  m.customProgramCacheKey=()=>'fish-skin-v4-'+(special?id:rows);
  m.onBeforeCompile=sh=>{
    const decl='#ifdef PHYSICAL\nvarying vec3 vScaleBand;\n#endif\n';
    if(koi){
      if(id!=='ghost')return;
      // Keep a single, near-side iris and gill plate on the translucent head.
      sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        #ifdef USE_MAP
          if(vUv.y>.59&&vUv.x>.61){if(!gl_FrontFacing)discard;diffuseColor.a=.94;}
        #endif`);
      if(id==='ghost')sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        float edge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        diffuseColor.a=min(1.,diffuseColor.a+.28*edge);
        totalEmissiveRadiance+=vec3(.09,.32,.36)*edge*edge;`);
    }
    if(koi)return;
    if(reefTail){
      // The original two-view albedo captures part of a white backdrop along
      // the fin edge. Mask that patch only, preserving the three white bands.
      sh.vertexShader='varying vec2 vFinXY;\n'+sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinXY=position.xy;');
      sh.fragmentShader='varying vec2 vFinXY;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float paleFin=smoothstep(.33,.80,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
        float trailing=smoothstep(.315,.378,-vFinXY.x);
        vec3 edgeColor=mix(vec3(.015,.013,.022),${id==='clownfish'?'vec3(.145,.043,.013)':'vec3(.10,.116,.021)'},smoothstep(.41,.5,-vFinXY.x));
        diffuseColor.rgb=mix(diffuseColor.rgb,edgeColor,trailing*paleFin);`);
    }
    if(id==='seabeast')sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float goldTrim=smoothstep(.015,.27,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb*=mix(vec3(.45,.66,.74),vec3(.91,.69,.44),goldTrim);`);
    if(id==='sunfish'){
      // The projection misses a small band of the fin edges. Continue the surrounding
      // pigment across the white capture background without clipping the silhouette.
      const shade='vec3(.142,.156,.172)';
      sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float paper=smoothstep(.68,.94,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
        diffuseColor.rgb=mix(diffuseColor.rgb,${shade},paper);`);
    }
    if(id==='ribbon')sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb=pow(max(vec3(0.),diffuseColor.rgb),vec3(.63))*vec3(.87,1.,1.07);`);
    if(id==='ribbon'||id==='stingray'||id==='sunfish')return;
    sh.vertexShader=decl+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef PHYSICAL
        vScaleBand=vec3(position.xy,abs(normal.z)*smoothstep(.012,.046,abs(position.z)));
      #endif`);
    sh.fragmentShader=decl+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      #ifdef PHYSICAL
        vec2 sc=vScaleBand.xy*vec2(${rows});
        float footprint=max(fwidth(sc.x),fwidth(sc.y));
        float flank=smoothstep(-.38,-.24,vScaleBand.x)*(1.-smoothstep(.13,.27,vScaleBand.x))*smoothstep(.42,.84,vScaleBand.z);
        float reveal=(1.-smoothstep(.15,.46,footprint))*flank;
        sc.x+=.5*mod(floor(sc.y),2.);
        vec2 tile=fract(sc)-.5;
        float rim=1.-smoothstep(.018,.14,abs(length(tile-vec2(.2,0.))-.53));
        float gloss=1.-smoothstep(.14,.53,length(tile));
        roughnessFactor=clamp(roughnessFactor+reveal*(.08*rim-.12*gloss),.12,1.);
        diffuseColor.rgb*=1.+reveal*(.095*gloss-.17*rim);
        // A fine convex ridge catches moving light as the fish turns.
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec2 du=dFdx(vScaleBand.xy),dv=dFdy(vScaleBand.xy);
        float handed=sign(du.x*dv.y-du.y*dv.x);
        vec3 tangent=dx*dv.y-dy*du.y;
        vec3 bitangent=dy*du.x-dx*dv.x;
        float span=max(1.e-10,max(length(tangent),length(bitangent)));
        vec3 facet=(tile.x*.23*tangent+tile.y*.34*bitangent)*(handed*rim/span);
        normal=normalize(normal+facet*reveal);
        float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        diffuseColor.rgb+=diffuseColor.rgb*vec3(-.08,.11,.19)*flank*grazing*grazing;
      #endif`);
  };
}
// Distances in body lengths. The wave envelope and travel time are animation parameters.
function swimProfile(id){
  if(id==='seabeast')return {travel:7.4,rate:.72,power:1.95,gain:1.14,fin:.27};
  if(id==='ghost')return {travel:7,rate:.74,power:1.71,gain:.91,fin:.29};
  if(id==='moonkoi')return {travel:5.7,rate:.88,power:2.3,gain:1.12,fin:.19};
  if(id==='golden')return {travel:5.45,rate:.81,power:2.04,gain:1.07,fin:.32};
  if(/^(eel|ribbon|ragworm|burbot|clarias)$/.test(id))return {travel:9.2,rate:.83,power:1.24,gain:1.19,fin:.08};
  // Tune the fraction of body that propels each swimmer. 'power' shifts
  // lateral movement aft. Travel gives the phase lag from head to tail.
  if(/^(bigeye|tuna|yellowfin|skipjack|wahoo|sawara|swordfish|marlin|sail|mahi)$/.test(id))return {travel:4.3,rate:1.28,power:3.6,gain:1.04,fin:.11};
  if(/^(amber|amberjack|gt|threadfin|cobia|tarpon)$/.test(id))return {travel:4.8,rate:1.16,power:3.18,gain:.97,fin:.18};
  if(/^(char|trout|laketrout|taimen|whitefish)$/.test(id))return {travel:5.52,rate:1.06,power:2.58,gain:1.01,fin:.23};
  if(/^(flathead|mekong|channel|snakehead|bowfin|arapaima)$/.test(id))return {travel:6.72,rate:.78,power:1.84,gain:1.07,fin:.23};
  if(/^(grouper|grouper2|perch|barra|peacock|lmbass|smbass)$/.test(id))return {travel:5.37,rate:id==='grouper2'?.69:.88,power:2.46,gain:.89,fin:.31};
  if(/^(crappie|bluegill|knifejaw|tilapia|yperch|redbream|porgy|emperor)$/.test(id))return {travel:5.66,rate:1.12,power:2.37,gain:.81,fin:.35};
  if(/^(carp|blackcarp|crucian|grasscarp|silvercarp|reba)$/.test(id))return {travel:5.91,rate:.88,power:2.11,gain:1.03,fin:.32};
  if(/^(blenny|mudskip)$/.test(id))return {travel:7.5,rate:.98,power:1.96,gain:.87,fin:.36};
  if(/^(shark|gwhite|gar|spgar|barracuda|pike)$/.test(id))return {travel:5,rate:.84,power:2.6,gain:1.1,fin:.07};
  if(/^(clownfish|bluetang|butterfly|copperband|angelfish|puffer|parrot|wrasse|maori|rabbit|scat)$/.test(id))return {travel:5.2,rate:1.16,power:2.7,gain:id==='puffer'?.32:.67,fin:.48};
  return {travel:5.9,rate:1,power:2.1,gain:1,fin:.27};
}
function poseFish(r,dt){ if(!r.grp.parent){ r.idle+=dt; if(r.idle>12) FRIGS.delete(r); return; } r.idle=0;
  const BX=r.BX,p=r.profile,u=r.uni.uSwim.value*p.rate;
  // Keep normal cruising untouched. During a violent strike or landing, ease
  // towards a per-shape limit instead of folding a long tail over one joint.
  let A=r.uni.uAmp.value*r.K*p.gain;
  const half=p.bendLimit*.5;
  if(A>half) A=half+half*(A-half)/A;
  const target=r.turn||0;
  if(target||r.bend)r.bend=(r.bend||0)+(target-(r.bend||0))*(1-Math.exp(-dt*12));
  const bend=r.bend||0;
  // Head points along +X. Each segment follows the one ahead of it. Keep length by rotating
  // the bones instead of displacing vertices, and let the tail trail behind during turns.
  const sn=Math.sin(u)*A,cs=Math.cos(u)*A;
  let prev=0;
  for(let i=0;i<r.bones.length;i++){
    const sample=r.wave[i],sl=Math.atan(sn*sample.c-cs*sample.s),a=sl-prev;
    prev=sl;
    const turn=bend*(.5-BX[i])*.065;
    if(r.mode==='horse'){
      const beat=Math.sin(u*.54-i*.74);
      r.bones[i].rotation.set(A*.18*beat,turn,(i<3?.023:.085)*beat*(.3+6*A));
    }else if(r.dragon){
      const lift=Math.sin(u*.88-i*.63);
      r.bones[i].rotation.set(.023*lift,a+turn,(i<4?.011:.027)*lift);
    }else if(r.flat) r.bones[i].rotation.set(0,turn,-a); else r.bones[i].rotation.set(0,a+turn,0);
  }
  const amp=Math.min(1,.25+r.uni.uAmp.value*6), ph=u*.55, e=r.extra;
  if(e.dorsal!==undefined)r.all[e.dorsal].rotation.y=Math.sin(u*5.6)*(.22+.19*amp);
  if(e.gill!==undefined){
    r.breath=((r.breath??r.grp.id*2.39996)+dt*(3.6+amp*3.2))%(2*Math.PI);
    // Lower jaw opens before the operculum expands.
    if(e.jaw!==undefined)r.all[e.jaw].rotation.z=-Math.min(1,Math.max(0,r.uni.uAmp.value)*42)*(.06+.08*amp)*(.5-.5*Math.cos(r.breath+1.42));
    const lift=.5-.5*Math.cos(r.breath);
    r.all[e.gill].scale.z=1+(.036+.033*amp)*lift*lift;
  }
  if(e.P){
    // Scull at low speed even between tail beats. The inside and outside
    // pectoral fins change their reach and sweep independently on a turn.
    r.scull=((r.scull??r.grp.id*1.618)+dt*2.2)%(2*Math.PI);
    const sweep=u*1.12+r.scull, turn=bend*.14;
    for(let i=0;i<2;i++){
      const side=i?-1:1,phase=sweep+side*turn;
      const effort=p.fin*(1-.45*amp)*(1+side*bend*.34);
      r.all[e.P[i]].rotation.set(side*effort*Math.sin(phase),side*effort*(.6*Math.cos(phase)-.25)+turn,0);
    }
  }
  if(r.mode==='ray'||r.mode==='crab'){ const cr=r.mode==='crab', a0=Math.sin(cr?u*2.2:ph)*(cr?.22:.38)*amp, a1=Math.sin((cr?u*2.2:ph)-.9)*(cr?.28:.45)*amp;   // 外側比內側慢半拍，翅膀呈波浪
    if(r.mode==='crab'){ const w=u*2.2, sw=Math.min(1,r.uni.uAmp.value*6)*.32;   // 螃蟹走路：左右兩側交替抬腳、往前後划，不是像翅膀一起拍
      r.all[e.L[0]].rotation.set(Math.max(0,Math.sin(w))*.3*amp,Math.sin(w)*sw,0); r.all[e.L[1]].rotation.set(Math.max(0,Math.sin(w+1.6))*.25*amp,Math.sin(w+1.6)*sw,0);
      r.all[e.R[0]].rotation.set(-Math.max(0,Math.sin(w+Math.PI))*.3*amp,Math.sin(w+Math.PI)*sw,0); r.all[e.R[1]].rotation.set(-Math.max(0,Math.sin(w+Math.PI+1.6))*.25*amp,Math.sin(w+Math.PI+1.6)*sw,0); }
    else { r.all[e.L[0]].rotation.set(a0,0,0); r.all[e.L[1]].rotation.set(a1,0,0); r.all[e.R[0]].rotation.set(-a0,0,0); r.all[e.R[1]].rotation.set(-a1,0,0);
      const b0=Math.sin(ph-1.48)*.38*amp,b1=Math.sin(ph-2.38)*.45*amp;
      r.all[e.L[2]].rotation.x=b0;r.all[e.R[2]].rotation.x=-b0;
      r.all[e.L[3]].rotation.x=b1;r.all[e.R[3]].rotation.x=-b1;
    } }
  if(e.C!=null){ const wv=(Math.sin(u*.9)>.55)?Math.sin(u*6)*.5:0; r.all[e.C].rotation.set(e.clawSide*wv*.3,0,Math.max(0,wv)*.6); }   // 招潮蟹一陣一陣舉起大螯揮動
  if(r.mode==='stiff'&&e.H!=null){ const gape=Math.max(0,Math.sin(u*.35))*(.05+.25*Math.min(1,r.uni.uAmp.value*4)); r.all[e.H].rotation.set(0,0,gape); }   // 殼慢慢張開一條縫再合上，被挖出來掙扎時開合更大
  if(r.mode==='mola'){ const a=Math.sin(u*.8)*.55*amp; r.all[e.D].rotation.set(a,0,0); r.all[e.A].rotation.set(a,0,0); }
  if(r.crust) poseCrust(r,dt); }
// 有骨架的魚被複製時，標本或烤魚只需靜態網格。活魚使用下方的獨立骨架。
function cloneSafe(grp){ grp.clone=function(){ const g=new T.Group(), inv=new T.Matrix4(); this.updateMatrixWorld(true); inv.copy(this.matrixWorld).invert(); this.traverse(ch=>{ if(!ch.isMesh) return; const mats=(Array.isArray(ch.material)?ch.material:[ch.material]).map(m=>{ const k=m.clone(); k.skinning=false; k.onBeforeCompile=()=>{}; if(k.userData.fishScales)scaleFinish(k); k.needsUpdate=true; return k; });
    const m=new T.Mesh(ch.geometry,Array.isArray(ch.material)?mats:mats[0]); m.frustumCulled=false; if(!ch.isSkinnedMesh){ m.matrixAutoUpdate=true; new T.Matrix4().multiplyMatrices(inv,ch.matrixWorld).decompose(m.position,m.quaternion,m.scale); } g.add(m); }); g.position.copy(this.position); g.quaternion.copy(this.quaternion); g.scale.copy(this.scale); g.visible=this.visible; return g; }; }
const fishReady=id=>!!(RFISH[id]&&ready(RFISH[id][0]));
// Share immutable buffers, never the bones, current pose, optical patches or variant tint.
// The aquarium, lure camera and guide each advance their own copy without registering a world actor.
function swimmer(source){
  const base=source?.userData?.rig;
  if(!base||!['fish','flat','mola','ray','horse'].includes(base.mode))return null;
  const group=new T.Group(),all=base.all.map(old=>{const b=new T.Bone();b.position.copy(old.position);return b;});
  base.all.forEach((old,i)=>{const j=base.all.indexOf(old.parent);(j<0?group:all[j]).add(all[i]);});
  group.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(all),materials=[];
  function copy(m){
    const k=m.clone(),v=m.userData.__vr;
    if(v){k.color.copy(v.c);k.emissive.copy(v.e);k.emissiveIntensity=v.ei;k.metalness=v.m;k.roughness=v.r;delete k.userData.__vr;}
    if(k.userData.fishScales)scaleFinish(k);
    k.skinning=true;materials.push(k);return k;
  }
  for(const o of source.children){
    if(!o.isSkinnedMesh)continue;
    const mesh=new T.SkinnedMesh(o.geometry,Array.isArray(o.material)?o.material.map(copy):copy(o.material));
    mesh.frustumCulled=false;group.add(mesh);mesh.bind(skeleton,new T.Matrix4());
  }
  const uni={uSwim:{value:0},uAmp:{value:0}},rig={...base,grp:group,uni,all,bones:all.slice(0,base.BX.length),idle:0,bend:0,breath:null,scull:null};
  const pose=(dt,phase,amp,turn=0)=>{
    uni.uSwim.value=phase;uni.uAmp.value=amp;
    rig.turn=Math.min(1,Math.max(-1,turn));poseFish(rig,dt);
  };
  const dispose=()=>{if(group.parent)group.parent.remove(group);materials.forEach(m=>m.dispose());skeleton.dispose?.();};
  return {group,pose,dispose,flat:base.flat};
}
// The ray scan has a single outlier linking the tail tip to the left wing with eight
// thread-like triangles. Only discard bridges across empty water in this model's local frame.
function trimRayBridge(geo){
  if(geo.groups.length)return;
  const p=geo.attributes.position,index=geo.index,n=index?index.count:p.count,keep=[];
  const at=i=>index?index.getX(i):i,bridge=i=>p.getX(i)<-.17&&p.getZ(i)<-.13;
  for(let i=0;i<n;i+=3){
    const a=at(i),b=at(i+1),c=at(i+2);
    if(bridge(a)||bridge(b)||bridge(c)){
      const x=p.getX(a),y=p.getX(b),z=p.getX(c);
      if(Math.max(x,y,z)-Math.min(x,y,z)>.18)continue;
    }
    keep.push(a,b,c);
  }
  if(keep.length<n)geo.setIndex(keep);
}
const fishUnavailable=id=>!RFISH[id]||!!files[RFISH[id][0]]?.retryAt;
function fish(sp,staticExhibit=false){ const c=RFISH[sp.id]; if(!c) return null; const g=ready(c[0]); if(!g) return null; const opt=c[2]||{};
  if(opt.mer&&typeof createSiren==='function'){ const uni={uSwim:{value:0},uAmp:{value:0}},grp=new T.Group(),ctl=createSiren(T,g,{uni,horiz:()=>!staticExhibit&&!!window.__UWON&&!(window.__G&&window.__G.merShow),water:()=>window.__UWON?1e3:0});
    ctl.group.scale.setScalar(1/SIREN_L); grp.add(ctl.group); if(staticExhibit){ grp.remove(ctl.group); grp.add(ctl.freeze(.9)); }else{ grp.userData.merCtl=ctl; cloneSafe(grp); } return {group:grp,uni,sp,real:true}; }   // 霜汐：全長 SIREN_L 公尺，這裡縮成 1，外面再依尺寸放大
  const sc=g.scene; sc.updateMatrixWorld(true); let ms=[]; sc.traverse(o=>{ if(o.isMesh) ms.push(o); });
  if(!ms.length) return null;
  ms.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count); if(opt.one) ms=[ms[0]];
  const R=c[1]==='up'?new T.Matrix4().makeRotationY(opt.upYaw||0):new T.Matrix4().makeRotationY(ang('+x')-ang(c[1])), box=new T.Box3(), parts=[];
  for(const m of ms){ const geo=m.geometry.clone(); geo.morphAttributes={};
    if(m.isSkinnedMesh&&m.skeleton&&geo.attributes.skinIndex){ sc.updateMatrixWorld(true); const pa=geo.attributes.position, v=new T.Vector3();
      for(let i=0;i<pa.count;i++){ m.boneTransform(i,v); v.applyMatrix4(m.matrixWorld); pa.setXYZ(i,v.x,v.y,v.z); }
      pa.needsUpdate=true; geo.computeVertexNormals(); }
    else geo.applyMatrix4(m.matrixWorld);
    ['skinIndex','skinWeight'].forEach(k=>{ if(geo.attributes[k]) geo.deleteAttribute(k); });
    if(!geo.attributes.normal) geo.computeVertexNormals(); geo.applyMatrix4(R); if(opt.roll) geo.applyMatrix4(new T.Matrix4().makeRotationX(Math.PI));   /* roll：模型肚子朝上的，沿身體長軸翻正 */ geo.computeBoundingBox(); box.union(geo.boundingBox); parts.push([geo,m.material]); }
  const sz=box.getSize(new T.Vector3()), ct=box.getCenter(new T.Vector3()), s=1/Math.max(c[1]==='up'?sz.y:sz.x,1e-6);
  const uni={uSwim:{value:0},uAmp:{value:0}}, grp=new T.Group();
  const wet=c[1]!=='up'&&(!SWIMK[sp.id]||sp.id==='stingray'||sp.id==='sunfish');
  const scales=wet&&!SWIMK[sp.id]&&!/^(eel|clarias|channel|flathead|mekong|shark|gwhite|puffer|ribbon|burbot|halibut|ragworm)$/.test(sp.id);
  const Skin=wet?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  for(const [geo,mat] of parts){ geo.translate(-ct.x,-ct.y,-ct.z); geo.scale(s,s,s); geo.computeBoundingSphere();
    if(BAKED.has(c[0])&&!opt.king&&!opt.mer){
      // The paired triangle atlas has an unfilled texel at fractional cell
      // boundaries. Inset only its private UV islands, never the shared scans.
      const uv=geo.attributes.uv,index=geo.index;
      if(uv&&(!index||index.count===uv.count)){
        for(let i=0;i<uv.count;i+=3){
          const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,d=index?index.getX(i+2):i+2;
          const u=(uv.getX(a)+uv.getX(b)+uv.getX(d))/3,v=(uv.getY(a)+uv.getY(b)+uv.getY(d))/3;
          for(let j=i;j<i+3;j++){
            const k=index?index.getX(j):j;
            uv.setXY(k,uv.getX(k)*.9+u*.1,uv.getY(k)*.9+v*.1);
          }
        }
      }
    }
    if(sp.id==='stingray')trimRayBridge(geo);
    if(sp.id==='sunfish'&&geo.attributes.uv){
      // The scan's side views face opposite ways to the model. Keep the frontal projection intact.
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i);
        if(u<.678)uv.setX(i,u<.339?.339-u:1.017-u);
      }
    }
    const conv=mm=>{ const n=new Skin({color:mm.color?mm.color.clone():new T.Color(1,1,1),map:mm.map||null,normalMap:mm.normalMap||null,
        roughnessMap:mm.roughnessMap||null,metalnessMap:mm.metalnessMap||null,roughness:mm.roughness!==undefined?mm.roughness:.5,metalness:mm.metalness!==undefined?mm.metalness:0,
        transparent:!!mm.transparent,alphaTest:mm.alphaTest||0,opacity:mm.opacity!==undefined?mm.opacity:1,side:mm.side,envMapIntensity:1.25,vertexColors:!!geo.attributes.color});
      if(opt.mer){ n.roughness=.42; n.metalness=.08; }
      if((opt.mer||opt.king)&&n.map){ n.emissive=new T.Color(0xdde6ff); n.emissiveMap=n.map; n.emissiveIntensity=.115; }   // 夜裡用自己的顏色微微發光
      if(opt.king){ n.roughness=.42; n.metalness=.35; n.emissive=new T.Color(0x0a3a5a); n.emissiveIntensity=.35; }
      /* 實物掃描（不在 BAKED 的 fish_／crust_ 模型）：照片本身已經帶著拍攝時的光影，再給它光滑表面，太陽一照整條反白、滿身亮點（龍膽石斑在夕陽下像破圖）。
         改成濕魚皮的半霧面、環境反光減半 */
      if(!LOFT_FISH.has(sp.id)&&sp.id!=='angelfish'&&/^(fish|crust)_/.test(c[0])&&!BAKED.has(c[0])&&!opt.gold&&!opt.ghost&&!opt.moon){ n.roughness=Math.max(n.roughness,.72); n.metalness=0; n.envMapIntensity=.7; }
      if(mm.normalScale) n.normalScale.copy(mm.normalScale);
      if(wet){
        const pelagic=/^(sawara|wahoo|skipjack|tuna|yellowfin|bigeye|tarpon|threadfin|silvercarp|amber|amberjack|gt|ribbon|mahi|barracuda|whitefish)$/.test(sp.id);
        const hide=/^(shark|gwhite|stingray|puffer|sunfish)$/.test(sp.id);
        const mucus=/^(eel|burbot|clarias|flathead|mekong|channel|blenny|mudskip)$/.test(sp.id);
        n.clearcoat=hide?.16:mucus?.41:pelagic?.32:.255;
        n.clearcoatRoughness=hide?.44:mucus?.265:pelagic?.235:.318;
        if(pelagic){n.metalness=Math.max(n.metalness,.12);n.roughness=Math.min(.53,n.roughness);}
        if(mucus||hide){n.metalness=0;n.roughness=hide?.66:.52;}
        if(LOFT_FISH.has(sp.id)){n.envMapIntensity=.82;n.normalScale.multiplyScalar(.78);}

        if((scales&&!LOFT_FISH.has(sp.id))||sp.id==='stingray'||sp.id==='sunfish'||sp.id==='ribbon'){n.userData.fishScales=true;n.userData.speciesFinish=sp.id;}
      }
      if(BAKED.has(c[0]))n.userData.packedAtlas=true;
      if(n.map&&BAKED.has(c[0])&&(n.map.generateMipmaps||n.map.minFilter!==T.LinearFilter)){ n.map.generateMipmaps=false; n.map.minFilter=T.LinearFilter; n.map.needsUpdate=true; }   // 烘焙貼圖（三角形成對打包）關閉多層級縮圖，避免方格之間滲色
      [n.map,n.normalMap,n.roughnessMap,n.metalnessMap].forEach(t=>{ if(t&&t.channel) t.channel=0; });
      if(opt.ghost){ n.transparent=true; n.opacity=.49; n.depthWrite=false; n.side=T.DoubleSide; }   // 幽靈魚：真的半透明，看得到後面的水草
      if(opt.ghost||opt.gold||opt.moon){
        n.color.setRGB(1,1,1);n.metalness=opt.ghost?.04:opt.moon?.21:.34;n.roughness=n.roughnessMap ? .39 : .33;
        n.emissiveIntensity=opt.ghost?.19:opt.gold?.041:.087;
        n.emissive.setHex(opt.ghost?0x4ab8ff:opt.gold?0xffa010:0x2a64a8);
      }
      if(sp.id==='ribbon'){n.metalnessMap=null;n.roughnessMap=null;n.metalness=.29;n.roughness=.32;}
      // Exhibits use the same normalized scan and surface shader, without
      // allocating a live skeleton or registering it in the animation loop.
      if(staticExhibit){
        if(n.userData.fishScales)scaleFinish(n);
        else if(CUTWHITE.has(sp.id)){n.side=T.DoubleSide;n.onBeforeCompile=cutWhite;n.customProgramCacheKey=()=>'static-cutwhite';}
      }else bendify(n,uni,opt.king?.15:1);
      return n; };
    const mesh=new T.Mesh(geo,Array.isArray(mat)?mat.map(conv):conv(mat)); mesh.frustumCulled=staticExhibit; grp.add(mesh); }
  if(staticExhibit&&/^(lobster|prawn)$/.test(sp.id)&&typeof staticCrust==='function')staticCrust(T,grp,sp.id);
  if(staticExhibit&&opt.king&&typeof window!=='undefined')window.__MER?.exhibit?.(grp,!!opt.king);
  if(!staticExhibit)try{ if(opt.king&&window.__MER){ const ctl=window.__MER.king(grp,{uni,horiz:()=>!!window.__UWON}); grp.userData.merCtl=ctl; }   /* 滄淵：完整骨架與表情 */
    else if(sp.id==='seahorse'){ rigFish(grp,uni,1,'horse',sp.id); }
    else if(c[1]==='up'){ if(typeof autoRig==='function'){ grp.children.forEach(m=>{ if(m.isMesh) (Array.isArray(m.material)?m.material:[m.material]).forEach(mm=>{ mm.onBeforeCompile=()=>{}; }); });
        const rg=autoRig(grp,'tail'); trackRig({grp,uni,up:rg,idle:0}); } }
    else { grp.userData.cutWhite=CUTWHITE.has(sp.id); grp.userData.bigClaw=sp.id==='fiddler'; rigFish(grp,uni,opt.king?.15:1,SWIMK[sp.id]||(FLAT.has(sp.id)?'flat':'fish'),sp.id); } cloneSafe(grp); }catch(e){ console.warn('fish rig',sp.id,e); }
  if(W.qualityTextures)W.qualityTextures(grp);return {group:grp,uni,sp,real:true}; }

function measure(root){ root.updateMatrixWorld(true); const b=new T.Box3(), v=new T.Vector3();
  root.traverse(m=>{ if(!m.isMesh||!m.visible) return; const pa=m.geometry.attributes.position, step=Math.max(1,Math.floor(pa.count/4000));
    for(let i=0;i<pa.count;i+=step){ if(m.isSkinnedMesh&&m.skeleton) m.boneTransform(i,v); else v.fromBufferAttribute(pa,i); v.applyMatrix4(m.matrixWorld); b.expandByPoint(v); } });
  return b; }
/* 動物：把真模型掛進原本的物件，沿用原本的位置與朝向，保留模型自帶的骨架動畫 */
function attach(host,key,o){ const h={host,loaded:false,actions:{},mixer:null,gape:0,tempo:1,play(n){ const a=this.actions[n]; if(!a) return; for(const k in this.actions) if(k!==n) this.actions[k].fadeOut(.2); a.reset().fadeIn(.15).play(); }};
  onReady(key,g=>{ const obj=T.SkeletonUtils?T.SkeletonUtils.clone(g.scene):g.scene.clone();
    const inner=new T.Group(); inner.add(obj); inner.rotation.y=ang(o.target||'+z')-ang(RHEAD[key]);
    const wrap=new T.Group(); wrap.add(inner); wrap.updateMatrixWorld(true);
    const b=measure(wrap), sz=b.getSize(new T.Vector3()), ax=(o.target||'+z')[1];
    const s=o.len/Math.max(ax==='x'?sz.x:sz.z,1e-6); inner.scale.setScalar(s); wrap.updateMatrixWorld(true);
    const b2=measure(wrap), c2=b2.getCenter(new T.Vector3());
    inner.position.set(-c2.x,o.top!==undefined?o.top-b2.max.y:-c2.y,-c2.z);
    if(o.pitch){ wrap.rotation.x=o.pitch; } if(o.off) wrap.position.set(...o.off);
    animalFinish(T,obj,key,b2);
    if(key==='eagle')inner.position.y+=o.len*.323;
    if(key==='gull')inner.position.y+=o.len*.425;
    if(host.isMesh){ host.material=new T.MeshBasicMaterial({visible:false}); }
    host.children.slice().forEach(c=>{ c.visible=false; });
    host.add(wrap);if(typeof W!=='undefined'&&W.qualityTextures)W.qualityTextures(wrap); host.userData.real=true; h.wrap=wrap;
    if(g.animations&&g.animations.length&&o.anim!==false){ const mx=new T.AnimationMixer(obj); h.mixer=mx;
      const jaw=key==='gwhite'?sharkMandible(T,obj):null,flex=key==='dolphin'?spineFlex(T,obj):null;
      mixers.push({update(dt){
        if(!host.visible)return;
        if(jaw)jaw.reset();if(flex)flex.reset();
        mx.update(dt*h.tempo);
        if(jaw)jaw.set(h.gape);if(flex&&h.bend)flex.set(h.bend);
      }});
      g.animations.forEach(cl=>{ if(cl.duration>0)h.actions[cl.name]=mx.clipAction(cl); });
      const first=(o.clip&&Object.keys(h.actions).find(k=>k.indexOf(o.clip)>=0))||Object.keys(h.actions)[0];
      const a=h.actions[first]; if(a){ a.play(); a.time=Math.random()*cl0(a); if(o.speed)a.timeScale=o.speed; h.primary=a; } }
    h.loaded=true; if(o.onLoad) o.onLoad(h,b2); });
  // Gulls are needed on inland maps too. The other species are preloaded per habitat.
  if(key==='gull')load(key);
  return h; }
const cl0=a=>a.getClip().duration||1;

/* 遊艇：分開實際柚木釣位與駕駛甲板，不把艙頂當釣位。 */
function attachYacht(host,setHull,spots){ onReady('yacht',g=>{ const obj=g.scene.clone(), wrap=new T.Group(); wrap.add(obj); obj.rotation.y=Math.PI;   /* 原檔船頭朝 +z，遊戲裡船頭是 −z */ wrap.updateMatrixWorld(true);
  /* 船：「2004 17' Scout - Center Console」by BoatUS Foundation（Sketchfab，CC BY 4.0）——美國船艇安全基金會做駕船訓練用的模型，真實的 17 呎中控台釣魚艇。
     用真實尺寸：連船外機全長約 6 公尺、寬約 1.85 公尺；船身置中在原點（轉彎時繞著船身中心轉）；吃水線（白色船身與藍色船底漆的交界）對到水面 */
  const L=6.0; let b=new T.Box3().setFromObject(wrap), sz=b.getSize(new T.Vector3()); obj.scale.setScalar(L/sz.z); wrap.updateMatrixWorld(true);
  b=new T.Box3().setFromObject(wrap); const c=b.getCenter(new T.Vector3()), H=b.max.y-b.min.y;
  obj.position.x-=c.x; obj.position.z-=c.z; obj.position.y+=-(b.min.y+H*.19); wrap.updateMatrixWorld(true);
  host.userData.stations=yachtStations(T,wrap);const deck=host.userData.stations.fishing.deck;
  // 船身尺寸（船首、船尾、半寬、吃水線）：航行的艏浪、航跡、水花要從船身真正的位置出來
  { wrap.updateMatrixWorld(true); const hb=new T.Box3().setFromObject(wrap); host.userData.hull={bow:hb.min.z,stern:hb.max.z,beam:(hb.max.x-hb.min.x)/2,deckBow:yachtDeckHeight(T,wrap,0,hb.min.z+(hb.max.z-hb.min.z)*.2,deck+.5),deckMain:deck}; }
  obj.traverse(m=>{ m.frustumCulled=false; if(m.isMesh) m.castShadow=false; });
  /* 船身質感：這個模型的材質全部是霧面、沒有金屬、玻璃是一片平的青色，近看像玩具。
     依每個材質貼圖的平均顏色分類後換成該有的質感：玻璃（深色、會反射天空）、白色船漆（亮面）、黑色船身漆、金屬五金、柚木（緞面） */
  try{ const cv=document.createElement('canvas'); cv.width=cv.height=4; const cx=cv.getContext('2d'), seen=new Map();
    const avg=m=>{ if(!m.map||!m.map.image) return [m.color.r,m.color.g,m.color.b]; try{ cx.clearRect(0,0,4,4); cx.drawImage(m.map.image,0,0,4,4); const d=cx.getImageData(0,0,4,4).data; let r=0,g=0,b=0; for(let i=0;i<64;i+=4){ r+=d[i]; g+=d[i+1]; b+=d[i+2]; } return [r/4080,g/4080,b/4080]; }catch(e){ return [m.color.r,m.color.g,m.color.b]; } };
    obj.traverse(o=>{ if(!o.isMesh||!o.material||Array.isArray(o.material)) return; if(!/^acmat/.test(o.material.name||'')){ if(seen.has(o.material)){ o.material=seen.get(o.material); return; }   /* 同一個材質給多個零件用：第二個以後直接換成已經做好的那一份 */ if(/glass/i.test(o.material.name||'')&&!o.material.userData.fixed){ const gm=o.material; gm.userData.fixed=1; gm.transparent=true; gm.opacity=.32; gm.color.setRGB(.55,.7,.8); gm.metalness=0; gm.roughness=.04; gm.envMapIntensity=1.6; gm.depthWrite=false; gm.needsUpdate=true; } else if(o.material.map&&!o.material.userData.liner){ const sm=o.material; sm.userData.liner=1; sm.map.anisotropy=8;
          /* 原檔把船殼、中控台、滅火器都標成「半透明混合」：three.js 會關掉深度寫入、依物件距離排序畫，
             結果遠的面會蓋過近的面——中控台背面透出前面的 Scout 字樣、零件浮在半空、整艘船發白發平。船體本來就不透明，改回不透明（貼圖的鏤空用 alphaTest） */
          sm.transparent=false; sm.depthWrite=true; sm.alphaTest=.5; sm.envMapIntensity=1.15; if(sm.normalMap) sm.normalScale.set(1,1);
          if(/Scout_Base|Scout_Other_01/.test(sm.name||'')){ const pm=new T.MeshPhysicalMaterial(); T.MeshStandardMaterial.prototype.copy.call(pm,sm);
            /* 船殼是亮面膠衣：加一層清漆反射（天空、海面、太陽亮點會映在船身與甲板上），貼圖原本的粗糙度只壓低一半，止滑區還是比較霧 */
            pm.clearcoat=.85; pm.clearcoatRoughness=.07; pm.roughness=Math.min(sm.roughness,1)*.55; pm.envMapIntensity=1.45; pm.color.multiplyScalar(.9); pm.userData=sm.userData; pm.name=sm.name;
            pm.onBeforeCompile=sm.onBeforeCompile; pm.customProgramCacheKey=sm.customProgramCacheKey; o.material=pm; seen.set(sm,pm); }
          /* 這艘船的外殼是單層、兩面都畫：從船內看到的是外殼的背面，船名、註冊號碼、Scout 字樣會左右相反地出現在船內。背面改成內襯的白色 */
          if(/Scout_Base|Scout_Other/.test(sm.name||'')){ const prev=sm.onBeforeCompile; sm.onBeforeCompile=(sh,r)=>{ if(prev) prev(sh,r); sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n if(!gl_FrontFacing){ float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(.80,.81,.82),diffuseColor.rgb,step(lum,.35)*.0); }'); }; const key=sm.customProgramCacheKey?sm.customProgramCacheKey.bind(sm):()=>''; sm.customProgramCacheKey=()=>key()+'|liner'; sm.needsUpdate=true; } } return; }
      let m=seen.get(o.material); if(!m){ const src=o.material; m=src.clone(); seen.set(src,m);
        const [r,g,b]=avg(src), lum=(r+g+b)/3, mx=Math.max(r,g,b), mn=Math.min(r,g,b), sat=mx>0?(mx-mn)/mx:0; m.metalness=0;
        if(g>r*1.2&&b>r*1.2&&lum>.45){ m.map=null; m.color.setRGB(.02,.07,.09); m.roughness=.05; m.envMapIntensity=1.7; m.name='yacht glass'; }                    // 玻璃
        else if(lum>.72&&sat<.18){ m.roughness=.3; m.envMapIntensity=.9; m.name='yacht white paint'; }                                                           // 白漆、欄杆
        else if(lum<.16){ m.roughness=.26; m.envMapIntensity=.85; m.name='yacht hull paint'; }                                                                    // 黑色船身
        else if(sat<.14){ m.metalness=.85; m.roughness=.34; m.envMapIntensity=1.1; m.name='yacht metal'; }                                                        // 灰色五金
        else if(r>g&&g>b&&sat>.2){ m.roughness=.58; m.envMapIntensity=.5; if(m.map) m.map.anisotropy=8; m.name='yacht teak'; }                                    // 柚木
        else { m.roughness=.5; } m.needsUpdate=true; }
      o.material=m; }); }catch(e){ console.warn('yacht materials',e); }
  /* 新模型自帶柚木甲板、欄杆、救生圈的貼圖與細節：不再套舊模型用的船用材質與甲板五金，只在釣位旁放幾件實物掃描的道具 */
  /* 這艘船自帶滅火器、座椅、船外機等細節，不另外放道具 */

  // 先量再掛上去：人已經在海上時，掛上去才量會量到世界座標，船殼會變成兩百多公尺寬（魚永遠進不了撈網範圍）
  wrap.updateMatrixWorld(true); const b3=new T.Box3().setFromObject(wrap);
  host.children.slice().forEach(ch=>{ ch.visible=false; }); host.add(wrap); setHull(Math.max(Math.abs(b3.min.x),b3.max.x),b3.min.z,b3.max.z);
  spots.forEach(s=>{ if(s.yacht) s.eye=deck+1.62; }); }); }

function update(dt){ for(const m of mixers) m.update(dt);
  for(const r of FRIGS){ if(r.grp.parent&&!r.grp.visible)continue;if(r.up){ if(!r.grp.parent){ r.idle+=dt; if(r.idle>12) FRIGS.delete(r); continue; } r.idle=0; r.up.pose({t:r.uni.uSwim.value*.35,tail:.06+r.uni.uAmp.value*1.2,tailF:2.2}); } else poseFish(r,dt); } }
function credits(){ return RCREDIT.map(r=>`${r[0]}：「${r[1]}」by ${r[2]}`).join('<br>'); }
const want=id=>{ if(RFISH[id]) load(RFISH[id][0]); };   // 圖鑑詳細頁要看哪種魚，就只下載那一種
function glowTick(){ const lt=W.info?W.info.light:1, k=Math.max(0,.6-lt); GLOW.forEach(n=>n.emissiveIntensity=.12+k*1.0); }
// 水族箱在小屋裡沒有跑戶外的 update，自己逐隻驅動甲殼類的骨架
const poseRig=(g,dt)=>{ let r=null; g.traverse(o=>{ if(!r&&o.userData&&o.userData.rig) r=o.userData.rig; }); if(r) poseFish(r,dt); };
return {glowTick,preload,want,ready:f=>!!ready(f),fish,swimmer,fishReady,fishUnavailable,attach,attachYacht,update,credits,poseRig};
}
