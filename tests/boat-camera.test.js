const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {createBoatCamera}=require('../src/boat-camera.js');
const hull={HX:1.04,HZ0:-3,HZ1:3};

function setup(w,h,obstacles){
  const player=new T.Group(),head=new T.Group(),camera=new T.PerspectiveCamera(w<h?70:52,w/h,.02,1800);
  player.add(head);
  head.add(camera);
  player.position.set(-8,1.8,-25);
  player.rotation.y=1.32;
  head.rotation.x=-.17;
  return {camera,player,head,base:new T.Vector3(-7,0,-24),chase:createBoatCamera(T,camera,obstacles)};
}

test('bow, motor, driver and paddle fit in portrait and landscape across an orbit',()=>{
  for(const [w,h] of [[320,694],[412,915],[844,390],[768,1024],[1280,720]]){
    for(const yacht of [true,false]){
      const {camera,base,player,chase}=setup(w,h);
      const landmarks=yacht?
        [[0,0,-3],[0,1,-3],[1,.5,-1],[1,.5,2.4],[.35,1,3],[.26,1.91,.72]]:
        [[.1,.35,-2.35],[.61,.3,-.85],[.58,.33,1.65],[.32,1.38,.2],[1.34,.08,0],[1.3,1,-.4]];
      let bearing=Math.PI-.04;
      for(let i=0;i<32;i++){
        chase.rotate(Math.PI/16);
        for(let j=0;j<12;j++){
          bearing+=.008;
          if(bearing>Math.PI)bearing-=Math.PI*2;
          chase.update(1/60,base,bearing,yacht?14:2,yacht,hull,.04);
        }
        for(const [x,y,z] of landmarks)for(const k of [-1,1]){
          const ndc=new T.Vector3(k*x,y+.04,z).applyAxisAngle(new T.Vector3(0,1,0),bearing).add(base).project(camera);
          assert(Math.abs(ndc.x)<.94&&Math.abs(ndc.y)<.78&&ndc.z<1&&ndc.z>0,
            JSON.stringify({w,h,yacht,x,y,z,k,ndc}));
        }
      }
      assert.deepEqual(player.position.toArray(),[-8,1.8,-25]);
      assert.deepEqual(base.toArray(),[-7,0,-24]);
      chase.reset();
      assert.deepEqual(camera.position.toArray(),[0,0,0]);
      assert.deepEqual(camera.quaternion.toArray(),[0,0,0,1]);
      assert(!chase.free());
    }
  }
});

test('pinch, drag, wheel, recenter and cancelled pointers change only the chase view',()=>{
  const {camera,base,chase}=setup(390,844);
  function frame(){
    for(let i=0;i<120;i++)chase.update(1/60,base,.25,0,false,null,0);
    return camera.getWorldPosition(new T.Vector3());
  }
  const origin=frame();
  chase.down(1,40,100);chase.down(2,300,100);
  chase.move(1,120,100,390,844);chase.move(2,218,100,390,844);
  const far=frame();
  assert(far.distanceTo(base)>origin.distanceTo(base)*1.6);
  chase.up(2);
  chase.move(1,245,185,390,844);
  const orbit=frame();
  assert(orbit.distanceTo(far)>2&&orbit.y>far.y);
  chase.cancel();
  chase.move(1,100,20,390,844);
  assert(frame().distanceTo(orbit)<.001);
  chase.wheel(-2400);
  assert(frame().distanceTo(base)<orbit.distanceTo(base));
  chase.center();
  assert(!chase.free());
  assert(frame().distanceTo(origin)<.002);
});

test('camera eases across the ±π heading boundary and lifts over logs without hitting the boat itself',()=>{
  let log=false;
  const physics={hit(a,b,r,accept){
    assert(!accept({label:'船體'})&&!accept({label:'睡蓮葉'})&&accept({label:'倒木'}));
    return log&&b.y<4;
  }};
  const {camera,base,chase}=setup(390,844,physics);
  const tick=heading=>{
    chase.update(1/60,base,heading,1,false,null,0);
    return camera.getWorldPosition(new T.Vector3());
  };
  const first=tick(Math.PI-.005);
  const matched=setup(390,844);
  for(const heading of [Math.PI-.005,Math.PI+.005]){
    matched.chase.update(1/60,matched.base,heading,1,false,null,0);
  }
  const wrapped=tick(-Math.PI+.005);
  assert(wrapped.distanceTo(matched.camera.getWorldPosition(new T.Vector3()))<1e-6);
  assert(wrapped.distanceTo(first)<first.distanceTo(base)*.01);
  log=true;
  const raised=tick(Math.PI);
  assert(raised.y>first.y+.5);
  log=false;
  assert(tick(Math.PI).y>first.y+.3);
  for(let i=0;i<300;i++)tick(Math.PI);
  assert(Math.abs(tick(Math.PI).y-first.y)<.01);
});
