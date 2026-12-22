const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {waterWaveGLSL,sampleWaterHeight}=require('../src/water.js');
const {mergeMeshesByMaterial}=require('../src/batching.js');
const Physics=require('../src/physics.js');
function fixture(mobile){
 const src=fs.readFileSync(require.resolve('../src/c.js'),'utf8');
 const U={uTime:{value:0},uWind:{value:new T.Vector3(.8,.6,.74)},uSea:{value:0},uBoat:{value:new T.Vector4()},uLightK:{value:1}};
 const PH=new Physics(),scene=new T.Scene(),excluded=new Set();
 const W={reflHide:m=>excluded.add(m),swell:(x,z,t)=>sampleWaterHeight(x,z,t,U.uWind.value,false)};
 const noOp=()=>{};
 const x=new Proxy({createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),createRadialGradient:()=>({addColorStop:noOp})},{get:(o,k)=>o[k]||noOp});
 const context={T,scene,PH,W,U,waterWaveGLSL,mergeMeshesByMaterial,window:{__resourcePolicy:{mobile}},document:{createElement:()=>({getContext:()=>x})}};
 vm.createContext(context);
 const setup=src.slice(src.indexOf('const clamp='),src.indexOf('/* ---------- 木碼頭'));
 const plants=src.slice(src.indexOf('/* ---------- 睡蓮葉'),src.indexOf('const bladeGeo='));
 const obj=vm.runInContext(setup+plants+'\n;({padMat,petalMat,coreMat,dwMat,foamMat,foamMesh,foam,fg,padPos,padS,pads,flowerInst});',context);
 return{...obj,W,PH,scene,U,excluded};
}
function shader(m){
 const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 m.onBeforeCompile(s,{});return s;
}
if(process.env.SWAMP_EXPORT_FLOAT_SHADERS==='1'){
 const f=fixture(false);
 const expand=s=>s.replace(/#include <(\w+)>/g,(_,key)=>expand(T.ShaderChunk[key]));
 const u='precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix,modelViewMatrix;uniform mat3 normalMatrix;attribute vec3 position,normal;attribute vec2 uv;\n';
 const v=u+'#define USE_UV\n#define NUM_CLIPPING_PLANES 0\n#define NUM_DIR_LIGHT_SHADOWS 0\n#define NUM_SPOT_LIGHT_SHADOWS 0\n#define NUM_POINT_LIGHT_SHADOWS 0\n';
 process.stdout.write(JSON.stringify({pad:v+'#define USE_INSTANCING\nattribute mat4 instanceMatrix;\n'+expand(shader(f.padMat).vertexShader),duckweed:v+expand(shader(f.dwMat).vertexShader),foam:u+f.foamMat.vertexShader}));
}else{
 for(const mobile of [false,true])test('waterline follows pushed lilies, flowers, duckweed and foam on '+(mobile?'mobile':'desktop'),()=>{
  const f=fixture(mobile);
  // Rendering fragments after a collision needs both geometry and colours.
  assert.equal(f.pads.instanceColor.count,f.pads.instanceMatrix.count);
  for(let i=f.pads.count;i<f.pads.instanceColor.count;i++)assert(f.pads.instanceColor.getY(i)>0);
  // A centre fan must not leave a degenerate triangle or a zero normal.
  const {attributes:{position,normal},index}=f.pads.geometry;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<index.count;i+=3){
   a.fromBufferAttribute(position,index.getX(i));
   b.fromBufferAttribute(position,index.getX(i+1)).sub(a);
   c.fromBufferAttribute(position,index.getX(i+2)).sub(a);
   assert(b.cross(c).y>0);
  }
  for(let i=0;i<normal.count;i++)assert(normal.getY(i)>.9);
  for(let i=1;i<f.padPos.length;i++){
   const p=f.padPos[i];
   for(let j=0;j<i;j++){
    const q=f.padPos[j];
    assert(Math.hypot(p[0]-q[0],p[1]-q[1])>=p[2]+q[2]);
   }
  }
  assert.match(shader(f.padMat).fragmentShader,/dFdx\(diffuseColor.a\)/);
  for(const m of [f.padMat,f.dwMat]){
   const sh=shader(m);
   assert.equal(sh.uniforms.uLeafLight,f.U.uLightK);
   assert.match(sh.fragmentShader,/limit\/\(limit\+peak\)/);
  }
  assert(f.dwMat.transparent&&!f.dwMat.depthWrite&&f.dwMat.alphaTest<.1);
  for(const m of [f.padMat,f.petalMat,f.coreMat,f.dwMat]){
   const sh=shader(m);
   assert.equal(sh.uniforms.uFloatTime,f.U.uTime);assert.equal(sh.uniforms.uFloatWind,f.U.uWind);
   assert.match(sh.vertexShader,/plantWorld.y\+=plantWave.y/);
   assert.match(sh.vertexShader,/mvPosition=viewMatrix\*plantWorld/);
  }
  assert.match(shader(f.dwMat).fragmentShader,/uTrail\[24\]/);
  assert(f.excluded.has(f.pads));assert(f.excluded.has(f.foamMesh));
  const mat=f.scene.children.find(m=>m.material===f.dwMat);
  assert(mat.geometry.attributes.position.count>1800&&f.excluded.has(mat));
  for(const m of f.flowerInst)assert(m.renderOrder>0&&!m.userData.flatOnWater);
  f.PH.refresh();const box=f.PH.boxes[0],h=box.max.y;
  f.padS.ox[0]=1;f.U.uTime.value=.7;f.PH.refresh();
  assert.notEqual(box.max.y,h);assert(Math.abs((box.max.x+box.min.x)*.5-f.padPos[0][0]-1)<1e-6);
  assert(Math.abs(box.max.y-f.W.swell(f.padPos[0][0]+1,f.padPos[0][1],.7)-.025)<1e-6);
  assert.match(f.foamMat.vertexShader,/waterSample\(p,uTime,uWind,uSea\)/);
  assert(!f.foamMesh.visible);f.foam(1,2,.3,1,.7);
  assert.equal(f.fg.instanceCount,1);assert(f.foamMesh.visible);
  f.U.uTime.value=3;f.foamMesh.onAfterRender();assert(!f.foamMesh.visible);
  assert.equal(f.fg.instanceCount,0);
 });
}
