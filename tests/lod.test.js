const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {lodFileFor,lodDistance,pairLODMeshes,createGeometryLOD}=require('../src/lod.js');
function model(n){const g=new T.Group(),geo=new T.BoxGeometry(1,1,1,n,n,n),m=new T.Mesh(geo,new T.MeshStandardMaterial());m.name='log';g.add(m);return g;}
test('only the heavy shore models get a simplified file',()=>{assert.equal(lodFileFor('dead_tree_trunk_02.glb'),'models/lod/dead_tree_trunk_02_lod1.glb');assert.equal(lodFileFor('fish_bass.glb'),null);assert(lodDistance('high')>lodDistance('mid'));assert(lodDistance('mid')>lodDistance('low'));});
test('loader patch pairs geometry and swaps by camera distance with hysteresis',async()=>{
 const full=model(8),lodScene=model(1);function Loader(){}Loader.prototype.load=function(url,onLoad){setTimeout(()=>onLoad({scene:url.includes('_lod1')?lodScene:full}),0);};
 const T2={GLTFLoader:Loader},L=createGeometryLOD();L.install(T2);
 const got=await new Promise(r=>new Loader().load('dead_tree_trunk_02.glb',r));assert.equal(got.scene,full);assert.equal(L.stats.paired,1);
 const scene=new T.Scene(),inst=full.clone(true);scene.add(inst);const mesh=inst.children[0],mat=mesh.material,fullGeo=mesh.geometry,cam=new T.PerspectiveCamera();scene.add(cam);
 cam.position.set(0,0,40);scene.updateMatrixWorld(true);L.update(scene,cam,3,'high');assert.notEqual(mesh.geometry,fullGeo);assert.equal(mesh.material,mat);
 cam.position.set(0,0,19);scene.updateMatrixWorld(true);L.update(scene,cam,1/60,'high');assert.notEqual(mesh.geometry,fullGeo);
 cam.position.set(0,0,5);scene.updateMatrixWorld(true);L.update(scene,cam,1/60,'high');assert.equal(mesh.geometry,fullGeo);
 cam.position.set(0,0,15);scene.updateMatrixWorld(true);L.update(scene,cam,1/60,'low');assert.notEqual(mesh.geometry,fullGeo);
});
test('a failed simplified file still delivers the original model',async()=>{const full=model(2);function Loader(){}Loader.prototype.load=function(url,onLoad,p,onErr){setTimeout(()=>url.includes('_lod1')?onErr(new Error('404')):onLoad({scene:full}),0);};const L=createGeometryLOD();L.install({GLTFLoader:Loader});const got=await new Promise(r=>new Loader().load('tree_stump_01.glb',r));assert.equal(got.scene,full);assert.equal(L.stats.paired,0);});
test('mid and low tiers use the 35% version up close while high keeps the original',async()=>{
 const full=model(8),mid=model(3),far=model(1);function Loader(){}Loader.prototype.load=function(url,onLoad){setTimeout(()=>onLoad({scene:url.includes('_lod1')?far:url.includes('_lod0')?mid:full}),0);};
 const L=createGeometryLOD();L.install({GLTFLoader:Loader});await new Promise(r=>new Loader().load('tree_stump_02.glb',r));
 const scene=new T.Scene(),inst=full.clone(true);scene.add(inst);const mesh=inst.children[0],fullGeo=mesh.geometry,midGeo=mid.children[0].geometry,farGeo=far.children[0].geometry,cam=new T.PerspectiveCamera();scene.add(cam);
 cam.position.set(0,0,3);scene.updateMatrixWorld(true);L.update(scene,cam,3,'high');assert.equal(mesh.geometry,fullGeo);
 L.update(scene,cam,1/60,'mid');assert.equal(mesh.geometry,midGeo);
 cam.position.set(0,0,40);scene.updateMatrixWorld(true);L.update(scene,cam,1/60,'mid');assert.equal(mesh.geometry,farGeo);
 cam.position.set(0,0,3);scene.updateMatrixWorld(true);L.update(scene,cam,1/60,'high');assert.equal(mesh.geometry,fullGeo);
});
test('a complete rock scan renders immediately and can pair both late LODs after reparenting',()=>{
 const full=model(8),far=model(1),mid=model(2),requests={},source=full.children[0];
 class Loader{load(url,done){requests[url]=done;}}
 const lod=createGeometryLOD();lod.install({GLTFLoader:Loader});
 const file='rock_moss_set_01.glb',parent=new T.Group();let count=0;
 new Loader().load(file,g=>{count++;parent.add(g.scene.children[0]);});
 requests[file]({scene:full});
 assert.equal(count,1);assert.equal(source.parent,parent);
 requests[lodFileFor(file,0)]({scene:mid});
 requests[lodFileFor(file,1)]({scene:far});
 assert.equal(lod.variant(source.geometry,'mid'),mid.children[0].geometry);
 assert.equal(lod.variant(source.geometry,'far'),far.children[0].geometry);
 assert.equal(count,1);
});
