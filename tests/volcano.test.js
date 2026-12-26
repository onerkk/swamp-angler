const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),{createPlumes}=require('../src/plume.js');
const D=JSON.parse(fs.readFileSync('models/wonders/volcano.json','utf8'));

test('入海的熔岩：每一道都從岸上貼著岩面流到水裡，沒有斷掉或往上爬太多',()=>{
  assert.ok(D.lava.length>=8);
  for(const f of D.lava){const p=f.p,e=p[p.length-1];
    assert.ok(e[1]<.05,'最後一點要在水面以下：'+e[1]);assert.ok(p[0][1]>3,'源頭在崖上');
    for(let i=1;i<p.length;i++){const d=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],p[i][2]-p[i-1][2]);assert.ok(d<9,'相鄰兩點不能跳太遠：'+d);assert.ok(p[i][6]>=p[i-1][6],'時間只會往前');assert.ok(p[i].every(Number.isFinite));}}
});
test('水氣貼片由遠到近排好，大小與透明度都在合理範圍',()=>{
  const G=class{constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}},T={PlaneGeometry:class{constructor(){this.index={};this.attributes={position:{},uv:{}};}},InstancedBufferGeometry:G,InstancedBufferAttribute:class{constructor(a){this.array=a;}setUsage(){}},DynamicDrawUsage:1,Mesh:class{constructor(g){this.geometry=g;this.userData={};}},ShaderMaterial:class{},Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z});}},ClampToEdgeWrapping:1,LinearMipmapLinearFilter:1};
  const m=createPlumes(T,{U:{},X:{},HAZE:'',texture:()=>({})}).make({src:[[0,0,0,1],[10,0,0,2]],n:40,life:12,rise:30,drift:20,r0:1,r1:9});
  const eye={x:0,y:2,z:60},f={x:0,y:0,z:-1};for(const t of[0,3.3,900.7]){m.userData.step(t,eye,f,.6,.2);const a=m.geometry.attributes.aA.array,b=m.geometry.attributes.aB.array;let last=1e9;
    for(let i=0;i<40;i++){const depth=(a[i*4+2]-eye.z)*f.z;assert.ok(depth<=last+1e-3,'由遠到近');last=depth;assert.ok(a[i*4+3]>.4&&a[i*4+3]<13);assert.ok(b[i*4+1]>=0&&b[i*4+1]<=1);assert.ok(b[i*4+2]>=0&&b[i*4+2]<8);}}
});
test('火山地形：近景帶熔岩遮罩座標，岩面與熔岩貼圖都在，檔案不會太大',()=>{
  const b=fs.readFileSync('models/wonders/volcano_near.glb'),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));assert.equal(j.meshes.length,1);assert.ok('TEXCOORD_1'in j.meshes[0].primitives[0].attributes);assert.ok(b.length<2.2e6);
  for(const n of['lava_d.jpg','lava_n.jpg','scoria_d.jpg','scoria_n.jpg','lavafall.webp','s/lava_d.jpg','s/scoria_d.jpg'])assert.ok(fs.existsSync('models/wonders/tex/'+n),n);assert.ok(fs.existsSync('models/fx/puff.webp'));
});
