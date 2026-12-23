const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {createSubmergedRenderer}=require('../src/submerged.js');
const {createWaterOptics}=require('../src/optics.js');
const {WATER_WAVES,waterWaveGLSL}=require('../src/water.js');
Object.assign(global,{THREE:T,window:{__GFX:'high'},WATER_WAVES,waterWaveGLSL});

function setup(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,360/780,.04,2000);
  scene.add(camera);scene.autoUpdate=false;
  const renderer={shadowMap:{autoUpdate:true},toneMappingExposure:.77,
    getClearColor:v=>v.set(0),getClearAlpha:()=>1,getDrawingBufferSize:v=>v.set(720,1560),
    getRenderTarget:()=>null,setRenderTarget(){},setClearColor(){},clear(){}};
  const U={uTime:{value:0},uWind:{value:new T.Vector3(1,0,1)},uSea:{value:0}};
  const layer=createSubmergedRenderer({renderer,scene,camera,U,WU:{}});
  function frame(fn){
    renderer.render=fn;U.uTime.value+=.025;scene.updateMatrixWorld(true);layer.render();
  }
  return {scene,camera,renderer,layer,U,frame};
}

function scan(){
  const crest=WATER_WAVES.lake.reduce((total,w)=>total+w[1],0)*2.25;
  const g=new T.BufferGeometry();
  // The first face is dry, the second grazes the maximum crest, the last
  // one has just one submerged corner. Only the first face may be removed.
  g.setAttribute('position',new T.Float32BufferAttribute([
    -.1,.6,0, .1,.6,0, .1,.8,0, -.1,crest,0, .1,crest,0, .1,crest+.1,0, .05,-.5,0
  ],3));
  g.setIndex([0,1,2, 3,4,5, 2,1,6]);
  return g;
}

test('rigid lake LOD filtering keeps all potential wet vertices, shares buffers and restores on errors',()=>{
  const {scene,layer,frame,U}=setup();
  const full=scan(),mid=scan(),mesh=new T.Mesh(full,new T.MeshStandardMaterial());
  mesh.position.z=-4;scene.add(mesh);layer.add(mesh,{staticLake:true});
  let view,released=false;
  frame(()=>{
    view=mesh.geometry;
    assert.notEqual(view,full);
    assert.equal(view.attributes,full.attributes);
    assert.deepEqual([...view.index.array],[3,4,5,2,1,6]);
    view.addEventListener('dispose',()=>{released=true;});
  });
  assert.equal(mesh.geometry,full);
  mesh.geometry=mid;
  frame(()=>{assert.notEqual(mesh.geometry,view);assert.equal(mesh.geometry.index.count,6);});
  assert.equal(mesh.geometry,mid);
  mesh.geometry=full;
  assert.throws(()=>frame(()=>{assert.equal(mesh.geometry,view);throw Error('render failed');}),/render failed/);
  assert.equal(mesh.geometry,full);
  // The stale index must never be used for another water body, a moved
  // scan, unbounded wind, a staging render or an edited position buffer.
  const complete=()=>assert.equal(mesh.geometry,full);
  U.uSea.value=1;frame(complete);U.uSea.value=0;
  U.uWind.value.z=1.2;frame(complete);U.uWind.value.z=1;
  mesh.position.y=-.8;frame(complete);mesh.position.y=0;
  scene.autoUpdate=true;frame(complete);scene.autoUpdate=false;
  full.attributes.position.needsUpdate=true;frame(complete);
  full.dispose();
  assert(released);assert(full.attributes.position);
  frame(()=>assert.notEqual(mesh.geometry,view));
  layer.remove(mesh);
  assert(!full._listeners.dispose.length&&!mid._listeners.dispose.length);
});

test('fully dry meshes lose only the transmission layer and only while drawing',()=>{
  const {scene,layer,frame}=setup(),parent=new T.Group();
  const mesh=new T.Mesh(scan(),new T.MeshStandardMaterial());
  parent.add(mesh);parent.position.set(0,1,-5);scene.add(parent);
  layer.add(parent,{staticLake:true});
  mesh.layers.enable(2);
  assert.throws(()=>frame(()=>{assert.equal(mesh.layers.mask,5);throw Error('interrupted');}),/interrupted/);
  assert.equal(mesh.layers.mask,7);
  parent.position.y=0;
  frame(()=>assert.equal(mesh.layers.mask,7));
});

test('wet and dry views overlap at the waterline and leave the shadow and picking mesh intact',()=>{
  const {scene,layer,camera,renderer,frame,U}=setup(),g=scan();
  g.attributes.position.setY(0,-.9);g.attributes.position.setY(1,-.9);
  // The first face is below the worst trough. Two faces cross the waterline.
  g.setIndex([0,1,6,3,4,5,2,1,6]);
  const o=new T.Mesh(g,new T.MeshStandardMaterial());
  o.position.z=-4;scene.add(o);layer.add(o,{staticLake:true});o.castShadow=true;
  frame(()=>assert.equal(o.geometry,g));
  const complete=()=>assert.equal(o.geometry,g);
  layer.drawFish(camera,complete); // unknown shadow renderers use original geometry
  renderer.shadowMap.autoUpdate=false;
  let above,disposed=false;
  layer.drawFish(camera,()=>{
    above=o.geometry;assert.notEqual(above,g);
    assert.equal(above.attributes,g.attributes);assert.deepEqual([...above.index.array],[3,4,5,2,1,6]);
    above.addEventListener('dispose',()=>{disposed=true;});
  });
  complete();
  renderer.renderLists={};
  const shadow=()=>{complete();throw Error('depth failed');};
  renderer.shadowMap.render=shadow;renderer.shadowMap.needsUpdate=true;
  assert.throws(()=>layer.drawFish(camera,()=>{
    assert.equal(o.geometry,above);
    renderer.shadowMap.render([],scene,camera);
  }),/depth failed/);
  complete();assert.equal(renderer.shadowMap.render,shadow);
  U.uSea.value=1;layer.drawFish(camera,complete);U.uSea.value=0;
  o.position.y=1;scene.updateMatrixWorld(true);layer.drawFish(camera,complete);
  layer.remove(o);assert(disposed);assert(g.attributes.position);
});

test('only a fish fully beneath the trough skips the eye pass, with the current pose retained for shadows',()=>{
  const {scene,layer,camera,renderer,frame,U}=setup(),group=new T.Group(),bone=new T.Bone();
  const fish=new T.SkinnedMesh(new T.BoxGeometry(1,.1,.1),new T.MeshStandardMaterial({skinning:true}));
  group.add(bone,fish);group.userData.rig={grp:group};scene.add(group);
  fish.bind(new T.Skeleton([bone]),new T.Matrix4());
  fish.castShadow=true;layer.add(group);
  group.position.set(0,-.5,-3);
  frame(()=>assert.equal(fish.layers.mask,3));
  renderer.renderLists={};let depth=0;
  renderer.shadowMap.render=()=>{
    depth++;assert.equal(fish.layers.mask,3);
    assert.equal(fish.skeleton.boneMatrices[13],-.5);
  };
  layer.drawFish(camera,()=>{
    assert.equal(fish.layers.mask,2);
    renderer.shadowMap.render([],scene,camera);
  });
  assert.equal(depth,1);assert.equal(fish.layers.mask,3);
  const visible=()=>assert.equal(fish.layers.mask,3);
  U.uSea.value=1;layer.drawFish(camera,visible);U.uSea.value=0;
  U.uWind.value.z=2;layer.drawFish(camera,visible);U.uWind.value.z=1;
  bone.position.y=.28;scene.updateMatrixWorld(true);
  layer.drawFish(camera,visible);
});

test('real fish rig remains visible at a frustum edge despite bone motion and nonuniform scaling',()=>{
  const {scene,layer,frame,camera}=setup(),group=new T.Group();
  const geometry=new T.BoxGeometry(1,.25,.15,14,3,3);
  group.add(new T.Mesh(geometry,new T.MeshStandardMaterial()));
  const src=fs.readFileSync(require.resolve('../src/m.js'),'utf8');
  const context={T,FRIGS:new Set(),BX:[.46,.28,.1,-.08,-.25,-.4]};
  vm.runInNewContext(src.slice(src.indexOf('function rigFish('),src.indexOf('// 有骨架的魚被複製時')),context);
  const uni={uSwim:{value:0},uAmp:{value:.18}},rig=context.rigFish(group,uni,1,'fish');
  const mesh=group.children.find(o=>o.isSkinnedMesh);
  scene.add(group);layer.add(group);
  group.scale.set(.8,.76,.95);
  let skipped=0,seen=0;
  const pt=new T.Vector3();
  for(let i=0;i<=40;i++){
    group.position.set(i*.15-3,-.31,-4);
    group.rotation.y=Math.sin(i*.19);
    uni.uSwim.value=.7*i;context.poseFish(rig,1/60);
    frame(()=>{
      let inside=false;
      for(let k=0;k<geometry.attributes.position.count;k++){
        mesh.boneTransform(k,pt);pt.applyMatrix4(mesh.matrixWorld).project(camera);
        if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))<=1){inside=true;break;}
      }
      if(inside){seen++;assert(mesh.layers.mask&2);}
      if(!(mesh.layers.mask&2))skipped++;
    });
    assert.equal(mesh.layers.mask,3);
  }
  assert(skipped>=8&&seen>=8);
});

test('the immersion and optics shaders share a world point and wave only for matching inputs',()=>{
  for(const share of [true,false]){
    const {layer,U}=setup(),mat=new T.MeshPhysicalMaterial(),mesh=new T.Mesh(new T.PlaneGeometry(),mat);
    const optics=createWaterOptics(share?U:{...U,uTime:{value:1}});
    optics.add(mesh);layer.add(mesh);
    const s={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
    mat.onBeforeCompile(s,{});
    assert.equal(s.vertexShader.includes('vSubWorld'),!share);
    assert.equal(s.fragmentShader.includes('#define SWAMP_SHARE_OPTICS_WAVE'),share);
    assert.equal(s.fragmentShader.includes('float subDepth=subWave-vOptWorld.y'),share);
    assert.equal(s.uniforms.uSubTime,U.uTime);
  }
});

test('each camera uses its own clip planes and retains offscreen shadow casters and other layers',()=>{
  const {scene,layer,camera,renderer}=setup(),group=new T.Group(),root=new T.Bone();
  const mat=new T.MeshStandardMaterial({skinning:true}),mesh=new T.SkinnedMesh(new T.BoxGeometry(1,1,1),mat);
  group.add(root,mesh);group.userData.rig={grp:group};scene.add(group);
  mesh.bind(new T.Skeleton([root]),new T.Matrix4());mesh.castShadow=true;
  layer.add(group);mesh.layers.enable(2);
  group.position.set(0,-.4,-6);scene.updateMatrixWorld(true);
  const mirror=camera.clone();mirror.rotation.y=Math.PI;mirror.updateMatrixWorld(true);
  const visible=()=>assert.equal(mesh.layers.mask,7);
  const skipped=()=>assert.equal(mesh.layers.mask,6);
  layer.drawFish(mirror,visible); // automatic shadow map
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  layer.drawFish(mirror,visible); // requested shadow update
  mesh.castShadow=false;layer.drawFish(mirror,skipped);visible();
  mesh.castShadow=true;renderer.shadowMap.needsUpdate=false;
  layer.drawFish(camera,visible);
  assert.throws(()=>layer.drawFish(mirror,()=>{skipped();throw Error('mirror failed');}),/mirror failed/);
  visible();
  // Same camera position and direction but a shifted projection matrix.
  mirror.rotation.y=0;mirror.updateMatrixWorld(true);mirror.projectionMatrix.elements[8]=2;
  layer.drawFish(mirror,skipped);visible();
  renderer.xr={isPresenting:true};
  layer.drawFish(mirror,visible);
});
