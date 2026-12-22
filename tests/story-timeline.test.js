const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/z.js'),'utf8');

function theatre(){
  const nodes={},tasks=[],events=[];
  function element(){
    const names=new Set();
    return {style:{},dataset:{},textContent:'',appendChild(){},addEventListener(k,f){this[k]=f;},
      classList:{add:k=>names.add(k),remove:k=>names.delete(k),contains:k=>names.has(k)},
      querySelector:k=>nodes[k]??=element()};
  }
  const document={head:element(),body:element(),createElement:element};
  const window={innerHeight:720,__merCtlE:{talk:(n,line)=>events.push({n,line}),smile(){},wave(){}}};
  const create=vm.runInNewContext(source+';createEnding',{window,document,THREE:T,performance,
    setTimeout:fn=>tasks.push(fn),Audio:class{constructor(){this.paused=true;}},console});
  const W={player:new T.Group(),head:new T.Group(),camera:new T.PerspectiveCamera(67,.46,.01,800)};
  const rod=new T.Group();W.player.add(W.head);W.head.add(W.camera);
  const play=create(W,{rig:()=>[rod],soundOn:()=>false});
  const shot=(d,subs=[])=>({d,from:[[0,1,3],[0,.5,-3]],to:[[1,2,3],[0,1,0]],subs});
  return {play,W,rod,shot,nodes,events,close:()=>tasks.splice(0).forEach(f=>f())};
}

test('a short second line interrupts the first immediately at any rendering rate',()=>{
  for(const hz of [30,60,120]){
    const {play,W,rod,shot,nodes,events,close}=theatre();
    let done=0,elapsed=0;
    play.setFrameHook((time,i,dt,pose)=>{if(pose)elapsed+=dt;});
    play.play([shot(.3),shot(2,[[.1,'霜汐：「等我。」','q',4],[.8,'霜汐：「走吧。」','q',2]])],()=>done++);
    const advance=n=>{for(let i=0;i<n;i++){play.tick(1/hz);play.frame(1/hz);}};
    advance(.7*hz);
    assert.equal(nodes['.sub'].textContent,'等我。');
    assert.equal(nodes['.sub'].dataset.actor,'霜汐');
    assert.equal(rod.visible,false);
    assert.notEqual(W.camera.fov,67);
    advance(.5*hz);
    assert.equal(nodes['.sub'].textContent,'走吧。');
    assert.deepEqual(events.map(e=>e.line),['等我。','走吧。']);
    assert(events[0].n<.7);
    advance(1.1*hz);
    assert(Math.abs(elapsed-2.3)<1e-6);
    assert.equal(play.on(),false);assert.equal(play.busy(),true);
    close();assert.equal(play.busy(),false);assert.equal(W.camera.fov,67);
    assert.equal(rod.visible,true);assert.equal(done,1);
  }
});

test('skipping twice cleans up the current scene exactly once and permits a clean replay',()=>{
  const {play,shot,nodes,W,close}=theatre();
  const results=[];let releases=0;
  const start=()=>play.play([{...shot(5),cleanup:()=>releases++}],skipped=>results.push(skipped));
  start();play.tick(.4);nodes['.skip'].click();assert.equal(play.on(),true);
  nodes['.skip'].click();play.finish(true);start();close();
  assert.deepEqual(results,[true]);assert.equal(releases,1);assert.equal(W.camera.fov,67);
  start();play.tick(5);close();
  assert.deepEqual(results,[true,false]);assert.equal(releases,2);
});

test('lantern, rockers and hairpin rest on their supports in the dawn shot',async()=>{
  const {staticGLB}=require('./native-glb.cjs');
  const {makeMemorial,restMemorialProps}=vm.runInNewContext(
    source+';({makeMemorial,restMemorialProps})',{THREE:T});
  const chairModel=await staticGLB(require.resolve('../models/home/Rockingchair_01.glb'));
  const {chair}=makeMemorial((url,done)=>done({scene:chairModel}));
  const lamp=await staticGLB(require.resolve('../models/lantern.glb'));
  const pin=await staticGLB(require.resolve('../item_hairpin.glb'));
  lamp.scale.setScalar(.26);
  const bounds=o=>{
    const b=new T.Box3(),v=new T.Vector3();
    o.updateMatrixWorld(true);
    o.traverse(m=>{if(m.isMesh){
      const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++) b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld));
    }});
    return b;
  };
  pin.scale.setScalar(.2/bounds(pin).getSize(new T.Vector3()).z);
  const board=.805+.055/2;
  assert.ok(Math.abs(bounds(chair).min.y-board)<.005);
  for(let i=0;i<=90;i++){
    restMemorialProps(lamp,pin,i/30);
    assert.ok(bounds(lamp).min.y>=board-.005);
  }
  assert.ok(Math.abs(bounds(lamp).min.y-board)<.005);
  const ray=new T.Raycaster(new T.Vector3(pin.position.x,1.45,pin.position.z),new T.Vector3(0,-1,0));
  const seat=ray.intersectObject(chair,true)[0].point.y;
  const placed=bounds(pin);
  assert.ok(Math.abs(placed.min.y-seat)<.003);
  assert.ok(placed.max.x-placed.min.x>.14);
});
