/* ===== 自動巡航的航線 =====
   以前只看船頭前 60 公尺臨時轉向：整座島擋在前面時，哪個方向都差不多，就貼著岩壁磨、或直接撞上去。
   現在出發前先用整片海的障礙圖找出一條離岸夠遠的航線，再沿線行駛；近處改用精細航行圖，卡住會記下位置重新規劃。 */
function decodeChart(d){
  const s=typeof atob==='function'?atob(d.b):Buffer.from(d.b,'base64').toString('latin1'),g=new Uint8Array(d.n*d.n);let o=0;
  for(let i=0;i<s.length;){const c=s.charCodeAt(i++);let k=c&63;if(k===63){k+=s.charCodeAt(i)+256*s.charCodeAt(i+1);i+=2;}g.fill(c>>6,o,o+k);o+=k;}
  const depth=[0,4,9,30];
  return{complete:o===g.length,clear(x,z){const i=Math.floor((x+d.r)/d.cell),j=Math.floor((z+d.r)/d.cell);return i<0||j<0||i>=d.n||j>=d.n?0:depth[g[j*d.n+i]];}};
}
/* 從 a 到 b 的航點。clear(x,z) 回傳該處離障礙物幾公尺；到不了回傳 null */
function planRoute(a,b,clear,{cell=4,margin=280,need=2.6,limit=700000}={}){
  const x0=Math.min(a.x,b.x)-margin,z0=Math.min(a.z,b.z)-margin,nx=Math.ceil((Math.abs(a.x-b.x)+2*margin)/cell)+1,nz=Math.ceil((Math.abs(a.z-b.z)+2*margin)/cell)+1,N=nx*nz;if(N>limit)return cell<16?planRoute(a,b,clear,{cell:cell*2,margin,need,limit}):null;
  const room=new Float32Array(N).fill(-1),cost=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),done=new Uint8Array(N);
  const X=i=>x0+(i%nx)*cell,Z=i=>z0+((i/nx)|0)*cell,at=i=>room[i]>=0?room[i]:(room[i]=Math.max(0,clear(X(i),Z(i))));
  // 起點或終點剛好壓在障礙格上：找旁邊最近的水面
  const seat=p=>{const i=Math.round((p.x-x0)/cell),j=Math.round((p.z-z0)/cell);let best=-1,bd=1e9;for(let r=0;r<9&&best<0;r++)for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){if(Math.max(Math.abs(u),Math.abs(v))!==r)continue;const q=i+u,w=j+v;if(q<0||w<0||q>=nx||w>=nz)continue;const k=w*nx+q;if(at(k)<need)continue;const d=u*u+v*v;if(d<bd){bd=d;best=k;}}return best;};
  const S=seat(a),E=seat(b);if(S<0||E<0)return null;
  const ex=E%nx,ez=(E/nx)|0,h=i=>{const u=Math.abs(i%nx-ex),v=Math.abs(((i/nx)|0)-ez);return(u+v-.586*Math.min(u,v))*1.05;};
  const hk=[],hv=[];const push=(k,v)=>{let i=hk.length;hk.push(k);hv.push(v);while(i){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p;}hk[i]=k;hv[i]=v;};
  const pop=()=>{const v=hv[0],k=hk.pop(),w=hv.pop(),n=hk.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&hk[c+1]<hk[c])c++;if(hk[c]>=k)break;hk[i]=hk[c];hv[i]=hv[c];i=c;}hk[i]=k;hv[i]=w;}return v;};
  cost[S]=0;push(h(S),S);let found=false;
  while(hk.length){const i=pop();if(done[i])continue;done[i]=1;if(i===E){found=true;break;}const ix=i%nx,iz=(i/nx)|0;
    for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){if(!u&&!v)continue;const p=ix+u,q=iz+v;if(p<0||q<0||p>=nx||q>=nz)continue;const j=q*nx+p;if(done[j])continue;const r=at(j);if(r<need)continue;
      if(u&&v&&(at(iz*nx+p)<need||at(q*nx+ix)<need))continue;                       // 不從兩塊岩石的夾角斜穿
      const c=cost[i]+(u&&v?1.4142:1)*(1+2.6*Math.max(0,1-r/14));if(c<cost[j]){cost[j]=c;from[j]=i;push(c+h(j),j);}}}
  if(!found)return null;
  const raw=[];for(let i=E;i>=0;i=from[i])raw.push({x:X(i),z:Z(i),r:at(i)});raw.reverse();
  const open=(p,q,m)=>{const d=Math.hypot(q.x-p.x,q.z-p.z),n=Math.ceil(d/2.5);for(let k=1;k<n;k++)if(clear(p.x+(q.x-p.x)*k/n,p.z+(q.z-p.z)*k/n)<m)return false;return true;};
  const out=[{x:a.x,z:a.z}];let i=0;
  while(i<raw.length-1){let j=i+1;for(const m of[9,5,need]){let k=raw.length-1,step=0;for(;k>i+1;k-=Math.max(1,(k-i)>>3)){if(step++>40)break;if(open(raw[i],raw[k],m))break;}if(k>i+1){j=k;break;}}out.push({x:raw[j].x,z:raw[j].z});i=j;}
  out[out.length-1]={x:b.x,z:b.z};if(clear(b.x,b.z)<need)out[out.length-1]={x:X(E),z:Z(E)};
  let length=0;for(let k=1;k<out.length;k++)length+=Math.hypot(out[k].x-out[k-1].x,out[k].z-out[k-1].z);
  return{points:out,length};
}
/* 沿航線行駛：給船目前的位置與船頭方向，回傳油門與舵 */
function steerRoute(route,p,head,speed,clear){
  const P=route.points;let k=route.k||0,best=1e9,bk=k,bt=0;
  for(let i=k;i<Math.min(P.length-1,k+4);i++){const ax=P[i].x,az=P[i].z,ux=P[i+1].x-ax,uz=P[i+1].z-az,l2=ux*ux+uz*uz||1,t=Math.max(0,Math.min(1,((p.x-ax)*ux+(p.z-az)*uz)/l2)),d=Math.hypot(ax+ux*t-p.x,az+uz*t-p.z);if(d<best-.01){best=d;bk=i;bt=t;}}
  route.k=bk;route.off=best;
  // 往前看的距離隨船速變長；沿線量，不會抄近路切過轉角
  const near=clear(p.x,p.z);let L=Math.min(30,Math.max(near<7?7:11,Math.abs(speed)*1.7)),i=bk,x=P[i].x+(P[i+1].x-P[i].x)*bt,z=P[i].z+(P[i+1].z-P[i].z)*bt,bend=0,h0=null;
  while(i<P.length-1){const dx=P[i+1].x-x,dz=P[i+1].z-z,d=Math.hypot(dx,dz),h=Math.atan2(-dx,-dz);if(h0!==null&&d>1)bend=Math.max(bend,Math.abs(Math.atan2(Math.sin(h-h0),Math.cos(h-h0))));if(d>1)h0=h;if(d>=L){x+=dx/d*L;z+=dz/d*L;break;}L-=d;i++;x=P[i].x;z=P[i].z;}
  const want=Math.atan2(-(x-p.x),-(z-p.z)),e=Math.atan2(Math.sin(want-head),Math.cos(want-head));
  // 船頭正前方快碰到了：先收油門，再轉
  let wall=60;const reach=Math.max(9,Math.abs(speed)*2.2);for(let r=4;r<=reach;r+=3)if(clear(p.x-Math.sin(head)*r,p.z-Math.cos(head)*r)<1.6){wall=r;break;}
  let left=Math.hypot(P[bk+1].x-p.x,P[bk+1].z-p.z);for(let q=bk+1;q<P.length-1;q++)left+=Math.hypot(P[q+1].x-P[q].x,P[q+1].z-P[q].z);
  let thr=Math.min(1,.25+left/70)*(near<5?.42:near<9?.62:1)*(Math.abs(e)>1.1?.22:Math.abs(e)>.55?.45:1)*(bend>.5?.6:1);
  if(wall<reach)thr=Math.min(thr,Math.abs(speed)>2.2?-.35:.16);
  return{thr,turn:Math.max(-1,Math.min(1,-e*1.9)),left,off:best,wall};
}
if(typeof module!=='undefined'&&module.exports)module.exports={decodeChart,planRoute,steerRoute};
