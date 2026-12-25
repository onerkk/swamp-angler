import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,weld,simplify,textureCompress,draco} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import draco3d from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule()});
const R='/home/claude/swamp-angler/models/';
for(const [n,want] of Object.entries({wine_barrel_01:1500,wooden_crate_01:700,lifebuoy:900,wooden_bucket_01:900,fishermans_hat:900,pot_enamel_01:900,vintage_oil_lamp:1400,wooden_crate_02:900})){
  const d=await io.read(R+'home/'+n+'.glb'),t=()=>d.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((q,p)=>q+p.getIndices().getCount()/3,0),0),b=t();
  await d.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,want/b),error:.03}),textureCompress({encoder:sharp,targetFormat:'webp',quality:76,resize:[256,256]}),prune(),draco({quantizePosition:12,quantizeNormal:8,quantizeTexcoord:11}));
  await io.write(R+'village/'+n+'.glb',d);console.log(n,b|0,'→',t()|0,fs.statSync(R+'village/'+n+'.glb').size>>10,'KB');}
