const {test}=require('node:test');
const assert=require('node:assert/strict');
const records=require('../src/catch-records.js');
const clone=x=>JSON.parse(JSON.stringify(x));

test('Lv 64 compensation flags render without asserting a weight, date or catch total',()=>{
  const save={lv:64,coins:306271,total:592,depth:2,titleSel:'老漁人的傳人',
    dex:{bluegill:1,crappie:true,gar:'1',empty:null,pike:{n:5,bw:3.126,bl:.63,md:3,f:1777777777000,extra:[1]}}};
  const before=clone(save);
  records.hydrate(save);
  for(const id of ['bluegill','crappie','gar']){
    const r=save.dex[id];
    assert.deepEqual(r,{partial:true});
    assert.equal(records.count(r),'已發現');
    assert.equal(records.weight(r.bw),'未記錄');
    assert.equal(records.date(r.f),null);
  }
  assert.equal('empty' in save.dex,false);
  assert.deepEqual(save.dex.pike,before.dex.pike);
  assert.deepEqual({...save,dex:{}},{...before,dex:{}});
  assert.equal(records.weight(save.dex.pike.bw),'3.13 kg');
  const reload=clone(save);
  records.hydrate(reload);
  assert.deepEqual(reload,save);
});
test('only missing measurements are recovered and identical timestamps never duplicate catches',()=>{
  const fish={id:'gwhite',w:'1544.6',L:'6.76',t:1761231234040};
  const s={dex:{gwhite:1,pike:{n:'7',bw:'3.25'},gar:1},
    catchLog:[fish,clone(fish),null,{id:'pike',w:4,L:.45,t:42},{...fish,w:1400,t:1761231235000}],
    home:{mounts:[clone(fish)],sea:[{id:'gwhite',w:1535,L:6.95}],fresh:[{id:'gar',L:.5}]}};
  records.hydrate(s);
  assert.deepEqual(s.dex.gwhite,{bw:1544.6,bl:6.95,n:2,partial:true});
  assert.equal(records.count(s.dex.gwhite),'至少 2 尾');
  assert.deepEqual(s.dex.pike,{n:7,bw:3.25,bl:.45});
  assert.deepEqual(s.dex.gar,{partial:true,bl:.5});
  const reload=clone(s);
  records.hydrate(reload);
  assert.deepEqual(reload,s);
});
test('the next landed fish updates real measurements and never fabricates the first catch date',()=>{
  const r=records.add(1,.82,.36,1,1000);
  assert.deepEqual(r,{partial:true,n:1,bw:.82,bl:.36,md:1});
  assert.deepEqual(records.add(r,.78,.37,0),{partial:true,n:2,bw:.82,bl:.37,md:1});
  const newFish=records.add(null,1.27,.3,3,1000);
  assert.deepEqual(newFish,{n:1,bw:1.27,bl:.3,md:3,f:1000});
  const bigger=records.add({...newFish,keep:1},2.22,.41,1,3000);
  assert.deepEqual(bigger,{n:2,bw:2.22,bl:.41,md:3,f:1000,keep:1});
  assert.equal(records.count(bigger),'2 尾');
});
test('invalid values stay unknown, grams and kilograms remain distinguishable',()=>{
  for(const x of [NaN,Infinity,undefined,null,false,true,'','   ','bad',[],{},-2,0]){
    assert.equal(records.weight(x),'未記錄');
    assert.equal(records.length(x),'未記錄');
    assert.equal(records.date(x),null);
  }
  assert.equal(records.date(1e20),null);
  assert.equal(records.weight('.032'),'32 g');
  assert.equal(records.weight('.0002'),'不足 1 g');
  assert.equal(records.weight('1.25'),'1.25 kg');
  const s={dex:{gar:{bw:'NaN',n:-7,bl:null}},quests:[{prog:null},{prog:'4'}]};
  records.hydrate(s);
  assert.deepEqual(s.dex.gar,{partial:true});
  assert.deepEqual(s.quests,[{prog:0},{prog:4}]);
});
test('tide animals store length only, with the correct count unit',()=>{
  const r=records.add(null,null,.065);
  assert.equal(records.length(r.bl),'7 公分');
  assert.equal(records.count(r,'隻'),'1 隻');
  assert.equal('bw' in r,false);
});

test('field guide and mudflat use the same intact, damaged and surface prices',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../src/tide.js'),'utf8');
  const price=require('node:vm').runInNewContext(src.slice(src.indexOf('const TIDE_DIG='),src.indexOf('function createTide('))+'\ntideSale');
  assert.equal(price('hardclam',.04),76);
  assert.equal(price('hardclam',.04,.3),23);
  assert.equal(price('razor',.13),193);
  assert.equal(price('fiddler',.04),56);
  assert.equal(price('mudskip',.12),103);
});
