const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js'),vm=require('node:vm'),fs=require('node:fs');
const {staticGLB}=require('./native-glb.cjs');

// Use the real heights, transforms and GLBs. Motion clips must also work after
// the camera cuts: measuring the wrist alone misses detached lanterns/fingers.
async function cast(){
  const THREE={...T,TextureLoader:class{load(){return new T.Texture();}}};
  const window={THREE,__G:{t:0}};
  const ctx=vm.createContext({window,THREE,performance});
  for(const file of ['mer','human']) vm.runInContext(fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8'),ctx);
  const api=window.__HUMAN;
  async function actor(id,h){
    const source=await staticGLB(require.resolve('../models/'+id+'_v2.glb'));
    const root=new T.Group(),bb=new T.Box3().setFromObject(source);
    const scale=h/(bb.max.y-bb.min.y);
    source.scale.setScalar(scale);
    source.position.copy(bb.getCenter(new T.Vector3())).multiplyScalar(-scale);
    source.position.y=-bb.min.y*scale;
    root.add(source);
    const controller=api.preset(id,source);
    root.rotation.y=Math.PI;
    return {controller,root};
  }
  return {api,child:await actor('girl',1.35),father:await actor('old',1.62)};
}

test('the actors clasp hands through the walk, and the lantern hangs by the handle',async()=>{
  const {api,child,father}=await cast(),lamp=new T.Group();
  const parent=father.controller,girl=child.controller;
  const hand=(ctl,k)=>ctl.mesh.getObjectByName(k>0?'hand_R':'hand_L');
  const contact=(ctl,k)=>hand(ctl,k).localToWorld(new T.Vector3(-k*.011,-.046,0));
  for(const ctl of [parent,girl]){
    const mesh=hand(ctl,1);
    assert.ok(mesh.geometry.attributes.position.count>350);
    assert.equal(mesh.geometry.morphAttributes.position.length,1);
  }
  assert.ok(girl.mesh.getObjectByName('ribbonEnds'));
  assert.ok(parent.mesh.getObjectByName('bambooRibs'));
  // A straight horizontal neck cutoff used to split the father's lip in the reverse shot.
  const geo=parent.mesh.geometry,box=geo.boundingBox,H=box.max.y-box.min.y;
  const {position,skinIndex,skinWeight}=geo.attributes;
  const centre=box.getCenter(new T.Vector3()),point=new T.Vector3();
  let lip=0;
  for(let j=0;j<position.count;j++){
    point.fromBufferAttribute(position,j).sub(centre).divideScalar(H);
    if(Math.abs(point.x)<.024&&point.y>.364&&point.y<.39&&point.z>.103){
      lip++;
      assert.equal(parent.mesh.skeleton.bones[skinIndex.getX(j)].name,'head');
      assert.ok(skinWeight.getX(j)>.995);
    }
  }
  assert.ok(lip>5);
  let worst=0;
  const grip=new T.Vector3();
  for(let j=0;j<150;j++){
    const t=j/30,walk=Math.max(0,t-1.35),w=walk*.42,h=.833+w*.09;
    const turn=Math.min(1,Math.max(0,1.35-t)*2);
    child.root.position.set(-.785-.025*turn,h,-3.11-w);
    father.root.position.set(-.255+.03*turn,h,-3.06-w);
    for(const ctl of [parent,girl]){
      ctl.now('hy',(ctl===girl?-.86:.77)*turn);
      ctl.now('hp',(ctl===girl?-.29:.26)*turn);
      ctl.set('walk',Math.min(1,walk/.75));
      ctl.step((ctl===girl?4.4:3.5)/30);ctl.advance(1/30);
    }
    api.join(parent,girl,t+8.15);
    girl.carry(lamp,t+8.15);
    worst=Math.max(worst,contact(girl,-1).distanceTo(contact(parent,1)));
    lamp.updateMatrixWorld(true);const handle=lamp.localToWorld(new T.Vector3(-.004,.141,-.004));
    assert.ok(handle.distanceTo(girl.grip('R',grip))<1e-5);
  }
  assert.ok(worst<.012,'Clasp drifted by '+worst+' metres');
  girl.carry(lamp,1,'L');
  lamp.updateMatrixWorld(true);const handle=lamp.localToWorld(new T.Vector3(-.004,.141,-.004));
  assert.ok(handle.distanceTo(girl.grip('L',grip))<1e-5);
});

test('the paddle is gripped in both palms and the driving hand alternates',async()=>{
  const {child}=await cast(),ctl=child.controller;
  const a=new T.Vector3(),b=new T.Vector3(),pull=[];
  ctl.now('row',1);
  for(let i=0;i<60;i++){
    ctl.now('stroke',i*Math.PI/30);ctl.advance(1/30);
    ctl.grip('L',a);ctl.grip('R',b);pull.push(a.y-b.y);
    assert.ok(a.distanceTo(b)>.21&&a.distanceTo(b)<.77);
    for(const side of ['L','R'])assert.equal(ctl.mesh.getObjectByName('hand_'+side).morphTargetInfluences[0],1);
  }
  assert.ok(Math.max(...pull)>.18&&Math.min(...pull)<-.18);
});

test('Lin’s hanging sleeves stay continuous during the reach and below the elbow',async()=>{
  const THREE={...T,TextureLoader:class{load(){return new T.Texture();}}};
  const ctx=vm.createContext({window:{THREE,__G:{t:0}},THREE,performance});
  for(const file of ['mer','human']) vm.runInContext(fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8'),ctx);
  const root=await staticGLB(require.resolve('../models/lin_v1.glb'));
  const ctl=ctx.window.__HUMAN.rig(root,{ghost:true,relax:-.36,sway:.123,bend:.24});
  const {mesh}=ctl,g=mesh.geometry,p=g.attributes.position,I=g.index.array,box=g.boundingBox;
  const height=box.max.y-box.min.y,halfWidth=(box.max.x-box.min.x)/2,cx=box.min.x+halfWidth;
  const source=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i));
  for(const reach of [0,.26,.4]){
    ctl.now('reach',reach);ctl.advance(.06);
    mesh.updateMatrixWorld(true);mesh.skeleton.update();
    const posed=source.map((v,i)=>mesh.boneTransform(i,v.clone()));
    let worst=0,edges=0;
    for(let j=0;j<I.length;j++){
      const a=I[j],b=I[j%3===2?j-2:j+1];
      if(Math.abs(source[a].x-cx)<.32*halfWidth||box.max.y-source[a].y<.18*height)continue;
      edges++;
      worst=Math.max(worst,posed[a].distanceTo(posed[b])-source[a].distanceTo(source[b]));
    }
    assert.ok(edges>1000);
    assert.ok(worst/height<.025,'unexpected sleeve stretch '+worst/height+' at reach '+reach);
  }
});
