const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');

const source=name=>fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8');
async function load(id,name='fish_'+id) {
  const scene=await staticGLB(require.resolve('../models/'+name+'.glb'));
  const ctx={fillRect(){},drawImage(){},createLinearGradient:()=>({addColorStop(){}})};
  const document={createElement:()=>({getContext:()=>ctx})};
  class GLTFLoader{load(url,cb){assert.equal(url,'models/'+name+'.glb');cb({scene});}}
  const T={...THREE,GLTFLoader};
  const M=vm.runInNewContext([source('crust'),source('m'),'createModels({})'].join('\n'),
      {THREE:T,document,window:{},console});
  M.want(id);
  return {M,show:exhibit=>M.fish({id},exhibit).group};
}
function samples(mesh){
  const {position:p,uv}=mesh.geometry.attributes;
  return Array.from({length:p.count},(_,i)=>({x:p.getX(i),y:p.getY(i),z:p.getZ(i),u:uv.getX(i),v:uv.getY(i)}));
}
test('flat fish use a separate blind-side atlas with no lateral eye projection',async()=>{
  for(const id of ['halibut','stingray']){
    const {show}=await load(id);
    const g=show(true),p=samples(g.children[0]);
    const nose=p.filter(a=>a.x>.21&&a.x<.43&&Math.abs(a.z)<.065);
    const dorsal=nose.filter(a=>a.y>.024),ventral=nose.filter(a=>a.y<-.024);
    assert(dorsal.length>30&&ventral.length>30,id);
    assert(dorsal.every(a=>a.u<.5),id+' dorsal UV');
    assert(ventral.every(a=>a.u>.5),id+' ventral UV');
    const live=show(false);
    assert.equal(live.userData.rig.mode,id==='stingray'?'ray':'flat');
  }
});
test('forked tails span both vertical lobes with no horizontal duplicate fin',async()=>{
  for(const id of ['bigeye','barracuda','amberjack','knifejaw','sail']){
    const {show}=await load(id);
    const g=show(true);
    assert.equal(g.children.length,1);
    const mesh=g.children[0],p=samples(mesh),tail=p.filter(a=>a.x<-.44);
    const w=Math.max(...tail.map(a=>Math.abs(a.z)));
    const hi=Math.max(...tail.map(a=>a.y)),lo=Math.min(...tail.map(a=>a.y));
    assert(w<.025&&hi-lo>.15,id+' '+[lo,hi,w]);
    assert(tail.some(a=>a.y<0)&&tail.some(a=>a.y>0));
    assert(p.every(a=>a.u>=0&&a.u<=1&&a.v>=0&&a.v<=1));
    if(id==='sail'){
      const face=p.filter(a=>a.x>.36);
      assert(Math.max(...face.map(a=>Math.abs(a.z)))<.024);
      assert.equal(mesh.material.userData.packedAtlas,undefined);
    }
  }
});
test('decapod display has one appendage batch and one body, live limbs still articulate',async()=>{
  for(const id of ['lobster','prawn']){
    const {show}=await load(id,'crust_'+id);
    const g=show(true);
    assert.equal(g.children.length,2);
    const limbs=g.children.find(o=>o.userData.crustPart);
    assert(limbs?.isMesh&&!limbs.isSkinnedMesh);
    assert(limbs.geometry.attributes.uv.array.every(Number.isFinite));
    assert(!g.userData.rig);
    let disposed=false;
    limbs.material.map.addEventListener('dispose',()=>{disposed=true;});
    limbs.material.dispose();assert(disposed);
    const animated=show(false),r=animated.userData.rig.crust;
    assert.equal(r.legs.length+r.claws.length,10);
    assert.equal(r.ant.length,4);
    assert(!animated.children.some(o=>o.userData.crustPart));
  }
});
test('adapted specimens retain input licences and embedded runtime animations',()=>{
  for(const id of ['lmbass','smbass','tigershark','gwhite','gar','trout','marlin','tuna','channel','flathead','barra']){
    const b=fs.readFileSync(require.resolve('../models/'+id+'.glb'));
    const doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    assert(doc.asset.extras?.author&&doc.asset.extras?.license&&doc.asset.extras?.source,id);
    const count=doc.meshes.flatMap(m=>m.primitives).reduce((s,p)=>s+doc.accessors[p.indices].count/3,0);
    assert(count>=12000&&count<18000,id+' '+count);
    if(id==='tigershark'||id==='gwhite'){
      assert.equal(doc.animations.length,id==='gwhite'?3:2);
      assert(doc.skins[0].joints.length>10);
    }
  }
});
