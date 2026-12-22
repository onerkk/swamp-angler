// A restored species may be known without a measured catch. Keep this state
// separate from zero, from an undiscovered species and from a measured record.
const CatchRecords=(()=>{
  function positive(x){
    if(typeof x==='string'&&x.trim())x=Number(x);
    return typeof x==='number'&&Number.isFinite(x)&&x>0?x:null;
  }
  function weight(x,digits=2){
    const n=positive(x);
    if(n===null)return '未記錄';
    if(n<.001)return '不足 1 g';
    return n<1?Math.round(n*1000)+' g':n.toFixed(digits)+' kg';
  }
  function length(x){
    const n=positive(x);
    return n===null?'未記錄':Math.round(n*100)+' 公分';
  }
  function count(r,unit='尾'){
    const n=positive(r?.n);
    return n===null?'已發現':(r.partial?'至少 ':'')+n.toLocaleString('zh-TW')+' '+unit;
  }
  function date(x){
    const n=positive(x);
    if(n===null)return null;
    const d=new Date(n);
    return Number.isFinite(d.valueOf())?d:null;
  }
  function record(old){
    // The old compensation flow stored 1 as a discovery flag, not a count.
    const r=old&&typeof old==='object'&&!Array.isArray(old)?{...old}:{partial:true};
    if(positive(old)>1&&Number.isSafeInteger(+old))r.n=+old;
    const n=positive(r.n);
    if(!Number.isSafeInteger(n)){r.partial=true;delete r.n;}else r.n=n;
    for(const k of ['bw','bl']){
      const v=positive(r[k]);
      if(v===null)delete r[k];else r[k]=v;
    }
    if(r.md!=null)r.md=positive(r.md)||0;
    return r;
  }
  function hydrate(save){
    if(!save||typeof save!=='object')return;
    const dex=save.dex&&typeof save.dex==='object'?{...save.dex}:{};
    const incomplete=new Map();
    for(const id of Object.keys(dex)){
      if(!dex[id]){delete dex[id];continue;}
      const r=dex[id]=record(dex[id]);
      if(!r.bw||!r.bl||!r.n)incomplete.set(id,{missingW:!r.bw,missingL:!r.bl,times:new Set()});
    }
    save.dex=dex;
    // The log is capped and a fish can also be on display. Never add copies
    // from the cabin to a count, invent a date or overwrite a valid best.
    function recover(list,fromLog){
      if(!Array.isArray(list))return;
      for(const fish of list){
        const src=incomplete.get(fish?.id);if(!src)continue;
        const r=dex[fish.id],w=positive(fish.w),l=positive(fish.L);
        if(src.missingW&&w)r.bw=Math.max(w,r.bw||0);
        if(src.missingL&&l)r.bl=Math.max(l,r.bl||0);
        if(fromLog&&date(fish.t))src.times.add(+fish.t);
      }
    }
    if(incomplete.size){
      recover(save.catchLog,true);
      for(const k of ['mounts','fresh','sea'])recover(save.home?.[k],false);
      for(const [id,src] of incomplete){
        const r=dex[id];
        if(!r.n&&src.times.size){r.n=src.times.size;r.partial=true;}
      }
    }
    if(Array.isArray(save.quests))for(const q of save.quests)if(q&&typeof q==='object')q.prog=positive(q.prog)||0;
  }
  function add(previous,w,L,medal,now=Date.now()){
    const r=previous?record(previous):{f:now};
    r.n=(r.n||0)+1;
    if(positive(w))r.bw=Math.max(r.bw||0,+w);
    if(positive(L))r.bl=Math.max(r.bl||0,+L);
    r.md=Math.max(r.md||0,positive(medal)||0);
    return r;
  }
  return {weight,length,count,date,positive,hydrate,add};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CatchRecords;
