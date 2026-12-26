/* ===== 第 3 段 · 天氣、野生動物、獨木舟與釣點 ===== */
const SPOTS=[
 {id:'dock',name:'木碼頭',sub:'岸邊碼頭，各種魚都有一點',pos:[0,0],head:0,eye:2.4,kayak:false,lv:1,aff:{},size:1,rare:0},
 {id:'lily',name:'浮萍灣',sub:'睡蓮和水草多，黑鱸、太陽魚聚集',pos:[-7,-17],head:.25,eye:1.0,kayak:true,lv:2,aff:{bluegill:1.5,crappie:1.3,lmbass:1.7,smbass:1.4},size:1,rare:.1},
 {id:'wood',name:'倒木區',sub:'枯樹和沉木，鯰魚、弓鰭魚的地盤',pos:[-27,-22],head:-.45,eye:1.0,kayak:true,lv:4,aff:{channel:1.8,bowfin:2,flathead:1.8,perch:1.5},size:1.05,rare:.2},
 {id:'deep',name:'深水中央',sub:'最深的水域，大型魚出沒',pos:[6,-58],head:.1,eye:1.0,kayak:true,lv:6,aff:{gar:2.5,flathead:1.5,reba:1.3,channel:1.3},size:1.15,rare:.35},
 {id:'moon',name:'月光灣',sub:'美人魚透露的秘境，夜裡傳說生物頻繁出沒',pos:[-10,-40],head:.35,eye:1.0,kayak:true,lv:1,req:'mer1',aff:{mermaid:4,ghost:3,golden:2},size:1.2,rare:.6},
 {id:'reef',name:'近海礁岩',loc:'sea',sub:'藍綠色海水下的礁區，石斑、紅甘出沒',pos:[0,0],head:0,eye:3.2,kayak:false,yacht:true,lv:8,aff:{grouper:2,amber:2,ribbon:1.5},size:1.05,rare:.15},
 {id:'blue',name:'遠洋深藍',loc:'sea',sub:'一望無際的深藍外海，大型洄游魚與鯊魚的領域',pos:[0,0],head:0,eye:3.2,kayak:false,yacht:true,lv:12,aff:{tuna:2,marlin:2,mahi:2,shark:1.5,gwhite:1.2,sail:1.6},size:1.2,rare:.4},
 {id:'ice',name:'冰湖',loc:'ice',sub:'結冰的湖面，鑿開冰洞垂釣鱒魚與狗魚',pos:[0,0],head:0,eye:1.6,kayak:false,yacht:false,lv:10,aff:{trout:2,pike:1.6,bluegill:1.3,crappie:1.3},size:1,rare:.1}
];
const WXT={clear:{c:0,r:0,f:0,w:1.5,g:.3,n:'晴',i:'☀️'},breezy:{c:.25,r:0,f:0,w:5.5,g:.8,n:'晴有風',i:'🍃'},cloudy:{c:.75,r:0,f:.15,w:3,g:.5,n:'陰',i:'☁️'},drizzle:{c:.85,r:.4,f:.35,w:2,g:.3,n:'毛毛雨',i:'🌦️'},rain:{c:1,r:.8,f:.3,w:4,g:.6,n:'雨',i:'🌧️'},storm:{c:1,r:1,f:.45,w:9,g:1,n:'雷雨',i:'⛈️'},fog:{c:.45,r:0,f:1,w:.5,g:.1,n:'霧',i:'🌫️'}};

function createWild(W,P,Snd,save,toast,vib,ctx){
'use strict';
const T=THREE, S=W.scene;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, rand=(a,b)=>a+Math.random()*(b-a);
function hashI(x,y){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967296; }
function vn(x,y){ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hashI(xi,yi), b=hashI(xi+1,yi), c=hashI(xi,yi+1), d=hashI(xi+1,yi+1); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
function fbm(x,y,o){ let s=0,a=.5,n=0; for(let i=0;i<o;i++){ s+=a*vn(x,y); n+=a; x=x*2.03+17.1; y=y*2.03+9.7; a*=.5; } return s/n; }
function dataTex(w,h,fn){ const d=new Uint8Array(w*h*4), o=[0,0,0,255];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ o[3]=255; fn(x/w,y/h,o); const i=(y*w+x)*4; for(let k=0;k<4;k++){ const v=o[k]; d[i+k]=v<0?0:v>255?255:v; } }
  const t=new T.DataTexture(d,w,h,T.RGBAFormat); t.wrapS=t.wrapT=T.RepeatWrapping; t.magFilter=T.LinearFilter; t.minFilter=T.LinearMipmapLinearFilter; t.generateMipmaps=true; t.encoding=T.sRGBEncoding; t.needsUpdate=true; return t; }
const fwd=(a,out)=>out.set(-Math.sin(a),0,-Math.cos(a));
const inShore=(v,bx,bz,m)=>{ for(let k=0;k<20;k++){ const r=Math.hypot(v.x,v.z), R=W.shoreR(Math.atan2(v.x,-v.z))-m; if(r<=R) break; v.x=bx+(v.x-bx)*.9; v.z=bz+(v.z-bz)*.9; } return v; };
let spotI=0, zoneI=0; const spd={};
const sp=()=>{ const s=SPOTS[spotI], b=ctx.base?ctx.base():null, z=SPOTS[zoneI]; spd.pos=b?[b.x,b.z]:s.pos; spd.head=ctx.head?ctx.head():s.head; spd.kayak=s.kayak; spd.yacht=!!s.yacht; spd.ice=s.loc==='ice'; spd.eye=s.eye; spd.aff=z.aff; spd.size=z.size; spd.rare=z.rare; return spd; };
const tv=new T.Vector3(), tv2=new T.Vector3(), cw=new T.Vector3();

/* ---------- 倒木區的枯樹與浮木 ---------- */
const barkTex=dataTex(64,128,(u,v,o)=>{ const n=fbm(u*12,v*3,3), k=.5+.7*n; o[0]=52*k; o[1]=46*k; o[2]=38*k; });
const snagMat=new T.MeshStandardMaterial({map:barkTex,roughness:.9});
// 倒木區的枯樹：改用實拍掃描的枯樹幹（Poly Haven dead_tree_trunk_02），斜插在水裡、露出半截，取代原本用圓柱拼出來的假樹
const SNAGQ=[]; let snagSrc=null;
function snag(x,z,h){ SNAGQ.push([x,z,h]); if(snagSrc) placeSnag(x,z,h); }
function placeSnag(x,z,h){ const o=snagSrc.clone(true), g=new T.Group(); g.add(o);
  const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()), long=Math.max(sz.x,sz.y,sz.z);
  if(long===sz.x) o.rotation.z=Math.PI/2; else if(long===sz.z) o.rotation.x=Math.PI/2;   // 長軸立起來
  o.updateMatrixWorld(true); const b2=new T.Box3().setFromObject(o), c=b2.getCenter(new T.Vector3()); o.position.set(-c.x,-b2.min.y,-c.z);
  // Rotate around the buried root. Let the submerged pass follow the
  // actual waves to keep the wet trunk continuous at the surface.
  let seed=(Math.imul(31337,x)^Math.imul(40813,z))>>>0;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  g.scale.setScalar((h+1.4)/long);g.position.set(x,-1.22,z);
  g.rotation.set((rnd()-.5)*.67,rnd()*6.28,(.18+rnd()*.32)*(rnd()<.5?-1:1));
  g.traverse(m=>{ if(m.isMesh){ m.frustumCulled=true; m.castShadow=false; const conv=mm=>{ const k=mm.clone();
      k.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vWY;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWY=(modelMatrix*vec4(transformed,1.0)).y;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWY;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb*=mix(0.45,1.0,smoothstep(0.0,0.55,vWY));'); };
      return k; }; m.material=Array.isArray(m.material)?m.material.map(conv):conv(m.material); } });
  g.userData.lake=true; g.visible=!(W.isSea&&W.isSea()); S.add(g);W.optics.add(g);W.submerged.add(g,{solid:true,staticLake:true}); W.fishingPhysics.addObject(g,()=>g.visible,"倒木"); SNAG_RIP.push([x,z]); }
const SNAG_RIP=[];
if(T.GLTFLoader) new T.GLTFLoader().load('dead_tree_trunk_02.glb',gl=>{ snagSrc=gl.scene; SNAGQ.forEach(a=>placeSnag(...a)); });
snag(-33,-30,5); snag(-22,-35,3.6); snag(-36,-17,6.5); snag(-18,-29,2.4); snag(-29,-39,4.2); snag(-40,-26,3.2);
// 原本的圓柱浮木拿掉（像一根黑色水管）；倒木區已有實拍的倒木、樹樁、枯枝

/* ---------- 木船與槳 ---------- */
let padG=null; const paddleTilt={x:0,z:0};
/* 槳掛在鏡頭上（永遠在胸前、轉頭也跟著）：鏡頭座標下方 .27、前方 .82；padOn＝握槳程度（0 握竿、1 握槳），划船時升起、停下後收回畫面下方 */
const PAD_Y=-.27, PAD_Z=-.82; let padOn=0;
const boat=new T.Group(); boat.visible=false; S.add(boat);
const canoeCollider=W.fishingPhysics.addBox({x:-.75,y:-.3,z:-2.35},{x:.75,y:.35,z:1.65},()=>boat.visible,'船體');
canoeCollider.update=()=>{const b=ctx.base();canoeCollider.boxes[0].frame={x:b.x,z:b.z,head:ctx.head()};
};
// Scatter light from the open sky into the boat, including the shaded side
// of the planks. Keep the baked grain and the normal map in this diffuse term.
const timberSky={value:new T.Vector3()};
let canoeLighting=null;
function shadeTimber(shader){
  shader.uniforms.uTimberSky=timberSky;
  shader.fragmentShader='uniform vec3 uTimberSky;\n'+shader.fragmentShader
    // The scan includes very deep baked shadows, with median base colour 14/255.
    // Recover the dark wood before multiplying by the live lighting.
    .replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb+=vec3(.21,.18,.16)*sqrt(diffuseColor.rgb+vec3(.001));`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    vec3 woodN=inverseTransformDirection(normal,viewMatrix);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*uTimberSky*(.65+.35*max(0.,woodN.y));`);
}
/* 掃描船的貼圖一公尺只有幾十個像素，坐在船裡看是糊的。用實拍木紋（Poly Haven dark_wood）補上近看的紋理：
   座標取船身的真實公尺數、木紋順著每塊料的長邊走，明暗與凹凸都跟著紋理；掃描貼圖留著管整體髒污與接縫 */
const GRAIN={value:null};
function shadeCanoe(axis){return function(shader){
  shadeTimber(shader);shader.uniforms.uGrain=GRAIN;
  const uv={z:['q.zy','(q.z<-1.02&&q.y>.55?q.xz:q.zx)','q.xy'],x:['q.zy*vec2(1.,1.)','q.xz','q.xy'],y:['q.yz','q.xz','q.yx']}[axis];
  shader.vertexShader='attribute vec3 aBoat;varying vec3 vBoat,vBoatN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBoat=aBoat;vBoatN=normal;');
  shader.fragmentShader='uniform sampler2D uGrain;varying vec3 vBoat,vBoatN;float grainH=0.;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
    {vec3 q=vBoat*vec3(1.)+vec3(.13,.37,0.),k=pow(abs(normalize(cross(dFdx(vBoat),dFdy(vBoat)))),vec3(5.));k/=k.x+k.y+k.z;vec2 s=vec2(.92,1.75);
     vec3 g=texture2D(uGrain,${uv[0]}*s).rgb*k.x+texture2D(uGrain,${uv[1]}*s+.31).rgb*k.y+texture2D(uGrain,${uv[2]}*s+.67).rgb*k.z;g*=g;
     float l=dot(g,vec3(.3,.5,.2))/.0245;grainH=l;float base=dot(diffuseColor.rgb,vec3(.33));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(base)*vec3(1.30,.98,.74),.35)*mix(.30,1.,clamp(l,0.,1.9)*.62+.12)*1.72;}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*.92-.10*(grainH-1.),.42,1.);')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1);vec2 dh=vec2(dFdx(grainH),dFdy(grainH))*.0011*smoothstep(3.2,.5,length(p));
     vec3 gr=sign(det)*(dh.x*R1+dh.y*R2);normal=normalize(abs(det)*normal-gr);}`)
    .replace('reflectedLight.indirectDiffuse+=diffuseColor.rgb*uTimberSky*(.65','reflectedLight.indirectDiffuse+=diffuseColor.rgb*uTimberSky*(.98');
};}
// Intersect the planking with the cap plane in boat space. Using the widest
// neighbouring slice left invisible wedges hanging outside the pointed bow.
function canoeCap(T,hull,level){
  hull.updateMatrixWorld(true);
  const points=[],v=new T.Vector3();
  hull.traverse(m=>{
    if(!m.isMesh)return;
    const {index,attributes:{position:p}}=m.geometry;
    const vertices=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).clone());
    for(let i=0;i<(index?index.count:p.count);i++){
      const j=i%3===2?i-2:i+1;
      const a=vertices[index?index.getX(i):i], b=vertices[index?index.getX(j):j];
      if((a.y<level)===(b.y<level))continue;
      v.lerpVectors(a,b,(level-a.y)/(b.y-a.y));
      points.push(new T.Vector2(v.x*.98,v.z));
    }
  });
  if(points.length<3)return null;
  points.sort((a,b)=>a.x-b.x||a.y-b.y);
  function chain(){
    const out=[];
    for(const c of points){
      while(out.length>1){
        const a=out[out.length-2],b=out[out.length-1];
        if((b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x))break;
        out.pop();
      }
      out.push(c);
    }
    out.pop();return out;
  }
  const border=chain();points.reverse();border.push(...chain());
  return border.length>=3?new T.ShapeGeometry(new T.Shape(border)).rotateX(Math.PI/2):null;
}
// Bow painter and bronze fairlead, laid on the measured 319 mm foredeck.
// One batched mesh, with baked contact shading beneath the coiled line.
function bowPainter(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),parts=[];
  mat.onBeforeCompile=shadeTimber;
  const part=(geo,color)=>{
    const pos=geo.attributes.position,values=[];
    for(let i=0;i<pos.count;i++){
      const k=Math.min(1,Math.max(.15,(pos.getY(i)-.319)*65));
      values.push(color[0]*k,color[1]*k,color[2]*k);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(values,3));
    parts.push(new T.Mesh(geo,mat));
  };
  const bronze=[.1,.065,.029];
  part(new T.BoxGeometry(.105,.012,.062).translate(0,.325,-2.14),bronze);
  part(new T.TorusGeometry(.031,.007,6,16,Math.PI).rotateY(Math.PI/2).translate(0,.33,-2.14),bronze);
  const path=[[-.061,.33,-2.18],[-.022,.337,-2.16],[.009,.343,-2.15],[.036,.335,-2.11],
    [.071,.329,-2.03],[.083,.329,-1.966],[.058,.351,-1.90],[.011,.347,-1.859]]
    .map(p=>new T.Vector3(...p));
  for(let i=0;i<=98;i++){
    const a=i*Math.PI/12,r=.045+.00094*i;
    path.push(new T.Vector3(.015+r*Math.cos(a),.329+.0015*Math.sin(3*a),-1.778+r*1.15*Math.sin(a)));
  }
  part(new T.TubeGeometry(new T.CatmullRomCurve3(path),145,.009,7,false),[.17,.102,.046]);
  const [mesh]=mergeMeshesByMaterial(T,parts,null);
  mesh.name='bowPainter';mesh.renderOrder=-2;mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
// Build from sections measured on the 4 m canoe, before downloads or Draco.
// One wood draw, a depth mask and a shared painter for both versions.
function skiffTimber(){
  const data=new Uint8Array(256*64*4);
  const wave=Float32Array.from({length:256},(_,i)=>Math.sin(i*Math.PI/128));
  let seed=701;
  const grit=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let x=0;x<256;x++){
    const warp=4.48*wave[x]+1.52*wave[(3*x+64)&255];
    for(let y=0;y<64;y++){
      const b=y*4+warp+1.64*wave[(2*x+y*8)&255];
      const k=1+.19*wave[(4*b+64)&255]+.14*wave[(13*b+x)&255]+.11*wave[(23*b)&255]+grit()*.26;
      const i=(y*256+x)*4;
      data[i]=87*k;data[i+1]=59*k;data[i+2]=42*k;data[i+3]=255;
    }
  }
  const map=new T.DataTexture(data,256,64,T.RGBAFormat);
  map.encoding=T.sRGBEncoding;map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.004,vertexColors:true,roughness:.87,side:T.DoubleSide});
  mat.onBeforeCompile=shadeTimber;
  const pts=[],uv=[],colors=[],idx=[];
  function panel(a,b,c,d,tone,cross=false){
    const i=pts.length/3;
    for(const [x,y,z] of [a,b,c,d]){
      pts.push(x,y,z);
      uv.push((cross?x:z)*.63,((cross?z:x)+y)*2+tone*3);
      colors.push(tone,tone,tone);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  /* Measured gunwale half-widths (mm), stem to transom. */
  const widths=[4,84,167,246,320,389,452,510,560,603,640,673,701,723,
    742,756,767,773,774,772,766,755,739,719,695,670,643,621];
  const sections=widths.map((mm,i)=>({w:mm*.001,z:i===0?-2.35:i===27?1.65:-2.34+i*.15}));
  const edge=({w,z},s,y,inset)=>[s*Math.max(.002,w-inset),y,z];
  const skin=[[-.20,.18],[-.105,.147],[0,.107],[.108,.068],[.214,.032],[.31,0],[.334,0],[.334,.047],[.295,.047]];
  const tones=[.46,.69,.53,.81,.93,.6,1.31,.77];
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],at=(v,s)=>skin.map(([y,inset])=>edge(v,s,y,inset));
    for(const s of [-1,1]){
      const p=at(a,s),q=at(b,s);
      for(let j=0;j<tones.length;j++)panel(p[j],p[j+1],q[j+1],q[j],tones[j]);
      for(const [y,inset] of skin.slice(1,5))
        panel(edge(a,s,y,inset+.002),edge(a,s,y+.006,inset),edge(b,s,y+.006,inset),edge(b,s,y,inset+.002),.14);
    }
    const deck=(y,inset,shade)=>panel(edge(a,-1,y,inset),edge(a,1,y,inset),edge(b,1,y,inset),edge(b,-1,y,inset),shade);
    deck(-.185,.169,.38);
    if(i<=5)deck(.319,.008,1.15);
  }
  for(const end of [sections[0],sections[sections.length-1]]){
    for(let i=0;i<=5;i++){
      const [y,n]=skin[i],[top,m]=skin[i+1];
      panel(edge(end,-1,y,n),edge(end,1,y,n),edge(end,1,top,m),edge(end,-1,top,m),tones[i],true);
    }
  }
  function board(x,z,w,d,top,base,tone){
    const plane=y=>[[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]];
    const bottom=plane(base),lid=plane(top);
    panel(...lid,tone,true);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      panel(bottom[i],bottom[j],lid[j],lid[i],tone*.6,true);
    }
  }
  for(const i of [7,10,14,18,21]){
    const v=sections[i];
    board(0,v.z,v.w-.169,.023,-.144,-.19,.67);
    for(const s of [-1,1]){
      const a={...v,z:v.z-.023},b={...v,z:v.z+.023};
      panel(edge(a,s,-.18,.188),edge(b,s,-.18,.188),edge(b,s,.296,.045),edge(a,s,.296,.045),.62);
    }
  }
  for(const s of [-1,1])board(s*.293,-.23,.029,.039,.155,-.187,.76);
  board(0,-.23,.655,.118,.178,.153,1.15);
  for(let i=0;i<4;i++)board(0,.964+i*.166,.651-i*.018,.081,.178,.153,.94+.1*(i%2));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);mesh.name='MoonSkiffTimber';mesh.renderOrder=-2;
  mesh.castShadow=mesh.receiveShadow=true;
  /* Slice the same sections at y=.24, between the top two planks. */
  const inset=.032*(.31-.24)/(.31-.214);
  const chine=(v,s)=>new T.Vector2(s*.98*Math.max(.002,v.w-inset),v.z);
  const lip=sections.map(v=>chine(v,1)).concat(sections.reverse().map(v=>chine(v,-1)));
  const mask=new T.ShapeGeometry(new T.Shape(lip)).rotateX(Math.PI/2);
  return [mesh,hullMask(mesh,mask)];
}
function hullMask(w,capGeo=null){
  // Draw hull first, then write depth above the wave crests, then draw the lake.
  const capHeight=.24;
  if(!capGeo)try{capGeo=canoeCap(T,w,capHeight);}catch(e){console.warn('hull cap',e);}
  const fromHull=!!capGeo; if(!capGeo){ capGeo=new T.CircleGeometry(1,40); capGeo.rotateX(-Math.PI/2); }
  const cap=new T.Mesh(capGeo,new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide}));
  cap.position.y=capHeight;
  if(!fromHull){cap.scale.set(.62,1,1.72);cap.position.z=-.35;}
  cap.renderOrder=-1; cap.frustumCulled=false; cap.userData.hullCap=true;
  return cap;
}
let [boardingHull,boardingMask]=skiffTimber();
boat.add(boardingHull,boardingMask,bowPainter());
canoeLighting=createHullLighting(T,boat,boardingHull,false);
/* 木船：「Wooden Boat」by donnichols（Sketchfab，CC BY 4.0），實拍質感的老木划艇（原檔附的兩支槳拿掉了，用遊戲自己的槳）。載入後取代內建木船；船頭朝 −Z */
if(T.GLTFLoader) new T.GLTFLoader().load('models/canoe.glb',g=>{ const o=g.scene; o.traverse(x=>{ if(x.isMesh){ const source=x.material,mp=source.map; if(mp){ tuneTextureSampling(T,mp,W.renderer.capabilities.getMaxAnisotropy()); } x.material=new T.MeshStandardMaterial({map:mp||null,normalMap:source.normalMap||null,roughnessMap:source.roughnessMap||null,vertexColors:!mp&&!!x.geometry.attributes.color,roughness:.91,metalness:0,side:T.DoubleSide}); {const axis=/Cross|Bench|Rear/.test(x.name+x.parent.name)?'x':/SideSupport|Holder/.test(x.name+x.parent.name)?'y':'z';x.material.onBeforeCompile=shadeCanoe(axis);x.material.customProgramCacheKey=()=>'canoe-'+axis;}   /* 木船的船殼、艙底只有一層、法線朝外：坐在船裡看到的都是背面，不雙面畫就會整片被剔除，直接看穿到湖水 */ x.castShadow=x.receiveShadow=true; } });
  const w=new T.Group(); w.add(o); w.rotation.y=Math.PI; w.updateMatrixWorld(true); let b=new T.Box3().setFromObject(w); const sz=b.getSize(new T.Vector3()); w.scale.setScalar(4.0/Math.max(sz.z,1e-6));   // 依真實比例等比縮放：長 4 公尺（寬約 1.55、深約 0.6 公尺），不再壓扁
  w.updateMatrixWorld(true); b=new T.Box3().setFromObject(w); const c=b.getCenter(new T.Vector3()); w.position.set(-c.x,-.2-b.min.y,-.35-c.z);
  GRAIN.value=new T.TextureLoader().load('models/home/dark_wood_diff.jpg');GRAIN.value.wrapS=GRAIN.value.wrapT=T.RepeatWrapping;GRAIN.value.anisotropy=Math.min(8,W.renderer.capabilities.getMaxAnisotropy());
  w.updateMatrixWorld(true);o.traverse(x=>{ if(!x.isMesh)return;x.renderOrder=-2;const p=x.geometry.attributes.position,a=new Float32Array(p.count*3),v=new T.Vector3();for(let i=0;i<p.count;i++)v.fromBufferAttribute(p,i).applyMatrix4(x.matrixWorld).toArray(a,i*3);x.geometry.setAttribute('aBoat',new T.BufferAttribute(a,3)); });
  const cap=hullMask(w),lighting=createHullLighting(T,boat,w,false);
  // The paddler may already be sitting here when the scan arrives.
  // Swap only the two temporary pieces, retaining the crew and painter.
  boat.remove(boardingHull,boardingMask);
  boat.add(w,cap);canoeLighting=lighting;
  boardingHull.material.map.dispose();
  for(const m of [boardingHull,boardingMask]){m.geometry.dispose();m.material.dispose();}
  boardingHull=boardingMask=null;boat.userData.real=true;
});
/* First-person paddle */
{
  const pad=new T.Group(); pad.position.set(0,PAD_Y-.6,PAD_Z); pad.visible=false; W.camera.add(pad); padG=pad;
  /* 木槳（配原木獨木舟）：木色槳桿、兩端橢圓槳葉 */
  const wood=new T.MeshStandardMaterial({color:0x8a5a32,roughness:.7}), woodD=new T.MeshStandardMaterial({color:0x6e4524,roughness:.75});
  const sh=new T.Mesh(new T.CylinderGeometry(.018,.018,2.1,8),wood); sh.rotation.z=Math.PI/2; pad.add(sh);
  for(const s of [1,-1]){ const bl=new T.Mesh(new T.SphereGeometry(1,20,8),woodD); bl.scale.set(.24,.012,.085); bl.position.x=s*1.22; bl.rotation.x=s*.25; pad.add(bl);
    const nk=new T.Mesh(new T.CylinderGeometry(.018,.03,.12,8),wood); nk.rotation.z=Math.PI/2; nk.position.x=s*1.0; pad.add(nk); } }

/* ---------- 雨絲 ---------- */
const NR=1400, rpos=new Float32Array(NR*6), roff=new Float32Array(NR*3);
for(let i=0;i<NR;i++){ roff[i*3]=rand(-10,10); roff[i*3+1]=rand(-2,12); roff[i*3+2]=rand(-10,10); }
const rgeo=new T.BufferGeometry(); rgeo.setAttribute('position',new T.BufferAttribute(rpos,3));
const rmat=new T.LineBasicMaterial({color:0xb8c4cc,transparent:true,opacity:0,depthWrite:false});
const rainL=new T.LineSegments(rgeo,rmat); rainL.frustumCulled=false; rainL.visible=false; S.add(rainL);

/* ---------- 鱷魚 ---------- */
const gskin=dataTex(64,64,(u,v,o)=>{ const n=fbm(u*10,v*10,3), cx=u*12-Math.floor(u*12)-.5, cy=v*8-Math.floor(v*8)-.5, bump=1-Math.min(1,Math.hypot(cx,cy*1.3)*2);
  const k=.45+.5*n+.25*bump; o[0]=46*k; o[1]=49*k; o[2]=33*k; });
const gm=new T.MeshStandardMaterial({map:gskin,roughness:.5});
const gEye=new T.MeshStandardMaterial({color:0x2a2410,roughness:.08,emissive:0xff6a10,emissiveIntensity:0});
const gator=new T.Group(); gator.visible=false; S.add(gator);
{ const hd=new T.Mesh(new T.SphereGeometry(1,28,12),gm); hd.scale.set(.17,.07,.58); gator.add(hd);
  for(const s of [1,-1]){ const eb=new T.Mesh(new T.SphereGeometry(.055,14,8),gm); eb.scale.y=.8; eb.position.set(s*.085,.04,-.22); gator.add(eb);
    const e=new T.Mesh(new T.SphereGeometry(.027,12,8),gEye); e.position.set(s*.088,.076,-.2); gator.add(e); }
  const no=new T.Mesh(new T.SphereGeometry(.035,12,8),gm); no.scale.set(1.3,.6,1); no.position.set(0,.035,.5); gator.add(no);
  for(let i=0;i<14;i++){ const k=1-i/18, sc=new T.Mesh(new T.SphereGeometry(.055*k,10,6),gm); sc.scale.set(1,.45,1.4); sc.position.set(i<9?(i%2?.11:-.11)*k:0,-.008,-.78-i*.23); gator.add(sc); } }
const gH=window.__MDL?window.__MDL.attach(gator,'gator',{len:3.3,target:'+z',top:.06,anim:false}):null;
// 鱷魚游動：模型沒有骨架，用頂點著色器做身體的 S 形擺動（頭幾乎不動、越往尾巴擺越大，波從頭傳到尾）
const GU={uGT:{value:0},uGA:{value:.3},uTurn:{value:0}}; let gPatched=false, gYaw=0, gYawInit=false;
function patchGator(){ if(gPatched||(gH&&!gH.loaded)) return; let hit=false;
  gator.traverseVisible(o=>{ if(!o.isMesh||!o.material||o.userData.gw) return; o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox; if(bb.max.x-bb.min.x<.001) return; hit=true; o.userData.gw=1;
    const head=bb.max.x,len=bb.max.x-bb.min.x;
    const source=o.material;
    // The source uses specular/glossiness. Convert the diffuse map to the
    // same roughness workflow as the wet surface and the submerged pass.
    const m=o.material=new T.MeshStandardMaterial({map:source.map,roughness:.67,metalness:0,
      vertexColors:!!o.geometry.attributes.color,envMapIntensity:.68});
    m.onBeforeCompile=sh=>{ sh.uniforms.uGT=GU.uGT;sh.uniforms.uGA=GU.uGA;sh.uniforms.uGTturn=GU.uTurn;
      sh.vertexShader='uniform float uGTturn;uniform float uGT;\nuniform float uGA;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float tl_=clamp((${head.toFixed(3)}-position.x)/${len.toFixed(3)},0.0,1.0);
        float tail=smoothstep(.16,1.,tl_);
        float swing=sin(uGT-tl_*6.8);
        transformed.z+=tail*${(len*.125).toFixed(4)}*(uGA*swing*tl_+uGTturn);
        transformed.x+=tail*${(len*.028).toFixed(4)}*uGA*uGA*swing*swing;
        transformed.y+=uGA*${(len*.005).toFixed(4)}*sin(uGT*.5+tl_*2.0);`);
      sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float ridge=dot(diffuseColor.rgb,vec3(.25,.62,.13));
        roughnessFactor=clamp(roughnessFactor+.22*ridge,.24,.82);`);
    };
    m.customProgramCacheKey=()=>'gatorswim'; m.needsUpdate=true; });
  if(hit){gPatched=true;W.optics.add(gator);W.submerged.add(gator,{solid:true});} }
let bait=null, gs={mode:'off'}, gTimer=rand(40,90), gRip=0, chaseDelay=-1, chaseGet=null, stolenF=false;
const gS=new T.Vector3(), gE=new T.Vector3(), gP=new T.Vector3();
function placeGator(p,yaw,dt){
  if(!gYawInit||!gator.visible){gYaw=yaw;gYawInit=true;}
  gator.visible=true;patchGator();
  const gap=Math.atan2(Math.sin(yaw-gYaw),Math.cos(yaw-gYaw));
  gYaw+=gap*-Math.expm1(-dt*4.6);
  GU.uTurn.value+=(Math.sin(gap)*.86-GU.uTurn.value)*-Math.expm1(-dt*6);
  const surge=gs.mode==='raid'?Math.max(0,1-gs.d/5):0;
  const water=W.swell(p.x,p.z,W.U.uTime.value);
  gator.position.set(p.x,water+.025+.04*surge+.008*Math.sin(GU.uGT.value*.73),p.z);
  gator.rotation.set(-.013-.078*surge,gYaw+Math.sin(GU.uGT.value)*.026*GU.uGA.value,0,'YXZ');
}
function spawnPass(){ const s=sp(), bx=s.pos[0], bz=s.pos[1], sg=Math.random()<.5?1:-1;
  gS.copy(fwd(s.head-.75*sg,tv)).multiplyScalar(rand(24,32)).add(tv2.set(bx,0,bz)); inShore(gS,bx,bz,4);
  gE.copy(fwd(s.head+.75*sg,tv)).multiplyScalar(rand(24,32)).add(tv2.set(bx,0,bz)); inShore(gE,bx,bz,4);
  gs={mode:'pass',t:0,dur:gS.distanceTo(gE)/.55}; gP.copy(gS); if(gS.distanceTo(tv2.set(bx,0,bz))<26) Snd.gator(gS); }
/* ===== 鱷魚鬧場：直接衝向玩家；獨木舟可以撞開，碼頭上連拍水面嚇走 ===== */
const tapB=document.createElement('button'); tapB.id='gatorTap'; tapB.className='hidden'; tapB.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.2 12.4 5.6 9.7a1.15 1.15 0 0 1 2-1.15l1.5 2.5M9.1 11 7 5.6a1.15 1.15 0 0 1 2.15-.8l2 5.1M11.2 9.9l-.7-5.2a1.15 1.15 0 0 1 2.3-.3l.9 5.4M13.7 9.8l.5-3.7a1.15 1.15 0 0 1 2.3.3l-.5 5.9c-.2 2-1.6 3.3-3.6 3.3H11c-1.3 0-2.5-.7-3.2-1.8"/><path d="M3 19.2c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1"/><path d="M4.2 14.6 2.8 13.4M19.4 14.6l1.5-1.2"/></svg><span>拍水</span>'; document.body.appendChild(tapB);
const tcss=document.createElement('style'); tcss.textContent='@media(orientation:landscape){#gatorTap{bottom:calc(env(safe-area-inset-bottom,0px) + 112px)!important}}#gatorTap{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 268px);transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:10px;min-height:54px;padding:0 26px 0 20px;border-radius:999px;border:1px solid rgba(255,196,170,.75);background:linear-gradient(180deg,#d2553f,#a8301f 62%,#8c2417);color:#fff6ee;font-family:inherit;font-size:18px;font-weight:800;line-height:1;letter-spacing:.06em;white-space:nowrap;text-shadow:0 1px 2px rgba(60,8,0,.6);box-shadow:inset 0 1px 0 rgba(255,232,216,.45),inset 0 -6px 12px rgba(70,8,0,.35),0 6px 18px rgba(0,0,0,.45),0 0 22px rgba(232,86,54,.45);animation:gtp .5s ease-in-out infinite alternate}#gatorTap:active{filter:brightness(1.2)}#gatorTap.hidden{display:none}@keyframes gtp{to{transform:translateX(-50%) scale(1.06)}}@media(prefers-reduced-motion:reduce){#gatorTap{animation:none}}';
document.head.appendChild(tcss);
let taps=0; tapB.addEventListener('pointerdown',e=>{ e.preventDefault(); if(gs.mode!=='raid') return; taps++; Snd.splash&&Snd.splash(.6); const b=ctx.base(); P.splash(b.x+Math.sin(ctx.head())*-1.2,0,b.z-Math.cos(ctx.head())*1.2,6,.4); vib(15); if(taps>=6) gatorFlee('scare'); });
const shoreCalm=()=>{const E=window.__SENSE;return !E||!E.away()&&!E.busy()&&E.sky()>.5;};   // 逛村子、進洞裡、說話時鱷魚不會來
function raidOk(){ const s=sp(); return shoreCalm()&&!(ctx.loc&&ctx.loc()!=='lake')&&ctx.state&&['idle','wait'].indexOf(ctx.state())>=0&&!s.yacht; }
function spawnRaid(dist){ const b=ctx.base(), s=sp(), side=Math.random()<.5?1:-1, a=ctx.head()+side*rand(.25,.7), D=dist||16;
  gP.set(b.x-Math.sin(a)*D,0,b.z-Math.cos(a)*D); inShore(gP,b.x,b.z,4); gs={mode:'raid',t:0,d:16}; taps=0;
  Snd.gator(gP); vib([80,60,80,60,120]); W.addRipple(gP.x,gP.z,1.2);
  if(!save.gatorTip){ save.gatorTip=1; setTimeout(()=>toast(s.kayak?'划船撞開牠！':'快拍水嚇走牠！','warn',2600),900); }   // 只在第一次遇到時提示一次   // 不用文字宣告，只靠叫聲、震動、水紋讓玩家自己察覺
  if(!s.kayak) tapB.classList.remove('hidden'); }
function gatorFlee(why){ const b=ctx.base(); tapB.classList.add('hidden'); gs={mode:'flee',t:0,dir:tv3.subVectors(gP,b).setY(0).normalize().clone(),why};
  P.splash(gP.x,0,gP.z,why==='ram'?40:22,why==='ram'?1.4:.9); W.addRipple(gP.x,gP.z,why==='ram'?1.4:.9); vib(why==='ram'?[150,40,200]:[60,40,90]);
  if(ctx.onScare) ctx.onScare(why); }
const tv3=new T.Vector3(), bow=new T.Vector3();
function updateGator(dt){
  if(gator.visible){ patchGator(); const fast=gs.mode==='chase'||gs.mode==='raid'||gs.mode==='flee', slow=gs.mode==='sink'||gs.mode==='off';
    const tf=fast?7.5:slow?1.2:3.2, ta=fast?1:slow?.15:.5; GU.uGA.value+=(ta-GU.uGA.value)*Math.min(1,dt*2.5); GU.uGT.value+=dt*tf; }
  if((W.isSea&&W.isSea())||(ctx.loc&&ctx.loc()==='ice')){ gator.visible=false; if(gs.mode==='raid') tapB.classList.add('hidden'); return; }   // 海上、冰湖沒有鱷魚
  if(gs.mode==='off'){ if(chaseDelay<0){ gTimer-=dt; if(gTimer<=0){ if(!shoreCalm())gTimer=12; else{ if(raidOk()&&Math.random()<.35) spawnRaid(); else spawnPass(); gTimer=rand(55,140); } } } }
  else if(gs.mode==='raid'&&window.__SENSE?.away()){ tapB.classList.add('hidden'); gs={mode:'sink',t:0}; }
  else if(gs.mode==='raid'){ gs.t+=dt; const b=ctx.base(); tv.subVectors(b,gP); tv.y=0; const d=tv.length(); tv.normalize(); gs.d=d;
    const spd=d<4?2.6:1.2+.04*gs.t; gP.addScaledVector(tv,Math.min(d,spd*dt)); placeGator(gP,Math.atan2(tv.x,tv.z),dt);   // 最後 4 米撲上來
    const k=ctx.kayak?ctx.kayak():null;
    if(k&&k.on&&k.v>.55){ bow.set(b.x-Math.sin(k.yaw)*1.6,0,b.z-Math.cos(k.yaw)*1.6); if(bow.distanceTo(tv3.set(gP.x,0,gP.z))<1.7){ gator.rotation.x=0; gatorFlee('ram'); return; } }   // 獨木舟夠快撞上 → 撞開
    if(d<1.4){ gator.rotation.x=0; tapB.classList.add('hidden'); if(ctx.onBite) ctx.onBite(gP); P.splash(gP.x,0,gP.z,30,1.1); gs={mode:'leave',t:0,dir:tv.clone().negate()}; }
    if(gs.mode==='raid'&&gs.t>40){ tapB.classList.add('hidden'); gs={mode:'sink',t:0}; } }
  else if(gs.mode==='flee'){ gs.t+=dt; gP.addScaledVector(gs.dir,dt*3.2); placeGator(gP,Math.atan2(gs.dir.x,gs.dir.z),dt); gator.rotation.z=gs.why==='ram'&&gs.t<.8?Math.sin(gs.t*20)*.6:0;
    if(gs.t>2.4){ gator.rotation.z=0; gs={mode:'sink',t:0}; } }
  else if(gs.mode==='pass'){ gs.t+=dt; const s=gs.t/gs.dur; gP.copy(gS).lerp(gE,Math.min(1,s)); placeGator(gP,Math.atan2(gE.x-gS.x,gE.z-gS.z),dt); if(s>=1) gs={mode:'sink',t:0}; }
  else if(gs.mode==='chase'){ const tg=chaseGet(); tv.subVectors(tg,gP); tv.y=0; const d=tv.length(); tv.normalize();
    gP.addScaledVector(tv,Math.min(d,THREAT.lake.speed*dt)); placeGator(gP,Math.atan2(tv.x,tv.z),dt); gs.d=d;
    if(d<1.1){ stolenF=true; gs={mode:'sink',t:0}; vib([100,50,150]); } }
  else if(gs.mode==='leave'){ gs.t+=dt; gP.addScaledVector(gs.dir,dt); placeGator(gP,Math.atan2(gs.dir.x,gs.dir.z),dt); if(gs.t>3) gs={mode:'sink',t:0}; }
  else if(gs.mode==='sink'){ gs.t+=dt; gator.rotation.x+=dt*.18;gator.position.y-=dt*.85; if(gs.t>1.6){ gator.visible=false; gs={mode:'off'}; } }
  if(gator.visible&&gs.mode!=='sink'){ const fast=gs.mode==='chase'||gs.mode==='raid'||gs.mode==='flee'; gRip-=dt; if(gRip<=0){ W.addRipple(gator.position.x+1.1*Math.sin(gYaw),gator.position.z+1.1*Math.cos(gYaw),fast?.31:.15); gRip=fast?.45:1.7; } }
  /* 鱷魚也一樣：搏鬥拖過安全時間才會被引來，從遠處游過來 */
  if(bait&&bait.ok&&gs.mode==='off'&&ctx.state&&ctx.state()==='fight'){ bait.t+=dt; if(Math.random()<threatChance('lake',bait.t,dt,{big:bait.fd.w>10})){ bait.ok=false; const fp=chaseGet(), s=sp();
      tv.set(fp.x-s.pos[0],0,fp.z-s.pos[1]).normalize(); const side=Math.random()<.5?1:-1;
      const far=THREAT.lake.from; gP.set(fp.x+tv.x*far*.8+tv.z*side*far*.6,0,fp.z+tv.z*far*.8-tv.x*side*far*.6); inShore(gP,fp.x,fp.z,3);
      gs={mode:'chase',d:99}; toast('⚠️ 拖太久了，鱷魚被引過來了！快收線','bad',3000); Snd.gator(gP); vib([60,60,60]); } }
}

/* ---------- 老鷹 ---------- */
const eagle=new T.Group(); eagle.visible=false; S.add(eagle);
const lw=new T.Group(), rw=new T.Group();
{ const eb=new T.MeshStandardMaterial({color:0x3a2818,roughness:.8,side:T.DoubleSide}), ew=new T.MeshStandardMaterial({color:0xece6d6,roughness:.7,side:T.DoubleSide}), ey=new T.MeshStandardMaterial({color:0xe0b030,roughness:.5});
  const bd=new T.Mesh(new T.SphereGeometry(1,16,10),eb); bd.scale.set(.15,.13,.42); eagle.add(bd);
  const hd=new T.Mesh(new T.SphereGeometry(.09,12,8),ew); hd.position.set(0,.05,.42); eagle.add(hd);
  const bk=new T.Mesh(new T.ConeGeometry(.028,.09,8),ey); bk.rotation.x=Math.PI/2; bk.position.set(0,.03,.53); eagle.add(bk);
  const ts=new T.Shape(); ts.moveTo(-.05,0); ts.lineTo(-.14,-.3); ts.lineTo(.14,-.3); ts.lineTo(.05,0); const tg=new T.ShapeGeometry(ts); tg.rotateX(Math.PI/2);
  const tl=new T.Mesh(tg,ew); tl.position.set(0,0,-.36); eagle.add(tl);
  const ws=new T.Shape(); ws.moveTo(0,-.12); ws.lineTo(.45,-.2); ws.lineTo(.85,-.14); ws.lineTo(1.0,-.06); ws.lineTo(1.03,0); ws.lineTo(.97,.04); ws.lineTo(1.0,.07); ws.lineTo(.9,.1); ws.lineTo(.6,.16); ws.lineTo(.2,.18); ws.lineTo(0,.15);
  const wg=new T.ShapeGeometry(ws); wg.rotateX(Math.PI/2);
  const l=new T.Mesh(wg,eb); lw.add(l); lw.position.set(.1,.03,0); eagle.add(lw);
  const r=new T.Mesh(wg,eb); r.scale.x=-1; rw.add(r); rw.position.set(-.1,.03,0); eagle.add(rw); }
const eagleRig=window.__MDL?.attach(eagle,'eagle',{len:.95,target:'+z'});
let ea={mode:'off'}, eTimer=rand(45,100);
const eC=new T.Vector3(), eP=new T.Vector3(), eV=new T.Vector3(), e0=new T.Vector3(), e1=new T.Vector3(), eT=new T.Vector3();
function updateEagle(dt,t){
  const s=sp(), pb=ctx.base?ctx.base():null, base=pb&&!W.townPose?tv2.set(pb.x,0,pb.z):tv2.set(s.pos[0],0,s.pos[1]);
  if(ea.mode==='off'){ eTimer-=dt; if(eTimer<=0){ eTimer=rand(70,160); const E=window.__SENSE,off=W.isSea&&W.isSea()&&!(window.__WON?.near?.()?.dist<220); if(W.info.day>.5&&cur.r<.5&&skyK>.7&&!off&&!(E&&E.busy())){
      eC.copy(fwd(s.head+rand(-.5,.5),tv)).multiplyScalar(rand(35,55)).add(base); ea={mode:'circle',t:0,life:rand(12,20),R:rand(22,32),ang:rand(0,6.283),dive:Math.random()<.65,yell:false}; } } return; }
  const prev=tv.copy(eP); ea.t+=dt; let flap=0;
  if(ea.mode==='circle'){ ea.ang+=dt*.28; eP.set(eC.x+Math.cos(ea.ang)*ea.R,26+Math.sin(ea.t*.5)*2,eC.z+Math.sin(ea.ang)*ea.R); flap=Math.sin(ea.t*.35)>.55?1:0;
    if(!ea.yell&&ea.t>3){ ea.yell=true; Snd.eagle(eP); }
    if(ea.t>ea.life){ if(ea.dive){ e0.copy(eP); eT.copy(fwd(s.head+rand(-.35,.35),eV)).multiplyScalar(rand(14,28)).add(base); eT.y=.15; ea={mode:'dive',t:0}; Snd.eagle(eP); }
      else { e0.copy(eP); e1.copy(eP).add(eV.set(eP.x-base.x,0,eP.z-base.z).normalize().multiplyScalar(260)); e1.y=60; ea={mode:'exit',t:0}; } } }
  else if(ea.mode==='dive'){
    const k=Math.min(1,ea.t/3.2);
    // Flatten the dive into a fast low pass. Leave the wings clear of the
    // lake as the talons skim the moving surface.
    const contact=W.swell(eT.x,eT.z,t)+.155;
    eP.copy(e0).lerp(eT,k);eP.y=contact+(e0.y-contact)*(1-k*k*(3-2*k));
    flap=-1;
    if(k>=1){
      P.splash(eT.x,contact-.15,eT.z,12,.48); W.addRipple(eT.x,eT.z,.46);Snd.splash(.48,eT);
      e1.subVectors(eT,e0).setY(0).normalize().multiplyScalar(48).add(eP);
      e0.copy(eP);e1.y=28;ea={mode:'climb',t:0};
    }
  }
  else if(ea.mode==='climb'){
    const k=Math.min(1,ea.t/3.5);
    eP.copy(e0).lerp(e1,k);eP.y=e0.y+(e1.y-e0.y)*k*k*(2-k);
    flap=k<.14?-1:2;
    if(k>=1){eV.subVectors(e1,e0).setY(0).normalize();e0.copy(eP);e1.copy(eP).addScaledVector(eV,174);e1.y=64;ea={mode:'exit',t:0};}
  }
  else if(ea.mode==='exit'){ const k=Math.min(1,ea.t/9); eP.copy(e0).lerp(e1,k); flap=1; if(k>=1){ eagle.visible=false; ea={mode:'off'}; return; } }
  eagle.visible=true; eagle.position.copy(eP); eV.subVectors(eP,prev);
  if(eV.lengthSq()>1e-8){ eagle.lookAt(tv.copy(eP).add(eV)); if(ea.mode==='circle') eagle.rotateZ(-.35); }
  const fa=flap===-1?-.15:flap===0?Math.sin(t*1.5)*.05+.08:Math.sin(t*(flap===2?11:7))*.6;
  lw.rotation.z=fa; rw.rotation.z=-fa;
  if(eagleRig?.primary){
    const clip=eagleRig.primary;
    // The extended-wing frame is at 0.32 s in eagle.glb.
    if(flap===-1||flap===0){
      clip.time+= (.32-clip.time)*-Math.expm1(-12*dt);
      eagleRig.tempo=0;
    }else eagleRig.tempo=flap===2?1.72:1.13;
  }
}

/* ---------- 天氣 ---------- */
let wxType=WXT[save.wxMode]?save.wxMode:WXT[save.wxCur]?save.wxCur:'cloudy', wxT=rand(240,480);   // 天氣一次維持 6～12 分鐘，開局 4～8 分鐘後才第一次變
const onIce=()=>window.__G&&window.__G.loc==='ice', SNOWN={drizzle:['小雪','🌨️'],rain:['下雪','❄️'],storm:['暴風雪','🌨️']};
const wxName=k=>onIce()&&SNOWN[k]?SNOWN[k][0]:WXT[k].n, wxEmo=k=>onIce()&&SNOWN[k]?SNOWN[k][1]:WXT[k].i;
const cur={c:WXT[wxType].c,r:WXT[wxType].r,f:WXT[wxType].f,w:WXT[wxType].w};
let windAng=Math.random()*6.283, windNow=1, wt=0;
let thT=rand(20,40), flash=0, lastIcon='';
const windNeedle=document.getElementById('windDir'), viewDir=new T.Vector3();
const windText=document.getElementById('wxI'), launchInfo=document.getElementById('launchInfo');
let viewTick=0;
function displayWeather(dt){
  if((viewTick-=dt)>0)return;
  viewTick=.14;
  W.camera.getWorldDirection(viewDir);
  const degrees=windRelativeToView(Math.cos(windAng),Math.sin(windAng),viewDir.x,viewDir.z);
  if(windNeedle)windNeedle.style.transform='rotate('+Math.round(degrees)+'deg)';
  const speed=Math.round(windNow)+' m/s',name=W.info.day<.2&&cur.c<.4?'晴夜':wxName(wxType);
  const ic=name+' '+speed;
  if(ic!==lastIcon&&windText){windText.textContent=ic;lastIcon=ic;}
  if(launchInfo&&window.__G?.state==='intro'){
    const text=SPOTS[spotI].name+'　/　'+document.getElementById('clock').textContent+'　/　'+ic;
    if(text!==launchInfo.textContent)launchInfo.textContent=text;
  }
}
function pickWx(){ for(let k=0;k<8;k++){ const n=pickWx0(); if(n!==wxType) return n; } return 'cloudy'; }
function pickWx0(){ let r=Math.random(); if(ctx.period()==='dawn'&&r<.3) return 'fog'; r=Math.random(); for(const [k,w] of [['clear',.3],['breezy',.15],['cloudy',.18],['drizzle',.1],['rain',.12],['storm',.06],['fog',.09]]){ r-=w; if(r<=0) return k; } return 'clear'; }
let wxPend=null;
function updateWeather(dt){
  const mode=save.wxMode||'auto';
  if(mode!=='auto'&&WXT[mode]) wxType=mode;
  else { wxT-=dt; if(wxT<=0){ const n=pickWx(); if(n!==wxType){ wxType=n; const tg0=WXT[n]; wxPend={n,d0:Math.max(.05,Math.abs(tg0.c-cur.c)+Math.abs(tg0.r-cur.r)+Math.abs(tg0.f-cur.f))}; } wxT=rand(360,720); save.wxCur=wxType; } }
  const tg=WXT[wxType], k=Math.min(1,dt*.07);   // 轉變過程約半分鐘，雲慢慢積起來、雨慢慢變大
  cur.c+=(tg.c-cur.c)*k; cur.r+=(tg.r-cur.r)*k; cur.f+=(tg.f-cur.f)*k;
  // 天空、雨、霧真的變化過半時才提示，不會提示「轉晴」時還在下大雨
  if(wxPend){ const d=Math.abs(tg.c-cur.c)+Math.abs(tg.r-cur.r)+Math.abs(tg.f-cur.f); if(wxPend.n!==wxType) wxPend=null; else if(d<wxPend.d0*.45){ const m='天氣轉為'+wxName(wxType)+' '+wxEmo(wxType),E=window.__SENSE; if(!E)toast(m);else if(!E.busy()&&E.sky()>.5&&!E.away())toast(m);   /* 在洞裡、屋裡、水下、說話時不報天氣 */ wxPend=null; } }
  wt+=dt; cur.w+=(tg.w-cur.w)*k; windAng+=dt*.012*Math.sin(wt*.05);
  windNow=localWindSpeed(cur.w*(1+tg.g*(Math.sin(wt*.37)*.35+Math.sin(wt*1.13+1.7)*.25+Math.sin(wt*2.9+.4)*.12)),W.isSea());
  W.setWind(Math.cos(windAng),Math.sin(windAng),clamp(windNow/12,0,1));   // 海上沒有遮蔽，風比湖上大
  (window.__wxOverride?W.setWeather(window.__wxOverride.c,window.__wxOverride.r,window.__wxOverride.f):W.setWeather(cur.c,cur.r,cur.f)); Snd.rain(onIce()?0:(window.__wxOverride?.r??cur.r)*(.22+.78*skyK)*(window.Soundscape?.rain() ? 0 : window.SceneSound?.rain() ? .24 : 1));
  if(wxType==='storm'&&cur.r>.7){ thT-=dt; if(thT<=0){ thT=rand(25,60); flash=1; const lag=rand(300,2400); setTimeout(()=>Snd.thunder(lag/1000),lag); } }
  if(flash>0){ W.renderer.toneMappingExposure*=1+flash*(Math.random()<.5?2.2:1.2)*(.12+.88*underSky(dt));   /* 洞裡看不到閃電，只有洞口微微一亮 */ flash=Math.max(0,flash-dt*4); }
  displayWeather(dt);
}
/* 頭頂有沒有遮蔽：1 露天、0 在洞裡。雨絲、鏡頭上的水珠、閃電、水面雨點都看這個值 */
let skyK=1;
function underSky(dt=0){const E=window.__SENSE,v=E?E.sky():1,t=Math.max(0,Math.min(1,(v-.25)/.35));skyK+=(t*t*(3-2*t)-skyK)*Math.min(1,dt*2.2);return skyK;}
function updateRain(dt){
  underSky(dt);W.skyK=skyK;
  const count=Math.round(Math.min(NR,window.__effectBudget?.rainLines??NR)*Math.min(1,.18+1.05*cur.r)*skyK);rgeo.setDrawRange(0,count*2);if(!count||cur.r<.02||skyK<.04||(window.__G&&window.__G.loc==='ice')){ rainL.visible=false; return; }
  rainL.visible=true; W.camera.getWorldPosition(cw);
  // Keep falling drops in world space as the vessel moves. Tail and velocity share the same vector.
  const dx=cw.x-rainL.position.x,dy=cw.y-rainL.position.y,dz=cw.z-rainL.position.z;
  const vx=Math.cos(windAng)*windNow*.66,vz=Math.sin(windAng)*windNow*.66;
  const wrap=v=>v-20*Math.floor((v+10)/20);
  for(let i=0;i<count;i++){
    const j=i*3,k=i*6,variation=(i*37%101)/101;
    const speed=4.6+2.5*variation+cur.r*3.2,exposure=.013+.012*variation;
    const x=roff[j]=wrap(roff[j]+vx*dt-dx),z=roff[j+2]=wrap(roff[j+2]+vz*dt-dz);
    let y=roff[j+1]+cw.y-dy-dt*speed;
    y-=14*Math.floor(y/14); y=roff[j+1]=y-cw.y;
    rpos[k]=x;rpos[k+1]=y;rpos[k+2]=z;
    rpos[k+3]=x-vx*exposure;rpos[k+4]=y+speed*exposure;rpos[k+5]=z-vz*exposure;
  }
  rainL.position.copy(cw);
  rgeo.attributes.position.needsUpdate=true; rmat.opacity=.45*cur.r; rmat.color.setScalar(.75*clamp(W.info.light,.2,1));
}

const OBST=[[-33,-30,.6],[-22,-35,.6],[-36,-17,.6],[-18,-29,.6],[-29,-39,.6],[-40,-26,.6],[-24,-28,1.8]];
let padPh=0; const bladeW=new T.Vector3();
// 到了某個釣點（含划獨木舟進入該區域）才下載這裡的專屬魚模型，不在一開始全部下載
function wantSpot(i){ const id=SPOTS[i]&&SPOTS[i].id; if(!id||!window.__MDL||!window.__MDL.want) return;
  P.SPECIES.forEach(sp=>{ if(sp.spots&&sp.spots.includes(id)) window.__MDL.want(sp.id); }); }
const paddler=createBoatAngler(T);
// Feed the lake wake the exact pose drawn this frame, including the
// paddler's shift in weight. The sea module owns the shared wake renderer.
const skiffWake=W.skiffWake={on:true,canoe:true,bow:-2.35,stern:1.65,beam:.67};
let paddleRing=null,wetBlade=0;
function paddle(dt,k,ringFn){
  paddleRing=ringFn;
  if(!padG) return;
  padOn+=((k>.05?1:0)-padOn)*Math.min(1,dt*(k>.05?5:2.2)); padG.visible=padOn>.01&&!window.__G?.boatExterior;
  const low=(1-padOn)*.6;   // 還沒完全握好時槳在畫面下方
  if(k>.05){ const prev=Math.sin(padPh); padPh+=dt*(3.4+k*1.55); const sn=Math.sin(padPh);
    padG.rotation.z=sn*.4; padG.rotation.y=Math.cos(padPh)*.3; padG.position.y=PAD_Y-low+.04-Math.abs(sn)*.05;
    // The hull lags the weight transfer. Keep roll continuous when the
    // joystick is released or the stroke reverses.
    const settle=1-Math.exp(-dt*8);
    paddleTilt.z+=(sn*.035*k-paddleTilt.z)*settle;
    paddleTilt.x+=((.004-.011*sn*sn)*k-paddleTilt.x)*settle;
    if(padG.visible&&padOn>.6&&((prev<.85&&sn>=.85)||(prev>-.85&&sn<=-.85))){ bladeW.set(sn>0?-1.25:1.25,-.25,0); padG.localToWorld(bladeW);
      P.splash(bladeW.x,W.swell(bladeW.x,bladeW.z,W.U.uTime.value),bladeW.z,6,.45); if(ringFn) ringFn(bladeW.x,bladeW.z,.35); Snd.paddle(sn>0?-.45:.45); } }
  else { padG.rotation.z*=.9; padG.rotation.y*=.9; padG.position.y+=(PAD_Y-low-padG.position.y)*.15; const damp=Math.exp(-dt*6); paddleTilt.z*=damp; paddleTilt.x*=damp; }
}
const padGrip=(side,out)=>padG?padG.localToWorld(out.set(side==='L'?-.28:.28,0,0)):out;   // 兩手握在槳桿中段左右
let snagRipT=0;const canoe={};
function update(dt,t){
  snagRipT-=dt; if(snagRipT<=0&&SNAG_RIP.length&&!(W.isSea&&W.isSea())){ snagRipT=.7+Math.random()*.9; const r=SNAG_RIP[Math.floor(Math.random()*SNAG_RIP.length)]; W.addRipple(r[0]+(Math.random()-.5)*.4,r[1]+(Math.random()-.5)*.4,.22); }   // 樹幹入水處的小漣漪
  const s=sp(), bx=s.pos[0], bz=s.pos[1];
  if(!s.kayak){canoe.ready=false;wetBlade=0;}
  if(s.kayak){ const sw=hullMotion(canoe,W.swell,bx,bz,s.head,t,dt,0,true).y; boat.visible=true; boat.position.set(bx,sw,bz); if(W.U.uBoat) W.U.uBoat.value.set(bx,bz,s.head,1);
    const day=W.U.uDay.value;
    timberSky.value.set(.51+.31*day,.63+.15*day,.93-.21*day)
      .multiplyScalar((.86-.26*day)/Math.max(.15,W.renderer.toneMappingExposure));
    // 船每前進約半公尺就在浮萍的水道記錄裡加一個點
    if(window.__PADS){ const L=window.__lastBoat||(window.__lastBoat={x:bx,z:bz}); const spd=dt>0?Math.min(4,Math.hypot(bx-L.x,bz-L.z)/dt):0; L.x=bx; L.z=bz; window.__PADS.update(dt,t,bx,bz,s.head,spd); }
    if(window.__DW){ const D=window.__DW, last=D.last; if(!last||Math.hypot(bx-last.x,bz-last.z)>.45){ D.last={x:bx,z:bz}; D.trail[D.next].set(bx,bz,t,0); D.next=(D.next+1)%D.trail.length; } } boat.rotation.set(canoe.pitch+paddleTilt.x,s.head,canoe.roll+paddleTilt.z,'YXZ');
    const driver=window.__G;
    skiffWake.x=bx;skiffWake.z=bz;skiffWake.head=s.head;
    skiffWake.y=sw;skiffWake.pitch=boat.rotation.x;skiffWake.roll=boat.rotation.z;
    skiffWake.speed=driver.boatV||0;skiffWake.turn=driver.boatW||0;
    canoeLighting?.(driver.boatExterior);
    paddler.update({boat,dt,time:t,visible:driver.boatExterior,speed:driver.boatV,turn:driver.boatW,
      paddle:padG,phase:padPh,effort:padOn,drive:driver.boatDrive,day,exposure:W.renderer.toneMappingExposure,crew:!!driver.crewReal});
    if(driver.boatExterior&&padOn>.6){
      const side=Math.sin(padPh)>0?-1:1;
      boat.localToWorld(paddler.tip(side,bladeW));
      const water=W.swell(bladeW.x,bladeW.z,t);
      if(bladeW.y<=water&&wetBlade!==side){
        P.splash(bladeW.x,water,bladeW.z,6,.45);
        if(paddleRing)paddleRing(bladeW.x,bladeW.z,.38);
        Snd.paddle(side*.45);wetBlade=side;
      }else if(wetBlade===side&&bladeW.y>water+.026){
        // Only the first crossing on recovery sheds droplets. The smaller
        // eddy remains in world space at the blade's actual exit point.
        P.splash(bladeW.x,water,bladeW.z,4,.27,side*Math.cos(s.head),-side*Math.sin(s.head));
        if(paddleRing)paddleRing(bladeW.x,bladeW.z,.26);
        wetBlade=0;
      }
    }else wetBlade=0;
    W.player.position.set(bx,s.eye+sw,bz); W.head.rotation.z=0; }
  else if(s.yacht){ boat.visible=false; if(W.U.uBoat) W.U.uBoat.value.set(bx,bz,s.head,0); const sw=W.swell(bx,bz,t)*.9; W.player.position.set(bx,s.eye+sw,bz); W.head.rotation.z=0; }
  else if(s.ice){ boat.visible=false; if(W.U.uBoat) W.U.uBoat.value.w=0; W.player.position.set(bx,(s.eye||2.4)+((window.__G&&window.__G.walkBob)||0),bz); W.head.rotation.z=0; }   /* 冰湖可以走動：人跟著位置移動，帶走路的起伏 */
  else { boat.visible=false; if(W.U.uBoat) W.U.uBoat.value.w=0; const p=W.townPose; W.player.position.set(p?p.x:0,p?p.y:2.4,p?p.z:0); W.head.rotation.z=0; }
  updateWeather(dt); updateRain(dt); updateGator(dt); updateEagle(dt,t);
  gEye.emissiveIntensity=(1-W.info.day)*2.2;
}
return {
  update, paddle, crew:paddler.pose, boatReal:()=>!!boat.userData.real, padOn:()=>padOn, padGrip, obstacles:OBST, setZone(i){ zoneI=i; wantSpot(i); }, zoneId:()=>SPOTS[zoneI].base||SPOTS[zoneI].id,zoneIndex:()=>zoneI, setSpot(i){ spotI=i; zoneI=i; wantSpot(i); gs={mode:'off'}; gator.visible=false; tapB.classList.add('hidden'); },
  raid:dist=>{ if(gs.mode==='off'&&raidOk()){ spawnRaid(dist); return true; } return false; }, gatorMode:()=>gs.mode,
  spotAff:id=>sp().aff[id]||1, sizeB:()=>sp().size, rareB:()=>sp().rare+.15*cur.f,
  wxAff(id){ let m=1; if(cur.r>.5&&['lmbass','smbass','channel','bowfin'].includes(id)) m*=1.3; if(cur.c>.5&&['lmbass','smbass'].includes(id)) m*=1.15; return m; },
  waitK:()=>1-.2*cur.r,
  wind:()=>({x:Math.cos(windAng),z:Math.sin(windAng),s:clamp(windNow/12,0,1),speed:windNow}),
  wx:()=>({c:cur.c,r:cur.r,f:cur.f,w:windNow,type:wxType}),
  onHook(fd,get){ chaseGet=get; stolenF=false; chaseDelay=-1; bait={fd,t:0,ok:threatWants(fd,{easy:!!window.__ASSIST?.active?.(),repel:!!(window.__ECO&&window.__ECO.fxOn('repel')),loc:W.isSea&&W.isSea()?'sea':ctx.loc?ctx.loc():'lake'})&&shoreCalm()}; },
  endChase(){ chaseDelay=-1; bait=null; if(gs.mode==='chase'){ const s=sp(); gs={mode:'leave',t:0,dir:new T.Vector3(gP.x-s.pos[0],0,gP.z-s.pos[1]).normalize()}; } },
  stolen(){ const v=stolenF; stolenF=false; return v; },
  gator:()=>gs.mode,
  chaseTxt:()=>gs.mode==='chase'?`，鱷魚距離 ${Math.max(0,gs.d-1.1).toFixed(1)} m`:''
};
}
