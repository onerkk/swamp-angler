/* 分區簡化：node simp.mjs 輸入前綴 目標三角形… ；輸入 <前綴>.v（float32 xyz）、<前綴>.<n>.f（uint32）。交界線鎖住，各區接起來沒有裂縫 */
import {MeshoptSimplifier as M} from 'meshoptimizer';import fs from 'fs';await M.ready;
const [,,pre,...tg]=process.argv,rd=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);},V=new Float32Array(rd(pre+'.v'));
tg.forEach((t,i)=>{const F=new Uint32Array(rd(`${pre}.${i}.f`)),[R,e]=M.simplify(F,V,3,Math.min(F.length,Math.round(+t)*3),1,['LockBorder']);fs.writeFileSync(`${pre}.${i}.o`,Buffer.from(R.buffer,R.byteOffset,R.byteLength));console.log('區',i,F.length/3,'→',R.length/3,'誤差',e.toFixed(5));});
