/* 把 Blender 匯出的檔案壓成遊戲用的大小：貼圖 WebP、幾何 Draco、多餘的動作關鍵格刪掉。
   用法：node tools/angler/pack.mjs /tmp/angler/raw.glb models/angler.glb（需要 @gltf-transform、draco3dgltf、sharp） */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,prune,resample,textureCompress,draco} from '@gltf-transform/functions';import draco3d from 'draco3dgltf';import sharp from 'sharp';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule()});
const d=await io.read(process.argv[2]);
for(const a of d.getRoot().listAnimations())if(a.getName()==='look'){for(const c of a.listChannels())c.dispose();for(const q of a.listSamplers())q.dispose();a.dispose();}   // 張望改由程式只轉頭，手才不會離開竿子
for(const a of d.getRoot().listAnimations()){for(const c of a.listChannels()){const p=c.getTargetPath(),n=c.getTargetNode()?.getName()||'';if(p==='scale'||(p==='translation'&&!/Pelvis/.test(n))||(p==='rotation'&&/Finger/.test(n))){const q=c.getSampler();c.dispose();q?.dispose();}}}
// Blender 匯出的是曲線插值（切線＋數值＋切線）。切線會超出 ±1，壓成 16 位元整數就壞掉、播放時整個人翻倒：只留數值，改成線性
for(const an of d.getRoot().listAnimations())for(const s of an.listSamplers())if(s.getInterpolation()==='CUBICSPLINE'){const o=s.getOutput(),n=o.getElementSize(),src=o.getArray(),c=src.length/n/3,v=new Float32Array(c*n);
  for(let i=0;i<c;i++)for(let k=0;k<n;k++)v[i*n+k]=src[(i*3+1)*n+k];s.setOutput(d.createAccessor().setType(o.getType()).setArray(v).setBuffer(o.getBuffer())).setInterpolation('LINEAR');}
// 骨頭權重用位元組、動作的旋轉用 16 位元整數；用不到的第二組貼圖座標與頂點色丟掉
for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives()){for(const k of['TEXCOORD_1','TEXCOORD_2','COLOR_0','COLOR_1','TANGENT','JOINTS_1','WEIGHTS_1'])p.setAttribute(k,null);
  const j=p.getAttribute('JOINTS_0'),w=p.getAttribute('WEIGHTS_0');j.setArray(new Uint8Array(j.getArray()));
  const a=w.getArray(),o=new Uint8Array(a.length);for(let i=0;i<a.length;i+=4){let s=0,b=0,q=[0,0,0,0],t=a[i]+a[i+1]+a[i+2]+a[i+3]||1;for(let k=0;k<4;k++){q[k]=Math.round(a[i+k]/t*255);s+=q[k];if(q[k]>q[b])b=k;}q[b]+=255-s;o.set(q,i);}w.setArray(o).setNormalized(true);}
await d.transform(resample({tolerance:.0012}),dedup(),prune());
for(const a of d.getRoot().listAnimations())for(const c of a.listChannels())if(c.getTargetPath()==='rotation'){const o=c.getSampler().getOutput();if(o.getArray() instanceof Float32Array)o.setArray(Int16Array.from(o.getArray(),v=>Math.round(Math.max(-1,Math.min(1,v))*32767))).setNormalized(true);}
await d.transform(textureCompress({encoder:sharp,targetFormat:'webp',quality:82}),draco({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}));
await io.write(process.argv[3],d);
for(const a of d.getRoot().listAnimations())console.log(a.getName(),a.listChannels().length,'軌',a.listSamplers().reduce((s,x)=>s+x.getInput().getCount(),0),'格');
console.log(d.getRoot().listTextures().map(t=>t.getName()+' '+t.getSize()+' '+(t.getImage().length>>10)+'KB').join('｜'));
