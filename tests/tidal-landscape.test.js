const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const src=fs.readFileSync(require.resolve('../src/tide.js'),'utf8');
const {tideBankHeight,tideArmour,tideRacks,gAt,gg}=vm.runInNewContext(
  src.slice(src.indexOf('function tideBankToe('),src.indexOf('function createTide('))+
  src.slice(src.indexOf('const hn='),src.indexOf('const aoSide='))+
  '\n({tideBankHeight,tideArmour,tideRacks,gAt,gg})',{T,window:{},clamp:T.MathUtils.clamp});
function seeded(){
  let seed=876;
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
test('the bank stays outside the playable beach and contacts follow the visible triangles',()=>{
  const land=new T.Mesh(gg),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const random=seeded();
  for(let i=0;i<40;i++){
    const x=random()*174-87,z=i%2?44+random()*16:random()*85-55;
    assert.equal(tideBankHeight(x,24),0);
    ray.ray.origin.set(x,10,z);
    const hit=ray.intersectObject(land)[0];
    assert.ok(Math.abs(hit.point.y-gAt(x,z))<.00001);
  }
});
test('each rotated concrete block and its lifting eye share a pose, touch ground and fit the culling volume',()=>{
  const model=new T.Group(),mat=new T.MeshStandardMaterial();
  const block=new T.Mesh(new T.BoxGeometry(2,1.75,2.65),mat);
  const eye=new T.Mesh(new T.TorusGeometry(.09,.025,4,8),mat);
  eye.position.set(.15,.94,0);
  model.add(block,eye);
  model.position.set(.7,-.5,.9);
  let shadows=0,checked=0;
  const bank=tideArmour(T,model,gAt,seeded(),()=>shadows++);
  const pose=new T.Matrix4(),other=new T.Matrix4(),p=new T.Vector3();
  for(const section of bank.children.filter(s=>s.isGroup)){
    const [body,loop]=section.children;
    assert.equal(body.count,loop.count);
    for(let i=0;i<body.count;i++){
      body.getMatrixAt(i,pose);loop.getMatrixAt(i,other);
      assert.ok(pose.equals(other));
      let min=Infinity,max=-Infinity;
      for(const mesh of section.children){
        const positions=mesh.geometry.attributes.position;
        for(let j=0;j<positions.count;j++){
          p.fromBufferAttribute(positions,j).applyMatrix4(pose);
          assert.ok(section.userData.extent.containsPoint(p));
          const clearance=p.y-gAt(p.x,p.z);
          min=Math.min(min,clearance);max=Math.max(max,clearance);
        }
      }
      assert.ok(min<-.34&&min>-.63&&max>0);
      checked++;
    }
  }
  assert.ok(checked>100&&shadows>=checked);
});
test('oyster piles penetrate the flats and every spar and hanging cluster attaches to its supports',()=>{
  const farm=tideRacks(T,gAt,seeded(),()=>{});
  const lines=name=>{
    const batch=farm.getObjectByName(name),pose=new T.Matrix4();
    assert.ok(batch.count>0);
    return Array.from({length:batch.count},(_,i)=>{
      batch.getMatrixAt(i,pose);
      return new T.Line3(new T.Vector3(0,-.5,0),new T.Vector3(0,.5,0)).applyMatrix4(pose);
    });
  };
  const posts=lines('piles'),rails=lines('crossbars'),shells=lines('cultch'),p=new T.Vector3();
  const attached=(a,segments)=>segments.some(s=>s.closestPointToPoint(a,true,p).distanceTo(a)<.0001);
  for(const {start:a} of posts){
    assert.ok(a.z<-30&&Math.abs(a.y-gAt(a.x,a.z)+.27)<.0001);
  }
  for(const r of rails)assert.ok(attached(r.start,posts)&&attached(r.end,posts));
  for(const s of shells)assert.ok(s.start.y>s.end.y&&attached(s.start,rails));
});
