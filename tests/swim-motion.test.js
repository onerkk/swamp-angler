const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const T=require('../vendor/three.min.js'),{staticGLB}=require('./native-glb.cjs');
const src=fs.readFileSync(require.resolve('../src/m.js'),'utf8');

async function models(files){
  const data=new Map();
  for(const file of files)data.set('models/'+file+'.glb',await staticGLB(require.resolve('../models/'+file+'.glb')));
  class GLTFLoader{load(url,ok){assert(data.has(url),url);ok({scene:data.get(url)});}}
  return vm.runInNewContext(src+';createModels({})',{THREE:{...T,GLTFLoader},window:{},console});
}

test('at landing amplitude the real long-bodied, mission and tuna rigs bend without folding at a single vertebra',async()=>{
  const M=await models(['fish_eel','fish_seabeast','tuna','fish_golden','fish_moonkoi','fish_ghost']);
  const scene=new T.Scene(),fish=[];
  for(const id of ['eel','seabeast','tuna','golden','moonkoi','ghost']){
    M.want(id);const f=M.fish({id});scene.add(f.group);fish.push(f);
  }
  for(const f of fish){
    const r=f.group.userData.rig;
    f.uni.uAmp.value=.06;f.uni.uSwim.value=1.2;
    M.update(1/60);
    const u=1.2*r.profile.rate;
    const curve=x=>.06*r.profile.gain*Math.pow(.5-x,r.profile.power)*Math.sin(u-(.5-x)*r.profile.travel);
    let heading=0;
    for(let i=0;i<r.bones.length;i++){
      heading+=r.bones[i].rotation.y;
      const a=r.BX[i],b=r.BX[i+1]??-.5;
      assert(Math.abs(heading-Math.atan2(curve(b)-curve(a),a-b))<1e-7,f.sp.id+' cruising');
    }
    f.uni.uAmp.value=.47;r.turn=1;
  }
  const peak=new Map();
  for(let i=0;i<180;i++){
    for(const f of fish)f.uni.uSwim.value=i*.08;
    M.update(1/60);
    for(const f of fish){
      const angles=f.group.userData.rig.bones.map(b=>Math.abs(b.rotation.y));
      peak.set(f.sp.id,Math.max(peak.get(f.sp.id)||0,...angles));
    }
  }
  for(const [id,max] of peak)assert(max>.3&&max<1.1,id+' peak bend '+max);
});

test('mission koi have distinct strokes, independent breathing and sculling on a glide',async()=>{
  const M=await models(['fish_golden','fish_moonkoi','fish_ghost']),scene=new T.Scene(),rates=new Set();
  for(const id of ['golden','moonkoi','ghost']){
    M.want(id);const f=M.fish({id}),base=f.group.userData.rig;
    rates.add(base.profile.rate);
    const a=M.swimmer(f.group),b=M.swimmer(f.group);
    scene.add(a.group,b.group);
    const bones=g=>g.group.children.find(o=>o.isSkinnedMesh).skeleton.bones;
    const fin=bones(a)[base.extra.P[0]],initial=fin.quaternion.clone();
    for(let n=0;n<20;n++){a.pose(.016,0,0);b.pose(.016,0,0);}
    assert(initial.angleTo(fin.quaternion)>.01);
    assert.notEqual(bones(a)[base.extra.gill].scale.z,bones(b)[base.extra.gill].scale.z);
    assert.equal(bones(a)[5].rotation.y,0);
    const hold=fin.quaternion.clone();a.pose(.16,0,0);
    assert(hold.angleTo(fin.quaternion)>.01);
    a.pose(.016,0,0,1);
    const first=bones(a)[5].rotation.y;
    for(let i=0;i<20;i++)a.pose(.016,0,0,1);
    assert(first>0&&first<.25*bones(a)[5].rotation.y);
    assert.equal(bones(b)[5].rotation.y,0);
    a.dispose();b.dispose();
  }
  assert.equal(rates.size,3);
});
