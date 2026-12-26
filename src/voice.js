// All speech is local to this release. No microphone, network TTS, or
// scheduling a chain of timers against a differently paced cutscene.
(function(){
'use strict';
function createVoicePlayer(env){
  let ctx,voice,world,score,save,master,active=null;
  const store=new Map(),priorities={bay:0,talk:1,fish:1,release:1,mer:2,gift:2,ledger:2,chapter:3,page:3,try:3,lantern:3,intro:4,film:4};
  let bytes=0,clearAt=0;
  const cap=14*1024*1024;
  const now=()=>env.performance.now()/1000;
  const volume=()=>Number.isFinite(save?.voiceVol)?Math.min(1,Math.max(0,save.voiceVol/100)):.88;
  const allowed=()=>!!ctx&&master()&&save.voice!==false&&volume()>0&&!env.document?.hidden;
  const notify=()=>env.onChange?.(active?.line.id||null);
  function attach(audio,output,effects,music,settings,on){
    stop();ctx=audio;world=effects;score=music;save=settings;master=on;
    clearAt=0;
    voice=ctx.createGain();voice.gain.value=volume();voice.connect(output);
    // Decode the primed take as soon as audio unlocks, before staging the intro.
    if(first)warm(['intro-0']);
  }
  function move(gain,n,tc){
    gain.cancelScheduledValues(ctx.currentTime);gain.setTargetAtTime(n,ctx.currentTime,tc);
  }
  function lower(yes){
    move(score.gain,yes?.31:1,yes?.055:.21);
    move(world.gain,yes?.61:1,yes?.04:.16);
  }
  function stop(group){
    const job=active;
    if(group==='try'&&job?.preview){job.preview=null;notify();return;}
    if(!job||group&&group!==job.group)return;
    active=null;
    if(job.source){
      move(job.gain.gain,0,.009);
      clearAt=ctx.currentTime+.045;
      try{job.source.stop(clearAt);}catch(_){}
      lower(false);
    }
    notify();
  }
  function update(){
    if(!allowed())stop();
    if(ctx)move(voice.gain,volume(),.022);
  }
  function prune(){
    for(const [id,entry] of store){
      if(bytes<=cap&&store.size<=26)break;
      if(id===active?.line.id||entry.pending)continue;
      bytes-=entry.bytes;store.delete(id);
    }
  }
  // The first subtitle starts on the same frame as the start gesture.
  // Fetch just its compressed take while waiting. Decode after audio unlock.
  let first=null;
  function download(id){
    const guard=new AbortController(),timer=setTimeout(()=>guard.abort(),9000);
    return Promise.resolve().then(()=>env.fetch('voices/'+id+'.mp3?v=cast5',{signal:guard.signal}))
      .then(res=>{if(!res.ok)throw Error('no clip');return res.arrayBuffer();})
      .finally(()=>clearTimeout(timer));
  }
  function primeIntro(){
    if(!ctx&&!first&&!env.document?.hidden){
      first=download('intro-0').catch(()=>{first=null;return null;});
    }
  }
  function load(line){
    const id=line.id;
    const found=store.get(id);
    if(found){store.delete(id);store.set(id,found);return found.pending||Promise.resolve(found.buffer);}
    const entry={pending:null,bytes:0};
    store.set(id,entry);
    const primed=id==='intro-0'&&first;
    if(primed)first=null;
    entry.pending=(primed?primed.then(data=>data||download(id)):download(id))
      .then(data=>ctx.decodeAudioData(data))
      .then(buffer=>{
        if(!buffer?.length)throw Error('empty clip');
        entry.buffer=buffer;entry.pending=null;
        bytes+=entry.bytes=buffer.length*buffer.numberOfChannels*4;
        prune();
        return buffer;
      }).catch(()=>{store.delete(id);return null;});
    return entry.pending;
  }
  function lineOf(x){
    const line=typeof x==='string'?env.script?.get(x):x;
    return line&&/^[\w-]+$/.test(line.id)?line:null;
  }
  function warm(list){
    if(!allowed())return;
    // The film supplies the current and next shot, sometimes with two letters.
    for(const x of list.slice(0,8)){
      const line=lineOf(x);
      if(line&&!store.has(line.id))load(line);
    }
  }
  function say(input,group,seconds=0,delay=0){
    const line=lineOf(input);
    if(!line||!allowed()||save.voiceCatch===false&&['fish','release'].includes(group))return false;
    // A sample tapped during a spoken bay line belongs to that one line.
    // Only its natural end can start the sample. Skips and newer scenes drop it.
    if(group==='try'&&active?.group==='bay'&&active.source&&ctx.currentTime>=active.start){
      active.preview=line;
      warm([line]);
      notify();
      return true;
    }
    if(active&&((priorities[active.preview?'try':active.group]||0)>(priorities[group]||0)||group==='release'))return false;
    stop();
    const job=active={line,group,at:now(),seconds};
    notify();
    load(line).then(buffer=>{
      // Revoked by a tap, a skipped scene, a new catch or a visibility change.
      if(active!==job)return;
      if(!allowed()||!buffer){stop();if(!buffer)env.unavailable?.(group);return;}
      const age=now()-job.at,wait=Math.max(0,delay-age,clearAt-ctx.currentTime);
      const room=seconds>0?seconds-age-wait:Infinity;
      // Preserve the actor's pitch. Allow a short trailing breath to cross
      // the cue boundary, but never squeeze a late line into the next shot.
      const cinematic=group==='intro'||group==='film';
      if(room<=0||buffer.duration>room+.09||age>5||(cinematic&&age-delay>.5)){stop();return;}
      const src=ctx.createBufferSource(),trim=ctx.createGain();
      src.buffer=buffer;
      job.source=src;job.gain=trim;job.start=ctx.currentTime+wait;
      src.connect(trim);trim.connect(voice);
      trim.gain.value=1;lower(true);
      src.onended=()=>{
        src.disconnect();trim.disconnect();
        if(active!==job)return;
        active=null;lower(false);
        if(job.preview&&say(job.preview,'try',0,.16))return;
        notify();
      };
      src.start(job.start);
    }).catch(()=>{if(active===job)stop();});
    return true;
  }
  // RMS in a 32 ms window follows the actual take, including silences. Read
  // decoded PCM once per pose; no extra audio nodes or per-frame allocations.
  function mouth(role){
    const job=active;
    if(!job||job.line.role!==role)return null;
    if(!job.source)return 0;
    const buf=job.source.buffer,x=buf.getChannelData(0);
    const t=ctx.currentTime-job.start;
    if(t<0||t>=buf.duration)return 0;
    const a=Math.max(0,Math.floor((t-.007)*buf.sampleRate)),b=Math.min(x.length,a+Math.ceil(.032*buf.sampleRate));
    let energy=0;
    for(let i=a;i<b;i+=4)energy+=x[i]*x[i];
    return Math.min(.91,Math.max(0,3.65*Math.sqrt(energy*4/Math.max(1,b-a))-.028));
  }
  return {attach,say,warm,primeIntro,stop,update,mouth,current:()=>active?.line.id||null,
    pendingSample:()=>active?.preview?.id||null,group:()=>active?.group||null,available:allowed};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createVoicePlayer;
if(typeof window==='undefined')return;
const doc=window.document;
function paint(id){
  for(const btn of doc.querySelectorAll('[data-voice-id]')){
    const playing=btn.dataset.voiceId===id;
    btn.setAttribute('aria-pressed',playing?'true':'false');
    btn.textContent=playing?'■ 停止朗讀':'▶ 朗讀';
  }
  player.refreshPreview?.();
}
const player=createVoicePlayer({
  script:window.VoiceScript,document:doc,performance:window.performance,fetch:(...a)=>window.fetch(...a),onChange:paint,
  unavailable(group){if(group==='try'||group==='page')player.notice?.('這段語音暫時無法載入，請再試一次');}
});
player.button=id=>window.VoiceScript.get(id)?'<button type="button" class="readVoice" data-voice-id="'+id+'" aria-pressed="false">▶ 朗讀</button>':'';
doc.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-voice-id]');
  if(!b)return;
  const id=b.dataset.voiceId;
  if(player.current()===id)player.stop();
  else if(!player.say(id,'page'))player.notice?.('請先開啟音效和語音，並調高語音音量');
});
doc.addEventListener('visibilitychange',()=>{if(doc.hidden)player.stop();});
window.addEventListener('pagehide',()=>player.stop());
window.AnglerVoice=player;
})();
