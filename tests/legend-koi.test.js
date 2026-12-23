// Geometry and rig regression checks for the three formerly shared 522-face koi.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');
const {staticGLB}=require('./native-glb.cjs');
const src=fs.readFileSync(require.resolve('../src/m.js'),'utf8');
const ids=['golden','moonkoi','ghost'];

function model(id){
  const path=require.resolve('../models/fish_'+id+'.glb');
  const data=fs.readFileSync(path);
  const size=data.readUInt32LE(12);
  const doc=JSON.parse(data.subarray(20,20+size)),bin=data.subarray(28+size);
  const {attributes,indices,material}=doc.meshes[0].primitives[0];
  function view(index){
    const info=doc.bufferViews[index];
    return bin.subarray(info.byteOffset,info.byteOffset+info.byteLength);
  }
  const parts=name=>doc.meshes[0].extras.anatomy.filter(p=>p.part===name);
  const pixels=index=>view(doc.images[doc.textures[index].source].bufferView);
  const buffer=name=>view(doc.accessors[attributes[name]].bufferView);
  return {path,parts,doc,pixels,buffer,faces:doc.accessors[indices].count/3,material:doc.materials[material]};
}

test('legends have independent hulls, ray fans and embedded pigment, normal and material maps',()=>{
  const fields=new Map();
  for(const id of ids){
    const {parts,doc,pixels,buffer,faces,material}=model(id);
    assert.equal(doc.meshes.length,1);
    assert.equal(doc.meshes[0].primitives.length,1);
    assert(faces>16000&&faces<30000,id+' geometry');
    for(const part of ['eye','naris','lip','pectoral','pelvic'])assert.equal(parts(part).length,2,part);
    for(const part of ['trunk','dorsal','anal','caudal'])assert.equal(parts(part).length,1,part);
    for(const part of ['rostral','maxillary'])assert.equal(parts(part).length,id==='ghost'?0:2,part);
    const pbr=material.pbrMetallicRoughness;
    const maps=[pbr.baseColorTexture,material.normalTexture,pbr.metallicRoughnessTexture].map(t=>pixels(t.index));
    for(const image of maps){
      assert.equal(image.readUInt16BE(0),0xffd8);
      assert.equal(image.readUInt16BE(image.length-2),0xffd9);
    }
    const channels=[buffer('POSITION'),...maps];
    for(const prior of fields.values())channels.forEach((v,i)=>assert(!v.equals(prior[i])));
    fields.set(id,channels);
  }
});

test('the transparent head mask includes both eyes and leaves trunk and fin membranes translucent',async()=>{
  const {parts,path}=model('ghost');
  const root=await staticGLB(path);
  let geo;
  root.traverse(n=>{if(n.isMesh)geo=n.geometry;});
  const uv=geo.attributes.uv,p=geo.attributes.position,n=geo.attributes.normal;
  const side=[];
  for(const name of ['eye','trunk','dorsal','anal','caudal','pectoral','pelvic']){
    for(const part of parts(name)){
      for(let i=part.first;i<part.first+part.count;i++){
        const value=uv.getX(i)>.61&&uv.getY(i)>.59;
        assert.equal(value,name==='eye',name);
      }
      if(name==='eye'){
        side.push(Math.sign(p.getZ(part.first)));
        assert(p.getZ(part.first)*n.getZ(part.first)>0,'corneal normals face out');
      }
    }
  }
  assert.deepEqual(side.sort(),[-1,1]);
});

test('the deployed loader attaches both pectorals, opercular breathing and the jaw to actual vertices',async()=>{
  const data=new Map(),scene=new T.Scene();
  for(const id of ids)data.set('models/fish_'+id+'.glb',await staticGLB(model(id).path));
  class GLTFLoader{load(url,ok){assert(data.has(url),url);ok({scene:data.get(url)});}}
  const api=vm.runInNewContext(src+';createModels({})',{THREE:{...T,GLTFLoader},window:{},console});
  for(const id of ids){
    api.want(id);
    const {group,uni}=api.fish({id}),{extra}=group.userData.rig;
    scene.add(group);
    const sk=group.children.find(n=>n.isSkinnedMesh);
    const {position,normal,uv,skinWeight,skinIndex}=sk.geometry.attributes;
    const {parts}=model(id);
    function strongest(part,index){
      let max=0;
      assert.ok(Number.isInteger(index));
      for(let i=4*part.first;i<4*(part.first+part.count);i++)
        if(skinIndex.array[i]===index)max=Math.max(max,skinWeight.array[i]);
      return max;
    }
    for(const part of parts('pectoral')){
      const bone=extra.P[position.getZ(part.first)>0?0:1];
      assert(strongest(part,bone)>.75,id+' independent fin');
    }
    assert(strongest(parts('trunk')[0],extra.gill)>.39,id+' respiration');
    assert(strongest(parts('lip')[0],extra.jaw)>.1,id+' jaw');
    for(let i=0;i<position.count;i++){
      assert(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5);
      assert(uv.getX(i)>=0&&uv.getY(i)>=0&&uv.getX(i)<=1&&uv.getY(i)<=1);
    }
    const testVertex=parts('caudal')[0].first+12;
    const atRest=new T.Vector3().fromBufferAttribute(position,testVertex);
    uni.uAmp.value=.18;
    let d=0;
    for(let n=0;n<18;n++){
      uni.uSwim.value=.32*n;
      api.update(1/60);
      scene.updateMatrixWorld(true);
      const p=sk.boneTransform(testVertex,new T.Vector3());
      d=Math.max(d,p.distanceTo(atRest));
    }
    assert(d>.01&&d<.32,id+' tail travel '+d);
  }
});
