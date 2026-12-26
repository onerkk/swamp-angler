/* ===== 水鬼（林秋月在湖裡的樣子） =====
   模型：tools/human（頭 Dessen CC-BY、身體 MakeHuman CC0、動作 微軟 Rocketbox MIT）。
   真人動作捕捉的跛行、醉步、蹲伏，加上扭頭、歪頭、抽搐、伸手；濕髮和裙襬是即時計算的。
   對外的用法和舊的控制器相同：set／now（hy 轉頭 hp 低頭 hr 歪頭 reach 伸手 walk 走 twitch 抽搐）、expr、talk、veil */
function createWraith(T,gltf,o){
  const root=o.own?gltf.scene:(T.SkeletonUtils?T.SkeletonUtils.clone(gltf.scene):gltf.scene),B={},M={},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),UP=V(0,1,0),clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),mats=[];
  root.traverse(n=>{if(n.isBone)B[n.name.replace(/^Bip01[ _]?/,'').replace(/[ ]/g,'').replace(/^([LR])_/,'$1').replace(/^_/,'')]=n;if(n.isMesh){n.material=n.material.clone();if(n.morphTargetInfluences)n.morphTargetInfluences=n.morphTargetInfluences.slice();M[n.name]=n;n.frustumCulled=false;n.castShadow=true;n.receiveShadow=true;}});
  const b=n=>B[n]||B[n.replace(/([LR])(?=[A-Z])/,'$1_')];
  const pick=re=>Object.values(M).find(m=>re.test(m.material.name)),HEAD=pick(/skin_head/),BODY=pick(/skin_body/),MOUTH=pick(/mouth/),EYES=pick(/^eye/),HAIR=pick(/hair/),DRESS=pick(/dress/);
  for(const m of Object.values(M)){const a=m.material;a.skinning=true;if(m.morphTargetInfluences)a.morphTargets=true;for(const k of['map','normalMap'])if(a[k])a[k].anisotropy=8;mats.push(a);}
  actorSkin(HEAD.material,{scatter:[.10,.09,.10],rim:.30,env:.9});actorSkin(BODY.material,{scatter:[.10,.09,.10],rim:.22,env:.8});
  DRESS.material.side=T.DoubleSide;DRESS.material.metalness=0;DRESS.material.envMapIntensity=.7;actorChain(DRESS.material,'wetcloth',sh=>{sh.fragmentShader=ACTOR_NR(1)(sh.fragmentShader).replace('#include <map_fragment>','#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb*=.30;');});
  MOUTH.material.roughness=.22;MOUTH.material.metalness=0;EYES.material.roughness=.04;EYES.material.metalness=0;EYES.material.envMapIntensity=1.3;
  /* 牙齒和舌頭在嘴裡面：越裡面越暗 */
  actorChain(MOUTH.material,'inmouth',sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=.42;reflectedLight.directSpecular*=.6;reflectedLight.indirectDiffuse*=.35;reflectedLight.indirectSpecular*=.4;');});
  /* 眼睛在黑暗裡會映出一點光（像貓眼的反光），只有正對鏡頭時才看得到 */
  const glint={value:.0};actorChain(EYES.material,'deadeye',sh=>{sh.uniforms.uGl=glint;sh.fragmentShader='uniform float uGl;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float f=pow(clamp(dot(normal,normalize(vViewPosition)),0.,1.),9.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.78,.95,1.)*f*uGl;}');});
  const soft=actorHair(T,HAIR,{wet:1,rough:.34,color:[.010,.010,.012],p1:190,k1:.55,p2:34,tint:[.09,.10,.12],k3:.16});
  const moves=createMoves(T,root,gltf.animations);moves.cut('idle',.55);
  const chain=(p,n)=>{const L=[];for(let k=0;b(p+k+'_0');k++){const a=[];for(let j=0;b(p+k+'_'+j);j++)a.push(b(p+k+'_'+j));L.push(a);}return L;};
  const wind=V(),waterY=()=>o.water?o.water(root):-99;
  const flow=(p,t,u,a,k)=>{const wy=waterY();if(p.y<wy){const s=Math.min(1,(wy-p.y)*8);a.y+=s*(9.8+3.4*(1-u*.4));a.x+=s*1.3*Math.sin(t*.7+k*1.9+p.y*3);a.z+=s*1.3*Math.cos(t*.53+k*1.3+p.y*2.4);}else{a.x+=wind.x*(.3+.7*u);a.z+=wind.z*(.3+.7*u);}
    /* 猛撲過來：頭髮被風往後帶、從臉中間分開，露出整張臉 */
    if(st.bare>.01){const d=(p.x-eyeP.x)*rt.x+(p.z-eyeP.z)*rt.z,f=st.bare*(.55+.45*u);a.addScaledVector(fw,-52*f);a.addScaledVector(rt,(d>=0?1:-1)*46*f*Math.max(0,1-Math.abs(d)*5));a.y+=7*f;}};
  /* 頭正的時候，梳好的樣子就是垂下來的樣子：先抵掉那一份重力，低頭、歪頭時才會真的往下掉（不然頭頂的髮束會陷進頭皮） */
  const hang=V(0,-1,0),flowH=(p,t,u,a,k)=>{flow(p,t,u,a,k);if(p.y>=waterY())a.addScaledVector(hang,-9.8*(1-.24*u));};
  const hair=createChains(T,chain('h'),{stiff:13,damp:.968,flow:flowH,skin:.012}),skirt=createChains(T,chain('s'),{stiff:7,damp:.955,flow,skin:.022});
  /* 身體的膠囊：頭髮和裙子不會穿進去 */
  const cap=(x,y,r,dy=0,taper=0)=>({x,y,r,dy,taper,a:V(),b:V()}),H=[cap('Head','Head',.098,.085),cap('Head','Neck',.062),cap('Spine2','Spine1',.128),cap('Spine1','Pelvis',.125),cap('LClavicle','LUpperArm',.058),cap('RClavicle','RUpperArm',.058),cap('LUpperArm','LForearm',.046),cap('RUpperArm','RForearm',.046)],K=[cap('LThigh','LCalf',.082,0,.3),cap('RThigh','RCalf',.082,0,.3),cap('LCalf','LFoot',.056,0,.25),cap('RCalf','RFoot',.056,0,.25),cap('Pelvis','Pelvis',.135)];
  const solid=L=>{for(const c of L){b(c.x).getWorldPosition(c.a);b(c.y).getWorldPosition(c.b);if(c.dy){c.a.y+=c.dy;c.b.y+=c.dy*.6;}}return L;};
  /* 疊在動作上的轉角要先還原，不然會一格一格累積 */
  const layer=['LThigh','LCalf','LFoot','RThigh','RCalf','RFoot','Spine1','Spine2','Neck','Head','LUpperArm','LForearm','LHand','RUpperArm','RForearm','RHand'].map(n=>b(n)).filter(Boolean),fingers=[];for(const s of'LR')for(let f=0;f<5;f++)for(const j of['','1','2']){const x=b(s+'Finger'+f+j);if(x){fingers.push({b:x,s,f,j});layer.push(x);}}
  const clean=layer.map(x=>({b:x,q:x.quaternion.clone()})),q0=Q(),q1=Q(),v0=V(),v1=V(),v2=V(),fw=V(),rt=V(),eyeP=V();
  const spin=(x,axis,a)=>{if(!a)return;q0.setFromAxisAngle(axis,a);x.getWorldQuaternion(q1).premultiply(q0);x.parent.getWorldQuaternion(q0).invert();x.quaternion.copy(q0.multiply(q1));x.updateMatrixWorld(true);};
  root.updateMatrixWorld(true);const eyeFwd=['EyeL','EyeR'].map(n=>V(0,0,1).applyQuaternion(b(n).getWorldQuaternion(Q()).invert())),eyeRest=['EyeL','EyeR'].map(n=>b(n).quaternion.clone()),headRest=b('Head').getWorldQuaternion(Q()).invert();
  const st={hy:0,hp:0,hr:0,reach:0,walk:0,twitch:0,hover:0,bare:0,gaze:1,wide:.12,grab:0},tg={...st},E={jaw:0,scream:0,blink:0,wide:0,smile:0,sad:0,angry:0};
  let ex=-1,clock=0,blinkT=3,speak=0,jx=0,jt=0,jq=[0,0,0,0,0,0],last=performance.now(),target=null,goal=null;
  const morph=(m,k,v)=>{const i=m.morphTargetDictionary?.[k];if(i!=null)m.morphTargetInfluences[i]=v;};
  function update(dt){
    dt=Math.min(dt,.1);clock+=dt;for(const k in tg)st[k]+=(tg[k]-st[k])*ease(k==='twitch'||k==='bare'?26:k==='hy'?9:k==='reach'?7:4.5,dt);
    for(const c of clean)c.b.quaternion.copy(c.q);moves.update(dt);for(const c of clean)c.q.copy(c.b.quaternion);root.updateMatrixWorld(true);
    /* 關節抽搐：不是平滑地動，而是停一下、猛跳一下 */
    if((jt-=dt)<0){jt=.03+Math.random()*.07;for(let i=0;i<6;i++)jq[i]=(Math.random()-.5)*2;}const tw=st.twitch;
    root.getWorldQuaternion(q1);fw.set(0,0,1).applyQuaternion(q1);rt.crossVectors(UP,fw).normalize();b('EyeL').getWorldPosition(eyeP);b('EyeR').getWorldPosition(v0);eyeP.add(v0).multiplyScalar(.5);                       // 她的正前方、左手邊
    const sp=b('Spine2'),sq=b('Spine1'),nk=b('Neck'),hd=b('Head');
    spin(sq,rt,.05+.10*st.reach+tw*jq[0]*.06);spin(sp,UP,tw*jq[1]*.12);spin(sp,rt,.08*st.reach+Math.sin(clock*.9)*.012);
    const hy=st.hy,over=Math.max(0,Math.abs(hy)-1.2)*Math.sign(hy);spin(nk,UP,hy*.42+tw*jq[2]*.10);spin(nk,rt,st.hp*.38);spin(nk,fw,st.hr*.40);
    q0.setFromAxisAngle(UP,hy);v0.copy(rt).applyQuaternion(q0);v1.copy(fw).applyQuaternion(q0);spin(hd,UP,hy*.58+tw*jq[3]*.16);spin(hd,v0,st.hp*.62+Math.sin(clock*.61)*.02);spin(hd,v1,st.hr*.60+tw*jq[4]*.14);void over;
    /* 飄著：膝蓋微彎、腳背繃直往下垂，兩腳一前一後 */
    if(st.hover>.01)for(const s of'LR'){const k=s==='L'?1:-1,h=st.hover;spin(b(s+'Thigh'),rt,-h*(.10+.09*k+.02*Math.sin(clock*.8+k)));spin(b(s+'Calf'),rt,h*(.30+.12*k));spin(b(s+'Foot'),rt,h*.88);}
    /* 伸手：手指張開、朝著你抓 */
    if(st.reach>.01&&target){for(const s of['L','R']){const k=s==='L'?1:-1;v2.copy(target).addScaledVector(rt,k*(.13+.05*Math.sin(clock*3.1+k))).addScaledVector(UP,-.12+.05*Math.sin(clock*2.3+k*2));v0.copy(rt).multiplyScalar(k*.7).addScaledVector(UP,-.6);actorReach(T,b(s+'UpperArm'),b(s+'Forearm'),b(s+'Hand'),v2,v0,st.reach);}
      root.updateMatrixWorld(true);}
    {const c=st.reach>.05?.30+.42*(.5+.5*Math.sin(clock*7.2)):.16+tw*.5;for(const f of fingers){if(f.f===0)continue;f.b.getWorldQuaternion(q1);v0.set(0,0,1).applyQuaternion(q1);spin(f.b,v0,(f.s==='L'?-1:1)*c*(f.j===''?.45:f.j==='1'?.9:.6)*-1);}}
    /* 眼睛盯著你 */
    if(target)for(let i=0;i<2;i++){const e=b(i?'EyeR':'EyeL');e.quaternion.copy(eyeRest[i]);e.updateMatrixWorld(true);e.getWorldPosition(v0);v1.subVectors(target,v0).normalize();e.getWorldQuaternion(q1);v2.copy(eyeFwd[i]).applyQuaternion(q1);const a=v2.angleTo(v1);if(a>1e-3){q0.setFromUnitVectors(v2,v1);const m=Math.min(1,.55/a)*st.gaze;q1.identity().slerp(q0,m);e.getWorldQuaternion(q0).premultiply(q1);e.parent.getWorldQuaternion(q1).invert();e.quaternion.copy(q1.multiply(q0));}}
    /* 表情 */
    blinkT-=dt;if(blinkT<0)blinkT=5+Math.random()*9;const bl=blinkT<.16&&ex!==3?Math.sin(blinkT/.16*Math.PI):0;speak=Math.max(0,speak-dt);
    const talk=speak>0?.12+.38*Math.abs(Math.sin(clock*8.3)*Math.sin(clock*3.1+1)):0,W={jaw:ex===3?0:ex===4?.10+.05*Math.sin(clock*3):.05+talk,scream:ex===3?.92+.08*Math.sin(clock*31):0,blink:bl,wide:ex===3?1.25:ex===4?.85:st.wide,smile:ex===4?1.7:0,sad:ex===5?1:0,angry:ex===3?.7:ex===4?.35:.12};
    for(const k in E)E[k]+=(W[k]-E[k])*ease(ex===3?22:k==='blink'?40:7,dt);for(const k in E)morph(HEAD,k,E[k]);morph(MOUTH,'jaw',E.jaw);morph(MOUTH,'scream',E.scream);
    root.updateMatrixWorld(true);b('Head').getWorldQuaternion(q1).multiply(headRest);hang.set(0,-1,0).applyQuaternion(q1);hair.update(dt,clock,solid(H));skirt.update(dt,clock,solid(K));
  }
  const walkTo=v=>{if(v>.05)moves.want(v>1.5?'run':v>.75?'walk':'stagger',v>1.5?1:clamp(v,.45,1.1),7);else if(moves.now!=='crouch')moves.want('idle',.55,6);};
  const eyesAt=out=>{b('EyeL').getWorldPosition(out);b('EyeR').getWorldPosition(v0);return out.add(v0).multiplyScalar(.5);};
  return{root,mesh:HEAD,advance:update,mats,bones:B,moves,glint,hair,skirt,wind,state:st,soft,update,
    set(k,v){if(k in tg){tg[k]=v;if(k==='walk')walkTo(v);}},now(k,v){if(k in tg){tg[k]=st[k]=v;if(k==='walk')walkTo(v);}},
    expr(i){ex=i;},talk(s){speak=s||2;},veil(k){tg.hp=k?.62:tg.hp;},ghost(){},step(){},crouch(on){moves.want(on?'crouch':'idle',on?.8:.55,on?9:5);},
    look(p){target=p;},head:out=>b('Head').localToWorld(out.set(0,0,0)),eyes:eyesAt,settle(){hair.reset();skirt.reset();}};
}
/* 湖邊遇見她、結局動畫用同一份檔案，只下載一次 */
if(typeof window!=='undefined')window.__WRAITH=(()=>{let gl=null,busy=false;const wait=[];return{load(fn){if(gl)return fn(gl);wait.push(fn);if(busy||!window.THREE?.GLTFLoader)return;busy=true;const end=g=>{gl=g;busy=false;for(const f of wait.splice(0))try{f(g);}catch(e){console.warn('wraith',e);}};new THREE.GLTFLoader().load('models/ghost2.glb',end,undefined,()=>end(null));}};})();
if(typeof module!=='undefined'&&module.exports)module.exports={createWraith};
