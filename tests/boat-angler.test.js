const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');
const {createBoatAngler}=require('../src/boat-angler.js');
const {yachtStations}=require('../src/yacht-layout.js');
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' != '+b);

function arms(root){
  for(const side of ['Left','Right']){
    const [a,b,c]=['Shoulder','Elbow','Grip'].map(s=>root.getObjectByName(side+s).position);
    near(a.distanceTo(b),.315);near(b.distanceTo(c),.329);
  }
}

test('both hands track a paddle through forward, reverse and steering strokes',()=>{
  const boat=new T.Group(),paddle=new T.Group(),rig=createBoatAngler(T);
  const shaft=new T.Mesh(new T.CylinderGeometry(.018,.018,2.1,8));
  shaft.rotation.z=Math.PI*.5;paddle.add(shaft);
  const blade=new T.Mesh(new T.SphereGeometry(1,20,8));
  blade.scale.set(.24,.012,.085);blade.position.x=1.22;paddle.add(blade);
  const original=blade.geometry.attributes.position.array.slice();
  boat.position.set(17,.2,-32);boat.rotation.set(.07,1.48,.19,'YXZ');
  const wet=new Set();
  rig.update({boat,visible:false});
  assert.equal(boat.children.length,0);
  for(const drive of [-1,1])for(let i=0;i<120;i++){
    const phase=i*Math.PI/60;
    rig.update({boat,visible:true,paddle,dt:1/60,time:i/60,speed:drive*2,turn:Math.cos(phase)*.63,drive,phase,effort:1});
    boat.updateMatrixWorld(true);
    arms(boat);
    const stick=boat.getObjectByName('Paddle');
    for(const s of [-1,1]){
      const grip=boat.getObjectByName(s<0?'LeftGrip':'RightGrip');
      near(grip.getWorldPosition(new T.Vector3()).distanceTo(stick.localToWorld(new T.Vector3(s*.28,0,0))),0);
      const tip=rig.tip(s,new T.Vector3());
      if(tip.y<=0){
        assert(Math.abs(tip.x)>.82,'entry clears the gunwale');
        wet.add(s);
      }
    }
  }
  assert.equal(wet.size,2);
  // At a stationary starboard pivot, the port blade pulls aft while the
  // starboard blade pushes toward the bow. Both should enter the water.
  const depth=[];
  for(let i=0;i<120;i++){
    const phase=i*Math.PI/60;
    rig.update({boat,visible:true,paddle,dt:1/60,time:i/60,speed:0,turn:.2,drive:0,phase,effort:1});
    if([26,34,86,94].includes(i)){
      const tip=rig.tip(i<60?-1:1,new T.Vector3());
      assert(tip.y<0);depth.push(tip.z);
    }
  }
  assert(depth[1]>depth[0]&&depth[3]<depth[2]);
  assert.equal(boat.children.length,1);
  const mesh=boat.children[0];
  assert(mesh.isSkinnedMesh&&mesh.renderOrder< -1);
  assert(mesh.geometry.index.count<30000);
  assert(mesh.geometry.attributes.normal.array.every(Number.isFinite));
  assert.deepEqual(blade.geometry.attributes.position.array,original);
  rig.update({boat,visible:false});
  assert.equal(mesh.visible,false);
});

test('Scout skipper sits on actual cushion with hands on wheel and throttle, deck mask inside hull',async()=>{
  const model=await staticGLB(require.resolve('../models/yacht.glb'));
  const boat=new T.Group();boat.add(model);model.rotation.y=Math.PI;
  boat.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(boat);
  model.scale.setScalar(6/bounds.getSize(new T.Vector3()).z);
  boat.updateMatrixWorld(true);bounds.setFromObject(boat);
  const c=bounds.getCenter(new T.Vector3());
  model.position.set(-c.x,-bounds.min.y-(bounds.max.y-bounds.min.y)*.19,-c.z);
  boat.userData.stations=yachtStations(T,boat);
  const j=fs.readFileSync(require.resolve('../src/j.js'),'utf8');
  vm.runInNewContext(j.slice(j.indexOf('function maskYachtDeck('),j.indexOf('function createSea('))+'maskYachtDeck(T,boat);',{T,boat});
  const cap=boat.getObjectByName('ScoutDeckMask');
  assert(!cap.material.colorWrite&&cap.material.depthWrite);
  const rig=createBoatAngler(T),hand=new T.Vector3();
  for(const turn of [-.68,0,.68]){
    rig.update({boat,yacht:true,visible:true,dt:1,time:8,turn,speed:15});
    arms(boat);
    const left=boat.getObjectByName('LeftGrip'),right=boat.getObjectByName('RightGrip');
    hand.copy(left.position).sub(new T.Vector3(-.192,1.044,.516));
    near(hand.length(),.133,.006);
    near(right.position.distanceTo(new T.Vector3(.124,1.056,.571)),0,.002);
  }
  boat.updateMatrixWorld(true);
  const seat=boat.getObjectByName('Seat').position;
  const ray=new T.Raycaster(seat,new T.Vector3(0,-1,0));
  near(ray.intersectObject(model,true)[0].distance,.1,.017);
  const maskAt=(x,z)=>new T.Raycaster(new T.Vector3(x,1,z),new T.Vector3(0,-1,0)).intersectObject(cap).length>0;
  assert(maskAt(.7,2.24)&&maskAt(-.63,1.12)&&maskAt(.55,-.44));
  assert(!maskAt(0,2.6)&&!maskAt(.89,1.12)&&!maskAt(.68,-1.95));
});
