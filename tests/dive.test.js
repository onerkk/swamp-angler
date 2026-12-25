const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {diveSteer,diveTrace,DIVE_TRACE}=require('../src/dive.js'),root=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(root,'src',f+'.js'),'utf8');
function seeded(n){return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
const env=(o={})=>({cam:{x:0,y:-1.4,z:0},v:0,still:0,fx:0,fz:-1,R:10.4,floor:(x,z)=>-2.8+.3*Math.sin(x),rnd:seeded(7),...o});
const fish=(o={})=>({x:5,y:-1.4,z:0,yaw:0,v:.2,vy:0,L:.4,t:0,mode:'roam',shy:0,brave:false,layer:1,...o});
const run=(a,e,sec,each)=>{for(let i=0;i<sec*30;i++){diveSteer(a,e,1/30);each?.(a,i/30);}return a;};
const dist=(a,e)=>Math.hypot(a.x-e.cam.x,a.y-e.cam.y,a.z-e.cam.z);

test('fish stay in the water, off the bed and inside the area for ten minutes',()=>{
  for(let k=0;k<24;k++){const rnd=seeded(100+k*31),e=env({rnd}),a=fish({x:rnd()*8-4,z:rnd()*8-4,L:.12+rnd()*1.6,layer:k%3});
    run(a,e,600,b=>{assert(Number.isFinite(b.x+b.y+b.z+b.yaw+b.v));assert(b.y<=-.19,'above the surface '+b.y);assert(b.y>=e.floor(b.x,b.z)+.05,'inside the bed');assert(Math.hypot(b.x,b.z)<13.5,'left the area');});}
});
test('fish swim forwards: they never slide sideways or backwards',()=>{
  const e=env(),a=fish();let px=a.x,pz=a.z;run(a,e,120,b=>{const dx=b.x-px,dz=b.z-pz,l=Math.hypot(dx,dz);if(l>1e-3&&dist(b,e)>1.2)assert((dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw))/l>.98);px=b.x;pz=b.z;});
});
test('rushing at a fish scares it away; drifting slowly does not',()=>{
  const fast=env({v:1.4,cam:{x:4,y:-1.4,z:0}}),a=fish();diveSteer(a,fast,1/30);assert.equal(a.mode,'flee');const d0=dist(a,fast);run(a,fast,1.2);assert(dist(a,fast)>d0+1,'fled only '+(dist(a,fast)-d0));
  const slow=env({v:.4,cam:{x:4,y:-1.4,z:0}}),b=fish();diveSteer(b,slow,1/30);assert.notEqual(b.mode,'flee');
});
test('hold still and a brave fish comes within camera range by itself; a shy one keeps its distance',()=>{
  let near=0;for(let k=0;k<20;k++){const e=env({still:3,rnd:seeded(k*77+5)}),a=fish({brave:true,x:4.5*Math.cos(k),z:4.5*Math.sin(k)});let best=9;run(a,e,16,b=>best=Math.min(best,dist(b,e)));if(best<2.3+a.L*2.1)near++;assert(best>.5,'swam into the lens');}
  assert(near>=18,near+' of 20 came close');
  const e=env({still:3}),b=fish({brave:false});diveSteer(b,e,1/30);assert.equal(b.mode,'roam');
});
test('the luck from a photograph only counts in the same water and runs out',()=>{
  const s={dive:{trace:{id:'carp',at:'dock',left:DIVE_TRACE}}};assert.equal(diveTrace(s,'dock').id,'carp');assert.equal(diveTrace(s,'atoll'),null);s.dive.trace.left=0;assert.equal(diveTrace(s,'dock'),null);assert.equal(diveTrace({},'dock'),null);
  const d=src('d');assert.match(d,/pickSpecies\(true\)/);assert.match(d,/if\(forCast\)\{ const tr=diveTrace/,'ambient fish must not use it up');
});
test('rewards are saved before the show, and each water has one chest a day',()=>{
  const c=src('dive'),o=c.slice(c.indexOf('function openChest(){'),c.indexOf('function chestTick('));
  assert(o.indexOf('S.chest[at]=today()')<o.indexOf("c.sound('w_chest')"));assert(o.indexOf('c.persist()')<o.indexOf("c.sound('w_chest')"));assert.match(c,/!chestLeft\(at\)\)return/);
});
test('the recordings the dive listens to are real files in the bank',()=>{
  const bank=require('../src/sound-bank.js'),code=src('dive')+src('soundscape');
  for(const k of['pond','thrust','seep','ping','dip','shutter']){assert(bank[k],k);assert(code.includes("'"+k+"'"),k+' is unused');const n=bank[k].n;for(const f of n?Array.from({length:n},(_,i)=>k+(i+1)):[k])assert(fs.statSync(path.join(root,'sfx/scene/s_'+f+'.mp3')).size>2000);}
  const readme=fs.readFileSync(path.join(root,'sfx/scene/README.md'),'utf8');for(const id of['271673','249758','349883','653896','679407','249750'])assert(readme.includes('freesound.org/s/'+id),id);
});
