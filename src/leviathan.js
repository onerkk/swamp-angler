/* ===== 深水裡的影子 =====
   開著聽潮號下水時，偶爾會有遠古生物從看不清楚的地方游過來。
   先是魚群忽然全部散開、水裡傳來低沉的一聲，過幾秒輪廓才從水色裡浮出來；游過去的時候水會把船推開，擋住頭上的光。
   座標是水下那個場景的（水面 y＝0，下水的位置是原點）。路線由 leviPath 算好，不會穿過鏡頭、不會露出水面、不會插進水底 */
const LEVI={
  mosa:{name:'滄龍',len:16.5,v:5.2,text:'光是頭就比聽潮號還長。牠從旁邊游過去，再從底下回來看了一次。'},
  plesio:{name:'蛇頸龍',len:12.8,v:2.3,text:'四片鰭像翅膀一樣拍。牠繞過來看了你一眼，又慢慢消失在水色裡。'},
  ichthyo:{name:'魚龍群',len:4.4,v:5.4,text:'眼睛大得像盤子。牠們繞著船上的燈轉，像在研究那是什麼。'}};
/* 這一趟會不會遇到：第一次下外海機會最大，之後愈久沒遇到愈容易 */
const leviChance=(open,met,miss)=>Math.min(.75,open?(met?.16:.50)+.06*miss:(met?.09:.22)+.04*miss);
const leviKinds=(open,o)=>open?(o.last==='mosa'?['plesio','ichthyo','mosa']:['mosa','mosa','plesio','ichthyo']):o.deep?['plesio']:[];
/* 路線：cam＝下水船現在的位置，yaw＝畫面朝哪，s＝從哪一側來（±1），see＝這裡看得多遠（公尺），floor(x,z)＝水底高度 */
function leviPath(id,cam,yaw,s,see,floor,top=-1.1){
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw),pad=id==='mosa'?1.5:1.1,D=id==='mosa'?Math.max(6.4,Math.min(7.8,see*.36)):Math.max(3.6,Math.min(8,see*.40));
  const P=(f,r,y)=>{const x=cam.x+fx*f+rx*r*s,z=cam.z+fz*f+rz*r*s,lo=floor(x,z)+pad;return{x,y:Math.max(Math.min(lo,top),Math.min(top,y)),z};};
  if(id==='mosa'){const up=cam.y<-3.4,o=up?cam.y+2.55:cam.y-2.9,y=cam.y-1.6;
    return[P(44,46,y-4),P(30,26,y-3),P(D+6,9,y-1.4),P(D,-3,y-.4),P(D-2,-15,y-1),P(-4,-26,y-2),P(-20,-20,y-1.5),P(-17,-6,o),P(-8,-1.2,o),P(0,.5,o),P(9,1.2,o),P(22,-3,y-1),P(44,-16,y-5)];}
  if(id==='plesio'){const y=cam.y;return[P(D*4.4,D*3.6,y-1.4),P(D*2.4,D*2,y-1),P(D*1.25,D*.6,y-.25),P(D*1.06,-D*.5,y+.05),P(D*.55,-D*1.35,y-.1),P(-D*.7,-D*1.35,y-.5),P(-D*1.35,-D*.1,y-.6),P(-D*.7,D*1.25,y-.3),P(D*.8,D*1.3,y+.1),P(D*2.4,D*.5,y+.5),P(D*4.6,-D*1.6,y+.2)];}
  const y=cam.y;return[P(34,24,y-3),P(18,10,y-1.5),P(D*1.1,1,y-.3),P(D*.5,-D*1.05,y+.2),P(-D*.8,-D*.8,y),P(-D*.9,D*.6,y-.5),P(D*.35,D*1.15,y-.2),P(D*1.15,.2,y+.4),P(D*.4,-D*1.2,y),P(-D*.4,-D*1.6,y-.8),P(6,-20,y-2),P(26,-34,y-4)];
}
function createLeviathan(T,c){
  const v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  let E=null,plan=null;const mem=()=>{const a=c.save.anc||(c.save.anc={n:{},miss:0});return a.dive||(a.dive={n:{},miss:0,last:''});};
  /* 下水的時候先決定這一趟有沒有、是哪一種，模型先抓下來 */
  function arm(o){E=null;const m=mem(),K=leviKinds(o.open,{deep:o.deep,last:m.last});plan=null;if(!K.length)return;const met=Object.keys(m.n).length>0;if(Math.random()>leviChance(o.open,met,m.miss)){m.miss++;return;}plan={id:K[Math.floor(Math.random()*K.length)],at:17+Math.random()*20};c.anc()?.load(plan.id);}
  function begin(e){const A=c.anc(),id=plan.id;if(!A?.aquatic)return false;const L=A.aquatic(id,e.scene,e.soak);if(!L)return false;const s=Math.random()<.5?1:-1,pts=leviPath(id,e.cam,e.yaw,s,e.see,e.floor).map(p=>{const q=e.clear?e.clear(p,id==='mosa'?1.6:1.1):p;return new T.Vector3(q.x,Math.min(p.y,q.y),q.z);}),curve=new T.CatmullRomCurve3(pts,false,'centripetal');curve.arcLengthDivisions=300;
    E={id,L,curve,len:curve.getLength(),u:0,t:-2.6,s,see:0,told:false,near:9e9,push:0,k:LEVI[id]};plan=null;return true;}
  const place=(b,u,off,dt)=>{const q=E.curve.getPointAt(clamp(u,0,1),v1),n=E.curve.getPointAt(clamp(u+.006,0,1),v2);if(off){q.x+=off.x;q.y+=off.y;q.z+=off.z;n.x+=off.x;n.y+=off.y;n.z+=off.z;}const dx=n.x-q.x,dy=n.y-q.y,dz=n.z-q.z,yaw=Math.atan2(dx,dz),h=Math.hypot(dx,dz)||1e-4,pit=Math.atan2(dy,h);
    if(b.h===undefined){b.h=yaw;b.p=pit;b.tr=0;}let w=yaw-b.h;w=Math.atan2(Math.sin(w),Math.cos(w));const k=Math.min(1,dt*2.6),rate=w*k/Math.max(dt,1e-3);b.h+=w*k;b.p+=(pit-b.p)*k;b.tr+=(clamp(rate,-1.1,1.1)-b.tr)*Math.min(1,dt*2);b.root.position.copy(q);b.root.rotation.set(-b.p,b.h,clamp(-b.tr*.42,-.5,.5));return q;};
  /* e：{scene,soak,cam 位置,yaw,vel,fish,see,floor,dt,t,frame(點)→在不在畫面裡, shake, dim, sound, show, vib} */
  function update(e){
    const dt=e.dt;if(!E&&!(plan&&e.t>plan.at&&e.free&&begin(e)))return;
    E.t+=dt;
    /* 前兆：魚先知道，一哄而散，過好一陣子才敢回來 */
    if(!E.scared){E.scared=1;const p=E.curve.getPointAt(.16,v3);for(const a of e.fish){const dx=a.x-p.x,dz=a.z-p.z,l=Math.hypot(dx,dz)||1;a.mode='flee';a.t=11+Math.random()*7;a.shy=30;a.goal={x:a.x+dx/l*(30+a.x*.1),y:a.y-.6,z:a.z+dz/l*30};}e.sound(E.id==='ichthyo'?'moan':'deep',p,{gain:.9,rate:E.id==='mosa'?.8:1.1});e.vib([18,60,24]);}
    if(E.t<0){for(const b of E.L.list)b.root.visible=false;return;}
    E.u+=E.k.v*dt/E.len*(E.id==='mosa'?.85+.35*ss(.45,.62,E.u):1);const now=E.k.v;let mind=9e9,vis=false;
    E.L.list.forEach((b,i)=>{b.root.visible=true;const o=i?{x:Math.sin(i*2.4+E.t*.35)*(1.5+i*.35),y:Math.sin(i*1.7+E.t*.5)*.8,z:Math.cos(i*2.1+E.t*.3)*(1.4+i*.3)}:null;const q=place(b,E.u-i*.028,o,dt),d=q.distanceTo(e.cam);mind=Math.min(mind,d);if(E.u-i*.028<=0||E.u-i*.028>=1)b.root.visible=false;
      const jaw=E.id==='mosa'?ss(9,5,d)*.55:E.id==='plesio'?.3*ss(6,4,d)*Math.max(0,Math.sin(E.t*.8)):0;E.L.step(b,dt,{v:now,turn:b.tr,jaw,look:E.id==='plesio'&&d<16?e.cam:null});if(b.root.visible&&d<e.see*1.15&&e.frame(q))vis=true;});
    if(vis)E.see+=dt;
    const size=E.k.len*.24,over=E.id==='mosa'?ss(size+5,size*.55,mind):0,b0=E.L.list[0].root.position;
    /* 大傢伙游過去：水把船推開、頭上的光被擋住、整台船跟著抖 */
    e.dim(b0.y>e.cam.y?1-.62*over:1-.12*over);if(over>.02){v3.subVectors(e.cam,b0);v3.y*=.4;v3.normalize();e.vel.addScaledVector(v3,over*dt*1.5);e.shake(over*(E.id==='mosa'?1:.4));if(!E.buzz&&over>.55){E.buzz=1;e.vib([60,40,140]);e.sound('roar',b0,{gain:.8,rate:.72});}}
    if(!E.call&&E.id==='plesio'&&mind<e.see*.5){E.call=1;e.sound('moan',b0,{gain:.9,rate:1});}
    E.near=Math.min(E.near,mind);
    if(!E.told&&(E.see>1.1&&E.u>.42||E.u>.93&&E.see>.35)){E.told=1;const first=c.anc().note(E.id),m=mem();m.n[E.id]=(m.n[E.id]||0)+1;m.miss=0;m.last=E.id;e.show(`<em>${first?'第一次遇見　🪙 1,500':'又遇見牠'}</em><h4>${E.k.name}</h4><p>${E.k.text}</p>`,7);}
    if(E.u>=1.0+.028*(E.L.list.length-1)){e.dim(1);finish();}
  }
  function finish(){if(E){E.L.remove();E=null;}}
  return{arm,update,leave(){finish();plan=null;},get active(){return !!E;},state:()=>E?{id:E.id,u:E.u,t:E.t,near:E.near,see:E.see,at:E.L.list[0].root.position.toArray()}:plan?{plan:plan.id,at:plan.at}:null,go(id){plan={id,at:0};c.anc()?.load(id);}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={LEVI,leviChance,leviKinds,leviPath,createLeviathan};
