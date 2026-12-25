/* 漁村打包：建築（Draco＋頂點烘焙）與道具（減面、貼圖 WebP）。
   node pack.mjs village /tmp/village_raw.glb models/village/village.glb
   node pack.mjs props <工作資料夾> models/village/ */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,weld,simplify,textureCompress,draco,flatten,join} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import draco3d from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule()});
const tris=d=>d.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((q,p)=>q+(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3,0),0);
const [,,kind,src,out]=process.argv;
if(kind==='village'){
  const d=await io.read(src);await d.transform(weld(),draco({quantizePosition:14,quantizeNormal:9,quantizeTexcoord:12,quantizeColor:8,quantizeGeneric:8}));await io.write(out,d);console.log(out,tris(d),'三角形',fs.statSync(out).size>>10,'KB');
}else{
  // 名稱：[目標三角形, 貼圖邊長]
  const L={wooden_picnic_table:[1600,512],painted_wooden_bench:[1200,512],stone_fire_pit:[2200,512],hand_truck:[2600,256],ocean_buoy:[3200,512],rubber_boots:[1800,256],standing_chalkboard_01:[700,256],watering_can_metal_01:[1500,256],wicker_basket_02:[2200,512],concrete_cat_statue:[2600,256],wooden_stool_02:[900,256],periwinkle_plant:[5200,512],flower_gazania:[5200,512],shrub_04:[6000,512],planter_pot_clay:[700,256],wooden_axe_02:[900,256],wooden_barrels_01:[6000,512]};
  for(const [n,[want,size]] of Object.entries(L)){
    const d=await io.read(`${src}/${n}/${n}.gltf`);const before=tris(d);await d.transform(dedup(),flatten(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,want/before),error:.02}),
      textureCompress({encoder:sharp,targetFormat:'webp',quality:78,resize:[size,size]}),prune(),draco({quantizePosition:12,quantizeNormal:8,quantizeTexcoord:11}));
    await io.write(`${out}/${n}.glb`,d);console.log(n,before|0,'→',tris(d)|0,fs.statSync(`${out}/${n}.glb`).size>>10,'KB',d.getRoot().listNodes().map(x=>x.getName()).slice(0,8).join(','));
  }
}
