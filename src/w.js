/* ===== 老漁人的小屋：水族箱與標本牆（資料與規則） ===== */
function createHome(c){
'use strict';
const S=c.save;
// 水族箱等級：容量、能放的最大體長（公尺）、價格、需要等級
const TANKS=[{n:'小水族箱',cap:6,maxL:.6,price:0},{n:'大型水族箱',cap:12,maxL:1.0,price:15000},{n:'展示牆水族箱',cap:20,maxL:1.5,price:60000},{n:'水族館',cap:30,maxL:1.6,price:150000}];
// 海水缸也能升級（原本只有一種，沒辦法變大）：越大能養越多、越大的海魚
const SEA_TANKS=[{n:'海水缸',cap:6,maxL:.8,price:25000},{n:'大型海水缸',cap:12,maxL:1.2,price:60000},{n:'珊瑚礁展示缸',cap:20,maxL:1.8,price:150000},{n:'海洋館',cap:30,maxL:2.4,price:300000}];
const SEA_TANK=SEA_TANKS[0], seaT=()=>SEA_TANKS[Math.min(SEA_TANKS.length-1,H().seaTier||0)];
const CHILLER={n:'冷水機',price:12000,lv:10}, MOUNT_MAX=30;   /* 標本依真實長度掛在前牆與天花板，數量依空間決定 */
function H(){ const h=S.home=S.home||{}; h.fresh=h.fresh||[]; h.sea=h.sea||[]; h.mounts=h.mounts||[]; h.tier=h.tier||0; return h; }
// 小屋在完成主線第一章後開放（開場就說老漁人留下了小屋）
const unlocked=()=>!!(window.__ASSIST&&window.__ASSIST.active())||!!(S.story&&S.story.done&&S.story.done.includes('c1'));
const tank=()=>TANKS[H().tier];
const waterOf=sp=>{ const w=sp.water||sp.loc||'lake'; return w==='sea'||w==='tide'?'sea':'fresh'; };   // 潮間帶生物養在海水缸   // 月光灣的海水魚雖然在湖區，仍要放海水缸
// 這條魚能不能帶回家：回傳是否可以、是否改做標本、原因、標本費用
function check(fd){
  const sp=fd&&fd.sp, h=H();
  if(!unlocked()) return {ok:false,why:'完成主線第一章後才能整理小屋'};
  if(!sp||fd.item||sp.special==='mermaid') return {ok:false,hide:true};
  if(sp.noSell) return {ok:false,why:'保育類只能放流，不能帶回家'};
  const sea=waterOf(sp)==='sea', t=sea?seaT():tank();
  if(sea&&!h.seaTank) return big(fd,'海水魚要先在小屋買海水缸','還沒有海水缸');
  if(!sea&&(sp.loc==='ice')&&!h.chiller) return big(fd,'冰湖的魚要先幫水族箱加裝冷水機','還沒有冷水機');
  if(fd.L>t.maxL) return big(fd,t.n+'放不下 '+Math.round(fd.L*100)+' 公分的魚','太大放不進水族箱');
  const list=sea?h.sea:h.fresh; if(list.length>=t.cap) return {ok:false,why:t.n+'已經滿了（'+t.cap+' 條），先回小屋放掉幾條'};
  return {ok:true,water:sea?'sea':'fresh'};
}
// 放不進水族箱的魚可以做成標本（要花錢：約賣價的一半）
function big(fd,why,short){ const h=H(), cost=Math.min(6000,Math.max(200,Math.round(fd.value*.5/10)*10));
  if(h.mounts.length>=MOUNT_MAX) return {ok:false,why:why+'；標本牆也掛滿了（'+MOUNT_MAX+' 個）'};
  return {ok:false,mount:true,cost,why,short}; }
const rec=(fd,spotName)=>({id:fd.sp.id,L:+fd.L.toFixed(3),w:+fd.w.toFixed(3),g:fd.grade||'',d:Date.now(),at:spotName||''});
function keep(fd,spotName){ const r=check(fd); if(!r.ok) return false; H()[r.water].push(rec(fd,spotName)); c.persist(); return true; }
function mount(fd,spotName){ const r=check(fd); if(!r.mount||S.coins<r.cost) return false; S.coins-=r.cost; H().mounts.push(rec(fd,spotName)); c.persist(); c.setCoins(); return true; }
function release(water,i){ const l=H()[water]; if(!l||!l[i]) return null; const f=l.splice(i,1)[0]; c.persist(); return f; }
function buy(what){ const h=H();
  if(what==='tier'){ const nx=TANKS[h.tier+1]; if(!nx) return '已經是最大的水族箱了'; if(S.coins<nx.price) return '金幣不夠';
    S.coins-=nx.price; h.tier++; }
  else if(what==='seaTier'){ if(!h.seaTank) return '還沒有海水缸'; const nx=SEA_TANKS[(h.seaTier||0)+1]; if(!nx) return '已經是最大的海水缸了'; if(S.coins<nx.price) return '金幣不夠'; S.coins-=nx.price; h.seaTier=(h.seaTier||0)+1; }
  else if(what==='sea'){ if(h.seaTank) return '已經有海水缸了'; if(!S.yacht) return '有漁船、能出海之後才需要海水缸'; if(S.coins<SEA_TANK.price) return '金幣不夠'; S.coins-=SEA_TANK.price; h.seaTank=true; }
  else if(what==='chiller'){ if(h.chiller) return '已經裝了冷水機'; if(S.coins<CHILLER.price) return '金幣不夠'; S.coins-=CHILLER.price; h.chiller=true; }
  c.persist(); c.setCoins(); return ''; }
/* 家具：每件都能升級（換真實模型或加擺件），也都真的能用；冷卻與累積都用真實時間 */
const BAITN={shrimp:'活蝦',live:'活魚餌',moon:'月光餌'};
const FURN=[
 {id:'sofa',n:'沙發',i:'🛋️',use:'坐下來看水族箱，心情放鬆',act:'坐下休息',lv:[
   {d:'🍀 好運 8 分鐘（稀有魚機率提升）・冷卻 30 分鐘',min:8,cd:30},
   {n:'加真皮腳凳',p:3000,need:6,d:'🍀 好運 15 分鐘・冷卻 25 分鐘',min:15,cd:25},
   {n:'換雕花古董沙發',p:9000,need:12,d:'🍀 好運 25 分鐘・冷卻 20 分鐘',min:25,cd:20}]},
 {id:'rock',n:'搖椅',i:'🪑',use:'在爐火邊打個盹',act:'打個盹',lv:[
   {d:'時間跳到下一個時段（清晨／正午／黃昏／夜晚）',fx:0},
   {n:'加邊桌',p:2000,need:5,d:'跳到下一個時段，睡醒 💪 力氣 10 分鐘',fx:10},
   {n:'加毛毯籃',p:6000,need:10,d:'可以選要睡到哪個時段，睡醒 💪 力氣 20 分鐘',fx:20,pick:true}]},
 {id:'shelf',n:'書架',i:'📚',use:'翻翻老漁人留下的釣魚手記',act:'讀手記',lv:[
   {d:'經驗 +等級×20・冷卻 20 分鐘',k:20,cd:20},
   {n:'擺滿手記',p:2500,need:6,d:'經驗 +等級×35・冷卻 20 分鐘',k:35,cd:20},
   {n:'換玻璃古董書櫃',p:8000,need:12,d:'經驗 +等級×55・冷卻 15 分鐘',k:55,cd:15}]},
 {id:'chest',n:'漁具箱',i:'🧰',use:'老漁人的漁具箱，每天補一次魚餌',act:'領補給',lv:[
   {d:'每天：活蝦 ×3',g:{shrimp:3}},
   {n:'疊上木箱',p:4000,need:8,d:'每天：活蝦 ×5、活魚餌 ×2',g:{shrimp:5,live:2}},
   {n:'再添長木箱',p:12000,need:14,d:'每天：活蝦 ×5、活魚餌 ×4、月光餌 ×1',g:{shrimp:5,live:4,moon:1}}]},
 {id:'herb',n:'窗邊香草',i:'🌿',use:'窗邊曬得到太陽，香草和檸檬會慢慢長出來（烤魚調味用）',act:'採收',lv:[
   {d:'每 60 分鐘長 1 份香草（最多存 2 份）',hb:60,hc:2},
   {n:'加香草木箱',p:1500,need:4,d:'每 30 分鐘 1 份香草（最多存 4 份）',hb:30,hc:4},
   {n:'加檸檬木箱',p:5000,need:9,d:'每 25 分鐘 1 份香草、每 40 分鐘 1 顆檸檬（各存 5 份）',hb:25,hc:5,lm:40,lc:5}]},
 {id:'fire',n:'壁爐',i:'🔥',use:'烤魚用的壁爐，點它就能烤魚',act:'烤魚',lv:[
   {d:'一般火力'},
   {n:'掛上鑄鐵燉鍋',p:3500,need:7,d:'火力更旺，烤熟速度 ×1.25',heat:1.25},
   {n:'加銅鍋',p:10000,need:13,d:'烤熟速度 ×1.25，吃下去的效果時間 ×1.3',heat:1.25,fxK:1.3}]}];
function FD(){ const h=H(); h.furn=h.furn||{}; FURN.forEach(d=>{ h.furn[d.id]=h.furn[d.id]||{lv:0}; }); return h.furn; }
const fdef=id=>FURN.find(d=>d.id===id);
const flv=id=>{ const f=FD()[id]; return f?f.lv:0; };
const now=()=>Date.now();
// 香草／檸檬：從上次採收起算累積了幾份
function grown(st,k,every,cap){ if(!every) return 0; const t=st[k]||(st[k]=now()); return Math.min(cap,Math.floor((now()-t)/(every*60000))); }
// 某件家具現在能不能用：ok、還要等幾分鐘、說明
function state(id){ const d=fdef(id), st=FD()[id], L=d.lv[st.lv];
  if(id==='sofa'||id==='shelf'){ const w=st.t?Math.ceil((st.t+L.cd*60000-now())/60000):0; return w>0?{ok:false,wait:w,txt:'還要 '+w+' 分鐘'}:{ok:true,txt:'可以使用'}; }
  if(id==='chest'){ const day=new Date().toDateString(); return st.day===day?{ok:false,txt:'今天領過了，明天再來'}:{ok:true,txt:'今天的補給還沒領'}; }
  if(id==='herb'){ const h=grown(st,'th',L.hb,L.hc), l=grown(st,'tl',L.lm,L.lc||0);
    return h+l>0?{ok:true,h,l,txt:'可以採收：香草 '+h+(L.lm?'、檸檬 '+l:'')}:{ok:false,txt:'還在長，'+Math.ceil(((st.th||now())+L.hb*60000-now())/60000)+' 分鐘後可以採'}; }
  return {ok:true,txt:''}; }
function info(id){ const d=fdef(id), lv=flv(id); return {def:d,lv,cur:d.lv[lv],next:d.lv[lv+1]||null,st:state(id)}; }
function upgrade(id){ const d=fdef(id), st=FD()[id], nx=d.lv[st.lv+1]; if(!nx) return '已經升到最高級了';
  if((S.lv||1)<nx.need) return '需要等級 Lv '+nx.need; if(S.coins<nx.p) return '金幣不夠';
  // 升級香草時，先把已經長好的收進去，免得換箱子後重新計時吃掉進度
  if(id==='herb'&&state('herb').ok) use('herb');
  S.coins-=nx.p; st.lv++; c.persist(); c.setCoins(); return ''; }
// 使用：回傳訊息與種類；種類有值時表示沒用成功
function use(id,opt){ const d=fdef(id), st=FD()[id], L=d.lv[st.lv], s=state(id), fx=S.fx=S.fx||{}, add=(k,m)=>{ fx[k]=Math.max(fx[k]||0,now())+m*60000; };
  if(id==='sofa'){ if(!s.ok) return {msg:'剛休息過，'+s.txt,kind:'warn'}; st.t=now(); add('luck',L.min); c.persist(); c.fxChanged&&c.fxChanged(); return {msg:'🛋️ 窩在沙發上看魚游來游去……🍀 好運 '+L.min+' 分鐘'}; }
  if(id==='shelf'){ if(!s.ok) return {msg:'剛讀過，'+s.txt,kind:'warn'}; st.t=now(); const xp=Math.round((S.lv||1)*L.k); c.persist(); c.addXP&&c.addXP(xp);
    const tips=['「霧天的清晨，大魚會游到淺水邊。」','「月亮越圓，月光灣的海水魚越多。」','「魚衝的時候放手，牠累了自然會回來。」','「冰洞底下的鱒魚，喜歡活蝦。」','「倒木區的鯰魚，入夜才肯開口。」'];
    return {msg:'📚 '+tips[Math.floor(Math.random()*tips.length)]+'　經驗 +'+xp}; }
  if(id==='chest'){ if(!s.ok) return {msg:s.txt,kind:'warn'}; st.day=new Date().toDateString(); S.baits=S.baits||{}; const got=[];
    for(const [b,n] of Object.entries(L.g)){ S.baits[b]=(S.baits[b]||0)+n; got.push((BAITN[b]||b)+' ×'+n); } c.persist(); c.syncHUD&&c.syncHUD(); return {msg:'🧰 打開漁具箱：'+got.join('、')}; }
  if(id==='herb'){ if(!s.ok) return {msg:s.txt,kind:'warn'}; const inv=S.inv=S.inv||{}, ev=L.hb*60000, el=(L.lm||0)*60000;
    if(s.h){ inv.herb=(inv.herb||0)+s.h; st.th=s.h>=L.hc?now():st.th+s.h*ev; }
    if(s.l){ inv.lemon=(inv.lemon||0)+s.l; st.tl=s.l>=L.lc?now():st.tl+s.l*el; }
    c.persist(); return {msg:'🌿 採收了'+[s.h?'香草 ×'+s.h:'',s.l?'檸檬 ×'+s.l:''].filter(Boolean).join('、')+'（烤魚調味用）'}; }
  if(id==='rock'){ const P=[[6.3,'清晨'],[11.5,'正午'],[17.6,'黃昏'],[21,'夜晚']], h=((c.hour()%24)+24)%24;
    let tg; if(L.pick&&opt!=null) tg=P[opt]; else { tg=P.find(p=>p[0]>h+.25)||P[0]; }
    c.setHour(tg[0]); if(L.fx) add('meal_str',L.fx); c.persist(); c.fxChanged&&c.fxChanged();
    return {msg:'🪑 搖著搖著睡著了……醒來已經是'+tg[1]+(L.fx?'・💪 力氣 '+L.fx+' 分鐘':'')}; }
  return {msg:''}; }
const grillHeat=()=>fdef('fire').lv[flv('fire')].heat||1;
const grillFxK=()=>fdef('fire').lv[flv('fire')].fxK||1;
return {TANKS,SEA_TANK,SEA_TANKS,seaT,CHILLER,MOUNT_MAX,unlocked,check,keep,mount,release,buy,data:H,tank,FURN,furnInfo:info,furnUp:upgrade,furnUse:use,furnLv:flv,grillHeat,grillFxK};
}

/* ===== 小屋內部：第一人稱木屋場景（獨立場景，回家時改畫這裡，外面的湖照常運作） ===== */
function createHomeScene(W,c){
'use strict';
const T=THREE, R=W.renderer, scene=new T.Scene(), cam=new T.PerspectiveCamera(62,1,.05,60), TL=new T.TextureLoader();
window.__HOME_SCENE=scene;
const homeWork=createHomeWorkQueue({canRun:()=>on&&!document.hidden&&!document.querySelector('[data-photo-preview]'),report:error=>console.error('home work',error),onSlow:(label,ms)=>window.__DIAG?.event('home-work',{label,ms})});
let on=false, yaw=0, pitch=-.08, yawT=0, pitchT=-.08, drag=null, t=0;
const EYE=1.6, ROOM={x:4.4,zb:-4.2,zf:2.8,h:2.9}   /* 房間加寬（6.4→8.8 公尺），兩個水族箱升到最大也能並排、一樣大 */;
// 站在房間中段：轉頭時左邊窗戶、右邊壁爐都在畫面中央
cam.position.set(0,EYE,.9); scene.background=new T.Color(0x1a120c);
// Bake repeat/rotation into static UVs instead of uploading three copies of
// the same PBR set for every grain direction. Other furniture uses the original wood material.
const woodTexture=createTextureVariants(T,TL);
const wood=(rx,ry,rot,tint)=>{const mk=f=>woodTexture(f,rx,ry,rot||0);const d=mk('dock_diff.jpg');d.encoding=T.sRGBEncoding;return new T.MeshStandardMaterial({map:d,normalMap:mk('dock_nor.jpg'),roughnessMap:mk('dock_rough.jpg'),roughness:.91,envMapIntensity:.46,color:tint||0xffffff});};
function shellWood(tint){
 const m=wood(1,1,0,tint);
 m.normalScale.set(.68,.68);
 m.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 timberP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n timberP=(modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader='varying vec3 timberP;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=max(.53,roughnessFactor);');
  // Distance to the second-nearest wall gives soft occlusion along seams.
  sh.fragmentShader=sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight',`
    vec3 edge=max(vec3(0.),vec3(4.4-abs(timberP.x),1.45-abs(timberP.y-1.45),3.5-abs(timberP.z+.7)));
    float seam=max(min(edge.x,edge.y),min(max(edge.x,edge.y),edge.z));
    outgoingLight*=.58+.42*smoothstep(.0,.38,seam);
    gl_FragColor = vec4( outgoingLight`);
 };
 m.customProgramCacheKey=()=>'cabin-timber-1';return m;
}
function joinStatic(parts,root=scene){
 const groups=mergeMeshesByMaterial(T,parts,root);
 for(const p of parts){p.parent.remove(p);p.geometry.dispose();}
 for(const p of groups)root.add(p);
 return groups;
}
function woodUV(o,rx,ry,turn=0,dx=0,dy=0){
 const transform=new T.Matrix3().setUvTransform(dx,dy,rx,ry,turn,0,0);
 o.geometry.attributes.uv.applyMatrix3(transform);
 return o;
}
const box=(w,h,d,m,x,y,z)=>{ const o=new T.Mesh(new T.BoxGeometry(w,h,d),m); o.position.set(x,y,z); o.receiveShadow=true; o.castShadow=true; scene.add(o); return o; };
const plane=(w,h,m,x,y,z,ry,rx)=>{ const o=new T.Mesh(new T.PlaneGeometry(w,h),m); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,0); o.receiveShadow=true; scene.add(o); return o; };
const RW=ROOM.x*2, RD=ROOM.zf-ROOM.zb, H=ROOM.h, cz=(ROOM.zf+ROOM.zb)/2;
// 地板、牆、天花板
woodUV(plane(RW,RD,shellWood(0xd7be99),0,0,cz,0,-Math.PI/2),3,4);
const wallM=shellWood(0xc2a681);
function wall(w,h,x,y,z,r,offset=0){
 // Window cut-outs must continue the surrounding plank seams.
 return woodUV(plane(w,h,wallM,x,y,z,r),2*h/H,6*w/RW,Math.PI/2,2*(y-h/2)/H,offset);
}
wall(RW,H,0,H/2,ROOM.zb,0);wall(RW,H,0,H/2,ROOM.zf,Math.PI);wall(RD,H,ROOM.x,H/2,cz,-Math.PI/2);
woodUV(plane(RW,RD,shellWood(0xa18565),0,H,cz,0,Math.PI/2),2,3);
const beamM=shellWood(0x846248);
for(let z=ROOM.zb+.6;z<ROOM.zf;z+=1.3)woodUV(box(RW,.18,.16,beamM,0,H-.09,z),.5,3,Math.PI/2,z);
for(const x of [-ROOM.x+.08,ROOM.x-.08])for(const z of [ROOM.zb+.08,ROOM.zf-.08])woodUV(box(.16,H,.16,beamM,x,H/2,z),.5,3);
const trimM=shellWood(0x62492e);
box(RW,.12,.03,trimM,0,.06,ROOM.zb+.015); box(.03,.12,RD,trimM,-ROOM.x+.015,.06,cz); box(.03,.12,RD,trimM,ROOM.x-.015,.06,cz);
// 窗戶（左牆）：窗外是真實湖景全景，依時段換成白天／黃昏／夜晚
const WIN={w:1.6,h:1.1,y:1.55,z:.5}, winPt=new T.Vector3(-ROOM.x,1.55,.5), winRayCol=new T.Color(1,.88,.68), WINROT=+(new URLSearchParams(location.search).get('winrot')||.88);
const winTex={},windowPhotos={};
function cabinPhoto(key){
 let photo=windowPhotos[key];if(photo)return photo;
 const full=TL.load('env_'+key+'_full.jpg');full.encoding=T.sRGBEncoding;
 return windowPhotos[key]={full,band:null};
}
// Borrow both outdoor exposures while at the lake. The marine and ice maps
// may be active when returning home, so retain a lazy lake-only fallback.
for(const key of ['day','dawn','night'])Object.defineProperty(winTex,key,{get(){return cabinPhoto(key).full;}});
const viewM=new T.MeshBasicMaterial({map:winTex.day,fog:false});
const sky={full:{value:null},fullB:{value:null},band:{value:null},bandB:{value:null},blend:{value:0},offset:{value:new T.Vector2()},angle:{value:WINROT}};
function syncWindow(){
 const u=W.U,shared=u?.uPhotoPhase?.value?.x>0&&u.uBandA?.value?.image&&u.uBandB?.value?.image&&u.uFullA?.value?.image&&u.uFullB?.value?.image;
 if(shared){
  sky.band.value=u.uBandA.value;sky.bandB.value=u.uBandB.value;
  sky.full.value=u.uFullA.value;sky.fullB.value=u.uFullB.value;
  sky.offset.value.copy(u.uPanoOffset.value);sky.blend.value=u.uPMix.value;
 }else{
  const key=viewM.map===windowPhotos.night?.full?'night':viewM.map===windowPhotos.dawn?.full?'dawn':'day';
  const photo=cabinPhoto(key);
  if(!photo.band){photo.band=TL.load('env_'+key+'_band.jpg');photo.band.wrapS=T.RepeatWrapping;}
  sky.band.value=sky.bandB.value=photo.band.image?photo.band:photo.full;
  sky.full.value=sky.fullB.value=photo.full;sky.offset.value.set(0,0);sky.blend.value=photo.band.image?0:-1;
 }
}
// The old panorama radius equalled the camera far plane. A window-sized
// portal never crosses the far clip and only shades pixels inside its frame.
viewM.onBeforeCompile=sh=>{
 Object.assign(sh.uniforms,sky);
 sh.vertexShader='varying vec3 cabinRay;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n cabinRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;');
 sh.fragmentShader=`varying vec3 cabinRay;
 uniform sampler2D full,fullB,band,bandB;
 uniform vec2 offset; uniform float blend,angle;
 vec3 lakePhoto(sampler2D strip,sampler2D sphere,float u,float e){
   float h=(e+.20943951)/1.04719755;
   vec3 c=(h>.003&&h<.997&&blend>=0.)?texture2D(strip,vec2(fract(u),h)).rgb:texture2D(sphere,vec2(fract(u),.5+e*.31830989)).rgb;
   return pow(c,vec3(2.2));
 }
 `+sh.fragmentShader.replace('#include <map_fragment>',`
   vec3 ray=normalize(cabinRay);
   float u=(atan(-ray.x,ray.z)+angle)*.15915494,e=asin(clamp(ray.y,-1.,1.));
   vec3 lake=lakePhoto(band,full,u+offset.x,e);
   if(blend>0.)lake=mix(lake,lakePhoto(bandB,fullB,u+offset.y,e),blend);
   diffuseColor.rgb*=lake*.92+vec3(.014,.012,.009);
 `);
};
viewM.customProgramCacheKey=()=>'cabin-portal-1';
const rainGlass=(()=>{ const cv=document.createElement('canvas'); cv.width=256; cv.height=192; const g=cv.getContext('2d'), tex=new T.CanvasTexture(cv), drops=[];
  for(let i=0;i<70;i++) drops.push({x:Math.random()*256,y:Math.random()*192,r:1+Math.random()*2.6,v:0});
  const m=new T.Mesh(new T.PlaneGeometry(WIN.w,WIN.h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:0})); m.rotation.y=Math.PI/2; m.position.set(-ROOM.x+.03,WIN.y,WIN.z); scene.add(m);
  return {m,tick(dt,k){m.visible=k>=.02;m.material.opacity=k; if(k<.02) return; g.clearRect(0,0,256,192); g.fillStyle='rgba(120,130,140,'+(.25*k)+')'; g.fillRect(0,0,256,192);   // 雨天窗外霧濛濛
    drops.forEach(d=>{ if(d.r>2.4&&Math.random()<dt*.6*k) d.v=40+Math.random()*60; d.y+=d.v*dt; if(d.v){ g.strokeStyle='rgba(220,230,240,.35)'; g.lineWidth=d.r*.8; g.beginPath(); g.moveTo(d.x,d.y-14); g.lineTo(d.x,d.y); g.stroke(); d.v*=.985; if(d.v<5) d.v=0; }   // 大水珠會滑下來
      if(d.y>196||Math.random()<dt*.05){ d.x=Math.random()*256; d.y=Math.random()*150; d.r=1+Math.random()*2.6; d.v=0; }
      const gr=g.createRadialGradient(d.x-d.r*.3,d.y-d.r*.3,0,d.x,d.y,d.r); gr.addColorStop(0,'rgba(255,255,255,.75)'); gr.addColorStop(.6,'rgba(200,210,220,.35)'); gr.addColorStop(1,'rgba(60,70,80,.25)'); g.fillStyle=gr; g.beginPath(); g.arc(d.x,d.y,d.r,0,6.3); g.fill(); });
    tex.needsUpdate=true; }}; })();
const view=plane(WIN.w+.02,WIN.h+.02,viewM,-ROOM.x-.006,WIN.y,WIN.z,Math.PI/2);
view.receiveShadow=false;view.onBeforeRender=syncWindow;
// releaseSceneGPU already owns the pictures and material maps. The private
// high-resolution fallback lives only in a uniform. Never dispose W.U maps.
view.geometry.addEventListener('dispose',()=>{
 for(const photo of Object.values(windowPhotos))photo.band?.dispose();
 sky.band.value=sky.bandB.value=sky.full.value=sky.fullB.value=null;
});
{
 const yb=WIN.y-WIN.h/2,yt=WIN.y+WIN.h/2,z0=WIN.z-WIN.w/2,z1=WIN.z+WIN.w/2,X=-ROOM.x,r=Math.PI/2;
 wall(RD,yb,X,yb/2,cz,r);wall(RD,H-yt,X,(yt+H)/2,cz,r);
 wall(z0-ROOM.zb,WIN.h,X,WIN.y,(ROOM.zb+z0)/2,r,-6*(ROOM.zf-z0)/RW);
 wall(ROOM.zf-z1,WIN.h,X,WIN.y,(z1+ROOM.zf)/2,r);
}
const frameM=shellWood(0xc8a77b);
const frame=(w,h,d,y,z)=>woodUV(box(d,h,w,frameM,-ROOM.x+d*.5-.008,y,z),
 Math.max(.16,Math.min(w,h)),Math.max(w,h),w>h?Math.PI/2:0,y,z);
for(const side of [-1,1]){
 frame(.095,WIN.h+.08,.124,WIN.y,WIN.z+side*(WIN.w/2+.043));
 frame(WIN.w+.23,.084,.124,WIN.y+side*(WIN.h/2+.036),WIN.z);
 frame(.027,WIN.h,.064,WIN.y,WIN.z+side*(WIN.w/2-.012));
 frame(WIN.w,.027,.064,WIN.y+side*(WIN.h/2-.012),WIN.z);
}
frame(WIN.w+.32,.048,.225,WIN.y-WIN.h/2-.088,WIN.z);
frame(.036,WIN.h,.078,WIN.y,WIN.z);frame(WIN.w,.036,.078,WIN.y,WIN.z);
joinStatic(scene.children.filter(o=>[wallM,beamM,trimM,frameM].includes(o.material)));
// 壁爐（右牆）：石砌、爐火會閃爍
// 壁爐：真實石牆貼圖（Poly Haven castle_brick_07，CC0）
const pbr=(name,rx,ry,extra)=>{ const mk=f=>{ const x=TL.load('models/home/'+name+'_'+f+'.jpg'); x.wrapS=x.wrapT=T.RepeatWrapping; x.repeat.set(rx,ry); x.anisotropy=4; return x; };
  const d=mk('Diffuse'); d.encoding=T.sRGBEncoding; return new T.MeshStandardMaterial(Object.assign({map:d,normalMap:mk('nor_gl'),roughnessMap:mk('Rough'),roughness:1},extra||{})); };
const stoneM=pbr('castle_brick_07',1,1,{color:0x977667,envMapIntensity:.22});
// 壁爐（右牆）：左右石柱＋上方石樑，中間是真的爐口，爐火會閃爍
const FP={z:.5}, FX=ROOM.x-.28;
const fpParts=[];
const FU={uT:{value:0}};
const sootM=stoneM.clone();sootM.color.set(0x221811).convertSRGBToLinear();sootM.envMapIntensity=.03;
sootM.onBeforeCompile=sh=>{
 // Reflected light falls away rapidly up the smoke-blackened firebox.
 sh.uniforms.flicker=FU.uT;
 sh.vertexShader='varying vec3 coalP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coalP=position;');
 sh.fragmentShader='uniform float flicker; varying vec3 coalP;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  float glow=(1.-smoothstep(.12,.79,coalP.y))*(.84+.12*sin(flicker*9.)+.06*sin(flicker*23.));
  totalEmissiveRadiance+=glow*vec3(.18,.025,.001)*texture2D(map,vUv).r;`);
};
sootM.customProgramCacheKey=()=>'coal-wall';
function fireBox(...args){
 const m=box(...args);
 if(m.material===stoneM||m.material===sootM){
  // One brick scale across lintel, reveals, chimney and hearth. Never squeeze
  // a whole texture into the narrow side of one block.
  const {position:p,normal:n,uv}=m.geometry.attributes;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)+m.position.x-ROOM.x,y=p.getY(i)+m.position.y,z=p.getZ(i)+m.position.z-FP.z;
   uv.setXY(i,(n.getX(i)?-n.getX(i)*z:x)/2.75+.4,(n.getY(i)?z:y)/2.75);
  }
 }
 fpParts.push(m);return m;
}
// 場景裡的指引標籤：輕輕上下浮動，告訴玩家哪裡可以點
function drawTag(g,text,hot){ g.clearRect(0,0,512,128);
  g.fillStyle=hot?'rgba(120,70,10,.85)':'rgba(20,14,10,.72)'; g.beginPath(); g.roundRect?g.roundRect(8,14,496,100,50):g.rect(8,14,496,100); g.fill(); g.strokeStyle=hot?'rgba(255,214,110,.95)':'rgba(255,210,150,.6)'; g.lineWidth=hot?7:4; g.stroke();
  g.fillStyle=hot?'#fff2c0':'#ffe9c8'; g.font='bold 54px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,256,66); }
function makeTag(text){ const cv=document.createElement('canvas'); cv.width=512; cv.height=128; const g=cv.getContext('2d'); drawTag(g,text,false);
  const tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding; const sp=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:true,depthWrite:false})); sp.scale.set(.62,.155,1); sp.renderOrder=20; sp.userData.g=g; sp.userData.txt=text; return sp; }
// 換標籤文字（有東西可以領、可以採時改成金色醒目的樣式）；文字沒變就不重畫
function setTag(sp,text,hot){ const k=text+(hot?'*':''); if(sp.userData.txt===k) return; sp.userData.txt=k; drawTag(sp.userData.g,text,hot); sp.material.map.needsUpdate=true; }
const tags=[];
// A shallow framed shop window, with real product photos and one legible entry action.
const shopParts=[],sparkles=[];let shopBase=null;
{
  const cab=new T.Group();cab.userData.homeAction='shop';cab.position.set(0,1.64,ROOM.zf-.105);cab.rotation.y=Math.PI;scene.add(cab);
  const walnut=wood(.5,1.4,0,0x69452f),metal=new T.MeshStandardMaterial({color:0xa88b52,metalness:.65,roughness:.48});
  const backing=new T.Mesh(new T.BoxGeometry(2.94,2.22,.065),walnut);cab.add(backing);
  for(const [w,h,x,y] of [[2.96,.055,0,1.09],[2.96,.055,0,-1.09],[.055,2.16,-1.45,0],[.055,2.16,1.45,0]]){
    const f=new T.Mesh(new T.BoxGeometry(w,h,.09),metal);f.position.set(x,y,.01);cab.add(f);
  }
  const artwork=new T.Mesh(new T.PlaneGeometry(2.8,2.08),new T.MeshStandardMaterial({map:createShopWallTexture(T),roughness:.88,emissive:0xffffff,emissiveMap:null,emissiveIntensity:.035}));
  artwork.position.z=.046;cab.add(artwork);shopParts.push(artwork,backing);
  // A grounded sideboard makes the wall read as a furnished nook, not a floating box.
  shopBase=new T.Group();shopBase.userData.homeAction='shop';shopBase.position.set(0,0,ROOM.zf-.28);scene.add(shopBase);
  for(const [w,h,d,x,y,z] of [[2.48,.055,.52,0,.53,-.03],[2.4,.38,.045,0,.31,-.255],[.055,.48,.47,-1.19,.26,-.03],[.055,.48,.47,1.19,.26,-.03],[2.4,.045,.47,0,.075,-.03]]){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),walnut);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;shopBase.add(m);shopParts.push(m);
  }
  for(const x of [-.6,.6]){const knob=new T.Mesh(new T.SphereGeometry(.018,12,8),metal);knob.position.set(x,.32,-.29);shopBase.add(knob);}
  const led=new T.Mesh(new T.BoxGeometry(2.62,.018,.025),new T.MeshBasicMaterial({color:0xffe7bc}));led.position.set(0,1.13,.1);cab.add(led);
  const glow=new T.PointLight(0xffe6bd,.45,3.2,2);glow.position.set(0,2.6,ROOM.zf-.55);scene.add(glow);
  const tg=makeTag('靜月之光｜點我逛蝦皮');tg.scale.set(1.08,.19,1);tg.position.set(0,2.84,ROOM.zf-.25);scene.add(tg);tags.push({s:tg,y:2.84,k:'shop'});
}
for(const side of [-1,1]){
 fireBox(.55,1.3,.32,stoneM,FX,.65,FP.z+side*.66);
 fireBox(.52,.74,.016,sootM,FX,.43,FP.z+side*.493);
}
fireBox(.55,.5,1.,stoneM,FX,1.05,FP.z);
fireBox(.22,H-1.38,1.,stoneM,ROOM.x-.11,(H+1.38)/2,FP.z);
fireBox(.06,.74,1.,sootM,ROOM.x-.04,.43,FP.z);
fireBox(.9,.06,1.8,stoneM,ROOM.x-.45,.03,FP.z);
woodUV(fireBox(.75,.08,1.9,beamM,ROOM.x-.38,1.34,FP.z),.5,1.4,Math.PI/2);
woodUV(fireBox(.64,.055,1.77,beamM,ROOM.x-.33,1.275,FP.z),.4,1.4,Math.PI/2);
const ironM=new T.MeshStandardMaterial({color:0x090707,roughness:.72,metalness:.54,envMapIntensity:.13});
fireBox(.06,.065,1.1,ironM,ROOM.x-.55,.815,FP.z);
for(const s of [-1,1]){
 fireBox(.41,.028,.03,ironM,ROOM.x-.35,.123,FP.z+s*.245);
 fireBox(.032,.22,.032,ironM,ROOM.x-.542,.17,FP.z+s*.245);
 fireBox(.032,.09,.032,ironM,ROOM.x-.178,.105,FP.z+s*.245);
}
fireBox(.025,.027,.79,ironM,ROOM.x-.542,.21,FP.z);
const fireM={opacity:1}; // heat multiplier read by updGrill
const flameMat=new T.ShaderMaterial({uniforms:FU,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`uniform float uT; varying vec2 vU; varying float age;
 void main(){
  float seed=color.r; age=uT*(1.+seed*.07)+seed*3.1;
  vec3 p=position;vU=uv;
  p.y+=(.05*sin(uT*(3.1+seed))+.025*sin(uT*11.+seed))*uv.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`varying vec2 vU; varying float age;
 float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){
  float y=vU.y;
  vec2 q=vec2(vU.x*3.,y*2.-age*2.);
  float drift=(n(q*.68)-.5)*y*1.68;
  float d=n(q+drift)*.6+n(q*2.3+drift)*.27+n(q*5.)*.13;
  float shape=1.-abs(vU.x*2.-1.+drift)*1.48-y*1.14+(d-.5)*1.37;
  float f=smoothstep(.02,.47,shape)*smoothstep(.0,.16,y)*(1.-smoothstep(.77,.99,y));
  vec3 c=mix(vec3(.85,.15,.01),vec3(1.,.52,.03),smoothstep(.0,.44,shape));
  c=mix(c,vec3(1.,.92,.58),smoothstep(.41,.8,shape));
  gl_FragColor=vec4(c,f*.93);
 }`});
for(let i=0;i<4;i++){
 const m=plane(.4,.51,flameMat,ROOM.x-.37+(i%2?.076:-.094),.455,FP.z+(i-1.5)*.135,-Math.PI/2+(i-1.5)*.35);
 m.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(12).fill(i),3));
 fpParts.push(m);
}
// 木柴：真實樹皮貼圖、不規則形狀；燒焦端用燒過的地面貼圖，裂縫透出橘紅餘燼光
const barkM=(()=>{ const ld=f=>{ const x=TL.load('models/home/bark_brown_02_'+f+'.jpg'); x.wrapS=x.wrapT=T.RepeatWrapping; x.repeat.set(1,2.2); return x; }; const d=ld('Diffuse'); d.encoding=T.sRGBEncoding; return new T.MeshStandardMaterial({map:d,normalMap:ld('nor_gl'),roughnessMap:ld('Rough'),roughness:1,color:0x554441}); })();

const charM=(()=>{ const ld=f=>{ const x=TL.load('models/home/burned_ground_01_'+f+'.jpg'); x.wrapS=x.wrapT=T.RepeatWrapping; x.repeat.set(.8,.8); return x; }; const d=ld('Diffuse'); d.encoding=T.sRGBEncoding;
  const m=new T.MeshStandardMaterial({map:d,normalMap:ld('nor_gl'),roughness:1,color:0x3a3430,emissive:0xff5a10});
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=FU.uT; sh.fragmentShader='uniform float uT;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float lum_=dot(texture2D(map,vUv).rgb,vec3(0.33)); float crack_=1.-smoothstep(.12,.32,lum_); float pulse_=0.65+0.35*sin(uT*2.3+vUv.x*17.0)*sin(uT*1.7+vUv.y*11.0);
      totalEmissiveRadiance=vec3(1.,.112,.008)*crack_*pulse_;`); }; m.customProgramCacheKey=()=>'ember'; return m; })();
for(let i=0;i<3;i++){ const geo=new T.CylinderGeometry(.065,.075,.72,14,6,true); const ps=geo.attributes.position; for(let j=0;j<ps.count;j++){ const y=ps.getY(j), a=Math.atan2(ps.getZ(j),ps.getX(j)); const r=1+.08*Math.sin(a*3+i)+.05*Math.sin(y*9+a*2); ps.setX(j,ps.getX(j)*r); ps.setZ(j,ps.getZ(j)*r); } geo.computeVertexNormals();
  const lg=new T.Mesh(geo,barkM); lg.rotation.x=Math.PI/2; lg.rotation.z=(i-1)*.14;
  lg.position.set(ROOM.x-[.44,.24,.34][i],i===2?.313:.206,FP.z+(i-1)*.05);
  scene.add(lg);fpParts.push(lg);
  for(const side of [-1,1]){
   const cap=new T.Mesh(new T.CircleGeometry(side>0?.065:.075,14).rotateX(-side*Math.PI/2).translate(0,side*.36,0),charM);
   cap.position.copy(lg.position);cap.rotation.copy(lg.rotation);scene.add(cap);fpParts.push(cap);
  }
}
// Individual cinders share the logs’ charred end-grain material and batch.
const bed=new T.Mesh(new T.CircleGeometry(.36,32).rotateX(-Math.PI/2),charM);
bed.position.set(ROOM.x-.36,.064,FP.z);bed.scale.set(.71,1,1.2);scene.add(bed);fpParts.push(bed);
for(let j=0;j<27;j++){
 const cinder=new T.Mesh(new T.DodecahedronGeometry(.041,0),charM),a=j*2.4,r=Math.sqrt((j+1)/27);
 cinder.position.set(ROOM.x-.36+.26*r*Math.sin(a),.077,FP.z+.405*r*Math.cos(a));
 cinder.scale.set(1+.3*Math.cos(3*a),.57+.14*Math.sin(a),1.3);cinder.rotation.y=a;
 scene.add(cinder);fpParts.push(cinder);
}
const hearth=joinStatic(fpParts);
fpParts.length=0;
for(const p of hearth){p.userData.homeAction='grill';fpParts.push(p);}
const hitBox=new T.Mesh(new T.BoxGeometry(.5,1.3,1.5),new T.MeshBasicMaterial({visible:false}));
hitBox.position.set(ROOM.x-.45,.65,FP.z);scene.add(hitBox);fpParts.push(hitBox);
{ const tg=makeTag('🔥 點壁爐烤魚');tg.position.set(ROOM.x-.55,1.62,FP.z);scene.add(tg);tags.push({s:tg,y:1.62,k:'grill'}); }
// Fireflies of glowing ash. One draw. Emission follows elapsed time, even
// when rendering slows down. Give the displaced points conservative bounds.
const ashGeo=new T.BufferGeometry();
const seeds=new Float32Array(30*3);
for(let i=0;i<30;i++){seeds[i*3]=i/30;seeds[i*3+1]=Math.random();seeds[i*3+2]=Math.random();}
ashGeo.setAttribute('position',new T.BufferAttribute(seeds,3));
ashGeo.boundingSphere=new T.Sphere(new T.Vector3(0,.3,0),.56);
const ashM=new T.ShaderMaterial({uniforms:{uT:FU.uT,pixels:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float uT,pixels; varying float alpha;
 void main(){
  float t=fract(uT*7./30.+position.x)*4.2857;
  float a=t/(.58+.52*position.y),w=uT*6.+position.y*36.;
  vec3 p=vec3(.08*position.y,.56*a,(position.z-.5)*.53+.055*a*sin(w));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  alpha=max(0.,1.-a)*(.72+.28*sin(w*4.));
  gl_Position=a<1.?projectionMatrix*mv:vec4(2.,2.,2.,1.);
  gl_PointSize=max(1.,.012*pixels*projectionMatrix[1][1]/max(.1,-mv.z));
 }`,
 fragmentShader:`varying float alpha;
 void main(){float l=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.48,.09,l*alpha);}`});
const ash=new T.Points(ashGeo,ashM);ash.position.set(ROOM.x-.425,.29,FP.z);ash.raycast=()=>{};
ash.onBeforeRender=r=>{ashM.uniforms.pixels.value=r.domElement.height;};scene.add(ash);
const fireL=new T.PointLight(0xff8128,1.,5,1.55);fireL.position.set(ROOM.x-.64,.43,FP.z);scene.add(fireL);
// 家具：Poly Haven 真實模型（CC0），回家時才載入。位置以房間中央偏後的客廳區為主
const GL=createHomeModelQueue(new T.GLTFLoader(),error=>console.error('home model callback',error),(fn,label)=>homeWork.add(fn,label)), mcache={}, glowM=[];
// Every tier faces the same rock bank and tall plants on entry. Queue the
// shared assets before distant props. Individual tanks join these jobs.
for(const path of ['models/home/nettle_plant.glb','rock_moss_set_01.glb','fern_02.glb','grass_medium_01.glb'])GL.load(path);
const ART={hanging_picture_frame_01:'mer_paint.jpg',hanging_picture_frame_02:'mer_paint.jpg'};   /* 小屋牆上的美人魚畫像：月光下坐在礁石上的全身畫 */
function put(name,x,y,z,ry,sc,fn,failed){ const place=g=>{ const o=g.scene.clone(true); o.position.set(x,y,z); o.rotation.y=ry||0; o.scale.setScalar(sc||1);
    o.traverse(m=>{ if(!m.isMesh) return; m.frustumCulled=!(m.isSkinnedMesh||m.isInstancedMesh||m.morphTargetInfluences); m.castShadow=true; m.receiveShadow=true; m.material=Array.isArray(m.material)?m.material.map(k=>k.clone()):m.material.clone(); const mats=Array.isArray(m.material)?m.material:[m.material];
      mats.forEach((mm,i)=>{ if(!mm) return; if(mm.map) mm.map.anisotropy=4;
        if(/_artwork$/.test(mm.name)&&ART[name]){ const nm=mm.clone(); const tx=TL.load(ART[name]); tx.encoding=T.sRGBEncoding; tx.flipY=false; nm.map=tx; nm.color.set(0xffffff); if(Array.isArray(m.material)) m.material[i]=nm; else m.material=nm; }
        if(/_glass$/.test(mm.name)){ m.castShadow=false; const nm=new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.12,roughness:.05,metalness:0,depthWrite:false}); if(Array.isArray(m.material)) m.material[i]=nm; else m.material=nm; }
        if(/_lamp$/.test(mm.name)){ const nm=mm.clone(); nm.emissive=new T.Color(0xffd080); nm.emissiveIntensity=1.2; if(Array.isArray(m.material)) m.material[i]=nm; else m.material=nm; glowM.push(nm); } }); });
    if(W.qualityTextures)W.qualityTextures(o);scene.add(o); if(fn) fn(o); if(o.parent===scene&&!OBS.some(v=>v.o===o)) addObs(o);
    // 小物不投影：家具定好大小之後，最大邊不到 0.6 公尺的（盆栽、書、油燈、鍋子、燈籠……）不參與陰影計算——它們的影子小到看不出來，卻佔了陰影圖大半的三角形
    { const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); if(Math.max(sz.x,sz.y,sz.z)<.6) o.traverse(m=>{ if(m.isMesh) m.castShadow=false; }); } };
  if(mcache[name]) homeWork.add(()=>place(mcache[name]),'furniture '+name); else GL.load('models/home/'+name+'.glb',g=>{ mcache[name]=g; place(g); },undefined,()=>{console.warn('home model',name);if(failed)failed();}); }
const LV={x:-.9,z:-.45};   /* 客廳區往前移：魚缸前留 1.4 公尺走道，可以走到玻璃前面看 */
// 碰撞：落地的家具用實際模型的外框當障礙（升級換模型也自動跟著變），走路時不能穿過去
const OBS=[];
const contactTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),r=g.createRadialGradient(64,64,18,64,64,64);r.addColorStop(0,'rgba(12,8,5,.48)');r.addColorStop(1,'rgba(12,8,5,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(cv);})();
function addObs(o){ o.updateMatrixWorld(true); const b=homeVisibleBounds(T,o,scene); if(b.isEmpty()||b.min.y>.25||b.max.y-b.min.y<.12) return;
  const shadow=new T.Mesh(new T.PlaneGeometry(Math.max(.14,b.max.x-b.min.x)*1.18,Math.max(.14,b.max.z-b.min.z)*1.18).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:contactTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shadow.position.set((b.min.x+b.max.x)/2,.009,(b.min.z+b.max.z)/2);shadow.raycast=()=>{};scene.add(shadow);
  OBS.push({o,shadow,x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z}); }
function dropObs(o){ for(let i=OBS.length-1;i>=0;i--) if(OBS[i].o===o){scene.remove(OBS[i].shadow);OBS[i].shadow.geometry.dispose();OBS[i].shadow.material.dispose();OBS.splice(i,1);} }
if(shopBase)addObs(shopBase);
function blocked(x,z){ const r=.28; return OBS.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r); }
// 地毯：真實織物貼圖
plane(2.8,2.0,pbr('fabric_pattern_07',2.2,1.6,{color:0xb86a48}),LV.x+.5,.006,LV.z,0,-Math.PI/2);
// 茶几與桌上的手記、煤油燈（不分等級，一直都在）
function settle(o,x,y,z,height){
  dropObs(o);o.updateMatrixWorld(true);let b=new T.Box3().setFromObject(o);
  if(height){o.scale.multiplyScalar(height/Math.max(.001,b.max.y-b.min.y));o.updateMatrixWorld(true);b.setFromObject(o);}
  const center=b.getCenter(new T.Vector3());o.position.add(new T.Vector3(x-center.x,y-b.min.y,z-center.z));o.updateMatrixWorld(true);addObs(o);return new T.Box3().setFromObject(o);
}
/* 放在另一件家具上：從上往下打到那件家具真正的表面（不是外框最高點），打不到就放地上。
   拱形頂的櫃子外框最高點只在中間，以前用外框頂端放東西，靠邊的小物就浮在半空中 */
function settleOn(o,base,x,z,height){
  base.updateMatrixWorld(true); const bb=new T.Box3().setFromObject(base);
  const ray=new T.Raycaster(new T.Vector3(x,bb.max.y+1,z),new T.Vector3(0,-1,0)); const hit=ray.intersectObject(base,true).find(h=>h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.7);
  return settle(o,x,hit?hit.point.y:0,z,height); }
put('coffee_table_round_01',LV.x+.5,0,LV.z,0,.85,o=>{
  const table=settle(o,LV.x+.5,0,LV.z,.46);
  put('book_encyclopedia_set_01',0,0,0,.3,.8,k=>{settleOn(k,o,LV.x+.72,LV.z+.12,.18);k.userData.furn='shelf';});
  put('vintage_oil_lamp',0,0,0,0,.8,k=>settleOn(k,o,LV.x+.2,LV.z-.2,.3));
});
// Permanent storage and everyday objects keep the room lived in at every upgrade tier.
put('vintage_cabinet_01',0,0,0,Math.PI,1,o=>{
  const b=settle(o,2.92,0,ROOM.zf-.44,.88);
  put('potted_plant_01',0,0,0,0,1,k=>settle(k,b.min.x-.3,0,ROOM.zf-.38,.62));   /* 盆栽改放櫃子旁的地上 */
  put('wooden_lantern_01',0,0,0,.2,1,k=>settleOn(k,o,(b.min.x+b.max.x)/2-.12,(b.min.z+b.max.z)/2,.26));
});
put('wicker_basket_01',0,0,0,-.2,1,o=>{dropObs(o);homeFitFurniture(T,o,{x:1.65,z:ROOM.zf-.4,w:.4,h:.38,d:.4});addObs(o);});
put('wooden_crate_01',0,0,0,.16,1,o=>{
  const b=settle(o,-2.75,0,ROOM.zf-.43,.3);
  put('pot_enamel_01',0,0,0,.2,1,k=>settleOn(k,o,-2.75,ROOM.zf-.43,.18));
});
// A compact rod rack with reels and individual line guides.
{
  const rack=new T.Group();rack.position.set(-2.72,0,ROOM.zf-.18);scene.add(rack);
  const dark=new T.MeshStandardMaterial({color:0x343a38,metalness:.45,roughness:.42});
  const gripM=new T.MeshStandardMaterial({color:0x8d7555,roughness:.96});
  for(const y of [.16,1.25]){const m=new T.Mesh(new T.BoxGeometry(.82,.07,.13),beamM);m.position.set(0,y,0);rack.add(m);}
  for(let i=0;i<3;i++){
    const rod=new T.Group(),length=1.85+i*.08;rod.position.set((i-1)*.24,.12,-.13);rod.rotation.z=(i-1)*.035;rack.add(rod);
    const shaft=new T.Mesh(new T.CylinderGeometry(.003,.009,length,7),dark);shaft.position.y=length/2;rod.add(shaft);
    const grip=new T.Mesh(new T.CylinderGeometry(.014,.016,.32,10),gripM);grip.position.y=.18;rod.add(grip);
    const reel=new T.Mesh(new T.CylinderGeometry(.045,.045,.04,16),dark);reel.rotation.x=Math.PI/2;reel.position.set(.025,.4,-.035);rod.add(reel);
    for(let j=0;j<5;j++){const ring=new T.Mesh(new T.TorusGeometry(.008-j*.001,.0015,4,10),dark);ring.position.set(0,.65+j*.27,-.012);rod.add(ring);}
  }
  const pieces=[];rack.traverse(m=>{if(m.isMesh){m.castShadow=true;pieces.push(m);}});joinStatic(pieces,rack);
}
// Smaller wall pieces break up blank timber without obstructing the aquarium or trophy slots.
for(const [x,z,rot,img] of [[-ROOM.x+.025,-2.25,Math.PI/2,'env_dawn_full.jpg'],[-ROOM.x+.025,1.9,Math.PI/2,'env_day_full.jpg']]){
  const fr=new T.Mesh(new T.BoxGeometry(.66,.43,.035),beamM);fr.position.set(x,2.3,z);fr.rotation.y=rot;scene.add(fr);
  const tx=cabinPhoto(img.includes('dawn')?'dawn':'day').full;const art=new T.Mesh(new T.PlaneGeometry(.6,.37),new T.MeshStandardMaterial({map:tx,roughness:.9}));art.position.copy(fr.position);art.position.x+=.022;art.rotation.y=rot;scene.add(art);
}
// 家具依等級擺放：每一項標明屬於哪件家具、在哪幾級出現；升級時換模型或加擺件
const FSLOT=homeFurnitureSlots(ROOM);
const FITEMS=[
 {f:'sofa',lv:[0,1],m:'sofa_02',slot:'sofa',p:[LV.x-1.0,0,LV.z,Math.PI/2,1]},
 {f:'sofa',lv:[0,1],m:'throw_pillows_01',slot:'sofa',decor:true,p:[-1.9,.4,.25,Math.PI/2,.45]},
 {f:'sofa',lv:[1,2],m:'Ottoman_01',slot:'ottoman',p:[LV.x-.65,0,LV.z+1.15,Math.PI/2,.8]},
 {f:'sofa',lv:[2,2],m:'sofa_03',slot:'sofa',p:[LV.x-1.05,0,LV.z,Math.PI/2,.72]},
 {f:'shelf',lv:[0,1],m:'wooden_bookshelf_worn',slot:'shelf',p:[-ROOM.x+.32,0,-2.2,Math.PI/2,1]},
 {f:'shelf',lv:[1,1],m:'book_encyclopedia_set_01',slot:'shelf',decor:true,p:[-ROOM.x+.48,1.5,-.85,Math.PI/2,.5]},
 {f:'shelf',lv:[2,2],m:'vintage_cabinet_01',slot:'shelf',p:[-ROOM.x+.48,0,-.85,Math.PI/2,.8]},
 {f:'rock',lv:[0,2],m:'Rockingchair_01',slot:'rock',p:[1.7,-.1,-.2,-Math.PI/2+.4,1]},
 {f:'rock',lv:[1,2],m:'side_table_01',slot:'rockTable',p:[2.4,0,.55,-.3,.85],tint:0x8a6448},
 {f:'rock',lv:[2,2],m:'wicker_basket_01',slot:'rockBasket',p:[2.5,0,-1.0,.4,1.7]},
 {f:'herb',lv:[0,0],m:'potted_plant_01',slot:'herb',p:[-ROOM.x+.5,0,ROOM.zf-.55,0,.9]},
 {f:'herb',lv:[1,1],m:'planter_box_01',slot:'herb',p:[-ROOM.x+.24,0,-.15,Math.PI/2,1],herbs:.46},
 {f:'herb',lv:[2,2],m:'planter_box_02',slot:'herb',p:[-ROOM.x+.25,0,1.0,Math.PI/2,1],herbs:.62},
 {f:'chest',lv:[0,2],m:'treasure_chest',slot:'chest',p:[ROOM.x-.5,0,-2.55,-Math.PI/2,.8]},   /* 漁具箱：原本被升級變大的海水缸蓋住，移到右牆邊 */
 {f:'chest',lv:[1,2],m:'wooden_crate_01',slot:'chestCrateA',p:[ROOM.x-.25,0,-1.75,Math.PI/2,.75]},
 {f:'chest',lv:[2,2],m:'wooden_crate_02',slot:'chestCrateB',p:[ROOM.x-.35,0,-1.15,0,1]},
 {f:'fire',lv:[1,2],m:'pot_enamel_01',p:[ROOM.x-.35,0,FP.z+1.55,0,1.4]},
 {f:'fire',lv:[2,2],m:'brass_pan_01',p:[ROOM.x-.3,0,FP.z-1.05,.8,1.4]}];
// 香草箱裡種真實的蕁麻草模型（Poly Haven nettle_plant），沿著木箱長邊排一排
function plantHerbs(o,half){ const ld=g=>{ const names=['nettle_plant_tall_a_LOD0','nettle_plant_medium_a_LOD0','nettle_plant_tall_b_LOD0','nettle_plant_medium_b_LOD0'];
    const n=Math.round(half*10); for(let i=0;i<n;i++){ const src=g.scene.getObjectByName(names[i%4]); if(!src) continue; const k=new T.Group(), sk=src.clone(true); sk.position.set(0,0,0); k.add(sk);
      k.position.set(-half+.08+(2*half-.16)*i/Math.max(1,n-1),.3,(i%2?.06:-.06)); k.rotation.set(0,i*1.7,0); k.scale.setScalar(1.9+(i%3)*.25); o.add(k); } };
  if(mcache.nettle_plant) ld(mcache.nettle_plant); else GL.load('models/home/nettle_plant.glb',g=>{ mcache.nettle_plant=g; ld(g); }); }
function discardFurniture(o){dropObs(o);scene.remove(o);const materials=new Set();o.traverse(m=>{for(const mt of(m.material?(Array.isArray(m.material)?m.material:[m.material]):[]))materials.add(mt);});for(const m of materials)m.dispose();for(let i=glowM.length-1;i>=0;i--)if(materials.has(glowM[i]))glowM.splice(i,1);}
function syncFurn(){ const H=c.home&&c.home(); if(!H) return;
  for(const it of FITEMS){ const lv=H.furnLv(it.f), want=lv>=it.lv[0]&&lv<=it.lv[1];
    if(want&&!it.obj&&!it.loading){ it.loading=true; const [x,y,z,ry,sc]=it.p;
      put(it.m,x,y,z,ry,sc,o=>{ it.loading=false; o.userData.furn=it.f; if(it.slot){dropObs(o);homeFitFurniture(T,o,{...FSLOT[it.slot],...(it.decor?{y:it.p[1],h:.2,w:.4,d:.4}:{})});addObs(o);} if(it.herbs) plantHerbs(o,it.herbs);
        // 新木色太亮的家具壓暗成老木屋的舊木色
        if(it.tint) o.traverse(m=>{ if(m.isMesh){ for(const mt of(Array.isArray(m.material)?m.material:[m.material]))if(mt.color)mt.color.multiply(new T.Color(it.tint)); } });
        if(!(H.furnLv(it.f)>=it.lv[0]&&H.furnLv(it.f)<=it.lv[1])){ discardFurniture(o); return; } it.obj=o;updFurnTags(); },()=>{it.loading=false;}); }
    else if(!want&&it.obj){ discardFurniture(it.obj);it.obj=null; } } }
let clockObj=null;
put('mantel_clock_01',ROOM.x-.36,1.38,FP.z+.45,-Math.PI/2,1,o=>{ settle(o,ROOM.x-.49,1.38,FP.z+.49,.31);o.userData.furn='clock';clockObj=o; });  // 壁爐架上：時鐘與木燈籠
put('wooden_lantern_01',ROOM.x-.36,1.38,FP.z-.5,0,.8,o=>settle(o,ROOM.x-.47,1.38,FP.z-.53,.31));
// 美人魚的畫像：要真的釣到過美人魚，牆上才會掛出來
const merArt=[], merSeen=()=>!!(c.save&&c.save.mer&&c.save.mer.n>0), merArtSync=()=>merArt.forEach(o=>{ o.visible=merSeen(); });
put('hanging_picture_frame_01',-ROOM.x+.02,1.95,-1.0,Math.PI/2,1,o=>{ merArt.push(o); merArtSync(); });   // 掛畫：左牆、水族箱上方
put('hanging_picture_frame_02',0,2.5,ROOM.zb+.02,0,1,o=>{ merArt.push(o); merArtSync(); });
// 燈光：天花板鐵藝吊燈、水族箱兩側壁燈，夜裡全部點亮
put('lantern_chandelier_01',0,H-.02,-1.6,0,1,o=>{ o.userData.furn='light'; lampObj=o; });
const ceilL=new T.PointLight(0xffd9a8,2.4,14,1.0); ceilL.position.set(0,H-.95,-1.6); scene.add(ceilL);
const wallLs=[];
for(const x of [-2.85,2.85]){ put('industrial_wall_lamp',x,2.05,ROOM.zb+.06,0,1); const wl=new T.PointLight(0xffe2b8,1.3,7,1.2); wl.position.set(x,1.9,ROOM.zb+.4); wl.visible=false; scene.add(wl); wallLs.push(wl); }
const fillL=new T.AmbientLight(0xffe6ce,.19); scene.add(fillL);   // 用一盞不花效能的環境補光，取代兩盞壁燈＋煤油燈＋展示櫃燈的即時光
const lampL=new T.PointLight(0xffd8a0,1.2,5,1.4); lampL.position.set(LV.x+.2,.9,LV.z-.3); lampL.visible=false; scene.add(lampL);   // 煤油燈

// 水族箱：尺寸跟著等級變；淡水缸在後牆中央，有海水缸時放在右側
const TSPEC=aquariumSpecs(), SEA_SPECS=TSPEC;   // 加深加寬的展示缸，保留前景游道與完整轉身空間
// 底砂壓暗成自然溪砂的灰褐色（原本在缸燈下太白、像雪）
const aquariumTextures=new Map();
function aquariumTexture(name,channel,flipY=true){const key=name+channel+flipY;if(aquariumTextures.has(key))return aquariumTextures.get(key);const texture=TL.load('models/aquarium/'+name+'_'+channel+'_2k.jpg',t=>tuneTextureSampling(T,t,R.capabilities.getMaxAnisotropy()));texture.flipY=flipY;if(channel==='Diffuse')texture.encoding=T.sRGBEncoding;texture.anisotropy=R.capabilities.getMaxAnisotropy();aquariumTextures.set(key,texture);return texture;}
function aquariumSand(water,w,d){const name=water==='sea'?'coral_gravel':'clean_pebbles',maps={map:aquariumTexture(name,'Diffuse'),normalMap:aquariumTexture(name,'nor_gl'),roughnessMap:aquariumTexture(name,'Rough')};for(const tex of Object.values(maps)){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(w,d);}return new T.MeshStandardMaterial({...maps,color:water==='sea'?0xe1d5bb:0xd1c6b4,roughness:.86,normalScale:new T.Vector2(.7,.7),envMapIntensity:.45});}
function aquariumRock(root){root.traverse(mesh=>{if(!mesh.isMesh)return;const convert=material=>{const m=material.clone();m.map=aquariumTexture('rock_moss_set_01','Diffuse',false);m.normalMap=aquariumTexture('rock_moss_set_01','nor_gl',false);m.roughnessMap=aquariumTexture('rock_moss_set_01','Rough',false);m.metalness=0;m.metalnessMap=null;m.envMapIntensity=.45;return m;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(convert):convert(mesh.material);mesh.castShadow=mesh.receiveShadow=true;});}

const rockM=new T.MeshStandardMaterial({color:0x6a665e,roughness:.95});
// 霧面背景板。暗部的草影與散射光只烘一次，和水中的活動物件分開。
const bgTex=(sea)=>{ const cv=document.createElement('canvas'); cv.width=512; cv.height=256; const g=cv.getContext('2d'), gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,sea?'#3f9cc8':'#3f8f86'); gr.addColorStop(.45,sea?'#145a8a':'#175650'); gr.addColorStop(1,sea?'#04182c':'#06201c'); g.fillStyle=gr; g.fillRect(0,0,512,256);
  const rg=g.createRadialGradient(256,70,10,256,90,260); rg.addColorStop(0,sea?'rgba(190,235,255,.35)':'rgba(200,250,225,.3)'); rg.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=rg; g.fillRect(0,0,512,256);
  let seed=sea?71:103;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  g.save();
  g.transform(1,0,-.27,1,0,0);
  for(let i=0;i<28;i++){
    const x=random()*585,w=5+random()*34;
    const shaft=g.createLinearGradient(x,0,x+w,0);
    shaft.addColorStop(0,'rgba(160,240,248,0)');
    shaft.addColorStop(.58,'rgba(166,239,251,.065)');
    shaft.addColorStop(1,'rgba(160,240,248,0)');
    g.fillStyle=shaft;g.fillRect(x,0,w,256);
  }
  g.restore();
  const veil=g.createLinearGradient(0,0,0,256);
  veil.addColorStop(0,'rgba(0,25,31,0)');veil.addColorStop(1,'rgba(0,23,29,.82)');
  g.fillStyle=veil;g.fillRect(0,0,512,256);
  for(let i=0;i<180;i++){
    const x=random()*512,edge=Math.abs(x-256)/256,h=(.25+.75*random())*(100+114*edge**2),s=14+random()*18;
    g.fillStyle=sea?'rgba(0,26,53,.18)':'rgba(0,26,22,.2)';
    g.beginPath();g.moveTo(x-5,256);
    g.bezierCurveTo(x-14,256-h*.35,x+s,256-h*.56,x+s,256-h);
    g.bezierCurveTo(x+s*1.24,256-h*.7,x,256-h*.35,x+4,256);g.fill();
  }
  for(let i=0;i<115;i++){
    const r=.35+random()*.65;
    g.fillStyle='rgba(206,249,252,.18)';g.fillRect(random()*512,random()*226,r,r);
  }
  const vg=g.createRadialGradient(256,128,120,256,128,330); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.55)'); g.fillStyle=vg; g.fillRect(0,0,512,256);
  const t=new T.CanvasTexture(cv); t.encoding=T.sRGBEncoding; return t; };
// 圓形柔光氣泡
const bubTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(13,12,1,16,16,15); rg.addColorStop(0,'rgba(255,255,255,.95)'); rg.addColorStop(.45,'rgba(220,245,255,.35)'); rg.addColorStop(.8,'rgba(200,235,255,.5)'); rg.addColorStop(1,'rgba(200,235,255,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
// 沙底的水波光影（焦散）
const causTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=256; const g=cv.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,256,256); g.strokeStyle='rgba(255,255,255,.9)'; g.lineWidth=2.2;
  for(let i=0;i<28;i++){ g.beginPath(); const x0=Math.random()*256, y0=Math.random()*256; g.moveTo(x0,y0); for(let k=0;k<5;k++) g.quadraticCurveTo(Math.random()*256,Math.random()*256,Math.random()*256,Math.random()*256); g.stroke(); }
  const t=new T.CanvasTexture(cv); t.wrapS=t.wrapT=T.RepeatWrapping; return t; })();
// 燈具打下來的柔和光束：上濃下淡、左右邊緣柔化
const shaftTex=(()=>{ const cv=document.createElement('canvas'); cv.width=64; cv.height=256; const g=cv.getContext('2d');
  for(let x=0;x<64;x++){ const e=Math.sin(Math.PI*x/63); const gr=g.createLinearGradient(0,0,0,256); gr.addColorStop(0,`rgba(255,255,255,${.9*e})`); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(x,0,1,256); }
  return new T.CanvasTexture(cv); })();
const BG={fresh:bgTex(false),sea:bgTex(true)};
const metalBlack=new T.MeshStandardMaterial({color:0x111214,roughness:.35,metalness:.6});
const glassEdgeM=new T.MeshStandardMaterial({color:0x7fd0b8,transparent:true,opacity:.5,roughness:.1,metalness:.1,depthWrite:false});
const siliconeM=new T.MeshStandardMaterial({color:0x0c0d0e,roughness:.8,transparent:true,opacity:.85});
const brassM=new T.MeshStandardMaterial({color:0xb08a4a,roughness:.3,metalness:.85});
// tanks 依水質存放每個缸：群組、尺寸、位置、魚、水草、氣泡
const tankLightTime=W.U.uTime;
const tankModels=new Map();
function loadTankModel(file,fn){let item=tankModels.get(file);if(item){if(item.model)homeWork.add(()=>fn(item.model),'tank '+file);else item.wait.push(fn);return;}item={wait:[fn]};tankModels.set(file,item);GL.load(file,model=>{if(W.qualityTextures)W.qualityTextures(model.scene);item.model=model;for(const f of item.wait.splice(0))homeWork.add(()=>f(model),'tank '+file);},undefined,()=>tankModels.delete(file));}
const tanks={}, tv2=new T.Vector3(), tv3=new T.Vector3();
// 造景缸的木製底櫃：檯面板、門框、內嵌門片、黃銅把手、踢腳
function standCabinet(g,W,Hs,D){ const add=(geo,m,px,py,pz)=>{ const o=new T.Mesh(geo,m); o.position.set(px,py,pz); g.add(o); return o; };
  const body=wood(1,1,0,0x4e3322), face=wood(1,1,Math.PI/2,0x5e3e28), top=wood(2,1,0,0x3e2818);
  add(new T.BoxGeometry(W-.04,Hs-.1,D-.04),body,0,(Hs-.1)/2+.06,0);
  add(new T.BoxGeometry(W+.04,.04,D+.04),top,0,Hs-.02,0);
  add(new T.BoxGeometry(W-.09,.06,D-.1),new T.MeshStandardMaterial({color:0x110d09,roughness:1,envMapIntensity:.12}),0,.03,-.01);
  const n=W>2.4?4:W>1.5?3:2, dw=(W-.1)/n, dh=Hs-.22, fz=D/2-.015;
  for(let i=0;i<n;i++){ const cx=-W/2+.05+dw*(i+.5), cy=.1+dh/2+.02;
    add(new T.BoxGeometry(dw-.02,dh,.02),face,cx,cy,fz);
    for(const [w2,h2,ox,oy] of [[dw-.06,.035,0,dh/2-.045],[dw-.06,.035,0,-dh/2+.045],[.035,dh-.06,-(dw-.06)/2+.0175,0],[.035,dh-.06,(dw-.06)/2-.0175,0]]) add(new T.BoxGeometry(w2,h2,.016),body,cx+ox,cy+oy,fz+.017);
    const kb=add(new T.SphereGeometry(.014,12,8),brassM,cx+(i%2?-1:1)*(dw/2-.07),cy+.02,fz+.03); kb.scale.z=.7; }
  batchAquariumTrim(T,g,new Set([body,face,brassM]),mergeMeshesByMaterial);
}
function destroyTank(tk){
  if(!tk||!tk.life.alive)return;
  tk.life.cancel();
  for(const f of tk.fish)disposeAquariumResident(f.o,tk.optics);
  if(tk.optics)for(const mesh of tk.wetBed||[])tk.optics.remove(mesh);
  if(tk.beams)tk.beams.dispose();
  if(tk.plantBatch)tk.plantBatch.dispose();
  if(tk.foliage)for(const material of tk.foliage.values())material.dispose();
  releaseSceneGPU(tk.g,{disposeMaterials:true});dropObs(tk.g);scene.remove(tk.g);
}
function buildTank(water,spec,x){
  destroyTank(tanks[water]);
  const life=createSceneLifetime(),load=(file,fn)=>loadTankModel(file,life.wrap(fn));
  const g=new T.Group(), z=ROOM.zb+spec.d/2+.08, y=spec.st||.85, W=spec.w, D=spec.d, Hh=spec.h; g.position.set(x,0,z);tanks[water]={life,g,fish:[]};try{scene.add(g);
  const motion=createAquariumMotion(T,{min:new T.Vector3(-W/2+.035,y+.025,-D/2+.035),max:new T.Vector3(W/2-.035,y+Hh-.1,D/2-.035),floor:(px,pz)=>y+hAt(px,pz)+.009});
  const add=(geo,m,px,py,pz)=>{ const o=new T.Mesh(geo,m); o.position.set(px,py,pz); g.add(o); return o; };
  standCabinet(g,W+.06,y,D+.06);const sand=aquariumSand(water,W,D);
  // 背景板
  add(new T.PlaneGeometry(W-.02,Hh-.02),new T.MeshBasicMaterial({map:BG[water]}),0,y+Hh/2,-D/2+.012);
  // 底砂：前低後高的斜坡（真正造景的作法），表面有細微起伏；正面看得到底砂的斷面
  const sg=new T.PlaneGeometry(W-.03,D-.03,Math.round(W*14),8).rotateX(-Math.PI/2), sp=sg.attributes.position, hAt=(px,pz)=>{ const back=(D/2-.015-pz)/(D-.03); return .05+back*Math.min(.13,Hh*.14)+Math.sin(px*7.3+pz*5)*.006+Math.sin(px*15)*.003; };
  for(let i=0;i<sp.count;i++) sp.setY(i,hAt(sp.getX(i),sp.getZ(i))); sg.computeVertexNormals();
  const sandTop=add(sg,sand,0,y,0);
  const sf=new T.PlaneGeometry(W-.03,.05,Math.round(W*14),1), sfp=sf.attributes.position; for(let i=0;i<sfp.count;i++){ if(sfp.getY(i)>0) sfp.setY(i,hAt(sfp.getX(i),D/2-.016)-.025); }
  const sfm=sand.clone(); sfm.color=new T.Color(0x786b57); const sandFront=add(sf,sfm,0,y+.025,D/2-.016);
  // 石組：一大兩小呈三角構圖（岩組造景），放在黃金分割的位置
  // 每顆石頭取石組模型裡的單一顆（真實掃描岩石），依缸高決定大小，下半部埋進砂裡
  const rocks=[['rock04',-.19,-.14,.5,0],['rock02',.13,-.18,.3,1.3],['rock05',-.02,.02,.2,2.4],['rock06',.34,-.06,.22,4.1],['rock03',-.38,.06,.18,.7]].slice(0,W>2.5?5:W>1.5?4:3);
  // Bake contact darkening into the existing substrate vertices. The rear
  // planting bed gets less light, while the open swimming lane stays clear.
  const sediment=new Float32Array(sp.count*3);
  for(let i=0;i<sp.count;i++){
    const px=sp.getX(i),pz=sp.getZ(i);
    let shade=.88-.46*Math.pow(.5-pz/D,2)-.17*Math.pow(2*px/W,8);
    for(const [,fx,,hk] of rocks){
      const r=Math.min(hk*W*.43,D*.24);
      shade*=1-.7*Math.exp(-((px-fx*W)**2+(pz+.22*D)**2)/(r*r));
    }
    sediment.set([shade*.89,shade,shade*.96],i*3);
  }
  sg.setAttribute('color',new T.BufferAttribute(sediment,3));sand.vertexColors=true;
  rocks.forEach(([nm,fx,fz,hk,ry])=>load('rock_moss_set_01.glb',gg=>{ const src=gg.scene.getObjectByName('rock_moss_set_01_'+nm); if(!src) return; const k=src.clone(true); k.position.set(0,0,0);aquariumRock(k);
    const b=new T.Box3().setFromObject(k), ctr=b.getCenter(new T.Vector3()); k.position.set(-ctr.x,0,-ctr.z); const o=new T.Group(); o.add(k);
    const px=W*fx, pz=D*Math.min(fz,-.22), sz=b.getSize(new T.Vector3()), sc=Math.min(Hh*hk*.72/Math.max(.2,b.max.y),W*hk*.55/Math.max(sz.x,sz.z),D*.36/Math.max(sz.x,sz.z)); o.position.set(px,y+hAt(px,pz)-.01,pz); o.rotation.y=ry; o.scale.setScalar(sc); o.traverse(m=>{ m.frustumCulled=false; }); g.add(o); motion.addObstacle(o,g); }));
  const woods=W>2.5?[[-.3,-.1,.6,.3],[.28,.05,2.6,.26]]:W>1.1?[[-.22,-.1,.6,.28]]:[];
  woods.forEach(([fx,fz,ry,sc])=>load('dry_branches_medium_01.glb',gg=>{ const o=gg.scene.clone(true),px=W*fx,pz=-D*.28;o.rotation.set(0,ry,0);o.scale.setScalar(sc);o.updateMatrixWorld(true);const size=homeVisibleBounds(T,o).getSize(new T.Vector3());o.scale.multiplyScalar(Math.min(1,W*.4/Math.max(.001,size.x),Hh*.48/Math.max(.001,size.y),D*.36/Math.max(.001,size.z)));o.position.set(px,y+hAt(px,pz),pz);o.traverse(m=>{m.frustumCulled=false;});g.add(o);motion.addObstacle(o,g); }));
  const plants=[],beds=new Map(),foliage=new Map(),plantBatch=createAquariumPlantBatch(T,g,plants);
  tanks[water].plantBatch=plantBatch;tanks[water].foliage=foliage;
  // 水中葉片的暗面仍會透出散射光。保留原始葉脈與法線，避免把室內香草箱共用的材質一起染色。
  const underLight=source=>{
    if(foliage.has(source))return foliage.get(source);
    const m=source.clone();
    if(m.emissive)m.emissive.setRGB(.007,.018,.009);
    if(m.map&&m.transparent)m.alphaTest=Math.max(m.alphaTest,.12);
    foliage.set(source,m);return m;
  };
  // 水草分三層：後景高的有莖草（真實蕁麻草模型）、中景蕨類、前景低矮的草皮
  const putP=(file,pick,px,pz,sc,ry)=>{
    if(!beds.has(file))beds.set(file,[]);
    beds.get(file).push({pick,px,pz,sc,ry});
  };
  // 後景有莖草一叢一叢種：每叢 4～7 株擠在一起、高矮不齊，兩側最高、往中間漸低（造景常用的凹形構圖）
  const stems=['nettle_plant_tall_a_LOD0','nettle_plant_tall_b_LOD0','nettle_plant_medium_a_LOD0','nettle_plant_medium_b_LOD0'], NC=Math.max(3,Math.round(W*2.6));
  for(let c2=0;c2<NC;c2++){ const cx=-W/2+.1+(W-.2)*(c2+.5)/NC+(Math.random()-.5)*.08, edge=Math.abs(cx)/(W/2), hk=.42+.38*edge*edge, n=4+Math.floor(Math.random()*4);
    for(let k=0;k<n;k++){ const px=cx+(Math.random()-.5)*.13, pz=-D/2+.045+Math.random()*D*.2;
      putP('models/home/nettle_plant.glb',stems[(c2+k)%4],px,pz,(Hh*hk/.21)*(.65+Math.random()*.5),Math.random()*6); } }
  for(let i=0;i<Math.round(W*3.2);i++){ const side=i%3===0, px=side?(Math.random()<.5?-1:1)*(W/2-.12-Math.random()*.15):(Math.random()-.5)*(W-.3), pz=-D/2+.08+Math.random()*D*(side?.6:.35);
    putP('fern_02.glb',null,px,pz,(side?.2:.13)+Math.random()*.12,Math.random()*6); }
  for(let i=0;i<Math.round(W*6);i++){ const px=(Math.random()-.5)*(W-.12), pz=D*(.05+Math.random()*.3); putP('grass_medium_01.glb',['grass_medium_01_small_a_LOD0','grass_medium_01_small_b_LOD0','grass_medium_01_mid_c_LOD0'][i%3],px,pz,.5+Math.random()*.3,Math.random()*6); }
  // 每種來源只解析、置中一次。植株只保留擺動變換，避免一株一幀重建整缸的 GPU 緩衝。
  for(const [file,bed] of beds)load(file,gg=>{
    const variants=new Map(),cohort=[];
    for(const {pick,px,pz,sc,ry} of bed){
      if(!variants.has(pick)){
        const src=pick?gg.scene.getObjectByName(pick):gg.scene;
        if(!src)continue;
        const template=src.clone(true);
        template.traverse(m=>{if(m.isMesh)m.material=Array.isArray(m.material)?m.material.map(underLight):underLight(m.material);});
        if(pick){
          template.position.set(0,0,0);template.updateMatrixWorld(true);
          const center=new T.Box3().setFromObject(template).getCenter(new T.Vector3());
          template.position.set(-center.x,0,-center.z);
        }
        variants.set(pick,new T.Group().add(template));
      }
      const o=new T.Object3D();
      o.position.set(px,y+hAt(px,pz)-.005,pz);o.rotation.y=ry;o.scale.setScalar(sc);
      cohort.push({o,template:variants.get(pick),ph:Math.random()*6});
    }
    plants.push(...cohort);plantBatch.append(cohort);
  });
  // 氣泡：一半從後角的氣石往上冒成一串，一半零星散在水裡
  const NB=34, bp=new Float32Array(NB*3); for(let i=0;i<NB;i++){ const col=i<18; bp[i*3]=col?W*.42+(Math.random()-.5)*.03:(Math.random()-.5)*W*.8; bp[i*3+1]=y+Math.random()*Hh; bp[i*3+2]=col?-D*.32+(Math.random()-.5)*.03:(Math.random()-.5)*D*.6; }
  const bg=new T.BufferGeometry(); bg.setAttribute('position',new T.BufferAttribute(bp,3));
  const bub=new T.Points(bg,new T.PointsMaterial({map:bubTex,color:0xeaf8ff,size:.024,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending})); g.add(bub);
  add(new T.CylinderGeometry(.018,.022,.02,12),new T.MeshStandardMaterial({color:0x8a8f94,roughness:.9}),W*.42,y+hAt(W*.42,-D*.32)+.005,-D*.32);
  // 沙底焦散：兩層慢慢漂移的水波光影
  const cm=new T.MeshBasicMaterial({map:causTex,transparent:true,opacity:.08,blending:T.AdditiveBlending,depthWrite:false,color:water==='sea'?0x9fdcff:0xbfeedd});
  const cg=sg.clone(); cg.translate(0,.004,0); const ca=new T.Mesh(cg,cm); ca.position.y=y; g.add(ca); ca.renderOrder=2;
  // The two tanks may be different widths. Tile in local UVs so the shared
  // moving texture cannot override the other tank's physical scale.
  const uv=cg.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W*1.6,uv.getY(i)*1.2);
  ca.onBeforeRender=()=>{causTex.offset.set(t*.012,t*.009);};
  // 燈具打下來的光束
  const clock={value:t},beams=aquariumBeams(T,spec,shaftTex,water==='sea',clock);
  beams.position.y=y;beams.onBeforeRender=()=>{clock.value=t;};g.add(beams);tanks[water].beams=beams;
  // 水面：細微反光；正面水線有一條亮亮的彎月面
  const surface=aquariumSurface(T,spec,BG[water],sand.map);
  surface.position.y=y+(Hh-.07)*.5;
  surface.onBeforeRender=()=>{surface.material.uniforms.seconds.value=t;};g.add(surface);
  // 無框超白玻璃：幾乎透明，只有轉角的玻璃厚度透出淡綠色，接縫是黑色矽利康
  const gl=add(new T.BoxGeometry(W,Hh,D),aquariumGlass(T,spec,water==='sea',winPt,WIN),0,y+Hh/2,0);gl.renderOrder=4;gl.userData.tank=water;
  gl.onBeforeRender=()=>{gl.material.uniforms.daylight.value=daylight();};
  for(const sx of [-1,1]) for(const sz of [-1,1]){ add(new T.BoxGeometry(.012,Hh,.012),glassEdgeM,sx*(W/2-.006),y+Hh/2,sz*(D/2-.006)).renderOrder=5; add(new T.BoxGeometry(.006,Hh-.01,.006),siliconeM,sx*(W/2-.014),y+Hh/2,sz*(D/2-.014)); }
  for(const sz of [-1,1]) add(new T.BoxGeometry(W,.012,.012),glassEdgeM,0,y+Hh-.006,sz*(D/2-.006)).renderOrder=5;
  for(const sx of [-1,1]) add(new T.BoxGeometry(.012,.012,D),glassEdgeM,sx*(W/2-.006),y+Hh-.006,0).renderOrder=5;
  add(new T.BoxGeometry(W+.004,.012,D+.004),siliconeM,0,y+.006,0);
  // 吊燈式水族燈：黑色鋁燈架跨在缸上，底面發光
  const ly=y+Hh+.16; add(new T.BoxGeometry(W*.9,.022,Math.min(.16,D*.4)),metalBlack,0,ly,0);
  add(new T.PlaneGeometry(W*.88,Math.min(.14,D*.36)).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:water==='sea'?0xd6eeff:0xfff6e6}),0,ly-.012,0);
  for(const sx of [-1,1]){ add(new T.BoxGeometry(.012,.17,.012),metalBlack,sx*(W*.45-.01),ly-.08,D*.12); add(new T.BoxGeometry(.012,.17,.012),metalBlack,sx*(W*.45-.01),ly-.08,-D*.12); }
  if(!tags.some(q=>q.k==='tank_'+water)){ const tg=makeTag(water==='sea'?'👆 點海水缸觀賞':'👆 點水族箱觀賞'); tg.position.set(x,ly+.2,z); scene.add(tg); tags.push({s:tg,y:ly+.2,k:'tank_'+water}); } else { const tg=tags.find(q=>q.k==='tank_'+water); tg.s.position.set(x,ly+.2,z); tg.y=ly+.2; }
  if(false&&W>2.5){ const L2=new T.PointLight(0x9ad8ff,.6,3,1.4); L2.position.set(-W*.3,y+Hh-.05,0); g.add(L2); const L3=L2.clone(); L3.position.x=W*.3; g.add(L3); }
  const L=new T.PointLight(water==='sea'?0x8ad0ff:0x9ad8ff,.75,3,1.4); L.position.set(0,y+Hh-.05,0); g.add(L);
  batchAquariumTrim(T,g,new Set([glassEdgeM,siliconeM,metalBlack]),mergeMeshesByMaterial);
  // Keep glass and light shafts out of the opaque shadow map. Cabinet,
  // braces and handles still receive and cast shadows. Water lighting
  // applies to objects in the water, not to the dry wooden doors.
  for(const m of g.children)if(m.isMesh&&!m.material.transparent)m.castShadow=m.receiveShadow=true;
  const tankOptics=createWaterOptics({uTime:tankLightTime,uWind:{value:new T.Vector3(1,0,0)},uSea:{value:water==='sea'?1:0},uLightCol:{value:new T.Vector3(.5,.72,.85)},uSunDir:{value:new T.Vector3(.1,1,.1)},uDay:{value:1}},{surface:y+Hh-.07,flat:true,bounds:{min:new T.Vector3(x-W/2,y,z-D/2),max:new T.Vector3(x+W/2,y+Hh,z+D/2)}});tanks[water].optics=tankOptics;
  const wetBed=[sandTop,sandFront];tanks[water].wetBed=wetBed;wetBed.forEach(tankOptics.add);
  tanks[water]={life,g,spec,x,y,z,fish:[],plants,bub,beams,glass:gl,sig:'',hAt,optics:tankOptics,wetBed,motion,plantBatch,foliage,flushPlants:plantBatch.update}; addObs(g);
  }catch(error){destroyTank(tanks[water]);delete tanks[water];throw error;}
}

// 把水族箱裡記錄的魚做成會游的模型（用遊戲同一個魚模型，按實際體長縮放）
function fishObj(rec){ const sp=c.species(rec.id); if(!sp) return null;
  // 龍蝦、泰國蝦：每隻用自己的骨架（腳、螯、觸角各有關節），不能用複製的靜態模型，否則腳不會動
  if(sp.crust&&window.__MDL&&window.__MDL.fish){ const f=window.__MDL.fish(sp); if(f){ f.group.userData.uni=f.uni; f.group.userData.aquariumProcedural=true; f.group.userData.crustModel=true; return f.group; } }
  if(BENTHIC[rec.id]){if(!window.__TIDE||!window.__TIDE.makeModel)return null;const m=window.__TIDE.makeModel(rec.id);if(!m)return null;m.group.userData.uni=m.uni;m.group.userData.aquariumProcedural=true;return m.group;}
  const source=c.getFish(sp).group, swimmer=window.__MDL?.swimmer?.(source);
  if(swimmer){
    const root=swimmer.group;
    root.traverse(o=>{
      if(!o.isMesh)return;o.renderOrder=1;
      for(const m of (Array.isArray(o.material)?o.material:[o.material])){
        m.userData.aquariumOwned=true;
        if(m.opacity>=.95){m.transparent=false;m.opacity=1;m.depthWrite=true;}
      }
    });
    root.userData.poseResident=swimmer.pose;root.userData.flatSwimmer=swimmer.flat;root.userData.rec=rec;root.userData.real=true;
    return root;
  }
  const src=source.clone(true); src.position.set(0,0,0); src.rotation.set(0,0,0); src.scale.setScalar(1); src.visible=true;
  src.traverse(o=>{ o.frustumCulled=false; if(o.isMesh&&o.material){ const mats=Array.isArray(o.material)?o.material:[o.material];
      const nm=mats.map(m=>{ const k=m.clone(); k.onBeforeCompile=()=>{}; k.customProgramCacheKey=()=>'tank';k.userData.aquariumOwned=true; const see=m.transparent&&m.opacity<.95; k.transparent=see; k.opacity=see?m.opacity:1; k.depthWrite=!see; k.needsUpdate=true; return k; });   // 半透明的幽靈魚保持半透明
      o.material=Array.isArray(o.material)?nm:nm[0]; o.renderOrder=1; } });
  const w=new T.Group(); w.add(src); const bones=rigFish(src); w.scale.setScalar(rec.L); w.userData.rec=rec; w.userData.real=c.isReal(rec.id); w.userData.bones=bones; return w; }
// 執行時綁骨：魚頭朝群組的 +x；在每個網格的本地座標裡找出「往前」與「往上」的方向，沿長軸放 7 節骨頭，依前後位置線性分配權重
const NB_=7;
function rigFish(root){ root.updateMatrixWorld(true); const inv=new T.Matrix4(), all=[]; const meshes=[]; root.traverse(o=>{ if(o.isMesh&&o.geometry&&o.geometry.attributes.position) meshes.push(o); });
  meshes.forEach(o=>{ const g=o.geometry.clone();g.userData={...g.userData,aquariumOwned:true}; const pos=g.attributes.position;
    inv.copy(o.matrixWorld).invert(); const fw=new T.Vector3(1,0,0).transformDirection(inv).normalize(), up=new T.Vector3(0,1,0).transformDirection(inv).normalize();
    let lo=Infinity, hi=-Infinity; for(let i=0;i<pos.count;i++){ const s=pos.getX(i)*fw.x+pos.getY(i)*fw.y+pos.getZ(i)*fw.z; if(s<lo) lo=s; if(s>hi) hi=s; } const len=Math.max(1e-6,hi-lo);
    const si=new Uint16Array(pos.count*4), sw=new Float32Array(pos.count*4);
    for(let i=0;i<pos.count;i++){ const s=pos.getX(i)*fw.x+pos.getY(i)*fw.y+pos.getZ(i)*fw.z, u=(hi-s)/len*(NB_-1), a=Math.min(NB_-2,Math.max(0,Math.floor(u))), f=Math.min(1,Math.max(0,u-a)); si[i*4]=a; si[i*4+1]=a+1; sw[i*4]=1-f; sw[i*4+1]=f; }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const bones=[]; const c0=new T.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c0); const off=c0.clone().sub(fw.clone().multiplyScalar(c0.dot(fw))); 
    for(let k=0;k<NB_;k++){ const b=new T.Bone(); if(k===0) b.position.copy(off).addScaledVector(fw,hi); else b.position.copy(fw).multiplyScalar(-len/(NB_-1)); if(k>0) bones[k-1].add(b); bones.push(b); }
    const sm=new T.SkinnedMesh(g,o.material); sm.position.copy(o.position); sm.quaternion.copy(o.quaternion); sm.scale.copy(o.scale); sm.add(bones[0]); sm.frustumCulled=false; sm.renderOrder=1;
    const mats=Array.isArray(sm.material)?sm.material:[sm.material]; mats.forEach(m=>{ m.skinning=true; m.needsUpdate=true; });
    o.parent.add(sm); o.parent.remove(o); root.updateMatrixWorld(true); sm.bind(new T.Skeleton(bones)); all.push({bones,up}); });
  return all; }
const qb_=new T.Quaternion();
// 骨架游泳：擺動波從頭傳到尾，頭幾乎不動、尾巴擺最大；速度越快擺越快越大；轉彎時身體彎成 C 形
function swimBones(f,dt){
  const pose=f.o.userData.poseResident;
  if(pose){
    // Use actual travel after collision resolution. Smaller fish beat faster at the same speed.
    const effort=Math.min(1,(f.actualSpeed??f.v)/Math.max(.07,f.o.scale.x*.65));
    const turn=Math.max(-1,Math.min(1,f.turnRate||0));
    f.stroke=(f.stroke??0)+(effort-(f.stroke??0))*(1-Math.exp(-dt*5));
    f.sw=(f.sw??f.ph)+dt*(2.3+8*f.stroke+1.2*Math.abs(turn));
    pose(dt,f.sw,.017+.067*f.stroke+.013*Math.abs(turn),-turn);
    return;
  }
  const rig=f.o.userData.bones; if(!rig||!rig.length) return; const spd=Math.min(1,f.v*10);
  f.sw=(f.sw||0)+dt*(2.2+spd*7.5); const A=.05+.13*spd, bend=Math.max(-.5,Math.min(.5,f.turnRate||0))*.22;
  rig.forEach(r=>{ r.bones.forEach((b,k)=>{ const u=k/(NB_-1); const amp=k===0?A*.12:A*(.25+.95*u*u); const ang=amp*Math.sin(f.sw-k*.9)+(k>0?bend*u:0); qb_.setFromAxisAngle(r.up,ang); b.quaternion.copy(qb_); }); }); }
// 依缸深、缸高與數量限制展示尺寸，讓完整魚身能轉彎，保留模型比例與原始紀錄。
function dispL(tk,L){ return Math.max(.018,L*(tk.fitScale||1)); }
function bounds(tk,L){ L=dispL(tk,L); const s=tk.spec, m=L*.6+.035; return {x0:-s.w/2+m,x1:s.w/2-m,y0:tk.y+.24+L*.3,y1:tk.y+s.h-.14-L*.3,z0:-s.d/2+m,z1:s.d/2-m}; }
function pickTarget(f,tk){ const b=bounds(tk,f.rec.L), r=(a,b)=>a+Math.random()*Math.max(0,b-a); const cy=f.o?f.o.position.y:(b.y0+b.y1)/2, dyMax=(b.y1-b.y0)*.3; f.tgt.set(r(b.x0,b.x1),Math.max(b.y0,Math.min(b.y1,cy+(Math.random()-.5)*2*dyMax)),r(Math.min(b.z0,b.z1),Math.max(b.z0,b.z1))); }
function syncFish(){ const hd=c.data(), want={fresh:hd.fresh,sea:hd.seaTank?hd.sea:[]};
  const tierSig='t'+hd.tier+(hd.seaTank?'s'+(hd.seaTier||0):'');
  if(tanks._tier!==tierSig){ buildTank('fresh',TSPEC[hd.tier]||TSPEC[0],hd.seaTank?-ROOM.x*.48:0);   /* 有海水缸時兩缸左右對稱並排 */ if(hd.seaTank){ const ss=SEA_SPECS[Math.min(3,hd.seaTier||0)]; buildTank('sea',ss,ROOM.x*.48); } else if(tanks.sea){destroyTank(tanks.sea);delete tanks.sea;}tanks._tier=tierSig;}
  for(const w of ['fresh','sea']){ const tk=tanks[w]; if(!tk) continue; const list=(Array.isArray(want[w])?want[w]:[]).filter(r=>r&&typeof r.id==='string'&&Number.isFinite(r.L)&&r.L>0), sig=list.map(r=>r.id+r.d+':'+r.L+(c.isReal(r.id)?'r':'')).join('|')+':'+!!(window.__TIDE&&window.__TIDE.makeModel);
    const rebuild=sig!==tk.sig;if(!rebuild&&!(tk.pending&&tk.pending.length))continue;tk.sig=sig;
    const layout=list.map(r=>r.id+r.d+':'+r.L).join('|'),layoutChanged=tk.layoutSig!==layout;tk.layoutSig=layout;
    const sourceSig=rec=>(c.isReal(rec.id)?'real':'fallback')+(BENTHIC[rec.id]?':'+!!(window.__TIDE&&window.__TIDE.makeModel):'');
    if(layoutChanged){tk.residentEpoch={};tk.loading=new Set();tk.fish.forEach(f=>disposeAquariumResident(f.o,tk.optics));tk.fish=[];tk.motion.bodies.length=0;tk.fitScale=aquariumFitScale(tk.spec,list);}
    else if(rebuild){tk.fish=tk.fish.filter(f=>{if(f.sourceSig===sourceSig(f.rec))return true;disposeAquariumResident(f.o,tk.optics);const i=tk.motion.bodies.indexOf(f);if(i>=0)tk.motion.bodies.splice(i,1);return false;});}
    const retry=rebuild?list.filter(rec=>!tk.fish.some(f=>f.rec===rec||f.rec.id===rec.id&&f.rec.d===rec.d&&f.rec.L===rec.L)):tk.pending;tk.pending=[];tk.loading=tk.loading||new Set();const epoch=tk.residentEpoch,loading=tk.loading;
    retry.forEach(rec=>{const source=sourceSig(rec),key=rec.id+':'+rec.d+':'+rec.L+':'+source;if(loading.has(key))return;loading.add(key);homeWork.add(()=>{loading.delete(key);if(tanks[w]!==tk||tk.residentEpoch!==epoch)return;if(sourceSig(rec)!==source){tk.pending.push(rec);return;}let created=null;try{ c.want(rec.id);const model=fishObj(rec);if(!model){tk.pending.push(rec);return;}
      model.scale.setScalar(1);const bottom=!!BENTHIC[rec.id],procedural=!!model.userData.aquariumProcedural;
      const o=aquariumCenterModel(T,model,procedural);created=o;if(!o){tk.pending.push(rec);return;}
      const modelBox=aquariumModelBounds(T,o,procedural),modelSize=modelBox.getSize(new T.Vector3());
      const length=aquariumResidentLength(tk.spec,rec,tk.fitScale,bottom,list.length);
      o.scale.setScalar(length/Math.max(modelSize.x,modelSize.y,modelSize.z,.001));o.userData.rec=rec;
      const body=aquariumBodyBounds(aquariumModelBounds(T,o,procedural),length,bottom);
      if(o.userData.flatSwimmer){body.min.y-=length*.115;body.max.y+=length*.115;}
      const f={o,rec,body,bottom,sourceSig:sourceSig(rec),yaw:Math.random()<.5?0:Math.PI,tgt:new T.Vector3(),sp:.09+Math.random()*.08,ph:Math.random()*6,uni:o.userData.uni};
      if(model.userData.crustModel)f.crustRig=model;
      o.rotation.y=f.yaw; const b=bounds(tk,rec.L);o.position.set(0,(b.y0+b.y1)/2,tk.spec.d*.2);
      if(W.qualityTextures)W.qualityTextures(o);tk.g.add(o);if(tk.optics)tk.optics.add(o);tk.motion.add(f);pickTarget(f,tk);tk.fish.push(f);tk.motion.pack();
      }catch(err){if(created){for(let i=tk.motion.bodies.length-1;i>=0;i--)if(tk.motion.bodies[i].o===created)tk.motion.bodies.splice(i,1);disposeAquariumResident(created,tk.optics);}tk.pending.push(rec);if(tk.lastError!==String(err)){tk.lastError=String(err);console.error('tank fish',rec&&rec.id,err);}}},'aquarium resident '+rec.id);}); } }
// 標本牆：依真實長度展示（做標本就是要看牠真正有多大）
// · 1 公尺以下：掛在前牆右半邊的木板上，木板依魚長裁切，兩排依長度由大到小排
// · 超過 1 公尺：像真正的釣魚小屋一樣，用細繩從天花板吊起來，沿著房間寬度（8.8 公尺）的五條吊掛線排
const MW={z0:-4.25,z1:-.5,rows:[2.42,1.72]}, CEIL_Z=[-3.35,-2.45,-.7,.3,1.3], CEIL_X=[-4.05,4.05], WALL_MAX_L=1.0;
const mountG=new T.Group(); mountG.rotation.y=-Math.PI/2;mountG.position.z=ROOM.zf-ROOM.x;scene.add(mountG); let mountSig='';
const plaqueM=new T.MeshStandardMaterial({color:0x3a2416,roughness:.6}), plaqueEdge=new T.MeshStandardMaterial({color:0x8a6a3a,roughness:.4,metalness:.3});
function nameTex(t1,t2){ const cv=document.createElement('canvas'); cv.width=256; cv.height=64; const g=cv.getContext('2d');
  g.fillStyle='#c8a050'; g.fillRect(0,0,256,64); g.fillStyle='#3a2410'; g.font='bold 24px sans-serif'; g.textAlign='center'; g.fillText(t1,128,28); g.font='18px sans-serif'; g.fillText(t2,128,54);
  const tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding; return tx; }
function syncMounts(){ const list=c.data().mounts, sig=list.map(r=>r.id+r.d+(c.isReal(r.id)?'r':'')).join('|'); if(sig===mountSig) return; mountSig=sig;
  while(mountG.children.length) mountG.remove(mountG.children[0]);
  const label=(rec,sp)=>new T.MeshBasicMaterial({map:nameTex(sp.name,CatchRecords.weight(rec.w,1)+'・'+CatchRecords.length(rec.L))});
  const recs=list.map(rec=>({rec,sp:c.species(rec.id)})).filter(o=>o.sp).sort((a,b)=>b.rec.L-a.rec.L);
  const small=recs.filter(o=>o.rec.L<=WALL_MAX_L), big=recs.filter(o=>o.rec.L>WALL_MAX_L);
  // 前牆木板：依長度排進兩排
  const cur=MW.rows.map(()=>MW.z1); let overflow=0;
  small.forEach(({rec,sp})=>{ try{ const L=rec.L, bw=Math.max(.42,L+.16), bh=Math.max(.36,Math.min(.62,L*.42+.2)); let r=cur.findIndex(z=>z-bw>=MW.z0); if(r<0){ overflow++; return; } const zc=cur[r]-bw/2; cur[r]-=bw+.06; const y=MW.rows[r]; c.want(rec.id);
    const b=new T.Mesh(new T.BoxGeometry(.04,bh,bw),plaqueM); b.position.set(ROOM.x-.03,y,zc); mountG.add(b);
    const e=new T.Mesh(new T.BoxGeometry(.02,bh+.04,bw+.04),plaqueEdge); e.position.set(ROOM.x-.015,y,zc); mountG.add(e);
    const f=fishObj(rec); if(f){ f.scale.setScalar(L); f.rotation.set(0,-Math.PI/2,0); f.position.set(ROOM.x-.06-Math.min(.12,L*.12),y+.03,zc); f.userData.rec=rec; mountG.add(f); }
    const np=new T.Mesh(new T.PlaneGeometry(.34,.085),label(rec,sp)); np.position.set(ROOM.x-.055,y-bh/2+.06,zc); np.rotation.y=-Math.PI/2; mountG.add(np);
    }catch(err){ console.error('mount',rec&&rec.id,err); } });
  // 天花板吊掛：真實長度，沿房間寬度排；吊繩接到天花板。座標換到標本群組（它轉了 −90°、往前移）的本地座標
  const pz=mountG.position.z, toLocal=(x,y,z)=>new T.Vector3(z-pz,y,-x), lanes=CEIL_Z.map(()=>CEIL_X[0]), ropeM=new T.MeshStandardMaterial({color:0x8a7a5a,roughness:.9});
  const tooBig=big.map(o=>o.rec); big.length=0;   /* 一公尺以上的標本都在標本館照真實大小展示，小屋天花板不再吊掛（會擋住水族箱與視線） */
  big.forEach(({rec,sp})=>{ try{ const L=rec.L; let li=lanes.findIndex(x=>x+L<=CEIL_X[1]); if(li<0){ overflow++; return; } const xc=lanes[li]+L/2; lanes[li]+=L+.35; c.want(rec.id);
    const f=fishObj(rec); if(!f) return; f.scale.setScalar(L); f.rotation.set(0,0,0); f.updateMatrixWorld(true);   /* 先用最後在房間裡的朝向（頭朝 +x）量高度與鰭展，再轉成群組的本地朝向 */
    const bb=new T.Box3().setFromObject(f); f.rotation.set(0,Math.PI/2,0); const hh=Math.max(.08,(bb.max.y-bb.min.y)/2||L*.12), hd=Math.max(.05,(bb.max.z-bb.min.z)/2), y=ROOM.h-.2-hh;
    // 吊起來以後最低點要高過視線（1.65 公尺以上），鰭展也不能穿牆；做不到的巨物（大白鯊、旗魚這類）小屋放不下
    if(y-hh<1.65||CEIL_Z[li]-hd<ROOM.zb+.05||CEIL_Z[li]+hd>ROOM.zf-.05){ lanes[li]-=L+.35; tooBig.push(rec); return; }
    f.position.copy(toLocal(xc,y,CEIL_Z[li])); f.userData.rec=rec; mountG.add(f);
    for(const s2 of [-.3,.3]){ const top=ROOM.h-.02, bot=y+hh*.7, rope=new T.Mesh(new T.CylinderGeometry(.006,.006,Math.max(.05,top-bot),5),ropeM); rope.position.copy(toLocal(xc+s2*L,(top+bot)/2,CEIL_Z[li])); mountG.add(rope); }
    const np=new T.Mesh(new T.PlaneGeometry(.34,.085),label(rec,sp)); np.material.side=T.DoubleSide; np.position.copy(toLocal(xc,y-hh-.1,CEIL_Z[li])); np.rotation.y=Math.PI/2; mountG.add(np);
    }catch(err){ console.error('mount',rec&&rec.id,err); } });
  // 放不下的巨物：前牆上釘一張手寫紙條記下來（不讓玩家以為標本不見了）
  if(tooBig.length){ const cv=document.createElement('canvas'); cv.width=320; cv.height=256; const g=cv.getContext('2d'); g.fillStyle='#e9dcbc'; g.fillRect(0,0,320,256); g.fillStyle='#3a2410'; g.font='bold 26px serif'; g.fillText('大型標本在標本館',20,40); g.font='22px serif';
    tooBig.slice(0,6).forEach((r,k)=>{ const sp=c.species(r.id); g.fillText('・'+(sp?sp.name:r.id)+'　'+Math.round(r.L*100)+' cm',20,84+k*30); }); g.font='18px serif'; g.fillStyle='#6b5030'; g.fillText('從小屋下方「🏛 標本館」進去看',20,244);
    const tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding; const note=new T.Mesh(new T.PlaneGeometry(.5,.4),new T.MeshStandardMaterial({map:tx,roughness:.9})); note.position.set(ROOM.x-.02,1.75,-.25); note.rotation.y=-Math.PI/2; mountG.add(note); }
  mountG.userData.overflow=overflow; mountG.userData.tooBig=tooBig.map(r=>r.id); }   // 單一個標本出錯就跳過，不影響其他東西
const tv=new T.Vector3();
// 底棲生物：貝類躺在沙上不動（偶爾微微張殼）、竹蟶半埋直立、螃蟹在缸底橫著走、沙蠶在沙上爬、彈塗魚趴著偶爾一跳——不會像魚一樣在水中游
const BENTHIC={hardclam:'shell',gomphina:'shell',tellin:'shell',razor:'razor',ghostcrab:'crab',fiddler:'crab',hermit:'crab',ragworm:'worm',mudskip:'skip',lobster:'walk',prawn:'walk'};
function benthic(f,tk,dt){ const o=f.o, kind=BENTHIC[f.rec.id], b=bounds(tk,f.rec.L), u=f.uni||{}; f.t=(f.t||0)+dt;
  const floorY=(x,z)=>tk.y+tk.hAt(x,z)-f.body.min.y+.012;
  if(kind==='shell'){ o.position.y=floorY(o.position.x,o.position.z); o.rotation.set(0,f.yaw,0); if(u.uAmp){ u.uAmp.value=Math.max(0,Math.sin(f.t*.25+f.ph))*.12; u.uSwim.value+=dt*.5; } return; }
  if(kind==='razor'){ o.position.y=floorY(o.position.x,o.position.z); o.rotation.set(0,f.yaw,0); return; }
  // 會走動的：在缸底慢慢走向一個點，到了停一下再換點
  f.bt=(f.bt||0)-dt;if(f.bt<=0||!f.path||!f.path.length){tk.motion.plan(f);f.bt=6+Math.random()*6;f.wait=0;}
  const walk=tk.motion.steer(f,tk.motion.direction(f,f.tgt));f.bT=(f.bT||new T.Vector3()).copy(o.position).add(walk);
  if(f.wait>0){ f.wait-=dt; if(u.uAmp) u.uAmp.value=.02; }
  else { const dx=f.bT.x-o.position.x, dz=f.bT.z-o.position.z, dd=Math.hypot(dx,dz); if(dd>.02){ const sp=(kind==='crab'?.05:kind==='worm'?.015:kind==='walk'?.035:.03)*Math.min(1,dd*4);
      const head=Math.atan2(-dz,dx); if(kind==='crab'){ const want=head+Math.PI/2; let dy=want-f.yaw; while(dy>Math.PI) dy-=Math.PI*2; while(dy<-Math.PI) dy+=Math.PI*2; f.yaw+=dy*Math.min(1,dt*1.5); }   // 螃蟹橫著走：身體側面朝前進方向
      else { let dy=head-f.yaw; while(dy>Math.PI) dy-=Math.PI*2; while(dy<-Math.PI) dy+=Math.PI*2; f.yaw+=dy*Math.min(1,dt*2); }
      o.position.x+=dx/dd*sp*dt; o.position.z+=dz/dd*sp*dt; if(u.uAmp){ u.uAmp.value=kind==='crab'?.18:kind==='worm'?.15:kind==='walk'?.13:.06; u.uSwim.value+=dt*(kind==='crab'?10:kind==='walk'?7:6); } } }
  let hop=0; if(kind==='skip'){ f.hp=(f.hp||0)-dt; if(f.hp<=0&&Math.random()<dt*.3){ f.hp=.5; } if(f.hp>0) hop=Math.sin((1-f.hp/.5)*Math.PI)*.04; }
  o.position.y=floorY(o.position.x,o.position.z)+hop; o.rotation.set(0,f.yaw,0); }   /* 貼著缸底，不浮在水中 */
function updTanks(dt){
  for(const w of ['fresh','sea']){ const tk=tanks[w]; if(!tk) continue;
  tk.plants.forEach(p=>{ p.o.rotation.z=Math.sin(t*1.2+p.ph)*.06; p.o.rotation.x=Math.sin(t*.9+p.ph)*.04; });if(tk.flushPlants)tk.flushPlants();
  const bp=tk.bub.geometry.attributes.position; for(let i=0;i<bp.count;i++){ let yy=bp.getY(i)+dt*(.12+(i%5)*.03); if(yy>tk.y+tk.spec.h-.08) yy=tk.y+.1; bp.setY(i,yy); } bp.needsUpdate=true;
  const fs=tk.fish;
  fs.forEach(f=>{
    // Track the live rig itself. Its centering pivot still has a parent even
    // after the resident is removed, so a global set would animate stale rigs.
    if(f.crustRig&&window.__MDL?.poseRig)window.__MDL.poseRig(f.crustRig,dt);
    const o=f.o,from=tv2.copy(o.position),rotation=(f.lastOrientation||(f.lastOrientation=new T.Quaternion())).copy(o.quaternion);
    f.v=f.v||0; f.rest=f.rest||0; if(BENTHIC[f.rec.id]){ benthic(f,tk,dt);tk.motion.ground(f,true);if(!tk.motion.move(f,from,rotation)){tk.motion.recover(f,dt);f.yaw=o.rotation.y;f.blockedTime=(f.blockedTime||0)+dt;if(f.blockedTime>.7){f.bt=0;f.path=[];}} return; }
    // 偶爾停下來懸浮一會兒
    if(f.rest>0){ f.rest-=dt; f.v+=(0.015-f.v)*Math.min(1,dt*2); }
    else if(Math.random()<dt*.06){ f.rest=1.5+Math.random()*3; }
    tk.motion.direction(f,tv);
    // 提前避讓完整魚身、造景及玻璃；最後仍由掃掠碰撞攔住接觸。
    tk.motion.steer(f,tv);
    tv.y*=.6; tv.normalize();
    // 航向與俯仰分開控制：航向平滑轉，俯仰限制在 ±17 度內，不會再垂直朝上
    f.yaw=f.yaw===undefined?o.rotation.y:f.yaw; f.pitch=f.pitch||0;
    const want=Math.atan2(-tv.z,tv.x); let dy=want-f.yaw; while(dy>Math.PI) dy-=Math.PI*2; while(dy<-Math.PI) dy+=Math.PI*2;
    const turn=Math.min(1,dt*(0.9+dispL(tk,f.rec.L)*.5)); const dYaw=dy*turn; f.yaw+=dYaw; f.turnRate=dt>0?dYaw/dt:0;
    const pT=Math.max(-.3,Math.min(.3,Math.atan2(tv.y,Math.hypot(tv.x,tv.z))*.7)); f.pitch+=(pT-f.pitch)*Math.min(1,dt*1.5);
    const vmax=f.sp*Math.min(1,.5+dispL(tk,f.rec.L)*2)*(Math.abs(dy)>1.2?.3:1); if(f.rest<=0) f.v+=(vmax-f.v)*Math.min(1,dt*1.2);
    const roll=Math.max(-.25,Math.min(.25,-(f.turnRate||0)*.12));
    o.rotation.order='YZX'; o.rotation.set(roll,f.yaw,f.pitch);
    const cp=Math.cos(f.pitch); const fwd=tv3.set(Math.cos(f.yaw)*cp,Math.sin(f.pitch),-Math.sin(f.yaw)*cp); o.position.addScaledVector(fwd,f.v*dt);
    if(!tk.motion.move(f,from,rotation)){ tk.motion.recover(f,dt);f.yaw=o.rotation.y;f.pitch=o.rotation.z;f.v=Math.max(.025,f.v*.7);f.blockedTime=(f.blockedTime||0)+dt;if(f.blockedTime>.7){f.path=[];f.rest=0;} }
    f.actualSpeed=dt>0?o.position.distanceTo(from)/dt:0;
    swimBones(f,dt);
  }); } }

// 環境光：白天從窗戶進來的光多、夜裡靠爐火和檯燈
const hemi=new T.HemisphereLight(0xfff0dd,0x3a2a1a,.5); scene.add(hemi);
const sun=new T.DirectionalLight(0xfff4e0,.8); sun.position.set(-4.05,2.2,.5); sun.target.position.set(.8,.25,-1.25);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-6,right:6,top:5,bottom:-5,near:.1,far:18});sun.shadow.bias=-.0003;sun.shadow.normalBias=.025;sun.shadow.radius=3; scene.add(sun,sun.target);
function daylight(){ const h=((c.hour()%24)+24)%24; return Math.max(0,Math.min(1,Math.min(h-5.5,19-h)/2)); }
function syncTime(){ const dl=daylight(), h=((c.hour()%24)+24)%24;
  const map=dl>.6?winTex.day:dl>.05?winTex.dawn:winTex.night;if(viewM.map!==map){viewM.map=map;viewM.needsUpdate=true;} viewM.color.setScalar(.35+.65*dl);
  const lk=lightsOff()?0:1;
  hemi.intensity=(.3+.14*dl)*(lk?1:.45+.55*dl); sun.intensity=.63*dl; ceilL.intensity=(1.8-.7*dl)*lk; wallLs.forEach(w=>w.intensity=(2.6-1.3*dl)*lk); lampL.intensity=(1.6-.8*dl)*lk; glowM.forEach(m=>m.emissiveIntensity=(1.6-1.2*dl)*lk); }
// 吊燈：點它開關燈（關燈時只剩爐火和窗外的光）
function lightsOff(){ const H=c.home&&c.home(); return !!(H&&H.data().lightOff); }
function resize(){ const s=R.getSize(new T.Vector2()), a=s.x/s.y; cam.aspect=a;
  cam.fov=Math.max(62,Math.min(80,2*Math.atan(Math.tan(23*Math.PI/180)/a)*180/Math.PI)); cam.updateProjectionMatrix(); }   // 直式手機水平視野很窄，垂直視角放大一點
const HINT='點水族箱、壁爐、家具就能使用';
// 輸入：拖曳轉頭；輕點水族箱進入觀賞模式；觀賞模式裡點魚看資料
const el=R.domElement, ray=new T.Raycaster(), ndc=new T.Vector2();
let mode='room', viewTank=null, vb=0, pan=0, panT=0, down=null, dYaw=0, dPitch=0, dYawT=0, dPitchT=0;
const ui={view:document.getElementById('homeView'),card:document.getElementById('fishCard'),hint:document.querySelector('#homeUI .hh'),btns:document.querySelector('#homeUI .hb')};
function hit(e){ const r=el.getBoundingClientRect(); ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1); ray.setFromCamera(ndc,cam); }
function furnOf(o){ while(o&&!(o.userData&&o.userData.furn)) o=o.parent; return o?o.userData.furn:null; }
function furnRoot(object){while(object&&!(object.userData&&object.userData.furn))object=object.parent;return object;}
let focusedFurn=null;
function currentFurnRoot(id){
 if(id==='light')return lampObj;if(id==='clock')return clockObj;if(id==='mount')return mountG;
 const list=FITEMS.filter(it=>it.f===id&&it.obj&&homeObjectVisible(it.obj,scene));
 const main=list.filter(it=>id==='sofa'?/^sofa_/.test(it.m):id==='rock'?it.m==='Rockingchair_01':id==='chest'?it.m==='treasure_chest':id==='shelf'?!/book_/.test(it.m):true);
 if(id==='herb')main.sort((a,b)=>b.lv[0]-a.lv[0]);return(main[0]||list[0]||{}).obj||null;
}
function actionPose(id){const root=focusedFurn&&focusedFurn.userData.furn===id&&homeObjectVisible(focusedFurn,scene)?focusedFurn:currentFurnRoot(id);return homeActionPose(T,root,id,ROOM,blocked,scene);}
function tapRoom(){
 scene.updateMatrixWorld(true);
 const hits=ray.intersectObjects(scene.children,true).filter(h=>homeObjectVisible(h.object,scene)&&!(h.object.material&&(Array.isArray(h.object.material)?h.object.material[h.face?h.face.materialIndex:0]:h.object.material)?.visible===false));
 const meshHit=hits.find(h=>h.object.isMesh),tagHit=hits.find(h=>h.object.isSprite&&tags.some(t=>t.s===h.object));
 if(tagHit&&(!meshHit||tagHit.distance<meshHit.distance+.5)){const tag=tags.find(t=>t.s===tagHit.object);if(tag.f){tapFurn(tag.f,currentFurnRoot(tag.f));return;}if(tag.k==='grill'){pickFish();return;}if(tag.k==='shop'&&c.openShop){c.openShop();return;}if(tag.k&&tag.k.startsWith('tank_')){enterView(tag.k.slice(5));return;}}
 if(!meshHit)return;const object=meshHit.object,root=furnRoot(object);ui.card.classList.add('hidden');let action=object;while(action&&!action.userData.homeAction)action=action.parent;if(action){if(action.userData.homeAction==='grill')pickFish();else if(action.userData.homeAction==='shop'&&c.openShop)c.openShop();return;}
 if(root){tapFurn(root.userData.furn,root);return;}
 let ancestor=object;while(ancestor&&!ancestor.userData.rec)ancestor=ancestor.parent;if(ancestor){c.showFish(ancestor.userData.rec,ui.card);return;}
 const tank=Object.keys(tanks).filter(k=>k!=='_tier').find(k=>tanks[k].glass===object);if(tank){enterView(tank);return;}
 if(fpParts.some(p=>p===object||p.getObjectById(object.id))){pickFish();return;}
 if(shopParts.includes(object)&&c.openShop)c.openShop();
}
function tapView(){ const tk=tanks[viewTank]; if(!tk) return; const h=ray.intersectObjects(tk.fish.map(f=>f.o),true)[0];
  if(!h){ ui.card.classList.add('hidden'); return; } let o=h.object; while(o&&!o.userData.rec) o=o.parent; if(o) c.showFish(o.userData.rec,ui.card); }
function enterView(w){ mode='view'; document.body.classList.add('tankview'); viewTank=w; pan=panT=0; ui.view.classList.remove('hidden'); ui.btns.classList.add('hidden'); ui.hint.textContent='點一條魚看牠的資料・左右拖曳移動'; }
function exitView(){ mode='room'; document.body.classList.remove('tankview'); ui.view.classList.add('hidden'); ui.card.classList.add('hidden'); ui.btns.classList.remove('hidden'); ui.hint.textContent=HINT; }
document.getElementById('bViewBack').addEventListener('click',()=>{ if(mode==='dive') exitDive(); exitView(); });
// 潛入缸內：鏡頭進到水裡，像人在缸中，可以四處轉頭近看魚；水裡有藍綠色的霧
const diveB=document.getElementById('bDive'), fogDive=new T.FogExp2(0x15565c,0); scene.fog=fogDive;   /* 霧一直掛著、平常濃度 0：以前潛入缸內才掛上霧，場景裡每種材質的著色器都要重新編譯一次（實機診斷：一次編 14 個，卡 1.6 秒）。現在只改濃度，不用重編 */
function enterDive(){ if(mode!=='view') return; mode='dive'; document.body.classList.add('tankdive'); dYaw=dYawT=0; dPitch=dPitchT=0; fogDive.density=.11; diveB.textContent='↑ 浮出水面'; ui.hint.textContent='搖桿在缸裡游動・拖曳轉頭・點魚看資料'; }
const DV={on:false,p:new T.Vector3()};
function exitDive(){ if(mode!=='dive') return; DV.on=false; document.body.classList.remove('tankdive'); mode='view'; fogDive.density=0; diveB.textContent='🤿 潛入缸內'; ui.hint.textContent='點一條魚看牠的資料・左右拖曳移動'; }
diveB.addEventListener('click',()=>{ if(mode==='dive') exitDive(); else enterDive(); });
el.addEventListener('pointerdown',e=>{ if(!on) return; down={x:e.clientX,y:e.clientY,t:performance.now()}; drag={x:e.clientX,y:e.clientY,yaw:yawT,pitch:pitchT,pan:panT,dy:dYawT,dp:dPitchT}; });
el.addEventListener('pointermove',e=>{ if(!on||!drag||mode==='act') return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if(mode==='dive'){ dYawT=drag.dy-dx*.005; dPitchT=Math.max(-.8,Math.min(.8,drag.dp-dy*.004)); return; }   // 缸裡可以 360 度轉頭
  if(mode==='view'){ const w=tanks[viewTank]?tanks[viewTank].spec.w:1; panT=Math.max(-w*.35,Math.min(w*.35,drag.pan-dx*.003)); return; }
  yawT=drag.yaw-dx*.006; pitchT=Math.max(-.7,Math.min(.6,drag.pitch-dy*.005)); });
window.addEventListener('pointerup',e=>{ if(on&&down&&!(e.target&&e.target.closest&&e.target.closest('button,.sheet,#furnPick,#homeUI,#shopUI'))&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<10&&performance.now()-down.t<450){ hit(e); if(mode==='room') tapRoom(); else if(mode!=='act') tapView(); } drag=null; down=null; });   // 移動很少、時間很短才算點擊
/* ===== 家具使用的動作演出：鏡頭走到家具前（坐下時視線變低），家具本身也會動，做完再回到原位 ===== */
let ACT=null;
const actFade=document.createElement('div'); actFade.style.cssText='position:fixed;inset:0;z-index:21;background:#000;opacity:0;pointer-events:none;display:flex;align-items:center;justify-content:center;color:#cfd8ff;font-size:28px;letter-spacing:.3em;transition:none';
document.body.appendChild(actFade);
const notePg=document.createElement('div'); notePg.className='hidden';
notePg.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:23;width:min(340px,86vw);padding:26px 22px 18px;border-radius:6px;background:linear-gradient(180deg,#efe2c2,#dcc79c);color:#3a2812;font-family:serif;box-shadow:0 12px 40px rgba(0,0,0,.6);line-height:1.9;font-size:17px';
document.body.appendChild(notePg);
notePg.addEventListener('click',()=>{ globalThis.SceneSound?.play('shut'); notePg.classList.add('hidden'); if(ACT) ACT.wait=false; });
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
// 飄起來的小圖示：拿到魚餌、採到香草時，從家具上方飄起淡出
const pops=[];
function popIcons(list,x,y,z){ list.forEach((em,i)=>{ const cv=document.createElement('canvas'); cv.width=cv.height=128; const g=cv.getContext('2d'); g.font='96px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(em,64,70);
  const tx=new T.CanvasTexture(cv); const sp=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:false,depthWrite:false})); sp.scale.set(.2,.2,1); sp.renderOrder=21;
  sp.position.set(x+(i-(list.length-1)/2)*.2,y,z); scene.add(sp); pops.push({sp,t:-i*.18,y}); }); }
function updPops(dt){ for(let i=pops.length-1;i>=0;i--){ const q=pops[i]; q.t+=dt; const k=Math.max(0,q.t)/1.8; q.sp.visible=q.t>=0; q.sp.position.y=q.y+k*.55; q.sp.material.opacity=k<.7?1:Math.max(0,1-(k-.7)/.3);
  if(k>=1){ scene.remove(q.sp); q.sp.material.map.dispose(); pops.splice(i,1); } } }
const objOf=m=>{ const it=FITEMS.find(x=>x.m===m); return it&&it.obj; };
// 演出：pos 鏡頭位置、look 看向哪裡、hold 停留秒數、mid 停下來時套用效果、anim 每格的家具動作、fade 是否睡著變暗
function playAct(o){ closeFurn(); mode='act'; document.body.classList.add('acting'); ui.btns.classList.add('hidden'); ui.card.classList.add('hidden'); ui.hint.textContent=o.txt||'';
  const pT=new T.Vector3(...o.pos); lookM.lookAt(pT,tv.set(...o.look),cam.up);
  ACT=Object.assign({t:0,ph:'go',p0:cam.position.clone(),q0:cam.quaternion.clone(),pT,qT:new T.Quaternion().setFromRotationMatrix(lookM),go:.9,back:.8,fired:false,wait:false},o); }
function endAct(){ if(ACT&&ACT.end) ACT.end(); ACT=null; mode='room'; document.body.classList.remove('acting'); actFade.style.opacity=0; actFade.textContent=''; ui.btns.classList.remove('hidden'); ui.hint.textContent=HINT; updFurnTags(); }
function updAct(dt){ updPops(dt); if(!ACT) return; const A=ACT; A.t+=dt;
  if(A.ph==='go'){ const k=ease(A.t/A.go); cam.position.lerpVectors(A.p0,A.pT,k); cam.quaternion.copy(A.q0).slerp(A.qT,k); if(A.t>=A.go){ A.ph='hold'; A.t=0; } return; }
  if(A.ph==='hold'){ if(!A.fired&&A.t>=(A.midAt||0)){ A.fired=true; try{ A.mid&&A.mid(); }catch(e){ console.warn('act mid',e); } }
    cam.position.copy(A.pT); cam.quaternion.copy(A.qT); if(A.anim) A.anim(A.t,dt);
    if(A.t>=A.hold&&!A.wait){ A.ph='back'; A.t=0; A.p0=cam.position.clone(); A.q0=cam.quaternion.clone(); } return; }
  if(A.ph==='back'){ const k=ease(A.t/A.back); if(A.anim) A.anim(A.hold+A.t,dt,true); cam.position.lerpVectors(A.p0,pRoom,k); cam.quaternion.copy(A.q0).slerp(qRoom,k); if(A.t>=A.back) endAct(); } }
// 每件家具的演出
function actFor(id){ if(ACT) return;const pose=actionPose(id);if(!pose){c.toast&&c.toast('家具尚未就緒，或前方沒有可站的位置','warn',1800);return;}const H=c.home(), lv=H.furnLv(id), toastR=r=>{ if(r&&r.msg) c.toast&&c.toast(r.msg,r.kind||'good',r.kind?1800:3400); };
  if(id==='sofa'){ playAct({pos:pose.pos,look:pose.look,hold:3.4,txt:'窩在沙發上，看魚游來游去……',mid:()=>toastR(H.furnUse('sofa')),
    anim:(t)=>{ cam.position.y=pose.pos[1]+Math.sin(t*1.6)*.006; }}); return; }
  if(id==='rock'){ const ch=focusedFurn&&focusedFurn.userData.furn==='rock'?focusedFurn:currentFurnRoot('rock'), ry=ch?ch.rotation.y:0; if(ch) ch.rotation.order='YXZ';
    let creakAt=.54;globalThis.SceneSound?.warm('rocker');
    let res=null; playAct({pos:pose.pos,look:pose.look,hold:5.2,txt:'搖著搖著，眼皮越來越重……',midAt:2.4,mid:()=>{ res=H.furnUse('rock',ACT.opt); syncTime(); actFade.textContent='💤'; },opt:ACT_OPT,
      anim:(t,dt,back)=>{ if(t>creakAt&&!back){creakAt+=Math.PI/2.1;globalThis.SceneSound?.play('rocker',.71);}const a=back?.12*Math.max(0,1-(t-5.2)/.8):.12; const sw=Math.sin(t*2.1)*a; if(ch){ ch.rotation.x=sw; ch.rotation.y=ry; } if(!back){ cam.position.y=pose.pos[1]+sw*.25; cam.rotateX(sw*.35); }
        const f=t<1?0:t<2.3?(t-1)/1.3:t<3.6?1:t<4.8?1-(t-3.6)/1.2:0; actFade.style.opacity=back?0:f; if(t>=3.6&&actFade.textContent) actFade.textContent=''; },
      end:()=>{ if(ch) ch.rotation.x=0; toastR(res); }}); return; }
  if(id==='shelf'){ playAct({pos:pose.pos,look:pose.look,hold:.6,txt:'從書架抽出一本手記……',wait:true,mid:()=>{ const r=H.furnUse('shelf'); const m=(r.msg||'').replace(/^📚 /,'').split('　');
      notePg.innerHTML=`<div style="font-size:13px;letter-spacing:.2em;opacity:.7;margin-bottom:8px">— 老漁人的手記 —</div><div>${m[0]||''}</div><div style="margin-top:14px;font-size:14px;color:#7a4a10;font-family:sans-serif">✨ ${m[1]||''}</div><div style="margin-top:12px;font-size:12px;opacity:.6;font-family:sans-serif;text-align:right">點一下闔上手記</div>`;
      globalThis.SceneSound?.play('leaf');notePg.classList.remove('hidden'); }}); return; }
  if(id==='chest'){ const ch=objOf('treasure_chest'), lid=ch&&ch.getObjectByName('treasure_chest_lid'), cur=H.furnInfo('chest').cur, IC={shrimp:'🦐',live:'🐟',moon:'🌙'};
    let openSound=false,closeSound=false;
    playAct({pos:pose.pos,look:pose.look,hold:2.8,txt:'打開老漁人的漁具箱……',midAt:.7,mid:()=>{ toastR(H.furnUse('chest')); popIcons(Object.keys(cur.g).map(k=>IC[k]||'🎣'),pose.look[0],pose.look[1]+.35,pose.look[2]); },
      anim:(t,dt,back)=>{
        if(!openSound){openSound=true;globalThis.SceneSound?.play('latch');}
        if(!closeSound&&back&&t>=3.32){closeSound=true;globalThis.SceneSound?.play('lid');}
        if(lid) lid.rotation.x=back?-1.15*(1-ease((t-2.8)/.6)):-1.15*ease(t/.6); }, end:()=>{ if(lid) lid.rotation.x=0; }}); return; }
  if(id==='herb'){ const sp=lv>0, pl=FITEMS.filter(it=>it.f==='herb'&&it.obj).map(it=>it.obj), F=H.furnInfo('herb').st;
    const pos=pose.pos,look=pose.look;
    playAct({pos,look,hold:2.4,txt:'彎下腰採收……',midAt:.6,mid:()=>{ toastR(H.furnUse('herb')); popIcons([...Array(Math.min(3,F.h||0)).fill('🌿'),...Array(Math.min(2,F.l||0)).fill('🍋')],look[0]+.15,look[1]+.45,look[2]); },
      anim:(t)=>{ pl.forEach((o,i)=>o.children.forEach((k,j)=>{ if(k.isGroup&&k.children.length===1) k.rotation.z=Math.sin(t*9+j+i)*.12*Math.max(0,1-t/2); })); }}); return; }
  if(id==='clock'){ playAct({pos:pose.pos,look:pose.look,hold:2.6,txt:'',midAt:.2,mid:()=>clockToast()}); return; } }
let ACT_OPT=null;
function clockToast(){ const h=((c.hour()%24)+24)%24, hh=Math.floor(h), mm=Math.floor((h-hh)*60), per=h>=4.8&&h<8.5?'清晨':h>=8.5&&h<16.5?'白天':h>=16.5&&h<19.8?'黃昏':'夜晚';
  const mi=window.__MOONPH&&window.__MOONPH.illum?Math.round(window.__MOONPH.illum()*100):null;
  c.toast&&c.toast(`🕰 ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}・${per}${mi!=null?'・今晚月亮 '+mi+'% 圓'+(mi>=85?'（滿月前後，月光灣的潮最旺）':''):''}`,'',3200); }
// 吊燈：開關燈時整盞燈輕輕晃幾下
let swingT=0; function swingLamp(dt){ const o=lampObj; if(!o||swingT<=0) return; swingT-=dt; o.rotation.z=Math.sin((2.5-swingT)*5)*.08*Math.max(0,swingT/2.5); if(swingT<=0) o.rotation.z=0; }
let lampObj=null;
/* ===== 家具面板：點家具跳出來，可以使用、看效果、升級 ===== */
const furnUI=document.createElement('div'); furnUI.id='furnPick'; furnUI.className='hidden'; document.body.appendChild(furnUI);
let furnId=null;
function closeFurn(){ furnUI.classList.add('hidden'); document.body.classList.remove('furnOn'); furnId=null; }
function tapFurn(id,source){focusedFurn=['sofa','rock','chest'].includes(id)?currentFurnRoot(id):source||currentFurnRoot(id); const H=c.home&&c.home(); if(!H||ACT) return;
  if(id==='light'){ globalThis.SceneSound?.play('light');const d=H.data(); d.lightOff=!d.lightOff; c.persist&&c.persist(); syncTime(); swingT=2.5; c.click&&c.click(); updFurnTags(); c.toast&&c.toast(d.lightOff?'💡 關燈了，只剩爐火和窗外的光':'💡 開燈','',1400); return; }
  if(id==='clock'){ actFor('clock'); return; }
  if(id==='mount'){const m=mountG.children.find(o=>o.userData.rec&&homeObjectVisible(o,scene));if(m)c.showFish(m.userData.rec,ui.card);return;}
  furnId=id; renderFurn(); furnUI.classList.remove('hidden'); document.body.classList.add('furnOn'); }
function renderFurn(){ const H=c.home(), F=H.furnInfo(furnId), d=F.def, nx=F.next, lvS=c.save.lv||1, coins=c.save.coins||0;
  const stars='★'.repeat(F.lv+1)+'☆'.repeat(d.lv.length-1-F.lv);
  let h=`<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:800;font-size:16px">${d.i} ${d.n} <span style="color:#e8b84a">${stars}</span></div><button class="sbtn" data-f="x">關閉</button></div>
    <div style="font-size:13px;opacity:.8;margin:4px 0 8px">${d.use}${F.cur.n?'・目前：'+F.cur.n:''}</div>
    <div class="it"><span>${F.cur.d}<br><small style="opacity:.75">${F.st.txt}</small></span></div>`;
  if(furnId==='fire') h+=`<div class="it"><span>點壁爐就能烤魚</span><button class="sbtn pri" data-f="grill">🔥 烤魚</button></div>`;
  else if(furnId==='rock'&&F.cur.pick) h+=`<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">`+['清晨','正午','黃昏','夜晚'].map((n,i)=>`<button class="sbtn pri" data-f="use" data-o="${i}" style="flex:1">睡到${n}</button>`).join('')+`</div>`;
  else h+=`<div style="margin:8px 0"><button class="btn pri" data-f="use" style="width:100%;padding:10px${F.st.ok?'':';opacity:.45'}">${d.act}</button></div>`;
  if(furnId==='shelf'&&window.__STORY&&window.__STORY.done&&window.__STORY.done('c7')) h+=`<div style="margin:8px 0"><button class="btn" data-f="book" style="width:100%;padding:10px;background:#f3e2bf;color:#3a2610">📖 月潮・完整的故事</button></div>`;
  if(nx){ const can=lvS>=nx.need&&coins>=nx.p;
    h+=`<div style="font-weight:700;margin-top:6px">升級：${nx.n}</div><div class="it"><span>${nx.d}<br><small style="opacity:.75">需要 Lv ${nx.need}${lvS<nx.need?'（目前 Lv '+lvS+'）':''}</small></span><button class="sbtn${can?' pri':''}" data-f="up">🪙 ${nx.p.toLocaleString()}</button></div>`; }
  else h+=`<div style="font-size:12px;opacity:.7;margin-top:6px">已經升到最高級</div>`;
  furnUI.innerHTML=h; }
furnUI.addEventListener('click',e=>{ const b=e.target.closest('[data-f]'); if(!b||!furnId) return; const H=c.home(), a=b.dataset.f;
  if(a==='x'){ closeFurn(); return; }
  if(a==='grill'){ closeFurn(); pickFish(); return; }
  if(a==='book'){ closeFurn(); if(typeof showStoryBook==='function') showStoryBook(); return; }
  if(a==='up'){ const m=H.furnUp(furnId); if(m){ c.toast&&c.toast(m,'warn',1600); return; } syncFurn(); c.toast&&c.toast('升級好了：'+H.furnInfo(furnId).cur.n,'good',1800); c.coin&&c.coin(); renderFurn(); return; }
  if(a==='use'){ const id=furnId, st=H.furnInfo(id).st; if(!st.ok&&id!=='rock'){ c.toast&&c.toast(st.txt,'warn',1800); return; }
    ACT_OPT=b.dataset.o!=null?+b.dataset.o:null; actFor(id); } });
// 每件能點的家具上方都有提示標籤；有東西可以領、可以採、可以用時變成金色
const FTAG=['sofa','rock','shelf','chest','herb','light','clock','mount'].map(f=>[f,[0,0,0]]);
const furnTags=FTAG.map(([f,pos])=>{ const tg=makeTag(''); tg.position.set(...pos); tg.visible=false; scene.add(tg); const r={s:tg,y:pos[1],k:'f_'+f,f,ready:false}; tags.push(r); return r; });
function tagTxt(f,H){ if(f==='light') return [lightsOff()?'💡 點吊燈開燈':'💡 點吊燈關燈',false];
  if(f==='clock') return ['🕰 點時鐘看時間',false];
  if(f==='mount') return ['🖼 點標本看資料',false];
  const F=H.furnInfo(f), ok=F.st.ok;
  if(f==='sofa') return ok?['🛋️ 坐下休息',true]:['🛋️ 沙發・'+F.st.wait+' 分後',false];
  if(f==='rock') return ['🪑 搖椅打個盹',false];
  if(f==='shelf') return ok?['📚 讀手記',true]:['📚 書架・'+F.st.wait+' 分後',false];
  if(f==='chest') return ok?['🧰 補給可以領！',true]:['🧰 漁具箱',false];
  if(f==='herb') return ok?['🌿 可以採收！',true]:['🌿 香草生長中',false];
  return ['',false]; }
function updFurnTags(){ const H=c.home&&c.home(); if(!H) return; const mounts=(c.data().mounts||[]).length;
  furnTags.forEach(t=>{ const [txt,hot]=tagTxt(t.f,H); setTag(t.s,txt,hot); t.ready=t.f==='mount'?mounts>0:true;
    const root=currentFurnRoot(t.f),box=homeVisibleBounds(T,root,scene);if(box.isEmpty()){t.ready=false;return;}const center=box.getCenter(new T.Vector3());t.y=t.f==='light'?box.min.y-.15:Math.min(ROOM.h-.16,box.max.y+.16);t.s.position.set(center.x,t.y,center.z); });
  for(const tag of tags.filter(t=>t.k==='shop'||t.k==='grill')){const b=homeVisibleBounds(T,tag.k==='grill'?fpParts:shopParts,scene);if(b.isEmpty())continue;const p=b.getCenter(new T.Vector3()),dir=new T.Vector3(-p.x,0,(ROOM.zb+ROOM.zf)/2-p.z).normalize();tag.y=tag.k==='grill'?Math.min(ROOM.h-.16,p.y+.2):Math.min(ROOM.h-.16,b.max.y+.16);tag.s.position.set(p.x+dir.x*.18,tag.y,p.z+dir.z*.18);}
}
let furnTick=0;
// 家具只載入目前使用的等級，避免整批預解碼佔用記憶體。
window.__HOMEFURN=()=>{ syncFurn(); syncTime(); updFurnTags(); };
window.__HOMETAP=id=>{ if(on) tapFurn(id); };
/* ===== 壁爐烤魚：魚串在鐵叉上，靠火的那面會熟；魚皮依熟度從生色→金黃→焦黑，出現烤痕；冒煙、油滴竄火、滋滋聲 ===== */
const GR={on:false, drops:[]};
{ const dt_=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=16; const g=cv.getContext('2d'), rg=g.createRadialGradient(8,8,0,8,8,8); rg.addColorStop(0,'rgba(255,236,170,1)'); rg.addColorStop(.6,'rgba(230,170,60,.8)'); rg.addColorStop(1,'rgba(200,120,20,0)'); g.fillStyle=rg; g.fillRect(0,0,16,16); return new T.CanvasTexture(cv); })();
  for(let i=0;i<12;i++){ const s=new T.Sprite(new T.SpriteMaterial({map:dt_,transparent:true,depthWrite:false})); s.visible=false; scene.add(s); GR.drops.push({s,vy:0}); } }
const grillUI=document.getElementById('grillUI'), pickUI=document.getElementById('grillPick');
const smokeTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), rg=g.createRadialGradient(32,32,2,32,32,30); rg.addColorStop(0,'rgba(255,255,255,.55)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.fillRect(0,0,64,64); return new T.CanvasTexture(cv); })();
const smokes=[]; for(let i=0;i<26;i++){ const m=new T.Sprite(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0})); m.visible=false; scene.add(m); smokes.push({m,t:0,life:0}); }
const sparkM=new T.SpriteMaterial({map:smokeTex,color:0xffb050,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}); const flare=new T.Sprite(sparkM); flare.scale.set(.5,.5,1); flare.visible=false; scene.add(flare);
const GP=new T.Vector3(ROOM.x-.62,.66,FP.z);
const rig=new T.Group(); rig.position.copy(GP); rig.visible=false; scene.add(rig);
{ const iron=new T.MeshStandardMaterial({color:0x2a2622,metalness:.8,roughness:.45});
  const sk=new T.Mesh(new T.CylinderGeometry(.006,.006,.95,8),iron); sk.rotation.x=Math.PI/2; rig.add(sk);
  for(const z of [-.42,.42]){ const st=new T.Mesh(new T.CylinderGeometry(.01,.012,.66,8),iron); st.position.set(0,-.33,z); rig.add(st); const y1=new T.Mesh(new T.CylinderGeometry(.007,.007,.07,6),iron); y1.position.set(.025,.02,z); y1.rotation.z=.6; rig.add(y1); const y2=y1.clone(); y2.position.x=-.025; y2.rotation.z=-.6; rig.add(y2); } }
const spin=new T.Group(); rig.add(spin);
function cookMat(m,bb){ const k=m.clone(); const ax=(bb.max.x-bb.min.x)>=(bb.max.z-bb.min.z)?0:2, lo=ax?bb.min.z:bb.min.x, hi=ax?bb.max.z:bb.max.x, yl=bb.min.y, yh=bb.max.y;
  k.onBeforeCompile=sh=>{ sh.uniforms.uCA=GR.uA; sh.uniforms.uCB=GR.uB; sh.uniforms.uCurl=GR.uCurl;
    sh.vertexShader='uniform float uCurl;\nvarying float vSZ;\nvarying float vL;\nvarying float vH;\nvarying vec3 vOP;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vSZ=normal.${ax?'x':'z'}; float L_=(${ax?'position.z':'position.x'}-(${lo.toFixed(4)}))/(${(hi-lo).toFixed(4)}); vL=L_; vH=(position.y-(${yl.toFixed(4)}))/(${(yh-yl).toFixed(4)}); vOP=position;
      float e_=(L_-0.5)*2.0; transformed.y+=uCurl*e_*e_*${((hi-lo)*.05).toFixed(4)};`);
    sh.fragmentShader='uniform float uCA;\nuniform float uCB;\nvarying float vSZ;\nvarying float vL;\nvarying float vH;\nvarying vec3 vOP;\n'+
      'float hh_(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }\nfloat nn_(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hh_(i),hh_(i+vec3(1,0,0)),f.x),mix(hh_(i+vec3(0,1,0)),hh_(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh_(i+vec3(0,0,1)),hh_(i+vec3(1,0,1)),f.x),mix(hh_(i+vec3(0,1,1)),hh_(i+vec3(1,1,1)),f.x),f.y),f.z); }\n'+
      sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 P_=vOP*${(14/Math.max(1e-4,hi-lo)).toFixed(3)};
      float ck=mix(uCB,uCA,smoothstep(-0.35,0.35,vSZ));
      float edge=max(smoothstep(0.78,0.98,abs(vL-0.5)*2.0),smoothstep(0.82,0.98,vH)*0.8);
      float patchy=nn_(P_*0.9)*0.5+nn_(P_*2.3)*0.3+nn_(P_*5.1)*0.2;
      float k_=ck*(0.78+0.45*patchy)+edge*ck*0.55;
      vec3 skin=diffuseColor.rgb;
      vec3 c=skin*mix(vec3(1.0),vec3(1.06,0.95,0.80),smoothstep(0.1,0.4,k_));
      c=c*mix(vec3(1.0),vec3(0.80,0.56,0.30),smoothstep(0.35,0.85,k_));
      c=mix(c,c*vec3(0.62,0.38,0.18)+vec3(0.06,0.03,0.0),smoothstep(0.7,1.0,k_)*0.8);
      float crk=smoothstep(0.93,0.99,1.0-abs(nn_(P_*vec3(2.2,7.0,2.2))*2.0-1.0))*smoothstep(0.6,0.9,ck)*smoothstep(0.5,0.8,nn_(P_*0.7));
      c=mix(c,vec3(0.90,0.80,0.62),crk*0.55);
      float bl=smoothstep(0.78,0.95,nn_(P_*6.0))*smoothstep(0.6,0.95,k_);
      c=mix(c,c*0.45,bl*0.7);
      c=mix(c,vec3(0.05,0.035,0.03),smoothstep(0.95,1.3,k_));
      diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,0.28,smoothstep(0.3,0.75,ck))*mix(1.0,2.6,smoothstep(1.0,1.3,ck));
      roughnessFactor=clamp(roughnessFactor,0.15,1.0);`); };
  k.customProgramCacheKey=()=>'grillfish2'; k.needsUpdate=true; return k; }
GR.uA={value:0}; GR.uB={value:0}; GR.uCurl={value:0};
function pickFish(){ const list=(c.save.cooler||[]);
  const inv=c.save.inv=c.save.inv||{}, sea=GR.season||'salt';
  const SZ=[['salt','🧂 鹽','免費・效果時間 +20%',null],['lemon','🍋 檸檬','完美的範圍變寬・效果時間 +30%',150],['herb','🌿 香草','完美時再多一個效果（咬餌更快）',300]];
  const sz=SZ.map(([id,n,d,p])=>{ const have=p===null?'∞':(inv[id]||0), on=sea===id;
    return `<div class="it"><span>${n} <small>${d}</small><br><small style="opacity:.7">持有 ${have}</small></span><span>${p!==null?`<button class="sbtn" data-buy="${id}" data-p="${p}">買 🪙${p}</button> `:''}<button class="sbtn${on?' pri':''}" data-sz="${id}">${on?'使用中':'使用'}</button></span></div>`; }).join('');
  const ck=c.save.cook||{}, perf=Object.keys(ck).filter(k=>ck[k].best>=3);
  const dex=`<div style="margin-top:10px;font-weight:700">📖 料理圖鑑：完美 ${perf.length} 種</div><div style="font-size:12px;opacity:.85;line-height:1.8">${Object.keys(ck).map(k=>{ const sp=c.species(k); return (sp?sp.name:k)+(ck[k].best>=3?'⭐':ck[k].best>=1?'🟡':'⚫'); }).join('　')||'還沒烤過魚'}</div>`;
  const empty=list.length?'':'<div style="font-size:13px;line-height:1.7;opacity:.9;padding:6px 2px 10px">保冷箱是空的。<br>出門釣魚，釣到魚時在漁獲卡按「<b>🔥 放進保冷箱，帶回去烤</b>」，回來就能在這裡烤（最多 5 條）。</div>';
  pickUI.innerHTML='<div style="font-weight:700;margin-bottom:6px">🔥 壁爐烤魚・保冷箱（'+list.length+'/5）</div>'+empty+list.map((r,i)=>{ const sp=c.species(r.id); return `<div class="it"><span>${sp?sp.name:r.id}　<small>${Math.round(r.L*100)} 公分</small></span><button class="sbtn pri" data-g="${i}">烤這條</button></div>`; }).join('')
    +'<div style="margin-top:10px;font-weight:700">調味</div>'+sz+dex+'<div style="text-align:right;margin-top:8px"><button class="sbtn" data-g="x">關閉</button></div>';
  pickUI.classList.remove('hidden'); document.body.classList.add('grilling'); }
pickUI.addEventListener('click',e=>{ const bz=e.target.closest('[data-sz],[data-buy]');
  if(bz){ if(bz.dataset.buy){ if(c.buy&&c.buy(bz.dataset.buy,+bz.dataset.p)){ c.save.inv[bz.dataset.buy]=(c.save.inv[bz.dataset.buy]||0)+1; c.persist&&c.persist(); } }
    else { const id=bz.dataset.sz; if(id!=='salt'&&!(c.save.inv[id]>0)){ c.toast&&c.toast('先買一份','warn',1400); return; } GR.season=id; }
    document.body.classList.remove('grilling'); pickFish(); return; }
  if(e.target.closest('[data-eat]')) return; const b=e.target.closest('[data-g]'); if(!b) return; pickUI.classList.add('hidden'); if(b.dataset.g==='x'){ document.body.classList.remove('grilling'); return; } startGrill(+b.dataset.g); });
function startGrill(i){ const rec=(c.save.cooler||[])[i]; if(!rec) return; const sp=c.species(rec.id); if(!sp){ document.body.classList.remove('grilling'); return; }
  const src=c.getFish(sp).group.clone(true); src.position.set(0,0,0); src.rotation.set(0,0,0); src.scale.setScalar(1); src.visible=true;
  src.traverse(o=>{ o.visible=true; o.frustumCulled=false; if(o.isMesh&&o.material){ const ms=Array.isArray(o.material)?o.material:[o.material]; o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox; const nm=ms.map(mm=>cookMat(mm,bb)); o.material=Array.isArray(o.material)?nm:nm[0]; } });
  const L=Math.min(.55,Math.max(.18,rec.L)); const w=new T.Group(); w.add(src); w.scale.setScalar(L); w.rotation.y=Math.PI/2;
  spin.clear(); spin.add(w); spin.rotation.set(0,0,0); rig.visible=true;
  const need=7+Math.min(14,Math.sqrt(rec.w||.5)*6);
  let season=GR.season||'salt'; if(season!=='salt'){ const inv=c.save.inv||{}; if((inv[season]||0)>0) inv[season]--; else season='salt'; }
  Object.assign(GR,{on:true,i,rec,sp,a:0,b:0,face:0,flipT:0,need,t:0,dripT:1,smT:0,useSeason:season}); GR.uA.value=0; GR.uB.value=0;
  document.getElementById('gTitle').textContent='烤 '+sp.name+'（約 '+Math.round(need)+' 秒一面）';
  grillUI.classList.remove('hidden'); pickUI.classList.add('hidden'); document.body.classList.add('grilling'); mode='grill'; }
function endGrill(){ GR.drops.forEach(D=>D.s.visible=false); GR.on=false; rig.visible=false; spin.clear(); grillUI.classList.add('hidden'); document.body.classList.remove('grilling'); mode='room'; smokes.forEach(s=>{ s.m.visible=false; }); flare.visible=false; }
document.getElementById('gFlip').addEventListener('click',()=>{ if(!GR.on||GR.flipT>0) return; GR.flipT=.6; c.sizzle&&c.sizzle(.6); });
document.getElementById('gQuit').addEventListener('click',()=>{ if(!GR.on) return; endGrill(); });
document.getElementById('gDone').addEventListener('click',()=>{ if(!GR.on) return; const r=GR.rec, a=GR.a, b=GR.b, sz=GR.useSeason; c.save.cooler.splice(GR.i,1); c.persist&&c.persist(); endGrill();
  const sp=c.species(r.id); pickUI.innerHTML=`<div style="font-weight:700;margin-bottom:8px">🍽 ${sp?sp.name:''}起鍋了</div><div style="font-size:13px;opacity:.85;margin-bottom:10px">要自己吃，還是招待來訪的釣友？</div>
    <div class="gbtns" style="display:flex;gap:8px"><button class="btn pri" data-eat="me" style="flex:1;padding:10px">自己吃（得到效果）</button><button class="btn" data-eat="friend" style="flex:1;padding:10px">招待釣友（金幣＋魚餌）</button></div>`;
  pickUI.classList.remove('hidden'); document.body.classList.add('grilling');
  pickUI.onclick=e=>{ const bt=e.target.closest('[data-eat]'); if(!bt) return; pickUI.onclick=null; pickUI.classList.add('hidden'); document.body.classList.remove('grilling'); if(c.onGrilled) c.onGrilled(r,a,b,sz,bt.dataset.eat); }; });
const grade=x=>x<.55?'生':x<.78?'半熟':x<.92?'完美':'焦';
function updGrill(dt){ if(!GR.on) return; GR.t+=dt;
  // 翻面：整支鐵叉轉 180 度
  if(GR.flipT>0){ GR.flipT-=dt; const p=1-Math.max(0,GR.flipT)/.6; spin.rotation.z=(GR.face+p)*Math.PI; if(GR.flipT<=0){ GR.face=(GR.face+1)%2; spin.rotation.z=GR.face*Math.PI; } }
  const heat=(1/GR.need)*(fireM.opacity+.3)/1.15*(c.grillHeat?c.grillHeat():1);
  GR.uCurl.value=Math.min(1,(GR.a+GR.b)*.5);
  if(GR.flipT<=0){ if(GR.face===0) GR.a+=heat*dt; else GR.b+=heat*dt; }
  if(window.__ASSIST&&window.__ASSIST.active()&&GR.t>.5){ GR.a=.84; GR.b=.84; }
  GR.uA.value=GR.a; GR.uB.value=GR.b;
  const top=GR.face===0?GR.a:GR.b, oth=GR.face===0?GR.b:GR.a;
  document.getElementById('gA').style.left=Math.min(100,top*82)+'%'; document.getElementById('gB').style.left=Math.min(100,oth*82)+'%';
  document.getElementById('gHint').textContent=top>1.05?'冒黑煙了！快翻面！':top>.78?'這面完美了，可以翻面':top>.55?'表面開始金黃…':top>.25?'滋滋作響，肉漸漸變熟':'等表面慢慢變色…';   /* 烤的不只魚，也有文蛤、竹蟶：不寫「魚皮」 */
  // 煙：熟度越高越多，焦了變黑煙
  GR.smT-=dt; if(GR.smT<=0&&top>.15){ GR.smT=top>1?.06:.18; const s=smokes.find(x=>!x.m.visible); if(s){ s.m.visible=true; s.t=0; s.life=1.6+Math.random()*1.2; s.m.position.copy(GP).add(tv.set((Math.random()-.5)*.1,.03,(Math.random()-.5)*.35)); s.dark=top>1; s.m.material.color.set(top>1?0x2a2420:0xd8d4cc); } }
  smokes.forEach(s=>{ if(!s.m.visible) return; s.t+=dt; const k=s.t/s.life; if(k>=1){ s.m.visible=false; return; } s.m.position.y+=dt*.35; s.m.position.x-=dt*.05; const sc=.12+k*.45; s.m.scale.set(sc,sc,1); s.m.material.opacity=(s.dark?.55:.32)*Math.sin(k*Math.PI); });
  // 油滴進火：火光竄起、滋滋聲
  // 油滴：熟到一定程度，金黃的油從魚身滴下，落進火裡才竄起火光、滋一聲
  GR.dripT-=dt; if(GR.dripT<=0&&top>.3){ GR.dripT=(top>.7?.25:.6)+Math.random()*.9; const D=GR.drops.find(q=>!q.s.visible); if(D){ D.s.position.copy(GP).add(tv.set(.03,-.05,(Math.random()-.5)*Math.min(.45,GR.rec.L*.8))); D.vy=0; D.s.visible=true; } }
  GR.drops.forEach(D=>{ if(!D.s.visible) return; D.vy-=9.8*dt; D.s.position.y+=D.vy*dt; D.s.scale.set(.012,.02+Math.min(.03,-D.vy*.01),1);
    if(D.s.position.y<.3){ D.s.visible=false; flare.visible=true; flare.position.set(D.s.position.x+.05,.36,D.s.position.z); sparkM.opacity=.95; fireL.intensity*=1.5; c.sizzle&&c.sizzle(.3+Math.random()*.35); } });
  if(flare.visible){ sparkM.opacity-=dt*2.2; flare.scale.setScalar(.35+(.9-sparkM.opacity)*.3); if(sparkM.opacity<=0) flare.visible=false; }
  spin.position.y=Math.sin(GR.t*1.3)*.003; }
function enter(){if(on)return;homeWork.setActive(true);try{merArtSync();yaw=yawT=0;pitch=pitchT=-.08;vb=0;pRoom.set(0,EYE,.9);resize();syncTime();syncFish();exitView();syncFurn();updFurnTags();closeFurn();on=true;}catch(err){on=false;homeWork.setActive(false);throw err;}try{if(c.onEnter)c.onEnter();}catch(err){console.error('home welcome',err);}}
function resetGraphics(){if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}lastHomeShadow=-Infinity;W.interiorReflection.release(scene);}
function exit(){ on=false;homeWork.setActive(false);resetGraphics();releaseSceneGPU(scene);W.radiance.release(); drag=null; if(GR.on) endGrill(); pickUI.classList.add('hidden'); closeFurn(); if(ACT) endAct(); notePg.classList.add('hidden'); document.body.classList.remove('grilling'); exitDive(); exitView(); }
let wMoved=0, wVel=0; const onRug=(x,z)=>Math.abs(x-(LV.x+.5))<1.4&&Math.abs(z-LV.z)<1.0;   /* 客廳那塊地毯上走是地毯聲，其他地方是木地板 */ const qDive=new T.Quaternion(), pDive=new T.Vector3(), qRoom=new T.Quaternion(), qView=new T.Quaternion(), pRoom=new T.Vector3(0,EYE,.9), bobT={v:0}, WF=window.WalkFeel?window.WalkFeel({stride:.68,vol:.5}):{update:()=>({dx:0,dy:0,roll:0,pitch:0})}, pView=new T.Vector3(), eul=new T.Euler(0,0,0,'YXZ'), lookM=new T.Matrix4();
let syncT=0;
const reflectionAnchor=new T.Vector3(0,1.6,0);let lastHomeShadow=-Infinity, lastShadowSig='';
function render(dt){t+=dt;if(W.prepareScene)W.prepareScene(scene);if(window.__effectBudget?.environment===false)scene.environment=null;else W.interiorReflection.update(scene,reflectionAnchor,W.scene.environment,t); yaw+=(yawT-yaw)*Math.min(1,dt*8); pitch+=(pitchT-pitch)*Math.min(1,dt*8); pan+=(panT-pan)*Math.min(1,dt*6);
  vb+=((mode!=='room'&&mode!=='act'?1:0)-vb)*Math.min(1,dt*4); dYaw+=(dYawT-dYaw)*Math.min(1,dt*6); dPitch+=(dPitchT-dPitch)*Math.min(1,dt*6);
  // 在房間裡用搖桿走動：前進／後退、左右轉；不能走進水族箱、壁爐和牆
  if(mode==='room'&&c.joy){ const j=c.joy(); wVel+=((Math.abs(j.thr)>.05?1.4*j.thr:0)-wVel)*Math.min(1,dt*4.5); if(Math.abs(wVel)<.01&&Math.abs(j.thr)<=.05) wVel=0;   /* 起步加速、放開慢慢停，不再一推就等速滑動 */
    if(Math.abs(wVel)>.01||Math.abs(j.turn)>.05){ yawT-=j.turn*dt*1.7; const sp=wVel*dt, fx=-Math.sin(yaw), fz=-Math.cos(yaw); let nx=pRoom.x+fx*sp, nz=pRoom.z+fz*sp;
      nx=Math.max(-ROOM.x+.5,Math.min(ROOM.x-.5,nx)); nz=Math.max(ROOM.zb+1.12,Math.min(ROOM.zf-.5,nz)); if(nx>ROOM.x-1.3&&Math.abs(nz-FP.z)<1.2) nx=ROOM.x-1.3;
      // 撞到家具：先試沿 x、再試沿 z 滑過去，都不行就停住
      if(blocked(nx,nz)){ if(!blocked(nx,pRoom.z)) nz=pRoom.z; else if(!blocked(pRoom.x,nz)) nx=pRoom.x; else { nx=pRoom.x; nz=pRoom.z; } }
      wMoved=Math.hypot(nx-pRoom.x,nz-pRoom.z); pRoom.x=nx; pRoom.z=nz; } }
  { const wf=WF.update(dt,mode==='room'?wMoved:0,onRug(pRoom.x,pRoom.z)?'carpet':'wood'); wMoved=0; pRoom.y=EYE+wf.dy; eul.set(pitch+wf.pitch,yaw,wf.roll); }   /* 走路手感：只有真的走動才晃（原地轉身不晃）、腳步聲 */
  qRoom.setFromEuler(eul);
  const tk=tanks[viewTank]||tanks.fresh;
  if(tk){ const s=tk.spec, hf=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect), dist=Math.max(s.h*.75/Math.tan(cam.fov*Math.PI/360),(s.w*.42)/Math.tan(hf))+s.d/2;
    pView.set(tk.x+pan,tk.y+s.h/2,tk.z+dist);
    // 觀賞模式：把鏡頭和魚缸之間的家具（茶几等）裁掉，畫面只留魚缸
    { const nr=mode==='view'?Math.max(.05,(dist-s.d/2-.35)*vb):.05; if(Math.abs(cam.near-nr)>.01){ cam.near=nr; cam.updateProjectionMatrix(); } } lookM.lookAt(pView,tv.set(tk.x+pan,tk.y+s.h/2,tk.z),cam.up); qView.setFromRotationMatrix(lookM); }
  if(mode==='grill'){const pose=homeActionPose(T,fpParts,'grill',ROOM,blocked,scene);if(pose)pDive.set(pose.pos[0],1.0,pose.pos[2]);else pDive.copy(pRoom); lookM.lookAt(pDive,tv.set(GP.x,GP.y-.05,GP.z),cam.up); qDive.setFromRotationMatrix(lookM); cam.position.lerp(pDive,Math.min(1,dt*3)); cam.quaternion.slerp(qDive,Math.min(1,dt*4)); }
  else if(mode==='dive'&&tk){ const s2=tk.spec; if(!DV.on){ DV.on=true; DV.p.set(tk.x,tk.y+s2.h*.5,tk.z+s2.d*.3); }
    // 缸內游動：搖桿前後游、左右轉向，拖曳畫面轉頭；碰到玻璃就停住
    if(c.joy){ const j=c.joy(); dYawT-=j.turn*dt*1.4; const sp=.35*j.thr*dt, cp=Math.cos(dPitch); DV.p.x+=-Math.sin(dYaw)*cp*sp; DV.p.z+=-Math.cos(dYaw)*cp*sp; DV.p.y+=Math.sin(dPitch)*sp; }
    DV.p.x=Math.max(tk.x-s2.w/2+.06,Math.min(tk.x+s2.w/2-.06,DV.p.x)); DV.p.y=Math.max(tk.y+.12,Math.min(tk.y+s2.h-.08,DV.p.y)); DV.p.z=Math.max(tk.z-s2.d/2+.05,Math.min(tk.z+s2.d/2-.05,DV.p.z));DV.p.copy(aquariumCameraPosition(T,tk,cam.position,DV.p));
    pDive.copy(DV.p); pDive.y+=Math.sin(t*.9)*.006; eul.set(dPitch,dYaw,0); qDive.setFromEuler(eul);
    cam.position.copy(aquariumCameraPosition(T,tk,DV.p,pDive));cam.quaternion.slerp(qDive,Math.min(1,dt*4)); }
  else { const k=vb*vb*(3-2*vb); cam.position.lerpVectors(pRoom,pView,k); cam.quaternion.copy(qRoom).slerp(qView,k); }
  const fl=.85+.15*Math.sin(t*9)+.08*Math.sin(t*23)+.05*Math.sin(t*41); fireL.intensity=1.14*fl; fireM.opacity=.7+.3*fl;
  FU.uT.value=t;
  if((syncT+=dt)>1){ syncT=0; try{ syncTime(); syncFish(); syncMounts(); }catch(err){ console.error('home sync',err); } }   // 每秒同步一次：剛帶回的魚、升級的缸、晚一步載好的真實模型
  if(c.crackle&&Math.random()<dt*2.2) c.crackle();
  tags.forEach((g,j)=>{ g.s.position.y=g.y+Math.sin(t*2+j)*.03; g.s.visible=cam.position.distanceTo(g.s.position)<5.5&&mode==='room'&&!GR.on&&pickUI.classList.contains('hidden')&&furnUI.classList.contains('hidden')&&(!g.f||g.ready); });
  updAct(dt); swingLamp(dt);
  furnTick-=dt; if(furnTick<=0){ furnTick=3; updFurnTags(); syncTime(); }
  updGrill(dt);   // 爐火劈啪聲，隨機間隔
  { const rk=c.rain?Math.min(1,c.rain()*1.6):0; rainGlass.tick(dt,window.__effectBudget?.rainOverlay===false?0:rk); viewM.color.setScalar((.35+.65*daylight())*(1-.35*rk)); }   // 下雨：窗上有水珠、水痕往下滑，外面變暗變霧
  sparkles.forEach(q=>{ const k=Math.max(0,Math.sin(t*1.7+q.ph)); q.sp.material.opacity=Math.pow(k,8); q.sp.scale.setScalar(.03+.05*Math.pow(k,4)); if(k<.02&&Math.random()<.02) q.sp.position.set((Math.random()-.5)*1.5,(Math.random()-.5)*1.2,.0); });   // 水晶閃光
  updTanks(dt);for(const k of ['fresh','sea'])if(tanks[k]&&tanks[k].optics)tanks[k].optics.update();
  const useShadows=window.__gfxStatus?.shadow!=='off';
  const shadowSize=window.__gfxStatus?.shadow==='ultra'?(window.__resourcePolicy?.mobile?2048:4096):window.__GFX==='low'?256:window.__GFX==='mid'?512:2048;
  if(!useShadows||sun.shadow.mapSize.x!==shadowSize){
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
    sun.shadow.mapSize.set(shadowSize,shadowSize);
  }
  const exposure=R.toneMappingExposure,shadows=R.shadowMap.enabled,shadowType=R.shadowMap.type,shadowAuto=R.shadowMap.autoUpdate,shadowRequest=R.shadowMap.needsUpdate;
  try{
    R.shadowMap.autoUpdate=false;R.shadowMap.enabled=useShadows;R.shadowMap.needsUpdate=false;
    if(useShadows){const sig=Math.round(sun.position.x*20)+'|'+Math.round(sun.position.y*20)+'|'+Math.round(sun.position.z*20)+'|'+Math.round(sun.intensity*50)+'|'+mountSig;
      /* 小屋大部分東西不動：陰影只在太陽位置／亮度改變、標本換了、或每 2 秒（缸裡的魚會游）才重算；以前每秒 20～30 次 */
      R.shadowMap.needsUpdate=!sun.shadow.map||sig!==lastShadowSig||t-lastHomeShadow>=2;if(R.shadowMap.needsUpdate){lastHomeShadow=t;lastShadowSig=sig;}
    }
    R.toneMappingExposure=.88;R.shadowMap.type=T.PCFSoftShadowMap;
    R.setRenderTarget(null);W.radiance.render(scene,cam);
    // 白天陽光從左牆窗戶斜射進來：畫面裡看得到窗戶時，從窗口拉出光柱（跟著時段變亮變暗；關燈時更明顯）
    if(W.godRays&&W.raysOn&&W.raysOn()){ const dl=daylight(); if(dl>.05){ try{ W.godRays.render({camera:cam,point:winPt,color:winRayCol,strength:dl*(lightsOff()?.9:.6),thresh:.45}); }catch(e){ window.__noRays=true; } } }
  }finally{R.toneMappingExposure=exposure;R.shadowMap.enabled=shadows;R.shadowMap.type=shadowType;R.shadowMap.autoUpdate=shadowAuto;R.shadowMap.needsUpdate=shadowRequest;}
}
window.addEventListener('resize',()=>{ if(on) resize(); });
return {enter,exit,render,resetGraphics,active:()=>on,qualityScope:()=>mode==='view'||mode==='dive'?'home-aquarium':'home',scene,cam,grill:()=>pickFish(),grillSet:(a,b,f)=>{ if(!GR.on) return; GR.a=a; GR.b=b; if(f!=null){ GR.face=f; spin.rotation.z=f*Math.PI; } }};
}
