'use strict';
/* 湖岸山林、椰子樹、珊瑚：地形與擺放規則 */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../vendor/three.min.js'),src=f=>fs.readFileSync(path.resolve(__dirname,'../src',f),'utf8');
const LAKE=2.8,R=az=>{const d=(az-.12)/.30;return LAKE*(54+9*Math.sin(az*2.3+1.1)+6*Math.sin(az*5.1+.3)+3*Math.sin(az*11.7+2)+45*Math.exp(-d*d));};
function shores(loc='lake'){
  const scene=new T.Scene(),tex=n=>{const t=new T.Texture();t.image={n};return t;},planted=[];
  const U=new Proxy({},{get:(o,k)=>o[k]||(o[k]={value:0})}),G={loc,state:'idle'},cam=new T.PerspectiveCamera(60,.46,.1,2000);
  const reed=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshStandardMaterial(),1);{const n=14*8;reed.geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3).map((_,i)=>i%7*.1),3));reed.geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(.3),3));}
  const W={U,scene,camera:cam,lakeRadius:R,mudTex:tex('mud'),reedMesh:reed};
  const WON={X:{uSnow:{value:0}},HAZE:'',NOISE:'',TRI:'',tex,tier:()=>'high',shade:()=>1,plantArrays(site,A,B){planted.push([A,B]);site.grove={update(){},reflect(){},sets:{}};const g=new T.InstancedBufferGeometry();return new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTr:{value:tex('t')}}}));}};
  const ctx={THREE:T,performance,Math,console};vm.createContext(ctx);vm.runInContext(src('shores.js')+'\nthis.make=createShores;',ctx);
  const S=ctx.make(W,WON,{G,cove:[[3,1,9,8,0]]});for(let i=0;i<4000&&!S.ready();i++)S.update();return{S,G,W,WON,planted,scene};
}
const rig=shores();
test('湖岸：湖面中央沒有陸地，岸線外一定升出水面',()=>{
  const h=rig.S.height;for(let i=0;i<360;i++){const a=i/180*Math.PI-Math.PI+.003;const r=a>3.04||a<-3.04?null:R(a);if(!r)continue;const at=q=>h('lake',Math.sin(a)*q,-Math.cos(a)*q);
    const x=Math.sin(a)*(r+30),z=-Math.cos(a)*(r+30),e=((x+43)/96)**2+((z+232)/122)**2;if(e>2.2)assert.ok(at(r+30)>.3,'方位 '+i+' 岸上高度 '+at(r+30).toFixed(2));
    // 船能到的地方（離岸六公尺以內不開放）不可以冒出地形；小屋岬角另有碰撞箱
    for(let q=0;q<r-6;q+=4){const X=Math.sin(a)*q,Z=-Math.cos(a)*q;if(Z>38)continue;assert.ok(at(q)<.10,`(${X.toFixed()},${Z.toFixed()}) 冒出 ${at(q).toFixed(2)}`);}}
});
test('溶洞那座山四周留出水道，新地形不會蓋進洞裡',()=>{
  for(let i=0;i<72;i++){const a=i/72*Math.PI*2;for(const k of[.2,.6,.9])assert.ok(rig.S.height('lake',-43+Math.cos(a)*96*k,-232+Math.sin(a)*122*k)<0);}
});
test('樹都種在水面以上、不在小屋前，數量在手機負擔得起的範圍',()=>{
  const [A]=rig.planted[0],n=A.length/4;assert.ok(n>4500&&n<7000,n);let low=0;
  for(let i=0;i<n;i++){const [x,y,z,s]=A.slice(i*4,i*4+4);assert.ok([x,y,z,s].every(Number.isFinite));if(y<.05)low++;assert.ok(s<20);}assert.equal(low,0);
});
test('地面網格：沒有 NaN、索引不越界、法線朝上',()=>{
  let tri=0;rig.S.sets.lake.root.traverse(m=>{if(m.name!=='ShoreLand')return;const p=m.geometry.attributes.position,n=m.geometry.attributes.normal,ix=m.geometry.index.array;tri+=ix.length/3;for(const i of ix)assert.ok(i<p.count);for(let i=0;i<n.count;i+=97)assert.ok(n.getY(i)>=0&&Number.isFinite(p.getY(i)));
    for(let i=0;i<ix.length;i+=3*41){if(Math.floor(ix[i]/720)===Math.floor(ix[i+1]/720)&&Math.floor(ix[i]/720)===Math.floor(ix[i+2]/720))continue;/* 疏密交界的補片 */const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,ix[i+k]));const c=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));assert.ok(c.y>=-1e-3,'三角形朝下');}});assert.ok(tri>20000&&tri<60000,tri);
});
test('冰湖：走得到的冰面平坦，外圈是雪山；切換地點時只顯示一邊',()=>{
  const {S,G}=rig;G.loc='ice';for(let i=0;i<4000&&!S.ready();i++)S.update();S.update();assert.ok(S.sets.ice.root.visible&&!S.sets.lake.root.visible);assert.equal(rig.WON.X.uSnow.value,1);
  let top=0;for(let i=0;i<120;i++){const a=i/120*Math.PI*2;for(let r=0;r<=92;r+=4)assert.ok(S.height('ice',Math.sin(a)*r,-Math.cos(a)*r)<0);for(let r=200;r<1000;r+=25)top=Math.max(top,S.height('ice',Math.sin(a)*r,-Math.cos(a)*r));}assert.ok(top>180,top);
  G.loc='sea';S.update();assert.ok(!S.sets.ice.root.visible&&!S.sets.lake.root.visible);assert.equal(rig.WON.X.uSnow.value,0);G.loc='lake';S.update();assert.ok(S.sets.lake.root.visible);
});
test('椰子樹：遠近兩級都有效，近的比遠的細，換級時總數不變',()=>{
  const {createPalms}=require('../src/palms.js');global.THREE=T;const U=new Proxy({},{get:(o,k)=>o[k]||(o[k]={value:0})}),P=createPalms(T,{U,tex:()=>new T.Texture(),range:()=>60});
  for(let k=1;k<=4;k++){const a=P.geometry(k,0),b=P.geometry(k,1),t=g=>g.index.count/3;assert.ok(t(a)>1500&&t(a)<4200&&t(b)<600,`${t(a)} ${t(b)}`);for(const g of[a,b]){for(const v of g.attributes.position.array)assert.ok(Number.isFinite(v));for(const i of g.index.array)assert.ok(i<g.attributes.position.count);for(const v of g.attributes.uv.array)assert.ok(v>=-.01&&v<5);}}
  const root=new T.Group(),L=Array.from({length:30},(_,i)=>[i*9,1,0,8,i]),q=P.plant(root,L);q.update({x:20,y:2,z:0});const n=q.sets.reduce((s,k)=>s+k.hi.count,0),m=q.sets.reduce((s,k)=>s+k.lo.count,0);assert.equal(n+m,30);assert.ok(n>4&&m>10);
});
test('珊瑚：都在水面下、不貼岸、沒有露出頂端',()=>{
  const {createCorals}=require('../src/corals.js'),C=createCorals({GLTFLoader:class{load(){}}},{},{path:'',range:()=>[10,40]});
  const depth=(x,z)=>2.6+2.2*Math.sin(x*.05)*Math.cos(z*.04),sd=(x,z)=>10+8*Math.sin(x*.03),r=C.plant({near:{},w:{id:'atoll',map:[0,0,400]}},depth,sd,900),H=[1.04,.46,.58,.66,.37];
  assert.ok(r.list.length>500);for(const p of r.list){assert.ok(sd(p[0],p[2])>=.9);assert.ok(p[1]+p[3]*H[p[5]]<-.3,'頂端離水面太近');}
});
