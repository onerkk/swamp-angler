/* ===== 底片（最後一道調色） =====
   主畫面全部畫完之後做一次：把畫面縮成很小的一張模糊圖，同一張圖做三件事——
   1. 亮部暈光（太陽、水面反光、燈火）；2. 局部對比：每一點和周圍的平均比，拉開差距，灰濛濛的晨昏才有層次；
   3. 分區調色：暗部偏冷、亮部偏暖，程度跟著太陽高度走。最後加一點暗角與雜點（消除天空漸層的色帶）。
   只多一次全螢幕繪製和兩張很小的模糊圖；低畫質不開 */
function createFilm({renderer:R,U,grab,lens}){
  const T=THREE,oc=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.PlaneGeometry(2,2),size=new T.Vector2();
  const u={tSrc:{value:null},tSoft:{value:null},uStep:{value:new T.Vector2()},uBloom:{value:.3},uClar:{value:.2},uCurve:{value:.2},uSat:{value:1.06},uLo:{value:new T.Vector3(1,1,1)},uHi:{value:new T.Vector3(1,1,1)},uVig:{value:.18},uSeed:{value:0},uBlack:{value:0},uDark:{value:0},uPx:{value:new T.Vector2(.001,.001)},uSharp:{value:.18},tLens:{value:null},uLensK:{value:new T.Vector2(.3,.3)}};
  const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass=(fs,defines={})=>{const m=new T.ShaderMaterial({uniforms:u,defines,vertexShader:VS,fragmentShader:'uniform sampler2D tSrc,tSoft,tLens;uniform vec2 uLensK;uniform vec2 uStep,uPx;uniform float uBloom,uClar,uCurve,uSat,uVig,uSeed,uBlack,uDark,uSharp;uniform vec3 uLo,uHi;varying vec2 vUv;'+fs,depthTest:false,depthWrite:false}),q=new T.Mesh(geo,m),s=new T.Scene();q.frustumCulled=false;s.add(q);return s;};
  const blur=pass('void main(){vec3 c=texture2D(tSrc,vUv).rgb*.204;for(int i=1;i<5;i++){float w=i==1?.180:i==2?.124:i==3?.067:.027;vec2 o=uStep*(float(i)*1.45);c+=(texture2D(tSrc,vUv+o).rgb+texture2D(tSrc,vUv-o).rgb)*w;}gl_FragColor=vec4(c,1.);}');
  const lastFS=`float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uSeed)*43758.5453);}
    // 邊緣用鄰點判斷方向後抹平鋸齒；沒有邊緣的地方反過來稍微銳利，解析度調低時也不糊
    vec3 clean(vec2 p){
      vec3 m=texture2D(tSrc,p).rgb,a=texture2D(tSrc,p+uPx*vec2(-1.,-1.)).rgb,b=texture2D(tSrc,p+uPx*vec2(1.,-1.)).rgb,c=texture2D(tSrc,p+uPx*vec2(-1.,1.)).rgb,d=texture2D(tSrc,p+uPx).rgb;
      const vec3 Y=vec3(.299,.587,.114);float lm=dot(m,Y),la=dot(a,Y),lb=dot(b,Y),lc=dot(c,Y),ld=dot(d,Y),lo=min(lm,min(min(la,lb),min(lc,ld))),hi=max(lm,max(max(la,lb),max(lc,ld))),r=hi-lo;
      vec3 sharp=m+(m-(a+b+c+d)*.25)*uSharp*(1.-smoothstep(.05,.34,r));
      if(r<max(.07,hi*.19))return clamp(sharp,0.,1.);
      vec2 q=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld));float k=max((la+lb+lc+ld)*.03125,.0078);q=clamp(q/(min(abs(q.x),abs(q.y))+k),-3.,3.)*uPx;
      vec3 e=.5*(texture2D(tSrc,p+q*-.1666).rgb+texture2D(tSrc,p+q*.1666).rgb),f=e*.5+.25*(texture2D(tSrc,p-q*.5).rgb+texture2D(tSrc,p+q*.5).rgb);float lf=dot(f,Y);
      return mix(sharp,(lf<lo||lf>hi)?e:mix(e,f,.6),smoothstep(max(.07,hi*.19),max(.17,hi*.42),r)*.82);
    }
    void main(){vec3 c=clean(vUv),s=texture2D(tSoft,vUv).rgb;
#ifdef WET
     // 鏡頭上的雨滴：裡面是倒過來、很廣角、糊掉的景色；邊緣光線彎出去所以暗一圈
     {vec4 d=texture2D(tLens,vUv);if(d.a>.004){d.rgb/=d.a;vec2 o=(d.rg*2.-1.)*uLensK,p=vUv-o;vec3 w=texture2D(tSoft,clamp(p,.02,.98)).rgb*.62+texture2D(tSoft,clamp(p-o*.35,.02,.98)).rgb*.38;w*=1.10-.46*d.b;w+=max(texture2D(tSoft,vec2(vUv.x,.90)).rgb-.05,0.)*.16*smoothstep(-.1,-.75,d.g*2.-1.)*(1.-d.b);c=mix(c,w,min(d.a,.94));s=mix(s,w,d.a);}}
#endif
     float l=dot(c,vec3(.299,.587,.114)),m=dot(s,vec3(.299,.587,.114));
     c=max(c+(l-m)*uClar*(1.-.55*abs(l-.5)*2.)*vec3(1.),0.);c=max((c-uBlack)/(1.-uBlack),0.);
     vec3 b=max(s-.52,0.)*2.08;b*=b;c=1.-(1.-min(c,1.))*(1.-min(b*uBloom,.9));
     c=mix(c,c*c*(3.-2.*c),uCurve);l=dot(c,vec3(.299,.587,.114));c*=mix(uLo,uHi,smoothstep(.10,.68,l));
     float g=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,uSat+(1.-g)*.05);
     // 人眼在暗處看不出顏色：夜裡只有燈火和被照亮的地方保留彩度，其餘偏藍灰
     c=mix(c,mix(l*vec3(.80,.95,1.22),c,.30+.70*smoothstep(.16,.58,max(c.r,l))),uDark);
     vec2 q=vUv-.5;c*=1.-uVig*smoothstep(.18,.62,dot(q,q)*1.35);c+=(h(gl_FragCoord.xy)-.5)*.010;gl_FragColor=vec4(c,1.);}`;
  const last=pass(lastFS),lastWet=lens?pass(lastFS,{WET:''}):null;
  let a=null,b=null,w=0,hh=0,frame=0;
  function ensure(){R.getDrawingBufferSize(size);const W=Math.max(32,Math.round(size.x/10)),H=Math.max(32,Math.round(size.y/10));if(a&&W===w&&H===hh)return;release();w=W;hh=H;const o={minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false};a=new T.WebGLRenderTarget(w,hh,o);b=new T.WebGLRenderTarget(w,hh,o);}
  const mix=(x,y,k)=>x+(y-x)*k,set=(v,x,y,z)=>v.set(x,y,z);
  /* 太陽越低越暖、反差越大；夜裡暗部偏藍；下雨和陰天收斂 */
  function mood(){
    const sy=U.uSunDisk.value.y,day=U.uDay.value,vis=U.uSunVis.value,rain=U.uRain.value,low=Math.max(0,1-Math.abs(sy-.10)/.34)*Math.min(1,day*1.6),night=1-Math.min(1,day*2.2),k=low*(.35+.65*vis);
    set(u.uLo.value,mix(mix(.975,.93,k),.90,night),mix(.995,.975,k),mix(mix(1.03,1.075,k),1.09,night));set(u.uHi.value,mix(1.02,1.065,k),mix(1.005,1.0,k),mix(.985,.925,k));
    u.uClar.value=mix(.24,.40,k)*(1-.35*night);u.uCurve.value=mix(mix(.20,.30,k),.10,night)*(1-.3*rain);u.uBloom.value=mix(mix(.22,.62,k),.80,night);u.uSat.value=mix(mix(1.06,1.10,k),.98,night)*(1-.10*rain);u.uVig.value=mix(.11,.24,night);u.uBlack.value=mix(.012,.030,k)*(1-night);u.uDark.value=night*.92;
  }
  function render(){
    ensure();mood();const prev=R.getRenderTarget(),ac=R.autoClear,tone=R.toneMapping,enc=R.outputEncoding;
    try{const src=grab();R.toneMapping=T.NoToneMapping;R.outputEncoding=T.LinearEncoding;R.autoClear=true;
      u.tSrc.value=src;u.uStep.value.set(1/w,0);R.setRenderTarget(a);R.render(blur,oc);u.tSrc.value=a.texture;u.uStep.value.set(0,1/hh);R.setRenderTarget(b);R.render(blur,oc);
      u.tSrc.value=b.texture;u.uStep.value.set(2.2/w,0);R.setRenderTarget(a);R.render(blur,oc);u.tSrc.value=a.texture;u.uStep.value.set(0,2.2/hh);R.setRenderTarget(b);R.render(blur,oc);
      u.tSrc.value=src;u.tSoft.value=b.texture;u.uPx.value.set(1/size.x,1/size.y);u.uSharp.value=.16+.42*(1-(window.__gfxStatus?.fine??1))/.22;u.uSeed.value=(frame=(frame+1)%64)*.37;const wet=lens?.map();if(wet){u.tLens.value=wet;const k=size.x/size.y;u.uLensK.value.set(k>1?.42/k:.42,k>1?.42:.42*k);}R.setRenderTarget(prev);R.autoClear=false;R.render(wet?lastWet:last,oc);
    }finally{R.toneMapping=tone;R.outputEncoding=enc;R.autoClear=ac;R.setRenderTarget(prev);}
  }
  function release(){lens?.release();if(a){a.dispose();b.dispose();a=b=null;}w=hh=0;}
  return{render,release,uniforms:u,mood};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createFilm};
