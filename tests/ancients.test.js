const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const A=require('../src/ancients.js'),J=fs.readFileSync('src/j.js','utf8'),B=fs.readFileSync('src/build.sh','utf8');

test('滄龍衝出水面：高度連續、最高點在空中、落水時頭已經朝下並側身',()=>{
  let last=A.breachPath(-1.3).y,top=-9;for(let s=-1.3;s<4.4;s+=.02){const p=A.breachPath(s);assert.ok(Math.abs(p.y-last)<.45,'s='+s.toFixed(2)+' 高度跳了 '+(p.y-last).toFixed(2));last=p.y;top=Math.max(top,p.y);assert.ok(Number.isFinite(p.pitch+p.roll));}
  assert.ok(top>5&&top<7,'胸口最高 '+top);assert.ok(A.breachPath(0).pitch>1&&A.breachPath(2.15).pitch<-.1);assert.ok(A.breachPath(2.1).roll>1);
});
test('落水的湧浪：由中心往外走、十幾秒後消失，不會把船掀翻',()=>{
  let peak=0;for(let q=0;q<20;q+=.1)for(let d=0;d<90;d+=2){const h=A.ringWave(d,q);assert.ok(Math.abs(h)<.9);if(d>=24&&d<=34)peak=Math.max(peak,h);}assert.ok(peak>.25,'船在三十公尺外要感覺得到：'+peak);assert.equal(A.ringWave(20,17),0);assert.equal(A.ringWave(20,-1),0);
});
test('機率低但不會永遠遇不到',()=>{assert.ok(A.ancientChance(1)<.15);assert.ok(A.ancientChance(20)<=.6);let none=1;for(let i=1;i<=16;i++)none*=1-A.ancientChance(i);assert.ok(none<.02,'十六次還沒出現的機會 '+none);});
test('四種巨獸都有模型、名稱與收集紀錄，不和一般美景一起抽',()=>{
  for(const f of['mosasaur','plesiosaur','pterosaur','ichthyosaur']){const p='models/creatures/'+f+'.glb';assert.ok(fs.existsSync(p));assert.ok(fs.statSync(p).size<2.4e6,p+' 太大');}
  assert.deepEqual(Object.keys(A.ANCIENT),['mosa','plesio','ptero','ichthyo']);assert.match(J,/\.\.\.ANCIENT\}/);assert.match(J,/if\(ANCIENT\[id\]\)return false/);assert.ok(B.indexOf('ancients.js')<B.indexOf(' j.js'));
  for(const n of['roar1','roar2','moan1','moan2','screech1','screech2','screech3','deep1','breach1','breach2'])assert.ok(fs.existsSync('sfx/scene/s_'+n+'.mp3'),n);
  const bank=require('../src/sound-bank.js');for(const k of['roar','moan','screech','deep','breach'])assert.ok(bank[k]?.n>0,k);
});
test('皮膚著色器不用 r0、r1 這類名字（three 的環境貼圖片段把它們定義成數字）',()=>{const s=fs.readFileSync('src/ancients.js','utf8');const g=s.slice(s.indexOf('function skin('),s.indexOf('const LOOK='));assert.doesNotMatch(g,/\b[rvm][0-8]\s*=/);});
