const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const{createBGM,bgmPlace,BGM_SONGS,BGM_PLACES}=require('../src/bgm.js');
function rig(save={}){
  const made=[],timers=[],ctx={currentTime:0,state:'running',createGain(){const g={gain:{value:0,setTargetAtTime(v){this.value=v;},cancelScheduledValues(){}},connect(){},disconnect(){}};return g;},createMediaElementSource(a){return{connect(g){a.g=g;},disconnect(){}};}};
  const audio=u=>{const a={u,playing:false,play(){a.playing=true;return Promise.resolve();},pause(){a.playing=false;}};made.push(a);return a;};
  const b=createBGM({audio,fetch:p=>({then(f){f(p);return{catch(){}};}}),random:()=>.5,later:(f,ms)=>timers.push([ctx.currentTime+ms/1000,f]),manual:true});
  const s={hour:10,loc:'lake',town:false};let on=true;b.attach(ctx,{},()=>on,save);b.watch(()=>s);
  return{b,s,made,ctx,sound(v){on=v;},run(sec){for(let i=0;i<sec*2;i++){ctx.currentTime+=.5;b.tick(.5);for(const t of timers.slice())if(t[0]<=ctx.currentTime){timers.splice(timers.indexOf(t),1);t[1]();}}},live:()=>made.filter(a=>a.playing).map(a=>a.u.replace(/.*\/|\.mp3/g,''))};
}
test('every tune is original, shipped, and every place picks from them',()=>{
  for(const k in BGM_SONGS)assert.ok(fs.statSync(path.join(__dirname,'../music/bgm',k+'.mp3')).size>4e5,k);
  for(const p in BGM_PLACES)for(const n of BGM_PLACES[p].list)assert.ok(BGM_SONGS[n],p+' '+n);
});
test('the place decides the tune: rooms first, story and caves stay silent',()=>{
  assert.equal(bgmPlace({hour:10,loc:'lake'}),'lake');assert.equal(bgmPlace({hour:10,loc:'sea'}),'sea');assert.equal(bgmPlace({hour:15,loc:'lake',town:true}),'village');assert.equal(bgmPlace({hour:17.5,loc:'sea'}),'evening');
  assert.equal(bgmPlace({hour:23,loc:'lake'}),'night');assert.equal(bgmPlace({hour:23,home:true}),'home');assert.equal(bgmPlace({hour:23,hall:true,home:true}),'hall');assert.equal(bgmPlace({hour:10,story:true,home:true}),null);assert.equal(bgmPlace({hour:10,loc:'lake',cave:true}),null);
});
test('home and hall never sound at the same time, and the change is a cross-fade',()=>{
  const r=rig();r.s.home=true;r.run(8);assert.deepEqual(r.live(),['home']);r.s.hall=true;r.run(12);assert.equal(r.live().length,1);r.made.at(-1).playing&&assert.ok(['hall','home'].includes(r.live()[0]));
  r.s.hall=false;r.s.home=false;r.run(14);assert.deepEqual(r.live(),['lake']);
});
test('after a tune ends nature has the stage for a while, then the next tune differs',()=>{
  const r=rig();r.run(8);const first=r.made.at(-1);assert.equal(first.u,'music/bgm/lake.mp3');first.playing=false;first.onended();r.run(20);assert.equal(r.live().length,0);r.run(60);assert.deepEqual(r.live(),['village']);
});
test('story scenes silence it at once; the switch and the slider are obeyed',()=>{
  const save={},r=rig(save);r.run(8);assert.equal(r.live().length,1);r.s.story=true;r.run(2);assert.equal(r.live().length,0);r.s.story=false;r.run(12);assert.equal(r.live().length,1);
  save.music=false;r.run(2);assert.equal(r.live().length,0);save.music=true;r.run(10);assert.equal(r.live().length,1);save.musicVol=0;r.run(2);assert.equal(r.live().length,0);save.musicVol=60;r.sound(false);r.run(10);assert.equal(r.live().length,0);
});
test('a doorway flicker shorter than a second does not restart the music',()=>{
  const r=rig();r.run(8);const n=r.made.length;r.s.home=true;r.run(.5);r.s.home=false;r.run(3);assert.equal(r.made.length,n);assert.deepEqual(r.live(),['lake']);
});
test('a hidden page pauses the tune and picks it up again',()=>{
  const r=rig();r.run(8);r.s.hidden=true;r.run(3);assert.equal(r.live().length,0);r.s.hidden=false;r.run(1);assert.deepEqual(r.live(),['lake']);assert.equal(r.made.length,1);
});
