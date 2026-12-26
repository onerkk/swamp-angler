/* 真人比例的角色：女鬼、霜汐、結局的林秋月與老漁人。用正式的模型檔和正式的程式碼跑。 */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../vendor/three.min.js'),{actorGLB}=require('./actor-glb.cjs');
const root=f=>path.join(__dirname,'..',f),src=f=>fs.readFileSync(root('src/'+f+'.js'),'utf8');
function runtime(){
  const window={__G:{t:0}},THREE={...T,TextureLoader:class{load(){return new T.Texture();}}};window.THREE=THREE;
  const ctx=vm.createContext({window,THREE,console,performance:{now:()=>window.__G.t*1000}});
  vm.runInContext(['mer','face','actor','ghost','siren','folk'].map(src).join('\n')+';window.api={createWraith,createSiren,createFolk,folkJoin,createChains,actorReach}',ctx);return window;
}
const cache={};const glb=f=>cache[f]||(cache[f]=fs.readFileSync(root(f)));
const load=async f=>actorGLB(root(f));
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const skins=o=>{const L=[];o.traverse(m=>{if(m.isSkinnedMesh)L.push(m);});return L;};
const finite=o=>{o.updateMatrixWorld(true);for(const m of skins(o)){m.skeleton.update();assert.ok(m.skeleton.boneMatrices.every(Number.isFinite),m.name);}};
function weights(o){for(const m of skins(o)){const {skinWeight:w,skinIndex:i,position:p}=m.geometry.attributes;assert.equal(w.count,p.count,m.name);for(let k=0;k<p.count;k++){let s=0;for(let j=k*4;j<k*4+4;j++){assert.ok(w.array[j]>=-1e-6&&m.skeleton.bones[i.array[j]],m.name+' 權重 '+j);s+=w.array[j];}assert.ok(Math.abs(s-1)<.02,m.name+' 權重總和 '+s);}}}
/* 頭髮、裙襬：每一節的長度不能被拉長（不然會變成一條條長刺） */
function chainStretch(ctl,re){const B={};ctl.traverse(b=>{if(b.isBone)B[b.name]=b;});let worst=0;const a=V(),b=V(),s=ctl.getWorldScale(V()).x;for(const n in B){const m=n.match(re);if(!m)continue;const c=B[m[1]+'_'+(+m[2]+1)];if(!c)continue;const rest=c.userData.rest||(c.userData.rest=c.position.length());worst=Math.max(worst,Math.abs(B[n].getWorldPosition(a).distanceTo(c.getWorldPosition(b))/s-rest));}return worst;}

test('四個角色的權重都正規化，骨頭都存在',async()=>{for(const f of['models/ghost2.glb','models/mermaid6.glb','models/story/lin.glb','models/story/lao.glb'])weights((await load(f)).scene);});

test('女鬼：每個表情和動作都不會讓骨架壞掉，頭髮、裙子不會被拉長',async()=>{
  const w=runtime(),g=await load('models/ghost2.glb'),hc=w.api.createWraith(w.THREE,g,{water:()=>-9});const cam=V(0,1.5,4);
  for(const [k,v,ex] of[['walk',.7,-1],['hr',1.2,4],['hover',1,-1],['reach',1,3],['bare',1,3],['twitch',1,2]]){hc.set(k,v);hc.expr(ex);for(let i=0;i<40;i++){hc.look(cam);hc.root.position.x+=.01;hc.update(1/30);}finite(hc.root);assert.ok(chainStretch(hc.root,/^(h\d+)_(\d+)$/)<.004,k+' 頭髮');assert.ok(chainStretch(hc.root,/^(s\d+)_(\d+)$/)<.006,k+' 裙子');hc.now(k,0);}
});

test('女鬼：撲過來時頭髮往兩邊分開，臉露出來；平常蓋住大半張臉',async()=>{
  const w=runtime(),hc=w.api.createWraith(w.THREE,await load('models/ghost2.glb'),{water:()=>-9}),e=V(),p=V();
  const cover=()=>{hc.root.updateMatrixWorld(true);hc.eyes(e);let n=0;const m=skins(hc.root).find(x=>/hair/.test(x.material.name)),P=m.geometry.attributes.position;m.skeleton.update();for(let i=0;i<P.count;i+=5){m.boneTransform(i,p);p.applyMatrix4(m.matrixWorld);if(p.z>e.z-.01&&Math.abs(p.x-e.x)<.055&&Math.abs(p.y-e.y+.02)<.075)n++;}return n;};
  for(let i=0;i<60;i++)hc.update(1/30);const calm=cover();hc.set('bare',1);for(let i=0;i<26;i++)hc.update(1/30);const bare=cover();
  assert.ok(calm>60,'平常臉前的髮絲太少 '+calm);assert.ok(bare<calm*.62,'撲過來時臉還是被蓋住 '+calm+' → '+bare);
});

test('霜汐：臉真的朝著你，就算動作本身在轉頭',async()=>{
  const w=runtime(),ctl=w.api.createSiren(w.THREE,await load('models/mermaid6.glb'),{}),hd=ctl.bones.Head,q=new T.Quaternion();ctl.group.updateMatrixWorld(true);const rest=hd.getWorldQuaternion(new T.Quaternion()).invert();ctl.state.next=1e9;   // 不要做撥頭髮之類的小動作
  for(const target of[V(.8,1.0,2.2),V(-1.1,.7,1.6),V(.1,1.5,3)]){ctl.gaze(target);let bad=0,n=0;const e=V(),d=V(),f=V();
    for(let i=0;i<240;i++){ctl.advance(1/30);if(i<90||/^(hair|laugh|look)$/.test(ctl.moves.now))continue;n++;d.subVectors(target,ctl.eyes(e)).normalize();f.set(0,0,1).applyQuaternion(hd.getWorldQuaternion(q).multiply(rest));if(f.angleTo(d)>.38)bad++;}
    assert.ok(n>60&&bad/n<.10,'沒有看著你 '+bad+'/'+n);}
});

test('霜汐：說話時嘴巴跟著音節張合，停頓時閉上；唱歌時嘴型圓起來',async()=>{
  const w=runtime(),ctl=w.api.createSiren(w.THREE,await load('models/mermaid6.glb'),{});for(let i=0;i<30;i++)ctl.advance(1/30);
  ctl.talk(3,'你終於來了，月亮好圓。');let hi=0;for(let i=0;i<70;i++){ctl.advance(1/30);hi=Math.max(hi,ctl.E.jaw);}for(let i=0;i<70;i++)ctl.advance(1/30);assert.ok(hi>.12,'嘴巴沒有張開 '+hi);assert.ok(ctl.E.jaw<.03,'說完沒有閉上 '+ctl.E.jaw);
  ctl.sing(1);for(let i=0;i<120;i++)ctl.advance(1/30);assert.ok(ctl.E.oo>.2);ctl.sing(0);for(let i=0;i<150;i++)ctl.advance(1/30);assert.ok(ctl.E.oo<.03);
});

test('霜汐：各種姿勢下頭髮長度不變，手臂旁邊的頭髮不會掛在手臂上面',async()=>{
  const w=runtime(),ctl=w.api.createSiren(w.THREE,await load('models/mermaid6.glb'),{water:()=>.2});
  for(const p of['tread','sit','glide','dive']){ctl.pose(p);ctl.swim(.7);for(let i=0;i<50;i++)ctl.advance(1/30);finite(ctl.group);assert.ok(chainStretch(ctl.group,/^(h\d+)_(\d+)$/)<.004,p);}
  assert.ok(fs.readFileSync(root('src/siren.js'),'utf8').includes('c.ax=fwB'),'手臂要用前後方向推開頭髮');
});

test('霜汐：道別時是頭先入水、尾鰭最後離開水面',async()=>{
  const w=runtime(),ctl=w.api.createSiren(w.THREE,await load('models/mermaid6.glb'),{water:()=>0}),h=V(),f=V();ctl.group.position.y=0;let headUnder=-1,flukeOut=-1,flukeUnder=-1;
  for(let i=0;i<120;i++){const t=i/30,d=ctl.duck(t);ctl.group.position.set(0,d.y-.05,d.f);ctl.advance(1/30);ctl.bones.Head.getWorldPosition(h);const fl=ctl.bones.fc.getWorldPosition(f).y;if(headUnder<0&&h.y<-.05)headUnder=t;if(headUnder>=0&&fl>.10)flukeOut=t;if(flukeOut>=0&&flukeUnder<0&&fl<-.05&&t>flukeOut)flukeUnder=t;}
  assert.ok(headUnder>0&&headUnder<2.6,'頭沒有先入水 '+headUnder);assert.ok(flukeOut>headUnder,'尾鰭沒有翻出水面');assert.ok(flukeUnder>flukeOut,'尾鰭沒有滑進水裡');
});

test('霜汐的標本是靜態網格，沒有骨架，而且和活著時同一個姿勢',async()=>{
  const w=runtime(),ctl=w.api.createSiren(w.THREE,await load('models/mermaid6.glb'),{});const o=ctl.freeze(.6);let n=0;o.traverse(m=>{if(!m.isMesh)return;n++;assert.ok(!m.isSkinnedMesh&&!m.geometry.attributes.skinIndex,m.name);assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));});assert.ok(n>=10);const s=new T.Box3().setFromObject(o).getSize(V());assert.ok(s.y>1.2&&s.y<2.6,'標本高度 '+s.y);
});

test('結局：父女牽手走路時手一直碰在一起，燈的提把一直在手心',async()=>{
  const w=runtime(),lin=w.api.createFolk(w.THREE,await load('models/story/lin.glb'),{height:1.36}),lao=w.api.createFolk(w.THREE,await load('models/story/lao.glb'),{height:1.67}),lamp=new T.Group(),a=V(),b=V();let worst=0,lost=0;
  for(const c of[lin,lao])c.root.rotation.y=Math.PI;
  for(let i=0;i<150;i++){const t=i/30,walk=Math.max(0,t-1.35),d=walk*.42;lin.root.position.set(-.785,.833,-3.11-d);lao.root.position.set(-.255,.833,-3.06-d);for(const c of[lin,lao]){c.set('walk',Math.min(1,walk/.75));c.advance(1/30);}
    w.api.folkJoin(w.THREE,lao,lin,t+8.15);lin.carry(lamp,t+8.15,'L');if(i<8)continue;worst=Math.max(worst,lin.grip('R',a).distanceTo(lao.grip('L',b)));lamp.updateMatrixWorld(true);lost=Math.max(lost,lamp.localToWorld(V(0,.141,0)).distanceTo(lin.grip('L',a)));}
  assert.ok(worst<.05,'牽手時手分開了 '+worst);assert.ok(lost<.02,'提把離開手心 '+lost);
});

test('結局：走路的動作留在原地，不會先衝出去再跳回來',async()=>{
  const w=runtime();for(const [f,H] of[['lin',1.36],['lao',1.67]]){const c=w.api.createFolk(w.THREE,await load('models/story/'+f+'.glb'),{height:H}),p=V();c.set('walk',1);for(let i=0;i<40;i++)c.advance(1/30);let far=0;for(let i=0;i<120;i++){c.advance(1/30);c.bones.Pelvis.getWorldPosition(p);far=Math.max(far,Math.hypot(p.x,p.z));}assert.ok(far<.16,f+' 骨盆漂走 '+far);}
});

test('回憶裡的划船：單槳在右舷，槳葉往後拉時在水裡，往前收時離開水面',async()=>{
  const w=runtime(),c=w.api.createFolk(w.THREE,await load('models/story/lin.glb'),{height:1.36}),L=V(),R=V(),tip=V(),ax=V();c.now('row',1);for(let i=0;i<40;i++){c.now('stroke',0);c.advance(1/30);}
  const at=ph=>{c.now('stroke',ph);for(let i=0;i<6;i++)c.advance(1/30);c.grip('L',L);c.grip('R',R);ax.subVectors(R,L);assert.ok(ax.length()>.2&&ax.length()<.55,'兩手距離 '+ax.length());ax.normalize();return tip.copy(L).addScaledVector(ax,1.0).clone();};
  const seat=c.bones.Pelvis.getWorldPosition(V()).y,catchP=at(.35),mid=at(Math.PI/2),exit=at(2.8),back=at(Math.PI*1.5);
  assert.ok(mid.y<seat-.42,'拉槳時槳葉沒有入水 '+(mid.y-seat));assert.ok(back.y>seat-.05,'收槳時槳葉還在水裡 '+(back.y-seat));assert.ok(catchP.z>exit.z+.15,'槳葉要由前往後 '+catchP.z+' → '+exit.z);assert.ok(mid.x<-.15,'槳葉在右舷');
});
