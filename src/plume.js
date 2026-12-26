/* ===== 水氣與煙 =====
   一團團有厚度的水氣（tools/fx/puff 在體積裡逐步取樣，記下六個方向照過來各有多亮），依太陽方向混光，受光面亮、背光面暗、逆光時邊緣透亮。
   位置由 CPU 直接用時間算，不累積誤差；每格由遠到近排好再畫，前後才不會穿插錯亂。 */
function createPlumes(T,{U,X,HAZE,texture}){
const quad=new T.PlaneGeometry(2,2),fr=x=>x-Math.floor(x),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);},rnd=(i,k)=>fr(Math.sin(i*127.1+k*311.7+4.3)*43758.5453);
let tex=null;
function material(o){
  if(!tex){tex=texture('../../fx/puff.webp');tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;}
  return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:Object.assign({uPuff:{value:tex},uLC:U.uLightCol,uHz:U.uHorizon,uZe:U.uZenith,uTint:{value:new T.Vector3(...(o.tint||[1,1,1]))},uGlow:{value:new T.Vector3(...(o.glow||[1,.30,.06]))},uK:{value:1}},X),
    vertexShader:`attribute vec4 aA,aB;uniform vec3 uSun;varying vec2 vUv;varying vec4 vB;varying vec3 vL,vWP;
     void main(){vec4 w=modelMatrix*vec4(aA.xyz,1.),v=viewMatrix*w;float c=cos(aB.x),s=sin(aB.x);vec2 p=position.xy*aA.w;v.xy+=vec2(c*p.x-s*p.y,s*p.x+c*p.y);vUv=uv;vB=aB;vWP=w.xyz;
     vec3 l=(viewMatrix*vec4(uSun,0.)).xyz;vL=vec3(c*l.x+s*l.y,-s*l.x+c*l.y,l.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform sampler2D uPuff;uniform vec3 uLC,uHz,uZe,uTint,uGlow;uniform float uSunK,uNight,uEmber,uK;varying vec2 vUv;varying vec4 vB;varying vec3 vL,vWP;${HAZE}
     void main(){vec2 q=clamp(vUv,.012,.988),o=vec2(mod(floor(vB.z),4.),floor(floor(vB.z)*.25));vec2 u=(vec2(o.x,3.-o.y)+q)*.25;vec4 a=texture2D(uPuff,u);float L=fract(vB.z),al=a.a*mix(1.,smoothstep(0.,.85,a.a),L)*vB.y*uK*smoothstep(1.5,11.,length(vWP-cameraPosition));   // 愈老愈稀：從邊緣開始散開if(al<.004)discard;
     vec3 b=texture2D(uPuff,u-vec2(0.,.5)).rgb,w=vL*vL;float lit=pow((vL.x>0.?a.r:b.r)*w.x+(vL.y>0.?a.g:b.g)*w.y+(vL.z>0.?b.b:a.b)*w.z,.72);
     float rim=pow(max(0.,-vL.z),3.)*(1.-a.a)*1.5;                 // 逆光：薄的邊緣透亮
     vec3 sky=mix(uHz,uZe,.45),c=uTint*(uLC*uSunK*(lit*.92+rim)*.80+sky*(.34+.44*a.g+.10*b.g));
     c+=uGlow*vB.w*(.10+1.5*pow(b.g,1.4))*(.16+1.1*uNight)*uEmber;gl_FragColor=vec4(c,al);
     #include <tonemapping_fragment>
     if(toneMappingExposure>=0.)gl_FragColor.rgb=wHaze(gl_FragColor.rgb,vWP);
     #include <encodings_fragment>
     }`});
}
/* o.src：[[x,y,z,份量]…]；rise 上升高度、drift 順風飄多遠、r0→r1 大小、life 幾秒走完一輪 */
function make(o){
  const n=o.n,g=new T.InstancedBufferGeometry(),A=new Float32Array(n*4),B=new Float32Array(n*4),a=new T.InstancedBufferAttribute(A,4),b=new T.InstancedBufferAttribute(B,4);a.setUsage(T.DynamicDrawUsage);b.setUsage(T.DynamicDrawUsage);
  g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('uv',quad.attributes.uv);g.setAttribute('aA',a);g.setAttribute('aB',b);g.instanceCount=n;
  const src=[];for(const s of o.src)for(let k=0;k<Math.max(1,Math.round((s[3]||1)*4));k++)src.push(s);
  const m=new T.Mesh(g,material(o));m.frustumCulled=false;m.renderOrder=o.order??3;m.userData.total=n;const D=new Float32Array(n),I=Array.from({length:n},(_,i)=>i),P=new Float32Array(n*8);
  const turb=o.turb??1,near=o.fade??.06;
  /* eye、fwd 是在這個群組自己的座標裡；wind＝[x,z] 風向乘強弱 */
  m.userData.step=(t,eye,fwd,wx,wz)=>{const on=Math.max(1,Math.min(n,g.instanceCount));
    for(let i=0;i<n;i++){const life=o.life*(.78+.44*rnd(i,1)),q=t/life+i*.61803399,cy=Math.floor(q),L=q-cy,r1=rnd(i,cy+2),r2=rnd(i,cy*1.7+9),r3=rnd(i,cy*2.3+5),s=src[Math.floor(r1*src.length)%src.length],k=i*8;
      const r=(o.r0+(o.r1-o.r0)*Math.pow(L,.72))*(.72+.56*r2),up=o.rise*(1-Math.exp(-2.1*L))/.8775*(.72+.5*r3),sw=turb*(.6+2.4*L)*r*.22,a0=r2*40+t*.11;
      P[k]=s[0]+(r3-.5)*o.r0*1.6+wx*o.drift*Math.pow(L,1.35)+Math.sin(a0)*sw;P[k+1]=s[1]+r*.30+up+Math.sin(a0*.83+2)*sw*.4;P[k+2]=s[2]+(r2-.5)*o.r0*1.6+wz*o.drift*Math.pow(L,1.35)+Math.cos(a0*1.13)*sw;P[k+3]=r;
      P[k+4]=r1*6.283+(r2-.5)*L*1.9;P[k+5]=(o.alpha??.8)*ss(0,near,L)*Math.pow(1-ss(.34,1,L),1.15);P[k+6]=Math.floor(r3*7.99)+Math.min(.98,L);P[k+7]=(o.heat||0)*Math.exp(-L*9)*(s[4]??1);
      D[i]=(P[k]-eye.x)*fwd.x+(P[k+1]-eye.y)*fwd.y+(P[k+2]-eye.z)*fwd.z;}
    I.sort((p,q)=>D[q]-D[p]);let w=0;for(let j=0;j<n;j++){if(on<n&&I[j]%n>=on)continue;const k=I[j]*8;for(let e=0;e<4;e++){A[w*4+e]=P[k+e];B[w*4+e]=P[k+4+e];}w++;}
    a.needsUpdate=b.needsUpdate=true;};
  return m;
}
return{make};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createPlumes};
