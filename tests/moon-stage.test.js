const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const fs=require('node:fs'),vm=require('node:vm');
const {staticGLB}=require('./native-glb.cjs');
const {waterWaveGLSL}=require('../src/water.js');

test('actual story sets share the dock, boathouse and sluice coordinates',async()=>{
  const assets=JSON.parse(fs.readFileSync(require.resolve('../assets.json')));
  const materialSets={quay:['Cedar','Braid'],inlet:['WarmGlass','Pitch'],hoist:['Tin','WarmGlass']};
  for(const kind of Object.keys(materialSets)){
    const url='models/story/'+kind+'.glb';
    assert.ok(assets[url]);
    const model=await staticGLB(require.resolve('../'+url));
    const bounds=new T.Box3().setFromObject(model);
    const mats=new Set();
    let tris=0;
    model.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;
      tris+=g.index.count/3;
      mats.add(o.material.name);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.equal(g.attributes.uv.count,g.attributes.position.count);
    });
    assert.ok(tris>2000&&tris<=19000);
    for(const m of materialSets[kind])assert.ok(mats.has(m));
    if(kind==='quay'){
      assert.ok(bounds.min.z< -3.15&&bounds.max.z>=6);
      assert.ok(bounds.min.y<.07&&bounds.max.y>.82);
    }
    if(kind==='inlet'){
      assert.ok(bounds.min.z+6.9<6&&bounds.min.y<0);
      assert.ok(bounds.max.y>=5);
    }
    if(kind==='hoist'){
      assert.ok(bounds.min.x< -4.3&&bounds.max.x>4.3&&bounds.max.y>5.8);
      const opening=new T.Raycaster(new T.Vector3(0,1.7,3),new T.Vector3(0,0,-1));
      assert.equal(opening.intersectObject(model,true).length,0);
    }
  }
});

function fixture(mode){
  const later=[];
  const THREE={...T,GLTFLoader:class{load(url,cb){later.push({url,cb});}},
    TextureLoader:class{load(){return new T.Texture();}}};
  const document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
  const source=fs.readFileSync(require.resolve('../src/story-stage.js'),'utf8');
  const factory=vm.runInNewContext(source+';createMoonStage',{waterWaveGLSL,document});
  const U={uReel:{value:new T.Vector4(0,0,0,0)},uReelSun:{value:new T.Vector3()},uReelMoon:{value:null},
    uTime:{value:1},uWind:{value:new T.Vector3()},uSea:{value:0},uMoonDir:{value:new T.Vector3(.3,.6,-1)},uMoonK:{value:.86}};
  const R={capabilities:{isWebGL2:false},extensions:{has:()=>false},toneMappingExposure:1.17};
  const scene=new T.Scene(),sunLight=new T.DirectionalLight(0xf9f07f,.74),hemi=new T.HemisphereLight(0xbce2de,0x625c22,.48);
  let cleaned=0;
  const stage=factory({mode,T:THREE,U,renderer:R,scene,camera:new T.PerspectiveCamera(),
    sunLight,hemi,finish:()=>cleaned++});
  const snapshot=()=>[sunLight.intensity,sunLight.color.getHex(),hemi.intensity,hemi.color.getHex(),hemi.groundColor.getHex(),R.toneMappingExposure,U.uMoonK.value];
  const tick=(i,t)=>stage.update(i,t,1/60,new T.Vector3(-5,2,6),new T.Vector3(0,0,-8),.45,{lampG:new T.Group()});
  return {U,scene,stage,tick,snapshot,later,count:()=>cleaned};
}

test('dusk, lightning and sunrise release all borrowed lighting even on a render exception',()=>{
  const {stage,tick,snapshot,U,scene,count}=fixture('ending');
  const base=snapshot();
  tick(1,3);assert.equal(U.uReel.value.y,0);
  tick(11,6.2);assert.equal(U.uReel.value.z,1);assert.ok(U.uReel.value.w>.85);
  tick(22,4);assert.ok(U.uReel.value.y>.9);assert.equal(U.uReel.value.z,0);
  assert.throws(()=>stage.render(()=>{
    assert.notDeepEqual(snapshot(),base);throw Error('lost frame');
  }),/lost frame/);
  assert.deepEqual(snapshot(),base);
  stage.dispose();stage.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(count(),1);assert.equal(U.uReel.value.x,0);assert.equal(U.uReelMoon.value,null);
});

test('an early skip disposes late scenery and never inserts it into gameplay',()=>{
  for(const [type,total] of [['intro',2],['invite',0],['ending',3]]){
    const {stage,later,scene,tick}=fixture(type);
    assert.equal(later.length,total);
    tick(0,0);stage.dispose();
    for(const entry of later){
      let release=0;
      const o=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial());
      o.geometry.addEventListener('dispose',()=>release++);
      o.material.addEventListener('dispose',()=>release++);
      entry.cb({scene:o});
      assert.equal(release,2);assert.equal(o.parent,null);
    }
    assert.equal(scene.children.length,0);
  }
});
