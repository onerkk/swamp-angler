const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {mergeMeshesByMaterial}=require('../src/batching.js');

test('標本館依序裝載、直式完整取景、重入不重建，變更收藏後才釋放',()=>{
  let scene,cam,focus,placed=0;
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*20})},{
    get:(o,k)=>o[k]||(()=>{})
  });
  const node={classList:{add(){},remove(){},toggle(){}},style:{},querySelector(){return this},
    appendChild(){},addEventListener(){},getContext(){return ctx}};
  const renderer={domElement:node,getSize(v){return v.set(376,815)},
    getRenderTarget(){return null},setRenderTarget(){},render(s,c){scene=s;cam=c;s.updateMatrixWorld(true)},
    toneMappingExposure:1.4,toneMapping:0,capabilities:{isWebGL2:true}};
  const mounts=[{id:'a',L:6.76,w:2450},{id:'b',L:3.75,w:300},{id:'c',L:.9,w:3}];
  const window={__SAVE:{sound:false,home:{mounts}},__PROPS:{SPECIES:mounts},__MDL:{
    want(){},fishReady(){return true},fish(sp,staticExhibit){
      if(!staticExhibit)throw Error('expected static exhibit');
      placed++;
      const group=new T.Group();
      group.add(new T.Mesh(new T.BoxGeometry(1,.2,.1),new T.MeshStandardMaterial()));
      return {group};
    }
  }};
  const hall=vm.runInNewContext(fs.readFileSync(require.resolve('../src/hall.js'),'utf8')+
    '\ncreateTrophyHall({renderer})',{
    window,renderer,THREE:{...T,TextureLoader:class{load(){return new T.Texture()}}},
    document:{createElement:()=>node,body:node,head:node},mergeMeshesByMaterial,
    Audio:class{},setTimeout:fn=>{focus=fn;return 1},clearTimeout(){},setInterval:()=>1,clearInterval(){},
    performance,CatchRecords:{weight:String,length:String}
  });
  hall.enter();hall.render(.1);
  assert.equal(placed,1);
  focus();
  for(let i=0;i<110;i++)hall.render(.1);
  assert.equal(placed,2);
  const fish=hall.info()[0];
  for(const end of [-1,1]){
    const v=new T.Vector3(fish.x,fish.y,fish.z+end*3.38).project(cam);
    assert.ok(Math.abs(v.x)<.98,'nose and tail stay in frame');
  }
  assert.equal(renderer.toneMappingExposure,1.4);
  assert.equal(renderer.toneMapping,0);
  let released=0;
  scene.children[0].children[0].geometry.addEventListener('dispose',()=>released++);
  hall.exit();hall.enter();hall.render(.1);
  assert.equal(placed,2);
  assert.equal(released,0);
  hall.exit();mounts[0].w++;hall.enter();hall.render(.1);
  assert.equal(placed,3);
  assert.equal(released,1);
});
