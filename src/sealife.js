/* ===== 秘境生態：海龜、鬼蝠魟、企鵝、海鳥 =====
   海龜與鬼蝠魟會自己找路、避開岩壁與船身，走水下繪製流程，浮出水面時才有破水與換氣。
   海龜認得跟著牠走的船：同行一段路後會帶你去找附近的寶箱。 */
function createSeaLife(W,P,WON,c){
'use strict';
const T=THREE,S=W.scene,G=c.G,U=W.U;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},rand=(a,b)=>a+Math.random()*(b-a);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),tv=new T.Vector3(),gd={x:0,z:0};
let models=null,asked=0;
const WARM=['karst','arch','grotto','atoll','basalt'];
function swimMaterial(kind){
  const m=new T.MeshStandardMaterial({map:WON.tex(kind+'.webp',true),roughness:kind==='turtle'?.46:.38,metalness:0,envMapIntensity:.8});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uStroke=m.userData.stroke;sh.uniforms.uBank=m.userData.bank;
    const move=kind==='turtle'?`
      float sx=sign(position.x),ax=abs(position.x);
      float ff=smoothstep(.27,.40,ax)*step(-.30,position.z),rf=smoothstep(.17,.26,ax)*step(position.z,-.36);
      float span=clamp((ax-.27)/.75,0.,1.);float ph=uStroke-span*1.05;
      float lift=(sin(ph)*.40+.02)*ff,sweep=cos(ph)*.30*ff;
      vec3 q=transformed;float r=ax-.27;
      q.y+=r*sin(lift)*(1.+.45*span);q.x-=sx*r*(1.-cos(lift))*.8;q.z+=r*sweep*.8;q.y+=(position.z-.2)*sin(ph+1.2)*.35*ff*span;
      q.y+=rf*sin(uStroke*.5+sx)*.045;q.x+=sx*rf*sin(uStroke*.5)*.02;
      float hd=smoothstep(.46,.68,position.z);q.y+=hd*sin(uStroke*.5)*.012;q.x+=hd*uBank*.10;transformed=q;`:`
      float sx=sign(position.x),s=clamp(abs(position.x)/2.15,0.,1.);float ph=uStroke-s*1.35;
      transformed.y+=sin(ph)*s*s*.92+s*s*.10;transformed.x-=sx*s*s*(.10+.10*cos(ph*2.))*.9;transformed.y+=cos(ph)*(position.z)*s*.22;
      float tl=smoothstep(-.75,-2.,position.z);transformed.x+=sin(uStroke*.6-position.z*1.7)*.09*tl;transformed.y+=sin(uStroke-2.)*.05*tl;`;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uStroke,uBank;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+move);
  };
  m.customProgramCacheKey=()=>'swim-'+kind;return m;
}
function load(){if(models||asked)return;asked=1;new T.GLTFLoader().load('models/wonders/critters.glb',g=>{const o={};g.scene.traverse(m=>{if(m.isMesh)o[m.name||m.parent.name]=m.geometry;});for(const k in o)if(k!=='penguin'&&o[k].attributes.color)o[k].deleteAttribute('color');models=o;build();},undefined,()=>{asked=0;});}
const swimmers=[];
function makeSwimmer(kind,size,i){
  const g=new T.Group(),mat=swimMaterial(kind);mat.userData.stroke={value:Math.random()*6};mat.userData.bank={value:0};
  const m=new T.Mesh(models[kind],mat);m.frustumCulled=false;m.castShadow=false;g.add(m);g.scale.setScalar(size);g.visible=false;g.rotation.order='YXZ';g.name='Sea-'+kind;S.add(g);W.optics.add(g);W.submerged.add(g,{solid:true});
  return{kind,g,mat,size,i,on:false,pos:new T.Vector3(),head:0,want:0,turn:0,depth:.8,wantDepth:.8,spd:.5,phase:Math.random()*6,mode:'cruise',t:rand(2,8),near:0,pitch:0,air:rand(10,30)};
}
/* 企鵝：站在浮冰上張望、拍翅、搖擺走動 */
let colony=null;
const flock=[];
function build(){
  for(let i=0;i<4;i++)swimmers.push(makeSwimmer('turtle',[1.0,.82,1.12,.62][i],i));
  for(let i=0;i<2;i++)swimmers.push(makeSwimmer('manta',[1.05,.8][i],i));
}
function buildColony(){
  if(colony||!models)return;const s=WON.byId.berg;if(!s.data||!s.st.nearReady)return;
  const spots=[],L=s.data.ledge.filter(p=>p[1]>.5&&p[1]<3.2);let seed=9;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const ray=new T.Raycaster();ray.far=9;s.root.updateMatrixWorld(true);
  for(const p of L){const n=12+Math.floor(rnd()*10);for(let k=0;k<n;k++){const a=rnd()*6.28,r=.5+rnd()*3.4;tv.set(s.w.at[0]+p[0]+Math.cos(a)*r,p[1]+3.6,s.w.at[1]+p[2]+Math.sin(a)*r);ray.set(tv,new T.Vector3(0,-1,0));let h=null;for(const m of s.near.children[0].children){const b=m.geometry.boundingSphere;if(Math.hypot(b.center.x-p[0],b.center.z-p[2])>b.radius+6)continue;const q=ray.intersectObject(m,false)[0];if(q&&(!h||q.distance<h.distance))h=q;}
      if(h&&h.face.normal.y>.72&&h.point.y>.35&&!spots.some(q=>Math.hypot(q[0]+s.w.at[0]-h.point.x,q[2]+s.w.at[1]-h.point.z)<.42))spots.push([h.point.x-s.w.at[0],h.point.y,h.point.z-s.w.at[1],rnd()*6.28,.92+.26*rnd()]);}}
  if(!spots.length)return;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,envMapIntensity:.75});
  mat.onBeforeCompile=sh=>{sh.uniforms.uT=U.uTime;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>',`#include <begin_vertex>
    float id=instanceMatrix[3][0]*3.17+instanceMatrix[3][2]*5.3;float cyc=sin(uT*.21+id);float walk=smoothstep(.55,.8,cyc);float y01=clamp(position.y/.6,0.,1.);
    transformed.x+=sin(uT*7.+id)*.055*y01*walk;transformed.y+=abs(sin(uT*7.+id))*.012*walk;
    float flap=smoothstep(.72,.9,sin(uT*.13+id*1.7))*smoothstep(.115,.15,abs(position.x));transformed.x+=sign(position.x)*flap*(.05+.045*sin(uT*17.+id))*smoothstep(.47,.16,position.y);transformed.y+=flap*(.03+.03*sin(uT*17.+id));
    float look=smoothstep(.50,.58,position.y)*sin(uT*.37+id*2.)*.8;float cl=cos(look),sl=sin(look);transformed.xz=mat2(cl,-sl,sl,cl)*(transformed.xz-vec2(0.,.05))+vec2(0.,.05);`);};
  mat.customProgramCacheKey=()=>'penguin';
  colony=new T.InstancedMesh(models.penguin,mat,spots.length);const m4=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3();const bb=new T.Box3();
  spots.forEach((p,i)=>{m4.compose(tv.set(p[0],p[1]-.02,p[2]),q.setFromAxisAngle(up,p[3]),sc.setScalar(p[4]*1.12));colony.setMatrixAt(i,m4);bb.expandByPoint(tv);});bb.expandByScalar(1);
  colony.geometry=models.penguin.clone();colony.geometry.boundingBox=bb;colony.geometry.boundingSphere=bb.getBoundingSphere(new T.Sphere());colony.frustumCulled=true;colony.castShadow=true;colony.receiveShadow=true;colony.renderOrder=-3;colony.name='Penguins';colony.userData.spots=spots;s.near.add(colony);
}
/* 崖壁海鳥：繞著岩峰滑翔的一小群，隨最近的秘境搬家 */
function buildFlock(){if(flock.length||!window.__MDL)return;for(let i=0;i<9;i++){const g=new T.Group();g.visible=false;g.rotation.order='YXZ';S.add(g);const rig=window.__MDL.attach(g,'gull',{len:.46,target:'+z',speed:1.3+.3*Math.sin(i*5)});flock.push({g,rig,a:i*.7+Math.random(),r:14+i*3.1+Math.random()*6,h:9+Math.random()*16,w:(.16+Math.random()*.10)*(i%4===3?-1:1),p:Math.random()*6});}}
function place(s,site){ // 重新安置在玩家附近看得到、水夠深的地方
  for(let k=0;k<24;k++){const a=rand(0,6.28),r=s.kind==='manta'?rand(16,40):rand(9,30),x=G.base.x+Math.cos(a)*r,z=G.base.z+Math.sin(a)*r;if(WON.sd(x,z)>(s.kind==='manta'?7:2.4)&&WON.ceiling(x,z)>50){s.pos.set(x,-1,z);s.head=s.want=rand(-3.1,3.1);s.on=true;s.guide=null;s.along=0;s.mode='cruise';return true;}}
  return false;
}
function steer(s,dt){
  const fx=Math.sin(s.head),fz=Math.cos(s.head),look=s.kind==='manta'?7:3,ahead=WON.sd(s.pos.x+fx*look,s.pos.z+fz*look),clear=s.kind==='manta'?5:1.5;
  if(ahead<clear){WON.slope(s.pos.x+fx*look*.5,s.pos.z+fz*look*.5,gd);s.want=Math.atan2(gd.x,gd.z)+(Math.random()-.5)*.3;}
  const bx=s.pos.x-G.base.x,bz=s.pos.z-G.base.z,bd=Math.hypot(bx,bz),room=s.kind==='manta'?4.6:2.5;
  if(bd<room)s.want=Math.atan2(bx,bz)+(Math.sin(s.phase)*.5);
  const dw=wrap(s.want-s.head);s.turn+=(clamp(dw*1.2,-.62,.62)-s.turn)*Math.min(1,dt*2);s.head=wrap(s.head+s.turn*dt);
  s.pos.x+=fx*s.spd*dt;s.pos.z+=fz*s.spd*dt;
  return bd;
}
function turtle(s,dt,t){
  const speed=Math.abs(G.boatV||0),b=steer(s,dt);s.t-=dt;s.air-=dt;
  // 換氣：慢慢上浮、頭探出水面、吐氣、再潛下去
  if(s.air<=0&&s.mode!=='breathe'){s.mode='breathe';s.bt=0;s.breath=false;}
  if(s.mode==='breathe'){s.bt+=dt;s.wantDepth=s.bt<6.5?.02:1.2;if(!s.breath&&s.pos.y>W.swell(s.pos.x,s.pos.z,t)-.10&&s.bt>1.5){s.breath=true;const hx=s.pos.x+Math.sin(s.head)*.7*s.size,hz=s.pos.z+Math.cos(s.head)*.7*s.size;P.splash(hx,W.swell(hx,hz,t),hz,5,.24);W.addRipple(hx,hz,.34);if(b<26)c.puff?.(clamp(1-b/28,.1,1),hx,hz);}if(s.bt>9){s.mode='cruise';s.air=rand(26,60);s.wantDepth=rand(.45,1.3);}}
  else if(s.guide){ // 帶路
    const dx=s.guide.x-s.pos.x,dz=s.guide.z-s.pos.z,d=Math.hypot(dx,dz);s.want=Math.atan2(dx,dz);s.wantDepth=.32;s.spd+=((b>16?.25:1.25)-s.spd)*Math.min(1,dt);
    if(d<6||(s.guideT-=dt)<0){if(d<6)c.toast('🐢 海龜停了下來——寶藏就在附近！','good',3200);s.guide=null;s.along=-60;s.t=1;}
  }else{
    s.spd+=((s.t<0?.35:.62)-s.spd)*Math.min(1,dt*.6);
    if(s.t<0){s.t=rand(5,13);s.wantDepth=rand(.35,1.35);
      s.want=b>30?Math.atan2(G.base.x-s.pos.x,G.base.z-s.pos.z)+rand(-.5,.5):b<13&&speed<1.5&&Math.random()<.6?Math.atan2(G.base.x-s.pos.x,G.base.z-s.pos.z)+(Math.random()<.5?.9:-.9):s.head+rand(-1.1,1.1);}
    // 同行：船放慢、陪在旁邊一段時間，牠就願意帶路
    if(b<11&&speed<3.2){s.along=(s.along||0)+dt;if(s.along>7){const target=c.treasureNear?.();if(target){s.guide=target;s.guideT=95;c.toast('🐢 海龜回頭看了你一眼，好像要你跟上去…','good',4200);c.met?.('guide');}s.along=-40;}}
  }
  if(b<13&&!s.seen){s.seen=true;c.met?.('turtle');}
  s.depth+=(s.wantDepth-s.depth)*Math.min(1,dt*.55);const water=W.swell(s.pos.x,s.pos.z,t),y=water-s.depth-.05*s.size,vy=(y-s.pos.y);s.pos.y=y;
  s.pitch+=(clamp(-vy*.0-(s.wantDepth-s.depth)*-.38,-.5,.5)-s.pitch)*Math.min(1,dt*1.4);
  s.phase+=dt*(1.7+s.spd*2.0+Math.abs(s.turn)*1.2);s.mat.userData.stroke.value=s.phase;s.mat.userData.bank.value=clamp(-s.turn*1.2,-1,1);
  s.g.position.copy(s.pos);s.g.rotation.set(clamp(s.pitch,-.5,.5),s.head,clamp(-s.turn*.55,-.4,.4));
  return b;
}
function manta(s,dt,t){
  const b=steer(s,dt);s.t-=dt;s.air-=dt;
  if(s.mode==='leap'){ // 躍出海面：拋物線飛出、翻身、拍回水面
    s.lt+=dt;const k=s.lt/1.55,y=-1.7+13.2*k*(1-k)*1.0;const water=W.swell(s.pos.x,s.pos.z,t),was=s.pos.y;s.pos.y=water+y;s.spd=5.2;s.pitch=-Math.atan2(13.2*(1-2*k)/1.55,7.5);s.roll=2.4*sstep(.35,1,k);
    if(was<water&&s.pos.y>=water){c.splash?.(1.2,s.pos);P.splash(s.pos.x,water,s.pos.z,60,1.7);W.addRipple(s.pos.x,s.pos.z,1.4);}
    if(k>.5&&s.pos.y<water&&!s.landed){s.landed=true;c.splash?.(2,s.pos);P.splash(s.pos.x,water,s.pos.z,110,2.2);for(let i=0;i<3;i++)W.addRipple(s.pos.x+rand(-1,1),s.pos.z+rand(-1,1),1.8);if(P.foamBurst)P.foamBurst(s.pos.x,s.pos.z,14,1.2);if(b<45)c.met?.('mantaLeap');}
    if(k>=1){s.mode='cruise';s.air=rand(40,90);s.depth=1.7;s.landed=false;s.roll=0;}
  }else{
    s.spd+=(1.45-s.spd)*Math.min(1,dt*.5);if(s.t<0){s.t=rand(5,12);s.wantDepth=rand(.8,2.3);s.want=b>42?Math.atan2(G.base.x-s.pos.x,G.base.z-s.pos.z)+rand(-.4,.4):s.head+rand(-.8,.8);}
    if(s.air<0&&b>11&&b<38&&WON.sd(s.pos.x,s.pos.z)>10&&W.info.day>.25){s.mode='leap';s.lt=0;s.landed=false;}
    s.depth+=(s.wantDepth-s.depth)*Math.min(1,dt*.4);s.pos.y=W.swell(s.pos.x,s.pos.z,t)-s.depth;s.pitch+=((s.wantDepth-s.depth)*.16-s.pitch)*Math.min(1,dt);s.roll=clamp(-s.turn*.8,-.6,.6);
  }
  if(b<18&&!s.seen){s.seen=true;c.met?.('manta');}
  s.phase+=dt*(1.05+s.spd*.32);s.mat.userData.stroke.value=s.phase;s.g.position.copy(s.pos);s.g.rotation.set(s.pitch,s.head,s.roll||0);
}
let slow=0,site=null;
function update(dt,t){
  const near=WON.near(),sea=W.isSea()&&G.loc==='sea';slow-=dt;
  if(slow<=0){slow=.8;site=sea&&near&&near.dist<70&&near.map?near:null;
    if(site)load();if(site?.w.id==='berg')buildColony();if(site&&['arch','karst','basalt','grotto','berg'].includes(site.w.id))buildFlock();
    if(models)for(const s of swimmers){const fit=site&&WARM.includes(site.w.id)&&(s.kind==='turtle'?s.i<(site.w.id==='atoll'?4:site.w.id==='karst'?2:1+(site.w.id==='grotto'?0:1)):s.i<(site.w.id==='atoll'?2:site.w.id==='arch'||site.w.id==='karst'?1:0));
      const far=Math.hypot(s.pos.x-G.base.x,s.pos.z-G.base.z);if(!fit||far>85)s.on=false;if(fit&&!s.on)place(s,site);s.g.visible=s.on;}
    if(colony&&site?.w.id==='berg'){for(const p of colony.userData.spots)if(Math.hypot(p[0]+site.w.at[0]-G.base.x,p[2]+site.w.at[1]-G.base.z)<20){c.met?.('penguin');break;}}}
  if(sea&&models)for(const s of swimmers)if(s.on){s.g.visible=true;s.kind==='turtle'?turtle(s,dt,t):manta(s,dt,t);}else s.g.visible=false;
  else for(const s of swimmers)s.g.visible=false;
  const birds=site&&['arch','karst','basalt','grotto','berg'].includes(site.w.id)&&U.uDay.value>.12&&WON.shade()>.5;
  for(const f of flock){f.g.visible=!!birds;if(!birds)continue;f.a+=f.w*dt;const rr=f.r*(1+.18*Math.sin(f.a*1.7+f.p)),cx=G.base.x+(site.cx-G.base.x)*.45,cz=G.base.z+(site.cz-G.base.z)*.45,x=cx+Math.cos(f.a)*rr,z=cz+Math.sin(f.a)*rr*.8,y=f.h+6+3*Math.sin(t*.35+f.p);const s=Math.sign(f.w);f.g.position.set(x,y,z);f.g.rotation.set(0,Math.atan2(-Math.sin(f.a)*s,Math.cos(f.a)*s*.8),s*(.30+.12*Math.sin(t*.6+f.p)));if(f.rig)f.rig.tempo=.35+.8*Math.max(0,Math.sin(t*.5+f.p*2));}
}
return{update,swimmers,colony:()=>colony,gulls:()=>flock.filter(f=>f.g.visible).map(f=>f.g)};
}
