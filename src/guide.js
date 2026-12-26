/* ===== 自動尋路 =====
   任何任務按「前往」就帶你到該去的地方：沿石板路走到碼頭、上船、換水域、自動巡航到秘境門口，
   需要晚上或清晨才能做的，到了之後問你要不要等。推搖桿就停，隨時能自己接手。
   resolve() 把一件任務翻成「去哪裡、什麼時候、做什麼」，route() 拆成一段一段，update() 一段一段走。 */
/* 離秘境多近算「到了」：自動尋路和劇情進度用同一個標準 */
const GUIDE_NEAR=w=>w.loc==='sea'?42:16;
const GUIDE_HOUR={dawn:5.6,day:11,dusk:17.4,night:21},GUIDE_PER={dawn:'清晨',day:'白天',dusk:'黃昏',night:'入夜'};
/* 這個水域釣得到這種魚嗎（和圖鑑的出沒地點同一套規則） */
function fishLives(sp,s){const L=sp.loc||'lake',loc=s.loc||'lake';return!s.wonder&&(loc===L||(L==='both'&&loc!=='ice')||(loc==='ice'&&!!sp.ice))&&(!sp.spots||sp.spots.includes(s.id));}
/* 一件任務 → {kind:'npc'|'spot'|'wonder'|'water'|'tide'|'home'|'sheet', …, per, rain, say} */
function resolveTask(t,env){
  const P=t.per?{per:[].concat(t.per)}:{},R=t.rain?{rain:1}:{};
  if(t.t==='npc')return{kind:'npc',who:t.who};
  if(/^(see|be|tour|chest)$/.test(t.t))return{kind:'wonder',id:t.id,...P,say:{see:'',be:'',tour:'景色下載好之後，按「環景欣賞」看一圈',chest:'在附近找寶箱，靠近就能打開'}[t.t]};
  if(t.t==='anc')return{kind:'wonder',id:t.at||'volcano',say:'留在這片水域釣魚，注意船底和天空'};
  if(t.t==='moon')return{kind:'spot',id:'moon',per:['night'],say:'夜裡在月光灣釣魚，收集月鱗'};
  if(t.t==='meet')return{kind:'spot',id:'lily',per:['night'],say:'夜裡在濕地釣魚，留意霧裡的影子'};
  if(t.t==='item')return{kind:'spot',id:t.id==='hairpin'?'lily':env.lake,...(t.id==='hairpin'?{per:['night']}:{}),say:'在這裡拋竿，會釣到水裡的東西'};
  if(t.t==='boss')return{kind:'sheet',id:'boss'};
  if(t.t==='scene')return t.id==='mosa'?{kind:'wonder',id:'volcano',out:1,say:'在火山外海下竿，牠出現時按 📷'}:t.id==='lantern'?{kind:'spot',id:'lily',per:['night'],say:'提著燈，等霧裡的她'}:{kind:'spot',id:env.has('blue')?'blue':'reef',per:['day'],say:'等牠們出現，按 📷 拍下來'};
  if(t.t==='perfect'||t.t==='release'||t.t==='weight'||t.t==='count'||t.t==='rare'||t.t==='size')return{kind:'water',say:t.t==='perfect'?'浮標沉下去的瞬間揚竿':''};
  if(t.t==='per')return{kind:'water',...P};
  if(t.t==='night'||t.t==='dawn')return{kind:'water',per:[t.t]};
  if(t.t==='catch'){
    if(t.zone==='tide')return{kind:'tide',say:'退潮時才能下泥灘'};
    if(t.zone)return env.isWonder(t.zone)?{kind:'wonder',id:t.zone,...P,...R,say:'在這片水域下竿'}:{kind:'spot',id:t.zone,...P,...R};
    if(t.loc==='ice')return{kind:'spot',id:'ice',...P};
    if(t.sp){const l=env.where(t.sp);if(l==='tide')return{kind:'tide'};return l.length?{kind:'spot',id:l.includes(env.here)?env.here:l[0],...P,...R}:{kind:'water',...P,...R};}
    if(t.loc==='lake')return{kind:'spot',id:env.lake,...P,...R};
    if(t.loc==='sea')return{kind:'spot',id:'blue',...P,...R};
    return{kind:'water',...P,...R};}
  if(t.t==='ice')return{kind:'spot',id:'ice'};
  return{kind:'water'};
}
/* 目的地 → 一段一段的路。env：home 在小屋、wet 線還在水裡、town 人在村裡走動、spot 現在的釣點、loc、near 就在哪個秘境旁邊 */
function guideRoute(p,env){
  const L=[],to=id=>{if(env.spot!==id||env.voyage){if(env.town||env.home)L.push(['walk','dock']);L.push(['spot',id]);}else if(env.town)L.push(['walk','dock']);};
  if(env.home)L.push(['leave']);if(env.wet)L.push(['reel']);
  if(p.kind==='npc'){if(env.spot!=='dock')L.push(['spot','dock']);L.push(['npc',p.who]);return L;}
  if(p.kind==='sheet'){L.push(['sheet',p.id]);return L;}
  if(p.kind==='tide'){if(env.spot!=='dock')L.push(['spot','dock']);L.push(['tide']);return L;}
  if(p.kind==='spot')to(p.id);
  else if(p.kind==='water'){if(env.town||env.home)L.push(['walk','dock']);}
  else if(p.kind==='wonder'){if(env.near!==p.id){const sea=env.seaWonder(p.id);if(sea?env.loc!=='sea':env.loc!=='lake'||!env.kayak)to(sea?'blue':'lily');L.push(['sail',p.id,p.out?1:0]);}}
  if(p.per&&!p.per.includes(env.per))L.push(['wait',p.per[0]]);if(p.rain&&!env.rain)L.push(['rain']);
  L.push(['say',p.say||'']);return L;
}
function createGuide(W,c){
const G=c.G,save=c.save,$=id=>document.getElementById(id),spotOf=i=>SPOTS[i]?.id,idx=id=>SPOTS.findIndex(s=>s.id===id),won=id=>WONDERS.find(w=>w.id===id);
let trip=null;
/* ---------- 現在的狀況 ---------- */
const nearWonder=()=>{const s=window.__WON?.near?.();return s&&s.dist<GUIDE_NEAR(s.w)&&window.__WON.ready(s)?s.w.id:null;};
function where(id){const sp=c.species().find(s=>s.id===id);if(!sp)return[];if(sp.loc==='tide')return'tide';const here=spotOf(G.spot),L=SPOTS.filter((s,i)=>fishLives(sp,s)&&c.spotOK(i)).map(s=>s.id).sort((a,b)=>(b===here)-(a===here)||((SPOTS[idx(b)].aff?.[id]||1)-(SPOTS[idx(a)].aff?.[id]||1)));return L;}
const env=()=>{const loc=G.loc||'lake',near=nearWonder();return{home:G.state==='home',wet:/^(wait|bite|cast)$/.test(G.state),town:!!W.townPose,spot:spotOf(G.spot),here:spotOf(G.spot),loc,near,voyage:!!G.voyaging||!!near,per:c.period(),rain:(W.U.uRain?.value||0)>.2||c.raining?.(),kayak:!!SPOTS[G.spot]?.kayak,lake:loc==='lake'?spotOf(G.spot):'dock',where,has:id=>c.spotOK(idx(id)),isWonder:id=>!!won(id),seaWonder:id=>won(id)?.loc==='sea'};};
/* 去不了的原因：直接帶去能解決的地方，不只說一句「未開放」 */
function blocked(p){
  if(p.kind==='wonder'){const w=won(p.id);if(w.loc==='sea'&&!save.yacht)return['要先有船才能出海。阿海能修老漁人的漁船',{kind:'npc',who:'hai'}];if(w.loc!=='sea'&&!save.kayak)return['要先有獨木舟。湄姐那裡問得到',{kind:'npc',who:'hai'}];}
  if(p.kind==='spot'){const i=idx(p.id),s=SPOTS[i];if(!s)return null;if(s.kayak&&!save.kayak||s.yacht&&!save.yacht)return[s.yacht?'要先有船才能出海。阿海能修老漁人的漁船':'要先有獨木舟，到阿海那裡看看',{kind:'npc',who:'hai'}];const l=window.__STORY?.lock?.(i);if(l)return['🔒 '+l,null];}
  return null;
}
/* ---------- 出發 ---------- */
function go(task,label){
  if(!task)return false;if(/^(fight|bite|charge|travel|result|intro)$/.test(G.state)){c.toast('先把手上這條魚處理完','warn',1800);return false;}
  let p=task.kind?task:resolveTask(task,env());const b=blocked(p);if(b){c.toast(b[0],'warn',3400);if(!b[1])return false;p=b[1];}
  window.__FOLK?.close?.();trip={legs:guideRoute(p,env()),i:-1,p,label:label||task.txt||'',t:0,on:false};
  const far=trip.legs.some(l=>/spot|sail|npc|walk|tide/.test(l[0]));if(far&&trip.label)c.toast('🧭 自動前往：'+trip.label,'',2600);next();return true;
}
function stop(quiet){if(!trip)return;trip=null;ask.hidden=true;if(!quiet)c.toast('自動尋路停止','',1200);}
function next(){if(!trip)return;trip.i++;trip.t=0;trip.on=false;if(trip.i>=trip.legs.length)trip=null;}
const idle=()=>G.state==='idle'&&!$('fade')?.classList.contains('on');
const RUN={
  leave:{go:()=>c.leaveHome(()=>{}),ok:()=>G.state!=='home'&&idle()},
  reel:{go:()=>c.reel(),ok:idle},
  walk:{go:()=>{if(!W.townPose||!c.town.walkTo('dock',()=>{if(trip)trip.done=1;},[0,.6]))trip.done=1;},ok:()=>trip.done||!W.townPose},
  spot:{go:l=>c.goSpot(idx(l[1])),ok:l=>spotOf(G.spot)===l[1]&&idle()&&trip.t>1.2},
  /* 秘境：開到門口。out＝停在外海，不必進到最裡面 */
  sail:{go:l=>{c.sail(l[1]);},ok:l=>{const s=window.__WON?.byId?.[l[1]];if(l[2]&&s&&s.dist<90&&trip.t>2){G.autoSail=null;return true;}return trip.t>1.5&&!G.autoSail&&(nearWonder()===l[1]||s&&s.dist<30);},lost:l=>{const s=window.__WON?.byId?.[l[1]];return trip.t>1.5&&!G.autoSail&&!(s&&s.dist<30);}},
  npc:{go:l=>{trip.ok=!!window.__FOLK.go(l[1]);trip.tick=0;},ok:()=>document.body.classList.contains('talking'),lost:l=>{if(!trip.ok){if(trip.t>trip.tick+.8){trip.tick=trip.t;trip.ok=!!window.__FOLK.go(l[1]);}return trip.t>12;}return trip.t>1.6&&!c.town.me.auto&&!document.body.classList.contains('talking');}},   // 村子還在下載就等一下再走
  tide:{go:()=>c.tide?.(),ok:()=>true},
  sheet:{go:()=>c.sheet?.(),ok:()=>true},
  wait:{go:l=>prompt2(l[1]),ok:()=>trip.done},
  rain:{go:()=>c.toast('要等下雨。設定裡可以把天氣切成雨天','',3600),ok:()=>true},
  say:{go:l=>{c.toast('🧭 到了。'+(l[1]||(trip.p.kind==='wonder'?'':'在這裡下竿就行')),'good',3400);},ok:()=>true}
};
/* 要等的時段 */
const ask=document.createElement('div');ask.id='gdAsk';ask.hidden=true;ask.setAttribute('role','dialog');document.body.appendChild(ask);for(const e of['pointerdown','pointermove','touchstart'])ask.addEventListener(e,x=>x.stopPropagation(),{passive:true});
function prompt2(per){const n=GUIDE_PER[per];ask.innerHTML=`<p>這件事要${n}才做得了，現在是${GUIDE_PER[c.period()]}。</p><div><button type="button" class="main">等到${n}</button><button type="button">先不等</button></div>`;ask.hidden=false;const [a,b]=ask.querySelectorAll('button');a.onclick=()=>{ask.hidden=true;c.Snd.click?.();c.pass(GUIDE_HOUR[per],n);if(trip)trip.done=1;};b.onclick=()=>{ask.hidden=true;if(trip)trip.done=1;};}
/* ---------- 每格 ---------- */
let chipT=0,key='',hold=0;
function update(dt){
  if(trip){trip.t+=dt;const l=trip.legs[trip.i],r=RUN[l[0]];
    if(!trip.on){if(l[0]!=='leave'&&l[0]!=='reel'&&l[0]!=='wait'&&!idle()&&!(l[0]==='say')){if(trip.t>14)stop(true);}else{trip.on=true;trip.done=0;trip.wait=0;trip.t=0;r.go(l);}}
    else if(r.lost?.(l)){stop();}
    else if(r.ok(l))next();
    else if(trip.t>(l[0]==='sail'?900:l[0]==='wait'?120:40))stop(true);
    if(trip&&c.steer()&&trip.t>.6&&/walk|npc/.test(trip.legs[trip.i]?.[0]))if((hold+=dt)>.15){hold=0;c.town.stop?.();stop();}
  }
  if((chipT-=dt)<=0){chipT=.25;chip();}
}
/* ---------- 正在追的任務：畫面上只留一件，點一下就出發 ---------- */
const quest=()=>$('quest');
function tracked(){
  const T=window.__FOLK?.tracked?.();if(T?.ready)return{who:T.who,text:'回報 '+window.__FOLK.cast[T.who].name,task:{t:'npc',who:T.who},near:1};
  if(T?.hello&&!Object.keys(window.__FOLK.state.met||{}).length)return{text:'去認識'+window.__FOLK.cast[T.who].name,task:{t:'npc',who:T.who},near:1};   // 還沒認識任何人：先帶他進村子一次
  const s=window.__STORY?.next?.();if(s)return{text:s.txt,prog:s.n>1?s.have+'/'+s.n:'',task:s.task};
  if(T?.q)return{text:window.__FOLK.cast[T.who].name+'・'+window.__FOLK.goal(T.q),task:folkTask(T.q)};
  if(T?.hello)return{text:'去認識'+window.__FOLK.cast[T.who].name,task:{t:'npc',who:T.who},near:1};
  const q=(save.quests||[]).find(q=>q.prog<q.n);return q?{text:q.txt.replace(/（.*$/,''),prog:(q.k==='weight'?q.prog.toFixed(1):q.prog)+'/'+q.n,task:dailyTask(q)}:null;
}
const dailyTask=q=>({count:{t:'count'},rare:{t:'rare'},weight:{t:'weight'},sp:{t:'catch',sp:q.id},per:{t:'per',per:q.per},perfect:{t:'perfect'},release:{t:'release'},ice:{t:'ice'}}[q.k]);
const folkTask=q=>({catch:{t:'catch',sp:q.sp},perfect:{t:'perfect'},weight:{t:'weight'},night:{t:'night'},dawn:{t:'dawn'},size:{t:'size'}}[q.t]);
let now=null;
function chip(){
  const e=quest();if(!e)return;const B=document.body.classList,show=!trip&&!G.voyaging&&/^(idle|wait)$/.test(G.state)&&!['talking','athome','sheetOn','cine','diving','wxQuiet','underwater'].some(k=>B.contains(k))&&$('intro')?.classList.contains('hidden')!==false;now=show?tracked():null;
  if(!now){if(!e.hidden)e.hidden=true;key='';return;}const k=now.text+(now.prog||'');if(e.hidden)e.hidden=false;if(k!==key){key=k;e.querySelector('span').textContent=now.text;e.querySelector('b').textContent=now.prog||'';e.setAttribute('aria-label','自動前往：'+now.text);}
  const a=e.querySelector('svg');let deg=0;const P=now.who&&window.__FOLK?.cast[now.who];if(P&&W.townPose){const m=c.town.me;deg=-Math.atan2(Math.sin(Math.atan2(m.x-P.at[0],m.z-P.at[2])-W.player.rotation.y),Math.cos(Math.atan2(m.x-P.at[0],m.z-P.at[2])-W.player.rotation.y))*57.3;}a.style.transform=`rotate(${deg.toFixed(0)}deg)`;
}
function bind(){const e=quest();if(!e)return setTimeout(bind,300);e.addEventListener('click',()=>{if(now){c.Snd.click?.();go(now.task,now.text);}});}bind();
return{go,stop,update,tracked,active:()=>!!trip,daily:i=>{const q=save.quests[i];return q&&go(dailyTask(q),q.txt);},folk:q=>go(folkTask(q),window.__FOLK.goal(q)),story:(ch,i)=>{const t=window.__STORY.task(ch,i);return t&&go(t,t.txt);},where,env};
}
if(typeof module!=='undefined'&&module.exports)module.exports={resolveTask,guideRoute,fishLives,createGuide,GUIDE_HOUR,GUIDE_PER};
