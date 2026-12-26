const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {podLayout,podHeight,podBend,spineFlex,DOLPHIN_SPINE,dolphinStroke,soundWhale,predatorGape,sharkMandible,animalFinish}=require('../src/marine.js');

test('a new pod crosses the camera rather than swimming away from the frame',()=>{
  const code=fs.readFileSync(require.resolve('../src/j.js'),'utf8');
  const camera=new T.PerspectiveCamera();
  const env={ev:{},T,W:{camera},tv:new T.Vector3(),G:{head:0},base:()=>new T.Vector3(),rand:(a,b)=>(a+b)/2,
    dolphins:Array.from({length:6},()=>({})),fwd:(a,v)=>v.set(-Math.sin(a),0,-Math.cos(a)),podLayout,podBend,d3:(v,a)=>v.x*Math.cos(a)-v.z*Math.sin(a),
    banner:{classList:{remove(){},toggle(){}}},SCENES:{},SEE:()=>null,aim:()=>({ok:true,turn:''}),aimed:null,clearTimeout(){},setTimeout(){},$:()=>({classList:{add(){},toggle(){}}})};
  vm.runInNewContext(code.slice(code.indexOf('function startEv('),code.indexOf('function endAll(')),env);
  for(let a=0;a<6.28;a+=.1){
    camera.rotation.y=a;env.startEv('dolphin');
    const {p,v}=env.ev.data;
    assert.ok(p.dot(v)<0);
    assert.ok(Math.abs(camera.getWorldDirection(new T.Vector3()).dot(v))<1e-5);
    assert.ok(Math.abs(v.length()-6)<1e-5);
    const lead=env.dolphins.map(o=>o.off.dot(v)/6);assert.ok(lead[0]>lead.at(-1),'後面的小隊要跟在後面');
  }
});

test('dolphin water crossings preserve height, velocity and nose angle',()=>{
  for(const period of [1.78,2.2,2.63]){
    const point=t=>dolphinStroke({},t,period,6);
    for(const t of [Math.min(1.11,.53*period),period]){
      const a=point(t-1e-6),b=point(t+1e-6);
      for(const key of ['height','vy','pitch'])assert.ok(Math.abs(a[key]-b[key])<.00003);
      assert.ok(Math.abs(Math.tan(-a.pitch)-a.vy/6)<1e-5);
    }
    assert.ok(Math.abs((point(.4).vy-point(.3).vy)/.1+9.81)<.001);
  }
});

test('terminal dive brings the attached flukes above the water exactly once',()=>{
  const tail=t=>{const p=soundWhale({},t,3.8,1.9);return p.level+5.8*Math.sin(p.pitch);};
  assert.ok(tail(24)<0&&tail(27)>1&&tail(31)<0);
  let entries=0;
  for(let i=220;i<330;i++)if(tail(i/10)<=0&&tail((i+1)/10)>0)entries++;
  assert.equal(entries,1);
});

test('white shark uses the supplied jaw bones, closes after contact and does not accumulate rotation',()=>{
  const buf=fs.readFileSync(require.resolve('../models/gwhite.glb'));
  const gltf=JSON.parse(buf.slice(20,20+buf.readUInt32LE(12)));
  const group=new T.Group();
  for(const n of gltf.nodes){
    const b=new T.Bone();b.name=T.PropertyBinding.sanitizeNodeName(n.name||'');group.add(b);
  }
  const jaw=sharkMandible(T,group);assert.ok(jaw);
  const opens=predatorGape(.39,.48);assert.ok(opens>.98);
  assert.equal(predatorGape(.6,.48),0);
  for(let frame=0;frame<240;frame++){jaw.set(opens);jaw.reset();}
  assert.ok(group.children.every(o=>o.quaternion.w===1));
});

test('countershading stays with the anatomy and shares geometry across instances',()=>{
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  const bounds=new T.Box3().setFromObject(mesh);
  animalFinish(T,mesh,'dolphin',bounds);
  const {position,color}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++)assert.equal(position.getY(i)>0,color.getX(i)<1);
  animalFinish(T,mesh.clone(),'dolphin',bounds);
  assert.equal(mesh.geometry.attributes.color,color);
});

test('海豚群貼著水面起伏，小隊幾乎同步，身體沿弧線彎而不是一根棍子',()=>{
  let seed=7;const rnd=()=>((seed=Math.imul(48271,seed)%2147483647)<0?seed+=2147483647:seed)/2147483647;const all=[];
  for(let k=0;k<400;k++){const pod=podLayout(12,rnd);assert.equal(pod.length,12);all.push(...pod);
    for(const g of new Set(pod.map(o=>o.group))){const m=pod.filter(o=>o.group===g);assert.ok(m.length<=4);for(const a of m)for(const b of m)if(a!==b)assert.ok(Math.hypot(a.front-b.front,a.across-b.across)>.75,'同一隊不可以疊在一起');}}
  const share=k=>all.filter(o=>o.kind===k).length/all.length;assert.ok(share('roll')>.4&&share('high')<.12);
  for(const o of all.slice(0,600)){
    let top=-9,low=9,air=0;for(let i=0;i<200;i++){const [h]=podHeight(o,o.t+o.cyc*i/200);top=Math.max(top,h);low=Math.min(low,h);if(h>0)air++;}
    if(o.kind==='roll')assert.ok(top<=-.09&&top>-.2);else if(o.kind==='leap')assert.ok(top>.28&&top<.68,'低跳 '+top);else assert.ok(top>1.1&&top<1.6);
    assert.ok(low>-2.6&&low<-.5,'潛太深 '+low);
    const e=1e-4;for(let i=0;i<20;i++){const t=o.t+o.cyc*(i+.37)/20,v=(podHeight(o,t+e)[0]-podHeight(o,t-e)[0])/(2*e);assert.ok(Math.abs(v-podHeight(o,t)[1])<.02,'速度要等於高度的變化');}
  }
  const leap={kind:'leap',cyc:2,air:.62,depth:.8},apex=.31;assert.ok(podBend(leap,apex,1,6)<-.15,'最高點頭朝下');assert.ok(podBend(leap,apex,-1,6)>.15,'最高點尾巴也朝下（切線朝上），背是拱的');
});
test('彎曲疊在游泳動畫上，跑再久也不會累積',()=>{
  const root=new T.Group();for(const [n] of DOLPHIN_SPINE){const b=new T.Bone();b.name=T.PropertyBinding.sanitizeNodeName(n);root.add(b);}
  const f=spineFlex(T,root);for(let i=0;i<500;i++){f.reset();f.set(z=>.3*z);}const a=root.children[3].quaternion.clone();f.reset();assert.ok(root.children.every(b=>Math.abs(b.quaternion.w-1)<1e-9));f.set(z=>.3*z);assert.ok(Math.abs(a.dot(root.children[3].quaternion)-1)<1e-9);
  const g=JSON.parse((b=>b.slice(20,20+b.readUInt32LE(12)))(fs.readFileSync(require.resolve('../models/dolphin.glb'))));for(const [n] of DOLPHIN_SPINE)assert.ok(g.nodes.some(x=>x.name===n),n);
});
