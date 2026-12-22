const test=require('node:test'),assert=require('node:assert/strict');
const Physics=require('../src/physics.js');
const {stepBoatMotion,moveBoatHull}=require('../src/boat-motion.js');
const zero={x:0,z:0};
const yacht={HX:.93,HZ0:-3,HZ1:3};
function obstacle(x,z,hw=.08,hd=.08,label='礁岩'){
  const p=new Physics();
  p.addBox({x:x-hw,y:-.65,z:z-hd},{x:x+hw,y:1.2,z:z+hd},()=>true,label);
  p.refresh();
  return p;
}
test('signed drive has inertia, limited reverse and frame-rate independent acceleration',()=>{
  for(const motor of [true,false]){
    const a={v:0,w:0},b={v:0,w:0};
    assert.equal(stepBoatMotion(a,1,0,motor,1),a);
    assert(a.v>0&&a.v<(motor?16.5:2.3));
    for(let i=0;i<60;i++)stepBoatMotion(b,1,0,motor,1/60);
    assert(Math.abs(a.v-b.v)<1e-8);
    stepBoatMotion(a,1,0,motor,20);
    assert(Math.abs(a.v-(motor?16.5:2.3))<.001);
    const old=a.v;
    stepBoatMotion(a,-1,0,motor,.05);
    assert(a.v>0&&a.v<old);
    stepBoatMotion(a,-1,0,motor,20);
    assert(a.v<0&&a.v>=-(motor?3.6:1.45));
    stepBoatMotion(a,0,0,motor,20);assert.equal(a.v,0);
  }
});
test('both hulls steer at idle with stronger paddle pivot and positive right turn',()=>{
  const paddle=stepBoatMotion({v:0,w:0},0,1,false,.5);
  const motor=stepBoatMotion({v:0,w:0},0,1,true,.5);
  assert(paddle.w>motor.w&&motor.w>0);
  assert.equal(paddle.v,0);
});
test('swept bow, stern and shoulder stop before thin obstacles even in a long step',()=>{
  for(const motor of [true,false]){
    const p=obstacle(0,-5,.08,.006);
    const f=moveBoatHull(p,zero,0,0,0,-40,motor,yacht);
    assert(Math.abs(f.z-(-5+.006+(motor?3:2.35)))<.004);
    assert(f.speedScale<.01);
    const back=moveBoatHull(p,f,0,0,0,0,motor,yacht);
    assert.equal(back.z,0);assert.equal(back.speedScale,1);
    const r=moveBoatHull(obstacle(0,5),zero,0,0,0,40,motor,yacht);
    assert(Math.abs(r.z-(4.92-(motor?3:1.65)))<.004);
    const shoulder=moveBoatHull(obstacle(.72,-6),zero,0,0,0,-10,motor,yacht);
    assert(shoulder.speedScale<1);
  }
});
test('a swinging bow cannot cross a log even if the final angle would be clear',()=>{
  const p=obstacle(1.6,-1.6,.06,.06,'倒木');
  const turn=moveBoatHull(p,zero,0,-Math.PI/2,0,0,false);
  assert(turn.head<-.1&&turn.head>-.8);
  assert.equal(turn.x,0);assert.equal(turn.z,0);
  const back=moveBoatHull(p,turn,turn.head,-Math.PI/2,-.7,1.4,false);
  assert(back.z>1&&back.x<-.5);
});
test('sliding preserves tangent motion and even an initially overlapping boat can back out',()=>{
  const p=obstacle(0,-3,20,.1);
  const slide=moveBoatHull(p,zero,0,0,3,-3,false);
  assert(Math.abs(slide.x-3)<.001&&slide.z>-.56&&slide.z<-.54);
  const exit=moveBoatHull(p,{x:0,z:-.7},0,0,0,1,false);
  assert.equal(exit.z,1);assert.equal(exit.speedScale,1);
});
test('the line retains every obstacle while the boat ignores its own hull, lilies and the deep bed',()=>{
  const p=obstacle(0,-2,.35,.35,'睡蓮葉');
  p.addBox({x:-1,y:-1,z:-3},{x:1,y:1,z:3},()=>true,'船體');
  p.addBox({x:-1,y:-2,z:-6},{x:1,y:-1,z:-4});
  p.refresh();
  const boxes=p.boxes,snapshot=JSON.stringify(boxes);
  const f=moveBoatHull(p,zero,0,0,0,-10,true,yacht);
  assert.equal(f.z,-10);assert.equal(p.boxes,boxes);
  assert.equal(JSON.stringify(p.boxes),snapshot);
  assert.equal(p.hit({x:0,y:0,z:6},{x:0,y:0,z:0}).box.label,'船體');
});
test('rotated obstruction frames and a sideways boat use the same world convention',()=>{
  const p=obstacle(0,0,1,.08);
  p.boxes[0].frame={x:-6,z:0,head:Math.PI/2};
  const hit=moveBoatHull(p,zero,Math.PI/2,Math.PI/2,-15,0,true,yacht);
  assert(Math.abs(hit.x+2.92)<.005);
});
test('oblique approaches finish clear of the rock after steering and sliding',()=>{
  const p=obstacle(0,0,.4,.55);
  for(let k=0;k<90;k++){
    const a=k*Math.PI/45,dx=Math.sin(a),dz=Math.cos(a);
    const x=dx*8+1.05*dz,z=dz*8-1.05*dx;
    const m=moveBoatHull(p,{x,z},a,a+.13,x-dx*16,z-dz*16,true,yacht);
    const s=Math.sin(m.head),c=Math.cos(m.head);
    for(let i=0;i<=60;i++){
      const d=.1*i-3,halfWidth=yacht.HX*Math.min(1,.22+.78*i/18.6);
      for(const side of [-1,0,1]){
        const pos={x:m.x+d*s+halfWidth*side*c,y:0,z:m.z+d*c-halfWidth*side*s};
        assert(p.clear(pos));
      }
    }
  }
});
