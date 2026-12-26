/* ===== 遠古巨獸 =====
   赤焰火山噴發後，海底裂開一道縫，和外海隔絕了六千多萬年的深水又接通了。平常看不到，偶爾才撞見。
   滄龍獵鯨、蛇頸龍、翼龍群、魚龍群。模型由 tools/creatures 產生（作者與授權見 CREDITS.txt），動作全部即時計算：
   身體是一條骨鏈，擺尾的波從胸口往尾巴傳；離開水面之後只受重力，落點、水花、推到船邊的湧浪都照同一套時間算。 */
const ANCIENT={mosa:'滄龍獵鯨',plesio:'蛇頸龍',ptero:'翼龍群',ichthyo:'魚龍群'};
/* 出場：平均一刻鐘左右一次。剛出現過要休息九分鐘；愈久沒遇到機率慢慢加，不會整晚都沒有 */
const ancientChance=miss=>Math.min(.6,.10+.035*miss);
/* 衝出水面的路線：s＝離開水面後幾秒（負的是還在水裡往上衝），回傳胸口高度、仰角、側翻。空中只有重力 */
function breachPath(s){
  const v=10.6,y=s<0?v*s*1.02:s<2*v/9.8?v*s-4.9*s*s:-v*(s-2*v/9.8)*Math.exp(-(s-2*v/9.8)*.9),e=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
  return{y,pitch:1.19-1.42*e(.35,2.15,s),roll:1.15*e(.55,2.0,s)};
}
/* 落水推出來的一圈湧浪：離中心 d 公尺、過了 q 秒時的水面起伏 */
function ringWave(d,q){if(q<=0||q>16)return 0;const f=d-5.2*q-3;return .85*Math.exp(-f*f/14)*Math.cos(f*.78)/(1+d*.028)*Math.min(1,q*.8);}
function createAncients(W,c,H){
const T=THREE,S=W.scene,G=c.G,U=W.U;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},rand=(a,b)=>a+Math.random()*(b-a),mix=(a,b,k)=>a+(b-a)*k;
const v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),q1=new T.Quaternion(),e1=new T.Euler(),fw=new T.Vector3(),FILE={mosa:'mosasaur',plesio:'plesiosaur',ptero:'pterosaur',ichthyo:'ichthyosaur'},M={};
const world=(id,p,o)=>c.Snd.world?.(id,p,o);
let spray=null,blood=null,D=null,cur=null,ring=null;
/* ---------- 模型 ---------- */
/* 皮膚：原作只有底色。用底色的明暗當作起伏，鱗片、疤痕在側光下才有立體感；水線以下與剛出水的身體更暗更亮滑 */
function skin(m,o){
  m.color.setScalar(2*(o.lift||1));m.metalness=0;m.roughness=o.rough;m.envMapIntensity=o.env??.7;m.side=o.side||T.FrontSide;if(m.map)m.map.anisotropy=4;
  m.onBeforeCompile=sh=>{sh.uniforms.uBend=o.bend||{value:new T.Vector4()};sh.uniforms.uSunW=U.uSunDir;
    if(o.bend)sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec4 uBend;').replace('#include <begin_vertex>','#include <begin_vertex>\n{float k=clamp((.9-transformed.z)/2.7,0.,1.3);transformed.x+=uBend.y*k*k*sin(uBend.x+transformed.z*1.5);transformed.y+=uBend.z*(transformed.z*transformed.z)*.10;}');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSunW;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float h=dot(texture2D(map,vUv).rgb,vec3(.33));vec2 dh=vec2(dFdx(h),dFdy(h))*'+(o.bump||.05).toFixed(3)+';vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),ra=cross(sy,normal),rb=cross(normal,sx);float de=dot(sx,ra);vec3 gg=sign(de)*(dh.x*ra+dh.y*rb);normal=normalize(abs(de)*normal-gg);}');
    if(o.thin)sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{vec3 L=normalize((viewMatrix*vec4(uSunW,0.)).xyz);float b=max(0.,-dot(normal,L));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,.70,.46)*b*directionalLights[0].color*.24;}');};   // 翼膜很薄：太陽在後面時透出血色
  m.customProgramCacheKey=()=>'ancient'+(o.bend?1:0)+(o.thin?1:0)+(o.bump||.05);m.needsUpdate=true;
}
const LOOK={mosa:n=>/skin/.test(n)?{rough:.38,bump:.05,lift:1.55,env:.95}:/head/.test(n)?{rough:.40,bump:.012,lift:1.5,env:.95}:{rough:.26,bump:.004,env:.9},plesio:()=>({rough:.34,bump:.03,lift:1.7,env:.95}),ptero:()=>({rough:.72,bump:.02,env:.6,lift:1.25,side:T.DoubleSide,thin:true}),ichthyo:()=>({rough:.32,bump:.02,lift:1.35,env:.9})};
function load(id){
  const m=M[id]||(M[id]={st:0,at:0});if(m.st===2)return true;if(m.st===1||G.t<m.at||!T.GLTFLoader)return false;m.st=1;
  new T.GLTFLoader().load('models/creatures/'+FILE[id]+'.glb',g=>{m.scene=g.scene;m.scene.traverse(o=>{if(o.isMesh){o.frustumCulled=false;for(const q of Array.isArray(o.material)?o.material:[o.material])skin(q,LOOK[id](q.name));}});m.q0=new Map();m.scene.traverse(b=>{if(b.isBone)m.q0.set(b.name,b.quaternion.clone());});m.st=2;window.__warm?.();},undefined,()=>{m.st=0;m.at=G.t+45;});return false;
}
const rigs={};
/* 一隻有骨架的動物：root 是世界座標；turn(骨頭,抬頭,側滾,左右) 都相對於靜止姿勢 */
function bones(root,o){
  const B={};o.traverse(b=>{if(b.isBone)B[b.name]={b,q:b.quaternion.clone()};});
  const turn=(n,x=0,y=0,z=0)=>{const e=B[n];if(e)e.b.quaternion.copy(e.q).multiply(q1.setFromEuler(e1.set(x,y,z,'ZXY')));};
  const at=(n,out,dx=0,dy=0,dz=0)=>{const e=B[n];return e?e.b.localToWorld(out.set(dx,dy,dz)):out.copy(root.position);};
  /* 左右看：繞著世界的垂直軸轉，分攤到幾節上。脖子豎著的時候若繞骨頭自己的軸轉，頭會倒向一邊 */
  const Y=new T.Vector3(0,1,0),qa=new T.Quaternion(),qb=new T.Quaternion(),qc=new T.Quaternion(),face=(list,yaw)=>{const f=B[list[0][0]];if(!f)return;root.updateMatrixWorld(true);f.b.parent.getWorldQuaternion(qa);for(const [n,k]of list){const e=B[n].b;qc.setFromAxisAngle(Y,yaw*k).multiply(qa).premultiply(qb.copy(qa).conjugate());e.quaternion.premultiply(qc);qa.multiply(e.quaternion);}};
  return{root,B,turn,at,face};
}
function beast(id,k=0){
  const key=id+k;if(rigs[key])return rigs[key];const src=M[id].scene,o=k?cloneRigged(src):src,root=new T.Group();root.rotation.order='YXZ';root.name='Ancient-'+id;root.visible=false;root.add(o);S.add(root);o.updateMatrixWorld(true);
  const r=bones(root,o);W.optics?.add(root);W.submerged?.add(root,{solid:true});return rigs[key]=r;
}
/* 複製帶骨架的模型：骨頭要另外接一套，不然五隻翼龍會一起拍翅膀 */
function cloneRigged(src){
  const map=new Map(),out=src.clone(true),a=[],b=[];src.traverse(o=>a.push(o));out.traverse(o=>b.push(o));a.forEach((o,i)=>map.set(o,b[i]));
  a.forEach((o,i)=>{if(!o.isSkinnedMesh)return;const m=b[i];m.skeleton=new T.Skeleton(o.skeleton.bones.map(q=>map.get(q)),o.skeleton.boneInverses);m.bind(m.skeleton,o.bindMatrix);});return out;
}
function tools(){
  if(!spray&&window.__WON?.plumes){spray=window.__WON.plumes.burst({n:window.__resourcePolicy?.mobile?46:80});S.add(spray);}
  if(!blood){const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');for(let i=0;i<60;i++){const a=rand(0,6.28),r=Math.sqrt(Math.random())*40,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,q=rand(8,22),m=g.createRadialGradient(x,y,0,x,y,q);m.addColorStop(0,'rgba(255,255,255,.16)');m.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=m;g.fillRect(0,0,128,128);}
    blood=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),color:0x2a0504,transparent:true,opacity:0,depthWrite:false}));blood.renderOrder=1.5;blood.visible=false;S.add(blood);}
}
const puff=(x,y,z,e)=>spray?.userData.fire(G.t,x,y,z,e);
/* ---------- 開闊的水面 ---------- */
function open(x,z,r,need=6){const w=window.__WON;if(!w?.siteAt)return true;for(let a=0;a<6.28;a+=.785)for(const q of[0,r*.5,r]){const X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q;if(w.siteAt(X,Z)&&w.room(X,Z)<need)return false;}return true;}
function spot(d0,d1,r,arc=.42){W.camera.getWorldDirection(fw);const h=Math.hypot(fw.x,fw.z)>.01?Math.atan2(-fw.x,-fw.z):G.head;for(let k=0;k<14;k++){const a=h+rand(-arc,arc)*(1+k*.18),d=rand(d0,d1),x=G.base.x-Math.sin(a)*d,z=G.base.z-Math.cos(a)*d;if(open(x,z,r))return{x,z,a,d};}return null;}
/* 十幾公尺長的東西要藏得住：礁盤和環礁的淺水不行 */
const deep=()=>{const b=G.base,w=window.__WON?.siteAt?.(b.x,b.z);return!(SPOTS[G.spot]?.id==='reef'&&Math.hypot(b.x,b.z)<150)&&!/atoll|arch|grotto/.test(w?.w?.id||'');};
/* 湖面：釣魚台正前方那一片開闊水域 */
function lakeSpot(){const a=rand(-.30,.30),d=rand(38,50);return{x:G.base.x-Math.sin(a)*d,z:G.base.z-Math.cos(a)*d,a,d};}
const busy=()=>!['idle','wait','cast','charge'].includes(G.state)||['cine','ending','talking','diving','athome','merDialogue','catching'].some(k=>document.body.classList.contains(k))||!!window.__XPL?.busy?.();
function can(id,day,wx){
  const E=window.__SENSE;if(E&&(E.away()||E.sky()<.55))return false;                            // 洞裡、村裡、水下看不到
  if(!G.loc&&G.loc!=='lake')return false;const sea=G.loc==='sea',p=c.period();
  if(id==='mosa')return sea&&wx.r<.7&&day>.12&&deep();                                            // 太暗看不清楚就浪費了
  if(id==='plesio')return sea?(p!=='day'||U.uMist.value>.3||wx.r>.15):G.loc==='lake'&&!SPOTS[G.spot]?.kayak&&Math.hypot(G.base.x,G.base.z)<30&&(p==='dawn'||p==='dusk'||U.uMist.value>.35);
  if(id==='ptero')return(sea||G.loc==='lake')&&day>.25&&wx.r<.35;
  if(id==='ichthyo')return sea&&day>.3&&wx.r<.6;
  return false;
}
/* ---------- 抽籤 ---------- */
let cool=240,want=null;
function memory(){const s=c.save;return s.anc||(s.anc={n:{},miss:0});}
function pick(day,wx){
  if(G.t<cool||busy())return null;const m=memory(),ids=Object.keys(ANCIENT).filter(k=>can(k,day,wx));if(!ids.length)return null;
  if(!want||!ids.includes(want)){const least=Math.min(...ids.map(k=>m.n[k]||0));const w=ids.filter(k=>(m.n[k]||0)<=least+(Math.random()<.3?9:0));want=w[Math.floor(Math.random()*w.length)];}
  if(!load(want))return null;m.miss=(m.miss||0)+1;if(Math.random()>ancientChance(m.miss))return null;const id=want;want=null;return id;
}
/* 劇情指定要出現：先把模型抓下來，準備好才出場 */
let ask=null;function summon(id){ask=id;load(id);}
function asked(day,wx){if(!ask||busy()||!load(ask))return null;const id=ask;if(id==='mosa'&&G.loc!=='sea')return null;ask=null;return id;}
function start(id){
  tools();D={id,stage:0};cur=id;const sea=G.loc==='sea';
  if(id==='mosa'){const p=spot(25,33,15)||spot(28,40,12,1.2);if(!p)return 0;Object.assign(D,p,{dir:p.a+Math.PI/2*(Math.random()<.5?1:-1)+rand(-.25,.25)});beast('mosa');return 31;}
  if(id==='plesio'){const p=sea?spot(17,24,8)||spot(20,30,7,1.1):lakeSpot();if(!p)return 0;const s=Math.random()<.5?1:-1;Object.assign(D,p,{dir:p.a+Math.PI/2*s,s,far:!sea});beast('plesio');return 38;}
  if(id==='ptero'){W.camera.getWorldDirection(fw);const h=Math.atan2(-fw.x,-fw.z),s=Math.random()<.5?1:-1,n=window.__effectTier==='low'?3:5;Object.assign(D,{h,s,n,b:[G.base.x,G.base.z],lag:[0,1.5,2.4,3.6,4.7],off:[[0,0],[5,3.5],[-6,4.5],[9,7],[-3,8.5]]});for(let i=0;i<n;i++)beast('ptero',i);D.path=pteroPath(D);return D.path.T+5;}
  if(id==='ichthyo'){W.camera.getWorldDirection(fw);const h=Math.atan2(-fw.x,-fw.z),s=Math.random()<.5?1:-1,d=rand(48,56),n=window.__effectTier==='low'?4:6;Object.assign(D,{h,s,n,p:v1.set(G.base.x-Math.sin(h+s*1.18)*d,0,G.base.z-Math.cos(h+s*1.18)*d).clone(),v:new T.Vector3(-Math.sin(h-s*Math.PI/2)*7.6,0,-Math.cos(h-s*Math.PI/2)*7.6),pod:podLayout(n).map(o=>({...o,cyc:o.cyc*1.35,front:o.front*2.1,across:o.across*2.2,kind:o.kind==='roll'&&Math.random()<.5?'leap':o.kind,air:o.kind==='high'?1.25:rand(.74,.98)}))});pod(n);return 21;}
  return 0;
}
function seen(id,text,sub){const m=memory(),first=!m.n[id];m.n[id]=(m.n[id]||0)+1;m.miss=0;cool=G.t+540;if(first){c.save.coins+=1500;c.setCoins();}c.persist();c.toast(text+(first?'　🪙1500':''),'good',5200);if(sub)setTimeout(()=>c.toast(sub,'good',5200),5600);window.__STORY?.onAncient?.(id,first);window.__META?.sync?.();}
/* ---------- 滄龍獵鯨 ---------- */
const TAIL=['t1','t2','t3','t4','t5','t6','t7','t8'];
function swim(b,ph,amp){TAIL.forEach((n,i)=>b.turn(n,0,0,amp*(.05+.028*i)*Math.sin(ph-i*.60)));b.turn('fore',0,0,-.035*amp*Math.sin(ph+.5));b.turn('neck',0,0,.05*amp*Math.sin(ph+.9));}
function mosa(t,dt,T_){
  const b=beast('mosa'),R=b.root,w=H.whale,sx=Math.sin(D.dir),sz=Math.cos(D.dir),TB=9.4,s=t-TB,water=W.swell(D.x,D.z,T_);D.ph=(D.ph||0)+dt*(t<TB-1.4?3.4:s<0?11:s<2.2?5.5:4.2);
  /* 一、普通的鯨魚換氣：兩道噴氣，看起來就是平常的風景 */
  if(s<.05&&w.real()){const q=(t-1)/7.6,up=.55+.45*Math.sin(clamp(q*2,0,2)*Math.PI*1.0-.6),x=D.x-sx*(6-q*6),z=D.z-sz*(6-q*6);w.show(true);w.at(x,W.swell(x,z,T_)-1.55+.85*up,z,D.dir,.02-.07*Math.cos(q*6.3),0);w.pose(T_*1.3,.10,0);
    if(t>2.2&&!D.b1){D.b1=1;H.blow(x+sx*2.6,z+sz*2.6);}if(t>6.1&&!D.b2){D.b2=1;H.blow(x+sx*2.6,z+sz*2.6);}}
  /* 二、船底下滑過去的影子：比船還長 */
  if(t>2.6&&s<-1.35){const q=ss(2.6,TB-1.4,t),x0=G.base.x+(G.base.x-D.x)*.45,z0=G.base.z+(G.base.z-D.z)*.45,k=q*q*.35+q*.65,x=mix(x0,D.x-sx*2,k),z=mix(z0,D.z-sz*2,k),y=-4.6-5.5*ss(.72,1,q)-1.2*Math.sin(q*3.1);R.visible=true;R.position.set(x,y,z);R.rotation.set(.10*ss(.65,1,q),Math.atan2(D.x-x0,D.z-z0),0);swim(b,D.ph,1);b.turn('jaw',.02);b.turn('skull');['fl1','rl1'].forEach(n=>b.turn(n,0,.25+.12*Math.sin(D.ph*.5)));['fr1','rr1'].forEach(n=>b.turn(n,0,-.25-.12*Math.sin(D.ph*.5)));
    if(!D.deep){D.deep=1;world('deep',{x:G.base.x,y:-3,z:G.base.z},{gain:.9,ref:20,max:300,rate:.9});}
    const d=Math.hypot(x-G.base.x,z-G.base.z);if(d<9)G.gShake=Math.max(G.gShake||0,.16*(1-d/9));if(!D.hint&&d<5&&q>.2){D.hint=1;c.vib?.([30,60,90]);}}
  if(s>-1.35&&!D.boil){D.boil=1;window.__FACE?.(new T.Vector3(D.x,4,D.z),{dur:6.5,pitch:.14});H.foam(D.x,D.z,1.5,9,4);world('deep',{x:D.x,y:0,z:D.z},{gain:1,ref:26,max:400,rate:1.25});}
  if(s>-1.35&&s<0&&Math.random()<dt*26)H.SPRAY.emit(D.x+rand(-3,3),water,D.z+rand(-3,3),9,1.4,2.2,1.6,1.1);
  /* 三、從正下方撞上來，咬著鯨魚衝出水面，側身摔回海裡 */
  if(s>-1.35&&s<4.4){
    const p=breachPath(s),f=s*2.5,x=D.x-sx*3.2+sx*f,z=D.z-sz*3.2+sz*f;R.visible=true;R.position.set(x,water+p.y,z);R.rotation.set(-p.pitch,D.dir,p.roll*(D.s||1));
    const bite=ss(-.62,-.40,s),shake=Math.sin(T_*9)*bite*(1-ss(1.2,2.2,s));swim(b,D.ph,s<0?1.5:.8);b.turn('jaw',-(.80*ss(-1.2,-.75,s)*(1-bite)+.44*bite));b.turn('skull',.26*(1-bite)*ss(-1.2,-.7,s)+.06*shake,.10*shake,.16*shake);b.turn('neck',.10,0,.10*shake);b.turn('fore',.06*(1-ss(.6,2,s)));
    TAIL.forEach((n,i)=>{const e=-.05*ss(0,1.2,s)*(i<4?1:.4);b.turn(n,e,0,(s<0?1.5:.8)*(.05+.028*i)*Math.sin(D.ph-i*.6));});['fl1','rl1'].forEach(n=>b.turn(n,0,.7*ss(-.2,.7,s),-.35));['fr1','rr1'].forEach(n=>b.turn(n,0,-.7*ss(-.2,.7,s),.35));
    R.updateMatrixWorld(true);
    if(bite>0&&w.real()){ // 鯨魚橫咬在嘴裡，跟著頭走；尾巴還在掙扎
      b.at('skull',v1,0,2.05,-.42);b.at('skull',v2,0,3.2,-.4).sub(v1).normalize();const k=ss(-.62,-.30,s),tip=(p.pitch-1.19)*.92+.10*Math.sin(T_*5.1)*(1-ss(1.4,2.4,s));w.show(s<3.6);w.at(mix(D.x,v1.x,k),mix(water-1,v1.y,k)+.1,mix(D.z,v1.z,k),D.dir+.10*Math.sin(T_*3.7)*k,-(tip+.12)*k,(p.roll*.85*(D.s||1)+.35)*k);w.pose(T_*4.2,.40*(1-ss(1.6,3,s)),.30*k*Math.sin(T_*2.3));   // 橫咬在肚子上，和衝上來的身體成十字
      if(s>-.35&&s<1.5&&Math.random()<dt*20)H.SPRAY.emit(v1.x,v1.y,v1.z,9,2.2,1.4,1.3,1.6,1.1,sx*2,sz*2);}
    if(!D.out&&s>-.42){D.out=1;world('breach',{x:D.x,y:1,z:D.z},{gain:1.5,ref:34,max:520,echo:.5});world('roar',{x:D.x,y:7,z:D.z},{gain:1.5,ref:34,max:520,echo:.9,delay:.25});H.crash(D.x,D.z,true);puff(D.x,.2,D.z,{n:24,r:2.8,out:6,up:11,size:.95,life:2.4,spread:.8,alpha:.5});c.vib?.([120,40,220]);G.gShake=Math.max(G.gShake||0,1.2);D.name=1;H.banner(ANCIENT.mosa);}
    if(s>-.3&&s<2.4){for(const n of['skull','neck','fore','root','t2','t4']){if(Math.random()>dt*24)continue;b.at(n,v1);if(v1.y<water+.3)continue;H.SPRAY.emit(v1.x+rand(-1,1),v1.y-.6,v1.z+rand(-1,1),4,.7,.2,.7,1.7,.8);}
      if(Math.random()<dt*30)H.SPRAY.emit(D.x+sx*f*.6+rand(-2,2),water+.2,D.z+sz*f*.6+rand(-2,2),10,2.6,4.2,1.6,1.5,1);}        // 身上的水整片往下掉
    if(!D.fall&&s>2.02){D.fall=1;const X=x+sx*3.4,Z=z+sz*3.4;ring={x:X,z:Z,t:G.t};H.crash(X,Z,true);setTimeout(()=>H.crash(X-sx*5,Z-sz*5,true),160);puff(X,.2,Z,{n:24,r:5.4,out:12,up:7,size:1.15,life:2.6,spread:.35,alpha:.5});puff(X,.2,Z,{n:16,r:2.2,out:3.4,up:19,size:.95,life:3,spread:.55,alpha:.55});world('breach',{x:X,y:0,z:Z},{gain:1.7,ref:38,max:560,rate:.86,echo:.7});world('roar',{x:X,y:2,z:Z},{gain:.9,ref:30,max:420,rate:.9,delay:.1});G.gShake=Math.max(G.gShake||0,2);c.vib?.([200,60,320]);D.fx=X;D.fz=Z;blood.visible=true;blood.position.set(X,0,Z);}
  }
  if(s>=4.4&&s<8.5){R.visible=false;w.show(false);}
  if(D.fall){const q=(s-2.1)/17;blood.position.y=W.swell(D.fx,D.fz,T_)+.03;blood.scale.setScalar(6+22*Math.sqrt(clamp(q,0,1)));blood.material.opacity=.42*ss(.03,.16,q)*(1-ss(.45,1,q))*Math.max(.25,U.uLightK.value);
    if(s<5.5&&Math.random()<dt*9)H.SPRAY.emit(D.fx+rand(-5,5),.1,D.fz+rand(-5,5),5,.9,1.6,1.2,1.1);}
  if(s>4.6&&!D.told){D.told=1;seen('mosa','那是滄龍……六千六百萬年前就該消失的海中霸主。','牠從火山裂開的深水裡回來了。把看到的寫進日誌。');}
  /* 四、背脊劃開水面離開 */
  if(s>8.5&&s<20){const q=s-8.5,x=D.fx+sx*(2+q*3.5),z=D.fz+sz*(2+q*3.5),wy=W.swell(x,z,T_),up=ss(0,3.2,q)*(1-ss(7,11,q));R.visible=true;R.position.set(x,wy-4.4+3.72*up,z);R.rotation.set(.08*(1-up)-.10*ss(6.5,9,q)*-1,D.dir,.05*Math.sin(T_));swim(b,D.ph,1.05);b.turn('jaw',-.02);b.turn('skull',.03);['fl1','rl1','fr1','rr1'].forEach((n,i)=>b.turn(n,0,(i<2?1:-1)*.2));
    if(up>.5&&Math.random()<dt*22){b.at(TAIL[1+Math.floor(Math.random()*5)],v1);H.SPRAY.emit(v1.x,wy+.1,v1.z,5,.9,.9,.7,.9,.7,sx*1.4,sz*1.4);}
    if(!D.breath&&up>.92){D.breath=1;b.at('skull',v1,0,.4,.3);puff(v1.x,wy+.5,v1.z,{n:7,r:.3,out:1.1,up:5,size:.42,life:2,alpha:.45});world('blow',{x:v1.x,y:.6,z:v1.z},{gain:.9,ref:18,max:300,rate:.62,echo:.6});}
    if((D.fo=(D.fo||0)-dt)<0&&up>.4){D.fo=.8;H.foam(x-sx*5,z-sz*5,.8,3.4,3.2);}}
  if(s>=20)R.visible=false;
}
/* ---------- 蛇頸龍 ---------- */
const NECK=[['n1',.24],['n2',.36],['n3',.36],['n4',.27],['n5',.10],['n6',-.12],['n7',-.32],['n8',-.40]];
function plesio(t,dt,T_){
  const b=beast('plesio'),R=b.root,sx=Math.sin(D.dir),sz=Math.cos(D.dir),rise=ss(5.4,11,t)*(1-ss(24,29,t)),go=2.1*(1-ss(3.5,6,t))+.35+2.3*ss(25,29,t);
  D.u=(D.u??-11)+go*dt;D.ph=(D.ph||0)+dt*(1.1+go*.7);const x=D.x+sx*D.u,z=D.z+sz*D.u,wy=W.swell(x,z,T_),hump=ss(26,29,t)*(1-ss(31.5,34,t)),dive=ss(30.5,34.5,t);
  R.visible=t>1.2&&t<36;R.position.set(x,wy-mix(1.7,.50,ss(4.2,7.5,t))+.26*hump-4.2*dive+.05*Math.sin(T_*.9),z);R.rotation.set(.30*dive-.10*rise,D.dir+.05*Math.sin(T_*.3),.03*Math.sin(T_*.7));R.updateMatrixWorld(true);
  /* 頭慢慢轉過來看著你 */
  const look=ss(11.5,14.5,t)*(1-ss(22.5,25,t));b.at('n6',v1);const want=Math.atan2(H.cw.x-v1.x,H.cw.z-v1.z)-R.rotation.y,yaw=clamp(Math.atan2(Math.sin(want),Math.cos(want)),-1.9,1.9)*look+.16*Math.sin(T_*.45)*rise,sway=i=>.026*Math.sin(T_*.8-i*.55)*rise+.05*Math.sin(D.ph-i*.5)*(1-rise)*.5;
  b.turn('fore',.14*rise);NECK.forEach(([n,a],i)=>b.turn(n,a*rise-.03*(1-rise)+.012*Math.sin(T_*.9-i*.4),0,sway(i)));b.turn('skull',-.40*rise+.08*look*Math.sin(t*.9),.12*look*Math.sin(t*.7+1));
  b.face([['n3',.10],['n4',.14],['n5',.16],['n6',.18],['n7',.16],['n8',.13],['skull',.13]],yaw);const call=ss(15.2,15.8,t)*(1-ss(18.2,19,t));b.turn('jaw',-.03-.15*call-.05*ss(20,20.4,t)*(1-ss(21,21.5,t)));
  const st=Math.sin(D.ph),sr=Math.sin(D.ph-1.4);b.turn('fl1',0,-.42*st,.10*st);b.turn('fr1',0,.42*st,-.10*st);b.turn('fl2',0,-.22*sr);b.turn('fr2',0,.22*sr);b.turn('rl1',0,-.34*sr,.08*sr);b.turn('rr1',0,.34*sr,-.08*sr);['t1','t2','t3','t4'].forEach((n,i)=>b.turn(n,0,0,.07*Math.sin(D.ph*.6-i*.5)));
  /* 水面 */
  if((D.r=(D.r||0)-dt)<0&&t<31&&t>1.4){D.r=t<6?.42:.9;b.at(t<6?'n5':'n1',v1);W.addRipple(v1.x,v1.z,t<6?.5:.32);if(t<6||hump>.3)H.streak(v1.x,v1.z,{x:sx,z:sz},t<6?2.6:3.4,t<6?.9:1.5,3);}
  b.at('n4',v1);const wet=ss(5.6,7,t)*(1-ss(13,16,t));if(rise>.04&&Math.random()<dt*34*wet){const k=NECK[2+Math.floor(Math.random()*6)][0];b.at(k,v2);if(v2.y>wy+.25)H.SPRAY.emit(v2.x,v2.y-.12,v2.z,2,.12,.05,.10,1.2,.30);}
  if(!D.up&&t>5.8){D.up=1;b.at('n6',v1);H.foam(v1.x,v1.z,.4,2.6,3.2);H.SPRAY.emit(v1.x,wy,v1.z,26,.9,1.6,.5,1,.6);c.Snd.splash(.6,{x:v1.x,z:v1.z});if(!window.__resting)window.__FACE?.(new T.Vector3(x,2.4,z),{dur:5,pitch:.04});}
  if(!D.call&&t>15.2){D.call=1;b.at('skull',v1);world('moan',v1,{gain:1.05,ref:D.far?26:18,max:360,echo:1});}
  if(call>.4&&Math.random()<dt*7){b.at('skull',v1,0,.8,-.1);puff(v1.x,v1.y,v1.z,{n:1,r:.05,out:.4,up:.5,size:.22,life:2.2,alpha:.32,dx:v2.set(H.cw.x-v1.x,0,H.cw.z-v1.z).normalize().x*.9,dz:v2.z*.9});}
  if(!D.told&&t>19){D.told=1;seen('plesio',G.loc==='lake'?'湖面上那條長長的脖子，不是浮木。':'蛇頸龍。牠看著你，像在確認你是什麼。',G.loc==='lake'?'老一輩說湖底通海，看來不是故事。':'');}
  if(!D.down&&t>25.6){D.down=1;b.at('n6',v1);c.Snd.splash(.7,{x:v1.x,z:v1.z});H.foam(v1.x,v1.z,.6,3.4,3);H.SPRAY.emit(v1.x,wy,v1.z,30,1.4,1.6,.7,1,.6);}
  if(!D.gone&&t>32.6){D.gone=1;H.foam(x-sx*2,z-sz*2,1,5.5,4.4);H.SPRAY.emit(x-sx*2,wy,z-sz*2,60,2,2.6,1.4,1.2,.8);c.Snd.splash(1.3,{x,z});puff(x-sx*2,.4,z-sz*2,{n:8,r:1.2,out:2.4,up:3.4,size:.8,life:2.4,alpha:.6});}
}
/* ---------- 翼龍群 ---------- */
/* 路線：從遠處高空滑過來、低低掠過船頭、轉彎下切貼著水面叼一條魚，再拍著翅膀爬升離開 */
function pteroPath(d){
  const F=[-Math.sin(d.h),-Math.cos(d.h)],Rr=[Math.cos(d.h),-Math.sin(d.h)],P=(f,r,y)=>new T.Vector3(d.b[0]+F[0]*f+Rr[0]*r*d.s,y,d.b[1]+F[1]*f+Rr[1]*r*d.s);
  const c3=new T.CatmullRomCurve3([P(150,84,46),P(108,52,34),P(64,22,21),P(32,-2,12.5),P(18,-24,10),P(24,-46,10.5),P(42,-47,7),P(46,-28,2.2),P(38,-10,1.05),P(32,8,1.25),P(31,24,5.5),P(38,48,14),P(62,86,26),P(112,140,44)],false,'catmullrom',.5);c3.arcLengthDivisions=400;const L=c3.getLength();let dip=.5,y=99;for(let i=0;i<=400;i++){const h=c3.getPointAt(i/400,v1).y;if(h<y){y=h;dip=i/400;}}return{c:c3,L,dip,T:L/14.5};   // dip＝貼到水面的那一刻
}
function ptero(t,dt,T_){
  const n=D.n;for(let i=0;i<n;i++){
    const b=beast('ptero',i),R=b.root,tt=t-D.lag[i],u=clamp(tt/D.path.T,0,1),lead=i===0;if(tt<0||u>=1){R.visible=false;continue;}R.visible=true;
    const p=D.path.c.getPointAt(u,v1),q=D.path.c.getPointAt(Math.min(1,u+.004),v2).sub(p),a=D.path.c.getPointAt(Math.min(1,u+.035),v3).sub(p),yaw=Math.atan2(q.x,q.z);let turn=Math.atan2(a.x,a.z)-yaw;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    const [ox,oy]=D.off[i],high=lead?0:ss(D.path.dip-.26,D.path.dip-.12,u)*(1-ss(D.path.dip+.12,D.path.dip+.26,u))*(9+i*2.6);p.x+=Math.cos(yaw)*ox;p.z-=Math.sin(yaw)*ox;p.y+=oy+high+.35*Math.sin(T_*.9+i*2);
    const wy=G.loc==='sea'?W.swell(p.x,p.z,T_):0;if(lead)p.y=Math.max(p.y,wy+.92);D.bank=D.bank||[];D.bank[i]=(D.bank[i]||0)+(clamp(-turn*2.6,-.95,.95)-(D.bank[i]||0))*Math.min(1,dt*2.4);
    const climb=clamp(q.y/Math.max(.001,Math.hypot(q.x,q.z)),-.8,.8);D.fl=D.fl||[];D.fl[i]=(D.fl[i]||.25)+(clamp(.16+climb*2.3+(lead&&u>D.path.dip+.045&&u<D.path.dip+.24?.85:0),.05,1)-(D.fl[i]||.25))*Math.min(1,dt*2.2);const A=D.fl[i];D.wp=D.wp||[];D.wp[i]=(D.wp[i]??i*1.7)+dt*(3.6+3.6*A);
    R.position.copy(p);R.position.y-=.20*A*Math.sin(D.wp[i]);R.rotation.set(-Math.atan(climb)*.85-.04,yaw,D.bank[i]);
    /* 翅膀：肩先動，肘、腕、翼指依序慢半拍；往上收時手肘彎起來 */
    const f=k=>Math.sin(D.wp[i]-k),up=Math.max(0,Math.cos(D.wp[i])),sh=.10+.62*A*f(0),el=-.05+.22*A*f(.55)-.26*A*up,wr=-.04+.20*A*f(1.05),ti=.03+.17*A*f(1.6);
    for(const s of[1,-1]){const k=s>0?'l':'r';b.turn('w'+k+'1',0,-s*sh,-s*.10*A*up);b.turn('w'+k+'2',0,-s*el,s*.16*A*up);b.turn('w'+k+'3',0,-s*wr,-s*.20*A*up);b.turn('w'+k+'4',0,-s*ti);b.turn('leg'+k,.06*f(1),0,s*.05);}
    const dip=lead?ss(D.path.dip-.03,D.path.dip,u)*(1-ss(D.path.dip+.035,D.path.dip+.07,u)):0,peek=i%2?.18*Math.sin(T_*.5+i):0;b.turn('neck1',-.18*dip,0,-.30+.0+peek);b.turn('neck2',-.22*dip,0,-.22+peek);b.turn('skull',-.42*dip+.05,0,.02);b.turn('jaw',.10-.32*ss(D.path.dip-.03,D.path.dip-.005,u)*(1-ss(D.path.dip+.012,D.path.dip+.02,u))*(lead?1:0)-(.20*(D.cry?.[i]>0?1:0)));
    if(D.cry&&D.cry[i]>0)D.cry[i]-=dt;
    if(lead&&dip>.5){b.at('skull',v2,0,.85,-.12);if(Math.random()<dt*60)H.SPRAY.emit(v2.x,wy+.05,v2.z,3,.6,1.1,.14,.7,.42,q.x*6,q.z*6);if(!D.skim){D.skim=1;c.Snd.splash(.5,{x:v2.x,z:v2.z});H.foam(v2.x,v2.z,.3,1.6,2);}if(!D.fish&&u>D.path.dip+.014){D.fish=1;H.prey.show(true);}}
    if(lead&&D.fish){b.at('skull',v2,0,.80,-.10);H.prey.at(v2.x,v2.y,v2.z,yaw+1.4,.5*Math.sin(T_*21),.4);if(u>.93)H.prey.show(false);}
  }
  D.cry=D.cry||[];if((D.ct=(D.ct??3.2)-dt)<0&&t<D.path.T-3){D.ct=rand(2.6,5.4);const i=Math.floor(Math.random()*n),r=beast('ptero',i).root;if(r.visible){D.cry[i]=.7;world('screech',r.position,{gain:.95,ref:24,max:420,rate:rand(.92,1.08),echo:.8});}}
  if((D.wt=(D.wt??0)-dt)<0){D.wt=.32;const r=beast('ptero',0).root,d=r.position.distanceTo(H.cw);if(d<34&&!D.low){D.low=1;c.vib?.(40);window.__FACE?.(r.position.clone(),{dur:2.6,pitch:.22});}}
  if(!D.told&&t>D.path.T*(D.path.dip+.12)){D.told=1;seen('ptero','翼龍。翅膀張開比船還長。','牠們從火山那一側飛來。');}
}
/* ---------- 魚龍群 ---------- */
let podM=null;
function pod(n){
  if(!podM){podM=[];const src=[];M.ichthyo.scene.traverse(o=>o.isMesh&&src.push(o));M.ichthyo.scene.updateMatrixWorld(true);for(let i=0;i<6;i++){const g=new T.Group(),bend={value:new T.Vector4(0,.12,0,0)};g.rotation.order='YXZ';g.name='Ancient-ichthyo';g.visible=false;for(const o of src){const m=o.material.clone();skin(m,{...LOOK.ichthyo(),bend});const q=new T.Mesh(o.geometry,m);q.frustumCulled=false;q.applyMatrix4(o.matrixWorld);g.add(q);}S.add(g);W.optics?.add(g);W.submerged?.add(g,{solid:true});podM.push({g,bend});}}
  podM.forEach((o,i)=>{o.g.visible=false;o.h=undefined;o.n=i<n;});
}
function ichthyo(t,dt,T_){
  {const w=-D.s*.055*ss(5,8,t)*dt,co=Math.cos(w),si=Math.sin(w),x=D.v.x;D.v.x=x*co+D.v.z*si;D.v.z=-x*si+D.v.z*co;}   // 過了船頭慢慢彎過來，繞著船走一段
  D.p.addScaledVector(D.v,dt);const sp=7.6,hx=D.v.x/sp,hz=D.v.z/sp;let heard=0;
  D.pod.forEach((o,i)=>{const q=podM[i];if(!q)return;o.t+=dt;const [h0,vy0]=podHeight(o,o.t),h=h0*1.55,vy=vy0*1.55,x=D.p.x+hx*o.front+hz*o.across,z=D.p.z+hz*o.front-hx*o.across,wy=W.swell(x,z,T_),prev=q.h;q.h=h;q.g.visible=true;q.g.position.set(x,wy+h,z);H.hullClear(q.g.position,2.2);q.g.rotation.set(-Math.atan2(vy,sp),Math.atan2(D.v.x,D.v.z)+.05*Math.sin(.5*o.t+o.group),.08*Math.sin(.7*o.t+i));q.bend.value.x+=dt*(h<0?11:3.5);q.bend.value.y=h<0?.20:.06;q.bend.value.z=clamp(-vy*.02,-.12,.12);
    const p=q.g.position,near=p.distanceToSquared(H.cw);if(Math.abs(h)<.7&&near<4900&&Math.random()<dt*30){const k=(vy>0?-1:1)*rand(.2,1.4);H.SPRAY.emit(p.x+hx*k,wy+.04,p.z+hz*k,3,.6,1.2+.4*Math.abs(vy),.25,.8,.6,hx*2,hz*2);}
    const up=prev!==undefined&&prev<-.15&&h>=-.15,down=prev!==undefined&&prev>=-.15&&h<-.15;if(up){H.MIST.emit(p.x+hx*1.6,wy+.4,p.z+hz*1.6,10,.4,2,.14,1);H.SPRAY.emit(p.x+hx*1.3,wy,p.z+hz*1.3,20,.9,2.4,.3,.9,.7,hx*3,hz*3);W.addRipple(p.x,p.z,.4);}
    if(down){H.SPRAY.emit(p.x+hx,wy,p.z+hz,34,1.5,3,.45,1.1,.8,hx*2.6,hz*2.6);H.streak(p.x+hx,p.z+hz,D.v,3.6,1.6,3.2);W.addRipple(p.x+hx,p.z+hz,.6);if(near<2500&&!heard++)c.Snd.splash(.7,p);}});
  if(!D.told&&t>9){D.told=1;seen('ichthyo','魚龍群！眼睛大得像盤子，長相像海豚，牠們卻是爬蟲。','');}
}
/* ---------- 水下探索時的那一隻 ---------- */
/* 自己一份模型與材質（泡進水裡），動作和水面上同一套。step(dt,{v 速度, turn 轉彎, jaw 張嘴, look 看著誰}) */
function aquatic(id,scene,soak){
  if(!load(id))return null;const n=id==='ichthyo'?(window.__effectTier==='low'?3:5):1,out=[],src=M[id].scene;src.updateMatrixWorld(true);
  for(let i=0;i<n;i++){const root=new T.Group();root.rotation.order='YXZ';root.name='Deep-'+id;let r,bend=null;
    if(id==='ichthyo'){bend={value:new T.Vector4(i*1.9,.20,0,0)};src.traverse(o=>{if(!o.isMesh)return;const m=o.material.clone();skin(m,{...LOOK.ichthyo(),bend});m.color.multiplyScalar(.72);m.envMapIntensity=.4;const q=new T.Mesh(o.geometry,soak(m));q.applyMatrix4(o.matrixWorld);root.add(q);});r={root};}
    else{const o=cloneRigged(src);o.traverse(q=>{const r0=q.isBone&&M[id].q0?.get(q.name);if(r0)q.quaternion.copy(r0);/* 水面上那隻可能正擺著別的姿勢，先回到靜止 */if(q.isMesh){const L=Array.isArray(q.material)?q.material:[q.material],K=L.map(m=>{const k=m.clone();skin(k,LOOK[id](m.name));k.color.multiplyScalar(.62);k.envMapIntensity=.35;return soak(k);});q.material=Array.isArray(q.material)?K:K[0];}});root.add(o);o.updateMatrixWorld(true);r=bones(root,o);}
    root.traverse(q=>{q.frustumCulled=false;if(q.isMesh)q.castShadow=q.receiveShadow=true;});scene.add(root);out.push(Object.assign(r,{bend,ph:i*1.7,look:0,yaw:0}));}
  function step(b,dt,s){
    b.ph+=dt*(id==='plesio'?.75+s.v*.55:id==='mosa'?1.3+s.v*.46:3.5+s.v*1.05);const p=b.ph,T_=G.t;
    if(id==='ichthyo'){b.bend.value.x=p;b.bend.value.y=.15+.03*s.v*.3;return;}
    if(id==='mosa'){const a=.75+.06*s.v;TAIL.forEach((n,i)=>b.turn(n,0,0,a*(.05+.028*i)*Math.sin(p-i*.60)-s.turn*(.03+.012*i)));b.turn('fore',0,0,-.035*a*Math.sin(p+.5)+s.turn*.06);b.turn('neck',.02*Math.sin(T_*.6),0,.05*a*Math.sin(p+.9)+s.turn*.10);b.turn('jaw',-.02-.46*s.jaw);b.turn('skull',.12*s.jaw,0,s.turn*.08);
      for(const [n,k,h]of[['fl1',1,0],['fr1',-1,0],['rl1',1,1.1],['rr1',-1,1.1]])b.turn(n,0,k*(.24+.09*Math.sin(p*.5-h)+s.turn*.25*k),-k*.10);return;}
    /* 蛇頸龍：前後鰭輪流拍，像在水裡飛；脖子放平往前伸，微微晃 */
    const st=Math.sin(p),sr=Math.sin(p-1.4);b.turn('fore',.03);NECK.forEach(([n],i)=>b.turn(n,.02+.016*Math.sin(T_*.9-i*.45),0,.030*Math.sin(T_*.7-i*.5)+s.turn*.05));b.turn('skull',-.04,0,0);b.turn('jaw',-.03-.10*s.jaw);
    b.turn('fl1',0,-.50*st,.16*Math.cos(p));b.turn('fr1',0,.50*st,-.16*Math.cos(p));b.turn('fl2',0,-.24*sr);b.turn('fr2',0,.24*sr);b.turn('rl1',0,-.40*sr,.10*sr);b.turn('rr1',0,.40*sr,-.10*sr);b.turn('rl2',0,-.18*Math.sin(p-2.1));b.turn('rr2',0,.18*Math.sin(p-2.1));['t1','t2','t3','t4'].forEach((n,i)=>b.turn(n,0,0,.06*Math.sin(p*.6-i*.5)));
    b.root.updateMatrixWorld(true);if(s.look){b.at('n6',v1);let w=Math.atan2(s.look.x-v1.x,s.look.z-v1.z)-b.root.rotation.y;w=clamp(Math.atan2(Math.sin(w),Math.cos(w)),-1.7,1.7);b.look+=((Math.abs(w)<2?1:0)-b.look)*Math.min(1,dt*.8);b.yaw+=(w-b.yaw)*Math.min(1,dt*1.3);}else b.look+=(0-b.look)*Math.min(1,dt*.8);
    b.face([['n2',.08],['n3',.12],['n4',.14],['n5',.16],['n6',.17],['n7',.16],['n8',.09],['skull',.08]],b.yaw*b.look);
  }
  return{id,list:out,step,remove(){for(const b of out){scene.remove(b.root);b.root.traverse(q=>{if(q.isMesh)for(const m of Array.isArray(q.material)?q.material:[q.material])m.dispose();q.skeleton?.dispose?.();});}out.length=0;}};
}
/* 記一筆：第一次遇見這一種才有賞金和劇情 */
function note(id){const m=memory(),first=!m.n[id];m.n[id]=(m.n[id]||0)+1;m.miss=0;cool=Math.max(cool,G.t+420);if(first){c.save.coins+=1500;c.setCoins();}c.persist();window.__STORY?.onAncient?.(id,first);window.__META?.sync?.();return first;}
/* ---------- 共用 ---------- */
const RUN={mosa,plesio,ptero,ichthyo};
function update(t,dt){if(!cur)return;H.sync();RUN[cur](t,dt,G.t);}
function tick(dt){ // 事件結束後水霧還要散完
  if(spray?.visible){W.camera.getWorldDirection(fw);const w=U.uWind.value,k=.35+.75*Math.min(1.4,w.z);spray.userData.step(G.t,H.cw,fw,w.x*k,w.y*k);}
  if(ring&&G.t-ring.t>16)ring=null;void dt;
}
function end(){if(!cur)return;const id=cur;cur=null;for(const k in rigs)rigs[k].root.visible=false;podM?.forEach(o=>o.g.visible=false);if(blood)blood.visible=false;if(id==='mosa')H.whale.show(false,true);H.prey.show(false);D=null;}
/* 落水的湧浪推到船邊：船的浮力計算直接加上這一圈 */
function lift(x,z,t){return ring?ringWave(Math.hypot(x-ring.x,z-ring.z),t-ring.t):0;}
/* 鏡頭該對著誰：現在看得到的那一隻，還沒出水就對著牠要出來的地方 */
function focus(o){if(!cur)return null;let n=0;o.set(0,0,0);for(const k in rigs){const r=rigs[k].root;if(!r.visible)continue;o.add(r.position);n++;}if(!n&&podM)for(const q of podM)if(q.g.visible&&q.h>-1.2){o.add(q.g.position);n++;}if(n)return o.multiplyScalar(1/n);return D&&D.x!==undefined?o.set(D.x,3,D.z):D?.p?o.copy(D.p):null;}
return{focus,pick,asked,summon,start,update,tick,end,lift,load,can,busy,aquatic,note,seenAll:()=>memory().n,get current(){return cur;},data:()=>D};
}
if(typeof module!=='undefined'&&module.exports)module.exports={ANCIENT,ancientChance,breachPath,ringWave,createAncients};
