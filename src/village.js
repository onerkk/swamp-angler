/* ===== 湖畔漁村 =====
   碼頭後面能走上去的村子。建築是 tools/village 產生的真實幾何（樑柱、搭接屋瓦、窗櫺、石板），
   環境遮蔽和每盞燈照到的範圍都已經烘進頂點，夜裡整村亮燈不需要任何即時光源。
   這個模組負責：載入與材質、煙與火、走動與碰撞、鏡頭、互動點。 */
function createVillage(W,P,c){
'use strict';
const T=THREE,G=c.G,DIR='models/village/',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),lerp=(a,b,k)=>a+(b-a)*k;
const root=new T.Group();root.name='Village';root.userData.lake=true;W.scene.add(root);
const U={night:{value:0},time:{value:0},wind:{value:0}};
let bake=null,ready=false,loading=false,solids=[],decks=[],spots=[],smoke=null,fire=null;
const cove=W.coveGround?.cove,groundY=cove?cove.surface:()=>.8;

/* ---------- 材質 ---------- */
const tl=new T.TextureLoader();
function tex(file,srgb,k){const t=tl.load(file);t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=k||4;return t;}
/* 夜裡的燈光：_GLOW 是烘好的照度，乘上物體自己的顏色再加進去 */
function lit(m,key){
  const prev=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){prev&&prev.call(this,sh,r);sh.uniforms.uTownNight=U.night;
    sh.vertexShader='attribute vec4 _glow;varying vec3 vGlow;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=_glow.rgb;');
    sh.fragmentShader='uniform float uTownNight;varying vec3 vGlow;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow*uTownNight*3.1;');};
  m.customProgramCacheKey=()=>'town-'+key;return m;
}
const std=o=>new T.MeshStandardMaterial(Object.assign({vertexColors:true,metalness:0,envMapIntensity:.6,color:new T.Color(1.4,1.4,1.4)},o));
function canvas(w,h,draw){const k=document.createElement('canvas');k.width=w;k.height=h;draw(k.getContext('2d'),w,h);const t=new T.CanvasTexture(k);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}
const tile=t=>{t.wrapS=t.wrapT=T.RepeatWrapping;return t;};
/* 招牌、暖簾、公告都畫在同一張圖上（分區和 build.py 的 SIGNUV 一致） */
function signAtlas(){
  const F='"Noto Serif TC","Source Han Serif TC","PMingLiU",serif';
  return canvas(1024,1024,(g,w,h)=>{
    const wood=(x,y,ww,hh,a,b)=>{const q=g.createLinearGradient(x,y,x,y+hh);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(x,y,ww,hh);g.save();g.beginPath();g.rect(x,y,ww,hh);g.clip();
      for(let i=0;i<90;i++){g.strokeStyle='rgba(20,10,4,'+(.05+Math.random()*.10)+')';g.lineWidth=.6+Math.random()*1.6;const yy=y+Math.random()*hh;g.beginPath();g.moveTo(x,yy);for(let k=0;k<=8;k++)g.lineTo(x+ww*k/8,yy+Math.sin(k*1.3+i)*3);g.stroke();}g.restore();};
    const text=(s,x,y,size,col,sp,font)=>{g.font=(font||'900 ')+size+'px '+F;g.textAlign='center';g.textBaseline='middle';const n=s.length,step=size*(1+(sp||0));for(let i=0;i<n;i++){const xx=x+(i-(n-1)/2)*step;g.fillStyle='rgba(0,0,0,.55)';g.fillText(s[i],xx+3,y+4);g.fillStyle=col;g.fillText(s[i],xx,y);}};
    wood(0,0,1024,256,'#3b2415','#28170c');text('湖月釣具',512,118,150,'#e7c98a',.16);g.font='600 30px '+F;g.fillStyle='#c9a565';g.textAlign='center';g.fillText('鉤線・浮標・路亞・修竿',512,224);
    wood(0,256,1024,256,'#4a2413','#2f150b');text('湖畔食堂',512,374,150,'#f3dfb4',.16);g.font='600 30px '+F;g.fillStyle='#d8b07a';g.fillText('今日湖鮮・熱湯・溫茶',512,480);
    // 暖簾：藍染布，白色家紋與字
    {const q=g.createLinearGradient(0,512,0,768);q.addColorStop(0,'#1d2f4c');q.addColorStop(1,'#15243c');g.fillStyle=q;g.fillRect(0,512,1024,256);for(let i=0;i<1800;i++){g.fillStyle='rgba(255,255,255,'+Math.random()*.035+')';g.fillRect(Math.random()*1024,512+Math.random()*256,1,3);}
      for(let i=1;i<5;i++){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(1024*i/5-2,560,4,208);}
      g.strokeStyle='#e8e4d6';g.lineWidth=7;for(const x of[102,922]){g.beginPath();g.arc(x,650,58,0,7);g.stroke();g.beginPath();g.moveTo(x-34,664);g.quadraticCurveTo(x,622,x+34,664);g.quadraticCurveTo(x,692,x-34,664);g.stroke();}
      ['湖','の','幸'].forEach((s,i)=>{g.font='900 132px '+F;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ece7d8';g.fillText(['湖','之','鮮'][i],307+i*205,650);});}
    wood(0,768,512,128,'#4d2f1a','#36200f');text('漁村公告',256,832,74,'#ecd39b',.12);
    wood(0,896,256,128,'#4b3019','#2f1c0d');text('漁家',128,960,72,'#ead6a4',.1);
    wood(256,896,256,128,'#5a2a18','#3a180c');text('活餌',384,960,72,'#f0dcae',.1);
    // 公告紙張
    wood(512,768,512,256,'#6a4a2c','#573a20');const paper=(x,y,ww,hh,r,col,lines,title)=>{g.save();g.translate(x+ww/2,y+hh/2);g.rotate(r);g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=7;g.shadowOffsetY=3;g.fillStyle=col;g.fillRect(-ww/2,-hh/2,ww,hh);g.shadowColor='transparent';
      g.fillStyle='#4a2d18';g.font='900 17px '+F;g.textAlign='center';g.textBaseline='middle';g.fillText(title,0,-hh/2+17);g.fillStyle='rgba(60,40,24,.55)';for(let i=0;i<lines;i++)g.fillRect(-ww/2+12,-hh/2+34+i*12,(ww-24)*(i===lines-1?.55:.75+.25*Math.random()),2.6);
      g.fillStyle='#a5281c';g.beginPath();g.arc(0,-hh/2+4,4.5,0,7);g.fill();g.restore();};
    paper(530,784,118,146,-.05,'#efe3c4',7,'今日委託');paper(662,790,104,120,.04,'#e9d9b2',5,'湖況');paper(782,782,130,150,-.02,'#f3ead2',7,'釣魚大賽');paper(926,794,86,112,.07,'#e4d2a6',5,'尋物');paper(548,934,150,78,.03,'#e7d8b6',3,'明日天氣');paper(716,930,120,84,-.04,'#efe1bd',3,'收購漁獲');paper(858,936,142,76,.02,'#eadcb9',3,'渡船時刻');
  });
}
let mats=null;
function materials(){
  const n=f=>tex(DIR+'tex/'+f+'_n.webp'),d=(f,k)=>tex(DIR+'tex/'+f+'_d.webp',true,k||8),H='models/home/';
  const m=(k,o)=>lit(std(o),k);
  return{
    siding:m('a',{map:d('siding'),normalMap:n('siding'),roughness:.82,color:new T.Color(3.1,2.62,2.15)}),boards:m('a',{map:d('boards'),normalMap:n('boards'),roughness:.8,color:new T.Color(2.5,2.15,1.8)}),shake:m('a',{map:d('shake'),normalMap:n('shake'),roughness:.9}),redshake:m('a',{map:d('redshake'),normalMap:n('redshake'),roughness:.86}),
    thatch:m('a',{map:d('thatch'),normalMap:n('thatch'),roughness:.96,color:new T.Color(1.9,1.65,1.25)}),stone:m('a',{map:d('stone'),normalMap:n('stone'),roughness:.93}),green:m('a',{map:d('green'),normalMap:n('green'),roughness:.7}),cedar:m('a',{map:d('cedar'),normalMap:n('cedar'),roughness:.66,color:new T.Color(1.15,1.05,.95)}),
    flag:m('a',{map:d('flag'),normalMap:n('flag'),roughness:.88,color:new T.Color(1.85,1.85,1.8)}),beam:m('a',{map:tex(H+'dark_wood_diff.jpg',true),normalMap:tex(H+'dark_wood_nor.jpg'),roughness:.8,color:new T.Color(4.3,3.7,3.1)}),deck:m('a',{map:tex(H+'wood_floor_deck_diff.jpg',true),normalMap:tex(H+'wood_floor_deck_nor.jpg'),roughness:.8,color:new T.Color(1.75,1.6,1.4)}),
    plain:m('b',{roughness:.62}),sign:m('c',{map:signAtlas(),roughness:.78,side:T.DoubleSide,color:new T.Color(1.3,1.3,1.3)}),
    net:m('d',{map:tile(canvas(128,128,(g,w)=>{g.clearRect(0,0,w,w);g.strokeStyle='#7d8b76';g.lineWidth=4;g.beginPath();for(let i=-4;i<8;i++){g.moveTo(i*32,0);g.lineTo(i*32+128,128);g.moveTo(i*32+32,0);g.lineTo(i*32-96,128);}g.stroke();})),alphaTest:.3,side:T.DoubleSide,roughness:1}),
    lamp:std({color:0xcdb88c,emissive:0xff8a2a,roughness:.6}),paper:std({color:0xb3241a,emissive:0xff2406,roughness:.7}),
    glass:std({color:0x26333a,roughness:.09,envMapIntensity:1.35,emissive:0xffffff,emissiveMap:windowGlow()}),
    pane:new T.MeshStandardMaterial({color:0xbfd3d6,transparent:true,opacity:.13,roughness:.04,envMapIntensity:1.6,depthWrite:false})};
}
/* 窗裡的燈光：暖色、上亮下暗，兩側有窗簾的影子 */
function windowGlow(){return canvas(128,128,(g,w,h)=>{const q=g.createRadialGradient(64,40,6,64,58,96);q.addColorStop(0,'#ffd9a0');q.addColorStop(.45,'#ef9d4c');q.addColorStop(1,'#6b3310');g.fillStyle=q;g.fillRect(0,0,w,h);for(const s of[0,1]){for(let i=0;i<5;i++){g.fillStyle='rgba(70,28,8,'+(.30-i*.045)+')';g.fillRect(s?w-(i+1)*7:i*7,0,7,h);}}g.fillStyle='rgba(60,26,8,.55)';g.fillRect(0,h*.72,w,3);for(const [x,r] of[[34,8],[52,5],[92,10]]){g.beginPath();g.arc(x,h*.72-r*.7,r,0,7);g.fill();}});}

/* ---------- 載入 ---------- */
const loader=new T.GLTFLoader(),glb=f=>new Promise((ok,no)=>loader.load(f,ok,undefined,no));
/* 實例網格預設只用單一件的外框判斷看不看得到；改用整批的外框，背對村子時整批都不畫 */
function bounded(im,list){
  const src=im.geometry,g=new T.BufferGeometry();for(const k in src.attributes)g.setAttribute(k,src.attributes[k]);g.setIndex(src.index);for(const s of src.groups)g.addGroup(s.start,s.count,s.materialIndex);
  src.boundingSphere||src.computeBoundingSphere();const b=new T.Sphere(),all=new T.Box3(),v=V();for(const m of list){b.copy(src.boundingSphere).applyMatrix4(m);v.setScalar(b.radius);all.expandByPoint(b.center.clone().add(v));all.expandByPoint(b.center.clone().sub(v));}
  g.boundingSphere=all.getBoundingSphere(new T.Sphere());g.boundingBox=all;im.geometry=g;im.frustumCulled=true;return im;
}
const PROPS=[ // 檔案, x, z, 轉向, 尺寸, 高度位移, 倒向
  ['wooden_picnic_table',8.0,22.4,.5,1],['wooden_picnic_table',5.2,26.6,-.35,1],['painted_wooden_bench',-6.05,23.1,2.2,1],['painted_wooden_bench',-1.95,14.2,1.5,1],
  ['stone_fire_pit',.6,21.2,0,.62],['wooden_stool_02',-.95,20.0,.7,1],['wooden_stool_02',2.35,20.5,-.9,1],['wooden_stool_02',1.3,23.0,2.8,1],
  ['hand_truck',-6.2,15.6,2.5,1],['ocean_buoy',-5.0,12.9,.3,.42,-.18,.12],['rubber_boots',.02,31.35,3.1,1,.0],['standing_chalkboard_01',5.65,17.25,-1.9,1],
  ['watering_can_metal_01',3.45,31.0,1.0,1],['wicker_basket_02',-8.15,12.0,.6,1],['wicker_basket_02',7.25,15.2,1.9,.9],['concrete_cat_statue',-6.35,17.05,1.9,1],
  ['wooden_axe_02',4.7,34.4,.4,1,.42,.5],['planter_pot_clay',-6.75,21.75,0,1.25],['planter_pot_clay',3.95,31.35,0,1.4],['planter_pot_clay',-1.25,31.2,0,1.2]];
const OLD=[ // 遊戲原本就有的掃描道具，減面後的版本（tools/village/recycle.mjs）
  ['wine_barrel_01',-6.05,16.1,.3,1],['wine_barrel_01',-6.0,21.9,1.4,1],['wine_barrel_01',8.6,14.9,.8,1],['wooden_crate_01',-7.4,14.9,.5,1],['wooden_crate_01',-6.7,14.4,1.3,1],['wooden_crate_01',-9.1,9.3,.4,1],['wooden_crate_01',-8.6,9.8,1.1,.9],
  ['lifebuoy',-7.05,22.35,1.77,1,1.55],['wooden_bucket_01',-5.2,10.2,.2,1],['wooden_bucket_01',2.9,33.0,1.1,1],['fishermans_hat',5.55,26.75,.6,1,.78],['pot_enamel_01',8.05,22.2,.4,1,.76],['vintage_oil_lamp',7.7,22.75,.4,1,.76],['wooden_crate_02',5.4,33.9,1.57,1]];
/* 同一種道具的每個零件都變成實例：再多張長椅也只是一次繪製 */
function placeSet(dir,list){
  const by=new Map();for(const it of list){if(!by.has(it[0]))by.set(it[0],[]);by.get(it[0]).push(it);}
  return Promise.all([...by].map(([name,items])=>glb(dir+name+'.glb').then(g=>{
    const o=g.scene;o.updateMatrixWorld(true);const box=new T.Box3().setFromObject(o);
    const at=items.map(([,x,z,ry,s,dy,tip])=>new T.Matrix4().compose(V(x,(dy>.3?groundY(x,z):floorAt(x,z))+(dy||0)-(tip?0:box.min.y*s),z),new T.Quaternion().setFromEuler(new T.Euler(tip||0,ry,0,'YXZ')),V(s,s,s)));
    o.traverse(m=>{if(!m.isMesh)return;const im=new T.InstancedMesh(m.geometry,m.material,at.length),all=at.map(q=>q.clone().multiply(m.matrixWorld));im.name='town-'+name;im.material.envMapIntensity=.7;im.castShadow=im.receiveShadow=true;all.forEach((q,i)=>im.setMatrixAt(i,q));root.add(bounded(im,all));warmProp(im,items);});
    for(const [,x,z,,s,dy] of items){if((dy||0)>.3||name==='stone_fire_pit'||name==='rubber_boots'||name==='watering_can_metal_01')continue;const r=Math.max(box.max.x-box.min.x,box.max.z-box.min.z)*.5*s;solids.push([x,z,Math.min(r*.82,1.15)]);}
  }).catch(e=>console.warn('漁村道具',name,e.message||e))));
}
/* 道具沒有烘焙燈光：把擺放位置的照度當成自發光的底色 */
function warmProp(im,items){
  const m=im.material=im.material.clone(),avg=new T.Color(0,0,0);for(const it of items){const g=glowAt(it[1],it[2]);avg.r+=g[0];avg.g+=g[1];avg.b+=g[2];}avg.multiplyScalar(1/items.length);
  m.emissive=new T.Color(0,0,0);m.emissiveMap=m.map||null;glowers.push([m,avg]);shownNight=-1;
}
const glowers=[];
function field(k,x,z){ // 烘好的地面資料：雙線性內插
  const u=(x+46)/.625-bake.i0,v=(z+18)/.625-bake.j0,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>=bake.w-1||j>=bake.h-1)return k==='ao'?[1]:[0,0,0];
  const n=k==='ao'?1:3,A=bake[k],fu=u-i,fv=v-j,out=[];for(let q=0;q<n;q++){const g=(a,b)=>A[(b*bake.w+a)*n+q]/255;out.push(lerp(lerp(g(i,j),g(i+1,j),fu),lerp(g(i,j+1),g(i+1,j+1),fu),fv));}return out;
}
const glowAt=(x,z)=>bake?field('glow',x,z).map(v=>v*2):[0,0,0];
const bytes=s=>Uint8Array.from(atob(s),k=>k.charCodeAt(0));
function load(){
  if(loading||ready||!cove)return;loading=true;
  Promise.all([glb(DIR+'village.glb'),fetch(DIR+'village.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();})]).then(([g,j])=>{
    bake=j;bake.ao=bytes(j.ao);bake.glow=bytes(j.glow);solids=j.solids.concat([[-5.6,33.4,.3],[8.9,32.6,.3],[-4.2,28.9,.28],[-14.6,31.6,.4]],(W.coveTrees||[]).filter(q=>!q[4]&&hamletZone.at(q[0],q[2])<.5).map(q=>[q[0],q[2],.10+.030*q[3]]));decks=j.decks||[];spots=j.spots.concat([['nets',-5.45,11.95,1.9],['bench',-.85,14.45,1.35]]);mats=materials();
    g.scene.traverse(o=>{if(!o.isMesh)return;const k=o.name.replace('village_','')||o.material.name;o.material=mats[k]||mats[o.material.name]||mats.plain;o.name='town-'+k;o.receiveShadow=!/lamp|paper|glass|pane/.test(k);o.castShadow=!/lamp|glass|pane|flag|net|plain|sign/.test(k);o.renderOrder=k==='pane'?2:0;});
    root.add(g.scene);dressGround();plants();makeSmoke(j.smoke||[]);makeFire();boat();menuBoard();makeHalo(j.lamps);ready=true;c.changed&&c.changed();
    placeSet(DIR,PROPS);placeSet(DIR,OLD);flowers();
  }).catch(e=>{loading=false;console.warn('漁村載入失敗',e);setTimeout(load,20000);});
}
/* 地形頂點加上遮蔽與燈光；路和廣場四周踩實的土比較淡 */
function dressGround(){
  const g=cove.geometry,p=g.attributes.position,col=g.attributes.color,gl=new Float32Array(p.count*4);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=hamletZone.at(x,z);if(k<=0){const w=.8*clamp(1.35-lakeTrails.dist(x,z)/.62,0,1);if(w>0)col.setXYZ(i,lerp(col.getX(i),.92,w),lerp(col.getY(i),.82,w),lerp(col.getZ(i),.66,w));continue;}const a=field('ao',x,z)[0],w=glowAt(x,z);gl.set([w[0]/2,w[1]/2,w[2]/2,1],i*4);const t=lerp(1,.30+.70*a,k),worn=tread(x,z)*k;
    col.setXYZ(i,lerp(col.getX(i),.92,worn)*t,lerp(col.getY(i),.82,worn)*t,lerp(col.getZ(i),.66,worn)*t);}
  col.needsUpdate=true;g.setAttribute('_glow',new T.BufferAttribute(gl,4));
}
if(W.coveGround)lit(W.coveGround.mat,'ground');
const LANES=[[0,6,.1,9],[.1,9,.5,12.5],[.5,12.5,.6,16.5],[-2.6,20.2,-5.4,19],[4.6,19.8,7.3,18.6],[.9,25.4,1.5,28.4],[1.5,28.4,2.3,31.4],[-1,14,-7,11.5]];
function laneDist(x,z){let d=Math.abs(Math.hypot(x-.6,z-21.2)-2.6)-2.2;for(const [a,b,e,f] of LANES){const t=clamp(((x-a)*(e-a)+(z-b)*(f-b))/((e-a)**2+(f-b)**2),0,1);d=Math.min(d,Math.hypot(x-a-(e-a)*t,z-b-(f-b)*t)-.85);}return d;}
const tread=(x,z)=>Math.max(clamp(1-laneDist(x,z)/1.5,0,1),.85*clamp(1.35-lakeTrails.dist(x,z)/.62,0,1));
/* 草叢：一叢九片，沿路邊、牆腳、籬笆下長得密，路上不長 */
function plants(){
  let seed=771;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const v=[],tint=[],idx=[],geo=new T.BufferGeometry();
  for(let i=0;i<15;i++){const a=i*2.4+rnd(),b=.03+rnd()*.12,h=.08+rnd()*.17,r=rnd()*.16,w=.0045+rnd()*.0045,dx=Math.cos(a),dz=Math.sin(a),k=.7+rnd()*.5,c0=v.length/3;
    for(const [t,q] of[[0,1],[.55,.72],[1,0]])for(const s of q?[-1,1]:[0]){v.push(dx*(r+b*t*t)-dz*w*q*s,h*t-.02,dz*(r+b*t*t)+dx*w*q*s);const g=(.34+.66*t)*k;tint.push(.155*g,.215*g,.055*g);}
    idx.push(c0,c0+1,c0+2,c0+2,c0+1,c0+3,c0+2,c0+3,c0+4);}
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));geo.setIndex(idx);
  const nr=new Float32Array(v.length);for(let i=0;i<nr.length;i+=3){nr[i]=v[i]*.8;nr[i+1]=1;nr[i+2]=v[i+2]*.8;}geo.setAttribute('normal',new T.BufferAttribute(nr,3));
  const mats4=[],glow=[],o=new T.Object3D(),want=window.__GFX==='low'?800:2300;
  for(let k=0;k<want*7&&mats4.length<want;k++){const x=-17+rnd()*36,z=7+rnd()*33,zone=hamletZone.at(x,z);if(zone<.12)continue;const d=laneDist(x,z);if(d<.12||inSolid(x,z,.02)||deckAt(x,z)!==null)continue;
    const near=inSolid(x,z,.55)?1:0,patch=.5+.5*Math.sin(x*.9+Math.sin(z*.7)*1.6)*Math.cos(z*.8);if(rnd()>.16+.8*patch*clamp(d/2.4,0,1)+.7*near+(d<.6?.4:0))continue;
    o.position.set(x,groundY(x,z)-.01,z);o.rotation.y=rnd()*6.28;o.scale.setScalar(.7+rnd()*.8+(near?.35:0));o.updateMatrix();mats4.push(o.matrix.clone());const g=glowAt(x,z);glow.push(g[0]/2,g[1]/2,g[2]/2,1);}
  const m=lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide,envMapIntensity:.5}),'grass'),prev=m.onBeforeCompile;
  m.onBeforeCompile=(sh,r)=>{prev(sh,r);sh.uniforms.uTownTime=U.time;sh.vertexShader='uniform float uTownTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{vec2 r=instanceMatrix[3].xz;transformed.xz+=vec2(sin(uTownTime*1.7+r.x*.8+r.y*.5),cos(uTownTime*1.3+r.y*.9))*position.y*position.y*.22;}');};
  const im=new T.InstancedMesh(geo,m,mats4.length);mats4.forEach((q,i)=>im.setMatrixAt(i,q));geo.setAttribute('_glow',new T.InstancedBufferAttribute(new Float32Array(glow),4));im.name='town-grass';im.receiveShadow=true;root.add(bounded(im,mats4));
}
/* 花：窗台、花盆、牆腳。每個檔案裡有好幾株，挑著種 */
function flowers(){
  const F=[['flower_gazania',[[-6.75,21.75,.30],[3.95,31.35,.33],[-7.2,22.9,.0],[4.7,30.9,.0],[8.6,13.9,0],[-13.6,17.2,0],[6.2,13.4,0],[-3.3,25.9,0]],.85],['periwinkle_plant',[[-1.25,31.2,.28],[-2.4,31.9,0],[4.9,32.5,0],[-6.1,24.3,0],[2.9,14.3,0],[-3.4,12.9,0],[9.3,26.1,0]],.55],['shrub_04',[[-13.8,20.6,.001],[14.2,21.9,.001],[-3.6,34.2,.001],[6.6,36.2,.001]],.9]];
  for(const [name,at,s] of F)glb(DIR+name+'.glb').then(g=>{const kids=[];g.scene.updateMatrixWorld(true);g.scene.traverse(m=>{if(m.isMesh)kids.push(m);});if(!kids.length)return;
    const put=new Map();at.forEach(([x,z,dy],i)=>{for(let k=0;k<(dy?1:2);k++){const m=kids[(i*2+k)%kids.length],b=new T.Box3().setFromObject(m),ct=b.getCenter(V()),q=new T.Matrix4().compose(V(x+(k?.34:0),groundY(x,z)+(dy>.01?dy:-.02),z+(k?.2:0)),new T.Quaternion().setFromAxisAngle(V(0,1,0),i*1.7+k*2.2),V(s,s,s).multiplyScalar(.85+.3*((i*7+k*3)%5)/5)).multiply(new T.Matrix4().makeTranslation(-ct.x,-b.min.y,-ct.z)).multiply(m.matrixWorld);if(!put.has(m))put.set(m,[]);put.get(m).push(q);}});
    for(const [m,list] of put){const mt=m.material.clone();mt.transparent=false;mt.alphaTest=.4;mt.side=T.DoubleSide;mt.envMapIntensity=.6;const im=new T.InstancedMesh(m.geometry,mt,list.length);list.forEach((q,i)=>im.setMatrixAt(i,q));im.name='town-'+name;im.castShadow=im.receiveShadow=true;root.add(bounded(im,list));}
  }).catch(()=>{});
}
function boat(){glb('models/canoe.glb').then(g=>{const o=g.scene.clone(true),b=new T.Box3().setFromObject(o),s=b.getSize(V());o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true;});const w=new T.Group();o.position.set(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);if(s.x>s.z){w.rotation.y=Math.PI/2;}w.add(o);const h=new T.Group(),k=4.1/Math.max(s.x,s.z);w.scale.setScalar(k);h.add(w);h.position.set(-11.6,groundY(-11.6,12.6)+.60,12.6);h.rotation.y=20*Math.PI/180;root.add(h);}).catch(()=>{});}

/* 食堂門口的黑板：粉筆字菜單 */
function menuBoard(){
  const t=canvas(256,384,(g,w,h)=>{g.clearRect(0,0,w,h);const F='"Kaiti TC","DFKai-SB","BiauKai","Noto Serif TC",serif';g.textAlign='center';g.fillStyle='#f3efe2';g.font='700 46px '+F;g.fillText('今日湖鮮',w/2,62);g.strokeStyle='#e9c46a';g.lineWidth=3;g.beginPath();g.moveTo(38,82);g.quadraticCurveTo(128,92,218,80);g.stroke();g.font='600 31px '+F;[['炭烤鱸魚','#f3efe2'],['山菜魚湯','#bfe3d0'],['蔥油河蝦','#f3efe2'],['桂花溫茶','#f0cf8a']].forEach(([s,c],i)=>{g.fillStyle=c;g.fillText(s,w/2,134+i*47);});g.strokeStyle='#9fd3e6';g.lineWidth=3.5;g.beginPath();g.ellipse(122,334,40,15,0,0,7);g.moveTo(160,334);g.lineTo(186,318);g.lineTo(186,350);g.closePath();g.stroke();g.beginPath();g.arc(98,330,2.5,0,7);g.stroke();});
  const p=new T.Mesh(new T.PlaneGeometry(.70,1.05),new T.MeshStandardMaterial({map:t,transparent:true,roughness:.95,depthWrite:false})),h=new T.Group();p.position.set(.013,.88,.186);p.rotation.x=-.218;h.add(p);h.position.set(5.65,groundY(5.65,17.25),17.25);h.rotation.y=-1.9;root.add(h);
}
/* ---------- 煙與火 ---------- */
function puffTex(){return canvas(64,64,(g)=>{const q=g.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'rgba(255,255,255,.75)');q.addColorStop(.5,'rgba(255,255,255,.28)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);});}
function makeSmoke(at){
  const t=puffTex();smoke=[];for(const [x,y,z,k] of at)for(let i=0;i<7;i++){const s=new T.Sprite(new T.SpriteMaterial({map:t,color:0xb9bcbc,transparent:true,opacity:0,depthWrite:false}));s.userData={x,y,z,k:k||1,p:i/7,r:Math.random()*6};root.add(s);smoke.push(s);}
}
/* 燈的光暈：一次畫完全部的點，永遠面向鏡頭 */
let halo=null;
function makeHalo(list){
  const g=new T.BufferGeometry(),p=[],k=[];for(const [x,y,z,r,gg,b] of list){p.push(x,y,z);k.push(1,.55*gg/r+.24,.35*b/r+.02);}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(k,3));
  halo=new T.Points(g,new T.PointsMaterial({size:1.5,map:puffTex(),vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));halo.name='town-halo';halo.renderOrder=3;root.add(halo);
}
function makeFire(){
  const vs='varying vec2 q;void main(){q=uv;vec4 m=modelMatrix*vec4(0.,0.,0.,1.);vec3 d=normalize(vec3(cameraPosition.x-m.x,0.,cameraPosition.z-m.z));vec3 r=vec3(d.z,0.,-d.x);gl_Position=projectionMatrix*viewMatrix*vec4(m.xyz+r*position.x+vec3(0.,position.y,0.),1.);}';
  const fs='varying vec2 q;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'+
   'void main(){vec2 p=vec2(q.x-.5,q.y);float s=n(vec2(p.x*5.,p.y*3.4-t*2.3))*.62+n(vec2(p.x*11.,p.y*7.-t*3.9))*.38;p.x+=(s-.5)*.34*p.y;float w=.27*(1.-p.y)*(.55+.9*p.y)+.04;float f=smoothstep(1.,.12,abs(p.x)/w)*smoothstep(0.,.08,p.y)*smoothstep(1.02,.25,p.y+s*.62-.12);vec3 c=mix(vec3(1.,.10,.01),vec3(1.,.42,.06),smoothstep(.10,.60,f));c=mix(c,vec3(1.,.80,.36),smoothstep(.66,1.,f));gl_FragColor=vec4(c*(1.3+.5*s),min(1.,f*1.25));\n#include <encodings_fragment>\n}';
  const m=new T.ShaderMaterial({uniforms:{t:U.time},vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false});
  fire=new T.Mesh(new T.PlaneGeometry(.80,.86),m);fire.position.set(.6,groundY(.6,21.2)+.53,21.2);fire.frustumCulled=false;fire.renderOrder=3;root.add(fire);
  const logs=new T.Group();for(let i=0;i<4;i++){const l=new T.Mesh(new T.CylinderGeometry(.045,.055,.72,9),mats.beam);l.geometry.setAttribute('color',new T.Float32BufferAttribute(new Array(l.geometry.attributes.position.count*3).fill(.32),3));l.position.y=.17;l.rotation.set(1.05,i*1.57+.4,0,'YXZ');logs.add(l);}logs.position.set(.6,groundY(.6,21.2),21.2);root.add(logs);
}

/* ---------- 地面、碰撞 ---------- */
function deckAt(x,z){for(const [cx,cz,hx,hz,ry,y] of decks){const dx=x-cx,dz=z-cz,s=Math.sin(ry),k=Math.cos(ry),u=dx*k-dz*s,v=dx*s+dz*k;if(Math.abs(u)<=hx&&Math.abs(v)<=hz)return y;}return null;}
function floorAt(x,z){const k=P.dockTop?P.dockTop(x,z):-9;if(k>-5)return k;const d=deckAt(x,z);return d!==null?d:groundY(x,z)+(laneDist(x,z)<-.05?.035:0);}
/* 推出碰撞體：圓柱 [x,z,r] 與有方向的方塊 [x,z,hx,hz,ry] */
function pushOut(p,r){
  for(let n=0;n<2;n++)for(const s of solids){const dx=p.x-s[0],dz=p.z-s[1];
    if(s.length===3){const R=s[2]+r,d=Math.hypot(dx,dz);if(d<R&&d>1e-4){p.x=s[0]+dx/d*R;p.z=s[1]+dz/d*R;}continue;}
    const q=Math.sin(s[4]),k=Math.cos(s[4]),u=dx*k-dz*q,v=dx*q+dz*k,ou=s[2]+r-Math.abs(u),ov=s[3]+r-Math.abs(v);if(ou<=0||ov<=0)continue;
    let nu=u,nv=v;if(ou<ov)nu=(u<0?-1:1)*(s[2]+r);else nv=(v<0?-1:1)*(s[3]+r);p.x=s[0]+nu*k+nv*q;p.z=s[1]-nu*q+nv*k;}
}
function inSolid(x,z,r){for(const s of solids){const dx=x-s[0],dz=z-s[1];if(s.length===3){if(Math.hypot(dx,dz)<s[2]+r)return true;continue;}const q=Math.sin(s[4]),k=Math.cos(s[4]);if(Math.abs(dx*k-dz*q)<s[2]+r&&Math.abs(dx*q+dz*k)<s[3]+r)return true;}return false;}
const DOCK=[[-.98,-2.5,.2],[.98,-1.9,.3],[.95,.7,.26],[-.92,1.5,.36],[.82,4.9,.36],[.2,5.3,.2],[.87,-2.55,.42]];
const onDock=(x,z)=>Math.abs(x)<1.08&&z>-3.05&&z<6.35;
/* 能走的範圍：碼頭、整個漁村，還有湖灣兩側的岸邊（一路走到突出湖面的岬角）。太陡、水裡、大石頭上不行 */
const steep=(x,z)=>Math.hypot(groundY(x+.3,z)-groundY(x-.3,z),groundY(x,z+.3)-groundY(x,z-.3))>.62;
const boulder=(x,z)=>{const p={x,y:groundY(x,z)+.7,z};return W.fishingPhysics.boxes.some(b=>/岩石|倒木|樹/.test(b.label||'')&&FishingPhysics.inside(p,b,.22));};
const canStand=(x,z)=>onDock(x,z)||x>-27&&x<29&&z<43&&(z>5.2&&hamletZone.at(x,z)>.12?groundY(x,z)>.26&&(z>6.3||Math.abs(x)<1.3||groundY(x,z)>.4):Math.abs(x)>1.9&&z>-12&&groundY(x,z)>.30&&!steep(x,z)&&!boulder(x,z));

/* ---------- 走動 ----------
   搖桿的方向是「相對於鏡頭」：往上推就往畫面裡走，往左推人就轉向左邊走。推到底會小跑（速度就是兩段動作捕捉的自然速度，腳才不會打滑）。 */
const me={x:0,y:2.4,z:0,face:0,cam:0,camT:0,held:0,pitch:-.06,v:0,walking:false,rest:0,auto:null};
const EYE=1.60;let feel=null,bobY=0,stand=0;
const can=()=>ready&&G.spot===0&&G.loc==='lake'&&G.state==='idle'&&c.free();
function begin(){if(me.walking)return;const p=W.townPose||{x:0,z:0};me.walking=true;me.cam=me.camT=W.player.rotation.y;me.face=me.cam;me.pitch=G.pitchT||0;me.turnTo=null;me.x=p.x;me.z=p.z;me.y=W.player.position.y||floorAt(me.x,me.z)+EYE;G.walking=true;W.townPose=me;}
/* 停在哪裡就在哪裡釣：竿子在原地拿出來，人不會被搬回碼頭前端 */
function stop(){
  me.walking=false;me.auto=null;me.v=me.speed=0;me.turnTo=null;G.walking=false;G.base.set(me.x,0,me.z);G.head=me.cam;G.yaw=G.yawT=0;G.pitchT=me.pitch;
}
function reset(){me.talkAt=null;me.talk=0;me.walking=false;me.auto=null;me.v=0;me.turnTo=null;G.walking=false;if(W.townPose){W.townPose=null;if(G.spot===0&&G.loc==='lake'){G.base.set(0,0,0);G.head=0;G.yaw=G.yawT=0;}}}
/* 直接站到某個地方（走出小屋的門口） */
function place(x,z,cam){reset();me.x=x;me.z=z;me.y=floorAt(x,z)+EYE;W.townPose=me;W.player.position.set(x,me.y,z);W.player.rotation.y=cam;begin();me.cam=me.camT=me.face=cam;pose();}
function pose(){W.townPose=me;if(me.walking){G.head=me.cam;G.yaw=G.yawT=0;G.base.set(me.x,0,me.z);}}

/* ---------- 哪裡能釣 ---------- */
/* 有沒有水：m＝離水線多遠才算（魚的活動範圍是水線外 1.6 公尺） */
function wet(x,z,m=1){
  if(Math.abs(x)<1.42&&z>-3.42&&z<6.4)return false;
  if(W.coveShoreZ&&z<69){const s=W.coveShoreZ(x);if(Number.isFinite(s))return z<s-m;}
  return Math.hypot(x,z)<W.shoreR(Math.atan2(x,-z))-m-3;
}
/* 往這個方向幾公尺外開始是水面；太遠或根本沒有水回傳 null */
function waterAt(x,z,a){const sx=-Math.sin(a),sz=-Math.cos(a);for(let t=.6;t<6.6;t+=.3)if(wet(x+sx*t,z+sz*t)){for(let k=1;k<9;k++)if(!wet(x+sx*(t+k*.5),z+sz*(t+k*.5)))return null;return t;}return null;}
const canFish=a=>waterAt(W.townPose?me.x:0,W.townPose?me.z:0,a===undefined?me.cam:a)!==null;
/* 拋出去的落點：沿著方向走到水面，遇到對岸或另一段岸就停在水裡 */
function castEnd(bx,bz,x,z){const L=Math.hypot(x-bx,z-bz),n=Math.max(1,Math.ceil(L/.5));let last=null;for(let i=1;i<=n;i++){const q={x:bx+(x-bx)*i/n,z:bz+(z-bz)*i/n};if(wet(q.x,q.z,1.7))last=q;else if(last)break;}
  if(!last)return{x,z};const d=Math.hypot(last.x-bx,last.z-bz);if(d<4&&L>4){const k=4/d,q={x:bx+(last.x-bx)*k,z:bz+(last.z-bz)*k};if(wet(q.x,q.z,1.7))return q;}return last;}
/* 魚靠到哪裡就撈得到：碼頭是木板邊緣，岸上是腳前的水線。人站的位置決定有哪些地方撈得到（石頭堆後面不算），魚往最順路的那個靠 */
let rim={key:'',list:[]};
function edge(b,f,r){
  const key=b.x.toFixed(1)+b.z.toFixed(1)+r.toFixed(2);if(rim.key!==key)rim={key,list:rimOf(b,r)};
  let best=null,bd=1e9;for(const e of rim.list){const d=Math.hypot(e.x-f.x,e.z-f.z)+.35*Math.hypot(e.x-b.x,e.z-b.z);if(d<bd){bd=d;best=e;}}
  return best||{x:f.x,z:f.z};
}
function rimOf(b,r){
  const PH=W.fishingPhysics,q=r+.12,out=[],free=(x,z)=>PH.clear({x,y:-.35-r,z},r+.02);
  if(Math.abs(b.x)<1.5&&b.z>-3.6&&b.z<6.6){for(let z=Math.max(-3.2,b.z-2);z<=Math.min(6,b.z+2);z+=.4)for(const x of[-1.35-q,1.35+q])if(wet(x,z,1.6)&&free(x,z))out.push({x,z});if(b.z<1.2)for(let x=-1.2;x<=1.2;x+=.4)if(free(x,-3.36-q))out.push({x,z:-3.36-q});}
  else for(let k=0;k<24;k++){const a=k*Math.PI/12,sx=Math.sin(a),sz=Math.cos(a);for(let t=.8;t<7.2;t+=.2){const x=b.x+sx*t,z=b.z+sz*t;if(!wet(x,z,1.7+r))continue;if(free(x,z)&&!PH.hit({x:b.x,y:b.y+3.2,z:b.z},{x,y:-.2,z},.025)){out.push({x,z});break;}}}
  return out;
}
function move(sx,sy,dt){                                                          // sx：右為正，sy：前為正
  feel=feel||(window.WalkFeel?window.WalkFeel({stride:.74,vol:.42}):null);
  let mag=Math.min(1,Math.hypot(sx,sy));if(mag<.14)mag=0;
  if(mag&&!me.walking)begin();me.held=Math.max(0,me.held-dt);
  if(!me.walking){if(W.townPose){me.y+=(floorAt(me.x,me.z)+EYE-me.y)*ease(9,dt);bobY*=1-ease(9,dt);}return;}
  if(me.talkAt){                                                               // 說話中：面向對方，鏡頭移到肩後、兩個人都看得到
    const f=me.talkAt.from||me,d=Math.atan2(-(me.talkAt.x-f.x),-(me.talkAt.z-f.z));me.v+=(0-me.v)*ease(9,dt);me.face+=wrap(d-me.face)*ease(6,dt);
    // 鏡頭站到對方面前兩公尺、偏一點角度：看得到表情，玩家的肩膀留在畫面邊上
    const a=d+Math.PI+.42,R=me.talkAt.r||2.05;me.shot={x:me.talkAt.x-Math.sin(a)*R,y:(me.talkAt.y||me.y-EYE)+(me.talkAt.h||1.42),z:me.talkAt.z-Math.cos(a)*R};me.cam+=wrap((G.third?a-Math.PI:d)-(innerWidth>innerHeight?.30:-.05)-me.cam)*ease(4,dt);me.camT=me.cam;me.pitch+=((innerWidth>innerHeight?-.13:-.20)-.10-(G.viewPitch||0)-me.pitch)*ease(3,dt);me.speed=0;G.pitchT=me.pitch;me.talk=1;bobY=0;pose();return;}
  me.talk=0;me.shot=null;let dir=0,go=0;
  if(mag){me.auto=null;dir=me.cam+Math.atan2(-sx,sy);go=mag>.86?2.9:1.5*clamp(mag/.7,.55,1);me.turnTo=null;
    if(!me.held&&sy>-.2)me.camT-=sx*dt*.62;}                              // 手指在轉視角時，鏡頭完全聽手指的；放開一會兒才會慢慢跟上走的方向
  else if(me.auto){const q=me.auto[0],dx=q[0]-me.x,dz=q[1]-me.z,d=Math.hypot(dx,dz);if(d<(me.auto.length>1?.7:.16)){me.auto.shift();if(!me.auto.length){me.auto=null;me.arrived&&me.arrived();}}else{dir=Math.atan2(-dx,-dz);go=me.auto.length>1||d>2.6?2.9:1.45;if(!me.held)me.camT+=wrap(dir-me.camT)*ease(1.5,dt);}}
  if(me.turnTo!==null&&me.turnTo!==undefined){me.camT+=wrap(me.turnTo-me.camT)*ease(4,dt);if(me.held||Math.abs(wrap(me.turnTo-me.camT))<.03)me.turnTo=null;}
  me.cam+=wrap(me.camT-me.cam)*ease(26,dt);
  me.v+=(go-me.v)*ease(go>me.v?6:9,dt);if(me.v<.03&&!go)me.v=0;
  if(go)me.face+=wrap(dir-me.face)*ease(9,dt);
  const px=me.x,pz=me.z;
  if(me.v){const nx=me.x-Math.sin(me.face)*me.v*dt,nz=me.z-Math.cos(me.face)*me.v*dt,p={x:nx,z:nz};pushOut(p,.27);
    if(onDock(p.x,p.z)&&p.z<5.6)for(const s of DOCK){const dx=p.x-s[0],dz=p.z-s[1],R=s[2]+.22,d=Math.hypot(dx,dz);if(d<R&&d>1e-4){p.x=s[0]+dx/d*R;p.z=s[1]+dz/d*R;}}
    if(canStand(p.x,p.z)){me.x=p.x;me.z=p.z;}else if(canStand(p.x,me.z))me.x=p.x;else if(canStand(me.x,p.z))me.z=p.z;}
  const moved=Math.hypot(me.x-px,me.z-pz),w=feel?feel.update(dt,moved,onDock(me.x,me.z)||deckAt(me.x,me.z)!==null?'wood':'carpet'):{dy:0};
  if(me.auto&&moved<.004&&go){if((me.stuck=(me.stuck||0)+dt)>.9){me.stuck=0;const r=me.goal;me.auto=null;if(r)walkTo(r[0],r[1],r[2],true);}}else me.stuck=0;
  me.y+=(floorAt(me.x,me.z)+EYE-me.y)*ease(11,dt);bobY=w.dy;pose();me.speed=moved/Math.max(dt,.004);
  // 停下來、前面就是水：在原地把竿子拿出來。旁邊有人可以講話時先不拿，免得按鈕換來換去
  if(!mag&&!me.auto&&!me.held&&me.turnTo==null&&me.v<.05&&canFish()&&!near()){if((stand+=dt)>.4){stand=0;stop();}}else stand=0;
}
/* 沿著石板路走到目的地 */
const NODE={dock:[-.35,3.4],pier:[-.5,6.0],gate:[.1,8.6],bend:[.5,13],plazaS:[.6,17.6],plazaW:[-2.7,20.4],plazaE:[3.9,20.2],plazaN:[.8,24.9],shop:null,food:null,board:null,home:null,fire:[.6,18.9],nets:[-5.2,12.3],bench:[-.8,14.6],west:[-13.4,7.4],westBend:[-15.2,.6],westCape:[-14.2,-7.2],east:[15.4,7.6],eastBend:[17.8,.8],eastCape:[16.6,-7]};
const ROUTE={dock:['pier'],pier:['dock','gate'],gate:['pier','bend','west','east'],west:['gate','nets','westBend'],westBend:['west','westCape'],westCape:['westBend'],east:['gate','eastBend'],eastBend:['east','eastCape'],eastCape:['eastBend'],bend:['gate','plazaS','board','nets','bench'],nets:['bend','west'],bench:['bend','plazaS'],board:['bend','plazaS'],plazaS:['bend','plazaW','plazaE','fire','board'],plazaW:['plazaS','plazaN','shop'],plazaE:['plazaS','plazaN','food'],plazaN:['plazaW','plazaE','home'],shop:['plazaW'],food:['plazaE'],home:['plazaN'],fire:['plazaS']};
function node(id){if(NODE[id])return NODE[id];const s=spots.find(q=>q[0]===id);return s?[s[1],s[2]]:null;}
/* 兩點之間有沒有被擋住：欄杆、牆、村民都算 */
function open2(x,z,a,b){const L=Math.hypot(a-x,b-z),n=Math.max(1,Math.ceil(L/.18));for(let i=1;i<n;i++){const t=i/n,p=x+(a-x)*t,q=z+(b-z)*t;if(inSolid(p,q,.2)||!canStand(p,q))return false;if(q<6)for(const s of DOCK)if(Math.hypot(p-s[0],q-s[1])<s[2]+.24)return false;}return true;}
function walkTo(id,done,to,again){
  if(!ready)return false;const X=W.townPose?me.x:0,Z=W.townPose?me.z:0,all=Object.keys(ROUTE).filter(node),far=n=>Math.hypot(n[0]-X,n[1]-Z),near1=list=>list.reduce((b,k)=>far(node(k))<b[1]?[k,far(node(k))]:b,[null,1e9])[0];
  const from=near1(all.filter(k=>far(node(k))<9&&open2(X,Z,...node(k))))||near1(all);
  const prev={[from]:null},q=[from];while(q.length){const k=q.shift();if(k===id)break;for(const n of ROUTE[k]||[])if(!(n in prev)&&node(n)){prev[n]=k;q.push(n);}}
  if(!(id in prev))return false;const path=[];for(let k=id;k;k=prev[k])path.unshift(node(k).slice());if(to)path.push(to);while(path.length>1&&open2(X,Z,...path[1]))path.shift();
  begin();me.auto=path;me.arrived=done||null;me.goal=again?null:[id,done,to];return true;
}
/* 鏡頭往後退時碰到牆就縮短。距離用算的（不是一段一段試），所以轉視角時是連續變化，不會一格一格跳。
   柱子、樹幹這種細的東西不縮短，只把鏡頭往旁邊讓開一點 */
let zoom=1;
function wallAt(x,z,dx,dz){let k=1;for(const s of solids){if(s.length!==5||s[2]<.6||s[3]<.6)continue;const q=Math.sin(s[4]),c0=Math.cos(s[4]),ox=x-s[0],oz=z-s[1],u=ox*c0-oz*q,v=ox*q+oz*c0,du=dx*c0-dz*q,dv=dx*q+dz*c0,hx=s[2]+.22,hz=s[3]+.22;
  if(Math.abs(u)<hx&&Math.abs(v)<hz)continue;let lo=0,hi=1;for(const [p,d,h] of[[u,du,hx],[v,dv,hz]]){if(Math.abs(d)<1e-6){if(Math.abs(p)>h){hi=-1;break;}continue;}const a=(-h-p)/d,b=(h-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}if(lo<=hi&&lo<k)k=lo;}return k;}
function clear(eye,d,dt=.016){
  if(!W.townPose||me.talkAt){zoom=1;return 1;}
  const k=clamp(wallAt(eye.x,eye.z,d.x,d.z)-.04,.26,1);zoom+=(k-zoom)*ease(k<zoom?16:2.6,dt);
  let px=0,pz=0;const x=eye.x+d.x*zoom,z=eye.z+d.z*zoom;for(const s of solids){if(s.length!==3||s[2]>=.9)continue;const ex=x-s[0],ez=z-s[1],R=s[2]+.5,q=Math.hypot(ex,ez);if(q<R&&q>1e-3){const w=(R-q)/q;px+=ex*w;pz+=ez*w;}}
  shove.x+=(px-shove.x)*ease(9,dt);shove.z+=(pz-shove.z)*ease(9,dt);d.x+=shove.x/zoom;d.z+=shove.z/zoom;return zoom;
}
const shove={x:0,z:0};
function near(){if(!me.walking)return null;let best=null,bd=9;for(const s of spots){const d=Math.hypot(s[1]-me.x,s[2]-me.z)-s[3];if(d<0&&d<bd){bd=d;best=s[0];}}return best;}

/* ---------- 每格 ---------- */
let shownNight=-1;
function update(dt){
  const lake=G.loc==='lake';if(lake&&c.want())load();root.visible=lake&&ready&&c.show();if(!root.visible)return;
  U.time.value+=dt;const h=((G.hour%24)+24)%24,s=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},n=Math.max(s(16.9,18.7,h),1-s(5.4,7.1,h));U.night.value=Math.max(.13,n)*(1+.02*Math.sin(U.time.value*9));
  if(Math.abs(n-shownNight)>.004){shownNight=n;mats.lamp.emissiveIntensity=.10+1.35*n;mats.paper.emissiveIntensity=.08+.62*n;mats.glass.emissiveIntensity=.03+.92*n;if(halo){halo.visible=n>.02;halo.material.opacity=.55*n;}for(const [m,g] of glowers){m.emissive.copy(g).multiplyScalar(n*2.6);}}
  if(smoke)for(const q of smoke){const d=q.userData,k=(U.time.value*.085+d.p)%1;q.position.set(d.x+k*k*1.9+Math.sin(d.r+k*5)*.14*k,d.y+k*3.4*d.k,d.z+k*.5);const z=(.28+k*1.35)*d.k;q.scale.set(z,z,1);q.material.opacity=.34*Math.sin(Math.min(1,k*5)*1.57)*(1-k)*(1-.55*n);q.material.rotation=d.r+k*.9;}
  if(fire){fire.visible=true;fire.scale.setScalar(.72+.28*n);}
}
function focus(x,z,y,h,r,from){if(x===null){me.talkAt=null;me.pitch=clamp(me.pitch,-.3,.3);return;}begin();me.auto=null;me.talkAt={x,z,y,h,r,from};}
return{update,move,reset,walkTo,focus,solid:s=>solids.push(s),push:pushOut,near,clear,floorAt,load,spots:()=>spots,me,ready:()=>ready,can,bob:()=>bobY,
door:()=>{const n=node('home'),q=NODE.plazaN;return[n[0]+(q[0]-n[0])*.12,n[1]+(q[1]-n[1])*.12,Math.atan2(-(q[0]-n[0]),-(q[1]-n[1]))];},can0:canStand,walking:()=>me.walking,active:()=>me.walking,stop,place,canFish,castEnd,edge,wet,turn(dx,dy){me.camT-=dx*.0058;me.pitch=clamp(me.pitch-dy*.0036,-.5,.5);me.held=.9;me.turnTo=null;},face(a){me.turnTo=a;},glowAt,night:()=>Math.max(0,shownNight),groundY,root};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVillage};
