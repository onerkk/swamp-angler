/* ===== 晨霧：貼著水面的低霧層，迎光處被照亮 ===== */
const SH6={};
SH6.vs=`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
SH6.fs=`
uniform float uTime, uK, uSolar; uniform vec3 uFog, uSunDir, uSunCol; uniform vec2 uWind; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vW.xz*0.045 - uWind*0.045;
  float n=n2(p)*0.55 + n2(p*2.3 + 7.0 - uWind*0.008)*0.3 + n2(p*5.1 + 3.0)*0.15;
  vec3 V=vW - cameraPosition; float d=max(.001,length(V)); V/=d;
  float graze=1.0 - smoothstep(0.05, 0.5, abs(V.y));            // 平視水面時最濃
  float a=uK*smoothstep(0.32, 0.85, n)*graze*smoothstep(3.0, 14.0, d)*(1.0 - smoothstep(90.0, 120.0, d));
  float fwd=pow(max(dot(V, normalize(uSunDir)), 0.0), 6.0);      // 迎著太陽：前向散射
  vec3 col=(uFog*1.08 + vec3(.008,.011,.018)) + min(vec3(.5,.38,.3),uSunCol*.30)*fwd*uSolar;
  col=pow(max(vec3(.0),col),vec3(.4545));
  gl_FragColor=vec4(col, a*.46);
}`;
function createMorningMist(W,c){
'use strict';
const T=THREE, U={uTime:W.U.uTime,uK:{value:0},uSolar:{value:0},uFog:W.U.uFogCol,uSunDir:W.U.uSunDir,uSunCol:W.U.uSunCol||{value:new T.Vector3(1,.85,.6)},uWind:{value:new T.Vector2(1,0)}};
const layers=[]; for(const y of [.35,.9]){ const m=new T.Mesh(new T.PlaneGeometry(240,240).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:U,vertexShader:SH6.vs,fragmentShader:SH6.fs,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}));
  m.position.y=y; m.renderOrder=4; m.frustumCulled=false; W.scene.add(m); layers.push(m); if(W.reflHide) W.reflHide(m); }
const cam=new T.Vector3(); let k=0, wet=0;
// Thin layers scatter the actual key light. Screen-space shafts come from
// the occluded sky in godrays.js, never from strips attached to the camera.
function mistK(){ const h=((c.hour()%24)+24)%24; const dawn=Math.exp(-Math.pow((h-6.5)/1.1,2)), dusk=.35*Math.exp(-Math.pow((h-19.2)/.9,2)); return Math.max(dawn,dusk); }
function update(dt){ W.camera.getWorldPosition(cam); const wx=c.wx?c.wx():{r:0};
  wet=Math.max(wet-dt/240,(wx.r||0)>.3?1:0);                          // 雨後幾分鐘內的早晨更濃
  const wd=c.wind?c.wind():null;
  const strength=wd?.s||0;
  const target=Math.max(mistK()*(.75+.5*wet),(wx.f||0)*.94)*(1-.83*strength)*(c.sea()?.5:1)*(c.underwater()?0:1);
  k+=(target-k)*(1-Math.exp(-dt*.65)); U.uK.value=k;
  if(wd){
    const travel=(.10+strength*1.95)*dt;
    U.uWind.value.x+=wd.x*travel;U.uWind.value.y+=wd.z*travel;
  }
  for(const m of layers){ m.visible=k>.01; m.position.x=cam.x; m.position.z=cam.z; }
  U.uSolar.value=W.U.uSunVis?.value??0;
}
return {update,level:()=>k};
}
