/* ===== 抵達畫面 =====
   船、天空、水面都是真的之後才拉開黑幕。以前最多等 10 秒就放行，網路慢時會看到備用的方塊船和程式算的假天空。
   等待時顯示正在下載什麼、還差多少；網路一直不穩時可以先回湖邊，不會被困在黑幕裡。 */
function createArrival(host,{fade,net,missing,reveal,leave}){
const doc=host.document,el=doc.createElement('div');el.id='arrival';el.hidden=true;
el.innerHTML='<b></b><p role="status"></p><i role="progressbar" aria-label="下載進度"><u></u></i><small></small><button type="button" class="btn" hidden></button>';
fade.appendChild(el);
const [title,note,bar,fill,size,button]=['b','p','i','u','small','button'].map(q=>el.querySelector(q));
let timer=0,name='',since=0,moved=0,last='',peak=0,done=null,floor=0;
const MB=n=>(n/1048576).toFixed(1);
function stop(){if(timer)host.clearInterval(timer);timer=0;el.hidden=true;fade.classList.remove('wait');button.hidden=true;}
function finish(){const f=done;done=null;stop();reveal();if(f)f();}
function tick(){
  if(!done)return;
  const need=missing();if(!need.length){finish();return;}
  const now=host.performance.now(),p=net?net.pending(0):{items:0,loaded:0,total:0};
  // 已經完成的檔案不會再出現在待下載清單：用看過的最大總量當分母，進度只會往前
  peak=Math.max(peak,p.total);const got=Math.max(floor,peak?1-(p.total-p.loaded)/peak:0);floor=Math.min(.99,got);
  const key=p.items+'/'+p.loaded;if(key!==last){last=key;moved=now;}
  if(now-since<450)return;                       // 很快就好的時候不閃一下
  el.hidden=false;fade.classList.add('wait');title.textContent='前往'+name;
  note.textContent=p.items?'正在下載'+need.join('、'):'正在布置'+need.join('、');
  fill.style.transform='scaleX('+floor.toFixed(3)+')';bar.setAttribute('aria-valuenow',Math.round(floor*100));
  size.textContent=host.navigator.onLine===false?'目前沒有網路，連上後會自動繼續'
    :p.items&&now-moved>9000?'網路不穩，正在自動重試':peak?'已下載 '+MB(peak-(p.total-p.loaded))+' / '+MB(peak)+' MB':'';
  if(leave&&now-since>20000&&leave.ok()){button.hidden=false;button.textContent=leave.label();}
}
button.addEventListener('click',()=>{if(!done)return;done=null;stop();leave.go();});
return{
  /* 還缺東西就接手黑幕並回傳 true；齊了回傳 false，照原本的方式拉開 */
  hold(place,after){if(!missing().length)return false;name=place;done=after||(()=>{});since=moved=host.performance.now();last='';peak=0;floor=0;fade.classList.add('on');
    if(timer)host.clearInterval(timer);timer=host.setInterval(tick,200);tick();return true;},
  active:()=>!!done,tick};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createArrival};
