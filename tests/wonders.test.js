/* 秘境：資料完整、航行圖可走、船身不穿岩、魚線不進岩、獎勵與存檔。用正式的航行圖與正式程式碼測，不另外寫一份規則。 */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const root=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(root,'src',f),'utf8'),has=f=>fs.existsSync(path.join(root,f));
const W=src('wonders.js'),E=src('explore.js'),F=src('f.js');

const SPOTS=vm.runInNewContext(F.slice(F.indexOf('const SPOTS='),F.indexOf('const WXT='))+'SPOTS');const before=Array.from(SPOTS,s=>s.id);
const WONDERS=vm.runInNewContext(W.slice(W.indexOf('const WONDERS='),W.indexOf('function createWonders'))+'WONDERS',{SPOTS,Math});
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,'找不到程式片段 '+a);return s.slice(i,j);};
const evalObj=(s,a,b)=>vm.runInNewContext('('+cut(s,a,b).slice(a.length)+')');
const RELICS=evalObj(E,'const RELICS=',';\nconst WONDER_FACT'),FACT=evalObj(E,'const WONDER_FACT=',';\nfunction createExplore');

/* 8 位元 RGB PNG 解碼（只給測試用） */
function png(file){const b=fs.readFileSync(path.join(root,file));let p=8,w,h,bpp,z=[];while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);assert.equal(d[8],8);bpp={2:3,6:4}[d[9]];assert.ok(bpp);}else if(t==='IDAT')z.push(d);p+=12+n;}
  const r=zlib.inflateSync(Buffer.concat(z)),L=w*bpp,o=new Uint8Array(L*h);for(let y=0;y<h;y++){const f=r[y*(L+1)];for(let x=0;x<L;x++){const a=x>=bpp?o[y*L+x-bpp]:0,u=y?o[(y-1)*L+x]:0,c=x>=bpp&&y?o[(y-1)*L+x-bpp]:0;let v=r[y*(L+1)+1+x];if(f===1)v+=a;else if(f===2)v+=u;else if(f===3)v+=(a+u)>>1;else if(f===4){const q=a+u-c,A=Math.abs(q-a),B=Math.abs(q-u),C=Math.abs(q-c);v+=A<=B&&A<=C?a:B<=C?u:c;}o[y*L+x]=v;}}
  return{w,h,bpp,d:o};}
/* 把正式的取樣、推船、落點函式接上正式的航行圖 */
function harness(sea){
  const sites=WONDERS.map(w=>{const im=png('models/wonders/'+w.id+'.png'),N=im.h,a=new Uint8Array(N*N*4);assert.equal(im.w,N*2);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*im.w+x)*im.bpp,j=i+N*im.bpp,k=(y*N+x)*4;a[k]=im.d[i];a[k+1]=im.d[i+2];a[k+2]=im.d[j];}
    const dir=w.turn||1;return{w,dir,cx:w.at[0]+dir*w.map[0],cz:w.at[1]+dir*w.map[1],half:w.map[2]/2,map:{N,a}};});
  const code=cut(W,'function cell(','/* ---------- 洞穴光線');
  return vm.runInNewContext('(sites,W,clamp,mix)=>{'+code+';return{sites,sd,ceiling,openSky,slope,siteAt,pushHull,navigable,keepWet,reach,room};}',{Math})(sites,{isSea:()=>sea},(x,a,b)=>x<a?a:x>b?b:x,(a,b,t)=>a+(b-a)*t);
}
const SEA=harness(true),LAKE=harness(false),H=w=>w.loc==='sea'?SEA:LAKE,start=w=>({x:w.at[0]+(w.turn||1)*w.view[0],z:w.at[1]+(w.turn||1)*w.view[1]});

test('秘境接在原本釣點後面，舊存檔的釣點編號不變',()=>{
  assert.deepEqual(before,['dock','lily','wood','deep','moon','reef','blue','ice']);
  assert.deepEqual(Array.from(SPOTS,s=>s.id).slice(0,8),before);assert.equal(SPOTS.length,8+WONDERS.length);assert.equal(new Set(SPOTS.map(s=>s.id)).size,SPOTS.length);
  for(const s of SPOTS.slice(8)){assert.ok(before.includes(s.base),s.id+' 要沿用原有水域的魚群');assert.ok(!!s.kayak!==!!s.yacht);}
});
test('每個秘境的檔案、說明、密寶、封面都齊全',()=>{
  for(const w of WONDERS){for(const f of[w.id+'_near.glb',w.id+'.png',w.id+'.json','view/'+w.id+'.webp',...(w.single?[]:[w.id+'_far.glb'])])assert.ok(has('models/wonders/'+f),f);
    assert.ok(FACT[w.id]?.length>20);const r=RELICS[w.id];assert.ok(r&&has(r.src)&&has('models/wonders/relic/'+r.id+'.webp'),w.id+' 密寶');assert.ok(new RegExp('\\n '+w.id+':\\[\\[').test(E),w.id+' 環景路線');}
  const manifest=JSON.stringify(JSON.parse(fs.readFileSync(path.join(root,'assets.json'))));assert.ok(!/ghp_|github_pat_/.test(manifest+W+E));
});
test('火山航行圖帶有熔岩位置，藍洞帶有發光',()=>{
  const max=(id,k)=>{const im=png('models/wonders/'+id+'.png');let m=0;for(let y=0;y<im.h;y++)for(let x=im.h;x<im.w;x++)m=Math.max(m,im.d[(y*im.w+x)*im.bpp+k]);return m;};
  assert.ok(max('volcano',2)>240,'重建地形時漏寫熔岩遮罩，山上會沒有岩漿');assert.ok(max('volcano',1)>200);assert.ok(max('grotto',1)>200);
});
test('秘境彼此不重疊，都在外海活動範圍內',()=>{
  const sea=WONDERS.filter(w=>w.loc==='sea');const box=w=>{const s=SEA.sites.find(q=>q.w===w);return[s.cx-s.half,s.cx+s.half,s.cz-s.half,s.cz+s.half];};
  for(const w of sea){const b=box(w);assert.ok(Math.max(...[0,1].flatMap(i=>[2,3].map(j=>Math.hypot(b[i],b[j]))))<2100,w.id+' 超出活動範圍');for(const v of sea)if(v!==w){const c=box(v);assert.ok(b[1]<=c[0]||c[1]<=b[0]||b[3]<=c[2]||c[3]<=b[2],w.id+' 與 '+v.id+' 航行圖重疊');}
    for(const id of['reef','blue']){const s=SPOTS.find(q=>q.id===id);assert.equal(SEA.siteAt(...s.pos)?.w.id,undefined,id+' 被蓋到');}}
  for(const id of['dock','lily','wood','deep','moon']){const s=SPOTS.find(q=>q.id===id);assert.ok(LAKE.sd(...s.pos)>6,id+' 太靠近溶洞岩壁');}
});
test('抵達點在水面上、頭頂淨空足夠，而且能一路開到外面',()=>{
  for(const w of WONDERS){const q=H(w),p=start(w);assert.ok(q.sd(p.x,p.z)>3,w.id+' 抵達點離岸 '+q.sd(p.x,p.z));assert.ok(q.ceiling(p.x,p.z)>4);
    const s=q.sites.find(v=>v.w===w),n=160,c=2*s.half/n,ok=(i,j)=>i>=0&&j>=0&&i<n&&j<n&&q.room(s.cx-s.half+(i+.5)*c,s.cz-s.half+(j+.5)*c)>1.2;const k0=Math.floor((p.x-s.cx+s.half)/c)+n*Math.floor((p.z-s.cz+s.half)/c),seen=new Set([k0]),Q=[k0];let out=false;
    while(Q.length){const k=Q.pop(),i=k%n,j=(k-i)/n;if(i<2||j<2||i>n-3||j>n-3){out=true;break;}for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(ok(i+a,j+b)&&!seen.has(k+a+b*n)){seen.add(k+a+b*n);Q.push(k+a+b*n);}}assert.ok(out,w.id+' 被困住');}
});
test('洞穴型秘境真的能把船開進有洞頂的地方',()=>{
  for(const[id,min]of[['cave',2500],['grotto',250],['basalt',60],['arch',60],['berg',40]]){const w=WONDERS.find(q=>q.id===id),q=H(w),s=q.sites.find(v=>v.w===w),p=start(w);const step=2,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);const seen=new Set([key(p.x,p.z)]),Q=[[p.x,p.z]];let roof=0;
    while(Q.length){const[x,z]=Q.pop();if(q.ceiling(x,z)<60)roof+=step*step;for(const[a,b]of[[step,0],[-step,0],[0,step],[0,-step]]){const X=x+a,Z=z+b;if(Math.abs(X-s.cx)<s.half-2&&Math.abs(Z-s.cz)<s.half-2&&!seen.has(key(X,Z))&&q.room(X,Z)>1.25){seen.add(key(X,Z));Q.push([X,Z]);}}}
    assert.ok(roof>min,id+' 有洞頂的可航行面積只有 '+roof);
    // 一定要到得了最裡面，不是只在洞口打轉
    for(const[x,z]of{cave:[[-11,-44],[5,-98],[22,-134]],grotto:[[-3,-14]],basalt:[[-5,0]],arch:[[66,0]],berg:[[-8,6]]}[id]){const X=w.at[0]+(w.turn||1)*x,Z=w.at[1]+(w.turn||1)*z;let hit=false;for(let a=-3;a<=3&&!hit;a++)for(let b=-3;b<=3&&!hit;b++)hit=seen.has(key(X+a*step,Z+b*step));assert.ok(hit,id+' 開不到 '+[x,z]);}}
});
test('亂開 27 萬步：船身不會陷進岩壁、不會算出 NaN',()=>{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const w of WONDERS){const q=H(w),yacht=w.loc==='sea',HUL=yacht?[[-2.4,1.0],[-.2,1.25],[2.2,1.1]]:[[-1.75,.62],[0,.95],[1.5,.8]],s=q.sites.find(v=>v.w===w);
    for(let run=0;run<10;run++){const p=start(w),b={x:p.x,z:p.z};let h=rnd()*6.28,v=0,turn=0;
      for(let i=0;i<3000;i++){if(i%50===0){turn=(rnd()-.5)*2.4;if(rnd()<.12)h+=Math.PI;}v+=((yacht?16.5:3)-v)*.05;h-=turn*.04;b.x-=Math.sin(h)*v*.04;b.z-=Math.cos(h)*v*.04;const r=q.pushHull(b,h,yacht);h+=r.turn;if(r.hit)v*=Math.max(.2,1-r.hit*2.4);
        assert.ok(Number.isFinite(b.x+b.z+h),w.id);let deep=0;for(const[a,rad]of HUL)deep=Math.max(deep,rad-q.sd(b.x+Math.sin(h)*a,b.z+Math.cos(h)*a));assert.ok(deep<.85,`${w.id} 船身陷入 ${deep.toFixed(2)} 公尺`);
        if(Math.hypot(b.x-s.cx,b.z-s.cz)>s.half*1.2)h=Math.atan2(b.x-s.cx,b.z-s.cz);}}}
});
test('拋竿落點與魚的位置一定留在水裡，開闊水域不受影響',()=>{
  let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;let cutN=0;
  for(const w of WONDERS){const q=H(w),s=q.sites.find(v=>v.w===w);for(let i=0;i<4000;i++){const f={x:s.cx+(rnd()-.5)*2*s.half,z:s.cz+(rnd()-.5)*2*s.half};if(q.sd(f.x,f.z)<1.8)continue;const a=rnd()*6.28,d=4+rnd()*50,p={x:f.x+Math.cos(a)*d,z:f.z+Math.sin(a)*d},x0=p.x;q.keepWet(f,p);if(p.x!==x0)cutN++;
      const e=Math.hypot(p.x-f.x,p.z-f.z);assert.ok(q.sd(p.x,p.z)>.2,`${w.id} 落點在岩石裡 sd=${q.sd(p.x,p.z).toFixed(2)} 距離 ${e.toFixed(1)}`);assert.ok(e<=d+.01);}}
  assert.ok(cutN>500);const p={x:20,z:-60};SEA.keepWet({x:0,z:0},p);assert.deepEqual({...p},{x:20,z:-60});
});
test('鏡頭臂不會穿牆，空曠處維持全長',()=>{
  const w=WONDERS[0];assert.equal(SEA.reach({x:0,y:2,z:0},{x:0,y:5,z:12}),1);let short=0;const at=(x,z)=>({x:w.at[0]+x,z:w.at[1]+z});
  for(const[x,z]of[[-8,-84],[6,-104],[22,-128]])for(let a=0;a<6.28;a+=.3){const p=at(x,z),e={x:p.x+Math.sin(a)*14,y:4,z:p.z+Math.cos(a)*14},k=LAKE.reach({x:p.x,y:1.6,z:p.z},e);assert.ok(k>=.16&&k<=1);if(k<1)short++;}assert.ok(short>20);
});
test('寶箱擺在船搆得到的平台上',()=>{
  for(const w of WONDERS){const d=JSON.parse(fs.readFileSync(path.join(root,'models/wonders',w.id+'.json'))),q=H(w),t=w.turn||1;assert.ok((d.ledge||[]).length+(d.drift||[]).length>=12,w.id+' 藏寶點太少');
    for(const p of d.ledge||[]){const x=w.at[0]+t*p[0],z=w.at[1]+t*p[2];let ok=false;for(let a=0;a<6.28&&!ok;a+=.2)for(let r=1;r<8.4&&!ok;r+=.4)ok=q.room(x+Math.cos(a)*r,z+Math.sin(a)*r)>1.25;assert.ok(ok,w.id+' 平台搆不到 '+p);}
    for(const p of d.drift||[])assert.ok(q.sd(w.at[0]+t*p[0],w.at[1]+t*p[1])>1.5,w.id+' 漂流箱在岸上');}
});
test('開箱：先存檔再演出、連兩次落空第三次保證、集滿只發一次大獎',()=>{
  const mk=()=>{const log=[],save={coins:0,mat:{}},w0={seen:{},open:{},relic:{},met:{},tour:{},pity:{},chest:0};const roll=vm.runInNewContext('(save,w0,c,persist,TIER,RELICS,rand)=>{'+cut(E,'function roll(q){','function reveal(')+'return roll;}',{Math,Date,Object})(save,w0,{addXP:n=>log.push('xp'+n),setCoins(){}},()=>log.push('save'),evalObj(E,'const TIER=',';\n'),RELICS,(a,b)=>a+Math.random()*(b-a));return{roll,save,w0,log};};
  const g=mk();let miss=0,got=0,n=6000;for(let i=0;i<n;i++){const c0=g.save.coins,r=g.roll({w:'arch',tier:i%7===0?2:i%3===0?1:0});assert.ok(g.save.coins>c0&&Number.isInteger(g.save.coins));if(r.relic){miss=0;got++;}else{miss++;assert.ok(miss<=2,'連續落空超過兩次');}assert.equal(g.log.at(-1),'save');}
  assert.equal(g.w0.chest,n);assert.equal(g.w0.relic.arch,got);assert.ok(got/n>.38&&got/n<.62,'密寶機率 '+got/n);
  const f=mk();let full=0;for(let k=0;k<4;k++)for(const w of WONDERS)for(let i=0;i<3;i++)if(f.roll({w:w.id,tier:0}).full)full++;assert.equal(full,1);assert.equal(Object.keys(f.w0.relic).length,9);
});
test('舊存檔沒有秘境欄位也能補齊，已有紀錄不會被清掉',()=>{
  const init=cut(E,'const w0=save.won','\n');const run=s=>vm.runInNewContext('(save)=>{'+init+'return save;}')(s);
  const a=run({lv:9});for(const k of['seen','open','relic','met','tour','pity'])assert.deepEqual({...a.won[k]},{});assert.equal(a.won.chest,0);
  const b=run({won:{seen:{arch:5},chest:7,relic:{arch:2}}});assert.equal(b.won.seen.arch,5);assert.equal(b.won.chest,7);assert.equal(b.won.relic.arch,2);
});
test('岩石與海面著色器：遠景不取法線、主畫面與倒影共用同一張航行圖',()=>{
  assert.match(W,/uFar>\.5\)return n/);const B=src('b.js');assert.match(B,/uniform sampler2D uIsleTex/);assert.match(B,/uReflOn > 0\.5/);assert.match(B,/else if\(isleK>0\.\)/,'低畫質要有岩壁倒影');
  assert.equal((B.match(/2100/g)||[]).length>=1,true);
});
test('水面著色器的貼圖不超過手機上限 16 張',()=>{
  const B=src('b.js'),i=B.indexOf('common:'),names=new Set();for(const m of B.matchAll(/uniform\s+sampler2D\s+([\w\s,]+);/g))for(const n of m[1].split(','))names.add(n.trim());
  const water=B.slice(B.indexOf('uniform sampler2D uCoveField')-4000);assert.ok(water.length>1000);void i;
  // 天空專用、不進水面的貼圖
  const sky=['uRadianceA','uRadianceB','uReelMoon'];const used=[...names].filter(n=>!sky.includes(n)&&(/^u/.test(n)));assert.ok(used.includes('uIsleTex')&&used.includes('uWaveTex'));
  assert.ok(used.length<=16,used.length+' 張：'+used.join(' ')+'。完整檢查請跑 python3 tests/check-phone-gpu.py');
});
test('立體樹與可見集合的資料齊全',()=>{
  for(const f of['trees.glb','tex/leaf_d.webp','tex/leaf_n.webp','tex/bark_d.jpg','tex/water.webp'])assert.ok(has('models/wonders/'+f),f);
  const V=JSON.parse(fs.readFileSync(path.join(root,'models/wonders/cave.json'))).pvs,b=Buffer.from(V.b,'base64');assert.equal(b.length,V.ax*V.az*V.n);const at=(x,z)=>(Math.floor((z-V.z)/V.s)*V.ax+Math.floor((x-V.x)/V.s))*V.n;
  // 洞口外、第一大廳、螢火蟲通道、天窗大廳都要有可見清單；洞外看得到的岩壁比通道裡多
  const cnt=(x,z)=>{let n=0;const o=at(x,z);assert.ok(b[o]&1,x+','+z+' 沒有可見清單');for(let k=1;k<=V.nx*V.nz;k++)if(b[o+(k>>3)]>>(k&7)&1)n++;return n;};
  const out=cnt(0,44);for(const p of[[-1,4],[-11,-44],[5,-98],[24,-138]]){const n=cnt(...p);assert.ok(n>=4&&n<V.nx*V.nz*.5,p+' 看得到 '+n);}assert.ok(out>12);
});

test('anchoring at a wonder faces it, and its terrain is part of the arrival gate',()=>{
  const src=fs.readFileSync(path.join(root,'src/wonders.js'),'utf8'),d=fs.readFileSync(path.join(root,'src/d.js'),'utf8');
  const SPOTS=[{id:'deep'},{id:'blue'},{id:'reef'}],W=new Function('SPOTS',src.slice(src.indexOf('const WONDERS=['),src.indexOf('function createWonders('))+';return WONDERS;')(SPOTS);
  for(const w of W){if(w.loc!=='sea')continue;const s=SPOTS.find(q=>q.id===w.id),k=w.turn||1,az=Math.PI/2-s.head,cx=w.at[0]+k*w.map[0]-s.pos[0],cz=w.at[1]+k*w.map[1]-s.pos[1],l=Math.hypot(cx,cz);
    assert.ok((Math.sin(az)*cx-Math.cos(az)*cz)/l>.7,w.id+' looks at open sea');}
  assert.match(d,/WON\.arrived\(SPOTS\[G\.spot\]\?\.id\)/);
});

/* ---- 自動巡航 ---- */
const {decodeChart,planRoute,steerRoute}=require('../src/route.js'),{stepBoatMotion}=require('../src/boat-motion.js');
const CHART=decodeChart(JSON.parse(fs.readFileSync(path.join(root,'models/wonders/chart.json')))),clearSea=(x,z)=>SEA.siteAt(x,z)?SEA.room(x,z):CHART.clear(x,z);
test('障礙圖完整，而且和每處秘境的航行圖一致',()=>{
  assert.ok(CHART.complete);let wrong=0,n=0;
  for(const s of SEA.sites){if(s.w.loc!=='sea')continue;for(let k=0;k<4000;k++){const x=s.cx+(((k*.618034)%1)*2-1)*s.half*.96,z=s.cz+(((k*.754878)%1)*2-1)*s.half*.96,r=SEA.room(x,z),q=CHART.clear(x,z);n++;if(r<.5&&q>5)wrong++;}}
  assert.ok(wrong/n<.004,'障礙圖過期，請重跑 tools/wonders/chart.py：'+wrong+'/'+n);
});
test('自動巡航在每兩處之間都繞開島和礁石，全程不碰岩壁',()=>{
  const spots=[...SPOTS.filter(s=>s.loc==='sea'&&!s.wonder).map(s=>({id:s.id,x:s.pos[0],z:s.pos[1],head:s.head})),...WONDERS.filter(w=>w.loc==='sea').map(w=>({id:w.id,...start(w),head:SPOTS.find(s=>s.id===w.id).head}))];let worst=99,slow=0,trips=0;
  for(const a of spots)for(const b of spots){if(a===b||!WONDERS.some(w=>w.id===b.id))continue;trips++;
    const r=planRoute(a,b,clearSea,{});assert.ok(r,a.id+'→'+b.id+' 找不到航線');
    const boat={v:0,w:0},p={x:a.x,z:a.z};let head=a.head,t=0,hit=0,min=99;const dt=.05;
    for(;t<400;t+=dt){if(Math.hypot(b.x-p.x,b.z-p.z)<14)break;const o=steerRoute(r,p,head,boat.v,clearSea);stepBoatMotion(boat,o.thr,o.turn,true,dt);head-=boat.w*dt;p.x-=Math.sin(head)*boat.v*dt;p.z-=Math.cos(head)*boat.v*dt;const q=SEA.pushHull(p,head,true);if(q.hit>.001){hit++;head+=q.turn;boat.v*=Math.max(.2,1-q.hit*2.4);}min=Math.min(min,clearSea(p.x,p.z));}
    assert.ok(t<400,a.id+'→'+b.id+' 沒有抵達');assert.equal(hit,0,a.id+'→'+b.id+' 撞到岩壁 '+hit+' 次，最近 '+min.toFixed(1)+' 公尺');worst=Math.min(worst,min);slow=Math.max(slow,t/(r.length/16.5));}
  assert.ok(trips>=60);assert.ok(worst>1.5,'最近離岩壁 '+worst);assert.ok(slow<2.6,'最慢是直線全速的 '+slow.toFixed(2)+' 倍');
});
test('被困在封閉水域時老實說找不到路，不會亂開',()=>{
  assert.equal(planRoute({x:0,z:0},{x:300,z:0},(x,z)=>{const d=Math.abs(Math.hypot(x,z)-60)-6;return d;},{}),null);
  const r=planRoute({x:-200,z:0},{x:200,z:0},(x,z)=>Math.hypot(x,z)-70,{});assert.ok(r.points.every(p=>Math.hypot(p.x,p.z)>72));assert.ok(r.length>430&&r.length<560,'繞島距離 '+r.length);
});
const glbJson=f=>{const b=fs.readFileSync(path.join(root,f));return JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));};
test('真岩壁：七個秘境的近景都帶兩層岩面座標，貼圖與著色器對得上',()=>{
  for(const id of['arch','grotto','karst','cave','fjord','volcano','berg']){const j=glbJson('models/wonders/'+id+'_near.glb'),m=j.meshes.filter(q=>/^(lime|bed|joint)$/.test(q.name));assert.ok(m.length,id+' 沒有掃描岩壁');
    for(const q of m){const a=q.primitives[0].attributes;assert.ok('TEXCOORD_1'in a&&'_SCAN'in a,id+' '+q.name+' 少了岩面座標，交界會出現硬邊');for(const k of['_d','_n'])assert.ok(has('models/wonders/tex/cliff_'+q.name+k+'.webp'));assert.match(cut(W,'const TONE={','function rockMaterial'),new RegExp('\\b'+id+':\\{[^}]*'+q.name+':\\['));}
    assert.ok(fs.statSync(path.join(root,'models/wonders/'+id+'_near.glb')).size<3.2e6,id+' 近景檔太大，慢網路等太久');}
});
test('環景鏡頭貼近水面時都在水上，不會鑽進岩壁',()=>{
  const P=evalObj(E,'const PATHS=',';\nlet tour=null');
  for(const w of WONDERS)for(const p of P[w.id]){if(p[1]>5)continue;const d=w.turn||1,k=H(w).sd(w.at[0]+d*p[0],w.at[1]+d*p[2]);assert.ok(k>1.2,`${w.id} ${p.slice(0,3)} 離岸只有 ${k.toFixed(1)} 公尺`);}
});
test('樹的距離上限只用在真正的洞穴，狹窄水道兩岸的樹不可消失',()=>{
  assert.match(W,/\(s\.w\.kind==='cave'\|\|s\.w\.kind==='grotto'\)&&s\.dist<30&&shade<\.7\?46:1e9/);
});
test('水底光網與亂數都合成在既有貼圖裡，水面著色器不多佔貼圖',()=>{
  const B=src('b.js');assert.ok(has('models/wonders/tex/caustic.webp'));assert.match(B,/textureLod\(uLakeBed,u,l\)\.a/);assert.match(B,/textureLod\(uWaveTex,\(i\+f\+\.5\)\*\.001953125,0\.\)\.a/);assert.equal((B.match(/uniform sampler2D uCau/g)||[]).length,0);
});
test('手機上蓋在 3D 畫面的按鈕不做背景模糊，看不見的眩光層整個拿掉',()=>{
  const A=src('a.html'),g=src('g.js');assert.match(A,/@media \(pointer:coarse\)\{[^}]*#joy[^}]*backdrop-filter:none!important/);assert.doesNotMatch(A,/#flare\{[^}]*mix-blend-mode/);assert.match(g,/fl\.style\.display=op>0\?'block':'none'/);
});
