/* ===== 底片（最後一道調色） =====
   主畫面全部畫完之後做一次：把畫面縮成很小的一張模糊圖，同一張圖做三件事——
   1. 亮部暈光（太陽、水面反光、燈火）；2. 局部對比：每一點和周圍的平均比，拉開差距，灰濛濛的晨昏才有層次；
   3. 分區調色：暗部偏冷、亮部偏暖，程度跟著太陽高度走。最後加一點暗角與雜點（消除天空漸層的色帶）。
   只多一次全螢幕繪製和兩張很小的模糊圖；低畫質不開 */
function createFilm({renderer:R,U,grab}){
  const T=THREE,oc=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.PlaneGeometry(2,2),size=new T.Vector2();
  const u={tSrc:{value:null},tSoft:{value:null},uStep:{value:new T.Vector2()},uBloom:{value:.3},uClar:{value:.2},uCurve:{value:.2},uSat:{value:1.06},uLo:{value:new T.Vector3(1,1,1)},uHi:{value:new T.Vector3(1,1,1)},uVig:{value:.18},uSeed:{value:0},uBlack:{value:0},uDark:{value:0}};
  const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass=(fs)=>{const m=new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'uniform sampler2D tSrc,tSoft;uniform vec2 uStep;uniform float uBloom,uClar,uCurve,uSat,uVig,uSeed,uBlack,uDark;uniform vec3 uLo,uHi;varying vec2 vUv;'+fs,depthTest:false,depthWrite:false}),q=new T.Mesh(geo,m),s=new T.Scene();q.frustumCulled=false;s.add(q);return s;};
  const blur=pass('void main(){vec3 c=texture2D(tSrc,vUv).rgb*.204;for(int i=1;i<5;i++){float w=i==1?.180:i==2?.124:i==3?.067:.027;vec2 o=uStep*(float(i)*1.45);c+=(texture2D(tSrc,vUv+o).rgb+texture2D(tSrc,vUv-o).rgb)*w;}gl_FragColor=vec4(c,1.);}');
  const last=pass(`float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uSeed)*43758.5453);}
    void main(){vec3 c=texture2D(tSrc,vUv).rgb,s=texture2D(tSoft,vUv).rgb;float l=dot(c,vec3(.299,.587,.114)),m=dot(s,vec3(.299,.587,.114));
     c=max(c+(l-m)*uClar*(1.-.55*abs(l-.5)*2.)*vec3(1.),0.);c=max((c-uBlack)/(1.-uBlack),0.);
     vec3 b=max(s-.52,0.)*2.08;b*=b;c=1.-(1.-min(c,1.))*(1.-min(b*uBloom,.9));
     c=mix(c,c*c*(3.-2.*c),uCurve);l=dot(c,vec3(.299,.587,.114));c*=mix(uLo,uHi,smoothstep(.10,.68,l));
     float g=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,uSat+(1.-g)*.05);
     // 人眼在暗處看不出顏色：夜裡只有燈火和被照亮的地方保留彩度，其餘偏藍灰
     c=mix(c,mix(l*vec3(.80,.95,1.22),c,.30+.70*smoothstep(.16,.58,max(c.r,l))),uDark);
     vec2 q=vUv-.5;c*=1.-uVig*smoothstep(.18,.62,dot(q,q)*1.35);c+=(h(gl_FragCoord.xy)-.5)*.010;gl_FragColor=vec4(c,1.);}`);
  let a=null,b=null,w=0,hh=0,frame=0;
  function ensure(){R.getDrawingBufferSize(size);const W=Math.max(32,Math.round(size.x/10)),H=Math.max(32,Math.round(size.y/10));if(a&&W===w&&H===hh)return;release();w=W;hh=H;const o={minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false};a=new T.WebGLRenderTarget(w,hh,o);b=new T.WebGLRenderTarget(w,hh,o);}
  const mix=(x,y,k)=>x+(y-x)*k,set=(v,x,y,z)=>v.set(x,y,z);
  /* 太陽越低越暖、反差越大；夜裡暗部偏藍；下雨和陰天收斂 */
  function mood(){
    const sy=U.uSunDisk.value.y,day=U.uDay.value,vis=U.uSunVis.value,rain=U.uRain.value,low=Math.max(0,1-Math.abs(sy-.10)/.34)*Math.min(1,day*1.6),night=1-Math.min(1,day*2.2),k=low*(.35+.65*vis);
    set(u.uLo.value,mix(mix(.975,.93,k),.90,night),mix(.995,.975,k),mix(mix(1.03,1.075,k),1.09,night));set(u.uHi.value,mix(1.02,1.065,k),mix(1.005,1.0,k),mix(.985,.925,k));
    u.uClar.value=mix(.24,.40,k)*(1-.35*night);u.uCurve.value=mix(mix(.20,.30,k),.10,night)*(1-.3*rain);u.uBloom.value=mix(mix(.22,.62,k),.80,night);u.uSat.value=mix(mix(1.06,1.10,k),.98,night)*(1-.10*rain);u.uVig.value=mix(.20,.26,night);u.uBlack.value=mix(.012,.030,k)*(1-night);u.uDark.value=night*.92;
  }
  function render(){
    ensure();mood();const prev=R.getRenderTarget(),ac=R.autoClear,tone=R.toneMapping,enc=R.outputEncoding;
    try{const src=grab();R.toneMapping=T.NoToneMapping;R.outputEncoding=T.LinearEncoding;R.autoClear=true;
      u.tSrc.value=src;u.uStep.value.set(1/w,0);R.setRenderTarget(a);R.render(blur,oc);u.tSrc.value=a.texture;u.uStep.value.set(0,1/hh);R.setRenderTarget(b);R.render(blur,oc);
      u.tSrc.value=b.texture;u.uStep.value.set(2.2/w,0);R.setRenderTarget(a);R.render(blur,oc);u.tSrc.value=a.texture;u.uStep.value.set(0,2.2/hh);R.setRenderTarget(b);R.render(blur,oc);
      u.tSrc.value=src;u.tSoft.value=b.texture;u.uSeed.value=(frame=(frame+1)%64)*.37;R.setRenderTarget(prev);R.autoClear=false;R.render(last,oc);
    }finally{R.toneMapping=tone;R.outputEncoding=enc;R.autoClear=ac;R.setRenderTarget(prev);}
  }
  function release(){if(a){a.dispose();b.dispose();a=b=null;}w=hh=0;}
  return{render,release,uniforms:u,mood};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createFilm};
