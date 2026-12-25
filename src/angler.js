/* ===== 第三人稱主角 =====
   人物：微軟 Rocketbox（MIT 授權）＋真人動作捕捉；背包、帽子與打包方式見 tools/angler。
   釣竿仍然掛在「眼睛」（W.head）底下，和第一人稱是同一支、同一套物理；這裡只做兩件事：
   把鏡頭退到身後，再讓身體站到眼睛的位置、兩隻手用反向關節握住真正的竿子和搖柄。
   所以拋竿、搏魚、收線的手感兩種視角完全一樣，也不會有「竿子在手外面」的問題。 */
function createAngler(W,P,c){
'use strict';
const T=THREE,G=c.G,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const root=new T.Group();root.name='Angler';root.visible=false;W.scene.add(root);
const B={},acts={},weight={idle:1,walk:0,run:0,sit:0,cheer:0};
const skins=[];let mixer=null,ready=false,loading=false,failed=false,mesh=[],hands=null,legs=null,spine=[],clean=[];
let view=0,shown=false,yaw=null,twist=0,stance=-.3,lookAt=0,lookT=6,glance=0,back=0,fwd=0,pull=0,lean=0,last='',seat=0,stride=0;
const was=V(),vel=V(),q=new T.Quaternion(),q2=new T.Quaternion(),m4=new T.Matrix4();
const s=V(),e=V(),w=V(),t=V(),d=V(),n=V(),h=V(),a=V(),pole=V(),tmp=V(),tmp2=V(),right=V(),front=V(),UP=V(0,1,0);
/* 哪些時候適合從身後看。把魚拿起來端詳、鑿冰、抄網、潛水、劇情都維持原本精心安排的第一人稱鏡頭 */
const FROM_BEHIND=new Set(['idle','charge','cast','wait','bite','fight','retrieve','lure','lost']);

function load(){
  if(ready||loading)return;loading=true;
  new T.GLTFLoader().load('models/angler.glb',g=>{
    const o=g.scene;o.traverse(b=>{
      if(b.isBone)B[b.name.replace(/^Bip01[ _]?/,'').replace(/[ _]/g,'')]=b;
      if(b.isMesh){mesh.push(b);b.castShadow=true;b.receiveShadow=true;b.frustumCulled=false;const m=b.material;m.envMapIntensity=.75;m.emissiveMap=m.map;m.emissive=new T.Color(0,0,0);skins.push(m);
        for(const k of['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=4;
        if(m.metalnessMap){m.metalnessMap=null;m.metalness=0;}m.metalness=0;}
    });
    root.add(o);mixer=new T.AnimationMixer(o);
    for(const k of Object.keys(weight)){const clip=g.animations.find(x=>x.name===k);if(!clip)continue;const act=acts[k]=mixer.clipAction(clip);act.play();act.setEffectiveWeight(weight[k]);}
    o.updateMatrixWorld(true);hands=['R','L'].map(hand);legs=['R','L'].map(sd=>({sd,up:B[sd+'Thigh'],lo:B[sd+'Calf'],end:B[sd+'Foot'],side:sd==='R'?1:-1}));
    /* 轉腰只用腿以上的脊椎：這套骨架的大腿掛在最下面那節脊椎，轉它會連腳一起帶走 */
    spine=[B.Spine,B.Spine1,B.Spine2].filter(b=>b&&!b.getObjectByName(B.RThigh.name));
    mixer.update(0);clean=[...spine,B.Neck,B.Head,...hands.flatMap(h=>[h.up,h.lo,h.end,...h.fingers.map(f=>f.b)])].filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));
    for(const l of legs)for(const b of[l.up,l.lo,l.end])clean.push({b,q:b.quaternion.clone(),leg:true});measure();
    ready=true;layers(root,0);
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
  spot.lerp(want,ease(11,dt));aside+=((fight?.10:.30)*(1-back)-aside)*ease(8,dt);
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
const wants=()=>c.enabled()&&FROM_BEHIND.has(G.state)&&!G.boatExterior&&!G.voyaging&&c.standing();
function pose(dt){
  /* 跟著眼睛站：腳在眼睛正下方。轉身超過 40 度才移動腳步，小角度只轉腰，像真人 */
  W.player.getWorldPosition(tmp);const eyeY=tmp.y,ground=c.foot(tmp.x,tmp.z,eyeY),stroll=c.stroll?c.stroll():null,face=stroll?stroll.face:W.player.rotation.y;arms+=((stroll?0:1)-arms)*ease(stroll?14:7,dt);
  vel.copy(tmp).sub(was).divideScalar(Math.max(dt,.004));was.copy(tmp);vel.y=0;const sp=vel.length()>9?0:vel.length();
  stride+=((stroll?stroll.speed:sp)-stride)*ease(8,dt);
  if(yaw===null)yaw=face;if(stroll){yaw=face;twist=0;}let diff=wrap(face-yaw);
  if(stride>.25||Math.abs(diff)>.7||seat>.5)yaw+=diff*ease(stride>.25?9:4.5,dt);diff=wrap(face-yaw);twist+=(diff-twist)*ease(10,dt);
  floorY=floorY===null||Math.abs(ground-floorY)>1.2||!stroll?ground:floorY+(ground-floorY)*ease(13,dt);     // 上下台階時身體平順升降，不是一格跳上去
  root.position.set(tmp.x,floorY,tmp.z);root.rotation.set(0,yaw+Math.PI,0);
  /* 動作混合：站、張望、走、跑 */
  const walk=clamp(stride/.5,0,1),run=smooth(1.85,2.35,stride);
  // 閒著時偶爾轉頭看看兩邊的湖面：只有頭和一點肩膀在動，手一直握著竿子
  if((lookT-=dt)<0){lookAt=lookAt?0:(Math.random()<.5?-1:1)*(.45+Math.random()*.35);lookT=lookAt?1.8+Math.random()*2.2:6+Math.random()*8;}
  glance+=((G.state==='idle'||G.state==='wait'?lookAt*(1-walk):0)-glance)*ease(2.6,dt);
  const goal={idle:1-walk,walk:walk*(1-run),run:walk*run,sit:0,cheer:0};
  for(const k in weight){weight[k]+=(goal[k]-weight[k])*ease(k==='walk'||k==='run'?9:3.5,dt);if(acts[k]){acts[k].enabled=weight[k]>.002;acts[k].setEffectiveWeight(weight[k]);}}
  const warp=cadence(dt,stroll?stroll.speed:sp,run);
  /* 動作播放器遇到「和上一格一樣」的數值不會重寫骨頭；先把骨頭還原成它上次給的值，疊上去的轉角才不會一格一格累積 */
  for(const k of clean)k.b.quaternion.copy(k.q);mixer.update(dt);for(const k of clean)k.q.copy(k.b.quaternion);root.updateMatrixWorld(true);
  plant(dt,warp,ground,eyeY,!!stroll||stride>.3&&G.loc==='ice');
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
  if(arms>.02){grips(dt,ten,st);if(arms<.98)for(const k of clean)if(!k.leg&&!spine.includes(k.b)&&k.b!==B.Head&&k.b!==B.Neck)k.b.quaternion.slerp(k.q,1-arms);}
}
/* 平常：一手握竿、一手扶搖柄（看這支捲線器的搖柄在哪一側）。揮竿時兩手都握上竿子：慣用手在前、另一手扶住竿尾 */
const gripAt=V(),knobAt=V(),along=V(),inward=V(),hint=V(),at2=V(),qB=new T.Quaternion();let both=0;
function grips(dt,ten,st){
  const reel=P.reelObj,knob=P.knobObj;if(!reel)return;
  carry(view,dt);gripPoint(gripAt);along.set(1,0,0).transformDirection(reel.matrixWorld);
  (knob||P.crankObj).getWorldPosition(knobAt);
  const crank=knob&&knob.position.z<0?'L':'R',busy=st==='retrieve'||(st==='fight'||st==='lure')&&G.held;
  both+=((st==='charge'||fwd>.05?1:0)-both)*ease(12,dt);
  for(const H of hands){
    H.at=H.at||V();H.q=H.q||new T.Quaternion();
    if(H.sd===crank){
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

/* 鏡頭：退到右後上方。鏡頭仍是頭的子物件，所以轉頭、抬頭、搏魚震動都照舊 */
const eye=V(),goalCam=V(),dirCam=V(),shotAt=V();let fightK=0,roamK=0,chatK=0,lift=0;
function camera(dt){
  const on=ready&&wants()?1:0;view+=(on-view)*ease(on?5:7,dt);if(view<.002&&!on)view=0;if(view>.998&&on)view=1;
  const cam=W.camera;
  if(!view){GROVE_SEE.value.w=0;if(shown){cam.position.set(0,0,0);cam.rotation.x=0;show(false);}return;}
  const tall=cam.aspect<1,k=view*view*(3-2*view),fight=fightK+=((G.state==='fight'?1:0)-fightK)*ease(2.2,dt);
  // 位置只跟著左右轉；抬頭低頭時鏡頭小幅升降，不會整個甩到頭頂或地下
  const pitch=W.head.rotation.x;
  // 橫向搏魚時左下角有線張力面板：鏡頭移到左後方，人就站在面板右邊
  const roam=roamK+=((c.stroll&&c.stroll()?1:0)-roamK)*ease(3,dt);                 // 走動時鏡頭再退後一點、人在畫面中間
  const chat=chatK+=((c.stroll&&c.stroll()?.talk?1:0)-chatK)*ease(3.4,dt);
  goalCam.set((tall?.50-.12*fight:.85-1.45*fight)*(1-.5*roam),(tall?.22:.18)+.04*fight-pitch*(tall?1.15:.9)+.14*roam,(tall?3.15:2.85)+roam*(tall?.45:.5));   // 走路和站定的鏡頭距離接近：停下來時畫面不會往前衝一大步
  W.head.updateMatrixWorld(true);W.head.getWorldPosition(eye);dirCam.copy(goalCam).applyQuaternion(W.player.getWorldQuaternion(q));
  const shot=c.stroll&&c.stroll()?.shot;if(shot)shotAt.set(shot.x,shot.y,shot.z);if(chat>.002&&shotAt.lengthSq())dirCam.lerp(tmp2.subVectors(shotAt,eye),chat*chat*(3-2*chat));
  goalCam.copy(dirCam).applyQuaternion(W.head.getWorldQuaternion(q).invert());
  // 往上看時鏡頭會被壓到地面以下：保持在腳邊的地面或水面之上
  const len=c.clear?c.clear(eye,dirCam,dt):1,floor=c.ground(eye.x+dirCam.x*len,eye.z+dirCam.z*len,eye.y)+.38;
  lift+=(Math.max(0,floor-eye.y-dirCam.y*len)/len-lift)*ease(14,dt);dirCam.y+=lift;goalCam.copy(dirCam).applyQuaternion(q);
  {const g=GROVE_SEE.value;g.x=eye.x;g.y=eye.y-.35;g.z=eye.z;g.w=k;}
  cam.position.copy(goalCam).multiplyScalar(k*len);cam.rotation.x=.10*k;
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
function update(dt){
  if(expected())load();
  if(!ready)return;
  if(shown){pose(Math.min(dt,.1));const g=c.glow&&c.glow(root.position.x,root.position.z);if(g||lampOn){lampOn=!!g;for(const m of skins)m.emissive.setRGB(g?g[0]:0,g?g[1]:0,g?g[2]:0);}}
}
/* 這個釣點會從身後看、但人還沒載入：抵達畫面要等他。連續失敗就不再擋路，先用第一人稱進場 */
const expected=()=>!ready&&!failed&&c.enabled()&&c.standing();
return{update,camera,expected,ready:()=>ready,shown:()=>shown,amount:()=>view,root,bones:B,load};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createAngler};
