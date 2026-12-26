/* 鏡頭上的雨滴：只有露天下雨才有，數量有上限，雨停或進山洞會散掉；大的會往下滑，小的停在原地 */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');global.THREE=T;
const {createLensRain,LENS_MAX}=require('../src/lens.js');
const R=()=>{const log={passes:0};return{log,getDrawingBufferSize:v=>v.set(892,412),getRenderTarget:()=>null,setRenderTarget(){},getClearColor:c=>c,getClearAlpha:()=>1,setClearColor(){},render(){log.passes++;},autoClear:true};};
test('沒下雨時不畫任何東西',()=>{const r=R(),L=createLensRain({renderer:r});for(let i=0;i<600;i++)L.update(1/60,0);assert.equal(L.count,0);assert.equal(L.map(),null);assert.equal(r.log.passes,0);});
test('下雨時慢慢累積、不超過上限；雨停之後會散掉',()=>{
  const r=R(),L=createLensRain({renderer:r});let hi=0;for(let i=0;i<60*180;i++){L.update(1/60,1);hi=Math.max(hi,L.count);}
  assert.ok(hi>3&&hi<=LENS_MAX,hi);assert.ok(L.map());assert.equal(r.log.passes,1);
  for(const d of L.list){assert.ok(d.r>.002&&d.r<.05,'雨滴大小 '+d.r);assert.ok(Number.isFinite(d.x+d.y));}
  for(let i=0;i<60*14;i++)L.update(1/60,0);assert.equal(L.count,0,'雨停了還有水滴');
});
test('大的水滴會往下滑，不會往上跑',()=>{const L=createLensRain({renderer:R()});const seen=new Map();let slid=0;for(let i=0;i<60*120;i++){L.update(1/60,1);for(const d of L.list){if(seen.has(d))assert.ok(d.y<=seen.get(d)+1e-9);seen.set(d,d.y);if(d.slide&&d.v>.05)slid++;}}assert.ok(slid>0);});
test('在水裡、洞裡、冰面上、低畫質都沒有雨滴；只由底片那一道畫',()=>{
  const g=fs.readFileSync(require.resolve('../src/g.js'),'utf8'),line=g.split('\n').find(l=>l.includes('W.lensRain?.update('));assert.ok(line);
  const run=(o)=>{let got=null;vm.runInNewContext(line,{W:{lensRain:{update:(d,a)=>{got=a;}},U:{uRain:{value:.8}}},dt:.016,open:o.open??1,uw:!!o.uw,window:{__effectBudget:{rainOverlay:o.low?false:true},__G:{loc:o.loc||'lake'}}});return got;};
  assert.equal(run({}),.8);assert.equal(run({uw:true}),0);assert.equal(run({low:true}),0);assert.equal(run({loc:'ice'}),0);assert.equal(run({open:0}),0);
  const film=fs.readFileSync(require.resolve('../src/film.js'),'utf8');assert.ok(film.includes("pass(lastFS,{WET:''})")&&film.includes('R.render(wet?lastWet:last,oc)'));
});
