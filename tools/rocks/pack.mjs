/* 打包：node pack.mjs <工作資料夾> <輸出根目錄>　→ rock_lake.glb、rock_reef.glb（含貼圖）與 models/lod/ 的兩級簡化版 */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions';import {draco,weld} from '@gltf-transform/functions';import draco3d from 'draco3dgltf';import fs from 'fs';
const [D,O]=process.argv.slice(2).map(p=>p.replace(/\/?$/,'/')),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.encoder':await draco3d.createEncoderModule(),'draco3d.decoder':await draco3d.createDecoderModule()});
for(const k of['lake','reef'])for(const s of['','_lod0','_lod1']){
  const n='rock_'+k+s,d=await io.read(D+n+'.raw.glb'),m=d.createMaterial(n).setRoughnessFactor(.92).setMetallicFactor(0);
  if(!s){d.createExtension(EXTTextureWebP).setRequired(true);const t=(f,q)=>d.createTexture(f).setImage(fs.readFileSync(D+f+'.webp')).setMimeType('image/webp');m.setBaseColorTexture(t(k+'_d')).setNormalTexture(t(k+'_n'));}
  for(const g of d.getRoot().listMeshes())for(const p of g.listPrimitives())p.setMaterial(m);
  await d.transform(weld({}),draco({quantizePosition:13,quantizeNormal:9,quantizeTexcoord:12}));const f=O+(s?'models/lod/':'')+n+'.glb';await io.write(f,d);console.log(f,Math.round(fs.statSync(f).size/1024)+'KB',d.getRoot().listMeshes().map(g=>g.listPrimitives()[0].getIndices().getCount()/3).join(' '));
}
{const d=await io.read(D+'rubble.raw.glb');await d.transform(weld({}),draco({quantizePosition:11,quantizeNormal:8,quantizeTexcoord:12}));await io.write(O+'models/tide/rubble.glb',d);console.log('rubble',Math.round(fs.statSync(O+'models/tide/rubble.glb').size/1024)+'KB');}   // 沒有貼圖：用 rock_lake 的
