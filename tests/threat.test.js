/* 掠食者只會被「拖太久」引來：馬上拉起來的魚一定拿得到 */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {THREAT,threatWants,threatChance}=require('../src/threat.js');
const src=f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8');
const fish=(o={})=>({sp:{id:'tuna',rar:2},w:20,...o});
/* 跑一萬場搏鬥，回傳被盯上的時間（沒被盯上＝null） */
function runs(loc,sec,n=10000,o={}){const out=[];for(let i=0;i<n;i++){let hit=null;for(let t=0;t<sec;t+=.1)if(Math.random()<threatChance(loc,t,.1,o)){hit=t;break;}out.push(hit);}return out;}
test('海上 24 秒內、湖裡 20 秒內拉上來，一萬場沒有一場引來掠食者',()=>{
  assert.equal(runs('sea',23.9).filter(x=>x!==null).length,0);assert.equal(runs('lake',19.9).filter(x=>x!==null).length,0);
});
test('就算被引來，牠從遠處游過來還要一段時間',()=>{
  assert.ok(THREAT.sea.from/THREAT.sea.speed>14);assert.ok(THREAT.lake.from/THREAT.lake.speed>14);
});
test('拖得越久越危險，但不是必然：拖一分鐘大約八成以下',()=>{
  const k=runs('sea',60).filter(x=>x!==null).length/10000,m=runs('sea',34).filter(x=>x!==null).length/10000;
  assert.ok(k>.55&&k<.92,'一分鐘 '+k);assert.ok(m<k*.65,'剛過安全時間 '+m);
});
test('輕鬆模式、驅趕劑、物品、王與人魚、鯊魚自己都不會引來',()=>{
  const o={easy:false,repel:false,loc:'sea'};assert.equal(threatWants(fish(),o),true);
  assert.equal(threatWants(fish(),{...o,easy:true}),false);assert.equal(threatWants(fish(),{...o,repel:true}),false);assert.equal(threatWants(fish({item:{}}),o),false);assert.equal(threatWants(fish({boss:{}}),o),false);
  assert.equal(threatWants(fish({sp:{id:'mermaid',rar:5,special:'mermaid'}}),o),false);assert.equal(threatWants(fish({sp:{id:'gwhite',rar:4}}),o),false);assert.equal(threatWants(fish({sp:{id:'carp',rar:0}}),o),false);assert.equal(threatWants(fish(),{...o,loc:'ice'}),false);
});
test('中魚當下、出水瞬間都不再擲骰子',()=>{
  const j=src('j'),f=src('f'),d=src('d');
  assert.doesNotMatch(j.slice(j.indexOf('function onHook('),j.indexOf('function updChase(')),/Math\.random/);
  assert.doesNotMatch(f.slice(f.indexOf('  onHook('),f.indexOf('  endChase(')),/Math\.random/);
  const land=d.slice(d.indexOf('function land(){'),d.indexOf('KK.snatchOver('));assert.match(land,/hunt>=0&&hunt<9/);
});
test('鱷魚不會追進村子、溶洞',()=>{const f=src('f');assert.match(f,/function raidOk\(\)\{ const s=sp\(\); return shoreCalm\(\)/);assert.match(f,/gs\.mode==='raid'&&window\.__SENSE\?\.away\(\)/);});
