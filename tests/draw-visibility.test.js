const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {createDrawVisibility,createShadowView}=require('../src/draw-visibility.js');

function fixture(){
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.1,50);
 const vis=createDrawVisibility(T);
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4);
 const group=new T.Group();scene.add(group);group.add(mesh);
 for(const [i,x,z] of [[0,0,4],[1,0,-2],[2,12,-2],[3,1,-4]]){
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z));
  mesh.setColorAt(i,new T.Color(i,.3,.4));
 }
 return {scene,camera,mesh,group,vis};
}

test('independent view passes compact colours and transforms together and always restore picking data',()=>{
 const {camera,mesh,vis}=fixture();
 const matrices=mesh.instanceMatrix.array.slice(),rgb=mesh.instanceColor.array.slice();
 vis.add(mesh);
 assert.throws(()=>vis.draw(camera,()=>{
  assert.equal(mesh.count,2);
  assert.deepEqual([mesh.instanceColor.getX(0),mesh.instanceColor.getX(1)],[1,3]);
  assert.equal(mesh.instanceMatrix.array[16+12],1);
  throw new Error('lost context');
 }),/lost context/);
 assert.equal(mesh.count,4);assert.equal(mesh.visible,true);
 assert.deepEqual(mesh.instanceMatrix.array,matrices);assert.deepEqual(mesh.instanceColor.array,rgb);
 camera.rotation.y=Math.PI;
 vis.draw(camera,()=>{assert.equal(mesh.count,1);assert.equal(mesh.instanceColor.getX(0),0);});
 assert.equal(mesh.count,4);
});

test('pad movement, fragment count, margin, parents and displaced vertices',()=>{
 const {camera,mesh,group,vis}=fixture();
 let active=true;
 vis.add(mesh,.3,()=>active);
 mesh.count=3;
 vis.draw(camera,()=>assert.equal(mesh.count,1));
 mesh.setMatrixAt(2,new T.Matrix4().makeTranslation(2.2,0,-2));mesh.instanceMatrix.needsUpdate=true;
 vis.draw(camera,()=>assert.equal(mesh.count,2));
 group.position.x=20;
 vis.draw(camera,()=>assert.equal(mesh.visible,false));
 assert.equal(mesh.visible,true);assert.equal(mesh.count,3);
 active=false;
 vis.draw(camera,()=>assert.equal(mesh.visible,true));
});

test('do not hide casters, meshes with custom instance attributes, or enable hidden scene items',()=>{
 const {camera,mesh,vis}=fixture();
 mesh.castShadow=true;vis.add(mesh);
 vis.draw(camera,()=>assert.equal(mesh.count,4));
 mesh.visible=false;
 vis.draw(camera,()=>assert.equal(mesh.visible,false));assert.equal(mesh.visible,false);
 const second=fixture();
 second.mesh.geometry.setAttribute('offset',new T.InstancedBufferAttribute(new Float32Array(4),1));
 second.vis.add(second.mesh);second.vis.draw(camera,()=>assert.equal(second.mesh.count,4));
});

test('shoreline index range recovers after render and includes all triangles spanning the near plane',()=>{
 const {scene,vis,camera}=fixture(),g=new T.BufferGeometry(),p=[],idx=[];
 for(let i=0;i<384;i++){
  const z=i<128||i>=256?7:-3;
  p.push(-1,0,z,1,0,z,0,1,2);idx.push(3*i,3*i+1,3*i+2);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
 const shore=new T.Mesh(g);scene.add(shore);vis.shore(shore,.2);
 vis.draw(camera,()=>assert.deepEqual(g.drawRange,{start:384,count:384}));
 assert.deepEqual(g.drawRange,{start:0,count:Infinity});
});

test('non-contiguous shoreline runs are cached per camera, preserve order and release just their own indices',()=>{
 const {scene,vis,camera}=fixture(),mirror=camera.clone(),g=new T.BufferGeometry();
 mirror.rotation.y=Math.PI;
 g.setAttribute('position',new T.Float32BufferAttribute([
   -1,0,-4,0,0,-4,0,1,-4, 0,0,4,1,0,4,1,1,4, 0,0,-3,1,0,-3,1,1,-3
 ],3));
 g.setIndex([0,1,2,3,4,5,6,7,8]);g.userData.shoreEnds=[3,6,9];
 const mesh=new T.Mesh(g);scene.add(mesh);vis.shore(mesh,.2);
 let primary,secondary,version,released=0;
 function collect(){
   const view=mesh.geometry;
   assert.equal(view.attributes,g.attributes);
   view.addEventListener('dispose',()=>{released++;assert.deepEqual(view.attributes,{});});
   return [...view.index.array.slice(0,view.drawRange.count)];
 }
 vis.draw(camera,()=>{
   primary=mesh.geometry;version=primary.index.version;
   assert.deepEqual(collect(),[0,1,2,6,7,8]);
 });
 assert.throws(()=>vis.draw(mirror,()=>{
   secondary=mesh.geometry;assert.notEqual(secondary,primary);
   assert.deepEqual(collect(),[3,4,5]);throw Error('interrupted');
 }),/interrupted/);
 assert.equal(mesh.geometry,g);
 vis.draw(camera,()=>{assert.equal(mesh.geometry,primary);assert.equal(primary.index.version,version);});
 camera.rotation.y=Math.PI/2;
 vis.draw(camera,()=>assert.equal(mesh.visible,false));assert(mesh.visible);
 camera.rotation.y=Math.PI;
 vis.draw(camera,()=>{
   assert.deepEqual([...mesh.geometry.index.array.slice(0,3)],[3,4,5]);
   assert(primary.index.version>version);
 });
 mesh.castShadow=true;vis.draw(camera,()=>assert.equal(mesh.geometry,g));mesh.castShadow=false;
 g.index.needsUpdate=true;vis.draw(camera,()=>assert.equal(mesh.geometry,g));
 assert.deepEqual([...g.index.array],[0,1,2,3,4,5,6,7,8]);
 g.dispose();assert.equal(released,2);assert(g.attributes.position);
});

test('a pure turn can reuse sun depth, while a moving, removed or skinned caster cannot',()=>{
 const {scene,camera,mesh}=fixture();mesh.castShadow=true;
 const cache=createShadowView(T),dir=new T.Vector3(0,1,0);
 scene.updateMatrixWorld();cache.capture(camera,dir,scene);
 camera.rotation.y=1.5;
 assert.equal(cache.changed(camera,dir,scene,false),false);
 assert.equal(cache.changed(camera,dir,scene,true),true);
 mesh.position.y=.02;scene.updateMatrixWorld();
 assert.equal(cache.changed(camera,dir,scene,false),true);
 mesh.position.y=0;scene.updateMatrixWorld();mesh.isSkinnedMesh=true;
 assert.equal(cache.changed(camera,dir,scene,false),true);
 mesh.visible=false;
 assert.equal(cache.changed(camera,dir,scene,false),true);
 camera.rotation.y=0;
 assert.equal(cache.changed(camera,new T.Vector3(1,0,0),scene,false),true);
 camera.position.x=2;
 assert.equal(cache.changed(camera,dir,scene,false),true);
});
