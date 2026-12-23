const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {createDrawVisibility}=require('../src/draw-visibility.js');
const {sampleWaterHeight,makeWaterGrid}=require('../src/water.js');
const {installCaptureExposure}=require('../src/radiance.js');

test('the r128 exposure guard preserves positive exposure, is installed once and leaves unlit materials alone',()=>{
  const chunks={tonemapping_fragment:T.ShaderChunk.tonemapping_fragment};
  const original=chunks.tonemapping_fragment;
  installCaptureExposure({ShaderChunk:chunks});
  const patched=chunks.tonemapping_fragment;
  assert.match(patched,/^#if defined\( TONE_MAPPING \)\s+if \(toneMappingExposure >= 0.0\)/);
  assert.ok(patched.includes(original));
  installCaptureExposure({ShaderChunk:chunks});
  assert.equal(chunks.tonemapping_fragment,patched);
});

test('the complete high grid is retained for picking, and stable views reuse one 32-bit index buffer',()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,360/780,.04,2500);
  const g=makeWaterGrid(T,150,224,320),mesh=new T.Mesh(g);
  scene.add(mesh);cam.position.y=3;cam.rotation.x=-.37;
  const vis=createDrawVisibility(T);vis.water(mesh,{uWind:{value:{z:.2}},uSea:{value:0}});
  let clipped,version,freed=false;
  vis.draw(cam,()=>{
    clipped=mesh.geometry;assert.notEqual(g,clipped);
    assert.ok(clipped.index.array instanceof Uint32Array);
    assert.equal(g.attributes.position,clipped.attributes.position);
    assert.ok(clipped.drawRange.count<g.index.count*.55&&clipped.drawRange.count>0);
    version=clipped.index.version;
    clipped.addEventListener('dispose',()=>{freed=true;});
  });
  assert.throws(()=>vis.draw(cam,()=>{
    assert.equal(mesh.geometry,clipped);assert.equal(mesh.geometry.index.version,version);
    throw Error('interrupt');
  }),/interrupt/);
  assert.equal(mesh.geometry,g);assert.equal(g.index.count,143040*3);
  mesh.geometry=makeWaterGrid(T,150,112,192);
  g.dispose();assert.equal(freed,true);assert.ok(g.attributes.position);
  vis.draw(cam,()=>assert.ok(mesh.geometry.index.array instanceof Uint16Array));
});

test('every wave triangle potentially in view survives clipping, in its original order',()=>{
  const g=makeWaterGrid(T,150,41,67),mesh=new T.Mesh(g),scene=new T.Scene();
  scene.add(mesh);
  const cam=new T.PerspectiveCamera(68,1,.04,2500);
  const U={uWind:{value:{x:.7,y:.24,z:1}},uSea:{value:0}},vis=createDrawVisibility(T);
  vis.water(mesh,U);
  const p=g.attributes.position,src=g.index.array;
  for(const [sea,aspect,yaw,tilt,height] of [[0,.46,0,-.4,3],[0,1.7,2.3,-1.32,4],[1,.46,-2.5,.14,.07],[1,.7,.54,-.3,2.8],[0,1,1.3,.8,3]]){
    U.uSea.value=sea;
    cam.aspect=aspect;cam.position.set(23,height,-9);mesh.position.set(23,0,-9);
    cam.rotation.set(tilt,yaw,0,'YXZ');cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8]+=.00075;
    vis.draw(cam,()=>{
      const clip=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
      const frustum=new T.Frustum().setFromProjectionMatrix(clip);
      const vertices=Array.from({length:p.count},(_,i)=>{
        const v=new T.Vector3().fromBufferAttribute(p,i).add(mesh.position);
        const edge=T.MathUtils.smoothstep(Math.hypot(p.getX(i),p.getZ(i)),118,149);
        v.y=sampleWaterHeight(v.x,v.z,4.7,U.uWind.value,!!sea)*(1-edge);
        return v;
      });
      const packed=mesh.geometry.index.array,end=mesh.geometry.drawRange.count;
      let k=0;
      for(let i=0;i<src.length;i+=3){
        if(k<end&&src[i]===packed[k]&&src[i+1]===packed[k+1]&&src[i+2]===packed[k+2]){k+=3;continue;}
        assert.ok(frustum.planes.some(plane=>plane.distanceToPoint(vertices[src[i]])<0&&
          plane.distanceToPoint(vertices[src[i+1]])<0&&plane.distanceToPoint(vertices[src[i+2]])<0));
      }
      assert.equal(k,end);
    });
    assert.equal(g,mesh.geometry);
  }
});
