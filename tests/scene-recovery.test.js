const test=require('node:test'),assert=require('node:assert/strict');
const {installSceneRecovery}=require('../src/resource-budget.js');
const {staticGLB}=require('./native-glb.cjs'),fs=require('node:fs');
const model={scene:{getObjectByProperty:()=>true}};
function fixture(file='models/arms.glb'){
 const calls=[],timers=new Map(),events=new Map(),sent=[],failures=[];
 const host={
   navigator:{onLine:true},setTimeout(fn,delay){timers.set(fn,delay);return fn;},
   clearTimeout(fn){timers.delete(fn);},addEventListener(e,fn){events.set(e,fn);},
   removeEventListener(e,fn){assert(!events.has(e)||events.get(e)===fn);events.delete(e);}
 };
 class Loader{
   manager={resolveURL:url=>url+'?v=abc'};
   load(path,done,progress,fail){calls.push({path,done,progress,fail});}
 }
 const tick=()=>{
   assert.equal(timers.size,1);
   const [[fn,delay]]=timers;
   timers.delete(fn);fn();return delay;
 };
 installSceneRecovery({GLTFLoader:Loader},host);
 installSceneRecovery({GLTFLoader:Loader},host);
 new Loader().load(file,g=>sent.push(g),undefined,e=>failures.push(e));
 return {calls,timers,events,host,tick,sent,failures};
}
test('late GLB and retry hand off once without double-installing a rig',()=>{
 const {calls,tick,sent,timers,events,failures}=fixture();
 const [before]=timers.keys();calls[0].progress({});
 assert(!timers.has(before));
 assert.equal(tick(),30000);assert.equal(tick(),400);
 assert.equal(calls[1].path,'models/arms.glb?v=abc&retry=2');
 calls[0].done(model);calls[1].done(model);calls[1].fail('late');
 assert.deepEqual(sent,[model]);assert.equal(timers.size+events.size+failures.length,0);
});
test('offline retry is parked until reconnect and stops after three attempts',()=>{
 const {calls,tick,sent,timers,host,events,failures}=fixture();
 host.navigator.onLine=false;
 calls[0].fail('offline');assert.equal(timers.size,0);
 host.navigator.onLine=true;events.get('online')();
 assert.equal(calls.length,2);
 calls[1].done({});assert.equal(tick(),1600);
 calls[2].fail('end');
 assert.deepEqual(failures,['end']);assert.equal(timers.size+events.size+sent.length,0);
});
test('scene retries leave unrelated model and LOD requests untouched',()=>{
 const {calls,timers,events,failures}=fixture('models/lod/rock_moss_set_01_lod0.glb');
 calls[0].fail('lod');
 assert.deepEqual(failures,['lod']);assert.equal(timers.size+events.size,0);
});
test('rescue swimmer preserves the source triangle order, UVs, normals, and embedded colour map',async()=>{
 function image(file){
   const b=fs.readFileSync(file),size=b.readUInt32LE(12),json=JSON.parse(b.subarray(20,20+size));
   const v=json.bufferViews[json.images[0].bufferView],offset=28+size+(v.byteOffset||0);
   return b.subarray(offset,offset+v.byteLength);
 }
 const src=require.resolve('../models/mermaid_v2.glb'),out=require.resolve('../models/moon_rescue.glb');
 assert.ok(image(src).equals(image(out)));
 const [a,b]=await Promise.all([src,out].map(async path=>(await staticGLB(path)).getObjectByProperty('isMesh',true).geometry));
 for(const key of ['uv','position','normal'])assert.deepEqual(a.attributes[key].array,b.attributes[key].array);
 assert.deepEqual(a.index.array,Uint32Array.from(b.index.array));
});
