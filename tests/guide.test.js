const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {resolveTask,guideRoute,fishLives}=require('../src/guide.js');
const V=fs.readFileSync('src/v.js','utf8'),E=fs.readFileSync('src/e.js','utf8'),F=fs.readFileSync('src/villagers.js','utf8'),W=fs.readFileSync('src/wonders.js','utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a);assert.ok(i>=0,a);const j=s.indexOf(b,i);return s.slice(i,j);};
const CH=vm.runInNewContext('('+cut(V,'const CH=[','\n];').slice(9)+'\n])');
const WON=[...W.matchAll(/\{id:'([a-z]+)'(?:,single:true)?,name:'([^']+)'(?:,\w+:[^,']+)*,loc:'(lake|sea)'/g)].map(m=>({id:m[1],loc:m[3]}));
const SPOT=['dock','lily','wood','deep','moon','reef','blue','ice'];
const base={home:false,wet:false,town:false,spot:'dock',here:'dock',loc:'lake',near:null,voyage:false,per:'day',rain:false,kayak:false,lake:'dock',where:()=>['dock','lily'],has:()=>true,isWonder:id=>WON.some(w=>w.id===id),seaWonder:id=>WON.find(w=>w.id===id)?.loc==='sea'};

test('九處秘境都在，遠航篇每一章都有去處、線索一章接一章',()=>{
  assert.equal(WON.length,9);const vol=CH.filter(c=>c.vol);assert.equal(vol.length,11);
  assert.equal(vol.slice(1,10).map(c=>c.spot).sort().join(),WON.map(w=>w.id).sort().join(),'九角海圖要剛好走遍九處秘境');
  for(let i=1;i<vol.length;i++)assert.equal(vol[i].open.after,vol[i-1].id);assert.equal(vol[0].open.after,'c1');
  for(const c of vol){assert.ok(c.intro.length>20&&c.page.length>40);assert.ok(c.tasks.length&&c.xp>0&&c.coins>0);assert.doesNotMatch(c.intro+c.page,/undefined|\\n/);}
});
test('主線、後日談、遠航篇的每一件任務，都能一鍵知道要去哪裡、什麼時候去',()=>{
  for(const c of CH)c.tasks.forEach((t,i)=>{const p=resolveTask(t,base);assert.ok(['npc','spot','wonder','water','tide','sheet'].includes(p.kind),c.id+' '+i);
    if(p.kind==='spot')assert.ok(SPOT.includes(p.id),c.id+' 第 '+(i+1)+' 件 '+p.id);if(p.kind==='wonder')assert.ok(WON.some(w=>w.id===p.id));if(t.per)assert.ok(p.per?.length,c.id+' 要記得時段');
    for(const e of[{},{home:true},{town:true},{wet:true},{spot:'ice',here:'ice',loc:'ice'},{spot:'blue',here:'blue',loc:'sea'},{spot:'lily',here:'lily',kayak:true,lake:'lily'}]){const L=guideRoute(p,{...base,...e});assert.ok(L.length,c.id);if(e.home)assert.equal(L[0][0],'leave');if(e.wet)assert.equal(L[0][0],'reel');
      assert.ok(['say','npc','tide','sheet'].includes(L[L.length-1][0]));if(p.kind==='spot'&&p.id!==(e.spot||'dock'))assert.ok(L.some(l=>l[0]==='spot'&&l[1]===p.id),c.id+' 沒有開過去');}});
});
test('每日任務與村民委託的每一種都認得',()=>{
  const kinds=[...cut(E,'const pool={','const keys=').matchAll(/^\s{4}(\w+):\(\)=>/gm)].map(m=>m[1]);assert.ok(kinds.length>=8,kinds.join());
  const D=fs.readFileSync('src/guide.js','utf8'),map=cut(D,'const dailyTask=','[q.k]');for(const k of kinds)assert.match(map,new RegExp('\\b'+k+':'),k);
  const asks=[...cut(F,'const ASK={','};').matchAll(/t:(?:r\(\)<\.5\?)?'(\w+)'(?::'(\w+)')?/g)].flatMap(m=>[m[1],m[2]]).filter(Boolean);const fm=cut(D,'const folkTask=','[q.t]');for(const k of asks)assert.match(fm,new RegExp('\\b'+k+':'),k);
});
test('到海上的秘境：先換到外海再自動巡航；湖邊的溶洞用獨木舟；已經在旁邊就不繞路',()=>{
  const go=(t,e)=>guideRoute(resolveTask(t,{...base,...e}),{...base,...e}).map(l=>l.slice(0,2).join(':'));
  assert.deepEqual(go({t:'see',id:'karst'},{}),['spot:blue','sail:karst','say:']);assert.deepEqual(go({t:'see',id:'karst'},{spot:'blue',loc:'sea'}),['sail:karst','say:']);
  assert.deepEqual(go({t:'see',id:'cave'},{town:true}),['walk:dock','spot:lily','sail:cave','say:']);
  const n=go({t:'be',id:'berg',per:['night']},{spot:'blue',loc:'sea',near:'berg',voyage:true});assert.equal(n[0],'wait:night');assert.ok(!n.some(l=>/sail|spot/.test(l)));
  assert.deepEqual(go({t:'npc',who:'fu'},{spot:'blue',loc:'sea'}),['spot:dock','npc:fu']);
  assert.ok(!go({t:'be',id:'arch',per:['dawn','dusk']},{per:'dusk',near:'arch',spot:'blue',loc:'sea'}).some(l=>/wait/.test(l)),'時間剛好就不用等');
});
test('魚在哪裡：海魚不會叫人去湖裡釣，指定釣點的魚只去那幾個釣點',()=>{
  const S=[{id:'dock',loc:'lake'},{id:'reef',loc:'sea'},{id:'blue',loc:'sea'},{id:'ice',loc:'ice'},{id:'karst',loc:'sea',wonder:true}],w=sp=>S.filter(s=>fishLives(sp,s)).map(s=>s.id).join();
  assert.equal(w({}),'dock');assert.equal(w({loc:'sea'}),'reef,blue');assert.equal(w({loc:'sea',spots:['reef']}),'reef');assert.equal(w({loc:'both'}),'dock,reef,blue');assert.equal(w({ice:1}),'dock,ice');
});
test('找福伯說話的兩段台詞都接得上章節，台詞和配音同一份',()=>{const L=require('../src/village-lines.js').say,T=vm.runInNewContext('('+cut(V,'const TALK={','};').slice(11)+'})');for(const k in T){const c=CH.find(x=>x.id===k);assert.equal(c.tasks[T[k].i].t,'npc');assert.equal(c.tasks[T[k].i].who,T[k].who);assert.ok(L[T[k].who][T[k].say].length>=3);}});
