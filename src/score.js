/* 《潮汐的信》｜原創配樂。所有樂器、環境音與混響都已離線混音，手機只解碼正在播放與即將接上的段落。 */
window.MoonScore=(()=>{
  'use strict';
  // Each row is one continuous recording. Numbers are shot lengths from the
  // scene clock, not timers. Held titles and handwriting have their own tails.
  const movements={
    intro:[['prologue',3.7,5.4,4.55,3.9,3.65,4.6]],
    invite:[['title',5],['invitation',10.5,10,8.5,6.8]],
    ending:[
      ['title',6],['king',13,11],['breach',12,15],['current',11,13,16],
      ['memory',15,15,18],['storm',11,11,12],['pardon',17],
      ['reunion',25],['scale',12,15],['dawn',14,9],['letter',12],
      ['home',12,17],['credits',30]
    ]
  };
  const sheets={};
  for(const [sequence,rows] of Object.entries(movements)){
    const sheet=sheets[sequence]=[];
    rows.forEach(([name,...lengths],index)=>{
      const end=lengths.reduce((a,b)=>a+b,0), next=rows[index+1]?.[0];
      let offset=0;
      for(const length of lengths){
        sheet.push({name,next,offset,end});
        offset+=length;
      }
    });
  }
  let ctx=null,output=null,enabled=null,voice=null,scene=null,position=0,ended=false;
  const clips=new Map();
  function retire(duration){
    if(!voice)return;
    const {source,gain}=voice;
    voice=null;
    const now=ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,duration/5);
    source.stop(now+duration);
  }
  function discardExcept(name,next){
    for(const [key,entry] of clips){
      if(key===name||key===next)continue;
      clips.delete(key);
      entry.controller?.abort();
    }
  }
  function stop(){
    retire(.23);
    discardExcept();
    scene=null;
    ended=false;
  }
  function attach(audioContext,bus,isEnabled){
    stop();
    ctx=audioContext;
    output=bus;
    enabled=isEnabled;
  }
  function start(buffer){
    if(position>=buffer.duration-.02){ended=true;return;}
    const now=ctx.currentTime;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer;
    source.connect(gain);
    gain.connect(output);
    gain.gain.value=0;
    gain.gain.setTargetAtTime(1,now,.038);
    source.onended=()=>{
      source.disconnect();
      gain.disconnect();
      if(voice?.source===source){voice=null;ended=true;}
    };
    source.start(now,position);
    voice={source,gain,zero:now-position,started:now};
  }
  function request(name){
    const old=clips.get(name);
    if(old&&(!old.retryAt||ctx.currentTime<old.retryAt))return;
    const entry={controller:new AbortController()};
    clips.set(name,entry);
    const engine=ctx;
    // A late decode must not start an old cue after skip, mute or replay.
    fetch('music/'+name+'.mp3?v=moon1',{
      signal:entry.controller.signal,
      priority:name===scene.name?'high':'auto'
    })
      .then(response=>{
        if(!response.ok)throw Error('HTTP '+response.status);
        return response.arrayBuffer();
      })
      .then(bytes=>clips.get(name)===entry?engine.decodeAudioData(bytes):null)
      .then(buffer=>{
        if(!buffer||clips.get(name)!==entry)return;
        entry.buffer=buffer;
        entry.controller=null;
      })
      .catch(error=>{
        if(error.name==='AbortError'||clips.get(name)!==entry)return;
        // One delayed retry per cue. Never retry from a timer after leaving.
        if(!old)entry.retryAt=ctx.currentTime+2.5;
        else console.warn('Score unavailable',name,error.message);
      });
  }
  function sync(sequence,index,seconds){
    if(!ctx)return;
    const shot=sheets[sequence]?.[index];
    if(!shot||!enabled()){
      if(scene)stop();
      return;
    }
    const {name,offset,next,end}=shot;
    if(scene?.name!==name){
      retire(.72);
      discardExcept(name,next);
      ended=false;
    }
    scene=shot;
    position=offset+seconds;
    // The handwriting and titles can wait for assets / text. Never restart
    // their sustained note when the director holds the final frame.
    const freeTail=name==='letter'||name==='title';
    if(next&&position>=end-4.5)request(next);
    if(ended)return;
    if(voice){
      const drift=ctx.currentTime-voice.zero-position;
      if(freeTail||Math.abs(drift)<.38)return;
      // If frames are scarce, avoid chopping the melody into repeated notes.
      if(ctx.currentTime-voice.started<2.5&&Math.abs(drift)<2.5)return;
      retire(.13);
    }
    const clip=clips.get(name);
    if(!clip||clip.retryAt)request(name);
    else if(clip.buffer)start(clip.buffer);
  }
  return {attach,sync,stop,playing:()=>!!scene};
})();
