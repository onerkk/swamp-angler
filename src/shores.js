/* ===== 湖盆與冰湖四周的山林 =====
   原本湖岸外只有一張拍好的全景照片：站在船上看過去，岸邊是糊的，也不會跟著人移動。
   這裡用真的地形把湖圍起來：岸線、林地、稜線、更遠的山，全部是立體的，樹用同一批實物掃描的樹。
   地形由固定公式算出，不需要下載；樹、岩石、雪的貼圖和秘境共用。 */
function createShores(W,WON,c){
'use strict';
const T=THREE,G=c.G,U=W.U,X=WON.X;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
/* ---------- 雜訊 ---------- */
const PERM=(()=>{const p=new Uint8Array(512);let s=9176;const q=Array.from({length:256},(_,i)=>i);for(let i=255;i>0;i--){s=(s*16807)%2147483647;const j=s%(i+1);[q[i],q[j]]=[q[j],q[i]];}for(let i=0;i<512;i++)p[i]=q[i&255];return p;})();
function vn(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v),h=(m,n)=>PERM[PERM[(i+m)&255]+((j+n)&255)]/255;return mix(mix(h(0,0),h(1,0),a),mix(h(0,1),h(1,1),a),b);}
const fb=(x,z,o)=>{let s=0,a=.5,n=0;for(let k=0;k<o;k++){s+=a*vn(x,z);n+=a;a*=.5;const t=x*2.03+17.3;x=z*2.03+5.1;z=t;}return s/n;};
/* 山脊：雜訊取絕對值，尖的是稜線、圓的是谷地 */
const rg=(x,z,o)=>{let s=0,a=.5,n=0,w=1;for(let k=0;k<o;k++){const v=1-Math.abs(vn(x,z)*2-1);const q=v*v*w;s+=q*a;n+=a;w=clamp(q*1.7,0,1);a*=.5;const t=x*2.07+31.7;x=z*2.07+11.9;z=t;}return s/n;};
const wrapR=f=>a=>{const u=a<-3.04?a+Math.PI*2:a;if(u<=3.04)return f(a);const t=clamp((u-3.04)/.2032,0,1);return mix(f(u),f(u-Math.PI*2),t*t*(3-2*t));};
const lakeR=wrapR(W.lakeRadius),iceR=a=>150+34*fb(Math.cos(a)*1.4+7,Math.sin(a)*1.4+3,3);
/* ---------- 兩座湖的地形 ---------- */
const KINDS={
 lake:{R:lakeR,snow:0,
  height(x,z){
    const a=Math.atan2(x,-z),r=Math.hypot(x,z),ca=Math.cos(a),sa=Math.sin(a);
    const d=r-lakeR(a)+3.6*(fb(x*.055+3,z*.055,3)*2-.62),H=8+26*sstep(.25,.75,fb(ca*1.5+4,sa*1.5+9,3))+12*sstep(.5,.85,vn(ca*2.6+20,sa*2.6+2));
    let h=d<0?d*.24:.15*Math.min(d,6)+H*sstep(3,165,d);
    if(d>0){h+=(fb(x*.016,z*.016,4)-.5)*H*.9*sstep(20,110,d)+(fb(x*.075+9,z*.075,3)-.5)*4.4*sstep(3,30,d);
      h+=(40+165*rg(x*.0026+5,z*.0026+2,3)+16*(fb(x*.011,z*.011,2)-.5))*sstep(225,760,d)-H*.45*sstep(165,240,d);}
    if(d>5)h=Math.max(h,.55+.7*fb(x*.05,z*.05+40,2)*sstep(5,14,d));   // 低窪處也是乾的，不會在岸上留下水坑
    // 溶洞那座山自己有地形：四周留一圈水，再慢慢接回低岸
    const e=((x+43)/96)**2+((z+232)/122)**2;if(e<2.1)h=mix(-2.4,h*sstep(1.1,2.1,e)+.2,sstep(1.0,1.32,e));
    // 小屋所在的岬角：往後接上湖岸，不再是一座孤島
    if(z>40){const w=33+9*vn(z*.05,3)+sstep(75,150,z)*46,q=Math.min(w-Math.abs(x-1),(z-52)*.8)+3*(vn(x*.13,z*.13)-.5);if(q>-6){const p=q<0?q*.3:Math.min(q*.2,2.4)+(fb(x*.06,z*.06,3)-.4)*3.2*sstep(3,16,q);h=Math.max(h,p);}}
    return h;}},
 ice:{R:iceR,snow:1,
  height(x,z){
    const a=Math.atan2(x,-z),r=Math.hypot(x,z),d=r-iceR(a)+5*(fb(x*.05+3,z*.05,3)*2-1),ca=Math.cos(a),sa=Math.sin(a);
    const H=12+26*fb(ca*1.6+14,sa*1.6+5,3);
    if(d<0)return -.6+.55*sstep(-9,0,d);
    // 風把雪堆在岸邊，再往上是林地，後面是一整圈雪山
    let h=-.05+1.5*sstep(0,7,d)+(fb(x*.09,z*.09,3)-.5)*1.5*sstep(0,8,d)+H*sstep(10,150,d)+(fb(x*.02,z*.02,4)-.5)*H*.9*sstep(18,90,d);
    const peak=rg(x*.0021+3.7,z*.0021+8.2,4);h+=(70+430*peak*peak*(.45+.9*fb(ca*1.1+30,sa*1.1+30,2)))*sstep(170,820,d);return h;}}
};
/* ---------- 地面著色 ---------- */
const GROUND=new T.ShaderMaterial({extensions:{derivatives:true},
  uniforms:Object.assign({uRk:{value:null},uRn:{value:null},uGr:{value:null},uSo:{value:null},uSw:{value:null},uFar:{value:0},uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith},X),
  vertexShader:'attribute vec2 aG;varying vec3 vWP,vN;varying vec2 vG;void main(){vG=aG;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D uRk,uRn,uGr,uSo,uSw;uniform vec3 uLC,uHz,uZe,uSun;uniform float uSunK,uLight,uNight,uRainK,uSnow,uT;varying vec3 vWP,vN;varying vec2 vG;
   ${WON.HAZE}${WON.NOISE}${WON.TRI}
   void main(){vec3 q=vWP,N=normalize(vN),n=N,w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;float cd=length(cameraPosition-q),nearK=smoothstep(60.,14.,cd),far=smoothstep(180.,520.,cd);
    float big=f3(q*vec3(.021,.03,.021)),fine=n3(q*.9),mid=n3(q*.23);
    // 岩：陡坡露頭；林地：落葉與草；岸邊一圈濕泥
    vec3 rk=triC(uRk,q*.13,w)*triC(uRk,q*.031+.3,w)*mix(vec3(5.2,5.0,4.6),vec3(5.8,5.0,4.0),big)*(.5+.8*f3(q*vec3(.5,.13,.5))),rn=triN(uRn,q*.13,w,N,1.5);
    vec3 gr=TG(uGr,q.xz*.17,dFdx(q.xz)*.17,dFdy(q.xz)*.17).rgb;gr*=gr;gr*=mix(vec3(.30,.56,.17),vec3(.46,.52,.22),mid)*(.50+.85*fine);
    vec3 so=TG(uSo,q.xz*.11,dFdx(q.xz)*.11,dFdy(q.xz)*.11).rgb;so*=so*vec3(.62,.66,.58);
    // 遠山：網格只有大形，稜線、沖溝、崩壁的起伏在這裡逐像素補上
    if(far>.01){vec2 p=q.xz+q.y*vec2(.31,-.27);vec2 g=vec2(0.);float am=1.;float fr=.021;for(int i=0;i<3;i++){float h0=n3(vec3(p*fr,3.)),hx=n3(vec3((p+vec2(1.4/fr*.12,0.))*fr,3.)),hz=n3(vec3((p+vec2(0.,1.4/fr*.12))*fr,3.));float r0=1.-abs(h0*2.-1.);g+=vec2(1.-abs(hx*2.-1.)-r0,1.-abs(hz*2.-1.)-r0)*am;fr*=2.3;am*=.62;}
      N=normalize(N-vec3(g.x,0.,g.y)*mix(1.15,2.1,uSnow)*far);n=N;w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;}
    float steep=smoothstep(.80,.60,N.y+.16*(mid-.5)+.10*(fine-.5));
    vec3 al=mix(so,gr,smoothstep(.30,.62,mid*.6+fine*.4+.25*vG.x));al=mix(al,vec3(.055,.082,.026)*(.6+.9*fine)*(.7+.7*mid),far*(1.-steep));   // 遠處整片是樹冠的顏色
    al=mix(al,rk*mix(1.,.62,vG.x),steep);n=normalize(mix(N,rn,steep));
    float wet=smoothstep(1.1,.15,q.y+.5*(fine-.5))*(1.-uSnow);al=mix(al,so*vec3(.50,.47,.42),wet*.85);
    if(uSnow>0.){vec3 sw=TG(uSw,q.xz*.12,dFdx(q.xz)*.12,dFdy(q.xz)*.12).rgb;float hold=smoothstep(mix(.50,.62,far),mix(.72,.80,far),n.y+.22*(big-.5)+.16*(mid-.5)+.10*(fine-.5));al=mix(rk*vec3(.62,.64,.70),vec3(.80,.85,.92)*(.80+.34*sw.g),hold);n=normalize(mix(n,N,hold*.6));
      if(cd<420.){float s1=n3(vec3(q.x*.33,q.y*.2,q.z*.85)),s2=n3(vec3(q.x*.33+.13,q.y*.2,q.z*.85));n=normalize(n+vec3((s1-s2)*.9,0.,(s1-.5)*.12)*hold);}}
    // 樹林遮光：樹越密、地面越暗；遠山用起伏本身的凹凸
    float shade=mix(1.,.42,vG.x*(1.-.6*uSnow));float dif=max(dot(n,uSun),0.)*shade;
    vec3 sky=(mix(uHz,uZe,.5+.42*n.y)+uFill)*(.46+.54*n.y)*mix(1.,.62,vG.x*(1.-uSnow)),bounce=mix(vec3(.10,.10,.05),vec3(.42,.47,.55),uSnow)*(.5-.5*n.y)*uLight;
    vec3 col=al*((sky+bounce)*vG.y*mix(1.,.45,uNight)+uLC*uSunK*dif*1.05);
    col+=al*vec3(.036,.055,.092)*uNight*(.45+.55*max(n.y,0.))*vG.y*mix(2.1-vG.x,2.3,uSnow);   // 夜裡的天光與雪地反光：看得出山形
    if(uSnow>0.&&cd<90.){vec3 H=normalize(normalize(cameraPosition-q)+uSun);float g=step(.988,h31(floor(q*52.)))*pow(max(dot(n,H),0.),6.);col+=uLC*uSunK*g*smoothstep(90.,20.,cd)*.9;}   // 雪晶閃光
    vec3 L=uLamp.xyz-vWP;col+=al*vec3(1.,.74,.45)*uLamp.w*(.5+.5*dot(n,normalize(L)))/(1.+dot(L,L)*.02);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
    #include <encodings_fragment>
   }`});
GROUND.fragmentShader=GROUND.fragmentShader.replace('uniform float uSunK,uLight,uNight,uRainK,uSnow,uT;','uniform float uSunK,uLight,uNight,uRainK,uSnow,uT;uniform vec4 uLamp;uniform vec3 uFill;');
const RINGS=[-15,-7,-3,-1,.4,1.6,3,4.8,7,9.6,12.6,16,20,25,31,38,46,55,65,77,90,105,122,141,162,186,212,240,270,304,340,380,424,472,524,580,640,705,775,850,930,1015],NA=720,SEC=12;
const sets={},jobs={};
/* 對岸的蘆葦只有二三十個像素高：每叢取其中九片葉子，每片簡化成兩個三角形 */
let thin=null;
function thinReeds(src){
  if(!thin){const p=src.attributes.position,c=src.attributes.color,pos=[],col=[],ix=[];for(let b=0;b<9;b++){const o=b*8,n=pos.length/3;for(const [k,w]of[[0,2.6],[1,2.6],[4,2.2],[5,2.2],[6,1]]){const m=k&~1,cx=(p.getX(o+m)+p.getX(o+m+1))/2,cz=(p.getZ(o+m)+p.getZ(o+m+1))/2;pos.push(cx+(p.getX(o+k)-cx)*w,p.getY(o+k),cz+(p.getZ(o+k)-cz)*w);col.push(c.getX(o+k),c.getY(o+k),c.getZ(o+k));}ix.push(n,n+1,n+2,n+2,n+1,n+3,n+2,n+3,n+4);}
    thin=new T.BufferGeometry();thin.setAttribute('position',new T.Float32BufferAttribute(pos,3));thin.setAttribute('color',new T.Float32BufferAttribute(col,3));thin.setIndex(ix);thin.computeVertexNormals();}
  return thin.clone();
}
/* 分批算：每幀只做幾毫秒，切換地點時不會卡一下 */
function* build(kind){
  const K=KINDS[kind],nr=RINGS.length,half=RINGS.findIndex(d=>d>40),P=new Float32Array(NA*nr*3),N=new Float32Array(NA*nr*3),E=new Float32Array(NA*nr*2),root=new T.Group();root.name='Shore-'+kind;
  for(let i=0;i<NA;i++){const a=i/NA*Math.PI*2-Math.PI,sa=Math.sin(a),ca=-Math.cos(a),R=K.R(a);
    for(let j=0;j<nr;j++){const r=R+RINGS[j]*(1+.035*Math.sin(i*2.4+j)*sstep(90,30,RINGS[j])),x=sa*r,z=ca*r,k=(j*NA+i)*3;P[k]=x;P[k+2]=z;if(!(i&1)||j<=half)P[k+1]=K.height(x,z);}if(i%6===5)yield;}
  for(let j=half+1;j<nr;j++)for(let i=1;i<NA;i+=2)P[(j*NA+i)*3+1]=(P[(j*NA+i-1)*3+1]+P[(j*NA+(i+1)%NA)*3+1])/2;   // 遠處只畫偶數格，奇數格取平均
  // 法線：相鄰格點的兩條切線外積
  for(let j=0;j<nr;j++){for(let i=0;i<NA;i++){const k=(j*NA+i)*3,a=(j*NA+(i+1)%NA)*3,b=(j*NA+(i+NA-1)%NA)*3,e=(Math.min(j+1,nr-1)*NA+i)*3,f=(Math.max(j-1,0)*NA+i)*3;
      const ax=P[a]-P[b],ay=P[a+1]-P[b+1],az=P[a+2]-P[b+2],bx=P[e]-P[f],by=P[e+1]-P[f+1],bz=P[e+2]-P[f+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const l=(y<0?-1:1)*Math.hypot(x,y,z)||1;N[k]=x/l;N[k+1]=y/l;N[k+2]=z/l;}yield;}
  // 每個點有多少天光：附近比自己高的地形越多越暗
  for(let j=0;j<nr;j++)for(let i=0;i<NA;i++){const k=j*NA+i,h=P[k*3+1];let o=0;for(const [di,dj]of[[5,0],[-5,0],[0,2],[0,-2]]){const q=clamp(j+dj,0,nr-1)*NA+(i+di+NA)%NA,d=Math.hypot(P[q*3]-P[k*3],P[q*3+2]-P[k*3+2])+.1;o+=clamp((P[q*3+1]-h)/d,0,1.4);}
    E[k*2]=0;E[k*2+1]=clamp(1.04-.24*o,.34,1);}
  yield;
  // 樹：照坡度、離岸距離種；岸邊一排灌木把水線藏起來
  const A=[],B=[];let s=kind==='ice'?5531:911;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const put=(x,z,h,k,l,y=K.height(x,z))=>{A.push(x,y,z,h);B.push(k,l);};
  for(let b=0;b<3;b++){const lo=[1.5,26,84][b],hi=[26,84,kind==='ice'?230:214][b],gap=(kind==='ice'?[6.4,7.6,10.5]:[4.7,6.6,9.4])[b];
    for(let d=lo;d<hi;d+=gap){const n=Math.round(Math.PI*2*(170+d)/gap);for(let i=0;i<n;i++){const a=(i+rnd())/n*Math.PI*2-Math.PI,r=K.R(a)+d+rnd()*gap,x=Math.sin(a)*r,z=-Math.cos(a)*r,y=K.height(x,z);if(y<(kind==='ice'?.7:.55))continue;
            if(kind==='lake'){const q=((x+43)/96)**2+((z+232)/122)**2;if(q<1.16)continue;if(z>0&&z<69&&Math.abs(x-1)<46)continue;}
      const clear=vn(x*.028+50,z*.028+7);if(clear<(kind==='ice'?.30+.10*rnd():.16))continue;{const e=2.2,sl=Math.hypot(K.height(x+e,z)-y,K.height(x,z+e)-y)/e;if(sl>1.25)continue;}
      if(kind==='ice'){put(x,z,(8+10*rnd())*(d<26?.86:1),rnd()<.5?3:4,.78+.22*rnd(),y);}
      else{const fir=vn(x*.02+9,z*.02+70)>.60&&d>16;put(x,z,fir?9+8*rnd():(7+7.5*rnd())*(d<10?.72:1),fir?(rnd()<.5?3:4):(rnd()<.55?0:1),.70+.30*rnd(),y);}if(i%20===19)yield;}yield;}}
  // 岸邊：灌木成叢（大小差很多，不排成一列），水線上是一片片蘆葦
  const reeds=[],edge=a=>{const R=K.R(a);for(let d=-4;d<10;d+=.4)if(K.height(Math.sin(a)*(R+d),-Math.cos(a)*(R+d))>-.02)return R+d;return 0;};
  if(kind==='lake')for(let i=0;i<1500;i++){if(i%20===19)yield;const a=rnd()*Math.PI*2-Math.PI,g=vn(Math.cos(a)*13+60,Math.sin(a)*13+31),r0=edge(a);if(!r0)continue;
    if(g>.52&&i%2){const r=r0+1.2+rnd()*5,x=Math.sin(a)*r,z=-Math.cos(a)*r;if(!(z>0&&Math.abs(x-1)<46&&z<69))put(x,z,.9+3.2*Math.pow(rnd(),1.7),2,.7+.3*rnd());}
    if(g<.50){const r=r0-1.3+rnd()*2.6,x=Math.sin(a)*r,z=-Math.cos(a)*r;if(!(z>0&&Math.abs(x-1)<46&&z<69))reeds.push([x,Math.max(-.5,K.height(x,z)),z,1.5+1.3*rnd(),rnd()*6.28]);}}
  if(kind==='lake'&&c.cove)for(const [x,y,z,h,bush]of c.cove){A.push(x,y,z,h);B.push(bush?2:rnd()<.5?0:1,.74+.26*rnd());}
  // 林地密度寫回地面，樹下才會暗
  const cell=new Map(),key=(x,z)=>Math.floor(x/9)+','+Math.floor(z/9);for(let i=0;i<A.length;i+=4)if(A[i+3]>4)cell.set(key(A[i],A[i+2]),(cell.get(key(A[i],A[i+2]))||0)+1);
  for(let k=0;k<NA*nr;k++){const x=P[k*3],z=P[k*3+2];let v=0;for(const [p,q]of[[0,0],[6,0],[-6,0],[0,6],[0,-6]])v+=cell.get(key(x+p,z+q))||0;E[k*2]=RINGS[(k/NA)|0]>200?.62:clamp(v*.16,0,1);}
  yield;
  const at=n=>new T.BufferAttribute(n,3),pa=at(P),na=at(N),ea=new T.BufferAttribute(E,2),cut=RINGS.findIndex(d=>d>200);
  for(let q=0;q<SEC;q++)for(const [j0,j1]of[[0,cut],[cut,nr-1]]){const ix=[],w=NA/SEC,bb=new T.Box3(),v=new T.Vector3();for(let j=j0;j<j1;j++){const st=j>=half?2:1;   // 離岸 40 公尺以上，角度方向減半；交界那一排補一個三角形，不留縫
      for(let i=q*w;i<(q+1)*w;i+=st){const i1=(i+st)%NA,a=j*NA+i,b=j*NA+i1,e=(j+1)*NA+i,f=(j+1)*NA+i1;if(Math.max(P[a*3+1],P[b*3+1],P[e*3+1],P[f*3+1])<-1.2)continue;ix.push(a,b,e,b,f,e);if(j===half&&st===2){const m=j*NA+i+1;ix.push(a,m,b);}bb.expandByPoint(v.fromArray(P,a*3));bb.expandByPoint(v.fromArray(P,f*3));bb.expandByPoint(v.fromArray(P,b*3));bb.expandByPoint(v.fromArray(P,e*3));}}
    if(!ix.length)continue;yield;const g=new T.BufferGeometry();g.setAttribute('position',pa);g.setAttribute('normal',na);g.setAttribute('aG',ea);g.setIndex(ix);g.boundingBox=bb;g.boundingSphere=bb.getBoundingSphere(new T.Sphere());const m=new T.Mesh(g,GROUND);m.renderOrder=j0?-1.86:-1.89;m.name='ShoreLand';m.matrixAutoUpdate=false;root.add(m);}
  const bb=new T.Box3(new T.Vector3(-600,-5,-600),new T.Vector3(600,300,600)),site={root};
  // 打亂順序：低畫質只畫前面一部分時，疏密仍然均勻
  const n=A.length/4,FA=new Float32Array(n*4),FB=new Float32Array(n*2),o=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[o[i],o[j]]=[o[j],o[i]];}o.forEach((i,k)=>{for(let q=0;q<4;q++)FA[k*4+q]=A[i*4+q];FB[k*2]=B[i*2];FB[k*2+1]=B[i*2+1];});
  const trees=WON.plantArrays(site,FA,FB,bb,{ring:kind==='ice'?[14,34,58]:[18,50,105]});root.add(trees);trees.renderOrder=-1.88;
  if(reeds.length&&W.reedMesh){const bins={};for(const p of reeds)(bins[Math.floor((Math.atan2(p[0],-p[2])+Math.PI)/(Math.PI*2)*18)]||=[]).push(p);const m4=new T.Matrix4(),q4=new T.Quaternion(),up=new T.Vector3(0,1,0),far=W.reedMesh.material.clone();far.envMapIntensity=.42;
    {const prev=W.reedMesh.material.onBeforeCompile;far.onBeforeCompile=(sh,r)=>{prev&&prev(sh,r);sh.uniforms.uHaze=X.uHaze;sh.uniforms.uHazeK=X.uHazeK;   // 對岸的蘆葦也要蒙上同一層空氣，不然水平線上會浮著一排黑刷子
      sh.vertexShader='varying vec3 vFar;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvFar=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader='varying vec3 vFar;\n'+WON.HAZE+'\n'+sh.fragmentShader.replace('#include <encodings_fragment>','if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vFar);\n#include <encodings_fragment>');};far.customProgramCacheKey=()=>'far-reed';}
    for(const k in bins){const L=bins[k],src=W.reedMesh,g=thinReeds(src.geometry);const m=new T.InstancedMesh(g,far,L.length),b=new T.Box3();L.forEach((p,i)=>{const e=new T.Vector3(p[0],p[1]-.05,p[2]);m.setMatrixAt(i,m4.compose(e,q4.setFromAxisAngle(up,p[4]),new T.Vector3(p[3]*.8,p[3]*1.35,p[3]*.8)));b.expandByPoint(e);});b.expandByScalar(3);g.boundingBox=b;g.boundingSphere=b.getBoundingSphere(new T.Sphere());m.name='ShoreReeds';m.frustumCulled=true;m.renderOrder=-1.9;m.receiveShadow=false;root.add(m);}}
  W.scene.add(root);root.updateMatrixWorld(true);return sets[kind]={root,site,trees,n};
}
const eye=new T.Vector3(),dir=new T.Vector3();
/* 先用小圖、大圖到了再換：慢網路時地面不會是一片黑 */
const swap=(u,name)=>{const small=WON.tex('s/'+name),big=WON.tex(name);u.value=small;late.push([u,big]);};const late=[];
let pics=false,lastAt=0;
function update(){
  const loc=G.loc||'lake',want=G.state==='home'?null:loc==='ice'?'ice':loc==='lake'?'lake':null;
  X.uSnow.value=want==='ice'?1:0;
  if(want&&!pics){pics=true;const u=GROUND.uniforms;swap(u.uRk,'lime_d.jpg');swap(u.uGr,'grass_d.jpg');swap(u.uSw,'snow_d.jpg');u.uRn.value=WON.tex('lime_n.jpg');u.uSo.value=W.mudTex;}
  for(let i=late.length;i--;)if(late[i][1].image){late[i][0].value=late[i][1];late.splice(i,1);}
  const now=performance.now(),gap=lastAt?now-lastAt:16;lastAt=now;
  if(want&&!sets[want]){   // 遮著黑幕時多做一點；畫面看得到時每幀最多 6 毫秒。很慢的裝置照比例多給，不會因為幀數少就等很久
    const job=jobs[want]||(jobs[want]=build(want)),stop=now+(G.state==='travel'||G.state==='intro'?clamp(gap*.6,26,500):clamp(gap*.12,6,16));while(performance.now()<stop)if(job.next().done){delete jobs[want];break;}}
  for(const k in sets){const on=k===want;sets[k].root.visible=on;}
  if(!want||!sets[want])return;const s=sets[want];W.camera.getWorldPosition(eye);W.camera.getWorldDirection(dir);
  const yaw=Math.atan2(-dir.x,-dir.z),pitch=Math.abs(dir.y),half=pitch>.72?3:Math.atan(Math.tan(W.camera.fov*Math.PI/360)*W.camera.aspect)/Math.max(.35,1-pitch*1.1),q=WON.tier();
  s.site.grove.update(eye,yaw,half,q==='low'?.42:q==='mid'?.72:1,true,1e9);
  const g=s.site.grove.sets;for(const k in g)g[k].m.renderOrder=-1.95+[8,34,80][+k[1]]*2e-4;
}
const before=W.onReflection;W.onReflection=on=>{before?.(on);for(const k in sets)if(sets[k].root.visible)sets[k].site.grove.reflect(on);};
return{update,sets,ready:()=>{const k=G.loc==='ice'?'ice':'lake';return !!sets[k]&&!!sets[k].trees.material.uniforms.uTr.value.image;},height:(k,x,z)=>KINDS[k].height(x,z)};
}
