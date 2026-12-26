/* ===== 湖海標本館：大型標本照真實大小展示的獨立大廳 =====
   小屋天花板只有 2.9 公尺，大白鯊、旗魚這類掛不下。這裡照真正海洋博物館的做法：深藍灰的長廳，
   兩側牆上一座座發光的拱形生態窗，一公尺以上的標本照真實長度游在自己的水域前面，走道側是背光說明牌。
   生態窗的背景是遊戲自己的水下場景拍的（tools/hall/make.py）。牆、拱框、地面的明暗在佈展時算好；
   磨石子地用低解析度的鏡面倒影，展品與窗光真的映在地上。
   操作：拖曳轉頭；「◀ ▶」在標本之間移動，鏡頭會走到那一件前面 */
function createTrophyHall(W){
'use strict';
const T=THREE, R=W.renderer, scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.05,200);
scene.background=new T.Color(0x05080b);
const HW=8, HH=8.2, FX=HW-.62;   // 半寬、高、標本中心離走道的距離
let built=false, on=false, len=40, items=[], idx=0, sig='', yaw=0, pitch=0, yawT=0, pitchT=0, camZ=0, camZT=0, camX=0, camXT=0;
const tl=new T.TextureLoader();
const roomG=new T.Group(), fishG=new T.Group(); scene.add(roomG,fishG);
const materials=new Set(), maps=new Set(), solids=new Set();
let revision=0, pending=[], focusTimer, aim=-1, distanceFov=0, retryAt=0;
function owned(m){ materials.add(m); return m; }
function cleanup(){
  // Only free resources owned by the old layout. Cached GLBs and fish maps
  // also serve the cabin / live fish and must survive a collection change.
  for(const root of [roomG,fishG,decoG]){
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.isSprite){maps.add(o.material.map);materials.add(o.material);}
      if(o.isMesh&&!o.userData.hallProp)solids.add(o.geometry);
    });
    root.clear();
  }
  for(const set of [solids,materials,maps]){for(const r of set)r.dispose();set.clear();}
  tagList.length=0;pending.length=0;propGroups.clear();revision++;
}
function texture(path,rx=1,ry=1,srgb=true){
  const t=tl.load(path);maps.add(t);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);
  t.anisotropy=8;if(srgb)t.encoding=T.sRGBEncoding;return t;
}
function box(parts,mat,w,h,d,x,y,z,rz=0){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.z=rz;parts.push(mesh);
}
function batch(parts,root){
  const out=mergeMeshesByMaterial(T,parts);
  for(const m of parts)m.geometry.dispose();
  for(const m of out)root.add(m);
}
/* ---------- 空間 ---------- */
const NAVY=[.034,.050,.064],DIO={blue:[.05,.18,.42],blue2:[.05,.18,.42],reef:[.07,.36,.42],karst:[.07,.32,.28],lily:[.16,.21,.06],deep:[.15,.24,.21]};
const uT={value:0};
function own(g,mat,pos,col,uv,idx,nor){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(col)b.setAttribute('color',new T.Float32BufferAttribute(col,3));if(uv)b.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.setIndex(idx);if(nor)b.computeVertexNormals();const m=new T.Mesh(b,mat);g.add(m);return m;}
const hallTex=(n,srgb=true)=>texture('models/hall/'+n+'.webp',1,1,srgb);
/* 這件標本屬於哪片水域：大洋洄游、礁區、湖裡 */
function waterOf(sp,i){
  if(/^(gwhite|tigershark|marlin|sail|tuna|sunfish|wahoo|bigeye|whale|mahi|barracuda|amberjack|amber)$/.test(sp.id))return i%2?'blue2':'blue';
  if(sp.loc==='sea'||sp.water==='sea'||(sp.spots||[]).some(k=>!/^(dock|lily|wood|deep|moon|ice|cave)$/.test(k)))return i%2?'karst':'reef';if(/^(mermaid|seaking|seahorse)$/.test(sp.id))return 'blue2';return i%2?'deep':'lily';
}
/* 拱窗的形狀：下緣 y0、起拱 ys、拱頂 yt、半寬 a */
const inArch=(d,u,y)=>Math.abs(u)<=d.a&&y>=d.y0&&(y<=d.ys||(u/d.a)**2+((y-d.ys)/(d.yt-d.ys))**2<=1);
function archEdge(d,t){                                                             // t 0..1 沿著邊走一圈（左下→左上→拱→右下→底）
  const side=d.ys-d.y0,arc=Math.PI*.5*(d.a+d.yt-d.ys)*.98,L=2*side+arc+2*d.a;let q=t*L;
  if(q<side)return[-d.a,d.y0+q];q-=side;if(q<arc){const a=Math.PI*(1-q/arc);return[Math.cos(a)*d.a,d.ys+Math.sin(a)*(d.yt-d.ys)];}q-=arc;if(q<side)return[d.a,d.ys-q];q-=side;return[d.a-q,d.y0];
}
/* 一段牆（z0..z1），中間可以有一座拱窗。明暗：天花板洗牆光、窗口溢出來的水光、牆腳變暗 */
function wallBay(side,z0,z1,d,out){
  const zc=d?d.z:(z0+z1)/2,x=side*HW,glow=items.filter(t=>t.side===side&&t.arch.z+t.arch.a>z0-5&&t.arch.z-t.arch.a<z1+5).map(t=>t.arch);
  // 每一扇窗的水光都照到旁邊的牆：全部加起來算，段與段之間才不會有接縫
  const shade=(z,y)=>{const top=Math.exp(-(HH-y)*.75)*1.35,foot=1-.55*Math.exp(-y*2.2),o=NAVY.map(v=>v*(1.25+2.3*top));
    for(const w of glow){const u=Math.max(0,Math.abs(z-w.z)-w.a),v=y<w.y0?w.y0-y:Math.max(0,y-w.ys-(u>0?.3:1)*(w.yt-w.ys)),g=Math.exp(-Math.hypot(u,v)*1.05)*.34,q=DIO[w.key];o[0]+=q[0]*g;o[1]+=q[1]*g;o[2]+=q[2]*g;}
    return o.map(v=>v*foot);};
  const put=(z,y)=>{out.p.push(x,y,z);out.c.push(...shade(z,y));out.u.push(z/2.6,y/2.6);return out.p.length/3-1;};
  if(!d){const nx=Math.max(1,Math.ceil((z1-z0)/.6)),ny=12,b=out.p.length/3;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)put(z0+(z1-z0)*i/nx,HH*j/ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=b+j*(nx+1)+i;side<0?out.i.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2):out.i.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}return;}
  // 從拱窗中心往外放射：內圈貼著拱邊，外圈貼著牆面矩形的邊
  const cy=(d.y0+d.yt)*.5,N=[],rect=(c,s)=>{const tz=c>0?(z1-zc)/c:c<0?(z0-zc)/c:1e9,ty=s>0?(HH-cy)/s:s<0?-cy/s:1e9;return Math.min(tz,ty);};
  for(let i=0;i<72;i++)N.push(i/72*2*Math.PI);for(const [z,y] of [[z0,0],[z1,0],[z0,HH],[z1,HH],[zc-d.a,d.y0],[zc+d.a,d.y0]])N.push((Math.atan2(y-cy,z-zc)+2*Math.PI)%(2*Math.PI));N.sort((a,b)=>a-b);
  const R_=6,b=out.p.length/3;for(const a of N){const c=Math.cos(a),s=Math.sin(a),far=rect(c,s);let lo=0,hi=far;for(let k=0;k<26;k++){const m=(lo+hi)/2;inArch(d,c*m,cy+s*m)?lo=m:hi=m;}for(let r=0;r<=R_;r++){const q=lo+(far-lo)*Math.pow(r/R_,1.6);put(zc+c*q,cy+s*q);}}
  for(let i=0;i<N.length;i++){const n=(i+1)%N.length;for(let r=0;r<R_;r++){const p0=b+i*(R_+1)+r,p1=p0+1,q0=b+n*(R_+1)+r,q1=q0+1;side>0?out.i.push(p0,p1,q0,q0,p1,q1):out.i.push(p0,q0,p1,q0,q1,p1);}}
}
/* 窗框、窗洞側面、彎曲的背景、沙地 */
function diorama(side,d,frame,reveal,back,sand){
  const x=side*HW,N=64,P=[];for(let i=0;i<=N;i++)P.push(archEdge(d,i/N));const col=DIO[d.key],deep=.42;
  const quad=(o,a,b,c,e,flip)=>{const n=o.p.length/3;for(const q of[a,b,c,e]){o.p.push(...q[0]);o.c&&o.c.push(...q[1]);o.u&&o.u.push(...(q[2]||[0,0]));}flip?o.i.push(n,n+1,n+2,n,n+2,n+3):o.i.push(n,n+2,n+1,n,n+3,n+2);};
  const cy=(d.y0+d.yt)*.5,off=([u,y],w)=>{const l=Math.hypot(u/d.a,(y-cy)/(d.yt-cy))||1,nx=u/d.a/l,ny=(y-cy)/(d.yt-cy)/l,m=Math.hypot(nx,ny)||1;return[u+nx/m*w,y+ny/m*w];};
  for(let i=0;i<N;i++){const a=P[i],b=P[i+1],A=off(a,.10),B=off(b,.10);
    quad(frame,[[x-side*.05,a[1],d.z+a[0]]],[[x-side*.05,b[1],d.z+b[0]]],[[x-side*.05,B[1],d.z+B[0]]],[[x-side*.05,A[1],d.z+A[0]]],side<0);
    quad(frame,[[x-side*.05,A[1],d.z+A[0]]],[[x-side*.05,B[1],d.z+B[0]]],[[x,B[1],d.z+B[0]]],[[x,A[1],d.z+A[0]]],side<0);
    const l=y=>.35+.65*Math.max(0,Math.min(1,(y-d.y0)/(d.yt-d.y0))),k=(y,e)=>col.map(v=>v*l(y)*e);
    quad(reveal,[[x-side*.05,a[1],d.z+a[0]],k(a[1],.40)],[[x-side*.05,b[1],d.z+b[0]],k(b[1],.40)],[[x+side*deep,b[1],d.z+b[0]],k(b[1],1.15)],[[x+side*deep,a[1],d.z+a[0]],k(a[1],1.15)],side>0);}
  // 背景是一片彎的：越往兩側越靠近玻璃，看起來有縱深
  const M=26,H=12,w=d.a*1.02,h=d.yt+1.15-d.y0,ratio=Math.min(1,2*w/(h*1.94)),vr=Math.min(1,h*1.94/(2*w));
  for(let i=0;i<M;i++)for(let j=0;j<H;j++){const f=(i,j)=>{const q=i/M*2-1,v=j/H,z=d.z+w*Math.sin(q*Math.PI/2)*.999,e=x+side*(deep+1.25*Math.cos(q*Math.PI/2)),edge=1-.55*Math.pow(Math.abs(q),4),g=1.32*edge*(1-.42*Math.pow(1-v,3));return[[e,d.y0+h*v,z],[g,g,g],[.5+(side>0?1:-1)*q*.5*ratio,(1-vr)*.35+v*vr]];};quad(back[d.key],f(i,j),f(i+1,j),f(i+1,j+1),f(i,j+1),side>0);}
  for(let i=0;i<M;i++){const f=(i,k)=>{const q=i/M*2-1,z=d.z+w*Math.sin(q*Math.PI/2)*.999,e=x+side*((deep+1.25*Math.cos(q*Math.PI/2))*k-.04*(1-k)),g=k?1:.62;return[[e,d.y0+.02+.10*k*k,z],col.map(v=>(.95+v*2.2)*g),[z/1.3,e/1.3]];};quad(sand,f(i,0),f(i+1,0),f(i+1,.5),f(i,.5),side>0);quad(sand,f(i,.5),f(i+1,.5),f(i+1,1),f(i,1),side>0);}
}
/* 天花板中央的水光天窗：兩層焦散光紋慢慢漂 */
function skylight(L,mid){
  const map=texture('models/wonders/tex/caustic.webp',1,1,false);
  const m=owned(new T.ShaderMaterial({uniforms:{t:uT,map:{value:map},k:{value:1}},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:'uniform sampler2D map;uniform float t,k;varying vec3 w;void main(){vec2 p=w.xz;float a=texture2D(map,p*.16+vec2(t*.012,t*.008)).r,b=texture2D(map,mat2(.8,.6,-.6,.8)*p*.13-vec2(t*.010,-t*.011)).r;float c=min(a,b);float edge=1.-smoothstep(1.15,1.58,abs(w.x));float rib=smoothstep(.03,.07,abs(fract(w.z/3.)-.5)*3.);vec3 col=mix(vec3(.10,.30,.40),vec3(.62,.92,1.),c*c*1.9)*(.55+.6*edge)*(.25+.75*rib)*k;gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));
  const g=new T.PlaneGeometry(3.2,L-4);g.rotateX(Math.PI/2);const q=new T.Mesh(g,m);q.position.set(0,HH-.30,mid);roomG.add(q);glowSets.push(m.uniforms.k);
}
const glowSets=[];
/* 地面倒影：把鏡頭鏡射到地板下，用小張貼圖畫一次 */
let mirror=null,floorMat=null;const mCam=new T.PerspectiveCamera(),mMat=new T.Matrix4(),mSize=new T.Vector2();
function buildRoom(){
  const L=len+8,mid=2-len/2,z1=6,z0=-len-2;glowSets.length=0;
  const wallM=owned(new T.MeshBasicMaterial({map:hallTex('wall'),vertexColors:true})),frameM=owned(new T.MeshStandardMaterial({color:0x8a7552,roughness:.34,metalness:.86,side:T.DoubleSide})),
    revealM=owned(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})),steel=owned(new T.MeshStandardMaterial({color:0x2b3136,roughness:.42,metalness:.72})),dark=owned(new T.MeshStandardMaterial({color:0x14191d,roughness:.8})),
    strip=owned(new T.MeshBasicMaterial({color:new T.Color(.95,1.25,1.35)}));
  const bag=()=>({p:[],c:[],u:[],i:[]}),wall=bag(),frame={p:[],i:[]},reveal={p:[],c:[],i:[]},sand=bag(),back={};
  for(const side of[-1,1]){
    const row=items.filter(t=>t.side===side).sort((a,b)=>b.z-a.z);let from=z1;
    row.forEach((it,i)=>{const next=row[i+1],to=next?(it.z-it.rec.L/2+next.z+next.rec.L/2)/2:z0;const d=it.arch;if(i===0){const a=Math.min(z1-.1,it.z+d.a+.75);if(from-a>.4){wallBay(side,a,from,null,wall);from=a;}}
      const lo=next?to:Math.max(z0,it.z-d.a-.75);back[d.key]=back[d.key]||bag();wallBay(side,lo,from,d,wall);diorama(side,d,frame,reveal,back,sand);from=lo;});
    if(from-z0>.05)wallBay(side,z0,from,null,wall);
  }
  // 兩端的牆
  for(const [z,dir] of[[z1,-1],[z0,1]]){const nx=20,ny=12,b=wall.p.length/3;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=-HW+2*HW*i/nx,y=HH*j/ny,top=Math.exp(-(HH-y)*.75)*1.35,g=z===z0?Math.exp(-Math.max(0,Math.hypot(x,y-3.6)-2.5)*1.1):0,wash=z===z1?Math.exp(-((y-4.3)**2)*.5-x*x*.05)*1.7:0;wall.p.push(x,y,z);wall.c.push(...NAVY.map((v,k)=>(v*(1.25+2.3*top+wash)+DIO.blue[k]*g*.6)*(1-.55*Math.exp(-y*2.2))));wall.u.push(x/2.6,y/2.6);}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=b+j*(nx+1)+i;dir<0?wall.i.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2):wall.i.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}}
  own(roomG,wallM,wall.p,wall.c,wall.u,wall.i);
  if(frame.p.length)own(roomG,frameM,frame.p,null,null,frame.i,true);if(reveal.p.length)own(roomG,revealM,reveal.p,reveal.c,null,reveal.i);
  const water=m=>{m.onBeforeCompile=q=>{q.uniforms.uT=uT;q.fragmentShader='uniform float uT;\n'+q.fragmentShader.replace('#include <map_fragment>','vec2 dq=vUv+vec2(sin(vUv.y*23.+uT*.9)*.0022,cos(vUv.x*19.+uT*.7)*.0018)*smoothstep(0.,.5,vUv.y);vec4 texelColor=mapTexelToLinear(texture2D(map,dq));diffuseColor*=texelColor;');};return m;};
  for(const k in back)own(roomG,water(owned(new T.MeshBasicMaterial({map:hallTex('dio_'+k),vertexColors:true}))),back[k].p,back[k].c,back[k].u,back[k].i);
  if(sand.p.length)own(roomG,owned(new T.MeshBasicMaterial({map:texture('models/home/coral_gravel_Diffuse.jpg',1,1),vertexColors:true})),sand.p,sand.c,sand.u,sand.i);
  // 盡頭：一扇圓形大窗
  {const m=water(owned(new T.MeshBasicMaterial({map:hallTex('dio_blue2'),color:new T.Color(1.35,1.35,1.35)}))),g=new T.CircleGeometry(2.45,64);g.attributes.uv.array.forEach((v,i,a)=>{if(i%2===0)a[i]=.5+(v-.5)*.52;});const q=new T.Mesh(g,m);q.position.set(0,3.6,z0+.03);roomG.add(q);const r=new T.Mesh(new T.TorusGeometry(2.5,.085,14,80),frameM);r.position.set(0,3.6,z0+.06);roomG.add(r);}
  const parts=[];
  // 天花板、鋼樑、軌道
  {const m=owned(new T.MeshBasicMaterial({color:new T.Color(.012,.017,.021)})),g=new T.PlaneGeometry(2*HW,L);g.rotateX(Math.PI/2);const q=new T.Mesh(g,m);q.position.set(0,HH,mid);roomG.add(q);}
  skylight(L,mid);for(const x of[-1.68,1.68]){box(parts,steel,.12,.34,L-4,x,HH-.24,mid);box(parts,strip,.02,.05,L-4,x-Math.sign(x)*.07,HH-.36,mid);}
  for(let z=3;z>z0;z-=6)box(parts,dark,2*HW,.30,.22,0,HH-.18,z);
  for(const x of[-(HW-2.6),HW-2.6])box(parts,steel,.05,.05,L-3,x,HH-.62,mid);
  // 走道兩側的導覽光帶、牆腳線、展品前的矮欄杆
  for(const x of[-2.55,2.55])box(parts,strip,.035,.012,L-3,x,.007,mid);
  for(const s of[-1,1]){box(parts,dark,.06,.16,L,s*(HW-.03),.08,mid);const row=items.filter(t=>t.side===s);
    for(const it of row){const a=it.arch.a+.25,x=s*(HW-1.72);for(const y of[.62,.34])box(parts,steel,.035,.035,2*a,x,y,it.z);const n=Math.max(1,Math.round(2*a/1.5));for(let i=0;i<=n;i++){const z=it.z-a+2*a*i/n;box(parts,steel,.045,.64,.045,x,.32,z);box(parts,dark,.16,.02,.16,x,.01,z);}}}
  spots(parts,dark,strip);batch(parts,roomG);floor(L,mid);title(z1);wallChart(z1);contacts();buildEnv();
}
/* 軌道聚光燈：每件標本兩盞，燈頭真的對著標本，光束淡淡的一層 */
let beamMat=null;
function spots(parts,dark,strip){
  const p=[],c=[],idx=[];
  for(const it of items)for(const s of[-1,1]){
    const from=new T.Vector3(it.side*(HW-2.6),HH-.78,it.z+s*Math.min(1.5,it.rec.L*.30)),to=new T.Vector3(it.side*FX,(it.arch.y0+it.arch.yt)*.5,it.z+s*it.rec.L*.18),dir=to.clone().sub(from),L=dir.length();dir.normalize();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,-1,0),dir),can=new T.Mesh(new T.CylinderGeometry(.075,.085,.24,18),dark);can.position.copy(from);can.quaternion.copy(q);parts.push(can);const lens=new T.Mesh(new T.CylinderGeometry(.062,.062,.012,18),strip);lens.position.copy(from).addScaledVector(dir,.125);lens.quaternion.copy(q);parts.push(lens);
    const b=p.length/3,N=20,X=new T.Vector3(1,0,0).applyQuaternion(q),Z=new T.Vector3(0,0,1).applyQuaternion(q);for(const [t,r,a] of[[.14,.06,.11],[L*.45,.42,.045],[L*.98,.95,0]])for(let i=0;i<=N;i++){const w=i/N*Math.PI*2,v=from.clone().addScaledVector(dir,t).addScaledVector(X,Math.cos(w)*r).addScaledVector(Z,Math.sin(w)*r);p.push(v.x,v.y,v.z);c.push(a,a*.93,a*.80);}
    for(let k=0;k<2;k++)for(let i=0;i<N;i++){const a=b+k*(N+1)+i;idx.push(a,a+1,a+N+1,a+1,a+N+2,a+N+1);}
  }
  if(!p.length)return;
  // 光束中間亮、邊緣淡掉：看的方向越貼著圓錐的邊越透明
  beamMat=owned(new T.ShaderMaterial({uniforms:{k:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,vertexShader:'attribute vec3 color;varying vec3 c,n,v;void main(){c=color;vec4 w=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=-w.xyz;gl_Position=projectionMatrix*w;}',
    fragmentShader:'uniform float k;varying vec3 c,n,v;void main(){float e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*k*e*e*e*.62,1.);}'}));own(roomG,beamMat,p,c,null,idx,true).renderOrder=3;glowSets.push(beamMat.uniforms.k);
}
/* 館名 */
/* 端牆的大海圖（tools/hall/chart.py）：海岸線就是遊戲真正的外海 */
function wallChart(z){
  const w=5.3,h=w*704/1792,y=2.16,tx=hallTex('chart');tx.anisotropy=8;const face=owned(new T.MeshBasicMaterial({map:tx,vertexColors:true})),g=new T.PlaneGeometry(w,h,24,10),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){const k=.50+.50*Math.exp(-((p.getX(i)/w)**2)*2.2)*(.72+.42*(p.getY(i)/h+.5));c.push(k*1.02,k*.96,k*.86);}g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const m=new T.Mesh(g,face);m.rotation.y=Math.PI;m.position.set(0,y,z-.055);roomG.add(m);
  const wood=owned(new T.MeshStandardMaterial({color:0x2a1710,roughness:.42})),brass=owned(new T.MeshStandardMaterial({color:0xa9844a,roughness:.32,metalness:.85})),glow=owned(new T.MeshBasicMaterial({color:new T.Color(2.,1.75,1.35)})),put=(x,yy,sx,sy,sz,q,dz)=>{const b=new T.Mesh(new T.BoxGeometry(sx,sy,sz),q);b.position.set(x,yy,z-dz);roomG.add(b);};
  for(const s of[-1,1]){put(s*(w/2+.055),y,.11,h+.22,.07,wood,.036);put(0,y+s*(h/2+.055),w,.11,.07,wood,.036);put(s*(w/2+.004),y,.010,h,.075,brass,.040);put(0,y+s*(h/2+.004),w,.010,.075,brass,.040);}
  put(0,y+h/2+.30,1.9,.045,.07,brass,.30);put(0,y+h/2+.276,1.8,.006,.045,glow,.30);for(const s of[-1,1])put(s*.6,y+h/2+.30,.02,.02,.28,brass,.15);
}
function title(z){const t=hallTex('title'),m=owned(new T.MeshBasicMaterial({map:t,transparent:true,color:new T.Color(1.1,1.04,.90),depthWrite:false})),q=new T.Mesh(new T.PlaneGeometry(6.4,1.875),m);q.rotation.y=Math.PI;q.position.set(0,4.35,z-.03);roomG.add(q);}
/* 磨石子地：底色、窗光映在地上的光暈都先算好，再疊上真的倒影（越斜看越清楚） */
function floor(L,mid){
  const nx=48,nz=Math.min(420,Math.ceil(L*3)),p=[],c=[],u=[],idx=[],zt=mid+L/2;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=-HW+2*HW*i/nx,z=zt-L*j/nz;let r=.62,g=.68,b=.74;const sky=Math.exp(-x*x*.16)*.85;r+=sky*.62;g+=sky*.95;b+=sky*1.05;
    for(const it of items){const d=it.arch,dz=Math.max(0,Math.abs(z-it.z)-d.a*.8),dx=HW-x*it.side;if(dz>4||dx>9)continue;const k=Math.exp(-dz*dz*.6-dx*.42)*1.9,q=DIO[d.key];r+=q[0]*k*4;g+=q[1]*k*4;b+=q[2]*k*4;const sp=Math.exp(-((x-it.side*(HW-2.5))**2)*.5-(z-it.z)**2/(.6+it.rec.L*it.rec.L*.09))*1.15;r+=sp;g+=sp*.94;b+=sp*.82;}
    const e=Math.min(HW-Math.abs(x),zt-z,z-(zt-L)),k=1-.6*Math.exp(-Math.max(0,e)*2.4);p.push(x,0,z);c.push(r*k,g*k,b*k);u.push(x/2.4,z/2.4);}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;idx.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}
  floorMat=owned(new T.MeshBasicMaterial({map:hallTex('floor'),vertexColors:true}));mirrorU.uOn.value=0;
  floorMat.onBeforeCompile=q=>{Object.assign(q.uniforms,mirrorU);q.vertexShader='uniform mat4 uMat;varying vec4 vR;varying vec3 vP;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;vR=uMat*vec4(vP,1.);');
    q.fragmentShader='uniform sampler2D uRef;uniform float uOn;varying vec4 vR;varying vec3 vP;\n'+q.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat grain=texelColor.g;').replace('#include <dithering_fragment>',`#include <dithering_fragment>
      if(uOn>.5){vec2 p=vR.xy/vR.w;vec3 v=normalize(cameraPosition-vP);float d=length(cameraPosition-vP),s=.0025+.0065*smoothstep(1.,14.,d);
        vec3 r=texture2D(uRef,p).rgb*.28+.18*(texture2D(uRef,p+vec2(0.,s)).rgb+texture2D(uRef,p-vec2(0.,s)).rgb)+.10*(texture2D(uRef,p+vec2(s*.6,s*2.1)).rgb+texture2D(uRef,p+vec2(-s*.6,-s*2.1)).rgb)+.08*(texture2D(uRef,p+vec2(-s,s*3.2)).rgb+texture2D(uRef,p+vec2(s,-s*3.2)).rgb);
        float f=.10+.62*pow(1.-max(v.y,0.),3.2);gl_FragColor.rgb+=r*r*f*(.80+grain*1.6)*.95+r*f*.18;}`);};
  own(roomG,floorMat,p,c,u,idx);
}
const mirrorU={uRef:{value:null},uMat:{value:mMat},uOn:{value:0}};
function drawMirror(){
  mirrorU.uOn.value=0;if(!floorMat||window.__GFX==='low'||!R.capabilities.isWebGL2)return;const f=roomG.children.find(o=>o.material===floorMat);if(!f)return;
  R.getSize(mSize);const k=window.__GFX==='high'?.5:.36,w=Math.max(64,Math.round(mSize.x*k)),h=Math.max(64,Math.round(mSize.y*k));if(!mirror)mirror=new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding});if(mirror.width!==w||mirror.height!==h)mirror.setSize(w,h);
  cam.updateMatrixWorld(true);mCam.projectionMatrix.copy(cam.projectionMatrix);mCam.matrixAutoUpdate=false;
  // 鏡射：把世界上下翻過來看，再把投影左右補回來，三角形正反面才不會顛倒
  mCam.matrixWorld.copy(cam.matrixWorld).premultiply(FLIP).multiply(FLIPX);mCam.matrixWorldInverse.copy(mCam.matrixWorld).invert();mCam.matrix.copy(mCam.matrixWorld);mCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  mMat.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
  const prev=R.getRenderTarget(),auto=R.shadowMap&&R.shadowMap.autoUpdate;f.visible=false;try{R.setRenderTarget(mirror);R.clear&&R.clear();R.render(scene,mCam);mirrorU.uRef.value=mirror.texture;mirrorU.uOn.value=1;}catch(e){mirrorU.uOn.value=0;}finally{f.visible=true;R.setRenderTarget(prev);if(R.shadowMap)R.shadowMap.autoUpdate=auto;}
}
const FLIP=new T.Matrix4().makeScale(1,-1,1),FLIPX=new T.Matrix4().makeScale(1,-1,1);
/* 給標本反光用的環境：暗室、兩側一排發亮的窗、上方一條天窗 */
let envRT=null;
function buildEnv(){
  if(envRT||!T.PMREMGenerator)return;const was=R.asyncShaders;try{R.asyncShaders=false;const s=new T.Scene(),box_=(w,h,d,x,y,z,c)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(...c),side:T.DoubleSide}));m.position.set(x,y,z);s.add(m);};
    box_(18,9,40,0,3,0,[.020,.028,.034]);box_(3,.1,38,0,7,0,[.75,1.15,1.35]);for(let z=-16;z<=16;z+=5.4)for(const x of[-8,8])box_(.1,3.8,3.6,x,2.8,z,[.10,.42,.62]);for(let z=-14;z<=14;z+=4)for(const x of[-5,5])box_(.7,.1,.7,x,7,z,[9,8.2,6.6]);box_(18,.1,40,0,-1.4,0,[.05,.06,.065]);
    const g=new T.PMREMGenerator(R);envRT=g.fromScene(s,.02);g.dispose();s.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}catch(e){envRT=null;}finally{R.asyncShaders=was;}
  scene.environment=envRT?envRT.texture:null;
}
// 展品燈：左右各一盞暖白主燈從走道上方打向標本，底下是地面與水窗的反光
const hemiL=new T.HemisphereLight(0x9cc3d6,0x34423f,.52),ambL=new T.AmbientLight(0xb8d2e0,.10);
const key=new T.DirectionalLight(0xfff0da,1.18),fill=new T.DirectionalLight(0xfff0da,1.18);
key.position.set(6,7.5,2);fill.position.set(-6,7.5,-2);scene.add(hemiL,ambL,key,fill);
let cable,ferrule;
/* 說明牌：背光的霧面玻璃，中文名、學名、尺寸、一句介紹 */
function plate(sp,rec){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=400;const g=cv.getContext('2d'),q=g.createLinearGradient(0,0,0,400);q.addColorStop(0,'#f4f1e6');q.addColorStop(1,'#dfe2da');g.fillStyle=q;g.fillRect(0,0,1024,400);
  g.fillStyle='#1b3a4a';g.fillRect(0,0,18,400);g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle='#14242c';g.font='700 76px "Noto Serif TC","Noto Serif CJK TC",serif';g.fillText(sp.name||sp.id,56,104);
  g.font='italic 34px Georgia,serif';g.fillStyle='#4a6470';g.fillText(String(sp.sci||'').replace(/（.*?）/g,''),58,156);
  g.font='700 42px "Noto Sans TC",sans-serif';g.fillStyle='#8a5a1c';g.fillText('體長 '+CatchRecords.length(rec.L)+'　體重 '+(rec.w>=100?Math.round(rec.w).toLocaleString()+' kg':CatchRecords.weight(rec.w,1)),58,226);
  g.font='400 30px "Noto Sans TC",sans-serif';g.fillStyle='#33464e';let line='',y=284,n=0;for(const ch of String(sp.desc||'')){const w=g.measureText?.(line+ch)?.width||0;if(w>890){g.fillText(line+(n?'…':''),58,y);line='';y+=44;if(++n>1)break;}line+=ch;}if(n<2)g.fillText(line,58,y);
  const t=new T.CanvasTexture(cv);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;
}
const decoG=new T.Group(); scene.add(decoG); const GL=T.GLTFLoader?new T.GLTFLoader():null, mcache={};
const TAGS={sofa:'坐下',seat:'坐下',shelf:'翻手記',chest:'打開寶箱',light:'開關燈'};
/* 互動提示：走近才淡淡浮現的小標籤，不蓋住畫面 */
function tagSprite(t){const cv=document.createElement('canvas');cv.width=256;cv.height=80;const g=cv.getContext('2d'),r=38;g.fillStyle='rgba(9,18,24,.70)';g.beginPath();g.moveTo(r,3);g.arcTo(253,3,253,77,r);g.arcTo(253,77,3,77,r);g.arcTo(3,77,3,3,r);g.arcTo(3,3,253,3,r);g.fill();g.strokeStyle='rgba(168,216,224,.42)';g.lineWidth=2;g.stroke();
  g.fillStyle='#e6f2f0';g.font='600 34px "Noto Sans TC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,42);const tx=new T.CanvasTexture(cv);tx.encoding=T.sRGBEncoding;const sp=new T.Sprite(new T.SpriteMaterial({map:tx,depthTest:false,transparent:true,opacity:0}));sp.scale.set(.42,.131,1);sp.renderOrder=10;return sp;}
// Instancing in Three r128 needs a per-copy bounds test. Never replace ray
// targets or alpha-blended glass, and upload matrices only as visibility changes.
const propGroups=new Map(),visibleSet=new T.Frustum(),vp=new T.Matrix4();
function groupProp(o){
  o.updateMatrixWorld(true);
  o.traverse(m=>{
    if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||Array.isArray(m.material)||m.material.transparent)return;
    const geom=m.geometry,k=geom.uuid+'@'+m.material.uuid;
    let set=propGroups.get(k);
    if(!set){set={members:[],group:null};propGroups.set(k,set);}
    if(!geom.boundingSphere)geom.computeBoundingSphere();
    set.members.push({mesh:m,show:false,sphere:geom.boundingSphere.clone().applyMatrix4(m.matrixWorld)});
  });
}
function drawProps(){
  cam.updateMatrixWorld(true);
  visibleSet.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const set of propGroups.values()){
    const a=set.members;
    if(a.length<2)continue;
    let changed=false;
    if(!set.group||set.group.instanceMatrix.count<a.length){
      if(set.group){roomG.remove(set.group);set.group.dispose();}
      const src=a[0].mesh;
      const im=set.group=new T.InstancedMesh(src.geometry,src.material,a.length);
      im.userData.hallProp=true;im.frustumCulled=false;im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      roomG.add(im);changed=true;
      for(const p of a)p.mesh.visible=false;
    }
    for(const p of a){
      const show=visibleSet.intersectsSphere(p.sphere);
      if(show!==p.show){changed=true;p.show=show;}
    }
    if(changed){
      let count=0;
      for(const p of a)if(p.show)set.group.setMatrixAt(count++,p.mesh.matrixWorld);
      set.group.instanceMatrix.needsUpdate=true;set.group.count=count;set.group.visible=count>0;
    }
  }
}
function contacts(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,.90],[.39,.80],[.51,.46],[.72,.14],[1,0]])g.addColorStop(r,'rgba(0,3,6,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const shadow=new T.CanvasTexture(canvas);maps.add(shadow);
  const mat=owned(new T.MeshBasicMaterial({map:shadow,color:0x000305,transparent:true,depthWrite:false})),patches=[];
  function pad(x,z,w,d){const p=new T.Mesh(new T.PlaneGeometry(w,d),mat);p.rotation.x=-Math.PI/2;p.position.set(x,.016,z);patches.push(p);}
  for(const it of items)pad(it.side*(HW-2.35),it.z,1.0,1.7);
  for(const side of [-1,1]){pad(side*3.4,1,1.7,1.7);pad(side*1.32,3.35,.95,.95);pad(side*(HW-.74),2.2,1.35,1.35);pad(side*(HW-.45),4.5,1,2.9);}
  pad(0,4.6,4,2.1);pad(0,3.22,1.9,1.25);pad(1.62,4.75,.8,.8);pad(0,-len-1.1,2.4,1.9);
  batch(patches,roomG);
}
function safeUV(m){
  // Atlas islands are disjoint. With multisample AA a pixel centre can
  // land *outside* the triangle, extrapolating into the next tile.
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    for(const stage of ['vertex','fragment']){
      const name='uv_pars_'+stage;
      shader[stage+'Shader']=shader[stage+'Shader'].replace('#include <'+name+'>',
        T.ShaderChunk[name].replace('varying vec2 vUv;', 'centroid varying vec2 vUv;'));
    }
  };
  m.customProgramCacheKey=()=>key+'-centroid';
}
/* 休息區的館舍家具（tools/hall/lounge.py）：頂點顏色是漆色，alpha 是自己的遮蔽；展示櫃與標本茶几裡有燈，標本自己會亮一點 */
let loungeSet=null;
function loungeMats(){
  if(loungeSet&&loungeSet.rev===revision)return loungeSet;const M={rev:revision},H=n=>texture('models/house/tex/'+n+'.webp',1,1,true),rose=H('rose'),hide=H('leather'),conch=texture('models/wonders/relic/lambis.webp',1,1,true);
  const std=(key,lit,o,grey)=>{const m=owned(new T.MeshStandardMaterial(Object.assign({vertexColors:true,metalness:0,roughness:.6,envMapIntensity:.85,color:new T.Color(1.4,1.4,1.4)},o)));m.name='lounge-'+key;
    m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <color_fragment>',(grey?'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.34)))*vec3('+grey+');\n':'')+'#include <color_fragment>\n#ifdef USE_COLOR_ALPHA\ndiffuseColor.rgb*=mix(.16,1.,vColor.a);diffuseColor.a=opacity;\n#endif').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.80)*'+lit.toFixed(2)+';');};
    m.customProgramCacheKey=()=>'lounge-'+key+lit+(grey||'');return m;};
  const clear=owned(new T.MeshStandardMaterial({color:0xcfe6e4,transparent:true,opacity:.10,roughness:.04,metalness:0,envMapIntensity:2.2,depthWrite:false,side:T.DoubleSide})),edge=owned(new T.MeshBasicMaterial({color:new T.Color(.22,.62,.58)})),strip=owned(new T.MeshBasicMaterial({color:new T.Color(2.1,1.85,1.45)}));
  for(const [set,k] of[['room',0],['case',.62],['table',.05]])M[set]={rose:std('rose',0,{map:rose,roughness:.40}),leather:std('leather',0,{map:hide,roughness:.46},'.42,1.02,1.10'),steel:std('steel',k*.35,{roughness:.30,metalness:.88}),plain:std('plain',k,{roughness:.62}),paper:std('paper',k,{roughness:.95}),sand:std('sand',k,{roughness:1,color:new T.Color(.86,.80,.68)}),
    coral:std('coral',k,{roughness:.86}),shell2:std('shell2',k,{roughness:.44}),shell:std('shell',k,{map:conch,roughness:.42}),fluid:std('fluid',k,{roughness:.1,transparent:true,opacity:.34,depthWrite:false}),glass:clear,edge,strip};
  return loungeSet=M;
}
const tagList=[];
function deco(name,x,y,z,ry,width,use){ if(!GL) return; const rev=revision;const go=g=>{ if(rev!==revision||!g)return; const o=g.scene.clone(true); if(use) o.userData.use=use; if(/^lounge_/.test(name)){const Q=loungeMats()[name==='lounge_case'?'case':name==='lounge_table'?'table':'room'];o.traverse(m=>{if(m.isMesh){m.material=Q[m.name.replace(/[._]\d+$/,'')]||Q[m.material&&m.material.name]||Q.plain;if(/glass|fluid/.test(m.name))m.renderOrder=3;}});} o.traverse(m=>{ if(m.isMesh){ m.userData.hallProp=true; m.frustumCulled=!m.isSkinnedMesh; if(m.material&&m.material.map) m.material.map.anisotropy=8; } });
    o.rotation.y=ry||0; o.updateMatrixWorld(true); let b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); o.scale.setScalar(width/Math.max(.01,Math.max(sz.x,sz.z))); o.updateMatrixWorld(true); b.setFromObject(o);
    o.position.set(x-(b.min.x+b.max.x)/2,y-b.min.y,z-(b.min.z+b.max.z)/2); decoG.add(o);
    if(!use)groupProp(o);
    if(use&&TAGS[use]&&!(use==='light'&&name!=='vintage_oil_lamp')&&!(use==='seat'&&x>0)){ const t=tagSprite(TAGS[use]); t.position.set(x,y+(b.max.y-b.min.y)+.35,z); t.userData.ph=Math.random()*6; t.userData.use=use; t.userData.target=o; decoG.add(t); tagList.push(t); } };
  if(mcache[name]) mcache[name].then(go); else { mcache[name]=new Promise(r=>GL.load((/^lounge_/.test(name)?'models/hall/':'models/home/')+name+'.glb',r,undefined,()=>{delete mcache[name];r(null);})); mcache[name].then(go); } }
/* 大廳的擺設：入口是沙發休息區、書櫃與兩座青銅像；玩家收藏的照片掛在入口兩側，有畫燈 */
function plinth(x,z,r,h){const m=owned(new T.MeshStandardMaterial({color:0x0c1013,roughness:.4,metalness:.25})),o=new T.Mesh(new T.CylinderGeometry(r,r*1.06,h,40),m);o.position.set(x,h/2,z);roomG.add(o);}
function furnish(){ while(decoG.children.length) decoG.remove(decoG.children[0]); tagList.length=0;
  deco('lounge_sofa',0,0,4.6,Math.PI,2.24,'sofa'); deco('lounge_table',0,0,3.22,0,1.24); deco('lounge_stool',-1.32,0,3.35,.4,.5,'seat'); deco('lounge_stool',1.32,0,3.35,-.4,.5,'seat');
  deco('lounge_case',-HW+.29,0,4.5,Math.PI/2,1.65,'shelf'); deco('lounge_case',HW-.29,0,4.5,-Math.PI/2,1.65,'shelf');
  deco('potted_plant_01',-HW+.7,0,2.2,0,.7); deco('potted_plant_01',HW-.7,0,2.2,0,.7);
  plinth(0,-len-1.1,.86,.42);deco('treasure_chest',0,.42,-len-1.1,0,1.2,'chest');
  plinth(-3.4,1.0,.62,.86);deco('bronze_whale_statue',-3.4,.86,1.0,Math.PI/2,1.0);plinth(3.4,1.0,.62,.86);deco('bronze_shark_statue',3.4,.86,1.0,-Math.PI/2,.98);
  deco('lounge_side',1.62,0,4.75,0,.49); deco('vintage_oil_lamp',1.62,.572,4.75,0,.20,'light');
  const S=window.__SAVE||{}, pics=(S.merGift||[]).map(f=>'media/mergift/'+f); const fallback=['env_dawn_full.jpg','env_day_full.jpg','env_night_full.jpg'];
  const frameM=owned(new T.MeshStandardMaterial({color:0x15100b,roughness:.4,metalness:.3})),glowM=owned(new T.MeshBasicMaterial({color:new T.Color(1.5,1.25,.9)}));
  for(let k=0;k<4;k++){const side=k%2?1:-1,z=2.9-Math.floor(k/2)*1.75,src=pics[k]||fallback[k%3],sq=!!pics[k],w=sq?1.05:1.5,h=sq?1.05:.78;
    const fr=new T.Mesh(new T.BoxGeometry(.05,h+.12,w+.12),frameM);fr.position.set(side*(HW-.03),2.05,z);decoG.add(fr);
    const tx=texture(src),pic=new T.Mesh(new T.PlaneGeometry(w,h),owned(new T.MeshBasicMaterial({map:tx,color:new T.Color(.86,.84,.80)})));pic.rotation.y=-side*Math.PI/2;pic.position.set(side*(HW-.06),2.05,z);decoG.add(pic);
    const l=new T.Mesh(new T.BoxGeometry(.05,.03,w*.55),glowM);l.position.set(side*(HW-.16),2.05+h/2+.17,z);decoG.add(l);}
}
/* 依存檔的標本清單排版：一公尺以上的標本照真實長度，左右交錯 */
function layout(){ const S=window.__SAVE||{}, list=((S.home&&S.home.mounts)||[]).filter(r=>r&&r.L>=1).sort((a,b)=>b.L-a.L), M=window.__MDL, SP=(window.__PROPS&&window.__PROPS.SPECIES)||[];
  const s2=JSON.stringify([S.merGift,list.map(r=>[r.id,r.L,r.w,r.d])]); if(s2===sig&&built) return; sig=s2;
  cleanup(); items=[];
  cable=owned(new T.MeshStandardMaterial({color:0x2c3338,roughness:.5,metalness:.5}));
  ferrule=owned(new T.MeshStandardMaterial({color:0x8a7552,roughness:.34,metalness:.8}));
  // 左右兩排各自往裡排：每一件佔一座拱窗的寬度，加上牆面留白
  const cur=[.2,.2]; list.forEach((rec,i)=>{ const side=i%2?1:-1, k=side<0?0:1, sp=SP.find(s=>s.id===rec.id); if(!sp) return; const a=Math.max(1.45,rec.L*.5+.62),z=cur[k]-a-.8; cur[k]-=2*a+1.6;
    const up=uprightExhibit({sp}),y0=.72,span=up?rec.L+1.9:Math.max(3.0,Math.min(5.4,1.7+rec.L*.62)),yt=Math.min(HH-1.1,y0+span),rise=Math.min(a*.82,(yt-y0)*.42);
    items.push({rec,sp,side,z,arch:{z,a,y0,yt,ys:yt-rise,key:waterOf(sp,i)}}); });
  len=Math.max(24,-Math.min(cur[0],cur[1])+5); buildRoom(); furnish();
  items.forEach((it,i)=>{ const {rec,sp,side,z}=it, x=side*FX;
    // 走道側的說明牌：斜面背光，立在矮欄杆前
    const bx=side*(HW-2.35),tilt=.62,pl=new T.Mesh(new T.PlaneGeometry(1.18,.46),new T.MeshBasicMaterial({map:plate(sp,rec),color:new T.Color(.96,.96,.94)}));
    pl.rotation.order='YXZ';pl.rotation.set(-tilt,side<0?Math.PI/2:-Math.PI/2,0);pl.position.set(bx-side*.02,1.06,z);fishG.add(pl);owned(pl.material);maps.add(pl.material.map);
    const parts=[],back=new T.Mesh(new T.BoxGeometry(1.24,.52,.035),cable);back.rotation.order='YXZ';back.rotation.copy(pl.rotation);back.position.set(bx+side*.004,1.045,z);parts.push(back);for(const o of[-.42,.42])box(parts,cable,.05,.98,.05,bx+side*.03,.49,z+o);box(parts,cable,.34,.03,1.1,bx+side*.03,.015,z);batch(parts,fishG);
    it.ready=false;it.x=uprightExhibit(it)?side*(HW-1.0):x;pending.push(it);M?.want?.(sp.id); }); built=true; }
// Upright specimens use the recorded total height. Support them from
// below at actual vertices on their tails instead of hanging from the head.
function uprightExhibit(it){return /^(mermaid|seaking|seahorse)$/.test(it.sp.id);}
function pedestal(it,g,b,parts){
  const horse=it.sp.id==='seahorse',v=new T.Vector3(),feet=horse?[null]:[null,null];
  g.traverse(m=>{
    if(!m.isMesh)return;
    const p=m.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);
      const k=horse||v.z<it.z?0:1;
      if(!feet[k]||v.y<feet[k].y)feet[k]=v.clone();
    }
  });
  const h=b.min.y-.115,rx=Math.max(.35,.5*(b.max.x-b.min.x)+.15),
    rz=Math.max(.40,.5*(b.max.z-b.min.z)+.12);
  function ring(y,h,a,b,mat){
    const o=new T.Mesh(new T.CylinderGeometry(a,b,h,40),mat);
    o.scale.set(rx,1,rz);o.position.set(it.x,y,it.z);parts.push(o);
  }
  ring(.046,.092,.98,1,cable);
  ring(.10,.016,.97,.97,ferrule);
  ring((h+.03)*.5,h-.18,.84,.95,cable);
  ring(h-.064,.03,.935,.89,ferrule);
  ring(h-.025,.05,1,1,cable);
  for(const pt of feet){
    if(!pt)continue;
    const stem=new T.Mesh(new T.CylinderGeometry(.014,.021,pt.y-h+.02,12),ferrule);
    stem.position.set(pt.x,(h+pt.y)*.5,pt.z);parts.push(stem);
    const socket=new T.Mesh(new T.CylinderGeometry(.04,.053,.025,18),ferrule);
    socket.position.set(pt.x,h+.012,pt.z);parts.push(socket);
  }
}
function place(it){
  const M=window.__MDL;
  if(it.ready||!M)return;
  if(!M.fishReady(it.sp.id)){M.want?.(it.sp.id);return;}
  let f;try{f=M.fish(it.sp,true);}catch(e){return;}
  if(!f?.group)return;
  const g=f.group;
  g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);g.updateMatrixWorld(true);
  let b=new T.Box3().setFromObject(g);
  const sz=b.getSize(new T.Vector3()),longX=sz.x>=sz.z;
  const upright=uprightExhibit(it);
  g.scale.setScalar(it.rec.L/Math.max(.01,upright?sz.y:longX?sz.x:sz.z));
  g.rotation.y=upright?-it.side*Math.PI/2:longX?Math.PI/2:0;
  g.updateMatrixWorld(true);b.setFromObject(g);
  // 魟、鰈這種扁平的魚：把背面傾向走道，不然站在前面只看得到一條邊
  if(!upright&&(b.max.x-b.min.x)>2.1*(b.max.y-b.min.y)){g.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),it.side*.78));g.updateMatrixWorld(true);b.setFromObject(g);}
  const c=b.getCenter(new T.Vector3()),h=b.max.y-b.min.y;
  const A=it.arch,y=upright?Math.max(1.0+h/2,A.y0+.35+h/2):Math.max(A.y0+.45+h/2,Math.min(A.yt-.55-h/2,(A.y0+A.yt)*.5+.05));
  g.position.set(it.x-c.x,y-c.y,it.z-c.z);
  g.traverse(o=>{
    if(!o.isMesh)return;
    o.frustumCulled=!o.isSkinnedMesh;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      owned(m);
      // Respect authored normals and the species' scale finish. Finite
      // differences across the atlas would turn unrelated islands into scars.
      if(!m.normalMap&&m.map&&o.geometry.attributes.uv&&!m.userData.packedAtlas&&!m.userData.fishScales){
        m.bumpMap=m.map;m.bumpScale=.002;
      }
      if(m.userData.packedAtlas&&R.capabilities.isWebGL2)safeUV(m);
      if(m.isMeshPhysicalMaterial){m.clearcoat=.24;m.clearcoatRoughness=.38;}
      m.roughness=Math.max(.36,Math.min(.72,m.roughness));m.metalness=Math.min(.18,m.metalness);m.envMapIntensity=.95;
      if(m.map&&!m.userData.packedAtlas)m.map.anisotropy=8;
    }
  });
  fishG.add(g);g.updateMatrixWorld(true);
  // Double suspension with a bronze ferrule at each end. Locate each
  // attachment on the curved back, below the continuous overhead timber.
  const rc=new T.Raycaster(),parts=[];
  if(upright){
    b.setFromObject(g);it.breadth=b.max.z-b.min.z;pedestal(it,g,b,parts);
  }else for(const s of [-.21,.21]){
    const top=it.arch.yt+.22;
    let rz=it.z+s*it.rec.L,hit=null;
    for(const factor of [1,.73,.4,0]){
      rz=it.z+s*it.rec.L*factor;
      rc.set(new T.Vector3(it.x,top,rz),new T.Vector3(0,-1,0));
      hit=rc.intersectObject(g,true)[0];if(hit)break;
    }
    const bot=hit?hit.point.y-.016:y;
    const wire=new T.Mesh(new T.CylinderGeometry(.008,.008,Math.max(.06,top-bot),8),cable);
    wire.position.set(it.x,(top+bot)*.5,rz);parts.push(wire);
    for(const a of [top-.07,bot+.03]){
      const socket=new T.Mesh(new T.CylinderGeometry(.021,.026,.09,10),ferrule);
      socket.position.set(it.x,a,rz);parts.push(socket);
    }
    box(parts,ferrule,HW-Math.abs(it.x)+.02,.05,.05,it.side*(HW+Math.abs(it.x))/2,top,rz);
  }
  batch(parts,fishG);
  it.ready=true;it.y=y;
  if(aim===idx&&items[idx]===it)aimCamera(it);
}
function loadNext(){
  const m=window.__MDL;
  if(!pending.length||!m)return;
  // Stage CPU-heavy Draco placements rather than attaching every mesh
  // during one render. Prioritize whichever display the user selected.
  const active=items[idx];
  const it=active&&!active.ready&&m.fishReady(active.sp.id)?active:pending.find(i=>m.fishReady(i.sp.id));
  if(!it){
    const now=performance.now();
    if(now>=retryAt){
      retryAt=now+2000;
      for(const item of pending)m.want?.(item.sp.id);
    }
    return;
  }
  place(it);
  if(it.ready)pending.splice(pending.indexOf(it),1);
}
/* 介面 */
const ui=document.createElement('div'); ui.id='hallUI'; ui.innerHTML='<div class="hj"><i></i></div><div class="ht"></div><div class="hn"></div><div class="hb"><button data-k="prev" aria-label="上一件"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.500 5-7 7 7 7"/></svg></button><button data-k="exit"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 11.500 12 4l8.500 7.500M6 10v10h12V10"/></svg>回小屋</button><button data-k="next" aria-label="下一件"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f0cd90" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.500 5 7 7-7 7"/></svg></button></div>'; document.body.appendChild(ui);
const st=document.createElement('style'); st.textContent=`#hallUI{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:30;display:none;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
#hallUI .hj{position:fixed;left:22px;bottom:calc(env(safe-area-inset-bottom,0px) + 112px);width:108px;height:108px;border-radius:50%;border:1px solid rgba(223,247,238,.5);background:radial-gradient(ellipse at center,#bce3dd2e,#09242ab3 65%,#0a222ade);box-shadow:0 4px 18px #00181936,inset 0 0 0 6px #0e252d33;transition:opacity .45s;pointer-events:auto;touch-action:none}#hallUI .hj.look{opacity:.2}#hallUI .hn{transition:opacity .45s}#hallUI .hn.look{opacity:0}#hallUI .hj i{position:absolute;left:30px;top:30px;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.5);background:radial-gradient(ellipse at 31% 22%,#edf6ec99,#8ab3ae8c 60%,#204b5088);box-shadow:0 3px 7px #0016196b,inset 0 1px 2px #fffc}@media (orientation:landscape){#hallUI .hj{left:calc(env(safe-area-inset-left,0px) + 18px);bottom:calc(env(safe-area-inset-bottom,0px) + 54px)}}   /* 搖桿縮小、變淡、橫向時貼在左下角，不再擋住吊著的標本 */
#hallUI .ht{position:fixed;left:50%;top:30%;transform:translateX(-50%);max-width:84vw;padding:10px 16px;border-radius:14px;background:var(--panel);border:1px solid var(--panel-edge);color:var(--ink);font-size:15px;line-height:1.6;text-align:center;opacity:0;transition:opacity .4s;pointer-events:none}#hallUI .ht.on{opacity:1}
#hallUI .hn{padding:6px 14px;border-radius:999px;background:var(--panel);border:1px solid var(--panel-edge);color:var(--ink);font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}#hallUI .hb{display:flex;overflow:hidden;pointer-events:auto;border-radius:18px;background:var(--panel);border:1px solid var(--panel-edge);box-shadow:inset 0 1px rgba(255,255,255,.13),0 3px 10px rgba(4,18,20,.28)}
#hallUI button{display:flex;align-items:center;justify-content:center;gap:8px;min-width:66px;min-height:52px;padding:0 18px;border:0;border-radius:0;background:none;color:var(--ink);font:600 15px/1 inherit;font-family:inherit}#hallUI button+button{box-shadow:inset 1px 0 var(--hair)}#hallUI button:active{background:rgba(133,213,188,.26)}#hallUI button svg{pointer-events:none}
@media (orientation:landscape){#hallUI{left:auto;right:calc(env(safe-area-inset-right,0px) + 18px);align-items:flex-end}}body.inHall #hallUI{display:flex}body.inHall #homeUI,body.inHall #top,body.inHall #top2,body.inHall #top3,body.inHall #joy,body.inHall #bCam{display:none!important}`; document.head.appendChild(st);
const nameEl=ui.querySelector('.hn'), joyEl=ui.querySelector('.hj'), knob=joyEl.querySelector('i'); let joy={x:0,y:0,id:null};
function joyAt(e){ const r=joyEl.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), d=Math.min(1,Math.hypot(dx,dy)/50), a=Math.atan2(dy,dx); joy.x=Math.cos(a)*d; joy.y=Math.sin(a)*d; knob.style.transform=`translate(${joy.x*40}px,${joy.y*40}px)`; }
joyEl.addEventListener('pointerdown',e=>{ joy.id=e.pointerId; joyEl.setPointerCapture(e.pointerId); joyAt(e); e.stopPropagation(); });
joyEl.addEventListener('pointermove',e=>{ if(joy.id===e.pointerId) joyAt(e); });
const joyEnd=e=>{ if(joy.id!==e.pointerId) return; joy.id=null; joy.x=joy.y=0; knob.style.transform=''; }; joyEl.addEventListener('pointerup',joyEnd); joyEl.addEventListener('pointercancel',joyEnd);
function aimCamera(it){
  const sz=R.getSize(viewSize), asp=sz.x/Math.max(1,sz.y), vf=(asp<1?72:58)*Math.PI/360;
  const upright=uprightExhibit(it);
  const reach=upright?Math.max(it.rec.L,(it.breadth||.4*it.rec.L)/asp):it.rec.L/asp;
  const d=Math.max(upright?3.4:4.3,Math.min(Math.abs(it.x)+HW-1.4,reach*.60/Math.tan(vf)+(upright?.6:1.0)));
  camXT=it.x-it.side*d;camZT=it.z;yawT=it.side<0?Math.PI/2:-Math.PI/2;
  pitchT=Math.max(-.1,Math.min(.35,Math.atan2((it.y||2.2)-1.65,d)));
  distanceFov=Math.min(108,Math.max(0,360/Math.PI*Math.atan(reach*.576/d)));
}
function manual(){aim=-1;distanceFov=0;clearTimeout(focusTimer);}
const viewSize=new T.Vector2();
function focus(i){manual();if(!items.length){ nameEl.textContent='還沒有一公尺以上的標本'; camZT=-4; camXT=0; yawT=0; pitchT=0; return; } idx=(i+items.length)%items.length; const it=items[idx];
  aim=idx;aimCamera(it);if(seated){seated=false;camYT=1.65;}
  nameEl.textContent=`${idx+1}／${items.length}　${it.sp.name}　${Math.round(it.rec.L*100)} cm`; }
ui.addEventListener('click',e=>{ const k=e.target.closest('[data-k]'); if(!k) return; const a=k.dataset.k; if(a==='exit') exit(); else focus(idx+(a==='next'?1:-1)); });
// 拖曳轉頭：在標本館裡攔下畫布的觸控，不讓小屋收到
const tipEl=ui.querySelector('.ht'); let tipT=null; function tip(t,ms){ tipEl.textContent=t; tipEl.classList.add('on'); clearTimeout(tipT); tipT=setTimeout(()=>tipEl.classList.remove('on'),ms||2800); }
let camY=1.65, camYT=1.65, seated=false, dim=false, velX=0, velZ=0, nearT=0; const WF=window.WalkFeel?window.WalkFeel({stride:.72,vol:.55}):{update:()=>({dx:0,dy:0,roll:0,pitch:0})}; const lightsAll=[];
function use(id,o){ const H=window.__HOME, r=(k)=>{ try{ return H&&H.furnUse?H.furnUse(k):null; }catch(e){ return null; } };
  if(id==='sofa'||id==='seat'){manual(); const b=new T.Box3().setFromObject(o), c=b.getCenter(new T.Vector3()); camXT=c.x; camZT=c.z-(id==='sofa'?.1:0); camYT=b.min.y+(id==='sofa'?1.12:1.05); yawT=0; pitchT=.12; seated=true;
    tip(id==='sofa'?'窩進沙發，抬頭看著滿屋子的戰利品……':'坐下來歇一會兒',2600); if(id==='sofa'){ const res=r('sofa'); if(res&&res.msg) setTimeout(()=>tip(res.msg,3400),2700); } return; }
  if(id==='shelf'){ const res=r('shelf'); tip(res&&res.msg?res.msg.replace(/^📚 /,''):'書架上都是老漁人的手記',4200); return; }
  if(id==='chest'){ const res=r('chest'); tip(res&&res.msg?res.msg:'寶箱裡塞滿了老漁人的舊漁具',3400); return; }
  if(id==='light'){ dim=!dim; lightsAll.forEach(l=>{ l.intensity=l.userData.base*(dim?(l===ambL||l===hemiL?.18:.74):1); }); tip(dim?'燈調暗了，只剩標本上方的頂燈':'燈全開',1600); } }
function pick(e){ const r=el.getBoundingClientRect(), v=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1), rc=new T.Raycaster(); rc.setFromCamera(v,cam);
  const h=rc.intersectObject(decoG,true)[0]; if(!h||h.distance>9) return; let o=h.object; while(o&&!(o.userData&&o.userData.use)) o=o.parent; if(o) use(o.userData.use,o.userData.target||o); }
let drag=null; const el=R.domElement;
el.addEventListener('pointerdown',e=>{ if(!on) return; drag={x:e.clientX,y:e.clientY,yaw:yawT,pitch:pitchT}; e.stopImmediatePropagation(); },true);
el.addEventListener('pointermove',e=>{ if(!on||!drag) return; manual(); yawT=drag.yaw-(e.clientX-drag.x)*.006; pitchT=Math.max(-.6,Math.min(.9,drag.pitch-(e.clientY-drag.y)*.006)); e.stopImmediatePropagation(); },true);
el.addEventListener('pointerup',e=>{ if(!on) return; if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) pick(e); drag=null; e.stopImmediatePropagation(); },true);
el.addEventListener('click',e=>{ if(on) e.stopImmediatePropagation(); },true);
function enter(){ on=true; lightsAll.length=0; [hemiL,ambL,key,fill].forEach(l=>{ l.userData.base=l.userData.base||l.intensity; lightsAll.push(l); }); seated=false; camY=camYT=1.65; manual();velX=velZ=0;layout(); document.body.classList.add('inHall'); camX=camXT=0; camZ=camZT=3; yaw=yawT=0; pitch=pitchT=.1; idx=0; focusTimer=setTimeout(()=>{if(on)focus(0);},1500); }
function exit(){ manual();joy.id=null;joy.x=joy.y=0;knob.style.transform='';drag=null;on=false; document.body.classList.remove('inHall'); }
function render(dt){ if(!on) return; const tt=performance.now()/1000; loadNext();
  if((joy.x||joy.y)&&seated){ seated=false; camYT=1.65; }   /* 推搖桿就站起來 */
  /* 移動有慣性、用真人步行速度（約 1.7 m/s）：搖桿是推多少走多快；按上一隻／下一隻是走過去（起步加速、快到時放慢），不再用滑的。
     走路手感用這一幀「實際移動的距離」算：以前搖桿那段先把位置寫進去才量距離，量到 0，所以自己走反而像飄 */
  const px=camX, pz=camZ; let tvx=0, tvz=0;uT.value+=dt;
  if(joy.x||joy.y){ manual(); const fx=-Math.sin(yaw), fz=-Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw); tvx=(fx*-joy.y+rx*joy.x)*1.7; tvz=(fz*-joy.y+rz*joy.x)*1.7; }
  else { const dx=camXT-camX, dz=camZT-camZ, d=Math.hypot(dx,dz); if(d>.01){ const sp=Math.min(1.7,d*1.5+.15); tvx=dx/d*sp; tvz=dz/d*sp; } else { camX=camXT; camZ=camZT; } }
  const ka=Math.min(1,dt*4.5); velX+=(tvx-velX)*ka; velZ+=(tvz-velZ)*ka; if(!(joy.x||joy.y)&&Math.hypot(camXT-camX,camZT-camZ)<=.01){ velX=velZ=0; }
  camX=Math.max(-HW+.8,Math.min(HW-.8,camX+velX*dt)); camZ=Math.max(-len-1.5,Math.min(5.2,camZ+velZ*dt)); if(joy.x||joy.y){ camXT=camX; camZT=camZ; }
  const wf=WF.update(dt,seated?0:Math.hypot(camX-px,camZ-pz),'wood');
  /* 自己走動時，下方名牌改成「眼前那一隻」：以前一直停在最後按到的那隻（看著龍膽石斑卻寫扁頭鯰） */
  if(aim<0&&(joy.x||joy.y||Math.abs(yawT-yaw)>.01)&&items.length&&(nearT-=dt)<0){ nearT=.25; let best=-1, bs=1e9; const fx=-Math.sin(yaw), fz=-Math.cos(yaw);
    items.forEach((it,i)=>{ const dx=it.x-camX, dz=it.z-camZ, d=Math.hypot(dx,dz); if(d<.1) return; const c=(dx*fx+dz*fz)/d; if(c<.5) return; const sc=d*(2-c); if(sc<bs){ bs=sc; best=i; } });
    if(best>=0&&best!==idx){ idx=best; const it=items[idx]; nameEl.textContent=`${idx+1}／${items.length}　${it.sp.name}　${Math.round(it.rec.L*100)} cm`; } }
  yaw+=(yawT-yaw)*Math.min(1,dt*6); pitch+=(pitchT-pitch)*Math.min(1,dt*6);
  const seen=aim>=0&&Math.hypot(camXT-camX,camZT-camZ)<.4;joyEl.classList.toggle('look',seen);nameEl.classList.toggle('look',seen);   /* 走到標本前面時搖桿與名牌淡掉，解說牌才看得完整；一動就回來 */
  const s=R.getSize(viewSize),aspect=s.x/Math.max(1,s.y);
  if(aim>=0&&Math.abs(cam.aspect-aspect)>.0001)aimCamera(items[aim]);
  const fov=Math.max(s.x<s.y?72:58,distanceFov);
  if(cam.aspect!==aspect||cam.fov!==fov){
    cam.aspect=aspect;cam.fov=Math.abs(cam.fov-fov)<.02?fov:cam.fov+(fov-cam.fov)*Math.min(1,6*dt);cam.updateProjectionMatrix();
  }
  camY+=(camYT-camY)*Math.min(1,dt*3); cam.position.set(camX+Math.cos(yaw)*wf.dx,camY+wf.dy,camZ-Math.sin(yaw)*wf.dx); cam.rotation.order='YXZ'; cam.rotation.set(pitch+wf.pitch,yaw,wf.roll);
  for(const t of tagList){const d=Math.hypot(t.position.x-cam.position.x,t.position.z-cam.position.z);t.material.opacity+=(Math.max(0,Math.min(1,(3.4-d)*.9))*.92-t.material.opacity)*Math.min(1,dt*6);t.visible=t.material.opacity>.02;}
  drawProps();
  const prev=R.getRenderTarget(), ex=R.toneMappingExposure, tm=R.toneMapping; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=dim?.62:1; try{ drawMirror(); R.setRenderTarget(null); R.render(scene,cam); } finally { R.toneMappingExposure=ex; R.toneMapping=tm; R.setRenderTarget(prev); } }   /* 標本館自己的曝光，不受外面晝夜影響 */
function faceUse(id){ let t=null; decoG.traverse(o=>{ if(!t&&o.userData&&o.userData.use===id) t=o; }); if(!t) return null; const c=new T.Box3().setFromObject(t).getCenter(new T.Vector3());
  camXT=camX=Math.max(-HW+.8,Math.min(HW-.8,c.x)); camZT=camZ=Math.min(5.2,c.z-3.2); yawT=yaw=Math.atan2(-(c.x-camX),-(c.z-camZ)); pitchT=pitch=-.25; cam.position.set(camX,camY,camZ); cam.rotation.set(pitch,yaw,0); cam.updateMatrixWorld(true);
  const v=c.clone().project(cam), r=el.getBoundingClientRect(); return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height}; }
return {enter,exit,render,faceUse,active:()=>on,info:()=>items.map(it=>({id:it.rec.id,ready:it.ready,x:+(it.x||0).toFixed(1),y:+(it.y||0).toFixed(1),z:+it.z.toFixed(1)})).concat([{cam:[+camX.toFixed(1),+camZ.toFixed(1)],len}])};
}
if(typeof module!=='undefined'&&module.exports) module.exports={createTrophyHall};
