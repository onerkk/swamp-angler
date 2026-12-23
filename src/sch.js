/* ===== 水面魚群：湖與海的小魚貼著水面游，船靠近就受驚散開往下鑽 ===== */
function createSchools(W,P,c){
'use strict';
const T=THREE, S=W.scene, rand=(a,b)=>a+Math.random()*(b-a);
// 頭朝 +X。六個橫切面共用頂點，背暗腹亮，窄尾柄連上叉尾。魚鰭也在同一次繪製內。
function fishGeo(){
  const xyz=[],rgb=[],indices=[];
  function vertex(x,y,z,v){xyz.push(x,y,z); rgb.push(v,v,v); return xyz.length/3-1;}
  const nose=vertex(.5,-.013,0,.81);
  const rings=[[.4,.056,.041],[.265,.096,.069],[.085,.11,.075],[-.14,.092,.057],[-.34,.052,.031],[-.465,.027,.014]];
  for(const [x,h,w] of rings)for(let i=0;i<8;i++){
    const a=i*Math.PI*.25,up=Math.cos(a);
    vertex(x,h*up,w*Math.sin(a),.96-.42*up-.19*up*up);
  }
  const end=vertex(-.51,0,0,.69);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    indices.push(nose,1+i,1+j);
    for(let k=1;k<end-8;k+=8)indices.push(k+i,k+i+8,k+j,k+j,k+i+8,k+j+8);
    indices.push(end-8+i,end,end-8+j);
  }
  function fin(a,b,d,v=.63){indices.push(vertex(...a,v),vertex(...b,v),vertex(...d,v));}
  for(const s of [-1,1]){
    fin([-.42,.015*s,0],[-.72,.155*s,0],[-.605,0,0]);
    fin([-.42,.015*s,0],[-.605,0,0],[-.42,0,0]);
    fin([.22,-.01,.063*s],[.11,-.028,.06*s],[.017,-.064,.125*s]);
    const eye=vertex(.36,.014,.056*s,.006);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,dx=.019*Math.cos(a),dy=.019*Math.sin(a);
      vertex(.36+dx,.014+dy,(.051-.2*dx-.16*dy)*s,.07);
      indices.push(eye,eye+1+i,eye+1+(i+1)%6);
    }
  }
  fin([.09,.09,0],[-.013,.19,0],[-.155,.078,0],.46);
  fin([-.195,-.067,0],[-.328,-.106,0],[-.305,-.049,0]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices); g.computeVertexNormals(); return g;
}
const GEO=fishGeo();
const MATS={lake:new T.MeshStandardMaterial({color:0x899785,roughness:.35,metalness:.55,side:T.DoubleSide,vertexColors:true}),
  sea:new T.MeshStandardMaterial({color:0x779bb7,roughness:.3,metalness:.65,side:T.DoubleSide,vertexColors:true})};
// 每尾只傳兩個擺幅。身體先動、尾鰭滯後，沿弧長縮短 X，法線依同一曲線調整。
// 不在頂點著色器求三角函數，也不為個別魚建立骨架或繪製呼叫。
for(const mat of Object.values(MATS)){
  mat.customProgramCacheKey=()=>'school-body-wave-v1';
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec2 schoolBeat;\n'+sh.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float reach=clamp(.28-position.x,0.,1.);
        float mid=schoolBeat.x, lag=reach*(schoolBeat.y-mid);
        objectNormal.x+=objectNormal.z*reach*(2.*mid+3.*lag);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.z+=reach*reach*(mid+lag);
        transformed.x+=reach*reach*reach*(.666667*mid*mid+1.5*mid*lag+.9*lag*lag);`);
  };
}
function schoolMesh(count,mat){
  const g=new T.BufferGeometry();
  for(const name of Object.keys(GEO.attributes))g.setAttribute(name,GEO.attributes[name]);
  g.setIndex(GEO.index);
  g.setAttribute('schoolBeat',new T.InstancedBufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage));
  const im=new T.InstancedMesh(g,mat,count);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);im.frustumCulled=false; im.visible=false;
  S.add(im);W.submerged.add(im,{solid:true});return im;
}
function stroke(im,i,ph,strength){
  im.geometry.attributes.schoolBeat.setXY(i,.17*strength*Math.sin(ph),.126*strength*Math.sin(ph-1.76));
}
function upload(im){ im.geometry.attributes.schoolBeat.needsUpdate=true; im.instanceMatrix.needsUpdate=true; }
// 水面上的閃光：魚轉身時鱗片反光
const glintTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(16,16,0,16,16,16); rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(.3,'rgba(230,245,255,.5)'); rg.addColorStop(1,'rgba(230,245,255,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
const N=36, schools=[], M=new T.Matrix4(), Q=new T.Quaternion(), V=new T.Vector3(), SC=new T.Vector3(), E=new T.Euler(0,0,0,'YZX'), cam=new T.Vector3();
for(let s=0;s<3;s++){
  const im=schoolMesh(N,MATS.lake);
  const gl=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({map:glintTex,size:.35,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.9}));
  gl.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6*3),3)); gl.frustumCulled=false; gl.visible=false; S.add(gl);
  const off=[]; for(let i=0;i<N;i++) off.push({x:rand(-1.6,1.6),z:rand(-.9,.9),d:rand(0,.12),ph:rand(0,6.28),sz:rand(.75,1.25),prev:new T.Vector3()});
  schools.push({im,gl,off,on:false,t:0,life:0,x:0,z:0,h:0,sp:0,turn:0,fear:0,depth:0,next:rand(4,14)+s*6,jump:null,gt:0}); }
function waterY(x,z,t){ return W.swell?W.swell(x,z,t):0; }
function spawn(s){
  W.camera.getWorldPosition(cam); const a=rand(0,6.28), d=rand(16,42), x=cam.x+Math.sin(a)*d, z=cam.z+Math.cos(a)*d;
  if(c.loc()!=='sea'&&W.shoreR&&Math.hypot(x,z)>W.shoreR(Math.atan2(x,-z))-6) return false;
  const sea=c.loc()==='sea'; s.im.material=sea?MATS.sea:MATS.lake; s.scale=sea?rand(.28,.42):rand(.16,.26);
  Object.assign(s,{on:true,placed:false,t:0,life:rand(35,70),x,z,h:rand(0,6.28),sp:rand(.6,1.2),turn:0,fear:0,depth:0,jump:null,gt:0});
  // 第一幀先寫好位置，避免在世界原點短暫出現一團魚或閃光。
  s.im.visible=false;s.gl.visible=false;return true;
}
function flee(s,h,seconds,speed){
  s.fear=seconds;s.sp=speed;s.turn=seconds;
  s.ht=h;if(!s.placed)s.h=h;
}
function angle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
// All targets lie within 2.45 m of the centre, including the escape spread.
// Reject distant colliders once per school. A straggler outside the 3 m circle
// still uses its own swept test, as does any school close to a rotated hull.
function nearObstacle(x,z){
  const physics=W.fishingPhysics,boxes=physics.boxes;
  if(!boxes)return true;
  V.set(x,0,z);
  for(let i=0;i<boxes.length;i++){
    const b=boxes[i];
    if(b.frame&&!physics.constructor.local)return true;
    const center=b.frame?physics.constructor.local(V,b,SC):V;
    if(center.x>=b.min.x-3.15&&center.x<=b.max.x+3.15&&
       center.z>=b.min.z-3.15&&center.z<=b.max.z+3.15)return true;
  }
  return false;
}
function update(dt,t){ const ok=c.ok(); W.camera.getWorldPosition(cam);
  const p=c.period(), want=ok?(p==='dawn'||p==='dusk'?3:p==='day'?2:1):0;
  let active=0; schools.forEach(s=>{ if(s.on) active++; });
  schools.forEach((s,si)=>{
    if(!s.on){ s.next-=dt; if(ok&&active<want&&s.next<=0){ if(spawn(s)) active++; s.next=rand(20,50); } return; }
    s.t+=dt; const dCam=Math.hypot(s.x-cam.x,s.z-cam.z);
    if(s.t>s.life||dCam>70||!ok){ s.on=false; s.im.visible=false; s.gl.visible=false; return; }
    if(dCam<7&&s.fear<=0){ flee(s,Math.atan2(s.x-cam.x,s.z-cam.z),4,3.2); P?.splash?.(s.x,waterY(s.x,s.z,t),s.z,14,.6); }
    const lastDepth=s.depth;
    if(s.fear>0){ s.fear-=dt; s.depth=Math.min(1,s.depth+dt*.6); } else { s.sp+=(1-s.sp)*dt*.5; s.depth=Math.max(0,s.depth-dt*.2); }
    s.turn-=dt;
    if(s.turn<=0){ s.turn=rand(3,7); s.ht=s.h+rand(-1.2,1.2); }
    s.h+=angle(s.ht-s.h)*(1-Math.exp(-dt*(s.fear>0?12:.6)));
    const old={x:s.x,y:-.3-s.depth*.9,z:s.z}, next={x:s.x+Math.sin(s.h)*s.sp*dt,y:old.y,z:s.z+Math.cos(s.h)*s.sp*dt};
    const q=W.fishingPhysics.move(old,next,.4); s.x=q.pos.x; s.z=q.pos.z;
    if(q.contact){s.h+=Math.PI*.5;s.ht=s.h;}
    const fade=Math.min(1,s.t/2)*Math.min(1,(s.life-s.t)/3)*(1-s.depth*.9);
    // 魚群中心先轉，隊形再跟上。急轉也不會讓外側的魚一幀跳到另一頭。
    if(!s.placed)s.formation=s.h;
    else s.formation+=angle(s.h-s.formation)*(1-Math.exp(-dt*.79));
    const ch=Math.cos(s.formation),sh=Math.sin(s.formation),steer=1-Math.exp(-dt*(s.fear>0?14:8));
    const nearby=nearObstacle(s.x,s.z),dive=Math.atan2((lastDepth-s.depth)*1.26,s.sp*dt);
    if(!s.jump&&s.fear<=0&&fade>.65&&Math.random()<dt*.18*fade) s.jump={t:0,i:Math.floor(rand(0,N))};
    for(let i=0;i<N;i++){
      const o=s.off[i],lx=o.x+Math.sin(t*.7+o.ph)*.25,lz=o.z*(1+s.depth*.55)+Math.cos(t*.9+o.ph)*.2;
      const px=s.x+sh*lx+ch*lz,pz=s.z+ch*lx-sh*lz;
      const surface=waterY(px,pz,t),depth=.04+o.d+s.depth*.9+(1-fade)*.4;
      // 沿著原本的泳道躍出，拋物線起落都銜接這尾魚的深度與大小。
      const jump=s.jump?.i===i?s.jump:null;
      const u=jump?Math.min(1,(jump.t+=dt)/.55):0, lift=4*u*(1-u);
      V.set(px,surface-depth+lift*(.45+o.d),pz);
      const prev=o.prev,rx=prev.x-s.x,rz=prev.z-s.z;
      if(nearby||(s.placed&&rx*rx+rz*rz>9)){
        const hit=W.fishingPhysics.move(s.placed?prev:V,V,.12).pos;
        V.set(hit.x,hit.y,hit.z);
      }
      if(!s.placed){ o.yaw=s.h-Math.PI/2;o.pitch=0;o.beat=o.ph; }
      const dx=V.x-prev.x,dz=V.z-prev.z,travel=s.placed?Math.sqrt(dx*dx+dz*dz):0;
      if(travel>.00001)o.yaw+=angle(Math.atan2(-dz,dx)-o.yaw)*steer;
      const pitch=jump?Math.atan2(4*(.45+o.d)*(1-2*u)/.55,s.sp):dive;
      o.pitch+=(pitch-o.pitch)*(jump?1-Math.exp(-dt*26):steer);
      const speed=travel/Math.max(.001,dt),effort=Math.min(1,.35+.31*speed);
      o.beat+=dt*(6+13*effort)/o.sz;
      stroke(s.im,i,o.beat,effort*(1-.56*lift));
      E.set(Math.sin(o.beat)*.084,o.yaw,o.pitch); Q.setFromEuler(E); SC.setScalar(s.scale*o.sz);
      M.compose(V,Q,SC); s.im.setMatrixAt(i,M);prev.copy(V);
      if(jump&&V.y>surface)jump.airborne=true;
      if(jump?.airborne&&V.y<=surface){P?.splash?.(V.x,surface,V.z,6,.25);W.addRipple?.(V.x,V.z,.3);jump.airborne=false;}
      if(jump&&u>=1)s.jump=null;
    }
    upload(s.im);s.placed=true;s.im.visible=true;
    if(Math.random()<dt*1.4*fade&&W.addRipple) W.addRipple(s.x+rand(-1.2,1.2),s.z+rand(-1.2,1.2),.25);
    s.gt-=dt;
    if(s.gt<=0){
      const ga=s.gl.geometry.attributes.position;
      s.gt=rand(.3,1.2);
      for(let k=0;k<6;k++){const v=s.off[Math.floor(rand(0,N))].prev;ga.setXYZ(k,v.x,waterY(v.x,v.z,t)+.02,v.z);}
      ga.needsUpdate=true;s.gl.visible=true;
    }
    s.gl.material.opacity=.75*fade*(p==='night'?.2:1)*(.6+.4*Math.sin(t*7+si));
  }); }
// 受驚：落水點附近的魚群往外逃、往下鑽
function scare(x,z,r){ let hit=0; schools.forEach(s=>{ if(!s.on) return; const d=Math.hypot(s.x-x,s.z-z); if(d<r){flee(s,Math.atan2(s.x-x,s.z-z),5,3.4);hit++;} });
  if(!hit){ const s=schools.find(q=>!q.on); if(s&&spawn(s)){ s.x=x; s.z=z; s.t=2.5; s.life=12; flee(s,Math.random()*6.28,5,3.6); if(P&&P.splash) P.splash(x,0,z,18,.7); } } }
// 回來：警戒退了以後，一群魚從外側慢慢游回落水點附近
function comeBack(x,z){ const s=schools.find(q=>!q.on)||schools[0]; if(!spawn(s)) return false; const a=Math.random()*6.28, d=rand(9,13);
  s.x=x+Math.sin(a)*d; s.z=z+Math.cos(a)*d; s.h=Math.atan2(x-s.x,z-s.z); s.ht=s.h; s.turn=8; s.sp=.9; s.t=0; s.life=60; return true; }
function force(d){ const s=schools.find(q=>!q.on)||schools[0]; W.camera.getWorldPosition(cam); const dir=new T.Vector3(); W.camera.getWorldDirection(dir); dir.y=0; dir.normalize();
  if(!spawn(s))return; s.x=cam.x+dir.x*(d||12); s.z=cam.z+dir.z*(d||12); s.h=Math.atan2(dir.z,dir.x); s.t=3; }
// 先替海水材質註冊水面遮罩；湖、海兩種材質都要在換場前完成設定。
const BN=14, burstIM=schoolMesh(BN,MATS.sea), BU=[];
function burst(x,z,n){ BU.length=0; burstIM.material=c.loc()==='sea'?MATS.sea:MATS.lake; n=Math.min(BN,n||10);
  for(let i=0;i<n;i++){
    const a=rand(0,6.28), sp=rand(1.4,3.2);
    BU.push({x:x+Math.cos(a)*rand(0,.6),z:z+Math.sin(a)*rand(0,.6),vx:Math.cos(a)*sp,vz:Math.sin(a)*sp,sp,yaw:-a,vy:rand(1.6,2.8),t:-rand(0,.45),sz:rand(.13,.22),done:false});
  }
  burstIM.count=n;burstIM.visible=false;
}
function burstTick(dt,t){ if(!BU.length) return; let live=0;
  BU.forEach((b,i)=>{
    const waiting=b.t<=0;b.t+=dt;
    if(b.t<=0||b.done){ M.compose(V.set(0,-50,0),Q.identity(),SC.setScalar(.001)); burstIM.setMatrixAt(i,M); if(!b.done) live++; return; }
    if(waiting){
      b.launch=waterY(b.x,b.z,t-b.t);
      P?.splash?.(b.x,b.launch,b.z,5,.25);
    }
    // 以離水後的時間直接求位置與切線，低幀率時也不會比高幀率的魚提早落水。
    const x=b.x+b.vx*b.t,z=b.z+b.vz*b.t,top=waterY(x,z,t);
    const y=b.launch-.05+b.vy*b.t-4.9*b.t*b.t,vy=b.vy-9.8*b.t;
    if(y<top&&vy<0){ b.done=true;P?.splash?.(x,top,z,6,.3);W.addRipple?.(x,z,.28); }
    const beat=b.t*30+i*2.4;
    stroke(burstIM,i,beat,.54);E.set(Math.sin(beat)*.28,b.yaw,Math.atan2(vy,b.sp));
    Q.setFromEuler(E); M.compose(V.set(x,y,z),Q,SC.setScalar(b.sz)); burstIM.setMatrixAt(i,M); if(!b.done) live++;
  });
  upload(burstIM);burstIM.visible=live>0;if(!live)BU.length=0;
}
return {update:(dt,t)=>{ update(dt,t); burstTick(dt,t); },force,scare,comeBack,burst};
}
