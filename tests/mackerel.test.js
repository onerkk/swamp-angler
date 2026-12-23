const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');
const source=fs.readFileSync(require.resolve('../src/m.js'),'utf8');

async function pair(){
  const scenes=new Map();
  for(const id of ['wahoo','sawara']){
    const path='models/fish_'+id+'.glb';
    scenes.set(path,await staticGLB(require.resolve('../'+path)));
  }
  class GLTFLoader{load(path,ok){ok({scene:scenes.get(path)});}}
  const model=vm.runInNewContext(source+';createModels({})',{THREE:{...T,GLTFLoader},window:{},console});
  const fish=(id,exhibit=false)=>{
    model.want(id);
    return model.fish({id},exhibit).group;
  };
  return {fish,model};
}
const mesh=group=>group.children.find(o=>o.isMesh);
// Different species have their markings and shape baked into independent meshes.
test('mackerels have independent body sections, tail forks, jaw lengths and finlet counts',async()=>{
  const {fish}=await pair();
  const a=mesh(fish('sawara')).geometry,b=mesh(fish('wahoo')).geometry;
  assert.notDeepEqual(b.index.count,a.index.count);
  function dimensions(g){
    const pts=g.attributes.position,uv=g.attributes.uv;
    const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3();
    const range=new T.Box3(),eye=new T.Box3(),tail=new T.Box3();
    let forkX=0;
    for(let i=0;i<pts.count;i++){
      p.fromBufferAttribute(pts,i);
      const u=uv.getX(i),v=uv.getY(i);
      if(v<.61&&p.x>.05&&p.x<.15)range.expandByPoint(p);
      if(u>.843&&v>.615&&v<.844)eye.expandByPoint(p);
      if(v>.61&&u>.4&&u<.658){
        tail.expandByPoint(p);
        if(Math.abs(p.y)<.01)forkX=Math.min(forkX,p.x);
      }
    }
    assert.ok(forkX<-.35);
    let min=Infinity;
    for(let i=0;i<g.index.count;i+=3){
      p.fromBufferAttribute(pts,g.index.getX(i));q.fromBufferAttribute(pts,g.index.getX(i+1));r.fromBufferAttribute(pts,g.index.getX(i+2));
      min=Math.min(min,q.sub(p).cross(r.sub(p)).length());
    }
    assert.ok(min>0);
    assert.ok(Math.abs(g.boundingBox.min.x+.5)<1e-6&&Math.abs(g.boundingBox.max.x-.5)<1e-6);
    return {depth:range.max.y-range.min.y,breadth:range.max.z-range.min.z,eye:eye.getCenter(p).x,
            tailHeight:tail.max.y-tail.min.y,forkX};
  }
  const saw=dimensions(a),wah=dimensions(b);
  assert.ok(wah.depth<.87*saw.depth&&wah.breadth<.95*saw.breadth);
  assert.ok(wah.eye<saw.eye-.015);
  assert.ok(wah.tailHeight<saw.tailHeight&&wah.forkX<saw.forkX);
  for(const id of ['wahoo','sawara']){
    const buf=fs.readFileSync(require.resolve('../models/fish_'+id+'.glb'));
    const doc=JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)));
    assert.equal(doc.asset.extras.features.finlets,(id==='wahoo'?9:8)*2*6*4*2);
  }
});
test('the baked profiles and UV markings persist on animated and mounted fish',async()=>{
  const {fish,model}=await pair(),world=new T.Scene();
  for(const id of ['wahoo','sawara']){
    const group=fish(id),copy=model.swimmer(group),base=mesh(group);
    world.add(copy.group);copy.pose(1/30,2,.10,.4);copy.group.updateMatrixWorld(true);
    const live=mesh(copy.group);
    live.skeleton.update();
    assert.ok(live.skeleton.boneMatrices.every(Number.isFinite));
    for(const m of [base,live,mesh(group.clone()),mesh(fish(id,true))]){
      assert.deepEqual(m.geometry.attributes.position.array,base.geometry.attributes.position.array);
      assert.deepEqual(m.geometry.attributes.uv.array,base.geometry.attributes.uv.array);
      const sh={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
      m.material.onBeforeCompile(sh);
      assert.doesNotMatch(sh.vertexShader,/vMackerel|vScaleBand/);
    }
    copy.dispose();
  }
});
