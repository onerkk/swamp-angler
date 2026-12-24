const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../vendor/three.min.js');global.THREE=T;
const {staticGLB}=require('./native-glb.cjs'),rocks=require('../src/rocks.js');
const src=f=>fs.readFileSync(require.resolve('../src/'+f+'.js'),'utf8');
const load=async f=>{const o=[];(await staticGLB(require.resolve('../'+f))).traverse(m=>{if(m.isMesh)o.push(m);});return o;};
const faces=m=>m.geometry.index.count/3;

test('both stone sets keep the same stones at three lighter levels',async()=>{
  for(const kind of ['lake','reef']){
    const full=await load('rock_'+kind+'.glb'),mid=await load('models/lod/rock_'+kind+'_lod0.glb'),far=await load('models/lod/rock_'+kind+'_lod1.glb');
    assert.equal(full.length,7);
    full.forEach((m,i)=>{
      assert(faces(mid[i])<faces(m)*.6&&faces(far[i])<faces(mid[i])*.72,kind+i);
      const a=new T.Box3().setFromBufferAttribute(m.geometry.attributes.position).getSize(new T.Vector3()),b=new T.Box3().setFromBufferAttribute(far[i].geometry.attributes.position).getSize(new T.Vector3());
      assert(Math.abs(Math.max(a.x,a.z)-1)<.01,'width is the unit');
      for(const k of ['x','y','z'])assert(Math.abs(a[k]-b[k])<.12,kind+i+' changes its outline when it switches level');
    });
  }
});
test('reef boulders continue below the water, so nothing is seen through from below',async()=>{
  for(const m of await load('rock_reef.glb')){
    const b=new T.Box3().setFromBufferAttribute(m.geometry.attributes.position);
    assert(b.max.y>.28&&b.min.y<-.19,m.name);
  }
});
test('a stone set is requested once, shared, and can be asked for again after a failure',()=>{
  const asked=[];class Loader{load(f,ok,_,bad){asked.push({f,ok,bad});}}
  const T2={...T,GLTFLoader:Loader},got=[];
  rocks.loadRocks(T2,'lake',s=>got.push(s),()=>got.push('failed'));rocks.loadRocks(T2,'lake',s=>got.push(s));
  assert.equal(asked.length,1);asked[0].bad(new Error('offline'));assert.deepEqual(got,['failed']);
  rocks.loadRocks(T2,'lake',s=>got.push(s));assert.equal(asked.length,2);
  const g=new T.Group(),m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial());m.name='LakeRock1';g.add(m);asked[1].ok({scene:g});
  assert.equal(got[1].stones[0],m);
  rocks.loadRocks(T2,'lake',s=>got.push(s));assert.equal(got[2],got[1]);assert.equal(asked.length,2);
});
test('a fitted stone fills exactly the box that boats and tackle collide with',async()=>{
  const stones=await load('rock_lake.glb'),box=[-3.9,-.6,-3.8,-1.7,.8,-.45];
  for(let q=0;q<4;q++)for(const s of stones){
    const m=rocks.fitRock(T,new T.Mesh(s.geometry),box,q);m.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(m);[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].forEach((v,i)=>assert(Math.abs(v-box[i])<1e-6));
  }
});
test('a field of rocks draws only what is in view and lightens with distance',async()=>{
  const stones=await load('rock_reef.glb'),root=new T.Group(),mat=new T.MeshStandardMaterial();
  const list=[[0,0,0,-10,4,4,4,0,0,0],[0,0,0,-60,4,4,4,0,0,0],[0,0,0,-200,4,4,4,0,0,0],[0,0,0,30,4,4,4,0,0,0],[0,1,0,-50,.4,.4,.4,0,0,0]];
  global.window={};
  const f=rocks.rockField(T,{},root,{stones,material:mat},list,{range:()=>[16]});
  f.update({x:0,y:2,z:0},0,.5);assert.deepEqual(f.sets[0].lv.map(m=>m.count),[1,1,1],'one near, one middle, one far; behind and tiny ones skipped');
  f.update({x:0,y:2,z:0},Math.PI,.5);assert.equal(f.sets[0].lv.reduce((a,m)=>a+m.count,0),1);
  delete global.window;
});
test('atoll rocks come from the scans, and none hangs above the sea floor or the sand',()=>{
  const d=JSON.parse(fs.readFileSync(require.resolve('../models/wonders/atoll.json')));
  assert(d.rocks.length>150);assert(d.rocks.filter(r=>r[4]>3).length>=17);
  for(const r of d.rocks){assert.equal(r.length,10);assert(r[5]<=r[4]*1.3,'not stretched into a pillar');assert(r[2]<2.6);}
});
test('no scenery is left with placeholder boulders',()=>{
  for(const f of ['e','h','j','p','z'])assert(!/rock_moss_set_01/.test(src(f)),f);
  assert(!/IcosahedronGeometry/.test(src('e'))&&!/IcosahedronGeometry/.test(src('z')));
  assert(!/flatShading:true\}\),1350/.test(src('tide')));
  // The reef model is only fetched where reefs are
  const {assetLane}=require('../src/asset-net.js');assert(assetLane('rock_reef.glb',{loc:'lake'})>=3&&assetLane('rock_reef.glb',{loc:'sea'})<1);
});
test('leaving is refused with the real reason',()=>{
  const d=src('d'),f=d.slice(d.indexOf('function busyNote('),d.indexOf('\n',d.indexOf('function busyNote(')));
  const say=state=>new Function('G',f+';return busyNote("回家")')({state});
  assert.match(say('travel'),/景色還在準備/);assert.match(say('catch'),/這條魚/);assert.match(say('wait'),/先收線/);assert.equal(new Set(['travel','catch','tide','ending','wait'].map(say)).size,5);
});
