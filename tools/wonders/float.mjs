/* 去掉飄在空中的碎殼：把同一層級所有網格依頂點位置連通，最低點高於水面 1.5 公尺的整塊刪掉 */
export function dropFloating(doc,label,minY=1.5){
  const prims=[];for(const nd of doc.getRoot().listNodes())if(nd.getMesh())for(const p of nd.getMesh().listPrimitives())prims.push(p);
  const id=new Map(),par=[],low=[],cnt=[];const find=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a];}return a;};const e=[0,0,0];const maps=[];
  for(const p of prims){const P=p.getAttribute('POSITION'),n=P.getCount(),m=new Int32Array(n);for(let i=0;i<n;i++){P.getElement(i,e);const k=Math.round(e[0]*50)+','+Math.round(e[1]*50)+','+Math.round(e[2]*50);let v=id.get(k);if(v===undefined){v=par.length;id.set(k,v);par.push(v);low.push(e[1]);cnt.push(0);}m[i]=v;}maps.push(m);
    const I=p.getIndices().getArray();for(let i=0;i<I.length;i+=3){const a=find(m[I[i]]),b=find(m[I[i+1]]);if(a!==b){par[b]=a;low[a]=Math.min(low[a],low[b]);}const c=find(m[I[i+2]]),d=find(a);if(c!==d){par[c]=d;low[d]=Math.min(low[d],low[c]);}}}
  const bad=new Map();let cut=0,tot=0;
  prims.forEach((p,k)=>{const A=p.getIndices(),I=A.getArray(),m=maps[k],o=[];tot+=I.length/3;for(let i=0;i<I.length;i+=3){const r=find(m[I[i]]);if(low[r]>minY){bad.set(r,(bad.get(r)||0)+1);cut++;}else o.push(I[i],I[i+1],I[i+2]);}
    if(o.length<I.length){if(o.length)A.setArray(new I.constructor(o));else p.dispose();}});
  console.log(label,'tris',tot,'floating',cut,[...bad].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([r,n])=>n+'@y'+low[r].toFixed(0)).join(' '));return cut;}
