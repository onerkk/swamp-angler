const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {mergeMeshesByMaterial}=require('../src/batching.js');
const {createTextureVariants}=require('../src/resource-budget.js');
const source=fs.readFileSync(require.resolve('../src/w.js'),'utf8');
function cut(start,end){
  const first=source.indexOf(start),last=source.indexOf(end,first);
  assert.ok(first>=0&&last>first);
  return source.slice(first,last);
}
function fixture(){
  const loads=[],scene=new T.Scene(),W={},TL={load(file){loads.push(file);return new T.Texture();}};
  const context={W,T,scene,TL,URLSearchParams,location:{search:''},mergeMeshesByMaterial,createTextureVariants,
    ROOM:{x:4.4,zb:-4.2,zf:2.8,h:2.9},tags:[],makeTag:()=>new T.Object3D()};
  // Run the real static shell and fireplace builders. Skip DOM labels, shop
  // and rain canvas, none of which are relevant to window projection.
  const parts=[
    cut('const woodTexture=','const rainGlass='),
    cut('const view=plane(WIN.','function drawTag('),
    cut('for(const side of [-1,1]){\n fireBox','// 家具：Poly Haven')
  ];
  const local=vm.runInNewContext(parts.join('\n')+'\n({sky,view,viewM,winTex,windowPhotos,FP,fpParts,stoneM,flameMat,ash,FU,beamM,wallM})',context);
  scene.updateMatrixWorld(true);
  return {...local,scene,W,loads};
}
test('cabin window remains inside the camera range, including oblique views and close-ups',()=>{
  const {view,viewM,sky,winTex,W,loads,windowPhotos}=fixture();
  const p=view.geometry.attributes.position;
  for(const x of [-4.21,0,4.2])for(const z of [-3.9,.9,2.65]){
    for(let i=0;i<p.count;i++){
      const corner=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(view.matrixWorld);
      const d=corner.distanceTo(new T.Vector3(x,1.6,z));
      assert.ok(d>.05&&d<60);
    }
  }
  const tex=()=>({value:new T.Texture({width:8192,height:1366})});
  W.U={uPhotoPhase:{value:new T.Vector3(1,1,0)},uBandA:tex(),uBandB:tex(),uFullA:tex(),uFullB:tex(),
    uPanoOffset:{value:new T.Vector3(-.004,0,0)},uPMix:{value:.4}};
  view.onBeforeRender();
  assert.equal(sky.band.value,W.U.uBandA.value);
  assert.equal(sky.blend.value,.4);
  assert.equal(loads.filter(n=>n.endsWith('_band.jpg')).length,0);
  // Returning from the ice or sea must not display the wrong environment.
  W.U.uPhotoPhase.value.x=0;
  viewM.map=winTex.night;
  view.onBeforeRender();
  assert.equal(sky.full.value,winTex.night);
  assert.equal(sky.band.value,winTex.night); // full sphere until high-resolution strip arrives
  for(let i=0;i<60;i++)view.onBeforeRender();
  assert.equal(loads.filter(n=>n.endsWith('_band.jpg')).length,1);
  let owned=0,borrowed=0;
  windowPhotos.night.band.addEventListener('dispose',()=>owned++);
  W.U.uBandA.value.addEventListener('dispose',()=>borrowed++);
  W.U.uPhotoPhase.value.x=1;
  view.onBeforeRender();
  view.geometry.dispose();
  assert.equal(owned,1);
  assert.equal(borrowed,0);
});
test('static cabin batches preserve brick dimensions, lit surfaces and interactive fireplace geometry',()=>{
  const {stoneM,scene,fpParts,flameMat,ash,FU,beamM,wallM}=fixture();
  for(const m of [stoneM,flameMat,beamM,wallM])assert.equal(scene.children.filter(o=>o.material===m).length,m===beamM?2:1); // mantel remains tappable
  assert.equal(beamM.map,wallM.map);
  const bricks=fpParts.find(p=>p.material===stoneM);
  assert.ok(bricks.castShadow&&bricks.receiveShadow);
  const {position:p,uv}=bricks.geometry.attributes;
  for(let i=0;i<p.count;i+=4){
    const d=axis=>new T.Vector3().fromBufferAttribute(p,i+axis).distanceTo(new T.Vector3().fromBufferAttribute(p,i));
    const t=axis=>new T.Vector2().fromBufferAttribute(uv,i+axis).distanceTo(new T.Vector2().fromBufferAttribute(uv,i));
    for(const axis of [1,2])assert.ok(Math.abs(d(axis)-t(axis)*2.75)<1e-5);
  }
  const hits=new T.Raycaster(new T.Vector3(0,1,.5),new T.Vector3(1,0,0)).intersectObjects(fpParts);
  assert.ok(hits.some(h=>h.object.userData.homeAction==='grill'));
  assert.equal(ash.geometry.attributes.position.count,30);
  assert.equal(ash.material.uniforms.uT,FU.uT);
  assert.equal(flameMat.uniforms.uT,FU.uT);
  assert.equal(flameMat.blending,T.NormalBlending);
});
