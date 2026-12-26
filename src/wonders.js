/* ===== 秘境海域：散佈在湖畔與外海的自然奇景 =====
   地形由 tools/wonders 離線產生（有向距離場 → 網格 → 天空可見度與三次反彈的間接光），
   這裡負責載入、遠近細節、岩石材質、海面資料、碰撞、洞穴光線與各地特效。
   at：世界座標（局部原點）；turn:-1 表示轉 180 度，讓正面朝北、迎著太陽；map：航行圖中心與邊長；view：快速航行抵達的位置與朝向。 */
const WONDERS=[
 {id:'cave',name:'龍宮溶洞',loc:'lake',at:[-50,-146],map:[0,-78,256],reach:120,kind:'cave',view:[-2,34,0],zone:'deep',bed:[.36,.34,.24,1.5],
  real:'越南豐芽洞・紐西蘭懷托摩',where:'搭船才能進入的地下河',scene:'鐘乳石、天窗光束、螢火蟲洞頂'},
 {id:'arch',name:'天門海拱',loc:'sea',at:[-390,440],map:[0,0,384],reach:190,kind:'chalk',view:[86,-104,3.0],face:-171,zone:'reef',bed:[.74,.72,.62,.8],
  real:'法國埃特勒塔・英國杜德爾門',where:'白堊岩海岸',scene:'可以開船穿過的天然石拱與尖岩'},
 {id:'grotto',name:'藍洞',loc:'sea',turn:-1,at:[300,520],map:[0,-10,192],reach:110,kind:'grotto',view:[1,74,0],zone:'reef',bed:[.70,.74,.70,.55],glow:[.02,.42,1.0],
  real:'義大利卡布里島藍洞',where:'石灰岩海蝕洞',scene:'陽光從水下洞口折射，整座洞發出藍光'},
 {id:'karst',name:'千峰海灣',loc:'sea',at:[700,130],map:[-5,-32,448],reach:215,kind:'lime',view:[-20,-206,3.05],face:-158,zone:'reef',bed:[.55,.55,.42,1.25],water:[.02,.20,.20],
  real:'越南下龍灣',where:'被海水淹沒的喀斯特峰林',scene:'從海面拔起的石灰岩峰與穿山水道'},
 {id:'basalt',name:'萬柱玄武',loc:'sea',turn:-1,at:[-770,70],map:[2,-4,288],reach:150,kind:'basalt',view:[-3,74,0],zone:'reef',bed:[.22,.23,.23,.9],
  real:'澎湖桶盤嶼・蘇格蘭芬加爾洞',where:'冷卻收縮的熔岩柱',scene:'六角石柱、柱體海蝕洞與入海石階'},
 {id:'fjord',name:'白練峽灣',loc:'sea',turn:-1,at:[-640,1290],map:[0,-40,640],reach:300,kind:'gneiss',view:[14,236,.03],zone:'blue',bed:[.20,.24,.22,1.6],water:[.012,.075,.085],calm:.72,
  real:'挪威蓋朗厄爾峽灣',where:'冰河切出來的 U 形谷',scene:'兩百公尺岩壁與九道瀑布'},
 {id:'berg',name:'極光冰洋',loc:'sea',at:[360,-980],map:[0,-18,416],reach:210,kind:'ice',view:[2,158,.02],zone:'blue',bed:[.34,.68,.80,.7],water:[.010,.085,.125],calm:.45,
  real:'冰島傑古沙龍・南極半島',where:'冰河崩落的冰山群',scene:'藍冰拱門、企鵝，夜裡有極光'},
 {id:'volcano',name:'赤焰火山',loc:'sea',turn:-1,at:[790,900],map:[0,0,512],reach:235,kind:'lava',view:[96,254,.32],zone:'blue',bed:[.10,.09,.085,1.2],glow:[1.0,.23,.03],
  real:'夏威夷基拉韋厄・義大利斯特龍博利',where:'仍在成長的火山島',scene:'熔岩河流進海裡、蒸氣與火山灰'},
 {id:'atoll',single:true,name:'翡翠環礁',loc:'sea',at:[90,1230],map:[0,0,512],reach:215,kind:'sand',view:[34,-206,2.98],face:-138,zone:'reef',bed:[.93,.88,.72,.62],water:[.015,.26,.30],calm:.5,
  real:'貝里斯大藍洞・馬爾地夫',where:'珊瑚圍成的潟湖',scene:'白沙洲、椰林、深藍巨洞與海龜'}
];
/* 海上釣位面向船的左舷：下錨時船身橫擺，抵達後第一眼就是那片景色，不是空的海面 */
const wonderHead=w=>{if(w.loc!=='sea')return w.view[2];if(w.face!=null)return Math.PI/2-w.face*Math.PI/180;const k=w.turn||1,q=w.map,dx=(q[0]-w.view[0])*k,dz=(q[1]-w.view[1])*k;return Math.PI/2-Math.atan2(dx,-dz);};
for(const w of WONDERS)SPOTS.push({id:w.id,name:w.name,sub:w.scene,wonder:true,base:w.zone,loc:w.loc==='sea'?'sea':undefined,
  pos:[w.at[0]+(w.turn||1)*w.view[0],w.at[1]+(w.turn||1)*w.view[1]],head:wonderHead(w),eye:w.loc==='sea'?3.2:1.0,kayak:w.loc!=='sea',yacht:w.loc==='sea',lv:w.loc==='sea'?8:3,
  aff:(SPOTS.find(s=>s.id===w.zone)||{}).aff||{},size:1.12,rare:.45});

function createWonders(W,P,c){
'use strict';
const T=THREE,S=W.scene,G=c.G,U=W.U,WU=W.WU,R=W.renderer;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const PATH='models/wonders/',gl2=R.capabilities.isWebGL2,mobile=!!window.__resourcePolicy?.mobile;
const tv=new T.Vector3(),tv2=new T.Vector3(),tq=new T.Quaternion(),tm=new T.Matrix4(),eye=new T.Vector3();
const tl=new T.TextureLoader(),textures={};
const tier=()=>window.__effectTier||'high';
function tex(name,srgb=false){
  if(textures[name])return textures[name];
  const t=textures[name]=tl.load(PATH+'tex/'+name);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=mobile?2:6;
  if(srgb)t.encoding=T.sRGBEncoding;return t;
}

/* ---------- 遠景霧色：把天空照片地平線那一圈畫成一條 128 格色帶，山體融入的顏色和海平線完全一致 ---------- */
const hazeRT=new T.WebGLRenderTarget(128,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
hazeRT.texture.wrapS=T.RepeatWrapping;
/* 湖的全景照片地平線上有明有暗（近山、樹、天空），直接拿來當霧色會在遠山上留下一道道直線；湖與冰湖取前後 37 度的平均 */
const hazeSpread={value:0};
const hazeScene=new T.Scene(),hazeCam=new T.Camera();
{ const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:Object.assign({uSpread:hazeSpread},U),depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying float vA;void main(){vA=uv.x;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:SH.common+'uniform float uSpread;varying float vA;void main(){float a=(vA-.5)*6.2831853;vec3 d=normalize(vec3(sin(a),.03,-cos(a)));vec3 h;if(uPhoto>.5){h=vec3(0.);for(int k=-4;k<=4;k++){float b=a+float(k)*.16*uSpread;h+=photoHaze(normalize(vec3(sin(b),.03,-cos(b))));}h/=9.;}else h=fogColor(d);gl_FragColor=vec4(sqrt(clamp(h,0.,1.)),1.);}'}));
  m.frustumCulled=false;hazeScene.add(m); }
let hazeAt=-9,hazeHour=-9,hazeLoc='';
function drawHaze(t,now){
  /* 時間或地點突然跳掉（演出切鏡頭、出海、睡到晚上）：馬上重畫，不然遠山會有半秒還留著前一刻的亮度 */
  if(now||Math.abs(G.hour-hazeHour)>.12||hazeLoc!==(G.loc||'lake')){hazeAt=-9;hazeHour=G.hour;hazeLoc=G.loc||'lake';}
  if(t-hazeAt<.6&&t>=hazeAt)return;hazeAt=t;hazeSpread.value=W.isSea()?0:1;
  const old=R.getRenderTarget(),auto=R.shadowMap.autoUpdate,need=R.shadowMap.needsUpdate;R.shadowMap.autoUpdate=R.shadowMap.needsUpdate=false;
  try{R.setRenderTarget(hazeRT);R.render(hazeScene,hazeCam);}catch(e){}finally{R.setRenderTarget(old);R.shadowMap.autoUpdate=auto;R.shadowMap.needsUpdate=need;}
}

function noiseTex(){const N=256,d=new Uint8Array(N*N*4),r=new Uint8Array(N*N);let s=77;for(let i=0;i<N*N;i++){s=(s*16807)%2147483647;r[i]=s>>>8;}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4;d[i]=r[y*N+x];d[i+1]=r[((y+N-239)%N)*N+(x+N-37)%N];d[i+3]=255;}
  const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;}
/* ---------- 共用著色器片段 ---------- */
const X={ // 全部岩石共用的即時參數
  uHaze:{value:hazeRT.texture},uHazeK:{value:.00125},uEyeOut:{value:1},uT:U.uTime,uSun:U.uSunDir,uSunK:U.uSunVis,uNight:U.uNight,uLight:U.uLightK,uRainK:U.uRain,
  uLamp:WU.uLamp,uTideGlow:{value:new T.Vector3()},uDet:U.uDetail,uSnow:{value:0},uWorm:{value:0},uEmber:{value:1},uNz:{value:noiseTex()},uCau:WU.uLakeBed,uFill:U.uFill};   // uFill＝晨昏時整片亮著的天空給背光處的補光
const HAZE=`
uniform sampler2D uHaze;uniform float uHazeK,uEyeOut;   // uEyeOut：鏡頭在洞外 1、在洞裡 0。人在外面看洞口，中間隔的是外面的霧，洞口也要跟著變淡
vec3 wHaze(vec3 col,vec3 wp){vec3 d=wp-cameraPosition;float L=length(d);vec3 q=texture2D(uHaze,vec2(atan(d.x,-d.z)*.15915494+.5,.5)).rgb;
  // 近處清楚、五百公尺外只剩淡淡的輪廓：海上本來就看不清幾公里外的島。以前每一處秘境都清清楚楚擠在同一個海平面上，像模型沙盤
  float h=L*uHazeK*1.54*exp(-max(0.,wp.y)*.0021),f=1.-exp(-pow(h,2.2));
return mix(col,q*q,clamp(f,0.,.985));}
float wFar(vec3 wp){return 1.-clamp(1.-exp(-pow(length(wp-cameraPosition)*uHazeK*1.54*exp(-max(0.,wp.y)*.0021),2.2)),0.,1.);}`;   // 倒影裡的遠山也要跟著淡掉
const NOISE=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
uniform sampler2D uNz,uCau;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 u=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 r=texture2D(uNz,(u+.5)*.00390625).yx;return mix(r.x,r.y,f.z);}   // 查表雜訊：一次取樣代替八次雜湊
float f3(vec3 p){return n3(p)*.55+n3(p*2.07+3.1)*.29+n3(p*4.2+7.7)*.16;}`;
const TRI=`
uniform float uFar;
${gl2?'#define TG(t,u,a,b) textureGrad(t,u,a,b)':'#define TG(t,u,a,b) texture2D(t,u)'}
vec3 triC(sampler2D t,vec3 p,vec3 w){vec3 a=dFdx(p),b=dFdy(p),c=vec3(0.);
  if(w.x>.05)c+=TG(t,p.zy,a.zy,b.zy).rgb*w.x;if(w.y>.05)c+=TG(t,p.xz,a.xz,b.xz).rgb*w.y;if(w.z>.05)c+=TG(t,p.xy,a.xy,b.xy).rgb*w.z;
  float s=dot(w,step(vec3(.05),w));c/=max(s,.05);return c*c;}
vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){if(uFar>.5)return n;vec3 a=dFdx(p),b=dFdy(p),o=vec3(0.);
  if(w.x>.05){vec3 q=TG(t,p.zy,a.zy,b.zy).xyz*2.-1.;o+=vec3(q.xy*k+n.zy,n.x).zyx*w.x;}
  if(w.y>.05){vec3 q=TG(t,p.xz,a.xz,b.xz).xyz*2.-1.;o+=vec3(q.xy*k+n.xz,n.y).xzy*w.y;}
  if(w.z>.05){vec3 q=TG(t,p.xy,a.xy,b.xy).xyz*2.-1.;o+=vec3(q.xy*k+n.xy,n.z)*w.z;}
  return normalize(o);}
/* 大片岩壁去除貼圖重複：低頻雜訊把岩面分區，每區平移到貼圖的不同位置，交界柔和混合 */
vec3 vO1,vO2;float vOF;
void vary(vec3 p,float fr){float k=n3(p*fr)*9.,i=floor(k);vOF=smoothstep(.22,.78,k-i);vO1=sin(vec3(3.1,7.3,5.7)*(i+1.))*2.7;vO2=sin(vec3(3.1,7.3,5.7)*(i+2.))*2.7;}
vec3 triV(sampler2D t,vec3 p,vec3 w){vec3 a=dFdx(p),b=dFdy(p),c=vec3(0.),P=p+vO1,Q=p+vO2;
  if(w.x>.08)c+=mix(TG(t,P.zy,a.zy,b.zy).rgb,TG(t,Q.zy,a.zy,b.zy).rgb,vOF)*w.x;if(w.y>.08)c+=mix(TG(t,P.xz,a.xz,b.xz).rgb,TG(t,Q.xz,a.xz,b.xz).rgb,vOF)*w.y;if(w.z>.08)c+=mix(TG(t,P.xy,a.xy,b.xy).rgb,TG(t,Q.xy,a.xy,b.xy).rgb,vOF)*w.z;
  float s=dot(w,step(vec3(.08),w));c/=max(s,.08);return c*c;}
vec3 triVN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){if(uFar>.5)return n;vec3 a=dFdx(p),b=dFdy(p),o=vec3(0.),P=p+vO1,Q=p+vO2;
  if(w.x>.08){vec3 q=mix(TG(t,P.zy,a.zy,b.zy).xyz,TG(t,Q.zy,a.zy,b.zy).xyz,vOF)*2.-1.;o+=vec3(q.xy*k+n.zy,n.x).zyx*w.x;}
  if(w.y>.08){vec3 q=mix(TG(t,P.xz,a.xz,b.xz).xyz,TG(t,Q.xz,a.xz,b.xz).xyz,vOF)*2.-1.;o+=vec3(q.xy*k+n.xz,n.y).xzy*w.y;}
  if(w.z>.08){vec3 q=mix(TG(t,P.xy,a.xy,b.xy).xyz,TG(t,Q.xy,a.xy,b.xy).xyz,vOF)*2.-1.;o+=vec3(q.xy*k+n.xy,n.z)*w.z;}
  return normalize(o);}
vec3 octB(vec2 e){e=e*2.-1.;vec3 v=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);if(v.y<0.)v.xz=(1.-abs(v.zx))*vec2(v.x<0.?-1.:1.,v.z<0.?-1.:1.);return normalize(v);}`;
/* 各岩種的底色、粗糙度與細節。輸出 alb、rgh、wn（世界法線）、emi（自發光） */
const LOOK={
 lime:`
  vec3 q=vWP;float big=f3(q*vec3(.021,.03,.021)),st=n3(vec3(q.x*.42,q.y*.035,q.z*.42)),st2=n3(vec3(q.x*1.3,q.y*.08,q.z*1.3)+9.);
  vary(q*.082,.5);alb=triV(uA,q*.082,w)*mix(vec3(2.05,2.0,1.92),vec3(2.5,2.30,1.90),big);alb*=mix(vec3(1.),triC(uA,q*.31+.37,w)*2.6,.45*nearK);
  wn=triVN(uN,q*.082,w,wn,1.05);if(nearK>.02)wn=normalize(mix(wn,triN(uN,q*.31+.37,w,wn,.9),nearK));
  alb=mix(alb,vec3(.10,.098,.09),smoothstep(.58,.78,st)*(1.-smoothstep(.2,.7,wn.y))*.6); // 黑色水漬
  alb=mix(alb,alb*vec3(1.5,1.08,.62),smoothstep(.6,.82,st2)*.5);
  float hi=dot(alb,vec3(.33)),pit=smoothstep(.62,.80,n3(q*1.9))*smoothstep(.75,.2,wn.y);alb*=1.-.42*pit;                                   // 溶蝕小坑
  float moss=wn.y*1.15+.55*(f3(q*.35)-.5)+.40*(n3(q*2.1)-.5)-.55*(hi-.42);moss=smoothstep(.40,.56,moss)*smoothstep(1.8,4.2,q.y);
  vec3 gr=triC(uG,q*.17,w),gr2=triC(uG,q*.61+.4,w);vec3 lawn=gr*mix(vec3(1.),gr2*6.5,.55)*mix(vec3(.46,.66,.24),vec3(.66,.62,.30),n3(q*.21))*(.45+.95*n3(q*.9));
  alb=mix(alb,lawn,moss*.96);wn=normalize(mix(wn,triN(uH,q*.61+.4,w,baseN,1.25),moss*.8));rgh=mix(.86,.96,moss);
  float ivy=smoothstep(.62,.74,f3(q*vec3(.28,.17,.28)+21.))*smoothstep(3.,6.,q.y)*(1.-moss)*smoothstep(.75,.35,wn.y);alb=mix(alb,alb*vec3(.50,.52,.40),ivy*.55);`,
 sea:`
  float tide=smoothstep(1.5,.35,vWP.y+.5*(n3(vWP*.9)-.5));float splash=smoothstep(3.2,.6,vWP.y+1.4*(n3(vWP*.35)-.5));
  alb=mix(alb,alb*vec3(.34,.33,.27),splash*.55);alb=mix(alb,vec3(.030,.034,.018)*(.5+1.2*n3(vWP*6.)),tide*.8);rgh=mix(rgh,.30,max(tide,splash*.45));`
};
LOOK.cave=`
  float in_=smoothstep(.62,.30,irr)*uInside;if(in_<.985){${LOOK.lime}}   // 完全在洞裡就不必再算外牆的草皮與石灰岩
  {vec3 q=vWP;if(in_>.01){
   // 流石：礦物顏色隨水流方向成帶；一條條細肋靠法線起伏，近看再疊一層晶粒
   float dt=max(.02,camD*.0035);vec3 rp=vec3(q.x*1.55,q.y*.11,q.z*1.55);rp.xz+=.8*vec2(n3(q*.33),n3(q*.33+7.));
   float ribN0=n3(rp),ribN1=n3(rp+vec3(.16,0.,0.)),ribN2=n3(rp+vec3(0.,0.,.16)),band=n3(vec3(q.x*.42,q.y*.05,q.z*.42)+2.),tone=f3(q*.085+5.);
   vary(q*.23,.5);vec3 fl=triV(uB,q*.23,w);float fg=dot(fl,vec3(.33)),mic=dot(triC(uB,q*.92+.3,w),vec3(.33));
   vec3 calc=mix(vec3(1.12,.86,.56),vec3(1.10,.62,.30),smoothstep(.40,.70,band));calc=mix(calc,vec3(1.02,.94,.80),smoothstep(.56,.80,tone)*.75);calc=mix(calc,vec3(.52,.40,.30),smoothstep(.52,.30,tone)*.6);
   calc*=(.40+3.1*fg)*mix(1.,.45+3.4*mic,.30+.55*nearK);calc*=mix(.62,1.12,smoothstep(.28,.62,ribN0));
   float drip=smoothstep(.60,.86,n3(vec3(q.x*2.3,q.y*.13,q.z*2.3)+3.));calc=mix(calc,vec3(.86,.80,.68)*(.5+1.7*fg),drip*.38*vC4.g*smoothstep(.75,.2,abs(baseN.y)));
   calc*=mix(1.,.42,smoothstep(.62,.80,n3(q*.12+5.)));
   float algae=smoothstep(.05,.20,irr)*smoothstep(-.1,.55,wn.y)*smoothstep(.35,.7,f3(q*.5));calc=mix(calc,vec3(.050,.095,.026),algae*.75);
   vec3 n2=triVN(uM,q*.23,w,baseN,1.15);vec3 rg_=vec3(ribN1-ribN0,0.,ribN2-ribN0);n2=normalize(n2-(rg_-baseN*dot(rg_,baseN))*2.6*smoothstep(90.,12.,camD));if(nearK>.02)n2=normalize(n2+(triN(uM,q*.92+.3,w,baseN,1.)-baseN)*nearK*.9);
   alb=mix(alb,clamp(calc*.62,0.,.92),in_);wn=normalize(mix(wn,n2,in_));rgh=mix(rgh,mix(.62,.20,smoothstep(.35,.72,f3(q*.55+band)))+.12*(1.-mic*3.),in_);wet=in_*(.55+.45*smoothstep(.35,.7,ribN0));}}`;
LOOK.grotto=LOOK.cave;
LOOK.chalk=`
  vec3 q=vWP;float wv=1.6*n3(vec3(q.x*.02,q.y*.03,q.z*.02))*3.;float band=fract((q.y+wv)*.36);float big=f3(q*.03);
  vary(q*.10,.45);alb=triV(uA,q*.10,w);alb=mix(vec3(dot(alb,vec3(.33))),alb,.45)*mix(vec3(2.05,1.95,1.74),vec3(1.65,1.46,1.14),smoothstep(.35,.7,big));
  alb*=mix(vec3(1.),triC(uA,q*.37+.2,w)*2.2,.4*nearK);wn=triVN(uN,q*.10,w,wn,1.1);if(nearK>.02)wn=normalize(mix(wn,triN(uN,q*.37+.2,w,wn,.9),nearK*.8));
  alb*=1.-.42*smoothstep(.07,.0,abs(band-.5))*smoothstep(.3,.6,n3(q*.6))*(1.-smoothstep(.5,.8,abs(wn.y)));
  float st=n3(vec3(q.x*.3,q.y*.03,q.z*.3));alb=mix(alb,alb*vec3(.60,.52,.38),smoothstep(.55,.78,st)*.75);
  float gz=smoothstep(.55,.82,wn.y+.2*(f3(q*.3)-.5))*smoothstep(9.,16.,q.y);alb=mix(alb,triC(uG,q*.13,w)*vec3(.80,1.05,.40)*(.6+.8*n3(q*.7)),gz);rgh=.92;`;
LOOK.basalt=`
  vec3 q=vWP;float cid=vU2.x,cap=step(1.5,cid),topF=smoothstep(.55,.8,abs(baseN.y))*(1.-cap);
  alb=vec3(.1);
  if(cap<.5){
   float e=vU2.y,side=1.-topF;
   if(side>.5){ // 柱面：貼實地掃描的岩面，每根柱子取不同位置；上下來回對折所以沒有接縫。再加橫向節理
     vec3 gx=dFdx(vWP),gy=dFdy(vWP);float ex=dFdx(e),ey=dFdy(e);vec3 tU=normalize(cross(vec3(0.,1.,0.),baseN)+1e-5);float sg=sign(dot(gx*ex+gy*ey,tU)+1e-9),ph=q.y*.105+cid*9.,fv=fract(ph)*2.-1.;
     vec2 uv=vec2(fract(cid*17.3)*.86+.03+(e-.5)*.078,(.03+.94*abs(fv))*.5+step(.5,fract(cid*41.))*.5);vec2 dA=vec2(ex*.078,dFdx(q.y)*.0987*sign(fv)),dB=vec2(ey*.078,dFdy(q.y)*.0987*sign(fv));
     vec3 cd=TG(uA,uv,dA,dB).rgb,cn=TG(uN,uv,dA,dB).rgb;cd*=cd;float cl=dot(cd,vec3(.3,.55,.15));alb=mix(vec3(cl),cd,.22)*vec3(.98,.97,.98)*(.62+.72*fract(cid*13.7))*mix(.35,1.,cn.b);
     vec2 cm=cn.xy*2.-1.;wn=normalize(baseN+tU*sg*cm.x*1.05+vec3(0.,1.,0.)*cm.y*sign(fv)*1.05);
     float r=abs(e-.5)*2.;alb*=1.-.62*smoothstep(.90,1.,r);
     float jy=q.y*(.36+.62*fract(cid*29.))+cid*6.+.35*n3(vec3(cid*50.,q.y*.4,0.))+.05*n3(q*2.3);float jf=abs(fract(jy)-.5),jl=smoothstep(.030,.0,.5-jf);float has=step(.52,h31(vec3(floor(jy+.5),floor(cid*400.),1.)));alb*=1.-.6*jl*has;wn=normalize(wn+vec3(0.,(fract(jy)-.5)>0.?1.:-1.,0.)*jl*has*.5);
   }else{vec3 cd=triC(uA,q*.105+cid*3.,w);alb=mix(vec3(dot(cd,vec3(.33))),cd,.25)*1.15*(.62+.72*fract(cid*13.7));wn=triN(uN,q*.105+cid*3.,w,wn,.9);float rim=e*2.;alb*=mix(.45,1.,smoothstep(0.,.22,rim));}
   float li=smoothstep(.60,.78,f3(q*.75+cid*3.))*smoothstep(1.6,4.5,q.y);alb=mix(alb,mix(vec3(.42,.42,.36),vec3(.50,.33,.05),step(.66,n3(q*.31))),li*.62*(.35+.65*topF));
   alb=mix(alb,vec3(.46,.45,.42),smoothstep(.72,.86,n3(q*vec3(1.4,.5,1.4)))*topF*.55); // 海鳥糞
  }else{alb=triC(uG,q*.30,w)*mix(vec3(.38,.66,.25),vec3(.60,.72,.33),n3(q*.31))*(.55+.9*n3(q*.9));wn=triN(uH,q*.30,w,baseN,1.);}
  emi+=alb*vec3(.34,.46,.48)*uLight*(1.-irr)*(1.-irr)*smoothstep(12.,0.,q.y)*(.55+.45*smoothstep(.0,.16,irr))*1.5;   // 海蝕洞裡，海面把天光反射到柱壁上
  rgh=mix(.78,.95,cap);`;
LOOK.gneiss=`
  vec3 q=vWP;float big=f3(q*.012),st=n3(vec3(q.x*.13,q.y*.012,q.z*.13)),st2=n3(vec3(q.x*.5,q.y*.03,q.z*.5)+4.);
  float fol=f3(vec3(q.x*.022+q.y*.016,q.y*.085-q.x*.020,q.z*.022-q.y*.012)),blk=f3(q*vec3(.075,.052,.075)+3.);        // 片麻岩的葉理帶與大塊節理
  vec3 e0=vec3(blk);e0-=vec3(f3(q*vec3(.075,.052,.075)+vec3(3.09,3.,3.)),f3(q*vec3(.075,.052,.075)+vec3(3.,3.09,3.)),f3(q*vec3(.075,.052,.075)+vec3(3.,3.,3.09)));
  wn=normalize(wn+(e0-wn*dot(e0,wn))*3.4*(1.-uFar*.4));
  vary(q*.034,1.1);vec3 A=triV(uA,q*.034,w);float la=dot(A,vec3(.33));vec3 fine=triC(uA,q*.19,w);
  alb=mix(vec3(la),A,.35)*mix(vec3(3.0,3.15,3.35),vec3(3.9,3.85,3.65),smoothstep(.35,.65,fol));alb*=mix(vec3(1.),fine*9.,.45);
  wn=triVN(uN,q*.034,w,wn,1.35);wn=normalize(mix(wn,triN(uN,q*.19,w,wn,1.),.5));
  alb*=mix(.52,1.30,smoothstep(.30,.68,blk));alb*=1.-.45*smoothstep(.045,.0,abs(fol-.5));
  alb*=mix(1.,.40,smoothstep(.52,.72,st)*(1.-smoothstep(.3,.7,wn.y)));alb=mix(alb,vec3(.30,.27,.22),smoothstep(.68,.86,st2)*.30);
  float lichen=smoothstep(.60,.78,f3(q*.16+9.))*smoothstep(4.,16.,q.y);alb=mix(alb,vec3(.16,.17,.085)*(.6+.8*n3(q*1.3)),lichen*.55);
  float gz=smoothstep(.27,.58,wn.y+.34*(f3(q*.09)-.5)+.10*(blk-.5))*smoothstep(3.,9.,q.y);alb=mix(alb,triC(uG,q*.05,w)*mix(vec3(.36,.62,.25),vec3(.52,.62,.30),smoothstep(60.,130.,q.y))*(.45+.95*n3(q*.25)),gz*mix(.95,.72,uFar));
  float sn=smoothstep(.32,.55,wn.y+.4*(f3(q*.05)-.5))*smoothstep(118.,168.,q.y+34.*(big-.5));alb=mix(alb,vec3(.86,.90,.95),sn);rgh=mix(.80,.62,sn);`;
LOOK.ice=`
  vec3 q=vWP;float thin=vU2.x,deep=vU2.y,la=f3(vec3(q.x*.05,q.y*.38+.6*n3(q*.08)*4.,q.z*.05));
  vec3 sn=triC(uA,q*.13,w);wn=normalize(mix(baseN,triN(uN,q*.13,w,baseN,.9),.6));
  float flat_=smoothstep(.42,.72,baseN.y+.25*(f3(q*.3)-.5));
  float vein=smoothstep(.50,.72,n3(vec3(q.x*.03,q.y*1.15+2.6*n3(q*.05),q.z*.03)))*smoothstep(.45,.7,n3(q*.045+7.))*(1.-flat_);
  vec3 blue=mix(vec3(.60,.80,.88),vec3(.12,.46,.66),clamp(.22+.75*smoothstep(.40,.72,la)+.5*(1.-vC4.g),0.,1.));
  alb=mix(blue,vec3(.90,.94,.97)*(.72+.45*sn),flat_);alb=mix(alb,vec3(.05,.30,.52),vein*.55);
  float wl=smoothstep(1.6,.1,q.y);alb=mix(alb,vec3(.05,.42,.55),wl*.8);rgh=mix(mix(.34,.16,smoothstep(.5,.8,la)),.78,flat_);rgh=mix(rgh,.12,wl);
  float bk=pow(clamp(dot(normalize(vWP-cameraPosition),uSun)*.5+.5,0.,1.),3.);
  emi+=vec3(.03,.26,.36)*(thin*.8+.18)*(1.-flat_*.7)*(.25+1.5*bk*uSunK)*uLight*(.35+.65*irr)*mix(1.,.22,uNight);`;
LOOK.lava=`
  vec3 q=vWP;vec2 mu=(q.xz-uMapAt.xy)*uMapAt.z+.5;float m=uMapAt.w>.5?texture2D(uMap,vec2(clamp(mu.x*.5+.5,.501,.999),mu.y)).b:vU2.x;m=smoothstep(.22,.80,m+.10*(n3(q*.35)-.5));
  float big=f3(q*.021),mid=n3(q*.13+4.),inl=vU2.y,cl=smoothstep(.86,.60,baseN.y+.16*(n3(q*.45)-.5));alb=vec3(0.);vec3 nA=vec3(0.);   // cl：陡面＝斷崖的碎屑層，緩坡＝繩狀熔岩
  if(cl<.98){vec3 lp=q*.125;lp.xz+=.5*vec2(n3(q*.055),n3(q*.055+9.));vary(lp,.28);vec3 A=triV(uA,lp,w);float g=dot(A,vec3(.33));
    A=mix(vec3(g),A,.45);A/=1.+A*5.5;A*=mix(vec3(1.18,1.16,1.14),vec3(1.95,1.80,1.64),smoothstep(.35,.68,big+.25*(mid-.5)));        // 新的熔岩發黑帶銀灰光澤，舊的轉成灰褐
    if(nearK>.02)A*=mix(1.,sqrt(dot(triC(uA,q*.47+.3,w),vec3(.33)))*4.1,.62*nearK);alb+=A*(1.-cl);nA+=triVN(uN,lp,w,baseN,1.05)*(1.-cl);}
  if(cl>.02){vec3 cp=q*vec3(.074,.074,.074)+vec3(0.,.35*n3(q*.03),0.);vary(cp,.42);vec3 B=triV(uB,cp,w);B=mix(vec3(dot(B,vec3(.33))),B,.50);B/=1.+B*4.5;if(nearK>.02)B*=mix(1.,sqrt(dot(triC(uB,q*.31+.6,w),vec3(.33)))*3.5,.62*nearK);
    float ly=n3(vec3(q.x*.03,q.y*.62+1.6*n3(q*.06),q.z*.03));B*=mix(vec3(.98,.95,.93),vec3(1.62,1.16,.92),smoothstep(.54,.76,ly));alb+=B*1.12*cl;nA+=triVN(uM,cp,w,baseN,1.15)*cl;}
  wn=normalize(nA+baseN*.001);
  alb=mix(alb,vec3(.125,.048,.030)*(.45+1.1*n3(q*.7)),smoothstep(.50,.74,f3(q*.031+7.)+.12*(mid-.5))*.72*smoothstep(26.,74.,q.y));   // 火山渣錐：氧化成暗紅
  alb=mix(alb,vec3(.40,.35,.12)*(.5+.8*n3(q*1.9)),smoothstep(.60,.80,f3(q*.11+3.))*smoothstep(94.,112.,q.y)*.62);                    // 火口的硫磺
  float sp=smoothstep(3.4,.4,q.y+1.2*(n3(q*.5)-.5));alb*=mix(1.,.55,sp);rgh=mix(mix(.62,.94,cl),.30,sp*.8);                                // 浪打濕的地方更黑、會反光；繩狀熔岩表面有玻璃光澤
  float gz=smoothstep(.80,.93,baseN.y+.2*(n3(q*.9)-.5))*smoothstep(.60,.72,f3(q*.047+1.))*smoothstep(.35,.8,inl)*smoothstep(46.,24.,q.y)*(1.-smoothstep(0.,.1,m));alb=mix(alb,triC(uG,q*.30,w)*vec3(.50,.60,.26),gz*.55);
  if(m>.03){ // 熔岩河：中間結了殼、一塊塊往下漂，裂縫和兩側還紅著
    float dw=uT*.085;vec2 rd=normalize(q.xz-uMapAt.xy+.001);vec2 sd=vec2(-rd.y,rd.x);float al_=dot(q.xz,rd)+q.y*-.35,ac=dot(q.xz,sd);vec3 fq=vec3(ac,al_*.36-dw*6.,3.);
    float a=n3(fq*.62),b=n3(fq*1.55+3.),d=n3(fq*4.1+8.),cr=abs(a-.5)*1.25+abs(b-.5)*.75+abs(d-.5)*.42;float edge=smoothstep(.95,.45,m);float heat=m*(1.04-smoothstep(.02,.30,cr))+.34*edge*m+.15*m*smoothstep(.42,.78,n3(fq*.24+5.));heat*=.90+.10*sin(uT*.7+q.x*.2);
    vec3 hot=vec3(1.,.075,.004)*smoothstep(.10,.60,heat)*1.35+vec3(1.,.36,.03)*pow(smoothstep(.55,1.05,heat),2.)*1.9+vec3(1.,.80,.35)*pow(smoothstep(.92,1.2,heat),2.)*1.5;
    emi+=hot*uEmber;alb*=1.-m*.60;}
  emi+=vec3(1.,.24,.05)*vC4.a*vC4.a*.62*uEmber*(alb*3.+.012)*(.35+.65*uNight);`;
LOOK.sand=`
  vec3 q=vWP;float rock=vU2.x;alb=triC(uA,q*.35,w)*vec3(2.5,2.42,2.15)*(.86+.22*f3(q*.12));wn=triN(uN,q*.35,w,wn,.55);
  if(nearK>.02){vec3 f1=triC(uA,q*1.9+.3,w);alb*=mix(1.,.35+.65*dot(f1,vec3(.33))/.20,nearK*.85);float rp=sin(dot(q.xz,vec2(5.6,2.9))+3.2*n3(q*.55)+1.4*n3(q*1.7)),lee=smoothstep(.9,.3,q.y);wn=normalize(wn+vec3(.88,0.,.46)*cos(dot(q.xz,vec2(5.6,2.9))+3.2*n3(q*.55)+1.4*n3(q*1.7))*.11*(1.-lee)*nearK);alb*=1.+.06*rp*(1.-lee)*nearK;}   // 近看的沙粒與風紋
  float shellz=smoothstep(.74,.9,n3(q*5.));alb*=1.+.25*shellz;
  alb=mix(alb,triC(uB,q*.3,w)*vec3(.85,.80,.70),rock);wn=normalize(mix(wn,triN(uM,q*.3,w,baseN,1.),rock));
  float gz=smoothstep(.95,1.5,q.y+.7*(f3(q*.3)-.5))*smoothstep(.45,.62,f3(q*.22+3.))*(1.-rock);alb=mix(alb,triC(uG,q*.4,w)*vec3(.95,1.15,.45),gz*.85);
  float damp=smoothstep(.55,.08,q.y+.12*n3(q*1.2));alb*=mix(1.,.52,damp);rgh=mix(.95,.32,damp);`;
/* 真岩壁：實地掃描的懸崖（tools/cliffs）。一張連續貼圖取代三向投影，比原本少取樣、細節卻多十倍 */
LOOK.clad=`
  vec3 q=vWP,dx=dFdx(vWP),dy=dFdy(vWP),nB;vec2 ga=dFdx(vU2),gb=dFdy(vU2),gc=dFdx(vU3.xy),gd=dFdy(vU3.xy);vec3 nx=texture2D(uN,vU2).rgb;float cav=nx.b;
  alb=scanA(texture2D(uA,vU2).rgb,uLookK);wn=scanN(nx,ga,gb,baseN,dx,dy);
  if(vU3.z>.004){ // 兩片岩壁交界：凸出來的石面蓋過凹下去的那一片，接縫變成自然的裂隙
    bool ot=vU3.y>1.;vec2 ub=vec2(vU3.x,vU3.y-(ot?1.:0.));vec3 nb=ot?TG(uO,ub,gc,gd).rgb:TG(uN,ub,gc,gd).rgb,ab=ot?scanA(TG(uC,ub,gc,gd).rgb,uLookB):scanA(TG(uA,ub,gc,gd).rgb,uLookK);
    float k=vU3.z,t=smoothstep(.30,.70,k+(nb.b-nx.b)*2.4*k*(1.-k));alb=mix(alb,ab,t);cav=mix(cav,nb.b,t);wn=normalize(mix(wn,scanN(nb,gc,gd,baseN,dx,dy),t));}
  { // 浮雕陡面上紋理會被拉長成一條條：用畫面微分算出拉長幾倍，超過就改用三向投影的同一張岩面
    vec3 fc=cross(dx,dy);float dn=abs(ga.x*gb.y-ga.y*gb.x)/max(length(fc),1e-9)*uScanW*uScanW,sx=smoothstep(.40,.18,dn);
    if(sx>.01){vec3 gn=fc/max(length(fc),1e-9),w3=pow(abs(gn),vec3(4.)),p3=q/uScanW;gn*=sign(dot(gn,cameraPosition-vWP));w3/=w3.x+w3.y+w3.z;vec3 c3=triC(uA,p3*1.7,w3);float l3=dot(c3,vec3(.3,.55,.15));alb=mix(alb,mix(vec3(l3),c3,uLookK.w)*uLookK.rgb,sx);wn=normalize(mix(wn,triN(uN,p3*1.7,w3,normalize(gn+baseN),.8),sx));cav=mix(cav,.75,sx);}}
  float big=f3(q*.045);alb*=mix(.78,1.24,big);
  alb*=mix(1.,.74+.52*n3(q*19.),nearK);alb*=mix(.38,1.,cav);rgh=mix(.74,.93,cav);
  if(uLookG<-1.5){ // 冰崖：裂隙越深越藍，向上的面積著雪，薄的地方透光
    float thin=vC4.a,up=smoothstep(.60,.84,baseN.y+.30*(f3(q*.3)-.5)+.25*(wn.y-baseN.y)),la=f3(vec3(q.x*.05,q.y*.38+2.4*n3(q*.08),q.z*.05)),grain=clamp(.55+1.5*dot(alb,vec3(.33)),.7,1.25);
    vec3 ic=mix(vec3(.70,.86,.92),vec3(.085,.40,.62),clamp(.06+.60*smoothstep(.44,.74,la)+1.25*(1.-cav)+.40*(1.-vC4.g),0.,1.));
    alb=mix(ic*grain,vec3(.90,.93,.965)*(.84+.20*n3(q*2.1)),up);float wl=smoothstep(1.7,.1,q.y+.4*(n3(q*.8)-.5));alb=mix(alb,vec3(.06,.44,.57),wl*.75);
    rgh=mix(mix(.42,.20,smoothstep(.5,.8,la)),.82,up);rgh=mix(rgh,.12,wl);float bk=pow(clamp(dot(normalize(vWP-cameraPosition),uSun)*.5+.5,0.,1.),3.);
    emi+=vec3(.03,.25,.36)*(thin*.75+.16+.5*(1.-cav))*(1.-up*.75)*(.25+1.5*bk*uSunK)*uLight*(.35+.65*irr)*mix(1.,.22,uNight);
  }else{
  float in_=smoothstep(.55,.22,irr)*uInside;
  float st=n3(vec3(q.x*.38,q.y*.03,q.z*.38));alb*=1.-.45*smoothstep(.56,.80,st)*(1.-smoothstep(.2,.7,wn.y))*(1.-in_);      // 雨水沖下來的深色水痕
  if(in_>.01){float dr=smoothstep(.50,.78,n3(vec3(q.x*.9,q.y*.10,q.z*.9)+3.));alb=mix(alb,alb*mix(vec3(1.05,.86,.62),vec3(1.45,1.30,1.05),dr),in_*.8);wet=in_*(.45+.55*dr)*cav;rgh=mix(rgh,.26,wet*.8);}
  float ledge=smoothstep(.50,.72,wn.y+.22*(n3(q*1.7)-.5))*smoothstep(2.4,5.,q.y)*(1.-in_)*max(0.,uLookG);if(uLookG<0.&&uLookG>-1.5){ // 火山：緩坡積著火山灰與碎渣，氧化的地方偏鐵鏽色
    float ash=smoothstep(.74,.90,wn.y+.30*(f3(q*.22)-.5))*smoothstep(1.6,5.,q.y);vec3 cn=vec3(.115,.100,.092)*(.55+.9*n3(q*3.7))*(.8+.4*n3(q*.4));alb=mix(alb,cn,ash*.85);alb=mix(alb,alb*vec3(2.1,1.05,.70)+vec3(.020,.004,0.),smoothstep(.54,.74,f3(q*.034+7.)+.16*(n3(q*.8)-.5)+.08*(n3(q*3.1)-.5))*smoothstep(12.,60.,q.y)*.70);alb=mix(alb,vec3(.30,.26,.10)*(.4+n3(q*2.9)),smoothstep(.62,.84,f3(q*.12+3.)+.22*(n3(q*2.3)-.5))*smoothstep(112.,136.,q.y)*.55*cav);rgh=mix(rgh,.96,ash);}
  if(ledge>.01){vec3 gr=triC(uG,q*.33,w);alb=mix(alb,gr*mix(vec3(.40,.74,.27),vec3(.68,.80,.35),n3(q*.31))*(.55+.9*n3(q*1.1)),ledge*.9);rgh=mix(rgh,.95,ledge);}
  if(uLookG>0.&&uLookG<.9){float sn=smoothstep(.36,.62,wn.y+.4*(f3(q*.05)-.5))*smoothstep(118.,168.,q.y+34.*(f3(q*.012)-.5));alb=mix(alb,vec3(.86,.90,.95),sn);rgh=mix(rgh,.62,sn);}   // 峽灣高處積雪，和遠景接得起來
  }`;
LOOK.spel=`
  vec3 q=vWP;float band=n3(vec3(q.x*.42,q.y*.05,q.z*.42)+2.),tone=f3(q*.085+5.),ring=n3(vec3(q.x*.9,q.y*2.6,q.z*.9));vec3 fl=triC(uB,q*.31,w);float fg=dot(fl,vec3(.33)),mic=dot(triC(uB,q*1.1+.2,w),vec3(.33));
  vec3 calc=mix(vec3(1.14,.90,.62),vec3(1.10,.66,.35),smoothstep(.40,.70,band+.22*(vVar-.5)));calc=mix(calc,vec3(1.04,.97,.84),smoothstep(.45,.80,tone+.35*(vVar-.5))*.8);
  alb=clamp(calc*(.48+3.1*fg)*mix(1.,.45+3.4*mic,.3+.5*nearK)*(.80+.34*ring)*.50*mix(vec3(.55,.46,.36),vec3(1.),smoothstep(.22,.62,f3(q*.9+11.))),0.,.72);   // 石筍、鐘乳石夾著泥和鐵鏽，不是純白
  wn=triN(uM,q*.31,w,wn,.95);wn=normalize(wn+vec3(0.,(ring-.5)*.35,0.));if(nearK>.02)wn=normalize(wn+(triN(uM,q*1.1+.2,w,wn,.8)-wn)*nearK*.7);rgh=mix(.46,.16,smoothstep(.35,.7,f3(q*1.1)));wet=1.;`;
const SCAN=`
vec3 scanA(vec3 d,vec4 k){d*=d;return mix(vec3(dot(d,vec3(.3,.55,.15))),d,k.w)*k.rgb;}
vec3 scanN(vec3 x,vec2 a,vec2 b,vec3 n,vec3 dx,vec3 dy){vec3 c2=cross(dy,n),c1=cross(n,dx),t=c2*a.x+c1*b.x,u=c2*a.y+c1*b.y;float im=inversesqrt(max(max(dot(t,t),dot(u,u)),1e-20));vec2 m=(x.xy*2.-1.)*1.08;return normalize((t*m.x+u*m.y)*im+n*sqrt(max(.05,1.-dot(m,m))));}`;
const MAPS={lime:['lime','lime','cave','cave'],cave:['lime','lime','cave','cave'],grotto:['lime','lime','cave','cave'],chalk:['chalk','chalk','chalk','chalk'],basalt:['cliff_joint','cliff_joint','basalt','basalt'],
  gneiss:['gneiss','gneiss','gneiss','gneiss'],ice:['snow','snow','snow','snow'],lava:['lava','lava','scoria','scoria'],sand:['sand','sand','chalk','chalk'],spel:['cave','cave','cave','cave']};
const mats={},blank=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat);blank.needsUpdate=true;
/* 每個秘境把同一批真岩壁調成當地的岩性：倍率（紅綠藍）、飽和度、平台長草的程度 g（-1 火山灰、-2 冰），w 是岩片平均寬度 */
const TONE={arch:{lime:[4.6,4.25,3.6,.30],bed:[2.65,2.62,2.42,.28],g:1,w:18},grotto:{lime:[2.45,2.26,1.90,.58],bed:[1.72,1.60,1.36,.45],g:1,w:12},karst:{lime:[3.5,3.34,2.96,.42],bed:[2.0,1.98,1.82,.35],g:1,w:21},
  cave:{lime:[2.7,2.35,1.85,.7],bed:[1.55,1.38,1.12,.55],g:1,w:11},fjord:{joint:[1.35,1.42,1.52,.30],g:.8,w:42},
  berg:{joint:[1.7,1.7,1.7,0],bed:[1.7,1.7,1.7,0],g:-2,w:18}};
function rockMaterial(kind,wonder,far=false,sheet=''){
  const key=kind+sheet+(wonder?.id||'')+(far?'-far':'');if(mats[key])return mats[key];
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0,side:T.FrontSide});
  const M=MAPS[kind],inst=kind==='spel',has2=kind==='clad'||kind==='basalt'||kind==='ice'||kind==='lava'||kind==='sand';
  const xt=n=>/^cliff_/.test(n)?'.webp':'.jpg',dt=n=>tex((far?'s/':'')+n+'_d'+xt(n)),nt=n=>far?blank:tex(n+'_n'+xt(n));   // 遠景只用 256 小圖、不取法線貼圖；和近景同一支著色器，靠近時不必重新編譯
  const TN=wonder&&TONE[wonder.id]||{},mate=sheet&&(['lime','bed'].find(k=>k!==sheet&&TN[k])||sheet),tone=TN[sheet]||[1.5,1.5,1.5,.5],clad=(k,n)=>tex('cliff_'+k+n+'.webp');
  const own=sheet?{uFar:{value:0},uA:{value:clad(sheet,'_d')},uN:{value:clad(sheet,'_n')},uC:{value:clad(mate,'_d')},uO:{value:clad(mate,'_n')},uLookB:{value:new T.Vector4(...(TN[mate]||tone))},uG:{value:tex('grass_d.jpg')},uLookK:{value:new T.Vector4(...tone)},uLookG:{value:TONE[wonder.id]?.g??1},uScanW:{value:TONE[wonder.id]?.w||18},uInside:{value:/cave|grotto/.test(wonder.kind)?1:0},uGlowC:{value:new T.Vector3(...(wonder.glow||[0,0,0]))},uDir:{value:wonder.turn||1},uMap:{value:null},uMapAt:{value:new T.Vector4()}}:
   {uFar:{value:far?1:0},uA:{value:dt(M[0])},uN:{value:nt(M[1])},uB:{value:dt(M[2])},uM:{value:nt(M[3])},uG:{value:dt('grass')},uH:{value:nt('grass')},
    uInside:{value:kind==='cave'||kind==='grotto'?1:0},uGlowC:{value:new T.Vector3(...(wonder?.glow||[0,0,0]))},uDir:{value:wonder?.turn||1},uMap:{value:null},uMapAt:{value:new T.Vector4()}};
  if(wonder)m.userData.own=own;if(sheet)for(const k of['uA','uN','uC','uO'])own[k].value.anisotropy=mobile?4:8;
  m.userData.wonder=true;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,X,own);
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      attribute vec4 aCol;${has2?'attribute vec2 aUv2;varying vec2 vU2;':''}${kind==='clad'?'attribute vec3 aScan;varying vec3 vU3;':''}${inst?'attribute vec4 aInst;varying float vVar;':''}varying vec3 vWP;varying vec3 vWN;varying vec4 vC4;varying vec2 vBent;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      mat4 wM=modelMatrix;${inst?'wM=modelMatrix*instanceMatrix;':''}vWP=(wM*vec4(transformed,1.)).xyz;vWN=normalize(mat3(wM)*normal);vC4=aCol;vBent=uv;
      ${inst?'vVar=aInst.z;vC4.r=sqrt(clamp(aInst.x*(.35+.65*aCol.b),0.,1.));vC4.b=aInst.x;vC4.a=aInst.y;':''}${has2?'vU2=aUv2;':''}${kind==='clad'?'vU3=aScan;':''}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D ${kind==='clad'?'uA,uN,uC,uO,uG;uniform vec4 uLookK,uLookB;uniform float uLookG,uScanW':'uA,uN,uB,uM,uG,uH'};${kind==='lava'?'uniform sampler2D uMap;uniform vec4 uMapAt;':''}uniform float uT,uSunK,uNight,uLight,uRainK,uDet,uInside,uWorm,uEmber,uDir;uniform vec3 uSun,uGlowC,uTideGlow;uniform vec4 uLamp;
      varying vec3 vWP;varying vec3 vWN;varying vec4 vC4;varying vec2 vBent;${has2?'varying vec2 vU2;':''}${kind==='clad'?'varying vec3 vU3;':''}${inst?'varying float vVar;':''}
      vec3 alb,emi=vec3(0.),wn;float rgh=.9,wet=0.,irr,sunCone;
      ${HAZE}${NOISE}${TRI}${kind==='clad'?SCAN:''}
      float caus(vec2 p,float t){float a=texture2D(uCau,p*.19+vec2(t*.023,t*.015)).a,b=texture2D(uCau,mat2(.8,.6,-.6,.8)*p*.15+vec2(-t*.019,t*.021)).a;return pow(min(a,b)*1.75,1.35)*.8;}   // 和水底同一張光網，映在岩壁上`)
    .replace('#include <map_fragment>',`
      vec3 baseN=normalize(vWN);wn=baseN;irr=vC4.r*vC4.r;vec3 w=pow(abs(baseN),vec3(5.));w/=w.x+w.y+w.z;
      float camD=length(vWP-cameraPosition),nearK=(1.-smoothstep(16.,60.,camD))*uDet*(1.-uFar);
      ${LOOK[kind]}
      ${kind==='ice'||kind==='sand'||kind==='spel'?'':kind==='clad'?'if(uLookG>-1.5){'+LOOK.sea+'}':LOOK.sea}
      ${kind==='clad'?'irr=mix(irr/(1.-.52*(1.-irr)),irr,uInside);   // 淺色岩壁之間會互相打光，背光面不會死黑\n      ':''}alb*=mix(${kind==='clad'?'.76':'.55'},1.,vC4.g);rgh=mix(rgh,rgh*.62,uRainK*.8*smoothstep(.2,.6,irr));alb*=1.-.28*uRainK*smoothstep(.2,.6,irr);
      vec3 bent=octB(vBent);bent.xz*=uDir;float ap=asin(sqrt(clamp(vC4.b,0.,.9999)));sunCone=${inst?'smoothstep(.25,.8,irr)':'smoothstep(ap+.22,ap-.16,acos(clamp(dot(bent,uSun),-1.,1.)))'};
      diffuseColor.rgb=alb;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rgh,.06,1.);')
    .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(wn,0.)).xyz);')
    .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );','getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );directLight.color*=sunCone;'))
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      float ao=vC4.g,amb=irr*(.6+.4*ao);reflectedLight.indirectDiffuse*=amb*mix(1.45,.62,uNight);reflectedLight.indirectDiffuse+=alb*uLight*irr*(vec3(.20,.27,.31)*(.55-.45*wn.y)+vec3(.10,.095,.085)*uSunK)*.62*mix(1.,.28,uNight);reflectedLight.indirectSpecular*=amb*smoothstep(-.35,.35,irr-.1+dot(bent,wn)*.2+.15);
      { // 船燈：暖光，濕潤的石面會反光
        vec3 L=uLamp.xyz-vWP;float d2=dot(L,L);L*=inversesqrt(d2);vec3 Vw=normalize(cameraPosition-vWP),H=normalize(L+Vw);
        float nd=max(dot(wn,L)*.86+.14,0.),at=uLamp.w/(1.+d2*.0165)*mix(.42,1.,smoothstep(2.,60.,d2));float sp=pow(max(dot(wn,H),0.),mix(18.,120.,1.-rgh))*(1.-rgh)*mix(.25,1.6,wet);
        vec3 lc=vec3(1.,.74,.45);reflectedLight.directDiffuse+=lc*at*nd*alb*(.45+.55*ao);reflectedLight.directSpecular+=lc*at*sp;}
      { // 水面把光反射回岩壁：流動的光紋
        float up=clamp(.55-wn.y*.6,0.,1.)*smoothstep(11.,.2,vWP.y)*step(-.3,vWP.y);
        if(up>.01&&uDet>.5&&camD<70.){float ca=caus(vWP.xz*.9+vWP.y*.7,uT)+.5*caus(vWP.zx*1.7+vWP.y*.9,uT*1.1);
          reflectedLight.directDiffuse+=alb*up*ca*(vec3(.75,.95,.9)*uSunK*uLight*smoothstep(.03,.45,irr)*mix(.30,.045,smoothstep(.3,.7,irr))+uGlowC*vC4.a*1.4+vec3(1.,.74,.45)*uLamp.w*.25/(1.+dot(uLamp.xyz-vWP,uLamp.xyz-vWP)*.02));}}
      emi+=${kind==='lava'?'vec3(0.)':'uGlowC*vC4.a*vC4.a*(.30+1.5*clamp(.42-.8*wn.y,0.,1.))*(alb*1.7+.01)*uLight'}+uTideGlow*smoothstep(3.5,.1,vWP.y)*alb;
      ${kind==='cave'||kind==='spel'?'emi+=vec3(.003,.022,.028)*uWorm*alb*smoothstep(-226.,-236.,vWP.z)*smoothstep(-268.,-258.,vWP.z)*(1.-smoothstep(.02,.2,irr));':''}
      emi+=alb*vec3(.010,.014,.020)*uInside*smoothstep(.3,.0,irr);
      ${kind==='basalt'?'emi+=alb*vec3(.16,.40,.42)*uLight*smoothstep(.42,.04,irr)*(.42+3.6*irr)*smoothstep(26.,1.,vWP.y)*(.62-.38*wn.y);   // 陽光照進洞口的海水，再從水面往上映的藍綠光':''}
      reflectedLight.directDiffuse+=emi;`)
    .replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
if(toneMappingExposure>=0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,wHaze(gl_FragColor.rgb,vWP),${kind==='clad'?'mix(1.,mix(smoothstep(.05,.55,irr),1.,uEyeOut),uInside)':inst||kind==='cave'||kind==='grotto'?'mix(smoothstep(.05,.55,irr),1.,uEyeOut)':'1.'});`)
    .replace('#include <encodings_fragment>','#include <encodings_fragment>\nif(toneMappingExposure<0.)gl_FragColor*=wFar(vWP);');
  };
  m.customProgramCacheKey=()=>'wonder-'+kind+(gl2?2:1);
  return mats[key]=m;
}
function dressGeometry(g){ // GLTFLoader 的欄位改名，避免 three 內建的頂點色與 uv2 流程介入
  if(g.attributes.color){g.setAttribute('aCol',g.attributes.color);g.deleteAttribute('color');}
  if(g.attributes.uv2){g.setAttribute('aUv2',g.attributes.uv2);g.deleteAttribute('uv2');}
  if(g.attributes._scan){g.setAttribute('aScan',g.attributes._scan);g.deleteAttribute('_scan');}
  return g;
}
/* 可見集合：離線算好每個位置看得到哪些 16 公尺區塊，洞裡轉個彎就不畫被擋住的岩壁與鐘乳石 */
const cellOf=(V,x,z)=>clamp(Math.floor((x-V.x)/V.w),0,V.nx-1)+V.nx*clamp(Math.floor((z-V.z)/V.w),0,V.nz-1);
function visibleSet(s,x,z){const V=s.data?.pvs;if(!V)return;if(!V.a){const q=atob(V.b);V.a=new Uint8Array(q.length);for(let i=0;i<q.length;i++)V.a[i]=q.charCodeAt(i);}
  const i=Math.floor((x-V.x)/V.s),j=Math.floor((z-V.z)/V.s),far=s.dist>55,side=s.out&&z>s.out.front?0:1,key=i+','+j+','+(s.near.children.length)+far+side;if(V.key===key)return;V.key=key;const on=new Uint8Array(V.nx*V.nz+1);let any=0;
  for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=i+a,Z=j+b;if(X<0||Z<0||X>=V.ax||Z>=V.az)continue;const o=(Z*V.ax+X)*V.n;if(!(V.a[o]&1))continue;any=1;for(let k=0;k<V.nx*V.nz;k++)if(V.a[o+((k+1)>>3)]>>((k+1)&7)&1)on[k]=1;}
  const mark=m=>{if(m.userData.cell!==undefined)m.visible=any?!!on[m.userData.cell]:!(far&&(m.userData.spel||s.out));};   // 站在洞外很遠：洞裡的鐘乳石不必畫，岩壁換成合成好的外皮
  if(s.out)s.out.forEach((g,k)=>{g.visible=far&&!any&&k===side;});
  for(const m of s.near.children){if(m.isGroup)m.children.forEach(mark);else mark(m);}}
/* 近景切成小塊：只換索引、共用頂點，轉頭時看不到的岩壁不畫 */
function chunks(g,mat,cells,V){
  g.computeBoundingBox();const b=g.boundingBox,p=g.attributes.position,ix=g.index.array,sx=(b.max.x-b.min.x)/cells,sz=(b.max.z-b.min.z)/cells,bins=new Map();
  for(let i=0;i<ix.length;i+=3){const a=ix[i];const k=V?cellOf(V,p.getX(a),p.getZ(a)):Math.min(cells-1,((p.getX(a)-b.min.x)/sx)|0)+cells*Math.min(cells-1,((p.getZ(a)-b.min.z)/sz)|0);let l=bins.get(k);if(!l)bins.set(k,l=[]);l.push(a,ix[i+1],ix[i+2]);}
  const grp=new T.Group();
  for(const [key,l]of bins){
    const q=new T.BufferGeometry();for(const n in g.attributes)q.setAttribute(n,g.attributes[n]);q.setIndex(p.count>65535?new T.Uint32BufferAttribute(l,1):new T.Uint16BufferAttribute(l,1));
    const bb=new T.Box3();for(let i=0;i<l.length;i++)bb.expandByPoint(tv.fromBufferAttribute(p,l[i]));q.boundingBox=bb;q.boundingSphere=bb.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(q,mat);m.receiveShadow=true;m.castShadow=false;m.renderOrder=-3;if(V)m.userData.cell=key;grp.add(m);
  }
  return grp;
}

/* 從外面遠遠看：三百多塊岩壁合成三塊，只留看得到的三角形（tools/wonders/outside.py 算好的位元表；第 0 組從湖這一側看，第 1 組任何方向） */
function outerShell(s,parts,d){
  s.out=[0,1].map(k=>{const grp=new T.Group();grp.visible=false;for(const [n,geo,mat]of parts){if(!d[n])continue;const q=atob(d[n][k]),ix=geo.index.array,nt=ix.length/3;let c=0;for(let i=0;i<nt;i++)if(q.charCodeAt(i>>3)>>(i&7)&1)c++;
      const out=geo.attributes.position.count>65535?new Uint32Array(c*3):new Uint16Array(c*3);for(let i=0,o=0;i<nt;i++)if(q.charCodeAt(i>>3)>>(i&7)&1){out[o++]=ix[i*3];out[o++]=ix[i*3+1];out[o++]=ix[i*3+2];}
      const g=new T.BufferGeometry();for(const a in geo.attributes)g.setAttribute(a,geo.attributes[a]);g.setIndex(new T.BufferAttribute(out,1));geo.boundingSphere||geo.computeBoundingSphere();g.boundingBox=geo.boundingBox;g.boundingSphere=geo.boundingSphere;
      const m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=false;m.renderOrder=-3;m.name='outside-'+n;grp.add(m);}
    s.near.add(grp);return grp;});s.out.front=d.front;
}
/* ---------- 樹：由實物掃描的樹拍成貼圖，兩片交叉、受光有體積感 ---------- */
let treeMat=null;
function treeMaterial(){
  if(treeMat)return treeMat;
  treeMat=new T.ShaderMaterial({uniforms:Object.assign({uTr:{value:tex('trees.webp')},uTn:{value:tex('trees_n.webp')},uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith,uWindV:U.uWind,uExpoK:{value:1}},X),side:T.DoubleSide,
    vertexShader:`attribute vec4 aT;attribute vec2 aK;uniform float uT;uniform vec3 uWindV;varying vec2 vUv;varying vec2 vC;varying vec3 vWP,vA,vN0;varying float vI,vS;
      void main(){float s=aT.w,k=aK.x;vec3 p=position*s;p.x*=k>2.5?.62:1.;float a=fract(sin(dot(aT.xz,vec2(12.9,78.2)))*43758.5)*6.283;vS=fract(a*7.3);float c=cos(a),d=sin(a);p.xz=mat2(c,d,-d,c)*p.xz;vN0=normalize(vec3(mat2(c,d,-d,c)*normal.xz,0.)).xzy;vA=vec3(c,0.,d);
      float sway=position.y*position.y*.035*s*(.25+uWindV.z);p.x+=sin(uT*1.3+aT.x*.3+aT.z*.2)*sway;p.z+=cos(uT*1.1+aT.x*.2)*sway*.7;
      vec4 w=modelMatrix*vec4(aT.xyz+p-vec3(0.,.05*s,0.),1.);vWP=w.xyz;vC=position.xy;vC.x=dot(position.xz,vec2(1.));float u=uv.x;if(vS>.5)u=1.-u;vUv=vec2((k+clamp(u,.004,.996))/5.,uv.y);vI=aK.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D uTr,uTn;uniform vec3 uLC,uHz,uZe,uSun;uniform float uSunK,uLight,uNight,uRainK,uExpoK,uSnow;uniform vec4 uLamp;varying vec2 vUv;varying vec2 vC;varying vec3 vWP,vA,vN0;varying float vI,vS;
      ${HAZE}
      void main(){vec4 t=texture2D(uTr,vUv);if(t.a<.42)discard;vec3 al=t.rgb*t.rgb*mix(vec3(.80,1.05,.58),vec3(1.08,1.0,.52),vS)*2.5;
      vec3 q=texture2D(uTn,vUv).rgb*2.-1.;vec3 V=normalize(cameraPosition-vWP);vec3 rt=normalize(cross(vec3(0.,1.,0.),V));
      vec3 dome=normalize(rt*vC.x*1.5+vec3(0.,1.,0.)*(vC.y-.42)*1.5+V*.62);vec3 n=normalize(dome+(rt*q.x+vec3(0.,1.,0.)*q.y+V*q.z)*.42);
      float nl=dot(n,uSun),wrap=max(0.,nl*.75+.25),back=pow(max(0.,dot(-V,uSun)),4.)*.55;float dep=mix(.45,1.,smoothstep(.12,.75,vC.y))*mix(.6,1.,smoothstep(.0,.28,abs(vC.x)+.1));
      if(uSnow>0.){float sn=smoothstep(.34,.86,t.g*1.05+.42*q.y+.30*dome.y+.16*vS)*uSnow;al=mix(al*.62,vec3(.76,.83,.92),sn*.86);back*=1.-sn;}
      vec3 sky=mix(uHz,uZe,.5+.4*n.y);vec3 c=al*(sky*(.72+.38*n.y)*mix(1.,.45,uNight)*vI+uLC*uSunK*(wrap*.95+back*vec3(1.,1.1,.4))*vI*.62)*dep;
      c+=al*vec3(.036,.055,.092)*uNight*(.55+.45*n.y)*dep*2.1;
      vec3 L=uLamp.xyz-vWP;c+=al*vec3(1.,.74,.45)*uLamp.w/(1.+dot(L,L)*.02);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
      #include <encodings_fragment>
      }`});
  treeMat.extensions={derivatives:true};return treeMat;
}
const treeCard=(()=>{const g=new T.BufferGeometry(),p=[],u=[],n=[],ix=[];[[1,0],[0,1]].forEach(([a,b],i)=>{for(const [x,y]of[[-.5,0],[.5,0],[.5,1],[-.5,1]]){p.push(x*a,y,x*b);u.push(x+.5,y);n.push(b,0,a);}ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);return g;})();
function unpack(b64,stride,scale=50){const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);const q=new Int16Array(a.buffer),o=new Float32Array(q.length);for(let i=0;i<q.length;i++)o[i]=q[i]/scale;return o;}
const grove=createGrove(T,{X,U,HAZE,tex,path:PATH,tier:()=>tier()});
function plantTrees(site,data){
  const a=unpack(data,6),n=a.length/6,A=new Float32Array(n*4),B=new Float32Array(n*2),bb=new T.Box3();
  // 打亂順序：低畫質只畫前面一部分時，疏密仍然均勻
  const o=[...Array(n).keys()];let s=7;for(let i=n-1;i>0;i--){s=(s*16807)%2147483647;const j=s%(i+1);[o[i],o[j]]=[o[j],o[i]];}
  o.forEach((i,k)=>{A.set([a[i*6],a[i*6+1],a[i*6+2],a[i*6+3]],k*4);B.set([a[i*6+4],a[i*6+5]],k*2);bb.expandByPoint(tv.set(a[i*6],a[i*6+1],a[i*6+2]));});
  return plantArrays(site,A,B,bb);
}
function plantArrays(site,A,B,bb,opt){
  const n=A.length/4,g=new T.InstancedBufferGeometry();g.index=treeCard.index;for(const k in treeCard.attributes)g.setAttribute(k,treeCard.attributes[k]);
  g.setAttribute('aT',new T.InstancedBufferAttribute(A,4));g.setAttribute('aK',new T.InstancedBufferAttribute(B,2));g.instanceCount=n;bb.expandByScalar(12);g.boundingBox=bb;g.boundingSphere=bb.getBoundingSphere(new T.Sphere());
  const m=new T.Mesh(g,treeMaterial());m.frustumCulled=false;m.renderOrder=-3;m.name='WonderTrees';site.treeA=A.slice();site.grove=grove.plant(site.root,site.treeA,B.slice(),m,opt);return m;
}

/* ---------- 鐘乳石與石筍 ---------- */
let spelGeo=null,spelWait=[];
function loadSpel(cb){if(spelGeo)return cb(spelGeo);spelWait.push(cb);if(spelWait.length>1)return;
  new T.GLTFLoader().load(PATH+'speleo.glb',g=>{const o={};g.scene.traverse(m=>{if(m.isMesh)o[m.name.replace(/\D/g,'')||m.parent.name.replace(/\D/g,'')]=dressGeometry(m.geometry);});spelGeo=o;spelWait.splice(0).forEach(f=>f(o));},undefined,()=>{spelWait=[];});}
function hangSpel(site,data){loadSpel(geo=>{
  const a=unpack(data,8),n=a.length/8,kinds={},mat=rockMaterial('spel',site.w);
  // 沿洞穴走向分段：每段各自做視錐裁切
  for(let i=0;i<n;i++){const k=Math.round(a[i*8+5]);if(a[i*8+6]>.3||(k===3||k===4)&&(i*37)%10<4)continue;   // 日照得到的洞口不長石筍
    const V=site.data?.pvs,z=V?cellOf(V,a[i*8],a[i*8+2]):Math.floor((a[i*8+2]+400)/19);(kinds[k+':'+z]||=[]).push(i);}
  for(const key in kinds){const k=key.split(':')[0],src=geo[k];if(!src)continue;const L=kinds[key],g=src.clone();const I=new Float32Array(L.length*4),m=new T.InstancedMesh(g,mat,L.length),bb=new T.Box3();
    L.forEach((i,j)=>{const s=a[i*8+3];tm.compose(tv.set(a[i*8],a[i*8+1],a[i*8+2]),tq.setFromAxisAngle(tv2.set(0,1,0),a[i*8+4]),new T.Vector3(s,s*(.88+.3*((i*.618)%1)),s));m.setMatrixAt(j,tm);I.set([a[i*8+6],a[i*8+7],(i*.7548)%1,0],j*4);bb.expandByPoint(tv.set(a[i*8]-2,a[i*8+1]-5*s,a[i*8+2]-2));bb.expandByPoint(tv.set(a[i*8]+2,a[i*8+1]+2*s,a[i*8+2]+2));});
    g.setAttribute('aInst',new T.InstancedBufferAttribute(I,4));g.boundingBox=bb;g.boundingSphere=bb.getBoundingSphere(new T.Sphere());m.frustumCulled=true;m.receiveShadow=true;m.renderOrder=-3;if(site.data?.pvs)m.userData.cell=+key.split(':')[1];
    // 遠的一段換成簡化模型（共用實例資料）
    const lo=geo['1'+k]&&geo['1'+k].clone();if(lo){lo.setAttribute('aInst',g.attributes.aInst);lo.boundingBox=bb;lo.boundingSphere=g.boundingSphere;}m.userData.spel={hi:g,lo,c:bb.getCenter(new T.Vector3()),r:bb.getSize(new T.Vector3()).length()/2};site.near.add(m);(site.spel||=[]).push(m);}
});}

/* ---------- 瀑布、光束、煙、熔岩蒸氣、螢火蟲、極光 ---------- */
const streak=(()=>{const N=128,d=new Uint8Array(N*N*4),r=new Float32Array(N*N);let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let o=0;o<3;o++){const cx=8<<o,cy=2<<o,g=[];for(let i=0;i<cx*cy;i++)g.push(rnd());for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*cx,v=y/N*cy,i=u|0,j=v|0,a=u-i,b=v-j,f=t=>t*t*(3-2*t),q=(m,n)=>g[(n%cy)*cx+m%cx];r[y*N+x]+=(mix(mix(q(i,j),q(i+1,j),f(a)),mix(q(i,j+1),q(i+1,j+1),f(a)),f(b)))*[.5,.3,.2][o];}}
  for(let i=0;i<N*N;i++){const v=clamp((r[i]-.2)*1.65,0,1)*255;d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255;}const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;})();
const puffTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<46;i++){const a=rnd()*6.28,q=Math.sqrt(rnd())*34,x=64+Math.cos(a)*q,y=64+Math.sin(a)*q,r=9+rnd()*20,rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,'rgba(255,255,255,.16)');rg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=rg;g.fillRect(0,0,128,128);}g.globalCompositeOperation='destination-in';const v=g.createRadialGradient(64,64,24,64,64,62);v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=v;g.fillRect(0,0,128,128);return new T.CanvasTexture(cv);})();
const fallU=Object.assign({uSt:{value:streak},uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith},X);
const fallMat=new T.ShaderMaterial({uniforms:fallU,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'attribute vec2 aF;varying vec2 vUv;varying vec3 vWP;varying vec2 vF;void main(){vUv=uv;vF=aF;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D uSt;uniform float uT,uLight,uSunK;uniform vec3 uLC,uHz,uZe;varying vec2 vUv;varying vec3 vWP;varying vec2 vF;${HAZE}
   void main(){float x=vUv.x,s=vUv.y;float a=texture2D(uSt,vec2(x*.9+vF.x,s*.045-uT*.62)).r,b=texture2D(uSt,vec2(x*2.1+vF.x*3.,s*.10-uT*.95)).r,d=texture2D(uSt,vec2(x*.5+vF.x,s*.012-uT*.22)).r;
   float e=1.-pow(abs(x-.5)*2.,2.2);float body=smoothstep(.34,.86,a*.55+b*.35+d*.38)*e;float al=clamp(body*1.35+.18*e*d,0.,1.)*smoothstep(0.,.03,vF.y)*.96;
   vec3 sky=mix(uHz,uZe,.35);vec3 c=(sky*.85+uLC*uSunK*.42)*mix(vec3(.70,.80,.86),vec3(1.),body);gl_FragColor=vec4(c*.92,al);
   #include <tonemapping_fragment>
   if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
   #include <encodings_fragment>
   }`});
/* 柔邊粒子：位置全在頂點著色器裡算，CPU 不用逐顆更新 */
function puffMaterial(kind){
  const move={mist:`float l=fract(aP.w+uT*.10*(.6+.8*r));vec3 o=aP.xyz+vec3(sin(r*40.)*7.*l,2.+13.*l*(.4+r),cos(r*57.)*7.*l);float sz=(6.+15.*l)*(.6+.8*r);al=sin(l*3.1416)*.34;`,
   smoke:`float l=fract(aP.w+uT*.021*(.8+.4*r));vec3 o=aP.xyz+vec3((r-.5)*14.,0.,(fract(r*7.)-.5)*14.);o.y+=l*165.;o.xz+=modelMatrix[0][0]*uWindV.xy*(l*l*150.)+vec2(sin(uT*.2+r*20.),cos(uT*.17+r*33.))*l*9.;float sz=(16.+74.*l)*(.7+.6*r);al=smoothstep(0.,.06,l)*pow(1.-l,1.25)*.75;`,
   steam:`float l=fract(aP.w+uT*.075*(.7+.6*r));vec3 o=aP.xyz+vec3((r-.5)*12.,l*34.*(.5+r),(fract(r*9.)-.5)*12.);o.xz+=modelMatrix[0][0]*uWindV.xy*l*l*32.;float sz=(6.+26.*l)*(.7+.6*r);al=smoothstep(0.,.1,l)*(1.-l)*.62;`,
   cloud:`float l=.5,r2=fract(aP.w*37.3),r3=fract(aP.w*211.9);vec3 o=aP.xyz+vec3((r2-.5)*46.+sin(uT*.03+r*20.)*6.,(r3-.5)*9.+sin(uT*.05+r*9.)*1.5,(r-.5)*70.);float sz=16.+20.*r3;al=.17+.10*r;`}[kind];
  return new T.ShaderMaterial({uniforms:Object.assign({uP:{value:puffTex},uWindV:U.uWind,uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith,uFire:{value:kind==='smoke'||kind==='steam'?1:0},uK:{value:1}},X),transparent:true,depthWrite:false,
   vertexShader:`attribute vec4 aP;uniform float uT;uniform vec3 uWindV;varying vec2 vUv;varying float vAl,vL;varying vec3 vWP;void main(){float r=fract(aP.w*91.7),al;${move}vec4 w=modelMatrix*vec4(o,1.);vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float a=r*6.28+uT*.05*(r-.5);mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));${kind==='cloud'?'vec2 q=position.xy*vec2(2.7,.78);vUv=R*(uv-.5)+.5;':'vec2 q=R*position.xy;vUv=uv;'}w.xyz+=(rt*q.x+up*q.y)*sz;vAl=al;vL=l;vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
   fragmentShader:`uniform sampler2D uP;uniform vec3 uLC,uHz,uZe;uniform float uSunK,uFire,uNight,uK,uEmber;varying vec2 vUv;varying float vAl,vL;varying vec3 vWP;${HAZE}
   void main(){float a=texture2D(uP,vUv).a*vAl*uK;float near=smoothstep(1.,9.,length(vWP-cameraPosition));a*=near;if(a<.004)discard;vec3 c=${kind==='smoke'?'mix(vec3(.16,.145,.14),vec3(.42,.41,.42),vL)':'vec3(.92,.95,.98)'};vec3 l=mix(uHz,uZe,.4)*.95+uLC*uSunK*.34*(.55+.6*vUv.y);c*=l;c+=uFire*vec3(1.,.27,.05)*(1.-smoothstep(0.,${kind==='smoke'?'.30':'.45'},vL))*(.05+1.05*uNight);
   gl_FragColor=vec4(c,a);
   #include <tonemapping_fragment>
   if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
   #include <encodings_fragment>
   }`});
}
const quad=new T.PlaneGeometry(1,1);
function puffs(kind,points,n){const g=new T.InstancedBufferGeometry();g.index=quad.index;for(const k in quad.attributes)g.setAttribute(k,quad.attributes[k]);const a=new Float32Array(n*4);for(let i=0;i<n;i++){const p=points[i%points.length];a.set([p[0],p[1],p[2],(i*.61803)%1],i*4);}g.setAttribute('aP',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;const m=new T.Mesh(g,puffMaterial(kind));m.frustumCulled=false;m.renderOrder=3;m.userData.total=n;return m;}
function waterfall(f,i){
  const p=f.p,n=p.length,pos=[],uv=[],af=[],ix=[];let run=0;
  for(let k=0;k<n;k++){const [x,y,z,nx,nz]=p[k];if(k)run+=Math.hypot(x-p[k-1][0],y-p[k-1][1],z-p[k-1][2]);const tx=-nz,tz=nx,w=f.w*(.55+.75*Math.min(1,k/n*1.6))*.5,out=.9;
    for(let j=0;j<5;j++){const q=j/4-.5,bul=(1-4*q*q)*.7+out;pos.push(x+tx*q*2*w+nx*bul,y,z+tz*q*2*w+nz*bul);uv.push(j/4,run);af.push(i*.37,k/(n-1));}
    if(k)for(let j=0;j<4;j++){const a=(k-1)*5+j,b=k*5+j;ix.push(a,b,a+1,a+1,b,b+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aF',new T.Float32BufferAttribute(af,2));g.setIndex(ix);
  const m=new T.Mesh(g,fallMat);m.renderOrder=2;return m;
}
const shafts=[];
function lightShaft(x,z,top,r){ // 天窗的光柱：在光柱裡逐步取樣塵埃，邊緣自然散開，不是一塊發亮的布
  const R0=r*1.55,g=new T.CylinderGeometry(R0,R0,top,28,1,false);g.translate(0,top/2,0);
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:Object.assign({uK:{value:0},uTilt:{value:new T.Vector2()},uC:{value:new T.Vector4(0,0,r,top)}},X),transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 vWP;uniform vec2 uTilt;uniform vec4 uC;void main(){vec3 p=position;p.xz+=uTilt*(uC.w-p.y);vec4 w=modelMatrix*vec4(p,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform float uK,uT;uniform vec2 uTilt;uniform vec4 uC;varying vec3 vWP;'+NOISE+`
    void main(){vec3 ro=cameraPosition,rd=normalize(vWP-cameraPosition);vec2 o=ro.xz-uC.xy-uTilt*(uC.w-ro.y),d=rd.xz+uTilt*rd.y;float R=uC.z*1.55,A=dot(d,d),B=dot(o,d),C=dot(o,o)-R*R,D=B*B-A*C;if(D<=0.||A<1e-6)discard;D=sqrt(D);
     float t0=max(0.,(-B-D)/A),t1=min((-B+D)/A,length(vWP-cameraPosition)),st=(t1-t0)/9.;if(st<=0.)discard;float a=0.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
     for(int i=0;i<9;i++){float t=t0+(float(i)+j)*st;vec3 p=ro+rd*t;vec2 q=o+d*t;float rr=dot(q,q)/(uC.z*uC.z);
      float ray=.35+1.1*n3(vec3(q*1.15,p.y*.03+uT*.03)),dust=.55+.9*n3(vec3(q*.55,p.y*.32-uT*.06));
      a+=exp(-rr*2.3)*ray*dust*smoothstep(-.2,2.4,p.y)*smoothstep(uC.w,uC.w*.72,p.y)*st;}
     a=1.-exp(-a*uK*.055);gl_FragColor=vec4(vec3(1.,.92,.74)*a*a*.62+vec3(1.,.95,.84)*a*.10,1.);
     #include <encodings_fragment>
    }`}));
  m.position.set(x,0,z);m.renderOrder=4;m.userData.shaft=true;shafts.push(m);return m;
}
function glowworms(site,g){ // 洞頂上千點藍綠色微光
  // 依面積撒點（不是依頂點），洞頂平整的地方才不會稀稀落落；成群聚在一起，群與群之間留黑
  const p=g.attributes.position,I=g.index?g.index.array:null,out=[];let s=3;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),N=new T.Vector3(),e=new T.Vector3();
  const M=I?I.length:p.count;for(let i=0;i<M&&out.length<36000;i+=3){A.fromBufferAttribute(p,I?I[i]:i);if(A.z>-82||A.z<-123||A.y<1.6)continue;B.fromBufferAttribute(p,I?I[i+1]:i+1);C.fromBufferAttribute(p,I?I[i+2]:i+2);N.subVectors(B,A).cross(e.subVectors(C,A));const ar=N.length()/2;if(ar<1e-5)continue;N.normalize();if(N.y>-.12)continue;
    const cl=sstep(.28,.68,n3js(A.x*.42,A.z*.42)),want=ar*(9+30*cl)*sstep(-.12,-.5,N.y);let k=Math.floor(want);if(rnd()<want-k)k++;while(k-->0){let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}const h=.05+rnd()*.13;out.push(A.x+(B.x-A.x)*u+(C.x-A.x)*v+N.x*h,A.y+(B.y-A.y)*u+(C.y-A.y)*v+N.y*h,A.z+(B.z-A.z)*u+(C.z-A.z)*v+N.z*h,rnd());}}
  const q=new T.BufferGeometry(),a=new Float32Array(out.length/4*3),b=new Float32Array(out.length/4);for(let i=0;i<b.length;i++){a.set([out[i*4],out[i*4+1],out[i*4+2]],i*3);b[i]=out[i*4+3];}
  q.setAttribute('position',new T.BufferAttribute(a,3));q.setAttribute('aR',new T.BufferAttribute(b,1));
  const m=new T.Points(q,new T.ShaderMaterial({uniforms:Object.assign({uPx:{value:600}},X),transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'attribute float aR;uniform float uT,uPx,uWorm;varying float vA;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float s=.022+.075*aR*aR*aR*aR;gl_PointSize=clamp(s*uPx/max(-v.z,.5),1.7,12.);vA=(.55+.45*sin(uT*(.5+aR)+aR*90.))*(.35+.65*aR)*uWorm*clamp(s*uPx/max(-v.z,.5)*.7,.42,1.);}',
    fragmentShader:'varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)+.35*exp(-d*d*1.6);if(d>1.)discard;gl_FragColor=vec4(vec3(.16,.92,.95)*a*vA*2.8,1.);\n#include <encodings_fragment>\n}'}));
  m.name='Glowworms';m.renderOrder=3;return m;
}
function n3js(x,z){const h=(i,j)=>{const q=Math.sin(i*127.1+j*311.7)*43758.5453;return q-Math.floor(q);},i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j,f=t=>t*t*(3-2*t);return mix(mix(h(i,j),h(i+1,j),f(a)),mix(h(i,j+1),h(i+1,j+1),f(a)),f(b));}
const aurora=(()=>{ // 極光：三道沿弧線飄動的光幕，掛在鏡頭周圍、隨方位淡入
  const grp=new T.Group(),mat=new T.ShaderMaterial({uniforms:{uT:U.uTime,uK:{value:0},uSt:{value:streak}},transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'attribute float aI;uniform float uT;varying vec2 vUv;varying float vI;void main(){vUv=uv;vI=aI;vec3 p=position;float a=uv.x*6.;float wv=sin(a*1.7+uT*.11+aI*2.)*46.+sin(a*4.1-uT*.17+aI)*17.+sin(a*9.+uT*.31)*5.;p.z+=wv;p.x+=cos(a*2.3+uT*.09)*24.;p.y+=sin(a*2.+uT*.07+aI)*22.*uv.y+sin(a*3.1+aI*2.+uT*.05)*26.+sin(a*7.3)*9.;p.z-=pow(abs(uv.x-.5)*2.,2.)*-420.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`uniform float uT,uK;uniform sampler2D uSt;varying vec2 vUv;varying float vI;void main(){float x=vUv.x*7.+vI*1.7;float r=texture2D(uSt,vec2(x*.55+uT*.004,.1+vI*.2)).r,q=texture2D(uSt,vec2(x*1.9-uT*.011,.6)).r,big=texture2D(uSt,vec2(x*.09-uT*.0025,uT*.003+vI*.3)).r;
      float y=vUv.y;float h=.30+.5*r;float low=smoothstep(0.,.045,y);float fall=exp(-y/(h*.42));float ray=mix(.35,1.35,q)*mix(.4,1.2,r);float a=low*fall*ray*smoothstep(.30,.66,big)*smoothstep(0.,.30,vUv.x)*smoothstep(1.,.70,vUv.x);
      vec3 c=mix(vec3(.10,1.,.42),vec3(.16,.75,.85),smoothstep(.05,.32,y));c=mix(c,vec3(.72,.16,.80),smoothstep(.26,.72,y));c+=vec3(.9,.2,.45)*smoothstep(.05,.0,y)*.35;gl_FragColor=vec4(c*a*uK*.62,1.);\n#include <encodings_fragment>\n}`});
  for(let i=0;i<3;i++){const g=new T.PlaneGeometry(2300,340,150,6);g.translate(0,165,0);g.setAttribute('aI',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i),1));const m=new T.Mesh(g,mat);m.position.set([-120,190,40][i],[92,130,175][i],[-620,-760,-900][i]);m.rotation.y=[.12,-.2,.05][i];m.frustumCulled=false;m.renderOrder=-5;grp.add(m);}
  grp.visible=false;S.add(grp);return{grp,mat};})();

/* ---------- 載入與遠近切換 ---------- */
const gltf=(url,ok,bad)=>new T.GLTFLoader().load(PATH+url,ok,undefined,bad);
const net=window.__NET,getJSON=url=>net?net.json(url):fetch(url).then(r=>r.ok?r.json():Promise.reject(Error('擺設')));
const sites=WONDERS.map(w=>{
  const root=new T.Group();root.position.set(w.at[0],0,w.at[1]);const dir=w.turn||1;if(dir<0)root.rotation.y=Math.PI;root.name='Wonder-'+w.id;root.visible=false;S.add(root);
  const near=new T.Group(),far=new T.Group(),fx=new T.Group();near.visible=fx.visible=false;root.add(near,far,fx);
  if(w.loc==='lake')root.userData.lake=root.userData.cave=true;
  return{w,dir,root,near,far,fx,cx:w.at[0]+dir*w.map[0],cz:w.at[1]+dir*w.map[1],half:w.map[2]/2,dist:1e9,st:{},retry:0};
});
const byId=Object.fromEntries(sites.map(s=>[s.w.id,s]));
/* 一處秘境近景用到的岩面貼圖。貼圖沒到齊之前不換上近景，不讓人看到沒有紋理的岩體 */
const skins=(s,far=false)=>[rockMaterial(s.w.kind,s.w,far),...(far?[]:s.real||[])].flatMap(m=>['uA','uN','uB','uM','uC','uO','uG','uH'].map(k=>m.userData.own[k]?.value).filter(Boolean));
const dressed=(s,far=false)=>{const k=far?'farOn':'nearOnce';return s.st[k]||(skins(s,far).every(t=>!!t.image)&&(s.st[k]=1));};
function loadFar(s){if(s.st.far)return;s.st.far=1;gltf(s.w.id+(s.w.single?'_near.glb':'_far.glb'),g=>{g.scene.traverse(m=>{if(m.isMesh){const q=new T.Mesh(dressGeometry(m.geometry),rockMaterial(s.w.kind,s.w,true));q.userData.farRock=true;q.renderOrder=-3;s.far.add(q);}});s.st.farReady=1;s.w.dress?.far?.(s);},()=>{s.st.far=0;s.retry=G.t+8;});}
/* 從地圖四邊往內淹：淹得到的露天水面才是「洞外」。洞裡的天窗也沒有洞頂，但淹不進來，仍算水道 */
function outsideWater(a,N){const out=new Uint8Array(N*N),st=[],go=i=>{if(!out[i]&&a[i*4]>64&&a[i*4+2]>250){out[i]=1;st.push(i);}};
  for(let i=0;i<N;i++){go(i);go(N*(N-1)+i);go(i*N);go(i*N+N-1);}
  while(st.length){const i=st.pop(),x=i%N;if(x)go(i-1);if(x<N-1)go(i+1);if(i>=N)go(i-N);if(i<N*(N-1))go(i+N);}return out;}
function loadMap(s){if(s.st.map)return;s.st.map=1;const im=new Image();let own='';im.onload=()=>{if(own)URL.revokeObjectURL(own);
    const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const d=g.getImageData(0,0,im.width,im.height).data,N=im.height,a=new Uint8Array(N*N*4);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*im.width+x)*4,j=(y*im.width+x+N)*4,k=(y*N+x)*4;a[k]=d[i];a[k+1]=d[i+2];a[k+2]=d[j];a[k+3]=d[i+1];}   // 岸距、天光、洞頂、水深
    s.map={N,a,out:outsideWater(a,N)};const t=s.tex=new T.Texture(im);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;for(const own of[rockMaterial(s.w.kind,s.w).userData.own,rockMaterial(s.w.kind,s.w,true).userData.own]){own.uMap.value=t;own.uMapAt.value.set(s.cx,s.cz,s.dir/s.w.map[2],1);}};
  im.onerror=()=>{s.st.map=0;s.retry=G.t+8;};const src=PATH+s.w.id+'.png';if(net)net.blob(src).then(b=>{im.src=own=URL.createObjectURL(b);},im.onerror);else im.src=src;}
/* 樹蔭：依每棵樹的位置把樹下的岩面與草地壓暗，樹才會「站」在地上 */
function canopyShade(g,A){
  const p=g.attributes.position,q=g.attributes.aCol,C=5,H=new Map();for(let i=0;i<A.length;i+=4){const k=Math.floor(A[i]/C)*8191+Math.floor(A[i+2]/C);let l=H.get(k);if(!l)H.set(k,l=[]);l.push(i);}
  for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v);if(y<.8)continue;const cx=Math.floor(x/C),cz=Math.floor(z/C);let t=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const l=H.get((cx+a)*8191+cz+b);if(l)for(const i of l){const s=A[i+3],dy=y-A[i+1];if(dy<-3||dy>s*.7)continue;const d=((x-A[i])**2+(z-A[i+2])**2)/(s*s*.16);if(d<5)t+=Math.exp(-d)*.62;}}
    if(t>.02){const k=1-Math.min(.62,t);q.setX(v,q.getX(v)*Math.sqrt(k));q.setY(v,q.getY(v)*(1-Math.min(.3,t*.4)));}}
  q.needsUpdate=true;
}
function loadNear(s){if(s.st.near)return;s.st.near=1;const fail=()=>{s.st.near=s.st.nearReady?1:0;s.retry=G.t+8;};
  const dressUp=d=>{
    if(d.trees&&!s.trees){s.trees=plantTrees(s,d.trees);s.root.add(s.trees);}
    if(d.spel&&s.w.id!=='grotto')hangSpel(s,d.spel);   // 海蝕洞不長鐘乳石
    if(d.falls){d.falls.forEach((f,i)=>s.fx.add(waterfall(f,i)));const b=[];for(const f of d.falls){const e=f.p[f.p.length-1];for(let k=0;k<Math.ceil(f.w);k++)b.push([e[0]+e[3]*3,0,e[2]+e[4]*3]);}s.falls=d.falls.map(f=>f.p[f.p.length-1]);s.fx.add(puffs('mist',b,mobile?70:130));s.fx.add(puffs('cloud',[[-66,92,-40],[74,104,-120],[-70,84,60],[50,112,-236],[76,88,40]],mobile?40:70));}
    s.w.dress?.near?.(s,d);
  };
  // 先拿擺設（含可見集合與樹的位置），再切岩壁
  getJSON(PATH+s.w.id+'.json').then(d=>{const first=!s.data;s.data=d;if(first)dressUp(d);
    gltf(s.w.id+'_near.glb',g=>{let geo=null;const real=[];g.scene.traverse(m=>{if(!m.isMesh)return;const q=dressGeometry(m.geometry),k=(m.name+' '+m.parent.name).match(/\b(lime|bed|joint)\b/)?.[1];if(k)real.push([k,q]);else geo=q;});
      if(!geo)return;if(s.treeA&&geo.attributes.aCol)canopyShade(geo,s.treeA);s.near.add(chunks(geo,rockMaterial(s.w.kind,s.w),s.w.id==='cave'?7:5,d.pvs));for(const [k,q]of real)s.near.add(chunks(q,rockMaterial('clad',s.w,false,k),s.w.id==='cave'?7:5,d.pvs));s.real=real.map(r=>rockMaterial('clad',s.w,false,r[0]));
      if(s.w.id==='cave')getJSON(PATH+'cave_out.json').then(o=>outerShell(s,[['near',geo,rockMaterial(s.w.kind,s.w)],...real.map(([k,q])=>[k,q,rockMaterial('clad',s.w,false,k)])],o)).catch(e=>console.warn('溶洞外皮',e.stack||e));
      if(s.w.id==='cave'){s.fx.add(glowworms(s,geo));s.fx.add(lightShaft(28,-151,25,5.0));s.fx.add(lightShaft(-15,-45,16,1.7));}
      s.st.nearReady=1;},fail);
  }).catch(fail);}
/* 火山：火口的煙柱、熔岩入海的白色水氣（都依太陽方向受光）、貼著崖面流下來的熔岩、炸開的火星 */
const plumes=createPlumes(T,{U,X,HAZE,texture:tex}),lava=createLava(T,{U,X,HAZE,texture:tex});
byId.volcano.w.dress={far(s){s.plume=plumes.make({src:[[0,95,0,2],[6,97,4],[-6,96,-4]],n:mobile?26:38,life:46,rise:105,drift:150,r0:9,r1:44,alpha:.62,tint:[.62,.60,.59],heat:1.1,turb:1.2});s.root.add(s.plume);},
  near(s,d){const F=d.lava||[];if(!F.length)return;const end=F.map(f=>{const e=f.p[f.p.length-1];return[e[0],0,e[2],.5+f.w*.5,1];});
    s.steam=[plumes.make({src:end,n:mobile?50:72,life:17,rise:36,drift:34,r0:2.4,r1:15,alpha:.86,heat:1.2,fade:.07}),plumes.make({src:end,n:mobile?56:80,life:6.5,rise:7,drift:7,r0:.7,r1:4.6,alpha:.80,heat:1.6,fade:.05,turb:1.4})];s.steam.forEach(m=>s.fx.add(m));s.fx.add(lava.ribbon(F));s.sparks=lava.sparks(F.filter(f=>f.w>1.5),mobile?90:150);s.fx.add(s.sparks);}};

const palms=createPalms(T,{U,tex,range:()=>tier()==='low'?26:tier()==='mid'?45:75});
/* 溫暖海域的礁盤：每個秘境幾株 */
const REEF={atoll:1500,arch:420,karst:420,grotto:300,basalt:200},corals=createCorals(T,W,{path:PATH,range:()=>tier()==='low'?[4,18]:tier()==='mid'?[7,28]:[10,42]});
function growReef(s){const at=(x,z)=>[s.w.at[0]+s.dir*x,s.w.at[1]+s.dir*z];s.reef=1;s.corals=corals.plant(s,(x,z)=>{const p=at(x,z),v=cell(s,p[0],p[1],3);return v===null?0:v/255*20;},(x,z)=>{const p=at(x,z);return sd(p[0],p[1],s);},REEF[s.w.id]);}
/* 玄武岩洞的洞頂是一根根六角柱的斷面，柱與柱之間難免有細縫：在柱子後面墊一層暗色岩體，縫裡就不會透出天空 */
function sealRoof(s){
  s.seal=1;const st=2,M=s.w.map,n=Math.floor(M[2]*.96/st),P=[],I=[],id=new Map(),x0=M[0]-n*st/2,z0=M[1]-n*st/2,at=(i,j)=>{const x=s.w.at[0]+s.dir*(x0+i*st),z=s.w.at[1]+s.dir*(z0+j*st),h=cell(s,x,z,2),o=cell(s,x,z,1);return h===null||h>235?0:o===null||(o/255)**2>.40?0:h/255*40;},H=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)H.push(at(i,j));const roof=(p,q)=>p>=0&&q>=0&&p<=n&&q<=n&&H[q*(n+1)+p]>0,inn=(i,j)=>[-2,-1,0,1,2].some(a=>roof(i+a,j)&&roof(i+a,j-1)&&roof(i+a,j+1));   // 左右各多墊四公尺，蓋過洞壁上緣
  const vert=(i,j)=>{const k=j*(n+1)+i;if(!id.has(k)){id.set(k,P.length/3);P.push(x0+i*st,16.9,z0+j*st);}return id.get(k);};   // 洞頂柱底約 14 到 16 公尺，墊在上面一點；柱頂遠高於此，從外面看不到
  for(let j=1;j<n;j++)for(let i=1;i<n;i++)if(inn(i,j)&&inn(i+1,j)&&inn(i,j+1)&&inn(i+1,j+1)){const a=vert(i,j),b=vert(i+1,j),c1=vert(i,j+1),d=vert(i+1,j+1);I.push(a,b,c1,b,d,c1);}
  if(!I.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0x040506,side:T.DoubleSide}));m.renderOrder=-1.9;m.name='RoofSeal';s.near.add(m);s.root.updateMatrixWorld(true);
}
/* 近海礁岩：沒有秘境地形，礁盤就在釣點四周的淺水 */
let openReef=null;
function nearReef(){
  const on=G.loc==='sea'&&SPOTS[G.spot]?.id==='reef'&&Math.hypot(G.base.x,G.base.z)<120;
  if(on&&!openReef){const root=new T.Group();root.name='OpenReef';S.add(root);openReef={root,corals:corals.plant({near:root,w:{id:'reef',map:[0,-14,104]}},(x,z)=>2.2+1.2*Math.sin(x*.09+1)*Math.sin(z*.11)+.6*Math.sin(x*.31+z*.23),(x,z)=>Math.hypot(x,z)<3.4||SPOTS[G.spot].yacht&&Math.abs(x)<1.8&&z<4&&z>-4?0:5,760)};}
  if(openReef){openReef.root.visible=on;if(on)openReef.corals?.update(eye,camYawNow,camHalfNow);}
}
let camYawNow=0,camHalfNow=1;
/* 擱淺在礁盤上的古帆船 */
function placeWreck(s,x,y,z,ry,tilt){new T.GLTFLoader().load(PATH+'wreck.glb',g=>{const o=g.scene,h=new T.Group();o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),q=b.getSize(new T.Vector3()),k=b.getCenter(new T.Vector3());o.position.set(-k.x,-b.min.y,-k.z);h.add(o);h.scale.setScalar(27/Math.max(q.x,q.z));h.position.set(x,y,z);h.rotation.set(tilt[0],ry,tilt[1],'YXZ');h.name='Wreck';
    h.traverse(m=>{if(m.isMesh){m.renderOrder=-3;m.castShadow=true;m.receiveShadow=true;const M=m.material;M.envMapIntensity=.55;M.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPw;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPw=(modelMatrix*vec4(transformed,1.)).xyz;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPw;'+NOISE).replace('#include <map_fragment>','#include <map_fragment>\nfloat rot=f3(vPw*1.3);diffuseColor.rgb*=mix(vec3(.62,.60,.56),vec3(1.05),rot);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.060,.022),smoothstep(2.2,.1,vPw.y+rot*1.4)*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.39,.34),smoothstep(.62,.75,f3(vPw*3.1+4.))*smoothstep(3.4,.6,vPw.y)*.6);');sh.uniforms.uNz=X.uNz;};M.customProgramCacheKey=()=>'wreck';}});
    s.near.add(h);s.wreck=h;s.root.updateMatrixWorld(true);W.fishingPhysics.addObject(h,()=>s.nearOn&&W.isSea(),'沉船');});}
/* 環礁的礁岩：位置在 atoll.json（航行圖同一份），石頭是海岸礁灰岩的實地掃描（src/rocks.js） */
function placeRocks(s,list){loadRocks(T,'reef',k=>{const mat=rockSkin(k.material.clone(),'reef',{uniforms:{uHaze:X.uHaze,uHazeK:X.uHazeK},head:HAZE,tail:'if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vRk);'});
    s.rocks=rockField(T,W,s.near,k,list,{material:mat,range:()=>tier()==='low'?[7]:tier()==='mid'?[11]:[16]});s.root.updateMatrixWorld(true);},()=>{s.rocks={update(){}};setTimeout(()=>{s.rocks=null;placeRocks(s,list);},20000);});}   // 下載失敗：先讓玩家進場，過一會兒再試
byId.atoll.w.dress={near(s,d){s.palms=palms.plant(s.near,d.palms);placeWreck(s,-92,-1.9,-122,.55,[.10,.33]);placeRocks(s,d.rocks);}};
byId.karst.w.dress={near(s){placeWreck(s,-104,-2.6,-104,2.2,[-.16,.42]);}};

/* ---------- 航行圖取樣（CPU） ---------- */
let active=null;
function cell(s,x,z,k){const m=s.map;if(!m)return null;const u=(s.dir*(x-s.cx)/s.w.map[2]+.5)*m.N-.5,v=(s.dir*(z-s.cz)/s.w.map[2]+.5)*m.N-.5;if(u<0||v<0||u>=m.N-1||v>=m.N-1)return null;const i=u|0,j=v|0,a=u-i,b=v-j,q=(j*m.N+i)*4+k,d=m.a,n=m.N*4;return (d[q]*(1-a)+d[q+4]*a)*(1-b)+(d[q+n]*(1-a)+d[q+n+4]*a)*b;}
function siteAt(x,z){const sea=W.isSea();for(const s of sites)if((s.w.loc==='sea')===sea&&s.map&&Math.abs(x-s.cx)<s.half&&Math.abs(z-s.cz)<s.half)return s;return null;}
function sd(x,z,s=siteAt(x,z)){if(!s)return 24;const v=cell(s,x,z,0);return v===null?24:v/255*32-8;}
function openSky(x,z){const s=siteAt(x,z);if(!s)return 1;const v=cell(s,x,z,1);return v===null?1:(v/255)*(v/255);}
function ceiling(x,z){const s=siteAt(x,z);if(!s)return 99;const v=cell(s,x,z,2);return v===null||v>250?99:v/255*40;}
function slope(x,z,o){const e=.7,dx=sd(x+e,z)-sd(x-e,z),dz=sd(x,z+e)-sd(x,z-e),l=Math.hypot(dx,dz);o.x=l>1e-4?dx/l:0;o.z=l>1e-4?dz/l:0;return o;}
const gd={x:0,z:0};
/* 船過得去的距離：離岸距離，加上頭頂淨空（低垂的岩簷低於 2.4 公尺就當成牆） */
function room(x,z){const d=sd(x,z),h=ceiling(x,z);return h<4?Math.min(d,(h-2.4)*1.6+1.1):d;}
function roomSlope(x,z,o){const e=.7,dx=room(x+e,z)-room(x-e,z),dz=room(x,z+e)-room(x,z-e),l=Math.hypot(dx,dz);o.x=l>1e-4?dx/l:0;o.z=l>1e-4?dz/l:0;return o;}
/* 船身三點（船頭、船中、船尾）各自離岸，擠出時同時帶動船頭轉開，不會卡在岩縫 */
const HULL={yacht:[[-2.4,1.0],[-.2,1.25],[2.2,1.1]],skiff:[[-1.75,.62],[0,.95],[1.5,.8]]};
function pushHull(base,head,yacht){
  if(!siteAt(base.x,base.z))return{hit:0,turn:0};let hit=0,turn=0;const pts=HULL[yacht?'yacht':'skiff'];
  for(let k=0;k<4;k++){let worst=0;for(const [along,r]of pts){const s=Math.sin(head+turn),q=Math.cos(head+turn),x=base.x+s*along,z=base.z+q*along,d=room(x,z)-r;if(d<0){roomSlope(x,z,gd);const m=Math.min(-d,.9);base.x+=gd.x*m;base.z+=gd.z*m;turn+=clamp((gd.x*q-gd.z*s)*along*m*.045,-.03,.03);worst=Math.max(worst,-d);}}
    if(!worst)break;hit=Math.max(hit,worst);}
  return{hit,turn};
}
/* 湖岸邊界：溶洞裡的水道（含天窗底下、貼著岩壁）算可航行區；洞後面的山谷不算 */
function outside(s,x,z){const m=s.map,i=Math.round((s.dir*(x-s.cx)/s.w.map[2]+.5)*m.N-.5),j=Math.round((s.dir*(z-s.cz)/s.w.map[2]+.5)*m.N-.5);return i<0||j<0||i>=m.N||j>=m.N||m.out[j*m.N+i]===1;}
function navigable(x,z){const s=siteAt(x,z);if(!s||s.w.loc!=='lake')return false;return sd(x,z,s)>0&&(z>s.w.at[1]+6||!outside(s,x,z));}
/* 拋竿與搏魚：落點、魚的位置都要留在水裡 */
function keepWet(from,p,m=.9){if(!siteAt(p.x,p.z)&&!siteAt(from.x,from.z))return p;const dx=p.x-from.x,dz=p.z-from.z,L=Math.hypot(dx,dz)||1;let ok=0;for(let t=0;t<=L;t+=.5){if(sd(from.x+dx*t/L,from.z+dz*t/L)<m)break;ok=t;}if(ok<L-.5){if(ok<1.8){slope(from.x,from.z,gd);p.x=from.x+gd.x*1.7;p.z=from.z+gd.z*1.7;return p;}   // 幾乎貼著岩壁：改落在朝開闊水域那一側
  ok-=.2;p.x=from.x+dx*ok/L;p.z=from.z+dz*ok/L;}return p;}
/* 第三人稱鏡頭：沿著鏡頭臂往外走，碰到岩壁或洞頂就停 */
function reach(a,b){if(!siteAt(a.x,a.z)&&!siteAt(b.x,b.z))return 1;const n=14;for(let i=1;i<=n;i++){const t=i/n,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t),z=mix(a.z,b.z,t);if(sd(x,z)<.7||y>ceiling(x,z)-.75)return Math.max(.16,(i-1)/n);}return 1;}

/* ---------- 洞穴光線：太陽、天光、環境貼圖依頭頂開口衰減，眼睛會慢慢適應黑暗 ---------- */
let shade=1,adapt=1,caveEnv=null;
function buildCaveEnv(){const s=new T.Scene();s.add(new T.Mesh(new T.SphereGeometry(5,24,16),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 v;void main(){vec3 d=normalize(v);float a=smoothstep(.2,.95,d.z);vec3 c=mix(vec3(.030,.028,.026),vec3(.055,.048,.040),smoothstep(-.4,.9,d.y));c+=vec3(.35,.42,.48)*pow(a,6.);c+=vec3(.012,.035,.038)*smoothstep(0.,-.7,d.y);gl_FragColor=vec4(c,1.);\n#include <encodings_fragment>\n}'})));const p=new T.PMREMGenerator(R);const rt=p.fromScene(s,.03);p.dispose();return rt.texture;}
const saved={};
W.setCover({begin(){
    saved.on=shade<.985;if(!saved.on)return;
    Object.assign(saved,{sun:W.sunLight.intensity,hemi:W.hemi.intensity,exp:R.toneMappingExposure,ue:U.uExpo.value,env:S.environment});
    W.sunLight.intensity*=sstep(.25,.8,shade);W.hemi.intensity*=.10+.90*shade;R.toneMappingExposure*=adapt;U.uExpo.value*=adapt;
    if(shade<.42&&S.environment)S.environment=caveEnv||(caveEnv=buildCaveEnv());
  },end(){if(!saved.on)return;W.sunLight.intensity=saved.sun;W.hemi.intensity=saved.hemi;R.toneMappingExposure=saved.exp;U.uExpo.value=saved.ue;S.environment=saved.env;saved.on=false;}});

/* ---------- 每幀 ---------- */
const ge=new T.Vector3(),gd3=new T.Vector3(),gd4=new T.Vector3();
let slowT=0,lampK=0,ringT=1,dusk=0,glowSaid=false;
const visTier=()=>window.__gfxStatus?.level??7;
function update(dt,t){
  const sea=W.isSea(),ice=G.loc==='ice',on=!ice&&G.state!=='home';
  W.camera.getWorldPosition(eye);const fly=api.view,bx=fly?fly.x:G.base.x,bz=fly?fly.z:G.base.z;drawHaze(t);
  X.uHazeK.value=(sea?.00104:.00062)+U.uFogDen.value*(sea?.040:.16)+Math.max(0,U.uMist.value-.5)*.0010+U.uRain.value*.0016;
  slowT-=dt;const scan=slowT<=0;if(scan)slowT=.35;
  W.camera.getWorldDirection(gd3);const camYaw=Math.atan2(-gd3.x,-gd3.z),pitch=Math.abs(gd3.y),camHalf=pitch>.72?3:Math.atan(Math.tan(W.camera.fov*Math.PI/360)*W.camera.aspect)/Math.max(.35,1-pitch*1.1);
  let best=null,bd=1e9;
  if(scan)sites.sort((a,b)=>a.dist-b.dist);   // 近的先下載
  for(const s of sites){
    const here=on&&(s.w.loc==='sea')===sea;s.root.visible=!!(here&&(s.st.farReady&&dressed(s,true)||s.st.nearReady&&dressed(s)));if(!here)continue;
    if(sea&&s.dist>1150&&s.dist<1e8)s.root.visible=false;   // 已經完全融進海霧，不必再畫
    const dx=Math.max(0,Math.abs(bx-s.cx)-s.half*.72),dz=Math.max(0,Math.abs(bz-s.cz)-s.half*.72);s.dist=Math.hypot(dx,dz);if(s.dist<bd){bd=s.dist;best=s;}
    if(scan&&t>s.retry){loadFar(s);if(s.dist<430||s.w.id==='volcano')loadMap(s);if(s.dist<300||G.autoSail===s.w.id)loadNear(s);}
    const at=s.w.nearAt||215,wantNear=s.st.nearReady&&dressed(s)&&s.dist<(s.nearOn?at*1.16:at)*(tier()==='low'?.75:1);s.nearOn=wantNear;
    s.near.visible=wantNear;s.far.visible=!!s.st.farReady&&!wantNear;s.fx.visible=!!s.data&&s.dist<520;
    if(s.trees)s.grove.update(ge.set(s.dir*(eye.x-s.w.at[0]),eye.y,s.dir*(eye.z-s.w.at[1])),camYaw+(s.dir<0?Math.PI:0),camHalf,(tier()==='low'?.4:tier()==='mid'?.72:1)*(s.dist>260?.6:1),s.dist<900,(s.w.kind==='cave'||s.w.kind==='grotto')&&s.dist<30&&shade<.7?46:1e9);   // 進了洞，只剩洞口與天窗邊的樹看得到
    if(s.nearOn&&s.data?.pvs)visibleSet(s,s.dir*(eye.x-s.w.at[0]),s.dir*(eye.z-s.w.at[1]));
    if(!s.nearOn&&s.w.id==='cave')s.fx.visible=false;
  }
  // 海面：把最近那個秘境的航行圖交給水面著色器
  const pick=best&&best.map&&bd<120?best:null;
  if(pick!==active){if(WU.uIsle.value.w<.02||!active){active=pick;if(pick){WU.uIsleTex.value=pick.tex;WU.uIsle.value.set(pick.cx,pick.cz,pick.dir/pick.w.map[2],WU.uIsle.value.w);WU.uIsleBed.value.set(...pick.w.bed);WU.uIsleGlow.value.set(...(pick.w.glow||[0,0,0]));}}}
  {const v=WU.uIsle.value,want=active&&active===pick?1:0;v.w+=(want-v.w)*Math.min(1,dt*2.2);if(want&&v.w>.995)v.w=1;if(!want&&v.w<.02){v.w=0;if(!pick)active=null;}}
  if(active?.w.water&&sea){const k=Math.min(1,dt*.7)*(bd<60?1:.2);U.uSeaCol.value.lerp(tv.set(...active.w.water),k);}
  if(active?.w.glow)WU.uIsleGlow.value.set(...active.w.glow).multiplyScalar(active.w.id==='grotto'?.12+.95*clamp(U.uLightK.value*(.35+.65*U.uSunVis.value),0,1):.16+.8*U.uNight.value);
  // 避風與洞內平靜
  const sky=openSky(bx,bz),near=active?sstep(140,0,bd):0,sh=active?Math.max((active.w.calm||.12)*near,sstep(.7,.2,sky)):0;W.setShelter(sh);
  const eyeSky=openSky(eye.x,eye.z);X.uEyeOut.value=sstep(.25,.85,eyeSky);shade+=(Math.min(1,.5*(sky+eyeSky)/.82)-shade)*Math.min(1,dt*1.7);adapt+=((1+1.25*(1-sstep(0,.5,shade)))-adapt)*Math.min(1,dt*.8);
  if(sky>.97&&shade>.97)shade=1;
  W.caveDark=1-sstep(.30,.86,shade);
  const boat=G.loc==='sea'||SPOTS[G.spot]?.kayak;const lz=(bz-byId.cave.w.at[1]),grotto=!sea&&byId.cave.nearOn&&shade<.4&&lz<-80&&lz>-124;   // 螢火蟲洞段：把船燈關掉，眼睛適應後洞頂才亮起來
  if(grotto&&!glowSaid){glowSaid=true;c.toast?.(fly?'等眼睛適應黑暗，洞頂亮起一片藍光…':'船燈熄了。抬頭看，洞頂亮起一片藍光…','good',3800);}else if(!byId.cave.nearOn)glowSaid=false;
  dusk+=((grotto?1:0)-dusk)*Math.min(1,dt*.7);lampK+=((boat?Math.max(W.caveDark,U.uNight.value*.65)*(1-.93*dusk):0)-lampK)*Math.min(1,dt*1.2);
  {const s=Math.sin(G.head),q=Math.cos(G.head),f=sea?-1.2:-1.4;WU.uLamp.value.set(bx+s*f,sea?2.15:1.35,bz+q*f,lampK*(sea?1.25:1.0));}
  /* 由近到遠畫：近處岩壁先寫深度，後面被擋住的岩壁、樹就不必再算光影。船（-2）最近，所以排在岩壁前面 */
  if(scan)for(const s of sites){if(!s.root.visible)continue;const o=s.w.at,D=s.dir,ord=m=>{const b=m.geometry?.boundingSphere;if(!b)return;const x=o[0]+D*b.center.x-eye.x,y=b.center.y-eye.y,z=o[1]+D*b.center.z-eye.z;m.renderOrder=-1.95+Math.min(900,Math.max(0,Math.hypot(x,y,z)-b.radius*.8))*2e-4;};
    for(const g of s.near.children)if(g.isGroup)for(const m of g.children)ord(m);else if(g.isMesh)ord(g);if(s.grove){const q=s.grove.sets;for(const k in q)q[k].m.renderOrder=-1.95+[8,34,80][+k[1]]*2e-4;s.trees.renderOrder=-1.95+.034;}s.far.traverse(m=>{if(m.isMesh)m.renderOrder=-1.95+Math.min(900,s.dist)*2e-4;});}
  camYawNow=camYaw;camHalfNow=camHalf;nearReef();
  if(byId.basalt.nearOn&&byId.basalt.map&&!byId.basalt.seal)sealRoof(byId.basalt);
  {const v=byId.volcano;if(v.root.visible){const D=v.dir,w=U.uWind.value,k=.35+.75*Math.min(1.4,w.z);ge.set(D*(eye.x-v.w.at[0]),eye.y,D*(eye.z-v.w.at[1]));gd4.set(D*gd3.x,gd3.y,D*gd3.z);if(v.plume)v.plume.userData.step(t,ge,gd4,D*w.x*k,D*w.y*k);if(v.steam&&v.fx.visible)for(const m of v.steam)m.userData.step(t+500,ge,gd4,D*w.x*k,D*w.y*k);}}
  for(const s of sites)if(s.nearOn){if(!s.reef&&s.map&&REEF[s.w.id])growReef(s);if(s.corals)s.corals.update(ge.set(s.dir*(eye.x-s.w.at[0]),eye.y,s.dir*(eye.z-s.w.at[1])),camYaw+(s.dir<0?Math.PI:0),camHalf);if(s.rocks)s.rocks.update(ge.set(s.dir*(eye.x-s.w.at[0]),eye.y,s.dir*(eye.z-s.w.at[1])),camYaw+(s.dir<0?Math.PI:0),camHalf);}
  if(scan)for(const s of sites)if(s.nearOn&&s.palms)s.palms.update(ge.set(s.dir*(eye.x-s.w.at[0]),eye.y,s.dir*(eye.z-s.w.at[1])));
  if(scan)for(const s of sites)if(s.nearOn&&s.spel){const hd=tier()==='low'?5:tier()==='mid'?8:12;for(const m of s.spel){const q=m.userData.spel;if(!q.lo)continue;const x=s.w.at[0]+s.dir*q.c.x,z=s.w.at[1]+s.dir*q.c.z,d=Math.hypot(x-eye.x,z-eye.z)-q.r*.6;const g=d<hd?q.hi:q.lo;if(m.geometry!==g)m.geometry=g;}}
  W.caveDeep=byId.cave.nearOn&&shade<.12&&sky<.06;
  // 離開很遠的秘境：貼圖從顯示卡釋放，回來時自動重新上傳
  if(scan)for(const s of sites)if(s.st.nearReady){if(s.dist<300)s.live=true;else if(s.live&&s.dist>520){s.live=false;const use=new Set();for(const q of sites)if(q!==s&&q.live)skins(q).forEach(t=>use.add(t));for(const t of skins(s))if(!use.has(t))t.dispose();}}
  X.uWorm.value=byId.cave.nearOn?.35+1.25*dusk:0;
  // 天窗光柱
  if(byId.cave.nearOn){const d=U.uSunDir.value,k=U.uSunVis.value*sstep(.12,.55,d.y)*(1-U.uRain.value*.8)+.10*U.uLightK.value;for(const m of shafts){m.material.uniforms.uK.value=k;m.material.uniforms.uC.value.set(m.getWorldPosition(gd3).x,gd3.z,m.material.uniforms.uC.value.z,m.material.uniforms.uC.value.w);m.material.uniforms.uTilt.value.set(clamp(d.x/Math.max(d.y,.45),-.7,.7)*.35,clamp(d.z/Math.max(d.y,.45),-.7,.7)*.35);}}
  for(const s of sites)for(const m of s.fx.children)if(m.isPoints&&m.material.uniforms.uPx)m.material.uniforms.uPx.value=R.domElement.height*.9;
  // 極光只在北方冰洋的晴夜
  {const s=byId.berg,near=on&&sea?sstep(900,260,s.dist):0,k=near*sstep(.55,1,U.uNight.value)*(1-sstep(.3,.8,U.uCloud.value-.35))*(1-U.uRain.value);aurora.mat.uniforms.uK.value+=(k-aurora.mat.uniforms.uK.value)*Math.min(1,dt*.5);aurora.grp.visible=aurora.mat.uniforms.uK.value>.01;aurora.grp.position.set(eye.x,0,eye.z);X.uTideGlow.value.set(.02,.10,.06).multiplyScalar(aurora.mat.uniforms.uK.value*(s.dist<200?1:0));}
  // 藍眼淚：溫暖海域的無月或多雲夜晚
  {const warm=on&&sea?(byId.berg.dist<500||byId.fjord.dist<200?0:1):0;const k=warm*sstep(.7,1,U.uNight.value)*(1-.55*(U.uMoonK?.value||0));WU.uGlowTide.value+=(k*.85-WU.uGlowTide.value)*Math.min(1,dt*.5);}
  // 洞頂滴水、瀑布落點的漣漪
  ringT-=dt;if(ringT<=0&&active){ringT=.35+Math.random()*1.1;if(sky<.35){const a=Math.random()*6.28,r=2+Math.random()*9,x=bx+Math.cos(a)*r,z=bz+Math.sin(a)*r;if(sd(x,z)>.4){W.addRipple(x,z,.22);c.drop?.(clamp(1-r/12,.1,1),x,z);}}}
}
/* 倒影用簡化地形；在洞裡必須用近景，否則洞壁不會映在水上 */
W.onReflection=on=>{for(const s of sites){if(!s.nearOn)continue;
    // 水面倒影本來就被波紋打散：鐘乳石、樹用最精簡的一級
    if(s.spel)for(const m of s.spel){const q=m.userData.spel;if(!q.lo)continue;if(on){q.was=m.geometry;m.geometry=q.lo;}else if(q.was){m.geometry=q.was;q.was=null;}}
    s.grove?.reflect(on);if(!s.st.farReady)continue;if(shade<.9||(s.w.kind==='cave'||s.w.kind==='grotto')&&s.dist<46)continue;   // 洞口前要用近景倒影，遠景沒有洞內，會透出山頂的樹
    s.near.visible=!on;s.far.visible=on;}};
const api={update,plumes,sites,byId,sd,room,ceiling,openSky,slope,siteAt,pushHull,navigable,keepWet,reach,active:()=>active,shade:()=>shade,rockMaterial,tex,HAZE,NOISE,TRI,X,puffs,plantArrays,tier,treeMaterial,loadFar,loadNear,loadMap,
  drawHaze,ready:s=>!!(s.st.nearReady&&s.map&&s.data&&(!s.data.rocks||s.rocks)&&dressed(s)),
  /* 直接前往某個秘境：地形、航行圖、岩壁貼圖都到了才算抵達 */
  arrived(id){const s=byId[id];if(!s)return true;if(!s.st.near||!s.st.map||!s.st.far){loadFar(s);loadMap(s);loadNear(s);}
    return api.ready(s);},
  /* 算不算「到了」：進入範圍，或就在入口航標旁。發現、海域名稱都用這一條 */
  at:(s,x=G.base.x,z=G.base.z)=>s.dist<30||Math.hypot(s.w.at[0]+s.dir*s.w.view[0]-x,s.w.at[1]+s.dir*s.w.view[1]-z)<48,
  farFiles:()=>WONDERS.filter(w=>w.loc==='sea').map(w=>PATH+w.id+(w.single?'_near.glb':'_far.glb')),
  /* 眼前的目的地：素材排隊時優先 */
  focus:()=>G.autoSail||(sites.reduce((a,s)=>s.dist<(a?a.dist:380)?s:a,null)?.w.id??null),
  near:()=>sites.filter(s=>s.root.visible).sort((a,b)=>a.dist-b.dist)[0]||null,view:null};
return api;
}
