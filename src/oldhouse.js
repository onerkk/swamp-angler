/* ===== 守湖人家的屋內 =====
   六○、七○年代的台灣老家：磨石子地、漆色牆裙、石灰牆、木窗鐵花、紅磚灶、藍染門簾。幾何與光由 tools/house 產生。
   六組光（天光、午後陽光的反彈、吊燈、灶火、魚缸、壁燈）各自用光線追蹤算好，這裡依時辰與開關燈混合，所以整間屋子不需要即時燈光與陰影。
   小屋原本的場景（擺放、互動、升級、烤魚、水族箱）照舊；這個模組只換掉房子本身、家具的材質與光。 */
const HOUSE_MODELS={sofa_02:'sofa',sofa_03:'luohan',Ottoman_01:'footstool',throw_pillows_01:'pillows',wooden_bookshelf_worn:'shelf',vintage_cabinet_01:'cabinet',treasure_chest:'chest',coffee_table_round_01:'table',lantern_chandelier_01:'lamp',industrial_wall_lamp:'walllamp',side_table_01:'stool',book_encyclopedia_set_01:'notes',
  potted_plant_01:'plant',wicker_basket_01:'basket',nettle_plant:'nettle',planter_box_01:'planter1',planter_box_02:'planter2',pot_enamel_01:'enamel'};
/* 舊檔名 → 新家具。小屋的程式仍用舊名字要模型，擺放、互動都不用改 */
function houseModel(file){const m=/^models\/home\/(\w+)\.glb$/.exec(file);return m&&HOUSE_MODELS[m[1]]?'models/house/'+HOUSE_MODELS[m[1]]+'.glb':file;}
/* 進門一定會用到的檔案：在村裡閒著時先存進手機，推開門就到 */
function houseFiles(){const t='atlas atlas_n dado dado_n decor leather oldwood plaster plaster_n rose rush terra2 terrazzo tile'.split(' ').map(n=>'tex/'+n+'.webp'),l='sky sun lamp fire tank wall'.split(' ').map(n=>'lm_'+n+'.webp');
  return['house.glb','house.json',...l,'age.webp','pane.webp',...t,...new Set(Object.values(HOUSE_MODELS))].map(f=>'models/house/'+(/\./.test(f)?f:f+'.glb'));}
/* 一天裡窗外的天光（線性）：時刻, r, g, b */
const HOUSE_SKY=[[0,.018,.028,.052],[4.7,.018,.028,.052],[5.6,.22,.27,.40],[6.6,.92,.82,.78],[8.5,1.62,1.62,1.60],[12,2.05,2.12,2.20],[15,1.92,1.92,1.86],[16.8,1.55,1.32,1.04],[18,.86,.54,.40],[18.8,.24,.21,.30],[19.8,.026,.038,.068],[24,.018,.028,.052]];
function houseSky(h){h=((h%24)+24)%24;let i=1;while(HOUSE_SKY[i][0]<h)i++;const a=HOUSE_SKY[i-1],b=HOUSE_SKY[i],k=(h-a[0])/(b[0]-a[0]);return[1,2,3].map(j=>a[j]+(b[j]-a[j])*k);}
/* 陽光從西窗照進來：下午一點半到日落。回傳行進方向與強度 */
function houseSun(h){const k=(h-13.4)/(18.1-13.4);if(k<=0||k>=1)return{d:[.8,-.6,0],i:0,warm:0};const el=(62-58*k)*Math.PI/180,az=(.46-1.02*k),c=Math.cos(el);return{d:[c*Math.cos(az),-Math.sin(el),c*Math.sin(az)],i:Math.min(1,k/.07)*Math.min(1,(1-k)/.10),warm:Math.max(0,(k-.45)/.55)};}
/* 光探針：房間裡每一點、每個方向、六組光的亮度 */
function houseProbe(j,decode){
  const {x,y,z}=j.probe,raw=decode(j.probe.d),ny=y.length,nz=z.length,L=new Float32Array(raw.length),[m,k]=j.k;for(let i=0;i<raw.length;i++)L[i]=m*(Math.pow(2,raw[i]/255*k)-1);
  const cell=(a,v)=>{let i=0;while(i<a.length-2&&v>a[i+1])i++;return[i,Math.max(0,Math.min(1,(v-a[i])/(a[i+1]-a[i])))];},out=new Float32Array(6);
  return(px,py,pz,nx,ny_,nz_)=>{const[ix,fx]=cell(x,px),[iy,fy]=cell(y,py),[iz,fz]=cell(z,pz),ax=nx>=0?0:1,ay=ny_>=0?2:3,az=nz_>=0?4:5,wx=nx*nx,wy=ny_*ny_,wz=nz_*nz_;out.fill(0);
    for(let c=0;c<8;c++){const a=c&1,b=c>>1&1,d=c>>2,w=(a?fx:1-fx)*(b?fy:1-fy)*(d?fz:1-fz);if(!w)continue;const o=(((ix+a)*ny+iy+b)*nz+iz+d)*36;for(let g=0;g<6;g++)out[g]+=w*(wx*L[o+ax*6+g]+wy*L[o+ay*6+g]+wz*L[o+az*6+g]);}
    return out;};
}
function createOldHouse(W,c){
'use strict';
const T=THREE,R=W.renderer,DIR='models/house/',V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),GL2=R.capabilities.isWebGL2,LG=10.96578;
const U={uSky:{value:V()},uSunB:{value:V()},uLamp:{value:V()},uFire:{value:V()},uTank:{value:V()},uWall:{value:V()},uSunC:{value:V()},uSunD:{value:V(.8,-.6,0)},uPane:{value:null},uCube:{value:null},uCubeOn:{value:0},uCubeP:{value:V(.2,1.25,-.5)},uT:{value:0},uWind:{value:.3},
  uViewA:{value:null},uViewB:{value:null},uViewK:{value:0},uViewL:{value:1},uMir:{value:null},uMirM:{value:new T.Matrix4()},uMirOn:{value:0},uLmA:{value:null},uLmB:{value:null},uAge:{value:null},uFrost:{value:null},uGlowC:{value:V()},uGlowW:{value:V()},uRain:{value:0},uEye:{value:V()}};
/* 這一版引擎不會替基本材質更新 cameraPosition：每次要畫之前自己記下是哪一台鏡頭（倒影、環境、畫面各是一台） */
const eye=(r,s,k)=>{U.uEye.value.setFromMatrixPosition(k.matrixWorld);};
const owned=[],tl=new T.TextureLoader();let coming=0;
function tex(f,o={}){coming++;const got=()=>{coming--;},t=tl.load(f,got,undefined,got);t.wrapS=t.wrapT=o.clamp?T.ClampToEdgeWrapping:T.RepeatWrapping;if(o.srgb!==false)t.encoding=T.sRGBEncoding;t.anisotropy=o.an||4;owned.push(t);return t;}
/* ---------- 著色器 ---------- */
const HEAD=`
uniform vec3 uSky,uSunB,uLamp,uFire,uTank,uWall,uSunC,uSunD,uCubeP;uniform samplerCube uCube;uniform sampler2D uPane;uniform float uCubeOn,uT;uniform vec3 uEye;
varying vec3 vWP,vWN;varying vec3 vL0,vL1;
vec3 hDec(vec3 v){return .004*(exp2(v*${LG})-1.);}
/* 畫面的 ACES 曲線反推回來：倒影裡的窗才會亮得像窗 */
vec3 hUn(vec3 c){c=clamp(c,0.,.985);c*=c*(c*.305306011+.682171111)+.012522878;vec3 a=1.-.983729*c,b=.0245786-.4329510*c,e=.000090537+.238081*c;return .6*(sqrt(b*b+4.*a*e)-b)/(2.*a);}
float hBox(vec3 o,vec3 d,vec3 lo,vec3 hi){vec3 a=(lo-o)/d,b=(hi-o)/d,n=min(a,b),f=max(a,b);float s=max(max(n.x,n.y),n.z),e=min(min(f.x,f.y),f.z);return s>.03&&s<e?1.-smoothstep(0.,.055,e-s):1.;}
/* 逆著陽光走回窗面：照到窗櫺、鐵花的地方就是影子，離窗愈遠邊愈軟 */
float hSun(vec3 p){float t=(p.x+4.4)/uSunD.x;vec3 q=p-uSunD*t;vec2 w=vec2((1.36-q.z)/1.72,(q.y-.94)/1.22);if(w.x<0.||w.x>1.||w.y<0.||w.y>1.)return 0.;
  vec3 d=-uSunD+vec3(1e-4);float o=hBox(p,d,vec3(-2.34,.0,-.68),vec3(-1.52,.56,1.18))*hBox(p,d,vec3(-2.34,.40,-.62),vec3(-2.10,.88,1.12))*hBox(p,d,vec3(-.94,.42,-.99),vec3(.14,.47,.09))*hBox(p,d,vec3(-4.15,0.,-1.48),vec3(-3.70,1.9,-.22));
  float l=log2(max(1.,t*.0093*298.));return o*${GL2?'texture2DLodEXT(uPane,w,l)':'texture2D(uPane,w,l)'}.r;}
vec3 hRoom(vec3 p,vec3 r,float rough){vec3 a=(vec3(4.4,2.9,2.8)-p)/r,b=(vec3(-4.4,0.,-4.2)-p)/r,m=max(a,b);vec3 d=p+r*min(min(m.x,m.y),m.z)-uCubeP;return hUn(${GL2?'textureCubeLodEXT(uCube,d,rough*6.)':'textureCube(uCube,d,rough*4.)'}.rgb)*uCubeOn;}
float hRel(vec3 L,vec3 n,vec3 g){return max(.12,1.+.85*(dot(n,L)-dot(g,L)));}
vec3 hLight(vec3 A,vec3 B,vec3 n,vec3 g){
#ifdef H_N
  vec3 s=normalize(vec3(-4.5,1.6,.5)-vWP),l=normalize(vec3(0.,2.1,-1.6)-vWP),f=normalize(vec3(3.9,.45,.5)-vWP),t=normalize(vec3(0.,1.2,-3.4)-vWP);
  return A.x*uSky*hRel(s,n,g)+A.y*uSunB+A.z*uLamp*hRel(l,n,g)+B.x*uFire*hRel(f,n,g)+B.y*uTank*hRel(t,n,g)+B.z*uWall;
#else
  return A.x*uSky+A.y*uSunB+A.z*uLamp+B.x*uFire+B.y*uTank+B.z*uWall;
#endif
}
`;
/* o：map、n 法線、orm、gloss 光滑、spec、metal、lm 光照貼圖、coat 漆與底色、body 額外片段、sway、emit、side、alpha */
let serial=0;
function mat(key,o){
  const m=new T.MeshBasicMaterial({map:o.map||null,vertexColors:o.vc!==false,color:o.color||new T.Color(1.4,1.4,1.4),side:o.side||T.FrontSide,transparent:!!o.transparent,alphaTest:o.alphaTest||0,opacity:o.opacity==null?1:o.opacity,depthWrite:o.depthWrite!==false});if(o.glass){m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.depthWrite=false;}m.name='house-'+key;m.userData.house=key;
  const own=Object.assign({uGloss:{value:o.gloss==null?.35:o.gloss},uSpec:{value:o.spec==null?.04:o.spec},uMetal:{value:o.metal||0},uN:{value:o.n||null},uNk:{value:o.nk||1},uOrm:{value:o.orm||null}},o.u||{});m.userData.own=own;
  const def=(o.n?'#define H_N\n':'')+(o.lm?'#define H_LM\n':'')+(o.orm?'#define H_ORM\n':'')+(o.ra?'#define H_RA\n':'');
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,own);
    sh.vertexShader=def+'varying vec3 vWP,vWN;varying vec3 vL0,vL1;uniform float uT,uWind;\n'+(o.lm?'attribute vec2 uv2;varying vec2 vLm;\n':'attribute vec3 aL0,aL1;\n')+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 hNm=normal;\n'+(o.sway||'')+'\n#ifdef USE_INSTANCING\nmat4 hM=modelMatrix*instanceMatrix;\n#else\nmat4 hM=modelMatrix;\n#endif\nvWP=(hM*vec4(transformed,1.)).xyz;vWN=mat3(hM)*hNm;\n'+(o.lm?'vLm=uv2;':'vL0=aL0;vL1=aL1;'));
    if(!/USE_UV\b/.test(sh.vertexShader.slice(0,400))&&!o.map)sh.vertexShader='#define USE_UV\n'+sh.vertexShader;
    let f=sh.fragmentShader;if(!o.map)f='#define USE_UV\n'+f;
    f=def+HEAD+(o.lm?'varying vec2 vLm;uniform sampler2D uLmA,uLmB,uAge;\n':'')+'uniform float uGloss,uSpec,uMetal,uNk;uniform sampler2D uN,uOrm;\n'+(o.head||'')+f;
    f=f.replace('#include <color_fragment>',(o.pre||'')+(o.vc===false?'':'\n#ifdef USE_COLOR_ALPHA\nvec4 hC=vColor;\n#else\nvec4 hC=vec4(vColor,1.);\n#endif\n')+(o.coat||(o.vc===false?'':'diffuseColor.rgb*=hC.rgb;\n')));
    f=f.replace(/vec3 outgoingLight = reflectedLight\.indirectDiffuse;/,`
      float gloss=uGloss,metal=uMetal;
      #ifdef H_ORM
      {vec3 q=texture2D(uOrm,vUv).rgb;gloss=1.-q.g*uGloss;metal=q.b*uMetal;}
      #endif
      #ifdef H_RA
      gloss=1.-clamp((texelA-.3)/.7,0.,1.);
      #endif
      vec3 g=normalize(vWN)*(gl_FrontFacing?1.:-1.),n=g;
      #ifdef H_N
      {vec3 dp1=dFdx(vWP),dp2=dFdy(vWP);vec2 du1=dFdx(vUv),du2=dFdy(vUv);vec3 p2=cross(dp2,g),p1=cross(g,dp1),t=p2*du1.x+p1*du2.x,b=p2*du1.y+p1*du2.y;float iv=inversesqrt(max(max(dot(t,t),dot(b,b)),1e-20));vec3 k=texture2D(uN,vUv).xyz*2.-1.;k.xy*=uNk;n=normalize(t*iv*k.x+b*iv*k.y+g*k.z);}
      #endif
      #ifdef H_LM
      vec3 LA=hDec(texture2D(uLmA,vLm).rgb),LB=hDec(texture2D(uLmB,vLm).rgb);
      #else
      vec3 LA=hDec(vL0),LB=hDec(vL1);
      #endif
      vec3 E=hLight(LA,LB,n,g);if(uSunC.x>.001){float d=max(0.,-dot(n,uSunD));if(d>0.)E+=uSunC*d*hSun(vWP);}
      vec3 al=diffuseColor.rgb,vd=normalize(uEye-vWP);float nv=clamp(dot(n,vd),0.,1.),lE=dot(E,vec3(.3333));vec3 F0=mix(vec3(uSpec),al,metal);
      vec3 F=F0+(max(vec3(gloss),F0)-F0)*pow(1.-nv,5.);vec3 S=hRoom(vWP,reflect(-vd,n),1.-gloss)*F*clamp(lE*5.,0.,1.)*mix(.35,1.,gloss);
      ${o.spec0?'S*=0.;':''}
      vec3 outgoingLight=al*(1.-metal)*E+S;
      ${o.body||''}`);
    if(o.ra)f=f.replace('#include <map_fragment>','float texelA=1.;\n#ifdef USE_MAP\nvec4 texelColor=texture2D(map,vUv);texelA=texelColor.a;texelColor.a=1.;texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;\n#endif');
    if(o.mapf)f=f.replace('#include <map_fragment>',o.mapf);
    sh.fragmentShader=f;
  };
  m.customProgramCacheKey=()=>'house|'+key+(GL2?'2':'1');m.extensions={derivatives:true,shaderTextureLOD:true};return m;
}
/* ---------- 材質 ---------- */
let M=null,PR=null,setG=null,fan=null,json=null,optG=null,wideG=null;const VT='models/village/tex/';
function materials(){
  const t=(n,o)=>tex(DIR+'tex/'+n+'.webp',o),v=(n,o)=>tex(VT+n+'.webp',o),L={srgb:false},decor=t('decor',{clamp:true,an:8}),atlas=t('atlas',{clamp:true}),atlasN=t('atlas_n',{clamp:true,srgb:false}),rose=t('rose'),oldwood=t('oldwood'),leather=t('leather'),terra2=t('terra2',{an:8}),brick=v('brick_d'),wallN=t('plaster_n',L),plaster=t('plaster');
  const AGE='float hA=texture2D(uAge,vLm).r-.62;vec3 hAge=hA<0.?mix(vec3(1.),vec3(.50,.40,.27),clamp(-hA*1.75,0.,1.)):vec3(1.+hA*.5);\n';
  // 同一張掃描取兩種比例相乘：近看有鏝刀痕，遠看不會每隔一段重複
  const TWO='{vec3 q=texture2D(map,vUv*.381+vec2(.31,.17)).rgb;diffuseColor.rgb*=pow(max(q*q*2.9,vec3(.02)),vec3(.55));}\n',own={plaster:{map:plaster,n:wallN,nk:1.6,gloss:.10,spec:.02,spec0:true,lm:true,coat:AGE+TWO+'diffuseColor.rgb=pow(diffuseColor.rgb*1.7,vec3(.72))*hC.rgb*hAge;\n'},ceil:{map:plaster,gloss:.05,spec0:true,lm:true,coat:AGE+TWO+'diffuseColor.rgb=pow(diffuseColor.rgb*1.7,vec3(.72))*hC.rgb*hAge;\n'},
    dado:{map:t('dado'),n:t('dado_n',L),nk:1.2,gloss:.58,spec:.045,lm:true,ra:true,coat:AGE+'{float w=vWP.x+vWP.z*1.37,s=sin(w*1.31+.6)*sin(w*.47+2.1)+.35*sin(w*3.7),k=max(smoothstep(.40,.80,texelA),smoothstep(-.12,.10,s+vWP.y*.35-.2));vec3 under=vec3(.40,.385,.34);diffuseColor.rgb=mix(under*diffuseColor.rgb*1.5,diffuseColor.rgb*1.7*hC.rgb,k)*hAge;texelA=mix(1.,.46,k);}\n'},
    terrazzo:{map:t('terrazzo',{an:8}),gloss:.93,spec:.045,lm:true,coat:AGE+'diffuseColor.rgb*=hC.rgb*mix(vec3(1.),hAge,.7);\n',head:MIRH,body:MIRF},terra2:{map:terra2,gloss:.90,spec:.045,lm:true,coat:AGE+'diffuseColor.rgb*=hC.rgb*mix(vec3(1.),hAge,.7);\n',head:MIRH,body:MIRF},
    rush:{map:t('rush',{an:8}),gloss:.12,spec0:true,lm:true,coat:AGE+'diffuseColor.rgb*=hC.rgb*hAge;\n'}};
  const wall=(k,o)=>Object.assign({},k,{lm:false},o),peel=(a,b)=>'{float k=smoothstep(-.10,.12,texelA-.3-(1.-hC.a)*'+a+');vec3 w=diffuseColor.rgb;diffuseColor.rgb=mix(w*'+b+',w*1.7*hC.rgb,k);texelA=mix(1.,.50,k);}\n';
  const S={plaster:wall(own.plaster,{coat:'diffuseColor.rgb*=1.7*hC.rgb*mix(vec3(1.),vec3(.10,.085,.07),1.-hC.a);\n'}),terra2:{map:terra2,gloss:.86,spec:.045},rush:{map:own.rush.map,gloss:.1,spec0:true},rose:{map:rose,gloss:.62,spec:.045},oldwood:{map:oldwood,gloss:.38,spec:.04},leather:{map:leather,gloss:.40,spec:.04},
    brick:{map:brick,n:v('brick_n',L),nk:1.3,gloss:.08,spec0:true,coat:'{vec3 w=diffuseColor.rgb;w=mix(vec3(dot(w,vec3(.33))),w,.72);diffuseColor.rgb=w*hC.rgb*mix(vec3(1.),vec3(.055,.048,.042),1.-hC.a);}\n'},tile:{map:t('tile',{an:8}),gloss:.92,spec:.05,coat:'diffuseColor.rgb*=hC.rgb*mix(vec3(1.),vec3(.12,.10,.08),1.-hC.a);\n'},
    paint:{map:v('paint_d'),n:v('paint_n',L),nk:.6,gloss:.5,ra:true,coat:peel('.95','vec3(1.25,1.05,.85)')},tin:{map:v('tin_d'),gloss:.4,ra:true,coat:peel('.80','vec3(1.6,1.3,1.1)')},plain:{gloss:.46},steel:{gloss:.72,metal:.9,spec:.5},atlas:{map:atlas,n:atlasN,gloss:.4,ra:true},decor:{map:decor,gloss:.18,spec:.03,side:T.DoubleSide},
    lace:{map:decor,gloss:.05,spec0:true,side:T.DoubleSide,alphaTest:.35},cloth:{map:v('cloth',{an:8}),gloss:.06,spec0:true,side:T.DoubleSide},paper:{gloss:.05,spec0:true},dark:{gloss:0,spec0:true,coat:'diffuseColor.rgb*=.02;\n'},
    mirror:{map:decor,gloss:.99,spec:.05,body:'{float ink=smoothstep(.10,.22,al.r-al.b);outgoingLight=mix(hRoom(vWP,reflect(-vd,n),.03)*vec3(.80,.86,.84)+al*.10*E,al*E,ink);}'},
    curtain:{gloss:.0,spec0:true,side:T.DoubleSide,sway:SWAY('uv.y/2.6','.055','0.'),body:'{float w=.5+.5*sin(uv_.x*62.);outgoingLight=al*(E*1.05+uSky*LA.x*.9)*(.93+.07*w)*mix(vec3(1.),vec3(.95,.86,.66),smoothstep(.72,.78,abs(sin(uv_.x*3.8))));}',pre:'vec2 uv_=vUv;\n'},noren:{map:decor,gloss:.0,spec0:true,side:T.DoubleSide,sway:SWAY('(1.952-position.y)/1.15','.020','2.')},
    glow:{gloss:.85,spec:.05,head:'uniform vec3 uGlowC;\n',body:'outgoingLight=vec3(.86,.85,.80)*(E+.02)+S+uGlowC*(.72+.28*nv);'},glowW:{gloss:.85,spec:.05,head:'uniform vec3 uGlowW;\n',body:'outgoingLight=vec3(.86,.85,.80)*(E+.02)+S+uGlowW*(.72+.28*nv);'},
    pane:{gloss:.98,spec:.05,vc:false,color:new T.Color(1,1,1),transparent:true,glass:true,body:'{float w=.05+.95*pow(1.-nv,5.);outgoingLight=hRoom(vWP,reflect(-vd,n),.02)*w+E*.010;diffuseColor.a=min(.85,w+.05);}'},
    out:{gloss:0,vc:false,color:new T.Color(1,1,1),head:VIEWH,body:'outgoingLight=hView(normalize(vWP-uEye),0.);'},
    frost:{gloss:.7,spec:.05,vc:false,color:new T.Color(1,1,1),head:VIEWH+'uniform sampler2D uFrost;\n',body:'{vec2 q=fract(vUv)*vec2(.1210,.2460)+vec2(.4634,.0986);float p=texture2D(uFrost,q).r;vec3 o=hView(normalize(vWP-uEye),4.6);outgoingLight=(o*.62+dot(o,vec3(.3333))*.30)*(.42+p*1.10)+(E*.10+S)*(.6+p*.7);}'}};
  M={shell:{},v:{}};for(const k in own)M.shell[k]=mat('s-'+k,own[k]);for(const k in S)M.v[k]=mat('v-'+k,S[k]);U.uFrost.value=decor;M.tex={rose,oldwood,decor,terra2};
  U.uAge.value=tex(DIR+'age.webp',{srgb:false,clamp:true});U.uPane.value=tex(DIR+'pane.webp',{srgb:false,clamp:true});
}
const SWAY=(v,a,p)=>`{float v=clamp(${v},0.,1.),f=v*v,q=uT*1.05+position.x*1.7+position.z*2.3+${p};vec3 w=vec3(sin(q)*.55+sin(q*2.3+v*4.)*.28+.35,0.,sin(q*.8+1.7)*.45)*f*${a}*uWind*2.;transformed+=w;}`;
const VIEWH=`uniform sampler2D uViewA,uViewB;uniform float uViewK,uViewL;
vec3 hView(vec3 d,float l){bool w=abs(d.x)>abs(d.z);float k=1./max(w?-d.x:d.z,.12);vec2 q=vec2((w?-d.z:d.x)*k/3.334,(d.y*k+.035)/1.563)+.5;q=clamp(q,.004,.996);vec3 a=${GL2?'texture2DLodEXT(uViewA,q,l)':'texture2D(uViewA,q,l)'}.rgb,b=${GL2?'texture2DLodEXT(uViewB,q,l)':'texture2D(uViewB,q,l)'}.rgb;return hUn(pow(mix(a,b,uViewK),vec3(1.)))*uViewL;}
`;
const MIRH='uniform sampler2D uMir;uniform mat4 uMirM;uniform float uMirOn;\n';
/* 打蠟的磨石子：近處略糊、遠處清楚；石粒之間微微起伏把倒影打散 */
const MIRF=`if(uMirOn>.5&&g.y>.9){vec4 q=uMirM*vec4(vWP,1.);vec2 u=q.xy/q.w+(diffuseColor.rg-.32)*.010;float d=length(uEye-vWP),r=.0032+.0042/(1.+d*.55);vec3 c=texture2D(uMir,u).rgb*.28+(texture2D(uMir,u+vec2(r,r*.6)).rgb+texture2D(uMir,u-vec2(r,r*.6)).rgb+texture2D(uMir,u+vec2(-r*.6,r)).rgb+texture2D(uMir,u-vec2(-r*.6,r)).rgb)*.18;
  outgoingLight=al*E+hUn(c)*(.060+.78*pow(1.-nv,3.7))*clamp(hA*1.4+1.05,.25,1.15);}`;
/* ---------- 載入 ---------- */
const loader=new T.GLTFLoader(),glb=f=>new Promise((ok,no)=>loader.load(f,ok,undefined,no)),img=f=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error(f));i.src=f;});
/* 三張灰階併成一張 RGB：檔案小、又不會被有損壓縮的色度取樣混在一起 */
async function pack(names){const I=await Promise.all(names.map(n=>img(DIR+'lm_'+n+'.webp'))),w=I[0].naturalWidth||I[0].width,h=I[0].naturalHeight||I[0].height,mk=()=>{const k=document.createElement('canvas');k.width=w;k.height=h;return k;},out=mk(),g=out.getContext('2d'),tmp=mk(),q=tmp.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,w,h);g.globalCompositeOperation='lighter';
  I.forEach((im,i)=>{q.globalCompositeOperation='copy';q.drawImage(im,0,0);q.globalCompositeOperation='multiply';q.fillStyle=['#f00','#0f0','#00f'][i];q.fillRect(0,0,w,h);g.drawImage(tmp,0,0);});
  const t=new T.CanvasTexture(out);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.encoding=T.LinearEncoding;owned.push(t);return t;}
const view={},HOURS=[[0,'night'],[4.9,'night'],[6.2,'dawn'],[8.6,'noon'],[13.2,'noon'],[15.6,'noon2'],[17.9,'dusk'],[19.3,'night'],[24,'night']];
const viewTex=n=>view[n]||(view[n]=tex(DIR+'view_'+n+'.webp',{clamp:true,an:2}));
let bootP=null,failed=false;
function boot(){return bootP||(bootP=(async()=>{
  const[j,g,A,B]=await Promise.all([fetch(DIR+'house.json').then(r=>r.json()),glb(DIR+'house.glb'),pack(['sky','sun','lamp']),pack(['fire','tank','wall'])]);json=j;PR=houseProbe(j,s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)));materials();U.uLmA.value=A;U.uLmB.value=B;
  setG=new T.Group();setG.name='OldHouse';optG=new T.Group();wideG=new T.Group();setG.add(optG,wideG);optG.visible=wideG.visible=false;fan=new T.Group();fan.position.fromArray(j.fan);
  g.scene.updateMatrixWorld(true);const L=[];g.scene.traverse(o=>{if(o.isMesh)L.push(o);});
  for(const o of L){const n=o.name.replace(/\.\d+$/,''),i=n.indexOf('_'),kind=n.slice(0,i),k=n.slice(i+1),geo=o.geometry,a=geo.attributes;if(a._l0){geo.setAttribute('aL0',a._l0);geo.setAttribute('aL1',a._l1);geo.deleteAttribute('_l0');geo.deleteAttribute('_l1');}
    const m=new T.Mesh(geo,(kind==='shell'?M.shell:M.v)[k]);m.name=n;m.matrixAutoUpdate=false;m.onBeforeRender=eye;if(!m.material){console.warn('house material',n);continue;}if(kind==='shell'&&/terr/.test(k))floors.push(m);if(kind==='fan'){fan.add(m);}else{if(kind==='cloth')m.frustumCulled=false;(kind==='opt'?optG:kind==='wide'?wideG:setG).add(m);}}
  setG.add(fan);calendar();{const k=document.createElement('canvas');k.width=128;k.height=64;const q=k.getContext('2d'),im=q.createImageData(128,64);for(let y=0;y<64;y++)for(let x=0;x<128;x++){const a=Math.min(1,Math.min(x,127-x)/15),b=Math.min(1,Math.min(y,63-y)/15),f=t=>t*t*(3-2*t);im.data[(y*128+x)*4+3]=255*.46*f(a)*f(b);}q.putImageData(im,0,0);const t=new T.CanvasTexture(k);owned.push(t);const m=new T.Mesh(new T.PlaneGeometry(1.44,.80),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,color:0}));m.position.set(3.19,1.735,2.7965);m.rotation.y=Math.PI;m.updateMatrixWorld(true);wideG.add(m);}setG.add(airInit());mute(setG);return true;
})().catch(e=>{failed=true;c.report&&c.report('old-house',e.message||String(e));console.warn('old house',e);return false;}));}
const floors=[];
/* 日曆：撕到今天（真的日期，含農曆） */
let cal=null;
function calendar(){
  const k=document.createElement('canvas');k.width=300;k.height=440;const g=k.getContext('2d'),d=new Date(),wk='日一二三四五六'[d.getDay()],red=d.getDay()===0;let lunar='';try{lunar=new Intl.DateTimeFormat('zh-TW-u-ca-chinese',{month:'long',day:'numeric'}).format(d);}catch(e){}
  g.fillStyle='#b5281d';g.fillRect(0,0,300,440);g.strokeStyle='#d9a94a';g.lineWidth=4;g.strokeRect(8,8,284,424);g.fillStyle='#e8c46a';g.textAlign='center';g.textBaseline='middle';g.font='900 40px "Noto Serif TC","Noto Serif CJK TC",serif';g.fillText('年年有魚',150,52);g.font='600 17px "Noto Sans TC",sans-serif';g.fillText('湖月釣具行　敬贈',150,92);
  g.fillStyle='#efe6d0';g.fillRect(34,118,232,296);g.fillStyle='#d8cdb2';for(let i=0;i<5;i++)g.fillRect(34,414+i*2,232,1);g.fillStyle='rgba(120,100,70,.35)';g.fillRect(34,118,232,5);const ink=red?'#b3241b':'#1f5a3c';g.fillStyle=ink;g.font='700 24px "Noto Serif TC",serif';g.fillText(d.getFullYear()-1911+'年　'+(d.getMonth()+1)+'月',150,150);g.font='900 150px "Noto Serif TC","Noto Serif CJK TC",Georgia,serif';g.fillText(String(d.getDate()),150,252);g.font='800 30px "Noto Sans TC",sans-serif';g.fillText('星期'+wk,150,352);g.font='500 20px "Noto Sans TC",sans-serif';g.fillStyle='#4b4032';g.fillText(lunar?'農曆 '+lunar:'',150,390);
  const t=new T.CanvasTexture(k);t.encoding=T.sRGBEncoding;t.anisotropy=8;owned.push(t);cal=new T.Mesh(new T.PlaneGeometry(.272,.400),mat('cal',{map:t,gloss:.2,vc:false,color:new T.Color(1,1,1)}));cal.onBeforeRender=eye;cal.position.set(-1.83,1.50,2.786);cal.rotation.y=Math.PI;cal.updateMatrixWorld(true);light(cal);setG.add(cal);
}
/* ---------- 家具：依位置與方向從光探針取光，寫進每個頂點 ---------- */
const enc=x=>Math.max(0,Math.min(255,Math.round(Math.log2(Math.max(0,x)/.004+1)/LG*255)));
function light(o){
  let g=o.geometry;const src=g.userData.houseSrc||g,p=src.attributes.position,n=src.attributes.normal,ao=src.attributes._l0;if(!p||!n)return false;
  const q=new T.BufferGeometry();for(const k in src.attributes)if(k!=='_l0'&&k!=='aL0'&&k!=='aL1')q.setAttribute(k,src.attributes[k]);q.index=src.index;src.groups.forEach(a=>q.addGroup(a.start,a.count,a.materialIndex));q.boundingBox=src.boundingBox;q.boundingSphere=src.boundingSphere;q.userData=Object.assign({},src.userData,{houseSrc:src});
  const A=new Uint8Array(p.count*4),B=new Uint8Array(p.count*4),mw=o.matrixWorld.clone();if(o.isInstancedMesh){const im=new T.Matrix4();o.getMatrixAt(o.count>>1,im);mw.multiply(im);}const nm=new T.Matrix3().getNormalMatrix(mw),P=V(),N=V();
  for(let i=0;i<p.count;i++){P.fromBufferAttribute(p,i).applyMatrix4(mw);N.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();const e=PR(P.x+N.x*.05,P.y+N.y*.05,P.z+N.z*.05,N.x,N.y,N.z),j=i*4,k=ao?ao.getX(i)/(ao.array instanceof Float32Array?1:255):1;for(let s=0;s<3;s++){A[j+s]=enc(e[s]*k);B[j+s]=enc(e[s+3]*k);}A[j+3]=B[j+3]=255;}
  q.setAttribute('aL0',new T.BufferAttribute(A,4,true));q.setAttribute('aL1',new T.BufferAttribute(B,4,true));o.geometry=q;return true;
}
const conv=new Map();let wood=null;
/* 小屋原本的材質 → 用烘焙光的版本（同樣的貼圖） */
function convert(m,o){
  if(!m||m.userData.house)return m;const own=M.v[m.name];if(own)return own;const f=String(m.map&&m.map.image&&(m.map.image.__assetURL||m.map.image.src)||''),plank=/dock_diff/.test(f),k=m.uuid;if(conv.has(k))return conv.get(k);
  let q;if(plank){const t=M.tex.rose.clone();t.needsUpdate=true;t.repeat.set(1.5,1.5);t.wrapS=t.wrapT=T.RepeatWrapping;owned.push(t);q=wood=mat('wood',{map:t,gloss:.5,vc:!!o.geometry.attributes.color&&m.vertexColors,color:new T.Color(1.25,1.2,1.15)});}
  else{const frame=/hanging_picture_frame_0\d$/.test(m.name),art=/artwork/.test(m.name),glass=m.transparent&&m.opacity<.9;q=mat([m.map?'m':'-',m.normalMap?'n':'-',m.roughnessMap?'r':'-',m.metalness>.01?'k':'-',m.vertexColors?'c':'-',m.alphaTest?'a':'-',m.side,glass?'g':''].join(''),{map:m.map,n:m.normalMap,nk:m.normalScale?m.normalScale.x:1,orm:m.roughnessMap||null,gloss:m.roughnessMap?m.roughness:1-m.roughness,metal:m.metalness,spec:.04,vc:!!m.vertexColors,color:frame?new T.Color(.17,.085,.045):m.color.clone(),side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:m.depthWrite});if(art)q.userData.own.uGloss.value=.15;}
  conv.set(k,q);return q;
}
/* ---------- 接手小屋的場景 ---------- */
/* 新的房子只是背景：手指點下去要穿過它，點到的是原本可以互動的東西 */
const mute=o=>{o.traverse(m=>{m.raycast=()=>{};});return o;};
const near=(b,v,e=.09)=>[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every((x,i)=>Math.abs(x-v[i])<e);
// 舊木屋的地、頂、牆、梁、踢腳、窗、煙囪、小畫、紅格地毯
const OLD=[[-4.4,0,-4.2,4.4,0,2.8],[-4.4,2.9,-4.2,4.4,2.9,2.8],[-4.4,0,-4.2,4.4,2.9,2.8],[-4.4,0,-4.2,4.4,.12,2.8],[-4.41,.89,-.46,-4.18,2.18,1.46],[-4.37,1,-.3,-4.37,2.1,1.3],[-4.41,.99,-.31,-4.41,2.11,1.31],[3.5,0,-.4,4.4,2.9,1.4],[3.86,.06,0,4.39,.8,1],[3.64,1.25,-.45,4.39,1.38,1.45],[-4.39,2.08,-2.58,-4.36,2.52,-1.92],[-4.35,2.11,-2.55,-4.35,2.49,-1.95],[-4.39,2.08,1.57,-4.36,2.52,2.23],[-4.35,2.11,1.6,-4.35,2.49,2.2],[-1.8,.01,-1.45,1,.01,.55]];
// 這些位置的影子已經烘在地上，原本貼的圓影子就不要了
const SHADOWS=[[0,2.5],[-.4,-.45],[-1.9,.25],[-3.92,-.85],[1.5,.15],[-3.92,1.1],[2.92,2.36],[-2.75,2.37],[2.22,2.42],[3.7,-1.45]];
const garden=typeof createTankGarden==='function'?createTankGarden(T):null;let tankK=1,seaK=0;const gone=new T.MeshBasicMaterial({visible:false}),seen=new WeakSet(),todo=[];let S=null,cam=null,home=null,lights={},scanT=0,tagT=0;
const box=new T.Box3();
/* 小屋依外框高度縮放家具；有幾件和舊模型比例不同，換回真實高度（公尺），底部中心不動 */
const REAL={pillows:.36,notes:.095,chest:.42,cabinet:1.90,luohan:.785,footstool:.37,stool:.50};
function resize(o,h,top){const b=new T.Box3().setFromObject(o),k=h/(b.max.y-b.min.y),q=V((b.min.x+b.max.x)/2,top?b.max.y:b.min.y,(b.min.z+b.max.z)/2);o.position.sub(q).multiplyScalar(k).add(q);o.scale.multiplyScalar(k);o.updateMatrixWorld(true);}
function adopt(o){
  if(o===setG||o.isLight||o.isPoints||o.isSprite)return true;box.setFromObject(o);if(box.isEmpty())return false;
  if(o.isMesh){
    if(OLD.some(v=>near(box,v))){o.material=gone;o.castShadow=false;return true;}
    if(!flame&&o.material.isShaderMaterial&&near(box,[3.84,.2,.12,4.21,.71,.88],.05)&&setG){const f=fireInit(o);f.userData.mat=o.material;o.material=gone;S.add(f);seen.add(f);return true;}
    const flat=box.max.y-box.min.y<.004&&box.max.y<.03,w=box.max.x-box.min.x;if(flat&&o.material.isMeshBasicMaterial){const x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2;if(SHADOWS.some(s=>Math.hypot(s[0]-x,s[1]-z)<.22)||Math.abs(x)<.1&&z<-3&&w<2.7)o.material=gone;}
    return true;
  }
  // 右前方那個小櫃子換成固定家具（不是書架升級的那個）
  if(!o.userData.furn&&near(box,[2.5,0,2.2,3.35,.9,2.62],.16)||!o.userData.furn&&box.min.x>2.3&&box.max.x<3.5&&box.min.z>2&&box.max.y>.6&&box.max.y<1.05&&box.min.y<.02){o.visible=false;return true;}
  const pic=box.max.y-box.min.y>.7&&box.max.x<-4.3&&box.min.y>1.4;if(pic){o.position.y+=2.36-(box.min.y+box.max.y)/2;o.updateMatrixWorld(true);}
  const tank=isTank(o),gltf=/^Scene|export/.test(o.name),named=o.name==='JingYueCabinet',rack=o.type==='Group'&&box.min.z>2.3&&box.max.x<-2&&box.max.y>1.8;
  if(tank){o.userData.hTank=box.clone();dirty=true;}
  if(!tank&&!gltf&&!named&&!rack)return true;
  const kind=o.name.slice(6);if(REAL[kind])resize(o,kind==='notes'&&box.min.y>1?.065:REAL[kind]);if(kind==='walllamp')resize(o,.225);if(gltf)settle(o,kind);
  if(gltf&&o.userData.furn&&!o.userData.hPick&&/^(cabinet|shelf|luohan|sofa|table|stool)$/.test(kind)){o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),m=new T.Mesh(new T.BoxGeometry(b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z),gone);m.position.set((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2);m.updateMatrixWorld(true);o.attach(m);o.userData.hPick=true;}
  o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh||m.isSkinnedMesh)return;const a=Array.isArray(m.material)?m.material:[m.material];if(!a.every(q=>q&&(q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial)))return;if(tank&&!/dock_diff/.test(String(a[0].map&&a[0].map.image&&(a[0].map.image.__assetURL||a[0].map.image.src)||'')))return;todo.push(m);});
  return true;
}
const isTank=o=>o.type==='Group'&&!o.name&&box.min.z<-4&&box.max.z>-3.6&&box.max.z<-2.1&&box.max.y>1.2&&box.max.y<2.8&&box.max.x-box.min.x>1.1;
/* 舊擺設裡和新家具衝突的幾件：盆栽讓開電視櫃、提燈放到櫃面上、鍋子放上灶前的地磚、平底鍋掛起來 */
function settle(o,kind){
  box.setFromObject(o);const x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2,h=box.max.y-box.min.y,f=o.userData.furn;
  if(!f&&z>2.2&&x>2.05&&x<2.7&&h>.45&&box.min.y<.03)o.position.x+=2.06-x;
  else if(!f&&z>2.2&&x>2.6&&x<3&&box.min.y>.8&&box.min.y<.95&&h<.4)o.position.y+=.750-box.min.y;
  else if(f==='fire'&&z>1.7&&h>.15){resize(o,.17);o.position.x+=3.595-x;o.position.z+=1.20-z;o.position.y+=.044;}
  else if(f==='fire'&&h<.12&&z<-.2){o.position.set(0,0,0);o.rotation.set(0,0,Math.PI/2);o.updateMatrixWorld(true);box.setFromObject(o);o.position.set(4.385-box.max.x,1.62-(box.min.y+box.max.y)/2,-.80-(box.min.z+box.max.z)/2);}
  else if(f==='chest'&&h<.2&&x<3.4){const up=z>-1.5;o.position.set(0,0,0);o.rotation.set(0,up?.18:-.06,0);o.updateMatrixWorld(true);box.setFromObject(o);o.position.set(3.78-(box.min.x+box.max.x)/2+(up?.03:0),(up?.139:0)-box.min.y,-2.15-(box.min.z+box.max.z)/2);}
  else if(kind==='walllamp'||z<-4&&box.min.y>2.1&&box.max.y<2.85)o.userData.hWall=box.clone();
  o.updateMatrixWorld(true);
}
/* 魚缸換大：後牆的椅子、山水收起來，壁燈不留在水裡，畫改掛到樟木箱上方；掛了魚拓木牌，那幅大畫就讓位 */
let wallOn=1,filler=null;
function arrange(){
  const L=[];let ext=0,sea=0;for(const o of S.children){const b=o.userData.hTank;if(!b||!o.visible)continue;L.push(b);ext=Math.max(ext,-b.min.x,b.max.x);if(garden){garden.look(o);if(garden.isSea(o))sea++;}}
  tankK=L.reduce((a,b)=>a+(b.max.x-b.min.x),0)/2.1;seaK=L.length?sea/L.length:0;if(optG)optG.visible=ext<1.85;let lampsOn=0,lamps=0;
  for(const o of S.children){const b=o.userData.hWall;if(!b)continue;const cover=L.some(t=>b.max.x>t.min.x-.02&&b.min.x<t.max.x+.02&&b.min.y<t.max.y+.05),lamp=/walllamp/.test(o.name);
    if(lamp){lamps++;if(!cover)lampsOn++;if(o.visible===cover){o.visible=!cover;dirty=true;}}
    else if(cover!==!!o.userData.hMoved){o.userData.hMoved=cover;if(cover){o.userData.hHome=[o.position.clone(),o.rotation.y];o.position.set(4.355,o.position.y+2.32-(b.min.y+b.max.y)/2,-1.70);o.rotation.y=-Math.PI/2;}else{o.position.copy(o.userData.hHome[0]);o.rotation.y=o.userData.hHome[1];}o.updateMatrixWorld(true);o.traverse(m=>{if(m.isMesh)todo.push(m);});}}
  wallOn=lamps?lampsOn/lamps:1;mounts();
  // 兩座大魚缸並排，中間那道縫用同色木板補起來
  const two=L.length>1?L.slice().sort((a,b)=>a.min.x-b.min.x):null,gap=two?two[1].min.x-two[0].max.x:0,want=gap>.02&&gap<.6;if(want&&!filler&&wood){filler=new T.Group();for(const[h,z]of[[.52,two[0].max.z-.06],[1.06,-4.15]]){const m=new T.Mesh(new T.BoxGeometry(gap+.01,h,.03),wood);m.position.set((two[1].min.x+two[0].max.x)/2,h/2,z);m.onBeforeRender=eye;filler.add(m);}setG.add(filler);mute(filler);filler.updateMatrixWorld(true);filler.children.forEach(light);}if(filler)filler.visible=!!want;
}
/* 魚拓木牌：從電視上方開始一排排掛，掛不下就一起縮小；不會蓋到靜月之光的櫃子 */
function mounts(){
  const g=S.children.find(o=>o.type==='Group'&&!o.name&&!o.userData.hTank&&Math.abs(o.rotation.y+Math.PI/2)<.02&&Math.abs(o.position.z+1.6)<.05);const n=g?Math.floor(g.children.length/4):0;if(wideG)wideG.visible=!n;if(!n||!g.children.some((o,i)=>i<n*4&&!o.userData.hLaid))return;
  for(const o of g.children){const q=o.userData.hWas;if(q){o.position.copy(q.p);o.scale.copy(q.s);}else o.userData.hWas={p:o.position.clone(),s:o.scale.clone()};}
  const A=[];for(let i=0;i<n;i++){const c=g.children.slice(i*4,i*4+4),p=c[1]&&c[1].geometry&&c[1].geometry.parameters;if(!p||!p.depth)return;A.push({c,w:p.depth,h:p.height,x:-c[0].position.z,y:c[0].position.y});}
  g.children.forEach(o=>{o.userData.hLaid=true;});const X0=1.50,X1=4.30,Y0=1.36,Y1=2.74,GAP=.07;let k=1,rows=null;
  for(;k>.3;k*=.94){rows=[];let r=null;for(const a of A){if(!r||r.w+a.w*k+GAP>X1-X0){r={w:0,h:0,L:[]};rows.push(r);}r.L.push(a);r.w+=a.w*k+GAP;r.h=Math.max(r.h,a.h*k);}if(rows.reduce((s,r)=>s+r.h+GAP,0)<=Y1-Y0)break;}
  let y=Y1;for(const r of rows){const gap=(X1-X0-r.L.reduce((s,a)=>s+a.w*k,0))/(r.L.length+1);let x=X0+gap;for(const a of r.L){const cx=x+a.w*k/2,cy=y-r.h/2;for(const o of a.c){o.position.z=-(cx+(-o.position.z-a.x)*k);o.position.y=cy+(o.position.y-a.y)*k;o.position.x=4.39-(4.39-o.position.x)*k;o.scale.multiplyScalar(k);}x+=a.w*k+gap;}y-=r.h+GAP;}
}
function work(ms){const t=performance.now();while(todo.length&&performance.now()-t<ms){const m=todo.shift();if(!m.parent)continue;m.updateWorldMatrix(true,false);if(light(m)){m.material=Array.isArray(m.material)?m.material.map(q=>convert(q,m)):convert(m.material,m);if(m.material===M.v.glow&&m.matrixWorld.elements[14]<-3.8)m.material=M.v.glowW;m.castShadow=m.receiveShadow=false;m.onBeforeRender=eye;dirty=true;}}}
let dirty=true;
function scan(){for(const o of S.children.slice()){if(seen.has(o))continue;if(adopt(o))seen.add(o);}
  lights={};S.children.slice().forEach(l=>{if(!l.isLight)return;const p=l.position;if(l.isDirectionalLight)S.remove(l);   /* 會穿牆的「太陽」：陽光改由窗面投影算 */
    else if(l.isPointLight){if(Math.abs(p.x)<.1&&p.y>1.7&&p.z<-1.4&&p.z>-1.8)lights.lamp=l;else if(p.x>3.4&&p.y<.8)lights.fire=l;else if(p.y>1.7&&p.z<-3.5)lights['w'+(p.x>0?1:0)]=l;else if(p.x<0&&p.y<1.2)lights.oil=l;}});arrange();}
/* ---------- 空氣：斜照進來的光束、光裡的浮塵、茶壺的熱氣 ---------- */
let air=null;
function airInit(){
  const g=new T.Group();g.name='HouseAir';
  // 光束：把窗面沿陽光方向推出去的斜柱。視線在柱子裡走多長，就亮多少；窗櫺會切出一道道
  const beam=new T.Mesh(new T.BoxGeometry(8.78,2.88,6.98),new T.ShaderMaterial({uniforms:Object.assign({uB:{value:0}},U),transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader:`varying vec3 vP;uniform vec3 uEye,uSunC,uSunD;uniform sampler2D uPane;uniform float uB,uT;
      void main(){vec3 d=normalize(vP-uEye),o=uEye;vec3 s=uSunD/uSunD.x;
      // 換到「跟著光束斜」的座標：窗面座標沿視線是直線
      vec2 a=vec2((1.36-(o.z-s.z*(o.x+4.4)))/1.72,((o.y-s.y*(o.x+4.4))-.94)/1.22),b=vec2(-(d.z-s.z*d.x)/1.72,(d.y-s.y*d.x)/1.22);vec2 q0=-a/(b+1e-5),q1=(1.-a)/(b+1e-5),lo=min(q0,q1),hi=max(q0,q1);
      float t0=max(max(lo.x,lo.y),0.),t1=min(min(hi.x,hi.y),length(vP-o));if(t1<=t0)discard;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453),m=0.;
      for(int i=0;i<7;i++){float t=mix(t0,t1,(float(i)+j)/7.);vec2 w=a+b*t;float x=o.x+d.x*t+4.4;m+=texture2D(uPane,w,3.2).r*exp(-x*.10)*(.80+.20*sin(w.x*9.+uT*.23+x*1.7)*sin(w.y*7.-uT*.17));}
      float ph=.35+.65*pow(max(0.,dot(d,-normalize(uSunD))),2.);vec3 c=uSunC*(m/7.)*(t1-t0)*.0125*ph*uB;gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`}));
  beam.position.set(0,1.45,-.7);beam.frustumCulled=false;beam.renderOrder=30;beam.onBeforeRender=eye;g.add(beam);
  const n=window.__GFX==='low'?46:110,p=new Float32Array(n*3),r=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=Math.random();p[i*3+1]=Math.random();p[i*3+2]=Math.random();r[i]=Math.random();}const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(p,3));dg.setAttribute('aR',new T.BufferAttribute(r,1));
  const dust=new T.Points(dg,new T.ShaderMaterial({uniforms:Object.assign({uB:{value:0},uPx:{value:1}},U),transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute float aR;uniform vec3 uSunD,uSunC;uniform sampler2D uPane;uniform float uT,uPx,uB;varying float vA;void main(){vec3 k=fract(position+vec3(uT*.0035*(.4+aR),uT*.0050*(aR-.6),uT*.0042*(aR-.5)));float x=k.x*4.6;vec2 w=k.zy;vec3 s=uSunD/uSunD.x;
      vec3 q=vec3(-4.4+x,.94+w.y*1.22+s.y*x,1.36-w.x*1.72+s.z*x);q+=vec3(sin(uT*.31+aR*40.),sin(uT*.23+aR*70.),cos(uT*.27+aR*50.))*.03;float l=step(.04,q.y);vA=l*${GL2?'textureLod(uPane,w,3.)':'texture2DLod(uPane,w,3.)'}.r*(.35+.65*sin(uT*(.5+aR)+aR*30.)*sin(uT*.7+aR*11.))*smoothstep(0.,.08,k.x)*smoothstep(1.,.75,k.x)*uB;vec4 v=viewMatrix*vec4(q,1.);gl_PointSize=uPx*(.7+aR)*2.1/max(.4,-v.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader:'uniform vec3 uSunC;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float a=smoothstep(.25,.0,dot(c,c))*max(vA,0.);if(a<.01)discard;gl_FragColor=vec4(uSunC*.16*a,1.);}',extensions:{shaderTextureLOD:true}}));dust.frustumCulled=false;dust.renderOrder=31;g.add(dust);
  const st=new T.Mesh(new T.PlaneGeometry(.16,.34,1,10),new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:'varying vec2 vU;uniform float uT;void main(){vU=uv;vec4 v=modelViewMatrix*vec4(0.,position.y,0.,1.);v.x+=position.x*(.35+uv.y*1.1)+sin(uv.y*5.-uT*1.3)*.012*uv.y;gl_Position=projectionMatrix*v;}',
    fragmentShader:'varying vec2 vU;uniform float uT;uniform vec3 uLamp,uSky;float n(vec2 p){return sin(p.x*3.1+sin(p.y*2.3+p.x))*sin(p.y*2.7+cos(p.x*1.9));}void main(){float x=abs(vU.x-.5)*2.,a=smoothstep(1.,.1,x)*smoothstep(0.,.12,vU.y)*smoothstep(1.,.25,vU.y);a*=clamp(.5+.6*n(vec2(vU.x*2.2,vU.y*2.6-uT*.45))+.3*n(vec2(vU.x*5.,vU.y*5.-uT*.8)),0.,1.);vec3 c=uSky*.010+uLamp*.10;gl_FragColor=vec4(pow(min(c,vec3(.8)),vec3(.4545)),a*.20);}'}));
  st.position.set(-.665,.70,-.235);st.renderOrder=29;g.add(st);air={g,beam,dust,steam:st};return g;
}
function airTick(){if(!air)return;const on=U.uSunC.value.x/EX.sun,b=Math.min(1,on*1.4);air.beam.visible=b>.02&&window.__GFX!=='low';air.beam.material.uniforms.uB.value=b;air.dust.visible=b>.05;air.dust.material.uniforms.uB.value=b;air.dust.material.uniforms.uPx.value=R.getPixelRatio()*(R.getSize(msz).y/900)*1.35;}
/* 灶裡的火：原本四片一模一樣的小火苗，換成三層會分岔、會竄高的柴火 */
let flame=null;
function fireInit(old){
  const g=new T.BufferGeometry(),P=[],UV=[],S=[],I=[];[[3.90,.10,.90,.50],[3.98,.06,.94,.60],[4.06,.12,.88,.66]].forEach(([x,z0,z1,h],i)=>{const o=P.length/3;P.push(x,.13,z1,x,.13,z0,x+.05,.13+h,z0,x+.05,.13+h,z1);UV.push(0,0,1,0,1,1,0,1);for(let k=0;k<4;k++)S.push(i*3.7+.4);I.push(o,o+1,o+2,o,o+2,o+3);});
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setAttribute('aS',new T.Float32BufferAttribute(S,1));g.setIndex(I);
  flame=new T.Mesh(g,new T.ShaderMaterial({uniforms:Object.assign({uK:{value:1}},U),transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,toneMapped:false,
    vertexShader:'attribute float aS;varying vec2 vU;varying float vS;void main(){vU=uv;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vU;varying float vS;uniform float uT,uK;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float t=uT*1.25+vS*7.,v=vU.y,u=vU.x+(n(vec2(vU.x*4.+vS,v*2.6-t*1.9))-.5)*.20*v+(n(vec2(vU.x*9.-vS,v*6.-t*3.1))-.5)*.10*v;float f=0.;
        for(int i=0;i<6;i++){float k=float(i),c=(k+.5)/6.+.05*sin(t*.37+k*2.1+vS),e=1.-abs(c*2.-1.);float a=(.26+.40*n(vec2(k*3.3+vS*2.,t*.85))+.26*n(vec2(k*5.1,t*2.3+vS)))*(.55+.75*sqrt(max(e,0.))),w=.085+.055*n(vec2(k+vS,t*.5));float y=v/max(a*uK,.05);float q=1.-abs(u-c)/(w*(1.-.72*y)+.004);f=max(f,smoothstep(0.,.75,q)*(1.-smoothstep(.55,1.05,y)));}
        float d=n(vec2(vU.x*13.+vS,v*9.-t*3.6))*.55+n(vec2(vU.x*27.,v*17.-t*5.))*.25;f*=smoothstep(-.12,.55,f+d*.75-v*.45);f*=smoothstep(0.,.05,v);
        vec3 c=mix(vec3(.62,.07,.004),vec3(1.,.34,.035),smoothstep(.10,.55,f));c=mix(c,vec3(1.,.80,.36),smoothstep(.55,1.,f+.18*(1.-v*2.)));float a=smoothstep(.02,.55,f)*(.55+.35*(1.-v));gl_FragColor=vec4(c*a*(.85+.45*f),a*.55);}`}));
  mute(flame);flame.renderOrder=6;flame.name='HearthFlame';flame.userData.old=old;return flame;
}
/* ---------- 每一格 ---------- */
let fireK=.8,lampK=1,sceneHour=-1;
function weather(){try{return c.rain?c.rain():0;}catch(e){return 0;}}
function weights(dt){
  const h=c.hour(),k=houseSky(h),s=houseSun(h),rain=Math.min(1,weather()),dim=1-.45*rain,day=Math.min(1,(k[0]+k[1]+k[2])/4.2),on=l=>l&&l.visible&&l.intensity>.01;
  lampK+=((on(lights.lamp)?1:0)-lampK)*Math.min(1,dt*9);const f=lights.fire,fi=f&&f.visible?f.intensity:0;fireK+=(Math.min(1.5,fi/.85)-fireK)*Math.min(1,dt*14);const wl=on(lights.w0)||on(lights.w1)?1:0,oil=on(lights.oil)?.12:0;
  const a=.42+.58*(1-day);U.uSky.value.fromArray(k).multiplyScalar(EX.sky*dim);U.uSunB.value.set(1,.80,.55).multiplyScalar(EX.sunB*s.i*(1-rain));U.uSunC.value.set(1.,.86-.30*s.warm,.70-.46*s.warm).multiplyScalar(EX.sun*s.i*(1-rain)*(1-.35*s.warm));U.uSunD.value.fromArray(s.d).normalize();
  U.uLamp.value.set(1,.735,.44).multiplyScalar(EX.lamp*a*(lampK+oil));U.uFire.value.set(1,.47,.17).multiplyScalar(EX.fire*fireK*(.55+.45*a));U.uTank.value.set(.24-.04*seaK,.80-.12*seaK,.74+.26*seaK).multiplyScalar(EX.tank*Math.min(2.1,.55+.45*tankK)*(.30+.70*(1-day)));U.uWall.value.set(1,.70,.40).multiplyScalar(EX.wall*wl*wallOn*a);
  U.uGlowC.value.set(1,.80,.53).multiplyScalar(lampK*(1.3+1.5*(1-day)));U.uGlowW.value.set(1,.76,.48).multiplyScalar(wl*(1.2+1.2*(1-day)));U.uWind.value=.28+.5*rain;U.uRain.value=rain;
  let i=1;while(HOURS[i][0]<h)i++;const A=HOURS[i-1],B=HOURS[i];U.uViewA.value=viewTex(A[1]);U.uViewB.value=viewTex(B[1]);U.uViewK.value=(h-A[0])/(B[0]-A[0]);U.uViewL.value=(1.0+.30*day)*(1-.35*rain);
}
const EX={sky:46,sunB:46,sun:5.6,lamp:2.9,fire:3.8,tank:6.2,wall:1.25};
/* 反光用的環境：站在房間中央拍六面。燈光或時辰變了才重拍，一格拍一面 */
let cubes=null,cur=0,cubeCam=null,face=6,cubeSig='',cubeT=0;
function probe(dt){
  cubeT-=dt;const h=c.hour(),sig=[Math.round(h*2),lampK>.5?1:0,U.uGlowW.value.x>.1?1:0,Math.round(U.uRain.value*2)].join();if(face>=6&&(dirty||sig!==cubeSig)&&cubeT<=0&&!todo.length){face=0;cubeSig=sig;dirty=false;cubeT=2.2;}
  if(face>=6)return;if(!cubes){const mk=()=>new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding});cubes=[mk(),mk()];cubeCam=new T.CubeCamera(.05,30,cubes[0]);cubeCam.position.copy(U.uCubeP.value);}
  const cube=cubes[1-cur];cubeCam.updateMatrixWorld(true);cube.texture.generateMipmaps=face===5;const vis=hideFor(true);U.uMirOn.value=0;draw(()=>{R.setRenderTarget(cube,face);R.clear();R.render(S,cubeCam.children[face]);});vis();face++;if(face===6){U.uCube.value=cube.texture;U.uCubeOn.value=1;cur=1-cur;}
}
/* 拍倒影、環境時不要的東西：飄著的提示、火星 */
function hideFor(all){const L=[];if(air&&air.g.visible){air.g.visible=false;L.push(air.g);}for(const o of S.children)if(o.visible&&(o.isSprite||all&&o.isPoints)){o.visible=false;L.push(o);}return()=>L.forEach(o=>o.visible=true);}
function draw(f){const rt=R.getRenderTarget(),au=R.shadowMap.autoUpdate,bg=S.background,xr=R.xr&&R.xr.enabled;R.shadowMap.autoUpdate=false;if(R.xr)R.xr.enabled=false;try{f();}finally{R.setRenderTarget(rt);R.shadowMap.autoUpdate=au;if(R.xr)R.xr.enabled=xr;S.background=bg;}}
let mir=null;const mCam=new T.PerspectiveCamera(),msz=new T.Vector2(),FLIP=new T.Matrix4().makeScale(1,-1,1);
function mirror(){
  U.uMirOn.value=0;if(!floors.length||!GL2||window.__GFX==='low'||!cam)return;const e=cam.matrixWorld.elements;
  R.getSize(msz);const k=window.__GFX==='high'?.5:.34,w=Math.max(64,Math.round(msz.x*k)),h=Math.max(64,Math.round(msz.y*k));if(!mir)mir=new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding});if(mir.width!==w||mir.height!==h)mir.setSize(w,h);
  cam.updateMatrixWorld(true);mCam.matrixAutoUpdate=false;mCam.projectionMatrix.copy(cam.projectionMatrix);mCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mCam.matrixWorld.copy(cam.matrixWorld).premultiply(FLIP).multiply(FLIP);mCam.matrixWorldInverse.copy(mCam.matrixWorld).invert();mCam.matrix.copy(mCam.matrixWorld);
  U.uMirM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
  const vis=hideFor(false);floors.forEach(f=>f.visible=false);try{draw(()=>{R.setRenderTarget(mir);R.clear();R.render(S,mCam);});U.uMir.value=mir.texture;U.uMirOn.value=1;}catch(err){U.uMirOn.value=0;}finally{floors.forEach(f=>f.visible=true);vis();}
}
function before(dt){
  if(!setG||failed||!S)return;if(setG.parent!==S)S.add(setG);scanT-=dt;if(scanT<=0){scanT=.25;scan();}work(todo.length>40?14:7);
  U.uT.value+=dt;if(garden)garden.tick(dt);if(flame){flame.visible=flame.userData.old.visible&&fireK>.04;flame.material.uniforms.uK.value=Math.min(1.35,.25+.85*fireK);}fan.rotation.y-=dt*2.4;weights(dt);airTick();tags(dt);probe(dt);mirror();
}
/* 提示牌：靠近或看著它才出現，大小固定，不再滿屋子飄字 */
const tp=V(),td=V();
function skin(o){
  const raw=String(o.userData.txt),txt=raw.replace(/^[^\p{L}\p{N}]+/u,''),gold=!!o.userData.g,k=o.userData.hc||(o.userData.hc=document.createElement('canvas'));k.width=620;k.height=150;const g=k.getContext('2d');g.clearRect(0,0,620,150);g.font='600 50px "Noto Sans TC","Noto Sans CJK TC",sans-serif';const w=Math.min(604,g.measureText(txt).width+122),x=(620-w)/2;
  g.beginPath();g.moveTo(x+48,27);g.arcTo(x+w,27,x+w,123,48);g.arcTo(x+w,123,x,123,48);g.arcTo(x,123,x,27,48);g.arcTo(x,27,x+w,27,48);g.closePath();const q=g.createLinearGradient(0,27,0,123);q.addColorStop(0,'rgba(24,46,50,.90)');q.addColorStop(1,'rgba(10,24,28,.92)');g.fillStyle=q;g.fill();g.lineWidth=2.5;g.strokeStyle=gold?'rgba(240,205,144,.95)':'rgba(223,247,238,.42)';g.stroke();
  g.strokeStyle=gold?'#f0cd90':'#bfe0d6';g.lineWidth=5;g.beginPath();g.arc(x+45,75,13,0,7);g.stroke();g.fillStyle=g.strokeStyle;g.beginPath();g.arc(x+45,75,5,0,7);g.fill();g.fillStyle=gold?'#ffe9c4':'#eef6f2';g.textBaseline='middle';g.textAlign='left';g.fillText(txt,x+74,77,w-96);
  if(!o.userData.ht){const t=new T.CanvasTexture(k);t.encoding=T.sRGBEncoding;t.anisotropy=4;o.userData.ht=t;owned.push(t);}o.userData.ht.needsUpdate=true;o.userData.hs=raw+gold;
}
function tags(dt){
  if(!cam)return;cam.getWorldDirection(td);const cp=cam.position;let best=null,bs=.0;const L=[];
  for(const o of S.children)if(o.isSprite&&o.userData&&o.userData.txt!==undefined){L.push(o);tp.copy(o.position).sub(cp);const d=tp.length(),k=tp.dot(td)/Math.max(.01,d);o.userData.hd=d;o.userData.hk=k;const s=Math.max(0,k-.80)*5*Math.max(.15,1.25-d/5.5);if(o.visible&&s>bs){bs=s;best=o;}}
  for(const o of L){const d=o.userData.hd,t=o===best?1:0,m=o.material;m.transparent=true;if(o.userData.hs!==String(o.userData.txt)+!!o.userData.g)skin(o);if(m.map!==o.userData.ht){m.map=o.userData.ht;m.needsUpdate=true;}const w=Math.min(1.15,.105*d+.10);o.scale.set(w,w*.2419,1);m.opacity+=(t-m.opacity)*Math.min(1,dt*7);m.depthTest=false;}
}
function wrap(h){
  home=h;S=h.scene;cam=h.cam;const o={};for(const k of Object.keys(h)){const d=Object.getOwnPropertyDescriptor(h,k);if(d.get)Object.defineProperty(o,k,d);else o[k]=h[k];}
  o.enter=()=>{const r=h.enter();S=h.scene;cam=h.cam;dirty=true;cubeSig='';readyAt=heldAt=0;boot();return r;};
  o.render=dt=>{try{before(Math.min(.1,dt||0));}catch(e){if(!failed){failed=true;c.report&&c.report('old-house',e.message);console.warn('old house',e);}}return h.render(dt);};
  o.exit=()=>{const r=h.exit();sleep();return r;};
  return o;
}
/* 離開小屋：貼圖與倒影先從顯示卡放掉，再進來時自動重傳 */
function sleep(){owned.forEach(t=>t.dispose());if(cubes){cubes.forEach(q=>q.dispose());cubes=null;cur=0;}if(mir){mir.dispose();mir=null;}U.uCubeOn.value=0;U.uMirOn.value=0;U.uCube.value=null;face=6;dirty=true;}
/* 黑幕拉開前還缺什麼。房子、牆面貼圖一定要到；家具最多多等一會兒，網路慢時先進屋、擺設陸續到位 */
let readyAt=0,heldAt=0;
function missing(){
  if(failed)return[];const now=performance.now();if(!heldAt)heldAt=now;if(!setG||setG.parent!==S)return['屋內'];
  if(coming>0&&now-heldAt<25000)return['牆面與地板'];if(!readyAt)readyAt=now;
  const busy=typeof createHomeModelQueue==='function'&&createHomeModelQueue.busy&&createHomeModelQueue.busy();if(now-readyAt<9000&&(busy||todo.length||now-readyAt<500))return['家具'];
  return[];
}
return{wrap,before,EX,prepare:boot,missing,ready:()=>!!setG&&!todo.length,get U(){return U;}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={houseFiles,houseModel,houseSky,houseSun,houseProbe,HOUSE_MODELS,createOldHouse};
