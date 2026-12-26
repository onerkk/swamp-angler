/* Exercise real shipped meshes. The generated fins must both move and remain
   attached when the parent tail bends, including at the UV seam. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');

async function load(name){
  const root=await staticGLB(require.resolve('../models/'+name+'.glb'));
  const parts=[];
  root.traverse(o=>{if(o.isMesh)parts.push(o);});
  assert.equal(parts.length,1,'All sculpted surfaces share a single material and draw');
  const geo=parts[0].geometry;
  const p=geo.attributes.position,uv=geo.attributes.uv;
  const a=new T.Vector3(),b=new T.Vector3();
  geo.computeBoundingBox();
  const height=geo.boundingBox.getSize(a)[name==='fish_seabeast'?'z':'y'];
  const I=geo.index.array;
  assert.ok(I.length<57000*3);
  assert.ok(p.count<65536,'No extra 32-bit model indices');
  for(let j=0;j<I.length;j++){
    const i=I[j],k=I[j%3===2?j-2:j+1];
    assert.ok(i<p.count);
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,k);
    assert.ok(a.distanceTo(b)<height*.12,'Spurious bridge between limbs');
    assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1);
  }
  return {root,geo};
}

test('Sea dragon has branched brow tines and a single folded caudal fan',async()=>{
  const {geo}=await load('fish_seabeast');
  const {position:p,uv}=geo.attributes;
  const box=geo.boundingBox;
  const mid=box.getCenter(new T.Vector3());
  let caudal=0,upper=0,lower=0,horns=[0,0];
  for(let i=0;i<p.count;i++){
    if(uv.getX(i)<.67)continue;
    const z=p.getZ(i);
    if(z<-.5){
      caudal++;
      if(p.getY(i)>mid.y+.12)upper++;
      if(p.getY(i)<mid.y-.12)lower++;
    }
    if(z>.4&&p.getY(i)>.35)horns[Number(p.getX(i)>mid.x)]++;
  }
  assert.ok(caudal>3600&&upper>220&&lower>220);
  assert.ok(horns.every(n=>n>80),'Horn roots or tines missing');
});

for(const id of ['mermaid','king']){
  test(id+' has independent left and right fin control, with a torso-locked cuirass',async()=>{
    const {root}=await load(id+'_v2');
    const window={THREE:{...T,TextureLoader:class{load(){return new T.Texture();}}},__G:{t:0}};
    vm.runInNewContext(fs.readFileSync(require.resolve('../src/mer.js'),'utf8'),{window});
    const ctl=window.__MER[id==='king'?'king':'rig'](root);
    const {mesh,bones}=ctl;
    const {geometry:g,skeleton}=mesh;
    const {skinIndex:si,skinWeight:sw,position:p,uv}=g.attributes;
    const box=g.boundingBox,H=box.getSize(new T.Vector3()).y;
    const left=box.getCenter(new T.Vector3()).x;
    const anchors={fanL:[],fanR:[],flukeL:[],flukeR:[]};
    let mail=0;
    for(const i of new Set(g.index.array)){
      const fraction=(box.max.y-p.getY(i))/H;
      const plate=uv.getY(i)>.744&&fraction<.39;
      if(plate)mail++;
      for(let k=i*4;k<i*4+4;k++){
        if(sw.array[k]<.01)continue;
        const name=skeleton.bones[si.array[k]].name;
        if(plate)assert.match(name,/^(neck|chest|spine|hips|t1)$/);
        if(!(name in anchors)||sw.array[k]<.62)continue;
        assert.equal(name.endsWith('L'),p.getX(i)<left);
        if(name.startsWith('fan'))assert.ok(fraction<.71);
        else assert.ok(fraction>.85);
        anchors[name].push(i);
      }
    }
    assert.ok(mail>1700);
    ctl.swim(.95);
    ctl.advance(.42);
    const q=Object.keys(anchors).map(name=>bones[name].quaternion.clone());
    const v=new T.Vector3();
    const points=Object.values(anchors).map(ids=>{
      assert.ok(ids.length>60);
      return mesh.boneTransform(ids[0],v).clone();
    });
    ctl.head(.4,.1);ctl.talk(2,'回家了。');ctl.advance(.73);
    assert.ok(skeleton.boneMatrices.every(Number.isFinite));
    Object.keys(anchors).forEach((name,i)=>{
      assert.ok(q[i].angleTo(bones[name].quaternion)>.015);
      assert.ok(points[i].distanceTo(mesh.boneTransform(anchors[name][0],v))>.002*H);
    });
  });
}

for(const [id,file] of [['seaking','king_v2'],['mermaid','mermaid_v2']]){
  test(id+' exhibit retains posed fingers and no runtime skeleton or hidden hand vertices',async()=>{
    const {root}=await load(file);
    const map=new T.Texture();
    root.traverse(o=>{if(o.isMesh)o.material.map=map;});
    class GLTFLoader{
      load(url,ok){assert.equal(url,'models/'+file+'.glb');ok({scene:root});}
    }
    const THREE={...T,GLTFLoader,TextureLoader:class{load(){return new T.Texture();}}};
    const window={THREE,__G:{t:0}};
    const ctx=vm.createContext({window,THREE,console});
    for(const script of ['mer','m']){
      vm.runInContext(fs.readFileSync(require.resolve('../src/'+script+'.js'),'utf8'),ctx);
    }
    const M=vm.runInContext('createModels({})',ctx);
    M.want(id);
    const get=()=>M.fish({id},true).group.children[0];
    const exhibit=get(),repeat=get(),g=exhibit.geometry;
    assert.ok(exhibit.isMesh&&!exhibit.isSkinnedMesh&&!exhibit.skeleton);
    assert.ok(!g.attributes.skinIndex&&!g.attributes.skinWeight);
    assert.ok(g.attributes.castDetail.count===g.attributes.position.count);
    assert.equal(new Set(g.index.array).size,g.attributes.position.count);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.notEqual(g,repeat.geometry);
    assert.equal(exhibit.material.map,map);
    const live=M.fish({id}).group.userData.merCtl;
    window.__G.merShow={ctl:true}; // Use direct swim power for the matched static pose.
    live.swim(.12);live.advance(.38);
    const baked=new T.Vector3(),drawn=new T.Vector3();
    const sample=new Set();
    for(let i=0;i<g.index.count;i+=109){
      const j=g.index.getX(i);
      baked.fromBufferAttribute(g.attributes.position,j);
      live.mesh.boneTransform(live.mesh.geometry.index.getX(i),drawn);
      assert.ok(baked.distanceTo(drawn)<.00001,'Baked pose differs from the skinned pose');
      sample.add(g.attributes.castDetail.getW(j));
    }
    assert.ok(sample.has(1)&&sample.has(4),'Missing repaired hands or hair');
    g.attributes.position.setX(7,99);
    assert.notEqual(repeat.geometry.attributes.position.getX(7),99);
    assert.notEqual(get().geometry.attributes.position.getX(7),99);
  });
}

test('Portrait uniforms retain GLB pigment until the correct face texture arrives',async()=>{
  const callbacks={};
  const window={THREE:{...T,TextureLoader:class{
    load(name,ok,_,failed){callbacks[name]={ok,failed};return new T.Texture();}
  }},__G:{t:0}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/mer.js'),'utf8'),{window});
  const {root}=await load('mermaid_v2');
  const ctl=window.__MER.rig(root);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,
    fragmentShader:T.ShaderLib.standard.fragmentShader};
  ctl.mesh.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/if\(uFaceLoaded>.5&&/);
  const flag=shader.uniforms.uFaceLoaded;
  assert.equal(flag.value,0);
  callbacks['mer_face2.jpg'].failed();
  assert.equal(flag.value,0);
  callbacks['mer_face2.jpg'].ok();
  assert.equal(flag.value,1);
  assert.equal(window.__MER.faceReady(false),true);
  assert.equal(window.__MER.faceReady(true),false);
});

test('Upright mounts use measured height, face the aisle and stand on support pins',()=>{
  const code=fs.readFileSync(require.resolve('../src/hall.js'),'utf8');
  const place=code.slice(code.indexOf('function uprightExhibit'),code.indexOf('function loadNext'));
  for(const [side,id,L] of [[1,'mermaid',1.8],[-1,'seaking',3.17],[-1,'seahorse',1.1]]){
    const group=new T.Group(),fishG=new T.Group();
    group.add(new T.Mesh(new T.BoxGeometry(.41,1,.17),new T.MeshStandardMaterial()));
    /* 生態窗的上下緣跟著標本的身高走（hall.js 的 layout） */
    const it={sp:{id},rec:{L},side,x:4.8*side,z:-5,arch:{y0:.72,yt:.72+L+1.9}};
    const material=new T.MeshStandardMaterial();
    const window={__MDL:{fishReady:()=>true,fish:()=>({group})}};
    vm.runInNewContext(place+';place(it)',{T,window,it,fishG,owned(){},HH:9,aim:-1,idx:0,
      cable:material,ferrule:material,batch:(parts,g)=>parts.forEach(m=>g.add(m))});
    assert.equal(it.ready,true);
    const b=new T.Box3().setFromObject(group);
    assert.ok(Math.abs(b.max.y-b.min.y-L)<1e-6);
    assert.ok(group.getWorldDirection(new T.Vector3()).x*side<-.99);
    const base=fishG.children.filter(o=>o!==group);
    const top=Math.max(...base.map(o=>new T.Box3().setFromObject(o).max.y));
    assert.ok(top>=b.min.y&&top<b.min.y+.03);
    assert.ok(b.min.y>it.arch.y0&&b.max.y<it.arch.yt,'整隻要在生態窗裡面');
  }
});
