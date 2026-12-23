const {test}=require('node:test');
const assert=require('node:assert/strict');
const {iceFixture}=require('./ice-fixture.cjs');

test('snow and frost share one deterministic, mip-filtered noise field across the drill cut',()=>{
  const {T,W,ice,sheet,rim,shader}=iceFixture();
  const a=shader(sheet.material).uniforms.iceNoise.value, b=shader(rim.material).uniforms.iceNoise.value;
  assert.equal(a,b);
  assert.equal(a.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(a.generateMipmaps,true);
  assert.equal(a.image.data.byteLength,65536);
  const next=iceFixture(), c=next.shader(next.sheet.material).uniforms.iceNoise.value;
  assert.deepEqual(Buffer.from(a.image.data),Buffer.from(c.image.data));
  W.info.light=.13;
  ice.update(.016);
  assert.ok(sheet.material.emissiveIntensity>0);
  assert.equal(sheet.material.emissiveIntensity,rim.material.emissiveIntensity);
  W.info.light=1;
  ice.update(.016);
  assert.equal(sheet.material.emissiveIntensity,0);
});

test('floating fragments leave the central 20 cm clear throughout rotation',()=>{
  const {T,ice,hole}=iceFixture();
  ice.drill(2);
  const batch=hole.children.find(o=>o.isInstancedMesh);
  const matrix=new T.Matrix4(), v=new T.Vector3(), p=batch.geometry.attributes.position;
  assert.ok(batch.count>0);
  for(let i=0;i<batch.count;i++){
    batch.getMatrixAt(i,matrix);
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(matrix);
      const radial=Math.hypot(v.x,v.z);
      assert.ok(radial>.10&&radial<.168,'fragment intrudes into the fishing area or wall');
    }
  }
  const angle=batch.rotation.y;
  ice.update(.25);
  assert.notEqual(batch.rotation.y,angle);
});

test('immediate line drop stows the auger and the pool responds to strikes',()=>{
  const {ice,hole,state,shader}=iceFixture();
  const auger=hole.parent.children[3], pool=hole.children.find(o=>o.geometry?.type==='CircleGeometry');
  const energy=shader(pool.material).uniforms.disturbance;
  ice.drill(2);
  assert.ok(auger.visible);
  state.mode='wait';
  ice.update(.05);
  assert.ok(!auger.visible);
  for(let i=0;i<40;i++) ice.update(.05);
  const waiting=energy.value;
  state.mode='bite'; ice.update(.1);
  assert.ok(energy.value>waiting);
});

test('leaving mid-drill clears the tool and a distant move retargets the very next hole',()=>{
  const {ice,hole,state,base,sheet,shader}=iceFixture();
  const axis=shader(sheet.material).uniforms.iceAxis.value;
  ice.drill(.5);
  assert.ok(ice.drilling());
  state.loc='lake'; ice.update(.016);
  state.loc='ice'; ice.update(.016);
  assert.equal(ice.progress(),0);
  assert.ok(!hole.parent.children[3].visible);
  ice.drill(2);
  const initial=ice.holePos().clone();
  state.head=Math.PI/2;
  ice.update(.016);
  assert.ok(initial.equals(ice.holePos()));
  assert.equal(axis.x,1);
  base.x=10;
  ice.update(.016);
  assert.equal(ice.drilled(),false);
  assert.equal(ice.holePos().x,8.4);
  assert.equal(axis.y,1);
  ice.drill(2);
  assert.ok(hole.position.equals(ice.holePos()));
});
