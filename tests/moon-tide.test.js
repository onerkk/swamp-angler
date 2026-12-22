const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const THREE=require('../vendor/three.min.js');
const source=fs.readFileSync(require.resolve('../src/z.js'),'utf8');

function lake(){
  const state={done:false,lake:true,ending:false,hour:21.4,illum:1};
  const scene=new THREE.Scene(), tide={value:0};
  const create=vm.runInNewContext(source+'\ncreateEndingWorld',{
    THREE:{...THREE,GLTFLoader:class{load(){}}},
    window:{__MOONPH:{illum:()=>state.illum}}
  });
  const after=create({scene,U:{uMoonTide:tide}},{
    done:()=>state.done, lake:()=>state.lake, ending:()=>state.ending, hour:()=>state.hour
  });
  return {state,tide,scene,tick:(seconds=1,hz=30)=>{
    for(let i=0;i<seconds*hz;i++) after.update(1/hz);
  }};
}

test('full-moon afterglow shares the water surface and keeps the memorial',()=>{
  const {state,tide,scene,tick}=lake();
  tick();
  assert.equal(tide.value,0);
  assert.equal(scene.children.length,0);
  state.done=true;
  state.illum=.85;
  tick();
  assert.equal(tide.value,0);
  state.illum=1;
  tick(8);
  assert(tide.value>.53 && tide.value<.55);
  assert.equal(scene.children.length,1);
  assert(scene.children[0].getObjectByProperty('isPointLight',true).intensity>0);
  assert(!scene.children.some(o=>o.isMesh));
  state.hour=4.8;
  tick();
  assert(tide.value>.2 && tide.value<.4);
  tick(14);
  assert.equal(tide.value,0);
  state.hour=19.8;
  tick();
  assert(tide.value>.2);
});

test('leaving the lake, playing the ending or resetting progression clears the tide immediately',()=>{
  const {state,tide,scene,tick}=lake();
  for(const [key,value] of [['lake',false],['ending',true],['done',false]]){
    Object.assign(state,{done:true,lake:true,ending:false,hour:1});
    tick(8);
    assert(tide.value>.53 && scene.children[0].visible);
    state[key]=value;
    tick(1/30);
    assert.equal(tide.value,0);
    assert.equal(scene.children[0].visible,false);
  }
});

test('lunar fade is independent of frame rate and dims as the moon wanes',()=>{
  const values=[20,60,120].map(hz=>{
    const {state,tide,tick}=lake();
    state.done=true;
    tick(3,hz);
    const peak=tide.value;
    state.illum=.8;
    tick(1,hz);
    assert(peak>.4 && tide.value>0 && tide.value<peak);
    return tide.value;
  });
  assert(Math.max(...values)-Math.min(...values)<1e-12);
});
