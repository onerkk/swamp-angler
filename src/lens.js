/* ===== 鏡頭上的雨滴 =====
   真的雨滴貼在鏡頭前面，太近了對不到焦：邊緣是糊的，裡面是一小片上下左右顛倒、很廣角的景色（所以上半暗、下半亮），
   大的會停一下再往下滑、留下幾顆小的。不是一顆顆帶高光的玻璃珠。
   做法：先把每顆水滴的折射方向畫進一張很小的圖，底片那一道再照著那張圖去取倒過來的畫面。沒下雨時完全不花力氣 */
const LENS_MAX=26;
function createLensRain({renderer:R}){
  const T=THREE,geo=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(2,2),A=new Float32Array(LENS_MAX*4),B=new Float32Array(LENS_MAX*2);
  geo.index=q.index;geo.setAttribute('position',q.attributes.position);const a=new T.InstancedBufferAttribute(A,4),b=new T.InstancedBufferAttribute(B,2);a.setUsage(T.DynamicDrawUsage);b.setUsage(T.DynamicDrawUsage);geo.setAttribute('aD',a);geo.setAttribute('aE',b);geo.instanceCount=0;
  const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,uniforms:{uAsp:{value:1}},
    vertexShader:'attribute vec4 aD;attribute vec2 aE;uniform float uAsp;varying vec2 vP;varying vec4 vD;void main(){vP=position.xy;vD=vec4(aE,aD.w,aD.z);gl_Position=vec4((aD.xy+position.xy*vec2(aD.z/uAsp,aD.z*aD.w))*2.-1.,0.,1.);}',
    fragmentShader:`varying vec2 vP;varying vec4 vD;void main(){float an=atan(vP.y,vP.x),r=length(vP),s=vD.x;
      r*=1.12+.13*sin(an*2.+s*6.3)+.08*sin(an*3.+s*17.)+.04*sin(an*5.+s*31.);          // 形狀不規則，不是正圓
      float m=1.-smoothstep(.62,1.,r);if(m<.004)discard;
      float dome=sqrt(max(0.,1.-min(r*r,1.)));vec2 o=vP*(.35+.65*(1.-dome));            // 越靠邊彎得越厲害
      float k=m*vD.y;gl_FragColor=vec4(vec3(o*.5+.5,smoothstep(.45,.95,r))*k,k);}`});
  const mesh=new T.Mesh(geo,mat),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2(),cc=new T.Color();mesh.frustumCulled=false;scene.add(mesh);
  let rt=null,L=[],wait=.4,shown=false;const rnd=(a,b)=>a+Math.random()*(b-a);
  const add=(x,y,r,o={})=>{if(L.length<LENS_MAX)L.push({x,y,r,s:Math.random(),t:0,life:o.life||rnd(5,13),v:0,slide:o.slide??(r>.021&&Math.random()<.55),hold:rnd(.6,3.5),k:o.k||rnd(.72,.95),path:rnd(0,9)});};
  /* amount：雨勢（0＝沒有雨或頭上有遮蔽） */
  function update(dt,amount){
    dt=Math.min(dt,.1);wait-=dt*Math.max(0,amount);if(amount>.06&&wait<0){wait=rnd(.35,1.5);const big=Math.random()<.34;add(Math.random(),rnd(.12,1.02),big?rnd(.020,.036):rnd(.006,.014));}
    for(const d of L){d.t+=dt;d.life-=dt*(amount>.06?1:2.5);
      if(d.slide&&d.t>d.hold){d.v=Math.min(d.v+dt*(.05+.10*Math.random()),.34);const y0=d.y;d.y-=d.v*dt*(.55+.45*Math.sin(d.t*5.+d.path));d.x+=Math.sin(d.y*31.+d.path)*d.v*dt*.22;d.trail=(d.trail||0)+y0-d.y;if(d.trail>.055){d.trail=0;d.r*=.965;add(d.x+rnd(-.002,.002),d.y+d.r*1.5,rnd(.0035,.0065),{life:rnd(1.6,4),slide:false,k:.7});}}}
    L=L.filter(d=>d.life>0&&d.y>-.08&&d.r>.003);
  }
  /* 回傳這一幀的折射圖；畫面上沒有水滴就回傳 null */
  function map(){
    const n=L.length;if(!n){shown=false;return null;}
    R.getDrawingBufferSize(size);const asp=size.x/size.y,H=asp>1?150:300,W=Math.round(H*asp);if(!rt||rt.width!==W||rt.height!==H){rt?.dispose();rt=new T.WebGLRenderTarget(W,H,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false});}
    for(let i=0;i<n;i++){const d=L[i],on=Math.min(1,d.t*9)*Math.min(1,d.life*1.4),pop=1+.35*Math.max(0,1-d.t*7);A.set([d.x,d.y,d.r*pop*(asp>1?1:.72),1+Math.min(.9,d.v*3.2)],i*4);B.set([d.s,d.k*on],i*2);}
    a.needsUpdate=b.needsUpdate=true;geo.instanceCount=n;mat.uniforms.uAsp.value=asp;
    const prev=R.getRenderTarget(),ac=R.autoClear,ca=R.getClearAlpha();R.getClearColor(cc);
    try{R.setRenderTarget(rt);R.setClearColor(0x000000,0);R.autoClear=true;R.render(scene,cam);}finally{R.setRenderTarget(prev);R.setClearColor(cc,ca);R.autoClear=ac;}
    shown=true;return rt.texture;
  }
  return{update,map,clear(){L=[];},release(){rt?.dispose();rt=null;},get count(){return L.length;},get list(){return L;},get shown(){return shown;}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createLensRain,LENS_MAX};
