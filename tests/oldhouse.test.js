const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const T=require('../vendor/three.min.js');global.THREE=T;
const root=path.join(__dirname,'..'),{houseFiles,houseModel,houseSky,houseSun,houseProbe,HOUSE_MODELS}=require('../src/oldhouse.js'),{createTankGarden}=require('../src/tank-garden.js');
const json=JSON.parse(fs.readFileSync(path.join(root,'models/house/house.json'),'utf8'));
test('舊家具名稱都有對應的新模型檔，沒有列到的照舊',()=>{
  for(const k in HOUSE_MODELS)assert.ok(fs.existsSync(path.join(root,houseModel('models/home/'+k+'.glb'))),k);
  assert.equal(houseModel('models/home/Rockingchair_01.glb'),'models/home/Rockingchair_01.glb');assert.equal(houseModel('fish.glb'),'fish.glb');
});
test('預先下載的清單每個檔案都存在',()=>{const L=houseFiles();assert.ok(L.length>30);for(const f of L)assert.ok(fs.existsSync(path.join(root,f)),f);});
test('天光一整天連續，中午最亮、半夜最暗；陽光只在下午從西窗進來，愈晚愈斜',()=>{
  let last=houseSky(0);for(let h=.05;h<=24;h+=.05){const k=houseSky(h);k.forEach((v,i)=>assert.ok(Math.abs(v-last[i])<.12,h+' '+v));last=k;}
  assert.ok(houseSky(12)[1]>houseSky(8)[1]&&houseSky(8)[1]>houseSky(19)[1]&&houseSky(19)[1]>houseSky(1)[1]);
  assert.equal(houseSun(9).i,0);assert.equal(houseSun(20).i,0);const a=houseSun(14.5),b=houseSun(17);assert.ok(a.i>.5&&b.i>.5&&a.d[1]<b.d[1]);for(const s of[a,b]){assert.ok(s.d[0]>0);assert.ok(Math.abs(Math.hypot(...s.d)-1)<1e-6);}
});
test('光探針：亮度為正、不會壞值，吊燈下面比牆角亮，灶前的火光比門口強',()=>{
  const p=houseProbe(json,s=>Uint8Array.from(Buffer.from(s,'base64')));let seed=7,top=0;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<20000;i++){const q=p(-4.2+8.4*rnd(),.1+2.6*rnd(),-4+6.6*rnd(),0,1,0);for(const v of q){assert.ok(v>=0&&Number.isFinite(v));top=Math.max(top,v);}}assert.ok(top<12,'最亮的格子 '+top);
  const at=(x,y,z,n,g)=>p(x,y,z,...n)[g];assert.ok(at(0,1,-1.6,[0,1,0],2)>at(-4,1,2.4,[0,1,0],2)*2);assert.ok(at(2.6,.6,.5,[1,0,0],3)>at(-3.6,.6,2,[1,0,0],3)*4);assert.ok(at(-3.2,1.2,.5,[-1,0,0],0)>at(3.2,1.2,-3,[-1,0,0],0)*2);
});
/* 假的魚缸：和遊戲一樣的零件（底砂、水體、石頭） */
function tank(w,sea){
  const g=new T.Group(),h=w>3?1.58:.78,y=.55,tex={image:{src:'models/home/'+(sea?'coral_gravel':'clean_pebbles')+'_Diffuse.jpg'}};
  const bed=new T.Mesh(new T.PlaneGeometry(w,1.6,w>3?40:28,w>3?11:8).rotateX(-Math.PI/2),new T.MeshStandardMaterial());bed.material.map=Object.assign(new T.Texture(),tex);bed.position.set(0,y+.08,-3.3);
  const water=new T.Mesh(new T.BoxGeometry(w,h,1.6),new T.ShaderMaterial());water.position.set(0,y+h/2,-3.3);
  const rock=new T.Mesh(new T.IcosahedronGeometry(.22,3),new T.MeshStandardMaterial({name:'rock_moss_set_01_rock01'}));rock.position.set(.4,y+.12,-3.5);const fern=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({name:'fern_02'}),4);
  g.add(bed,water,rock,fern);return{g,fern,rock,box:{x0:-w/2,x1:w/2,y0:y,y1:y+h,z0:-4.1,z1:-2.5}};
}
for(const [name,w,sea] of[['小淡水缸',2,false],['最大淡水缸',3.9,false],['小海水缸',2,true],['最大海水缸',3.9,true]])test(name+'：陸生植物收掉，造景留在缸裡、沒有壞掉的頂點、面數受控',()=>{
  const real=T.GLTFLoader;T.GLTFLoader=class{load(f,ok){const s=new T.Group();for(const k of['poc','sec','val','fav','aga'])for(const l of[0,1]){const m=new T.Mesh(new T.IcosahedronGeometry(.45,3),new T.MeshStandardMaterial());const n=m.geometry.attributes.position.count;m.geometry.setIndex([...Array(n).keys()]);m.geometry.setAttribute('color',new T.BufferAttribute(new Uint8Array(n*4).fill(160),4,true));m.name=k+l;s.add(m);}ok({scene:s});}};
  try{const garden=createTankGarden(T),t=tank(w,sea);let m=null;for(let i=0;i<8&&!m;i++)m=garden.look(t.g)||null;assert.ok(m,'有種出來');assert.equal(t.fern.visible,false);assert.equal(t.rock.visible,!sea);assert.equal(garden.isSea(t.g),sea);
    const p=m.geometry.attributes.position,b=t.box;for(const k in m.geometry.attributes)for(const v of m.geometry.attributes[k].array)assert.ok(Number.isFinite(v),k);
    let out=0;for(let i=0;i<p.count;i++)if(p.getX(i)<b.x0-.06||p.getX(i)>b.x1+.06||p.getZ(i)<b.z0-.14||p.getZ(i)>b.z1+.10||p.getY(i)>b.y1+.02||p.getY(i)<b.y0-.45)out++;assert.ok(out/p.count<.004,'跑出魚缸的頂點 '+out+'/'+p.count);
    const tris=m.geometry.index.count/3;assert.ok(tris>3000&&tris<110000,String(tris));assert.equal(garden.look(t.g)||null,null);
  }finally{T.GLTFLoader=real;}
});
