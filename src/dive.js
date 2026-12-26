/* ===== 聽潮號：自己開下水，用「聽」的找魚、找寶物 =====
   水下畫面沿用 underwater.js 的十一種水；這裡管三件事：
   ・開船：左手搖桿、右手拖曳轉向，像真的水下機器人一樣有慣性、會滑行、會微微晃
   ・魚：這片水域、這個時辰真的會出現的魚。衝太快會嚇跑牠；停下來不動，膽子大的會自己靠過來看你
   ・聽音：按「聲納」，聲波掃過水底，碰到魚或寶箱就從那個方向彈回來（戴耳機聽得出左右前後），
     畫面中間的聽音環同時標出方向，關靜音也玩得了
   把魚框在中間穩住一下就會拍下來。拍到的魚，回到水面後五竿內比較容易遇到。
   存檔：save.dive={seen:{水域:{魚:1}},sp:{魚:1},chest:{水域:日期},n:寶箱數,trace:{id,at,left},tip} */
const DIVE_SKIP=new Set(['lobster','prawn']);   // 不是用游的，放進魚群會很奇怪
const DIVE_TRACE=5;
/* 一條魚這一幀往哪裡游。e：鏡頭位置 cam、鏡頭速度 v、停了幾秒 still、鏡頭朝向 fx fz、活動半徑 R、水底高度 floor(x,z)、亂數 rnd */
function diveSteer(a,e,dt){
  const rnd=e.rnd||Math.random,dx=a.x-e.cam.x,dy=a.y-e.cam.y,dz=a.z-e.cam.z,d=Math.hypot(dx,dy,dz)||1e-3,near=.55+a.L*.55;
  a.t-=dt;if(a.shy>0)a.shy-=dt;
  if(a.mode!=='flee'&&((d<1.3+a.L*.9&&e.v>.8)||d<near*.7)){const k=5/(Math.hypot(dx,dz)||1e-3);a.mode='flee';a.t=1+rnd()*.8;a.shy=9;a.goal={x:a.x+dx*k,y:a.y,z:a.z+dz*k};}
  else if(a.mode==='flee'&&a.t<=0){a.mode='roam';a.t=0;}
  if(a.mode==='roam'&&a.brave&&!(a.shy>0)&&e.still>2&&d<7.5){a.mode='look';a.t=7+rnd()*6;a.side=rnd()<.5?-1:1;}
  if(a.mode==='look'&&(e.v>.55||a.t<=0)){a.mode='roam';a.t=0;a.shy=8;}
  if(a.mode==='look'){const w=a.side*Math.sin(a.t*.6)*.75,c=Math.cos(w),s=Math.sin(w),r=near+.5+a.L*.35;a.goal={x:e.cam.x+(e.fx*c-e.fz*s)*r,y:e.cam.y-.04,z:e.cam.z+(e.fz*c+e.fx*s)*r};}
  else if(a.mode==='roam'&&a.lead){const l=a.lead,c=Math.cos(l.yaw),s=Math.sin(l.yaw);a.goal={x:l.x+a.ox*c+a.oz*s,y:l.y+a.oy,z:l.z-a.ox*s+a.oz*c};}
  else if(a.mode==='roam'&&a.t<=0){const by=rnd()<.7,g=rnd()*6.283,r=by?2.4+rnd()*4.2:Math.sqrt(rnd())*e.R*.92;let x=(by?e.cam.x:0)+Math.cos(g)*r,z=(by?e.cam.z:0)+Math.sin(g)*r;const q=Math.hypot(x,z);if(q>e.R*.95){x*=e.R*.95/q;z*=e.R*.95/q;}
    const lo=e.floor(x,z),span=Math.max(.2,-.3-lo);a.goal={x,y:lo+(a.layer===2?.12+a.L*.2+rnd()*.35:a.layer===0?span*(.62+rnd()*.36):span*(.28+rnd()*.45)),z};a.t=5+rnd()*6;}
  const g=a.goal||a,gx=g.x-a.x,gz=g.z-a.z,gd=Math.hypot(gx,gz),flee=a.mode==='flee';
  let want=flee?1.5+a.L*1.2:a.mode==='look'?Math.min(.62,.13+a.L*.14+Math.max(0,gd-.4)*.16):.16+a.L*.42;if(!flee&&gd<.5)want*=Math.max(.18,gd/.5);if(a.lead&&!flee&&gd>.8)want*=1.7;
  a.v+=(want-a.v)*Math.min(1,dt*(flee?6:1.3));
  if(gd>.06){let k=Math.atan2(-gz,gx)-a.yaw;while(k>Math.PI)k-=6.28318;while(k<-Math.PI)k+=6.28318;const rate=flee?6:1.7;a.turn=Math.max(-rate,Math.min(rate,k*3));a.yaw+=a.turn*dt;}else a.turn=0;
  a.x+=Math.cos(a.yaw)*a.v*dt;a.z-=Math.sin(a.yaw)*a.v*dt;
  const lo=e.floor(a.x,a.z)+.09+a.L*.16,hi=-.2-a.L*.14,ty=Math.max(lo,Math.min(hi,g.y)),vy=Math.max(-.4,Math.min(.4,(ty-a.y)*.9));a.vy+=(vy-a.vy)*Math.min(1,dt*2.4);a.y+=a.vy*dt;if(a.y<lo)a.y=lo;if(a.y>Math.max(hi,lo))a.y=Math.max(hi,lo);
  if(d<near){const p=(near-d)*Math.min(1,dt*4)/d;a.x+=dx*p;a.z+=dz*p;}
  return a;
}
/* 拍到的魚還剩幾竿的好運；at＝哪片水域 */
function diveTrace(save,at){const t=save.dive&&save.dive.trace;return t&&t.left>0&&t.at===at?t:null;}

function createDive(W,P,c){
'use strict';
const T=THREE,G=c.G,save=c.save,$=id=>document.getElementById(id),SP=()=>window.SpatialSound;
const S=save.dive=save.dive||{};for(const k of['seen','sp','chest'])S[k]=S[k]||{};S.n=S.n||0;S.tip=S.tip||0;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,rand=(a,b)=>a+Math.random()*(b-a),lerp=(a,b,t)=>a+(b-a)*t;
const LAY=['水面附近','中層','水底'];

/* ---------- 樣式 ---------- */
const css=document.createElement('style');css.textContent=`
body.diving>*:not(#c):not(#dive):not(#dvWait):not(#fade):not(#toast):not(script):not(style){visibility:hidden!important}
#dive{--sea:#74d3cb;--brass:#e9c478;--glass:rgba(5,24,32,.62);--line:rgba(160,226,218,.24);position:fixed;inset:0;z-index:40;touch-action:none;user-select:none;-webkit-user-select:none;color:#edf6f3;font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;overflow:hidden}
#dive[hidden]{display:none}#dive:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 90% at 50% 46%,transparent 56%,rgba(0,12,18,.42) 100%)}
#dvRing{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);pointer-events:none}
#dvHead{position:absolute;left:calc(14px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));pointer-events:none;text-shadow:0 1px 6px rgba(0,16,22,.75)}
#dvHead h3{margin:0;font:700 17px/1.2 "Noto Serif TC","Songti TC","PMingLiU",serif;letter-spacing:.08em;white-space:nowrap}
#dvHead b{display:block;margin-top:5px;font-size:34px;line-height:1;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em}#dvHead b i{font-style:normal;font-size:15px;font-weight:600;color:#a9dcd5;margin-left:3px}
#dvHead span{display:block;margin-top:5px;font-size:12.5px;color:#bfe3dd;font-variant-numeric:tabular-nums;white-space:nowrap}
#dvTop{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px));display:flex;gap:9px}
.dvk{display:grid;place-items:center;width:46px;height:46px;padding:0;border-radius:50%;border:1px solid var(--line);background:var(--glass);color:#e8f5f2;box-shadow:inset 0 1px 0 rgba(255,255,255,.12);touch-action:none}.dvk svg{width:23px;height:23px}.dvk.on{color:#0b2026;background:linear-gradient(180deg,#ffe9ae,#e2b75c);border-color:#ffe9ae}.dvk:active{transform:scale(.94)}
#dvUp{width:auto;grid-auto-flow:column;gap:6px;padding:0 15px 0 11px;border-radius:23px;font-size:14.5px;font-weight:700;white-space:nowrap}
#dvJoy{position:absolute;left:calc(20px + env(safe-area-inset-left,0px));bottom:calc(72px + env(safe-area-inset-bottom,0px));width:116px;height:116px;border-radius:50%;border:1px solid var(--line);background:radial-gradient(circle at 50% 38%,rgba(116,211,203,.16),rgba(4,20,27,.50) 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 0 22px rgba(0,0,0,.35);touch-action:none}
#dvJoy i{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:radial-gradient(circle at 38% 30%,#f4fffc,#9fc9c3 55%,#5f8d89);box-shadow:0 5px 14px rgba(0,0,0,.45)}
#dvAct{position:absolute;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(72px + env(safe-area-inset-bottom,0px));width:94px;height:94px;border-radius:50%;border:2px solid rgba(255,236,190,.75);background:radial-gradient(circle at 40% 28%,#ffe3a0,#dfae52 58%,#a97623);color:#2b1c06;font-size:17px;font-weight:800;box-shadow:0 8px 22px rgba(0,0,0,.42),inset 0 2px 0 rgba(255,255,255,.45);display:grid;place-content:center;justify-items:center;gap:1px;touch-action:none}
#dvAct svg{width:32px;height:32px}#dvAct:active{transform:scale(.95)}#dvAct.wait{filter:saturate(.35) brightness(.82)}#dvAct.gold{animation:dvgold 1.4s ease-in-out infinite}@keyframes dvgold{50%{box-shadow:0 8px 22px rgba(0,0,0,.42),0 0 40px rgba(255,214,120,.9)}}
#dvLift{position:absolute;right:calc(42px + env(safe-area-inset-right,0px));bottom:calc(178px + env(safe-area-inset-bottom,0px));display:grid;gap:9px}#dvLift .dvk{width:50px;height:50px}
#dvTip{position:absolute;left:16px;right:16px;bottom:calc(26px + env(safe-area-inset-bottom,0px));text-align:center;font-size:14px;line-height:1.5;color:#e4f3ef;text-shadow:0 1px 7px rgba(0,14,20,.9);pointer-events:none;text-wrap:balance}
#dvLock{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .18s}#dvLock svg{position:absolute;overflow:visible;left:0;top:0}#dvLock span{position:absolute;left:0;top:0;transform:translate(-50%,0);white-space:nowrap;font-size:13px;font-weight:700;text-shadow:0 1px 6px rgba(0,14,20,.95)}
#dvFlash{position:absolute;inset:0;background:#f2fffb;opacity:0;pointer-events:none}
#dvCard{position:absolute;left:50%;top:calc(112px + env(safe-area-inset-top,0px));width:min(92vw,392px);transform:translate(-50%,-14px);opacity:0;pointer-events:none;transition:opacity .35s,transform .45s cubic-bezier(.2,.8,.2,1);border-radius:18px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(14,50,60,.94),rgba(5,22,30,.94));box-shadow:0 14px 34px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.14);padding:13px 16px 14px;box-sizing:border-box}
#dvCard.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}#dvCard em{font-style:normal;color:var(--brass);font-size:12px;letter-spacing:.16em}#dvCard h4{margin:3px 0 1px;font:700 23px/1.25 "Noto Serif TC","Songti TC","PMingLiU",serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dvCard small{color:#a8d8d1;font-size:12.5px}#dvCard p{margin:8px 0 0;font-size:14px;line-height:1.6;color:#e2f0ed;text-wrap:pretty}#dvCard button{margin-top:11px;width:100%;min-height:44px;border-radius:22px;border:1px solid rgba(255,230,170,.6);background:linear-gradient(180deg,#efcb80,#c08e3a);color:#2a1a05;font-size:15px;font-weight:800;white-space:nowrap}
@media (orientation:landscape) and (max-height:540px){#dvJoy,#dvAct{bottom:calc(34px + env(safe-area-inset-bottom,0px))}#dvLift{right:calc(130px + env(safe-area-inset-right,0px));bottom:calc(38px + env(safe-area-inset-bottom,0px))}#dvTip{bottom:calc(12px + env(safe-area-inset-bottom,0px));left:26%;right:34%}#dvCard{top:calc(10px + env(safe-area-inset-top,0px))}}
#dvWait{position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:center;gap:16px;color:#cfeee8;font:600 15px "Noto Sans TC","PingFang TC",system-ui,sans-serif;letter-spacing:.08em;pointer-events:none;opacity:0;transition:opacity .3s}#dvWait.on{opacity:1}#dvWait i{width:54px;height:54px;border-radius:50%;border:2px solid #74d3cb;animation:dvwave 1.5s ease-out infinite}@keyframes dvwave{0%{transform:scale(.3);opacity:1}100%{transform:scale(1.35);opacity:0}}
@media (max-width:340px){#dvTop{gap:6px}#dvTop .dvk{width:44px;height:44px}#dvTop #dvUp{width:auto;padding:0 11px 0 8px}#dvHead b{font-size:29px}#dvHead b i{font-size:13px}}
@media (prefers-reduced-motion:reduce){#dvWait i{animation:none}#dvAct.gold{animation:none}#dvCard{transition:opacity .2s}}`;document.head.appendChild(css);
const ico=(d,w)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w||1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={ping:ico('<circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><path d="M8 16a5.6 5.6 0 0 1 0-8M16 8a5.6 5.6 0 0 1 0 8M5 19a9.9 9.9 0 0 1 0-14M19 5a9.9 9.9 0 0 1 0 14"/>'),
  open:ico('<path d="M4 11V9.5A4.5 4.5 0 0 1 8.500 5h7A4.500 4.500 0 0 1 20 9.500V11M3.500 11h17v8h-17zM10.500 11v3.500h3V11"/>'),
  lamp:ico('<path d="M9.200 17.500h5.600M10 20.500h4M12 3.500a6 6 0 0 0-3.700 10.700c.6.500.9 1.200.9 1.900v1.400h5.600v-1.400c0-.7.3-1.400.9-1.900A6 6 0 0 0 12 3.500z"/>'),cam:ico('<path d="M4 8h3.200L9 5.500h6L16.800 8H20v11H4z"/><circle cx="12" cy="13" r="3.300"/>'),
  up:ico('<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M3.500 19c1.600-1.300 3.200-1.300 4.800 0s3.200 1.300 4.800 0 3.200-1.300 4.800 0 2.100 1.200 2.600 1"/>'),rise:ico('<path d="m6 14.500 6-6 6 6"/>',2.2),sink:ico('<path d="m6 9.500 6 6 6-6"/>',2.2)};
const btn=document.createElement('button');btn.id='diveBtn';btn.type='button';btn.hidden=true;btn.setAttribute('aria-label','放聽潮號下水探索');
btn.innerHTML=ico('<path d="M3.500 13.200c0-2.300 1.900-3.900 4.300-3.900h6.900c3.300 0 5.800 2 5.800 4.300s-2.500 4.300-5.800 4.300H7.800c-2.400 0-4.300-1.600-4.300-3.900zM3.500 10.500v6.200M9.200 9.300V6.500h4.200v2.800"/><circle cx="15.300" cy="13.500" r="1.900"/><path d="M2.500 3.800c1.600-1.200 3.200-1.200 4.800 0s3.200 1.200 4.800 0 3.200-1.200 4.800 0 3.100 1.200 4.600 0" opacity=".75"/>',1.5)+'<span>下水<u>看看</u></span>';
$('boatTools').appendChild(btn);
/* 下水記下的魚：掛在左上的提示區，不佔按鈕 */
const chip=document.createElement('div');chip.id='traceChip';chip.hidden=true;chip.innerHTML=ico('<path d="M3 12c3.200-4.600 9.600-5.600 13.500-1.600L21 7v10l-4.500-3.400C12.600 17.600 6.200 16.600 3 12z"/><path d="M7.500 11.200h.01"/>',1.7)+'<span></span>';$('hudNotes').appendChild(chip);const chipTx=chip.querySelector('span');
const ui=document.createElement('div');ui.id='dive';ui.hidden=true;ui.setAttribute('data-screenshot-ignore','');
ui.innerHTML=`<canvas id="dvRing" aria-hidden="true"></canvas><div id="dvLock" aria-hidden="true"><svg width="1" height="1"></svg><span></span></div>
<div id="dvHead"><h3>聽潮號</h3><b><u style="text-decoration:none">0.0</u><i>公尺深</i></b><span></span></div>
<div id="dvTop"><button class="dvk" id="dvLamp" type="button" aria-label="探照燈" aria-pressed="false">${IC.lamp}</button><button class="dvk" id="dvPhoto" type="button" aria-label="拍照">${IC.cam}</button><button class="dvk" id="dvUp" type="button">${IC.up}上浮</button></div>
<div id="dvCard" role="status"></div><div id="dvJoy" role="application" aria-label="前後左右移動"><i></i></div>
<div id="dvLift"><button class="dvk" id="dvRise" type="button" aria-label="往上">${IC.rise}</button><button class="dvk" id="dvSink" type="button" aria-label="往下">${IC.sink}</button></div>
<button id="dvAct" type="button">${IC.ping}<span>聲納</span></button><div id="dvTip" role="status"></div><div id="dvFlash"></div>`;document.body.appendChild(ui);
const wait=document.createElement('div');wait.id='dvWait';wait.innerHTML='<i></i><span>聽潮號入水</span>';document.body.appendChild(wait);
const ring=$('dvRing'),rx=ring.getContext('2d'),lock=$('dvLock'),lockSvg=lock.querySelector('svg'),lockTx=lock.querySelector('span'),deepTx=ui.querySelector('#dvHead u'),noteTx=ui.querySelector('#dvHead span'),actB=$('dvAct'),tipEl=$('dvTip'),card=$('dvCard'),flash=$('dvFlash'),joy=$('dvJoy'),knob=joy.firstElementChild;

/* ---------- 狀態 ---------- */
let on=false,busy=false,leaving=false,R=null,t=0,rise=0,yaw=0,pitch=0,yawT=0,pitchT=0,roll=0,still=0,lampOn=false,want=[],asked=0,log=null,locked=null,hold=0,ping=-1,cool=0,act='ping',cardT=0,uiT=0,tipKey='',at='',box=null,moved=0,far=0;
const pos=new T.Vector3(),vel=new T.Vector3(),fwd=new T.Vector3(),tv=new T.Vector3(),tq=new T.Vector3(),pingAt=new T.Vector3();
const fish=[],marks=[],key={};const inp={x:0,y:0,up:0};
const RANGE=10.4;let slip=0,slipT=0;
const place=()=>c.place();
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
const chestLeft=id=>S.chest[id]!==today();

/* ---------- 魚 ---------- */
function cast(){   // 這趟會遇到誰：按這片水域、這個時辰的真實機率抽，再把差距拉近，稀有的偶爾也看得到
  const pool=c.pool().filter(q=>q.w>0&&!DIVE_SKIP.has(q.sp.id)&&!q.sp.special&&!q.sp.noSell).map(q=>({sp:q.sp,w:Math.pow(q.w,.55)})),out=[];
  while(out.length<5&&pool.length){let x=Math.random()*pool.reduce((a,q)=>a+q.w,0),i=0;for(;i<pool.length-1;i++){x-=pool[i].w;if(x<=0)break;}out.push(pool.splice(i,1)[0].sp);}
  return out;
}
function addFish(){   // 模型一到就放進來，從看不見的遠處游近
  const M=window.__MDL;if(!M||!R)return;const cap=window.__effectTier==='low'?5:window.__effectTier==='mid'?7:10;
  for(const w of want){if(w.done||fish.length>=cap)continue;if(!M.fishReady(w.sp.id)){M.want?.(w.sp.id);continue;}w.done=true;
    const u=Math.pow(Math.random(),1.3),L0=clamp(lerp(w.sp.len[0],w.sp.len[1],u)/100,.12,R.open?2.4:1.7),n=L0<.34&&w.sp.rar<2?3+Math.floor(Math.random()*2):L0<.6&&w.sp.rar<2?2:1;let lead=null;
    for(let i=0;i<n&&fish.length<cap;i++){const f=M.fish(w.sp);if(!f)break;R.each(f.group,m=>R.soak(m));const L=L0*(i?rand(.82,1.08):1);f.group.scale.setScalar(L);f.group.traverse(m=>{m.frustumCulled=false;if(m.isMesh)m.castShadow=true;});R.scene.add(f.group);
      const g=rand(0,6.283),r=rand(5.5,8.5),x=lead?lead.x+rand(-.5,.5):Math.cos(g)*r,z=lead?lead.z+rand(-.5,.5):Math.sin(g)*r,lo=R.bottomY(x,z);
      const a={sp:w.sp,L,g:f.group,uni:f.uni,x,z,y:Math.max(R.open?-6:lo+.4,-1.4),yaw:g+Math.PI,v:.2,vy:0,turn:0,t:0,mode:'roam',shy:0,brave:Math.random()<(w.sp.rar>=4?.45:.7),layer:c.layer(w.sp),lead,ox:-.35-.5*i*L,oy:rand(-.16,.16),oz:rand(-.45,.45),shot:false,last:null};
      if(!lead)lead=a;fish.push(a);}}
}
function dropFish(a){R.scene.remove(a.g);a.g.traverse(m=>{if(m.isMesh){m.geometry.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(k=>k.dispose());}});}
const floor=(x,z)=>R.open?-8.5:R.bottomY(x,z);
function swim(dt){
  const e={cam:pos,v:vel.length(),still,fx:fwd.x,fz:fwd.z,R:RANGE,floor};{const l=Math.hypot(e.fx,e.fz)||1;e.fx/=l;e.fz/=l;}
  for(const a of fish){diveSteer(a,e,dt);const r=clamp(a.L*.16,.04,.3),q=a.last?R.physics.move(a.last,a,r).pos:R.physics.resolve(a,r);if(a.last&&Math.hypot(q.x-a.x,q.z-a.z)>.004&&a.mode!=='flee')a.t=Math.min(a.t,.2);a.x=q.x;a.y=q.y;a.z=q.z;a.last={x:q.x,y:q.y,z:q.z};
    a.g.position.set(a.x,a.y,a.z);a.g.rotation.set(-a.turn*.05,a.yaw,clamp(a.vy/Math.max(.25,a.v),-.45,.45));a.uni.uSwim.value+=dt*(3.4+a.v*7/Math.max(.35,Math.sqrt(a.L)));a.uni.uAmp.value=.030+clamp(a.v*.045,0,.075)+Math.min(.03,Math.abs(a.turn)*.012);}
}

/* ---------- 寶箱 ---------- */
const TIER=[{n:'漂流木箱',coin:[180,420],xp:40,k:.6},{n:'銅釘寶箱',coin:[520,1150],xp:110,k:.7},{n:'王室金箱',coin:[1600,3200],xp:280,k:.82}];
let chestSrc=null,chestAsk=false;
/* 箱子放哪裡：在箱子真正的高度檢查，四周和正上方都不能有石頭或沉木；從現在的位置直直開過去也不能被擋住，保證開得到 */
function chestSpot(rnd){
  const R0=rnd||Math.random;let spare=null;
  for(let i=0;i<40;i++){const a=yaw+Math.PI*(.35+R0()*1.3),r=5+R0()*3.8,x=-Math.sin(a)*r,z=-Math.cos(a)*r,y=R.bottomY(x,z);let ok=true;
    for(const [h,k] of [[.12,.62],[.45,.62],[.95,.42],[1.4,.34]]){const p={x,y:Math.min(-.3,y+h),z},q=R.physics.resolve(p,k);if(Math.hypot(q.x-x,q.z-z)>.01){ok=false;break;}}
    if(!ok)continue;
    const to={x,y:Math.min(-.3,y+.95),z},e=R.physics.move({x:pos.x,y:Math.max(pos.y,to.y),z:pos.z},to,.34).pos;
    if(Math.hypot(e.x-x,e.z-z)<.35)return{x,z};spare=spare||{x,z};}
  return spare;
}
function layChest(){
  if(box||!R||R.open||!chestLeft(at))return;
  if(!chestSrc){if(!chestAsk){chestAsk=true;new T.GLTFLoader().load('item_treasure_chest.glb',g=>{chestSrc=g.scene;chestAsk=false;},undefined,()=>{chestAsk=false;});}return;}
  const x=Math.random(),tier=x<.08?2:x<.32?1:0,o=chestSrc.clone(true),g=new T.Group();o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),z=b.getSize(new T.Vector3());o.scale.multiplyScalar(TIER[tier].k/Math.max(z.x,z.z));o.position.y=-b.min.y*TIER[tier].k/Math.max(z.x,z.z);
  const mats=new Map();o.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;if(!mats.has(m.material)){const k=m.material.clone();k.color.multiplyScalar(.72);k.envMapIntensity=.55;mats.set(m.material,R.soak(k));}m.material=mats.get(m.material);});
  const q=chestSpot();if(!q)return;g.add(o);fillGold(o,g,tier);g.position.set(q.x,R.bottomY(q.x,q.z)-.045,q.z);g.rotation.set(rand(-.16,.16),rand(0,6.283),rand(-.2,.2));R.scene.add(g);
  const lid=o.getObjectByName('treasure_chest_lid');box={g,tier,lid,lid0:lid?lid.rotation.x:0,x:q.x,y:g.position.y+.22,z:q.z,t:-1,paid:false};
}
/* 箱子裡真的有東西：一枚枚錢幣堆成小丘 */
let coinGeo=null,coinMat=null;
function fillGold(o,g,tier){
  g.updateMatrixWorld(true);const lid=o.getObjectByName('treasure_chest_lid'),b=new T.Box3();o.traverse(m=>{if(!m.isMesh)return;let p=m;while(p&&p!==lid)p=p.parent;if(!p||!lid)b.expandByObject(m);});
  const z=b.getSize(new T.Vector3()),m=b.getCenter(new T.Vector3()),n=[70,110,170][tier],r=.021,rx0=z.x*.40,rz=z.z*.36;
  if(!coinGeo){coinGeo=new T.CylinderGeometry(1,1,.17,18);coinMat=R.soak(new T.MeshStandardMaterial({color:0xe0aa3c,metalness:.92,roughness:.34,envMapIntensity:1.5}));}
  const im=new T.InstancedMesh(coinGeo,coinMat,n+1),m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),cc=new T.Color();
  for(let i=0;i<n;i++){const a=i*2.4,k=Math.sqrt((i+.5)/n),x=Math.cos(a)*k*rx0,zz=Math.sin(a)*k*rz,h=z.y*(.50+.16*tier/2+.16*(1-k*k));e.set(rand(-.55,.55),rand(0,6.28),rand(-.55,.55));im.setMatrixAt(i,m4.compose(new T.Vector3(m.x+x,b.min.y+h+rand(-.012,.012),m.z+zz),q.setFromEuler(e),new T.Vector3(r,r,r)));im.setColorAt(i,cc.setHSL(.105+rand(-.012,.012),.72,rand(.42,.62)));}
  e.set(0,0,0);im.setMatrixAt(n,m4.compose(new T.Vector3(m.x,b.min.y+z.y*.44,m.z),q.setFromEuler(e),new T.Vector3(rx0*1.18,.05,rz*1.2)));im.setColorAt(n,cc.setHSL(.10,.6,.24));im.castShadow=im.receiveShadow=true;im.frustumCulled=false;g.add(im);
}
function openChest(){
  if(!box||box.t>=0)return;box.t=0;S.chest[at]=today();S.n++;const k=TIER[box.tier],coins=Math.round(rand(...k.coin)/10)*10,m=save.mat=save.mat||{},got={};
  const add=(id,n)=>{if(n>0){m[id]=(m[id]||0)+n;got[id]=n;}};add('scale',Math.floor(rand(1,4+box.tier*3)));add('bone',Math.floor(rand(0,3+box.tier*2)));if(box.tier||Math.random()<.15)add('pearl',box.tier+(Math.random()<.35?1:0));
  save.coins+=coins;c.addXP(k.xp);c.persist();c.setCoins();log.coins+=coins;log.chest=k.n;box.gain={coins,xp:k.xp,got,n:k.n};   // 先入帳再演出，關掉遊戲也不會漏
  c.sound('w_chest');c.vib([30,60,30]);
  /* 開箱這三秒由船自己繞到箱子正面、抬高、低頭看：不用玩家自己喬角度 */
  const lk=box.g.getObjectByName('treasure_chest_lock');tv.set(0,0,1);if(lk){lk.getWorldPosition(tv);tv.x-=box.x;tv.z-=box.z;}tv.y=0;if(tv.lengthSq()<1e-4)tv.set(pos.x-box.x,0,pos.z-box.z);tv.normalize();const w=.95+k.k*.45;
  box.view={x:box.x+tv.x*w,y:Math.min(-.32,box.y+.86),z:box.z+tv.z*w};
}
/* ---------- 深水裡的影子（leviathan.js） ---------- */
let shake=0;const lv=typeof createLeviathan==='function'?createLeviathan(T,{save,anc:()=>window.__ANC}):null;
function leviTick(dt){
  if(!lv)return;shake=Math.max(0,shake-dt*1.6);const see=R.see();
  lv.update({dt,t,scene:R.scene,soak:R.soak,cam:pos,yaw,vel,fish,see,floor:(x,z)=>R.open?-15:R.bottomY(x,z),clear:(p,r)=>R.physics.resolve(p,r),free:!rise&&!(box&&box.t>=0&&box.t<6)&&cardT<=0,
    frame:q=>{tv.copy(q).project(R.cam);return tv.z<1&&Math.abs(tv.x)<1.15&&Math.abs(tv.y)<1.15;},shake:k=>{shake=Math.max(shake,k);},dim:k=>R.dim(k),show,vib:a=>c.vib(a),
    sound:(id,p,o)=>{ear(p,tq);window.Soundscape?.at(id,{x:tq.x,y:tq.y,z:tq.z},{ref:9,max:140,echo:.9,...o});}});
}
function chestTick(dt){
  if(!box)return;if(box.t<0)return;box.t+=dt;const e=clamp((box.t-.5)/1.3,0,1);if(box.lid)box.lid.rotation.x=box.lid0-1.75*(1-Math.pow(1-e,3));
  if(box.t>1.7&&!box.paid){box.paid=true;c.Snd.coin?.();c.vib(40);const g=box.gain,N={scale:'魚鱗',bone:'魚骨',pearl:'珍珠'};show(`<em>寶物</em><h4>${g.n}</h4><p>🪙 ${g.coins.toLocaleString()}・經驗 +${g.xp}${Object.entries(g.got).map(([k,n])=>'・'+N[k]+' ×'+n).join('')}</p><small>這片水域今天的寶箱找到了，明天會有新的。</small>`,5.5);}
}

/* ---------- 拍下來 ---------- */
function show(html,sec){card.innerHTML=html;card.classList.add('on');cardT=sec;}
function record(a){
  a.shot=true;const id=a.sp.id,here=S.seen[at]=S.seen[at]||{},first=!S.sp[id],fresh=!here[id];here[id]=1;S.sp[id]=1;for(const f of fish)if(f.sp===a.sp)f.shot=true;if(!log.sp.includes(a.sp.name))log.sp.push(a.sp.name);
  const coins=first?40+a.sp.rar*45:fresh?15+a.sp.rar*15:0,xp=first?20+a.sp.rar*18:fresh?8+a.sp.rar*6:0;if(coins){save.coins+=coins;c.setCoins();log.coins+=coins;}if(xp)c.addXP(xp);
  S.trace={id,at,left:DIVE_TRACE};c.persist();
  SP()?.shot('shutter',{flat:1,dry:1,gain:.5,vary:0});c.vib(25);flash.style.transition='none';flash.style.opacity=.62;requestAnimationFrame(()=>{flash.style.transition='opacity .5s';flash.style.opacity=0;});
  const b=c.bait(a.sp),ly=c.layer(a.sp),set=save.bait===b.use.id&&(save.depth==null?1:save.depth)===ly;
  show(`<em>${first?'第一次拍到':fresh?'這片水域的新紀錄':'又遇見牠'}${coins?'　🪙 '+coins:''}</em><h4>${a.sp.name}</h4><small>${a.sp.sci||''}　約 ${Math.round(a.L*100)} 公分</small><p>${b.picky?`最愛${b.best.name}${b.have?'':'（手邊沒有）'}`:'不太挑餌'}，常在${LAY[ly]}。接下來 ${DIVE_TRACE} 竿比較容易遇到牠。</p>${set?'':`<button type="button" data-b="${b.use.id}" data-l="${ly}">換上${b.use.name}，釣${LAY[ly]}</button>`}`,set?5:8);
}
card.addEventListener('pointerdown',e=>{e.stopPropagation();const b=e.target.closest('[data-b]');if(!b)return;c.tackle(b.dataset.b,+b.dataset.l);b.textContent='換好了';b.disabled=true;c.vib(15);cardT=1.4;});
function aimAt(dt){   // 哪一條魚在畫面中間、夠近、看得清楚
  let best=null,bs=9;const as=R.cam.aspect;for(const a of fish){if(a.shot)continue;tv.set(a.x,a.y,a.z);const d=tv.distanceTo(pos);if(d>2.3+a.L*2.1)continue;tv.project(R.cam);if(tv.z>1)continue;const q=Math.hypot(tv.x*Math.min(1,as),(tv.y-.10)*Math.min(1,1/as));if(q>.40)continue;const s=q+d*.05-(a===locked?.12:0);if(s<bs){bs=s;best=a;}}
  if(best!==locked){locked=best;hold=0;}if(locked){hold+=dt/1.25*(vel.length()<.9?1:.45);if(hold>=1){const a=locked;locked=null;hold=0;record(a);}}
}

/* ---------- 聲納與聽音 ---------- */
/* 聲源在水下場景裡，聽者（岸上的鏡頭）在另一個場景：把方向換到聽者的座標，耳機聽到的左右前後就和畫面一致 */
function ear(p,out){return out.copy(p).applyMatrix4(R.cam.matrixWorldInverse).applyMatrix4(W.camera.matrixWorld);}
function sonar(){if(cool>0||ping>=0)return;ping=0;cool=2.4;pingAt.copy(pos).addScaledVector(fwd,.3);for(const m of marks)m.life=Math.min(m.life,.4);const L=[];for(const a of fish)if(!a.lead)L.push({a,p:a,kind:'fish',L:a.L});if(box&&box.t<0)L.push({a:box,p:box,kind:'gold',L:1});log.wave=L;log.pings++;SP()?.shot('ping',{flat:1,dry:1,gain:.42,vary:0});c.vib(12);}
function sonarTick(dt){
  if(cool>0)cool-=dt;const u=R.ping;if(ping<0){u.w=0;return;}ping+=dt;const r=ping*6.5;u.set(pingAt.x,pingAt.y,pingAt.z,r);
  for(let i=log.wave.length-1;i>=0;i--){const q=log.wave[i],d=Math.hypot(q.p.x-pingAt.x,q.p.y-pingAt.y,q.p.z-pingAt.z);if(d>r)continue;log.wave.splice(i,1);const k=marks.findIndex(m=>m.a===q.a);if(k>=0)marks.splice(k,1);marks.push({a:q.a,kind:q.kind,life:6});
    ear(tv.set(q.p.x,q.p.y,q.p.z),tq);SP()?.shot('ping',{x:tq.x,y:tq.y,z:tq.z,dry:1,gain:q.kind==='gold'?.5:.34,ref:2.4,max:26,lag:0,rate:q.kind==='gold'?1.5:clamp(1.18-q.L*.30,.62,1.1),vary:.02});}
  if(r>24){ping=-1;u.w=0;}
}
function hum(){
  const s=SP();if(!s)return;const v=vel.length(),th=clamp(Math.hypot(inp.x,inp.y,inp.up),0,1);s.loop('dvMotor','thrust',{flat:1,dry:1,gain:.012+.075*th+.02*v,rate:1.35+.45*th,cut:2600,tc:.12});
  if(box&&box.t<0){ear(tv.set(box.x,box.y,box.z),tq);s.loop('dvChest','seep',{x:tq.x,y:tq.y,z:tq.z,dry:1,gain:.95,ref:1.7,max:18});}
}

/* ---------- 聽音環 ---------- */
let rs=0;
function drawRing(){
  const w=innerWidth,h=innerHeight,s=Math.round(Math.min(w*.86,h*.50)),q=Math.min(2,devicePixelRatio||1);if(rs!==s*q){rs=s*q;ring.width=ring.height=rs;ring.style.width=ring.style.height=s+'px';}
  rx.setTransform(q,0,0,q,0,0);rx.clearRect(0,0,s,s);const m=s/2,r=m-26;
  const pulse=ping>=0?Math.max(0,1-ping*1.4):0,any=marks.length||ping>=0;rx.lineCap='round';
  if(any||t<4){rx.globalAlpha=.16+.3*pulse;rx.strokeStyle='#bff3ea';rx.lineWidth=1.2;rx.beginPath();rx.arc(m,m,r,0,6.2832);rx.stroke();}
  if(box&&box.t<0){const d=Math.hypot(box.x-pos.x,box.y-pos.y,box.z-pos.z);if(d<5.5&&!marks.some(k=>k.a===box))arc(box,'gold',clamp((5.5-d)/3,0,.65),d,m,r);}
  for(const k of marks)arc(k.a,k.kind,clamp(k.life/1.5,0,1),Math.hypot(k.a.x-pos.x,k.a.y-pos.y,k.a.z-pos.z),m,r);
  rx.globalAlpha=1;
}
function arc(p,kind,al,d,m,r){
  const dx=p.x-pos.x,dz=p.z-pos.z,f=-dx*Math.sin(yaw)-dz*Math.cos(yaw),s=dx*Math.cos(yaw)-dz*Math.sin(yaw),a=Math.atan2(s,f)-Math.PI/2,w=clamp(.34-d*.018,.10,.32),gold=kind==='gold';
  rx.globalAlpha=al*.9;rx.strokeStyle=gold?'#ffd37a':'#7ff0df';rx.shadowColor=rx.strokeStyle;rx.shadowBlur=10;rx.lineWidth=clamp(9-d*.55,3,8.5);rx.beginPath();rx.arc(m,m,r,a-w,a+w);rx.stroke();rx.shadowBlur=0;
  rx.globalAlpha=al;rx.fillStyle=gold?'#ffe3a8':'#d9fbf5';rx.font='600 12px "Noto Sans TC",system-ui,sans-serif';rx.textAlign='center';rx.textBaseline='middle';rx.fillText(d.toFixed(0)+' m',m+Math.cos(a)*(r+15),m+Math.sin(a)*(r+13));
}
function drawLock(){
  if(!locked){lock.style.opacity=0;return;}const a=locked;tv.set(a.x,a.y,a.z).project(R.cam);const x=(tv.x*.5+.5)*innerWidth,y=(-tv.y*.5+.5)*innerHeight,d=Math.hypot(a.x-pos.x,a.y-pos.y,a.z-pos.z),k=clamp(a.L/Math.max(.4,d)*innerHeight/(2*Math.tan(R.cam.fov*Math.PI/360))*.52,34,Math.min(innerWidth*.42,190)),v=k*.62,c0=Math.min(16,k*.3),P0=2*Math.PI*17;
  const br=(sx,sy)=>`M${sx*k} ${sy*(v-c0)}V${sy*v}H${sx*(k-c0)}`;lock.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;lock.style.opacity=1;
  lockSvg.innerHTML=`<path d="${br(-1,-1)}${br(1,-1)}${br(-1,1)}${br(1,1)}" fill="none" stroke="#f4fffc" stroke-width="2" stroke-linecap="round"/><g transform="translate(${k} ${-v}) rotate(-90)"><circle r="17" fill="rgba(4,24,31,.55)"/><circle r="17" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/><circle r="17" fill="none" stroke="#ffd37a" stroke-width="3" stroke-linecap="round" stroke-dasharray="${P0}" stroke-dashoffset="${P0*(1-Math.min(1,hold))}"/></g>`;
  lockTx.textContent=S.sp[a.sp.id]||save.dex&&save.dex[a.sp.id]?a.sp.name:'沒見過的魚';lockTx.style.transform=`translate(-50%,${v+9}px)`;
}

/* ---------- 操作 ---------- */
function setJoy(e){const b=joy.getBoundingClientRect();let x=(e.clientX-b.left-b.width/2)/42,y=(e.clientY-b.top-b.height/2)/42;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}inp.jx=x;inp.jy=-y;knob.style.transform=`translate(${(x*36).toFixed(0)}px,${(y*36).toFixed(0)}px)`;}
let jp=null,lp=null,lx=0,ly=0;
joy.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();jp=e.pointerId;try{joy.setPointerCapture(jp);}catch(_){}setJoy(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===jp)setJoy(e);});
const jend=e=>{if(e&&e.pointerId!==jp)return;jp=null;inp.jx=inp.jy=0;knob.style.transform='';};for(const k of['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(k,jend);
ui.addEventListener('pointerdown',e=>{if(e.target.closest('button')||lp!==null)return;e.preventDefault();lp=e.pointerId;lx=e.clientX;ly=e.clientY;try{ui.setPointerCapture(lp);}catch(_){}});
ui.addEventListener('pointermove',e=>{if(e.pointerId!==lp)return;const k=.0052*(R?R.cam.fov/64:1);yawT-=(e.clientX-lx)*k;pitchT=clamp(pitchT-(e.clientY-ly)*k*.85,-1.15,.95);lx=e.clientX;ly=e.clientY;});
const lend=e=>{if(e.pointerId===lp)lp=null;};for(const k of['pointerup','pointercancel','lostpointercapture'])ui.addEventListener(k,lend);
function holdKey(el,v){const off=()=>{if(inp.b===v)inp.b=0;};el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();inp.b=v;try{el.setPointerCapture(e.pointerId);}catch(_){}});for(const k of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,off);}
holdKey($('dvRise'),1);holdKey($('dvSink'),-1);
const tap=(el,f)=>el.addEventListener('click',e=>{e.stopPropagation();if(on&&!busy)f();});
tap(actB,()=>{if(act==='open')openChest();else sonar();});tap($('dvUp'),()=>end());tap($('dvPhoto'),()=>c.photo());
tap($('dvLamp'),()=>{lampOn=!lampOn;$('dvLamp').classList.toggle('on',lampOn);$('dvLamp').setAttribute('aria-pressed',String(lampOn));c.vib(10);});
const KEYS={KeyW:'f',ArrowUp:'f',KeyS:'b',ArrowDown:'b',KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r',KeyE:'u',KeyQ:'d',Space:'go',KeyF:'lamp',Escape:'up'};
for(const type of['keydown','keyup'])addEventListener(type,e=>{if(!on)return;const k=KEYS[e.code];if(!k)return;e.preventDefault();e.stopImmediatePropagation();const d=type==='keydown';if(d&&!key[k]&&!busy){if(k==='go')actB.click();else if(k==='lamp')$('dvLamp').click();else if(k==='up')end();}key[k]=d;},true);
btn.addEventListener('click',()=>start());

/* ---------- 下水、上浮 ---------- */
const canGo=()=>G.state==='idle'&&!busy&&!on&&c.ready();
function start(){
  if(!canGo())return;const no=c.refuse?.();if(no){c.toast(no,'warn',2600);return;}
  busy=true;c.Snd.init?.();btn.hidden=true;G.state='dive';c.fade(true);wait.classList.add('on');SP()?.warm('ping','seep','thrust','shutter','dip');at=place();
  const t0=performance.now(),go=()=>{let ok=true;try{ok=c.UW.prepare();}catch(e){}if(G.state!=='dive'){busy=false;wait.classList.remove('on');c.fade(false);return;}if(!ok&&performance.now()-t0<4200)requestAnimationFrame(go);else enter();};setTimeout(go,200);   // 黑幕底下先把水下備好
}
function enter(){
  wait.classList.remove('on');
  R=c.UW.roam();on=true;t=0;rise=0;still=0;hold=0;locked=null;ping=-1;cool=0;moved=0;cardT=0;tipKey='';act='';lampOn=false;$('dvLamp').classList.remove('on');marks.length=0;log={sp:[],coins:0,chest:'',pings:0,wave:[],new0:S.tip};
  const s=R.sun;yaw=yawT=Math.atan2(-s.x,-s.z)+.35;pitch=pitchT=-.02;pos.set(0,-.30,0);vel.set(0,-.75,0);R.cam.rotation.order='YXZ';want=cast().map(sp=>({sp,done:false}));shake=0;lv?.arm({open:R.open,deep:R.deep>=2.7&&!R.ice&&!window.__WON?.active?.()});for(const w of want)window.__MDL?.want?.(w.sp.id);asked=0;
  document.body.classList.add('diving');ui.hidden=false;card.classList.remove('on');moveCam(0);c.fade(false);busy=false;SP()?.shot('dip',{flat:1,dry:1,gain:.7,vary:0});SP()?.shot('plunge',{flat:1,gain:.22});c.vib([18,40,18]);uiTick(true);
}
function end(now){
  if(!on||leaving||busy&&!now)return;busy=leaving=true;if(!now)SP()?.shot('dip',{flat:1,dry:1,gain:.5,rate:1.15});rise=now?0:.001;setTimeout(()=>c.fade(true),now?0:520);
  setTimeout(()=>{leave();c.fade(false);busy=false;const m=[];if(log.sp.length)m.push('拍到'+log.sp.join('、'));if(log.chest)m.push('找到'+log.chest);if(m.length)c.toast(`${m.join('，')}${log.coins?'　🪙 +'+log.coins.toLocaleString():''}`,'good',3600);},now?170:760);
}
function leave(){on=leaving=false;lv?.leave();R?.dim?.(1);for(const a of fish)dropFish(a);fish.length=0;want=[];if(box){const g=box.g;R.scene.remove(g);box=null;}marks.length=0;jend();lp=null;inp.b=0;for(const k in key)key[k]=false;R.cam.rotation.order='XYZ';R.cam.up.set(0,1,0);c.UW.end();R=null;ui.hidden=true;document.body.classList.remove('diving');if(G.state==='dive')G.state='idle';}

/* ---------- 每幀 ---------- */
function moveCam(dt){
  const k=1-Math.exp(-dt*9),y0=yaw;yaw+=(yawT-yaw)*k;pitch+=(pitchT-pitch)*k;const rate=dt>0?(yaw-y0)/dt:0;roll+=(clamp(rate*.05-inp.x*.05,-.16,.16)-roll)*Math.min(1,dt*3);
  R.cam.position.copy(pos);R.cam.position.y+=Math.sin(t*1.1)*.012;R.cam.rotation.set(pitch+Math.sin(t*.83)*.006+shake*.010*Math.sin(t*31),yaw+shake*.008*Math.sin(t*27+1),roll+Math.sin(t*.61)*.008+shake*.016*Math.sin(t*23+2));R.cam.updateMatrixWorld(true);R.cam.matrixWorldInverse.copy(R.cam.matrixWorld).invert();R.cam.getWorldDirection(fwd);
}
function update(dt){
  if(!on||!R)return;dt=Math.min(dt,.08);t+=dt;
  inp.x=clamp((inp.jx||0)+(key.r?1:0)-(key.l?1:0),-1,1);inp.y=clamp((inp.jy||0)+(key.f?1:0)-(key.b?1:0),-1,1);inp.up=clamp((inp.b||0)+(key.u?1:0)-(key.d?1:0),-1,1);
  const sy=Math.sin(yaw),cy=Math.cos(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),MAX=1.45;
  tv.set(-sy*cp*inp.y+cy*inp.x*.75,sp*inp.y+inp.up*.8,-cy*cp*inp.y-sy*inp.x*.75).multiplyScalar(MAX);if(t<1.6&&!inp.up)tv.y-=.55*(1-t/1.6);if(rise>0){rise+=dt;tv.set(0,2.6,0);}
  vel.lerp(tv,1-Math.exp(-dt*(tv.lengthSq()>vel.lengthSq()?1.9:1.25)));   // 推進器慢慢加速，放開後在水裡滑行
  tq.copy(pos).addScaledVector(vel,dt);const r=Math.hypot(tq.x,tq.z);far=clamp((r-RANGE+1.4)/1.4,0,1);if(r>RANGE){tq.x*=RANGE/r;tq.z*=RANGE/r;}
  const lo=R.open?-8:R.bottomY(tq.x,tq.z)+.34,hi=R.ice?-.34:-.24;tq.y=clamp(tq.y,Math.min(lo,hi),hi);const hitAt=R.physics.move(pos,tq,.24);let q=hitAt.pos;
  {const wx=tq.x-pos.x,wz=tq.z-pos.z,w=Math.hypot(wx,wz),g=Math.hypot(q.x-pos.x,q.z-pos.z);   // 正面頂到東西：矮石頭就自己抬高越過去（兩顆矮石頭夾成口袋時，左右都滑不出去），木樁或大石才貼著滑過去
    const top=hitAt.contact&&!hitAt.contact.box.frame?hitAt.contact.box.max.y+.26:9,ov=w>.004&&g<w*.45&&top<hi?R.physics.move(q,{x:q.x,y:Math.min(top,q.y+dt*1.1),z:q.z},.24).pos:null;
    if(ov&&ov.y>q.y+dt*.4){q=ov;vel.y=Math.max(vel.y,0);}
    else if(w>.004&&g<w*.45){slip=slip||(Math.random()<.5?-1:1);const u=w*.8*slip,q1=R.physics.move(q,{x:q.x-wz/w*u,y:q.y,z:q.z+wx/w*u},.24).pos;if(Math.hypot(q1.x-q.x,q1.z-q.z)<w*.2){if((slipT+=dt)>.35){slip=-slip;slipT=0;}}else slipT=0;q=q1;}
    else if(g>w*.9&&w>.004&&(slipT-=dt)<-.5){slip=0;slipT=0;}}
  moved+=Math.hypot(q.x-pos.x,q.y-pos.y,q.z-pos.z);pos.set(q.x,clamp(q.y,Math.min(lo,hi),hi),q.z);
  const film=box&&box.view&&box.t<3.4&&!rise;
  if(film){const v=box.view,j=1-Math.exp(-dt*2.6);const f=R.physics.move(pos,{x:pos.x+(v.x-pos.x)*j,y:pos.y+(v.y-pos.y)*j,z:pos.z+(v.z-pos.z)*j},.2).pos;pos.set(f.x,f.y,f.z);vel.set(0,0,0);const dx=box.x-pos.x,dz=box.z-pos.z,h=Math.hypot(dx,dz);let g=Math.atan2(-dx,-dz)-yawT;while(g>Math.PI)g-=6.28318;while(g<-Math.PI)g+=6.28318;yawT+=g*j*1.4;pitchT+=(Math.atan2(box.y+.16-pos.y,Math.max(h,.2))-pitchT)*j*1.4;}
  else if(box){const dx=pos.x-box.x,dz=pos.z-box.z,d=Math.hypot(dx,dz),m=.72;if(d<m&&pos.y<box.y+.5){pos.x=box.x+dx/Math.max(d,.01)*m;pos.z=box.z+dz/Math.max(d,.01)*m;}}
  still=vel.length()<.22&&t>2?still+dt:0;moveCam(dt);R.lamp(lampOn?3.6:1.25);
  if((asked-=dt)<=0){asked=.5;addFish();layChest();}swim(dt);chestTick(dt);if(t>1.2&&!rise&&!lv?.active&&!(box&&box.t>=0&&box.t<7.2))aimAt(dt);else if(locked){locked=null;hold=0;}sonarTick(dt);hum();leviTick(dt);
  for(let i=marks.length-1;i>=0;i--)if((marks[i].life-=dt)<=0)marks.splice(i,1);
  const B=R.bubbles;B[0].set(pos.x+fwd.x*.7+.18,pos.y-.55,pos.z+fwd.z*.7,t<2.4?1-t/2.4:0);if(box)B[1].set(box.x,box.y-.05,box.z,box.t<0?.42:box.t<3?1:0);else B[1].w=0;B[3].set(pos.x+fwd.x*.6-.2,pos.y-.5,pos.z+fwd.z*.6,t<1.8?1-t/1.8:rise>0?1:0);
  if(cardT>0&&(cardT-=dt)<=0)card.classList.remove('on');drawRing();drawLock();uiT-=dt;if(uiT<=0)uiTick();
}
function near(){return box&&box.t<0&&Math.hypot(box.x-pos.x,box.y-pos.y,box.z-pos.z)<1.75;}
function setTip(k,s){if(k===tipKey)return;tipKey=k;tipEl.textContent=s;}
function uiTick(){
  uiT=.12;deepTx.textContent=(-pos.y).toFixed(1);const n=want.length,m=want.filter(w=>log.sp.includes(w.sp.name)).length;noteTx.textContent=(R.open?'深不見底':'離底 '+Math.max(0,pos.y-R.bottomY(pos.x,pos.z)).toFixed(1)+' 公尺')+(n?`　拍到 ${m}／${n} 種`:'');
  const a=near()?'open':'ping';if(a!==act){act=a;actB.innerHTML=(a==='open'?IC.open:IC.ping)+`<span>${a==='open'?'打開':'聲納'}</span>`;actB.classList.toggle('gold',a==='open');}actB.classList.toggle('wait',act==='ping'&&cool>.1);
  /* 一次只教一件事，做到了才換下一句 */
  if(S.tip===0&&moved>2.2)S.tip=1;if(S.tip===1&&log.pings)S.tip=2;if(S.tip===2&&log.sp.length){S.tip=3;c.persist();}
  if(lv?.active)setTip('levi',lv.state().t<4.5?'魚全都不見了……':'');
  else if(near())setTip('box','箱子卡在水底，按「打開」');
  else if(far>.55)setTip('far','纜線到底了，往回開');
  else if(S.tip===0)setTip('t0','左邊搖桿前進，拖曳畫面轉方向');
  else if(S.tip===1)setTip('t1','按「聲納」，聽聽看回音從哪一邊來');
  else if(locked)setTip('lock','穩住，正在拍');
  else if(!fish.length)setTip('load','魚群還在附近，再等一下');
  else if(S.tip===2)setTip('t2','慢慢靠近，把魚放在畫面中間');
  else if(box&&box.t<0&&Math.hypot(box.x-pos.x,box.z-pos.z)<5)setTip('seep','附近有一串氣泡的聲音，跟著它走');
  else if(vel.length()>1.05&&fish.some(a=>a.mode==='flee'))setTip('fast','開太快，魚被嚇跑了');
  else if(m&&m===n)setTip('all','這裡的魚都拍到了');
  else if(t>9&&log.sp.length<2)setTip('still','停著不動，膽子大的魚會自己靠過來');
  else setTip('','');
}
let seenBtn=0;
function hud(dt){   // 岸上的按鈕
  if((seenBtn-=dt)>0)return;seenBtn=.2;const ok=canGo();if(btn.hidden===ok)btn.hidden=!ok;
  const tr=diveTrace(save,place()),sp=tr&&P.SPECIES.find(q=>q.id===tr.id),s=sp?`${sp.name}在附近・還有 ${tr.left} 竿`:'';if(chipTx.textContent!==s)chipTx.textContent=s;if(chip.hidden!==!s)chip.hidden=!s;
}
return{start,end,chestSpot,update(dt){hud(dt);update(dt);},active:()=>on||busy&&G.state==='dive',data:S,
  levi:lv,state:()=>({on,t,pos:pos.toArray(),yaw,levi:lv?.state(),fish:fish.map(a=>({id:a.sp.id,L:a.L,mode:a.mode,x:a.x,y:a.y,z:a.z,shot:a.shot,d:Math.hypot(a.x-pos.x,a.y-pos.y,a.z-pos.z)})),want:want.map(w=>w.sp.id),box:box&&{x:box.x,y:box.y,z:box.z,t:box.t},pitch,v:vel.length(),marks:marks.length,act,tip:tipKey})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={diveSteer,diveTrace,DIVE_TRACE,DIVE_SKIP};
