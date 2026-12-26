'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const data=JSON.parse(read('models/village/village.json'));
const zone=new Function(read('src/lakeshore.js').match(/const hamletZone=\{[\s\S]*?\n\};/)[0]+';return hamletZone;')();
test('build.py 和遊戲用的是同一條地面高度曲線',()=>{
  const m=read('tools/village/build.py').match(/def ground\(x,z\):return (.*)/)[1];
  assert.match(m,/\.80\+\.75\*sm\(7,15,z\)\+\.75\*sm\(26\.5,31\.5,z\)/);assert.match(read('src/lakeshore.js'),/\.80\+\.75\*s\(7,15,z\)\+\.75\*s\(26\.5,31\.5,z\)/);
  assert(Math.abs(zone.y(20)-1.55)<1e-9);assert(Math.abs(zone.y(35)-2.3)<1e-9);
});
test('所有房子、柵欄、燈柱都站在整平的範圍裡',()=>{for(const s of data.solids)assert(zone.at(s[0],s[1])>.5,JSON.stringify(s)+' '+zone.at(s[0],s[1]).toFixed(2));});
test('烘焙的地面資料大小正確、有遮蔽也有燈光',()=>{
  const ao=Buffer.from(data.ao,'base64'),glow=Buffer.from(data.glow,'base64');assert.equal(ao.length,data.w*data.h);assert.equal(glow.length,data.w*data.h*3);
  assert(Math.min(...ao)<90&&Math.max(...ao)>240);assert(Math.max(...glow)>120);assert(data.lamps.length>=20);
});
test('每一個互動點都有對應的主按鈕、村民與可走的路',()=>{
  const d=read('src/d.js'),v=read('src/village.js'),f=read('src/villagers.js'),ids=[...data.spots.map(s=>s[0]),'nets','bench'];
  const act=d.slice(d.indexOf('const TOWN_DO='),d.indexOf('function townAct'));for(const id of ids){assert(new RegExp('(^|[,{\\s])'+id+':\\[').test(act),'主按鈕 '+id);assert(new RegExp('[{,]'+id+':').test(v.slice(v.indexOf('const NODE='),v.indexOf('function node('))),'路線 '+id);}
  for(const who of['mei','man','hai','fu','chao']){assert(fs.existsSync(path.join(root,'models/village/'+who+'.glb')));assert(f.includes("  "+who+":{name:"));}
});
test('眷村素材總量控制在 7 MB 內（八棟房子加整村道具），單檔不超過 1.35 MB',()=>{
  let sum=0;const walk=p=>{for(const n of fs.readdirSync(p)){const q=path.join(p,n),s=fs.statSync(q);if(s.isDirectory())walk(q);else{sum+=s.size;assert(s.size<1.35e6,n+' '+s.size);}}};walk(path.join(root,'models/village'));assert(sum<7e6,String(sum));
});
test('牆面著色器在低畫質（沒有法線貼圖）時也編得過',()=>{
  const v=read('src/village.js');for(const m of v.matchAll(/normal:('[^,]*?texture2D\(normalMap[\s\S]*?),?\s*\}\)/g))assert.match(m[1],/#ifdef USE_NORMALMAP/);assert.match(v,/#ifdef USE_NORMALMAP/);
});
