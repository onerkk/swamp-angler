/* 岩石簡化：node simp.mjs <資料夾> <名稱> <面數,面數,…> [鎖邊]　讀 名稱.v（xyz）與 名稱.f，寫 名稱.<級>.o（新的索引） */
import {MeshoptSimplifier as M} from 'meshoptimizer';import fs from 'fs';await M.ready;
const [D,k,T,lock]=process.argv.slice(2),rd=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);},V=new Float32Array(rd(D+k+'.v')),F=new Uint32Array(rd(D+k+'.f'));
T.split(',').forEach((t,i)=>{const [R,e]=M.simplify(F,V,3,t*3,1,lock?['LockBorder']:[]);fs.writeFileSync(D+k+'.'+i+'.o',Buffer.from(R.buffer,R.byteOffset,R.byteLength));console.log(k,i,F.length/3,'→',R.length/3,e.toFixed(4));});
