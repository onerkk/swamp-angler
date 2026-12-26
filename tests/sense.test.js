/* 提示與美景只在看得到的地方出現：洞裡不會叫你拍流星 */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
const {createSense,senseClear,SENSE_TOP}=require('../src/sense.js');
const T=(()=>{class V{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}copy(v){return this.set(v.x,v.y,v.z);}applyMatrix4(m){return m.f(this);}}return{Vector3:V};})();
function world(over={}){
  const cls=new Set(over.cls||[]),els=over.els||{};
  global.THREE=T;global.document={body:{classList:{contains:k=>cls.has(k)}},getElementById:id=>els[id]||null};
  global.window={__WON:{openSky:()=>over.open??1,sd:over.sd||(()=>24),siteAt:()=>over.site||null},__GUIDE:{active:()=>!!over.trip}};
  const said=[],G=Object.assign({state:'idle',base:{x:0,z:0}},over.G);
  const W={townPose:over.town||null,camera:{getWorldPosition:v=>v.set(0,1.6,0),getWorldDirection:v=>v.set(0,0,-1),updateMatrixWorld(){},matrixWorldInverse:{f:v=>v},projectionMatrix:{f:v=>{const z=-v.z;return v.set(v.x/z,v.y/z,.5);}}}};
  return{S:createSense(W,{G,toast:t=>said.push(t),tide:()=>!!over.tide,under:()=>!!over.under}),said,cls,G,W};
}
test('露天的湖面看得到天空；溶洞裡看不到',()=>{
  assert.equal(world().S.sees(0,.3),true);
  assert.equal(world({open:.05}).S.sees(0,.3),false);
});
test('那個方向有高聳的岩壁就算看不到，轉到開闊那邊就看得到',()=>{
  const sd=(x,z)=>z<-20?-8:24;   // 前方二十公尺是一整面山壁
  const w=world({sd,site:{w:{id:'karst'}}});
  assert.equal(w.S.sees(0,.3),false);assert.equal(w.S.sees(Math.PI,.3),true);
  assert.equal(senseClear(sd,()=>SENSE_TOP.atoll,0,0,1.6,0,.3),true,'只有三公尺高的沙洲擋不住天空');
});
test('村裡、小屋、泥灘、水下、移動中都不出現景色提示',()=>{
  for(const o of[{town:{}},{G:{state:'home'}},{tide:1},{under:1},{G:{state:'travel'}}])assert.equal(world(o).S.away(),true);
  assert.equal(world().S.away(),false);
});
test('正在說話、開著面板、過場時不插話；一次性說明會等到適合的時候才說',()=>{
  const w=world({cls:['talking']});assert.equal(w.S.quiet(),false);
  assert.equal(w.S.tip('抬頭看星空','good',1,['quiet','sky'],20),false);w.S.update(1);assert.equal(w.said.length,0);
  w.cls.delete('talking');w.S.update(1);assert.deepEqual(w.said,['抬頭看星空']);
  const c=world({open:.1});assert.equal(c.S.tip('抬頭看星空','good',1,['quiet','sky']),false);assert.equal(c.said.length,0);
  assert.equal(world({trip:1}).S.quiet(),false,'自動尋路中也不插話');
});
test('東西在不在畫面裡、該往哪邊轉',()=>{
  const {S}=world();
  assert.equal(S.frame({x:0,y:0,z:-10}).ok,true);
  assert.deepEqual([S.frame({x:30,y:0,z:-10}).turn,S.frame({x:-30,y:0,z:-10}).turn,S.frame({x:0,y:30,z:-10}).turn,S.frame({x:5,y:0,z:10}).turn],['右','左','上','右']);
});
test('會自己跳出來的提示都經過同一道判斷',()=>{
  const src=f=>fs.readFileSync(require('node:path').join(__dirname,'../src',f+'.js'),'utf8');
  const j=src('j');assert.match(j,/if\(!visible\(id\)\)return false/);assert.match(j,/E\.away\(\)\|\|E\.sky\(\)<\.45/);assert.match(j,/shot\.aim&&!shot\.aim\.ok/);
  assert.match(src('ancients'),/E\.away\(\)\|\|E\.sky\(\)<\.55/);assert.match(src('i'),/__SENSE\.fishing\(\)/);assert.match(src('f'),/E\.sky\(\)>\.5/);assert.match(src('x'),/E\.fishing\(\)\|\|E\.sky\(\)<\.55/);
  assert.match(src('d'),/SENSE\.tip\('🌌/);
});
