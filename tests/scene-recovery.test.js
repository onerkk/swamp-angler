const test=require('node:test'),assert=require('node:assert/strict');
const {installSceneRecovery}=require('../src/resource-budget.js');
const {staticGLB}=require('./native-glb.cjs'),fs=require('node:fs');
const model={scene:{getObjectByProperty:()=>true}};
function fixture(file='models/yacht.glb'){
 const calls=[],timers=[],sent=[],failures=[];
 const host={setTimeout(fn,delay){timers.push([fn,delay]);}};
 class Loader{load(path,done,progress,fail){calls.push({path,done,progress,fail});}}
 const tick=()=>{assert.equal(timers.length,1);const [fn,delay]=timers.shift();fn();return delay;};
 installSceneRecovery({GLTFLoader:Loader},host);
 installSceneRecovery({GLTFLoader:Loader},host);
 new Loader().load(file,g=>sent.push(g),undefined,e=>failures.push(e));
 return {calls,timers,tick,sent,failures};
}
test('every model is decoded again after a failed decode, and is handed over once',()=>{
 for(const file of ['models/yacht.glb','models/wonders/arch_near.glb','models/fish_mahi.glb']){
  const {calls,tick,sent,timers,failures}=fixture(file);
  calls[0].fail(Error('Draco worker stalled'));assert.equal(tick(),600);
  calls[0].done(model);assert.equal(sent.length,0,'a superseded attempt may not hand over');
  calls[1].done(model);calls[1].done(model);calls[1].fail(Error('late'));
  assert.deepEqual(sent,[model]);assert.equal(timers.length+failures.length,0);
 }
});
test('a model that never decodes reports once after four attempts',()=>{
 const {calls,tick,sent,timers,failures}=fixture();
 for(let i=0;i<3;i++){calls[i].fail(Error('bad '+i));tick();}
 calls[3].fail(Error('end'));
 assert.equal(calls.length,4);assert.equal(failures.length,1);assert.equal(failures[0].message,'end');assert.equal(timers.length+sent.length,0);
});
test('a missing file is not requested again and an installer error does not install twice',()=>{
 const a=fixture();a.calls[0].fail(Object.assign(Error('HTTP 404'),{status:404}));
 assert.equal(a.failures.length,1);assert.equal(a.timers.length,0);
 let n=0;const bad=[];class Loader{load(p,done,q,fail){try{done(model);}catch(e){fail(e);}}}
 const err=console.error;console.error=()=>{};
 try{installSceneRecovery({GLTFLoader:Loader},{setTimeout(){n+=10;}});new Loader().load('models/yacht.glb',()=>{n++;throw Error('boom');},undefined,e=>bad.push(e.message));}finally{console.error=err;}
 assert.equal(n,1);assert.deepEqual(bad,['boom']);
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
