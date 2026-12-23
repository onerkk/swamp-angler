/* 龍蝦與泰國蝦的骨架零件
   身體由 src/tools/decapods.py 重建（頭在 +X、身長 1、背朝 +Y、左側 +Z），腳、螯、觸角、游泳足用程式做成分節零件，
   每一節都掛在自己的關節上，關節再掛在脊椎骨上，所以身體彎、腳也跟著動。
   動作依真實習性：
   - 龍蝦：五對步足波浪式交替走路；粗觸角緩慢掃動探路；受驚或被釣住時腹部猛力往內捲，整隻往後彈射（龍蝦的招牌逃跑方式）
   - 泰國蝦：細步足走路、長螯往前伸著探路並開合；腹部下方的游泳足持續划水；受驚時尾巴一彈往後退 */
const CRUST={
 lobster:{legs:5,leg:[.16,.17,.1],legR:.018,legX:[.375,.313,.25,.187,.125],claw:null,
   ant:{n:10,len:1.25,r0:.019,r1:.003,yaw:.38,pitch:.28,c0:[157,81,48],c1:[70,36,26],x:.416,z:.36},
   antl:{n:6,len:.42,r0:.007,r1:.0025,yaw:.14,pitch:.22,band:true,x:.418,z:.12},
   swim:[-.059,-.126,-.19,-.255],swimY:[-.036,-.047,-.056,-.069],swimC:'#d8c8a0',flip:.36},
 prawn:{legs:4,leg:[.12,.13,.07],legR:.009,legX:[.292,.24,.18,.124],
   claw:{x:.295,seg:[.24,.22,.22],fing:.15,r:.015,yaw:.22,pitch:-.08},
   ant:{n:12,len:1.5,r0:.005,r1:.0012,yaw:.42,pitch:.2,c0:[220,150,60],c1:[200,120,40],x:.337,z:.18},
   antl:{n:8,len:.75,r0:.004,r1:.0012,yaw:.18,pitch:.24,c0:[120,150,200],c1:[200,170,120],x:.338,z:.06},
   swim:[.024,-.045,-.11,-.183,-.259],swimY:[-.006,-.001,-.004,-.026,-.045],swimC:'#c8d4d8',flip:.3}};
function crustBandTex(T,kind,tip){
 const cv=document.createElement('canvas'); cv.width=8; cv.height=128; const x=cv.getContext('2d');
 if(kind==='lobster'){ const g=x.createLinearGradient(0,0,0,128);
   for(let i=0;i<3;i++)for(const [u,c] of [[0,'#96774d'],[.09,'#c1ac7d'],[.35,'#d0c593'],[.46,'#343c2d'],[.62,'#152926'],[.86,'#233837']])g.addColorStop((i+u)/3,c);
   x.fillStyle=g;x.fillRect(0,0,8,128); }
 else { const g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,'#c9d6e6'); g.addColorStop(.5,'#e4ecf2'); g.addColorStop(1,'#9fb6d6'); x.fillStyle=g; x.fillRect(0,0,8,128); x.fillStyle='rgba(90,130,190,.55)'; x.fillRect(0,0,8,10); x.fillRect(0,118,8,10); }
 if(tip){ const g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.45,'rgba(232,140,40,.4)'); g.addColorStop(1,'rgba(232,140,40,1)'); x.fillStyle=g; x.fillRect(0,0,8,128); }
 const t=new T.CanvasTexture(cv); t.encoding=T.sRGBEncoding; return t;
}
// 一節：圓錐柱，從關節沿 +X 長出去
// 顏色都是照片上的 sRGB 值，r128 不會自動轉換，要轉成線性色才不會畫出來發白
function lin(T,c){ return new T.Color(c).convertSRGBToLinear(); }
function crustSeg(T,len,r0,r1,mat,rad){ const g=new T.CylinderGeometry(r1,r0,len,rad||8,1); g.rotateZ(-Math.PI/2); g.translate(len/2,0,0); const m=new T.Mesh(g,mat); m.castShadow=true; m.frustumCulled=false; m.userData.crustPart=true; return m; }
function crustJoint(T,parent,x,y,z){ const j=new T.Object3D(); j.position.set(x,y,z); parent.add(j); return j; }
function crustMeasure(grp){ const M={wzC:0,yBotC:0,yTopC:0,wzA:0,yBotA:0};
 grp.traverse(m=>{ if(!m.isMesh) return; const P=m.geometry.attributes.position; for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i), z=Math.abs(P.getZ(i));
   if(x>.1&&x<.42){ M.wzC=Math.max(M.wzC,z); M.yBotC=Math.min(M.yBotC,y); M.yTopC=Math.max(M.yTopC,y); }
   if(x<-.04&&x>-.4){ M.wzA=Math.max(M.wzA,z); M.yBotA=Math.min(M.yBotA,y); } } });
 return M; }
function boneAt(bones,BX,x){ let k=0; while(k<BX.length-1&&x<BX[k+1]) k++; return bones[k]; }
function attachAt(T,bone,grp,x,y,z){ grp.updateMatrixWorld(true); const v=new T.Vector3(x,y,z); grp.localToWorld(v); bone.worldToLocal(v); return crustJoint(T,bone,v.x,v.y,v.z); }
// 一條分節的觸角：每節一個關節，可以整條彎、末端擺得比根部大
function crustAntenna(T,base,cfg,side,tex){ const segs=[]; let par=base; const L=cfg.len/cfg.n;
 for(let i=0;i<cfg.n;i++){ const f=i/cfg.n, r0=cfg.r0+(cfg.r1-cfg.r0)*f, r1=cfg.r0+(cfg.r1-cfg.r0)*(i+1)/cfg.n;
   const col=cfg.c0?lin(T,`rgb(${Math.round(cfg.c0[0]+(cfg.c1[0]-cfg.c0[0])*f)},${Math.round(cfg.c0[1]+(cfg.c1[1]-cfg.c0[1])*f)},${Math.round(cfg.c0[2]+(cfg.c1[2]-cfg.c0[2])*f)})`):new T.Color(1,1,1);
   const mat=new T.MeshStandardMaterial({color:col,map:cfg.band?tex:null,roughness:.55,metalness:0});
   const j=i===0?par:crustJoint(T,par,L,0,0); j.add(crustSeg(T,L,r0,r1,mat,6)); segs.push(j); par=j; }
 return segs; }
function buildCrust(T,r,kind){ const C=CRUST[kind], grp=r.grp, bones=r.bones, BX=r.BX, M=crustMeasure(grp), P={kind,legs:[],claws:[],ant:[],swim:[],flip:{t:9,next:2+Math.random()*3},C};
 const legTex=crustBandTex(T,kind,false), tipTex=crustBandTex(T,kind,true);
 const legMat=new T.MeshStandardMaterial({map:legTex,roughness:.5,metalness:0}), tipMat=new T.MeshStandardMaterial({map:tipTex,roughness:.5,metalness:0});
 const zA=Math.max(M.wzC*.54,.019), yA=M.yBotC*.46;
 // 步足：三節（大腿、小腿、腳尖），前面的腳往前張、後面的往後張
 C.legX.forEach((x,i)=>{ for(const s of [1,-1]){ const b=boneAt(bones,BX,x), hip=attachAt(T,b,grp,x,yA,s*zA), fan=(.55-i/(C.legs-1||1)*1.1);
   const yaw=crustJoint(T,hip,0,0,0); yaw.rotation.y=s>0?-Math.PI/2+fan:Math.PI/2-fan; const pit=crustJoint(T,yaw,0,0,0); pit.rotation.z=.4;
   pit.add(crustSeg(T,C.leg[0],C.legR,C.legR*.85,legMat)); const knee=crustJoint(T,pit,C.leg[0],0,0); knee.rotation.z=-1.3;
   knee.add(crustSeg(T,C.leg[1],C.legR*.85,C.legR*.6,legMat)); const ank=crustJoint(T,knee,C.leg[1],0,0); ank.rotation.z=-.35;
   ank.add(crustSeg(T,C.leg[2],C.legR*.6,C.legR*.15,tipMat)); P.legs.push({i,s,yaw,pit,knee,ank,yaw0:yaw.rotation.y,pit0:.4,knee0:-1.3}); } });
 // 泰國蝦的長螯：三節藍色帶刺的螯臂，末端兩根可以開合的指
 if(C.claw){ const K=C.claw, armMat=new T.MeshStandardMaterial({color:lin(T,0x244e86),roughness:.38,metalness:.05}), jointMat=new T.MeshStandardMaterial({color:lin(T,0xc88242),roughness:.5}), fingMat=new T.MeshStandardMaterial({color:lin(T,0x102741),roughness:.4});
   for(const s of [1,-1]){ const b=boneAt(bones,BX,K.x), sh=attachAt(T,b,grp,K.x,yA*.6,s*zA*.7); const yaw=crustJoint(T,sh,0,0,0); yaw.rotation.y=s*-K.yaw; const pit=crustJoint(T,yaw,0,0,0); pit.rotation.z=K.pitch;
     let par=pit; const js=[];
     K.seg.forEach((L,n)=>{ const j=n===0?par:crustJoint(T,par,K.seg[n-1],0,0); if(n>0){ const knob=new T.Mesh(new T.SphereGeometry(K.r*1.15,8,6),jointMat); knob.userData.crustPart=true; j.add(knob); j.rotation.y=s*-.08; } j.add(crustSeg(T,L,K.r*(n===2?1.25:1),K.r*(n===2?1.1:.9),armMat)); js.push(j); par=j; });
     const tipJ=crustJoint(T,par,K.seg[2],0,0), f1=crustJoint(T,tipJ,0,0,0), f2=crustJoint(T,tipJ,0,0,0);
     f1.add(crustSeg(T,K.fing,K.r*.8,K.r*.15,fingMat)); f2.add(crustSeg(T,K.fing,K.r*.8,K.r*.15,fingMat));
     P.claws.push({s,yaw,pit,js,f1,f2,yaw0:yaw.rotation.y,pit0:K.pitch}); } }
 // 觸角：粗觸角（龍蝦）／長觸角（蝦），加上一對細的小觸角
 for(const cfg of [C.ant,C.antl]){ for(const s of [1,-1]){ const b=bones[0], base=attachAt(T,b,grp,cfg.x,M.yTopC*.25,s*Math.max(M.wzC*cfg.z,.01));
   const yaw=crustJoint(T,base,0,0,0); yaw.rotation.y=s*-cfg.yaw; const pit=crustJoint(T,yaw,0,0,0); pit.rotation.z=cfg.pitch;
   const segs=crustAntenna(T,pit,cfg,s,legTex); P.ant.push({s,yaw,segs,yaw0:yaw.rotation.y,thick:cfg===C.ant,big:kind==='lobster'&&cfg===C.ant}); } }
 // 游泳足：腹部下方一對對小葉片
 const swMat=new T.MeshStandardMaterial({color:lin(T,C.swimC),roughness:.6,transparent:true,opacity:.7,side:T.DoubleSide});
 C.swim.forEach((x,i)=>{ for(const s of [1,-1]){ const b=boneAt(bones,BX,x), j=attachAt(T,b,grp,x,C.swimY[i],s*Math.max(M.wzA*.26,.009)); const g=new T.PlaneGeometry(.045,.058,4,7);
   const pos=g.attributes.position;
   for(let k=0;k<pos.count;k++){
     const t=.5-pos.getY(k)/.058,w=.19+.81*Math.sin(Math.PI*Math.pow(t,1.42));
     pos.setXYZ(k,pos.getX(k)*w-.019*t*t,-t*.058,s*.009*t*(1-Math.pow(pos.getX(k)/.0225,2)));
   }
   g.computeVertexNormals();
   const m=new T.Mesh(g,swMat); m.frustumCulled=false; m.userData.crustPart=true; j.add(m); P.swim.push({i,j,s}); } });
 return P; }
// 標本館的蝦身不含重複的腳。只在建立時取一次放鬆姿勢，把分節零件合併為單一靜態網格。
function staticCrust(T,grp,kind){
 const anchor=new T.Group();grp.add(anchor);
 const r={grp,bones:[anchor],BX:[0],uni:{uSwim:{value:.34},uAmp:{value:0}}};
 r.crust=buildCrust(T,r,kind);
 // All hinges share a neutral frame in a static specimen. Keep the claws open
 // without running the live tail kick (which needs a moving spine).
 for(const c of r.crust.claws){ c.f1.rotation.z=.15;c.f2.rotation.z=-.08; }
 for(const a of r.crust.ant)for(let i=1;i<a.segs.length;i++)a.segs[i].rotation.z=-.034;
 for(const s of r.crust.swim){s.j.rotation.x=-s.s*.26;s.j.rotation.z=-.22;}
 anchor.updateMatrixWorld(true);
 const pos=[],normal=[],color=[],uv=[],idx=[],mats=new Set(),tex=new Set(),geo=new Set();
 // Preserve the striped walking legs on the static copy. The white portion
 // multiplies the existing mixed antenna, claw and swimmeret vertex colours.
 const cv=document.createElement('canvas');cv.width=32;cv.height=128;
 const paint=cv.getContext('2d'),lanes=new Map();
 paint.fillStyle='#fff';paint.fillRect(0,0,32,128);
 const p=new T.Vector3(),q=new T.Color(),matrix=new T.Matrix4(),rot=new T.Matrix3();
 const inv=grp.matrixWorld.clone().invert();
 anchor.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry,a=g.attributes,n=pos.length/3,m=o.material;
   mats.add(m);geo.add(g);if(m.map)tex.add(m.map);
   if(m.map&&paint.drawImage&&!lanes.has(m.map)){
     const start=lanes.size*10;
     paint.drawImage(m.map.image,start,0,10,128);lanes.set(m.map,start);
   }
   matrix.multiplyMatrices(inv,o.matrixWorld);rot.getNormalMatrix(matrix);
   for(let i=0;i<a.position.count;i++){
     p.fromBufferAttribute(a.position,i).applyMatrix4(matrix);pos.push(p.x,p.y,p.z);
     p.fromBufferAttribute(a.normal,i).applyNormalMatrix(rot);normal.push(p.x,p.y,p.z);
     q.copy(m.color);
     if(lanes.has(m.map)&&a.uv)uv.push((lanes.get(m.map)+5)/32,.01+.98*a.uv.getY(i));
     else uv.push(.85,.5);
     color.push(q.r,q.g,q.b);
   }
   for(let i=0;i<(g.index?g.index.count:a.position.count);i++)idx.push(n+(g.index?g.index.getX(i):i));
 });
 grp.remove(anchor);
 for(const set of [mats,tex,geo])for(const obj of set)obj.dispose();
 const g=new T.BufferGeometry();
 for(const [name,data] of [['position',pos],['normal',normal],['color',color]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
 g.setIndex(idx);g.computeBoundingSphere();
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const map=new T.CanvasTexture(cv);map.encoding=T.sRGBEncoding;
 const material=new T.MeshStandardMaterial({vertexColors:true,map,side:T.DoubleSide,roughness:.54});
 material.addEventListener("dispose",()=>map.dispose());
 const mesh=new T.Mesh(g,material);
 mesh.userData.crustPart=true;grp.add(mesh);
}
// 腹節快速依序收縮、緩慢伸展，觸角與步足在彈尾時收攏。
function poseCrust(r,dt){
 const P=r.crust, u=r.uni.uSwim.value, a=Math.max(0,r.uni.uAmp.value), C=P.C;
 const amp=Math.min(1,a*5), prawn=C===CRUST.prawn, F=P.flip;
 F.t+=dt; F.next-=dt;
 const burst=a>.17;
 if((burst&&!F.straining&&F.t>.5)||F.next<=0){
   F.t=0;F.big=burst;
   F.next=burst?1+Math.random()*1.4:9+Math.random()*12;
 }
 F.straining=burst;
 const smooth=x=>x*x*(3-2*x);
 const fold=t=>t<=0||t>=.51?0:t<.1?smooth(t/.1):smooth((.51-t)/.41);
 const curl=fold(F.t)*(F.big?1:.36);
 const count=r.bones.length-2;
 for(let i=2;i<r.bones.length;i++){
   const phase=(i-2)/Math.max(1,count-1);
   const flex=fold(F.t-.067*phase)*(F.big?1:.36);
   r.bones[i].rotation.z=flex*Math.min(C.flip,2.34/count)*(i===2?.58:1);
 }
 // 觸角的微小搜索動作即使停步仍會繼續，長觸角末端跟隨根部延遲擺動。
 P.clock=((P.clock||0)+dt)% (Math.PI*200);
 const time=P.clock;
 for(const A of P.ant){
   const ph=time*(A.thick?1.56:3.68)+A.s*1.7;
   const probe=Math.sin(ph)*(.7+.3*Math.sin(time*1.63+A.s));
   const spread=A.thick?.18:.085;
   A.yaw.rotation.y=A.yaw0-A.s*(spread*probe+.32*curl);
   const cfg=A.thick?C.ant:C.antl;
   A.segs[0].rotation.z=cfg.pitch+.066*Math.sin(ph+.81)+.18*curl;
   for(let i=1;i<A.segs.length;i++){
     const f=i/A.segs.length, delayed=ph-1.7*f;
     const j=A.segs[i];
     j.rotation.z=-.027+(A.big?.01:.024)*Math.sin(delayed+f*3)-.018*curl;
     j.rotation.y=A.s*(.025*Math.sin(delayed)+.02*amp*Math.sin(u*.78-f*3)-.035*curl);
   }
 }
 for(const L of P.legs){
   const phase=u*(prawn?1.5:1.14)-L.i*1.12+(L.s>0?0:Math.PI);
   const lift=Math.max(0,Math.cos(phase))*amp*(1-curl), sweep=Math.sin(phase)*amp;
   L.yaw.rotation.y=L.yaw0+L.s*(sweep*.34*(1-curl)-.49*curl);
   L.pit.rotation.z=L.pit0+.35*lift+.17*curl;
   L.knee.rotation.z=L.knee0-.25*lift-.48*curl;
   L.ank.rotation.z=-.35+.25*sweep-.42*lift-.41*curl;
 }
 for(const K of P.claws){
   const probe=.5+.5*Math.sin(time*1.97+K.s*1.66);
   const open=.044+.27*probe*probe*(1-curl);
   K.yaw.rotation.y=K.yaw0-K.s*(.09*probe+.16*curl);
   K.pit.rotation.z=K.pit0+.14*probe+.37*curl;
   K.js[1].rotation.z=-.2*(1-probe)-.37*curl;
   K.js[2].rotation.z=.13*(1-probe)+.04*Math.sin(time*3.16+K.s);
   K.f1.rotation.z=open;K.f2.rotation.z=-open*.6;
 }
 for(const S of P.swim){
   const ph=u*2.6-S.i*.93+time*(prawn?3.35:1.12);
   S.j.rotation.z=-.18+Math.sin(ph)*(prawn?.4:.14)*(1+.66*amp)*(1-curl)-curl*.7;
   S.j.rotation.x=-S.s*(.22+.13*Math.cos(ph))*(1-curl);
   S.j.rotation.y=S.s*.51*Math.max(0,Math.cos(ph));
 }
}
if(typeof module!=='undefined'&&module.exports) module.exports={CRUST,staticCrust,buildCrust,poseCrust,crustMeasure};
