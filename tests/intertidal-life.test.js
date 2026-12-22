const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');

function habitat(){
  const src=fs.readFileSync(require.resolve('../src/tide.js'),'utf8');
  const loads=[];
  class TextureLoader {
    load(file,success,progress,failure){
      const texture=new T.Texture();
      if(success) loads.push({file,success:()=>success(texture),failure});
      return texture;
    }
  }
  const scope={T:{...T,TextureLoader},window:{}};
  vm.runInNewContext(src.slice(src.indexOf('const SHELLS='),src.indexOf('/* ---------- 挖掘（3D 實景）'))+';this.create=creaModel;',scope);
  return {model:id=>scope.create({id}),loads};
}
function pose({group,uni},phase,amp=.2){
  uni.uSwim.value=phase;
  uni.uAmp.value=amp;
  group.traverse(o=>{if(o.isMesh)o.onBeforeRender();});
  group.updateMatrixWorld(true);
}
test('bivalve hinge is centred on the dig target and paired siphons retract',()=>{
  const {model,loads}=habitat();
  for(const id of ['hardclam','gomphina','tellin']){
    const f=model(id),body=f.group.children[0],hinge=body.children[0];
    const centre=new T.Box3().setFromObject(f.group).getCenter(new T.Vector3());
    assert(centre.length()<.01);
    assert(!hinge.children[0].material.map);
    loads.pop().success();
    assert(hinge.children[0].material.map);
    pose(f,3);assert(hinge.rotation.x<0);
    f.uni.closed=true;pose(f,3);assert.equal(hinge.rotation.x,0);
  }
  const f=model('razor'),tip=f.group.getObjectByName('Razor siphon');
  pose(f,3);const open=tip.scale.y;
  f.uni.closed=true;pose(f,3);assert(tip.scale.y<open);
  loads.pop().failure();model('razor');assert.equal(loads.length,1);
});
test('intertidal claws close, eye stalks react and the hermit withdraws behind the aperture',()=>{
  const {model}=habitat();
  for(const id of ['fiddler','ghostcrab','hermit']){
    const f=model(id),eye=f.group.getObjectByName('Crab eye'),tip=f.group.getObjectByName('Crab movable finger');
    let meshes=0;
    f.group.traverse(o=>{if(o.isMesh){meshes++;assert.notEqual(o.geometry.type,'PlaneGeometry');}});
    assert(meshes<100);
    // In a dorsal view, the front and rear legs must fan out instead of crossing.
    const hips=[];
    f.group.traverse(o=>{
      if(o.isGroup&&o.children[0]?.children[0]?.name==='Crab solid limb'&&Math.abs(o.rotation.y)>1)hips.push(o);
    });
    assert.equal(hips.length,id==='hermit'?4:8);
    for(const hip of hips)assert((hip.position.x-.03)*Math.cos(hip.rotation.y)>0);
    pose(f,.3);const start=tip.rotation.z, first=eye.getWorldPosition(new T.Vector3());
    f.uni.alert=1;f.uni.hide=1;
    pose(f,4.1);
    assert.notEqual(tip.rotation.z,start);
    assert(eye.getWorldPosition(new T.Vector3()).distanceTo(first)>.04);
    if(id==='hermit')assert(tip.getWorldPosition(new T.Vector3()).x<0);
  }
});
test('mudskipper fin follows the tail and paired eyes blink, worm pose is reproducible',()=>{
  const {model}=habitat(),f=model('mudskip');
  const fin=f.group.getObjectByName('Mudskipper fins').geometry.attributes.position;
  const tail=f.group.children[0].children[0].geometry.attributes.position;
  const eye=f.group.getObjectByName('Mudskipper eye');
  pose(f,0);const low=eye.position.y;
  f.uni.air=1;pose(f,3);
  assert(eye.position.y>low);
  assert(Math.abs(fin.getZ(0))>.12);
  assert(Math.abs(fin.getZ(0)-tail.getZ(tail.count-11))<1e-5);
  const w=model('ragworm'),pos=w.group.children[0].geometry.attributes.position;
  pose(w,1.8);const a=pos.array.slice();
  pose(w,3);assert.notDeepEqual(a,pos.array);
  pose(w,1.8);assert.deepEqual(a,pos.array);
});
function decapod(kind){
  const src=fs.readFileSync(require.resolve('../src/crust.js'),'utf8');
  const ctx={fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
  const scope={document:{createElement:()=>({getContext:()=>ctx})},lin:(T,c)=>new T.Color(c)};
  vm.runInNewContext(src,scope);
  const BX=[.41,.29,.15,.03,-.1,-.23,-.35,-.44],grp=new T.Group();
  const bones=BX.map(()=>new T.Bone());
  grp.add(...bones);
  const r={grp,bones,BX,uni:{uSwim:{value:0},uAmp:{value:.02}}};
  r.crust=scope.buildCrust(T,r,kind);
  return {r,advance:dt=>scope.poseCrust(r,dt)};
}
test('prawn and lobster use independent antennae, delayed tail contraction and gradual release',()=>{
  for(const kind of ['prawn','lobster']){
    const {r,advance}=decapod(kind);
    const tip=r.crust.ant[0].segs.at(-1),ankle=r.crust.legs[0].ank;
    advance(.01);const yaw=tip.rotation.y,angle=ankle.rotation.z;
    advance(.2);assert.notEqual(tip.rotation.y,yaw);
    r.uni.uAmp.value=.26;r.uni.uSwim.value=4;
    advance(.01);advance(.08);
    assert.notEqual(ankle.rotation.z,angle);
    assert(r.bones[2].rotation.z>r.bones.at(-1).rotation.z);
    assert.equal(r.bones[1].rotation.z,0);
    advance(.08);assert(r.bones.at(-1).rotation.z>r.bones[2].rotation.z);
    advance(.5);assert(r.bones.every(b=>b.rotation.z===0));
    r.grp.updateMatrixWorld(true);
    r.grp.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  }
});
