const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(require.resolve('../'+file),'utf8');
const version=JSON.parse(read('version.json')).v;
const html=read('index.html');
const main=read('app_main.js');
const source=html.slice(html.indexOf('(async function loadGame(){'),html.lastIndexOf('</script>'));

test('published shell, service worker and both ends of the shipped game agree',()=>{
  assert.match(version,/^\d{14}$/);
  assert.ok(source.includes("const version='"+version+"'"));
  assert.ok(html.includes("const total=Number('"+Buffer.byteLength(main)+"')"));
  assert.ok(main.startsWith('/*APPV:'+version+'*/'));
  assert.ok(main.trimEnd().endsWith('/*ENDAPPV:'+version+'*/'));
  assert.ok(main.includes("const APP_VER='"+version+"'"));
  assert.ok(read('sw.js').includes("const VER='swamp-"+version+"'"));
});

// A deterministic clock to check no-progress deadlines even on slow CI.
async function boot(mode){
  const calls=[],timers=new Map(),events={},nav=[],note={},button={disabled:true,
    addEventListener(type,fn){this[type]=fn;},removeEventListener(type){delete this[type];}};
  let id=0,now=0,executions=0;
  function schedule(fn,ms){
    if(ms<2000){queueMicrotask(fn);return;}
    timers.set(++id,{fn,at:now+ms});return id;
  }
  function advance(ms){
    now+=ms;
    for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.fn();}
  }
  const ctx={
    URL,TextDecoder,AbortController,window:{THREE:{GLTFLoader:1,DRACOLoader:1}},
    navigator:{onLine:mode!=='offline'},location:{href:'https://example.test/game/?src=pwa#lake',replace:url=>nav.push(url)},
    setTimeout:schedule,clearTimeout:n=>timers.delete(n),
    document:{
      addEventListener(event,fn){events[event]=fn;},
      createElement(){return {remove(){}};},
      getElementById(id){return id==='loadNote'?note:button;},
      body:{appendChild(s){assert.equal(s.textContent,main);executions++;ctx.window.__GAME_READY=true;}}
    },
    async fetch(url,options){
      calls.push([url,options.cache]);
      if(mode==='offline')throw new TypeError('network');
      if(mode==='http')return {ok:false,status:503};
      if(mode==='no-body')return {ok:true,text:async()=>main};
      if(mode==='malformed')return {ok:true,text:async()=>'<html>gateway</html>'};
      const parts=Buffer.from(main);
      let pos=0;
      return {ok:true,body:{getReader(){return {async read(){
        if(pos===parts.length)return {done:true};
        advance(mode==='stalled'?21000:6700);
        if(options.signal.aborted)throw new Error('aborted');
        const value=parts.subarray(pos,pos+287347);
        pos+=value.length;
        return {done:false,value};
      }}}}};
    }
  };
  if(mode==='engine')delete ctx.window.THREE;
  const run=vm.runInNewContext(source,ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(executions,0,'must await deferred 3D scripts');
  if(mode==='late-engine'){advance(21000);assert.equal(button.disabled,false);}
  events.DOMContentLoaded();
  await run;
  assert.equal(timers.size,0);
  return {nav,button,note,calls,executions,now};
}

test('valid streaming game over 18 seconds is accepted once, including split UTF-8',async()=>{
  const x=await boot('slow');
  assert.ok(x.now>18000);assert.equal(x.calls.length,1);assert.equal(x.executions,1);
});
test('engine can finish after slow warning and a non-streaming response can boot',async()=>{
  for(const mode of ['late-engine','no-body']){
    const x=await boot(mode);assert.equal(x.executions,1);assert.equal(x.button.click,undefined);
  }
});
test('stalls, gateway pages and server errors have bounded retries and explicit recovery',async()=>{
  for(const [mode,re] of [['stalled',/逾時/],['malformed',/格式/],['http',/503/],['offline',/網路/],['engine',/引擎/]]){
    const x=await boot(mode);
    assert.equal(x.executions,0);assert.equal(x.nav.length,0);assert.match(x.note.textContent,re);
    const caches=['offline','engine'].includes(mode)?['default']:['default','reload','reload'];
    assert.deepEqual(x.calls.map(c=>c[1]),caches);
    assert.equal(x.button.disabled,false);
    x.button.click({preventDefault(){},stopImmediatePropagation(){}});
    const url=new URL(x.nav[0]);
    assert.equal(url.searchParams.get('src'),'pwa');assert.equal(url.hash,'#lake');
    assert.ok(url.searchParams.has('bootRetry'));
  }
});
test('service worker revalidates only this game document, never clears shared storage',async()=>{
  const events={},calls=[];
  let claimed=false;
  const ctx={URL,Response,self:{
    registration:{scope:'https://example.org/swamp-angler/'},
    addEventListener:(type,fn)=>events[type]=fn,clients:{claim(){claimed=true;}}
  },fetch:(req,opts)=>{calls.push([req.url,opts.cache]);return Promise.reject(Error('offline'));}};
  vm.runInNewContext(read('sw.js'),ctx);
  events.activate({waitUntil(){}});
  assert.ok(claimed);
  for(const [path,mode,method] of [['','navigate','GET'],['index.html?src=pwa','navigate','GET'],
    ['app_main.js','same-origin','GET'],['docs/','navigate','GET'],['index.html','navigate','POST']]){
    const request={url:ctx.self.registration.scope+path,mode,method};
    let task;
    events.fetch({request,respondWith:t=>task=t});
    if(task)assert.match(await (await task).text(),/重新載入/);
  }
  assert.deepEqual(calls.map(c=>c[1]),['no-cache','no-cache']);
});
