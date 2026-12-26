const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const {bowShows,bowAngles,bowSpectrum,BOW_MAX}=require('../src/rainbow.js');
const y=d=>Math.sin(d*Math.PI/180);
test('虹 42 度、霓 51 度，兩道的顏色順序相反',()=>{
  const [r1,r2]=bowAngles(656),[v1,v2]=bowAngles(410);
  assert(Math.abs(r1-42.3)<.2&&Math.abs(v1-40.7)<.3);assert(r1>v1);assert(v2>r2);assert(Math.abs(r2-50.5)<.3);
});
test('太陽太高時彩虹整道在海平線以下：中午不出現，早晚才有',()=>{
  assert(!bowShows(y(62)));assert(!bowShows(y(48)));assert(!bowShows(y(-3)));assert(bowShows(y(8)));assert(bowShows(y(25)));assert(BOW_MAX<41);
  const j=fs.readFileSync(require.resolve('../src/j.js'),'utf8');assert.match(j,/id==='rainbow'\) return bowShows\(/);assert.doesNotMatch(j,/Math\.random\(\)<\.2\)/);
});
test('虹的外緣偏紅、內緣偏藍，兩道之間是暗的',()=>{
  const N=256,s=bowSpectrum(N,34,58),at=t=>{const i=Math.round((t-34)/24*N-.5)*3;return[s[i],s[i+1],s[i+2]];};
  const o=at(42.1),i=at(40.6),gap=at(46);assert(o[0]>o[2]*3);assert(i[2]>i[0]);assert(Math.max(...gap)<.02);
});
test('彩虹只畫在天空：海平線以下完全透明',()=>{assert.match(fs.readFileSync(require.resolve('../src/rainbow.js'),'utf8'),/air=smoothstep\(\.0004,\.014,d\.y\)/);});
