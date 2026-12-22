const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const Physics=require('../src/physics.js'),{staticGLB}=require('./native-glb.cjs');
const {stepFishingPhysics}=require('../src/frame-timing.js');
const d=fs.readFileSync(require.resolve('../src/d.js'),'utf8');
const c=fs.readFileSync(require.resolve('../src/c.js'),'utf8');
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps, a+' != '+b);
test('still-air range, crosswind curvature, lure inertia and gravity hold at common frame rates',()=>{
  const range=36,wind={x:1,z:0,speed:7},plan=Physics.castPlan(range,wind);
  const start=new T.Vector3(0,2,0),end=new T.Vector3(plan.dx,0,-range);
  assert(plan.dx>1&&plan.dx<2);
  assert(Physics.castPlan(range,wind,true).dx<plan.dx);
  assert(Physics.castPlan(range,{...wind,speed:50}).dx<.09*range);
  near(Physics.castPlan(range,{...wind,speed:0}).dx,0);
  near(Physics.castPlan(range,{...wind,x:-1}).dx,-plan.dx);
  const at=t=>Physics.castPoint(new T.Vector3(),start,end,plan,t,0);
  near(at(0).distanceTo(start),0);
  near(at(plan.time*.5).x,plan.dx*.25);
  near((at(.9).y-2*at(.8).y+at(.7).y)/.01,-9.81);
  assert(-at(.5).z>at(1).z-at(1.5).z);
  for(const hz of [15,30,60,120])near(at(Math.ceil(hz*plan.time)/hz).distanceTo(end),0);
});
function simulate({practice=false,assist=false,obstacle=false,speed=10,hz=60,shore=150}={}){
  const G={state:'charge',head:0,yaw:0,power:1,spot:0,base:new T.Vector3(),from:new T.Vector3(),to:new T.Vector3(),t:0};
  const no=()=>{},v=()=>new T.Vector3(),PH=new Physics();
  if(obstacle)PH.addBox({x:-5,y:-2,z:-14},{x:5,y:15,z:-13.99});PH.refresh();
  const ctx={G,PH,FishingPhysics:Physics,stepFishingPhysics,practice:{active:()=>practice},easy:()=>assist,
    tv:v(),tv2b:v(),bob:new T.Object3D(),Snd:{whoosh:no},rod:{},BAITS:[{}],META:{useBait:()=>({}),gear:()=>({rod:{cast:30}})},
    WL:{wind:()=>({x:1,z:0,speed})},LURE:{bobberVis:no},W:{shoreR:()=>shore,swell:()=>.35},
    hangPos:v=>v.set(0,2,-2),setPoint:(v,p)=>v.copy(p),toast:no,setAct:no,setPower:no,landBobber:()=>{G.state='wait';}};
  vm.createContext(ctx);
  const a=d.indexOf("else if(st==='cast'){",d.indexOf('function update(dt,elapsed=dt)')),b=d.indexOf("else if(st==='lure'){",a);
  vm.runInContext(d.slice(d.indexOf('function cast(){'),d.indexOf('function landBobber(){'))+
    "\nfunction tick(elapsed){let lineEnd,slack; const st=G.state;"+d.slice(a,b).replace(/^else /,'')+"}",ctx);
  ctx.cast();
  for(let i=0;i<4*hz&&G.state==='cast';i++){G.t+=1/hz;ctx.tick(1/hz);}
  assert.equal(G.state,'wait');return ctx;
}
test('actual cast lands at wave height, respects shore, and can snag a thin post',()=>{
  for(const hz of [15,30,60,120]){
    const hit=simulate({hz,obstacle:true}),free=simulate({hz});
    assert(hit.G.castHit);assert(hit.bob.position.z>-13.99);
    assert(!free.G.castHit);assert(free.bob.position.x>1);
    near(free.bob.position.y,.35);near(free.bob.position.z,-36);
  }
  const nearBank=simulate({shore:21});assert(nearBank.G.castDist<=15);
});
test('no drift in practice, in assisted mode, or on a calm day',()=>{
  for(const options of [{practice:true},{assist:true},{speed:0}]){
    const {bob}=simulate(options);near(bob.position.x,0);near(bob.position.z,options.practice?-10:-36);
  }
});
test('float follows the slope and settles after entry while rod flex retains momentum',()=>{
  for(const hz of [15,30,60,120]){
    const q={age:0,rx:0,rz:0},rod={bend:0,bendT:1};
    let dip,peak=0;
    for(let i=0;i<hz;i++){
      dip=Physics.floatPose(q,{dx:.24,dz:.12},{x:0,z:1,s:0},1/hz);
      if(!i)assert(dip<0);Physics.flex(rod,1/hz,0);peak=Math.max(peak,rod.bend);
    }
    assert(q.rx<0&&q.rz>0);assert(Math.abs(dip)<.001);
    assert(peak>1.08&&peak<1.15);near(rod.bend,1,.001);
  }
});
test('real rod GLB preserves all faces and turns its physical handle and grip together',async()=>{
  const scene=await staticGLB(require.resolve('../models/rod_real2.glb'));
  let count=0;scene.traverse(o=>{if(o.isMesh)count+=o.geometry.index.count;});
  const reel=new T.Group(),crank=new T.Group(),knobObj=new T.Object3D();reel.add(crank);crank.add(knobObj);
  const ctx={T:{...T,GLTFLoader:class{load(path,cb){cb({scene});}}},rod:{},blankMat:new T.MeshPhysicalMaterial(),R_LEN:2.65,NS:36,reel,knobObj,crank,rodGroup:new T.Group(),tipTop:{},guides:[],segs:[]};
  vm.createContext(ctx);vm.runInContext(c.slice(c.indexOf('const realRod='),c.indexOf('function poseRealRod'))+'this.rig=realRod;',ctx);
  const rig=ctx.rig;assert(rig.ready);assert(rig.handle?.visible&&reel.visible);
  const g=rig.handle.geometry;assert.equal(rig.cont.children[0].geometry.index.count+g.attributes.position.count,count);
  const mounted=rig.cont.children[0],groups=mounted.geometry.groups;
  for(const geo of [g,mounted.geometry]){
    assert.equal(geo.attributes.tangent.count,geo.attributes.position.count);
    assert(geo.attributes.tangent.array.every(Number.isFinite));
    assert.equal(geo.attributes.uv2.count,geo.attributes.uv.count);
  }
  assert(groups[1].count>100);assert.equal(groups[0].count+groups[1].count,mounted.geometry.index.count);
  assert.equal(mounted.material[1],rig.blank);assert.notEqual(rig.blank,ctx.blankMat);
  const shader={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader};
  rig.blank.onBeforeCompile(shader);assert(shader.vertexShader.includes('uRodPts'));assert.equal(shader.uniforms.uRodPts.value.length,37);
  g.computeBoundingBox();assert(g.boundingBox.containsPoint(knobObj.position));
  const at=()=>knobObj.getWorldPosition(new T.Vector3());
  const first=at();crank.rotation.z=Math.PI;const next=at();
  assert(first.distanceTo(next)>.13);
  near(first.clone().lerp(next,.5).x,-.0765);near(first.clone().lerp(next,.5).y,-.1465);
  assert.equal(knobObj.parent,rig.handle.parent);
});
