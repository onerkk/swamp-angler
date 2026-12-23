const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const T=require('../vendor/three.min.js'),Physics=require('../src/physics.js');
const {waterWaveGLSL}=require('../src/water.js'),{createSubmergedRenderer}=require('../src/submerged.js');
global.THREE=T;global.waterWaveGLSL=waterWaveGLSL;
const source=fs.readFileSync(require.resolve('../src/sch.js'),'utf8');
function fixture(loc='lake'){
  let seed=123;
  const math=Object.create(Math);
  math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const ctx={createRadialGradient(){return {addColorStop(){}};},fillRect(){}};
  const document={createElement(){return {getContext(){return ctx;}};}};
  const createSchools=vm.runInNewContext(source+';createSchools',{THREE:T,document,Math:math});
  const W={scene:new T.Scene(),camera:new T.PerspectiveCamera(),U:{uTime:{value:0},uSea:{value:0},uWind:{value:new T.Vector3(1,0,.2)}},WU:{},fishingPhysics:new Physics()};
  W.submerged=createSubmergedRenderer(W);
  const splashes=[],schools=createSchools(W,{splash(...a){splashes.push(a);}},{ok:()=>true,loc:()=>loc,period:()=>'day'});
  return {W,schools,meshes:W.scene.children.filter(o=>o.isInstancedMesh),math,splashes};
}
function sample(im,i=0){
  const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();
  im.getMatrixAt(i,m);m.decompose(p,q,scale);
  return {p,scale,dir:new T.Vector3(1,0,0).applyQuaternion(q)};
}

test('schools keep one indexed draw per group with independent tail beats and solid immersion in both habitats',()=>{
  for(const loc of ['lake','sea']){
    const {W,schools,meshes}=fixture(loc);
    W.swell=(x,z)=>x*.18+z*.22;
    schools.force(13);schools.force(19);schools.update(1/60,1);
    const [a,b]=meshes;
    assert.equal(meshes.length,4);assert(a.visible&&b.visible);
    assert.equal(a.count,36);assert.equal(a.geometry.index,b.geometry.index);
    const g=a.geometry.attributes;
    assert.equal(g.position,b.geometry.attributes.position);
    assert(g.position.count<100&&g.position.count===g.color.count);
    assert.notEqual(g.schoolBeat,b.geometry.attributes.schoolBeat);
    assert(new Set(g.schoolBeat.array).size>50);
    for(let i=0;i<a.count;i++){
      const {p}=sample(a,i),depth=W.swell(p.x,p.z)-p.y;
      assert(depth>.039&&depth<.161);
    }
    const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    a.material.onBeforeCompile(sh,{});
    assert.equal(a.material.depthWrite,true);
    assert.equal(sh.uniforms.uSubSolid.value,1);
    assert.match(sh.vertexShader,/attribute vec2 schoolBeat/);
    assert(sh.vertexShader.indexOf('transformed.z+=')<sh.vertexShader.indexOf('subVertex=vec4'));
    assert.match(sh.vertexShader,/subVertex=instanceMatrix\*subVertex/);
  }
});

test('startle response spreads the school without swapping sides in one frame',()=>{
  const {schools,meshes:[im]}=fixture();
  schools.force(14);schools.update(1/60,1);
  const last=Array.from({length:im.count},(_,i)=>sample(im,i).p);
  schools.scare(-2,-14,8);
  schools.update(1/60,1+1/60);
  for(let i=0;i<im.count;i++)assert(sample(im,i).p.distanceTo(last[i])<.16);
  for(let i=2;i<=80;i++)schools.update(1/60,1+i/60);
  assert(sample(im).p.y<-.8);
});

test('a jumping fish stays in its lane, pitches nose up then down and keeps its length',()=>{
  const {schools,meshes:[im],math,splashes}=fixture();
  schools.force(14);math.random=()=>.5;schools.update(1/60,1);
  const original=sample(im);let prev=original.p,maxY=-Infinity;
  for(let i=1;i<=36;i++){
    math.random=()=>i===1?0:.5;
    schools.update(1/60,1+i/60);
    const {p,scale,dir}=sample(im);
    assert(p.distanceTo(prev)<.085);assert(Math.abs(scale.x-original.scale.x)<1e-6);
    if(i===6)assert(dir.y>.5);
    if(i===30)assert(dir.y<-.5);
    prev=p;maxY=Math.max(maxY,p.y);
  }
  assert(maxY>.36);assert(prev.y<0);assert.equal(splashes.length,1);
});

test('a burst follows the same trajectory at 30 and 120 Hz and lands on the local water surface',()=>{
  function run(hz){
    const {W,schools,math,meshes,splashes}=fixture('sea');
    W.swell=()=>.27;math.random=()=>0;
    schools.burst(1,4,1);
    const im=meshes.at(-1);
    assert.equal(im.count,1);
    for(let i=1;i<=hz/10;i++)schools.update(1/hz,i/hz);
    const {p,dir}=sample(im);
    assert(dir.x>.5&&dir.y>.3&&Math.abs(dir.z)<1e-5);
    for(let i=hz/10+1;i<=hz;i++)schools.update(1/hz,i/hz);
    assert(!im.visible);assert.equal(splashes.length,2);
    assert(splashes.every(a=>a[1]===.27));
    return p;
  }
  assert(run(30).distanceTo(run(120))<1e-6);
});

test('distant rocks are rejected once per school, while a rotated hull still blocks each individual',()=>{
  const {W,schools,meshes:[im]}=fixture('sea');
  const ph=W.fishingPhysics;
  for(let i=0;i<30;i++)ph.addBox({x:i+10,y:-2,z:-20},{x:i+11,y:1,z:-5});
  const hull=ph.addBox({x:-.5,y:-1,z:-.85},{x:.5,y:.5,z:.85}).boxes[0];
  hull.frame={x:20,z:-14,head:Math.PI/3};
  ph.refresh();
  let calls=0;
  const move=ph.move.bind(ph);
  ph.move=(...args)=>{calls++;return move(...args);};
  schools.force(14);schools.update(.016,1);assert.equal(calls,1);
  hull.frame.x=.75;
  schools.update(.016,1.016);
  assert.equal(calls,2+im.count);
  for(let i=0;i<im.count;i++)assert(!Physics.inside(sample(im,i).p,hull,.119));
});
