const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const T=require('../vendor/three.min.js'),{staticGLB}=require('./native-glb.cjs');
const src=fs.readFileSync(require.resolve('../src/m.js'),'utf8');

// Load the shipped Draco mesh, keeping network and WebGL out of these checks.
async function model(file){
  const scene=await staticGLB(require.resolve('../models/'+file+'.glb'));
  class GLTFLoader{load(url,ok){assert.equal(url,'models/'+file+'.glb');ok({scene});}}
  const M=vm.runInNewContext(src+';createModels({})',{THREE:{...T,GLTFLoader},window:{},console});
  return id=>{
    M.want(id);
    const f=M.fish({id}),mesh=f.group.children.find(o=>o.isSkinnedMesh);
    assert(mesh);
    return {M,...f,mesh,rig:f.group.userData.rig};
  };
}
test('sunfish atlas matches both lateral head projections to the forward end',async()=>{
  const {mesh}= (await model('fish_sunfish'))('sunfish');
  const {position:p,uv}=mesh.geometry.attributes;
  let left=0,right=0;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i);
    if(p.getX(i)<.32||u>=.678)continue;
    if(u<.339){assert(u<.08);left++;}
    else{assert(u>.6);right++;}
  }
  assert(left>10&&right>10);
});
test('upright seahorse, ray and sea beast use distinct moving regions and copy every joint',async()=>{
  for(const id of ['seahorse','stingray','seabeast']){
    const {M,group,mesh,rig}=(await model('fish_'+id))(id);
    const a=mesh.geometry.attributes,regions=new Set();
    for(let i=0;i<a.position.count;i++){
      let total=0;
      for(let j=4*i;j<4*i+4;j++){
        const w=a.skinWeight.array[j];total+=w;
        if(w>.05)regions.add(a.skinIndex.array[j]);
      }
      assert(Math.abs(total-1)<1e-6);
    }
    if(id==='stingray')for(const i of [...rig.extra.L,...rig.extra.R])assert(regions.has(i));
    if(id==='seahorse')assert(regions.has(rig.extra.dorsal));
    if(id==='seabeast')assert.equal(rig.bones.length,12);
    const copy=M.swimmer(group),world=new T.Scene();
    world.add(copy.group);copy.pose(.04,2,.08);copy.group.updateMatrixWorld(true);
    const bones=copy.group.children.find(o=>o.isMesh).skeleton.bones;
    assert.equal(bones.length,rig.all.length);
    assert(bones[rig.bones.length-1].quaternion.angleTo(new T.Quaternion())>.00001);
    assert(bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
    copy.dispose();
  }
});
test('mission koi carry independent colours and silhouettes through static and animated copies',async()=>{
  const load=await model('koi'),keys=new Set(),heights=new Set();
  for(const id of ['moonkoi','golden','ghost']){
    const {group,mesh,M}=load(id);
    const key=mesh.material.customProgramCacheKey();
    keys.add(key);heights.add(mesh.geometry.boundingBox.max.y);
    const live=M.swimmer(group);
    for(const obj of [group.clone(),live.group]){
      assert.equal(obj.children.find(m=>m.isMesh).material.customProgramCacheKey(),key);
    }
    live.dispose();
  }
  assert.equal(keys.size,3);assert.equal(heights.size,3);
});
