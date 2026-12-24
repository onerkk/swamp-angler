'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {create,reflect,falloff,airCut}=require('../src/spatial-sound.js');
const {create:scape,probe,walls,blocked,LIFE,COAST}=require('../src/soundscape.js');
const bank=require('../src/sound-bank.js'),dir=path.resolve(__dirname,'../sfx/scene');
const wait=()=>new Promise(r=>setImmediate(r));
function audio(){
  const made=[],param=v=>({value:v||0,setTargetAtTime(x){this.value=x;}});
  const node=kind=>{const n={kind,to:[],connect(t){this.to.push(t);},disconnect(t){this.to=t?this.to.filter(x=>x!==t):[];},gain:param(1),frequency:param(),Q:param(),delayTime:param(),pan:param(),playbackRate:param(1),positionX:param(),positionY:param(),positionZ:param()};made.push(n);return n;};
  const ctx={currentTime:1,sampleRate:200,listener:{positionX:param(),positionY:param(),positionZ:param(),forwardX:param(),forwardY:param(),forwardZ:param(),upX:param(),upY:param(),upZ:param()},
    createBufferSource(){const n=node('source');n.start=t=>{n.startAt=t;};n.stop=t=>{n.stopAt=t;};return n;},createConvolver:()=>node('convolver'),createPanner:()=>node('panner'),createStereoPanner:()=>node('stereo'),
    createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),decodeAudioData:async id=>({id,length:48000,duration:20,numberOfChannels:1})};
  for(const k of['Gain','Delay','BiquadFilter'])ctx['create'+k]=()=>node(k);
  return{ctx,made};
}
function rig(opt={}){
  const {ctx,made}=audio(),asked=[],doc={hidden:false,addEventListener(k,f){this[k]=f;}};let on=opt.on!==false;
  const SP=create({document:doc,fetch:async u=>{asked.push(u.split('/').pop().split('.')[0]);if(opt.fail)throw Error('net');return{ok:true,arrayBuffer:async()=>u};}});
  const out={kind:'outdoor'},wet={kind:'wet'},raw={kind:'raw'};SP.attach(ctx,out,wet,raw,()=>on);
  return{SP,ctx,made,asked,doc,out,raw,setOn(v){on=v;},live:()=>made.filter(n=>n.kind==='source'&&n.startAt!=null&&n.stopAt==null),
    async run(n,each){for(let i=0;i<n;i++){ctx.currentTime+=.1;each?.(i);SP.update();await wait();}}};
}
test('聲音放在世界座標上：方向交給 HRTF，音量依距離，岩壁擋住就變悶變小',async()=>{
  const r=rig();r.SP.listen(0,1,0,0,0,-1,0,1,0);
  await r.run(4,()=>r.SP.loop('f','falls',{x:30,y:2,z:0,gain:.5,ref:10}));
  const p=r.made.find(n=>n.kind==='panner'),v=r.SP.state().loops[0];
  assert.equal(p.panningModel,'HRTF');assert.equal(p.rolloffFactor,0);assert.ok(Math.abs(p.positionX.value-30)<.01);
  assert.ok(Math.abs(v.gain-.5*falloff(Math.hypot(30,1),10))<.01);
  r.SP.hook({block:()=>1});await r.run(40,()=>r.SP.loop('f','falls',{x:30,y:2,z:0,gain:.5,ref:10}));
  assert.ok(r.SP.state().loops[0].gain<v.gain*.45);assert.ok(airCut(30,1)<700&&airCut(30,0)>10000);
});
test('沒再報到的聲音會淡出；聲源不夠大聲就不佔節點，同時最多 11 條',async()=>{
  const r=rig();const ids=Object.keys(bank).filter(k=>bank[k].l);
  await r.run(6,()=>ids.slice(0,16).forEach((k,i)=>r.SP.loop(k,k,{x:5+i*3,y:0,z:0,gain:.4,ref:6})));
  assert.equal(r.live().length,11);await r.run(10);assert.equal(r.live().length,0);assert.equal(r.SP.state().loops.length,0);
});
test('循環點避開 MP3 前後補的空白',async()=>{
  const r=rig();await r.run(3,()=>r.SP.loop('h','hull',{x:1,y:0,z:0,gain:.4}));const s=r.live()[0];
  assert.ok(s.loop&&s.loopStart>0&&Math.abs(s.loopEnd-s.loopStart-bank.hull.l)<1e-9);
});
test('單發聲照音速晚到；還沒下載好回傳 false，不會補放過期的聲音',async()=>{
  const r=rig();assert.equal(r.SP.shot('gull',{x:0,y:0,z:-343,gain:1,ref:60}),false);await wait();await wait();
  assert.equal(r.live().length,0);assert.ok(r.SP.shot('gull',{x:0,y:0,z:-343,gain:1,ref:60,pick:0}));
  assert.ok(Math.abs(r.live()[0].startAt-r.ctx.currentTime-1)<.01);
});
test('關掉音效、切到背景、進屋都會馬上安靜，而且不下載',async()=>{
  const q=rig({on:false});await q.run(3,()=>q.SP.loop('h','hull',{x:1,y:0,z:0,gain:.4}));assert.equal(q.asked.length,0);
  for(const mute of[r=>r.setOn(false),r=>{r.doc.hidden=true;r.doc.visibilitychange();},r=>r.SP.open(false)]){
    const r=rig(),go=()=>r.SP.loop('h','hull',{x:1,y:0,z:0,gain:.4});await r.run(4,go);assert.equal(r.live().length,1);mute(r);await r.run(2,go);assert.equal(r.live().length,0);}
});
test('下載失敗會隔一段時間再試，不會一直打網路',async()=>{
  const r=rig({fail:true});await r.run(40,()=>r.SP.loop('h','hull',{x:1,y:0,z:0,gain:.4}));assert.equal(r.asked.length,1);
  r.ctx.currentTime+=31;await r.run(3,()=>r.SP.loop('h','hull',{x:1,y:0,z:0,gain:.4}));assert.equal(r.asked.length,2);
});
test('回音時間等於岩壁來回的距離除以音速；空曠海面沒有回音，卷積整個拆掉',async()=>{
  const rays=new Array(24).fill(300);rays[6]=68.6;const f=reflect(rays);const hit=f.taps.filter(Boolean);
  assert.equal(hit.length,1);assert.ok(Math.abs(hit[0].delay-.4)<1e-6);assert.ok(Math.abs(hit[0].a-Math.PI/2)<1e-6);
  assert.ok(reflect(new Array(24).fill(8)).taps[0].gain>reflect(new Array(24).fill(80)).taps[0].gain*2);
  const r=rig();r.SP.space({rays:new Array(24).fill(9),sky:.05});await r.run(6);assert.ok(r.SP.state().cave>.7);assert.ok(r.made.some(n=>n.kind==='convolver'&&n.to.length));
  r.SP.space({rays:new Array(24).fill(300),sky:1});await r.run(160);assert.equal(r.SP.state().cave,0);assert.ok(r.made.filter(n=>n.kind==='convolver').every(n=>!n.to.length));
});
test('岸壁探測：量得到最近的牆，挑出來的方向彼此分開，隔著陸地算遮蔽',()=>{
  const sd=(x,z)=>Math.min(24,20-x,40+z),rays=probe(0,0,sd,new Float32Array(24));
  assert.ok(Math.abs(rays[6]-20)<1&&Math.abs(rays[0]-40)<1.2&&rays[15]>200);
  const w=walls(rays,3,75);assert.ok(w.length>=2);assert.equal(w[0],6);
  assert.equal(blocked(0,0,10,0,sd),0);assert.equal(blocked(0,0,60,0,sd),1);
});
function world(extra={}){
  const calls={loop:[],shot:[]},G={loc:'sea',state:'idle',base:{x:0,z:0},head:0,boatV:0};let id=0;
  const SP={loop:(k,n,o)=>{calls.loop.push({k,n,...o});return true;},shot:(n,o)=>{calls.shot.push({n,...o});return true;},listen(){},update(){},space(s){calls.space=s;},warm(){},has:()=>true};
  const W={camera:{matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,3,0,1]}},U:{uWind:{value:{z:.3}}},shoreR:()=>150,swell:()=>0};
  const WON={sd:()=>24,siteAt:()=>null,near:()=>null,openSky:()=>1,ceiling:()=>99,shade:()=>1,...extra.won};
  const S=scape({SP,W,WON,G,spot:()=>extra.spot||{id:'blue',yacht:true},period:()=>extra.per||'day',wx:()=>({r:extra.rain||0}),wind:()=>({s:.3}),under:()=>!!extra.under,filming:()=>!!extra.film,gulls:()=>[],penguins:()=>null});
  Object.assign(G,extra.G);return{S,G,calls,run(s){for(let i=0;i<s*20;i++)S.update(.05);}};
}
test('外海只有海和船；湖上白天有鳥、晚上換蛙和貓頭鷹；冰湖聽得到冰層低鳴',()=>{
  const sea=world();sea.run(30);assert.ok(sea.calls.loop.some(l=>l.n==='sea')&&!sea.calls.shot.some(s=>['song','owl'].includes(s.n)));
  const kinds=(per,loc,spot)=>{const w=world({per,spot,G:{loc}});w.run(200);return new Set(w.calls.shot.map(s=>s.n));};
  const day=kinds('day','lake',{id:'deep',kayak:true}),night=kinds('night','lake',{id:'deep',kayak:true}),ice=kinds('day','ice',{id:'ice'});
  assert.ok(day.has('song')&&!day.has('owl')&&!day.has('bullfrog'));assert.ok(night.has('owl')&&night.has('bullfrog')&&!night.has('song'));assert.ok(ice.has('iceboom')&&!ice.has('song'));
});
test('大雨時鳥獸安靜；回憶過場和小屋裡，世界聲音完全不出來',()=>{
  const rain=world({rain:1,spot:{id:'deep',kayak:true},G:{loc:'lake'}});rain.run(120);assert.ok(!rain.calls.shot.some(s=>s.n==='song'));assert.ok(rain.calls.loop.some(l=>l.n==='rainlake'));
  for(const o of[{film:true},{G:{state:'home'}}]){const w=world(o);w.run(10);assert.equal(w.calls.loop.length+w.calls.shot.length,0);assert.equal(w.S.live(),false);}
});
test('海面下聽到槍蝦與遠方座頭鯨，不經過悶音濾波；淡水湖裡沒有',()=>{
  const sea=world({under:true});sea.run(60);const u=sea.calls.loop.find(l=>l.n==='reef');assert.ok(u.dry);assert.ok(sea.calls.shot.some(s=>['whale','whistle'].includes(s.n)&&s.dry));
  const lake=world({under:true,spot:{id:'deep',kayak:true},G:{loc:'lake'}});lake.run(60);assert.ok(!lake.calls.loop.some(l=>l.n==='reef')&&!lake.calls.shot.some(s=>s.n==='whale'));
});
test('瀑布聲在落水點，浪聲在最近的岩壁',()=>{
  const site={w:{id:'fjord',kind:'gneiss',at:[100,0]},dir:-1,dist:5,falls:[[20,0,-30]],data:{falls:[{w:6}]}};
  const f=world({won:{near:()=>site,sd:(x,z)=>Math.min(24,18-x)}});f.run(4);
  const l=f.calls.loop.findLast(q=>q.k==='fall0');assert.deepEqual([l.x,l.z],[80,30]);
  const c=f.calls.loop.findLast(q=>q.k.startsWith('coast'));assert.ok(Math.abs(c.x-18)<1.2);assert.equal(c.n,COAST.gneiss[0]);
});
test('引擎三段錄音等功率交疊，轉速越高越亮；熄火後淡掉',()=>{
  const e=world();e.S.engine(true,0,0);e.run(4);const at=()=>Object.fromEntries(['e0','e1','e2'].map(k=>[k,e.calls.loop.findLast(l=>l.k===k)]));
  let q=at();assert.ok(q.e0.gain>.12&&q.e2.gain<.01);e.S.engine(true,1,1);e.run(6);q=at();assert.ok(q.e2.gain>.2&&q.e0.gain<.01);
  e.S.engine(false,0,0);e.run(6);e.calls.loop.length=0;e.run(1);assert.ok(!e.calls.loop.some(l=>l.k==='e2'));
});
test('用到的每個音檔都在，大小合理，表和檔案對得上',()=>{
  const files=fs.readdirSync(dir),need=new Set();
  for(const k in bank)if(bank[k].n)for(let i=1;i<=bank[k].n;i++)need.add('s_'+k+i+'.mp3');else need.add('s_'+k+'.mp3');
  for(const f of need){assert.ok(files.includes(f),f);const n=fs.statSync(path.join(dir,f)).size;assert.ok(n>2500&&n<260000,f+' '+n);}
  for(const f of files)if(f.startsWith('s_'))assert.ok(need.has(f),'多餘的檔案 '+f);
  const src=fs.readFileSync(path.resolve(__dirname,'../src/soundscape.js'),'utf8'),ok=id=>bank[id]||files.includes(id+'.mp3')||id==='w_drop';
  for(const list of Object.values(LIFE))for(const l of list)assert.ok(ok(l[0]),l[0]);for(const c of Object.values(COAST))assert.ok(ok(c[0]),c[0]);
  for(const m of src.matchAll(/SP\.(?:loop\('\w+',|shot\()'(\w+)'/g))assert.ok(ok(m[1]),m[1]);
});
