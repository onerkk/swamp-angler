/* ===== 環繞音效引擎 =====
   聽者就是鏡頭：每個聲音放在世界裡的真實位置，由 HRTF（頭部相關轉移函數）算出左右前後上下。
   · 距離：音量依距離衰減，高音被空氣吸收得更快；遠處的聲音照音速晚到
   · 遮蔽：聲源和鏡頭之間隔著岩壁，就變悶、變小
   · 回音：從鏡頭往四周量岩壁有多遠，六條延遲線各代表一面壁，再加上洞穴／峽谷的殘響
   這個檔只管「怎麼發聲」；哪裡該有什麼聲音由 soundscape.js 決定。 */
(function(){
'use strict';
const BANK=typeof SOUND_BANK!=='undefined'?SOUND_BANK:require('./sound-bank.js');
/* 沿用的錄音（不在剪輯表裡）：n＝版本數、f＝檔案位置 */
const EXTRA={w_drop:{n:4},sfx_splash:{f:'sfx_splash.mp3'},siren:{f:'sfx/scene/siren.mp3'}};
const clamp=(x,a,b)=>x<a?a:x>b?b:x,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const SPEED=343,LOOP_MAX=11,HEAD_MAX=9,SHOT_MAX=9,BUDGET=44*1024*1024,PAD=.1;
/* 距離 → 音量、空氣吸收後還剩多高的頻率。ref：這個聲音「正常大小」的距離（公尺） */
const falloff=(d,ref,max)=>{const g=ref/(ref+Math.max(0,d-ref)*1.0);return max&&d>max*.7?g*clamp((max-d)/(max*.3),0,1):g;};
const airCut=(d,block)=>Math.min(20000,(20000/(1+d/55))*(1-.97*block)+200*block);
/* 四周岩壁的距離 → 六條回音（每 60 度取最近的一面）＋殘響強度 */
function reflect(rays,far=170){
  const n=rays.length,taps=[];let hit=0,sum=0;
  for(const d of rays){if(d<far){hit++;sum+=d;}}
  for(let s=0;s<6;s++){let best=far,at=0;for(let i=0;i<n;i++)if(Math.floor(i*6/n)===s&&rays[i]<best){best=rays[i];at=i;}
    taps.push(best<far?{d:best,a:at/n*Math.PI*2,delay:clamp(best*2/SPEED,.004,1),gain:.62/(1+best*.075)*(1-clamp((best-110)/60,0,1)),cut:clamp(5200-best*24,1100,5200)}:null);}
  return{taps,closed:hit/n,mean:hit?sum/hit:far};
}
function create(env){
  let ctx=null,bus=null,raw=null,echoOut=null,on=()=>false,near=null,send=null,tail=null,taps=[],gate=true,hrtf=true,tick=0,bytes=0,lastLook=-1,wet=0;
  const head={x:0,y:0,z:0,fx:0,fz:-1},cache=new Map(),loops=new Map(),shots=new Set(),turn={},last={};
  let hooks={block:null};
  const ok=()=>!!ctx&&on()&&gate&&!env.document?.hidden;
  const set=(p,v,tc)=>p.setTargetAtTime(v,ctx.currentTime,tc);
  const file=id=>own(EXTRA,id)&&EXTRA[id].f?EXTRA[id].f:'sfx/scene/'+(own(BANK,id.replace(/\d+$/,''))||own(BANK,id)?'s_':'')+id+'.mp3?v=ring1';
  function trim(){for(const[id,e]of cache){if(bytes<=BUDGET)break;if(!e.buf||[...loops.values()].some(v=>v.id===id&&v.src))continue;cache.delete(id);bytes-=e.size;}}
  function load(id){
    let e=cache.get(id);if(e){if(e.buf||e.job||e.after>ctx.currentTime){cache.delete(id);cache.set(id,e);return e;}cache.delete(id);}
    e={size:0};cache.set(id,e);const clock=ctx,stop=typeof AbortController==='function'?new AbortController():null,late=setTimeout(()=>stop?.abort(),90000);
    e.job=Promise.resolve().then(()=>(env.__NET||env).fetch(file(id),{signal:stop?.signal})).then(r=>{if(!r.ok)throw Error('sound');return r.arrayBuffer();}).then(b=>clock.decodeAudioData(b))
      .then(b=>{if(!b?.length||ctx!==clock)throw Error('empty');e.buf=b;bytes+=e.size=b.length*b.numberOfChannels*4;}).catch(()=>{e.after=clock.currentTime+30;}).finally(()=>{clearTimeout(late);e.job=null;trim();});
    return e;
  }
  const names=id=>{const b=own(BANK,id)?BANK[id]:own(EXTRA,id)?EXTRA[id]:null;return b?.n?Array.from({length:b.n},(_,i)=>id+(i+1)):[id];};
  function warm(...ids){if(!ok())return;for(const id of ids)for(const k of names(id))load(k);}
  const has=id=>names(id).every(k=>cache.get(k)?.buf);

  /* ---------- 殘響 ---------- */
  /* 殘響長度隨頻率不同：低音拖得久、高音先消失。左右耳各自一份亂數，聽起來才會包圍 */
  function room(sec,dark){
    const sr=ctx.sampleRate,n=Math.floor(sec*sr),b=ctx.createBuffer(2,n,sr);let seed=7919;
    for(let c=0;c<2;c++){const d=b.getChannelData(c);let a=0,m=0;for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=seed/2147483648-1,t=i/n;
      a+=(w-a)*(.62*Math.exp(-3.4*t)+dark);m+=(a-m)*.012;d[i]=(a-m)*Math.exp(-6.2*t)*Math.min(1,i/(sr*.012));}}
    return b;
  }
  function buildSpace(){
    send=ctx.createGain();send.gain.value=1;const ret=ctx.createGain();ret.gain.value=1;ret.connect(echoOut);
    const mk=(sec,dark)=>{const g=ctx.createGain();g.gain.value=0;return{g,sec,dark,node:null,off:0,level:0};};
    tail={cave:mk(2.7,.05),valley:mk(2.2,.02),ret};
    for(let i=0;i<6;i++){const d=ctx.createDelay(1.2),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner?ctx.createStereoPanner():null;f.type='lowpass';f.frequency.value=4000;g.gain.value=0;
      send.connect(d);d.connect(f);f.connect(g);if(p){g.connect(p);p.connect(ret);}else g.connect(ret);g.connect(tail.valley.g);taps.push({d,f,g,p});}
  }
  function tailTo(t,v){   // 用不到就整個拆掉：卷積是這裡最花運算的東西
    t.level=v;
    if(v>.004){if(!t.node&&ctx.createConvolver){t.node=ctx.createConvolver();t.node.normalize=true;t.node.buffer=t.buf||(t.buf=room(t.sec,t.dark));if(t===tail.cave)send.connect(t.g);t.g.connect(t.node);t.node.connect(tail.ret);}t.off=0;set(t.g.gain,v,.35);}
    else if(t.node){set(t.g.gain,0,.3);t.off+=.1;if(t.off>4){t.g.disconnect();t.node.disconnect();if(t===tail.cave)send.disconnect(t.g);t.node=null;}}
  }
  /* space.rays：鏡頭四周 24 個方向到岩壁的距離；sky：頭頂露天的比例 0～1 */
  let around=null;
  function space(s){around=s?{...reflect(s.rays),sky:s.sky}:null;}
  function shapeSpace(){
    const yaw=Math.atan2(head.fx,-head.fz),r=around,cave=r?clamp((.62-r.sky)/.5,0,1)*r.closed:0;
    wet=0;
    for(let i=0;i<6;i++){const t=r?.taps[i],n=taps[i];if(!t){set(n.g.gain,0,.4);continue;}
      const a=t.a-yaw,front=Math.cos(a);set(n.d.delayTime,t.delay,.5);set(n.f.frequency,front<0?t.cut*.62:t.cut,.3);set(n.g.gain,t.gain*(.55+.45*r.closed),.4);if(n.p)set(n.p.pan,clamp(Math.sin(a)*.95,-1,1),.12);wet=Math.max(wet,t.gain);}
    tailTo(tail.cave,cave*(.55+.45*clamp(r?r.mean/14:0,0,1)));
    tailTo(tail.valley,r?(1-cave)*sq(r.closed)*clamp(1.15-r.mean/190,0,1)*.42:0);
  }
  const sq=x=>x*x;

  /* ---------- 發聲節點 ---------- */
  function chain(target,o,heads){
    const vol=ctx.createGain(),air=ctx.createBiquadFilter();vol.gain.value=0;air.type='lowpass';air.frequency.value=20000;air.Q.value=.2;target.connect(air);air.connect(vol);
    let pan=null,echo=null;
    if(!o.flat&&ctx.createPanner){pan=ctx.createPanner();pan.panningModel=hrtf&&heads?'HRTF':'equalpower';pan.distanceModel='linear';pan.rolloffFactor=0;vol.connect(pan);pan.connect(o.dry?raw:bus);}else vol.connect(o.dry?raw:bus);
    if(o.echo!==0&&!o.dry){echo=ctx.createGain();echo.gain.value=o.echo??(o.flat?0:.5);vol.connect(echo);echo.connect(send);}
    return{vol,air,pan,echo};
  }
  const put=(p,x,y,z)=>{if(!p)return;if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}else p.setPosition?.(x,y,z);};
  const gone=(...n)=>{for(const x of n)try{x?.disconnect();}catch(_){}};
  /* 站在聲源正中央時不該全擠在一隻耳朵：靠近時把方向拉開一點 */
  const aim=(p,x,y,z)=>{const dx=x-head.x,dy=y-head.y,dz=z-head.z,d=Math.hypot(dx,dy,dz),k=d<1.2?1.2/Math.max(d,.05):1;put(p,head.x+dx*k,head.y+dy*k,head.z+dz*k);return d;};

  /* ---------- 持續音 ---------- */
  /* 每幀都要重報一次；沒再報到的 .6 秒後淡出。o：{x,y,z｜flat, gain, ref, max, rate, echo, tc} */
  function loop(key,id,o){
    let v=loops.get(key);if(v&&v.id!==id){drop(v);loops.delete(key);v=null;}
    if(!v){if(!(o.gain>.002))return false;v={key,id,src:null,seen:0,block:0,score:0};loops.set(key,v);}
    Object.assign(v,o);v.seen=tick;return!!v.src;
  }
  function drop(v,tc=.35){if(!v.src)return;const s=v;set(s.n.vol.gain,0,tc);try{s.src.stop(ctx.currentTime+tc*5);}catch(_){}v.src=null;}
  function begin(v,buf,heads){
    const src=ctx.createBufferSource(),b=own(BANK,v.id)?BANK[v.id]:null;src.buffer=buf;src.loop=true;if(b?.l){src.loopStart=PAD;src.loopEnd=PAD+b.l;}src.playbackRate.value=v.rate||1;
    const n=chain(src,v,heads);src.onended=()=>gone(src,n.air,n.vol,n.pan,n.echo);src.start(ctx.currentTime,Math.random()*(b?.l||buf.duration)*.98);v.src=src;v.n=n;v.heads=heads;v.g=-1;v.r=v.rate||1;
  }
  function run(){
    const list=[...loops.values()];
    for(const v of list){
      if(tick-v.seen>6||!(v.gain>.002)){if(v.src)drop(v);if(tick-v.seen>6)loops.delete(v.key);v.score=0;continue;}
      let d=0,g=v.gain;
      if(!v.flat){d=Math.hypot(v.x-head.x,(v.y||0)-head.y,v.z-head.z);g*=falloff(d,v.ref||4,v.max);if(hooks.block&&d>6&&(tick+v.id.length)%4===0)v.want=hooks.block(v.x,v.y||0,v.z);v.block+=((v.want||0)-v.block)*.2;g*=1-.62*v.block;}
      v.d=d;v.now=g;v.score=g*(v.src?1.25:1)*(v.flat?3:1);
    }
    list.sort((a,b)=>b.score-a.score);let n=0,h=0;
    for(const v of list){
      if(!(v.score>.0025)||n>=LOOP_MAX){if(v.src)drop(v);continue;}
      n++;const heads=!v.flat&&h<HEAD_MAX;if(heads)h++;
      if(!v.src){const e=load(v.id);if(!e.buf)continue;begin(v,e.buf,heads);}
      if(!v.flat){aim(v.n.pan,v.x,v.y||0,v.z);set(v.n.air.frequency,airCut(v.d,v.block),.25);}else if(v.cut)set(v.n.air.frequency,v.cut,.4);
      if(Math.abs(v.now-v.g)>.0008){set(v.n.vol.gain,v.now,v.g<0?.6:v.tc||.16);v.g=v.now;}
      if(v.rate&&Math.abs(v.rate-v.r)>.004){set(v.src.playbackRate,v.rate,.18);v.r=v.rate;}
    }
  }
  /* ---------- 單發音 ---------- */
  /* 位置給世界座標；聲音照音速傳到（可用 lag:0 關掉）。還沒下載好就回傳 false，並開始下載。
     o：{x,y,z｜flat, gain, ref, max, rate, vary, echo, delay, gap} */
  function shot(id,o={}){
    if(!ok())return false;const now=ctx.currentTime;if(o.gap&&now-(last[id]??-99)<o.gap)return true;
    const list=names(id),i=list.length>1?(turn[id]=((turn[id]??Math.floor(Math.random()*list.length))+1+Math.floor(Math.random()*(list.length-1)))%list.length):0;
    let e=load(list[o.pick??i]);if(!e.buf)e=list.map(k=>cache.get(k)).find(q=>q?.buf)||e;if(!e.buf)return false;
    const d=o.flat?0:Math.hypot(o.x-head.x,(o.y||0)-head.y,o.z-head.z),block=!o.flat&&hooks.block&&d>6?hooks.block(o.x,o.y||0,o.z):0,g=(o.gain??.4)*(o.flat?1:falloff(d,o.ref||5,o.max))*(1-.62*block);
    if(!(g>.003))return true;
    if(shots.size>=SHOT_MAX){let weak=null;for(const s of shots)if(!weak||s.g<weak.g)weak=s;if(weak.g>=g)return true;hush(weak);}
    last[id]=now;const src=ctx.createBufferSource();src.buffer=e.buf;src.playbackRate.value=(o.rate||1)*(1+(Math.random()-.5)*(o.vary??.08));
    let heads=0;for(const s of shots)if(s.heads)heads++;heads=heads<5;
    const n=chain(src,o,heads),s={src,n,g,heads};n.vol.gain.value=g;n.air.frequency.value=o.flat?(o.cut||20000):airCut(d,block);if(!o.flat)aim(n.pan,o.x,o.y||0,o.z);
    src.onended=()=>{shots.delete(s);gone(src,n.air,n.vol,n.pan,n.echo);};shots.add(s);
    src.start(now+(o.delay||0)+(o.lag===0||d<12?0:d/SPEED));return true;
  }
  function hush(s,tc=.05){set(s.n.vol.gain,0,tc);try{s.src.stop(ctx.currentTime+tc*5);}catch(_){}shots.delete(s);}

  /* ---------- 每幀 ---------- */
  function listen(x,y,z,fx,fy,fz,ux,uy,uz){
    if(!ctx)return;head.x=x;head.y=y;head.z=z;head.fx=fx;head.fz=fz;
    const now=ctx.currentTime;if(now-lastLook<.033)return;lastLook=now;const L=ctx.listener;if(!L)return;
    if(L.positionX){L.positionX.value=x;L.positionY.value=y;L.positionZ.value=z;L.forwardX.value=fx;L.forwardY.value=fy;L.forwardZ.value=fz;L.upX.value=ux;L.upY.value=uy;L.upZ.value=uz;}
    else{L.setPosition?.(x,y,z);L.setOrientation?.(fx,fy,fz,ux,uy,uz);}
  }
  let nextRun=0;
  function update(){
    if(!ctx)return;const now=ctx.currentTime;if(now<nextRun)return;nextRun=now+.1;tick++;
    if(!ok()){quiet();for(const v of[...loops.values()])if(tick-v.seen>6)loops.delete(v.key);return;}
    run();if(tick%3===0)shapeSpace();
  }
  function quiet(){for(const v of loops.values())if(v.src)drop(v,.12);for(const s of[...shots])hush(s);}
  function attach(audio,outdoor,wetOut,output,enabled,h){
    if(ctx||!audio.createGain||!audio.createDelay||!audio.createBiquadFilter)return null;ctx=audio;bus=outdoor;raw=output;echoOut=wetOut;on=enabled;hooks={...hooks,...h};
    buildSpace();
    // 手邊的聲音（捲線器、水花、船槳）走這條：直接聲照舊，另外分一份去撞岩壁
    near=ctx.createGain();near.gain.value=1;near.connect(bus);const k=ctx.createGain();k.gain.value=.5;near.connect(k);k.connect(send);
    env.document?.addEventListener?.('visibilitychange',()=>{if(env.document.hidden)quiet();});
    return near;
  }
  return{attach,listen,update,loop,shot,space,warm,has,quiet,
    near:()=>near,open(v){if(gate===!!v)return;gate=!!v;if(ctx&&!gate)quiet();},
    headphones(v){hrtf=!!v;if(!ctx)return;for(const x of loops.values())if(x.src&&x.n.pan&&x.heads)x.n.pan.panningModel=hrtf?'HRTF':'equalpower';},
    hook(h){hooks={...hooks,...h};},
    state:()=>({loops:[...loops.values()].filter(v=>v.src).map(v=>({key:v.key,id:v.id,gain:+(v.now||0).toFixed(3),d:Math.round(v.d||0),block:+v.block.toFixed(2)})),waiting:[...loops.values()].filter(v=>!v.src&&v.gain>.002).map(v=>v.id),shots:shots.size,mb:+(bytes/1048576).toFixed(1),cave:+(tail?.cave.level||0).toFixed(2),valley:+(tail?.valley.level||0).toFixed(2),wet:+wet.toFixed(2),hrtf})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create,reflect,falloff,airCut};
if(typeof window!=='undefined')window.SpatialSound=create(window);
})();
