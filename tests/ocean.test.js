const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
globalThis.waterRaised=require('../src/water.js').waterRaised;
const {rippleSeeds,rippleVariance,rippleSlopes,RIPPLE_TILE,RIPPLE_COUNT,OCEAN_FS,RIPPLE_GLSL}=require('../src/ocean.js');
test('細浪每一道的速度由波長決定，方向遍佈四周，貼圖可以無縫重複',()=>{
  const S=rippleSeeds();
  S.forEach((set,g)=>{
    assert.equal(set.length,RIPPLE_COUNT[g]);assert.equal(new Set(set.map(q=>q.m+','+q.n)).size,set.length);
    const quad=[0,0,0,0];
    for(const q of set){assert(Number.isInteger(q.m)&&Number.isInteger(q.n));const L=RIPPLE_TILE[g]/Math.hypot(q.m,q.n),c=Math.sqrt(9.81*L/6.28318+7.28e-5*6.28318/L);assert(Math.abs(q.speed-c)<1e-3);quad[(q.ux>0?1:0)+(q.uz>0?2:0)]++;}
    assert(quad.every(n=>n>=6),quad.join());
  });
});
test('坡度總量照量到的海面（Cox–Munk），微風時大一點的浪吹不起來',()=>{
  const S=rippleSeeds(),sum=(set,share,U)=>rippleSlopes(set,share,1,0,U).reduce((a,x)=>a+x*x/2,0);
  const v=rippleVariance(8,true);assert(Math.abs(sum(S[0],v.a,8)-v.a)<v.a*.02);assert(Math.abs(sum(S[1],v.b,8)-v.b)<v.b*.02);
  const c=rippleVariance(1.2,true);assert(sum(S[0],c.a,1.2)<c.a*.75);
  const slopes=rippleSlopes(S[1],v.b,1,0,8),down=S[1].map((q,i)=>[q.ux,slopes[i]]);
  const avg=f=>{const L=down.filter(f);return L.reduce((a,x)=>a+x[1],0)/L.length;};assert(avg(x=>x[0]>.7)>avg(x=>x[0]<-.7)*1.6);
});
test('外海水面用的貼圖數量離手機上限（16）還有餘裕',()=>{
  const n=[...(OCEAN_FS+RIPPLE_GLSL).matchAll(/uniform sampler2D ([^;]+);/g)].flatMap(m=>m[1].split(',')).length+1;assert(n<=10,String(n));
});
test('水面不再用跟著風向轉的座標取波紋貼圖',()=>{
  assert.doesNotMatch(OCEAN_FS,/dot\(p,wd\)/);assert.doesNotMatch(OCEAN_FS,/wd\*uTime/);
  const b=fs.readFileSync(require.resolve('../src/b.js'),'utf8');assert.match(b,/#ifdef SPECTRUM[\s\S]{0,400}rippleSlope\(p/);
});
