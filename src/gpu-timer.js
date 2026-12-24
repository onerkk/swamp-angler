/* 量顯示晶片實際花的時間。把一幀切成幾段（水下、倒影、實體、天空、水面、特效、後製），診斷資訊直接看得出卡在哪一段。
   只在部分幀取樣，一次只開一個計時器；瀏覽器不支援就整組不作用。 */
function createGpuTimer(gl,every=24){
  const ext=gl&&gl.getExtension&&typeof gl.beginQuery==='function'?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;
  const free=[],wait=[],ms={};let n=0,on=false,cur=null;
  const close=()=>{if(!cur)return;gl.endQuery(ext.TIME_ELAPSED_EXT);wait.push(cur);cur=null;};
  function begin(){if(!ext)return;poll();on=++n%every===0&&wait.length<48;}
  /* 從這裡開始算 name 這一段，前一段同時結束 */
  function mark(name){if(!on)return;close();const q=free.pop()||gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);cur={q,name};}
  function end(){if(on)close();on=false;}
  function poll(){
    if(wait.length&&gl.getParameter(ext.GPU_DISJOINT_EXT)){while(wait.length)free.push(wait.shift().q);return;}
    const got={};while(wait.length&&gl.getQueryParameter(wait[0].q,gl.QUERY_RESULT_AVAILABLE)){const w=wait.shift();got[w.name]=(got[w.name]||0)+gl.getQueryParameter(w.q,gl.QUERY_RESULT)/1e6;free.push(w.q);}
    for(const k in got)ms[k]=ms[k]===undefined?got[k]:ms[k]*.7+got[k]*.3;
  }
  return{begin,mark,end,supported:!!ext,ms,
    text(){if(!ext)return'此瀏覽器不提供';const k=Object.keys(ms);return k.length?k.map(x=>x+' '+ms[x].toFixed(1)).join('／')+'　合計 '+k.reduce((a,x)=>a+ms[x],0).toFixed(1):'尚未取得';},
    reset(){for(const k in ms)delete ms[k];}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createGpuTimer};
