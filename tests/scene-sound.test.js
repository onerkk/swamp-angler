'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,mix}=require('../src/scene-sound.js');
const fs=require('node:fs'),path=require('node:path');
const tick=()=>new Promise(r=>setImmediate(r));
function harness(enabled=true,hold=false){
  const sources=[],bus={},outside={},requests=[],pending=[];
  const node=()=>({connect(target){this.link=target;},disconnect(){this.link=null;}});
  const document={hidden:false,addEventListener(name,cb){this[name]=cb;}};
  const ctx={currentTime:1,
    createBufferSource(){return {...node(),playbackRate:{value:1},start(){sources.push(this);},stop(t){this.stopAt=t;}};},
    createGain(){return {...node(),gain:{value:0,setTargetAtTime(v){this.value=v;}}};},
    createStereoPanner(){return {...node(),pan:{value:0}};},
    decodeAudioData:async id=>({id,length:36000,duration:1.5,numberOfChannels:1})};
  const scene=create({document,fetch:async url=>{
    const id=url.split('/').pop().split('.')[0];requests.push(id);
    if(hold)await new Promise(done=>pending.push(done));
    return {ok:true,arrayBuffer:async()=>id};
  }});
  scene.attach(ctx,bus,()=>enabled,outside);
  return {scene,ctx,sources,bus,outside,requests,pending,document,
    change(on){enabled=on;scene.sync();},
    async go(...args){ctx.currentTime+=.5;scene.update(...args);await tick();ctx.currentTime+=.5;scene.update(...args);await tick();}};
}
test('field recordings follow daylight, open water, weather and immersion',()=>{
  const lake=mix('lake','dawn',0,.3,true,false),dark=mix('lake','night',0,.3,true,false);
  assert.ok(lake.birds>0&&lake.crickets===0&&dark.birds===0&&dark.crickets>0);
  assert.equal(mix('lake','dawn',.9,.3,true,false).birds,0);
  assert.equal(mix('lake','dusk',0,.3,true,true).crickets,0);
  assert.equal(mix('sea','day',0,.3,false,false).birds,0);
  assert.ok(mix('sea','day',0,.9,false,false).lapping>lake.lapping);
  assert.equal(mix('ice','day',1,.7,false,false).lapping,0);
});
test('lake loops fade when entering cabin and the door bypasses the underwater filter',async()=>{
  const r=harness();await r.go('lake','day',0,.3,true,false);
  const water=r.sources.find(s=>s.buffer.id==='lapping');
  assert.ok(water.loop);assert.equal(water.link.link,r.outside);
  r.scene.indoor(true);assert.ok(water.stopAt);assert.equal(water.link.gain.value,0);
  assert.equal(r.sources.at(-1).buffer.id,'door');assert.equal(r.sources.at(-1).link.link,r.bus);
  await tick();r.scene.indoor(false);assert.equal(r.sources.at(-1).buffer.id,'depart');
  assert.equal(r.requests.filter(id=>id==='lapping').length,1);
});
test('storm starts and stops with the flashback, cancelled cues do not leak into gameplay',async()=>{
  const r=harness();r.scene.shot(false,20.2,true);
  await r.go('lake','day',0,0,true,false);
  assert.ok(r.scene.rain());assert.ok(r.scene.play('thunder'));
  const thunder=r.sources.at(-1);assert.equal(thunder.buffer.id,'thunder');
  r.scene.endFilm();assert.ok(thunder.stopAt);assert.ok(!r.scene.rain());
  const slow=harness(true,true);slow.scene.play('leaf');await tick();slow.scene.endFilm();
  slow.pending.forEach(done=>done());await tick();assert.equal(slow.sources.length,0);
});
test('sound off, hidden and paddle fallback are safe, alternating blades pan in opposite directions',async()=>{
  const r=harness(false);await r.go('lake','day',0,.3,true,false);
  assert.equal(r.requests.length,0);r.change(true);
  assert.equal(r.scene.play('paddle'),false);
  r.scene.warm('paddle2');await tick();
  for(const pan of [-.45,.45]){
    r.ctx.currentTime+=.5;assert.ok(r.scene.play('paddle',1,pan));
    assert.equal(r.sources.at(-1).link.link.pan.value,pan);
  }
  r.document.hidden=true;r.document.visibilitychange();assert.ok(r.sources.at(-1).stopAt);
  assert.equal(r.scene.play('latch'),false);
});
test('all ambient and prop assets are available as small MP3 files',()=>{
  const dir=path.resolve(__dirname,'../sfx/scene');
  const names='birds crickets depart door frog1 frog2 journal lapping latch leaf1 leaf2 leaf3 lid light paddle1 paddle2 rain rocker shut surge1 surge2 thunder timber'.split(' ');
  for(const key of names){
    const file=fs.readFileSync(path.join(dir,key+'.mp3'));
    assert.ok(file.length>1200&&file.length<180000,key);assert.equal(file.toString('ascii',0,3),'ID3');
  }
});
