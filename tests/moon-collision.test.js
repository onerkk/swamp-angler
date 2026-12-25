const assert=require('node:assert/strict');
const stub=require('./wonder-stub.cjs');
const test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js'),{staticGLB}=require('./native-glb.cjs');
const Physics=require('../src/physics.js');
const {moveBoatHull,stepBoatMotion}=require('../src/boat-motion.js');
global.THREE=T;

const read=file=>fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8');
const p=read('p'),f=read('f'),d=read('d');
const SPOTS=vm.runInNewContext(f.slice(f.indexOf('const SPOTS='),f.indexOf('const WXT='))+'SPOTS');
const moon=SPOTS.findIndex(s=>s.id==='moon');
const bearing=-56*Math.PI/180;
const install=vm.runInNewContext(
  read('rocks')+p.slice(p.indexOf('function installMoonReef'),p.indexOf('function createMoonBay'))+
  '(T,W,G,SPOTS)=>{'+p.slice(p.indexOf('const spot='),p.indexOf('const npc='))+
  'return NP;}');

function lake(){
  const PH=new Physics(),W={scene:new T.Scene(),fishingPhysics:PH,shoreR:()=>180};
  const G={spot:moon,loc:'lake',state:'idle',head:bearing,base:new T.Vector3(-9.93,0,-49.53)};
  let loaded,failed;
  class Loader {load(file,success,progress,error){
    assert.equal(file,'rock_lake.glb'); loaded=success; failed=error;
  }}
  const pivot=install({...T,GLTFLoader:Loader},W,G,SPOTS);
  const reef=W.scene.getObjectByName('MoonBayReef');
  PH.refresh();
  return {PH,W,G,reef,pivot,failed,load:async()=>{
    loaded({scene:await staticGLB(require.resolve('../rock_lake.glb'))});
    PH.refresh();
  }};
}

test('all six visible proxies match the actual moon rocks and share the tackle registry',async()=>{
  const {W,PH,G,reef,load}=lake();
  assert.equal(reef.parent,W.scene);
  assert.equal(reef.userData.lake,true);
  const before=PH.boxes.slice();
  assert.equal(before.length,6);
  await load();
  assert.equal(PH.items.length,1);
  assert.equal(PH.boxes.length,6);
  assert.equal(reef.children.length,1);
  PH.boxes.forEach((box,i)=>{
    assert.equal(box.label,'月光灣礁石');
    assert.notEqual(box,before[i]);
    for(const side of ['min','max'])for(const axis of ['x','y','z'])
      assert(Math.abs(box[side][axis]-before[i][side][axis])<.0002);
    const x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2;
    assert.equal(PH.hit({x,y:2,z},{x,y:-2,z}).box,box);
  });
  for(const loc of ['sea','ice','lake']){
    G.loc=loc;PH.refresh();
    assert.equal(PH.boxes.length,loc==='lake'?6:0);
  }
  reef.visible=false;PH.refresh(); assert.equal(PH.boxes.length,0);
});

test('idle 056° screenshot pose is corrected by the actual game update, even on a failed download',()=>{
  const {W,PH,G,failed}=lake();
  failed();PH.refresh();
  const start=G.base.clone(), noop=()=>{},KY={v:0,w:0,thr:0,turn:0,zone:moon};
  const tick=vm.runInNewContext(
    d.slice(d.indexOf('function updateKayak('),d.indexOf('\n}',d.indexOf('function updateKayak('))+2)+';updateKayak',
    {W,PH,G,SPOTS,KY,stepBoatMotion,moveBoatHull,keys:{},zoneOf:()=>moon,
     HOME3D:{active:()=>false},document:{body:{classList:{contains:()=>false,toggle:noop}}},
     TOWN:{active:()=>false,can:()=>false,reset:noop,move:noop},FOLK:{isOpen:()=>false},
     joy:{querySelector:()=>null,classList:{toggle:noop}},boatStationButton:{},boatView:{},...stub({shoreR:()=>180}),
     AT:{},Snd:{engine:noop},WL:{paddle:noop,padOn:()=>0},clamp:Math.min,stowRod:noop});
  tick(1/30);
  const safe=G.base.clone();
  assert(safe.distanceTo(start)>2&&safe.distanceTo(start)<5);
  assert.equal(G.head,bearing);
  assert.equal(G.boatV,0);
  for(let i=0;i<60;i++) tick(1/60);
  assert(safe.equals(G.base),'the recovery must settle in one frame');
});

const move=(ph,p,a,b,x,z)=>moveBoatHull(ph,p,a,b,x,z,false,null,true);
test('every rock permits a stable exit after a late spawn, regardless of heading',async()=>{
  const {PH,load}=lake();await load();
  for(const box of PH.boxes)for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2;
    const safe=move(PH,{x,z},a,a+.1,x+1,z-.4);
    assert(safe.recovered);
    assert.equal(safe.speedScale,0);
    assert.equal(safe.head,a);
    const repeat=move(PH,safe,a,a,safe.x,safe.z);
    assert(!repeat.recovered);
    assert(Math.hypot(safe.x-x,safe.z-z)<7);
  }
});

test('sweeps and pivots leave the real 4 m wooden hull clear of all six rock bounds',async()=>{
  const {PH,reef,load}=lake();await load();
  const model=await staticGLB(require.resolve('../models/canoe.glb'));
  model.rotation.y=Math.PI;
  const b=new T.Box3().setFromObject(model);
  model.scale.setScalar(4/(b.max.z-b.min.z));b.setFromObject(model);
  const center=b.getCenter(new T.Vector3());
  model.position.set(-center.x,-.2-b.min.y,-.35-center.z);model.updateMatrixWorld(true);
  const points=[],v=new T.Vector3();
  model.traverse(o=>{
    if(!o.isMesh)return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
  });
  assert(points.length>10000);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,s=12*Math.sin(a),c=12*Math.cos(a);
    const x=reef.position.x,z=reef.position.z,head=a+(i%2?Math.PI:0);
    const end=move(PH,{x:x+s,z:z+c},head,head+.09,x-s,z-c);
    assert(end.speedScale<1,'missed the whole reef on a 24 m sweep');
    // A glancing blow can slide around a corner. A straight approach must
    // finish on the approach side.
    if(i%10===0)assert((end.x-x)*s+(end.z-z)*c>0);
    const pivot=move(PH,end,end.head,end.head+Math.PI,end.x,end.z);
    for(const pose of [end,pivot]){
      const r=new T.Euler(i%2?.18:-.18,pose.head,i%3?.255:-.255,'YXZ');
      const m=new T.Matrix4().makeRotationFromEuler(r).setPosition(pose.x,0,pose.z);
      for(const point of points){
        v.copy(point).applyMatrix4(m);
        for(const rock of PH.boxes){
          if(v.x>=rock.min.x&&v.x<=rock.max.x&&v.z>=rock.min.z&&v.z<=rock.max.z)
            assert.fail('a tilted hull vertex entered '+rock.label);
        }
      }
    }
  }
});

test('dock beams stop the canoe, late nearshore reefs push a stationary yacht free',()=>{
  const ph=new Physics();
  ph.addBox({x:-2,y:.77,z:-5},{x:2,y:.88,z:-4},()=>true,'碼頭木板');
  ph.refresh();
  assert(move(ph,{x:0,z:0},0,0,0,-10).z>-1.65);
  const hull={HX:.93,HZ0:-3,HZ1:3},p={x:0,z:0};
  ph.addBox({x:-1,y:-2,z:-1},{x:1,y:2,z:1},()=>true,'礁岩');ph.refresh();
  const safe=moveBoatHull(ph,p,0,0,0,0,true,hull,true);
  assert(safe.recovered);
  assert(Math.abs(safe.x)>1.93);
  assert(!moveBoatHull(ph,safe,0,0,safe.x,safe.z,true,hull,true).recovered);
});

test('the paddle clears rock 5 while turning and rock 4 while drifting',async()=>{
  const {createBoatAngler}=require('../src/boat-angler.js');
  const {PH,load}=lake();await load();
  const boat=new T.Group(),paddle=new T.Group(),rig=createBoatAngler(T);
  for(const side of [-1,1]){
    const blade=new T.Mesh(new T.SphereGeometry(1,20,8));
    blade.scale.set(.24,.012,.085);blade.position.x=side*1.22;
    blade.rotation.x=side*.25;paddle.add(blade);
  }
  const v=new T.Vector3(),dt=1/30;
  for(const [x,z,head,effort] of [[-10.28,-46.25,-Math.PI*1.5,1],[-16.11,-49.48,-Math.PI,0]]){
    let pose=move(PH,{x,z},head,head,x,z);
    for(let i=0;i<90;i++){
      const t=i*dt;
      pose=move(PH,pose,pose.head,pose.head-effort*dt,pose.x,pose.z);
      boat.position.set(pose.x,0,pose.z);
      boat.rotation.set(.18*Math.sin(t*3),pose.head,.255*Math.cos(t*4),'YXZ');
      rig.update({boat,visible:true,paddle,dt,time:t,speed:0,turn:effort,drive:0,phase:t*5,effort});
      boat.updateMatrixWorld(true);
      const mesh=boat.getObjectByName('BoatAngler'),skin=mesh.geometry.attributes.skinIndex;
      const shaft=mesh.skeleton.bones.findIndex(b=>b.name==='Paddle');
      assert(shaft>=0);
      let count=0;
      for(let k=0;k<skin.count;k++){
        if(skin.getX(k)!==shaft)continue;
        count++;
        mesh.boneTransform(k,v).applyMatrix4(mesh.matrixWorld);
        for(const rock of PH.boxes){
          if(v.x>=rock.min.x&&v.x<=rock.max.x&&v.z>=rock.min.z&&v.z<=rock.max.z)
            assert.fail('a paddle blade entered '+rock.label);
        }
      }
      assert(count>300);
    }
  }
});

test('the animated mermaid can turn at her pivot without sweeping through the rocks',async()=>{
  const {reef,pivot,load}=lake();await load();
  const root=await staticGLB(require.resolve('../models/mermaid_v2.glb'));
  const b=new T.Box3().setFromObject(root);
  root.scale.setScalar(1.9/(b.max.y-b.min.y));b.setFromObject(root);
  const center=b.getCenter(new T.Vector3());
  root.position.set(-center.x,-.92-b.min.y,-center.z);root.updateMatrixWorld(true);
  const window={THREE:{...T,TextureLoader:class{load(){return new T.Texture();}}},__G:{t:0}};
  vm.runInNewContext(read('mer'),{window});
  const ctl=window.__MER.rig(root),mesh=ctl.mesh,v=new T.Vector3();
  const indices=new Set(mesh.geometry.index.array);
  let radius=0,clearance=Infinity;
  ctl.swim(.6);ctl.wave();ctl.head(.3,.12);
  for(let frame=0;frame<24;frame++){
    ctl.advance(.1);root.updateMatrixWorld(true);
    for(const i of indices){
      mesh.boneTransform(i,v).applyMatrix4(mesh.matrixWorld);
      radius=Math.max(radius,Math.hypot(v.x,v.z));
    }
  }
  // Project every triangle onto the water plane. This also checks sloping
  // faces whose edges clear the tail but whose interiors might not.
  const tri=new T.Triangle();
  reef.traverse(m=>{
    if(!m.isMesh)return;
    const pos=m.geometry.attributes.position,idx=m.geometry.index.array;
    for(let i=0;i<idx.length;i+=3){
      tri.a.fromBufferAttribute(pos,idx[i]);
      tri.b.fromBufferAttribute(pos,idx[i+1]);
      tri.c.fromBufferAttribute(pos,idx[i+2]);
      for(const pt of [tri.a,tri.b,tri.c])pt.applyMatrix4(m.matrixWorld).setY(0);
      if(tri.getArea()<1e-7)continue;   // edge-on after projection, covered by its neighbours
      tri.closestPointToPoint(pivot,v);
      clearance=Math.min(clearance,v.distanceTo(pivot));
    }
  });
  assert(radius>.37&&clearance>radius+.05,'insufficient space for a full turn');
});

test('lake spawns stay open and a straight row from Moon Bay reaches the conversation',()=>{
  const {PH,pivot}=lake();
  for(const s of SPOTS.filter(s=>s.kayak)){
    const [x,z]=s.pos;
    assert(!move(PH,{x,z},s.head,s.head,x,z).recovered,s.id);
  }
  const s=SPOTS[moon],[x,z]=s.pos;
  const a=Math.atan2(x-pivot.x,z-pivot.z);
  const stop=move(PH,{x,z},a,a,pivot.x,pivot.z);
  const dist=Math.hypot(stop.x-pivot.x,stop.z-pivot.z);
  assert(dist>2&&dist<10);
  const back=move(PH,stop,a,a,x,z);
  assert(Math.hypot(back.x-x,back.z-z)<.001);
});

test('nearshore yacht sweeps use the loaded hull and disappear immediately on the open ocean',async()=>{
  const scan=await staticGLB(require.resolve('../rock_reef.glb'));
  const model=await staticGLB(require.resolve('../models/yacht.glb'));
  const PH=new Physics(),scene=new T.Scene(),G={spot:SPOTS.findIndex(s=>s.id==='reef')};
  const context={G,loc:'sea',SPOTS,S:scene,W:{fishingPhysics:PH,optics:{add(){}},submerged:{add(){}}},
    T:{...T,GLTFLoader:class{load(file,ok){ok({scene:scan});}}}};
  const j=read('j');
  vm.runInNewContext(read('rocks')+j.slice(j.indexOf('function atReef('),j.indexOf('const hullCollider='))+';askReef();',context);
  PH.refresh();
  assert.equal(PH.boxes.length,12,'four reefs, each a main boulder with two fallen ones; the submerged shelf never blocks a hull');
  model.rotation.y=Math.PI;
  const b=new T.Box3().setFromObject(model);
  model.scale.setScalar(6/(b.max.z-b.min.z));b.setFromObject(model);
  const center=b.getCenter(new T.Vector3());
  model.position.set(-center.x,-b.min.y-(b.max.y-b.min.y)*.19,-center.z);
  model.updateMatrixWorld(true);b.setFromObject(model);
  const hull={HX:Math.max(-b.min.x,b.max.x),HZ0:b.min.z,HZ1:b.max.z};
  const points=[],v=new T.Vector3();
  model.traverse(o=>{
    if(!o.isMesh)return;
    const pos=o.geometry.attributes.position;
    for(let k=0;k<pos.count;k++)points.push(new T.Vector3().fromBufferAttribute(pos,k).applyMatrix4(o.matrixWorld));
  });
  assert(points.length>100000);
  for(const rock of PH.boxes){
    const x=(rock.min.x+rock.max.x)/2,z=(rock.min.z+rock.max.z)/2;
    let clear=0;
    for(let i=0;i<4;i++){
      const a=i*Math.PI*.5,base={x:x+11*Math.sin(a),z:z+11*Math.cos(a)};
      const pose=moveBoatHull(PH,base,a,a,x,z,true,hull,true);
      if(pose.recovered)continue;   // this start sits inside the neighbouring reef
      clear++;assert(pose.speedScale<1);
      const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(.18,a,.255,'YXZ')).setPosition(pose.x,-.06,pose.z);
      for(const point of points){
        v.copy(point).applyMatrix4(m);
        if(v.x>=rock.min.x&&v.x<=rock.max.x&&v.z>=rock.min.z&&v.z<=rock.max.z)
          assert.fail('yacht entered a nearshore reef');
      }
    }
    assert(clear>=3);
  }
  G.spot=SPOTS.findIndex(s=>s.id==='blue');
  PH.refresh();assert.equal(PH.boxes.length,0);
  G.spot=SPOTS.findIndex(s=>s.id==='reef');context.loc='lake';
  PH.refresh();assert.equal(PH.boxes.length,0);
});
