const test=require('node:test'),assert=require('node:assert/strict');
const {create,cues}=require('../src/fish-foley.js');
const rows=new Map(Object.entries(cues).map(([name,[t]])=>[t,name]));
function rig({enabled=true,ok=true}={}){
  const starts=[],requests=[],doc={hidden:false};
  const audio=create({document:doc,fetch:async path=>{
    requests.push(path);return {ok,arrayBuffer:async()=>new ArrayBuffer(16)};
  }});
  const bus={};
  function node(){
    return {connect(next){this.next=next;},disconnect(){this.disconnected=true;}};
  }
  const ctx={currentTime:0,decodeAudioData:async()=>({duration:19.8}),
    createGain(){return {...node(),gain:{value:0}};},
    createStereoPanner(){return {...node(),pan:{value:0}};},
    createBufferSource(){
      return {...node(),playbackRate:{value:1},start(when,offset,duration){
        const id=rows.get(offset);
        assert.equal(cues[id][1],duration);
        assert.equal(this.next.next?.next||this.next.next,bus);
        starts.push({src:this,id,when,gain:this.next.gain.value,rate:this.playbackRate.value,pan:this.next.next.pan?.value||0});
      },stop(){this.stopped=true;}};
    }
  };
  const game={state:'fight',fd:{L:.4,sp:{rar:0}},f:{theta:.7,T:.8,depth:.45,jumpT:0,d:3}};
  const active=audio.attach(ctx,bus,()=>enabled);
  return {game,starts,requests,ctx,doc,audio,active,enable(){enabled=true;},restore(){ok=true;}};
}
test('one compact bank, no empty cue, same asset for all devices',async()=>{
  let end=0;
  for(const [at,len] of Object.values(cues)){assert.equal(Math.round(at*10),Math.round(end*10));assert.ok(len>0);end=at+len;}
  assert.equal(end,19.8);
  const size=require('node:fs').statSync(require.resolve('../sfx/fish/reeds.mp3')).size;
  assert.ok(size>220000&&size<260000);
  const r=rig();await Promise.all([r.active,r.audio.warm(),r.audio.warm()]);
  assert.deepEqual(r.requests,['sfx/fish/reeds.mp3?v=1']);
});
test('quiet water stays quiet on a dive, in ice, and while airborne',async()=>{
  const {active,audio,starts,game}=rig();await active;
  game.f.depth=1;audio.play('churn',game);game.f.depth=.4;
  game.loc='ice';audio.play('surface',game);game.loc='lake';
  game.f.jumpT=.23;audio.play('churn',game);
  assert.equal(starts.length,0);game.f.jumpT=0;
  audio.play('surface',game);audio.play('churn',game);assert.deepEqual(starts.map(x=>x.id),['tail']);
});
test('surface localization follows the view, distance and fish length control energy and timbre',async()=>{
  const {active,audio,starts,game,ctx}=rig();await active;
  game.f.d=17;game.fd.L=.12;audio.play('surface',game);
  ctx.currentTime+=.5;game.f.d=2;game.yaw=1.2;game.fd.L=2.1;audio.play('surface',game);
  assert.ok(starts[0].pan<0&&starts[1].pan>0);
  assert.ok(starts[0].gain<starts[1].gain&&starts[0].rate>starts[1].rate);
});
test('tension impulses are rate-limited and music has a reserved source',async()=>{
  const {active,audio,starts,game,ctx}=rig();await active;
  for(let i=0;i<140;i++)audio.play('click',game,4500);
  assert.equal(starts.length,1);
  for(let i=0;i<30;i++)audio.play('net',game);
  assert.equal(starts.length,11);
  audio.play('success',game,'record');audio.play('success',game,'new');
  assert.equal(starts.length,12);assert.equal(starts.at(-1).id,'great');
  for(const take of starts)take.src.onended();
  ctx.currentTime+=2;audio.play('success',game,'new');assert.equal(starts.at(-1).id,'spark');
  for(let i=0;i<2;i++){ctx.currentTime+=2;audio.play('success',game,'caught');}
  assert.notEqual(starts.at(-2).id,starts.at(-1).id);
});
test('wet objects drain, but souvenirs and the mermaid do not flop like fish',async()=>{
  const {active,audio,starts,game}=rig();await active;
  game.fd.item={};audio.play('fin',game);delete game.fd.item;
  game.fd.sp.special='mermaid';audio.play('fin',game);delete game.fd.sp.special;
  assert.equal(starts.length,0);audio.play('fin',game);
  assert.equal(starts.length,2);assert.notEqual(starts[0].id,starts[1].id);
  audio.play('release',game);assert.deepEqual(starts.slice(2).map(x=>x.id),['dive','tail','bubble']);
});
test('muting stops pending tails and network failures keep legacy fallback available',async()=>{
  const r=rig({enabled:false,ok:false});assert.equal(r.requests.length,0);
  r.enable();await r.audio.warm();
  assert.equal(r.audio.play('bite',r.game),false);
  assert.equal(r.requests.length,1);
  r.restore();r.ctx.currentTime=25;await r.audio.warm();
  r.doc.hidden=true;r.audio.play('cast',r.game);assert.equal(r.starts.length,0);
  r.doc.hidden=false;r.audio.play('cast',r.game);r.audio.stop();
  assert.equal(r.starts.length,2);assert.ok(r.starts.every(x=>x.src.stopped));
});
