/* ===== 珊瑚礁 =====
   五種珊瑚都是史密森尼博物館的標本掃描（tools/wonders/coral.py）：萼形柱珊瑚、桌形軸孔珊瑚、鹿角軸孔珊瑚、角菊珊瑚、薄層珊瑚。
   種在溫暖海域水深一到六公尺的礁盤上，成叢生長；走水下繪製流程，透過水面看會跟著折射晃動，也會被水中的光紋掃過。 */
function createCorals(T,W,c){
'use strict';
const KIND=['poc','sec','val','fav','aga'];
/* 活珊瑚的顏色（線性）：每種幾個常見色 */
const TINT={poc:[[.86,.22,.30],[.74,.44,.13],[.88,.34,.50]],sec:[[.46,.26,.68],[.58,.42,.14],[.24,.48,.62]],val:[[.66,.46,.17],[.20,.40,.76],[.80,.54,.22]],fav:[[.36,.54,.15],[.58,.40,.14],[.24,.54,.32]],aga:[[.58,.26,.12],[.66,.42,.14],[.44,.20,.44]]};
let models=null,wait=[],asked=0;
function read(file,done){new T.GLTFLoader().load(c.path+file,g=>{const o={};g.scene.traverse(m=>{if(!m.isMesh)return;const k=(m.name.match(/[a-z]{3}[01]/)||m.parent.name.match(/[a-z]{3}[01]/)||[])[0],q=m.geometry;if(!k)return;q.setAttribute('aCo',q.attributes.color);q.deleteAttribute('color');o[k]=q;});done(o);},undefined,()=>{asked=0;});}
/* close：水下鏡頭貼近看，近的用更細的掃描（coral_near），遠的用平常近看的那一級 */
function load(f){if(models)return f(models);wait.push(f);if(asked)return;asked=1;const ready=o=>{models=o;wait.splice(0).forEach(f=>f(o));};
  read('coral.glb',o=>{if(!c.close)return ready(o);read('coral_near.glb',n=>{const q={};for(const k of KIND){q[k+0]=n[k+0]||o[k+0];q[k+1]=n[k+1]||o[k+0];q[k+2]=o[k+0];q[k+3]=o[k+1];}ready(q);});});}
let mat=null;
function material(){
  if(mat)return mat;mat=new T.MeshStandardMaterial({roughness:.82,metalness:0,envMapIntensity:.9});mat.userData.clearWater=true;
  mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aCo;attribute vec3 aTint;varying vec4 vCo;varying vec3 vTint;varying vec3 vCp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCo=aCo;vTint=aTint;vCp=position*9.;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vCo;varying vec3 vTint;varying vec3 vCp;').replace('#include <color_fragment>',`#include <color_fragment>
      float polyp=.5+.5*sin(vCp.x*9.1+sin(vCp.y*7.3))*sin(vCp.y*8.7+sin(vCp.z*6.1))*sin(vCp.z*9.7);
      vec3 tip=mix(vTint*1.5,vec3(.86,.80,.66),.55);diffuseColor.rgb=mix(vTint*.62,mix(vTint,tip,smoothstep(.55,1.,vCo.g)),smoothstep(0.,.45,vCo.g))*mix(.82,1.12,polyp)*mix(.22,1.15,vCo.r);${c.close?'{vec3 cp=vCp*26.;float cw=length(fwidth(cp)),ck=1.-smoothstep(.35,1.1,cw);if(ck>0.)diffuseColor.rgb*=mix(1.,mix(.62,1.28,cup(cp)),ck);}':''}`);
    if(c.close)sh.fragmentShader=sh.fragmentShader.replace('void main() {',`float cup(vec3 p){vec3 i=floor(p),f=p-i;float d=1.;for(int k=0;k<8;k++){vec3 o=vec3(float(k&1),float((k>>1)&1),float(k>>2)),q=i+o,h=fract(sin(vec3(dot(q,vec3(127.1,311.7,74.7)),dot(q,vec3(269.5,183.3,246.1)),dot(q,vec3(113.5,271.9,124.6))))*43758.5453)*.5+.25;d=min(d,length(o+h-.5-f+vec3(0.)));}return smoothstep(.08,.52,d);}
void main() {`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec3 cp=vCp*26.;float cw=length(fwidth(cp)),ck=1.-smoothstep(.35,1.1,cw);if(ck>0.){float hC=cup(cp)*.0022*ck;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),rA=cross(dy,normal),rB=cross(normal,dx);float dt=dot(dx,rA);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hC)*rA+dFdy(hC)*rB));}}   // 珊瑚蟲的杯口`);};
  mat.customProgramCacheKey=()=>'coral'+(c.close?'-close':'');return mat;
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
      const lv=(c.close?[0,1,2,3]:[0,1]).map(mk);if(lv.some(q=>!q))return;for(const q of lv){site.near.add(q.im);W.optics.add(q.im);W.submerged.add(q.im,{solid:true});q.im.castShadow=false;}
      const q4=new T.Quaternion(),eu=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3();out.sets.push({L,lv,mats:L.map(p=>{q4.setFromEuler(eu.set(p[7],p[4],p[7]*.7,'YXZ'));return new T.Matrix4().compose(v.set(p[0],p[1],p[2]),q4,sc.set(p[3],p[3],p[3]));}),tints:L.map((p,i)=>{const b=TINT[k][p[6]],j=.78+.5*hash(i+t*50);return[b[0]*j,b[1]*j,b[2]*j];})});});out.last=null;});
  /* 只送畫面扇形裡、看得到的距離內的。range＝每一級的最遠距離，最後一個是看得到的極限 */
  out.update=(e,yaw,half)=>{
    const r=c.range(),end=r[r.length-1];if(out.last&&Math.hypot(e.x-out.last.x,e.z-out.last.z)<(c.close?.15:1)&&Math.abs(Math.atan2(Math.sin(yaw-out.last.yaw),Math.cos(yaw-out.last.yaw)))<.06&&out.last.r===end)return;out.last={x:e.x,z:e.z,yaw,r:end};
    const w=Math.min(1.57,half+.3),fx=-Math.sin(yaw),fz=-Math.cos(yaw),cw=Math.cos(w),sw=Math.sin(w),all=w>1.5;
    for(const q of out.sets){const n=q.lv.map(()=>0);q.L.forEach((p,i)=>{const x=p[0]-e.x,z=p[2]-e.z,d=Math.hypot(x,z);if(d>end)return;if(!all&&d>3){const f=x*fx+z*fz,l=Math.abs(x*fz-z*fx);if(l*cw-f*sw>2)return;}
        let k=0;while(k<q.lv.length-1&&d>=r[k])k++;const s=q.lv[k],m=n[k]++;s.im.setMatrixAt(m,q.mats[i]);s.tint.setXYZ(m,...q.tints[i]);});
      q.lv.forEach((s,k)=>{s.im.count=n[k];s.im.visible=n[k]>0;s.im.instanceMatrix.needsUpdate=true;s.tint.needsUpdate=true;});}};
  return out;
}
return{plant};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createCorals};
