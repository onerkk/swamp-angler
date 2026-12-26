/* ===== 背景音樂 =====
   六首原創的輕快小曲（作曲與演奏在 tools/music，樂器是 CC0 的實錄單音：口琴、木吉他、烏克麗麗、陶笛、木笛、馬林巴、木箱鼓）。
   人在哪裡就換哪一首，一次只會有一首；奏完會休息一陣子，讓蟲鳴、水聲回來。演劇情、進山洞時不放，有人說話時由語音那邊把音量壓低。 */
const BGM_SONGS={village:'湖月新村',home:'阿公的客廳',hall:'水底的窗',lake:'去釣魚',sea:'大海大海',dusk:'晚霞回航'};
/* 每個地方：輪流放哪幾首、奏完休息幾秒、音量 */
const BGM_PLACES={
  home:{list:['home','dusk'],rest:[9,16],gain:.80},hall:{list:['hall','home'],rest:[9,16],gain:.78},village:{list:['village','lake'],rest:[14,28],gain:.72},
  lake:{list:['lake','village'],rest:[32,64],gain:.62},sea:{list:['sea','lake'],rest:[32,64],gain:.66},evening:{list:['dusk','home'],rest:[26,50],gain:.64},
  night:{list:['dusk'],rest:[70,120],gain:.46},under:{list:['hall'],rest:[45,80],gain:.50}};
function bgmPlace(s){
  if(!s||s.story)return null;if(s.hall)return'hall';if(s.home)return'home';if(s.cave||s.storm)return null;if(s.under)return'under';
  const h=((s.hour%24)+24)%24;if(h>=19.4||h<4.8)return'night';if(h>=16.9)return'evening';if(s.town)return'village';return s.loc==='sea'?'sea':'lake';
}
function createBGM(o={}){
  const make=o.audio||(u=>new Audio(u)),get=o.fetch||(p=>assetFetch(p).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.blob();}).then(b=>URL.createObjectURL(b))),rnd=o.random||Math.random,later=o.later||((f,ms)=>setTimeout(f,ms));
  let ctx=null,out=null,enabled=()=>true,save={},look=null,cur=null,place=null,want=null,held=0,rest=2.5,timer=null;const files=new Map(),turn={};let told=null;const note=()=>{if(told)later(told,0);};
  const volume=()=>save.music===false?0:Math.pow((Number.isFinite(save.musicVol)?Math.min(100,Math.max(0,save.musicVol)):60)/60,1.3);
  function file(name){let f=files.get(name);if(f&&(!f.retry||ctx.currentTime<f.retry))return f;f={url:null,retry:0};files.set(name,f);get('music/bgm/'+name+'.mp3').then(u=>{f.url=u;}).catch(()=>{f.retry=ctx.currentTime+20;});return f;}
  function next(p){const L=BGM_PLACES[p].list,i=(turn[p]||0)%L.length;return L[i];}
  function start(name,url){
    const a=make(url),g=ctx.createGain(),c={name,a,g,src:null,level:-1};g.gain.value=0;try{c.src=ctx.createMediaElementSource(a);c.src.connect(g);}catch(e){return;}g.connect(out);
    a.onended=()=>{if(cur!==c)return;cur=null;drop(c);note();const r=BGM_PLACES[place]?.rest||[20,30];rest=r[0]+(r[1]-r[0])*rnd();};
    cur=c;turn[place]=(turn[place]||0)+1;note();const p=a.play();if(p&&p.catch)p.catch(()=>{if(cur===c){cur=null;drop(c);rest=3;turn[place]--;}});
  }
  function drop(c){try{c.a.pause();}catch(e){}try{c.src&&c.src.disconnect();c.g.disconnect();}catch(e){}}
  function fade(sec){if(!cur)return;const c=cur;cur=null;note();c.g.gain.cancelScheduledValues?.(ctx.currentTime);c.g.gain.setTargetAtTime(0,ctx.currentTime,sec/4);later(()=>drop(c),sec*1000+250);}
  function tick(dt=.5){
    if(!ctx||!look)return;let s=null;try{s=look();}catch(e){s=null;}if(!s)return;
    if(!enabled()||!volume()||s.hidden){if(cur&&s.hidden){cur.a.pause();cur.held=true;}else fade(.5);return;}
    if(cur&&cur.held){cur.held=false;const p=cur.a.play();p&&p.catch&&p.catch(()=>{});}
    const p=bgmPlace(s);if(p!==want){want=p;held=0;}else held+=dt;
    // 進出門、切換釣點的瞬間會來回跳：穩定一秒才算換地方。演劇情就立刻讓開
    if(p!==place&&(held>=1||s.story)){place=p;if(cur&&!(p&&BGM_PLACES[p].list.includes(cur.name))){fade(s.story?.8:2.2);rest=2.6;}else if(!cur)rest=Math.min(rest,p==='night'?14:3.2);}
    if(!place)return;
    if(!cur){rest-=dt;const n=next(place),f=rest<6?file(n):null;if(rest<=0&&f&&f.url&&!s.fight&&ctx.state!=='suspended')start(n,f.url);}
    if(cur){const v=BGM_PLACES[place].gain*volume()*(s.fight?.45:1);if(Math.abs(v-cur.level)>.004){const first=cur.level<0;cur.level=v;cur.g.gain.setTargetAtTime(v,ctx.currentTime,first?.35:.7);}}
  }
  function attach(c,bus,isOn,data){ctx=c;out=bus;enabled=isOn||enabled;save=data||save;if(!timer&&typeof setInterval==='function'&&!o.manual)timer=setInterval(()=>tick(.5),500);}
  return{attach,tick,refresh:()=>tick(0),watch(f){look=f;},notify(f){told=f;},now:()=>cur?BGM_SONGS[cur.name]:'',state:()=>({place,song:cur&&cur.name,rest})};
}
if(typeof window!=='undefined')window.BGM=createBGM();
if(typeof module!=='undefined'&&module.exports)module.exports={createBGM,bgmPlace,BGM_SONGS,BGM_PLACES};
