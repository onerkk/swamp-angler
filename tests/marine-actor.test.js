const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');

for(const id of ['mermaid','king']){
  test(id+' has two articulated hands in the rendered index buffer',async()=>{
    const root=await staticGLB(require.resolve('../models/'+id+'_v2.glb'));
    const window={THREE:{...T,TextureLoader:class {load(){return new T.Texture();}}},__G:{t:0}};
    vm.runInNewContext(fs.readFileSync(require.resolve('../src/mer.js'),'utf8'),{window});
    const ctl=window.__MER[id==='king'?'king':'rig'](root);
    const {mesh,bones}=ctl;
    const {position,castDetail,skinIndex,skinWeight,normal}=mesh.geometry.attributes;
    const height=mesh.geometry.boundingBox.getSize(new T.Vector3()).y;
    const indices=mesh.geometry.index.array;
    const used=new Set(indices);
    assert.equal(castDetail.count,position.count);
    assert.ok(normal.array.every(Number.isFinite));
    // Check vertices actually referenced by triangles. The original fused
    // fingertips remain in the shared vertex buffer but must not be drawn.
    const hand=new Map();
    const centre=mesh.geometry.boundingBox.getCenter(new T.Vector3());
    const top=mesh.geometry.boundingBox.max.y;
    for(const i of used){
      const kind=castDetail.getW(i);
      if(kind===0){
        const y=(top-position.getY(i))/height;
        const x=Math.abs(position.getX(i)-centre.x)/height;
        if(y>.34 && y<.44)assert.ok(x<.18,'Old hand still visible');
      }
      if(kind!==1)continue;
      for(let j=i*4;j<i*4+4;j++){
        if(skinWeight.array[j]<.8)continue;
        const name=mesh.skeleton.bones[skinIndex.array[j]].name;
        if(!hand.has(name))hand.set(name,[]);
        hand.get(name).push(i);
      }
    }
    ctl.advance(1);
    const wrist=bones.haR.getWorldPosition(new T.Vector3());
    const flex=bones.ipR2.quaternion.clone();
    const centroid=vertices=>{
      const c=new T.Vector3(),v=new T.Vector3();
      for(const i of vertices)c.add(mesh.boneTransform(i,v));
      return c.divideScalar(vertices.length);
    };
    for(const side of ['L','R']){
      const tips=[];
      for(let j=0;j<5;j++){
        const base='kn'+side+j, tip='ip'+side+j;
        assert.equal(bones[tip].parent,bones[base]);
        assert.equal(bones[base].parent,bones['ha'+side]);
        assert.ok(hand.get(base)?.length>=10 && hand.get(tip)?.length>=10,'Unweighted digit '+tip);
        const p=centroid(hand.get(tip));
        for(const other of tips)assert.ok(p.distanceTo(other)>height*.005,'Fused fingertips');
        tips.push(p);
      }
    }
    ctl.talk(3,'那晚，你也看見燈了嗎？');
    ctl.advance(1.4);
    const reach=bones.haR.getWorldPosition(new T.Vector3());
    assert.ok(wrist.distanceTo(reach)>height*.06,'Wrist did not reach out');
    ctl.wave();
    ctl.advance(.95);
    const raised=bones.haR.getWorldPosition(new T.Vector3());
    assert.ok(raised.y-wrist.y>height*.08,'Waving arm stayed down');
    assert.ok(flex.angleTo(bones.ipR2.quaternion)>.03,'Fingertips stayed rigid');
    // Palm, nails and fingers must move with the wrist even in the wave pose.
    for(const [name,ids] of hand){
      if(!/^(ip|kn|ha)R/.test(name))continue;
      const p=centroid(ids);
      assert.ok(raised.distanceTo(p)<height*.105,'Detached surface on '+name);
    }
  });
}
