const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/y.js'),'utf8').split('/* ===== 安裝到桌面')[0];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const A={uid:'a',displayName:'甲'}, B={uid:'b',displayName:'乙'};
function deferred(){
  let resolve,reject;
  const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});
  return {promise,resolve,reject};
}
// Exercise the actual popup, retry and progress paths without connecting to Google or writing real saves.
function fixture({remembered=false,test=false,saveData=false,read=async()=>({exists:false})}={}){
  const requests=[],observers=[],popups=[],timers=new Map(),toasts=[],stored=new Map(),writes=[],applied=[];
  if(remembered) stored.set('swampAngler.cloud','1');
  const ui={},auth={
    setPersistence:async()=>{},
    getRedirectResult(){throw new Error('unexpected redirect');},
    onAuthStateChanged(cb){
      const o={cb};observers.push(o);return ()=>{o.cancelled=true;};
    },
    signInWithPopup(){ const p=deferred();popups.push(p);return p.promise; }
  };
  const authFactory=()=>auth;
  authFactory.Auth={Persistence:{LOCAL:'local'}};
  authFactory.GoogleAuthProvider=class{setCustomParameters(opts){assert.equal(opts.prompt,'select_account');}};
  const firestore=()=>({collection:()=>({doc:uid=>({get:()=>read(uid),set:async data=>writes.push({uid,data})})})});
  const sandbox={
    navigator:{connection:{saveData}},location:{pathname:'/'},console,
    localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
    window:{FIREBASE_CFG:{},addEventListener(){}},
    firebase:{initializeApp(){},auth:authFactory,firestore},
    document:{
      createElement:()=>({style:{},addEventListener(){},setAttribute(k,v){this[k]=v;},remove(){this.removed=true;}}),
      body:{appendChild(gate){ui.gate=gate;}},head:{appendChild(s){requests.push(s);}},
      getElementById:()=>({insertAdjacentElement(_,line){ui.line=line;}}),addEventListener(){}
    },
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}
  };
  vm.createContext(sandbox);vm.runInContext(source,sandbox);
  const api=sandbox.createCloud({test,save:()=>({lv:1}),apply:s=>applied.push(s),toast:m=>toasts.push(m)});
  async function load(){
    requests[0].onload();
    await tick();
    for(const req of requests.slice(1))req.onload();
    await tick();
  }
  async function fire(ms){
    const fn=[...timers.keys()].find(k=>timers.get(k)===ms);
    assert.ok(fn,'deadline '+ms+' should be armed');
    timers.delete(fn);fn();await tick();
  }
  return {api,requests,ui,timers,observers,popups,writes,applied,load,fire,toasts};
}
test('no guest startup requests, SDK warms only on demand and respects the data saver',async()=>{
  const {api,requests,observers,load}=fixture();
  assert.equal(requests.length,0);
  api.warmLogin();api.warmLogin();
  assert.equal(requests.length,1);
  await load();
  assert.deepEqual(requests.map(s=>s.src.match(/firebase-(\w+)-compat/)[1]),['app','auth','firestore']);
  assert.equal(observers.length,0);
  assert.equal(api.status().state,'out');
  const saving=fixture({saveData:true});
  saving.api.warmLogin();
  assert.equal(saving.requests.length,0);
});
test('manual login coalesces clicks, retries only a failed module, waits for account choice and allows another try after cancellation',async()=>{
  const {api,requests,ui,observers,popups,toasts}=fixture();
  const p=api.login();api.login();
  assert.match(api.status().detail,/準備.*請稍候/);
  assert.match(ui.line.textContent,/準備/);
  assert.equal(requests.length,1);
  requests[0].onload();await tick();
  assert.equal(requests.length,3,'auth and firestore must start together');
  requests[1].onload();requests[2].onerror();await p;
  assert.equal(api.status().state,'out');
  assert.match(api.status().detail,/再試/);
  const retry=api.login();await tick();
  assert.equal(requests.length,4);
  assert.equal(requests[3].src,requests[2].src);
  requests[3].onload();await tick();
  observers[0].cb(null);await tick();
  assert.match(api.status().detail,/選擇帳號/);
  api.login();assert.equal(popups.length,1);
  popups[0].reject({code:'auth/popup-closed-by-user'});await retry;
  assert.match(toasts.at(-1),/關掉/);
  assert.equal(api.status().state,'out');
  const second=api.login();assert.equal(popups.length,2);
  popups[1].reject({code:'auth/popup-blocked'});await second;
  assert.match(toasts.at(-1),/擋住/);
  assert.equal(api.status().state,'out');
});
test('a stalled SDK download is retryable and a late auth callback after timeout is ignored',async()=>{
  const {api,requests,observers,popups,applied,fire}=fixture();
  const first=api.login();await fire(15000);await first;
  assert.ok(requests[0].removed);
  const second=api.login();requests[1].onload();await tick();
  requests[2].onload();requests[3].onload();await tick();
  await fire(15000);await second;
  assert.ok(observers[0].cancelled);
  observers[0].cb(A);await tick();
  assert.equal(api.status().state,'out');
  assert.deepEqual(applied,[]);
  assert.equal(popups.length,0);
});
test('background restore retries, shows progress, and never uploads before checking the stored save',async()=>{
  const doc=deferred();
  const {api,requests,fire,observers,popups,ui,writes,applied}=fixture({remembered:true,read:()=>doc.promise});
  assert.equal(api.status().state,'waiting');
  assert.match(ui.line.textContent,/確認.*請稍候/);
  api.login();assert.equal(requests.length,1);
  requests[0].onerror();await tick();
  assert.match(ui.line.textContent,/自動重試/);
  await fire(5000);
  requests[1].onload();await tick();requests[2].onload();requests[3].onload();await tick();
  observers[0].cb(A);await tick();
  assert.equal(popups.length,0);
  assert.match(api.status().detail,/比對/);
  api.dirty();await fire(6000);assert.deepEqual(writes,[]);
  doc.resolve({exists:true,data:()=>({save:{lv:10}})});await tick();
  assert.equal(applied[0].lv,10);
  assert.deepEqual(writes,[]);
  assert.equal(api.status().sync,'ok');
});
test('test account gate remains closed during sign-in and a non-owner session',async()=>{
  const {api,load,observers,ui}=fixture({test:true});
  assert.match(ui.gate.innerHTML,/disabled/);
  await load();
  observers[0].cb(A);await tick();
  assert.match(ui.gate.innerHTML,/沒有測試權限/);
  assert.equal(ui.gate.removed,undefined);
  assert.equal(api.status().owner,false);
});
test('switching account while unpacking a save drops the previous account result',async()=>{
  const doc=deferred();
  const {load,observers,applied,api,writes}=fixture({remembered:true,read:uid=>uid==='a'?doc.promise:new Promise(()=>{})});
  await load();
  observers[0].cb(A);
  const data={save:{lv:41}};
  // Switch as soon as the backup scan yields, after the first uid check.
  Object.defineProperty(data,'m2p',{get(){queueMicrotask(()=>observers[0].cb(B));}});
  doc.resolve({exists:true,data:()=>data});
  await tick();
  assert.equal(api.status().name,'乙');
  assert.deepEqual(applied,[]);
  assert.deepEqual(writes,[]);
});
test('a stale daily backup read cannot redirect a write to another account',async()=>{
  const backup=deferred();
  let reads=0;
  const {load,observers,writes,api}=fixture({remembered:true,read:uid=>{
    if(uid==='b')return new Promise(()=>{});
    return ++reads===1?Promise.resolve({exists:false}):backup.promise;
  }});
  await load();observers[0].cb(A);await tick();
  assert.equal(reads,2);
  observers[0].cb(B);
  backup.resolve({exists:false});await tick();
  assert.deepEqual(writes,[]);
  assert.equal(api.status().name,'乙');
  assert.equal(api.status().sync,'pulling');
});
test('a restored session found during manual login needs no popup',async()=>{
  const {api,load,popups,observers,applied}=fixture({read:async()=>({exists:true,data:()=>({save:{lv:8}})})});
  const login=api.login();await load();
  observers[0].cb(A);await login;await tick();
  assert.equal(api.status().state,'in');
  assert.equal(popups.length,0);
  assert.equal(applied[0].lv,8);
});
