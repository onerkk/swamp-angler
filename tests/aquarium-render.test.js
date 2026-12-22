const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {createAquariumMotion,aquariumSpecs}=require('../src/aquarium.js');
const {mergeMeshesByMaterial}=require('../src/batching.js');
const {batchAquariumTrim,aquariumGlass,aquariumSurface,aquariumBeams,createAquariumPlantBatch}=require('../src/aquarium-display.js');

test('late aquarium plant sources append without re-uploading earlier plant objects',()=>{
 const tank=new T.Group(),plants=[],batch=createAquariumPlantBatch(T,tank,plants);
 function load(count){
  const plant=new T.Group(),stem=new T.Mesh(new T.PlaneGeometry(.12,.65),new T.MeshStandardMaterial());
  plant.add(stem);stem.position.y=.325;
  const group=Array.from({length:count},(_,i)=>{
   const o=new T.Object3D();o.position.set(i*.05,0,-.3);return {o,template:plant};
  });
  plants.push(...group);batch.append(group);
 }
 load(54);
 const first=batch.batches[0].mesh;
 let disposed=0;
 first.addEventListener('dispose',()=>disposed++);
 load(12);load(23);
 assert.equal(first,batch.batches[0].mesh);
 assert.equal(disposed,0);
 assert.deepEqual(tank.children.map(x=>x.count),[54,12,23]);
 plants[21].o.rotation.z=.25;batch.update();
 const actual=new T.Matrix4(),expected=new T.Matrix4().multiplyMatrices(plants[21].o.matrix,plants[21].template.children[0].matrix);
 first.getMatrixAt(21,actual);
 actual.elements.forEach((v,i)=>assert(Math.abs(v-expected.elements[i])<1e-6));
 batch.dispose();batch.dispose();load(1);
 assert.equal(disposed,1);
 assert.equal(tank.children.length,0);
});

test('cabinet batching preserves triangle count, bounds and the independent glass raycast target',()=>{
 const spec=aquariumSpecs()[3],parent=new T.Group(),trim=new T.MeshStandardMaterial();
 parent.position.set(-1,.6,-3);
 const glass=new T.Mesh(new T.BoxGeometry(spec.w,spec.h,spec.d),aquariumGlass(T,spec,false,new T.Vector3(),{w:2,h:1}));
 parent.add(glass);
 const bounds=new T.Box3();let n=0;
 for(let i=0;i<16;i++){
  const rod=new T.Mesh(new T.BoxGeometry(.025,.18,.014),trim);
  rod.position.set((i-8)*.2,-1,.65);rod.rotation.z=i*.2;parent.add(rod);
  parent.updateMatrixWorld(true);bounds.union(new T.Box3().setFromObject(rod));n+=rod.geometry.index.count;
 }
 batchAquariumTrim(T,parent,new Set([trim]),mergeMeshesByMaterial);
 assert.equal(parent.children.length,2);parent.updateMatrixWorld(true);
 const merged=parent.children.find(m=>m.material===trim);
 const after=new T.Box3().setFromObject(merged);
 assert.equal(merged.geometry.index.count,n);
 assert(after.min.distanceTo(bounds.min)<1e-6&&after.max.distanceTo(bounds.max)<1e-6);
 const ray=new T.Raycaster(new T.Vector3(-1,.6,0),new T.Vector3(0,0,-1));
 assert.equal(ray.intersectObjects(parent.children)[0].object,glass);
 assert.equal(glass.material.side,T.FrontSide);
 assert(!glass.material.depthWrite);
});

test('each tank tier keeps its full beam count in one draw and the wet volume below the rim',()=>{
 for(const spec of aquariumSpecs()){
  const clock={value:0},rays=aquariumBeams(T,spec,new T.Texture(),true,clock);
  assert(rays.isInstancedMesh);
  assert.equal(rays.count,Math.round(spec.w*2.2));
  assert.equal(rays.geometry.attributes.beamPhase.count,rays.count);
  const shader={...T.ShaderLib.basic,uniforms:{}};rays.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.beamTime,clock);
  assert(shader.vertexShader.includes('beamGain=')&&shader.fragmentShader.includes('diffuseColor.a*=beamGain'));
  const surface=aquariumSurface(T,spec,new T.Texture(),new T.Texture());
  assert.equal(surface.material.uniforms.dims.value.y,spec.h-.07);
  assert.equal(surface.geometry.drawRange.count,18);
  assert(!surface.material.depthWrite);
  const normal=surface.geometry.attributes.normal,index=surface.geometry.index;
  for(let i=0;i<18;i++){
   const n=index.getX(i);
   assert(normal.getY(n)===1||Math.abs(normal.getX(n))===1);
  }
 }
});

test('swimming, contact probes and recovery reuse storage while public shape results stay independent',()=>{
 let allocations=0;
 class CountBox extends T.Box3{constructor(...args){super(...args);allocations++;}}
 const motion=createAquariumMotion({...T,Box3:CountBox},{min:new T.Vector3(-2,0,-1),max:new T.Vector3(2,1,1)});
 const f={o:new T.Group(),body:new T.Box3(new T.Vector3(-.1,-.03,-.04),new T.Vector3(.1,.03,.04))};
 f.o.position.y=.6;motion.add(f);
 const copy=motion.shape(f),resident=f.box,old=allocations;
 const pos=new T.Vector3(),rotation=new T.Quaternion(),direction=new T.Vector3();
 for(let i=0;i<120;i++){
  pos.copy(f.o.position);rotation.copy(f.o.quaternion);
  f.o.position.x+=.001;f.o.rotation.y+=.001;
  motion.steer(f,direction.set(1,0,0));assert(motion.move(f,pos,rotation));
 }
 assert(motion.recover(f,1/60));
 assert.equal(old,allocations);assert.equal(resident,f.box);
 assert.equal(copy.min.x,-.1);assert.notEqual(copy.min.x,f.box.min.x);
});

test('a crustacean rig stops animating once removed even if its centering pivot survives',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require.resolve('../src/w.js'),'utf8');
 const rig=new T.Group(),pivot=new T.Group().add(rig),outer=new T.Group().add(pivot);
 const resident={o:outer,crustRig:rig,rec:{id:'shrimp'}};
 const tank={fish:[resident],plants:[],bub:{geometry:{attributes:{position:{count:0}}}},
  motion:{ground(){},move(){return true;}}};
 const poses=[];
 const context={T,t:0,tanks:{fresh:tank},tv2:new T.Vector3(),BENTHIC:{shrimp:'walk'},benthic(){},
  window:{__MDL:{poseRig:(o,dt)=>poses.push([o,dt])}}};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function updTanks('),source.indexOf('// 環境光：')),context);
 context.updTanks(1/60);tank.fish.length=0;context.updTanks(1/60);
 assert.equal(rig.parent,pivot);assert.deepEqual(poses,[[rig,1/60]]);
});
