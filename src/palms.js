/* ===== 椰子樹 =====
   依真實椰子樹的長法：樹幹細長、基部膨大、微彎，表面是一圈圈葉痕；樹冠約三十片羽葉照 137.5 度螺旋長出，
   新葉直立、成葉平展下垂、最老的枯黃貼著樹幹；每片葉軸兩側的小葉各自成一片會下垂的曲面。
   整棵樹共用一張貼圖（tools/wonders/palm.py），遠近兩級，一個種類一次畫完。 */
function createPalms(T,c){
'use strict';
const {U,tex}=c,TILE=2.4;let mat=null;
function material(){
  if(mat)return mat;const map=tex('palm.webp');map.encoding=T.sRGBEncoding;map.anisotropy=4;
  mat=new T.MeshStandardMaterial({map,alphaTest:.40,side:T.DoubleSide,roughness:.58,envMapIntensity:1.0});
  mat.onBeforeCompile=sh=>{sh.uniforms.uT=U.uTime;sh.uniforms.uWindV=U.uWind;sh.uniforms.uSun=U.uSunDir;sh.uniforms.uSunK=U.uSunVis;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aSway;uniform float uT;uniform vec3 uWindV;varying vec3 vPw;varying vec2 vSw;').replace('#include <begin_vertex>',`#include <begin_vertex>
      float id=instanceMatrix[3][0]*.71+instanceMatrix[3][2]*.37,gu=.20+uWindV.z*1.15;vSw=aSway;
      float bend=position.y*position.y*.010*gu;transformed.x+=bend*sin(uT*.62+id);transformed.z+=bend*cos(uT*.53+id*1.7);
      float s2=aSway.x*aSway.x;transformed.y+=(sin(uT*1.55+id+position.x*6.+position.z*5.)*.030+sin(uT*3.7+aSway.y*41.)*.009*aSway.x)*s2*gu;
      transformed.xz+=vec2(sin(uT*1.21+aSway.y*17.+id),cos(uT*1.07+aSway.y*23.+id))*.016*s2*gu;
      vPw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSun;uniform float uSunK;varying vec3 vPw;varying vec2 vSw;')
      .replace('#include <alphatest_fragment>','{vec2 a=dFdx(vUv)*1024.,b=dFdy(vUv)*1024.;diffuseColor.a*=1.+.13*max(0.,.5*log2(max(dot(a,a),dot(b,b))));}\n#include <alphatest_fragment>')   // 小葉很細：縮小時補回透明度，遠看樹冠才不會變稀
      .replace('#include <color_fragment>','#include <color_fragment>\nfloat leaf_=step(.001,vSw.x);diffuseColor.rgb*=mix(vec3(1.12),mix(vec3(2.15,1.95,1.75),vec3(1.15,1.2,1.0),smoothstep(.62,.12,vSw.x)),leaf_);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,roughnessFactor,step(.001,vSw.x));')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.62,.80,.22)*pow(max(0.,dot(normalize(vPw-cameraPosition),uSun)),3.)*uSunK*.75*step(.001,vSw.x);');};
  mat.customProgramCacheKey=()=>'coconut';return mat;
}
/* 高度 1 的一棵樹；葉長、葉寬都以樹高為單位（九公尺高的樹，葉長約四公尺半） */
function geometry(seed,lod){
  let s=seed*977+13;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,P=[],N=[],V=[],A=[],I=[];
  const add=(x,y,z,nx,ny,nz,u,v,a,b)=>{const l=Math.hypot(nx,ny,nz)||1;P.push(x,y,z);N.push(nx/l,ny/l,nz/l);V.push(u,v);A.push(a,b);};
  const row=(r,v)=>1-(r+.006+v*.985)/4;
  const lean=.10+.24*rnd(),hook=.05*(rnd()-.3),cx=t=>lean*Math.pow(t,1.55)-hook*Math.sin(t*3.1),R=lod?5:9,S=lod?5:18;
  for(let k=0;k<=S;k++){const t=k/S,r=.0088+.0058*(1-t)+.020*Math.exp(-t*17)+.0035*sm(.93,1,t),dx=(cx(Math.min(1,t+.02))-cx(Math.max(0,t-.02)))/.04;
    for(let j=0;j<=R;j++){const a=j/R*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);add(cx(t)+ca*r,t-dx*ca*r*.6,sa*r,ca,-dx*ca,sa,t*9/TILE,row(3,j/R),0,0);}
    if(k)for(let j=0;j<R;j++){const a=(k-1)*(R+1)+j,b=a+R+1;I.push(a,b,a+1,a+1,b,b+1);}}
  const tx=cx(1),F=lod?17:31,M=lod?5:10,dry=lod?1:3;
  for(let f=0;f<F;f++){
    const old=f>=F-dry,q=old?1:f/(F-dry),az=f*2.399963+(rnd()-.5)*.35,ca=Math.cos(az),sa=Math.sin(az),L=(.50+.09*rnd())*(q<.12?.62+3*q:1)*(old?.80:1),r=old?2:q<.24?0:1;
    let e=old?-1.05-.35*rnd():1.42-1.62*Math.pow(q,.86)+(rnd()-.5)*.24,x=.008,y=.985+.02*(1-q);const sag=old?.35:.55+1.15*q*(1-.35*q)+.25*rnd(),wide=.092*(.92+.2*rnd())*(old?.8:1),yaw=(rnd()-.5)*.35,base=P.length/3,rows=lod?2:3;
    for(let k=0;k<=M;k++){const t=k/M,tw=yaw*t,c1=Math.cos(az+tw),s1=Math.sin(az+tw),ux=-Math.sin(e),uy=Math.cos(e);
      // 小葉：新葉往上揚成 V 形，成葉尖端下垂，老葉整排掛下來
      const up=old?-1.25:.55-1.05*q,tip=old?-1.45:.10-1.35*q-.35*rnd();
      for(const side of[-1,1])for(let j=0;j<rows;j++){const w=rows===2?j:j/2,a1=w<=.5?up:(up+tip)*.5,h=w*wide*Math.cos(a1),v=w*wide*Math.sin(a1)*.92,ox=x*c1-side*s1*h+ux*c1*v,oz=x*s1+side*c1*h+ux*s1*v,oy=y+uy*v;
        add(tx+ox,oy,oz,ux*c1*.75-side*s1*.42*w+c1*.18,uy*.8+.28,ux*s1*.75+side*c1*.42*w+s1*.18,.004+t*.990,row(r,w),.16+.84*t,f/F);}
      if(k)for(let sd=0;sd<2;sd++)for(let j=0;j<rows-1;j++){const w=rows*2,a=base+(k-1)*w+sd*rows+j,b=a+w;I.push(a,b,a+1,a+1,b,b+1);}
      x+=Math.cos(e)*L/M;y+=Math.sin(e)*L/M;e-=sag/M*(.55+.9*t);if(e<-1.5)e=-1.5;}
  }
  if(!lod)for(let k=0;k<7;k++){const a=k*2.4+rnd(),d=.020+.010*rnd(),y=.958-.026*rnd(),r=.0125+.002*rnd(),b=P.length/3,g=k%3===2?2:0;   // 椰果：一串掛在葉腋下
    for(let i=0;i<=5;i++)for(let j=0;j<=6;j++){const p=i/5*Math.PI,o=j/6*Math.PI*2,nx=Math.sin(p)*Math.cos(o),ny=Math.cos(p),nz=Math.sin(p)*Math.sin(o);add(tx+Math.cos(a)*d+nx*r,y+ny*r*1.22,Math.sin(a)*d+nz*r,nx,ny,nz,.22,row(g,.004),0,0);}
    for(let i=0;i<5;i++)for(let j=0;j<6;j++){const p=b+i*7+j,q=p+7;I.push(p,p+1,q,p+1,q+1,q);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(V,2));g.setAttribute('aSway',new T.Float32BufferAttribute(A,2));g.setIndex(I);return g;
}
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/* list：[x,y,z,高度,方位]。回傳 update(眼睛在該地點的座標)：近的畫細、遠的畫簡 */
function plant(root,list){
  const sets=[],m=material(),tm=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),v=new T.Vector3(),sc=new T.Vector3(),KINDS=4;
  for(let k=0;k<KINDS;k++){const L=list.filter((_,i)=>i%KINDS===k);if(!L.length)continue;
    const mats=L.map(p=>{const h=p[3]*1.28;return tm.clone().compose(v.set(p[0],p[1]-.18,p[2]),q.setFromAxisAngle(up,p[4]),sc.set(h,h,h));}),box=new T.Box3();for(const p of L)box.expandByPoint(v.set(p[0],p[1],p[2]));box.expandByScalar(11);
    const make=lod=>{const g=geometry(k+1,lod);g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());const im=new T.InstancedMesh(g,m,L.length);im.frustumCulled=true;im.castShadow=!lod;im.receiveShadow=true;im.renderOrder=-3;im.name='Palm-'+k+(lod?'-far':'');im.count=0;root.add(im);return im;};
    sets.push({L,mats,hi:make(0),lo:make(1)});}
  let last=null;
  const update=e=>{if(last&&Math.hypot(e.x-last.x,e.z-last.z)<3&&Math.abs(e.y-last.y)<4)return;last={x:e.x,y:e.y,z:e.z};
    for(const s of sets){let a=0,b=0;s.L.forEach((p,i)=>{const near=Math.hypot(p[0]-e.x,p[1]+6-e.y,p[2]-e.z)<c.range();if(near)s.hi.setMatrixAt(a++,s.mats[i]);else s.lo.setMatrixAt(b++,s.mats[i]);});s.hi.count=a;s.lo.count=b;s.hi.visible=a>0;s.lo.visible=b>0;s.hi.instanceMatrix.needsUpdate=s.lo.instanceMatrix.needsUpdate=true;}};
  update({x:1e6,y:0,z:0});return{update,sets};
}
return{plant,geometry};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createPalms};
