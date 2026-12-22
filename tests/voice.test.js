'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const create=require('../src/voice.js');
const script=require('../src/voice-script.js'),fish=require('../src/catch-voice.js').lines;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const gain=()=>({gain:{value:1,cancelScheduledValues(){},setTargetAtTime(value){this.value=value;}},
  connect(target){this.target=target;},disconnect(){this.target=null;}});
function rig(){
  const output=gain(),world=gain(),music=gain(),settings={},requests=[],sources=[],errors=[];
  const pcm=new Float32Array(24000);pcm.fill(.16,0,12000);
  const buffer={duration:1,length:pcm.length,numberOfChannels:1,sampleRate:24000,getChannelData:()=>pcm};
  const ctx={currentTime:5,createGain:gain,decodeAudioData:async()=>buffer,
    createBufferSource(){
      const src={...gain(),playbackRate:{value:1},start(t){this.startTime=t;},stop(t){this.stopTime=t;}};
      sources.push(src);return src;
    }};
  const document={hidden:false};
  const env={script,document,performance:{now:()=>ctx.currentTime*1000},unavailable:g=>errors.push(g),
    fetch:url=>new Promise(resolve=>requests.push({url,finish(ok=true){resolve({ok,arrayBuffer:async()=>new ArrayBuffer(4)});}}))};
  const player=create(env);
  player.attach(ctx,output,world,music,settings,()=>settings.sound!==false);
  return {player,ctx,document,world,music,settings,requests,sources,errors};
}
test('each voice has its own versioned, nonempty MP3 matching the deployment manifest',()=>{
  const root=path.resolve(__dirname,'..'),manifest=require('../assets.json'),records=[...script.all,...fish];
  const files=records.map(x=>'voices/'+x.id+'.mp3').sort();
  assert.equal(files.length,new Set(files).size);
  assert.deepEqual(files,Object.keys(manifest).filter(k=>k.startsWith('voices/')&&k.endsWith('.mp3')).sort());
  for(const f of files){
    const bytes=fs.readFileSync(path.join(root,f));
    assert.ok(bytes.length>1800&&bytes.toString('ascii',0,3)==='ID3',f);
    assert.equal(crypto.createHash('md5').update(bytes).digest('hex').slice(0,12),manifest[f],f);
  }
});
test('warm, start, mouth envelope, live gain, ducking and recovery use the same audio clock',async()=>{
  const {player:p,ctx,world,music,settings,requests,sources}=rig();
  p.warm(['mer-1','mer-1']);assert.ok(p.say('mer-1','mer',2,.2));
  await tick();assert.equal(requests.length,1);assert.match(requests[0].url,/^voices\/mer-1\.mp3/);
  requests[0].finish();await tick();
  const src=sources[0];assert.equal(src.startTime,5.2);assert.equal(p.mouth('mermaid'),0);
  assert.equal(p.mouth('king'),null);
  assert.equal(music.gain.value,.31);assert.equal(world.gain.value,.61);
  ctx.currentTime+=.4;assert.ok(p.mouth('mermaid')>.4);
  ctx.currentTime+=.6;assert.equal(p.mouth('mermaid'),0);
  settings.voiceVol=43;p.update();assert.equal(src.target.target.gain.value,.43);
  src.onended();assert.equal(p.current(),null);assert.equal(music.gain.value,1);assert.equal(world.gain.value,1);
  p.say('mer-1','mer');await tick();assert.equal(requests.length,1);
});
test('late fetch after skip, fast next catch, and old end events never replay or unmute a newer line',async()=>{
  const {player:p,requests,sources,music}=rig();
  p.say('ending-1','film');p.stop('film');
  p.say(fish[0],'fish');p.say(fish[1],'fish');
  await tick();requests[2].finish();requests[1].finish();requests[0].finish();await tick();
  assert.equal(sources.length,1);assert.equal(p.current(),fish[1].id);
  assert.equal(p.say(fish.at(-1),'release'),false);
  p.say('ending-1','film');await tick();assert.ok(sources[0].stopTime);
  sources[0].onended();assert.equal(music.gain.value,.31);
  assert.equal(p.say(fish[2],'fish'),false);
  p.stop('fish');assert.equal(p.current(),'ending-1');
  p.stop();assert.equal(music.gain.value,1);
});
test('mute, hidden page, zero volume, short remaining time and failed fetch never block play',async()=>{
  const {player:p,settings,document,requests,sources,ctx,errors}=rig();
  settings.voiceCatch=false;assert.equal(p.say(fish[0],'fish'),false);assert.equal(p.say(fish.at(-1),'release'),false);
  settings.sound=false;p.warm(['intro-0']);assert.equal(p.say('intro-0','intro'),false);settings.sound=true;
  settings.voiceVol=0;assert.equal(p.say('intro-0','intro'),false);settings.voiceVol=80;
  p.say('intro-0','intro',1.8);await tick();assert.equal(requests.length,1);
  ctx.currentTime+=1;requests[0].finish();await tick();assert.equal(p.current(),null);
  p.say('mer-1','try');await tick();requests[1].finish(false);await tick();assert.deepEqual(errors,['try']);
  p.say('mer-1','try');await tick();document.hidden=true;requests[2].finish();await tick();
  assert.equal(sources.length,0);document.hidden=false;
  p.say('mer-1','try');await tick();assert.equal(sources.length,1);
  settings.voice=false;p.update();assert.equal(p.current(),null);assert.ok(sources[0].stopTime);
});
test('first intro prime downloads only once, defers decode to the user gesture, and never autoplays',async()=>{
  const fetches=[],decoded=[],ctx={createGain:gain,decodeAudioData:async a=>{decoded.push(a);return {length:3,numberOfChannels:1};}};
  const p=create({script,fetch:async url=>{fetches.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(10)};}});
  p.primeIntro();p.primeIntro();await tick();
  assert.equal(decoded.length,0);assert.equal(fetches.length,1);assert.equal(p.available(),false);
  p.attach(ctx,gain(),gain(),gain(),{},()=>true);
  p.warm(['intro-0']);await tick();assert.equal(decoded.length,1);assert.equal(fetches.length,1);
  assert.equal(p.current(),null);
});
