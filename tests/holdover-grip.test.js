const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');

function fixture(){
  const source=fs.readFileSync(require.resolve('../src/q.js'),'utf8');
  const context={atob,window:{},document:{createElement:()=>({getContext:()=>({
    createImageData:()=>({data:new Uint8Array(64*64*4)}),putImageData(){}
  })})}};
  let deliver;
  context.THREE={...T,GLTFLoader:class{load(url,cb){assert.equal(url,'models/arms.glb');deliver=cb;}}};
  const hidden=[],W={scene:new T.Scene(),camera:new T.PerspectiveCamera(),reflHide:g=>hidden.push(g),
    U:{uDay:{value:.15}},renderer:{toneMappingExposure:1}};
  const P={reelObj:new T.Group(),knobObj:new T.Group(),rod:{gripBack:.04}};
  P.reelObj.position.set(-.17,-.34,-.54);P.knobObj.position.set(-.1,-.43,.08);
  const hands=vm.runInNewContext(source+';createArms',context)(W,P);
  return {W,P,hidden,hands,deliver};
}
test('before an arm download, both local grips stay on the rod or paddle and hide in chase view',()=>{
  const {W,P,hidden,hands}=fixture();
  assert.equal(hidden.length,2);
  function grasp(left,right){
    for(const [side,target] of [['L',left],['R',right]]){
      const grp=W.scene.getObjectByName('HoldoverGrip'+side);
      assert(grp.visible&&grp.userData.viewmodel&&hidden.includes(grp));
      const [glove]=grp.children;
      assert(glove.layers.mask===(1<<2));
      assert(Math.abs(grp.position.distanceTo(target)-.018)<1e-6);
      const geo=glove.geometry;
      assert.equal(geo.attributes.position.count,2123);
      assert.equal(geo.index.count,10860);
      assert(Math.max(...geo.index.array)<geo.attributes.position.count);
      geo.computeBoundingBox();
      assert(geo.boundingBox.max.z<.12&&geo.boundingBox.min.z<-.8);
      assert(geo.boundingBox.max.x<.13&&geo.boundingBox.min.x>-.13);
      assert(geo.attributes.normal.array.every(Number.isFinite));
    }
  }
  hands.update(true,'idle',0,.016);
  grasp(P.reelObj.localToWorld(new T.Vector3(-.052,0,0)),P.knobObj.position);
  const left=new T.Vector3(-.34,-.16,-.71),right=new T.Vector3(.32,-.22,-.8);
  hands.update(true,'idle',0,.016,{k:1,grip:(side,out)=>out.copy(side==='L'?left:right)});
  grasp(left,right);
  hands.update(false,'idle',0,.016);
  assert(hidden.every(group=>!group.visible));
});
test('replacement requires both wrists and releases the shared backup once',()=>{
  const {W,hidden,hands,deliver}=fixture();
  const scene=new T.Group();
  const [glove]=hidden[0].children;
  assert.equal(glove.geometry,hidden[1].children[0].geometry);
  let released=0;
  for(const item of [glove.geometry,glove.material])item.addEventListener('dispose',()=>released++);
  for(const side of ['L','R']){
    const arm=new T.Bone(),wrist=new T.Bone();
    arm.name=side+'_arm';wrist.name=side+'_wrist';wrist.position.z=.55;
    scene.add(arm);arm.add(wrist);
    deliver({scene});
    if(side==='L'){
      assert.equal(released,0);
      assert.equal(hidden[0].children[0],glove);
    }
  }
  assert.equal(released,2);
  hands.update(true,'charge',.5,.016);
  assert.equal(hidden.length,2);
  for(const side of ['L','R']){
    assert(!W.scene.getObjectByName('HoldoverGrip'+side));
    const grp=W.scene.getObjectByName('AnglerGrip'+side);
    assert(grp.visible&&hidden.includes(grp)&&grp.children.length===1);
  }
});
