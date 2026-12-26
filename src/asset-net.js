/* ===== 素材下載管理 =====
   以前每個模組各自下載：出海時二十幾種魚、景觀、船、天空照片同時搶頻寬，網路一慢，最重要的船和天空反而最後才到；
   失敗的檔案沒有人重試，GitHub Pages 每次部署又會讓所有檔案的快取失效，玩家每次更新都要整套重抓。
   現在所有素材都經過這裡：
   1. 依「眼前需要」排先後（車道 0 最急），急件來了，還沒下載多少的慢件先讓路。
   2. 斷線、停滯、伺服器忙碌會一直重試；只有檔案真的不存在才回報失敗。
   3. 下載好的檔案依內容指紋存進手機，更新版本後只重抓有變的檔案。
   4. 有些電信網路連 GitHub 每秒只有幾十 KB。同一份檔案另外可以從 jsDelivr（鏡像這個公開倉庫的固定版本）拿，
      邊下載邊量兩邊速度，走快的那一條；鏡像來的檔案一律核對 SHA-256，不符就改回本站。 */
function createAssetNet(host,options={}){
const {revisions={},cacheName='swamp-angler-assets',limit=8,stall=20000,mirror='',report=()=>{}}=options;
const setT=(f,ms)=>host.setTimeout(f,ms),clearT=t=>host.clearTimeout(t),clock=()=>host.performance?host.performance.now():Date.now();
const LAZY=2;            // 這個車道以後的檔案不是眼前要看的
const jobs=new Map(),queue=[],running=new Set();
const LINE={site:{base:'',rate:0,at:0,bad:0,off:0,n:0},mirror:{base:mirror,rate:0,at:0,bad:0,off:mirror?0:Infinity,n:0}};
const stats={requests:0,cached:0,downloaded:0,bytes:0,retries:0,stalls:0,yielded:0,failed:0,lastError:''};
let seq=0,paused=false,laneOf=()=>1,gate=()=>true,slots=limit,lookups=0;const lookQ=[];

/* ---------- 網址 ---------- */
function pathOf(url){
  const u=String(url||'');if(!u||/^(data|blob|file|about):/i.test(u))return'';
  let p=u.split('#')[0].split('?')[0];
  if(/^https?:/i.test(p)){const base=host.document&&host.document.baseURI?String(host.document.baseURI).split('#')[0].split('?')[0].replace(/[^/]*$/,''):'';if(!base||!p.startsWith(base))return'';p=p.slice(base.length);}
  return p.replace(/^\.\//,'');
}
// 指紋表：前 8 碼是內容指紋，後面是檔案大小（36 進位），大小只用來估算進度
const tag=p=>{const v=revisions[p];return v?{digest:v.slice(0,8),size:parseInt(v.slice(8),36)||0}:null;};
const target=p=>{const t=tag(p);return t?p+'?v='+t.digest:p;};
const handles=url=>!!pathOf(url)&&typeof host.fetch==='function'&&typeof host.Blob==='function';

/* ---------- 手機上的長期存放 ---------- */
let storeP=null;
const within=(p,ms,other)=>new Promise(ok=>{const t=setT(()=>ok(other),ms);Promise.resolve(p).then(v=>{clearT(t);ok(v);},()=>{clearT(t);ok(other);});});
function store(){
  if(storeP)return storeP;
  storeP=(async()=>{try{return host.caches?await within(host.caches.open(cacheName),2500,null):null;}catch(_){return null;}})();
  return storeP;
}
/* 開機時先列一次存了哪些檔案：沒存的直接下載，不必每個檔案都去翻一次 */
let shelfP=null;
const shelf=()=>shelfP||(shelfP=(async()=>{const c=await store();if(!c)return new Set();const l=await within(c.keys(),4000,[]);return new Set(l.map(r=>String(r.url||r)));})());
const href=p=>new URL(target(p),host.document&&host.document.baseURI||undefined).href;
async function recall(p){
  if(!tag(p))return null;
  try{const c=await store();if(!c||!(await shelf()).has(href(p)))return null;const r=await within(c.match(target(p)),4000,null);if(!r)return null;const b=await within(r.blob(),8000,null);return b&&b.size?b:null;}catch(_){return null;}
}
/* 一次只寫一個檔案，不和解壓縮、畫面搶資源 */
let writing=Promise.resolve();
const keep=(p,blob)=>writing=writing.then(()=>write(p,blob));
async function write(p,blob){
  const t=tag(p);if(!t||t.size&&blob.size!==t.size)return;      // 網站剛更新、拿到的是別版檔案：照用，但不存在這個指紋底下
  try{const c=await store();if(c){await c.put(target(p),new host.Response(blob,{headers:{'Content-Type':blob.type||'application/octet-stream','Content-Length':String(blob.size)}}));(await shelf()).add(href(p));}}catch(e){stats.storeError=String(e&&e.name||e);}
}
// 存著的檔案解不開（寫入時被中斷、儲存空間損壞）：丟掉，下一次重新下載
async function forget(url){try{const c=await store();if(c){(await shelf()).delete(href(pathOf(url)));await c.delete(target(pathOf(url)));}}catch(_){}}
// 清掉舊版留下的檔案。只動自己這一格，同網域其他應用的資料不碰。
async function sweep(){
  try{const c=await store();if(!c)return 0;let n=0;
    const alive=new Set(Object.keys(revisions).map(p=>new URL(target(p),host.document.baseURI).href));
    for(const r of await c.keys())if(!alive.has(String(r.url||r))){await c.delete(r);n++;}
    return n;}catch(_){return 0;}
}

/* ---------- 下載一次 ---------- */
/* 選線路：先各試一次，之後走比較快的；這個檔案剛在某條線失敗，就換另一條 */
function route(job){
  const t=tag(job.path),m=LINE.mirror;if(!t||m.off>clock()||!m.base)return'site';
  if(job.line&&job.failed)return job.line==='site'?'mirror':'site';
  if(!m.n)return'mirror';if(!LINE.site.n)return'site';
  return m.rate>=LINE.site.rate?'mirror':'site';
}
async function genuine(blob,digest){
  const c=host.crypto&&host.crypto.subtle;if(!c)return false;
  const h=new Uint8Array(await c.digest('SHA-256',await blob.arrayBuffer()));return[...h.slice(0,4)].map(v=>v.toString(16).padStart(2,'0')).join('')===digest;
}
class HTTPError extends Error{constructor(status,after){super('HTTP '+status);this.status=status;this.after=after;}}
async function attempt(job){
  const ctl=job.ctl=new host.AbortController(),name=job.line=route(job),line=LINE[name];let timer,dead=false,quiet=clock(),began=clock(),got=0;line.n++;
  const arm=()=>{clearT(timer);timer=setT(()=>{
      // 畫面在背景時瀏覽器會暫停連線，回來再重新計時
      if(host.document&&host.document.hidden){arm();return;}
      // 慢網路上伺服器會一個檔案接一個檔案送：這條線還有別的檔案在前進，就只是還沒輪到它，不能中斷重來
      if(clock()-line.at<stall*.75&&clock()-quiet<stall*6){timer=null;arm();return;}
      dead=true;stats.stalls++;ctl.abort();},stall);};
  arm();
  // 斷線或讓路之後從中斷的地方接著下載。伺服器上的檔案若已換版，If-Range 會讓它改回完整的新檔
  const from=job.parts&&job.etag&&name==='site'?job.loaded:0;
  try{
    const r=await host.fetch(line.base+(name==='site'?target(job.path):job.path),{signal:ctl.signal,cache:from?'no-store':job.tries>1&&name==='site'?'reload':'default',credentials:'same-origin',priority:job.now<=0?'high':'low',
      ...(from?{headers:{Range:'bytes='+from+'-','If-Range':job.etag}}:{})});
    if(r.status===416){job.parts=null;job.loaded=0;throw new Error('續傳位置不符');}
    if(!r.ok)throw new HTTPError(r.status,Number(r.headers&&r.headers.get&&r.headers.get('retry-after'))||0);
    const type=(r.headers&&r.headers.get&&r.headers.get('content-type')||'').split(';')[0];
    // 公共 Wi-Fi 的登入頁、代理伺服器的錯誤頁會用 200 回一份網頁
    if(/text\/html/i.test(type)&&!/\.html?$/i.test(job.path))throw new Error('收到網頁而不是素材');
    const encoded=r.headers&&r.headers.get&&r.headers.get('content-encoding'),length=encoded?0:Number(r.headers&&r.headers.get&&r.headers.get('content-length'))||0;
    const resumed=from&&r.status===206;if(!resumed){job.parts=[];job.loaded=0;}
    const tagged=r.headers&&r.headers.get&&r.headers.get('etag')||'';job.etag=length&&/^"/.test(tagged)?tagged:'';   // 壓縮過的內容不能接續
    if(length)job.total=job.loaded+length;
    let blob;
    if(r.body&&r.body.getReader){
      const reader=r.body.getReader(),parts=job.parts;arm();
      for(;;){const {done,value}=await reader.read();if(done)break;quiet=line.at=clock();arm();parts.push(value);got+=value.byteLength;job.loaded+=value.byteLength;for(const w of job.waiters)if(w.progress)w.progress(job.loaded,job.total);}
      if(length&&job.loaded!==job.total)throw new Error('下載不完整');
      blob=new host.Blob(parts,{type});job.parts=null;
    }else blob=await r.blob();
    if(!blob.size)throw new Error('空檔案');
    if(name==='mirror'){const t=tag(job.path);if(t.size&&blob.size!==t.size||!await genuine(blob,t.digest))throw Object.assign(new Error('鏡像內容不符'),{mirror:true});}
    measure(line,got||blob.size,clock()-began);line.bad=0;job.failed=false;
    return blob;
  }catch(e){
    if(!job.yield&&job.waiters.length){job.failed=true;line.bad++;
      if(name==='mirror'){if(e&&e.mirror||e&&e.status>=400||line.bad>=3){line.off=clock()+600000;report('asset-mirror',job.path+' '+(e&&e.message||e));}job.parts=null;job.loaded=0;job.etag='';}}
    if(name==='mirror'&&e&&e.status)throw new Error('鏡像 HTTP '+e.status);        // 鏡像沒有不代表檔案不存在
    if(dead)throw new Error('下載停滯');throw e;}
  finally{clearT(timer);job.ctl=null;}
}

/* 量速度：慢網路同時開太多檔案，每一個都拖很久；改成少量依序，重要的先完整到手 */
let flow=0;const recent=[];
function measure(line,bytes,ms){
  const r=bytes/Math.max(ms,60);line.rate=line.rate?line.rate*.6+r*.4:r;
  const now=clock();recent.push([now,bytes]);while(recent.length&&now-recent[0][0]>12000)recent.shift();
  const span=Math.max(1500,now-recent[0][0]+ms*.5),sum=recent.reduce((a,b)=>a+b[1],0);flow=sum/span;           // 位元組／毫秒 ＝ KB／秒
  slots=Math.min(limit,flow<70?2:flow<220?3:flow<600?5:limit);
}
/* ---------- 排隊 ---------- */
const lane=job=>{let v=Infinity;for(const w of job.waiters)v=Math.min(v,w.lane==null?laneOf(job.path):w.lane);return v===Infinity?9:v;};
function settle(job,error,blob){
  jobs.delete(job.path);
  for(const w of job.waiters.splice(0)){try{error?w.fail(error):w.done(blob);}catch(e){report('asset-callback',job.path+' '+(e&&e.message||e));}}
  pump();
}
function pump(){
  if(paused||!queue.length)return;
  for(let i=queue.length;i--;)if(!queue[i].waiters.length)jobs.delete(queue.splice(i,1)[0].path);   // 沒有人要了
  for(const j of queue)j.now=lane(j);
  queue.sort((a,b)=>a.now-b.now||a.seq-b.seq);
  let urgent=0,soon=0,lazy=0;for(const j of running){j.now=lane(j);if(j.now<=0)urgent++;else if(j.now<LAZY)soon++;else lazy++;}
  const want=queue.filter(j=>j.now<=0).length;
  // 眼前必要的東西在等：其他全部讓出頻寬。下載到一半的先停，之後從中斷處接著下載；快好的就讓它做完
  const strict=gate();
  if(want&&strict)for(const j of [...running])if(j.now>0&&j.ctl&&!j.yield&&(j.etag||!j.loaded)&&j.loaded<.8*(j.total||1e9)){j.yield=true;stats.yielded++;j.ctl.abort();}
  while(queue.length){
    const j=queue[0];if(running.size>=slots&&!(j.now<=0&&urgent<6))break;      // 名額滿了，急件還是可以立刻開始
    if(j.now>0&&urgent>0&&(strict||running.size>=Math.max(2,slots-1)))break;   // 抵達前：急件到齊才開始其他的。抵達後：急件只是優先，不能讓岩壁貼圖一直等
    if(j.now>=LAZY&&soon>0&&lazy>=2)break;          // 眼前的景色還沒到齊，魚和音效只留兩條
    queue.shift();if(j.now<=0)urgent++;else if(j.now<LAZY)soon++;else lazy++;
    run(j);
  }
}
async function run(job){
  running.add(job);job.tries++;
  try{
    const blob=await attempt(job);running.delete(job);stats.downloaded++;stats.bytes+=blob.size;job.done=true;keep(job.path,blob);
    settle(job,null,blob);
  }catch(e){
    running.delete(job);if(!job.etag){job.parts=null;job.loaded=0;}
    if(job.yield){job.yield=false;job.tries--;queue.push(job);pump();return;}
    if(!job.waiters.length){jobs.delete(job.path);pump();return;}
    const status=e&&e.status||0,gone=status>=400&&status<500&&![408,425,429].includes(status);
    stats.lastError=job.path+' '+(e&&e.message||e);
    if(gone&&job.tries>=3){stats.failed++;report('asset-missing',stats.lastError);settle(job,e);return;}
    stats.retries++;if(job.tries===3)report('asset-slow',stats.lastError);
    if(status===429||status>=500)slots=2;
    const wait=Math.max((e&&e.after||0)*1000,Math.min(15000,600*Math.pow(2,job.tries-1)));
    const again=()=>{if(!job.sleep)return;clearT(job.sleep);job.sleep=null;job.seq=++seq;queue.push(job);pump();};
    job.wake=again;job.sleep=setT(again,wait);
    pump();
  }
}
// 網路恢復、從背景回來：不等倒數，立刻重試
function wakeAll(){for(const j of jobs.values())if(j.sleep&&j.wake)j.wake();}
if(host.addEventListener)host.addEventListener('online',wakeAll);
if(host.document&&host.document.addEventListener)host.document.addEventListener('visibilitychange',()=>{if(!host.document.hidden)wakeAll();});

function nextLookup(){while(lookups<12&&lookQ.length){lookups++;let k=0;if(lookQ.length>1){let best=Infinity;lookQ.forEach((q,i)=>{const v=lane(q);if(v<best){best=v;k=i;}});}const j=lookQ.splice(k,1)[0];recall(j.path).then(b=>{lookups--;nextLookup();
    if(jobs.get(j.path)!==j)return;if(b){stats.cached++;j.done=true;settle(j,null,b);return;}
    if(!j.waiters.length){jobs.delete(j.path);return;}j.seq=++seq;queue.push(j);pump();});}}
function blob(url,opt={}){
  const p=pathOf(url);stats.requests++;
  return new Promise((done,fail)=>{
    let j=jobs.get(p);const w={done,fail,progress:opt.progress,lane:opt.lane};
    if(opt.signal){if(opt.signal.aborted){fail(new Error('aborted'));return;}opt.signal.addEventListener('abort',()=>{const o=jobs.get(p);if(o){const i=o.waiters.indexOf(w);if(i>=0)o.waiters.splice(i,1);if(!o.waiters.length&&o.ctl)o.ctl.abort();}fail(Object.assign(new Error('aborted'),{name:'AbortError'}));},{once:true});}
    if(!j){j={path:p,waiters:[],tries:0,loaded:0,total:(tag(p)||{size:0}).size,seq:++seq};jobs.set(p,j);j.waiters.push(w);lookQ.push(j);nextLookup();}
    else{j.waiters.push(w);if(j.sleep==null)pump();}
  });
}
const buffer=async(url,opt)=>{const b=await blob(url,opt);return b.arrayBuffer?b.arrayBuffer():new host.Response(b).arrayBuffer();};
const text=async(url,opt)=>{const b=await blob(url,opt);return b.text?b.text():new host.Response(b).text();};
const json=async(url,opt)=>JSON.parse(await text(url,opt));
// 給原本用 fetch 的音效、語音模組：介面一樣，走同一條排隊
const fetchLike=async(url,opt={})=>{if(!handles(url))return host.fetch(url,opt);const b=await blob(url,{signal:opt.signal,lane:opt.lane});const r=new host.Response(b,{status:200,headers:{'Content-Type':b.type||'application/octet-stream'}});try{Object.defineProperty(r,'url',{value:new URL(target(pathOf(url)),host.document.baseURI).href});}catch(_){}return r;};
/* 先存進手機、還不解碼：在湖邊閒著時先把出海要用的抓好 */
async function prefetch(list){let n=0;for(const p of list){const t=tag(p);if(!t||jobs.has(p))continue;const c=await store();if(!c)return n;try{if((await shelf()).has(href(p)))continue;await blob(p,{lane:3});n++;}catch(_){}}return n;}
/* 眼前必要的檔案還差多少 */
function pending(max=0){let items=0,loaded=0,total=0;const waiting=[];for(const j of jobs.values()){if(lane(j)>max)continue;items++;loaded+=Math.min(j.loaded,j.total||j.loaded);total+=j.total||j.loaded;waiting.push(j.path);}return{items,loaded,total,waiting,retrying:[...jobs.values()].some(j=>j.sleep&&lane(j)<=max)};}
return{handles,pathOf,target,blob,buffer,text,json,fetch:fetchLike,prefetch,pending,sweep,forget,pump,stats,
  setLanes(fn,hold){laneOf=fn;if(hold)gate=hold;pump();},lines:LINE,pause(v){paused=!!v;if(!v)pump();},
  snapshot:()=>({...stats,queue:queue.length,running:[...running].map(j=>j.path),slots,flow:Math.round(flow),site:Math.round(LINE.site.rate),mirror:mirror?LINE.mirror.off>clock()?-1:Math.round(LINE.mirror.rate):0})};
}

/* 接上 three.js 的載入器：FileLoader（模型、HDR、解壓縮程式）與 ImageLoader（貼圖） */
function installAssetNet(T,net,host=globalThis){
  if(!net||T.__assetNet)return;T.__assetNet=true;
  const file=T.FileLoader.prototype.load,image=T.ImageLoader.prototype.load;
  const full=(l,url)=>l.manager.resolveURL((l.path!==undefined?l.path:'')+(url===undefined?'':url));
  T.FileLoader.prototype.load=function(url,ok,progress,fail){
    const u=full(this,url);if(!net.handles(u))return file.call(this,url,ok,progress,fail);
    const m=this.manager,type=this.responseType||'text',kind=type==='arraybuffer'?'buffer':type==='json'?'json':type==='blob'?'blob':'text';
    m.itemStart(u);
    net[kind](u,{progress:progress&&((loaded,total)=>progress({lengthComputable:total>0,loaded,total}))}).then(
      data=>{try{if(ok)ok(data);}finally{m.itemEnd(u);}},
      e=>{if(fail)fail(e);else console.error(e);m.itemError(u);m.itemEnd(u);}).catch(e=>console.error(e));
    return undefined;
  };
  T.ImageLoader.prototype.load=function(url,ok,progress,fail){
    const u=full(this,url);if(!net.handles(u))return image.call(this,url,ok,progress,fail);
    const m=this.manager,im=host.document.createElementNS('http://www.w3.org/1999/xhtml','img');
    m.itemStart(u);im.__assetURL=net.pathOf(u).split('/').pop();
    const bad=e=>{if(fail)fail(e);m.itemError(u);m.itemEnd(u);};let again=true;
    const show=()=>net.blob(u).then(b=>{const o=host.URL.createObjectURL(b);
      im.onload=()=>{im.onload=im.onerror=null;host.URL.revokeObjectURL(o);try{if(ok)ok(im);}finally{m.itemEnd(u);}};
      im.onerror=()=>{host.URL.revokeObjectURL(o);if(again){again=false;net.forget(u).then(show);}else bad(new Error('圖片無法解碼 '+u));};im.src=o;},bad);show();
    return im;
  };
  /* 岩壁、地面、水草這些大圖：在背景解好碼再交給遊戲。用一般圖片的話，2048 的圖會在「第一次被畫到」那一格才解碼，畫面停 70 毫秒。
     ImageBitmap 不理會上傳時的上下翻轉，所以解碼時就照貼圖的設定翻好；解不開就退回一般圖片。 */
  const picture=T.TextureLoader&&T.TextureLoader.prototype.load,early=/^models\/(wonders\/tex|underwater)\//;
  if(picture&&host.createImageBitmap&&/Chrome\//.test(host.navigator?.userAgent||''))T.TextureLoader.prototype.load=function(url,ok,progress,fail){
    const u=full(this,url),path=net.handles(u)&&net.pathOf(u);if(!path||!early.test(path))return picture.call(this,url,ok,progress,fail);
    const m=this.manager,t=new T.Texture();m.itemStart(u);
    const opt=()=>({imageOrientation:t.flipY?'flipY':'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
    net.blob(u).then(b=>host.createImageBitmap(b,opt())).then(im=>{
      const size=typeof budgetImageSize==='function'&&host.__resourcePolicy?budgetImageSize(im.width,im.height,host.__resourcePolicy):im;
      return size.width<im.width?host.createImageBitmap(im,{resizeWidth:size.width,resizeHeight:size.height,resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'}):im;
    }).then(im=>{t.image=im;t.format=/\.jpe?g$/i.test(path)?T.RGBFormat:T.RGBAFormat;t.needsUpdate=true;try{if(ok)ok(t);}finally{m.itemEnd(u);}},()=>{
      m.itemEnd(u);picture.call(this,url,x=>{t.image=x.image;t.format=x.format;t.needsUpdate=true;if(ok)ok(t);},progress,fail);}).catch(e=>console.error(e));
    return t;
  };
}

/* 哪些檔案是眼前要看的。scope：{loc 地點, site 秘境 id, sky(路徑) 是否為現在這個時段的天空照片} */
function assetLane(path,scope){
  const p=path,l=scope.loc||'lake';
  if(/^voices\//.test(p))return 0;                                              // 角色正要開口，不能排在貼圖後面
  if(/^vendor\//.test(p))return 0;                                             // 解壓縮程式：所有模型都要等它
  if(/^models\/wonders\/tex\/water\.webp$|^models\/(human|arms|rod_real2)/.test(p))return 0;
  if(p==='models/yacht.glb')return l==='sea'?0:3;
  if(p==='models/canoe.glb')return l==='sea'||l==='ice'?3:0;
  if(/^[^/]*_(band|full)\.jpg$/.test(p))return scope.sky?(scope.sky(p)?0:scope.next&&scope.next(p)?.8:2):p.startsWith(l+'_')?0:2;
  if(l!=='sea'&&/^models\/wonders\/tex\/(trees|trees_n)\.webp$|^models\/wonders\/tex\/s\/(lime|grass|snow)_d/.test(p))return 0;   // 湖岸山林：樹與地面
  if(l!=='sea'&&/^models\/wonders\/(trees\.glb|tex\/(leaf_|bark_|lime_|grass_d|snow_d))/.test(p))return .5;
  if(/^models\/wonders\//.test(p)){
    if(scope.arrive&&(p.startsWith('models/wonders/'+scope.arrive+'.')||p.startsWith('models/wonders/'+scope.arrive+'_near')||scope.arrive===scope.site&&/\/tex\/[^/]+$/.test(p)))return 0;
    if(scope.site&&p.startsWith('models/wonders/'+scope.site))return l==='sea'||scope.site==='cave'?.5:1;
    if(/coral_near/.test(p))return l==='sea'?1.2:2.5;                           // 珊瑚特寫：只有海上的水下鏡頭用
    if(/critters|relic|speleo/.test(p))return 2;
    return /_far\.glb$|\/tex\//.test(p)?1:1.5;
  }
  if(/^models\/underwater\//.test(p))return l==='sea'?1.5:.8;                  // 水草：湖邊第一次拋竿後就會用到
  if(p==='rock_reef.glb')return l==='sea'?.5:3;                                 // 礁灰岩：海上的礁岩釣點與環礁才用得到
  if(/^models\/lod\//.test(p))return 3;
  if(/^models\/(fish_|crust_)|^models\/(bluegill|crappie|lmbass|smbass|channel|flathead|gar|barra|grouper|tuna|marlin|ribbon|king_v2|trout|pike|tigershark|gwhite|dolphin|whale|whale2|gull|eagle|gator|flyfish)\.glb$/.test(p))return 2;
  if(/^music\/bgm\//.test(p))return 1.1;                                     // 背景音樂：排在眼前的場景後面、其他音效前面
  if(/\.(mp3|ogg|m4a|hdr)$/.test(p))return 2;
  if(/^(shop|media\/|music\/)/.test(p))return 2;
  return 1;
}
/* 音效走同一條排隊，排在畫面之後 */
const assetFetch=(url,opt)=>typeof window!=='undefined'&&window.__NET?window.__NET.fetch(url,opt):fetch(url,opt);
if(typeof module!=='undefined'&&module.exports)module.exports={assetFetch,createAssetNet,installAssetNet,assetLane};
