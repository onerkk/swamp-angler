/* ===== 寫實人物共用的部分：皮膚、髮絲、頭髮與裙襬的擺動 =====
   模型由 tools/human 產生。法線圖的藍色通道存粗糙度（皮膚上的水珠、汗、鱗片靠它發亮），省一張貼圖。 */
const ACTOR_NR=(rough=1)=>s=>s.replace('#include <roughnessmap_fragment>','float aR=clamp(roughness*texture2D(normalMap,vUv).b*'+rough.toFixed(3)+',.045,1.);\n#define roughness aR\n#include <roughnessmap_fragment>\n#undef roughness')
  .replace('#include <normal_fragment_maps>','vec3 aN=texture2D(normalMap,vUv).xyz*2.-1.;aN.z=sqrt(max(.04,1.-dot(aN.xy,aN.xy)));aN.xy*=normalScale;normal=perturbNormal2Arb(-vViewPosition,normal,aN,faceDirection);');
function actorChain(m,key,fn){const prev=m.onBeforeCompile,pk=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):()=>'';m.onBeforeCompile=(sh,r)=>{if(prev)prev.call(m,sh,r);fn(sh);};m.customProgramCacheKey=()=>pk()+'|'+key;m.needsUpdate=true;}
/* 皮膚：光會透進去一點，明暗交界偏紅，邊緣有一圈細細的亮 */
function actorSkin(m,o={}){
  const sc=o.scatter||[.32,.11,.07];m.metalness=0;m.roughness=1;m.envMapIntensity=o.env??.8;m.normalScale?.set(o.bump??1,o.bump??1);
  actorChain(m,'askin'+sc.join()+(o.rim||0)+(o.rough||1),sh=>{sh.fragmentShader=ACTOR_NR(o.rough||1)(sh.fragmentShader).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 L=directionalLights[0].direction;float d=dot(normal,L),w=max(0.,(d+.42)/1.42)-max(0.,d);reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(${sc.map(x=>x.toFixed(3)).join()})*w*1.6*RECIPROCAL_PI*PI;}
#endif
{float r=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.4);reflectedLight.indirectDiffuse+=diffuseColor.rgb*r*${(o.rim??.25).toFixed(3)};}`);});
}
/* 髮絲：沿著髮絲方向的兩道光澤（表層的白、內層染上髮色的），不是整片塑膠亮面 */
function actorHair(T,mesh,o){
  const m=mesh.material;m.color.setRGB(...(o.color||[.012,.011,.013]));m.metalness=0;m.roughness=o.rough??.42;m.envMapIntensity=o.env??.55;m.side=T.DoubleSide;m.alphaTest=.5;m.transparent=false;
  const patch=(mt,soft)=>actorChain(mt,'ahairB'+(soft?1:0)+(o.wet||0)+(o.scat||0)+(o.grey||0)+(o.fair||0),sh=>{
    sh.vertexShader='attribute vec4 _tan;varying vec4 vTn;\n'+sh.vertexShader.replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvec3 hT=_tan.xyz;\n#ifdef USE_SKINNING\nhT=(skinMatrix*vec4(hT,0.)).xyz;\n#endif\nvTn=vec4(normalize(normalMatrix*hT),_tan.w);');
    sh.fragmentShader='varying vec4 vTn;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`vec4 hx=texture2D(map,vUv);float hA=hx.a;hA*=smoothstep(-.004,.010,vTn.w-.016*hx.b);diffuseColor.a*=hA;diffuseColor.rgb*=mix(.55,1.55,hx.r)*mix(.62,1.1,smoothstep(0.,.35,vTn.w));`)
      /* 髮片兩面都看得到：淺色頭髮用梳頭時朝外的法線，不跟著正反面翻，不然受光面會變暗、背光面反而亮。
         （女鬼的濕黑髮維持原樣：正面沉在黑裡，只有輪廓有一點濕光，比較嚇人） */
      .replace('#include <normal_fragment_begin>',o.fair?'#include <normal_fragment_begin>\nnormal=normalize(vNormal);':'#include <normal_fragment_begin>')
      .replace('#include <alphatest_fragment>',soft?'if(diffuseColor.a<.03||diffuseColor.a>=.5)discard;':'if(diffuseColor.a<.5)discard;')
      .replace('#include <lights_fragment_end>',o.fair?`#include <lights_fragment_end>
/* 淺色頭髮：光會在髮束裡來回散開，明暗差很小，也沒有整片的塑膠反光；每盞燈都算一次髮絲光澤 */
{vec3 V=normalize(vViewPosition),Tn=normalize(vTn.xyz+normal*(hx.r-.5)*.30),fD=vec3(0.),fS=vec3(0.);
#define FAIR(L,C) {float tl=dot(Tn,L),fw=clamp((dot(normal,L)+.60)/1.60,0.,1.);vec3 H=normalize(L+V);float th=dot(Tn,H),s1=sqrt(max(0.,1.-th*th)),tt=dot(normalize(Tn+normal*.12),H),s2=sqrt(max(0.,1.-tt*tt));fD+=C*fw*(.30+.70*sqrt(max(0.,1.-tl*tl)));fS+=C*fw*(pow(s1,${(o.p1||120).toFixed(1)})*${(o.k1??.1).toFixed(3)}+pow(s2,${(o.p2||18).toFixed(1)})*vec3(${(o.tint||[.08,.08,.08]).join()}))*hx.r;}
#if NUM_DIR_LIGHTS>0
FAIR(directionalLights[0].direction,directionalLights[0].color)
#endif
#if NUM_POINT_LIGHTS>0
IncidentLight fL;
#pragma unroll_loop_start
for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
getPointDirectLightIrradiance(pointLights[ i ],geometry,fL);FAIR(fL.direction,fL.color)
}
#pragma unroll_loop_end
#endif
reflectedLight.directDiffuse=reflectedLight.directDiffuse*${(1-o.fair).toFixed(3)}+diffuseColor.rgb*fD*${(o.fair*.80).toFixed(3)};reflectedLight.directSpecular=reflectedLight.directSpecular*.15+fS;
{float th=dot(Tn,normalize(V+vec3(0.,.55,.2)));reflectedLight.indirectSpecular+=ambientLightColor*pow(sqrt(max(0.,1.-th*th)),${(o.p2||28).toFixed(1)})*${(o.k3??.10).toFixed(3)}*hx.r;}
const vec3 lw=vec3(.30,.59,.11);const float g=${(o.grey||0).toFixed(3)};reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,vec3(dot(reflectedLight.directDiffuse,lw))*vec3(1.05,1.,.96),g);reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(dot(reflectedLight.indirectDiffuse,lw))*vec3(1.05,1.,.96),g);reflectedLight.directSpecular=mix(reflectedLight.directSpecular,vec3(dot(reflectedLight.directSpecular,lw)),g);}`:`#include <lights_fragment_end>
{vec3 V=normalize(vViewPosition),Tn=normalize(vTn.xyz+normal*(hx.r-.5)*.30);
#if NUM_DIR_LIGHTS>0
 {vec3 L=directionalLights[0].direction,H=normalize(L+V);float th=dot(Tn,H),s1=sqrt(max(0.,1.-th*th)),tt=dot(normalize(Tn+normal*.12),H),s2=sqrt(max(0.,1.-tt*tt));float vis=smoothstep(-.35,.35,dot(normal,L));${o.scat?`reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*${o.scat.toFixed(3)}*(.35+.65*vis)*s1;`:''}reflectedLight.directSpecular+=directionalLights[0].color*vis*(pow(s1,${(o.p1||150).toFixed(1)})*${(o.k1??.34).toFixed(3)}+pow(s2,${(o.p2||28).toFixed(1)})*vec3(${(o.tint||[.10,.09,.10]).join()}))*hx.r;}
#endif
 {float th=dot(Tn,normalize(V+vec3(0.,.55,.2)));reflectedLight.indirectSpecular+=ambientLightColor*pow(sqrt(max(0.,1.-th*th)),${(o.p2||28).toFixed(1)})*${(o.k3??.10).toFixed(3)}*hx.r;}}${o.grey?`
{const vec3 lw=vec3(.30,.59,.11);const float g=${o.grey.toFixed(3)};reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,vec3(dot(reflectedLight.directDiffuse,lw))*vec3(1.05,1.,.96),g);reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(dot(reflectedLight.indirectDiffuse,lw))*vec3(1.05,1.,.96),g);reflectedLight.directSpecular=mix(reflectedLight.directSpecular,vec3(dot(reflectedLight.directSpecular,lw)),g);}`:''}`);
  });
  const soft=m.clone();soft.onBeforeCompile=()=>{};patch(m,false);soft.transparent=true;soft.depthWrite=false;soft.alphaTest=.03;patch(soft,true);
  const f=mesh.clone();f.userData.soft=true;f.material=soft;f.castShadow=false;f.renderOrder=(mesh.renderOrder||0)+1;mesh.parent.add(f);if(mesh.isSkinnedMesh)f.bind(mesh.skeleton,mesh.bindMatrix);f.frustumCulled=false;return f;
}
/* 擺動鏈：一節一節的質點，跟著掛點走、受重力和水流、撞到身體會被推開。
   bones：[[第一節, 第二節, …, 末端], …]；solids()→[{a,b,r,ax}] 膠囊（世界座標）。
   有 ax 的（手臂）只沿著那個方向推開：頭髮會滑到手臂前面或後面，不會像簾子一樣掛在手臂上 */
function createChains(T,bones,o={}){
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),C=bones.map(L=>{const n=L.length,rest=[];for(let j=0;j<n-1;j++)rest.push(L[j+1].position.clone());return{L,n,rest,len:rest.map(r=>r.length()),lq:L.map(b=>b.quaternion.clone()),p:L.map(V),pp:L.map(V),q:L.map(Q)};});
  const qp=Q(),qi=Q(),qr=Q(),d0=V(),d=V(),a=V(),b=V(),v=V(),g=V(),acc=V();let live=false,left=0;
  function reset(){live=false;}
  function pins(c){const par=c.L[0].parent;par.getWorldQuaternion(qp);c.p[0].copy(c.L[0].position).applyMatrix4(par.matrixWorld);}
  function step(dt,t,solids){
    for(let k=0;k<C.length;k++){const c=C[k];pins(c);c.q[0].copy(qp).multiply(c.lq[0]);
      if(!live){for(let j=1;j<c.n;j++){d.copy(c.rest[j-1]).applyQuaternion(c.q[j-1]);c.p[j].copy(c.p[j-1]).add(d);c.pp[j].copy(c.p[j]);c.q[j].copy(c.q[j-1]).multiply(c.lq[j]);}continue;}
      for(let j=1;j<c.n;j++){
        const u=j/(c.n-1),p=c.p[j],pp=c.pp[j],damp=Math.pow(o.damp??.985,dt*60);v.subVectors(p,pp).multiplyScalar(damp);if(v.length()>.25)v.setLength(.25);pp.copy(p);acc.set(0,-(o.gravity??9.8),0);if(o.flow)o.flow(p,t,u,acc,k);p.add(v).addScaledVector(acc,dt*dt);
        /* 想回到梳好的樣子：根部硬、尾端軟 */
        d0.copy(c.rest[j-1]).applyQuaternion(c.q[j-1]);a.copy(c.p[j-1]).add(d0);const s=1-Math.exp(-(o.stiff??14)*Math.pow(1-u*.86,2.2)*dt);p.lerp(a,s);
        if(solids)for(const m of solids){d.subVectors(m.b,m.a);const l=d.lengthSq(),h=l>1e-9?Math.max(0,Math.min(1,v.subVectors(p,m.a).dot(d)/l)):0;b.copy(m.a).addScaledVector(d,h);v.subVectors(p,b);const e=v.length(),r=m.r*(m.taper?1-h*m.taper:1)+(o.skin??.008);if(e<r&&e>1e-5){if(m.ax){const f=v.dot(m.ax),n=Math.sqrt(Math.max(0,r*r-e*e+f*f))-Math.abs(f);if(n>0)p.addScaledVector(m.ax,f>.012?n:-n);}else p.addScaledVector(v,(r-e)/e);}}
        if(o.floor!=null&&p.y<o.floor())p.y=o.floor();
        d.subVectors(p,c.p[j-1]);const e=d.length()||1;p.copy(c.p[j-1]).addScaledVector(d,c.len[j-1]/e);
        d0.normalize();d.normalize();qr.setFromUnitVectors(d0,d);c.q[j-1].premultiply(qr);c.q[j].copy(c.q[j-1]).multiply(c.lq[j]);
      }}
    live=true;
  }
  function apply(){for(const c of C){c.L[0].parent.getWorldQuaternion(qp);for(let j=0;j<c.n-1;j++){qi.copy(j?c.q[j-1]:qp).invert();c.L[j].quaternion.copy(qi).multiply(c.q[j]);}}}
  return{reset,particles:C,update(dt,t,solids){left=Math.min(left+dt,.07);const h=1/60;let n=0;while(left>=h&&n<4){step(h,t,solids);left-=h;n++;}if(!n&&!live)step(h,t,solids);
    /* 掛點一直在動：不足一格的時間也要跟上，不然髮根會落後頭皮 */ for(const c of C){a.copy(c.p[0]);pins(c);d.subVectors(c.p[0],a);if(d.lengthSq()>1e-10)for(let j=1;j<c.n;j++){const w=Math.pow(1-j/c.n,1.5);c.p[j].addScaledVector(d,w);c.pp[j].addScaledVector(d,w);}}
    for(const c of C){c.L[0].parent.getWorldQuaternion(qp);c.q[0].copy(qp).multiply(c.lq[0]);for(let j=1;j<c.n;j++){d0.copy(c.rest[j-1]).applyQuaternion(c.q[j-1]).normalize();d.subVectors(c.p[j],c.p[j-1]).normalize();c.q[j-1].premultiply(qr.setFromUnitVectors(d0,d));c.q[j].copy(c.q[j-1]).multiply(c.lq[j]);}}
    apply();}};
}
/* 兩節骨頭伸手：up 上臂、lo 前臂、end 手；把手腕送到 target，手肘朝 pole。k＝比重 */
function actorReach(T,up,lo,end,target,pole,k){
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),s=up.getWorldPosition(V()),e=lo.getWorldPosition(V()),w=end.getWorldPosition(V()),l1=s.distanceTo(e),l2=e.distanceTo(w),t=V().copy(w).lerp(target,k),d=V().subVectors(t,s),D=Math.min(d.length(),(l1+l2)*.998);d.normalize();
  const c=Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D))),p=V().copy(pole);p.addScaledVector(d,-p.dot(d)).normalize();const el=V().copy(s).addScaledVector(d,l1*c).addScaledVector(p,l1*Math.sqrt(Math.max(0,1-c*c)));
  const turn=(b,from,to)=>{const q=Q().setFromUnitVectors(from.normalize(),to.normalize()).multiply(b.getWorldQuaternion(Q()));b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateMatrixWorld(true);};
  turn(up,V().subVectors(e,s),V().subVectors(el,s));lo.getWorldPosition(e);end.getWorldPosition(w);turn(lo,V().subVectors(w,e),V().copy(s).addScaledVector(d,D).sub(e));
}
/* 動作混合：want(名字, 速度) 把其他動作淡出 */
function createMoves(T,root,clips){
  const mx=new T.AnimationMixer(root),A={},w={};for(const c of clips){const a=A[c.name]=mx.clipAction(c);w[c.name]=0;a.play();a.setEffectiveWeight(0);a.enabled=false;}let cur=clips[0]?.name,rate=1,fade=5;
  if(cur){w[cur]=1;}
  return{mixer:mx,acts:A,get now(){return cur;},want(n,r=1,f=5){if(A[n]){if(n!==cur&&w[n]<.01)A[n].time=0;cur=n;rate=r;fade=f;}},cut(n,r=1){for(const k in w)w[k]=k===n?1:0;cur=n;rate=r;},update(dt){for(const k in A){w[k]+=((k===cur?1:0)-w[k])*(1-Math.exp(-fade*dt));const on=w[k]>.003;A[k].enabled=on;A[k].setEffectiveWeight(w[k]);A[k].setEffectiveTimeScale(k===cur?rate:1);}mx.update(dt);}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createChains,actorReach,createMoves,ACTOR_NR};
