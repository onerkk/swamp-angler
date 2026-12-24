/* ===== 岩石 =====
   兩套實地掃描（tools/rocks/）：lake＝溶洞湖岸的灰岩（七顆），reef＝海岸的礁灰岩（七顆，水線處內凹，是浪長年溶蝕的樣子）。
   全遊戲的石頭都從這裡拿：同一套只下載一次、只上傳一份貼圖，顏色和當地的岩壁一致。
   石頭的尺寸單位：最大寬度＝1。lake 以中心為原點；reef 的原點在水線附近，往下是沉在水裡的一半。 */
const ROCK_SETS=new WeakMap();
/* 岩面依高度變化：水線下長藻、水線一圈的水痕、上方風化。extra 給地標用（加上遠方的空氣感） */
function rockSkin(mat,kind,extra){
  const reef=kind==='reef';mat.side=0;mat.envMapIntensity=.8;mat.roughness=.92;mat.metalness=0;mat.color.setScalar(reef?1:.80);if(reef)mat.userData.clearWater=true;
  mat.onBeforeCompile=sh=>{
    if(extra)Object.assign(sh.uniforms,extra.uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRk;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 rk_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rk_=instanceMatrix*rk_;
      #endif
      vRk=(modelMatrix*rk_).xyz;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRk;'+(extra?extra.head:'')).replace('#include <map_fragment>',`#include <map_fragment>
      {float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)),big=sin(vRk.x*1.3+vRk.z*.7)*.5+sin(vRk.z*1.9-vRk.x*.6)*.5;
      ${reef?`float y=vRk.y+(lum-.22)*1.1+big*.10;
      diffuseColor.rgb*=mix(1.22,1.40,smoothstep(.9,2.4,y));                                                     // 高處曬得比較白
      diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.40,.36),smoothstep(.62,.16,y));                                   // 潮間帶：藍綠菌的黑帶
      diffuseColor.rgb=mix(diffuseColor.rgb*2.,vec3(.155,.140,.075)+lum*.9,.55*smoothstep(.0,-.5,y))*mix(.5,1.,smoothstep(.0,-.5,y));   // 水下：藻皮與珊瑚藻，比黑帶亮
      diffuseColor.a*=1.-.94*smoothstep(-.8,-2.9,vRk.y+big*.35+lum*.8);                                            // 越深越融進水色與沙底，不會看到一塊懸空的剪影
      `:`float y=vRk.y+(lum-.16)*.55+big*.03;
      diffuseColor.rgb+=vec3(.050,.048,.040)*smoothstep(.10,.17,y)*smoothstep(.42,.24,y);                          // 退水留下的鈣質白邊
      diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.50,.44),smoothstep(.13,.00,y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.040,.050,.018)+lum*.40,smoothstep(.02,-.55,y)*.60);`}}`);
    if(extra)sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>','#include <tonemapping_fragment>\n'+extra.tail);};
  mat.customProgramCacheKey=()=>'rock-'+kind+(extra?'-far':'');return mat;
}
function loadRocks(T,kind,ok,fail,manager){
  let all=ROCK_SETS.get(T);if(!all)ROCK_SETS.set(T,all={});let s=all[kind];
  if(!s){s=all[kind]={kind,wait:[]};
    const bad=e=>{delete all[kind];s.wait.splice(0).forEach(w=>w[1]&&w[1](e));};
    new T.GLTFLoader(manager).load('rock_'+kind+'.glb',g=>{const stones=[];let mat=null;g.scene.traverse(o=>{if(!o.isMesh)return;mat=mat||o.material;stones.push(o);});
      if(!mat)return bad(new Error('no stones'));rockSkin(mat,kind);for(const o of stones)o.material=mat;s.stones=stones;s.material=mat;s.wait.splice(0).forEach(w=>w[0](s));},undefined,bad);}
  if(s.stones)ok(s);else s.wait.push([ok,fail]);
}
/* 擺一顆石頭：size＝[寬,高,深] 公尺（數字＝寬度，其他等比例），at＝石頭原點的位置 */
function placeRock(T,s,index,at,size,ry=0,rx=0,rz=0){
  const src=s.stones[index%s.stones.length],m=new T.Mesh(src.geometry,s.material);m.name=src.name;m.position.set(at[0],at[1],at[2]);m.rotation.set(rx,ry,rz,'YXZ');
  if(typeof size==='number')m.scale.setScalar(size);else m.scale.set(size[0],size[1],size[2]);m.castShadow=m.receiveShadow=true;return m;
}
/* 把石頭塞進指定的外框（碰撞盒就是這個外框）。quarter＝繞垂直軸轉幾個 90 度 */
function fitRock(T,m,box,quarter){
  const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox,q=b.getSize(new T.Vector3()),k=b.getCenter(new T.Vector3()),w=[box[3]-box[0],box[4]-box[1],box[5]-box[2]],odd=quarter%2;
  m.rotation.set(0,quarter*Math.PI/2,0);m.scale.set((odd?w[2]:w[0])/q.x,w[1]/q.y,(odd?w[0]:w[2])/q.z);m.updateMatrix();k.applyMatrix4(m.matrix.clone().setPosition(0,0,0));m.position.set((box[0]+box[3])/2-k.x,(box[1]+box[4])/2-k.y,(box[2]+box[5])/2-k.z);return m;
}
/* 三級精細度：near（_lod0 之前的原檔）、mid、far。簡化檔晚到時先用手上最細的那一級 */
const rockLevel=(geo,l)=>l&&window.__GEOLOD?window.__GEOLOD.variant(geo,l===1?'mid':'far'):geo;
/* 一大片石頭（環礁、岸邊）：list＝[石頭編號,x,y,z,寬,高,深,方位,傾斜x,傾斜z]。
   只送畫面扇形裡、距離內的；大石頭看得遠，小碎石走近才畫。回傳 update(眼睛,方位,半視角)，座標是 root 自己的 */
function rockField(T,W,root,s,list,opt={}){
  const mat=opt.material||s.material,range=opt.range||(()=>[16,46]),sets=[],q4=new T.Quaternion(),eu=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3();
  s.stones.forEach((o,i)=>{const L=list.filter(p=>p[0]%s.stones.length===i);if(!L.length)return;
    const lv=[0,1,2].map(l=>{const im=new T.InstancedMesh(rockLevel(o.geometry,l),mat,L.length);im.count=0;im.visible=false;im.frustumCulled=false;im.name='Rock-'+o.name+'-'+l;im.renderOrder=opt.order||0;im.castShadow=l===0;im.receiveShadow=true;if(opt.lake)im.userData.lake=true;root.add(im);return im;});
    if(opt.water!==false)for(const im of lv){W.optics&&W.optics.add(im);W.submerged&&W.submerged.add(im,{solid:true,staticLake:!!opt.lake});}
    sets.push({geo:o.geometry,L,lv,mats:L.map(p=>new T.Matrix4().compose(v.set(p[1],p[2],p[3]),q4.setFromEuler(eu.set(p[8]||0,p[7]||0,p[9]||0,'YXZ')),sc.set(p[4],p[5],p[6])))});});
  let last=null,late=0;
  return{list,sets,update(e,yaw,half){
    const r=range(),turn=last?Math.abs(Math.atan2(Math.sin(yaw-last.yaw),Math.cos(yaw-last.yaw))):9;if(last&&--late>0&&Math.hypot(e.x-last.x,e.z-last.z)<1&&turn<.06&&last.r===r[0])return;
    last={x:e.x,z:e.z,yaw,r:r[0]};late=240;const w=Math.min(1.57,half+.3),fx=-Math.sin(yaw),fz=-Math.cos(yaw),cw=Math.cos(w),sw=Math.sin(w),all=w>1.5;
    for(const g of sets){const n=[0,0,0];
      g.L.forEach((p,i)=>{const x=p[1]-e.x,z=p[3]-e.z,size=Math.max(p[4],p[6]),d=Math.max(0,Math.hypot(x,z)-size*.5);if(d>size*75)return;
        if(!all&&d>2){const f=x*fx+z*fz,l=Math.abs(x*fz-z*fx);if(l*cw-f*sw>size*.6)return;}
        const near=r[0]*Math.min(1.5,.45+size*.22),k=d<near?0:d<near*2.8?1:2;g.lv[k].setMatrixAt(n[k]++,g.mats[i]);});
      g.lv.forEach((im,l)=>{im.count=n[l];im.visible=n[l]>0;if(n[l])im.instanceMatrix.needsUpdate=true;if(l){const q=rockLevel(g.geo,l);if(im.geometry!==q)im.geometry=q;}});}
  }};
}
if(typeof module!=='undefined'&&module.exports)module.exports={rockSkin,loadRocks,placeRock,fitRock,rockField};
