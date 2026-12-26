/* 古生物打包：node pack.mjs 暫存資料夾 models/creatures   貼圖轉 webp、網格用 draco 壓縮
   需要：npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf sharp */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,textureCompress,draco} from '@gltf-transform/functions';import draco3d from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule()});
const [,,S,O]=process.argv,L={mosasaur:2048,plesiosaur:1536,pterosaur:1536,ichthyosaur:2304};fs.mkdirSync(O,{recursive:true});
for(const n in L){if(!fs.existsSync(`${S}/${n}.glb`))continue;const d=await io.read(`${S}/${n}.glb`);
  for(const m of d.getRoot().listMaterials()){m.setMetallicFactor(0);}
  await d.transform(dedup(),textureCompress({encoder:sharp,targetFormat:'webp',quality:84,resize:[L[n],L[n]]}),prune({keepAttributes:true}),draco({method:'edgebreaker',quantizePosition:14,quantizeNormal:9,quantizeTexcoord:13,quantizeColor:8,quantizeGeneric:12}));
  await io.write(`${O}/${n}.glb`,d);const t=d.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((q,p)=>q+p.getIndices().getCount()/3,0),0);console.log(n,t|0,'三角形',fs.statSync(`${O}/${n}.glb`).size>>10,'KB',d.getRoot().listTextures().map(x=>x.getSize().join('x')).join(' '));}
