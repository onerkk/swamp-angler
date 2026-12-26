/* ===== 立體樹林 =====
   樹形、枝幹、葉片都來自實物掃描（tools/trees 離線產生）：枝幹是簡化後的掃描網格，樹冠是一簇簇真葉片拍成的葉簇面，
   照原本的位置與方向排回去，所以繞著看每個角度都不同、前後葉簇會互相遮擋。
   依距離分三級，再遠才換成貼圖。每次只把鏡頭看得到的樹送去畫。 */
/* 樹擋在鏡頭和人中間時，擋住的那一塊變成半透明網點；w＝0 關閉。angler.js 每格更新 */
const GROVE_SEE={value:{x:0,y:0,z:0,w:0}};
function createGrove(T,c){
'use strict';
const {X,U,HAZE,tex,path,tier}=c;let geo=null,wait=[],asked=0;
const mat=new T.ShaderMaterial({side:T.DoubleSide,extensions:{derivatives:true},
  uniforms:Object.assign({uLf:{value:tex('leaf_d.webp')},uLn:{value:tex('leaf_n.webp')},uBk:{value:tex('bark_d.jpg')},uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith,uWindV:U.uWind,uSee:GROVE_SEE},X),
  vertexShader:`attribute vec4 aQ;attribute vec4 aT;attribute vec2 aK;uniform float uT;uniform vec3 uWindV;varying vec2 vUv;varying vec3 vWP,vN;varying vec4 vQ;varying vec3 vK,vLp;varying float vI5;
   void main(){vLp=position*aT.w;vI5=step(4.5,aK.x);float s=aT.w,a=fract(sin(dot(aT.xz,vec2(12.9,78.2)))*43758.5)*6.283,cc=cos(a),sn=sin(a);mat2 M=mat2(cc,sn,-sn,cc);
    vec3 p=position*s;p.xz*=.86+.3*fract(a*3.7);
    float g=.22+uWindV.z,lean=position.y*position.y;p.x+=sin(uT*1.15+aT.x*.21+aT.z*.17)*lean*s*.022*g;p.z+=cos(uT*.93+aT.x*.19)*lean*s*.017*g;
    p+=aQ.b*aQ.g*vec3(sin(uT*3.1+aQ.a*40.+p.x*2.),sin(uT*3.9+aQ.a*61.)*.7,cos(uT*2.7+aQ.a*33.+p.z*2.))*.045*g;
    p.xz=M*p.xz;vec3 n=normal;n.xz=M*n.xz;vec4 w=modelMatrix*vec4(aT.xyz+p-vec3(0.,.06*s,0.),1.);
    vWP=w.xyz;vN=normalize(mat3(modelMatrix)*n);vUv=uv;vQ=aQ;vK=vec3(aK.y,fract(a*5.13),s);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D uLf,uLn,uBk;uniform vec3 uLC,uHz,uZe,uSun;uniform float uSunK,uLight,uNight,uRainK,uSnow;uniform vec4 uLamp,uSee;uniform vec3 uFill;varying vec2 vUv;varying vec3 vWP,vN;varying vec4 vQ;varying vec3 vK,vLp;varying float vI5;
   ${HAZE}
   void main(){
    if(uSee.w>0.){vec3 a=vWP-cameraPosition,b=uSee.xyz-cameraPosition;float t=dot(a,b)/dot(b,b);if(t<.93){float r=mix(.34,.62,clamp(t,0.,1.)),d=min(length(a-b*max(t,0.)),max(0.,length(a)-.35));vec2 g=mod(gl_FragCoord.xy,4.);float h=fract(dot(floor(g),vec2(.4375,.3125))+.03);if(h<uSee.w*(1.-smoothstep(r*.45,r,d))*.94)discard;}}
    vec3 V=normalize(cameraPosition-vWP),N=normalize(vN),n=N,al;float snowy=0.,ao=vQ.r,leaf=step(.5,vQ.b),far=clamp(length(vWP-cameraPosition)/140.,0.,1.);
    if(leaf>.5){vec3 q=texture2D(uLn,vUv).rgb;if(q.b<mix(.46,.27,far)+vI5*.10)discard;
      vec3 q0=dFdx(vWP),q1=dFdy(vWP);vec2 s0=dFdx(vUv),s1=dFdy(vUv);vec3 tx=normalize(q0*s1.y-q1*s0.y+1e-6),ty=normalize(q1*s0.x-q0*s1.x+1e-6);
      n=normalize(N+(tx*(q.x*2.-1.)+ty*(q.y*2.-1.))*mix(.85,.35,far));
      al=texture2D(uLf,vUv).rgb;al*=al;al*=mix(vec3(.62,.92,.52),vec3(.98,1.0,.50),vK.y*vK.y)*mix(.78,1.14,vQ.a)*1.06*mix(1.,.66,vI5);}
    else{   // 樹皮：簡化過的枝幹網格有些面的貼圖座標跨過接縫，會被拉成一條條橫紋。改成依實際位置投影，紋理永遠順著樹幹往上長
      vec3 d0=dFdx(vLp),d1=dFdy(vLp),w=abs(cross(d0,d1));w=pow(w/max(length(w),1e-12),vec3(3.));w/=w.x+w.y+w.z;
      vec3 b0=texture2D(uBk,vLp.zy*vec2(1.05,.52)).rgb,b1=texture2D(uBk,vLp.xz*.9).rgb,b2=texture2D(uBk,vLp.xy*vec2(1.05,.52)+.37).rgb;al=b0*w.x+b1*w.y+b2*w.z;
      float h=dot(al,vec3(.33)),kb=(1.-smoothstep(6.,34.,length(vWP-cameraPosition)))*.055;vec3 sx=dFdx(vWP),sy=dFdy(vWP),r1=cross(sy,N),r2=cross(N,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);n=normalize(abs(dt)*N-kb*gr);
      al*=al*mix(vec3(.95,.90,.84),vec3(.80,.88,.62),smoothstep(.35,.85,N.y*.5+.5)*.55);al*=mix(.62,1.,smoothstep(.0,.9,vLp.y));}
    if(uSnow>0.){float q=fract(sin(dot(floor(vWP*vec3(9.,5.,9.)),vec3(12.9,78.2,37.7)))*43758.5),sn=smoothstep(.22,.70,mix(n.y,.40+.35*N.y,far)+.40*(q-.5)*(1.-far*.6))*uSnow*(.35+.6*ao);al=mix(al*mix(1.,.62,uSnow),vec3(.76,.83,.92),sn);snowy=sn;}   // 積雪壓在枝葉朝上的一面
    // 樹冠自己的陰影：背光面與內部葉子較暗，向陽面亮；逆光時葉片透光
    float nl=dot(n,uSun),side=smoothstep(-.55,.50,dot(N,uSun)),lit=side*mix(.30,1.,ao);
    float dif=max(nl*.72+.28,0.)*lit,back=pow(max(0.,dot(-V,uSun)*.5+.5),4.)*leaf*(1.-snowy)*mix(.25,1.,ao)*smoothstep(-.9,.2,dot(N,uSun)+.4);
    vec3 sky=(mix(uHz,uZe,.5+.42*n.y)+uFill)*mix(.42,1.,n.y*.5+.5),gnd=vec3(.16,.19,.08)*(.5-.5*n.y)*uLight;
    float open=ao*mix(.45,1.,vK.x),wet=uRainK*.6;
    vec3 col=al*((sky*.98+gnd)*open*mix(1.,.45,uNight)+uLC*uSunK*(dif*1.02+back*vec3(.95,1.15,.32)*.85)*mix(.35,1.,vK.x));
    vec3 H=normalize(V+uSun);col+=uLC*uSunK*pow(max(dot(n,H),0.),mix(22.,60.,wet))*leaf*lit*(.055+.12*wet);
    col+=al*vec3(.036,.055,.092)*uNight*(.5+.5*n.y)*mix(.55,1.,ao)*2.1;
    vec3 L=uLamp.xyz-vWP;col+=al*vec3(1.,.74,.45)*uLamp.w*(.6+.4*dot(n,normalize(L)))/(1.+dot(L,L)*.02);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
    #include <encodings_fragment>
   }`});
function load(f){if(geo)return f(geo);wait.push(f);if(asked)return;asked=1;
  new T.GLTFLoader().load(path+'trees.glb',g=>{const o={};g.scene.traverse(m=>{if(!m.isMesh)return;const k=(m.name.match(/[a-e][0-2]/)||m.parent.name.match(/[a-e][0-2]/)||[])[0],q=m.geometry;if(!k)return;if(q.attributes.color){q.setAttribute('aQ',q.attributes.color);q.deleteAttribute('color');}o[k]=q;});geo=o;wait.splice(0).forEach(f=>f(o));},undefined,()=>{asked=0;});}
/* 每個地點一片林子。A：x,y,z,高度；B：種類(0–4),受光。種類 0、1 闊葉樹，2 灌木，3、4 冷杉，5 岩簷垂下的藤蔓 */
const KIND=['a','b','c','d','d','e'];
function plant(root,A,B,card,opt){
  const n=A.length/4,sets={};let ready=false,last=null;const cap=[Math.min(n,520),Math.min(n,2600),Math.min(n,7000)];
  load(G=>{
    for(const k of new Set(Array.from({length:n},(_,i)=>KIND[B[i*2]|0])))for(let l=0;l<3;l++){const src=G[k+l];if(!src)continue;const g=new T.InstancedBufferGeometry();g.index=src.index;for(const a in src.attributes)g.setAttribute(a,src.attributes[a]);
      const a=new T.InstancedBufferAttribute(new Float32Array(cap[l]*4),4),b=new T.InstancedBufferAttribute(new Float32Array(cap[l]*2),2);a.setUsage(T.DynamicDrawUsage);b.setUsage(T.DynamicDrawUsage);g.setAttribute('aT',a);g.setAttribute('aK',b);g.instanceCount=0;
      const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=-3;m.name='Grove-'+k+l;m.visible=false;root.add(m);sets[k+l]={m,g,a,b,n:0};}
    ready=true;last=null;});
  const CA=card.geometry.attributes.aT,CB=card.geometry.attributes.aK;CA.setUsage(T.DynamicDrawUsage);CB.setUsage(T.DynamicDrawUsage);
  const cx=new T.Vector3(),leaves=()=>!!(mat.uniforms.uLf.value.image&&mat.uniforms.uLn.value.image);
  /* 選出畫面扇形內的樹並依距離分級。扇形左右各放寬 14 度，轉頭時不會看到樹突然冒出來 */
  function update(eye,yaw,half,frac,show,lim=1e9){
    if(!show){for(const k in sets)sets[k].m.visible=false;card.visible=false;last=null;return;}
    const t=tier(),big=n>6000,R=opt?.ring?opt.ring.map(v=>v*(t==='low'?.42:t==='mid'?.72:1)):(t==='low'?[0,22,60]:t==='mid'?(big?[13,38,90]:[15,46,120]):big?[20,56,135]:[25,74,195]);   // 樹特別多的峰林，距離等級收緊
    const full=ready&&leaves();   // 葉片貼圖還沒到，近處也先用拍好的整樹圖
    if(last&&last.full===full&&Math.hypot(eye.x-last.x,eye.z-last.z)<1.2&&Math.abs(eye.y-last.y)<2&&Math.abs(Math.atan2(Math.sin(yaw-last.yaw),Math.cos(yaw-last.yaw)))<.07&&last.t===t&&last.f===frac&&last.lim===lim)return;
    last={full,x:eye.x,y:eye.y,z:eye.z,yaw,t,f:frac,lim};for(const k in sets)sets[k].n=0;let far=0;
    const w=Math.min(1.55,half+.25),fx=-Math.sin(yaw),fz=-Math.cos(yaw),all=w>=1.5,cw=Math.cos(w),sw=Math.sin(w),N=Math.round(n*frac);
    for(let i=0;i<N;i++){const x=A[i*4]-eye.x,y=A[i*4+1]-eye.y,z=A[i*4+2]-eye.z,s=A[i*4+3];
      if(!all){const f=x*fx+z*fz,r=Math.abs(x*fz-z*fx);if(r*cw-f*sw>s*1.4)continue;}
      const d=Math.sqrt(x*x+y*y+z*z)-s*.3;if(d>lim)continue;const l=d<R[0]?0:d<R[1]?1:d<R[2]?2:3,q=full&&l<3?sets[KIND[B[i*2]|0]+l]:null;
      if(q&&q.n<cap[l]){const j=q.n++;q.a.array.set(A.subarray(i*4,i*4+4),j*4);q.b.array.set(B.subarray(i*2,i*2+2),j*2);}
      else if(B[i*2]<4.5){CA.array.set(A.subarray(i*4,i*4+4),far*4);CB.array.set(B.subarray(i*2,i*2+2),far*2);far++;}}
    for(const k in sets){const q=sets[k];q.g.instanceCount=q.n;q.m.visible=q.n>0;if(q.n){q.a.updateRange.count=q.n*4;q.b.updateRange.count=q.n*2;q.a.needsUpdate=q.b.needsUpdate=true;}}
    card.geometry.instanceCount=far;card.visible=far>0;CA.updateRange.count=far*4;CB.updateRange.count=far*2;CA.needsUpdate=CB.needsUpdate=true;void cx;
  }
  /* 倒影：同一批樹換成最精簡的網格來畫，畫完換回來 */
  const slim={};
  function reflect(on){for(const k in sets){const l=+k[1];if(l>1)continue;const q=sets[k],lo=sets[k[0]+'2'];if(!lo)continue;let g=slim[k];if(!g){g=slim[k]=new T.InstancedBufferGeometry();g.index=lo.g.index;for(const a in lo.g.attributes)g.setAttribute(a,lo.g.attributes[a]);g.setAttribute('aT',q.a);g.setAttribute('aK',q.b);}g.instanceCount=q.n;q.m.geometry=on?g:q.g;}}
  return{update,reflect,sets,stats:()=>Object.fromEntries(Object.entries(sets).map(([k,q])=>[k,q.n]))};
}
return{plant,mat};
}
