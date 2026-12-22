const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync(require.resolve('../src/score.js'),'utf8');

function audio(){
  const requests=[],voices=[],window={};
  const ctx={
    currentTime:0,
    createGain:()=>({gain:{cancelScheduledValues(){},setTargetAtTime(){}},connect(){},disconnect(){}}),
    createBufferSource:()=>({
      connect(){},disconnect(){},start(at,offset){voices.push(Object.assign(this,{at,offset}));},
      stop(at){this.stopped=at;}
    }),
    decodeAudioData:async file=>({file,duration:50})
  };
  function fetch(url,{signal}){
    const name=url.match(/^music\/(\w+)\.mp3/)[1];
    return new Promise(resolve=>requests.push({name,signal,
      deliver:()=>resolve({ok:true,arrayBuffer:async()=>name}),
      fail:()=>resolve({ok:false,status:404})}));
  }
  const control={on:true};
  vm.runInNewContext(script,{window,fetch,AbortController,console:{warn(){}}});
  const score=window.MoonScore;
  score.attach(ctx,{},()=>control.on);
  return {ctx,requests,voices,score,control,wait:()=>new Promise(r=>setImmediate(r))};
}

test('score starts at the current shot, preloads just the next movement and fades on skip',async()=>{
  const {ctx,requests,voices,score,wait}=audio();
  score.sync('ending',3,0);
  assert.deepEqual(requests.map(r=>r.name),['breach']);
  requests[0].deliver();await wait();
  score.sync('ending',4,8.6);
  assert.deepEqual(requests.map(r=>r.name),['breach']);
  assert.equal(voices[0].offset,20.6);
  ctx.currentTime=3;
  score.sync('ending',4,11.6);
  assert.equal(voices.length,1);
  assert.equal(requests[1].name,'current');
  requests[1].deliver();await wait();
  ctx.currentTime=6.4;
  score.sync('ending',5,0);
  assert.equal(voices[1].buffer.file,'current');
  assert.ok(voices[0].stopped>ctx.currentTime);
  score.stop();
  assert.ok(voices[1].stopped-ctx.currentTime<.3);
});

test('mute suppresses fetching, late data and failed loads cannot restart an old track',async()=>{
  const {requests,voices,score,control,wait}=audio();
  control.on=false;
  score.sync('intro',0,0);
  assert.equal(requests.length,0);
  control.on=true;
  score.sync('intro',1,0);
  score.stop();
  assert.ok(requests[0].signal.aborted);
  score.sync('intro',1,0);
  requests[0].deliver();await wait();
  score.sync('intro',1,1);
  assert.equal(voices.length,0);
  requests[1].deliver();await wait();
  score.sync('intro',1,1);
  assert.equal(voices[0].offset,4.7);
  control.on=false;
  score.sync('intro',1,2);
  assert.ok(voices[0].stopped);
  control.on=true;
  score.sync('invite',1,0);
  requests.at(-1).fail();await wait();
  for(let i=0;i<60;i++)score.sync('invite',1,i/60);
  assert.equal(requests.length,3);
  assert.equal(voices.length,1);
});

test('a held letter uses the natural recording tail, not a repeated fragment',async()=>{
  const {ctx,requests,voices,score,wait}=audio();
  score.sync('ending',20,0);
  requests[0].deliver();await wait();
  score.sync('ending',20,.1);
  for(let i=0;i<=27;i++){
    ctx.currentTime=i;
    score.sync('ending',20,Math.min(10.6,i+.1));
    if(i===25)voices[0].onended();
  }
  assert.equal(voices.length,1);
  assert.equal(voices[0].buffer.file,'letter');
  assert.deepEqual(requests.map(r=>r.name),['letter','home']);
});

test('all 15 score recordings cover their full cut at the authored 112 kbps',()=>{
  const files={prologue:25.8,title:6,king:24,breach:27,current:40,memory:48,storm:34,
    pardon:17,reunion:25,scale:27,dawn:23,letter:27,home:29,credits:30,invitation:35.8};
  for(const [name,d] of Object.entries(files)){
    const size=fs.statSync(require.resolve('../music/'+name+'.mp3')).size;
    assert.ok(size>=14000*d&&size<14000*(d+1.5),name);
  }
});

test('a transient outage retries once while playing and never polls after stop',async()=>{
  const {ctx,requests,voices,score,wait}=audio();
  score.sync('ending',11,0);
  requests[0].fail();await wait();
  ctx.currentTime=1.4;
  score.sync('ending',11,1.4);
  assert.equal(requests.length,1);
  ctx.currentTime=2.55;
  score.sync('ending',11,2.55);
  assert.equal(requests.length,2);
  requests[1].deliver();await wait();
  score.sync('ending',11,2.6);
  assert.equal(voices[0].offset,2.6);
  ctx.currentTime=3.25;
  score.sync('ending',11,2.8);
  assert.equal(voices.length,1);
  score.stop();
  assert.ok(voices[0].stopped);
});
