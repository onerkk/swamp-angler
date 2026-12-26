/* ===== 魚缸裡的造景 =====
   淡水缸：苦草、皇冠草、紅宮廷、牛毛氈、水榕，留著原本的石頭與沉木。
   海水缸：活石堆成的礁、五種珊瑚（史密森尼標本掃描）、海葵、海扇、千手珊瑚。
   一個魚缸只有一份幾何、一次繪製；燈從正上方照下來，水面的光紋會在葉子和石頭上游動。 */
const GARDEN_TINT={poc:[[.90,.22,.40],[.34,.78,.30],[.92,.42,.52]],sec:[[.46,.24,.80],[.22,.46,.84],[.40,.70,.40]],val:[[.26,.40,.92],[.90,.68,.20],[.36,.78,.34]],fav:[[.24,.64,.20],[.60,.40,.14],[.20,.58,.40]],aga:[[.84,.34,.10],[.66,.14,.10],[.52,.24,.62]]};
function gardenRandom(s){s=(s*7919+17)%2147483647||1;return()=>(s=(s*16807)%2147483647)/2147483647;}
/* 整數格點的平滑雜訊：石頭起伏與草坪疏密用 */
function gardenNoise(x,y,z){const h=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s);},X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-X),v=f(y-Y),w=f(z-Z),l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(X,Y,Z),h(X+1,Y,Z),u),l(h(X,Y+1,Z),h(X+1,Y+1,Z),u),v),l(l(h(X,Y,Z+1),h(X+1,Y,Z+1),u),l(h(X,Y+1,Z+1),h(X+1,Y+1,Z+1),u),v),w)*2-1;}
function createTankGarden(T){
'use strict';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),U={uT:{value:0},uEye:{value:V()}},DRY=/^(nettle_plant|fern_02|grass_medium_01)/,low=()=>typeof window!=='undefined'&&window.__GFX==='low';
/* ---------- 幾何 ---------- */
function Bag(){
  const P=[],N=[],C=[],S=[],D=[],K=[],I=[],t=V(),n=V(),b=V(),a=V();
  const vert=(p,q,c,tr,sw,ph,k=0,d=null)=>{P.push(p.x,p.y,p.z);N.push(q.x,q.y,q.z);C.push(c[0],c[1],c[2],tr);S.push(sw,ph);D.push(d?d.x:0,d?d.y:0,d?d.z:0);K.push(k);return P.length/3-1;};
  /* 沿著 pts 的葉片：w(i) 半寬、dir 寬的方向、fold 中肋下凹、c(i) 顏色、s(i) 擺幅 */
  function leaf(pts,dir,w,c,tr,s,ph,fold=0){
    let prev=null;const m=pts.length;for(let i=0;i<m;i++){t.subVectors(pts[Math.min(m-1,i+1)],pts[Math.max(0,i-1)]).normalize();b.copy(dir).addScaledVector(t,-dir.dot(t)).normalize();n.crossVectors(b,t).normalize();const h=w(i),q=c(i),sw=s(i);let row;
      if(fold){const e=n.clone().addScaledVector(b,fold).normalize(),f=n.clone().addScaledVector(b,-fold).normalize();row=[vert(a.copy(pts[i]).addScaledVector(b,-h).addScaledVector(n,h*fold*.8),e,q,tr,sw,ph),vert(a.copy(pts[i]),n,[q[0]*1.25,q[1]*1.18,q[2]*1.2],tr*.8,sw,ph),vert(a.copy(pts[i]).addScaledVector(b,h).addScaledVector(n,h*fold*.8),f,q,tr,sw,ph)];}
      else row=[vert(a.copy(pts[i]).addScaledVector(b,-h),n,q,tr,sw,ph),vert(a.copy(pts[i]).addScaledVector(b,h),n,q,tr,sw,ph)];
      if(prev)for(let k=0;k<row.length-1;k++)I.push(prev[k],prev[k+1],row[k],row[k],prev[k+1],row[k+1]);prev=row;}
  }
  /* 圓管：r(i)、c(i)、s(i)；close(i) 收攏時的位移 */
  function tube(pts,sides,r,c,tr,s,ph,k=0,close=null){
    let prev=null;const m=pts.length,up=Math.abs(pts[m-1].y-pts[0].y)>.6*pts[0].distanceTo(pts[m-1])?V(1,0,.2):V(0,1,0);for(let i=0;i<m;i++){t.subVectors(pts[Math.min(m-1,i+1)],pts[Math.max(0,i-1)]).normalize();b.crossVectors(t,up).normalize();n.crossVectors(b,t).normalize();const row=[],h=r(i),d=close?close(i):null;
      for(let q=0;q<sides;q++){const g=q/sides*6.2832,x=Math.cos(g),y=Math.sin(g),nn=V().addScaledVector(b,x).addScaledVector(n,y);row.push(vert(a.copy(pts[i]).addScaledVector(nn,h),nn,c(i),tr,s(i),ph,k,d));}
      if(prev)for(let q=0;q<sides;q++){const e=(q+1)%sides;I.push(prev[q],row[q],prev[e],prev[e],row[q],row[e]);}prev=row;}
    const top=vert(a.copy(pts[m-1]).addScaledVector(t,r(m-1)*.8),t.clone(),c(m-1),tr,s(m-1),ph,k,close?close(m-1):null);for(let q=0;q<sides;q++)I.push(prev[q],top,prev[(q+1)%sides]);
  }
  /* 併入現成的幾何 */
  function mesh(p,nr,idx,mat,col,k,tr=()=>0){const o0=P.length/3,nm=new T.Matrix3().getNormalMatrix(mat),v=V(),q=V();for(let i=0;i<p.length/3;i++){v.set(p[i*3],p[i*3+1],p[i*3+2]).applyMatrix4(mat);q.set(nr[i*3],nr[i*3+1],nr[i*3+2]).applyMatrix3(nm).normalize();vert(v,q,col(i),tr(v,q),0,0,k);}for(let i=0;i<idx.length;i++)I.push(o0+idx[i]);}
  function done(){const g=new T.BufferGeometry(),f=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s));f('position',P,3);f('normal',N,3);f('aC',C,4);f('aS',S,2);f('aD',D,3);f('aK',K,1);g.setIndex(P.length/3>65535?new T.BufferAttribute(new Uint32Array(I),1):new T.BufferAttribute(new Uint16Array(I),1));g.computeBoundingSphere();g.boundingSphere.radius+=.12;return g;}
  return{leaf,tube,mesh,vert,I,done,get tris(){return I.length/3;}};
}
let ICO=null;
function ico(){if(ICO)return ICO;const g=(1+Math.sqrt(5))/2,p=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(v=>{const l=Math.hypot(...v);return v.map(x=>x/l);});let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(let s=0;s<3;s++){const m=new Map(),mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;if(m.has(k))return m.get(k);const v=p[a].map((x,i)=>x+p[b][i]),l=Math.hypot(...v);p.push(v.map(x=>x/l));m.set(k,p.length-1);return p.length-1;};f=f.flatMap(([a,b,c])=>{const x=mid(a,b),y=mid(b,c),z=mid(c,a);return[[a,x,z],[b,y,x],[c,z,y],[x,y,z]];});}
  return ICO={p,f:new Uint32Array(f.flat())};}
/* 一塊活石：凹凸有洞的球團 */
function rock(c,r,sy,sd){const{p,f}=ico(),P=new Float32Array(p.length*3);p.forEach((v,i)=>{const[x,y,z]=v,k=1+.30*gardenNoise(x*1.7+sd,y*1.7,z*1.7)+.17*gardenNoise(x*3.9,y*3.9+sd,z*3.9)-.13*Math.max(0,gardenNoise(x*6.7+sd*2,y*6.7,z*6.7))+.05*gardenNoise(x*13,y*13,z*13+sd);P[i*3]=c.x+x*r*k*1.12;P[i*3+1]=c.y+y*r*k*sy;P[i*3+2]=c.z+z*r*k;});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(new T.BufferAttribute(f,1));g.computeVertexNormals();return{p:P,n:g.attributes.normal.array,f,c,r,sy};}
/* ---------- 材質 ---------- */
const mats={};
function material(sea){const k=sea?'sea':'fresh';if(mats[k])return mats[k];return mats[k]=new T.ShaderMaterial({name:'garden-'+k,side:T.DoubleSide,uniforms:Object.assign({uTop:{value:sea?V(1.75,2.35,3.05):V(2.65,2.75,2.35)},uAbs:{value:sea?V(.46,.13,.07):V(.30,.13,.24)},uFill:{value:sea?V(.16,.30,.46):V(.20,.30,.22)},uSurf:{value:2.1},uGlow:{value:sea?.34:0}},U),
  vertexShader:`attribute vec4 aC;attribute vec2 aS;attribute vec3 aD;attribute float aK;uniform float uT;varying vec4 vC;varying vec3 vN,vP,vO;varying float vK;
    void main(){vec3 p=position;float a=aS.x,w=uT*1.05+aS.y;p+=aD*(.5+.5*sin(uT*1.9+aS.y*3.))*(.55+.45*sin(uT*.31+aS.y));p.x+=(sin(w+p.y*2.3)*.62+sin(w*.43+p.y*1.2)*.45+.25)*a;p.z+=(cos(w*.81+p.y*1.9)*.5+sin(w*.37))*a*.6;vO=position;vC=aC;vK=aK;vN=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(p,1.);vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader:`uniform vec3 uTop,uAbs,uFill,uEye;uniform float uT,uSurf,uGlow;varying vec4 vC;varying vec3 vN,vP,vO;varying float vK;
    float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float caustic(vec2 p){float t=uT*.8,a=sin(p.x*7.3+1.5*sin(p.y*5.1+t)+t*.9),b=sin(p.y*8.1+1.4*sin(p.x*6.3-t*.8)-t*.6);float k=1.-abs(a*.55+b*.45);return k*k*k*k*k;}
    void main(){
      vec3 n=normalize(vN);if(vK<.5&&!gl_FrontFacing)n=-n;vec3 v=normalize(uEye-vP),al=vC.rgb;float tr=vC.a,gl=.10,glow=0.;
      if(vK>1.5){float q=n3(vO*150.),d=clamp(length(fwidth(vO))*150.,0.,1.);q=mix(q,.5,d);al*=.62+.76*q;glow=uGlow*(.35+q);gl=.05;}
      else if(vK>.5){float w=length(fwidth(vO)),a=n3(vO*7.+3.),b=n3(vO*26.),e1=clamp(w*62.,0.,1.),e2=clamp(w*170.,0.,1.),c=mix(n3(vO*62.),.5,e1),d=mix(n3(vO*170.),.5,e2);
        // 底色是死珊瑚骨骼的褐與灰，上面一塊塊粉紫的鈣藻、向光面有薄薄的綠藻
        vec3 tan_=mix(vec3(.30,.235,.165),vec3(.155,.115,.085),smoothstep(.30,.75,b));al=mix(tan_,vec3(.37,.155,.235),smoothstep(.60,.70,a*.72+c*.30)*.85);al=mix(al,vec3(.50,.30,.34),smoothstep(.70,.80,n3(vO*11.+20.)*.7+c*.32)*.6);al=mix(al,vec3(.145,.185,.060),smoothstep(.56,.74,n3(vO*5.+11.)*.7+c*.3)*smoothstep(.1,.9,n.y)*.75);
        float hole=smoothstep(.70,.58,c*.62+d*.42);al*=(.30+.70*hole)*(.62+.72*d)*vC.a;tr=0.;gl=.05;
        vec3 e=vec3(.0035,0.,0.);vec3 q1=vec3(n3((vO+e.xyy)*62.)-n3(vO*62.),n3((vO+e.yxy)*62.)-n3(vO*62.),n3((vO+e.yyx)*62.)-n3(vO*62.)),q0=vec3(n3((vO+e.xyy*2.)*26.)-b,n3((vO+e.yxy*2.)*26.)-b,n3((vO+e.yyx*2.)*26.)-b);n=normalize(n-q0*2.0-q1*2.4*(1.-e1));}
      float dp=max(0.,uSurf-vP.y);vec3 at=exp(-uAbs*(dp*1.5+.25));float up=max(n.y,0.),dn=max(-n.y,0.),ca=caustic(vP.xz+vP.y*.35);
      vec3 E=uTop*at*(up*(.62+1.25*ca)+.10+.16*(n.y*.5+.5))+uFill*(.45+.55*max(0.,dot(n,v)));
      vec3 c=al*E;c+=al*vec3(1.15,1.05,.55)*uTop*at*(dn*.62+.12)*tr*(.8+.5*ca);
      c+=al*glow*uTop*at;c+=uTop*at*gl*pow(max(dot(n,normalize(v+vec3(0.,1.35,.15))),0.),28.);
      float dist=length(uEye-vP);c=mix(c,uFill*.55,1.-exp(-max(0.,dist-1.2)*.035));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`,extensions:{derivatives:true}});}
/* ---------- 種植 ---------- */
const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function vallis(B,r,x,y,z,surf,s){const n=6+Math.floor(r()*6),ph=x*3+r()*1.2;for(let i=0;i<n;i++){const a=r()*6.283,L=(surf-y)*(.72+.52*r()),til=.05+.16*r(),pts=[],m=10;let p=V(x+Math.cos(a)*.012,y-.01,z+Math.sin(a)*.012),d=V(Math.cos(a)*til,1,Math.sin(a)*til).normalize();const b=(r()-.5)*.10;
    for(let k=0;k<=m;k++){pts.push(p.clone());const over=p.y>surf-.05;if(over){d.y*=.15;d.x+=Math.cos(a)*.5+.25;d.z+=Math.sin(a)*.3;d.normalize();}else{d.x+=Math.cos(a+k*.5)*b*.6;d.z+=Math.sin(a+k*.5)*b*.6;d.normalize();}p=p.clone().addScaledVector(d,L/m);p.y=Math.min(p.y,surf-.012);}
    const w=(.0060+.0035*r())*(.6+.4*s),old=r()<.10,c0=[.06,.13,.022],c1=old?[.34,.25,.07]:mixc([.13,.29,.045],[.24,.42,.08],r());B.leaf(pts,V(Math.cos(a+1.57+b*3),0,Math.sin(a+1.57+b*3)),k=>w*(k===0?.7:k>m-2?(m-k)*.42+.10:1),k=>mixc(c0,c1,Math.min(1,k/m*1.4)),.85,k=>Math.pow(k/m,1.5)*.055*s,ph+r()*.7);}}
function sword(B,r,x,y,z,s,rich=1){const n=Math.round((11+r()*6)*rich);for(let i=0;i<n;i++){const a=i*2.399+r()*.3,e=.25+.75*(i/n),L=(.24+.18*r())*s*(.7+.45*(1-e*.4)),out=.25+.85*(1-i/n),pts=[],m=8;for(let k=0;k<=m;k++){const t=k/m,q=out*(t*.55+t*t*.55);pts.push(V(x+Math.cos(a)*L*q*.95,y+L*(t*1.05-out*.42*t*t),z+Math.sin(a)*L*q*.95));}
    const w=.021*s*(.85+.4*r()),c1=mixc([.10,.30,.035],[.20,.42,.06],r());B.leaf(pts,V(-Math.sin(a),0,Math.cos(a)),k=>{const t=k/m;return t<.30?w*.10+w*.3*Math.max(0,t-.16):w*Math.pow(Math.max(0,Math.sin(Math.min(1,(t-.24)/.76)*3.1416)),.62)+w*.02;},k=>mixc([.09,.17,.03],c1,Math.min(1,k/m*1.8)),.72,k=>Math.pow(k/m,2)*.012*s,a+x*4,.34);}}
function redstem(B,r,x,y,z,h,s){const n=Math.max(6,Math.round(h/(.026*s))),ph=x*5+z*3,ax=(r()-.5)*.16,az=(r()-.5)*.16,at=t=>V(x+ax*h*t*t+Math.sin(t*5+ph)*.008,y+h*t,z+az*h*t*t);const S=[];for(let k=0;k<=5;k++)S.push(at(k/5));B.tube(S,3,()=>.0018*s,k=>mixc([.12,.10,.03],[.42,.10,.05],k/5),.3,k=>Math.pow(k/5,1.6)*.022*s,ph);
  for(let k=1;k<=n;k++){const t=k/n,c=mixc([.17,.24,.045],[.72,.10,.055],Math.min(1,Math.max(0,(t-.18)*1.35))),p=at(t),L=(.024+.010*r())*s*(k>n-2?.62:1),w=k%2?0:1.57;for(let q=0;q<4;q++){const a=q*1.571+w*.5+r()*.25,up=.30+.55*t+(k>n-2?.8:0),pts=[p,V(p.x+Math.cos(a)*L*.55,p.y+L*.55*up,p.z+Math.sin(a)*L*.55),V(p.x+Math.cos(a)*L,p.y+L*(up*.75),p.z+Math.sin(a)*L)];B.leaf(pts,V(-Math.sin(a),0,Math.cos(a)),i=>[.0016,.0062,.0008][i]*s,()=>c,.9,()=>Math.pow(t,1.6)*.022*s,ph);}}}
function anubias(B,r,p,n0,s){const n=6+Math.floor(r()*4);for(let i=0;i<n;i++){const a=i*2.399+r()*.5,L=(.075+.05*r())*s,pts=[],m=6;for(let k=0;k<=m;k++){const t=k/m;pts.push(V(p.x+n0.x*.004+Math.cos(a)*L*(t*.75+t*t*.2),p.y+L*(t*1.1-.62*t*t),p.z+n0.z*.004+Math.sin(a)*L*(t*.75+t*t*.2)));}const c=mixc([.035,.13,.022],[.07,.21,.035],r());B.leaf(pts,V(-Math.sin(a),0,Math.cos(a)),k=>{const t=k/m;return t<.34?.0014*s:.021*s*Math.pow(Math.max(0,Math.sin(Math.min(1,(t-.28)/.72)*3.1416)),.55)+.0006;},()=>c,.35,k=>k/m*.002,a,.22);}}
function lawn(B,r,box,gy,rocks,want,s){const{x0,x1,z0,z1}=box;let n=0;for(let i=0;i<want*2.6&&n<want;i++){const x=x0+.03+(x1-x0-.06)*r(),f=1-Math.pow(r(),1.5),z=z0+(z1-z0)*(.36+.62*f),k=gardenNoise(x*3.1+7,0,z*3.1)+.55*gardenNoise(x*9,3,z*9);if(k<-.02+.25*(1-f))continue;if(rocks.some(q=>x>q.min.x+.03&&x<q.max.x-.03&&z>q.min.z+.03&&z<q.max.z-.03))continue;const y=gy(x,z),h=(.024+.034*r())*(1+k*.45)*s,a=r()*6.283,l=(r()-.5)*.7,p=V(x+l*h*Math.cos(a),y+h,z+l*h*Math.sin(a)),w=.0016+.0010*r(),c=mixc([.12,.30,.030],[.26,.46,.07],r()),nn=V(l*Math.cos(a)*.4,.75,.45).normalize(),ph=x*4+z*3;
    const q=[B.vert(V(x-w*Math.sin(a),y-.004,z+w*Math.cos(a)),nn,[c[0]*.42,c[1]*.42,c[2]*.42],.5,0,ph),B.vert(V(x+w*Math.sin(a),y-.004,z-w*Math.cos(a)),nn,[c[0]*.42,c[1]*.42,c[2]*.42],.5,0,ph),B.vert(p,nn,c,.8,.004,ph)];B.I.push(q[0],q[1],q[2]);n++;}}
function anemone(B,r,p,R0,s,tone){const n=low()?46:86;B.tube([V(p.x,p.y-.02,p.z),V(p.x,p.y+R0*.22,p.z),V(p.x,p.y+R0*.40,p.z)],9,i=>R0*[.42,.46,.62][i],()=>[.30,.16,.12],.2,()=>0,0);
  for(let i=0;i<n;i++){const u=Math.sqrt((i+.5)/n),a=i*2.39996,L=R0*(.72+.40*r())*(1.05-.25*u),x=Math.cos(a),z=Math.sin(a),out=u*1.05,pts=[],m=5;for(let k=0;k<=m;k++){const t=k/m;pts.push(V(p.x+x*(R0*.60*u+L*out*(t*.85-.18*t*t)),p.y+R0*.40+L*(t*(1.05-.55*u)-.42*u*t*t),p.z+z*(R0*.60*u+L*out*(t*.85-.18*t*t))));}
    B.tube(pts,5,k=>R0*[.052,.050,.046,.042,.046,.036][k],k=>k>4?tone[1]:mixc(tone[0],tone[2],k/m),.95,k=>Math.pow(k/m,1.3)*.020*s,a*1.7+u*2,0);}}
function xenia(B,r,p,n0,s){const n=low()?10:22;for(let i=0;i<n;i++){const a=i*2.39996,u=Math.sqrt(i/n)*.075*s,x=p.x+Math.cos(a)*u,z=p.z+Math.sin(a)*u,h=(.045+.03*r())*s,y=p.y-u*.35,c=mixc([.55,.42,.46],[.70,.58,.52],r()),ph=r()*6.28;B.tube([V(x,y-.01,z),V(x+Math.cos(a)*u*.2,y+h*.6,z+Math.sin(a)*u*.2),V(x+Math.cos(a)*u*.35,y+h,z+Math.sin(a)*u*.35)],4,()=>.0038*s,()=>c,.6,k=>k*.002,ph);const cx=x+Math.cos(a)*u*.35,cz=z+Math.sin(a)*u*.35,cy=y+h;
    for(let q=0;q<8;q++){const g=q*.7854+ph,L=.018*s,tip=V(cx+Math.cos(g)*L,cy+L*.35,cz+Math.sin(g)*L),d=V(-Math.cos(g)*L*.75,L*.85,-Math.sin(g)*L*.75),w=.0034*s,nn=V(Math.cos(g)*-.3,.95,Math.sin(g)*-.3).normalize(),e=V(-Math.sin(g)*w,0,Math.cos(g)*w),mid=V(cx+Math.cos(g)*L*.6,cy+L*.12,cz+Math.sin(g)*L*.6),d2=d.clone().multiplyScalar(.42);
      const v=[B.vert(V(cx,cy-.001,cz),nn,c,.7,.004,ph,0),B.vert(mid.clone().sub(e),nn,c,.7,.004,ph,0,d2),B.vert(mid.clone().add(e),nn,c,.7,.004,ph,0,d2),B.vert(tip,nn,[c[0]*1.2,c[1]*1.2,c[2]*1.2],.7,.004,ph,0,d)];B.I.push(v[0],v[1],v[2],v[1],v[3],v[2]);}}}
function seafan(B,r,p,h,yaw,c,s){const cx=Math.cos(yaw),cz=Math.sin(yaw);let left=low()?70:170;const go=(x,y,a,L,w,d)=>{if(left--<=0||d>7)return;const x2=x+Math.sin(a)*L,y2=y+Math.cos(a)*L,wob=gardenNoise(x*20,y*20,yaw)*.012,A=V(p.x+cx*x,p.y+y,p.z+cz*x),C=V(p.x+cx*x2-cz*wob,p.y+y2,p.z+cz*x2+cx*wob);B.tube([A,C],4,i=>w*(i?.82:1),()=>[c[0]*(.7+.5*y2/h),c[1]*(.7+.5*y2/h),c[2]*(.7+.5*y2/h)],.55,i=>Math.pow(Math.max(0,(i?y2:y)/h),1.6)*.020*s,yaw*4,2);
    const f=y2/h<1?1:0;if(!f)return;go(x2,y2,a+(r()-.5)*.35,L*(.86+.2*r()),w*.84,d+1);if(r()<.86)go(x2,y2,a+(r()<.5?-1:1)*(.45+.35*r()),L*(.72+.3*r()),w*.72,d+1);};go(0,-.02,0,h*.20,.0062*s,0);go(0,h*.10,.75,h*.16,.0046*s,2);go(0,h*.10,-.75,h*.16,.0046*s,2);}
/* ---------- 珊瑚模型 ---------- */
let models=null,asked=false;
function coral(){if(models||asked)return;asked=true;new T.GLTFLoader().load('models/wonders/coral.glb',g=>{const q={};g.scene.updateMatrixWorld(true);g.scene.traverse(m=>{if(!m.isMesh)return;const k=(m.name.match(/[a-z]{3}[01]/)||m.parent&&m.parent.name.match(/[a-z]{3}[01]/)||[])[0];if(k)q[k]=m.geometry;});models=q;},undefined,()=>{models={};});}
/* ---------- 蓋一座 ---------- */
function make(g,info){
  const{box,sea,rocks,gy}=info,B=Bag(),W=box.x1-box.x0,D=box.z1-box.z0,H=box.yt-box.yb,s=Math.max(.42,Math.min(1,H/1.5)),r=gardenRandom(Math.round(W*100+(sea?7:3))),q=low()?.5:1,X=u=>box.x0+W*u,Z=w=>box.z0+D*w;
  if(!sea){
    const grove=(u0,u1,n)=>{for(let i=0;i<n*q;i++){const u=u0+(u1-u0)*r(),w=.04+.26*r()*r();vallis(B,r,X(u),gy(X(u),Z(w)),Z(w),box.yt-.02,s);}};grove(.02,.20,15*W/3.9+3);grove(.80,.98,13*W/3.9+3);grove(.42,.56,5*W/3.9+2);
    for(const[u,w,n,h]of[[.285,.22,17,.52],[.70,.20,19,.64],[.60,.30,9,.36]])for(let i=0;i<n*q*Math.max(.6,W/3.9);i++){const a=r()*6.283,k=Math.sqrt(r())*.17*Math.max(.5,W/3.9),x=X(u)+Math.cos(a)*k*1.35,z=Math.max(box.z0+.04,Z(w)+Math.sin(a)*k);redstem(B,r,x,gy(x,z)-.008,z,H*h*(.80+.35*r())*(1-k*.9),s*1.15);}
    for(const[u,w,k]of W>2.6?[[.13,.52,1.05],[.385,.44,1.25],[.505,.62,.72],[.80,.50,1.15],[.93,.62,.8]]:[[.20,.50,1],[.74,.48,1.05]])sword(B,r,X(u),gy(X(u),Z(w))-.01,Z(w),s*k*1.25,q);
    lawn(B,r,box,gy,rocks.map(o=>o.box),Math.round(4600*q*Math.max(.35,W*D/6.3)),Math.max(.7,s));
    for(const o of rocks){const L=top(o.points,.5,.11*s,r,2);for(const p of L)anubias(B,r,p.p,p.n,s*1.1);}
  }else{
    const R=[],big=W>2.6,L=big?[[.60,.00,.40,.34,.80],[.72,.02,.46,.33,.85],[.50,.00,.34,.26,.8],[.65,.23,.30,.30,.80],[.76,.26,.28,.25,.8],[.70,.45,.24,.22,.78],[.83,.02,.36,.24,.75],[.24,.00,.42,.30,.78],[.14,.02,.36,.25,.8],[.20,.21,.30,.23,.78],[.33,.0,.50,.17,.7],[.91,.0,.60,.13,.7],[.43,.0,.66,.10,.7]]:[[.62,.0,.40,.34,.8],[.76,.04,.42,.28,.8],[.68,.30,.32,.24,.8],[.22,.0,.45,.26,.8],[.30,.18,.36,.19,.8]];
    const S=big?1.12:Math.min(W/2.4,H/1.05);L.forEach(([u,y,w,rr,sy],i)=>{const x=X(u),z=Z(w),k=rr*S*(big?1:.92);R.push(rock(V(x,gy(x,z)+y*H*.92+k*sy*.45,z),k,sy,i*3.7+1));});
    // 石頭之間的暗處：往外走幾公分就碰到別塊石頭，或朝下，就暗
    const ao=me=>(p,n)=>{let a=1;for(const d of[.04,.10,.20]){tmp.copy(p).addScaledVector(n,d*S);if(R.some((o,e)=>e!==me&&inside(o,tmp,.96)))a-=.24;}return Math.max(.14,a*(.50+.50*Math.min(1,n.y*.7+.75)));};
    R.forEach((k,i)=>B.mesh(k.p,k.n,k.f,new T.Matrix4(),()=>[1,1,1],1,ao(i)));
    const spots=[];R.forEach((k,i)=>{for(let j=0;j<k.p.length/3;j++){const n=V(k.n[j*3],k.n[j*3+1],k.n[j*3+2]);if(n.y<.40)continue;const p=V(k.p[j*3],k.p[j*3+1],k.p[j*3+2]);if(R.some((o,e)=>e!==i&&inside(o,p,1.02)))continue;spots.push({p,n});}});
    for(let i=spots.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[spots[i],spots[j]]=[spots[j],spots[i]];}
    const used=[],take=(d,f)=>{for(const o of spots)if((!f||f(o))&&!used.some(u=>u.p.distanceTo(o.p)<d+u.d)){used.push({p:o.p,d});return o;}return null;},yh=o=>(o.p.y-box.yb)/H;
    // 海葵先佔一個開闊的位置，再放珊瑚
    let a=take(.15*S,o=>yh(o)>.22&&o.n.y>.78&&o.p.z>Z(.34));if(a)anemone(B,r,a.p,.105*S,S,[[.44,.34,.20],[.95,.38,.62],[.64,.50,.30]]);a=take(.13*S,o=>o.n.y>.7&&o.p.x<X(.4));if(a)anemone(B,r,a.p,.085*S,S,[[.20,.36,.16],[.62,.78,.30],[.34,.56,.22]]);
    const K=models||{},put=(k,size,o,lv)=>{const src=K[k+lv]||K[k+'0'];if(!src||!o)return;const at=src.attributes,co=at.color||at.aCo,t=GARDEN_TINT[k][Math.floor(r()*3)],m=new T.Matrix4(),up=V(0,1,0).lerp(o.n,.45).normalize(),qt=new T.Quaternion().setFromUnitVectors(V(0,1,0),up).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),r()*6.283));m.compose(o.p.clone().addScaledVector(up,-.02*size),qt,V(size,size,size));const c1=co.array instanceof Float32Array?1:co.array instanceof Uint16Array?65535:255,cs=co.itemSize;
      B.mesh(at.position.array,at.normal.array,src.index.array,m,i=>{const ao=.30+.85*co.array[i*cs]/c1,tp=co.array[i*cs+1]/c1,e=Math.max(0,(tp-.5)*2);return[(t[0]*(.55+.5*tp)+.55*e*e)*ao,(t[1]*(.55+.5*tp)+.52*e*e)*ao,(t[2]*(.55+.5*tp)+.45*e*e)*ao];},2,()=>.12);};
    const n=low()?.55:1,list=big?[['val',.42,.20,.42,0],['sec',.44,.22,.48,0],['poc',.30,.15,.30,0],['val',.34,.17,.25,0],['poc',.26,.13,.12,0],['fav',.24,.13,0,0],['aga',.32,.15,.05,0],['sec',.32,.16,.2,0],['fav',.18,.11,0,1],['poc',.20,.10,.1,1],['val',.24,.12,.1,1],['aga',.22,.11,0,1],['fav',.15,.09,0,1],['poc',.15,.08,0,1],['sec',.20,.10,.1,1],['val',.18,.09,0,1],['fav',.13,.08,0,1],['aga',.16,.09,0,1],['poc',.22,.11,.15,1],['val',.20,.10,.05,1],['sec',.24,.12,.1,1],['fav',.16,.09,0,1],['poc',.17,.09,0,1]]:[['val',.30,.15,.25,0],['poc',.24,.12,.1,0],['sec',.28,.14,.15,0],['fav',.17,.10,0,1],['aga',.20,.11,0,1],['poc',.14,.08,0,1],['fav',.12,.07,0,1]];
    list.slice(0,Math.round(list.length*n)).forEach(([k,z,d,h,lv])=>put(k,z*S,take(d*S*.80,o=>yh(o)>h),low()?1:lv));
    for(let i=0;i<(big?6:3)*n;i++){const o=take(.075*S);if(o)xenia(B,r,o.p,o.n,S);}
    [[.545,.12,.44,.1,[.42,.10,.40]],[.86,.14,.50,-.25,[.78,.42,.08]],[.30,.10,.40,.2,[.70,.13,.10]]].slice(0,big?3:2).forEach(([u,w,h,y,c])=>{const x=X(u),z=Z(w);seafan(B,r,V(x,gy(x,z),z),h*S*1.15,y,c,S);});
  }
  const m=new T.Mesh(B.done(),material(sea));m.name='TankGarden';m.raycast=()=>{};m.userData.garden=true;m.onBeforeRender=(R,S,c)=>{U.uEye.value.setFromMatrixPosition(c.matrixWorld);m.material.uniforms.uSurf.value=box.yt;};m.renderOrder=-1;m.castShadow=m.receiveShadow=false;g.add(m);m.userData.tris=B.tris;return m;
}
const tmp=V(),inside=(o,p,k)=>{const x=(p.x-o.c.x)/(o.r*1.12),y=(p.y-o.c.y)/(o.r*o.sy),z=(p.z-o.c.z)/o.r;return x*x+y*y+z*z<k*k*.92;};
/* 石頭表面朝上的點，彼此隔開 */
function top(points,ny,gap,r,want){const L=points.filter(o=>o.n.y>ny),out=[];for(let i=0;i<60&&out.length<want&&L.length;i++){const o=L[Math.floor(r()*L.length)];if(!out.some(q=>q.p.distanceTo(o.p)<gap))out.push(o);}return out;}
/* ---------- 每隔一會看一次魚缸 ---------- */
const world=new T.Box3();
function look(g){
  const d=g.userData.garden||(g.userData.garden={n:-1,t:0,done:false}),matName=m=>{const a=Array.isArray(m.material)?m.material[0]:m.material;return a&&a.name||'';},srcOf=m=>{const a=Array.isArray(m.material)?m.material[0]:m.material,i=a&&a.map&&a.map.image;return String(i&&(i.__assetURL||i.src)||'');};
  for(const c of g.children)if(c.isInstancedMesh&&DRY.test(matName(c)))c.visible=false;   // 陸生植物（蕁麻、蕨、草）不該長在水裡
  if(d.done||g.children.length!==d.n){if(!d.done){d.n=g.children.length;d.t=0;}if(!d.done||!d.sea)return;}
  const water=g.children.find(c=>c.isMesh&&c.geometry.parameters&&c.geometry.parameters.depth&&c.material.isShaderMaterial),bed=g.children.find(c=>c.isMesh&&/clean_pebbles|coral_gravel/.test(srcOf(c))&&c.geometry.attributes.position.count>120),sea=!!bed&&/coral/.test(srcOf(bed));
  if(sea){d.sea=true;coral();if(!bed.userData.white){bed.userData.white=true;bed.material=bed.material.clone();bed.material.color.setRGB(1.75,1.66,1.48);}g.children.forEach(c=>{let k='';c.traverse(m=>{if(!k&&m.isMesh)k=matName(m);});if(/^(rock_moss|dry_branch)/.test(k))c.visible=false;});}   // 海水缸不會有長青苔的石頭和樹枝
  if(d.done)return;d.t++;if(!water||!bed||d.t<3||sea&&!models)return;
  g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert();world.setFromObject(water).applyMatrix4(inv);const box={x0:world.min.x+.02,x1:world.max.x-.02,yb:world.min.y,yt:world.max.y,z0:world.min.z+.02,z1:world.max.z-.02};
  // 底砂高度：量底砂網格最近的三個點
  const P=[],p=bed.geometry.attributes.position,mm=inv.clone().multiply(bed.matrixWorld),v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mm);P.push([v.x,v.y,v.z]);}const gy=(x,z)=>{let a=[9,0],b=[9,0],c=[9,0];for(const q of P){const e=Math.hypot(q[0]-x,q[2]-z);if(e<a[0]){c=b;b=a;a=[e,q[1]];}else if(e<b[0]){c=b;b=[e,q[1]];}else if(e<c[0])c=[e,q[1]];}const w=[a,b,c].map(o=>1/(o[0]+.004));return(a[1]*w[0]+b[1]*w[1]+c[1]*w[2])/(w[0]+w[1]+w[2]);};
  const rocks=[];if(!sea)for(const c of g.children){let k='',M=[];c.traverse(m=>{if(m.isMesh){k=k||matName(m);M.push(m);}});if(!/^rock_moss/.test(k)||!c.visible)continue;const points=[],n=V();for(const m of M){const q=inv.clone().multiply(m.matrixWorld),nm=new T.Matrix3().getNormalMatrix(q),a=m.geometry.attributes;for(let i=0;i<a.position.count;i+=23)points.push({p:V().fromBufferAttribute(a.position,i).applyMatrix4(q),n:n.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize().clone()});}rocks.push({box:new T.Box3().setFromObject(c).applyMatrix4(inv),points});}
  d.done=true;return make(g,{box,sea,rocks,gy});
}
return{look,tick(dt){U.uT.value+=dt;},make,isSea:g=>!!(g.userData.garden&&g.userData.garden.sea)};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createTankGarden,gardenRandom,gardenNoise,GARDEN_TINT};
