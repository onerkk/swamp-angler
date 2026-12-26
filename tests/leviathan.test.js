/* 下水時遇到的遠古生物：路線不會穿過鏡頭、不露出水面、不插進水底；沒有深水的地方不會有滄龍 */
const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');global.THREE=T;
const {LEVI,leviChance,leviKinds,leviPath,createLeviathan}=require('../src/leviathan.js');
const curve=p=>{const c=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(q.x,q.y,q.z)),false,'centripetal');return Array.from({length:400},(_,i)=>c.getPointAt(i/399));};
test('外海才有滄龍，湖裡夠深才有蛇頸龍，淺水和洞裡什麼都沒有',()=>{
  assert.ok(leviKinds(true,{}).includes('mosa'));assert.deepEqual(leviKinds(false,{deep:true}),['plesio']);assert.deepEqual(leviKinds(false,{deep:false}),[]);
});
test('機率不高，愈久沒遇到愈容易，但不會變成一定出現',()=>{
  assert.ok(leviChance(true,true,0)<.2);assert.ok(leviChance(false,true,0)<.12);for(let m=0;m<12;m++)assert.ok(leviChance(true,true,m+1)>=leviChance(true,true,m));assert.ok(leviChance(true,true,99)<=.75);
});
for(const id of Object.keys(LEVI))test(LEVI[id].name+'的路線：從看不清楚的地方來、近到嚇人但不穿過鏡頭、最後離開',()=>{
  for(const [see,floor,ys]of id==='mosa'?[[34,-15,[-.5,-2,-4,-7]],[30,-15,[-1.2,-5]]]:[[34,-15,[-.6,-3,-6]],...(id==='plesio'?[[11,-3.4,[-.6,-1.6,-2.4]]]:[])])for(const y of ys)for(const s of[-1,1])for(const yaw of[0,1.3,-2.4]){
    const cam={x:1.5,y,z:-2},P=curve(leviPath(id,cam,yaw,s,see,()=>floor));let near=9e9,inView=0;const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
    for(const q of P){near=Math.min(near,Math.hypot(q.x-cam.x,q.y-cam.y,q.z-cam.z));assert.ok(q.y<=-.75,'露出水面 '+q.y);assert.ok(q.y>=floor+.55,'插進水底 '+q.y);const dx=q.x-cam.x,dz=q.z-cam.z,l=Math.hypot(dx,dz);if(l<see&&(dx*fx+dz*fz)/l>.62)inView++;}
    assert.ok(near>(id==='mosa'?2.1:id==='plesio'?2.2:1.8),'太近會穿過鏡頭 '+near.toFixed(2)+' y='+y);assert.ok(near<see*.62,'太遠看不到 '+near);
    const a=P[0],b=P[P.length-1];assert.ok(Math.hypot(a.x-cam.x,a.z-cam.z)>see*(see<15?1.3:.95));assert.ok(Math.hypot(b.x-cam.x,b.z-cam.z)>see*(see<15?1.3:.95));assert.ok(inView>45,'畫面裡看不到多久 '+inView);
  }
});
test('整趟流程：魚先散開，看到之後才記錄，離開後模型收掉、光線恢復',()=>{
  const removed=[],notes=[],shown=[];let dim=1;const save={},mk=()=>{const root=new T.Group();return{root,ph:0};};
  const anc={load:()=>true,note:id=>{notes.push(id);return notes.length===1;},aquatic:id=>{const list=Array.from({length:id==='ichthyo'?5:1},mk);return{id,list,step(){},remove(){removed.push(id);}};}};
  const L=createLeviathan(T,{save,anc:()=>anc});L.go('mosa');const cam=new T.Vector3(0,-3,0),vel=new T.Vector3(),fish=[{x:2,y:-2,z:-4,mode:'roam'}];let t=0,alarm=0;
  for(let i=0;i<60*70&&(i<5||L.active);i++){t+=1/60;L.update({dt:1/60,t,scene:null,soak:m=>m,cam,yaw:0,vel,fish,see:34,floor:()=>-15,free:true,frame:()=>true,shake(){},dim:k=>{dim=k;},show:h=>shown.push(h),vib(){},sound(){alarm++;}});if(i===3)assert.equal(fish[0].mode,'flee');}
  assert.deepEqual(notes,['mosa']);assert.equal(shown.length,1);assert.match(shown[0],/滄龍/);assert.deepEqual(removed,['mosa']);assert.equal(dim,1);assert.equal(L.active,false);assert.ok(alarm>=2);assert.equal(save.anc.dive.n.mosa,1);assert.ok(vel.length()<30&&Number.isFinite(vel.length()));
});
test('上浮時正好遇到：模型要收掉，不會留在水裡',()=>{const removed=[];const L=createLeviathan(T,{save:{},anc:()=>({load(){},note(){},aquatic:()=>({list:[{root:new T.Group()}],step(){},remove(){removed.push(1);}})})});L.go('plesio');L.update({dt:.05,t:9,cam:new T.Vector3(0,-1.2,0),yaw:0,vel:new T.Vector3(),fish:[],see:11,floor:()=>-3,free:true,frame:()=>false,shake(){},dim(){},show(){},vib(){},sound(){}});assert.ok(L.active);L.leave();assert.equal(removed.length,1);assert.equal(L.active,false);});
