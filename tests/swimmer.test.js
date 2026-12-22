const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../vendor/three.min.js'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../src/m.js'),'utf8');
function fixture(id='lmbass',mode='fish'){
 const c={T,FRIGS:new Set(),BX:[.46,.28,.1,-.08,-.25,-.4],cutWhite:()=>{}};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('function rigFish('),src.indexOf('const fishUnavailable=')),c);
 const geometry=new T.BoxGeometry(1,.22,.14,50,8,4),grp=new T.Group(),scene=new T.Scene();
 grp.add(new T.Mesh(geometry,new T.MeshPhysicalMaterial()));scene.add(grp);
 const uni={uSwim:{value:0},uAmp:{value:.06}},rig=c.rigFish(grp,uni,1,mode,id);
 return {c,grp,scene,uni,geometry,rig,mesh:grp.children.find(o=>o.isSkinnedMesh)};
}
test('the body wave travels toward the tail and tuna keep a stiffer forebody than eels',()=>{
 const bass=fixture(),tuna=fixture('tuna'),eel=fixture('eel');
 function z(f,i,t){
   f.uni.uSwim.value=t;f.c.poseFish(f.rig,.016);f.grp.updateMatrixWorld(true);
   return f.rig.bones[i].matrixWorld.elements[14];
 }
 function peak(f,i){
   let best=-Infinity,tm=0;
   for(let n=0;n<120;n++){const a=z(f,i,n*.05);if(a>best){best=a;tm=n*.05;}}
   return {best,tm};
 }
 assert(peak(bass,3).tm<peak(bass,4).tm);
 assert(peak(eel,2).best>peak(tuna,2).best*4);
 assert(peak(tuna,5).best>.025);
});
test('expired cache entries resume on reattachment and do not register twice',()=>{
 const {c,grp,scene,rig}=fixture();
 scene.remove(grp);c.poseFish(rig,13);assert.equal(c.FRIGS.size,0);
 scene.add(grp);scene.add(grp);assert.equal(c.FRIGS.size,1);
 assert.equal(rig.idle,0);
});
test('aquarium, guide and lure camera share geometry but can animate and release independently',()=>{
 for(const mode of ['fish','flat','mola','ray']){
  const {c,scene,grp,mesh,geometry,uni}=fixture('lmbass',mode);
  const one=c.swimmer(grp),two=c.swimmer(grp);
  scene.add(one.group,two.group);one.pose(.05,1,.1,.6);two.pose(.05,3,.08);
  const a=one.group.children.find(o=>o.isMesh),b=two.group.children.find(o=>o.isMesh);
  assert.equal(a.geometry,geometry);assert.notEqual(a.material,mesh.material);
  assert.notEqual(a.skeleton,b.skeleton);assert.notEqual(a.skeleton,mesh.skeleton);
  assert(a.skeleton.bones[4].quaternion.angleTo(b.skeleton.bones[4].quaternion)>.001);
  assert.equal(uni.uSwim.value,0);assert.equal(c.FRIGS.size,1);
  let freed=false;geometry.addEventListener('dispose',()=>{freed=true;});one.dispose();
  assert.equal(one.group.parent,null);assert.equal(two.group.parent,scene);assert.equal(freed,false);
 }
});
test('remove the stray ray-tail bridge while preserving nearby fin triangles',()=>{
 const {c}=fixture(),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-.2,0,-.18,.14,0,-.36,.13,0,-.35,.12,.01,-.35],3));
 g.setIndex([0,1,2,1,2,3]);c.trimRayBridge(g);assert.deepEqual([...g.index.array],[1,2,3]);
});
test('joint weights stay continuous across a bone and normalized at every vertex',()=>{
 const {geometry}=fixture(),a=geometry.attributes,weight=i=>{
  let n=0;for(let k=0;k<4;k++)if(a.skinIndex.array[i*4+k]===2)n+=a.skinWeight.array[i*4+k];return n;
 };
 let joint=false;
 for(let i=0;i<a.position.count;i++){
  const tot=[...a.skinWeight.array.slice(i*4,i*4+4)].reduce((a,b)=>a+b,0);assert(Math.abs(tot-1)<1e-6);
  if(Math.abs(a.position.getX(i)-.1)<1e-6){joint=true;assert(Math.abs(weight(i)-.5)<1e-5);}
 }
 assert(joint);
});
test('a resting fish can breathe with a fixed tail, without moving the nose or losing skin weight',()=>{
 const {c,rig,uni,grp,geometry,mesh}=fixture();
 uni.uAmp.value=0;
 for(let j=0;j<30;j++)c.poseFish(rig,1/60);grp.updateMatrixWorld(true);
 const a=geometry.attributes,g=rig.all[rig.extra.gill],value=g.scale.z,v=new T.Vector3(),srcP=new T.Vector3();
 assert(value>1&&value<1.07);assert.equal(rig.bones.at(-1).rotation.y,0);
 let moved=false;
 for(let i=0;i<a.position.count;i++){
   srcP.fromBufferAttribute(a.position,i);mesh.boneTransform(i,v);
   if(srcP.x>.4)assert(v.distanceTo(srcP)<1e-6);
   if(srcP.x>.2&&srcP.x<.3&&v.distanceTo(srcP)>1e-5)moved=true;
 }
 assert(moved);
});
test('physical scale detail is filtered at distance and disabled in the low quality pass',()=>{
 const {c}=fixture(),mat=new T.MeshPhysicalMaterial();
 c.scaleFinish(mat);
 const sh={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
 mat.onBeforeCompile(sh);
 assert.match(sh.vertexShader,/#ifdef PHYSICAL\s+varying vec3 vScaleBand/);
 assert.match(sh.fragmentShader,/#ifdef PHYSICAL\s+vec2 sc=vScaleBand/);
 assert.match(sh.fragmentShader,/fwidth\(sc.x\)/);
 const quality=require('../src/effect-budget.js').createMaterialQuality();
 quality.set(0,'low');quality.material(mat);assert(!Object.hasOwn(mat.defines,'PHYSICAL'));
 quality.set(7,'high');quality.material(mat);assert(Object.hasOwn(mat.defines,'PHYSICAL'));
});
