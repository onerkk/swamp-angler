/* ===== 第三人稱主角 =====
   人物：微軟 Rocketbox（MIT 授權）＋真人動作捕捉；背包、帽子與打包方式見 tools/angler。
   釣竿仍然掛在「眼睛」（W.head）底下，和第一人稱是同一支、同一套物理；這裡只做兩件事：
   把鏡頭退到身後，再讓身體站到眼睛的位置、兩隻手用反向關節握住真正的竿子和搖柄。
   所以拋竿、搏魚、收線的手感兩種視角完全一樣，也不會有「竿子在手外面」的問題。
   魚上岸後（present）換成正面鏡頭：他放下竿子，雙手把魚捧給你看。
   在船上（c.seat）是同一個人坐著：獨木舟上釣魚、划槳，或坐在遊艇駕駛座握著方向盤。 */
function createAngler(W,P,c){
'use strict';
const T=THREE,G=c.G,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const root=new T.Group();root.name='Angler';root.visible=false;W.scene.add(root);
const B={},acts={},weight={idle:1,walk:0,run:0,sit:0,cheer:0};
const lampDir=new T.Vector3(.3,.6,.5),skins=[];let mixer=null,ready=false,loading=false,failed=false,mesh=[],hands=null,legs=null,spine=[],clean=[];
let visage=null,view=0,shown=false,yaw=null,twist=0,stance=-.3,lookAt=0,lookT=6,glance=0,back=0,fwd=0,pull=0,lean=0,last='',seat=0,stride=0;
const was=V(),vel=V(),q=new T.Quaternion(),q2=new T.Quaternion(),m4=new T.Matrix4();
const s=V(),e=V(),w=V(),t=V(),d=V(),n=V(),h=V(),a=V(),pole=V(),tmp=V(),tmp2=V(),right=V(),front=V(),UP=V(0,1,0);
/* 哪些時候從身後看。起魚、展示漁獲另外由 c.trophy() 安排；鑿冰、潛水、劇情維持原本的第一人稱鏡頭 */
const FROM_BEHIND=new Set(['idle','charge','cast','wait','bite','fight','retrieve','lure','lost']);

/* 帽子：原本太小又太靠後，前額的頭髮從帽頂和帽簷中間穿出來，看起來像帽子斷成兩截。
   量過頭骨與帽身各個方向的半徑，把帽身放大、往前移，整圈比頭大 4～10 毫米 */
function fitHat(g){
  const p=g.attributes.position;if(g.userData.fit)return;g.userData.fit=1;
  for(let i=0;i<p.count;i++){const y=p.getY(i);p.setXYZ(i,.001+(p.getX(i)-.001)*1.21,1.72+(y-1.72)*1.06+.001,.012+(p.getZ(i)-.012)*1.175+.0265);}
  p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
}
function load(){
  if(ready||loading)return;loading=true;
  new T.GLTFLoader().load('models/angler.glb',g=>{
    const o=g.scene;o.traverse(b=>{
      if(b.isBone)B[b.name.replace(/^Bip01[ _]?/,'').replace(/[ _]/g,'')]=b;
      if(b.isMesh){mesh.push(b);b.castShadow=true;b.receiveShadow=true;b.frustumCulled=false;const m=b.material;m.envMapIntensity=.75;m.emissiveMap=m.map;m.emissive=new T.Color(0,0,0);skins.push(m);if(typeof lampShade==='function')lampShade(m,lampDir);
        for(const k of['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=4;
        if(m.metalnessMap){m.metalnessMap=null;m.metalness=0;}m.metalness=0;if(/hat/i.test(m.name))fitHat(b.geometry);}
    });
    root.add(o);mixer=new T.AnimationMixer(o);
    for(const k of Object.keys(weight)){const clip=g.animations.find(x=>x.name===k);if(!clip)continue;const act=acts[k]=mixer.clipAction(clip);act.play();act.setEffectiveWeight(weight[k]);}
    o.updateMatrixWorld(true);hands=['R','L'].map(hand);legs=['R','L'].map(sd=>({sd,up:B[sd+'Thigh'],lo:B[sd+'Calf'],end:B[sd+'Foot'],side:sd==='R'?1:-1}));
    /* 轉腰只用腿以上的脊椎：這套骨架的大腿掛在最下面那節脊椎，轉它會連腳一起帶走 */
    spine=[B.Spine,B.Spine1,B.Spine2].filter(b=>b&&!b.getObjectByName(B.RThigh.name));
    mixer.update(0);clean=[...spine,B.Neck,B.Head,...hands.flatMap(h=>[h.up,h.lo,h.end,...h.fingers.map(f=>f.b)])].filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));
    for(const l of legs)for(const b of[l.up,l.lo,l.end])clean.push({b,q:b.quaternion.clone(),leg:true});measure();
    visage=createFace(T,B);ready=true;layers(root,0);
  },undefined,()=>{loading=false;failed=true;setTimeout(load,15000);});
}
/* 手掌的方位：手指方向、食指側、掌心。由綁定姿勢量出來，不寫死骨頭的軸向 */
function hand(sd){
  const H=B[sd+'Hand'],lp=b=>H.worldToLocal(b.getWorldPosition(V()));
  const idx=lp(B[sd+'Finger1']),mid=lp(B[sd+'Finger2']),pin=lp(B[sd+'Finger4']),size=V().setFromMatrixScale(H.matrixWorld).x;
  const dir=mid.clone().normalize(),acr=idx.clone().sub(pin);acr.addScaledVector(dir,-acr.dot(dir)).normalize();
  const palm=sd==='R'?acr.clone().cross(dir):dir.clone().cross(acr);palm.normalize();
  const fingers=[];for(let f=0;f<5;f++)for(const j of['','1','2']){const b=B[sd+'Finger'+f+j];if(!b)continue;
    // 每一節手指繞著「食指到小指」這條軸彎；軸換算到各節自己的座標
    const ax=acr.clone().applyQuaternion(H.getWorldQuaternion(new T.Quaternion())).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert());
    if(f===0)ax.copy(dir).applyQuaternion(H.getWorldQuaternion(new T.Quaternion())).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert());
    fingers.push({b,q:b.quaternion.clone(),ax,k:f===0?(j===''?.35:.5)*(sd==='R'?1:-1):(j===''?.95:j==='1'?1.15:.8)*(sd==='R'?1:-1)});}
  return{sd,rest:H.quaternion.clone(),side:sd==='R'?1:-1,up:B[sd+'UpperArm'],lo:B[sd+'Forearm'],end:H,arm:B[sd+'UpperArm'].getWorldPosition(V()).distanceTo(B[sd+'Forearm'].getWorldPosition(V()))+B[sd+'Forearm'].getWorldPosition(V()).distanceTo(H.getWorldPosition(V())),dir,acr,palm,reach:mid.length()*size,fingers,inv:new T.Matrix4().makeBasis(acr,palm,dir).invert(),grip:0};
}
function layers(o,l){o.traverse(b=>{if(b.isMesh||b.isLine||b.isPoints)b.layers.set(l);});}

/* 兩節關節：把 end 送到 target，彎的方向朝 hint */
function reach(up,lo,end,target,hint){
  up.getWorldPosition(s);lo.getWorldPosition(e);end.getWorldPosition(w);
  const l1=s.distanceTo(e),l2=e.distanceTo(w);t.copy(target).sub(s);const D=clamp(t.length(),Math.abs(l1-l2)+.01,(l1+l2)*.995);t.normalize();
  const c1=clamp((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1);
  pole.copy(hint).addScaledVector(t,-hint.dot(t)).normalize();
  tmp.copy(s).addScaledVector(t,l1*c1).addScaledVector(pole,l1*Math.sqrt(Math.max(0,1-c1*c1)));            // 手肘（膝蓋）該在的位置
  tmp2.copy(s).addScaledVector(t,D);
  aim(up,d.subVectors(e,s).normalize(),n.subVectors(tmp,s).normalize());
  lo.getWorldPosition(e);end.getWorldPosition(w);
  aim(lo,d.subVectors(w,e).normalize(),n.subVectors(tmp2,e).normalize());
}
function aim(b,from,to){spin(b,q.setFromUnitVectors(from,to));}
/* 用世界座標的旋轉去轉一根骨頭 */
function spin(b,world){
  b.getWorldQuaternion(q2).premultiply(world);b.parent.getWorldQuaternion(qp).invert();b.quaternion.copy(qp.multiply(q2));b.updateMatrixWorld(true);
}
const qp=new T.Quaternion(),qs=new T.Quaternion();
function turn(b,axis,angle){spin(b,qs.setFromAxisAngle(axis,angle));}
/* 從身後看時竿子拿在身體右側、斜斜指向前方，才不會整支被背影擋住。
   偏移寫在竿子外面這一層：竿子自己的位置與角度每格都由遊戲決定，兩邊互不干擾也不會累積 */
const rig=new T.Group();rig.name='RodCarry';rig.userData.viewmodel=true;P.rodGroup.parent.add(rig);rig.add(P.rodGroup);
/* 握把該在的位置（以眼睛為原點、身體正面為 −z，公尺）：手臂搆得到、看起來自然的地方 */
const CARRY={rest:[.13,-.43,-.33],back:[.22,-.10,.02],swing:[.15,-.20,-.44],fight:[.08,-.40,-.31]};
const spot=V(...CARRY.rest),want=V(),grip0=V();let aside=.26;
function gripPoint(o){return P.reelObj.localToWorld(o.set(-(P.rod.gripBack||0)-.012,0,0));}
function carry(k,dt){
  if(!k){rig.position.set(0,0,0);rig.rotation.set(0,0,0);return;}
  const st=G.state,fight=st==='fight'?1:0,sw=fwd>0?Math.sin((1-fwd)*Math.PI):0;
  want.fromArray(fight?CARRY.fight:CARRY.rest);if(fight)want.z+=.10*pull;
  want.lerp(tmp.fromArray(CARRY.back),back*.95).lerp(tmp.fromArray(CARRY.swing),sw);
  want.z-=.20*seatK;want.y+=.03*seatK;spot.lerp(want,ease(11,dt));aside+=((fight?.10:.30)*(1-back)-aside)*ease(8,dt);
  const tilt=.75*back-.10*sw;                                                    // 蓄力時竿尖揚過肩膀，甩出去再壓低
  rig.position.set(0,0,0);rig.rotation.set(tilt,-aside,-.05);rig.updateWorldMatrix(true,true);
  W.head.worldToLocal(gripPoint(grip0));tmp.copy(spot).applyQuaternion(qp.copy(W.head.quaternion).invert());
  rig.position.subVectors(tmp,grip0).multiplyScalar(k);rig.rotation.set(tilt*k,-aside*k,-.05*k);rig.updateWorldMatrix(false,true);
}
/* 手掌中心對準 at，食指側朝 along，掌心朝 inward → 手腕的位置與方向 */
const mb=new T.Matrix4();
function palmAt(H,at,along,inward,outAt,outQ){
  a.copy(along).normalize();n.copy(inward).addScaledVector(a,-inward.dot(a)).normalize();
  h.crossVectors(a,n).multiplyScalar(H.side>0?-1:1).normalize();                 // 手指方向
  outQ.setFromRotationMatrix(mb.makeBasis(a,n,h).multiply(H.inv));
  outAt.copy(at).addScaledVector(h,-H.reach*.86).addScaledVector(n,-.028);
}
function take(H,fist,dt,hint){
  reach(H.up,H.lo,H.end,H.at,hint);
  /* 手腕的扭轉分一半給前臂（真人的橈骨尺骨就是這樣轉的），袖口才不會像擰毛巾 */
  H.lo.getWorldQuaternion(qp);q2.copy(qp).multiply(H.rest).invert().premultiply(H.q);                       // 從自然姿勢轉到目標的世界旋轉
  H.lo.getWorldPosition(e);H.end.getWorldPosition(w);d.subVectors(w,e).normalize();
  let tw=2*Math.atan2(q2.x*d.x+q2.y*d.y+q2.z*d.z,q2.w);tw=wrap(tw);turn(H.lo,d,tw*.55);
  H.end.parent.getWorldQuaternion(qp).invert();H.end.quaternion.copy(qp.multiply(H.q));H.end.updateMatrixWorld(true);
  H.grip+=(fist-H.grip)*ease(9,dt);for(const f of H.fingers)f.b.quaternion.copy(f.q).multiply(q.setFromAxisAngle(f.ax,H.grip*f.k));
}

/* ---------- 步態 ----------
   走和跑是兩段真人動作，步距和節拍都不同。各播各的再混合，左右腿會互相抵消，看起來像在滑行。
   這裡只有一個節拍 phase，由「實際走了幾公尺」推動，兩段動作永遠在同一隻腳落地的時刻。
   每段動作的自然速度與落腳時刻，在載入時從動作本身量出來，換動作不用改數字。 */
const GAIT={},smooth=(a0,b0,x)=>{const k=clamp((x-a0)/(b0-a0),0,1);return k*k*(3-2*k);};
let phase=0,cad=1,floorY=null;
function measure(){
  const N=48;root.updateMatrixWorld(true);
  for(const k of['walk','run']){const act=acts[k];if(!act)continue;const D=act.getClip().duration,rows=[];
    for(const j in acts){acts[j].enabled=j===k;acts[j].setEffectiveWeight(j===k?1:0);acts[j].timeScale=j===k?0:1;}
    for(let i=0;i<N;i++){act.time=D*i/N;mixer.update(0);root.updateMatrixWorld(true);rows.push(['L','R'].map(sd=>{const f=root.worldToLocal(B[sd+'Foot'].getWorldPosition(V())),o=root.worldToLocal(B[sd+'Toe0'].getWorldPosition(V()));return[f.z,o.y];}));}
    let best=-9,strike=0;const v=[];for(let i=0;i<N;i++){const g=rows[i][0][0]-rows[i][1][0];if(g>best){best=g;strike=i/N;}for(const f of[0,1]){const nx=rows[(i+1)%N][f],c0=rows[i][f],sp=(c0[0]-nx[0])/(D/N);if(c0[1]<.02&&nx[1]<.02&&sp>.2)v.push(sp);}}
    v.sort((x,y)=>x-y);GAIT[k]={dur:D,strike,v:v[Math.floor(v.length*.55)]||(k==='run'?2.9:1.5)};}
  for(const j in acts){acts[j].enabled=true;acts[j].time=0;acts[j].setEffectiveWeight(weight[j]);}mixer.update(0);
}
/* 推進節拍；回傳步幅要放大幾倍：速度和自然速度的差，一半用腳步快慢、一半用步幅大小補上 */
function cadence(dt,speed,run){
  const g=GAIT.walk,r=GAIT.run;if(!g||!r)return 1;const v=g.v+(r.v-g.v)*run,D=g.v*g.dur+(r.v*r.dur-g.v*g.dur)*run,want=clamp(Math.sqrt(Math.max(.05,stride)/v),.62,1.28);
  cad+=(want-cad)*ease(8,dt);phase=(phase+Math.max(speed,stride*.35)*dt/(D*cad))%1;
  for(const[k,m]of[['walk',g],['run',r]]){acts[k].timeScale=0;acts[k].time=((phase+m.strike)%1)*m.dur;}
  return cad;
}
/* 腳：步幅縮放、貼著腳下那塊石板或台階的高度；踩住的那隻腳釘在原地，抬起來才離開 */
const ahead=V(),foot=V(),toe=V(),keep=new T.Quaternion();let planted=0;
function plant(dt,warp,ground,eyeY,on){
  planted+=((on?1:0)-planted)*ease(on?10:7,dt);if(planted<.01){for(const l of legs){l.on=false;l.off=null;}return;}
  ahead.set(Math.sin(root.rotation.y),0,Math.cos(root.rotation.y));const moving=clamp(stride/.5,0,1);
  for(const l of legs){
    l.off=l.off||V();l.hold=l.hold||V();l.end.getWorldPosition(foot);B[l.sd+'Toe0'].getWorldPosition(toe);l.end.getWorldQuaternion(keep);
    const z=(foot.x-root.position.x)*ahead.x+(foot.z-root.position.z)*ahead.z,vz=l.z===undefined?0:(z-l.z)/Math.max(dt,.004);l.z=z;
    foot.addScaledVector(ahead,z*(warp-1)*moving);
    const down=moving<.25||toe.y-root.position.y<.04&&vz<.2;
    if(down){
      if(!l.on){l.on=true;l.hold.copy(foot).add(l.off);}
      l.off.subVectors(l.hold,foot);l.off.y=0;const far=l.off.length(),max=moving<.25?.10:.17;if(far>max){l.off.multiplyScalar(max/far);l.hold.copy(foot).add(l.off);}   // 轉身太多時腳跟著移，不會扭成麻花
      if(moving<.25){l.hold.addScaledVector(l.off,-ease(3,dt));}
    }else{l.on=false;l.off.multiplyScalar(1-ease(13,dt));}
    foot.add(l.off);const gy=clamp(c.foot(foot.x,foot.z,eyeY)-root.position.y,-.32,.32);l.g=(l.g||0)+(gy-(l.g||0))*ease(16,dt);foot.y+=l.g;
    l.end.getWorldPosition(toe);foot.lerp(toe,1-planted);hint.set(ahead.x-ahead.z*l.side*.12,0,ahead.z+ahead.x*l.side*.12);
    reach(l.up,l.lo,l.end,foot,hint);l.end.parent.getWorldQuaternion(qp).invert();l.end.quaternion.copy(qp.multiply(keep));l.end.updateMatrixWorld(true);
  }
}

/* 在村子裡走動時竿子收起來，手臂用走路動作自然擺動；arms 1＝握竿，0＝空手 */
let arms=1;
const trophy=()=>c.trophy?c.trophy():null;
const wants=()=>c.enabled()&&(FROM_BEHIND.has(G.state)||!!trophy())&&!G.boatExterior&&!G.voyaging&&c.standing();
function pose(dt){
  const tr=trophy();if(tr&&tr.front)return present(dt,tr);
  /* 跟著眼睛站：腳在眼睛正下方。轉身超過 40 度才移動腳步，小角度只轉腰，像真人 */
  W.player.getWorldPosition(tmp);const eyeY=tmp.y,ground=c.foot(tmp.x,tmp.z,eyeY),stroll=c.stroll?c.stroll():null,face=stroll?stroll.face:W.player.rotation.y;arms+=((stroll?0:1)-arms)*ease(stroll?14:7,dt);
  vel.copy(tmp).sub(was).divideScalar(Math.max(dt,.004));was.copy(tmp);vel.y=0;const sp=vel.length()>9?0:vel.length();
  stride+=((stroll?stroll.speed||0:sp)-stride)*ease(8,dt);if(!Number.isFinite(stride))stride=0;
  if(yaw===null)yaw=face;if(stroll){yaw=face;twist=0;}let diff=wrap(face-yaw);
  if(stride>.25||Math.abs(diff)>.7||seat>.5)yaw+=diff*ease(stride>.25?9:4.5,dt);diff=wrap(face-yaw);twist+=(diff-twist)*ease(10,dt);
  const sit=c.seat?c.seat():null;seatK+=((sit?1:0)-seatK)*ease(sit&&!shown?99:9,dt);if(sit){const rel=wrap(face-sit.boat.rotation.y);yaw=sit.boat.rotation.y+rel*.30;twist=clamp(rel*.70,-.95,.95);}
  floorY=floorY===null||Math.abs(ground-floorY)>1.2||!stroll?ground:floorY+(ground-floorY)*ease(13,dt);     // 上下台階時身體平順升降，不是一格跳上去
  root.position.set(tmp.x,floorY,tmp.z);root.rotation.set(0,yaw+Math.PI,0);
  /* 動作混合：站、張望、走、跑 */
  const walk=clamp(stride/.5,0,1),run=smooth(1.85,2.35,stride);
  // 閒著時偶爾轉頭看看兩邊的湖面：只有頭和一點肩膀在動，手一直握著竿子
  if((lookT-=dt)<0){lookAt=lookAt?0:(Math.random()<.5?-1:1)*(.45+Math.random()*.35);lookT=lookAt?1.8+Math.random()*2.2:6+Math.random()*8;}
  glance+=((G.state==='idle'||G.state==='wait'?lookAt*(1-walk):0)-glance)*ease(2.6,dt);
  if(sit)sitDown(dt,sit,wrap(yaw-sit.boat.rotation.y));
  else{
  root.rotation.set(0,yaw+Math.PI,0);
  const goal={idle:1-walk,walk:walk*(1-run),run:walk*run,sit:0,cheer:0};
  for(const k in weight){weight[k]+=(goal[k]-weight[k])*ease(k==='walk'||k==='run'?9:3.5,dt);if(acts[k]){acts[k].enabled=weight[k]>.002;acts[k].setEffectiveWeight(weight[k]);}}
  const warp=cadence(dt,stroll?stroll.speed||0:sp,run);
  /* 動作播放器遇到「和上一格一樣」的數值不會重寫骨頭；先把骨頭還原成它上次給的值，疊上去的轉角才不會一格一格累積 */
  for(const k of clean)k.b.quaternion.copy(k.q);mixer.update(dt);for(const k of clean)k.q.copy(k.b.quaternion);root.updateMatrixWorld(true);
  plant(dt,warp,ground,eyeY,!!stroll||stride>.3&&G.loc==='ice');
  }
  /* 身體的力氣：蓄力往後拉、放開往前送、搏魚時整個人往後坐 */
  const st=G.state,f=st==='fight'?G.f:null,ten=f?f.T||0:0;
  if(last==='charge'&&st!=='charge')fwd=1;last=st;
  back+=((st==='charge'?Math.min(1,G.power||0):0)-back)*ease(8,dt);fwd=Math.max(0,fwd-dt*2);
  pull+=((f?(G.held?.45+.55*ten:.2*ten):0)-pull)*ease(4,dt);
  const swing=fwd>0?Math.sin((1-fwd)*Math.PI):0;
  lean+=(.16*back-.20*swing+.24*pull-(f&&f.run?.05:0)-lean)*ease(9,dt);
  W.player.getWorldQuaternion(q);right.set(1,0,0).applyQuaternion(q);front.set(0,0,-1).applyQuaternion(q);
  // 側身站：左肩略朝前，竿子自然落在身體右前方；蓄力時再往右轉開，放出去時轉回來
  stance+=((stroll?0:st==='fight'?-.16:-.30)-.34*back+.42*swing-stance)*ease(9,dt);
  for(const b of spine){turn(b,UP,(twist+stance+glance*.12)/spine.length);turn(b,right,lean/spine.length);}
  if(B.Head)turn(B.Head,UP,-stance*.62+glance*.62);if(B.Neck)turn(B.Neck,UP,-stance*.3+glance*.3);
  /* 頭看向浮標或前方 */
  const look=stroll?0:clamp((G.pitch||0)+(G.viewPitch||0)*.55+.10-lean*.8,-.55,.45);if(B.Head)turn(B.Head,right,look*.7);if(B.Neck)turn(B.Neck,right,look*.3);
  if(visage)visage.step(dt,window.AnglerVoice?.mouth?.('player')||0,0,0,false);
  if(arms>.02){grips(dt,ten,st);if(arms<.98)for(const k of clean)if(!k.leg&&!spine.includes(k.b)&&k.b!==B.Head&&k.b!==B.Neck)k.b.quaternion.slerp(k.q,1-arms);}
}
/* 平常：一手握竿、一手扶搖柄（看這支捲線器的搖柄在哪一側）。揮竿時兩手都握上竿子：慣用手在前、另一手扶住竿尾 */
let netSide=1;
/* 握網柄的手放在腰側前方；網子依這個點決定手把的方向 */
function netHand(o){W.player.getWorldPosition(o);W.player.getWorldQuaternion(q);const y=c.foot(o.x,o.z,o.y);o.addScaledVector(tmp2.set(1,0,0).applyQuaternion(q),netSide*.31).addScaledVector(tmp2.set(0,0,-1).applyQuaternion(q),.30);o.y=y+1.10;return o;}
const gripAt=V(),knobAt=V(),along=V(),inward=V(),hint=V(),at2=V(),qB=new T.Quaternion();let both=0;
function grips(dt,ten,st){
  const reel=P.reelObj,knob=P.knobObj;if(!reel)return;
  carry(view,dt);gripPoint(gripAt);along.set(1,0,0).transformDirection(reel.matrixWorld);
  (knob||P.crankObj).getWorldPosition(knobAt);
  const crank=knob&&knob.position.z<0?'L':'R',busy=st==='retrieve'||(st==='fight'||st==='lure')&&G.held;
  both+=((st==='charge'||fwd>.05?1:0)-both)*ease(12,dt);
  const net=trophy()?.net;netSide=crank==='R'?1:-1;
  for(const H of hands){
    H.at=H.at||V();H.q=H.q||new T.Quaternion();
    if(H.sd===crank&&net){inward.copy(right).multiplyScalar(-H.side).addScaledVector(UP,-.35);palmAt(H,net.at,net.along,inward,H.at,H.q);}
    else if(H.sd===crank){
      // 搖柄：拇指食指捏著把手，前臂從後方送過來
      inward.copy(right).multiplyScalar(-H.side);tmp2.copy(UP).multiplyScalar(.85).addScaledVector(front,.25).addScaledVector(right,-.25*H.side);
      palmAt(H,knobAt,tmp2,inward,H.at,H.q);
    }else{
      inward.copy(right).multiplyScalar(-H.side).addScaledVector(UP,-.25);palmAt(H,gripAt,along,inward,H.at,H.q);
    }
    if(both>.003){
      const front1=H.side>0;tmp.copy(gripAt);if(!front1)tmp.addScaledVector(along,-.20);
      inward.copy(right).multiplyScalar(-H.side).addScaledVector(UP,-.15);palmAt(H,tmp,along,inward,at2,qB);
      H.at.lerp(at2,both);H.q.slerp(qB,both);
    }
  }
  /* 張望、後仰時肩膀會退開：哪隻手搆不到，就把整支竿子往身體收那一點，手永遠真的在竿子上 */
  let most=0;for(const H of hands){H.up.getWorldPosition(s);t.subVectors(s,H.at);const over=t.length()-H.arm*.985;if(over>most){most=over;tmp2.copy(t).normalize().multiplyScalar(over);}}
  if(most>0){
    for(const H of hands)H.at.add(tmp2);
    rig.parent.getWorldQuaternion(qp).invert();rig.position.add(tmp2.applyQuaternion(qp).multiplyScalar(view));rig.updateWorldMatrix(false,true);
  }
  for(const H of hands){
    hint.copy(UP).multiplyScalar(-.8).addScaledVector(right,H.side*((H.sd===crank?.55:1.1)+.4*both)).addScaledVector(front,-.32);
    take(H,(H.sd===crank?1.02:1.22)+.15*ten+(busy?.05:0)+.1*both,dt,hint);
  }
}

/* ---------- 坐在船上 ----------
   seat：boat 船的物件（公尺，船頭朝 -Z）、at 坐墊位置、floor 船底高度、kind 'rod' 釣魚／'paddle' 划槳／'helm' 開船。
   船怎麼晃，人就跟著怎麼晃；腳踩在船底，膝蓋自然彎起來。 */
const boatQ=new T.Quaternion(),turnQ=new T.Quaternion(),seatAt=V(),boatUp=V(),pelvis=V();let seatK=0;
function sitDown(dt,sit,rel){
  for(const k in weight){const go=k==='sit'?1:0;weight[k]=go;if(acts[k]){acts[k].enabled=!!go;acts[k].setEffectiveWeight(go);if(k==='sit')acts[k].timeScale=.6;}}
  for(const k of clean)k.b.quaternion.copy(k.q);mixer.update(dt);for(const k of clean)k.q.copy(k.b.quaternion);
  const b=sit.boat;b.updateWorldMatrix(true,false);b.getWorldQuaternion(boatQ);boatUp.set(0,1,0).applyQuaternion(boatQ);
  root.quaternion.copy(boatQ).multiply(turnQ.setFromAxisAngle(UP,Math.PI+rel));root.position.set(0,0,0);root.updateMatrixWorld(true);
  B.Pelvis.getWorldPosition(pelvis);b.localToWorld(seatAt.copy(sit.at));root.position.copy(seatAt).sub(pelvis).addScaledVector(boatUp,sit.kind==='helm'?.10:.115);root.updateMatrixWorld(true);
  legs.forEach((l,i)=>{
    // 左右腳一前一後，踩在船底；腳掌維持平放
    b.localToWorld(footAt[i].set(sit.at.x+l.side*(sit.kind==='helm'?.13:.15),sit.floor+.085,sit.at.z-(sit.reach||.62)-(l.side>0?.10:0)));l.end.getWorldQuaternion(footQ[i]);
    hint.copy(boatUp).addScaledVector(tmp.set(l.side*.34,0,-.35).applyQuaternion(boatQ),1);reach(l.up,l.lo,l.end,footAt[i],hint);
    l.end.parent.getWorldQuaternion(qp).invert();l.end.quaternion.copy(qp.multiply(footQ[i]));l.end.updateMatrixWorld(true);
  });
  stride=0;planted=0;floorY=null;for(const l of legs)l.off=null;
}
/* 划槳、開船：身體的擺動和手的位置來自船那邊原有的划槳節奏（boat-angler.js），這裡讓真正的人照著做 */
const n0=V(),axis=V();
function crew(dt,sit){
  const p=sit.pose;sitDown(dt,sit,0);tmp.set(1,0,0).applyQuaternion(boatQ);right.copy(tmp);front.set(0,0,-1).applyQuaternion(boatQ);
  for(const b of spine){turn(b,boatUp,p.body.y/spine.length);turn(b,front,-p.body.z/spine.length);turn(b,right,(p.body.x+(sit.kind==='helm'?.06:-.04))/spine.length);}
  if(B.Neck)turn(B.Neck,boatUp,(p.head.y-p.body.y)*.4);if(B.Head){turn(B.Head,boatUp,(p.head.y-p.body.y)*.5);turn(B.Head,right,-p.body.x*.7);turn(B.Head,front,-(p.head.z-p.body.z)*.8);}
  for(const H of hands){
    const h=H.side>0?p.right:p.left;H.at=H.at||V();H.q=H.q||new T.Quaternion();
    sit.boat.localToWorld(gripAt.copy(h.position));along.set(1,0,0).applyQuaternion(h.quaternion).applyQuaternion(boatQ);
    if(sit.kind==='paddle'){along.multiplyScalar(-H.side);inward.copy(front).multiplyScalar(.75).addScaledVector(boatUp,-.65);}
    else if(H.side<0){if(along.dot(boatUp)<0)along.negate();inward.copy(front).multiplyScalar(.8).addScaledVector(right,.45);}
    else{along.copy(right).negate().addScaledVector(front,.2);inward.copy(boatUp).negate().addScaledVector(front,.4);}
    palmAt(H,gripAt,along,inward,H.at,H.q);
  }
  // 槳划到最前、最外時手臂不夠長：轉腰、傾身去搆，手不離開槳
  for(let n=0;n<4;n++){
    let far=0,who=null;for(const H of hands){H.up.getWorldPosition(s);const o=s.distanceTo(H.at)-H.arm*.98;if(o>far){far=o;who=H;}}
    if(far<.003)break;who.up.getWorldPosition(s);t.subVectors(who.at,s).normalize();
    B.Spine1?.getWorldPosition(w);n0.subVectors(s,w);axis.crossVectors(n0,t);if(axis.lengthSq()<1e-6)break;axis.normalize();const ang=Math.min(.22,far*1.35/Math.max(.2,n0.length()));for(const b of spine)turn(b,axis,ang/spine.length);
  }
  for(const H of hands){hint.copy(boatUp).multiplyScalar(-.8).addScaledVector(right,H.side*.7).addScaledVector(front,-.35);take(H,1.05,dt,hint);}
  if(visage)visage.step(dt,window.AnglerVoice?.mouth?.('player')||0,0,0,false);
}

/* ---------- 把魚拿在手上 ----------
   魚和人是同一個比例尺：一公尺半以內站著捧在胸前；再大的蹲下來擱在腿上；兩公尺多的放在腳邊，人在後面扶著。
   遊艇上的旗魚、鯊魚不上船：留在船舷邊的水面，他站在舷邊拉著導線，這也是真的船釣大魚的做法。
   手掌的位置由這一尾魚自己的輪廓量出來，掌心真的貼在魚腹（或魚背）上。 */
function profile(g){
  const N=24,ys=Array.from({length:N},()=>[]),zs=[],box=new T.Box3(),inv=new T.Matrix4();g.updateMatrixWorld(true);inv.copy(g.matrixWorld).invert();const rows=[];
  g.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes.position||o.isSprite)return;const p=o.geometry.attributes.position,M=m4.multiplyMatrices(inv,o.matrixWorld),st=Math.max(1,Math.floor(p.count/5000));for(let i=0;i<p.count;i+=st){tmp.fromBufferAttribute(p,i).applyMatrix4(M);rows.push([tmp.x,tmp.y,tmp.z]);box.expandByPoint(tmp);}});
  if(!rows.length)return null;const x0=box.min.x,w=Math.max(1e-4,box.max.x-x0);for(const r of rows){ys[Math.min(N-1,Math.floor((r[0]-x0)/w*N))].push(r[1]);zs.push(Math.abs(r[2]));}
  // 各段取第 10 與第 90 百分位：背鰭、腹鰭只有少少幾個點，不會被當成身體
  const cut=(a,k)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*k))]:null,lo=[],hi=[];for(const a of ys){a.sort((x,y)=>x-y);lo.push(cut(a,.10));hi.push(cut(a,.90));}
  const fill=a=>{for(let i=0;i<N;i++)if(a[i]===null){let j=1;while(j<N&&a[i-j]==null&&a[i+j]==null)j++;a[i]=a[i-j]??a[i+j]??0;}};fill(lo);fill(hi);zs.sort((a0,b0)=>a0-b0);
  /* 身體表面在 (x, z) 附近的最高點或最低點 */
  const skin=(x,z,up)=>{for(let r=.035;r<.4;r*=1.6){const v=[];for(const p of rows)if(Math.abs(p[0]-x)<r&&Math.abs(p[2]-z)<r*.6)v.push(p[1]);if(v.length>2){v.sort((m,n)=>m-n);return v[up?Math.floor((v.length-1)*.92):Math.floor((v.length-1)*.18)];}}return up?.1:-.1;};
  const thick=x=>{for(let r=.03;r<.5;r*=1.6){const v=[];for(const p of rows)if(Math.abs(p[0]-x)<r)v.push(Math.abs(p[2]));if(v.length>6){v.sort((m,n)=>m-n);return v[Math.floor((v.length-1)*.8)];}}return .05;};
  const at=(a,x)=>{const k=clamp((x-x0)/w*N-.5,0,N-1),i=Math.floor(k),f=k-i;return a[i]*(1-f)+a[Math.min(N-1,i+1)]*f;};
  return{x0,x1:box.max.x,lo:x=>at(lo,x),hi:x=>at(hi,x),bottom:Math.min(...lo.slice(4,N-4)),top:Math.max(...hi.slice(4,N-4)),half:cut(zs,.9),skin,thick};
}
/* 正面鏡頭的站位：碼頭上有搖椅、木箱、纜樁，船上有欄杆。先看他面向哪個方向時鏡頭和人之間是空的，
   就轉到那個方向再拿魚。小東西用外框判斷，大一點的用真正的三角面；只在起魚那一刻算一次。 */
const scoutRay=new T.Ray(),caster=new T.Raycaster(),hitAt=V(),scoutBox=new T.Box3(),scoutC=V();
function scout(tr,at,yaw0,side,len,low){
  const near=[],mid=[],skip=new Set([root,tr.g,rig,W.player,W.head]);
  (function walk(o){
    if(!o.visible||skip.has(o))return;
    if(o.isMesh&&o.geometry&&!o.isSkinnedMesh&&o.material&&o.material.depthWrite!==false&&!(o.material.transparent&&o.material.opacity<.6)){
      const geo=o.geometry;if(!geo.boundingBox)geo.computeBoundingBox();if(!geo.boundingSphere)geo.computeBoundingSphere();const r0=geo.boundingSphere.radius,put=(M,i=-1)=>{const r=r0*M.getMaxScaleOnAxis();if(r<.14||r>60)return;scoutC.copy(geo.boundingSphere.center).applyMatrix4(M);const d=scoutC.distanceTo(at);if(d>7+r)return;
        if(r<1.6){const bb=scoutBox.copy(geo.boundingBox).applyMatrix4(M);near.push({inv:new T.Matrix4().copy(M).invert(),box:geo.boundingBox,o,i,c:bb.getCenter(V()),h:(bb.max.y-bb.min.y)/2,r:Math.hypot(bb.max.x-bb.min.x,bb.max.z-bb.min.z)/2});}else if(!o.isInstancedMesh&&(geo.index?geo.index.count:geo.attributes.position.count)<90000&&!mid.includes(o))mid.push(o);};
      if(o.isInstancedMesh){if(o.count<2500)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m4);put(m4.premultiply(o.matrixWorld),i);}}else put(o.matrixWorld);
    }
    for(const k of o.children)walk(k);
  })(W.scene);
  const D=2.5+.85*len,from=V(),to=V(),dir=V(),f=V(),r=V();let best=null;
  const sun=W.U.uSunDir.value,flat=Math.hypot(sun.x,sun.z)||1,low1=clamp((.75-sun.y)/.5,0,1)*(sun.y>-.05?1:0);
  for(const phi of[0,.4,-.4,.8,-.8,1.2,-1.2,1.65,-1.65]){
    f.set(-Math.sin(yaw0+phi),0,-Math.cos(yaw0+phi));r.set(-f.z,0,f.x);let bad=Math.abs(phi)*.42+low1*.95*Math.max(0,.25-(f.x*sun.x+f.z*sun.z)/flat);   // 太陽低的時候轉向有光的那一邊，臉才不會背光
   
    from.copy(at).addScaledVector(dir.copy(f).applyAxisAngle(UP,side*.32),D);from.y+=1.35;
    // 頭、胸、魚頭、魚尾、膝蓋五條視線
    for(const[x,y,z,w]of[[0,1.62,0,2],[0,1.15,.1,1.5],[-Math.min(len,2)*.45,1.05,.35,1],[Math.min(len,2)*.45,1.05,.35,1],[0,low+.35,.1,.7]]){
      to.copy(at).addScaledVector(r,x).addScaledVector(f,z);to.y+=y;const L=from.distanceTo(to)-.45;dir.subVectors(to,from).normalize();let hit=false;
      for(const b of near){scoutRay.set(from,dir);scoutRay.applyMatrix4(b.inv);const h=scoutRay.intersectBox(b.box,hitAt);if(h&&h.applyMatrix4(m4.copy(b.inv).invert()).distanceTo(from)<L){hit=true;break;}}
      if(hit){bad+=w*.12;continue;}                                                     // 小東西可以暫時移開，只算一點點
      if(!hit&&mid.length){caster.set(from,dir);caster.far=L;hit=caster.intersectObjects(mid,false).length>0;}
      if(hit)bad+=w;
    }
    if(!best||bad<best.bad-.01)best={phi,bad};
  }
  best.near=near;return best;
}
/* 鏡頭和人之間的小東西（搖椅、水桶、提燈…）像片廠移開道具一樣先收起來，鏡頭剪回身後時原封不動放回去 */
const NONE=new T.Matrix4().makeScale(0,0,0);let moved=[];
function clearSet(list,cam,at,low,wide){
  const dir=V().subVectors(at,cam);dir.y=0;const D=dir.length();dir.divideScalar(D);
  for(const b of list||[]){
    if(b.off||!b.o.visible)continue;scoutC.copy(b.c);const dx=scoutC.x-cam.x,dz=scoutC.z-cam.z,t0=dx*dir.x+dz*dir.z;if(t0<-b.r||t0>D-.45+b.r*.2)continue;
    const k=clamp(t0/D,0,1),off=Math.abs(dx*-dir.z+dz*dir.x),line=cam.y+(at.y+low-cam.y)*k;if(off-b.r>wide*.62*k+.15||scoutC.y+b.h<Math.max(line-.05,at.y+.10))continue;
    b.off=true;if(b.i>=0){b.o.getMatrixAt(b.i,m4);moved.push({o:b.o,i:b.i,m:m4.clone()});b.o.setMatrixAt(b.i,NONE);b.o.instanceMatrix.needsUpdate=true;}else{moved.push({o:b.o,i:-1});b.o.visible=false;}
  }
}
function restoreSet(){for(const x of moved)if(x.i>=0){x.o.setMatrixAt(x.i,x.m);x.o.instanceMatrix.needsUpdate=true;}else x.o.visible=true;moved=[];}
/* 船舷邊的大魚：魚浮在水面，兩隻手一前一後拉著導線，線真的連到魚嘴 */
const leader=new T.Mesh(new T.CylinderGeometry(.0032,.0032,1,5),new T.MeshStandardMaterial({color:0xe8efe6,roughness:.35,transparent:true,opacity:.85}));leader.visible=false;leader.name='Leader';W.scene.add(leader);
function boatside(dt,tr,eyeY,up){
  const H=hold,g=tr.g,L=g.scale.x||1,free=tr.free,r=tr.raft;root.position.copy(tmp);const floor=c.foot(tmp.x,tmp.z,eyeY);root.position.y=floor;
  for(const k in weight){const go=k==='idle'?1:0;weight[k]=go;if(acts[k]){acts[k].enabled=!!go;acts[k].setEffectiveWeight(go);}}
  for(const k of clean)k.b.quaternion.copy(k.q);mixer.update(dt);for(const k of clean)k.q.copy(k.b.quaternion);root.updateMatrixWorld(true);
  const sway=Math.sin(tr.age*1.1)*.03,th=tr.th||0;for(const b of spine)turn(b,right,(-.30+sway*.6-.05*Math.abs(th))/spine.length);
  a.copy(right).negate();H.at=H.at||V();H.at.copy(root.position).addScaledVector(front,r.out+H.half+.16);const sea=c.water(H.at.x,H.at.z);
  if(!free){
    // 背露出水面三成，隨浪起伏、偶爾甩尾
    m4.makeBasis(a,UP,front);g.quaternion.setFromRotationMatrix(m4).multiply(q2.setFromEuler(new T.Euler(.10+sway,th*.07,.035+sway*.6+th*.04,'YXZ')));
    g.position.copy(H.at);g.position.y=sea-H.p.bottom*L-H.tall*(.70+.25*(1-up));g.position.addScaledVector(a,-(H.p.x0+H.p.x1)*.5*L);g.updateMatrixWorld(true);
  }
  H.low=sea-H.tall*.55-floor;H.at.y=floor;const mouth=g.localToWorld(pole.set(H.p.x1-.03,(H.p.lo(H.p.x1-.03)+H.p.hi(H.p.x1-.03))/2,0)).clone();
  for(const hd of hands){
    hd.at=hd.at||V();hd.q=hd.q||new T.Quaternion();gripAt.copy(root.position).addScaledVector(front,hd.side>0?.36:.50).addScaledVector(right,hd.side>0?.02:-.20);gripAt.y=floor+(hd.side>0?1.10:.93)+sway-(free?.10:0);
    if(hd.side<0)knobAt.copy(gripAt);along.subVectors(gripAt,mouth).normalize();inward.copy(right).multiplyScalar(-hd.side).addScaledVector(front,-.25);palmAt(hd,gripAt,along,inward,hd.at,hd.q);
  }
  for(const hd of hands){hint.copy(UP).multiplyScalar(-.7).addScaledVector(right,hd.side*.9).addScaledVector(front,-.3);take(hd,free?.5:1.15,dt,hint);}
  leader.visible=!free;if(!free){t.subVectors(mouth,knobAt);leader.scale.set(1,t.length(),1);leader.position.copy(knobAt).addScaledVector(t,.5);leader.quaternion.setFromUnitVectors(UP,t.normalize());}
  const peek=tr.age<1.1||(tr.age%6.4)>4.6;H.look=H.look??1;H.look+=((peek?1:0)-H.look)*ease(4.5,dt);const az=tr.az||0;
  if(B.Neck){turn(B.Neck,UP,az*.35*(1-H.look)+.25*H.look);turn(B.Neck,right,.10-.22*H.look);}if(B.Head){turn(B.Head,UP,az*.45*(1-H.look)+.20*H.look);turn(B.Head,right,.14-.30*H.look);}
  if(visage)visage.step(dt,window.AnglerVoice?.mouth?.('player')||0,az*.15*(1-H.look),-.12*H.look,true);
}
/* 寶物與雜物怎麼拿：真實尺寸（公尺）、拿的高度、手的位置。cup＝雙手併攏捧著、sides＝兩側抱著、under＝托著箱底、post＝一手抓靴筒一手托鞋底 */
const HOLD_ITEM={boot:{size:.36,y:1.00,grip:'post'},tyre:{size:.60,y:.93,grip:'sides',half:.285,z:.03},jug:{size:.44,y:.95,grip:'sides',half:.145,z:.02},compass:{size:.20,y:1.17,grip:'cup',tilt:.30},
  watch:{size:.125,y:1.21,grip:'cup',tilt:-.72,sink:.52},chest:{size:.50,y:.96,grip:'under',half:.17},hairpin:{size:.17,y:1.20,grip:'cup',tilt:-.42,sink:.30}};
const itemBox=new T.Box3();
const hold={},holdQ=new T.Quaternion(),footAt=[V(),V()],footQ=[new T.Quaternion(),new T.Quaternion()];
function present(dt,tr){
  const free=tr.free,sit=c.seat?c.seat():null,g=tr.g,thing=HOLD_ITEM[tr.item];if(thing&&g.scale.x!==thing.size)g.scale.setScalar(thing.size);const L=g.scale.x||1;W.player.getWorldPosition(tmp);const eyeY=tmp.y;
  if(tr.fit!==g.children[0]||tr.fitL!==L){
    // 換鏡頭的那一刻（或魚的模型剛換成精細版）：量這尾魚，決定怎麼拿
    const p=profile(g)||{x0:-.5,x1:.5,lo:()=>-.1,hi:()=>.1,bottom:-.1,top:.1,half:.05},len=(p.x1-p.x0)*L,tall=(p.top-p.bottom)*L;
    Object.assign(hold,{p,len,tall,half:p.half*L,tiny:clamp((.38-len)/.20,0,1)});hold.thing=thing||null;if(thing){g.updateMatrixWorld(true);m4.copy(g.matrixWorld).invert();itemBox.makeEmpty();g.traverse(o=>{if(o.isMesh&&o.visible&&o.geometry){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(m4);itemBox.union(b);}});hold.lo=itemBox.min.y*L;hold.deep=Math.max(-itemBox.min.z,itemBox.max.z)*L;hold.tall=(itemBox.max.y-itemBox.min.y)*L;hold.half=Math.min(.12,hold.deep);hold.len=Math.max(.36,(itemBox.max.x-itemBox.min.x)*L);hold.tiny=thing.grip==='cup'?.85:.15;}
    hold.floor=!thing&&(len>2.35||tall>.74);hold.sit=!!sit;hold.side=!!tr.side0&&!thing;if(sit||hold.side)hold.floor=false;
    // 放在地上的大魚：蹲多低看魚背多高，兩隻手都要按得到
    {const m=(p.x0+p.x1)/2,k=-.03,y=Math.min(p.skin?p.skin(m-.36/L,k,true):.1,p.skin?p.skin(m+.36/L,k,true):.1);hold.cr=sit||hold.side||thing?0:hold.floor?clamp((1.09-(y-p.bottom)*L)/.43,0,1):len<1.5?0:1;}hold.stand=hold.floor?1-hold.cr:0;
    if(!tr.fit){stance=lean=twist=glance=back=fwd=pull=0;planted=0;floorY=null;for(const l of legs)l.off=null;tr.age=0;tr.side=Math.sign(tmp2.copy(W.U.uSunDir.value).dot(tmp.set(-1,0,0).applyQuaternion(W.player.getWorldQuaternion(q))))||1;
      if(hold.side){const r=c.raft();tr.phi=wrap(r.yaw-W.player.rotation.y);tr.raft=r;}
      else if(!sit){W.player.getWorldPosition(tmp2);const at=V(tmp2.x,c.foot(tmp2.x,tmp2.z,tmp2.y),tmp2.z);let b=scout(tr,at,W.player.rotation.y,tr.side,len,hold.floor?0:.8);if(b.bad>1){const o=scout(tr,at,W.player.rotation.y,-tr.side,len,hold.floor?0:.8);if(o.bad<b.bad-.5){b=o;tr.side=-tr.side;}}tr.phi=b.phi;tr.bad=b.bad;tr.near=b.near;}
    }
    tr.fit=g.children[0];tr.fitL=L;W.player.getWorldPosition(tmp);
  }
  {tmp2.copy(W.U.uSunDir.value).setY(0).normalize();W.player.getWorldQuaternion(q);const k=.75+.75*clamp(-tmp2.dot(tmp.set(-Math.sin(tr.phi||0),0,-Math.cos(tr.phi||0)).applyQuaternion(q)),0,1)*clamp(W.U.uSunDir.value.y*8+.4,0,1);for(const m of skins)m.envMapIntensity=k;}
  W.player.getWorldPosition(tmp);tr.age+=dt;const H=hold,cr=H.cr,up=1-Math.pow(1-clamp(tr.age/.55,0,1),3);
  yaw=sit?sit.boat.rotation.y:W.player.rotation.y+(tr.phi||0);twist=0;root.rotation.set(0,yaw+Math.PI,0);q.setFromAxisAngle(UP,yaw);right.set(1,0,0).applyQuaternion(q);front.set(0,0,-1).applyQuaternion(q);
  if(H.side)return boatside(dt,tr,eyeY,up);
  // 大魚佔的地方比較深：人往後退，讓魚留在碼頭、甲板或岸上，不會懸在水面外
  const fz=(H.floor?.32+.15*cr:.31-.05*cr)+H.half*(H.floor?1:.75)+(sit?.08:.17)*H.tiny,stepBack=H.floor?fz+H.half+.12:.34*cr;
  let floor;
  if(sit){sitDown(dt,sit,0);floor=sit.boat.position.y;}
  else{
  root.position.copy(tmp).addScaledVector(front,-stepBack);floor=c.foot(root.position.x,root.position.z,eyeY);root.position.y=floor;
  for(const k in weight){const go=k==='idle'?1:0;weight[k]=go;if(acts[k]){acts[k].enabled=!!go;acts[k].setEffectiveWeight(go);}}
  for(const k of clean)k.b.quaternion.copy(k.q);mixer.update(dt);for(const k of clean)k.q.copy(k.b.quaternion);root.updateMatrixWorld(true);
  // 蹲：腳留在原地，身體往下、往後坐，膝蓋向外打開
  if(cr>.01){
    legs.forEach((l,i)=>{l.end.getWorldPosition(footAt[i]).addScaledVector(right,l.side*.085*cr).addScaledVector(front,(l.side>0?-.10:.10)*cr);l.end.getWorldQuaternion(footQ[i]);});
    root.position.y-=.43*cr;root.position.addScaledVector(front,-.15*cr);root.updateMatrixWorld(true);
    legs.forEach((l,i)=>{hint.copy(front).addScaledVector(right,l.side*.62);reach(l.up,l.lo,l.end,footAt[i],hint);l.end.parent.getWorldQuaternion(qp).invert();l.end.quaternion.copy(qp.multiply(footQ[i]));l.end.updateMatrixWorld(true);});
  }
  }
  const breath=Math.sin(tr.age*1.5)*.006,heavy=clamp(H.len/1.4,0,1);
  for(const b of spine){turn(b,right,(.03+.11*heavy*(1-cr)-.30*cr-H.stand*.34+breath)/spine.length);}
  /* 魚：頭朝他的左手邊，側面對著鏡頭。手掌大的小魚往鏡頭前面送一點、手指攤平，才看得清楚 */
  if(sit)sit.boat.localToWorld(tmp.copy(sit.at));else tmp.copy(root.position);if(cr>.01)tmp.addScaledVector(front,.15*cr);tmp.y=H.floor?c.foot(tmp.x+front.x*fz,tmp.z+front.z*fz,eyeY):floor;
  const fy=.15*H.tiny*up+(sit?.80-.24*smooth(.5,1.5,H.len)-H.p.bottom*L-.14*(1-up)+breath:H.floor?-H.p.bottom*L+.015:(1.13-.07*heavy)*(1-cr)+(.50-H.p.bottom*L*.9)*cr-.17*(1-up)+breath),th=tr.th||0;
  a.copy(right).negate();if(!free){m4.makeBasis(a,UP,front);holdQ.setFromRotationMatrix(m4);
  g.quaternion.copy(holdQ).multiply(q2.setFromEuler(new T.Euler(H.floor?0:.10+th*.10,(H.floor?0:.05)+Math.sin(tr.age*.7)*(H.floor?0:.03)+th*(H.floor?.03:.16),(H.floor?0:.07)+th*(H.floor?.02:.10),'YXZ')));
  g.position.copy(tmp).addScaledVector(front,fz+(tr.out||0)*.30).addScaledVector(UP,fy+(tr.out||0)*(sit?.22:.05));g.position.addScaledVector(a,-(H.p.x0+H.p.x1)*.5*L);g.updateMatrixWorld(true);}
  if(H.thing&&!free){   // 寶物：正面朝鏡頭，底部放在手掌上
    const t0=H.thing,ty=(sit?t0.y-.42:t0.y)-.16*(1-up)+breath;
    g.quaternion.copy(holdQ).multiply(q2.setFromEuler(new T.Euler((t0.tilt||0)+th*.08,Math.sin(tr.age*.6)*.10+th*.12,th*.05,'YXZ')));
    g.position.copy(tmp).addScaledVector(front,.30+(t0.grip==='cup'?.03:Math.min(.16,H.deep*.8))+(t0.z||0)+(tr.out||0)*.3).addScaledVector(UP,ty-H.lo*(1-(t0.sink||0)));g.updateMatrixWorld(true);
  }
  H.at=H.at||V();H.at.copy(tmp).addScaledVector(front,fz);H.at.y=floor;
  /* 兩隻手：左手托在鰓後，右手扶著尾柄。放在地上的大魚改成手掌按在背上 */
  if(H.of!==tr){H.of=tr;H.narrow=1;}
  const mid=(H.p.x0+H.p.x1)/2,span=Math.max(H.len,.01),out=[clamp(span*.34,.055,.36)*H.narrow,clamp(span*.24,.055,.36)*H.narrow];
  let bend=0;
  if(free){
    H.bend*=1-ease(5,dt);for(const b of spine)turn(b,right,-H.bend/spine.length);
    for(const hd of hands){const low=sit||cr>.5;tmp2.copy(sit?tmp:root.position).addScaledVector(right,hd.side*(low?.22:.30)).addScaledVector(front,low?.38:.16);tmp2.y=floor+(low?.60:.95);hd.at.lerp(tmp2,ease(5,dt));}
  }else{
    // 兩隻手掌的目標；回傳最遠那隻手還差多少公尺
    const lay=()=>{let over=0;
      for(const hd of hands){
        const x=mid+(hd.side>0?-out[0]:out[1])/L,top=H.floor;hd.at=hd.at||V();hd.q=hd.q||new T.Quaternion();
        if(H.thing){const t0=H.thing;gripAt.copy(g.position);
          if(t0.grip==='cup'){gripAt.addScaledVector(right,hd.side*.040);gripAt.addScaledVector(front,-.015);gripAt.y+=H.lo*(1-(t0.sink||0))-.004-(hd.side<0?.012:0);along.copy(right).multiplyScalar(hd.side*.72).addScaledVector(front,.70);inward.copy(UP).addScaledVector(right,-hd.side*.34);}
          else if(t0.grip==='under'){gripAt.addScaledVector(right,hd.side*t0.half);gripAt.y+=H.lo-.004;along.copy(right).multiplyScalar(hd.side);inward.copy(UP);}
          else if(t0.grip==='post'){if(hd.side>0){gripAt.y+=H.tall*.20;gripAt.addScaledVector(front,-H.deep*.45).addScaledVector(right,.045);along.copy(UP);inward.copy(right).negate().addScaledVector(front,.4);}else{gripAt.y+=H.lo-.004;gripAt.addScaledVector(front,.02);along.copy(right).negate();inward.copy(UP);}}
          else{gripAt.addScaledVector(right,hd.side*t0.half);gripAt.y+=H.tall*.06;along.copy(UP).addScaledVector(front,-.25);inward.copy(right).multiplyScalar(-hd.side);}
          palmAt(hd,gripAt,along,inward,hd.at,hd.q);hd.up.getWorldPosition(s);over=Math.max(over,s.distanceTo(hd.at)-hd.arm*.985);continue;}
        if(hd.fit!==tr.fit||hd.fitL!==L){hd.fit=tr.fit;hd.fitL=L;hd.z=(H.p.thick?H.p.thick(x):.05)*(top?-.5:-.12);hd.y=H.p.skin?H.p.skin(x,hd.z,top):top?.1:-.1;}
        g.localToWorld(gripAt.set(x,hd.y,hd.z));gripAt.y-=.022*H.tiny;
        if(top){along.copy(right).multiplyScalar(-hd.side).addScaledVector(front,.35);inward.copy(UP).negate().addScaledVector(front,.25);}
        else{along.copy(right).multiplyScalar(hd.side).addScaledVector(front,-.30);inward.copy(UP).addScaledVector(front,-.22);}
        palmAt(hd,gripAt,along,inward,hd.at,hd.q);hd.up.getWorldPosition(s);over=Math.max(over,s.distanceTo(hd.at)-hd.arm*.985);
      }
      return over;};
    // 搆不到就彎下腰；彎夠了還差一點，就把魚抱高、或人往前挪，手一定真的碰到魚
    let over=lay();
    for(let n=0;n<6&&over>.002&&bend<.6;n++){const more=Math.min(.22,over*1.6);bend+=more;for(const b of spine)turn(b,right,-more/spine.length);over=lay();}
    for(let n=0,sum=0;n<5&&over>.004;n++){
      if(H.floor){const go=Math.min(over*1.1,.34-.12*cr-sum);if(go<.005)break;sum+=go;root.position.addScaledVector(front,go);root.updateMatrixWorld(true);}
      else{tmp2.copy(hands[0].up.getWorldPosition(s)).add(hands[1].up.getWorldPosition(e)).multiplyScalar(.5).sub(g.getWorldPosition(w)).normalize().multiplyScalar(over*1.25);g.position.add(tmp2);g.updateMatrixWorld(true);}
      over=lay();
    }
    if(over>.03&&H.narrow>.45){H.narrow*=.8;for(const hd of hands)hd.fit=null;}                                          // 還是搆不到：兩手靠近一點拿
  }
  for(const hd of hands){hint.copy(UP).multiplyScalar(-.7).addScaledVector(right,hd.side*.85).addScaledVector(front,-.45);take(hd,H.thing?(H.thing.grip==='cup'?.30:H.thing.grip==='post'&&hd.side>0?.95:H.thing.grip==='sides'?.34:.20):H.floor?.22:.42-.34*H.tiny,dt,hint);}
  /* 先低頭看魚，再抬頭看鏡頭；過幾秒又忍不住看一眼手上的魚 */
  const peek=tr.age<.75||(tr.age%6.4)>4.9;H.look=(H.look??1);H.look+=((peek?1:0)-H.look)*ease(4.5,dt);if(tr.age<=dt)H.look=1;
  const az=(tr.az||0),leaned=.30*cr+H.stand*.34+(free?H.bend:H.bend=bend);
  if(B.Neck){turn(B.Neck,UP,az*.35*(1-H.look));turn(B.Neck,right,Math.min(.5,leaned*.5)-.20*H.look);}if(B.Head){turn(B.Head,UP,az*.45*(1-H.look)+.10*H.look);turn(B.Head,right,Math.min(.45,leaned*.5)+.03-.34*H.look);}
  if(visage)visage.step(dt,window.AnglerVoice?.mouth?.('player')||0,az*.15*(1-H.look),-.14*H.look,true);
}
/* 正面鏡頭：依手機直向／橫向和魚的長度算距離，人和整尾魚都放進卡片讓出來的那一塊畫面 */
const camQ=new T.Quaternion();
function portrait(dt,tr){
  if(tr.rect&&tr.view)for(const k of['left','top','width','height'])tr.view[k]+=(tr.rect[k]-tr.view[k])*ease(7,dt);
  const cam=W.camera,H=hold,iw=innerWidth,ih=innerHeight,r=tr.view=tr.view||{left:0,top:ih*.12,width:iw,height:ih*(iw<ih?.62:.80)},tan=Math.tan(cam.fov*Math.PI/360),crouch=.43*H.cr;
  const top=(H.sit?1.34:1.93-crouch)-.05*H.tiny,low=H.side?H.low:H.sit?.34+.22*H.tiny:H.floor?-.12:H.cr>.5?.02:Math.min(.90,1.04-H.tall)+.24*H.tiny,tallM=top-low,wide=Math.max(H.len*1.12,H.floor?1.5:.92-.14*H.tiny),push=1+.13*Math.pow(1-clamp(tr.age/2.6,0,1),3);
  const D=Math.max(tallM*ih/(2*tan*r.height),wide*ih/(2*tan*r.width),1.15)*push,az=tr.az=tr.side*(.30+.05*Math.sin(tr.age*.35)),el=.07+.09*H.cr+(H.floor?.06:0)+(H.sit?.10:0)+(H.side?.17:0)+.17*H.tiny;
  dirCam.copy(front).applyAxisAngle(UP,az).multiplyScalar(Math.cos(el));dirCam.y=Math.sin(el);camQ.setFromRotationMatrix(m4.lookAt(dirCam,tmp.set(0,0,0),UP));
  goalCam.copy(H.at);goalCam.y+=(top+low)/2;goalCam.addScaledVector(dirCam,D);goalCam.y=Math.max(goalCam.y,c.ground(goalCam.x,goalCam.z,H.at.y+1.6)+.3);
  camQ.multiply(q2.setFromAxisAngle(tmp.set(0,1,0),Math.atan(((r.left+r.width/2)/iw-.5)*2*tan*cam.aspect))).multiply(q2.setFromAxisAngle(tmp.set(1,0,0),Math.atan(((r.top+r.height/2)/ih-.5)*2*tan)));
  W.head.updateMatrixWorld(true);W.head.getWorldQuaternion(q).invert();cam.position.copy(W.head.worldToLocal(goalCam));cam.quaternion.copy(q.multiply(camQ));GROVE_SEE.value.w=0;facing=true;show(true);
  if(tr.near)clearSet(tr.near,goalCam,H.at,low,wide);
}
let facing=false;

/* 鏡頭：退到右後上方。鏡頭仍是頭的子物件，所以轉頭、抬頭、搏魚震動都照舊 */
const eye=V(),goalCam=V(),dirCam=V(),shotAt=V();let fightK=0,roamK=0,chatK=0,lift=0;
function camera(dt){
  const on=ready&&wants()?1:0;view+=(on-view)*ease(on?5:7,dt);if(view<.002&&!on)view=0;if(view>.998&&on)view=1;
  const cam=W.camera,tr=trophy();if(G.boatExterior){view=0;if(shown)show(false);root.visible=crewOn;return;}if(ready&&tr&&tr.front&&tr.fit){view=1;return portrait(dt,tr);}
  if(facing){facing=false;leader.visible=false;restoreSet();for(const m of skins)m.envMapIntensity=.75;cam.position.set(0,0,0);cam.rotation.set(0,0,0);was.copy(W.player.position);}
  if(!view){GROVE_SEE.value.w=0;if(shown){cam.position.set(0,0,0);cam.rotation.x=0;show(false);}return;}
  const tall=cam.aspect<1,k=view*view*(3-2*view),fight=fightK+=((G.state==='fight'?1:0)-fightK)*ease(2.2,dt);
  // 位置只跟著左右轉；抬頭低頭時鏡頭小幅升降，不會整個甩到頭頂或地下
  const pitch=W.head.rotation.x;
  // 橫向搏魚時左下角有線張力面板：鏡頭移到左後方，人就站在面板右邊
  const roam=roamK+=((c.stroll&&c.stroll()?1:0)-roamK)*ease(3,dt);                 // 走動時鏡頭再退後一點、人在畫面中間
  const chat=chatK+=((c.stroll&&c.stroll()?.talk?1:0)-chatK)*ease(3.4,dt);
  const row=seatK;                                                              // 船上：鏡頭高一點，看得到船身和船頭前面的水
  goalCam.set((tall?.50-.12*fight:.85-1.45*fight)*(1-.5*roam)*(1-.25*row),.38*row+(tall?.22:.18)+.04*fight-pitch*(tall?1.15:.9)+.14*roam,(tall?3.15:2.85)+roam*(tall?.45:.5));   // 走路和站定的鏡頭距離接近：停下來時畫面不會往前衝一大步
  W.head.updateMatrixWorld(true);W.head.getWorldPosition(eye);dirCam.copy(goalCam).applyQuaternion(W.player.getWorldQuaternion(q));
  const shot=c.stroll&&c.stroll()?.shot;if(shot)shotAt.set(shot.x,shot.y,shot.z);if(chat>.002&&shotAt.lengthSq())dirCam.lerp(tmp2.subVectors(shotAt,eye),chat*chat*(3-2*chat));
  goalCam.copy(dirCam).applyQuaternion(W.head.getWorldQuaternion(q).invert());
  // 往上看時鏡頭會被壓到地面以下：保持在腳邊的地面或水面之上
  const len=c.clear?c.clear(eye,dirCam,dt):1,floor=c.ground(eye.x+dirCam.x*len,eye.z+dirCam.z*len,eye.y)+.38;
  lift+=(Math.max(0,floor-eye.y-dirCam.y*len)/len-lift)*ease(14,dt);dirCam.y+=lift;goalCam.copy(dirCam).applyQuaternion(q);
  {const g=GROVE_SEE.value;g.x=eye.x;g.y=eye.y-.35;g.z=eye.z;g.w=k;}
  cam.position.copy(goalCam).multiplyScalar(k*len);cam.rotation.x=(.10-.10*row)*k;
  show(view>.35);
}
function show(on){
  if(on===shown)return;shown=on;root.visible=on;G.third=on;
  // 手上的釣竿：第一人稱是獨立一層（永遠畫在最上面），第三人稱回到世界裡，才會被身體遮住
  rig.userData.viewmodel=P.rodGroup.userData.viewmodel=!on;layers(P.rodGroup,on?0:W.handLayer);
  if(!on)carry(0,0);
  if(on){was.copy(W.player.position);yaw=null;}
}
let lampOn=false;
let crewOn=false;
let order=0;
/* 腳下的接觸陰影：樹蔭、陰天、夜裡沒有太陽影子時，人才不會像浮在地上 */
let shade=null;const eyeAt=V();
function ground(){if(typeof createContactShadows!=='function')return;shade=shade||createContactShadows(T,W.scene,{max:3,far:30});W.player.getWorldPosition(eyeAt);root.updateMatrixWorld(true);shade.mesh.count=3;shade.mesh.visible=true;shade.person(0,B,(x,z)=>c.foot(x,z,eyeAt.y));}
function update(dt){
  if(expected())load();
  if(!ready)return;
  G.crewReal=true;
  // 船艙裡有一層擋水的深度遮罩：坐在船上時人要比它先畫，小腿和靴子才看得到
  {const o=c.seat&&c.seat()?-2:0;if(o!==order){order=o;for(const m of mesh)m.renderOrder=o;}}
  /* 船外視角：划槳、開船的就是主角本人 */
  const sit=c.seat?c.seat():null,on=!!(sit&&sit.kind!=='rod'&&sit.pose?.on);
  if(on){if(!crewOn){crewOn=true;root.visible=true;}crew(Math.min(dt,.1),sit);return;}
  if(crewOn){crewOn=false;root.visible=shown;yaw=null;}
  if(shade)shade.mesh.visible=false;
  if(shown){pose(Math.min(dt,.1));if(!sit)ground();const g=c.glow&&c.glow(root.position.x,root.position.z);if(g&&c.lamp)c.lamp(root.position.x,root.position.z,lampDir);
    /* 說話時鏡頭移到兩個人中間：靠得太近，手臂會擋掉三分之一個畫面，先收起來 */ if(!sit)root.visible=!(c.stroll&&c.stroll()?.talk&&W.camera.getWorldPosition(tmp2).distanceTo(root.position)<2.3);if(g||lampOn){lampOn=!!g;for(const m of skins)m.emissive.setRGB(g?g[0]:0,g?g[1]:0,g?g[2]:0);}}
}
/* 這個釣點會從身後看、但人還沒載入：抵達畫面要等他。連續失敗就不再擋路，先用第一人稱進場 */
const expected=()=>!ready&&!failed&&c.enabled()&&c.standing();
return{update,camera,expected,netHand,ready:()=>ready,shown:()=>shown,amount:()=>view,root,bones:B,load};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createAngler};
