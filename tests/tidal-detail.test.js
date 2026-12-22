const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {createShoreSigns,createShoreCrabs,mergeMeshesByMaterial}=require('../src/batching.js');
const src=fs.readFileSync(require.resolve('../src/tide.js'),'utf8');
const api={...T,TextureLoader:class{load(){return new T.Texture();}}};
function rig(){
 const ctx=vm.createContext({T:api,mergeMeshesByMaterial});
 vm.runInContext(src.slice(src.indexOf('const SD='),src.indexOf('const easy='))+'\n'+
  src.slice(src.indexOf('const CRAB_TEX='),src.indexOf('function mudskipModel(')),ctx);
 return ctx;
}
test('shore clues build matching relief for every species, including sand mounds and worm casts',()=>{
 const c=rig();
 for(const k of ['hole','key','slit','pellet','burrow','cast']){
  const a=c.signDetail(k),b=c.signDetail(k);
  assert(a.children.length>0&&a.children.length<=3);assert.notEqual(a,b);
  assert.equal(a.children[0].geometry,b.children[0].geometry);
 }
 assert.equal(c.signDetail('flat'),null);
});
test('combined shore markings follow tutorial movement, cancel, completion and raycast',()=>{
 const c=rig(),scene=new T.Scene(),geo=new T.PlaneGeometry(.9,.9).rotateX(-Math.PI/2),mat=new T.MeshBasicMaterial();
 const signs=[1,3,25].map(z=>{
  const m=new T.Mesh(geo,mat),det=c.signDetail('pellet');
  m.position.z=z;det.position.copy(m.position);m.userData.det=det;scene.add(m,det);
  return {m,done:false};
 });
 const batches=createShoreSigns(T,scene,signs),eye=new T.Vector3(),m=signs[2].m;
 function counts(){batches.refresh(eye);return scene.children.map(i=>i.count);}
 assert.deepEqual(counts(),[3,2,2,2]);m.position.z=5;m.userData.det.position.z=5;
 assert.deepEqual(counts(),[3,3,3,3]);
 const ray=new T.Raycaster(new T.Vector3(0,1,5),new T.Vector3(0,-1,0));
 assert.equal(ray.intersectObjects(signs.map(s=>s.m))[0].object,m);
 m.visible=false;assert.deepEqual(counts(),[2,2,2,2]);m.visible=true;
 assert.deepEqual(counts(),[3,3,3,3]);signs[2].done=true;assert.deepEqual(counts(),[2,2,2,2]);
 batches.dispose();assert.equal(scene.children.length,0);
});
test('instanced crabs retain independent poses, correct mirrored joints, and disappear on capture',()=>{
 const c=rig(),scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.05,100);
 for(const id of ['fiddler','hermit']){
  const crabs=[0,1].map(x=>{
   const f=id==='fiddler'?c.crabModel(id):c.hermitModel();
   f.group.position.set(x,0,-6);scene.add(f.group);
   f.uni.uSwim.value=x*3;f.uni.uAmp.value=.4;
   return {id,g:f.group};
  });
  const batch=createShoreCrabs(T,scene,crabs);
  batch.refresh(cam);
  const instances=scene.children.filter(o=>o.isInstancedMesh);
  assert(instances.length&&instances.some(m=>m.scale.z<0));
  const total=()=>instances.reduce((n,m)=>n+m.count,0),before=total();
  const expected=[];
  for(const r of crabs)r.g.traverse(o=>{if(o.isMesh)expected.push(o.matrixWorld);});
  assert.equal(before,expected.length);assert(instances.length<before/2);
  const mat=new T.Matrix4();
  for(const im of instances){
   im.updateMatrixWorld(true);
   for(let i=0;i<im.count;i++){
    im.getMatrixAt(i,mat);assert(mat.determinant()>0);
    mat.premultiply(im.matrixWorld);
    assert(expected.some(mx=>mx.elements.every((x,k)=>Math.abs(mat.elements[k]-x)<1e-5)));
   }
  }
  scene.remove(crabs[0].g);batch.refresh(cam);assert.equal(total(),before/2);
  crabs[1].g.position.z=8;batch.refresh(cam);assert.equal(total(),0);
  batch.dispose();scene.remove(crabs[1].g);assert.equal(scene.children.length,0);
 }
});
