/* Offline inventory of catalogue assets, story targets and live rigs. This does
   not infer a species from a filename, triangle count or successful decode. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs'),{actorGLB}=require('./actor-glb.cjs');
const root=file=>path.join(__dirname,'..',file);
const src=file=>fs.readFileSync(root('src/'+file+'.js'),'utf8');
function block(file,start,end){
  const text=src(file),a=text.indexOf(start),b=text.indexOf(end,a);
  assert.ok(a>=0&&b>a,'Missing '+file+' block '+start);
  return text.slice(a,b);
}
const species=vm.runInNewContext(block('c','const BASS_D=','/* ---------- 程序化魚模型')+';SPECIES');
const catalogue=new Map(species.map(sp=>[sp.id,sp]));
const chapters=vm.runInNewContext(block('v','const CH=','window.VoiceScript?.chapters')+';CH');
const bosses=vm.runInNewContext(block('o','const BOSS=','const PER_NAME=')+';BOSS');
const models=src('m'),mapping=vm.runInNewContext(models+';RFISH');
const targets=new Map();
function addTarget(id,label){
  assert.ok(catalogue.has(id),label+' refers to missing species '+id);
  if(!targets.has(id))targets.set(id,[]);
  targets.get(id).push(label);
}
for(const chapter of chapters)for(const task of chapter.tasks){
  const title=chapter.name.split('　')[0];
  if(task.t==='catch'&&task.sp)addTarget(task.sp,title);
  if(task.t==='boss')addTarget(bosses.find(b=>b.id===task.id)?.sp,title);
  if(task.t==='moon'){
    const key=src('p').match(/fd\.sp\.id==='(\w+)'\s*&&!MS\.done/);
    addTarget(key?.[1],title+'月鱗');
  }
}
for(const boss of bosses)addTarget(boss.sp,'挑戰「'+boss.name+'」');

// Check the embedded colour map, including the marlin's spec/gloss material
// and the WebP-only portraits. Normal maps are optional.
function inspect(file){
  const b=fs.readFileSync(root('models/'+file+'.glb'));
  assert.equal(b.toString('ascii',0,4),'glTF',file);
  assert.equal(b.readUInt32LE(4),2,file);
  assert.equal(b.readUInt32LE(8),b.length,file);
  assert.equal(b.toString('ascii',16,20),'JSON',file);
  const n=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+n));
  assert.equal(b.toString('ascii',24+n,28+n),'BIN\0',file);
  const bin=b.subarray(28+n);
  assert.equal(bin.length,b.readUInt32LE(20+n),file);
  for(const {buffer,byteOffset=0,byteLength} of doc.bufferViews){
    assert.ok(buffer===0&&byteLength>0&&byteOffset>=0&&byteOffset+byteLength<=bin.length,file);
  }
  for(const img of doc.images){
    const {byteOffset=0,byteLength}=doc.bufferViews[img.bufferView];
    const sig={'image/jpeg':'ffd8ff','image/webp':'52494646','image/png':'89504e470d0a1a0a'}[img.mimeType];
    assert.ok(sig&&byteLength>=12&&bin.toString('hex',byteOffset,byteOffset+sig.length/2)===sig,file);
  }
  let faces=0;
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
    assert.equal(p.mode??4,4,file);
    const count=doc.accessors[p.attributes.POSITION].count;
    assert.ok(count>0&&doc.accessors[p.attributes.TEXCOORD_0]?.count===count,file);
    faces+=(p.indices==null?count:doc.accessors[p.indices].count)/3;
    const m=doc.materials[p.material];
    const map=m.pbrMetallicRoughness?.baseColorTexture??m.extensions?.KHR_materials_pbrSpecularGlossiness?.diffuseTexture;
    // 霜汐的貝殼與珍珠是算出來的虹彩，沒有貼圖
    if(!map){assert.ok(doc.skins?.length&&/^(shell|pearl)$/.test(m.name),file+' '+m.name);continue;}
    const t=doc.textures[map.index];
    assert.ok(doc.images[t.source??t.extensions?.EXT_texture_webp?.source],file);
  }
  assert.ok(Number.isInteger(faces)&&faces>0,file);
  return {faces,title:doc.asset.extras?.title,digest:createHash('sha256').update(b).digest('hex')};
}
const files=new Map([...new Set(Object.values(mapping).map(([file])=>file))].map(file=>[file,inspect(file)]));
const rowFor=({id,name,sci})=>{
  const [file]=mapping[id];
  return [id,name,sci,(targets.get(id)||[]).join('、')||'—',file+'.glb',String(files.get(file).faces)];
};

test('all species and named quests have a documented textured GLB',t=>{
  assert.equal(catalogue.size,species.length);
  assert.deepEqual(Object.keys(mapping).sort(),[...catalogue.keys()].sort());
  const rows=fs.readFileSync(root('docs/fish-audit.md'),'utf8').split('\n')
    .filter(line=>/^\| [a-z][a-z0-9_]* \|/.test(line)).map(line=>line.split('|').slice(1,-1).map(s=>s.trim()));
  const byId=new Map(rows.map(row=>[row[0],row]));
  assert.equal(rows.length,catalogue.size);
  for(const sp of species){
    const row=byId.get(sp.id),asset=files.get(mapping[sp.id][0]);
    assert.deepEqual(row?.slice(0,6),rowFor(sp),sp.id);
    assert.ok(row[6],sp.id);
    for(const angle of ['side','turn']){
      const image='tests/evidence/fish/'+sp.id+'-'+angle+'.webp';
      assert.ok(row[6].includes('../'+image),image);
      const bytes=fs.readFileSync(root(image));
      assert.equal(bytes.toString('ascii',8,12),'WEBP',image);
      assert.equal(bytes.readUInt32LE(4)+8,bytes.length,image);
    }
    if(asset.title)assert.ok(row[6].includes(asset.title),sp.id+' source '+asset.title);
  }
  const shared=new Map();
  for(const [id,[file]] of Object.entries(mapping)){
    const key=files.get(file).digest;
    if(!shared.has(key))shared.set(key,[]);
    shared.get(key).push(id);
  }
  const groups=[...shared.values()].filter(a=>a.length>1).map(a=>a.sort().join(',')).sort();
  assert.deepEqual(groups,[]);
  assert.equal(files.size,catalogue.size);
  t.diagnostic(catalogue.size+' entries, '+files.size+' GLB paths, '+shared.size+' distinct files, '+
    targets.size+' named targets including '+bosses.length+' challenges');
});

class TextureLoader{load(file,ok){
    assert.ok(fs.statSync(root(file)).size>0,file);
    const tex=new T.Texture();ok?.(tex);return tex;
  }}
function checkGeometry(geometry,id){
  const {position,uv}=geometry.attributes;
  assert.ok(position.count>0&&uv.count===position.count,id);
  assert.ok(position.array.every(Number.isFinite)&&uv.array.every(Number.isFinite),id);
  assert.ok(!geometry.index||geometry.index.array.every(i=>i<position.count),id);
}
function checkWeights(mesh,id){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  assert.equal(skinIndex.count,position.count,id);
  assert.equal(skinWeight.count,position.count,id);
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=i*4;j<i*4+4;j++){
      const w=skinWeight.array[j];
      if(!(w>=0&&w<=1&&mesh.skeleton.bones[skinIndex.array[j]]))assert.fail(id+' weight '+j);
      sum+=w;
    }
    if(!(Math.abs(sum-1)<(id==='mermaid'?.002:1e-5)))assert.fail(id+' unnormalised weights at vertex '+i);
  }
}

test('decode every GLB, build each live rig and move the weighted vertices',async t=>{
  // native-glb normally initialises a decoder per fixture. Share one for this
  // test so Emscripten does not install new process listeners for each of 90 files.
  const mod=require.resolve('../vendor/draco/draco_decoder.js');
  const {decoder}=await new Promise(resolve=>require(mod)({onModuleLoaded:decoder=>resolve({decoder})}));
  t.mock.method(require.cache[mod],'exports',({onModuleLoaded})=>onModuleLoaded(decoder));
  let scene,file,animations=[];
  class GLTFLoader{load(url,ok){assert.equal(url,'models/'+file+'.glb');ok({scene,animations});}}
  const THREE={...T,GLTFLoader,TextureLoader},window={THREE,__G:{t:0}};
  // No GPU, network or DOM. Crustacean legs only need a canvas for their stripes.
  const ctx={fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
  const document={createElement:()=>({getContext:()=>ctx})};
  const make=vm.runInNewContext([src('crust'),src('mer'),src('actor'),src('siren'),models,'createModels'].join('\n'),{THREE,window,document,console,performance});
  const world=new T.Scene();
  for(file of files.keys()){
    const whole=file==='mermaid6'?await actorGLB(root('models/'+file+'.glb')):null;scene=whole?whole.scene:await staticGLB(root('models/'+file+'.glb'));animations=whole?whole.animations:[];
    scene.traverse(o=>{if(o.isMesh)checkGeometry(o.geometry,file);});
    const M=make({});
    for(const sp of species.filter(sp=>mapping[sp.id][0]===file)){
      const {id}=sp;M.want(id);assert.ok(M.fishReady(id),id);
      const {group,uni}=M.fish(sp),meshes=[];
      world.add(group);
      group.traverse(m=>{if(m.isSkinnedMesh){meshes.push(m);checkWeights(m,id);}});
      assert.ok(meshes.length,id);
      const ctl=group.userData.merCtl;
      if(['seaking','mermaid'].includes(id))assert.ok(ctl,id);
      else assert.ok(group.userData.rig,id);
      if(sp.crust)assert.ok(group.userData.rig.crust.legs.length,id);
      const v=new T.Vector3(),sample=[];
      let moved=false;
      for(const phase of [.3,2.6]){
        uni.uSwim.value=phase;uni.uAmp.value=sp.crust?.23:.11;  // Trigger the crustacean tail flip.
        M.update(1/30);ctl?.advance(1/30);group.updateMatrixWorld(true);
        let index=0;
        for(const mesh of meshes){
          mesh.skeleton.update();
          assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite),id);
          const n=mesh.geometry.attributes.position.count;
          for(let i=0;i<n;i+=Math.ceil(n/128)){
            mesh.boneTransform(i,v);
            assert.ok(Number.isFinite(v.lengthSq()),id);
            if(sample[index])moved ||= sample[index].distanceToSquared(v)>1e-12;
            else sample.push(v.clone());
            index++;
          }
        }
      }
      assert.ok(moved,id+' has no visible skin motion');
      world.remove(group);
    }
  }
});

test('the nine shore encounters build their separate interactive models with local textures',()=>{
  const create=vm.runInNewContext(block('tide','const SHELLS=','/* ---------- 挖掘（3D 實景）')+';creaModel',
    {T:{...T,TextureLoader},window:{}});
  const shore=species.filter(sp=>sp.loc==='tide');
  assert.equal(shore.length,9);
  for(const sp of shore){
    const {group,uni}=create(sp);
    uni.uSwim.value=2.1;uni.uAmp.value=.13;
    let textured=false;
    group.traverse(m=>{if(m.isMesh){m.onBeforeRender();textured ||= !!m.material.map;}});
    group.updateMatrixWorld(true);
    group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),sp.id));
    assert.ok(textured,sp.id);
  }
});
