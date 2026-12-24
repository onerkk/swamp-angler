/* ===== 珊瑚礁 =====
   五種珊瑚都是史密森尼博物館的標本掃描（tools/wonders/coral.py）：萼形柱珊瑚、桌形軸孔珊瑚、鹿角軸孔珊瑚、角菊珊瑚、薄層珊瑚。
   種在溫暖海域水深一到六公尺的礁盤上，成叢生長；走水下繪製流程，透過水面看會跟著折射晃動，也會被水中的光紋掃過。 */
function createCorals(T,W,c){
'use strict';
const KIND=['poc','sec','val','fav','aga'];
/* 活珊瑚的顏色（線性）：每種幾個常見色 */
const TINT={poc:[[.86,.22,.30],[.74,.44,.13],[.88,.34,.50]],sec:[[.46,.26,.68],[.58,.42,.14],[.24,.48,.62]],val:[[.66,.46,.17],[.20,.40,.76],[.80,.54,.22]],fav:[[.36,.54,.15],[.58,.40,.14],[.24,.54,.32]],aga:[[.58,.26,.12],[.66,.42,.14],[.44,.20,.44]]};
let models=null,wait=[],asked=0;
function load(f){if(models)return f(models);wait.push(f);if(asked)return;asked=1;new T.GLTFLoader().load(c.path+'coral.glb',g=>{const o={};g.scene.traverse(m=>{if(!m.isMesh)return;const k=(m.name.match(/[a-z]{3}[01]/)||m.parent.name.match(/[a-z]{3}[01]/)||[])[0],q=m.geometry;if(!k)return;q.setAttribute('aCo',q.attributes.color);q.deleteAttribute('color');o[k]=q;});models=o;wait.splice(0).forEach(f=>f(o));},undefined,()=>{asked=0;});}
let mat=null;
function material(){
  if(mat)return mat;mat=new T.MeshStandardMaterial({roughness:.82,metalness:0,envMapIntensity:.9});mat.userData.clearWater=true;
  mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aCo;attribute vec3 aTint;varying vec4 vCo;varying vec3 vTint;varying vec3 vCp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCo=aCo;vTint=aTint;vCp=position*9.;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vCo;varying vec3 vTint;varying vec3 vCp;').replace('#include <color_fragment>',`#include <color_fragment>
      float polyp=.5+.5*sin(vCp.x*9.1+sin(vCp.y*7.3))*sin(vCp.y*8.7+sin(vCp.z*6.1))*sin(vCp.z*9.7);
      vec3 tip=mix(vTint*1.5,vec3(.86,.80,.66),.55);diffuseColor.rgb=mix(vTint*.62,mix(vTint,tip,smoothstep(.55,1.,vCo.g)),smoothstep(0.,.45,vCo.g))*mix(.82,1.12,polyp)*mix(.22,1.15,vCo.r);`);};
  mat.customProgramCacheKey=()=>'coral';return mat;
}
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
/* depth(x,z)：水深（公尺）；sd(x,z)：離岸距離。座標都是該地點自己的 */
function plant(site,depth,sd,want){
  const S=site.w.map[2]*.47,list=[],cx=site.w.map[0],cz=site.w.map[1];let s=site.w.id.length*977+site.w.id.charCodeAt(1);const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const clump=(x,z)=>.5+.5*Math.sin(x*.21+Math.sin(z*.13)*2.1)*Math.sin(z*.19+Math.sin(x*.11)*1.7);
  for(let i=0;i<want*60&&list.length<want;i++){const x=cx+(rnd()*2-1)*S,z=cz+(rnd()*2-1)*S,q=sd(x,z);if(q<1.1||q>21)continue;const d=depth(x,z);if(d<.95||d>5.2)continue;if(clump(x,z)<.44+.3*rnd())continue;
    // 一叢五到九株：桌形在上層、團塊散在底下
    const n=5+Math.floor(rnd()*9),main=Math.floor(rnd()*5);for(let k=0;k<n&&list.length<want;k++){const a=rnd()*6.28,r=k?.7+rnd()*3.4:0,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,pd=depth(px,pz);if(sd(px,pz)<.9||pd<.8||pd>5.6)continue;
      const t=rnd()<.5?main:Math.floor(rnd()*5),size=[.50,1.75,1.55,1.0,1.1][t]*(.62+.95*rnd()*rnd()),top=pd-size*[1.04,.46,.58,.66,.37][t];if(top<.38)continue;list.push([px,-pd-.05*size,pz,size,rnd()*6.28,t,Math.floor(rnd()*3),(rnd()-.5)*.3]);}}
  if(!list.length)return null;
  const out={list,sets:[]};
  load(M=>{const m=material();KIND.forEach((k,t)=>{const L=list.filter(p=>p[5]===t);if(!L.length)return;const mk=l=>{const src=M[k+l];if(!src)return null;const g=new T.BufferGeometry();g.index=src.index;for(const a in src.attributes)g.setAttribute(a,src.attributes[a]);const tint=new T.InstancedBufferAttribute(new Float32Array(L.length*3),3);g.setAttribute('aTint',tint);const im=new T.InstancedMesh(g,m,L.length);im.count=0;im.visible=false;im.frustumCulled=false;im.name='Coral-'+k+l;im.renderOrder=-3;return{im,tint};};
      const hi=mk(0),lo=mk(1);if(!hi||!lo)return;for(const q of[hi,lo]){site.near.add(q.im);W.optics.add(q.im);W.submerged.add(q.im,{solid:true});q.im.castShadow=false;}
      const q4=new T.Quaternion(),eu=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3();out.sets.push({L,hi,lo,mats:L.map(p=>{q4.setFromEuler(eu.set(p[7],p[4],p[7]*.7,'YXZ'));return new T.Matrix4().compose(v.set(p[0],p[1],p[2]),q4,sc.set(p[3],p[3],p[3]));}),tints:L.map((p,i)=>{const b=TINT[k][p[6]],j=.78+.5*hash(i+t*50);return[b[0]*j,b[1]*j,b[2]*j];})});});out.last=null;});
  out.update=(e,yaw,half)=>{   // 只送畫面扇形裡、看得到的距離內的
    const r=c.range();if(out.last&&Math.hypot(e.x-out.last.x,e.z-out.last.z)<1&&Math.abs(Math.atan2(Math.sin(yaw-out.last.yaw),Math.cos(yaw-out.last.yaw)))<.06&&out.last.r===r[1])return;out.last={x:e.x,z:e.z,yaw,r:r[1]};
    const w=Math.min(1.57,half+.3),fx=-Math.sin(yaw),fz=-Math.cos(yaw),cw=Math.cos(w),sw=Math.sin(w),all=w>1.5;
    for(const q of out.sets){let a=0,b=0;q.L.forEach((p,i)=>{const x=p[0]-e.x,z=p[2]-e.z,d=Math.hypot(x,z);if(d>r[1])return;if(!all&&d>3){const f=x*fx+z*fz,l=Math.abs(x*fz-z*fx);if(l*cw-f*sw>2)return;}
        const s=d<r[0]?q.hi:q.lo,n=d<r[0]?a++:b++;s.im.setMatrixAt(n,q.mats[i]);s.tint.setXYZ(n,...q.tints[i]);});
      for(const [s,n]of[[q.hi,a],[q.lo,b]]){s.im.count=n;s.im.visible=n>0;s.im.instanceMatrix.needsUpdate=true;s.tint.needsUpdate=true;}}};
  return out;
}
return{plant};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createCorals};
