/* 溶洞水道：用真正的航行圖掃過整條水道，船每走一步最多移動一步的距離，不會被拉回洞口 */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function png(file){
  const b=fs.readFileSync(path.join(root,file));let p=8,w,h,ch,idat=[];
  while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);assert.equal(d[8],8);ch={0:1,2:3,6:4}[d[9]];}else if(t==='IDAT')idat.push(d);p+=12+n;}
  const raw=zlib.inflateSync(Buffer.concat(idat)),L=w*ch,o=new Uint8Array(h*L);let q=0;
  for(let y=0;y<h;y++){const f=raw[q++];for(let x=0;x<L;x++){const A=x>=ch?o[y*L+x-ch]:0,B=y?o[(y-1)*L+x]:0,C=y&&x>=ch?o[(y-1)*L+x-ch]:0;let v=raw[q++];if(f===1)v+=A;else if(f===2)v+=B;else if(f===3)v+=(A+B)>>1;else if(f===4){const e=A+B-C,a=Math.abs(e-A),c=Math.abs(e-B),d=Math.abs(e-C);v+=a<=c&&a<=d?A:c<=d?B:C;}o[y*L+x]=v;}}
  return{w,h,at:(x,y,k)=>o[(y*w+x)*ch+Math.min(k,ch-1)]};
}
const src=read('src/wonders.js'),pick=n=>{const i=src.indexOf('function '+n+'(');assert(i>=0,n);let j=src.indexOf('){',i)+1,d=0;for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&!--d)return src.slice(i,k+1);}};
const im=png('models/wonders/cave.png'),N=im.h,a=new Uint8Array(N*N*4);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4;a[k]=im.at(x,y,0);a[k+1]=im.at(x,y,2);a[k+2]=im.at(x+N,y,0);a[k+3]=im.at(x,y,1);}
const outsideWater=new Function(pick('outsideWater')+';return outsideWater')();
const w=eval('('+src.match(/\{id:'cave'[^\n]*?bed:\[[^\]]*\]/)[0]+'})'),s={w,cx:w.at[0]+w.map[0],cz:w.at[1]+w.map[1],half:w.map[2]/2,dir:1,map:{N,a,out:outsideWater(a,N)}};
const nav=new Function('sites','W',['cell','siteAt','sd','ceiling','outside','navigable'].map(pick).join('\n')+';return{sd,ceiling,navigable}')([s],{isSea:()=>false});
const d=read('src/d.js'),holdShore=new Function(d.match(/function holdShore[^\n]*/)[0]+';return holdShore')();
const sky=[],deep=[];for(let y=2;y<N-2;y+=2)for(let x=2;x<N-2;x+=2){const X=s.cx+((x+.5)/N-.5)*w.map[2],Z=s.cz+((y+.5)/N-.5)*w.map[2];if(nav.sd(X,Z)>.2&&!s.map.out[y*N+x]&&Z<w.at[1]-4){deep.push([X,Z]);if(nav.ceiling(X,Z)>90)sky.push([X,Z]);}}
test('天窗底下與貼著岩壁都算水道，洞外的山谷不算',()=>{
  assert(deep.length>3000,'水道 '+deep.length);assert(sky.length>60,'天窗 '+sky.length);
  for(const p of deep)assert(nav.navigable(...p),'斷掉的水道 '+p);
  assert(!nav.navigable(s.cx-120,s.cz),'山的側面不該能航行');
});
test('船在整條水道裡任何位置、任何方向走一步，都不會被搬走',()=>{
  for(const [x,z] of deep)for(let k=0;k<12;k++){const q=k*Math.PI/6,step=.45,nx=x+Math.cos(q)*step,nz=z+Math.sin(q)*step;
    for(const R of [40,118,150]){const h=holdShore(x,z,nx,nz,nav.navigable(nx,nz)?1e6:R),m=h?Math.hypot(h.x-x,h.z-z):step;assert(m<=step+.021,'被搬走 '+m.toFixed(1)+' 公尺');}}
});
test('一般湖岸仍然會擋住船，往回開不受限',()=>{
  const h=holdShore(0,-99.9,0,-100.4,100);assert(h&&Math.abs(h.z+100)<.01);
  assert.equal(holdShore(0,-130,0,-129.6,100),null);
  const far=holdShore(0,-130,0,-130.4,100);assert.deepEqual([far.x,far.z],[0,-130]);
});
