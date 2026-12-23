// Repack the same local sculpt, index order and original embedded texture.
// An ordinary glTF buffer is only requested if the compressed model fails.
const {staticGLB}=require('../tests/native-glb.cjs');
const fs=require('node:fs'),path=require('node:path');
const models=path.join(__dirname,'../models');
async function repack(){
 const file=path.join(models,'mermaid_v2.glb');
 const input=fs.readFileSync(file),len=input.readUInt32LE(12);
 const doc=JSON.parse(input.subarray(20,20+len)),start=28+len;
 const scene=await staticGLB(file);
 const geo=scene.getObjectByProperty('isMesh',true).geometry;
 const primitive=doc.meshes[0].primitives[0],views=doc.bufferViews,parts=[];
 let n=0;
 function add(bytes){
   const data=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   const pad=(-data.length)&3;
   const id=doc.bufferViews.push({buffer:0,byteOffset:n,byteLength:data.length})-1;
   parts.push(data,Buffer.alloc(pad));n+=data.length+pad;return id;
 }
 doc.bufferViews=[];
 for(const image of doc.images){
   const view=views[image.bufferView],pos=start+(view.byteOffset||0);
   image.bufferView=add(input.subarray(pos,pos+view.byteLength));
 }
 const fields={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv'};
 for(const [attr,id] of Object.entries(primitive.attributes)){
   const values=geo.attributes[fields[attr]],acc=doc.accessors[id];
   if(values.count!==acc.count||acc.componentType!==5126)throw Error('Unexpected attribute '+attr);
   acc.bufferView=add(values.array);
 }
 const acc=doc.accessors[primitive.indices];
 if(acc.componentType!==5123||acc.count!==geo.index.count||geo.attributes.position.count>65535)throw Error('Invalid indices');
 acc.bufferView=add(Uint16Array.from(geo.index.array));
 delete primitive.extensions;
 for(const field of ['extensionsUsed','extensionsRequired'])doc[field]=doc[field].filter(x=>x!=='KHR_draco_mesh_compression');
 doc.buffers[0].byteLength=n;
 doc.asset.generator='Swamp Angler / tools/bake-moon-rescue.cjs';
 const json=Buffer.from(JSON.stringify(doc)),j=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)]);
 function word(x){const b=Buffer.alloc(4);b.writeUInt32LE(x);return b;}
 const fileBytes=Buffer.concat([Buffer.from('glTF'),word(2),word(28+j.length+n),word(j.length),Buffer.from('JSON'),j,word(n),Buffer.from('BIN\0'),...parts]);
 fs.writeFileSync(path.join(models,'moon_rescue.glb'),fileBytes);
}
repack().catch(e=>{console.error(e);process.exitCode=1;});
