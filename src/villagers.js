/* ===== 村民 =====
   五個村民、一隻狗、雞和鴨。走近會轉頭看你，說話時有手勢；每天三件委託、料理、烤火等時間。
   人物是微軟 Rocketbox（MIT）＋真人動作捕捉，見 tools/village/people.py。 */
function createVillagers(W,TOWN,c){
'use strict';
const T=THREE,G=c.G,save=c.save,DIR='models/village/',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),$=id=>document.getElementById(id);
const L=window.VillageLines.say,pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),UP=V(0,1,0);
const S=save.town=Object.assign({day:'',list:[],rep:{},met:{},gift:{},done:0},save.town||{});
const CAST={
  mei:{name:'湄姐',role:'湖月釣具・老闆娘',spot:'shop',at:[-6.18,1.91,19.3],yaw:1.763,rest:'idle',turn:1},
  man:{name:'阿滿姨',role:'湖畔食堂・掌廚',spot:'food',at:[10.05,1.75,17.83],yaw:-1.798,rest:'work',turn:.5},
  hai:{name:'阿海',role:'補網人',spot:'nets',at:[-6.27,0,10.99],yaw:3.63,rest:'work',turn:1},
  fu:{name:'福伯',role:'退休的老漁夫',spot:'bench',at:[-1.9,0,14.2],drop:.17,yaw:1.5,rest:'idle',turn:0,feet:1},
  chao:{name:'小潮',role:'村裡的孩子',spot:'fire',at:[-.72,0,22.75],drop:.367,yaw:.9,rest:'idle',turn:.6}
};
const people={},load=f=>new Promise((ok,no)=>new T.GLTFLoader().load(DIR+f+'.glb',ok,undefined,no));
let started=false,dog=null,birds=[],clock=0,open=null,focusK=0;
const q=new T.Quaternion(),qp=new T.Quaternion(),q2=new T.Quaternion(),v1=V(),v2=V();
function spin(b,world){b.getWorldQuaternion(q2).premultiply(world);b.parent.getWorldQuaternion(qp).invert();b.quaternion.copy(qp.multiply(q2));b.updateMatrixWorld(true);}
function dress(o,lights){o.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;m.geometry.computeBoundingSphere();m.geometry.boundingSphere.radius*=1.5;const mt=m.material=m.material.clone();mt.envMapIntensity=.7;mt.metalness=0;if(/opacity/.test(mt.name)||mt.transparent){mt.transparent=false;mt.alphaTest=.45;mt.side=T.DoubleSide;}mt.emissiveMap=mt.map;mt.emissive=new T.Color(0,0,0);lampShade(mt,lights.dir||(lights.dir=new T.Vector3(.3,.6,.5)));lights.push(mt);});}
const bonesOf=o=>{const B={};o.traverse(b=>{if(b.isBone)B[b.name.replace(/^(Bip01|beagle|chicken|duck)[ _]?/,'').replace(/[ _]/g,'')]=b;});return B;};
function start(){
  if(started||!TOWN.ready())return;started=true;
  for(const [id,k] of Object.entries(CAST))load(id).then(g=>{
    const o=g.scene,root=new T.Group(),p={id,def:k,root,o,B:bonesOf(o),mats:[],acts:{},w:{},look:0,yaw:k.yaw};dress(o,p.mats);root.add(o);root.name='npc-'+id;
    const y=k.at[1]||TOWN.floorAt(k.at[0],k.at[2])+.004-(k.drop||0);p.shade=TOWN.contact.reserve(3);p.floor=k.at[1]?()=>k.at[1]:TOWN.floorAt;root.updateMatrixWorld(true);p.face=createFace(T,p.B);if(p.B.Head)p.fwd=new T.Vector3(0,0,1).applyQuaternion(p.B.Head.getWorldQuaternion(q2).invert());root.position.set(k.at[0],y,k.at[2]);root.rotation.y=k.yaw;p.mixer=new T.AnimationMixer(o);
    for(const a of g.animations){const act=p.acts[a.name]=p.mixer.clipAction(a);p.w[a.name]=a.name===k.rest?1:0;act.play();act.time=Math.random()*a.duration;act.setEffectiveWeight(p.w[a.name]);}
    p.clean=[p.B.Neck,p.B.Head].filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));const l=TOWN.glowAt(k.at[0],k.at[2]);p.glow=lampTone(Math.max(.25,l[0]),Math.max(.17,l[1]),Math.max(.10,l[2]));TOWN.lampAt(k.at[0],k.at[2],p.mats.dir);people[id]=p;TOWN.root.add(root);TOWN.solid([k.at[0],k.at[2],.32]);
  }).catch(e=>console.warn('村民',id,e.message||e));
  load('beagle').then(g=>{const o=g.scene,root=new T.Group();dog={root,o,B:bonesOf(o),shade:TOWN.contact.reserve(3),mats:[],x:.05,z:23.25,yaw:-1.9,v:0,ph:0,near:0};dress(o,dog.mats);root.add(o);root.name='npc-dog';TOWN.root.add(root);dog.rest=Object.values(dog.B).map(b=>({b,q:b.quaternion.clone()}));}).catch(()=>{});
  Promise.all([load('chicken'),load('duck')]).then(([a,b])=>{
    for(const [g,x,z,kind] of [[a,7.4,30.6,'hen'],[a,8.3,31.5,'hen'],[b,-5.4,-2.2,'duck'],[b,-6.3,-3.1,'duck']]){const o=T.SkeletonUtils?T.SkeletonUtils.clone(g.scene):g.scene.clone(true),r=new T.Group(),k={root:r,o,B:bonesOf(o),shade:kind==='hen'?TOWN.contact.reserve(1):-1,mats:[],kind,x,z,hx:x,hz:z,yaw:Math.random()*6,v:0,t:Math.random()*3,ph:Math.random()*6,peck:0};dress(o,k.mats);r.add(o);TOWN.root.add(r);k.rest=Object.values(k.B).map(b=>({b,q:b.quaternion.clone()}));birds.push(k);}
  }).catch(()=>{});
}
const has=(p,n)=>p.acts[n]?n:p.def.rest;
/* 每個村民：看著走近的人；說話時換手勢動作，站著的會把身體轉過來 */
function person(p,dt,near){
  const talking=open&&open.who===p.id,me=TOWN.me,dx=me.x-p.root.position.x,dz=me.z-p.root.position.z,d=Math.hypot(dx,dz),to=Math.atan2(dx,dz);
  const want=talking?(open.t<3.4||open.greet?has(p,open.greet&&p.acts.wave&&open.t<3?'wave':p.acts.cheer&&open.joy?'cheer':'talk'):has(p,'idle')):p.def.rest;
  for(const k in p.acts){const g=k===want?1:0;p.w[k]+=(g-p.w[k])*ease(5,dt);p.acts[k].enabled=p.w[k]>.004;p.acts[k].setEffectiveWeight(p.w[k]);}
  const goal=talking&&p.def.turn?p.def.yaw+wrap(to-p.def.yaw)*p.def.turn:p.def.yaw;p.yaw+=wrap(goal-p.yaw)*ease(4,dt);p.root.rotation.y=p.yaw;
  if(!near)return;for(const k of p.clean)k.b.quaternion.copy(k.q);p.mixer.update(dt);for(const k of p.clean)k.q.copy(k.b.quaternion);
  const a=wrap(to-p.yaw),see=(d<5.2&&TOWN.active()&&Math.abs(a)<1.75)?clamp(a,-1.05,1.05):0;p.look+=(see-p.look)*ease(4,dt);
  {const on=talking||see!==0,speak=window.AnglerVoice?.mouth?.('v-'+p.id),typing=talking&&open.t<open.len?Math.max(0,.30+.30*Math.sin(clock*19)*Math.sin(clock*7.3+1)):0;
    p.face.step(dt,speak!=null?speak:typing,on?clamp(a-p.look*.9,-.42,.42):0,0,on);}
  if(Math.abs(p.look)>.01){p.root.updateMatrixWorld(true);if(p.B.Neck)spin(p.B.Neck,q.setFromAxisAngle(UP,p.look*.4));if(p.B.Head)spin(p.B.Head,q.setFromAxisAngle(UP,p.look*.5));}
  /* 抬頭看著你說話：蹲著、低頭做事的人也會把臉抬起來。說話時看向鏡頭那一側，眼神才對得上 */
  p.nod=(p.nod||0)+((see!==0||talking&&d<5.2?1:0)-(p.nod||0))*ease(4,dt);
  if(p.nod>.01&&p.fwd&&p.B.Head){
    p.root.updateMatrixWorld(true);p.B.Head.getWorldPosition(v1);W.camera.getWorldPosition(v2);const k=talking?.6:0,tx=me.x+(v2.x-me.x)*k,ty=me.y+(v2.y-me.y)*k,tz=me.z+(v2.z-me.z)*k,want2=Math.atan2(ty-v1.y-.06,Math.max(.4,Math.hypot(tx-v1.x,tz-v1.z)));
    v2.copy(p.fwd).applyQuaternion(p.B.Head.getWorldQuaternion(q2)).normalize();const now=Math.asin(clamp(v2.y,-1,1)),up=clamp(want2-now,-.45,.95)*p.nod,l=Math.hypot(v2.x,v2.z)||1;v1.set(-v2.z/l,0,v2.x/l);
    if(Math.abs(up)>.01){if(p.B.Neck)spin(p.B.Neck,q.setFromAxisAngle(v1,up*.45));spin(p.B.Head,q.setFromAxisAngle(v1,up*.50));}
  }
  p.root.updateMatrixWorld(true);if(p.def.feet)for(const s of['L','R'])stepDown(p,s);TOWN.contact.person(p.shade,p.B,p.floor);
}
/* 坐著的人腳要踩到地：量出腳踝離地多高，彎膝蓋把腳放下去，腳掌放平 */
const hp=V(),kp=V(),ap=V(),tp=V(),ax=V(),d1=V(),d2=V(),fq=new T.Quaternion();
function stepDown(p,s){
  const up=p.B[s+'Thigh'],lo=p.B[s+'Calf'],end=p.B[s+'Foot'],toe=p.B[s+'Toe0'];if(!up||!lo||!end||!toe)return;up.getWorldPosition(hp);lo.getWorldPosition(kp);end.getWorldPosition(ap);
  // 目標：膝蓋前面一點點、腳踝離地 .10
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),a=hp.distanceTo(kp),b=kp.distanceTo(ap),k=(kp.x-hp.x)*fx+(kp.z-hp.z)*fz;tp.set(kp.x+fx*(.02-Math.max(0,k-.44)*.5),0,kp.z+fz*(.02-Math.max(0,k-.44)*.5));tp.y=p.floor(tp.x,tp.z)+.10;
  d1.copy(tp).sub(hp);const D=Math.min(d1.length(),(a+b)*.995);d1.normalize();const c0=clamp((a*a+D*D-b*b)/(2*a*D),-1,1),h=Math.acos(c0);ax.set(fx,0,fz).cross(d1).normalize();            // 膝蓋朝前方彎
  d2.copy(d1).applyAxisAngle(ax,-h);if(d2.x*fx+d2.z*fz<d1.x*fx+d1.z*fz)d2.copy(d1).applyAxisAngle(ax,h);
  d1.copy(kp).sub(hp).normalize();spin(up,q.setFromUnitVectors(d1,d2));lo.getWorldPosition(kp);end.getWorldPosition(ap);d1.copy(ap).sub(kp).normalize();d2.copy(tp).sub(kp).normalize();spin(lo,q.setFromUnitVectors(d1,d2));
  end.getWorldPosition(ap);toe.getWorldPosition(kp);d1.copy(kp).sub(ap);const n=d1.length();d1.normalize();d2.set(d1.x,0,d1.z).normalize().multiplyScalar(Math.sqrt(Math.max(.01,1-.0081/(n*n))));d2.y=-.09/n;d2.normalize();spin(end,q.setFromUnitVectors(d1,d2));
}
/* 狗：玩家在廣場附近走動就跟上來，停下就坐著搖尾巴 */
function dogStep(k,dt){
  const me=TOWN.me,on=TOWN.active()&&me.z>9,dx=me.x-k.x,dz=me.z-k.z,d=Math.hypot(dx,dz);let tx=.05,tz=23.25,keep=.15;
  if(on&&d<9&&(S.met.chao||d<3.5)){tx=me.x+Math.sin(me.face)*1.05+Math.cos(me.face)*.75;tz=me.z+Math.cos(me.face)*1.05-Math.sin(me.face)*.75;keep=.55;}
  const ex=tx-k.x,ez=tz-k.z,e=Math.hypot(ex,ez),go=e>keep+(k.v>.2?0:.5)?clamp(e*1.5,.7,3.5):0;k.v+=(go-k.v)*ease(5,dt);if(!go&&k.v<.05)k.v=0;
  if(k.v>.02){const a=Math.atan2(ex,ez);k.yaw+=wrap(a-k.yaw)*ease(7,dt);const p={x:k.x+Math.sin(k.yaw)*k.v*dt,z:k.z+Math.cos(k.yaw)*k.v*dt};TOWN.push(p,.2);k.x=p.x;k.z=p.z;}
  else if(on&&d<4)k.yaw+=wrap(Math.atan2(dx,dz)-k.yaw)*ease(3,dt);
  k.root.position.set(k.x,TOWN.floorAt(k.x,k.z),k.z);k.root.rotation.y=k.yaw;for(const r of k.rest)r.b.quaternion.copy(r.q);k.root.updateMatrixWorld(true);
  k.ph+=k.v*dt*7.2;const m=Math.min(1,k.v/1.1),side=v1.set(Math.cos(k.yaw),0,-Math.sin(k.yaw)),B=k.B,sw=Math.sin(k.ph)*.55*m,rot=(b,ang)=>{if(b)spin(b,q.setFromAxisAngle(side,ang));};
  rot(B.LUpperArm,sw);rot(B.RUpperArm,-sw);rot(B.LThigh,-sw);rot(B.RThigh,sw);rot(B.LCalf,Math.max(0,Math.sin(k.ph+1.2))*.5*m);rot(B.RCalf,Math.max(0,-Math.sin(k.ph+1.2))*.5*m);
  const wag=Math.sin(clock*(on&&d<4?13:5))*(on&&d<4?.5:.2);for(const n of['Tail','Tail1','Tail2'])if(B[n])spin(B[n],q.setFromAxisAngle(UP,wag*.6));
  if(B.Head&&on&&d<5&&k.v<.3)spin(B.Head,q.setFromAxisAngle(side,-.22-.06*Math.sin(clock*1.7)));k.root.position.y+=Math.abs(Math.sin(k.ph))*.025*m;
  const fy=TOWN.floorAt(k.x,k.z),sx=Math.sin(k.yaw),sz=Math.cos(k.yaw);if(k.shade>=0){TOWN.contact.put(k.shade,k.x+sx*.16,fy,k.z+sz*.16,.30,.24,k.yaw,.60);TOWN.contact.put(k.shade+1,k.x-sx*.20,fy,k.z-sz*.20,.30,.24,k.yaw,.60);TOWN.contact.put(k.shade+2,k.x,fy,k.z,.52,.92,k.yaw,.34);}
}
function birdStep(k,dt){
  if((k.t-=dt)<0){k.t=1.2+Math.random()*3.4;k.go=Math.random()<.55;k.turn=(Math.random()-.5)*2.2;k.pk=!k.go&&Math.random()<.8;}
  const home=Math.hypot(k.x-k.hx,k.z-k.hz),max=k.kind==='duck'?2.6:2.1;
  if(k.kind==='duck'){k.v+=((k.go?.42:.10)-k.v)*ease(2,dt);k.yaw+=(home>max?wrap(Math.atan2(k.hx-k.x,k.hz-k.z)-k.yaw)*.9:k.turn*.35)*dt;k.x+=Math.sin(k.yaw)*k.v*dt;k.z+=Math.cos(k.yaw)*k.v*dt;const y=W.swell?W.swell(k.x,k.z,G.t):0;k.root.position.set(k.x,y-.075,k.z);k.root.rotation.set(Math.sin(clock*1.6+k.ph)*.03,k.yaw,Math.sin(clock*1.2+k.ph)*.04,'YXZ');return;}
  k.v+=((k.go?.55:0)-k.v)*ease(6,dt);k.yaw+=(home>max?wrap(Math.atan2(k.hx-k.x,k.hz-k.z)-k.yaw)*3:k.go?k.turn*.6:0)*dt;const p={x:k.x+Math.sin(k.yaw)*k.v*dt,z:k.z+Math.cos(k.yaw)*k.v*dt};TOWN.push(p,.15);k.x=p.x;k.z=p.z;
  k.root.position.set(k.x,TOWN.groundY(k.x,k.z),k.z);k.root.rotation.y=k.yaw;for(const r of k.rest)r.b.quaternion.copy(r.q);k.root.updateMatrixWorld(true);k.ph+=k.v*dt*15;const side=v1.set(Math.cos(k.yaw),0,-Math.sin(k.yaw)),m=Math.min(1,k.v*2);
  if(k.B.LThigh)spin(k.B.LThigh,q.setFromAxisAngle(side,Math.sin(k.ph)*.5*m));if(k.B.RThigh)spin(k.B.RThigh,q.setFromAxisAngle(side,-Math.sin(k.ph)*.5*m));
  k.peck+=((k.pk?.5+.5*Math.sin(clock*9+k.ph):0)-k.peck)*ease(10,dt);if(k.B.Neck)spin(k.B.Neck,q.setFromAxisAngle(side,k.peck*1.15));
  if(k.shade>=0)TOWN.contact.put(k.shade,k.x,TOWN.groundY(k.x,k.z),k.z,.26,.34,k.yaw,.52);
}

/* ---------- 委託 ---------- */
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
const rngOf=s=>{let h=2166136261;for(const k of s)h=Math.imul(h^k.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};};
const ASK={
  man:(r,sp)=>({t:'catch',sp:sp.id,n:sp.rar?1:2}),
  mei:r=>({t:'perfect',n:2+(r()*2|0)}),
  hai:r=>({t:'weight',n:4+(r()*5|0)}),
  fu:r=>({t:r()<.5?'night':'dawn',n:1}),
  chao:r=>({t:'size',n:28+(r()*5|0)*4})
};
/* 舊存檔裡的委託帶著舊句子：一律以現在的台詞為準 */
const askOf=q=>L[q.who].ask[q.t==='dawn'?1:0],thxOf=q=>L[q.who].thx[0];
/* 聊天：不連續講同一句；下雨、入夜時有一半機會講當下的事 */
const last={};
function chat(who){const k=L[who],now=[];if((W.U.uRain?.value||0)>.25)now.push(...k.rain);if(TOWN.night()>.6)now.push(...k.night);let t;for(let i=0;i<8;i++){t=now.length&&Math.random()<.5?pick(now):pick(k.talk);if(t!==last[who])break;}last[who]=t;return t;}
function pool(){return c.species().filter(s=>!s.special&&(s.rar||0)<=1&&!s.water&&!s.loc&&!(s.spots&&!s.spots.includes('dock'))&&(s.lvl?.[0]||1)<=Math.max(8,save.lv)&&!/item/.test(s.id));}
function refresh(){
  const d=today();if(S.day===d&&S.list.length)return;const keep=S.list.filter(q=>q.on&&!q.paid),r=rngOf(d+(save.lv>>3)),ids=Object.keys(CAST);S.day=d;
  for(let i=ids.length-1;i>0;i--){const j=r()*(i+1)|0;[ids[i],ids[j]]=[ids[j],ids[i]];}
  const P=pool();S.list=keep.slice(0,3);for(const who of ids){if(S.list.length>=3+keep.length||S.list.some(q=>q.who===who))continue;const sp=P[r()*P.length|0]||{id:'bluegill',name:'藍鰓太陽魚',rar:0},a=ASK[who](r,sp);S.list.push({who,t:a.t,sp:a.sp,n:a.n,have:0,on:0,paid:0,coin:Math.round((260+r()*220)*(1+Math.min(60,save.lv)*.035)/10)*10,xp:Math.round(60+save.lv*3.2)});if(S.list.length>=5)break;}
  c.persist();
}
const nameOf=id=>(c.species().find(s=>s.id===id)||{}).name||id;
const goal=q=>q.t==='catch'?nameOf(q.sp)+' '+Math.min(q.have,q.n)+'/'+q.n+' 尾':q.t==='perfect'?'完美起鉤 '+Math.min(q.have,q.n)+'/'+q.n+' 次':q.t==='weight'?'漁獲 '+Math.min(q.have,q.n).toFixed(q.have%1&&q.have<q.n?1:0)+'/'+q.n+' 公斤':q.t==='night'?'入夜後釣到 '+Math.min(q.have,1)+'/1 條':q.t==='dawn'?'清晨釣到 '+Math.min(q.have,1)+'/1 條':'釣到 '+q.n+' 公分以上 '+(q.have?'1':'0')+'/1 條';
const full=q=>q.t==='size'?!!q.have:q.have>=q.n;
function onCatch(fd,o){
  if(!fd||fd.item||!fd.sp)return;let hit=null;for(const q of S.list){if(!q.on||q.paid||full(q))continue;const was=q.have;
    if(q.t==='catch'&&fd.sp.id===q.sp)q.have++;else if(q.t==='perfect'&&o.perfect)q.have++;else if(q.t==='weight')q.have=+(q.have+(fd.w||0)).toFixed(2);else if(q.t==='night'&&o.per==='night')q.have=1;else if(q.t==='dawn'&&o.per==='dawn')q.have=1;else if(q.t==='size'&&(fd.L||0)*100>=q.n)q.have=1;
    if(q.have!==was)hit=q;}
  if(hit){c.persist();const k=CAST[hit.who].name;setTimeout(()=>{const E=window.__SENSE,m=full(hit)?'📜 委託完成！回去找'+k+'領報酬':'📜 '+k+'的委託：'+goal(hit);E?.tip?E.tip(m,'good',2600,['free'],120):c.toast(m,'good',2600);},1500);}
}
/* 追蹤哪一件：做完還沒交的優先，其次是進行中的；都沒有就提醒去認識村民 */
function tracked(){const done=S.list.find(q=>q.on&&!q.paid&&full(q));if(done)return{who:done.who,q:done,ready:true};const on=S.list.find(q=>q.on&&!q.paid);if(on)return{who:on.who,q:on};if(!S.met.mei)return{who:'mei',hello:true};const fresh=Object.keys(CAST).find(k=>!S.met[k]);return fresh?{who:fresh,hello:true}:null;}

/* ---------- 對話面板 ---------- */
const box=document.createElement('div');box.id='talk';box.hidden=true;box.setAttribute('role','dialog');box.innerHTML='<div class="tk-head"><b></b><small></small><i></i><button type="button" class="tk-x" aria-label="結束對話">✕</button></div><p></p><div class="tk-list"></div><div class="tk-row"></div>';document.body.appendChild(box);
const [nameE,roleE,heartE,sayE,listE,rowE]=['.tk-head b','.tk-head small','.tk-head i','p','.tk-list','.tk-row'].map(s=>box.querySelector(s));
box.querySelector('.tk-x').addEventListener('click',close);for(const e of['pointerdown','pointermove'])box.addEventListener(e,x=>x.stopPropagation());
let typing=0;
function say(text){clearInterval(typing);const voiced=window.VillageLines.of(text);if(voiced)window.AnglerVoice?.say(voiced,'talk');else window.AnglerVoice?.stop('talk');let i=0;sayE.setAttribute('aria-label',text);sayE.textContent='';if(matchMedia('(prefers-reduced-motion:reduce)').matches){sayE.textContent=text;return;}typing=setInterval(()=>{i+=2;sayE.textContent=text.slice(0,i);if(i>=text.length)clearInterval(typing);},34);if(open){open.t=0;open.len=text.length*.17+.3;}}
sayE.addEventListener('click',()=>{clearInterval(typing);sayE.textContent=sayE.getAttribute('aria-label')||'';});
function buttons(list){rowE.textContent='';for(const [t,f,k] of list){const b=document.createElement('button');b.type='button';b.textContent=t;if(k)b.className=k;b.addEventListener('click',()=>{c.tick&&c.tick();f();});rowE.appendChild(b);}}
function rows(list){listE.textContent='';listE.hidden=!list.length;for(const r of list){const b=document.createElement(r.act?'button':'div');if(r.act)b.type='button';b.className='tk-item'+(r.on?' on':'');const l=document.createElement('span'),s=document.createElement('small'),m=document.createElement('em');l.textContent=r.name;s.textContent=r.note||'';m.textContent=r.right||'';const w=document.createElement('div');w.append(l,s);b.append(w,m);if(r.act)b.addEventListener('click',()=>{c.tick&&c.tick();r.act();});listE.appendChild(b);}}
const hearts=who=>{const r=S.rep[who]||0,n=Math.min(5,Math.floor(r/2));return '♥'.repeat(n)+'♡'.repeat(5-n);};
function face(who){const p=people[who],k=CAST[who],x=p?p.root.position.x:k.at[0],z=p?p.root.position.z:k.at[2];const hy=p?.B.Head?p.B.Head.getWorldPosition(v1).y+.07:undefined,tall=innerHeight>innerWidth;TOWN.focus(x,z,p?p.root.position.y:undefined,who==='chao'?.95:who==='fu'?1.22:1.45,who==='man'?2.5:tall?1.85:2.1,undefined,hy);}
function talk(who){
  const k=CAST[who];refresh();open={who,t:0,greet:false};box.hidden=false;document.body.classList.add('talking');nameE.textContent=k.name;roleE.textContent=k.role;heartE.textContent=hearts(who);face(who);
  if(S.met[who]&&window.__STORY?.talkOf?.(who)){tell(who);return;}
  if(!S.met[who]){S.met[who]=1;open.greet=true;c.persist();say(L[who].hi[0]);rows([]);buttons([['接著說',()=>{open.greet=false;if(who==='mei'&&!S.gift.hello){S.gift.hello=1;save.coins+=300;save.baits=save.baits||{};save.baits.shrimp=(save.baits.shrimp||0)+5;c.setCoins();c.sync();c.persist();c.toast('湄姐的見面禮：🪙300、活蝦 ×5','good',2800);}say(L[who].hi[1]);menu(who);}]]);return;}
  say(chat(who));menu(who);
}
/* 手記裡的事：一句一句聽完才算 */
function tell(who){const tale=window.__STORY?.talkOf?.(who);if(!tale)return menu(who);open.greet=true;rows([]);let i=0;const step=()=>{say(tale.lines[i]);i++;buttons(i<tale.lines.length?[['接著說',step,'main']]:[['我知道了',()=>{if(open)open.greet=false;tale.done();menu(who);},'main']]);};step();}
function menu(who){
  const qv=S.list.find(q=>q.who===who&&!q.paid),b=[];rows([]);if(window.__STORY?.talkOf?.(who))b.push(['問那件事',()=>tell(who),'main']);heartE.textContent=hearts(who);
  if(qv&&qv.on&&full(qv))b.push(['交付委託',()=>pay(qv),'main']);else if(qv&&!qv.on)b.push(['有事要幫忙嗎',()=>offer(qv),'main']);else if(qv)rows([{name:'委託進行中，點一下帶你過去',note:goal(qv),right:'🪙'+qv.coin,act:()=>{close();window.__GUIDE?.folk(qv);}}]);
  if(who==='mei')b.push(['逛逛釣具舖',()=>{close();c.shop();}]);if(who==='man')b.push(['點一道菜',dishes]);if(who==='chao')b.push(['坐下烤火',rest]);if(who==='hai')b.push(['看看哪裡能去',()=>{close();c.map();}]);if(who==='fu')b.push(['請教釣法',tips]);
  b.push(['聊聊天',()=>say(chat(who))],['先走了',close]);buttons(b);
}
function offer(q){say(askOf(q));rows([{name:goal(q),note:'報酬：🪙'+q.coin+'、經驗 '+q.xp+'、好感',right:''}]);buttons([['沒問題',()=>{q.on=1;c.persist();rows([]);say(L[q.who].ok[0]);menu(q.who);},'main'],['下次吧',()=>{menu(q.who);}]]);}
function pay(q){
  q.paid=1;S.done++;S.rep[q.who]=(S.rep[q.who]||0)+1;save.coins+=q.coin;c.setCoins();c.addXP(q.xp);open.joy=true;setTimeout(()=>{if(open)open.joy=false;},2600);let more='';const r=S.rep[q.who];save.baits=save.baits||{};
  if(r%2===0&&r<=10){const gift={mei:['live',4,'活魚餌'],man:['shrimp',8,'活蝦'],hai:['live',3,'活魚餌'],fu:['moon',1,'月光餌'],chao:['shrimp',6,'活蝦']}[q.who];save.baits[gift[0]]=(save.baits[gift[0]]||0)+gift[1];more='，還多送了'+gift[2]+' ×'+gift[1];}
  c.sync();c.persist();c.coin();c.toast('🪙'+q.coin+'　經驗 +'+q.xp+more,'good',3200);say(thxOf(q));menu(q.who);
}
const DISH=[{n:'炭烤鱸魚',fx:'meal_str',d:'💪 力氣：魚累得更快',m:10,p:380},{n:'山菜魚湯',fx:'luck',d:'🍀 好運：更容易遇到稀有魚',m:8,p:520},{n:'蔥油河蝦',fx:'glow',d:'♨️ 咬餌更快',m:8,p:420}];
function dishes(){
  const free=(S.rep.man||0)>=2&&S.freeDay!==today(),left=id=>Math.ceil(((save.fx?.[id]||0)-Date.now())/6e4);say(free?L.man.free[0]:L.man.dish[0]);
  rows(DISH.map(k=>({name:k.n,note:k.d+' '+k.m+' 分鐘'+(left(k.fx)>0?'（剩 '+left(k.fx)+' 分）':''),right:free?'請客':'🪙'+k.p,act:()=>{
    if(!free&&save.coins<k.p){say(L.man.poor[0]);return;}if(free)S.freeDay=today();else{save.coins-=k.p;c.setCoins();}
    save.fx=save.fx||{};save.fx[k.fx]=Math.max(save.fx[k.fx]||0,Date.now())+k.m*6e4;c.persist();window.__ECO?.render?.();c.coin();c.toast('🍽 '+k.n+'：'+k.d+' '+k.m+' 分鐘','good',2800);dishes();say(L.man.eat[0]);}})));
  buttons([['吃飽了',()=>menu('man')]]);
}
function rest(){say(L.chao.fire[0]);const h=((G.hour%24)+24)%24;rows([['清晨',5.6,'魚口最好，湖面有霧'],['正午',11.5,'水色最清楚'],['黃昏',17.6,'滿天彩霞'],['深夜',21.5,'全村的燈都亮了']].map(([n,t,d])=>({name:'等到'+n,note:d,right:String(Math.floor(t)).padStart(2,'0')+':'+String(Math.round(t%1*60)).padStart(2,'0'),act:()=>{close();c.pass(t+(t<=h?24:0)+Math.floor(G.hour/24)*24,n);}})));buttons([['再等等',()=>menu('chao')]]);}
function tips(){
  const per=c.period(),P=pool().filter(s=>(s.time?.[per]??1)>=1).sort((a,b)=>(b.time?.[per]??1)-(a.time?.[per]??1)).slice(0,3),n={dawn:0,day:1,dusk:2,night:3}[per]||0;
  say(L.fu.tip[n]);rows(P.map(s=>{const k=c.bait(s);return{name:s.name,note:'愛吃 '+k,right:(s.time?.[per]??1)>=1.3?'很活躍':'活躍'};}));buttons([['記下了',()=>menu('fu')]]);
}
function board(){
  refresh();open={who:null,t:0};box.hidden=false;document.body.classList.add('talking');nameE.textContent='漁村公告';roleE.textContent='今日委託每天更新';heartE.textContent='';TOWN.focus(3.35,12.4,TOWN.groundY(3.35,12.4),1.45,2.6,{x:2.57,z:10.56});say('完成過 '+S.done+' 件委託。點一張就帶你去找那個人。');
  rows(S.list.map(q=>({name:CAST[q.who].name+'：'+goal(q),note:q.paid?'已完成':q.on?(full(q)?'可以回去交付了':'進行中'):'還沒接下',right:q.paid?'✓':'🪙'+q.coin,on:q.on&&!q.paid,act:q.paid?null:()=>{close();if(q.on&&!full(q)&&window.__GUIDE)window.__GUIDE.folk(q);else go(q.who);}})));
  buttons([['目標與成就',()=>{close();c.goals();}],['釣魚大賽',()=>{close();c.tour();}],['看完了',close]]);
}
function close(){if(!open)return;open=null;window.AnglerVoice?.stop('talk');clearInterval(typing);box.hidden=true;document.body.classList.remove('talking');TOWN.focus(null);}
function go(who){return TOWN.walkTo(CAST[who].spot,()=>{if(!open)talk(who);});}

/* ---------- 追蹤提示：HUD 上的一張小牌，點了就沿石板路走過去 ---------- */
const chip=document.createElement('button');chip.type='button';chip.id='quest';chip.className='chip sm';chip.hidden=true;chip.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 18-7-4-7 4z" fill="currentColor"/></svg><span></span><b></b>';
($('top3')?.parentElement||document.body).appendChild(chip);
/* 內容與點擊由 src/guide.js 接手：不只村裡，任何地方、任何任務都追得到 */
/* ---------- 每格 ---------- */
function update(dt){
  if(!TOWN.root.visible)return;start();clock+=dt;if(open)open.t+=dt;const n=TOWN.night(),cx=W.player.position.x,cz=W.player.position.z;
  for(const p of Object.values(people)){const d=Math.hypot(p.root.position.x-cx,p.root.position.z-cz);person(p,dt,d<26);for(const m of p.mats)m.emissive.setRGB(p.glow[0]*n*1.9,p.glow[1]*n*1.9,p.glow[2]*n*1.9);}
  if(dog){dogStep(dog,dt);const g0=TOWN.glowAt(dog.x,dog.z),g=lampTone(g0[0]+.1,g0[1]+.06,g0[2]+.03);TOWN.lampAt(dog.x,dog.z,dog.mats.dir);for(const m of dog.mats)m.emissive.setRGB(g[0]*n*1.9,g[1]*n*1.9,g[2]*n*1.9);}
  for(const b of birds)birdStep(b,dt);
  if(open&&(!TOWN.active()||G.state!=='idle'))close();
}
refresh();
return{update,talk,board,close,go,onCatch,isOpen:()=>!!open,tracked,goal,goalDone:full,state:S,cast:CAST,people};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVillagers};
