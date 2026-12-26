const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=path.join(__dirname,'../src');
/* 這一版引擎的 InstancedMesh 預設 frustumCulled=false：算好了整批的外框卻忘了打開，背後的東西會一直畫。
   村子裡曾因此每格多畫 150 批草＋110 批溶洞裡的鐘乳石 */
test('算了整批外框的實例網格，一定要把視錐裁切打開',()=>{
  const bad=[];for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.js'))){const s=fs.readFileSync(path.join(src,f),'utf8');
    for(const m of s.matchAll(/new T\.InstancedMesh\(/g)){const near=s.slice(Math.max(0,m.index-260),m.index+1500);const body=near.slice(0,near.indexOf('\n}',300)>0?near.indexOf('\n}',300):near.length);if(/boundingSphere=\w+\.getBoundingSphere/.test(body)&&!/frustumCulled=(true|false)/.test(body))bad.push(f+':'+s.slice(0,m.index).split('\n').length);}}
  assert.deepEqual(bad,[]);
});
test('溶洞外皮的位元表和岩壁的三角形數量對得上',()=>{
  const d=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'../models/wonders/cave_out.json')));
  for(const [k,n] of [['near',11160],['bed',123128],['lime',145692]]){const [a,b]=d[k].map(q=>Buffer.from(q,'base64'));assert.equal(a.length,Math.ceil(n/8));let ca=0,cb=0;for(let i=0;i<n;i++){const x=a[i>>3]>>(i&7)&1,y=b[i>>3]>>(i&7)&1;ca+=x;cb+=y;assert(!x||y);}assert(ca>n*.4&&cb<=n);}
});
