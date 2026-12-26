const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {WATER_WAVES,sampleWater,sampleWaterHeight,makeWaterGrid,waterRaised,waterAmplitude}=require('../src/water.js');
const wind={x:.8,y:.6,z:.25};
test('cached wave terms match direct sampling after mutating the wind or changing bodies of water',()=>{
  const v={x:0,y:0,z:0};
  function direct(x,z,t,sea){
    const len=Math.hypot(v.x,v.y),wx=len>.001?v.x/len:1,wz=len>.001?v.y/len:0;
    const strength=sea?1.15+2.6*Math.max(0,v.z-.42):.45+1.8*v.z;
    let height=0,dx=0,dz=0;
    for(const [L,A,angle,offset,swell] of WATER_WAVES[sea?'sea':'lake']){
      const ux=Math.cos(angle),uz=Math.sin(angle),k=2*Math.PI/L,lobe=.5+.5*(wx*ux+wz*uz);
      const a=swell?A*(1+.8*Math.max(0,v.z-.5)):A*strength*(.16+.84*lobe*lobe)*(sea?waterRaised(Math.sqrt(9.81/k),12*v.z):1);
      const phase=k*(ux*x+uz*z)-Math.sqrt(9.81*k)*t+offset;
      const c=Math.cos(phase);height+=a*Math.sin(phase);dx+=ux*k*a*c;dz+=uz*k*a*c;
    }
    return {height,dx,dz};
  }
  for(const [x,y,z] of [[0,0,0],[0,0,.1],[1,0,.1],[1,-1,.1],[1,-1,.9],[.0008,0,1],[0,0,0]]){
    Object.assign(v,{x,y,z});
    for(const sea of [false,true,false,true])for(let i=0;i<32;i++){
      const p=i*1.03,q=-.27*i,t=i*.131,target=direct(p,q,t,sea);
      assert.deepEqual(sampleWater(p,q,t,v,sea),target);
      assert.equal(sampleWaterHeight(p,q,t,v,sea),target.height);
    }
  }
});
test('風向慢慢轉動時，離原點一公里的水面不會跟著側滑',()=>{
  /* 以前浪的方向跟著風向轉，1 公里外每秒側滑十公尺：玩家回報「海的流速也太快吧」 */
  for(const sea of [false,true])for(const [x,z] of [[706,716],[-640,1290]]){
    let moved=0,size=0;
    for(let i=0;i<300;i++){
      const t=i*.41,h=a=>sampleWater(x,z,t,{x:Math.cos(a),y:Math.sin(a),z:.22},sea).height;
      moved+=(h(1.012)-h(1))**2;size+=h(1)**2;
    }
    assert(Math.sqrt(moved/size)<.03,`${sea?'海':'湖'} ${Math.sqrt(moved/size)}`);
  }
});
test('微風的海面只有湧浪和小波，大風才吹得起十公尺以上的浪',()=>{
  assert.equal(waterRaised(5,2.5),0);assert(waterRaised(2.1,2.5)>.5);assert(waterRaised(5,10)>.95);
  const slope=z=>{let s=0;for(let i=0;i<900;i++){const q=sampleWater((i*37.7)%997,(i*61.3)%1013,i*.37,{...wind,z},true);s+=q.dx**2+q.dz**2;}return Math.sqrt(s/900);};
  assert(slope(.2)<.035);assert(slope(1)>slope(.2)*4);
});
test('浪高上限蓋得住實際的每一個浪頭',()=>{for(const sea of [false,true])for(const z of [0,.2,.6,1]){const top=waterAmplitude(sea,z);for(let i=0;i<4000;i++)assert(Math.abs(sampleWater((i*3.7)%997,(i*6.3)%1013,i*.37,{...wind,z},sea).height)<=top);}});
test('lake and ocean wave heights change in space and time',()=>{for(const sea of [false,true]){let temporal=0,spatial=0;for(let i=0;i<40;i++){const a=sampleWater(i*.37,-i*.51,0,wind,sea);temporal+=Math.abs(a.height-sampleWater(i*.37,-i*.51,.6,wind,sea).height);spatial+=Math.abs(a.height-sampleWater(i*.37+.5,-i*.51,0,wind,sea).height);}assert(temporal>.1);assert(spatial>.1);}});
test('surface normals agree with derivatives of the actual displacement',()=>{const e=1e-4;for(const sea of [false,true])for(let i=0;i<30;i++){const x=i*.7,z=-i*1.13,t=i*.11,s=sampleWater(x,z,t,wind,sea);const dx=(sampleWater(x+e,z,t,wind,sea).height-sampleWater(x-e,z,t,wind,sea).height)/(2*e),dz=(sampleWater(x,z+e,t,wind,sea).height-sampleWater(x,z-e,t,wind,sea).height)/(2*e);assert(Math.abs(dx-s.dx)<1e-6);assert(Math.abs(dz-s.dz)<1e-6);}});
test('wind strengthens waves and ocean swell exceeds lake ripples',()=>{let calm=0,rough=0,lake=0;for(let i=0;i<400;i++){const x=i*.27,z=-i*.13;calm+=sampleWater(x,z,i*.03,{...wind,z:0},true).height**2;rough+=sampleWater(x,z,i*.03,{...wind,z:1},true).height**2;lake+=sampleWater(x,z,i*.03,{...wind,z:.8},false).height**2;}assert(rough>calm*2.5);assert(rough>lake*5);});
test('zero wind direction still produces finite coherent waves',()=>{const a=sampleWater(1,2,3,{x:0,y:0,z:0},true),b=sampleWater(2,2,3,{x:0,y:0,z:0},true);assert(Object.values(a).every(Number.isFinite));assert.notEqual(a.height,b.height);});
test('dynamic water mesh faces upward and has no gaps at its center',()=>{const g=makeWaterGrid(T),p=g.attributes.position,index=g.index.array;assert(p.count<25000);for(let i=0;i<index.length;i+=3){const [a,b,c]=[index[i],index[i+1],index[i+2]];assert(a<p.count&&b<p.count&&c<p.count);const nx=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));assert(nx>0);}assert.equal(p.getX(0),0);assert.equal(p.getZ(0),0);g.dispose();});
