/* ===== 劇情動畫裡的人（林秋月生前、老漁人） =====
   模型與動作：微軟 Rocketbox（MIT），由 tools/village/people.py 轉檔、改成劇本裡的打扮。
   站、走、坐、說話都是真人動作捕捉；提燈、划槳、牽手用兩節骨頭的反向運動，手真的握在東西上。
   對外介面和 human.js 的控制器一樣：set now talk expr step carry clasp grip advance */
function createFolk(T,gltf,o={}){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),UP=V(0,1,0),clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),fig=T.SkeletonUtils?T.SkeletonUtils.clone(gltf.scene):gltf.scene,root=new T.Group(),B={},mats=[];
  root.add(fig);let mesh=null;fig.traverse(b=>{if(b.isBone)B[b.name.replace(/^Bip0?1[ _]?/,'').replace(/[ _]/g,'')]=b;if(!b.isMesh)return;b.castShadow=b.receiveShadow=true;b.frustumCulled=false;const m=b.material=b.material.clone();m.metalness=0;m.envMapIntensity=.7;if(/opacity/.test(m.name)||m.transparent){m.transparent=false;m.alphaTest=.45;m.side=T.DoubleSide;}if(m.map)m.map.anisotropy=8;mats.push(m);if(!mesh||b.geometry.attributes.position.count>mesh.geometry.attributes.position.count)mesh=b;});
  fig.updateMatrixWorld(true);const top=()=>B.HeadNub?B.HeadNub.getWorldPosition(V()).y:B.Head.getWorldPosition(V()).y+.2,H=o.height||1.7;fig.scale.multiplyScalar(H/top());root.updateMatrixWorld(true);
  const face=typeof createFace==='function'?createFace(T,B):null,voice=typeof actorSpeech==='function'?actorSpeech(o.role):null,fwd0=V(0,0,1).applyQuaternion(B.Head.getWorldQuaternion(Q()).invert());
  const moves=createMoves(T,fig,gltf.animations);moves.cut('idle',.8);
  const layer=['Spine','Spine1','Spine2','Neck','Head','LUpperArm','LForearm','LHand','RUpperArm','RForearm','RHand'].map(n=>B[n]).filter(Boolean),fingers={L:[],R:[]};for(const s of'LR')for(let f=0;f<5;f++)for(const j of['','1','2']){const b=B[s+'Finger'+f+j];if(b){fingers[s].push({b,f,j});layer.push(b);}}
  const clean=layer.map(b=>({b,q:b.quaternion.clone()})),anchor=new T.Object3D();anchor.position.y=.44*H;root.add(anchor);
  const st={hy:0,hp:0,hr:0,walk:0,lean:0,row:0,stroke:0},tg={...st},hold={L:0,R:0},want={L:null,R:null},fist={L:.15,R:.15},q0=Q(),q1=Q(),hq=Q(),a=V(),b0=V(),c0=V(),fw=V(),rt=V(),up=V(),pole=V();let clock=Math.random()*9,ex=-1,talk=0;
  const spin=(b,axis,r)=>{if(!r)return;q0.setFromAxisAngle(axis,r);b.getWorldQuaternion(q1).premultiply(q0);b.parent.getWorldQuaternion(q0).invert();b.quaternion.copy(q0.multiply(q1));b.updateMatrixWorld(true);};
  function frame(){root.getWorldQuaternion(hq);fw.set(0,0,1).applyQuaternion(hq);up.set(0,1,0).applyQuaternion(hq);rt.set(1,0,0).applyQuaternion(hq);}
  /* 握點：手掌中間、四指根部前面一點 */
  function grip(s,out){const h=B[s+'Hand'].getWorldPosition(a),f=(B[s+'Finger2']||B[s+'Finger1']).getWorldPosition(b0);return out.copy(h).lerp(f,.92).addScaledVector(up,-.012);}
  /* 手掌要落在 p：手掌相對手腕的位移會跟著手轉，所以量幾次、每次取一半，才會收斂而不是來回跳 */
  const off=V();function reach(s,p,k,out=.5,n=1){for(let i=0;i<n;i++){pole.copy(rt).multiplyScalar((s==='L'?1:-1)*out).addScaledVector(up,-.9).addScaledVector(fw,-.35);grip(s,c0);c0.sub(B[s+'Hand'].getWorldPosition(b0));if(i)off.lerp(c0,.5);else off.copy(c0);actorReach(T,B[s+'UpperArm'],B[s+'Forearm'],B[s+'Hand'],V().copy(p).sub(off),pole,k);}}
  function curl(s,k){for(const {b,f,j} of fingers[s]){if(f===0)continue;b.getWorldQuaternion(q1);c0.set(0,0,1).applyQuaternion(q1);spin(b,c0,(s==='L'?-1:1)*-1*k*(j===''?1.0:j==='1'?1.4:.95));}}
  function step(dt){
    clock+=dt;for(const k in tg)if(k!=='stroke')st[k]+=(tg[k]-st[k])*ease(5,dt);st.stroke=tg.stroke;
    const base=st.row>.5?'sit':tg.walk>.06?'walk':talk>0&&moves.acts.talk&&o.sit!==true?'talk':'idle';moves.want(moves.acts[base]?base:'idle',base==='walk'?clamp(tg.walk*1.05,.4,1.3):.85,4.5);talk=Math.max(0,talk-dt);
    for(const c of clean)c.b.quaternion.copy(c.q);moves.update(dt);for(const c of clean)c.q.copy(c.b.quaternion);root.updateMatrixWorld(true);frame();
    spin(B.Spine1||B.Spine,rt,st.lean*.55);spin(B.Spine2||B.Spine,rt,st.lean*.45);
    const hy=st.hy+.03*Math.sin(clock*.5),hp=st.hp+.02*Math.sin(clock*.8);spin(B.Neck,up,hy*.42);spin(B.Neck,rt,hp*.42);c0.copy(rt).applyAxisAngle(up,hy);spin(B.Head,up,hy*.55);spin(B.Head,c0,hp*.55);if(st.hr)spin(B.Head,b0.copy(fw).applyAxisAngle(up,hy),st.hr);
    /* 單槳划船：左手在上、右手在下，槳葉在右舷。sin>0 時槳葉在水裡往後拉，拉到底把槳抬平、收回前面 */
    if(st.row>.05){const c=Math.cos(st.stroke),sn=Math.sin(st.stroke),pull=Math.max(0,sn),back=Math.max(0,-sn);spin(B.Spine2||B.Spine,up,.24*c*st.row);B.Pelvis.getWorldPosition(a);const p0=V().copy(a);
      want.L=V().copy(p0).addScaledVector(rt,-.045*H).addScaledVector(up,(.300-.050*pull-.105*back)*H).addScaledVector(fw,(.215-.012*c)*H);want.R=V().copy(p0).addScaledVector(rt,-(.180+.045*back)*H).addScaledVector(up,(.095-.070*pull+.120*back)*H).addScaledVector(fw,(.215+.150*c)*H);for(const s of'LR'){hold[s]=st.row;fist[s]=1.05;}}
    for(const s of'LR'){if(want[s]&&hold[s]>.01){reach(s,want[s],hold[s]);if(!st.row)hold[s]=Math.max(0,hold[s]-dt*3);}else fist[s]+=(.16-fist[s])*ease(4,dt);curl(s,fist[s]);}
    if(st.row<=.05)for(const s of'LR')want[s]=null;
    const v=voice?voice.sample(dt):{open:0};face?.step(dt,v.open||0,0,0,true);root.updateMatrixWorld(true);
  }
  function update(dt){dt=Math.min(dt,.1);const n=Math.max(1,Math.ceil(dt*30));for(let i=0;i<n;i++)step(dt/n);for(const m of[mesh])m.skeleton?.update();}
  const swing=new T.Euler(),lq=Q();
  return{root,group:root,mesh:anchor,mats,bones:Object.assign(B,{haL:B.LHand,haR:B.RHand}),moves,fig,
    set(k,v){if(k in tg)tg[k]=v;},now(k,v){if(k in tg)tg[k]=st[k]=v;},step(){},expr(i){ex=i;},ghost(){},veil(){},smile(){},talk(s,line){talk=s||2.5;voice?.start(s||2.5,line);},grip,advance:update,update,settle(){},
    /* 提燈：手垂在身側，燈跟著步伐晃，提把就在手心 */
    /* lift＝把燈舉高：手舉到胸前往前伸，燈光照得到自己的臉 */
    carry(lamp,t,side='R',lift=0){const k=side==='L'?1:-1;frame();B.Pelvis.getWorldPosition(a);const sw=.075*Math.sin(2.75*t+.19*Math.sin(t*1.4));want[side]=V().copy(a).addScaledVector(rt,k*(.205-.040*lift)*H).addScaledVector(up,(-.055+.285*lift)*H+.006*Math.sin(t*3)).addScaledVector(fw,(.075+.150*lift)*H+sw*.12*(1-lift));reach(side,want[side],1,.35,3);fist[side]=1;curl(side,.6);hold[side]=0;grip(side,c0);root.getWorldQuaternion(lq);lamp.quaternion.copy(lq).multiply(q0.setFromEuler(swing.set(sw,k*.65,.05*Math.sin(t*2.4),'YXZ')));lamp.position.copy(c0).sub(b0.set(0,.141,0).applyQuaternion(lamp.quaternion));mesh.skeleton?.update();},
    clasp(p,side){frame();reach(side,p,1,.2,8);curl(side,.5);fist[side]=.8;root.updateMatrixWorld(true);mesh.skeleton?.update();},
    /* 肩膀的位置和整隻手（到掌心）的長度 */
    arm(s){root.updateMatrixWorld(true);const p=B[s+'UpperArm'].getWorldPosition(V()),e=B[s+'Forearm'].getWorldPosition(V()),h=B[s+'Hand'].getWorldPosition(V()),f=(B[s+'Finger2']||B[s+'Finger1']).getWorldPosition(V());return{p,l:p.distanceTo(e)+e.distanceTo(h)+h.distanceTo(f)*.55};},
    head:out=>B.Head.getWorldPosition(out)};
}
/* 父女牽手（爸爸走在女兒右邊：爸爸的左手牽女兒的右手，女兒的左手提燈）：一個世界座標握點，兩人共用。先看兩個人的手各能伸多遠，握點一定落在兩隻手都搆得到的地方 */
function folkJoin(T,father,daughter,t){
  if(!father?.clasp||!daughter?.clasp)return;
  const a=father.arm('L'),b=daughter.arm('R'),pace=Math.min(1,Math.max(0,(t-9.5)*1.4)),swing=pace*Math.sin((t-9.5)*3.5),hand=a.p.clone().lerp(b.p,.5);
  hand.y=Math.min(a.p.y-a.l*.80,b.p.y-b.l*.46)+.007*Math.sin(t*1.36)+.007*swing;hand.z-=.030+.035*swing;
  for(let i=0;i<4;i++)for(const q of[b,a]){const d=hand.clone().sub(q.p),l=d.length();if(l>q.l*.84)hand.copy(q.p).addScaledVector(d,q.l*.84/l);}
  father.clasp(hand,'L');daughter.clasp(hand,'R');
}
/* 一小段會散去的月光從碼頭延伸。足下接觸影留在木板上，兩行不同步的足跡留在各自落腳處 */
function folkFootlights(T,tex){
  const group=new T.Group(),shadows=[],steps=[];
  for(const x of [-.225,-.81]){const s=new T.Mesh(new T.PlaneGeometry(.67,.53),new T.MeshBasicMaterial({map:tex,color:0x160e08,transparent:true,depthWrite:false}));s.rotation.x=-Math.PI/2;s.position.set(x,.84,-3.04);group.add(s);shadows.push(s);}
  const mat=new T.SpriteMaterial({map:tex,color:0xffd093,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(const [x,span,s] of [[-.255,.37,.122],[-.785,.30,.074]])for(let i=0;i<10;i++){const step=new T.Sprite(steps.length?mat.clone():mat),d=.22+i*span;step.position.set(x+(i%2?1:-1)*s,.863+.085*(d-.12),-3.08-d);group.add(step);steps.push({step,d});}
  const n=150,geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(n*3),3);geo.setAttribute('position',p);
  const flecks=new T.Points(geo,new T.PointsMaterial({map:tex,color:0xffdaa2,size:.026,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));flecks.frustumCulled=false;group.add(flecks);
  return{group,update(w,a,t){
    for(const s of shadows)s.material.opacity=a*.76*Math.max(0,1-w*3.8);
    for(const {step,d} of steps){const space=w-d,amount=Math.max(0,Math.min(1,(space+.46)*3))*Math.max(0,1-Math.max(0,space-.06)*1.45);step.visible=amount>0;step.material.opacity=.87*amount*a;step.scale.set(.55+.26*space,.093+.072*amount,1);}
    flecks.visible=w>0;flecks.material.opacity=a*.76*Math.min(1,w*3);
    for(let i=0;i<n;i++){const u=(t*.72+i*.618034)%1,d=w-u*.52;p.setXYZ(i,(i%2?-.25:-.79)+.22*Math.cos(i*4.79)+.045*Math.sin(16*u+i),d>0?.872+.09*d+u*u*(.14+.14*Math.sin(i*6.64)):-1,-3.17-d);}
    p.needsUpdate=true;}};
}
if(typeof window!=='undefined')window.__CAST=(()=>{const C={},W8={};return{join:(a,b,t)=>folkJoin(THREE,a,b,t),footlights:tex=>folkFootlights(THREE,tex),load(n,fn){if(C[n])return fn(C[n]);(W8[n]=W8[n]||[]).push(fn);if(W8[n].length>1)return;const end=g=>{C[n]=g;const L=W8[n]||[];delete W8[n];for(const f of L)try{f(g);}catch(e){console.warn('folk',n,e);}};new THREE.GLTFLoader().load('models/story/'+n+'.glb',end,undefined,()=>end(null));}};})();
if(typeof module!=='undefined'&&module.exports)module.exports={createFolk,folkJoin,folkFootlights};
