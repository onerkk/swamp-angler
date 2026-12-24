/* Field recordings and prop cues. Use the game's audio clock, submix and
   spatial filter. No timer is allowed to outlive a flashback or a room. */
(function(){
'use strict';
const variants={leaf:3,paddle:2,surge:2,frog:2,w_drop:4};
// 秘境環境聲：名稱 → [音檔, 音量]。離得越近越大，由 WON 每幀給 0～1 的強度
const places={cave:['w_cave',.30],seacave:['w_seacave',.26],falls:['w_falls',.34],bergs:['w_bergs',.24],lava:['w_lava',.30],seabirds:['w_seabirds',.15],penguins:['w_penguins',.20],shore:['w_shore',.15]};
const levels={journal:.40,shut:.32,leaf:.38,door:.45,depart:.34,lid:.29,latch:.38,
  frog:.128,rocker:.23,light:.33,timber:.31,paddle:.36,surge:.31,thunder:.44,w_drop:.30,w_chest:.55,w_calve:.42};
const beds=['lapping','birds','crickets','rain',...Object.values(places).map(p=>p[0])];
const damp=(x,a,b)=>Math.max(a,Math.min(b,x));
function mix(loc,per,rain,wind,dock,submerged){
  const r=damp(rain||0,0,1),w=damp(wind||0,0,1),lake=loc==='lake',sea=loc==='sea';
  const nature=lake&&!submerged?Math.max(0,1-1.85*r):0;
  return {
    lapping:submerged ? .024:sea ? .163+w*.054:lake?(dock ? .127:.085):0,
    birds:nature*(per==='dawn' ? .077:per==='day' ? .047:per==='dusk' ? .019:0),
    crickets:nature*(per==='night' ? .045:per==='dusk' ? .036:0),
    rain:submerged||loc==='ice'?0:.15*r
  };
}
function create(env){
  let ctx,output,air,enabled,room=false,film=null,prev=null,next=0,surfAt=0,frogAt=0;
  let epoch=0,nbytes=0;
  const cache=new Map(),layers=new Map(),shots=new Set(),last={},count={};
  let place={},calveAt=0;
  function wonder(v){place=v||{};if((v?.bergs||0)>.35&&ctx&&!film&&!room){if(!calveAt)calveAt=ctx.currentTime+12+Math.random()*20;if(ctx.currentTime>calveAt){calveAt=ctx.currentTime+38+Math.random()*50;play('w_calve',.5+Math.random()*.5,Math.random()*1.4-.7);}}else calveAt=0;}
  const ok=()=>!!ctx&&enabled()&&!env.document?.hidden;
  const gain=(node,v,tc)=>node.gain.setTargetAtTime(v,ctx.currentTime,tc);
  function trim(){
    for(const [id,item] of cache){
      if(nbytes<=14*1024*1024)break;
      if(item.promise||layers.has(id)||item.requested)continue;
      cache.delete(id);nbytes-=item.size;
    }
  }
  function load(id){
    let e=cache.get(id);
    if(e){
      if(e.buf||e.promise||e.after>ctx.currentTime)return e;
      cache.delete(id);
    }
    const clock=ctx;
    e={size:0};cache.set(id,e);
    const guard=new AbortController(),timeout=setTimeout(()=>guard.abort(),9000);
    e.promise=Promise.resolve().then(()=>(env.__NET||env).fetch('sfx/scene/'+id+'.mp3?v=shore1',{signal:guard.signal}))
    .then(r=>{if(!r.ok)throw Error('sample');return r.arrayBuffer();})
    .then(raw=>clock.decodeAudioData(raw)).then(buf=>{
      if(!buf?.length||ctx!==clock)throw Error('empty');
      e.buf=buf;nbytes+=e.size=buf.length*buf.numberOfChannels*4;
      return buf;
    }).catch(()=>{e.after=clock.currentTime+40;return null;})
      .finally(()=>{clearTimeout(timeout);e.promise=null;trim();});
    return e;
  }
  function warm(...ids){if(ok())ids.forEach(load);}
  function sound(buf,bus,loop,level,rate,pan){
    const src=ctx.createBufferSource(),vol=ctx.createGain();
    src.buffer=buf;src.loop=loop;src.playbackRate.value=rate;
    vol.gain.value=level;src.connect(vol);
    const node={src,vol};let p;
    if(pan&&ctx.createStereoPanner){
      p=ctx.createStereoPanner();p.pan.value=pan;vol.connect(p);p.connect(bus);
    }else vol.connect(bus);
    src.onended=()=>{src.disconnect();vol.disconnect();p?.disconnect();shots.delete(node);};
    src.start(ctx.currentTime,loop?buf.duration*Math.random():0);
    return node;
  }
  function stop(node,tc=.045){
    gain(node.vol,0,tc);
    try{node.src.stop(ctx.currentTime+tc*5);}catch(_){}
  }
  function clearShots(){
    epoch++;
    for(const s of shots)stop(s);
  }
  function play(type,strength=1,pan=0){
    if(!ok()||!Object.prototype.hasOwnProperty.call(levels,type))return false;
    const at=ctx.currentTime,delay=type==='paddle' ? .24:type==='thunder'?2:.088;
    if(at-(last[type]??-5)<delay)return true;
    last[type]=at;
    const i=count[type]=((count[type]||0)%(variants[type]||1))+1;
    const id=variants[type]?type+i:type;
    const task=load(id),token=epoch;
    const fire=buf=>{
      if(!buf||!ok()||token!==epoch||shots.size>=8||ctx.currentTime-at>.38)return;
      const bus=type==='frog'||type==='paddle'||type==='surge'?air:output;
      const rate=type==='thunder' ? .88+Math.random()*.13:.93+Math.random()*.13;
      const v=levels[type]*strength*(.91+.13*Math.random());
      shots.add(sound(buf,bus,false,v,rate,damp(pan,-.88,.88)));
    };
    if(task.buf){fire(task.buf);return true;}
    // The first paddle has an existing procedural fallback. Do not double it.
    if(type==='paddle')return false;
    task.promise?.then(fire).catch(()=>{});
    return !!task.promise;
  }
  function blend(values){
    for(const id of beds){
      const target=values?.[id]||0;
      let node=layers.get(id);
      if(target<.002){
        if(cache.has(id))cache.get(id).requested=false;
        if(node){stop(node,.33);layers.delete(id);}
        continue;
      }
      if(!node){
        const entry=load(id);entry.requested=true;
        if(!entry.buf)continue;
        node=sound(entry.buf,air,true,0,id==='crickets' ? .97:1,id==='birds'?-.28:id==='crickets' ? .23:0);
        layers.set(id,node);
      }
      if(Math.abs((node.level||0)-target)>.001){gain(node.vol,target,.46);node.level=target;}
    }
  }
  function update(loc,period,rain,wind,dock,below){
    if(!ctx||ctx.currentTime<next)return;
    next=ctx.currentTime+.28;
    if(!film)prev=[loc,period,rain,wind,dock,below];
    if(!ok()||room)return;
    if(film){
      loc=film.sea?'sea':'lake';period=film.per;wind=film.storm ? .9:.34;
      rain=film.storm?1:0;dock=false;below=false;
    }
    const values=mix(loc,period,rain,wind,dock,below);
    if(film){values.birds*=.48;values.crickets*=.48;values.lapping*=.79;}
    if(!film&&!below){let cover=0;for(const k in places){const v=place[k]||0,[id,level]=places[k];values[id]=v*level;cover=Math.max(cover,k==='cave'||k==='seacave'?v:k==='falls'?v*.6:v*.3);}
      if(cover>0){values.birds*=1-cover;values.crickets*=1-cover;values.lapping*=1-.45*cover;}}
    blend(values);
    if(values.rain>.02)warm('thunder');
    if(loc==='lake'&&!below&&!film&&values.crickets>.007){
      if(!frogAt){frogAt=ctx.currentTime+5+Math.random()*9;warm('frog1','frog2');}
      if(ctx.currentTime>=frogAt){
        frogAt=ctx.currentTime+14+Math.random()*16;
        play('frog',.69+Math.random()*.32,Math.random()*1.2-.6);
      }
    }else frogAt=0;
    if(loc==='sea'&&!below){
      if(!surfAt){surfAt=ctx.currentTime+2.8;warm('surge1','surge2');}
      if(ctx.currentTime>=surfAt){
        surfAt=ctx.currentTime+5.8+Math.random()*7;
        play('surge',.32+(wind||0)*.28,Math.random()*.86-.43);
      }
    }else surfAt=0;
  }
  function sync(){
    next=0;
    if(!ok()||room){blend(null);clearShots();return;}
    if(prev)update(...prev);
  }
  function indoor(value){
    if(!!value===room)return;
    room=!!value;
    if(!room)clearShots();
    sync();
    play(room?'door':'depart');
    if(room)warm('latch','lid','depart');
  }
  function shot(sea,hour,storm=false){
    const h=hour%24;
    film={sea,storm,per:h<4.8||h>=19.8?'night':h<8.5?'dawn':h<16.5?'day':'dusk'};
    if(!ok())return;
    if(storm)warm('rain','thunder','paddle1','paddle2','surge1','surge2');
    next=0;update('lake',film.per,0,0,false,false);
  }
  function endFilm(){film=null;clearShots();blend(null);sync();}
  function attach(audio,bus,on,spatial){
    if(ctx)return;
    ctx=audio;output=bus;air=spatial||bus;enabled=on;
    // Short UI samples share the existing user gesture. Large beds wait
    // for a real world update and a matching location.
    if(ok())warm('journal','leaf1','door');
    env.document?.addEventListener?.('visibilitychange',sync);
  }
  return {wonder,attach,play,update,indoor,shot,endFilm,warm,sync,
    wildlife:()=>layers.has('birds')||layers.has('crickets')||!!film,
    rain:()=>layers.has('rain')};
}
if(typeof module!=='undefined'&&module.exports)module.exports={mix,create};
if(typeof window!=='undefined')window.SceneSound=create(window);
})();
