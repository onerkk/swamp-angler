'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js'),createFace=require('../src/face.js');
function rig(){
  const head=new T.Bone(),B={};
  for(const [n,p] of [['MJaw',[0,-.02,.02]],['REyeBlinkTop',[-.03,.05,.08]],['LEyeBlinkTop',[.03,.05,.08]],['REye',[-.03,.04,.07]],['LEye',[.03,.04,.07]]]){
    const b=B[n]=new T.Bone();b.position.set(...p);b.rotation.set(1.2,.4,-.7);head.add(b);   // the rig's axes are arbitrary
  }
  head.updateMatrixWorld(true);return{head,B,face:createFace(T,B)};
}
const angle=(a,b)=>a.angleTo(b);
test('jaw follows the voice, closes in silence, and never drifts from its rest pose',()=>{
  const {B,face}=rig(),rest=B.MJaw.quaternion.clone();
  for(let i=0;i<20;i++)face.step(.033,.9,0,0,true);
  assert.ok(angle(B.MJaw.quaternion,rest)>.09&&angle(B.MJaw.quaternion,rest)<.14);
  for(let i=0;i<4000;i++)face.step(.033,i%2,0,0,true);
  for(let i=0;i<60;i++)face.step(.033,0,0,0,true);
  assert.ok(angle(B.MJaw.quaternion,rest)<.002);
});
test('blinks a few times a minute at any frame rate, both lids together, eyes stay in their sockets',()=>{
  for(const dt of [1/120,1/30,.1]){
    const {B,face}=rig(),rest=B.LEyeBlinkTop.quaternion.clone(),eye=B.LEye.quaternion.clone();let shut=0,was=false;
    for(let t=0;t<120;t+=dt){
      face.step(dt,0,9,-9,false);const a=angle(B.LEyeBlinkTop.quaternion,rest),now=a>.3;if(now&&!was)shut++;was=now;
      assert.ok(Math.abs(a-angle(B.REyeBlinkTop.quaternion,B.LEyeBlinkTop.quaternion)-a)<1e-6);
      assert.ok(angle(B.LEye.quaternion,eye)<.6);
    }
    assert.ok(shut>=12&&shut<=60,'blinks '+shut+' at '+dt);
  }
});
test('works on a face without some of the bones',()=>{const f=createFace(T,{});f.step(.03,1,0,0,true);assert.equal(f.bones.jaw,null);});
