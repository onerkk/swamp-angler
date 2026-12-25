/* 打包：node pack.mjs cave karst …（地形分近景／遠景），node pack.mjs speleo critters（單件）
   需要：npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf */
import {dropFloating} from './float.mjs';import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {draco} from '@gltf-transform/functions';import draco3d from 'draco3dgltf';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),RAW=path.join(process.env.WONDER_WORK||path.join(HERE,'.work'),'raw/'),O=process.env.WONDER_OUT||path.join(HERE,'../../models/wonders/');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.encoder':await draco3d.createEncoderModule(),'draco3d.decoder':await draco3d.createDecoderModule()});
const kb=f=>Math.round(fs.statSync(f).size/1024)+'KB';
for(const n of process.argv.slice(2)){
  if(n==='speleo'||n==='critters'||n==='trees'||n==='coral'||n==='coral_near'){const d=await io.read(RAW+n+'.glb');await d.transform(draco({quantizePosition:12,quantizeNormal:9,quantizeTexcoord:n==='speleo'?8:12}));await io.write(O+n+'.glb',d);console.log(n,kb(O+n+'.glb'));continue;}
  for(const lod of['near','far']){if(n==='atoll'&&lod==='far')continue;const clad=lod==='near'&&fs.existsSync(RAW+n+'_clad.glb'),e=await io.read(RAW+n+(clad?'_clad.glb':'.glb'));
    for(const nd of e.getRoot().listNodes())if(clad?nd.getName()==='far':nd.getName()!==lod){const m=nd.getMesh();for(const p of m.listPrimitives()){for(const a of p.listAttributes())a.dispose();p.getIndices().dispose();p.dispose();}m.dispose();nd.dispose();}
    if(!e.getRoot().listMeshes().length)continue;if(n!=='basalt'&&!clad)dropFloating(e,n+' '+lod);
    await e.transform(draco({method:'edgebreaker',quantizePosition:n==='basalt'?14:clad?15:13,quantizeNormal:clad?8:9,quantizeColor:8,quantizeTexcoord:clad?11:10,quantizeGeneric:12,quantizationVolume:clad?'scene':'mesh'}));await io.write(O+n+'_'+lod+'.glb',e);console.log(n,lod,kb(O+n+'_'+lod+'.glb'));}
}
