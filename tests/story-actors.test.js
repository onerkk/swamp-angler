const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');

// Keep the production Three.js transforms, shader hooks, skinning and model data.
// Only image requests and the clock need replacements in Node.
function runtime(){
  const THREE={...T,TextureLoader:class {
    load(name){const t=new T.Texture();t.name=name;return t;}
  }};
  const window={THREE,__G:{t:0}};
  const ctx=vm.createContext({window,THREE,performance:{now:()=>window.__G.t*1000}});
  for(const file of ['mer','human']){
    const src=fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8');
    vm.runInContext(src,ctx,{filename:file+'.js'});
  }
  return window;
}

function checkWeights(mesh,marine){
  assert.ok(mesh.isSkinnedMesh);
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const {bones}=mesh.skeleton,used=new Set();
  assert.equal(skinWeight.count,position.count);
  assert.equal(skinIndex.count,position.count);
  assert.equal(skinWeight.itemSize,4);
  assert.equal(skinIndex.itemSize,4);
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=i*4;j<i*4+4;j++){
      const id=skinIndex.array[j],w=skinWeight.array[j];
      assert.ok(bones[id]&&w>=0&&w<=1);
      sum+=w;
      if(w>.05)used.add(bones[id].name);
    }
    assert.ok(Math.abs(sum-1)<1e-5);
  }
  for(const name of ['head','chest','upL','upR',...(marine?['t1','fin']:['thL','thR'])]){
    assert.ok(used.has(name),'No vertices bound to '+name);
  }
}

function run(asset,name,hz){
  const w=runtime(),marine=name==='mermaid'||name==='king';
  const root=asset.clone();
  const ctl=marine?w.__MER[name==='king'?'king':'rig'](root):w.__HUMAN.preset(name,root);
  const {mesh,bones}=ctl;
  if(hz===30)checkWeights(mesh,marine);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,
    fragmentShader:T.ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(shader);
  const face=shader.uniforms[marine?'uFW':'uW1'].value;
  const rotations=[mesh,...mesh.skeleton.bones].map(o=>o.quaternion);
  const dt=1/hz;
  ctl.advance(.25);
  ctl.talk(2,'「我，走。」');
  const prev=rotations.map(q=>q.clone());
  const frames=[],mouth=[],v=new T.Vector3();
  const height=mesh.geometry.boundingBox.getSize(new T.Vector3()).y;
  const prevPos=mesh.skeleton.bones.map(o=>o.position.clone());
  const sample=[];
  for(let j=0;j<mesh.geometry.attributes.position.count;j+=709){
    sample.push([j,mesh.boneTransform(j,new T.Vector3())]);
  }
  let displacement=0;
  let blink=0,swing=0,rate=0;
  const limb=marine?bones.fin:bones.thL;
  for(let i=0;i<3*hz;i++){
    if(i===hz||i===2*hz){
      const fast=i===hz;
      if(marine){ctl.swim(fast?.98:.12);ctl.head(fast?.4:0,fast?.12:0);}
      else {ctl.set('walk',fast?1:.12);ctl.set('hy',fast?.4:0);}
    }
    if(!marine)ctl.step((i>=hz&&i<2*hz?6:2)*dt);
    w.__G.t+=dt;
    ctl.advance(dt);
    rotations.forEach((q,k)=>{
      assert.ok(Math.abs(q.lengthSq()-1)<1e-5,'Non-unit bone rotation');
      rate=Math.max(rate,prev[k].angleTo(q)/dt);
      prev[k].copy(q);
    });
    mesh.skeleton.bones.forEach((bone,k)=>{
      assert.ok(prevPos[k].distanceTo(bone.position)<height*dt,'Sudden translation in '+bone.name);
      prevPos[k].copy(bone.position);
    });
    assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite));
    assert.ok(face.toArray().every(x=>x>=0&&x<=1));
    blink=Math.max(blink,face.x);
    mouth.push(face.y+face.z);
    swing=Math.max(swing,Math.abs(limb.rotation.x));
    if((i+1)%(hz/30)===0){
      frames.push(rotations.map(q=>q.clone()));
      for(const [j,last] of sample){
        mesh.boneTransform(j,v);
        const change=last.distanceTo(v)/height;
        assert.ok(change<.06,'Invalid displacement at vertex '+j);
        displacement=Math.max(displacement,change);
        last.copy(v);
      }
    }
  }
  assert.ok(displacement>.001,'Moving skeleton has no effect on the rendered mesh');
  assert.ok(swing>.12,'Limb never participates in the movement');
  assert.ok(rate<5,'Sudden rotation at '+hz+' Hz: '+rate+' rad/s');
  assert.ok(blink>.8,'Expected blink');
  for(const sec of [.25,1.25])assert.ok(mouth[Math.floor(sec*hz)]>.6,'Missing syllable');
  for(const sec of [.82,1.82,2.5])assert.ok(mouth[Math.floor(sec*hz)]<.01,'Mouth moving during pause');
  // No second advance from a reflection pass on a manually driven actor.
  const end=mesh.skeleton.boneMatrices.slice();
  w.__G.t+=.1;mesh.onBeforeRender();mesh.onBeforeRender();
  assert.deepEqual(mesh.skeleton.boneMatrices,end);
  return frames;
}

for(const id of ['mermaid_v2','king_v2','old_v2','girl_v2','lin_v1']){
  test(id+' skin, speech pauses and motion through speed changes at 30 and 120 Hz',async()=>{
    const root=await staticGLB(require.resolve('../models/'+id+'.glb'));
    const name=id.split('_')[0];
    const slow=run(root,name,30),fast=run(root,name,120);
    assert.equal(slow.length,90);assert.equal(fast.length,90);
    slow.forEach((frame,i)=>frame.forEach((q,k)=>{
      const delta=q.angleTo(fast[i][k]);
      assert.ok(delta<.042,'Frame '+i+' joint '+k+' differs by '+delta+' rad');
    }));
  });
}
