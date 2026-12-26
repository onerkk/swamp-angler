/* ===== 入海的熔岩 =====
   路線由 tools/wonders/volcano.py 沿著岩面最陡的方向算好；花紋是美國地質調查局實拍的熔岩瀑布攤平成的循環貼圖（tools/wonders/basalt_tex.py）。
   花紋用「流到這裡花了幾秒」來捲動，不是用距離：坡上慢、落下時愈來愈快，亮紋自己會拉長。 */
function createLava(T,{U,X,HAZE,texture}){
/* 一道熔岩＝貼著岩面的帶子：中間鼓、兩邊貼進岩石裡 */
function ribbon(list){
  const pos=[],uv=[],af=[],ix=[],S=6;let base=0;
  list.forEach((f,i)=>{const p=f.p,n=p.length;if(n<3)return;
    for(let k=0;k<n;k++){const a=p[Math.max(0,k-1)],b=p[Math.min(n-1,k+1)],q=p[k];let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2],l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;const N=[q[3],q[4],q[5]];
      let sx=ty*N[2]-tz*N[1],sy=tz*N[0]-tx*N[2],sz=tx*N[1]-ty*N[0];l=Math.hypot(sx,sy,sz)||1;sx/=l;sy/=l;sz/=l;const u=k/(n-1),fall=Math.min(1,Math.max(0,(-ty-.55)/.35)),w=f.w*.5*(.55+.45*Math.min(1,k/4))*(1-.30*fall+.12*Math.sin(k*.55+i*2)+.10*Math.sin(k*.23+i));
      for(let j=0;j<=S;j++){const c=j/S*2-1,h=.05+.16*(1-c*c)+(j===0||j===S?-.10:0);pos.push(q[0]+sx*c*w+N[0]*h,q[1]+sy*c*w+N[1]*h,q[2]+sz*c*w+N[2]*h);uv.push(j/S,q[6]);af.push(i%2,f.s,u,fall);}
      if(k)for(let j=0;j<S;j++){const a=base+(k-1)*(S+1)+j,b=a+S+1;ix.push(a,b,a+1,a+1,b,b+1);}}
    base+=n*(S+1);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aF',new T.Float32BufferAttribute(af,4));g.setIndex(ix);g.computeBoundingSphere();
  const t=texture('lavafall.webp');t.wrapS=T.ClampToEdgeWrapping;t.wrapT=T.RepeatWrapping;
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:Object.assign({uFlow:{value:t}},X),transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:'attribute vec4 aF;varying vec2 vUv;varying vec4 vF;varying vec3 vWP;void main(){vUv=uv;vF=aF;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform sampler2D uFlow;uniform float uT,uEmber,uNight;varying vec2 vUv;varying vec4 vF;varying vec3 vWP;${HAZE}
     vec4 flow(float x,float s,float k,float o){return texture2D(uFlow,vec2((clamp(x,.02,.98)+vF.x)*.5,(uT-s)*k+vF.y+o));}
     void main(){float x=vUv.x,s=vUv.y;x+=.05*sin(s*1.7+vF.y*20.)*(1.-vF.w);vec4 a=flow(x,s,.21,0.),b=flow(1.-x,s,.31,.37);
     float h=clamp(a.a*1.1+(b.a-.5)*.35,0.,1.),edge=smoothstep(0.,.13,vUv.x)*smoothstep(1.,.87,vUv.x),al=smoothstep(.16,.52,h)*edge*smoothstep(0.,.05,vF.z);
     al*=mix(1.,smoothstep(.30,.62,b.a*.6+a.a*.5+.16*sin(vUv.x*19.+vF.y*9.+s*2.)),vF.w*.85);          // 落下時裂成幾股
     if(al<.02)discard;vec3 c=mix(a.rgb,max(a.rgb,b.rgb*.9),.45*b.a);c*=c;float hot=dot(c,vec3(.5,.4,.1));
     c=c*vec3(1.55,1.05,.62)+vec3(1.,.44,.06)*pow(hot,2.2)*mix(1.9,1.1,uNight);c*=mix(1.,.72,smoothstep(.55,1.,vF.z)*(1.-vF.w));c*=mix(vec3(1.),vec3(1.,.72,.42),uNight);gl_FragColor=vec4(c*uEmber*mix(.98,.58,uNight),al);
     #include <tonemapping_fragment>
     if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
     #include <encodings_fragment>
     }`}));m.renderOrder=1;m.name='LavaFalls';return m;
}
/* 熔岩碰到冷海水會炸開：每隔幾秒一陣，噴出帶火星的碎塊 */
function sparks(list,n){
  const p=new Float32Array(n*3),r=new Float32Array(n*4);for(let i=0;i<n;i++){const f=list[i%list.length].p,e=f[f.length-1],q=k=>{const v=Math.sin(i*91.7+k*47.3)*43758.5;return v-Math.floor(v);};p.set([e[0],.2,e[2]],i*3);r.set([q(1),q(2),q(3),(i%list.length)*1.37],i*4);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('aR',new T.BufferAttribute(r,4));
  const m=new T.Points(g,new T.ShaderMaterial({uniforms:Object.assign({uPx:{value:600}},X),transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'attribute vec4 aR;uniform float uT,uPx;varying float vA;void main(){float per=5.5+aR.w*.7,q=uT/per+aR.w*.37,c=floor(q),t=fract(q)*per-aR.z*.35;float k=fract(sin(c*12.9898+aR.w*4.)*43758.5453);vec3 o=position;float a=aR.x*6.2832,u=2.5+5.*aR.y;float pw=.35+.95*k;o+=vec3(cos(a)*u*.55,(5.5+7.*aR.y*aR.z)*pw,sin(a)*u*.55)*t;o.y-=4.9*t*t;vA=step(0.,t)*smoothstep(1.7,.25,t)*step(.35,k)*step(0.,o.y);vec4 v=modelViewMatrix*vec4(o,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.05+.13*aR.z*aR.z)*uPx/max(-v.z,.5),1.2,16.)*step(.001,vA);}',
    fragmentShader:'uniform float uEmber;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=exp(-d*d*3.5);gl_FragColor=vec4(mix(vec3(1.,.12,.01),vec3(1.,.62,.18),vA*a)*a*vA*2.2*uEmber,1.);\n#include <encodings_fragment>\n}'}));
  m.frustumCulled=false;m.renderOrder=3;m.name='LavaSparks';return m;
}
return{ribbon,sparks};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createLava};
