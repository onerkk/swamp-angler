/* 人物打包：node pack.mjs 來源.glb 輸出.glb   貼圖轉 webp、表情位移只存有動的點、其餘網格用 draco 壓縮
   需要：npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf sharp */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,sparse,textureCompress,draco,resample} from '@gltf-transform/functions';import draco3d from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule()});
const [,,I,O]=process.argv,d=await io.read(I),R=d.getRoot();
const size={skin_head:2048,skin_body:1024,eye:1024,mouth:512,hair:1024,dress:1024,tail:2048,fin:1024,gear:1024,...JSON.parse(process.env.SIZES||'{}')};
for(const m of R.listMaterials()){m.setMetallicFactor(0);const s=size[m.getName()]||1024;for(const [t,q] of [[m.getBaseColorTexture(),86],[m.getNormalTexture(),88]]){if(!t)continue;const im=sharp(Buffer.from(t.getImage())).resize(s,s,{fit:'fill',kernel:'lanczos3'});t.setImage(new Uint8Array(await im.webp({quality:q,alphaQuality:90,effort:5,smartSubsample:true}).toBuffer())).setMimeType('image/webp');}}
await d.transform(dedup(),resample({tolerance:1e-4}));
for(const m of R.listMeshes())for(const p of m.listPrimitives())for(const t of p.listTargets())for(const a of t.listAttributes()){const v=a.getArray();for(let i=0;i<v.length;i++)if(Math.abs(v[i])<4e-6)v[i]=0;else v[i]=Math.round(v[i]*2e5)/2e5;a.setArray(v);}
await d.transform(sparse({ratio:.5}),draco({method:'edgebreaker',quantizePosition:14,quantizeNormal:9,quantizeTexcoord:13,quantizeColor:8,quantizeGeneric:10}));
await io.write(O,d);const f=R.listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((q,p)=>q+p.getIndices().getCount()/3,0),0);console.log(O,f|0,'三角形',fs.statSync(O).size>>10,'KB',R.listTextures().map(x=>x.getSize()?.join('x')).join(' '),R.listAnimations().map(a=>a.getName()).join(' '));
