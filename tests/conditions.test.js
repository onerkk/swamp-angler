const {test}=require('node:test');
const assert=require('node:assert/strict');
const {localWindSpeed,windRelativeToView,hullMotion,outdoorMix}=require('../src/conditions.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
test('exposure at sea is applied once and the HUD tracks a rotating viewpoint',()=>{
 near(localWindSpeed(5,true),8);near(localWindSpeed(5,false),5);near(localWindSpeed(-1,true),0);
 near(windRelativeToView(0,-1,0,-1),0);near(windRelativeToView(1,0,0,-1),90);
 near(windRelativeToView(0,-1,1,0),-90);near(Math.abs(windRelativeToView(0,1,0,-1)),180);
});
test('five point hull sampling reproduces water height and gradients at either heading',()=>{
 for(const kayak of [true,false]){
  const sea=(x,z)=>.04*x-.08*z+.2;
  const a=hullMotion({},sea,2,1,0,0,.05,1,kayak);
  near(a.y,.2);near(a.pitch,Math.atan(.08));near(a.roll,Math.atan(.04));
  const b=hullMotion({},sea,2,1,Math.PI,0,.05,1,kayak);
  near(b.y,.2);near(b.pitch,-a.pitch);near(b.roll,-a.roll);
 }
});
test('bow impact needs forward motion and rising water, resets on travel',()=>{
 const a={},step=(x,t,v)=>hullMotion(a,(x,z,t)=>t*2,x,0,0,t,.05,v,false);
 near(step(0,0,1).impact,0);near(step(0,.05,0).impact,0);
 assert(step(0,.1,1).impact>.5);near(step(10,1,1).impact,0);
 near(hullMotion({},()=>1,0,0,0,1,.05,1,true).impact,0);
});
test('hull filtering is consistent across frame rates',()=>{
 function settle(fps){
  const a=hullMotion({},()=>0,0,0,0,0,1/fps,0,true);
  for(let i=0;i<fps/2;i++)hullMotion(a,(x,z)=>.4+.1*x-.08*z,0,0,0,i/fps,1/fps,0,true);
  return a;
 }
 for(const k of ['y','pitch','roll'])near(settle(30)[k],settle(120)[k]);
});
test('habitat, weather and submersion gate sound sources',()=>{
 const mix=(loc,period='day',rain=0,uw=false)=>outdoorMix(loc,.7,period,rain,.1,uw,false);
 assert.equal(mix('lake').cic,1);assert.equal(mix('lake','night').crk,1);
 assert.equal(mix('lake','day',.6).cic,0);assert.equal(mix('ice').lap,0);
 for(const l of ['ice','sea']){assert.equal(mix(l).cic,0);assert.equal(mix(l,'night').crk,0);}
 const underwater=mix('lake','night',0,true);
 assert(underwater.underwater&&underwater.wind<mix('lake').wind);near(underwater.crk,0);
});
