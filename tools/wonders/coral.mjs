/* 珊瑚標本：解開 → 接合 → 分兩級簡化 → 存成原始陣列給 coral.py 算遮光與顏色 */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import draco3d from 'draco3dgltf';import {MeshoptSimplifier as M} from 'meshoptimizer';import fs from 'fs';await M.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule()}),D=process.argv[2];
for(const k of process.argv.slice(3)){const d=await io.read(D+k+'.glb');let V=[],F=[];
  for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const p of m.listPrimitives()){const P=p.getAttribute('POSITION').getArray(),I=p.getIndices().getArray(),o=V.length/3;for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];V.push(w[0]*x+w[4]*y+w[8]*z+w[12],w[1]*x+w[5]*y+w[9]*z+w[13],w[2]*x+w[6]*y+w[10]*z+w[14]);}for(const i of I)F.push(i+o);}}
  // 依位置接合
  const key=new Map(),map=new Uint32Array(V.length/3),U=[];let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<V.length;i++){lo[i%3]=Math.min(lo[i%3],V[i]);hi[i%3]=Math.max(hi[i%3],V[i]);}const e=Math.max(...hi.map((v,i)=>v-lo[i]))*1e-5;
  for(let i=0;i<map.length;i++){const q=[0,1,2].map(j=>Math.round(V[i*3+j]/e)).join();let t=key.get(q);if(t===undefined){t=U.length/3;key.set(q,t);U.push(V[i*3],V[i*3+1],V[i*3+2]);}map[i]=t;}
  const W=new Float32Array(U),X=new Uint32Array(F.map(i=>map[i]));fs.writeFileSync(D+k+'.v',Buffer.from(W.buffer));fs.writeFileSync(D+k+'.f',Buffer.from(X.buffer));
  let src=X;for(const [i,t]of[[0,4200],[1,900]]){let [R,er]=M.simplify(src,W,3,t*3,1,[]);if(R.length>t*3*1.25){[R,er]=M.simplifySloppy(src,W,3,t*3,1);}fs.writeFileSync(D+k+'.'+i+'.o',Buffer.from(R.buffer,R.byteOffset,R.byteLength));console.log(k,i,X.length/3,'→',R.length/3,er.toFixed(4),hi.map((v,j)=>(v-lo[j]).toFixed(3)).join('x'));}
}
