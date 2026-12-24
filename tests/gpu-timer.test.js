const {test}=require('node:test'),assert=require('node:assert/strict');
const {createGpuTimer}=require('../src/gpu-timer.js');
function fake(ready=()=>true){let open=0,id=0;const log=[],E={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};return{log,E,disjoint:false,QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getExtension:()=>E,createQuery:()=>({id:++id}),
  beginQuery(t,q){assert.equal(open,0,'計時器不可以疊著開');open=1;log.push('b'+q.id);},endQuery(){assert.equal(open,1);open=0;},getParameter(){return this.disjoint;},getQueryParameter(q,k){return k===3?ready(q):2e6;},open:()=>open};}
test('一幀切段計時：同時只開一個，結束後全部關掉，結果換算成毫秒',()=>{
  const g=fake(),t=createGpuTimer(g,1);t.begin();t.mark('水下');t.mark('水面');t.mark('水面');t.end();assert.equal(g.open(),0);t.begin();t.end();assert.equal(t.ms['水下'],2);assert.equal(t.ms['水面'],4);assert.match(t.text(),/合計 6\.0/);
});
test('結果被系統標記為不可信時整批丟掉；不支援的瀏覽器完全不作用',()=>{
  const g=fake(),t=createGpuTimer(g,1);t.begin();t.mark('水面');t.end();g.disjoint=true;t.begin();t.end();assert.deepEqual(t.ms,{});
  const n=createGpuTimer({getExtension:()=>null,beginQuery(){}},1);n.begin();n.mark('x');n.end();assert.equal(n.supported,false);assert.match(n.text(),/不提供/);
});
test('沒取樣的幀不碰顯示晶片，等不到結果也不會無限累積',()=>{
  const g=fake(()=>false),t=createGpuTimer(g,3);t.begin();t.mark('a');t.end();assert.equal(g.log.length,0);for(let i=0;i<900;i++){t.begin();t.mark('a');t.mark('b');t.end();}assert.ok(g.log.length<=50);
});
