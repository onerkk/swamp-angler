/* One animated surface model for mesh displacement, normals, bobbers and boat motion.
   每道浪：[波長, 振幅, 世界方向, 相位, 湧浪?]。
   浪的方向是固定的世界方向，風只決定「哪幾道浪被吹起來」。以前浪的方向跟著風向轉：風向每秒只轉千分之幾度，
   離原點一公里的海面卻因此每秒側滑十公尺，玩家看到的就是「海流得太快」。離原點越遠滑得越快，所以碼頭邊看不出來。 */
const WATER_WAVES={
 lake:[[4.8,.030,.35,.3],[3.67,.021,2.62,3.6],[2.7,.018,4.71,2.1],[1.93,.012,1.45,5.9],[1.45,.010,5.65,4.7],[1.12,.007,3.55,.8],[.8,.005,.85,1.4],[.56,.0032,2.15,.9],[.42,.0022,4.1,4.1],[.35,.0016,5.15,2.6]],
 sea:[[84,.21,.62,1.7,1],[59,.13,.41,4.1,1],[43,.075,.88,.6,1],
  [26,.150,.35,2.8],[21,.125,2.05,5.3],[17,.105,3.85,3.7],[13.6,.088,5.45,4.6],[10.8,.072,1.15,.2],[8.7,.060,2.85,2.3],[7.0,.049,4.60,5.7],[5.6,.040,.05,1.1],[4.5,.032,1.65,2.4],[3.6,.026,3.35,3.2],[2.9,.021,5.05,5.6]]
};
// 船、魚與泡沫會在同一幀取樣上百次。波長、頻率與方向固定，
// 只在風向或風力改變時重算每道波的振幅，保留原始相位及求和順序。
function waterTerms(waves){
  return waves.map(([length,amplitude,angle,offset,swell])=>{
    const k=2*Math.PI/length;
    return {k,amplitude,offset,frequency:Math.sqrt(9.81*k),ux:Math.cos(angle),uz:Math.sin(angle),swell:!!swell,speed:Math.sqrt(9.81/k),a:0};
  });
}
/* 風速每秒 U 公尺只吹得動跑得比風慢的浪：微風的海面只有小波，十幾公尺長的浪要大風才有 */
function waterRaised(speed,U){const x=(1.42-speed/Math.max(U,.05))/.72,t=x<0?0:x>1?1:x;return t*t*(3-2*t);}
function waveStrength(sea,z){return sea?1.15+2.6*Math.max(0,z-.42):.45+1.8*z;}
function swellStrength(z){return 1+.8*Math.max(0,z-.5);}
function waterAmplitude(sea,z){let a=0;for(const w of WATER_WAVES[sea?'sea':'lake'])a+=w[1]*(w[4]?swellStrength(z):waveStrength(sea,z));return a;}   // 浪高的上限（裁切用）
const lakeTerms=waterTerms(WATER_WAVES.lake),seaTerms=waterTerms(WATER_WAVES.sea);
function sampleWaterInto(x,z,t,wind,sea,out){
  const W=sea?seaTerms:lakeTerms;
  if(W.x!==wind.x||W.y!==wind.y||W.z!==wind.z){
    W.x=wind.x;W.y=wind.y;W.z=wind.z;
    const len=Math.hypot(wind.x,wind.y),wx=len>.001?wind.x/len:1,wz=len>.001?wind.y/len:0;
    const strength=waveStrength(sea,wind.z),U=12*wind.z;
    for(let i=0;i<W.length;i++){
      const w=W[i],lobe=.5+.5*(wx*w.ux+wz*w.uz);
      w.a=w.swell?w.amplitude*swellStrength(wind.z):w.amplitude*strength*(.16+.84*lobe*lobe)*(sea?waterRaised(w.speed,U):1);
    }
  }
  let height=0,dx=0,dz=0;
  for(let i=0;i<W.length;i++){
    const w=W[i],ux=w.ux,uz=w.uz,k=w.k,a=w.a;
    const phase=k*(ux*x+uz*z)-w.frequency*t+w.offset;
    height+=a*Math.sin(phase); if(out){ const c=Math.cos(phase); dx+=ux*k*a*c; dz+=uz*k*a*c; }
  }
  if(out){ out.height=height; out.dx=dx; out.dz=dz; }
  return height;
}
function sampleWater(x,z,t,wind,sea){ const o={height:0,dx:0,dz:0}; sampleWaterInto(x,z,t,wind,sea,o); return o; }
function sampleWaterHeight(x,z,t,wind,sea){ return sampleWaterInto(x,z,t,wind,sea,null); }
function waterWaveGLSL(){
  const n=v=>Number(v).toFixed(9);
  const lines=sea=>WATER_WAVES[sea?'sea':'lake'].map(([L,A,angle,offset,swell])=>{
    const d=`vec2(${n(Math.cos(angle))},${n(Math.sin(angle))})`,speed=Math.sqrt(9.81*L/(2*Math.PI));
    return `waterTerm(p,clock,${d},${n(L)},${n(A)}${swell?'*heave':`*strength*windLobe(${d},wd)${sea?`*windRaise(${n(speed)},U)`:''}`},${n(offset)},s);`;}).join('\n');
  return `
#ifndef SWAMP_WATER_WAVES
#define SWAMP_WATER_WAVES
void waterTerm(vec2 p,float clock,vec2 d,float L,float A,float offset,inout vec3 s){float k=6.283185307/L;float phase=k*dot(d,p)-sqrt(9.81*k)*clock+offset;float slope=k*A*cos(phase);s+=vec3(d.x*slope,A*sin(phase),d.y*slope);}
float windLobe(vec2 d,vec2 wd){float l=.5+.5*dot(d,wd);return .16+.84*l*l;}
float windRaise(float c,float U){float t=clamp((1.42-c/max(U,.05))/.72,0.,1.);return t*t*(3.-2.*t);}
vec3 waterSample(vec2 p,float clock,vec3 wind,float sea){vec2 wd=length(wind.xy)>.001?normalize(wind.xy):vec2(1.0,0.0);vec3 s=vec3(0.0);float strength,U=12.*wind.z;
if(sea>.5){strength=1.15+2.6*max(0.0,wind.z-.42);float heave=1.+.8*max(0.,wind.z-.5);${lines(true)}}else{strength=.45+1.8*wind.z;${lines(false)}}return s;}
#endif
`;
}
function makeWaterGrid(T,radius=150,rings=112,segments=192){
  const points=[0,0,0],indices=[];
  for(let r=1;r<=rings;r++){const distance=radius*Math.pow(r/rings,1.8);for(let i=0;i<segments;i++){const a=2*Math.PI*i/segments;points.push(Math.sin(a)*distance,0,-Math.cos(a)*distance);}}
  for(let i=0;i<segments;i++)indices.push(0,1+(i+1)%segments,1+i);
  for(let r=1;r<rings;r++)for(let i=0;i<segments;i++){const j=(i+1)%segments,a=1+(r-1)*segments+i,b=1+(r-1)*segments+j,c=1+r*segments+i,d=1+r*segments+j;indices.push(a,b,c,b,d,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);
  const amplitude=terms=>terms.reduce((sum,w)=>sum+Math.abs(w[1]),0);
  g.userData.polarGrid={rings,segments,lakeAmplitude:amplitude(WATER_WAVES.lake),seaAmplitude:amplitude(WATER_WAVES.sea)};
  return g;
}
if(typeof module!=='undefined'&&module.exports)module.exports={sampleWaterHeight,sampleWaterInto,WATER_WAVES,sampleWater,waterWaveGLSL,waterRaised,waterAmplitude,makeWaterGrid};

// Keep a bounded set of impacts. A weak bubble should never immediately evict
// a fresh strike because the circular queue happened to wrap around.
function createWaterImpacts(size){
  const slots=Array.from({length:size},()=>({x:0,z:0,age:0,amp:0,score:0}));
  const ordered=[];
  function clear(){for(const r of slots)r.amp=r.score=0;}
  function add(x,z,amp){
    if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(amp)||amp<=0)return;
    let r=slots[0];
    for(const candidate of slots)if(candidate.score<r.score)r=candidate;
    if(r.score>amp)return;
    r.x=x;r.z=z;r.age=0;r.score=r.amp=amp;
  }
  function tick(dt,out,limit){
    ordered.length=0;
    for(const r of slots){
      if(!r.amp)continue;
      r.age+=dt;
      r.score=r.age<5?r.amp*Math.exp(-r.age*.72)/(1+r.age*.85):0;
      if(r.score<.003){r.amp=r.score=0;continue;}
      let i=ordered.length;
      while(i&&ordered[i-1].score<r.score){ordered[i]=ordered[i-1];i--;}
      ordered[i]=r;
    }
    const count=Math.min(ordered.length,limit);
    for(let i=0;i<count;i++){const r=ordered[i];out[i].set(r.x,r.z,r.age,r.amp);}
    return count;
  }
  return{add,tick,clear};
}
if(typeof module!=='undefined'&&module.exports)module.exports.createWaterImpacts=createWaterImpacts;

// Foam flecks around a contact are geometry, not a horizontal sprite at y=0.
// Instance data: x, z, footprint diameter, opacity.
function createWakeRings(W,T,count){
  const plane=new T.PlaneGeometry(1,1,5,5);
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',plane.attributes.position);geo.setIndex(plane.index);
  const attr=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('impact',attr);
  const material=new T.ShaderMaterial({
    uniforms:{uSea:W.U.uSea,uWind:W.U.uWind,uTime:W.U.uTime},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 impact;
      uniform float uTime,uSea;
      uniform vec3 uWind;
      varying vec2 local;
      varying float alpha;
      ${waterWaveGLSL()}
      void main(){
        local=position.xy*2.0;alpha=impact.w;
        vec2 p=impact.xy+vec2(position.x,-position.y)*impact.z;
        float h=waterSample(p,uTime,uWind,uSea).y;
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h+.008,p.y,1.0);
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float alpha;
      void main(){
        float d=length(local);
        float shape=d+.021*sin(local.x*9.0+local.y*6.0)+.009*cos(local.y*28.0);
        vec2 rims=(shape-vec2(.82,.61))*vec2(13.0,19.0);
        float foam=dot(exp(-rims*rims),vec2(1.0,.32));
        gl_FragColor=vec4(.84,.92,.94,foam*alpha);
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;mesh.renderOrder=2;mesh.userData.flatOnWater=true;
  mesh.visible=false;W.scene.add(mesh);if(W.reflHide)W.reflHide(mesh);
  function update(rings,dt,light,ice){
    const sea=W.isSea();let n=0;
    for(const r of rings){
      if(r.t>=2.2)continue;
      if(ice||r.sea!==sea){r.t=9;continue;}
      const k=Math.min(1,(r.t+=dt)/2.2);
      attr.setXYZW(n++,r.x,r.z,r.s*(.15+k*1.6),(1-k)*(1-k)*.28*Math.min(1,Math.max(.08,light)));
    }
    mesh.visible=n>0;geo.instanceCount=n;if(n)attr.needsUpdate=true;
  }
  return{update,mesh};
}
if(typeof module!=='undefined'&&module.exports)module.exports.createWakeRings=createWakeRings;
