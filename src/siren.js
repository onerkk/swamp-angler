/* ===== 霜汐（美人魚） =====
   模型：tools/human（臉 Dessen CC-BY、身體 MakeHuman CC0、上半身動作 微軟 Rocketbox MIT；魚尾、尾鰭、貝殼、珍珠與長髮是自己做的）。
   上半身是真人動作捕捉；魚尾從骨盆一節一節把力量傳到尾鰭，尾鰭被水拖著慢半拍；頭髮在水裡會散開漂起來。
   window.__SIREN.make(選項, 完成) → 控制器：swim talk smile wave look head sad offerScale advance，另有 pose('tread'|'sit'|'glide') */
const SIREN_L=1.86;                                                               // 舊模型的站位都用這個高度算，新的身體沿用同一個比例尺
const SIREN_GLSL={
  film:`vec3 sFilm(float nv,float ph){return .5+.5*cos(6.2831*((1.-nv)*1.05+ph+vec3(.0,.33,.64)));}`};
function sirenTail(T,m,band){
  const fix=t=>{if(!t)return;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;};fix(m.map);fix(m.normalMap);m.metalness=0;m.roughness=1;m.envMapIntensity=1.15;m.normalScale?.set(1,1);
  if(band){m.transparent=true;m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2;}
  actorChain(m,'sirenTail'+(band?1:0),sh=>{
    sh.vertexShader='attribute vec3 _td;varying vec3 vTd;varying vec3 vTp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTd=_td;vTp=position;');
    sh.fragmentShader='varying vec3 vTd;varying vec3 vTp;\n'+SIREN_GLSL.film+'\n'+ACTOR_NR(1)(sh.fragmentShader)
      .replace('#include <map_fragment>',`vec4 sc=texture2D(map,vUv);float back=.5-.5*cos(vTd.z);
float blot=.5+.25*sin(vTp.z*17.+sin(vTd.z*2.+1.)*2.3)+.25*sin(vTp.z*7.3+vTd.z*3.);
vec3 cB=vec3(.50,.66,.66),cS=vec3(.075,.36,.42),cD=vec3(.020,.120,.205);
vec3 tc=mix(cB,cS,smoothstep(.02,.40,back));tc=mix(tc,cD,smoothstep(.55,.96,back));tc=mix(tc,vec3(.30,.27,.52),.34*smoothstep(.45,.95,blot)*(1.-.5*back));tc=mix(tc,vec3(.62,.44,.56),.22*smoothstep(.62,1.,1.-blot)*(1.-back));
float lat=exp(-pow((back-.5)/.030,2.))*smoothstep(.10,.25,vTd.x);tc*=1.-.42*lat;
tc*=.66+.68*sc.g;tc*=sc.r;tc+=sc.b*vec3(.10,.13,.13);diffuseColor.rgb*=tc;
${band?`{float e=min(vTd.x,vTd.y*.55);float on=smoothstep(.0,.007,e-.034*sc.g*smoothstep(.0,.02,.05-min(e,.05)+.02)+.002);diffuseColor.a*=on*smoothstep(0.,.012,e);if(diffuseColor.a<.02)discard;}`:''}`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
{float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);vec3 fl=sFilm(nv,sc.g*.34+blot*.30+vTd.x*.35);material.specularColor=mix(vec3(.10),fl*vec3(.60,.80,.86)+.10,.80)*(.55+.45*sc.r);material.diffuseColor*=.72+.50*fl;}`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{float r=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);reflectedLight.indirectDiffuse+=vec3(.20,.42,.50)*r*.22*(ambientLightColor+.02);}`);
  });
}
function sirenFin(T,m){
  m.transparent=true;m.alphaTest=.03;m.side=T.DoubleSide;m.depthWrite=true;m.metalness=0;m.roughness=.34;m.envMapIntensity=.9;m.normalScale?.set(1,1);
  actorChain(m,'sirenFin',sh=>{sh.fragmentShader=SIREN_GLSL.film+'\n'+sh.fragmentShader
    .replace('#include <normal_fragment_maps>','vec3 fm=texture2D(normalMap,vUv).xyz;vec3 aN=vec3(fm.xy*2.-1.,0.);aN.z=sqrt(max(.04,1.-dot(aN.xy,aN.xy)));normal=perturbNormal2Arb(-vViewPosition,normal,aN,faceDirection);')
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
{float nv=abs(dot(normal,normalize(vViewPosition)));vec3 fl=sFilm(nv,vUv.y*.55+vUv.x*.35);material.specularColor=mix(vec3(.05),fl*.42+.05,.8);material.diffuseColor*=.80+.36*fl;}`)
    /* 薄膜會透光：光從背後來時整片亮起來，鰭條留下深色的影子 */
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{float b=max(0.,-dot(normal,directionalLights[0].direction));reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*b*(.25+.75*fm.z)*.85*RECIPROCAL_PI*PI;}
#endif`);});
}
/* 珍珠、貝殼內層：白裡帶一點粉與藍，隨角度變 */
function sirenNacre(m,rough,ribs){
  m.metalness=0;m.roughness=rough;m.envMapIntensity=1.1;
  actorChain(m,'nacre'+rough+(ribs?1:0),sh=>{sh.fragmentShader=SIREN_GLSL.film+'\n'+sh.fragmentShader.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
{float nv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);vec3 fl=sFilm(nv,${ribs?'vUv.y*.5+vUv.x*.8':'.15'});material.specularColor=vec3(.06)+fl*${ribs?'.22':'.09'};material.diffuseColor*=${ribs?'mix(vec3(1.),vec3(.78)+fl*.34,.65)':'mix(vec3(1.06,1.,.95),vec3(.90)+fl*.14,.5)'}${ribs?'*(.62+.38*smoothstep(0.,.55,vUv.y))':''};}`);
    if(ribs)sh.fragmentShader=sh.fragmentShader.replace('#include <uv_pars_fragment>','varying vec2 vUv;').replace('varying vec2 vUv;\nvarying vec2 vUv;','varying vec2 vUv;');});
  if(ribs)m.defines={...(m.defines||{}),USE_UV:''};
}
function createSiren(T,gltf,o={}){
  const fig=T.SkeletonUtils?T.SkeletonUtils.clone(gltf.scene):gltf.scene,B={},M={},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),UP=V(0,1,0),clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt);
  const group=new T.Group(),turn=new T.Group();group.add(turn);turn.add(fig);const mid=o.mid??.72;fig.position.y=-mid;                                       // 轉軸放在大腿附近：游泳時以這裡為中心翻身
  fig.traverse(n=>{if(n.isBone)B[n.name.replace(/^Bip01[ _]?/,'').replace(/[ ]/g,'').replace(/^([LR])_/,'$1').replace(/^_/,'')]=n;if(n.isMesh){n.material=n.material.clone();M[n.name]=n;n.frustumCulled=false;n.castShadow=o.shadow!==false;n.receiveShadow=true;}});
  const b=n=>B[n]||B[n.replace(/([LR])(?=[A-Z])/,'$1_')],by=re=>Object.values(M).filter(m=>re.test(m.material.name)),one=re=>by(re)[0];
  const HEAD=one(/skin_head/),BODY=one(/skin_body/),MOUTH=one(/mouth/),EYES=one(/^eye/),HAIR=one(/hair/),LASH=one(/lash/),mats=[];
  for(const m of Object.values(M)){const a=m.material;a.skinning=true;if(m.morphTargetInfluences){a.morphTargets=true;m.morphTargetInfluences=m.morphTargetInfluences.slice();}for(const k of['map','normalMap'])if(a[k])a[k].anisotropy=8;mats.push(a);}
  const skin={scatter:[.34,.12,.075],env:.85};actorSkin(HEAD.material,{...skin,rim:.20});actorSkin(BODY.material,{...skin,rim:.20});
  for(const m of by(/^tail/))sirenTail(T,m.material,/band/.test(m.name));for(const m of by(/^fin/)){sirenFin(T,m.material);m.castShadow=false;m.renderOrder=1;}for(const m of by(/shell/)){sirenNacre(m.material,.26,true);m.material.side=T.DoubleSide;}for(const m of by(/pearl/))sirenNacre(m.material,.13,false);
  for(const m of Object.values(M))if(/band/.test(m.name)){m.castShadow=false;m.renderOrder=1;}
  MOUTH.material.roughness=.22;MOUTH.material.metalness=0;actorChain(MOUTH.material,'inmouth',sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=.50;reflectedLight.directSpecular*=.5;reflectedLight.indirectDiffuse*=.40;reflectedLight.indirectSpecular*=.4;');});
  EYES.material.roughness=.045;EYES.material.metalness=0;EYES.material.envMapIntensity=1.4;
  /* 眼睛上半被眼皮的影子蓋住一點，眼神才會深 */
  actorChain(EYES.material,'eyeshade',sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{float s=.62+.38*smoothstep(.75,.05,(viewMatrix*vec4(0.,1.,0.,0.)).xyz.y*normal.y+(viewMatrix*vec4(0.,1.,0.,0.)).z*normal.z+.12);reflectedLight.indirectDiffuse*=s;reflectedLight.directDiffuse*=s;}');});
  if(LASH){LASH.castShadow=false;LASH.material.side=T.DoubleSide;LASH.material.transparent=true;LASH.material.alphaTest=.02;LASH.material.depthWrite=false;LASH.material.color.setRGB(.05,.035,.035);LASH.material.metalness=0;LASH.material.roughness=.6;LASH.renderOrder=2;}
  const soft=actorHair(T,HAIR,{wet:.5,grey:.42,rough:.48,env:.50,color:[.37,.36,.37],fair:.60,p1:120,k1:.10,p2:18,tint:[.085,.082,.085],k3:.08});soft.renderOrder=2;
  const moves=createMoves(T,fig,gltf.animations);moves.cut('idle',.8);
  const L=(p,n)=>{const a=[];for(let j=0;b(p+j)&&j<n;j++)a.push(b(p+j));return a;},tail=L('t',10),fc=b('fc'),lobe={L:L('fL',3),R:L('fR',3)};
  const chain=[];for(let k=0;b('h'+k+'_0');k++){const a=[];for(let j=0;b('h'+k+'_'+j);j++)a.push(b('h'+k+'_'+j));chain.push(a);}
  const wind=V(),vel=V(),prev=V();let waterY=o.water||(()=>-99),has=false;
  /* 水裡：浮力抵掉大部分重量，順著身體前進的反方向漂，再加一點水流的晃動 */
  const hang=V(0,-1,0);                                                                       // 頭正的時候，梳好的樣子就是垂下來的樣子：只有歪頭、低頭時重力才會拉開它
  const flow=(p,t,u,a,k)=>{const wy=waterY();if(p.y>=wy)a.addScaledVector(hang,-9.8*(1-.28*u));if(p.y<wy){const s=Math.min(1,(wy-p.y)*9);a.y+=s*(9.8+1.5*(1-u*.7)+.9*Math.sin(t*.6+k*1.7));a.x+=s*(1.7*Math.sin(t*.74+k*2.1+p.y*3.2)-vel.x*4.5);a.z+=s*(1.7*Math.cos(t*.57+k*1.4+p.y*2.6)-vel.z*4.5);a.y-=s*vel.y*4.5;}else{const g=.35+.65*u;a.x+=(wind.x+.35*Math.sin(t*1.1+k))*g;a.z+=(wind.z+.35*Math.cos(t*.9+k*1.3))*g;}};
  const hair=createChains(T,chain,{stiff:20,damp:.962,flow,skin:.014});
  const fwB=V(0,0,1),cap=(x,y,r,dy=0,ry=0)=>({x,y,r,dy,ry,a:V(),b:V()}),caps=[cap('Head','Head',.094,.082,.05),cap('Head','Neck',.058),cap('Spine2','Spine1',.122),cap('Spine1','Pelvis',.112),cap('Pelvis','t1',.142),cap('LClavicle','LUpperArm',.054),cap('RClavicle','RUpperArm',.054),cap('LUpperArm','LForearm',.046),cap('RUpperArm','RForearm',.046),cap('LForearm','LHand',.034),cap('RForearm','RHand',.034)];for(const c of caps.slice(-4))c.ax=fwB;
  const solid=()=>{fwB.copy(fw);for(const c of caps){b(c.x).getWorldPosition(c.a);b(c.y).getWorldPosition(c.b);if(c.dy){v0.set(0,1,0).applyQuaternion(hq);c.a.addScaledVector(v0,c.dy);c.b.addScaledVector(v0,c.ry);}}return caps;};
  const layer=['Spine','Spine1','Spine2','Neck','Head','LClavicle','RClavicle','LUpperArm','LForearm','LHand','RUpperArm','RForearm','RHand'].map(n=>b(n)).filter(Boolean),clean=layer.map(x=>({b:x,q:x.quaternion.clone()})),rest=new Map();for(const x of[...tail,fc,...lobe.L,...lobe.R])rest.set(x,x.quaternion.clone());
  const q0=Q(),q1=Q(),hq=Q(),v0=V(),v1=V(),v2=V(),fw=V(),rt=V(),up=V(),e0=new T.Euler();
  const spin=(x,axis,a)=>{if(!a)return;q0.setFromAxisAngle(axis,a);x.getWorldQuaternion(q1).premultiply(q0);x.parent.getWorldQuaternion(q0).invert();x.quaternion.copy(q0.multiply(q1));x.updateMatrixWorld(true);};
  const bend=(x,p,y=0,r=0)=>{e0.set(-p,r,y);x.quaternion.copy(rest.get(x)).multiply(q0.setFromEuler(e0));};
  group.updateMatrixWorld(true);const eyeFwd=['EyeL','EyeR'].map(n=>V(0,0,1).applyQuaternion(b(n).getWorldQuaternion(Q()).invert())),eyeRest=['EyeL','EyeR'].map(n=>b(n).quaternion.clone()),headRest=b('Head').getWorldQuaternion(Q()).invert();
  /* 尾巴的姿勢：每一節往前（正）或往後（負）彎多少 */
  const POSE={tread:{p:[.03,.05,.02,-.05,-.10,-.13,-.12,-.08,-.02,.05],lean:.0},sit:{p:[.95,.46,.10,-.02,-.30,-.52,-.42,-.10,.34,.56],lean:-.06},glide:{p:[-.02,-.02,-.01,0,0,0,0,0,0,0],lean:-.05},dive:{p:[.30,.24,.10,-.02,-.05,-.05,0,0,0,0],lean:.12}};
  const FLEX=[.26,.24,.18,.13,.10,.06,.03];
  const cur=POSE.tread.p.slice(),sp=cur.map(()=>0);let pose='tread',lean=0;
  const E={jaw:0,blink:0,wide:0,smile:.1,oo:0,sad:0},st={t:Math.random()*20,swim:.3,power:.3,ph:Math.random()*6,hy:0,hp:0,yaw:0,pitch:0,hz:o.horiz?.()?1:0,smile:0,sad:0,blink:2.4,dbl:0,busy:0,next:9+Math.random()*8,fl:0,fv:0,fl2:0,fv2:0,arms:0,offer:0,offerT:0,sx:0,sy:0,sT:0,inv:0,sing:0,singK:0,tip:0,flex:0},voice=typeof actorSpeech==='function'?actorSpeech(o.role||'mermaid'):null;
  let target=null,manual=false;
  const morph=(m,k,v)=>{const i=m?.morphTargetDictionary?.[k];if(i!=null)m.morphTargetInfluences[i]=v;};
  const ONCE={wave:5.4,laugh:4.8,hair:4.7,look:4.3};
  function act(n,r=1){if(!moves.acts[n])return;moves.want(n,r,4.5);st.busy=(ONCE[n]||6)/r;}
  function tick(dt){
    st.t+=dt;const t=st.t,hz=o.horiz?.()?1:0;st.hz+=(hz-st.hz)*ease(4.5,dt);
    const want=o.uni&&!window.__G?.merShow?.ctl?Math.min(1,.18+o.uni.uAmp.value*3):st.swim;st.power+=(Math.max(want,.7*hz)-st.power)*ease(4.5,dt);const pw=st.power,dph=dt*(1.5+pw*4.4);st.ph+=dph;const ph=st.ph;
    turn.rotation.set(Math.PI/2*st.hz+st.tip,Math.PI/2*st.hz,0,'YXZ');
    // ---- 上半身：真人動作
    for(const c of clean)c.b.quaternion.copy(c.q);
    const v=voice?voice.sample(dt):{open:0,round:0,active:false},tk=v.active;st.busy-=dt;st.next-=dt;
    if(st.busy<=0){if(tk&&moves.now!=='talk'&&moves.now!=='talk2')moves.want(Math.random()<.5?'talk':'talk2',.92,3.2);else if(!tk&&!/^(idle|breathe|listen|sit)$/.test(moves.now))moves.want(pose==='sit'?'sit':'idle',.8,2.6);if(!tk&&st.next<0&&hz<.5&&pw<.5){st.next=14+Math.random()*16;act(Math.random()<.62?'hair':'look',.9);}}
    moves.update(dt);for(const c of clean)c.q.copy(c.b.quaternion);
    // ---- 尾巴：從骨盆往尾鰭傳的波
    const P=POSE[st.hz>.5?'glide':pose],A=.030+pw*.145;lean+=(P.lean-lean)*ease(3,dt);
    for(let i=0;i<tail.length;i++){sp[i]+=((P.p[i]-cur[i])*26-sp[i]*9)*dt;cur[i]+=sp[i]*dt;const k=.30+.10*i;bend(tail[i],cur[i]+st.flex*(FLEX[i]||0)+Math.sin(ph-i*.60)*A*k+.010*Math.sin(t*.7-i*.5),.016*Math.sin(t*.52-i*.42)+st.yaw*.030,.012*Math.sin(t*.43-i*.3));}
    // 尾鰭：水的阻力讓它落後，換向時甩過去
    const drive=-Math.cos(ph-5.6)*A*3.1-.05*Math.sin(t*.8);st.fv+=((drive-st.fl)*70-st.fv*9.5)*dt;st.fl+=st.fv*dt;st.fv2+=((st.fl-st.fl2)*60-st.fv2*7.5)*dt;st.fl2+=st.fv2*dt;
    bend(fc,st.fl*.62+.05);for(const s of'LR'){const k=s==='L'?1:-1;for(let j=0;j<3;j++)bend(lobe[s][j],(j<1?st.fl*.30:st.fl2*(.34+.16*j))+.030*Math.sin(t*1.1+j*1.3+k),0,k*(.055*Math.sin(t*.9+j*.9+k*.6)-st.fl*.10-.04));}
    fig.updateMatrixWorld(true);group.getWorldQuaternion(hq);hq.multiply(turn.quaternion);fw.set(0,0,1).applyQuaternion(hq);up.set(0,1,0).applyQuaternion(hq);rt.set(1,0,0).applyQuaternion(hq);
    // ---- 軀幹：跟著尾巴反向輕擺、呼吸
    st.yaw+=(st.hy-st.yaw)*ease(5,dt);st.pitch+=(st.hp-st.pitch)*ease(5,dt);const br=Math.sin(t*1.55+.25*Math.sin(t*.7)),sw=Math.sin(ph+1.5)*A;
    spin(b('Spine'),rt,sw*.35+lean*.5-.12*st.hz);spin(b('Spine1'),rt,sw*.40-.18*st.hz+lean*.5-.012*br);spin(b('Spine2'),rt,-.016*br-.18*st.hz);spin(b('Spine2'),up,st.yaw*.16+.020*Math.sin(t*.45));spin(b('Spine1'),fw,.022*Math.sin(t*.38));
    // ---- 游泳時手臂收在身側往後帶
    st.arms+=(Math.max(st.hz,clamp((pw-.55)/.3,0,1))-st.arms)*ease(3,dt);
    if(st.arms>.01){b('Spine2').getWorldPosition(v2);for(const s of'LR'){const k=s==='L'?1:-1,f=Math.sin(ph*.5+k*.6);v0.copy(v2).addScaledVector(rt,k*(.235+.05*f)).addScaledVector(up,-.44+.05*f).addScaledVector(fw,-.02+.05*Math.sin(ph-1));v1.copy(rt).multiplyScalar(k*.7).addScaledVector(fw,-.5);actorReach(T,b(s+'UpperArm'),b(s+'Forearm'),b(s+'Hand'),v0,v1,st.arms*.92);}}
    // ---- 遞出東西：右手掌心向上伸到胸前
    st.offer+=(st.offerT-st.offer)*ease(4,dt);if(st.offer>.01){b('Spine2').getWorldPosition(v2);v0.copy(v2).addScaledVector(rt,-.10).addScaledVector(up,-.03).addScaledVector(fw,.40);v1.copy(rt).multiplyScalar(-.6).addScaledVector(up,-.8);actorReach(T,b('RUpperArm'),b('RForearm'),b('RHand'),v0,v1,st.offer);const h=b('RHand');h.getWorldQuaternion(q1);v1.set(0,-1,0).applyQuaternion(q1);void v1;}
    // ---- 看著你：頭先帶，眼睛補剩下的
    /* 動作本身頭就會轉來轉去：量出現在的臉朝哪裡，再補上差的角度，才會真的看著你 */
    const hd=b('Head'),nk=b('Neck');let ty=0,tp=0;hd.getWorldPosition(v0);hd.getWorldQuaternion(q1).multiply(headRest);v2.set(0,0,1).applyQuaternion(q1);const ay=Math.atan2(v2.dot(rt),v2.dot(fw)),ap=Math.asin(clamp(v2.dot(up),-1,1));
    if(target&&st.hz<.5){v1.subVectors(target,v0);const f=v1.dot(fw),r=v1.dot(rt),u=v1.dot(up)-.06;const wy=Math.atan2(r,f);if(Math.abs(wy)<2.2){ty=clamp(wy,-1.2,1.2)-ay-(st.ly||0);tp=clamp(Math.atan2(u,Math.hypot(f,r)),-.5,.55)-ap;}}
    st.gy=(st.gy||0)+(ty-(st.gy||0))*ease(3.2,dt);st.gp=(st.gp||0)+(tp-(st.gp||0))*ease(3.2,dt);
    st.ly=0;spin(b('Spine1'),up,st.gy*.14);spin(b('Spine2'),up,st.gy*.18);
    const gest=/^(hair|laugh|look)$/.test(moves.now)?.35:1,yy=st.gy*(gest-.32)+st.yaw*.6+.035*Math.sin(t*.31),pp=-(st.gp*gest)+st.pitch*.6-.74*st.hz+.020*Math.sin(t*.47)+(tk?.022*Math.sin(t*3.9):0)+.10*E.sad;
    spin(nk,up,yy*.45);spin(nk,rt,pp*.45);v2.copy(rt).applyAxisAngle(up,yy);spin(hd,up,yy*.55);spin(hd,v2,pp*.55);v2.copy(fw).applyAxisAngle(up,yy);spin(hd,v2,.055*Math.sin(t*.27)+.05*E.smile);
    // ---- 眼睛：盯著你，偶爾微微跳開
    if((st.sT-=dt)<0){st.sT=.5+Math.random()*1.9;const f=Math.random()<.3?1:.35;st.sx=(Math.random()-.5)*.09*f;st.sy=(Math.random()-.5)*.05*f;}
    hd.getWorldQuaternion(q1).multiply(headRest);v2.set(0,0,1).applyQuaternion(q1);
    for(let i=0;i<2;i++){const e=b(i?'EyeR':'EyeL');e.quaternion.copy(eyeRest[i]);e.updateMatrixWorld(true);e.getWorldPosition(v0);if(target&&st.hz<.5)v1.subVectors(target,v0).normalize();else v1.copy(v2);v1.addScaledVector(rt,st.sx).addScaledVector(up,st.sy).normalize();e.getWorldQuaternion(q1);v0.copy(eyeFwd[i]).applyQuaternion(q1);const a=v0.angleTo(v1);if(a>1e-3){q0.setFromUnitVectors(v0,v1);q1.identity().slerp(q0,Math.min(1,.42/a));e.getWorldQuaternion(q0).premultiply(q1);e.parent.getWorldQuaternion(q1).invert();e.quaternion.copy(q1.multiply(q0));}}
    // ---- 表情
    st.singK+=((tk?0:st.sing)-st.singK)*ease(1.6,dt);
    st.blink-=dt;if(st.blink<0)st.blink=Math.random()<.18?.32:2.2+Math.random()*3.6;const bl=st.blink<.17?Math.sin(st.blink/.17*Math.PI):0;st.smile=Math.max(0,st.smile-dt);st.sad=Math.max(0,st.sad-dt);
    const sm=st.sad>0?0:st.smile>0?.80:.20,la=moves.now==='laugh'?.30:0,W={jaw:st.singK*(.10+.05*Math.sin(t*1.9+1))+clamp((v.open-(v.open*v.round))*.44+v.open*v.round*.20+la*(.6+.4*Math.sin(t*9)),0,.6),oo:Math.max(v.open*v.round*.95,st.singK*(.50+.16*Math.sin(t*1.9)+.10*Math.sin(t*3.3))),blink:Math.max(bl,st.smile>0?.10:0),wide:tk?.06:.02,smile:Math.min(1,sm+la)*(1-.35*v.open),sad:st.sad>0?.8:0};
    for(const k in E)E[k]+=(W[k]-E[k])*ease(k==='blink'?42:k==='jaw'||k==='oo'?26:4,dt);
    for(const k in E)morph(HEAD,k,E[k]);morph(MOUTH,'jaw',E.jaw);for(const k of['blink','wide','smile'])morph(LASH,k,E[k]);
    group.updateMatrixWorld(true);b('Pelvis').getWorldPosition(v0);if(has)vel.subVectors(v0,prev).divideScalar(Math.max(dt,1e-3)).clampLength(0,3);prev.copy(v0);if(vel.length()>=2.99||!has){hair.reset();vel.set(0,0,0);}has=true;hd.getWorldQuaternion(hq).multiply(headRest);hang.set(0,-1,0).applyQuaternion(hq);
    hair.update(dt,t,solid());group.updateMatrixWorld(true);for(const m of Object.values(M))m.skeleton?.update();
  }
  /* 一幀可能畫好幾次（倒影、水下、主畫面），骨架只推進一次 */
  const time=()=>Number.isFinite(window.__G?.t)?window.__G.t:performance.now()*.001;let last=time();
  const step=s=>{if(!(s>0))return;const n=Math.ceil(s*30);for(let i=0;i<Math.min(n,8);i++)tick(s/Math.min(n,8));};
  HEAD.onBeforeRender=()=>{if(manual)return;const now=time(),d=now-last;last=now;if(d>0)step(Math.min(.1,d));};
  const ctl={group,fig,turn,mesh:HEAD,mats,bones:Object.assign(B,{ipR1:b('RFinger11')||b('RFinger1')}),moves,wind,hair,state:st,E,
    head:(y,p)=>{st.hy=y;st.hp=p;},look(p){if(p&&p.isVector3)target=p;else act('look');},gaze(p){target=p;},water(f){waterY=f;},
    adv:step,advance:d=>{manual=true;step(d);},auto(){manual=false;last=time();},
    talk(s,line){st.inv=!!line&&/回家|那晚|燈|看見|你|妳|爸爸|父親|原諒/.test(line);voice?.start(s||2.5,line);},smile(s){st.smile=Math.max(st.smile,s||3);},wave(){act('wave',1.05);},laugh(){act('laugh');st.smile=5;},roar(){},sad(s){st.sad=s||3;},swim(k){st.swim=k;},offerScale(k){st.offerT=k;},sing(k){st.sing=k;},
    /* 鴨式下潛：轉身、腰一彎頭先入水，臀部翻過水面，魚尾被帶上來劃一道弧，尾鰭最後直直滑下去。t 秒 → 往前、高度、轉了多少 */
    duck(t){const S=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};st.tip=2.75*S((t-.85)/1.45);st.flex=1.1*S((t-.8)/.5)*(1-S((t-1.5)/.7))-.55*S((t-1.8)/.5)*(1-S((t-2.7)/.6));st.swim=t>1?.42:.2;target=t>.4?null:target;return{f:.95*S((t-.8)/1.5)+.35*Math.max(0,t-2.3),y:.16*S((t-.4)/.6)-.55*S((t-1.25)/.8)-2.1*S((t-2.05)/1.35),turn:S(t/1.0)};},
    level(){st.tip=st.flex=0;},pose(p){if(POSE[p])pose=p;},
    settle(){hair.reset();has=false;for(let i=0;i<cur.length;i++){cur[i]=POSE[pose].p[i];sp[i]=0;}},eyes:out=>{b('EyeL').getWorldPosition(out);b('EyeR').getWorldPosition(v0);return out.add(v0).multiplyScalar(.5);}};
  /* 標本館：擺好姿勢後變成一般的靜態模型，不留骨架 */
  ctl.freeze=(s=.6)=>{ctl.advance(s);const out=new T.Group(),inv=new T.Matrix4().copy(group.matrixWorld).invert(),bm=new T.Matrix4(),sm=new T.Matrix4(),nm=new T.Matrix3(),p=V();
    for(const m of Object.values(M).concat(soft)){const g=m.geometry,P=g.attributes.position,N=g.attributes.normal,Tn=g.attributes._tan,I=g.attributes.skinIndex,W=g.attributes.skinWeight,n=P.count,q=new T.BufferGeometry(),a=new Float32Array(n*3),b2=new Float32Array(n*3),c=Tn?new Float32Array(n*4):null,inf=m.morphTargetInfluences,mo=g.morphAttributes.position;m.skeleton.update();
      for(let i=0;i<n;i++){sm.elements.fill(0);for(let k=0;k<4;k++){const w=W.array[i*4+k]/(W.normalized?(W.array instanceof Uint8Array?255:65535):1);if(!w)continue;const o2=I.array[i*4+k]*16,e=m.skeleton.boneMatrices;for(let j=0;j<16;j++)sm.elements[j]+=w*e[o2+j];}bm.copy(m.bindMatrixInverse).multiply(sm).multiply(m.bindMatrix).premultiply(m.matrixWorld).premultiply(inv);
        p.fromBufferAttribute(P,i);if(inf&&mo)for(let k=0;k<mo.length;k++)if(inf[k])p.set(p.x+mo[k].getX(i)*inf[k],p.y+mo[k].getY(i)*inf[k],p.z+mo[k].getZ(i)*inf[k]);p.applyMatrix4(bm);a.set([p.x,p.y,p.z],i*3);nm.setFromMatrix4(bm);p.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();b2.set([p.x,p.y,p.z],i*3);if(c){p.set(Tn.getX(i),Tn.getY(i),Tn.getZ(i)).applyMatrix3(nm).normalize();c.set([p.x,p.y,p.z,Tn.getW(i)],i*4);}}
      q.setAttribute('position',new T.BufferAttribute(a,3));q.setAttribute('normal',new T.BufferAttribute(b2,3));if(c)q.setAttribute('_tan',new T.BufferAttribute(c,4));for(const k of['uv','_td','_sd'])if(g.attributes[k])q.setAttribute(k,g.attributes[k]);q.setIndex(g.index);const mt=m.material.clone();mt.onBeforeCompile=m.material.onBeforeCompile;mt.customProgramCacheKey=m.material.customProgramCacheKey;mt.skinning=false;mt.morphTargets=false;const x=new T.Mesh(q,mt);x.name=m.name;x.castShadow=m.castShadow;x.receiveShadow=true;x.renderOrder=m.renderOrder;out.add(x);}
    out.scale.copy(group.scale);group.parent?.remove(group);return out;};
  group.userData.siren=ctl;return ctl;
}
if(typeof window!=='undefined')window.__SIREN=(()=>{let gl=null,busy=false;const wait=[];
  function load(fn){if(gl)return fn(gl);wait.push(fn);if(busy||!window.THREE?.GLTFLoader)return;busy=true;new THREE.GLTFLoader().load('models/mermaid6.glb',g=>{gl=g;busy=false;for(const f of wait.splice(0))try{f(g);}catch(e){console.warn('siren',e);}},undefined,()=>{busy=false;for(const f of wait.splice(0))f(null);});}
  return{load,get ready(){return !!gl;},now:o=>gl?createSiren(THREE,gl,o):null,make(o,fn){load(g=>fn(g?createSiren(THREE,g,o):null));}};})();
if(typeof module!=='undefined'&&module.exports)module.exports={createSiren};
