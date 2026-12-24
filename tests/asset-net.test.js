const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createAssetNet,assetLane}=require('../src/asset-net.js'),{createArrival}=require('../src/arrival.js');
const settle=async()=>{for(let i=0;i<4;i++)await new Promise(ok=>setImmediate(ok));};

/* 模擬瀏覽器：自己控制時間、網路與長期存放 */
const BASE='https://game.test/swamp/';
function browser(files,{caches=true}={}){
 let now=0,id=0;const timers=new Map(),listeners={},calls=[],shelf=new Map(),host={
  Blob,Response,AbortController,URL,document:{baseURI:BASE,hidden:false,addEventListener:(e,f)=>listeners['doc:'+e]=f},navigator:{onLine:true},
  performance:{now:()=>now},setTimeout(f,ms){timers.set(++id,[now+ms,f]);return id;},clearTimeout(t){timers.delete(t);},
  addEventListener:(e,f)=>listeners[e]=f,
  caches:caches?{open:async()=>({match:async k=>shelf.get(k)?.clone(),put:async(k,r)=>{shelf.set(k,new Response(await r.blob()));},keys:async()=>[...shelf.keys()].map(k=>({url:BASE+k})),delete:async r=>shelf.delete(r.url?r.url.slice(BASE.length):r)})}:undefined,
  fetch(url,{signal}={}){const name=url.split('?')[0],c={url,name,signal};calls.push(c);return new Promise((ok,no)=>{c.ok=(body='x'.repeat(files[name]||1),init={})=>ok(new Response(body,init));c.fail=e=>no(e||new TypeError('Failed to fetch'));signal?.addEventListener('abort',()=>no(Object.assign(Error('aborted'),{name:'AbortError'})));});}};
 const run=async ms=>{const end=now+ms;for(;;){const next=[...timers].filter(([,v])=>v[0]<=end).sort((a,b)=>a[1][0]-b[1][0])[0];if(!next)break;now=next[1][0];timers.delete(next[0]);next[1][1]();await settle();}now=end;await settle();};
 return{host,calls,run,shelf,listeners};
}
const table=o=>Object.fromEntries(Object.entries(o).map(([k,n])=>[k,'abcd1234'+n.toString(36)]));

test('a dropped or stalled download keeps retrying until the file arrives',async()=>{
 const files={'models/yacht.glb':5},b=browser(files),net=createAssetNet(b.host,{revisions:table(files)});let got=null;
 net.blob('models/yacht.glb').then(x=>got=x);await settle();assert.equal(b.calls.length,1);assert.equal(b.calls[0].url,'models/yacht.glb?v=abcd1234');
 b.calls[0].fail();await settle();await b.run(700);assert.equal(b.calls.length,2);
 await b.run(20001);assert.equal(net.stats.stalls,1);           // 第二次完全沒有回應：停滯，中斷重來
 await b.run(1300);assert.equal(b.calls.length,3);
 for(let i=3;i<14;i++){b.calls[i-1].fail();await settle();await b.run(15001);assert.equal(b.calls.length,i+1,'attempt '+(i+1));}
 b.calls.at(-1).ok();await settle();assert.equal(got.size,5);
});
test('a paused background page is not mistaken for a stalled download',async()=>{
 const b=browser({}),net=createAssetNet(b.host,{});net.blob('models/yacht.glb');await settle();
 b.host.document.hidden=true;await b.run(300000);assert.equal(net.stats.stalls,0);
});
test('coming back online retries at once; a missing file is reported',async()=>{
 const b=browser({'c.jpg':1}),net=createAssetNet(b.host,{revisions:table({'c.jpg':1})});let err=null;
 net.blob('c.jpg');await settle();for(let i=0;i<5;i++){b.calls.at(-1).fail();await settle();await b.run(15000);}
 b.calls.at(-1).fail();await settle();const n=b.calls.length;b.listeners.online();await settle();assert.equal(b.calls.length,n+1);
 net.blob('gone.jpg').catch(e=>err=e);await settle();for(let i=0;i<3;i++){b.calls.filter(c=>c.name==='gone.jpg').at(-1).ok('no',{status:404});await settle();await b.run(3000);}
 assert.equal(err?.status,404);
});
test('the boat jumps ahead of twenty fish, which wait and then finish',async()=>{
 const b=browser({}),net=createAssetNet(b.host,{limit:4});net.setLanes(p=>assetLane(p,{loc:'sea'}));
 for(let i=0;i<20;i++)net.blob('models/fish_'+i+'.glb');await settle();await settle();
 const before=b.calls.length;assert.ok(before<=4);
 net.blob('models/yacht.glb');await settle();await settle();
 assert.equal(b.calls[before].name,'models/yacht.glb');
 assert.equal(b.calls.length,before+1,'nothing else competes with the boat');
 for(let round=0;round<40;round++){for(const c of b.calls)c.ok();await settle();}
 assert.equal(net.stats.downloaded,21,'every fish still arrives');assert.equal(net.stats.retries,0);
});
test('finished files survive a new release; only changed files are fetched, old ones are swept',async()=>{
 const files={'models/yacht.glb':5,'sea_day_band.jpg':7},b=browser(files),one=createAssetNet(b.host,{revisions:table(files)});
 for(const f in files){one.blob(f);await settle();b.calls.at(-1).ok();await settle();}await settle();assert.equal(b.shelf.size,2);
 const next={...table(files),'sea_day_band.jpg':'eeee5678'+(7).toString(36)},two=createAssetNet(b.host,{revisions:next}),n=b.calls.length;let ok=0;
 two.blob('models/yacht.glb').then(()=>ok++);await settle();await settle();assert.equal(ok,1);assert.equal(b.calls.length,n,'unchanged boat comes from the phone');
 two.blob('sea_day_band.jpg').then(()=>ok++);await settle();await settle();assert.equal(b.calls.length,n+1);assert.match(b.calls.at(-1).url,/eeee5678/);b.calls.at(-1).ok();await settle();await settle();
 assert.equal(await two.sweep(),1);assert.deepEqual([...b.shelf.keys()].sort(),['models/yacht.glb?v=abcd1234','sea_day_band.jpg?v=eeee5678']);
});
test('a cut connection resumes where it stopped, and starts over if the file was replaced',async()=>{
 const b=browser({},{caches:false}),net=createAssetNet(b.host,{}),seen=[];let got=null;
 const body=(text,cut)=>new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(text));if(cut)setImmediate(()=>c.error(new TypeError('network')));else c.close();}});
 const fetch=b.host.fetch;b.host.fetch=(u,o)=>{seen.push(o.headers||null);return fetch(u,o);};
 net.blob('models/yacht.glb').then(async x=>got=await x.text());await settle();
 b.calls[0].ok(body('abcd',true),{headers:{ETag:'"v1"','Content-Length':'10'}});await settle();await b.run(700);
 assert.deepEqual(seen[1],{Range:'bytes=4-','If-Range':'"v1"'});
 b.calls[1].ok(body('ef',true),{status:206,headers:{ETag:'"v1"','Content-Length':'6'}});await settle();await b.run(1300);
 assert.equal(seen[2].Range,'bytes=6-');b.calls[2].ok(body('ghij'),{status:206,headers:{ETag:'"v1"','Content-Length':'4'}});await settle();await settle();
 assert.equal(got,'abcdefghij');
 got=null;net.blob('models/yacht.glb').then(async x=>got=await x.text());await settle();
 b.calls[3].ok(body('abcd',true),{headers:{ETag:'"v1"','Content-Length':'10'}});await settle();await b.run(700);
 b.calls[4].ok(body('NEW'),{status:200,headers:{ETag:'"v2"','Content-Length':'3'}});await settle();await settle();assert.equal(got,'NEW');
});
test('a stored file that cannot be decoded is thrown away and fetched again',async()=>{
 const files={'models/yacht.glb':5},b=browser(files),net=createAssetNet(b.host,{revisions:table(files)});
 net.blob('models/yacht.glb');await settle();b.calls[0].ok();await settle();await settle();assert.equal(b.shelf.size,1);await net.forget('models/yacht.glb');assert.equal(b.shelf.size,0);
 net.blob('models/yacht.glb');await settle();await settle();assert.equal(b.calls.length,2);
});
test('a login page or cut-off body is never accepted as an asset',async()=>{
 const b=browser({},{caches:false}),net=createAssetNet(b.host,{});let got=0;net.blob('models/yacht.glb').then(()=>got++);await settle();
 b.calls[0].ok('<html>',{headers:{'Content-Type':'text/html'}});await settle();assert.equal(got,0);await b.run(700);
 b.calls[1].ok('abc',{headers:{'Content-Length':'900'}});await settle();assert.equal(got,0);await b.run(1300);
 b.calls[2].ok('abc',{headers:{'Content-Length':'3'}});await settle();await settle();assert.equal(got,1);
});
test('lanes: what is in front of the player goes first',()=>{
 const sky=p=>/^sea_day/.test(p),sea={loc:'sea',site:'arch',sky};
 for(const p of['models/yacht.glb','vendor/draco/draco_decoder.wasm','sea_day_band.jpg','models/wonders/tex/water.webp'])assert.equal(assetLane(p,sea),0,p);
 assert.ok(assetLane('models/wonders/arch_near.glb',sea)<assetLane('models/wonders/cave_near.glb',sea));
 assert.ok(assetLane('models/fish_mahi.glb',sea)>assetLane('models/wonders/arch_far.glb',sea));
 assert.equal(assetLane('models/yacht.glb',{loc:'lake'}),3);assert.equal(assetLane('models/canoe.glb',{loc:'lake'}),0);
 assert.ok(assetLane('sea_night_band.jpg',sea)>1);
});
test('every bundled asset has a fingerprint and size that match the file',()=>{
 const root=path.join(__dirname,'..'),main=fs.readFileSync(path.join(root,'app_main.js'),'utf8'),at=main.indexOf('const revisions={"')+16;
 const rev=JSON.parse(main.slice(at,main.indexOf('}',at)+1)),crypto=require('node:crypto');
 for(const need of['models/yacht.glb','sea_day_band.jpg','models/wonders/arch.json','models/wonders/arch_near.glb','models/wonders/tex/water.webp','vendor/draco/draco_decoder.wasm'])assert.ok(rev[need],need);
 for(const [p,v]of Object.entries(rev)){const f=fs.readFileSync(path.join(root,p));assert.equal(v.slice(0,8),crypto.createHash('sha256').update(f).digest('hex').slice(0,8),p);assert.equal(parseInt(v.slice(8),36),f.length,p);}
});

/* ---- 抵達畫面 ---- */
function curtain(missing,net){
 const make=()=>({hidden:false,textContent:'',style:{},events:{},attrs:{},classList:{list:new Set(),add(c){this.list.add(c);},remove(c){this.list.delete(c);}},setAttribute(k,v){this.attrs[k]=v;},addEventListener(e,f){this.events[e]=f;},appendChild(){}});
 let now=0,poll=null;const parts={},el=Object.assign(make(),{querySelector:q=>parts[q]||(parts[q]=make())}),fade=make(),log=[];
 const host={document:{createElement:()=>el},navigator:{onLine:true},performance:{now:()=>now},setInterval:f=>{poll=f;return 1;},clearInterval:()=>{poll=null;}};
 const a=createArrival(host,{fade,net,missing,reveal:()=>log.push('reveal'),leave:{ok:()=>true,label:()=>'先回湖邊',go:()=>log.push('leave')}});
 return{a,el,parts,fade,log,go(ms){now+=ms;if(poll)poll();}};
}
test('the curtain stays down until the real boat and sky exist, with no time limit',()=>{
 let need=['釣魚艇','天空'];const bytes={items:2,loaded:0,total:4e6},c=curtain(()=>need,{pending:()=>bytes});let landed=0;
 assert.equal(c.a.hold('遠洋深藍',()=>landed++),true);for(let i=0;i<300;i++)c.go(1000);
 assert.deepEqual(c.log,[]);assert.ok(c.fade.classList.list.has('on'));assert.match(c.parts.p.textContent,/釣魚艇、天空/);assert.equal(c.parts.button.hidden,false);
 bytes.loaded=3e6;c.go(200);assert.equal(c.parts.i.attrs['aria-valuenow'],75);bytes.items=1;bytes.loaded=0;bytes.total=1e6;c.go(200);assert.equal(c.parts.i.attrs['aria-valuenow'],75,'progress never runs backwards');
 need=[];c.go(200);assert.deepEqual(c.log,['reveal']);assert.equal(landed,1);assert.equal(c.a.active(),false);
});
test('nothing missing means no curtain, and leaving goes back exactly once',()=>{
 const c=curtain(()=>[],null);assert.equal(c.a.hold('湖',()=>{}),false);
 const d=curtain(()=>['釣魚艇'],{pending:()=>({items:1,loaded:0,total:9})});d.a.hold('遠洋',()=>d.log.push('landed'));d.go(21000);
 d.parts.button.events.click();d.parts.button.events.click();d.go(1000);assert.deepEqual(d.log,['leave']);
});
