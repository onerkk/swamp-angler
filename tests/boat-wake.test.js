const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {createBoatWake}=require('../src/wake.js');
const {waterWaveGLSL}=require('../src/water.js');
global.THREE=T;global.waterWaveGLSL=waterWaveGLSL;

function rig(mobile,sea){
  global.window={__resourcePolicy:{mobile}};
  const W={scene:new T.Scene(),camera:new T.PerspectiveCamera(),swell:()=>0,info:{light:.86},
    U:{uWind:{value:new T.Vector3(1,0,.24)},uSea:{value:+sea},uDay:{value:1},
      uSunDir:{value:new T.Vector3(0,.82,.57)},uSunVis:{value:1}}};
  const wake=createBoatWake(W);
  const boat={on:true,x:0,y:0,z:0,head:0,turn:0,throttle:1,canoe:!sea,
    speed:sea?16.5:2.1,bow:sea?-3:-2.35,stern:sea?3:1.65,beam:sea?.92:.67};
  let t=0;
  function advance(hz,seconds){
    for(let i=0;i<hz*seconds;i++){
      t+=1/hz;boat.z-=boat.speed/hz;wake.update(1/hz,t,boat);
    }
  }
  return {W,boat,wake,advance,cols:mobile?5:7};
}

test('a 7.56 km/h skiff leaves two spreading shoulders and a wash attached to the transom',()=>{
  for(const mobile of [true,false]){
    const {W,boat,advance,cols}=rig(mobile,false);
    advance(30,4);
    const [left,right,stern]=W.scene.children;
    const middle=(cols-1)/2;
    for(const mesh of [left,right]){
      const {position,aA}=mesh.geometry.attributes;
      assert(position.getY(middle)>position.getY(0)+.035);
      const old=24*cols+middle;
      assert(Math.abs(position.getX(old))>1.5);
      assert(aA.getX(old)>.32&&aA.getX(old)<aA.getX(middle));
    }
    const p=stern.geometry.attributes.position;
    assert(Math.abs(p.getZ(middle)-boat.z-1.49)<1e-5);
    assert(p.getX(0)<-.55&&p.getX(cols-1)>.55);
    assert(Math.abs(p.getX(cols*12))>Math.abs(p.getX(0)));
  }
});

test('history rolls over without resizing or losing the old end at different frame rates',()=>{
  for(const sea of [true,false]){
    const counts=[];
    for(const hz of [25,60]){
      const {W,boat,wake,advance,cols}=rig(true,sea);
      const [, ,trail,spray]=W.scene.children;
      const positions=trail.geometry.attributes.position.array;
      advance(hz,16);
      const count=wake.stats().ribbons[2].n;
      counts.push(count);
      assert.equal(trail.geometry.drawRange.count,(count-1)*(cols-1)*6);
      assert(count<=(sea?180:138)&&count>=(sea?172:55));
      assert.equal(positions,trail.geometry.attributes.position.array);
      assert(positions.every(Number.isFinite));
      assert(spray.geometry.instanceCount<=510);
      let age=-1;
      for(let i=0;i<count;i++){
        const next=trail.geometry.attributes.aUv.getX(i*cols);
        assert(next>age&&next<=1);age=next;
      }
      assert(age>.95);
      boat.speed=0;advance(hz,14);
      assert.equal(wake.stats().spray,0);
      assert(!trail.visible);
      assert(W.scene.getObjectByName('waterline').visible);
      boat.speed=2;advance(hz,1);
      assert(trail.visible&&trail.geometry.attributes.position.array===positions);
      assert.equal(W.scene.children.length,5);
    }
    assert(Math.abs(counts[0]-counts[1])<=1);
  }
});

test('at rest the waterline follows the visible hull, while moving the camera cannot generate foam',()=>{
  const {W,boat,wake,advance}=rig(false,false);
  Object.assign(boat,{speed:0,y:.042,pitch:.031,roll:-.022});
  advance(30,1);
  const mesh=W.scene.getObjectByName('waterline');
  const {uTrim,uDrive,uFoam}=mesh.material.uniforms;
  const noon=uFoam.value.clone();
  assert.deepEqual(uTrim.value.toArray(),[boat.y,boat.pitch,boat.roll]);
  W.U.uSunDir.value.set(1,.03,0);advance(30,1);
  assert(uFoam.value.x>noon.x&&uFoam.value.z<noon.z);
  W.camera.position.set(20,2,-28);W.info.light=.08;W.U.uDay.value=0;
  advance(30,1);
  assert(uFoam.value.length()<noon.length()*.55&&uFoam.value.x<uFoam.value.z);
  assert.equal(uDrive.value.length(),0);
  assert.equal(wake.stats().spray,0);
  assert(wake.stats().ribbons.every(x=>!x.vis&&!x.n));
});
