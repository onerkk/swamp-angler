const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('../vendor/three.min.js');
const {dolphinStroke,soundWhale,predatorGape,sharkMandible,animalFinish}=require('../src/marine.js');

test('a new pod crosses the camera rather than swimming away from the frame',()=>{
  const code=fs.readFileSync(require.resolve('../src/j.js'),'utf8');
  const camera=new T.PerspectiveCamera();
  const env={ev:{},T,W:{camera},tv:new T.Vector3(),G:{head:0},base:()=>new T.Vector3(),rand:(a,b)=>(a+b)/2,
    dolphins:Array.from({length:6},()=>({})),fwd:(a,v)=>v.set(-Math.sin(a),0,-Math.cos(a)),
    banner:{classList:{remove(){}}},SCENES:{},clearTimeout(){},setTimeout(){},$:()=>({classList:{add(){}}})};
  vm.runInNewContext(code.slice(code.indexOf('function startEv('),code.indexOf('function endAll(')),env);
  for(let a=0;a<6.28;a+=.1){
    camera.rotation.y=a;env.startEv('dolphin');
    const {p,v}=env.ev.data;
    assert.ok(p.dot(v)<0);
    assert.ok(Math.abs(camera.getWorldDirection(new T.Vector3()).dot(v))<1e-5);
    assert.ok(Math.abs(v.length()-6)<1e-5);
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
