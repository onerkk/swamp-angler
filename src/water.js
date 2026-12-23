/* One animated surface model for mesh displacement, normals, bobbers and boat motion. */
const WATER_WAVES={
 lake:[[4.8,.028,0,.3],[2.7,.016,.72,2.1],[1.45,.009,-.85,4.7],[.8,.004,1.4,1.4],[3.67,.011,-.39,3.6],[1.93,.006,.28,5.9],[.56,.002,-1.9,.9],[.35,.001,2.4,4.1]],
 sea:[[38,.26,0,1.7],[23,.17,.69,4.1],[15,.11,-.69,.6],[9,.065,1.22,2.8],[5.5,.036,.35,5.3],[3.2,.018,-1.05,3.7],[11.7,.038,-.23,4.6],[7.6,.024,.92,.2],[2.3,.009,-.35,2.3],[1.2,.004,.47,5.7],[.7,.0014,-1.8,1.1],[4.2,.028,1.9,2.4],[1.7,.010,-.65,3.2],[.9,.004,2.3,5.6]]
};
// 船、魚與泡沫會在同一幀取樣上百次。波長、頻率和相對風向的角度固定，
// 只在風向或風力改變時重算每道波的方向與振幅，保留原始相位及求和順序。
function waterTerms(waves){
  return waves.map(([length,amplitude,angle,offset])=>{
    const k=2*Math.PI/length;
    return {k,amplitude,offset,frequency:Math.sqrt(9.81*k),cs:Math.cos(angle),sn:Math.sin(angle),ux:0,uz:0,a:0};
  });
}
const lakeTerms=waterTerms(WATER_WAVES.lake),seaTerms=waterTerms(WATER_WAVES.sea);
function sampleWaterInto(x,z,t,wind,sea,out){
  const W=sea?seaTerms:lakeTerms;
  if(W.x!==wind.x||W.y!==wind.y||W.z!==wind.z){
    W.x=wind.x;W.y=wind.y;W.z=wind.z;
    const len=Math.hypot(wind.x,wind.y),wx=len>.001?wind.x/len:1,wz=len>.001?wind.y/len:0;
    const strength=sea?.55+1.3*wind.z+1.5*Math.max(0,wind.z-.6):.45+1.8*wind.z;
    for(let i=0;i<W.length;i++){
      const w=W[i];
      w.ux=wx*w.cs-wz*w.sn;w.uz=wx*w.sn+wz*w.cs;w.a=w.amplitude*strength;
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
  const lines=sea=>WATER_WAVES[sea?'sea':'lake'].map(([L,A,angle,offset])=>`waterTerm(p,clock,vec2(wd.x*${n(Math.cos(angle))}-wd.y*${n(Math.sin(angle))},wd.x*${n(Math.sin(angle))}+wd.y*${n(Math.cos(angle))}),${n(L)},${n(A)}*strength,${n(offset)},s);`).join('\n');
  return `
#ifndef SWAMP_WATER_WAVES
#define SWAMP_WATER_WAVES
void waterTerm(vec2 p,float clock,vec2 d,float L,float A,float offset,inout vec3 s){float k=6.283185307/L;float phase=k*dot(d,p)-sqrt(9.81*k)*clock+offset;float slope=k*A*cos(phase);s+=vec3(d.x*slope,A*sin(phase),d.y*slope);}
vec3 waterSample(vec2 p,float clock,vec3 wind,float sea){vec2 wd=length(wind.xy)>.001?normalize(wind.xy):vec2(1.0,0.0);vec3 s=vec3(0.0);float strength;
if(sea>.5){strength=.55+1.3*wind.z+1.5*max(0.0,wind.z-.6);${lines(true)}}else{strength=.45+1.8*wind.z;${lines(false)}}return s;}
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
if(typeof module!=='undefined'&&module.exports)module.exports={sampleWaterHeight,sampleWaterInto,WATER_WAVES,sampleWater,waterWaveGLSL,makeWaterGrid};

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
