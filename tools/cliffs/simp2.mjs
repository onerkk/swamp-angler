/* 分區簡化：交界鎖住，紋理接縫跟著走。node simp2.mjs 前綴 目標…（.v 每點 6 個數：xyz＋紋理座標換成公尺） */
import {MeshoptSimplifier as M} from 'meshoptimizer';import fs from 'fs';await M.ready;
const [,,pre,...tg]=process.argv,rd=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);},V=new Float32Array(rd(pre+'.v'));
tg.forEach((t,i)=>{const F=new Uint32Array(rd(`${pre}.${i}.f`));if(!F.length){fs.writeFileSync(`${pre}.${i}.o`,'');return;}
  const A=new Float32Array(V.length/6*2);for(let k=0;k<V.length/6;k++){A[k*2]=V[k*6+3];A[k*2+1]=V[k*6+4];}
  const [R,e]=M.simplifyWithAttributes(F,V,6,A,2,[.02,.02],null,Math.min(F.length,Math.round(+t)*3),1,['LockBorder']);fs.writeFileSync(`${pre}.${i}.o`,Buffer.from(R.buffer,R.byteOffset,R.byteLength));console.log('  區',i,F.length/3,'→',R.length/3,'誤差',(e*M.getScale(V,6)).toFixed(3),'公尺');});
