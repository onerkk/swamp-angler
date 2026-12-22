const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js'),Physics=require('../src/physics.js');
const {createWaterImpacts,waterWaveGLSL,createWakeRings}=require('../src/water.js');
const {createBoatWake}=require('../src/wake.js'),{createSurfaceResidents}=require('../src/surface-life.js');
global.THREE=T;global.window={__GFX:'high'};global.waterWaveGLSL=waterWaveGLSL;
function world(){
  const U={uWind:{value:new T.Vector3(1,0,.6)},uTime:{value:0},uSea:{value:1}};
  return {scene:new T.Scene(),U,info:{light:.8},isSea:()=>!!U.uSea.value,camera:new T.PerspectiveCamera(),swell:()=>0};
}
test('a nearby strike remains visible in a saturated budget until impacts dissipate',()=>{
  const pool=createWaterImpacts(12),out=Array.from({length:12},()=>new T.Vector4());
  pool.add(7,-8,1.2);for(let i=0;i<80;i++)pool.add(i,-3,.08);
  assert.equal(pool.tick(.25,out,4),4);assert.deepEqual(out[0].toArray(),[7,-8,.25,1.2]);
  assert.equal(pool.tick(0,out,12),12);assert.equal(pool.tick(5,out,12),0);
  pool.add(NaN,0,1);pool.add(0,0,-1);assert.equal(pool.tick(.1,out,12),0);
  pool.add(7,2,1);pool.clear();assert.equal(pool.tick(0,out,12),0);
});
test('paddle rings share one mesh and vanish when the water body changes',()=>{
  const W=world(),batch=createWakeRings(W,T,28);
  const r=Array.from({length:28},(_,i)=>({x:i,z:-4,s:.6,t:0,sea:true}));
  batch.update(r,.15,.8,false);
  assert.equal(W.scene.children.length,1);assert.equal(batch.mesh.geometry.instanceCount,28);
  const attr=batch.mesh.geometry.attributes.impact;
  assert.equal(attr.getX(27),27);const old=attr.getZ(2),alpha=attr.getW(2);batch.update(r,.6,.8,false);
  assert(attr.getZ(2)>old&&attr.getW(2)<alpha);
  W.U.uSea.value=0;batch.update(r,.016,.8,false);assert(!batch.mesh.visible);
  W.U.uSea.value=1;batch.update(r,.016,.8,false);assert(!batch.mesh.visible);
});
test('bow waves and prop wash cover both sides and persist on the water after stopping',()=>{
  const W=world(),wake=createBoatWake(W);
  const o={on:true,x:0,z:0,y:0,head:0,speed:12,bow:-2.5,stern:2.5,beam:1,water:0,slam:0};
  for(let i=0;i<60;i++){o.z-=.2;wake.update(1/60,i/60,o);}
  assert(wake.stats().spray>0);
  for(const m of W.scene.children.slice(0,3)){
    assert.equal(m.material.side,T.DoubleSide);assert(m.visible);assert(m.geometry.drawRange.count>0);
    assert(m.geometry.drawRange.count<m.geometry.index.count);
    assert.equal(m.material.uniforms.uWind,W.U.uWind);
  }
  o.speed=0;wake.update(.016,1.016,o);assert(wake.stats().ribbons.every(r=>r.vis));
  wake.update(.016,18,o);assert(!wake.stats().ribbons.some(r=>r.vis));
  wake.update(.016,18.016,null);assert.equal(wake.stats().spray,0);
});
test('canoe wake follows lake displacement and stays behind the stern in either direction',()=>{
  const W=world(),wake=createBoatWake(W);
  W.U.uSea.value=0;
  const o={on:true,canoe:true,x:0,z:0,head:0,speed:2.1,bow:-2.35,stern:1.65,beam:.67,turn:0};
  for(let i=0;i<60;i++){o.z-=o.speed/30;wake.update(1/30,i/30,o);}
  const [port,starboard,trail,spray,contact]=W.scene.children;
  assert(contact.visible&&contact.material.depthTest&&!contact.material.depthWrite);
  assert.equal(port.material.uniforms.uSea,W.U.uSea);
  assert.match(port.material.vertexShader,/waterSample\(w.xz,uTime,uWind,uSea\)/);
  assert(port.geometry.attributes.position.getX(0)<0);
  assert(starboard.geometry.attributes.position.getX(0)>0);
  assert(trail.geometry.attributes.position.getZ(0)>o.z);
  assert.equal(spray.geometry.instanceCount,wake.stats().spray);
  o.speed=-1.4;
  for(let i=60;i<90;i++){o.z-=o.speed/30;wake.update(1/30,i/30,o);}
  assert(port.geometry.attributes.position.getZ(0)>o.z);
  assert(trail.geometry.attributes.position.getZ(0)<o.z);
  const cols=7;
  const a=port.geometry.attributes.aA;
  let gap=false;
  for(let i=cols;i<(wake.stats().ribbons[0].n-2)*cols;i+=cols){
    if(a.getX(i)===0&&a.getX(i+cols)===0)gap=true;
  }
  assert(gap,'unconnected geometry at direction reversal must be transparent');
  o.x=60;wake.update(.03,3,o);
  assert(!wake.stats().ribbons.some(r=>r.vis),'no ribbon bridges two fishing spots');
  wake.update(.03,3.03,null);assert(!contact.visible);
});
test('turning loads the outside wake and keeps old spray and wash in world space',()=>{
  const W=world(),wake=createBoatWake(W);
  const o={on:true,x:0,z:0,head:0,speed:13,bow:-3,stern:3,beam:.91,turn:.65,throttle:1};
  for(let i=0;i<90;i++){
    o.head-=o.turn/30;o.x-=Math.sin(o.head)*o.speed/30;o.z-=Math.cos(o.head)*o.speed/30;
    wake.update(1/30,i/30,o);
  }
  const [port,starboard,trail,spray]=W.scene.children;
  assert(port.geometry.attributes.aA.getX(0)>starboard.geometry.attributes.aA.getX(0));
  assert(spray.geometry.instanceCount>0&&spray.geometry.instanceCount<spray.geometry.attributes.iP.count);
  const pos=trail.geometry.attributes.position,x=pos.getX(14),z=pos.getZ(14);
  o.speed=0;o.turn=0;o.head+=Math.PI;
  wake.update(.016,3,o);
  assert(Math.hypot(pos.getX(14)-x,pos.getZ(14)-z)<.15);
  wake.update(.016,3.1,null);
  assert.equal(spray.geometry.instanceCount,0);
});
test('late models fill their own slots, not duplicates, and residents flee a nearby cast without rotating with the camera',()=>{
  const W=world(),ids=['bluegill','crappie','reba','perch','lmbass','smbass'];
  let removed=0,late=true;
  W.submerged={add(){},remove(){}};W.optics={add(){},remove(){removed++;}};W.fishingPhysics=new Physics();
  const MDL={fishReady:id=>!late||id!=='bluegill',fish:sp=>{
    const group=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());group.name=sp.id;
    return{group,uni:{uSwim:{value:0},uAmp:{value:0}}};
  }};
  const life=createSurfaceResidents(W,{SPECIES:ids.map(id=>({id}))},MDL);
  const G={state:'idle',loc:'lake',base:new T.Vector3(),head:0,t:0};
  const advance=n=>{for(let i=0;i<n;i++){G.t+=1/60;life.update(1/60,G);}};
  advance(1);assert.equal(life.group.children.length,5);
  late=false;advance(65);assert.deepEqual(life.group.children.map(o=>o.name).sort(),ids.sort());
  const fish=life.group.children[0],p=fish.position.clone();
  G.head=Math.PI;advance(60);
  assert(fish.position.distanceTo(p)<1);assert(fish.position.z<0);
  const before=fish.position.clone();G.lastLand={x:before.x-.2,z:before.z};advance(18);
  assert(fish.position.y<before.y-.48);assert(fish.position.x>before.x+.55);
  advance(360);assert(fish.position.y>before.y-.15);
  life.clear();assert.equal(removed,6);
});
test('loaded hull profiles have pointed bows, flat transoms and a separate outboard',()=>{
  const {waterlineDistance:d}=require('../src/wake.js');
  for(const [canoe,beam] of [[true,.67],[false,.92]]){
    const edge=(x,z)=>d(x,z,canoe,beam);
    assert(edge(0,-2.22)>0 && edge(0,-1.81)<0);
    assert(edge(.3,-1.8)>0 && edge(.3,.4)<0);
    assert(edge(beam*1.05,.6)>0);
    for(let i=-22;i<30;i++)assert.equal(edge(.52,i*.1),edge(-.52,i*.1));
  }
  assert(d(.48,1.49,true,.67)<0 && d(.48,1.6,true,.67)>0);
  assert(d(0,2.72,false,.92)<0 && d(.22,2.72,false,.92)>0);
});

test('rotating the hull changes shadow direction without allocating another waterline',()=>{
  const W=world(),wake=createBoatWake(W);
  W.U.uSunDir={value:new T.Vector3(.8,.6,0)};
  W.U.uSunVis={value:.75};
  const o={on:true,x:5,z:4,y:-.09,pitch:.05,roll:.03,head:0,speed:0,bow:-3,stern:3,beam:.92};
  wake.update(.03,0,o);
  const line=W.scene.getObjectByName('waterline');
  const uniforms=line.material.uniforms,sun=uniforms.uShadow.value;
  const gradient=line.geometry.attributes.aOut;
  assert(sun.x<0&&Math.abs(sun.y)<.001&&sun.z>.2);
  assert(gradient.array.every(Number.isFinite));
  const version=gradient.version;
  assert(Math.abs(uniforms.uTrim.value.x+.04)<1e-6);
  assert.equal(uniforms.uTrim.value.y,o.pitch);
  assert.equal(uniforms.uTrim.value.z,o.roll);
  o.head=Math.PI;
  wake.update(.03,.03,o);
  assert(sun.x>0&&Math.abs(sun.y)<.001);
  assert.equal(gradient.version,version);
  W.U.uSunVis.value=0;wake.update(.03,.06,o);
  assert.equal(sun.z,0);
  assert.equal(W.scene.children.filter(o=>o.name==='waterline').length,1);
});

test('deck shading follows the boat frame and clears seat shadows in first person',()=>{
  const {createHullLighting}=require('../src/wake.js');
  for(const scout of [true,false]){
    const root=new T.Group(),deck=new T.MeshStandardMaterial();
    deck.name=scout?'Scout_Base':'wood';
    const glass=new T.MeshStandardMaterial({transparent:true});
    let calls=0;
    deck.onBeforeCompile=()=>calls++;
    for(const m of [deck,deck,glass])root.add(new T.Mesh(new T.PlaneGeometry(),m));
    const update=createHullLighting(T,root,root,scout);
    const shader={...T.ShaderLib.physical,uniforms:{}};
    deck.onBeforeCompile(shader);
    assert.equal(calls,1);
    assert(root.children[0].receiveShadow && root.children[1].receiveShadow);
    assert(!root.children[2].receiveShadow);
    root.position.set(27,.03,-12);
    root.rotation.set(.04,-2.4,.2,'YXZ');
    update(true);
    const frame=shader.uniforms.uFrame.value;
    const p=new T.Vector3(.47,.22,-1);
    assert(p.clone().applyMatrix4(root.matrixWorld).applyMatrix4(frame).distanceTo(p)<1e-6);
    assert.equal(shader.uniforms.uOccupant.value,1);
    update(false);
    assert.equal(shader.uniforms.uOccupant.value,0);
  }
});
test('planing progressively lifts the Scout and keeps its 114 mm aft deck above calm water',()=>{
  const {setScoutTrim}=require('../src/wake.js');
  const boat=new T.Group(),motion={y:.24,pitch:0,roll:0,impact:0};
  let previous=-Infinity;
  for(let i=0;i<=20;i++){
    const speed=i/20;
    setScoutTrim(boat,{x:19,z:-34},motion,.7,0,speed,speed*speed*(3-2*speed));
    boat.updateMatrixWorld(true);
    const deck=boat.localToWorld(new T.Vector3(0,.114,2.15));
    const keel=boat.localToWorld(new T.Vector3(0,-.113,2.15));
    assert(deck.y>motion.y,'aft deck intersects the water');
    assert(keel.y<motion.y,'stern lifted free of the surface');
    assert(boat.position.y>previous);
    previous=boat.position.y;
  }
});
