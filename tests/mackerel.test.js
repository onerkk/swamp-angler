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
test('wahoo retains length and UVs, narrows the trunk, extends jaws and flattens the fork',async()=>{
  const {fish}=await pair();
  const a=mesh(fish('sawara')).geometry,b=mesh(fish('wahoo')).geometry;
  assert.deepEqual(b.index.array,a.index.array);
  assert.deepEqual(b.attributes.uv.array,a.attributes.uv.array);
  const p=a.attributes.position,q=b.attributes.position;
  assert.ok(Math.abs(b.boundingBox.min.x+.5)<1e-6&&Math.abs(b.boundingBox.max.x-.5)<1e-6);
  const counts=[0,0,0];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    if(x>.04&&x<.20){
      assert.ok(Math.abs(q.getY(i))<=.85*Math.abs(p.getY(i)));
      assert.ok(Math.abs(q.getZ(i))<=.90*Math.abs(p.getZ(i)));
      counts[0]++;
    }
    // The source eye centres lie just behind x=.42. Neither iris is stretched.
    if(x>.405&&x<.43){assert.ok(Math.abs(q.getX(i)-x+.024)<1e-6);counts[1]++;}
    if(x>-.397&&x<-.373){assert.ok(q.getX(i)<x-.014);counts[2]++;}
  }
  assert.ok(counts.every(n=>n>30));
  const v=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),n0=new T.Vector3(),n1=new T.Vector3();
  const ix=a.index.array;
  function normal(attr,i,n){
    v.fromBufferAttribute(attr,ix[i]);
    u.fromBufferAttribute(attr,ix[i+1]).sub(v);w.fromBufferAttribute(attr,ix[i+2]).sub(v);
    return n.crossVectors(u,w).length();
  }
  for(let i=0;i<ix.length;i+=3){
    const area=normal(p,i,n0);
    if(area<1e-9)continue; // One existing degenerate face in the donor scan.
    const ratio=normal(q,i,n1)/area;
    assert.ok(n0.dot(n1)>0&&ratio>.5&&ratio<1.6,'distorted or reversed face '+i/3);
  }
});
test('mackerel markings and rest shape persist on animated and mounted copies',async()=>{
  const {fish,model}=await pair(),keys=new Set(),world=new T.Scene();
  for(const id of ['wahoo','sawara']){
    const group=fish(id),copy=model.swimmer(group),base=mesh(group);
    const key=base.material.customProgramCacheKey();
    keys.add(key);
    world.add(copy.group);copy.pose(1/30,2,.10,.4);copy.group.updateMatrixWorld(true);
    const live=mesh(copy.group);
    live.skeleton.update();
    assert.ok(live.skeleton.boneMatrices.every(Number.isFinite));
    for(const m of [base,live,mesh(group.clone()),mesh(fish(id,true))]){
      assert.deepEqual(m.geometry.attributes.position.array,base.geometry.attributes.position.array);
      assert.equal(m.material.customProgramCacheKey(),key);
      const sh={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
      m.material.onBeforeCompile(sh);
      assert.match(sh.vertexShader,/vMackerel=position/);
      assert.match(sh.fragmentShader,/fwidth\(phase\)/);
      assert.equal(sh.fragmentShader.includes('mp.x+.32)*43.'),id==='wahoo');
    }
    copy.dispose();
  }
  assert.equal(keys.size,2);
});
