/* Poly Haven 老家具減面（保留 UV），貼圖另外併成圖集。node props.mjs <原檔資料夾> <輸出資料夾> */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,weld,simplify,flatten} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import fs from 'fs';
await MeshoptSimplifier.ready;const [,,src,out]=process.argv;fs.mkdirSync(out,{recursive:true});
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),tris=d=>d.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((q,p)=>q+(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3,0),0);
const L={chinese_commode:3200,chinese_armchair:2600,chinese_tea_table:1900,chinese_sofa:704,chinese_cabinet:5200,chinese_stool:1000,painted_wooden_cabinet:2100,television_02:2100,modern_ceiling_lamp_01:1500,antique_ceramic_vase_01:1300,jug_01:1200,plastic_thermos:1000,alarm_clock_01:1700,vintage_suitcase:2600,wicker_basket_02:2400,fishermans_hat:1200,rubber_boots:2600,wooden_broom:900,standing_picture_frame_01:500,Camera_01:2400,cassette_player:1100,ceramic_pot:1000,food_pears_asian_01:1700,wooden_bowl_02:700,bananas:3000,metal_jug:900,brass_pot_02:900};
// 不要的部件
const DROP={vintage_suitcase:/_02_|suitcase_02/,rubber_boots:/dirt/,bananas:/_(a|b|c|d)$/,modern_ceiling_lamp_01:/^$/};
for(const [n,want] of Object.entries(L)){
  const d=await io.read(`${src}/${n}/${n}.gltf`);await d.transform(flatten());
  if(DROP[n])for(const o of d.getRoot().listNodes())if(DROP[n].test(o.getName())){console.log('  去掉',o.getName());o.dispose();}
  await d.transform(prune());const a=tris(d);await d.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,want/a),error:.03}));
  const mats=d.getRoot().listMaterials().map(m=>[m.getName(),m.getBaseColorTexture()?.getURI(),m.getNormalTexture()?.getURI(),m.getMetallicRoughnessTexture()?.getURI(),m.getAlphaMode()]);
  for(const m of d.getRoot().listMaterials()){m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);}
  await d.transform(prune({keepAttributes:true}));await io.write(`${out}/${n}.glb`,d);console.log(n,a|0,'→',tris(d)|0,JSON.stringify(mats));
}
