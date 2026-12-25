/* ===== 村民 =====
   五個村民、一隻狗、雞和鴨。走近會轉頭看你，說話時有手勢；每天三件委託、料理、烤火等時間。
   人物是微軟 Rocketbox（MIT）＋真人動作捕捉，見 tools/village/people.py。 */
function createVillagers(W,TOWN,c){
'use strict';
const T=THREE,G=c.G,save=c.save,DIR='models/village/',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),$=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),UP=V(0,1,0);
const S=save.town=Object.assign({day:'',list:[],rep:{},met:{},gift:{},done:0},save.town||{});
const CAST={
  mei:{name:'湄姐',role:'湖月釣具・老闆娘',spot:'shop',at:[-6.18,1.91,19.3],yaw:1.763,rest:'idle',turn:1,
    hi:['第一次見？我是湄姐，這間釣具舖從我阿爸手上接下來的。碼頭後面這一村，就我們幾戶人家。','缺餌、缺線都找我。修竿也行，斷在哪裡我一看就知道你怎麼用力的。'],
    talk:['今天水色不錯，餌挑對比竿子貴重要。','別人都說魚聰明，其實是你的影子太長。','浮標先試探兩下，第三下才是真的，記住啊。','我阿爸說，湖有自己的脾氣，順著它就好。']},
  man:{name:'阿滿姨',role:'湖畔食堂・掌廚',spot:'food',at:[10.05,1.75,17.83],yaw:-1.798,rest:'work',turn:.5,
    hi:['哎呀，生面孔！坐，先喝口熱湯再說。我叫阿滿，這村子的人都在我這裡吃飯。','你釣得到魚，我就煮得出味道。吃飽了手才穩。'],
    talk:['魚要現殺，湯要慢火，人要睡飽。','福伯又把藥忘在桌上了，你看到他幫我唸兩句。','下雨天鱸魚最肥，我都等那幾天。','那盞紅燈籠亮著，就是還有湯。']},
  hai:{name:'阿海',role:'補網人',spot:'nets',at:[-6.27,0,10.99],yaw:3.63,rest:'work',turn:1,
    hi:['喔，你踩到我的網了……開玩笑的。我叫阿海，船和網都歸我修。','晚上看到湖中間有光，別急著划過去，先看清楚是月亮還是燈。'],
    talk:['網破一個洞，補三個結。急不得。','划船看風，不要看浪，浪會騙人。','枯木底下有大傢伙，我的鉤子都送給牠了。','船底刮到石頭的聲音，我在這裡都聽得見。']},
  fu:{name:'福伯',role:'退休的老漁夫',spot:'bench',at:[-1.9,0,14.2],drop:.17,yaw:1.5,rest:'idle',turn:0,
    hi:['坐。看湖不用錢。大家叫我福伯，在這湖上六十年了。','我有個老搭檔，一支竹竿拋得比誰都遠。他常說，等魚的時候才看得見自己。'],
    talk:['年輕的時候追大魚，現在喜歡看小魚翻身。','天剛亮那半個鐘頭，抵得過一整個下午。','風從山那邊來，魚就靠我們這邊。','別數釣到幾條，數你安靜了多久。']},
  chao:{name:'小潮',role:'村裡的孩子',spot:'fire',at:[-.72,0,22.75],yaw:.9,rest:'idle',turn:.6,
    hi:['哇，你背的包包好大！我叫小潮，牠叫浪花，牠會跟喜歡的人走喔！','你可以坐下來烤火，火邊的時間過得特別快，一下子就天黑了。'],
    talk:['浪花昨天追鴨子，結果自己掉進水裡！','我以後要釣到比福伯那條還大的！','晚上這裡全部的燈會一起亮，超漂亮的。','我知道哪裡有貓的雕像，在湄姐門口！']}
};
const people={},load=f=>new Promise((ok,no)=>new T.GLTFLoader().load(DIR+f+'.glb',ok,undefined,no));
let started=false,dog=null,birds=[],clock=0,open=null,focusK=0;
const q=new T.Quaternion(),qp=new T.Quaternion(),q2=new T.Quaternion(),v1=V(),v2=V();
function spin(b,world){b.getWorldQuaternion(q2).premultiply(world);b.parent.getWorldQuaternion(qp).invert();b.quaternion.copy(qp.multiply(q2));b.updateMatrixWorld(true);}
function dress(o,lights){o.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;m.geometry.computeBoundingSphere();m.geometry.boundingSphere.radius*=1.5;const mt=m.material=m.material.clone();mt.envMapIntensity=.7;mt.metalness=0;if(/opacity/.test(mt.name)||mt.transparent){mt.transparent=false;mt.alphaTest=.45;mt.side=T.DoubleSide;}mt.emissiveMap=mt.map;mt.emissive=new T.Color(0,0,0);lights.push(mt);});}
const bonesOf=o=>{const B={};o.traverse(b=>{if(b.isBone)B[b.name.replace(/^(Bip01|beagle|chicken|duck)[ _]?/,'').replace(/[ _]/g,'')]=b;});return B;};
function start(){
  if(started||!TOWN.ready())return;started=true;
  for(const [id,k] of Object.entries(CAST))load(id).then(g=>{
    const o=g.scene,root=new T.Group(),p={id,def:k,root,o,B:bonesOf(o),mats:[],acts:{},w:{},look:0,yaw:k.yaw};dress(o,p.mats);root.add(o);root.name='npc-'+id;
    const y=k.at[1]||TOWN.groundY(k.at[0],k.at[2])+.01-(k.drop||0);root.position.set(k.at[0],y,k.at[2]);root.rotation.y=k.yaw;p.mixer=new T.AnimationMixer(o);
    for(const a of g.animations){const act=p.acts[a.name]=p.mixer.clipAction(a);p.w[a.name]=a.name===k.rest?1:0;act.play();act.time=Math.random()*a.duration;act.setEffectiveWeight(p.w[a.name]);}
    p.clean=[p.B.Neck,p.B.Head].filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));const l=TOWN.glowAt(k.at[0],k.at[2]);p.glow=[Math.max(.25,l[0]),Math.max(.15,l[1]),Math.max(.07,l[2])];people[id]=p;TOWN.root.add(root);TOWN.solid([k.at[0],k.at[2],.32]);
  }).catch(e=>console.warn('村民',id,e.message||e));
  load('beagle').then(g=>{const o=g.scene,root=new T.Group();dog={root,o,B:bonesOf(o),mats:[],x:.05,z:23.25,yaw:-1.9,v:0,ph:0,near:0};dress(o,dog.mats);root.add(o);root.name='npc-dog';TOWN.root.add(root);dog.rest=Object.values(dog.B).map(b=>({b,q:b.quaternion.clone()}));}).catch(()=>{});
  Promise.all([load('chicken'),load('duck')]).then(([a,b])=>{
    for(const [g,x,z,kind] of [[a,7.4,30.6,'hen'],[a,8.3,31.5,'hen'],[b,-5.4,-2.2,'duck'],[b,-6.3,-3.1,'duck']]){const o=T.SkeletonUtils?T.SkeletonUtils.clone(g.scene):g.scene.clone(true),r=new T.Group(),k={root:r,o,B:bonesOf(o),mats:[],kind,x,z,hx:x,hz:z,yaw:Math.random()*6,v:0,t:Math.random()*3,ph:Math.random()*6,peck:0};dress(o,k.mats);r.add(o);TOWN.root.add(r);k.rest=Object.values(k.B).map(b=>({b,q:b.quaternion.clone()}));birds.push(k);}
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
  if(Math.abs(p.look)>.01){p.root.updateMatrixWorld(true);if(p.B.Neck)spin(p.B.Neck,q.setFromAxisAngle(UP,p.look*.4));if(p.B.Head)spin(p.B.Head,q.setFromAxisAngle(UP,p.look*.5));}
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
}
function birdStep(k,dt){
  if((k.t-=dt)<0){k.t=1.2+Math.random()*3.4;k.go=Math.random()<.55;k.turn=(Math.random()-.5)*2.2;k.pk=!k.go&&Math.random()<.8;}
  const home=Math.hypot(k.x-k.hx,k.z-k.hz),max=k.kind==='duck'?2.6:2.1;
  if(k.kind==='duck'){k.v+=((k.go?.42:.10)-k.v)*ease(2,dt);k.yaw+=(home>max?wrap(Math.atan2(k.hx-k.x,k.hz-k.z)-k.yaw)*.9:k.turn*.35)*dt;k.x+=Math.sin(k.yaw)*k.v*dt;k.z+=Math.cos(k.yaw)*k.v*dt;const y=W.swell?W.swell(k.x,k.z,G.t):0;k.root.position.set(k.x,y-.075,k.z);k.root.rotation.set(Math.sin(clock*1.6+k.ph)*.03,k.yaw,Math.sin(clock*1.2+k.ph)*.04,'YXZ');return;}
  k.v+=((k.go?.55:0)-k.v)*ease(6,dt);k.yaw+=(home>max?wrap(Math.atan2(k.hx-k.x,k.hz-k.z)-k.yaw)*3:k.go?k.turn*.6:0)*dt;const p={x:k.x+Math.sin(k.yaw)*k.v*dt,z:k.z+Math.cos(k.yaw)*k.v*dt};TOWN.push(p,.15);k.x=p.x;k.z=p.z;
  k.root.position.set(k.x,TOWN.groundY(k.x,k.z),k.z);k.root.rotation.y=k.yaw;for(const r of k.rest)r.b.quaternion.copy(r.q);k.root.updateMatrixWorld(true);k.ph+=k.v*dt*15;const side=v1.set(Math.cos(k.yaw),0,-Math.sin(k.yaw)),m=Math.min(1,k.v*2);
  if(k.B.LThigh)spin(k.B.LThigh,q.setFromAxisAngle(side,Math.sin(k.ph)*.5*m));if(k.B.RThigh)spin(k.B.RThigh,q.setFromAxisAngle(side,-Math.sin(k.ph)*.5*m));
  k.peck+=((k.pk?.5+.5*Math.sin(clock*9+k.ph):0)-k.peck)*ease(10,dt);if(k.B.Neck)spin(k.B.Neck,q.setFromAxisAngle(side,k.peck*1.15));
}

/* ---------- 委託 ---------- */
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
const rngOf=s=>{let h=2166136261;for(const k of s)h=Math.imul(h^k.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};};
const ASK={
  man:(r,sp)=>({t:'catch',sp:sp.id,n:sp.rar?1:2,say:'今天想煮'+sp.name+'，菜市場買的就是差一味。幫我釣 '+(sp.rar?'1':'2')+' 尾回來好不好？',thx:'哇，鰓還是紅的！這才叫鮮。'}),
  mei:r=>({t:'perfect',n:2+(r()*2|0),say:'我想看看你的手感。連續不連續都沒關係，給我幾次漂亮的「完美起鉤」。',thx:'手腕有進步，這點小意思收下。'}),
  hai:r=>({t:'weight',n:4+(r()*5|0),say:'新補的網要試承重。你把漁獲重量湊給我看，夠了我就知道這網行不行。',thx:'網撐得住，謝啦。'}),
  fu:(r,sp)=>{const night=r()<.5;return{t:night?'night':'dawn',n:1,say:night?'晚上的湖才會說真話。天黑之後，釣一條上來給我看看。':'天剛亮的時候最好。清晨釣一條，不管大小，跟我說牠長什麼樣子。',thx:'嗯，就是這個樣子。你有在看湖。'};},
  chao:r=>({t:'size',n:28+(r()*5|0)*4,say:'我跟同學打賭，你可以釣到比我手臂還長的魚！拜託拜託！',thx:'真的耶！我要去跟他們說！'})
};
function pool(){return c.species().filter(s=>!s.special&&(s.rar||0)<=1&&!s.water&&!s.loc&&!(s.spots&&!s.spots.includes('dock'))&&(s.lvl?.[0]||1)<=Math.max(8,save.lv)&&!/item/.test(s.id));}
function refresh(){
  const d=today();if(S.day===d&&S.list.length)return;const keep=S.list.filter(q=>q.on&&!q.paid),r=rngOf(d+(save.lv>>3)),ids=Object.keys(CAST);S.day=d;
  for(let i=ids.length-1;i>0;i--){const j=r()*(i+1)|0;[ids[i],ids[j]]=[ids[j],ids[i]];}
  const P=pool();S.list=keep.slice(0,3);for(const who of ids){if(S.list.length>=3+keep.length||S.list.some(q=>q.who===who))continue;const sp=P[r()*P.length|0]||{id:'bluegill',name:'藍鰓太陽魚',rar:0},a=ASK[who](r,sp);S.list.push({who,t:a.t,sp:a.sp,n:a.n,have:0,on:0,paid:0,coin:Math.round((260+r()*220)*(1+Math.min(60,save.lv)*.035)/10)*10,xp:Math.round(60+save.lv*3.2),say:a.say,thx:a.thx});if(S.list.length>=5)break;}
  c.persist();
}
const nameOf=id=>(c.species().find(s=>s.id===id)||{}).name||id;
const goal=q=>q.t==='catch'?nameOf(q.sp)+' '+Math.min(q.have,q.n)+'/'+q.n+' 尾':q.t==='perfect'?'完美起鉤 '+Math.min(q.have,q.n)+'/'+q.n+' 次':q.t==='weight'?'漁獲 '+Math.min(q.have,q.n).toFixed(q.have%1&&q.have<q.n?1:0)+'/'+q.n+' 公斤':q.t==='night'?'入夜後釣到 '+Math.min(q.have,1)+'/1 條':q.t==='dawn'?'清晨釣到 '+Math.min(q.have,1)+'/1 條':'釣到 '+q.n+' 公分以上 '+(q.have?'1':'0')+'/1 條';
const full=q=>q.t==='size'?!!q.have:q.have>=q.n;
function onCatch(fd,o){
  if(!fd||fd.item||!fd.sp)return;let hit=null;for(const q of S.list){if(!q.on||q.paid||full(q))continue;const was=q.have;
    if(q.t==='catch'&&fd.sp.id===q.sp)q.have++;else if(q.t==='perfect'&&o.perfect)q.have++;else if(q.t==='weight')q.have=+(q.have+(fd.w||0)).toFixed(2);else if(q.t==='night'&&o.per==='night')q.have=1;else if(q.t==='dawn'&&o.per==='dawn')q.have=1;else if(q.t==='size'&&(fd.L||0)*100>=q.n)q.have=1;
    if(q.have!==was)hit=q;}
  if(hit){c.persist();const k=CAST[hit.who].name;setTimeout(()=>c.toast(full(hit)?'📜 委託完成！回去找'+k+'領報酬':'📜 '+k+'的委託：'+goal(hit),'good',2600),1500);}
}
/* 追蹤哪一件：做完還沒交的優先，其次是進行中的；都沒有就提醒去認識村民 */
function tracked(){const done=S.list.find(q=>q.on&&!q.paid&&full(q));if(done)return{who:done.who,q:done,ready:true};const on=S.list.find(q=>q.on&&!q.paid);if(on)return{who:on.who,q:on};if(!S.met.mei)return{who:'mei',hello:true};const fresh=Object.keys(CAST).find(k=>!S.met[k]);return fresh?{who:fresh,hello:true}:null;}

/* ---------- 對話面板 ---------- */
const box=document.createElement('div');box.id='talk';box.hidden=true;box.setAttribute('role','dialog');box.innerHTML='<div class="tk-head"><b></b><small></small><i></i><button type="button" class="tk-x" aria-label="結束對話">✕</button></div><p></p><div class="tk-list"></div><div class="tk-row"></div>';document.body.appendChild(box);
const [nameE,roleE,heartE,sayE,listE,rowE]=['.tk-head b','.tk-head small','.tk-head i','p','.tk-list','.tk-row'].map(s=>box.querySelector(s));
box.querySelector('.tk-x').addEventListener('click',close);for(const e of['pointerdown','pointermove'])box.addEventListener(e,x=>x.stopPropagation());
let typing=0;
function say(text){clearInterval(typing);let i=0;sayE.setAttribute('aria-label',text);sayE.textContent='';if(matchMedia('(prefers-reduced-motion:reduce)').matches){sayE.textContent=text;return;}typing=setInterval(()=>{i+=2;sayE.textContent=text.slice(0,i);if(i>=text.length)clearInterval(typing);},34);if(open)open.t=0;}
sayE.addEventListener('click',()=>{clearInterval(typing);sayE.textContent=sayE.getAttribute('aria-label')||'';});
function buttons(list){rowE.textContent='';for(const [t,f,k] of list){const b=document.createElement('button');b.type='button';b.textContent=t;if(k)b.className=k;b.addEventListener('click',()=>{c.tick&&c.tick();f();});rowE.appendChild(b);}}
function rows(list){listE.textContent='';listE.hidden=!list.length;for(const r of list){const b=document.createElement(r.act?'button':'div');if(r.act)b.type='button';b.className='tk-item'+(r.on?' on':'');const l=document.createElement('span'),s=document.createElement('small'),m=document.createElement('em');l.textContent=r.name;s.textContent=r.note||'';m.textContent=r.right||'';const w=document.createElement('div');w.append(l,s);b.append(w,m);if(r.act)b.addEventListener('click',()=>{c.tick&&c.tick();r.act();});listE.appendChild(b);}}
const hearts=who=>{const r=S.rep[who]||0,n=Math.min(5,Math.floor(r/2));return '♥'.repeat(n)+'♡'.repeat(5-n);};
function face(who){const p=people[who],k=CAST[who],x=p?p.root.position.x:k.at[0],z=p?p.root.position.z:k.at[2];TOWN.focus(x,z,p?p.root.position.y:undefined,who==='chao'?.95:who==='fu'?1.22:1.45,who==='man'?2.5:2.1);}
function talk(who){
  const k=CAST[who];refresh();open={who,t:0,greet:false};box.hidden=false;document.body.classList.add('talking');nameE.textContent=k.name;roleE.textContent=k.role;heartE.textContent=hearts(who);face(who);
  if(!S.met[who]){S.met[who]=1;open.greet=true;c.persist();say(k.hi[0]);rows([]);buttons([['接著說',()=>{open.greet=false;if(who==='mei'&&!S.gift.hello){S.gift.hello=1;save.coins+=300;save.baits=save.baits||{};save.baits.shrimp=(save.baits.shrimp||0)+5;c.setCoins();c.sync();c.persist();c.toast('湄姐的見面禮：🪙300、活蝦 ×5','good',2800);}say(k.hi[1]);menu(who);}]]);return;}
  say(k.talk[Math.floor(Math.random()*k.talk.length)]);menu(who);
}
function menu(who){
  const qv=S.list.find(q=>q.who===who&&!q.paid),b=[];rows([]);heartE.textContent=hearts(who);
  if(qv&&qv.on&&full(qv))b.push(['交付委託',()=>pay(qv),'main']);else if(qv&&!qv.on)b.push(['有事要幫忙嗎',()=>offer(qv),'main']);else if(qv)rows([{name:'委託進行中',note:goal(qv),right:'🪙'+qv.coin}]);
  if(who==='mei')b.push(['逛逛釣具舖',()=>{close();c.shop();}]);if(who==='man')b.push(['點一道菜',dishes]);if(who==='chao')b.push(['坐下烤火',rest]);if(who==='hai')b.push(['看看哪裡能去',()=>{close();c.map();}]);if(who==='fu')b.push(['請教釣法',tips]);
  b.push(['聊聊天',()=>{const t=CAST[who].talk;say(t[Math.floor(Math.random()*t.length)]);}],['先走了',close]);buttons(b);
}
function offer(q){say(q.say);rows([{name:goal(q),note:'報酬：🪙'+q.coin+'、經驗 '+q.xp+'、好感',right:''}]);buttons([['沒問題',()=>{q.on=1;c.persist();rows([]);say('那就拜託你了。做好了再回來找我。');menu(q.who);},'main'],['下次吧',()=>{menu(q.who);}]]);}
function pay(q){
  q.paid=1;S.done++;S.rep[q.who]=(S.rep[q.who]||0)+1;save.coins+=q.coin;c.setCoins();c.addXP(q.xp);open.joy=true;setTimeout(()=>{if(open)open.joy=false;},2600);let more='';const r=S.rep[q.who];save.baits=save.baits||{};
  if(r%2===0&&r<=10){const gift={mei:['live',4,'活魚餌'],man:['shrimp',8,'活蝦'],hai:['live',3,'活魚餌'],fu:['moon',1,'月光餌'],chao:['shrimp',6,'活蝦']}[q.who];save.baits[gift[0]]=(save.baits[gift[0]]||0)+gift[1];more='，還多送了'+gift[2]+' ×'+gift[1];}
  c.sync();c.persist();c.coin();c.toast('🪙'+q.coin+'　經驗 +'+q.xp+more,'good',3200);say(q.thx);menu(q.who);
}
const DISH=[{n:'炭烤鱸魚',fx:'meal_str',d:'💪 力氣：魚累得更快',m:10,p:380},{n:'山菜魚湯',fx:'luck',d:'🍀 好運：更容易遇到稀有魚',m:8,p:520},{n:'蔥油河蝦',fx:'glow',d:'♨️ 咬餌更快',m:8,p:420}];
function dishes(){
  const free=(S.rep.man||0)>=2&&S.freeDay!==today(),left=id=>Math.ceil(((save.fx?.[id]||0)-Date.now())/6e4);say(free?'熟客了，今天第一道我請。':'今天有這幾樣，趁熱。');
  rows(DISH.map(k=>({name:k.n,note:k.d+' '+k.m+' 分鐘'+(left(k.fx)>0?'（剩 '+left(k.fx)+' 分）':''),right:free?'請客':'🪙'+k.p,act:()=>{
    if(!free&&save.coins<k.p){say('錢不夠啊？先去釣兩條來換。');return;}if(free)S.freeDay=today();else{save.coins-=k.p;c.setCoins();}
    save.fx=save.fx||{};save.fx[k.fx]=Math.max(save.fx[k.fx]||0,Date.now())+k.m*6e4;c.persist();window.__ECO?.render?.();c.coin();c.toast('🍽 '+k.n+'：'+k.d+' '+k.m+' 分鐘','good',2800);dishes();say('慢慢吃，小心燙。');}})));
  buttons([['吃飽了',()=>menu('man')]]);
}
function rest(){say('烤火的時候，要等到什麼時候？');const h=((G.hour%24)+24)%24;rows([['清晨',5.6,'魚口最好，湖面有霧'],['正午',11.5,'水色最清楚'],['黃昏',17.6,'滿天彩霞'],['深夜',21.5,'全村的燈都亮了']].map(([n,t,d])=>({name:'等到'+n,note:d,right:String(Math.floor(t)).padStart(2,'0')+':'+String(Math.round(t%1*60)).padStart(2,'0'),act:()=>{close();c.pass(t+(t<=h?24:0)+Math.floor(G.hour/24)*24,n);}})));buttons([['再等等',()=>menu('chao')]]);}
function tips(){
  const per=c.period(),P=pool().filter(s=>(s.time?.[per]??1)>=1).sort((a,b)=>(b.time?.[per]??1)-(a.time?.[per]??1)).slice(0,3),n={dawn:'清晨',day:'白天',dusk:'黃昏',night:'夜裡'}[per];
  say(n+'的碼頭，現在最肯吃餌的是這幾種。');rows(P.map(s=>{const k=c.bait(s);return{name:s.name,note:'愛吃 '+k,right:(s.time?.[per]??1)>=1.3?'很活躍':'活躍'};}));buttons([['記下了',()=>menu('fu')]]);
}
function board(){
  refresh();open={who:null,t:0};box.hidden=false;document.body.classList.add('talking');nameE.textContent='漁村公告';roleE.textContent='今日委託每天更新';heartE.textContent='';TOWN.focus(3.35,12.4,TOWN.groundY(3.35,12.4),1.45,2.6,{x:2.57,z:10.56});say('完成過 '+S.done+' 件委託。點一張就帶你去找那個人。');
  rows(S.list.map(q=>({name:CAST[q.who].name+'：'+goal(q),note:q.paid?'已完成':q.on?(full(q)?'可以回去交付了':'進行中'):'還沒接下',right:q.paid?'✓':'🪙'+q.coin,on:q.on&&!q.paid,act:q.paid?null:()=>{close();go(q.who);}})));
  buttons([['目標與成就',()=>{close();c.goals();}],['釣魚大賽',()=>{close();c.tour();}],['看完了',close]]);
}
function close(){if(!open)return;open=null;clearInterval(typing);box.hidden=true;document.body.classList.remove('talking');TOWN.focus(null);}
function go(who){return TOWN.walkTo(CAST[who].spot,()=>{if(!open)talk(who);});}

/* ---------- 追蹤提示：HUD 上的一張小牌，點了就沿石板路走過去 ---------- */
const chip=document.createElement('button');chip.type='button';chip.id='quest';chip.className='chip sm';chip.hidden=true;chip.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 18-7-4-7 4z" fill="currentColor"/></svg><span></span><b></b>';
const arrow=chip.querySelector('svg'),ct=chip.querySelector('span'),cd=chip.querySelector('b');($('top3')?.parentElement||document.body).appendChild(chip);
chip.addEventListener('click',()=>{const k=tracked();if(!k)return;if(!TOWN.can()){c.toast('先收線，回到碼頭再去找'+CAST[k.who].name,'warn',1800);return;}if(k.q&&!k.ready){c.toast('📜 '+CAST[k.who].name+'的委託：'+goal(k.q),'',2400);return;}go(k.who);});
let chipAt=0,chipKey='';
function chipStep(dt){
  if((chipAt-=dt)>0)return;chipAt=.2;const k=TOWN.ready()&&G.spot===0&&G.loc==='lake'&&/idle|wait/.test(G.state)&&!open?tracked():null;if(!k){if(!chip.hidden)chip.hidden=true;chipKey='';return;}
  const p=CAST[k.who],a=TOWN.active()?TOWN.me:{x:0,z:0,cam:0},x=p.at[0]-a.x,z=p.at[2]-a.z,d=Math.hypot(x,z),text=k.hello?(S.met.mei?'去認識'+p.name:'漁村的'+p.name+'找你'):k.ready?'回報 '+p.name:p.name+'・'+goal(k.q),key=text+Math.round(d);
  chip.hidden=false;if(key!==chipKey){chipKey=key;ct.textContent=text;cd.textContent=k.q&&!k.ready?'':Math.round(d)+' m';}arrow.style.display=k.q&&!k.ready?'none':'';arrow.style.transform='rotate('+(-wrap(Math.atan2(-x,-z)-W.player.rotation.y)*57.3).toFixed(0)+'deg)';
}

/* ---------- 每格 ---------- */
function update(dt){
  chipStep(dt);if(!TOWN.root.visible)return;start();clock+=dt;if(open)open.t+=dt;const n=TOWN.night(),cx=W.player.position.x,cz=W.player.position.z;
  for(const p of Object.values(people)){const d=Math.hypot(p.root.position.x-cx,p.root.position.z-cz);person(p,dt,d<26);for(const m of p.mats)m.emissive.setRGB(p.glow[0]*n*1.9,p.glow[1]*n*1.9,p.glow[2]*n*1.9);}
  if(dog){dogStep(dog,dt);const g=TOWN.glowAt(dog.x,dog.z);for(const m of dog.mats)m.emissive.setRGB((g[0]+.1)*n*1.9,(g[1]+.06)*n*1.9,(g[2]+.03)*n*1.9);}
  for(const b of birds)birdStep(b,dt);
  if(open&&(!TOWN.active()||G.state!=='idle'))close();
}
refresh();
return{update,talk,board,close,go,onCatch,isOpen:()=>!!open,tracked,state:S,cast:CAST,people};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVillagers};
