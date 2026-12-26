/* ===== 秘境探索：發現、海圖、環景、寶箱與密寶、成就紀錄 =====
   存檔：save.won={seen,open,relic,met,tour,chest,pity,day}；只增不減，重開遊戲後仍在。 */
const RELICS={
 cave:{id:'guardian',name:'跪姿有翼獸',era:'北齊・西元 550–577 年',src:'models/wonders/relic/guardian.glb',text:'石灰岩雕成的守門獸，原本蹲在北響堂山石窟的柱子底下。工匠相信牠越兇，邪氣就越不敢靠近。',from:'實物掃描：史密森尼學會國立亞洲藝術博物館 F1916.345'},
 arch:{id:'watch',name:'停在潮時的懷錶',era:'十九世紀樣式',src:'item_pocket_watch.glb',text:'錶蓋被海水磨得發亮，指針停在某一次大潮的時刻。也許船長只是想記住那天的海。',from:'模型：Poly Haven（CC0）'},
 grotto:{id:'kylix',name:'幾何紋雙耳陶盃',era:'希臘・約西元前 800 年',src:'models/wonders/relic/kylix.glb',text:'古希臘人喝酒用的淺盃，兩側有耳，好讓斜躺的人單手端起。',from:'實物掃描：史密森尼庫珀休伊特設計博物館 1971-48-12'},
 karst:{id:'vase',name:'青花仕女瓶',era:'清康熙・西元 1662–1722 年',src:'models/wonders/relic/vase.glb',fix:[0,0,1.5708],text:'景德鎮燒造的青花瓷，瓶身畫著庭園與起舞的仕女。當年一船一船的瓷器沿海路運往遠方。',from:'實物掃描：史密森尼學會國立亞洲藝術博物館 F1980.191'},
 basalt:{id:'fangyi',name:'饕餮紋青銅方彝',era:'商周時期',src:'models/wonders/relic/fangyi.glb',text:'盛酒的禮器，四面鑄著饕餮、蛇與鳥。蓋子不見了，銅綠像長在上面的海苔。',from:'實物掃描：史密森尼學會國立亞洲藝術博物館 F1930.54'},
 fjord:{id:'compass',name:'老水手羅盤',era:'航海時代樣式',src:'item_seadogs_compass.glb',text:'黃銅外殼滿是刮痕，磁針卻還很穩。峽灣裡岩壁遮天，能信的只有它。',from:'模型：Poly Haven（CC0）'},
 berg:{id:'meteor',name:'冰封隕鐵',era:'來自地球之外',src:'models/wonders/relic/meteor.glb',dark:true,text:'落在冰原上的石頭，黑得很顯眼。冰河慢慢把它推到邊緣，等人撿起來。',from:'模型：Poly Haven（CC0）'},
 volcano:{id:'censer',name:'錯金銀博山爐',era:'西漢・西元前 206–西元 9 年',src:'models/wonders/relic/censer.glb',fix:[-1.5708,0,0],text:'爐蓋做成層層山峰，點香時煙從山間冒出來，嵌著綠松石與瑪瑙。',from:'實物掃描：史密森尼學會國立亞洲藝術博物館 F1947.15'},
 atoll:{id:'lambis',name:'千手螺后',era:'珊瑚礁的孩子',src:'models/wonders/relic/lambis.glb',text:'蜘蛛螺的外殼伸出一根根長指，幫牠在激流裡站穩。貼近耳朵，聽得到潟湖。',from:'模型：Poly Haven（CC0）'}
};
const WONDER_FACT={
 cave:'豐芽洞的洞口曾經垂著像牙齒的石筍，名字的意思就是「風與牙」。懷托摩洞頂的藍光來自一種菇蚋的幼蟲，靠光線引誘小蟲。',
 arch:'白堊由遠古海洋微生物的殼堆積而成。海浪先鑿出洞，再打通成拱門；拱頂塌了，就剩下孤立的尖岩。',
 grotto:'卡布里藍洞的洞口只有一人躺平的高度。真正的光源在水面下：陽光穿過更大的水下開口，紅光被海水吸收，只剩下藍。',
 karst:'下龍灣有一千六百多座島嶼與礁岩。石灰岩先被雨水溶成尖峰，海面上升後才變成島。',
 basalt:'熔岩冷卻時均勻收縮，裂成一根根多邊形石柱。澎湖桶盤嶼的石柱高約二十公尺，粗的超過一公尺。',
 fjord:'冰河把山谷磨成又深又直的 U 字形，退走後海水灌進來。旁邊的小冰河刻得淺，水就從高處掛下來成了瀑布。',
 berg:'冰山大約九成藏在水面下。壓得很密的老冰幾乎沒有氣泡，會吸收紅光，所以看起來是藍的。',
 volcano:'熔岩流進海裡會瞬間炸出大片蒸氣，同時長出新的陸地。基拉韋厄過去幾十年就這樣讓夏威夷變大。',
 atoll:'火山島下沉、珊瑚繼續往上長，就圍成一圈環礁。貝里斯大藍洞寬約三百公尺、深約一百二十五公尺，原本是乾的石灰岩洞。'
};
function createExplore(W,P,WON,c){
'use strict';
const T=THREE,S=W.scene,G=c.G,save=c.save,U=W.U,$=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},rand=(a,b)=>a+Math.random()*(b-a),mix=(a,b,t)=>a+(b-a)*t;
const w0=save.won=save.won||{};for(const k of['seen','open','relic','met','tour','pity'])w0[k]=w0[k]||{};w0.chest=w0.chest||0;w0.dist=w0.dist||0;
const tv=new T.Vector3(),tv2=new T.Vector3();
const TIER=[{n:'漂流木箱',c:'#c8a071',coin:[260,620],xp:60},{n:'銅釘寶箱',c:'#7fd0c4',coin:[700,1600],xp:160},{n:'王室金箱',c:'#f2c65a',coin:[2200,4800],xp:420}];

/* ---------- 樣式 ---------- */
const css=document.createElement('style');css.textContent=`
.wxp{--ink:#0a1a22;--deep:rgba(8,24,32,.94);--brass:#e3b968;--sea:#74d3cb;--line:rgba(227,185,104,.28);--dim:rgba(232,240,240,.72);color:#eef3f0;font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif}
.wxp[hidden]{display:none!important}body.wxQuiet>*:not(#c):not(.wxp):not(#toast):not(#fade):not(script):not(style){visibility:hidden!important}
.wxp h2,.wxp h3,.wxs{font-family:"Noto Serif TC","Songti TC","PMingLiU",serif;font-weight:700;letter-spacing:.06em}
#wxNav{pointer-events:auto;display:flex;align-items:center;gap:9px;min-height:44px;padding:5px 14px 5px 7px;border-radius:24px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(14,38,48,.82),rgba(6,20,27,.82));box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);color:#eef3f0;font-size:14px;white-space:nowrap;touch-action:manipulation}
#wxNav svg{width:32px;height:32px;flex:none}#wxNav b{font-weight:700}#wxNav small{color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums;margin-left:2px}
#wxAct{order:-1;pointer-events:auto;min-height:52px;padding:0 22px;border-radius:18px;border:1px solid rgba(255,226,160,.7);background:linear-gradient(180deg,#f0cb7c,#bd8a35);color:#2a1a05;font-size:17px;font-weight:800;box-shadow:0 8px 24px rgba(0,0,0,.45),0 0 26px rgba(240,200,110,.45);white-space:nowrap;animation:wxpulse 2.2s ease-in-out infinite;touch-action:manipulation}
@keyframes wxpulse{50%{box-shadow:0 8px 24px rgba(0,0,0,.45),0 0 44px rgba(255,214,120,.85)}}
#wxCard{position:fixed;z-index:130;inset:0;display:flex;flex-direction:column;justify-content:flex-end;pointer-events:none;opacity:0;transition:opacity .9s}
#wxCard.on{opacity:1}#wxCard:before,#wxCard:after{content:"";position:absolute;left:0;right:0;height:0;background:#000;transition:height 1s cubic-bezier(.2,.7,.2,1)}#wxCard:before{top:0}#wxCard:after{bottom:0}#wxCard.on:before,#wxCard.on:after{height:8vh}
#wxCard .in{position:relative;z-index:1;padding:34px max(22px,env(safe-area-inset-left)) calc(9vh + 20px);background:linear-gradient(0deg,rgba(3,12,17,.86),rgba(3,12,17,.52) 60%,transparent);text-shadow:0 2px 14px rgba(0,0,0,.7)}
#wxCard .k{color:var(--brass);font-size:13px;letter-spacing:.3em}#wxCard h2{margin:6px 0 4px;font-size:clamp(34px,10vw,60px);line-height:1.12;white-space:nowrap}
#wxCard p{margin:0;max-width:36em;font-size:15px;line-height:1.75;color:#dfe9e7;text-wrap:pretty}#wxCard .r{color:var(--sea);font-size:14px;margin:0 0 8px}
#wxCard .bt{display:flex;gap:10px;margin-top:16px;pointer-events:auto}
.wxb{min-height:46px;padding:0 18px;border-radius:23px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:#f1f5f2;font-size:15px;font-weight:700;white-space:nowrap;touch-action:manipulation}.wxb.p{background:linear-gradient(180deg,#ecc777,#c08d39);color:#2a1a05;border-color:rgba(255,230,170,.7)}.wxb:active{transform:scale(.97)}.wxb:disabled{opacity:.45}
#wxAtlas{position:fixed;z-index:140;inset:0;display:flex;flex-direction:column;background:radial-gradient(120% 80% at 50% 0,#123b48 0,#0a2029 46%,#06141b 100%)}
#wxAtlas header{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 8px}#wxAtlas header h2{margin:0;font-size:22px;flex:1;white-space:nowrap}
#wxAtlas .x{width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:rgba(255,255,255,.06);color:#fff;font-size:22px}
#wxAtlas nav{display:flex;gap:6px;padding:0 14px 8px}#wxAtlas nav button{flex:1;min-height:44px;border-radius:12px;border:1px solid transparent;background:rgba(255,255,255,.05);color:var(--dim);font-size:15px;font-weight:700;white-space:nowrap}#wxAtlas nav button.on{border-color:var(--line);background:rgba(227,185,104,.14);color:var(--brass)}
#wxBody{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:4px 14px calc(24px + env(safe-area-inset-bottom,0px))}
.wxmap{width:100%;max-width:640px;display:block;margin:0 auto;border-radius:18px;border:1px solid var(--line);background:#0d3340;box-shadow:inset 0 0 60px rgba(0,0,0,.5),0 10px 30px rgba(0,0,0,.35)}
.wxmap text{font-family:"Noto Serif TC",serif;fill:#f2e7cd;paint-order:stroke;stroke:rgba(5,22,29,.85);stroke-width:5px}.wxmap g[data-w]{cursor:pointer}
.wxd{max-width:640px;margin:12px auto 0;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:linear-gradient(180deg,rgba(20,54,66,.75),rgba(9,28,36,.85));box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.wxd .im{height:clamp(130px,34vw,230px);background-size:cover;background-position:center;position:relative}.wxd .im.lock{filter:grayscale(1) brightness(.35) blur(3px)}
.wxd .tx{padding:14px 16px 16px}.wxd h3{margin:0 0 2px;font-size:22px;white-space:nowrap}.wxd .r{color:var(--sea);font-size:13px}.wxd p{margin:8px 0 0;font-size:14.5px;line-height:1.75;color:#dbe6e4;text-wrap:pretty}.wxd .bt{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.wxst{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:640px;margin:10px auto 0}.wxst div{padding:9px 4px;border-radius:12px;background:rgba(255,255,255,.05);text-align:center;font-size:11.5px;color:var(--dim)}.wxst b{display:block;font-size:21px;color:var(--brass);font-variant-numeric:tabular-nums}
.wxg{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;max-width:640px;margin:4px auto 0}.wxg button{position:relative;aspect-ratio:1/1.18;padding:4px;border-radius:14px;border:1px solid var(--line);background:radial-gradient(circle at 50% 38%,rgba(227,185,104,.22),rgba(6,20,27,.5) 68%);color:#efe6d0;font-size:12.5px;overflow:hidden}.wxg button.on{border-color:var(--brass);box-shadow:0 0 0 1px var(--brass)}.wxg img{width:100%;aspect-ratio:1;object-fit:contain;display:block}.wxg .no img{filter:brightness(0) opacity(.42)}.wxg span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wxLoot{position:fixed;z-index:135;left:0;right:0;bottom:0;padding:70px 20px calc(24px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(4,13,18,.95) 55%,transparent);text-align:center;opacity:0;transform:translateY(24px);transition:.55s}
#wxLoot.on{opacity:1;transform:none}#wxLoot .k{font-size:13px;letter-spacing:.22em;color:var(--brass)}#wxLoot h2{margin:4px 0;font-size:clamp(26px,7.4vw,40px);white-space:nowrap}#wxLoot p{margin:6px auto 0;max-width:32em;font-size:14.5px;line-height:1.75;color:#dfe8e6;text-wrap:pretty}#wxLoot small{color:var(--dim);font-size:12px;display:block;margin-top:6px}#wxLoot .g{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:12px}#wxLoot .g i{font-style:normal;padding:7px 13px;border-radius:16px;background:rgba(227,185,104,.16);border:1px solid var(--line);font-size:15px;font-weight:700}
#wxTour{position:fixed;z-index:131;right:max(14px,env(safe-area-inset-right));bottom:calc(18px + env(safe-area-inset-bottom,0px))}
body.wxTouring>*:not(#c):not(#wxTour):not(#toast):not(#fade):not(script):not(style){visibility:hidden!important}body.wxTouring #wxTour,body.wxTouring #wxTour *{visibility:visible!important}
@media(min-width:900px) and (min-height:601px){#wxAtlas header,#wxAtlas nav,#wxBody{width:min(1240px,100%);margin-inline:auto;box-sizing:border-box}#wxAtlas header{padding-top:22px}#wxAtlas header h2{font-size:30px}#wxBody.map{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:22px;align-items:start}#wxBody.map .wxd{margin-top:0}.wxmap{max-width:min(640px,calc(100vh - 190px))}#wxBody.list{display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;align-items:stretch}#wxBody.list .wxd{margin:0;max-width:none;display:flex;flex-direction:column}#wxBody.list .tx{flex:1;display:flex;flex-direction:column}#wxBody.list .bt{margin-top:auto;padding-top:14px}#wxBody.list .im{height:200px;flex:none}#wxBody.relic{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:22px;align-items:start}#wxBody.relic .wxd{margin:4px 0 0}#wxAtlas button{cursor:pointer}#wxAtlas button:hover{filter:brightness(1.15)}}
body.wxQuiet #wxNav,body.wxQuiet #wxAct,body.sheetOn #wxNav,body.sheetOn #wxAct,body.navOpen #wxNav{display:none!important}
@media(orientation:landscape) and (max-height:600px){#wxBody.list{display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}#wxBody.list .wxd{margin:0;max-width:none;width:100%}#wxBody.list .im{height:120px}#wxBody.relic{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:14px;align-items:start}#wxBody.relic .wxd{margin:4px 0 0}#wxAtlas header{padding-bottom:4px}#wxAtlas header h2{font-size:19px}#wxBody.map{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:14px;align-items:start}#wxBody.map .wxd{margin-top:0}#wxCard h2{font-size:34px}#wxCard .in{padding-bottom:calc(9vh + 8px)}#wxCard p{font-size:13.5px;line-height:1.6}.wxg{grid-template-columns:repeat(4,1fr)}#wxLoot{padding-top:34px}}
@media(prefers-reduced-motion:reduce){#wxAct{animation:none}#wxCard,#wxLoot{transition:none}}`;
document.head.appendChild(css);
const el=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.className='wxp';if(html)e.innerHTML=html;e.hidden=true;document.body.appendChild(e);return e;};
const nav=el('button','wxNav',`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="rgba(4,18,24,.7)" stroke="#e3b968" stroke-opacity=".6"/><g id="wxNeedle"><path d="M20 5l6 15-6-3.4L14 20z" fill="#f0cf8a"/><path d="M20 35l-5-13 5 2.6 5-2.6z" fill="#5e7f86"/></g></svg><span><b></b><small></small></span>`);
const act=el('button','wxAct');document.getElementById('voyageBar').appendChild(nav);document.getElementById('hudDock').prepend(act);const card=el('div','wxCard');const loot=el('div','wxLoot');const atlas=el('div','wxAtlas');const tourBtn=el('button','wxTour');tourBtn.className='wxp wxb p';tourBtn.textContent='結束環景';
const hold=e=>['pointerdown','touchstart','click','wheel'].forEach(k=>e.addEventListener(k,q=>q.stopPropagation(),{passive:true}));[nav,act,card,loot,atlas,tourBtn].forEach(hold);
const persist=()=>c.persist();

/* ---------- 指引：沒有指定目標時，指向最近一處還沒發現的秘境 ---------- */
let target=null,chart='map',pick=null,sailT=0;
const world=w=>{const s=WON.byId[w.id];return[s.w.at[0]+s.dir*w.view[0],s.w.at[1]+s.dir*w.view[1]];};
const usable=w=>w.loc==='sea'?!!save.yacht:!!save.kayak;
function guide(){
  const sea=G.loc==='sea',lake=(G.loc||'lake')==='lake',list=WONDERS.filter(w=>(w.loc==='sea')===sea&&(sea||lake));if(!list.length)return null;
  if(target&&list.some(w=>w.id===target))return WONDERS.find(w=>w.id===target);
  let b=null,bd=1e9;for(const w of list)if(!w0.seen[w.id]){const p=world(w),d=Math.hypot(p[0]-G.base.x,p[1]-G.base.z);if(d<bd){bd=d;b=w;}}return b;
}
let navAt=0;
function drawNav(t){
  if(t<navAt)return;navAt=t+.12;const show=G.voyaging&&G.state==='idle'&&(G.loc==='sea'||SPOTS[G.spot].kayak);const w=show?guide():null;if(!w){nav.hidden=true;return;}
  const p=world(w),dx=p[0]-G.base.x,dz=p[1]-G.base.z,d=Math.hypot(dx,dz);if(d<46&&w0.seen[w.id]){if(target===w.id){target=null;G.autoSail=null;}nav.hidden=true;return;}
  nav.hidden=false;const a=Math.atan2(-dx,-dz)-G.head;nav.querySelector('#wxNeedle').setAttribute('transform',`rotate(${(-a*180/Math.PI).toFixed(0)} 20 20)`);
  nav.querySelector('b').textContent=w0.seen[w.id]||target===w.id?w.name:'未知的景象';nav.querySelector('small').textContent=(d>950?(d/1000).toFixed(1)+' km':d<60?'就在眼前':Math.round(d/10)*10+' m')+(G.autoSail?'　自動巡航':'')+(site_(w));
}
function site_(w){const s=WON.byId[w.id];return s&&s.st.near&&s.dist<430&&!WON.ready(s)?'　景色下載中':'';}
nav.addEventListener('click',()=>{c.Snd.click?.();openAtlas('map');});
/* 自動巡航：先規劃整條航線（src/route.js）再出發，繞過島和礁石；碰搖桿就交還給玩家 */
let chartMap=null,chartAsk=0,course=null;const bumps=[];
function loadChart(){if(chartMap||chartAsk)return;chartAsk=1;(window.__NET?window.__NET.json('models/wonders/chart.json'):fetch('models/wonders/chart.json').then(r=>r.json())).then(d=>{chartMap=decodeChart(d);course=null;},()=>{chartAsk=0;});}
/* 湖裡的倒木、樹枝、露出水面的石頭：和船身碰撞用同一批外框，航線才不會往樹枝裡開（以前獨木舟會卡在浮萍灣旁的倒木上） */
let solid=null,solidN=-1;
function solids(){const B=W.fishingPhysics?.boxes||[];if(solid&&solidN===B.length)return solid;solidN=B.length;return solid=B.filter(b=>!b.frame&&b.min&&!/睡蓮葉|船體|^岸$/.test(b.label||'')&&b.max.y>-.25&&b.min.y<1.2&&b.max.x-b.min.x<40).map(b=>[b.min.x,b.min.z,b.max.x,b.max.z]);}
function clearWater(x,z){
  let r=WON.siteAt(x,z)?WON.room(x,z):chartMap&&G.loc==='sea'?chartMap.clear(x,z):30;
  if(c.water)r=Math.min(r,c.water(x,z));
  if(G.loc!=='sea'&&r>0)for(const b of solids()){const dx=Math.max(b[0]-x,0,x-b[2]),dz=Math.max(b[1]-z,0,z-b[3]);if(dx<r+.5&&dz<r+.5)r=Math.min(r,Math.hypot(dx,dz)-.45);}
  for(const q of bumps)r=Math.min(r,Math.hypot(x-q.x,z-q.z)-q.r);                 // 剛剛撞過的地方
  return r;
}
const nearWater=(x,z)=>clearWater(x,z)+.95;   // 獨木舟窄、慢，枝條旁邊半公尺也過得去，不必像遊艇那樣老遠就煞車
function plan(w){
  const p=world(w),r=planRoute({x:G.base.x,z:G.base.z},{x:p[0],z:p[1]},clearWater,{cell:G.loc==='sea'?4:2,margin:G.loc==='sea'?280:70,need:G.loc==='sea'?2.6:1.5})||(G.loc!=='sea'?planRoute({x:G.base.x,z:G.base.z},{x:p[0],z:p[1]},clearWater,{cell:1.4,margin:40,need:.8}):null);   // 倒木中間只剩一條獨木舟寬的縫，用細一點的格子再找一次
  return course=r?Object.assign(r,{id:w.id,full:!!chartMap,map:!!WON.byId[w.id].map,x:G.base.x,z:G.base.z,still:0,tries:course?.id===w.id?course.tries:0}):null;
}
function autopilot(KY,dt){
  if(!G.autoSail){course=null;return null;}const w=WONDERS.find(q=>q.id===G.autoSail);if(!w||Math.abs(KY.thr)>.12||Math.abs(KY.turn)>.12||G.state!=='idle'){G.autoSail=course=null;bumps.length=0;return null;}
  const p=world(w),d=Math.hypot(p[0]-G.base.x,p[1]-G.base.z),stop=G.loc==='sea'?14:7;if(d<stop){G.autoSail=course=null;bumps.length=0;c.toast('⚓ 抵達'+w.name,'good',2400);return{thr:0,turn:0};}
  // 景色還在下載：在外海放慢等它，不要開到一片空海面
  const site=WON.byId[w.id];if(site&&!WON.ready(site)&&site.dist<230)return{thr:0,turn:0};
  if(G.loc==='sea')loadChart();
  if(!course||course.id!==w.id||course.full!==!!chartMap||course.map!==!!site.map||course.off>26){if(!plan(w)){G.autoSail=null;c.toast('找不到能通過的航線，請先手動開到開闊的海面','warn',3200);return{thr:0,turn:0};}}
  const v=G.boatV||0,o=steerRoute(course,G.base,G.head,v,G.loc==='sea'?clearWater:nearWater);
  // 四秒沒前進：把這個位置記成障礙，倒退一點重新找路
  course.still+=dt;if(Math.hypot(G.base.x-course.x,G.base.z-course.z)>(G.loc==='sea'?3:.8)){course.x=G.base.x;course.z=G.base.z;course.still=0;}
  if(course.back>0){course.back-=dt;return{thr:-.6,turn:0};}
  if(course.still>4){   // 獨木舟起步四秒只走得了三公尺，用快艇的標準會被當成卡住
   const n=(course.tries||0)+1;bumps.push({x:G.base.x-Math.sin(G.head)*4.5,z:G.base.z-Math.cos(G.head)*4.5,r:3});if(bumps.length>8)bumps.shift();plan(w);if(!course||n>6){G.autoSail=course=null;bumps.length=0;c.toast('這裡太窄，請手動開一段再繼續','warn',3000);return{thr:0,turn:0};}course.tries=n;course.back=1.6;}
  return o;
}

/* ---------- 發現 ---------- */
let cardT=0,cardFor='';
/* 主畫面按鈕要不要收起來：只由這裡決定（發現卡、開箱、海圖任何一個開著就收） */
const quiet=()=>document.body.classList.toggle('wxQuiet',!!(cardT>0||show||!atlas.hidden));
const thumb=id=>'models/wonders/view/'+id+'.webp';
function discover(w){
  w0.seen[w.id]=Date.now();persist();const n=Object.keys(w0.seen).length;c.addXP(300);save.coins+=1200;c.setCoins();
  card.innerHTML=`<div class="in"><div class="k">發現秘境　${n} / ${WONDERS.length}</div><h2>${w.name}</h2><div class="r">靈感來自　${w.real}</div><p>${WONDER_FACT[w.id]}</p><div class="bt"><button class="wxb p" data-k="tour">環景欣賞</button><button class="wxb" data-k="ok">繼續航行</button></div></div>`;
  card.hidden=false;requestAnimationFrame(()=>{if(cardT>0)card.classList.add('on');});cardT=16;cardFor=w.id;quiet();c.Snd.fanfare?c.Snd.fanfare():c.Snd.coin();
  setTimeout(()=>c.toast('🧭 新秘境　🪙1200　經驗 +300','good',2600),900);if(target===w.id){target=null;}
}
function closeCard(){cardT=0;card.classList.remove('on');quiet();setTimeout(()=>{if(!cardT)card.hidden=true;},900);}
card.addEventListener('click',e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;const s=WON.near();closeCard();if(k==='tour'&&s)startTour(s);});

/* ---------- 環景：鏡頭離開船，沿著預先排好的路線慢慢飛 ---------- */
const PATHS={ // 局部座標：[x,y,z, 看向 x,y,z]
 cave:[[-1,2.3,16,-3,4,-20],[-1,2.4,2,-5,4.4,-32],[-4,3.0,-18,-14,6,-50],[-15,5.5,-40,-10,7,-70],[-7,2.4,-74,4,3.4,-100],[6,2.0,-98,20,3.5,-124],[20,3.4,-126,29,10,-152],[23,6.4,-141,33,8,-153],[32,5,-135,27,17,-155]],
 arch:[[120,7,-120,66,14,0],[78,9,-62,66,15,20],[66,8,-4,60,10,60],[40,18,62,120,16,10],[158,26,58,90,18,-10],[196,34,-60,60,14,0]],
 grotto:[[4,3,86,0,5,30],[0,2.2,46,-1,2.4,0],[0,2.0,18,-1,3,-20],[0,2.0,7,-4,3,-24],[.2,2.2,0,-9,3.2,-24],[5,3.3,-10,-16,3,-22],[-4,4.6,-20,10,2,6],[-14,3.0,-10,6,4,-30]],
 karst:[[58,8,-226,48,26,-130],[52,6,-168,26,24,-60],[23,6,-112,8,20,-20],[15,6,-76,-10,20,10],[10,7,-42,-60,30,10],[-22,14,-8,60,30,-70],[-46,62,42,50,30,-70],[14,96,122,8,20,-60]],
 basalt:[[60,9,86,0,12,20],[18,6,64,-4,9,0],[-4,3.4,40,-6,7,-24],[-6,3.2,8,-6,6,-30],[-5,3.4,0,9,5,-4],[-5,3.6,6,-2,6,48],[-4,4.2,34,0,8,80],[-3,8,68,-24,14,60],[-46,16,84,10,14,0],[-104,20,66,0,14,-4]],
 fjord:[[20,8,238,6,60,60],[4,14,130,-40,70,-10],[-20,40,40,40,80,-60],[14,62,-50,-10,60,-240],[8,30,-150,8,70,-310],[26,96,-60,-20,20,160]],
 berg:[[40,6,140,-10,14,-20],[-2,5,46,-10,12,-30],[-8,4,6,-10,8,-60],[-6,5,-40,-20,14,-110],[-16,9,-72,-90,14,-60],[-42,18,-82,-60,10,0],[-60,30,-42,20,8,10],[-66,46,40,10,8,-10],[10,34,120,14,8,-20]],
 volcano:[[150,8,250,60,60,60],[96,10,214,78,8,150],[30,26,206,40,60,60],[-70,70,170,0,110,0],[-60,150,70,0,112,0],[70,170,80,0,100,0]],
 atoll:[[40,10,-206,28,0,-22],[28,34,-110,28,-6,-22],[70,16,-40,130,4,60],[120,7,34,170,4,90],[40,64,110,20,-4,-20],[-60,22,-60,-92,6,-122]]};
let tour=null;const curveA=new T.CatmullRomCurve3(),curveB=new T.CatmullRomCurve3();
function startTour(s){
  if(tour||G.state!=='idle')return;const p=PATHS[s.w.id];if(!p||!WON.ready(s)){c.toast('景色還在載入，稍等一下再試','warn',2000);return;}
  const d=s.dir,ax=s.w.at[0],az=s.w.at[1];curveA.points=p.map(q=>new T.Vector3(ax+d*q[0],q[1],az+d*q[2]));curveB.points=p.map(q=>new T.Vector3(ax+d*q[3],q[4],az+d*q[5]));
  curveA.curveType=curveB.curveType='centripetal';const helm=G.voyaging;c.voyageStop();tour={s,t:0,dur:p.length*6.2,helm};document.body.classList.add('wxTouring');tourBtn.hidden=false;
  const cam=W.camera,q=new T.Quaternion(),m=new T.Matrix4();
  c.pan(true,dt=>{tour.t+=dt;const k=clamp(tour.t/tour.dur,0,1),e=k*k*(3-2*k)*.35+k*.65;curveA.getPoint(e,tv);curveB.getPoint(e,tv2);tv.y=Math.max(tv.y+Math.sin(tour.t*.5)*.12,W.swell(tv.x,tv.z,G.t)+.7);
    WON.view=tv;cam.parent.updateWorldMatrix(true,false);cam.position.copy(tv);cam.parent.worldToLocal(cam.position);m.lookAt(tv,tv2,new T.Vector3(0,1,0));q.setFromRotationMatrix(m);const pq=cam.parent.getWorldQuaternion(new T.Quaternion()).invert();cam.quaternion.copy(pq.multiply(q));cam.updateWorldMatrix(true,false);
    if(k>=1)endTour();});
}
function endTour(){if(!tour)return;const id=tour.s.w.id,helm=tour.helm;if(tour.t>8){w0.tour[id]=(w0.tour[id]||0)+1;persist();window.__STORY?.onTour?.(id);}tour=null;WON.view=null;document.body.classList.remove('wxTouring');tourBtn.hidden=true;c.pan(false);W.camera.position.set(0,0,0);if(helm)c.startVoyage();}
tourBtn.addEventListener('click',endTour);

/* ---------- 寶箱 ---------- */
let chestSrc=null,chestAsk=0;const chests=[];
function loadChest(){if(chestSrc||chestAsk)return;chestAsk=1;new T.GLTFLoader().load('item_treasure_chest.glb',g=>{chestSrc=g.scene;},undefined,()=>{chestAsk=0;});}
const glowMat=new T.SpriteMaterial({map:(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,240,190,1)');r.addColorStop(.18,'rgba(255,214,120,.55)');r.addColorStop(1,'rgba(255,190,80,0)');g.fillStyle=r;g.fillRect(0,0,128,128);g.strokeStyle='rgba(255,246,214,.16)';for(let i=0;i<4;i++){g.lineWidth=i%2?1:2;g.beginPath();const a=i*Math.PI/4;g.moveTo(64-Math.cos(a)*(i%2?30:60),64-Math.sin(a)*(i%2?30:60));g.lineTo(64+Math.cos(a)*(i%2?30:60),64+Math.sin(a)*(i%2?30:60));g.stroke();}return new T.CanvasTexture(cv);})(),blending:T.AdditiveBlending,transparent:true,depthWrite:false});
/* 每個秘境同時最多兩個：開完之後遊戲時間隔一天（約 40 秒一小時）再長出新的；第一次造訪一定有一個 */
function stock(s){
  if(!s.data||!s.map)return;const id=s.w.id,have=chests.filter(q=>q.w===id).length,open=w0.open[id]||(w0.open[id]={n:0,at:-99});const day=G.hour+24*(save.dayN||0);void day;
  const now=Date.now(),wait=open.n===0?0:9*60*1000;if(have>=2||now-(open.at>0?open.at:0)<wait*(have?1.6:1))return;
  const L=s.data.ledge||[],D=s.data.drift||[];const useLedge=L.length>2&&Math.random()<.72;const pool=useLedge?L:D;for(let k=0;k<12;k++){const p=pool[Math.floor(Math.random()*pool.length)];if(!p)return;
    const x=s.w.at[0]+s.dir*p[0],z=s.w.at[1]+s.dir*p[p.length-1];if(chests.some(q=>Math.hypot(q.x-x,q.z-z)<26))continue;
    const r=Math.random(),lucky=(w0.pity[id]||0)>=2?.2:0,tier=r<.13+lucky?2:r<.45+lucky?1:0;chests.push(makeChest(s,x,useLedge?p[1]:null,z,tier));return;}
}
function makeChest(s,x,y,z,tier){
  const g=new T.Group();g.position.set(x,y??0,z);g.rotation.order='YXZ';g.rotation.y=Math.random()*6.28;S.add(g);const q={w:s.w.id,x,y,z,tier,g,float:y===null,lid:null,open:0,t:Math.random()*6,halo:new T.Sprite(glowMat.clone())};q.halo.material.color.set(TIER[tier].c);q.halo.renderOrder=5;g.add(q.halo);q.halo.position.y=.9;return q;}
function dressChest(q){
  if(q.body||!chestSrc)return;const o=chestSrc.clone(true);o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),z=b.getSize(new T.Vector3());const k=[.95,1.05,1.25][q.tier]/Math.max(z.x,z.z);o.scale.multiplyScalar(k);o.position.y=-b.min.y*k-.06;
  o.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;m.receiveShadow=true;m.renderOrder=-3;m.material=m.material.clone();m.material.envMapIntensity=.9;if(q.tier===2)m.material.color.setRGB(1.35,1.12,.62);else if(q.tier===0)m.material.color.setRGB(.82,.74,.64);});
  const lid=o.getObjectByName('treasure_chest_lid');q.lid=lid;q.lid0=lid?lid.rotation.x:0;const lock=o.getObjectByName('treasure_chest_lock');q.lock=lock;if(lid&&lock&&lock.parent!==lid){}
  q.body=o;q.g.add(o);
}
function drop(q){S.remove(q.g);q.g.traverse(m=>{if(m.isMesh&&m.material)m.material.dispose();});const i=chests.indexOf(q);if(i>=0)chests.splice(i,1);}
/* 開箱演出：鏡頭轉向寶箱 → 鎖頭落下、箱蓋掀開、金光湧出 → 密寶升到眼前旋轉 */
let show=null,lootT=0;
function openChest(q){
  if(show||G.state!=='idle')return;G.autoSail=null;const helm=G.voyaging;c.voyageStop();show={q,t:0,item:null,given:false,helm};act.hidden=true;quiet();c.sound?.('w_chest');c.vib([30,60,30]);
  c.pan(true,dt=>stage(dt));
}
const burst=(()=>{const N=160,p=new Float32Array(N*3),v=new Float32Array(N*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const m=new T.Points(g,new T.PointsMaterial({map:glowMat.map,size:.10,color:0xffd987,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.frustumCulled=false;m.visible=false;m.renderOrder=6;S.add(m);let life=0;
  return{fire(o){life=2.6;m.visible=true;for(let i=0;i<N;i++){p.set([o.x+rand(-.25,.25),o.y+.4,o.z+rand(-.2,.2)],i*3);const a=rand(0,6.28),s=rand(.2,1.5);v.set([Math.cos(a)*s,rand(1.6,4.6),Math.sin(a)*s],i*3);}},tick(dt){if(life<=0)return;life-=dt;for(let i=0;i<N;i++){v[i*3+1]-=4.2*dt;for(let k=0;k<3;k++)p[i*3+k]+=v[i*3+k]*dt;}g.attributes.position.needsUpdate=true;m.material.opacity=clamp(life/1.4,0,1);if(life<=0)m.visible=false;}};})();
function stage(dt){
  const s=show;if(!s)return;s.t+=dt;const q=s.q,cam=W.camera,o=q.g.position;
  if(!s.eye){const dx=G.base.x-o.x,dz=G.base.z-o.z,d=Math.hypot(dx,dz)||1;let best=[dx/d,dz/d],bv=-1;for(let k=0;k<16;k++){const a=Math.atan2(dx,dz)+(k%2?1:-1)*Math.ceil(k/2)*.32,x=Math.sin(a),z=Math.cos(a);const f=Math.min(3.2,WON.sd(o.x+x*3.1,o.z+z*3.1)+2)-Math.ceil(k/2)*.18;if(f>bv){bv=f;best=[x,z];}}s.dir=best;s.eye=new T.Vector3();cam.getWorldPosition(s.eye);s.q0=cam.getWorldQuaternion(new T.Quaternion());q.g.rotation.y=Math.atan2(best[0],best[1])+(s.flip||0);q.g.rotation.x=q.g.rotation.z=0;}
  const e=sstep(0,1.5,s.t),near=mix(3.3,2.75,sstep(1.5,5,s.t)),top=Math.max(o.y+1.45,W.swell(o.x,o.z,G.t)+1.1);tv.set(o.x+s.dir[0]*near,top,o.z+s.dir[1]*near);tv.lerpVectors(s.eye,tv,e);
  const m=new T.Matrix4().lookAt(tv,tv2.set(o.x,o.y+.62+.35*sstep(2.6,4,s.t),o.z),new T.Vector3(0,1,0)),want=new T.Quaternion().setFromRotationMatrix(m),qq=s.q0.clone().slerp(want,e);
  cam.parent.updateWorldMatrix(true,false);cam.position.copy(tv);cam.parent.worldToLocal(cam.position);cam.quaternion.copy(cam.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(qq));cam.updateWorldMatrix(true,false);
  if(q.lock)q.lock.position.y-=s.t>1.45&&s.t<1.9?dt*.5:0;if(q.lock&&s.t>1.9)q.lock.visible=false;
  const l=sstep(1.7,2.7,s.t);if(q.lid)q.lid.rotation.x=q.lid0-l*1.75;q.halo.material.opacity=mix(.5,1,l);q.halo.scale.setScalar(mix(1.2,4.2,l)*(1-.55*sstep(3.6,5,s.t)));q.halo.position.y=.55;
  if(!s.fired&&s.t>1.95){s.fired=true;burst.fire(o);c.Snd.coin();c.vib(40);s.gain=roll(q);if(s.gain.relic)loadRelic(s.gain.relic,s);}
  if(s.item){s.item.visible=true;const k=sstep(2.5,4.2,s.t);s.item.position.set(o.x,o.y+.35+k*.62,o.z);s.item.scale.setScalar(.12+.88*k);s.item.rotation.y=s.t*.9;}
  if(!s.given&&s.t>3.1){s.given=true;reveal(s.gain,q);}
}
function loadRelic(w,s){const r=RELICS[w];new T.GLTFLoader().load(r.src,g=>{if(show!==s)return;const o=g.scene.clone(true),i=new T.Group(),h=new T.Group();o.rotation.set(...(r.fix||[0,0,0]));i.add(o);i.updateMatrixWorld(true);const b=new T.Box3().setFromObject(i),z=b.getSize(new T.Vector3()),k=b.getCenter(new T.Vector3()),f=.62/Math.max(z.x,z.y,z.z);o.position.sub(k);i.scale.setScalar(f);h.add(i);o.traverse(m=>{if(m.isMesh){m.frustumCulled=false;m.renderOrder=-2;m.material.envMapIntensity=1.25;if(r.dark){m.material=m.material.clone();m.material.color.set(0x5a4c42);m.material.metalness=.75;m.material.roughness=.45;}}});const lt=new T.Vector3();void lt;S.add(h);h.visible=false;s.item=h;});}
/* 獎勵：先決定，再存檔，最後才演出，關掉遊戲也不會漏發 */
function roll(q){
  const t=TIER[q.tier],w=q.w,first=!w0.relic[w],pity=w0.pity[w]||0,chance=[.10,.24,.55][q.tier]+(pity>=2?1:pity*.12);const gain={tier:q.tier,coins:Math.round(rand(...t.coin)/10)*10,xp:t.xp,mat:{},relic:null,dup:false};
  if(Math.random()<chance){gain.relic=w;gain.dup=!first;w0.relic[w]=(w0.relic[w]||0)+1;w0.pity[w]=0;if(gain.dup)gain.coins+=1500;}else w0.pity[w]=pity+1;
  const m=save.mat=save.mat||{};const add=(k,n)=>{if(n>0){m[k]=(m[k]||0)+n;gain.mat[k]=n;}};add('scale',Math.floor(rand(1,4+q.tier*4)));add('bone',Math.floor(rand(0,3+q.tier*3)));if(q.tier||Math.random()<.2)add('pearl',q.tier+(Math.random()<.4?1:0));
  save.coins+=gain.coins;c.addXP(gain.xp);w0.chest++;const o=w0.open[w]||(w0.open[w]={n:0});o.n++;o.at=Date.now();w0.gold=(w0.gold||0)+(q.tier===2?1:0);
  const all=Object.keys(RELICS).every(k=>w0.relic[k]);if(all&&!w0.full){w0.full=1;gain.full=true;save.coins+=30000;}
  persist();c.setCoins();return gain;
}
function reveal(g,q){
  const r=g.relic&&RELICS[g.relic],N={scale:'魚鱗',bone:'魚骨',pearl:'珍珠'};
  loot.innerHTML=(r?`<div class="k">${g.dup?'再次尋獲':'獲得古代密寶　'+Object.keys(w0.relic).length+' / 9'}</div><h2>${r.name}</h2><small>${r.era}</small><p>${r.text}</p><small>${r.from}</small>`:`<div class="k">打開了</div><h2 style="color:${TIER[g.tier].c}">${TIER[g.tier].n}</h2><p>${(w0.pity[q.w]||0)>=2?'箱底刻著一行小字：下一個，不會讓你空手而回。':'這一帶還藏著一件古代密寶。'}</p>`)
    +`<div class="g"><i>🪙 ${g.coins.toLocaleString()}</i><i>經驗 +${g.xp}</i>${Object.entries(g.mat).map(([k,n])=>`<i>${N[k]} ×${n}</i>`).join('')}</div>${g.full?'<p style="color:#f2c65a">九件密寶全部集齊！獲得 🪙 30,000</p>':''}<div class="g"><button class="wxb p" data-k="ok">收下</button></div>`;
  loot.hidden=false;requestAnimationFrame(()=>loot.classList.add('on'));if(r)c.Snd.fanfare?.();lootT=1;
}
function endShow(){if(!show)return;const s=show;window.__STORY?.onChest?.(s.q.w);show=null;lootT=0;loot.classList.remove('on');setTimeout(()=>{if(!show)loot.hidden=true;},600);if(s.item)S.remove(s.item);drop(s.q);c.pan(false);W.camera.position.set(0,0,0);quiet();if(s.helm)c.startVoyage();}
loot.addEventListener('click',e=>{if(e.target.closest('[data-k]'))endShow();});
let near=null;
act.addEventListener('click',()=>{if(near)openChest(near);});
function treasureNear(){let b=null,bd=150;for(const q of chests){const d=Math.hypot(q.x-G.base.x,q.z-G.base.z);if(d<bd&&d>14){bd=d;b=q;}}if(!b)return null;let x=b.x,z=b.z;const o={x:0,z:0};for(let k=0;k<20&&WON.sd(x,z)<2;k++){WON.slope(x,z,o);x+=o.x*.8;z+=o.z*.8;}return{x,z};}

/* ---------- 海圖與圖鑑 ---------- */
const MET={turtle:'海龜',guide:'海龜帶路',manta:'鬼蝠魟',mantaLeap:'蝠魟躍海',penguin:'企鵝'};
function met(k){const n=(w0.met[k]||0);w0.met[k]=n+1;persist();if(!n){const m={turtle:'🐢 遇見海龜！放慢船速陪牠游一段，牠可能會帶路',manta:'遇見鬼蝠魟！翼展超過四公尺的溫和巨人',mantaLeap:'蝠魟躍出海面！這一幕很少人見過',penguin:'🐧 冰上有一群企鵝正在看你',guide:null}[k];if(m)c.toast(m,'good',3600);save.coins+=300;c.setCoins();}}
function openAtlas(tab){chart=tab||chart;pick=pick||target||guide()?.id||'arch';if(cardT>0)closeCard();atlas.hidden=false;quiet();render();}
function closeAtlas(){atlas.hidden=true;quiet();}
function mapSVG(){
  const V=2700,sx=x=>(x+1350)/V*1000,sz=z=>(z+1180)/V*1000,seen=w=>!!w0.seen[w.id];let h='';
  for(let i=1;i<10;i++)h+=`<path d="M${i*100} 0V1000M0 ${i*100}H1000" stroke="#7fc6c6" stroke-opacity=".07"/>`;
  for(const r of[250,500,750,1000,1250])h+=`<circle cx="${sx(0)}" cy="${sz(0)}" r="${r/V*1000}" fill="none" stroke="#e3b968" stroke-opacity=".13" stroke-dasharray="3 9"/>`;
  h+='<defs><radialGradient id="wxs"><stop offset="0" stop-color="#5fc9c0" stop-opacity=".42"/><stop offset=".6" stop-color="#2f8a90" stop-opacity=".20"/><stop offset="1" stop-color="#2f8a90" stop-opacity="0"/></radialGradient></defs>';
  for(const w of WONDERS)if(w.loc==='sea')h+=`<ellipse cx="${sx(w.at[0])}" cy="${sz(w.at[1])}" rx="118" ry="96" fill="url(#wxs)"/>`;
  const shape={berg:'M-42 6l14-26 18 12 12-30 20 22 18-8 10 26z',fjord:'M-62-40h36l-6 40 8 44h-44zM62-40H26l6 40-8 44h44z',volcano:'M-46 26C-30-4-12-30-8-34h16c4 4 22 30 38 60-24 10-70 10-92 0z',atoll:'M0-44c30 0 48 20 46 44s-22 42-48 40-44-20-44-42S-28-44 0-44zm0 14c-18 0-30 12-30 30s12 28 30 28 31-10 31-28-13-30-31-30z',karst:'M-50 10l8-22 8 22zM-26-8l9-28 9 28zM4 16l10-34 10 34zM30-6l8-24 9 24zM-12 34l8-20 8 20zM26 36l8-20 8 20z',arch:'M-50 14v-22h66c16 0 24 8 24 22H26c0-8-5-12-12-12S2 6 2 14zM46 14l5-26 5 26z',grotto:'M-30 14c0-22 14-32 30-32s30 10 30 32H10c0-8-4-12-10-12S-10 6-10 14z',basalt:'M-32 16v-24h9v-9h9v-7h9v6h9v-8h9v9h9v8h9v25z'};
  for(const w of WONDERS){if(w.loc!=='sea')continue;const x=sx(w.at[0]),y=sz(w.at[1]),on=pick===w.id,k=seen(w);h+=`<g data-w="${w.id}" transform="translate(${x} ${y})"><circle r="62" fill="${on?'rgba(227,185,104,.20)':'rgba(0,0,0,0)'}" stroke="${on?'#e3b968':'none'}" stroke-width="3"/><path d="${shape[w.id]}" fill-rule="evenodd" fill="${k?'#e9d6a6':'#4d7780'}" stroke="${k?'#6d5426':'#2a4c55'}" stroke-width="3" stroke-linejoin="round"/><text y="82" text-anchor="middle" font-size="32">${k?w.name:'？？？'}</text></g>`;}
  const atSea=G.loc==='sea',bx=sx(clamp(G.base.x,-1330,1330)),by=sz(clamp(G.base.z,-1160,1500));h+=`<path d="M${sx(0)-9} ${sz(0)}h18M${sx(0)} ${sz(0)-9}v18" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>`;
  if(atSea){for(const q of chests)if(q.known)h+=`<circle cx="${sx(q.x)}" cy="${sz(q.z)}" r="8" fill="#f2c65a"/>`;h+=`<g transform="translate(${bx} ${by}) rotate(${-G.head*180/Math.PI})"><circle r="25" fill="rgba(116,211,203,.22)"/><path d="M0-22L13 16 0 8-13 16z" fill="#74d3cb" stroke="#04222a" stroke-width="3"/></g>`;}
  h+=`<g transform="translate(905 100)"><circle r="54" fill="rgba(4,20,27,.55)" stroke="#e3b968" stroke-opacity=".5"/><path d="M0-44L10 0 0 44-10 0z" fill="#5f8088"/><path d="M0-44L10 0H-10z" fill="#e3b968"/><text y="-56" text-anchor="middle" font-size="30">北</text></g>`;
  return `<svg class="wxmap" viewBox="0 0 1000 1000" role="img" aria-label="秘境海圖">${h}</svg>`;
}
function wonderCard(id){
  const w=WONDERS.find(q=>q.id===id),k=!!w0.seen[id],here=((G.loc==='sea')===(w.loc==='sea')),p=world(w),d=Math.hypot(p[0]-G.base.x,p[1]-G.base.z),own=usable(w),r=w0.relic[id],s=WON.byId[id],inside=here&&s.dist<40&&WON.ready(s);
  const lock=!own?(w.loc==='sea'?'需要漁船才能出海':'需要獨木舟'):'';let b='';
  if(inside)b+=`<button class="wxb p" data-k="tour">環景欣賞</button>`;
  if(k&&own&&!inside)b+=`<button class="wxb p" data-k="go">直接前往</button>`;
  if(own&&here&&!inside)b+=`<button class="wxb${k?'':' p'}" data-k="auto">自動巡航</button><button class="wxb" data-k="mark">${target===id?'取消航標':'設為航標'}</button>`;
  if(own&&!here&&!k)b+=`<button class="wxb p" data-k="depart">${w.loc==='sea'?'出海':'划船出發'}</button>`;
  if(lock)b+=`<button class="wxb" disabled>${lock}</button>`;
  return `<div class="wxd"><div class="im${k?'':' lock'}" style="background-image:url(${thumb(id)})"></div><div class="tx"><h3>${k?w.name:'尚未發現的景象'}</h3><div class="r">${k?w.real+'　'+w.where:w.loc==='sea'?'在海上'+(here?'　距離約 '+(d>950?(d/1000).toFixed(1)+' 公里':Math.round(d/10)*10+' 公尺'):''):'木碼頭西北方的湖岸'}</div><p>${k?WONDER_FACT[id]:'航行紀錄上只寫著一句話：「'+w.scene+'」。'}</p>${k?`<p style="color:var(--dim);font-size:13px">寶箱 ${(w0.open[id]?.n)||0} 個　密寶 ${r?RELICS[id].name:'尚未尋獲'}</p>`:''}<div class="bt">${b}</div></div></div>`;
}
let relicPick=null;
function render(){
  const n=Object.keys(w0.seen).length,r=Object.keys(w0.relic).length;const tabs=[['map','海圖'],['list','秘境'],['relic','密寶']];
  let b='';if(chart==='map')b=mapSVG()+`<div>${wonderCard(pick)}<div class="wxst"><div><b>${n}/${WONDERS.length}</b>秘境</div><div><b>${r}/9</b>密寶</div><div><b>${w0.chest}</b>寶箱</div><div><b>${(w0.dist/1000).toFixed(1)}</b>航行公里</div></div></div>`;
  else if(chart==='list')b=WONDERS.map(w=>wonderCard(w.id)).join('');
  else{relicPick=relicPick||Object.keys(RELICS).find(k=>w0.relic[k])||'cave';const q=RELICS[relicPick],has=w0.relic[relicPick],w=WONDERS.find(v=>v.id===relicPick);b=`<div class="wxg">${Object.entries(RELICS).map(([k,v])=>`<button data-r="${k}" class="${w0.relic[k]?'':'no'}${k===relicPick?' on':''}"><img loading="lazy" src="models/wonders/relic/${v.id}.webp" alt=""><span>${w0.relic[k]?v.name:'？？？'}</span></button>`).join('')}</div><div class="wxd"><div class="tx"><h3>${has?q.name:'尚未尋獲'}</h3><div class="r">${has?q.era+'　×'+has:'藏在'+(w0.seen[relicPick]?w.name:'一處還沒發現的秘境')}</div><p>${has?q.text:'打開那裡的寶箱就有機會找到；連續兩次落空，下一次一定會有。'}</p>${has?`<p style="color:var(--dim);font-size:12.5px">${q.from}</p>`:''}</div></div>`;}
  atlas.innerHTML=`<header><h2>秘境海圖</h2><button class="x" data-k="x" aria-label="關閉">✕</button></header><nav>${tabs.map(([k,l])=>`<button data-t="${k}" class="${chart===k?'on':''}">${l}</button>`).join('')}</nav><div id="wxBody" class="${chart}">${b}</div>`;
  if(chart==='list')[...atlas.querySelectorAll('.wxd')].forEach((e,i)=>e.dataset.id=WONDERS[i].id);
}
atlas.addEventListener('click',e=>{
  const t=e.target.closest('[data-t]'),w=e.target.closest('[data-w]'),r=e.target.closest('[data-r]'),k=e.target.closest('[data-k]')?.dataset.k;const id=e.target.closest('.wxd')?.dataset.id||pick;
  if(t){chart=t.dataset.t;c.Snd.click?.();render();return;}if(w){pick=w.dataset.w;c.Snd.click?.();render();return;}if(r){relicPick=r.dataset.r;render();return;}if(!k)return;
  if(k==='x')closeAtlas();
  else if(k==='mark'){target=target===id?null:id;G.autoSail=null;render();c.toast(target?'航標已設定，跟著羅盤走':'已取消航標','',1800);}
  else if(k==='auto'){target=id;closeAtlas();c.startVoyage();G.autoSail=id;c.toast('自動巡航中，推動搖桿就能接手','',2600);}
  else if(k==='go'){closeAtlas();c.goSpot(SPOTS.findIndex(s=>s.id===id));}
  else if(k==='depart'){target=id;closeAtlas();c.goSpot(SPOTS.findIndex(s=>s.id===(WONDERS.find(q=>q.id===id).loc==='sea'?'blue':'lily')));}
  else if(k==='tour'){const s=WON.byId[id];closeAtlas();startTour(s);}
});

/* ---------- 每幀 ---------- */
let slow=0,lx=null,lz=0;
function update(dt,t){
  if(!atlas.hidden&&G.state!=='idle'&&G.state!=='home')closeAtlas();
  drawNav(t);burst.tick(dt);if(cardT>0&&((cardT-=dt)<=0||WON.near()?.w.id!==cardFor))closeCard();
  if(lx!==null&&G.voyaging){const d=Math.hypot(G.base.x-lx,G.base.z-lz);if(d<3)w0.dist+=d;}lx=G.base.x;lz=G.base.z;
  slow-=dt;const live=G.state==='idle'&&!tour&&!show;
  if(slow<=0){slow=.5;const s=WON.near();
    if(s&&s.dist<75&&s.map&&live){loadChest();if(WON.at(s)&&WON.siteAt(G.base.x,G.base.z)===s&&!w0.seen[s.w.id]&&!cardT&&WON.ready(s)&&(WON.sd(G.base.x,G.base.z)<46||s.dist<6||s.dist>=30))discover(s.w);stock(s);}
    for(const q of chests.slice()){const k=WON.byId[q.w];if(k.dist>420||!k.root.visible)drop(q);}
  }
  near=null;let nd=8.6;
  for(const q of chests){dressChest(q);q.t+=dt;const d=Math.hypot(q.x-G.base.x,q.z-G.base.z);if(d<60)q.known=true;
    if(q.float){const y=W.swell(q.x,q.z,t);q.g.position.y=y-.16;q.g.rotation.x=.07*Math.sin(q.t*1.1);q.g.rotation.z=.09*Math.sin(q.t*.9+1);}
    if(show?.q!==q){const s=(.55+.18*Math.sin(q.t*2.3))*(1+q.tier*.35);q.halo.scale.setScalar(s*2);q.halo.material.opacity=.20+.16*Math.sin(q.t*2.3)+.22*U.uNight.value+.25*(1-WON.shade());}
    if(d<nd){nd=d;near=q;}}
  const can=live&&near&&near.body&&Math.abs(G.boatV||0)<3.5;act.hidden=!can;if(can){const l='打開'+TIER[near.tier].n;if(act.textContent!==l)act.textContent=l;}
}
/* 自動尋路用：開到某處秘境（已經上船才會動） */
function sail(id){target=id;c.startVoyage();G.autoSail=id;}
return{update,autopilot,sail,course:()=>course,openAtlas,closeAtlas,met,treasureNear,startTour,discover,chests,data:w0,busy:()=>!!(tour||show||!atlas.hidden),touring:()=>!!tour,openChest,endShow,endTour,
  stats:()=>({seen:Object.keys(w0.seen).length,relic:Object.keys(w0.relic).length,chest:w0.chest,gold:w0.gold||0,tour:Object.keys(w0.tour).length,km:w0.dist/1000,met:w0.met})};
}
