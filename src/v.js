// A worn journal on the actual pier, beside the toolbox. Built only during the
// prologue. Its cover and contact shadow are the only two transient textures.
function storyJournal(T,scene){
  const root=new T.Group(),meshes=[],textures=[];
  root.name='StoryJournal';root.position.set(.254,.838,.662);root.rotation.y=-.136;
  function canvas(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    const t=new T.CanvasTexture(el);t.encoding=T.sRGBEncoding;textures.push(t);
    return {ctx:el.getContext('2d'),texture:t};
  }
  const {ctx:g,texture:cover}=canvas(512,704);
  const wash=g.createLinearGradient(24,0,384,680);
  wash.addColorStop(0,'#27241f');wash.addColorStop(.09,'#805335');wash.addColorStop(.37,'#69412c');
  wash.addColorStop(.69,'#563323');wash.addColorStop(1,'#91623a');
  g.fillStyle=wash;g.fillRect(0,0,512,704);
  let seed=731;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Water rings, scratches and a grain pattern fixed in the cover's local space.
  for(let n=0;n<25;n++){
    const x=rand()*512,y=rand()*704,r=rand()*130+26;
    const stain=g.createRadialGradient(x,y,0,x,y,r);
    stain.addColorStop(0,'#220b0416');stain.addColorStop(.91,'#1a0a0311');
    stain.addColorStop(.98,'#23110827');stain.addColorStop(1,'#23110800');
    g.fillStyle=stain;g.fillRect(x-r,y-r,r*2,r*2);
  }
  const img=g.getImageData(0,0,512,704);
  for(let k=0;k<img.data.length;k+=4){
    const grain=(rand()-.5)*42;
    for(let j=0;j<3;j++)img.data[k+j]+=grain;
  }
  g.putImageData(img,0,0);
  g.fillStyle='#271a17bb';g.fillRect(25,0,5,704);
  g.lineWidth=2;g.strokeStyle='#dfb674';g.setLineDash([9,4]);g.strokeRect(43,18,450,668);g.setLineDash([]);
  g.lineWidth=1;g.strokeRect(55,30,426,644);
  // A stamped moon, the lake and a small rowing boat.
  g.save();g.translate(268,270);
  g.lineWidth=3;g.beginPath();g.arc(0,0,126,0,Math.PI*2);g.stroke();
  g.beginPath();g.arc(0,0,119,0,Math.PI*2);g.stroke();g.clip();
  g.fillStyle='#efc780';g.beginPath();g.arc(42,-44,29,0,Math.PI*2);g.fill();
  g.lineWidth=1.8;
  for(let j=0;j<12;j++){
    const y=18+j*8;
    g.beginPath();g.moveTo(-122,y);
    for(let x=-118;x<=124;x+=4)g.lineTo(x,y+Math.sin(x*.092+j*.9)*1.7);
    g.stroke();
  }
  g.beginPath();g.moveTo(-120,7);g.lineTo(-79,-19);g.lineTo(-26,3);g.lineTo(20,-16);g.lineTo(72,1);g.lineTo(120,-26);g.stroke();
  g.beginPath();g.moveTo(-82,11);g.lineTo(25,11);g.lineTo(8,26);g.lineTo(-63,26);g.fill();
  g.lineWidth=4;g.beginPath();g.moveTo(-44,-12);g.lineTo(-17,40);g.stroke();g.restore();
  g.font='32px "Kaiti TC", "STKaiti", "BiauKai", serif';g.textAlign='center';g.fillStyle='#ffe0a5';
  g.fillText('給下一個守著這片湖的人。',268,505,374);
  g.beginPath();g.moveTo(182,548);g.lineTo(354,548);g.stroke();
  for(let i=0;i<190;i++){
    const x=rand()*512,y=rand()*704;
    g.fillStyle=rand()<.46?'#10030150':'#ffe4ad55';g.fillRect(x,y,1+rand()*12,rand()*2);
  }
  const {ctx,texture:shadow}=canvas(128,128);
  ctx.shadowBlur=8;ctx.shadowColor='#000';ctx.fillStyle='#000';ctx.fillRect(14,12,100,104);
  function add(geo,material,x,y,z,flat=false){
    const m=new T.Mesh(geo,material);m.position.set(x,y,z);
    if(flat)m.rotation.x=-Math.PI/2;
    m.receiveShadow=true;root.add(m);meshes.push(m);return m;
  }
  const slab=(x,y,z,h,color)=>add(new T.BoxGeometry(x,y,z),new T.MeshStandardMaterial({color,roughness:.76}),0,h,0);
  slab(.19,.004,.258,.002,0x301b0b);
  slab(.184,.016,.249,.012,0xb89d70);
  slab(.19,.004,.258,.022,0x301b0b);
  add(new T.BoxGeometry(.012,.021,.257),new T.MeshStandardMaterial({color:0x281209,roughness:.63}),-.09,.011,0);
  add(new T.BoxGeometry(.009,.001,.05),new T.MeshStandardMaterial({color:0x610e09}),.05,.008,.142).rotation.x=.21;
  add(new T.PlaneGeometry(.19,.258),new T.MeshStandardMaterial({map:cover,bumpMap:cover,bumpScale:.00032,
    roughness:.78,emissiveMap:cover,emissive:0xffffff,emissiveIntensity:.29}),0,.0243,0,true);
  add(new T.PlaneGeometry(.275,.338),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,opacity:.66}),.002,.0006,.002,true);
  scene.add(root);
  return ()=>{scene.remove(root);for(const m of meshes){m.material.dispose();m.geometry.dispose();}for(const t of textures)t.dispose();};
}

// Each shot defines a pair of eye positions, aim points and vertical angles.
// Interpolate sightlines, not Euler angles, so the direction never wraps at ±π.
function storyCamera(W,G,dock,reduced){
  const shots=[
    [[2.9,1.12,2.8, .34,.88,-2.15,55],[2.38,1.39,1.7, .13,.91,-2.14,51]],
    [[-.61,2.17,4.42, .24,.81,-.25,57],[-.23,1.92,2.74, .22,.94,-.82,51]],
    [[-.39,1.36,1.08, .369,.91,.661,43],[-.11,1.282,1, .278,.857,.675,40]],
    [[.164,1.198,.92, .254,.85,.694,39],[.212,1.171,.82, .254,.85,.689,38]],
    [[.239,1.158,.821, .254,.858,.692,35],[.248,1.136,.800, .254,.858,.707,34]],
    [[.08,1.58,1.05, .29,.984,-2.61,52],[0,2.4,0, 0,1.11,-8,68]]
  ];
  return (i,t)=>{
    const [a,b]=shots[i],u=reduced ? .5 : t*t*(3-2*t);
    const x=a[0]+u*(b[0]-a[0]),y=a[1]+u*(b[1]-a[1]),z=a[2]+u*(b[2]-a[2]);
    const dx=a[3]+u*(b[3]-a[3])-x,dy=a[4]+u*(b[4]-a[4])-y,dz=a[5]+u*(b[5]-a[5])-z;
    let fov=a[6]+u*(b[6]-a[6]);
    const ratio=Math.max(.32,W.camera.aspect||1);
    if(dock){
      W.player.position.set(x,y,z);
      W.player.rotation.set(0,Math.atan2(-dx,-dz),0);
      W.head.rotation.set(Math.atan2(dy,Math.hypot(dx,dz)),0,0);
      if(i>1&&i<5){
        // Preserve the book's horizontal framing on narrow portrait screens.
        fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,(i===4?.866:.795)/ratio))*180/Math.PI;
      }
    }else{
      // On an existing save away from the dock, stay over the player's water.
      W.player.position.set(G.base.x,2.05+.19*u,G.base.z);
      W.player.rotation.set(0,(G.head||0)+.36*Math.sin(i+u),0);
      W.head.rotation.set(-.11-.04*Math.sin(i*1.3),0,0);fov=56+Math.cos(i+u)*5;
    }
    W.camera.rotation.set(0,0,0);
    if(Math.abs(fov-W.camera.fov)>.001){W.camera.fov=fov;W.camera.updateProjectionMatrix();}
    W.camera.updateWorldMatrix(true,false);
  };
}

/* ===== 主線故事「老漁人的手記」：章節、任務、地圖開放、手記面板 ===== */
function createStory(c){
'use strict';
const S=c.save;
/* 任務類型：catch（可限魚種 sp、地點 zone、地區 loc、時段 per、下雨 rain、稀有度 rar）、perfect、item、scene、boss、moon */
const CH=[
 {id:'c1',spot:'dock',name:'第一章　老漁人的碼頭',open:{},
  intro:'這是老漁人一根一根釘起來的碼頭。先在這裡找回釣魚的手感——他說過，湖會告訴你很多事，只要你願意等。',
  tasks:[{t:'catch',zone:'dock',n:5,txt:'在木碼頭釣到 5 尾魚'},{t:'catch',sp:'bluegill',n:1,txt:'釣到一尾藍鰓太陽魚'},{t:'perfect',n:2,txt:'完美揚竿 2 次'}],
  page:'手記第一頁\n「這座碼頭是我年輕時一根一根釘起來的。湖會告訴你很多事，只要你願意等。\n浮萍灣那邊，傍晚常有東西在葉子底下發光——我花了好幾年才看清楚那是什麼。」',
  xp:600,coins:250,unlock:'浮萍灣（需要獨木舟）'},
 {id:'c2',spot:'lily',name:'第二章　浮萍下的影子',open:{after:'c1',kayak:1},
  intro:'划進浮萍灣，水面鋪滿圓圓的葉子。手記說，老漁人第一次看見「她」，就是在這裡。',
  tasks:[{t:'catch',zone:'lily',sp:'crappie',n:2,txt:'在浮萍灣釣到 2 尾黑斑刺蓋太陽魚'},{t:'catch',loc:'lake',per:'dawn',n:3,txt:'在湖上清晨釣到 3 尾魚'},{t:'item',n:1,txt:'從水裡釣起任何一件寶物（任務進行中機率加倍）'}],
  page:'手記第二頁\n「那天清晨，浮萍下有條銀色的尾巴，比我見過的任何魚都大。我以為眼花了。\n後來那場暴風雨，把東岸的林子整片吹倒在水裡。人們說湖病了，開始在河口築堤。」',
  xp:1500,coins:600,unlock:'倒木區（Lv 5）'},
 {id:'c3',spot:'wood',name:'第三章　暴風雨之後',open:{after:'c2',lv:5},
  intro:'倒木區是那場暴風雨留下的傷口。枯樹橫躺在水裡，成了大魚躲藏的地方。',
  tasks:[{t:'catch',zone:'wood',sp:'channel',n:1,txt:'在倒木區釣到一尾斑點叉尾鮰'},{t:'catch',rain:1,n:3,txt:'下雨天釣到 3 尾魚（可在設定切換天氣）'},{t:'catch',rar:1,n:3,txt:'釣到稀有以上的魚 3 尾'}],
  page:'手記第三頁\n「堤防築好以後，海水不再進來，湖心那條大鱷雀鱔變得越來越兇。\n我在牠肚子裡找到過一張畫在魚皮上的圖——湖的西邊，有個只在月光下才看得見的灣。\n冬天我要去上游看看，河水是從哪裡來的。」',
  xp:3000,coins:1250,unlock:'深水中央（Lv 8）'},
 {id:'ice',spot:'ice',name:'第五章　冰下的歌聲',open:{after:'c4',lv:10},
  intro:'湖心的手記斷在一句「她在等一條回海的路」。剩下的答案，老漁人帶去了上游——他最後一個冬天，在冰湖上度過。',
  tasks:[{t:'catch',loc:'ice',n:3,txt:'在冰湖釣到 3 尾魚'},{t:'catch',sp:'trout',n:1,txt:'釣到一尾虹鱒'},{t:'catch',sp:'char',n:1,txt:'釣到一尾北極紅點鮭（老漁人說牠只在最冷的水裡）'}],
  page:'手記・冰湖（最後一個冬天）\n「冰洞裡傳上來歌聲。冰底下的水是活的，一路流向湖，再從灣底的石縫流進海——那就是霜汐回家的路。\n我老了，划不動了。你帶著這盞提燈，在月圓的晚上去灣裡找她。她會認得這盞燈。」',
  xp:3500,coins:1500,baits:{moon:3},unlock:'月光灣（並得到老漁人的提燈與月光餌 ×3）'},
 {id:'c4',spot:'deep',name:'第四章　湖心的秘密',open:{after:'c3',lv:8},
  intro:'深水中央沒有遮蔽，風浪最大，也最安靜。老漁人說，這裡住著湖的主人。',
  tasks:[{t:'catch',zone:'deep',rar:1,n:3,txt:'在深水中央釣到稀有以上的魚 3 尾'},{t:'catch',loc:'lake',per:'night',n:3,txt:'在湖上夜晚釣到 3 尾魚'},{t:'catch',sp:'gar',n:1,txt:'釣到一尾鱷雀鱔'}],
  page:'手記第四頁\n「月亮很圓的晚上，我照著魚皮上的圖划過去。灣裡的水是銀色的，岩石上坐著一個人——\n不，是一條人魚。她說她叫霜汐，在等一條回海的路。我答應她，每個滿月都提燈來陪她。」',
  xp:5000,coins:2000,unlock:'冰湖（Lv 10）'},
 {id:'c5',spot:'moon',name:'第六章　月潮',open:{after:'ice'},
  intro:'月光灣只在夜裡發光。霜汐還在這裡，等著那個提燈的人。\n提示：晚上（約 19:48～04:48）划獨木舟到月光灣釣魚，有機會在魚肚裡找到月鱗；月亮越圓，找到的機會越高。',
  tasks:[{t:'moon',n:1,txt:'集滿 7 片月鱗，聽完霜汐的故事'}],
  page:'手記第五頁\n「我老了，提不動燈了。霜汐說，等堤防打開、月潮回來，她就能回家。\n可是河口外的海不平靜——深海裡有什麼東西，從堤防築起那年就一直在發怒。\n我的舊漁船還停在河口的船塢裡。修好它，替我出海看看吧。」\n\n——霜汐游進水道前回頭說：「湖裡還有一個人在等燈。」',
  xp:8000,coins:3000,unlock:'近海礁岩（需修復老漁人的漁船，在 🗺️ 釣點清單）'},
 {id:'lantern',spot:'lily',hidden:1,name:'隱藏章節　湖裡還有人等燈',open:{after:'c5'},
  intro:'霜汐走之前回頭說了一句：「湖裡還有一個人在等燈。」她沒說是誰。浮萍灣的夜晚，好像有什麼在看你。',
  tasks:[{t:'item',id:'hairpin',n:1,txt:'夜裡在浮萍灣釣起一件遺物'},{t:'meet',n:3,txt:'在夜裡遇見「她」3 次'},{t:'scene',id:'lantern',n:1,txt:'滿月的夜晚（或掛上月光餌），提著老漁人的燈到浮萍灣——前兩項完成後，夜裡在湖上，燈會自動提在你手邊'}],
  page:'手記・最後一頁（夾在封底）\n「秋月，三十年前那個雨夜，妳提著燈在浮萍灣等我，我卻遲了一步。\n我每個滿月提燈去灣裡，不是為了霜汐，是想讓妳看見燈，知道回家的路。\n如果有人替我把燈提到妳面前——秋月，妳可以走了。爸爸不怪妳，妳也別怪自己。」',
  title:'守燈人',xp:6000,coins:3000,unlock:'稱號「守燈人」；她不會再嚇你，偶爾會在遠處安靜地看著燈'},
 {id:'c6',spot:'reef',name:'第七章　河口之外',open:{after:'c5',yacht:1},
  intro:'第一次把船開出河口。霜汐回到了大海，海卻變得不安：魚群躁動，鯊魚出現得比以前頻繁。',
  tasks:[{t:'catch',zone:'reef',sp:'amber',n:1,txt:'在近海礁岩釣到一尾紅甘'},{t:'catch',sp:'grouper',n:1,txt:'釣到一尾石斑'},{t:'scene',id:'dolphin',n:1,txt:'拍下一次海豚群（白天出海，海豚出現時按 📷）'}],
  page:'手記最後幾頁（字跡很淡）\n「滄淵守著深藍的海溝。他以為是人類偷走了月潮。\n只有親手證明人與海可以共處，月潮才會回來。這件事，我沒能做到。」',
  xp:12000,coins:4500,unlock:'遠洋深藍（Lv 18）'},
 {id:'c7',spot:'blue',name:'終章　深淵之王',open:{after:'c6',lv:18},
  intro:'遠洋深藍，海水深得發黑。這裡是滄淵的領域，也是老漁人一輩子沒能抵達的地方。',
  tasks:[{t:'catch',sp:'marlin',n:1,txt:'釣到一尾旗魚'},{t:'catch',sp:'sail',n:1,txt:'釣到一尾雨傘旗魚'},{t:'boss',id:'king',n:1,txt:'接受大師挑戰，擊敗滄淵（Lv 24，⭐ 面板）'}],
  page:'終章\n滄淵沉回深淵前，看了你很久。那天晚上，河口的堤防在大潮中自己裂開了一道縫，月光順著水流進湖裡。\n你回到碼頭，在手記最後一頁寫下：「月潮回來了。換我守著這片湖。」',
  xp:30000,coins:15000,unlock:'全部完成：獲得稱號「守湖人」'},
 {id:'e1',spot:'tide',name:'後日談一　退潮的記號',open:{after:'c7'},
  intro:'月潮回來後的第一個大退潮，蚵仔寮的泥灘上出現一排排用貝殼排成的記號，一路排向河口——像是有人刻意留給你的。',
  tasks:[{t:'catch',zone:'tide',sp:'hardclam',n:5,txt:'退潮時到蚵仔寮挖到 5 個文蛤'},{t:'catch',zone:'tide',sp:'razor',n:2,txt:'在蚵仔寮挖到 2 支竹蟶'},{t:'catch',zone:'tide',sp:'hermit',n:1,txt:'抓到一隻寄居蟹（牠背的殼上有月光一樣的花紋）'}],
  page:'手記・後日談（新寫的字）\n「寄居蟹背的那顆殼，內側刻著一行小字：『謝謝你替我們守住湖。冰湖底下有一條水道通往大海，我在那頭等你。——霜汐』」',
  xp:8000,coins:3000,unlock:'後日談二：冰下的回聲'},
 {id:'e2',spot:'ice',name:'後日談二　冰下的回聲',open:{after:'e1'},
  intro:'把耳朵貼在冰面上，可以聽見冰層底下有歌聲，很遠，很輕。霜汐說的水道，就在冰湖底下。',
  tasks:[{t:'catch',loc:'ice',sp:'char',n:1,txt:'在冰湖釣到一尾北極紅點鮭'},{t:'catch',loc:'ice',sp:'burbot',per:'night',n:1,txt:'夜裡在冰湖釣到一尾江鱈'},{t:'catch',loc:'ice',sp:'taimen',n:1,txt:'在冰湖釣到一尾哲羅鮭'}],
  page:'手記・後日談\n「江鱈只在最冷的夜裡出來。牠的肚子裡有一片銀色的鱗，比我的手掌還大，在燈下會變顏色。那是霜汐的鱗。水道是真的。」',
  xp:9000,coins:3500,unlock:'後日談三：泥灘上的燈'},
 {id:'e3',spot:'tide',name:'後日談三　泥灘上的燈',open:{after:'e2'},
  intro:'鱗片背面映出一幅模糊的圖：蚵仔寮的泥灘、三盞燈、和一個往海裡指的手勢。要把灘上的小傢伙們都找齊，霜汐才看得見你在哪裡。',
  tasks:[{t:'catch',zone:'tide',sp:'gomphina',n:3,txt:'在蚵仔寮挖到 3 個赤嘴蛤'},{t:'catch',zone:'tide',sp:'mudskip',n:2,txt:'抓到 2 隻彈塗魚'},{t:'catch',zone:'tide',sp:'fiddler',n:2,txt:'抓到 2 隻招潮蟹'}],
  page:'手記・後日談\n「泥灘上的燈亮了三次。最後一次，我看見河口外的浪頭上有一條粉紅色的尾巴，揮了一下，就沉下去了。」',
  xp:10000,coins:4000,unlock:'後日談四：冰湖的月光'},
 {id:'e4',spot:'ice',name:'後日談四　冰湖的月光',open:{after:'e3'},
  intro:'霜汐透過冰層傳話：「水道還結著冰。釣起冰湖裡最古老的那些魚，牠們會把冰撞開。」',
  tasks:[{t:'catch',loc:'ice',sp:'laketrout',n:2,txt:'在冰湖釣到 2 尾湖紅點鮭'},{t:'catch',loc:'ice',sp:'whitefish',n:3,txt:'在冰湖釣到 3 尾白鮭'},{t:'catch',loc:'ice',rar:2,n:3,txt:'在冰湖釣到 3 尾稀有以上的魚'}],
  page:'手記・後日談\n「那天深夜，冰湖中央傳來一聲很長的裂響。第二天早上，冰面下多了一條發著淡藍光的水道，一路通向月光灣。」',
  xp:12000,coins:5000,unlock:'終幕：霜汐的邀請'},
 {id:'e5',spot:'moon',name:'終幕　霜汐的邀請',open:{after:'e4'},reward:'mermaid',title:'海之友',
  intro:'水道通了。霜汐的聲音第一次這麼近：「月亮升起來的時候到月光灣來。我想讓你看看——我在水裡的樣子。」',
  tasks:[{t:'catch',zone:'moon',per:'night',n:3,txt:'夜裡在月光灣釣到 3 尾魚'},{t:'catch',zone:'tide',n:5,txt:'到蚵仔寮再撿 5 個小東西，帶去給她當禮物'},{t:'catch',loc:'ice',per:'night',n:2,txt:'夜裡在冰湖釣到 2 尾魚，替她照亮水道'}],
  page:'終幕　霜汐的回禮\n「她游得那麼自在，像整片海都是她的。游到玻璃一樣的水面前，她停下來，對我揮了揮手。\n我終於明白老漁人為什麼一輩子都在等月潮。」',
  xp:20000,coins:12000,unlock:'稱號「海之友」；霜汐的回禮（可在手記裡重看）'},

/* ===== 遠航篇「海圖殘頁」：老漁人年輕時替標本館畫的那張圖，撕成九角，藏在九個地方。每一角的背面都寫著下一個去處 ===== */
 {id:'s0',vol:1,spot:'dock',name:'遠航篇一　樑上的鐵筒',open:{after:'c1'},
  intro:'福伯修船屋的時候，樑上掉下來一個鐵筒，裡面捲著半張海圖。紙邊有老漁人的字：「剩下的，自己去找。」',
  tasks:[{t:'npc',who:'fu',n:1,txt:'回漁村找福伯，聽他說海圖的事'}],
  page:'海圖殘頁\n「他年輕時跑過遠洋，替標本館畫一張沒人畫完的圖。九個地方，他去了九次，每到一處，就把那一角撕下來藏在那裡。\n福伯問過他為什麼。他說，畫得再準，也比不上自己到過。\n第一角不在海上。湖西北邊的岩岸有個洞，夜裡會發光。」',
  xp:600,coins:500,unlock:'第一條線索'},
 {id:'s1',vol:1,spot:'cave',name:'遠航篇二　會發光的洞',open:{after:'s0',kayak:1},
  intro:'半張海圖的左下角畫著湖，西北邊的岩岸點了一個小點，旁邊寫：「進去以後把燈熄掉。」',
  see:'燈一熄，洞頂整片亮起來，像有人把星星倒扣在水上。',
  tasks:[{t:'see',id:'cave',n:1,txt:'划獨木舟沿湖岸往西北，找到那個會發光的洞'},{t:'tour',id:'cave',n:1,txt:'在洞裡停下來，好好看一圈（環景欣賞）'}],
  page:'海圖第一角\n「鐘乳石一百年長一公分。石縫裡塞著一只玻璃瓶，瓶裡就是第一角。\n背面寫著：『洞裡的水是鹹的。湖和海，底下是通的。\n出海往東，先去看那些從海裡站起來的山。』」',
  xp:2500,coins:1500,unlock:'海圖第一角'},
 {id:'s2',vol:1,spot:'karst',name:'遠航篇三　站起來的山',open:{after:'s1',yacht:1},
  intro:'第一角的背面畫了一排直直的石峰，像一群人站在水裡等船。碼頭往東，出海一公里不到。',
  see:'石峰一根一根從海裡站起來。船開進去，連風都變小了。',
  tasks:[{t:'see',id:'karst',n:1,txt:'出海往東，找到從海裡站起來的山'},{t:'chest',id:'karst',n:1,txt:'在石峰之間打開一個寶箱'}],
  page:'海圖第二角\n「箱底壓著第二角，還有一截麻繩。他在這裡躲過颱風，把船綁在石峰上，綁了三天。\n『風停以後往西南走。有個洞會把海水變成藍色，船要低頭才進得去。』」',
  xp:4000,coins:2500,unlock:'海圖第二角'},
 {id:'s3',vol:1,spot:'grotto',name:'遠航篇四　藍色的房間',open:{after:'s2'},
  intro:'第二角上只有一個圓圈，塗滿藍墨水，墨水滲到紙的另一面。',
  see:'水是亮的，光從底下照上來。說話要小聲，不然整個洞都在跟著講。',
  tasks:[{t:'see',id:'grotto',n:1,txt:'往西南，找到會把海水變藍的洞'},{t:'tour',id:'grotto',n:1,txt:'在洞裡看一圈（環景欣賞）'}],
  page:'海圖第三角\n「洞口的岩壁上有一道舊漆，高度剛好跟我的船一樣。原來他也沒算好浪。\n『再往西，海上有一道門。挑太陽低的時候去，門裡會亮。』」',
  xp:5000,coins:3000,unlock:'海圖第三角'},
 {id:'s4',vol:1,spot:'arch',name:'遠航篇五　海上的門',open:{after:'s3'},
  intro:'第三角畫著一道拱門，門中間空了一塊，寫著「太陽」。',
  see:'那道門比我想的還高。海鳥從門頂飛過去，小得像灰塵。',
  tasks:[{t:'see',id:'arch',n:1,txt:'往西，找到立在海上的門'},{t:'be',id:'arch',per:['dawn','dusk'],n:1,txt:'清晨或黃昏待在拱門旁，看太陽低下來'}],
  page:'海圖第四角\n「陽光從門洞裡照過來，只有幾分鐘。第四角釘在拱門內側，被鹽結成一塊。\n『西北邊有一堆石頭，像人蓋出來的。不是人蓋的，是火燒的。』」',
  xp:6000,coins:3500,unlock:'海圖第四角'},
 {id:'s5',vol:1,spot:'basalt',name:'遠航篇六　火燒的石頭',open:{after:'s4'},
  intro:'第四角上密密麻麻全是六角形，畫的人顯然數到一半就放棄了。',
  see:'六角形，一根挨著一根。真的像有人蓋的。',
  tasks:[{t:'see',id:'basalt',n:1,txt:'往西北，找到像人蓋出來的石柱'},{t:'catch',zone:'basalt',n:2,txt:'在石柱旁釣到 2 尾魚'}],
  page:'海圖第五角\n「第五角塞在兩根石柱中間，要用釣線才勾得出來。他大概也是這樣放進去的。\n『燒出這些石頭的山還活著。我不敢先去，先去看不燒的。往北，帶厚衣服。』」',
  xp:7000,coins:4000,unlock:'海圖第五角'},
 {id:'s6',vol:1,spot:'berg',name:'遠航篇七　天上的顏色',open:{after:'s5'},
  intro:'第五角幾乎是空白的，只在角落寫：「夜裡去。抬頭。」',
  see:'冰在水底下的部分，比露出來的大得多。慢慢開。',
  tasks:[{t:'see',id:'berg',n:1,txt:'一路往北，找到漂著冰山的海'},{t:'be',id:'berg',per:['night'],n:1,txt:'夜裡待在冰山之間，抬頭看天'}],
  page:'海圖第六角\n「光在頭頂上流，冰在底下發藍。第六角凍在一塊浮冰裡，我等它自己化開。\n『看過最冷的，再去看最暖的。一直往南，有一圈海是綠的。』」',
  xp:8000,coins:4500,unlock:'海圖第六角'},
 {id:'s7',vol:1,spot:'atoll',name:'遠航篇八　圓形的海',open:{after:'s6'},
  intro:'第六角畫了一個圓，圓裡面再畫一個更深的圓。旁邊寫：「別把船開到白的地方。」',
  see:'水淺得看得見船的影子貼在沙上。',
  tasks:[{t:'see',id:'atoll',n:1,txt:'往南，找到那一圈綠色的海'},{t:'chest',id:'atoll',n:1,txt:'在環礁附近打開一個寶箱'}],
  page:'海圖第七角\n「沙洲白得刺眼，中間一個看不見底的藍洞。沉船的肋骨還在，船名磨掉了。\n『海龜每年都回來，牠們記得的路比海圖可靠。往西，兩邊的山會愈來愈高。』」',
  xp:9000,coins:5000,unlock:'海圖第七角'},
 {id:'s8',vol:1,spot:'fjord',name:'遠航篇九　喊一個名字',open:{after:'s7'},
  intro:'第七角畫著兩排山，中間夾著一條細細的水。空白處寫了一個字，又塗掉了。',
  see:'引擎聲被兩邊的山彈回來，好像有另一艘船跟著我。',
  tasks:[{t:'see',id:'fjord',n:1,txt:'往西，開進兩座高山夾著的水道'},{t:'tour',id:'fjord',n:1,txt:'在瀑布底下看一圈（環景欣賞）'}],
  page:'海圖第八角\n「九道瀑布一起落下來，說話要用喊的。他在這裡喊過一個名字，岩壁替他喊了三次。\n『剩最後一角。東邊那座山醒著，海底也醒著。聽到船底有聲音，就回頭。』」',
  xp:10000,coins:6000,unlock:'海圖第八角'},
 {id:'s9',vol:1,spot:'volcano',name:'遠航篇十　醒著的山',open:{after:'s8'},
  intro:'第八角的東邊畫著一座冒煙的山。畫到海面就停了，筆尖在那裡戳破了紙。',
  see:'煙比山還高。海水在船邊冒泡，是溫的。',
  tasks:[{t:'see',id:'volcano',n:1,txt:'往東，找到那座還醒著的山'},{t:'anc',at:'volcano',n:1,txt:'在火山外海，親眼看到早就該消失的東西'}],
  page:'海圖第九角\n「岩漿流進海裡，白煙底下有影子飛出來。\n最後一角是空的，只有一行字：\n『這裡我沒畫。那天晚上，有東西從船底下游過去，比船還長。說了也沒有人會信，所以我把筆收起來了。』」',
  xp:12000,coins:8000,unlock:'空白的第九角'},
 {id:'s10',vol:1,spot:'volcano',name:'遠航篇終　沒畫完的那一角',open:{after:'s9'},title:'畫完海圖的人',
  intro:'九個角拼在一起，中間還缺一塊。老漁人把筆收起來的地方，換你去看清楚。',
  tasks:[{t:'scene',id:'mosa',n:1,txt:'在火山外海拍下從船底游過的那個東西'},{t:'npc',who:'fu',need:0,n:1,txt:'把照片和海圖拿給福伯看'}],
  page:'畫完的海圖\n「福伯把照片翻過來，又翻回去，看了很久。\n他說，三十年前那個晚上，老漁人鞋都沒脫就坐在他家門口。他一直以為是喝多了。\n我拿出筆，把那條影子畫在中間。畫得不準，但我到過。」',
  xp:20000,coins:20000,unlock:'稱號「畫完海圖的人」'}
];
/* 帶著故事去找人說話：第一句之後按「接著說」，說完才算 */
const TALK={s0:{who:'fu',i:0,say:'chart'},s10:{who:'fu',i:1,say:'truth'}};   // 台詞在 village-lines.js，和配音同一份
window.VoiceScript?.chapters(CH);
const SPOT_IDS=['dock','lily','wood','deep','moon','reef','blue','ice'];
S.story=S.story||null;
if(!S.story){ // 第一次載入：已經打開的地圖維持開放（沿用舊規則判斷）
  const OLD={dock:1,lily:2,wood:4,deep:6,moon:1,reef:8,blue:12,ice:10}, grand=[];
  SPOT_IDS.forEach(id=>{ if(id==='dock') return; const ok=S.lv>=OLD[id]&&(id!=='moon'||(S.mer&&S.mer.n>=1)); if(ok&&(S.total||0)>0) grand.push(id); });
  S.story={done:[],prog:{},read:[],grand}; }
const st=S.story; st.prog=st.prog||{}; st.done=st.done||[]; st.read=st.read||[]; st.grand=st.grand||[]; st.seen=st.seen||[];
const byId=id=>CH.find(x=>x.id===id), isDone=id=>st.done.indexOf(id)>=0;
function avail(ch){ if(window.__UNLOCK) return true; const o=ch.open; return (!o.after||isDone(o.after))&&(!o.lv||S.lv>=o.lv); }
function why(ch){ const o=ch.open, r=[]; if(o.after&&!isDone(o.after)) r.push('完成「'+byId(o.after).name.replace(/^.*　/,'')+'」'); if(o.lv&&S.lv<o.lv) r.push('Lv '+o.lv); if(o.kayak&&!S.kayak) r.push('獨木舟'); if(o.yacht&&!S.yacht) r.push('漁船'); return r; }
/* 地圖開放：以章節為準；舊存檔已開放的維持開放 */
function lock(i){ if(window.__ASSIST&&window.__ASSIST.active()) return null; if(window.__UNLOCK) return null; const id=SPOT_IDS[i]; if(id==='dock'||st.grand.indexOf(id)>=0) return null; const ch=CH.find(x=>x.spot===id); if(!ch) return null;
  const r=why(ch).filter(x=>x!=='獨木舟'&&x!=='漁船'); return r.length?'需要：'+r.join('、'):null; }
function active(){ return CH.filter(ch=>!isDone(ch.id)&&avail(ch)); }
function prog(ch){ let p=st.prog[ch.id]; if(!Array.isArray(p)) p=[]; if(p.length!==ch.tasks.length) p=ch.tasks.map((t,i)=>Math.min(t.n,+p[i]||0)); return st.prog[ch.id]=p; }
function bump(match){ let changed=false;
  for(const ch of active()){ const p=prog(ch); ch.tasks.forEach((t,i)=>{ if(p[i]>=t.n) return; const d=match(t); if(d>0){ p[i]=Math.min(t.n,p[i]+d); changed=true; if(p[i]>=t.n) c.toast('📜 任務完成：'+t.txt,'good',2400); } });
    if(p.every((v,i)=>v>=ch.tasks[i].n)) finish(ch); }
  if(changed){ c.persist(); dot(); } return changed; }
function finish(ch){ if(isDone(ch.id)) return; st.done.push(ch.id); {const n=CH.find(x=>x.open&&x.open.after===ch.id&&!isDone(x.id));st.track=n?n.id:st.track===ch.id?null:st.track;}   /* 剛做完的那條線，下一章自動接著追 */
  c.addXP(ch.xp); S.coins+=ch.coins; if(ch.title){ S.titles=S.titles||[]; if(S.titles.indexOf(ch.title)<0) S.titles.push(ch.title); } if(ch.baits){ S.baits=S.baits||{}; for(const k in ch.baits) S.baits[k]=(S.baits[k]||0)+ch.baits[k]; } c.setCoins(); if(c.syncHUD) c.syncHUD(); c.persist(); dot();
  if(ch.id==='c7'){ S.titles=S.titles||[]; if(S.titles.indexOf('守湖人')<0) S.titles.push('守湖人'); }
  setTimeout(()=>{ if(ch.id==='c7') showEnding(ch); else if(ch.reward==='mermaid'&&window.__mermaidReward) window.__mermaidReward(ch,()=>showPage(ch,true)); else showPage(ch,true); c.Snd&&c.Snd.fanfare&&c.Snd.fanfare(2); c.vib&&c.vib([40,40,120]); },1800); }
/* 舊存檔補記主線（使用者 2026-11-03 同意）：舊版本是依等級直接開放釣點，沒有跑章節，
   打過滄淵（大師挑戰或終章）或已經 Lv 30 以上的舊存檔，主線八章依序標記完成並補發章節獎勵；
   後日談與隱藏章節不補，留給玩家自己跑。只做一次 */
setTimeout(()=>{ try{ if(st.backfill) return; const vet=(st.grand&&st.grand.length>0)&&((S.boss&&S.boss.king)||(S.lv||1)>=30);
  st.backfill=1; if(!vet){ c.persist(); return; } let n=0; ['c1','c2','c3','c4','ice','c5','c6','c7'].forEach(id=>{ const ch=byId(id); if(ch&&!isDone(id)){ /* 安靜補記：只補資料與獎勵，不跳每一章的完成頁與終章動畫 */ st.done.push(ch.id); if(ch.xp&&c.addXP) c.addXP(ch.xp); S.coins+=ch.coins||0; S.titles=S.titles||[]; if(ch.title&&S.titles.indexOf(ch.title)<0) S.titles.push(ch.title); if(ch.baits){ S.baits=S.baits||{}; for(const k in ch.baits) S.baits[k]=(S.baits[k]||0)+ch.baits[k]; } if(id==='c7'&&S.titles.indexOf('守湖人')<0) S.titles.push('守湖人'); n++; } }); if(n){ c.setCoins&&c.setCoins(); if(c.syncHUD) c.syncHUD(); }
  c.persist(); if(n&&c.toast) c.toast(`📖 主線依你的進度補記完成（${n} 章），獎勵已補發。後日談從手記接著玩`,'good',5200); if(typeof dot==='function') dot(); }catch(e){ console.warn('story backfill',e); } },4000);

/* 事件掛鉤 */
function onCatch(fd,ctx){ if(!fd||!fd.sp) return; return bump(t=>{ if(t.t!=='catch') return 0;
  if(t.sp&&fd.sp.id!==t.sp) return 0; if(t.zone&&ctx.zone!==t.zone) return 0; if(t.loc&&ctx.loc!==t.loc) return 0; if(t.per&&ctx.per!==t.per) return 0; if(t.rain&&!ctx.rain) return 0; if(t.rar&&fd.sp.rar<t.rar) return 0; return 1; }); }
const onPerfect=()=>bump(t=>t.t==='perfect'?1:0), onItem=id=>bump(t=>t.t==='item'&&(!t.id||t.id===id)?1:0), onMeet=()=>bump(t=>t.t==='meet'?1:0);
const onScene=id=>bump(t=>t.t==='scene'&&t.id===id?1:0), onBoss=id=>bump(t=>t.t==='boss'&&t.id===id?1:0);
/* 主線正在追的魚：在指定地點（沒指定就任何地方）出現率 ×3；任務完成後恢復 */
function needs(type){ return active().some(ch=>{ const p=prog(ch); return ch.tasks.some((t,i)=>t.t===type&&p[i]<t.n); }); }
function boost(spId,zone){ for(const ch of active()){ const p=prog(ch); for(let i=0;i<ch.tasks.length;i++){ const t=ch.tasks[i]; if(t.t==='catch'&&t.sp===spId&&p[i]<t.n&&(!t.zone||t.zone===zone)) return 3; } } return 1; }
/* ---------- 遠航篇：到了沒、看到了沒 ---------- */
let far=0,sumT=0,sumAt=0;
function voyageTick(){
  const act=active().filter(ch=>ch.vol);if(!act.length||!c.G)return;const s=window.__WON?.near?.(),id=s&&s.dist<GUIDE_NEAR(s.w)&&window.__WON.ready(s)?s.w.id:null,G=c.G,h=((G.hour%24)+24)%24,per=h>=4.8&&h<8.5?'dawn':h<16.5&&h>=8.5?'day':h>=16.5&&h<19.8?'dusk':'night';
  for(const ch of act)ch.tasks.forEach((t,i)=>{if(t.t==='see'&&t.id===id&&prog(ch)[i]<1&&ch.see)setTimeout(()=>c.toast('「'+ch.see+'」','',5600),1400);});
  if(id)bump(t=>(t.t==='see'||t.t==='be'&&t.per.includes(per))&&t.id===id?1:0);
  /* 火山外海：頭一回一定看得到。先是翼龍從煙裡飛出來；要拍滄龍的那一章，待上一陣子牠就會來 */
  const v=s&&s.w.id==='volcano'&&s.dist<520,want=v&&(act.some(ch=>ch.id==='s9'&&prog(ch)[1]<1)?'ptero':act.some(ch=>ch.id==='s10'&&prog(ch)[0]<1)?'mosa':null);
  if(!want){sumT=0;return;}sumT+=2;if(sumT>(want==='mosa'?34:16)&&performance.now()>sumAt&&!window.__ANC?.current){sumAt=performance.now()+9e4;sumT=0;window.__ANC?.summon(want);}void far;
}
const onTour=id=>bump(t=>t.t==='tour'&&t.id===id?1:0),onChest=id=>bump(t=>t.t==='chest'&&t.id===id?1:0),onAncient=id=>bump(t=>t.t==='anc'&&(!t.id||t.id===id)?1:0);
function talkOf(who){for(const ch of active()){const T=TALK[ch.id];if(!T||T.who!==who)continue;const p=prog(ch);if(p[T.i]<1&&ch.tasks.every((t,i)=>i===T.i||p[i]>=t.n))return{lines:window.VillageLines.say[who][T.say],done:()=>bump(t=>t===ch.tasks[T.i]?1:0)};}return null;}
/* 畫面上追的那一件：玩家指定的章節優先，不然照順序 */
function next(){const A=active(),ch=A.find(x=>x.id===st.track)||A[0];if(!ch)return null;const p=prog(ch),i=ch.tasks.findIndex((t,k)=>p[k]<t.n);if(i<0)return null;const t=ch.tasks[i];return{ch:ch.id,task:t,txt:t.txt.replace(/（.*$/,''),have:p[i],n:t.n};}
/* ===== 開場過場：電影黑邊＋旁白逐段淡入，背後是即時的湖面 ===== */
const OPEN=['三年前的冬天，湖邊的老漁人走了。','他把碼頭留給了你——一座歪斜的木碼頭，和一間堆滿釣具的小屋。','整理小屋時，你在漁具箱底找到一本泡過水的手記。','大半頁都被撕走了，封面上只剩一行字：','「給下一個守著這片湖的人。」','湖面起霧了。你拿起他留下的釣竿，走上碼頭。'];
const cin=document.createElement('div'); cin.id='cinBox'; cin.className='hidden'; document.body.appendChild(cin);
const ccss=document.createElement('style'); ccss.textContent=`#cinBox{position:fixed;inset:0;z-index:28;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:0 26px;text-align:center;color:#eef2f6;background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.55) 50%,rgba(0,0,0,.25))}#cinBox.hidden{display:none}
#cinBox:before,#cinBox:after{content:'';position:absolute;left:0;right:0;height:11vh;background:#000;animation:barIn 1.2s ease forwards}#cinBox:before{top:0;transform:translateY(-100%)}#cinBox:after{bottom:0;transform:translateY(100%)}
@keyframes barIn{to{transform:none}}
body.cine>*:not(#cinBox):not(canvas):not(#toast){visibility:hidden!important}
#cinBox p{margin:8px 0;font-size:17px;line-height:1.75;font-family:serif;text-shadow:0 2px 10px #000;opacity:0;animation:cinIn 1.8s ease forwards}#cinBox p.gold{color:#ffe3a3;font-size:19px}
#cinBox .sk{position:absolute;top:calc(11vh + 10px);right:14px;z-index:2;background:rgba(0,0,0,.45);color:#ddd;border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:5px 14px;font-size:13px}
#cinBox .go{opacity:0;animation:cinIn 1s ease forwards;margin-top:20px;padding:10px 30px;border-radius:999px;border:0;background:#ffd56a;color:#2a1a00;font-weight:800;font-size:15px}
#cinBox .ct{font-size:13px;letter-spacing:4px;color:#d9c08a;opacity:0;animation:cinIn 1s ease forwards}#cinBox h2{margin:6px 0 4px;font-size:24px;color:#ffe3a3;opacity:0;animation:cinIn 1.2s ease forwards;font-family:serif}
#cinBox .tn{font-size:13px;color:#c9d2dc;opacity:0;animation:cinIn 1s ease forwards}
#cinBox.film{--bar:clamp(20px,6.5vh,70px);background:linear-gradient(180deg,#02090996,transparent 25%,transparent 50%,#00070898 76%,#020807e8)}
#cinBox.film:before,#cinBox.film:after{height:var(--bar);animation:none;transform:none;background:#030707}
#cinBox.film .filmFade{position:absolute;inset:0;background:#030707;pointer-events:none}
#cinBox.film .sk{top:max(calc(var(--bar) + 8px),env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));min-height:42px;color:#fff7e4;letter-spacing:.1em}
#cinBox .filmTitle{position:absolute;left:max(20px,env(safe-area-inset-left));top:calc(max(var(--bar) + 8px,env(safe-area-inset-top)) + 11px);font:15px/1.3 serif;letter-spacing:.27em;color:#fff4d4;text-shadow:0 1px 5px #000}
#cinBox .filmTitle:before{content:'';display:inline-block;vertical-align:middle;margin-right:.7em;height:1px;width:1.8em;background:#e7c686}
#cinBox .filmSub{position:absolute;bottom:calc(var(--bar) + 11vh);width:min(86vw,34em);font:500 clamp(17px,min(2.4vh,5vw),25px)/1.65 "Kaiti TC","STKaiti","BiauKai",serif;color:#fffaf1;letter-spacing:.06em;text-shadow:0 1px 4px #000,0 0 18px #000;text-wrap:balance}
#cinBox .filmSub{white-space:pre-line}
#cinBox .filmSub.letter{color:#ffe5a5}
#cinBox.film .go{position:absolute;bottom:max(calc(var(--bar) + 1.5vh),env(safe-area-inset-bottom));margin:0;min-height:43px;background:#f3d499}
#cinBox.film .go[hidden]{display:none!important}
@media(max-height:525px){#cinBox .filmSub{bottom:calc(var(--bar) + 55px);font-size:16px;line-height:1.45}}
@media(prefers-reduced-motion:reduce){#cinBox.film .go{opacity:1;animation:none}}
@keyframes cinIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}`; document.head.appendChild(ccss);
let cinOn=false,playing=false,releaseIntro=null;
function showIntro(){
  if(cinOn)return;
  cinOn=true;
  window.SceneSound?.warm('latch','leaf1');
  const dock=c.G?.spot===0&&(!c.G.loc||c.G.loc==='lake');
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const camera=c.W&&c.G?storyCamera(c.W,c.G,dock,reduced):null;
  const stage=camera&&dock?c.W.storyStage?.('intro'):null;
  if(camera&&dock){
    try{releaseIntro=storyJournal(THREE,c.W.scene);}
    catch(error){console.warn('Journal cover unavailable',error);}
    if(stage){const journal=releaseIntro;releaseIntro=()=>{stage.dispose();journal?.();};}
  }
  cin.innerHTML=`<div class="filmFade"></div>
    <button class="sk" data-c="end">略過 ›</button>
    <div class="filmTitle">老漁人的手記</div>
    <div class="filmSub" role="status" aria-live="polite"></div>
    <button class="go" data-c="end" hidden>開始</button>`;
  const sub=cin.querySelector('.filmSub'),fade=cin.querySelector('.filmFade'),go=cin.querySelector('.go');
  const duration=[3.7,5.4,4.55,3.9,3.65,4.6];
  let n=-1,elapsed=0;
  // Keep clauses intact on portrait screens, even when the sentence fits on a desktop.
  function caption(){
    const line=OPEN[n];
    if(!(c.W?.camera?.aspect<.89)||n===4)return line;
    if(n===1)return line.replace(/——|，/g,mark=>mark+'\n');
    if(n===2)return line.replace('找到','找到\n');
    return line.replace(n===5?'。':'，',mark=>mark+'\n');
  }
  let portrait;
  function next(){
    elapsed=0;n++;
    window.AnglerVoice?.say('intro-'+n,'intro',duration[n]);
    window.AnglerVoice?.warm(['intro-'+(n+1),'intro-'+(n+2)]);
    portrait=c.W?.camera?.aspect<.89;
    if(n===2)window.SceneSound?.play('latch',.56,-.24);
    if(n===3)window.SceneSound?.play('leaf',.65,.2);
    sub.textContent=caption();sub.classList.toggle('letter',n===4);
  }
  function tick(dt){
    if(!cinOn||!cin.classList.contains('film'))return;
    elapsed+=Math.max(0,dt);
    if(elapsed>=duration[n]&&n<OPEN.length-1)next();
    window.MoonScore?.sync('intro',n,elapsed);
    if(portrait!==(c.W?.camera?.aspect<.89)){portrait=!portrait;sub.textContent=caption();}
    const left=duration[n]-elapsed,last=n===OPEN.length-1;
    const reveal=Math.min(1,elapsed/.38,last?1:Math.max(0,left/.38));
    fade.style.opacity=reduced?'0':String(1-reveal);
    sub.style.opacity=String(reduced?1:reveal);
    camera?.(n,Math.min(1,elapsed/duration[n]));
    stage?.update(n,elapsed,dt,null,null,Math.min(1,elapsed/duration[n]));
    if(last&&left<2.1&&go.hidden)go.hidden=false;
  }
  cin.classList.add('film');cin.classList.remove('hidden');document.body.classList.add('cine');
  next();c.pan(true,tick);tick(0);
}
function endIntro(){
  if(!cinOn)return;
  cin.classList.add('hidden');cin.classList.remove('film');document.body.classList.remove('cine');
  window.AnglerVoice?.stop('intro');window.MoonScore?.stop();cinOn=false;c.pan(false);releaseIntro?.();releaseIntro=null;
  if(!st.intro){ st.intro=1; c.persist(); }
  cardAt=performance.now()+1200;
}
/* ===== 章節開場卡：新章節開放且玩家空閒時出現一次 ===== */
const placeName=id=>SPOTN[id]||(window.__XPL?.data?.seen?.[id]?(WONDERS.find(w=>w.id===id)||{}).name:'海圖上的記號');
const SPOTN={dock:'木碼頭',lily:'浮萍灣',wood:'倒木區',deep:'深水中央',moon:'月光灣',reef:'近海礁岩',blue:'遠洋深藍',ice:'冰湖'};
function showCard(ch){ cinOn=true;window.AnglerVoice?.say('chapter-'+ch.id,'chapter',0,.54); const i=SPOT_IDS.indexOf(ch.spot), here=c.curSpot&&c.curSpot()===i, lk=lock(i), boat=(ch.open.kayak&&!S.kayak)?'獨木舟':(ch.open.yacht&&!S.yacht)?'漁船':null;
  const act=here&&!ch.vol?'<button class="go" data-c="close" style="animation-delay:2.2s">開始</button>':(!lk&&!boat)?`<button class="go" data-c="go" data-v="${ch.id}" style="animation-delay:2.2s">${ch.vol?(ch.id==='s0'?'去找福伯':'照著線索出發'):'前往'+SPOTN[ch.spot]}</button><br><button class="sk" style="position:static;margin-top:12px;opacity:.8" data-c="close">稍後再去</button>`:`<p class="tn" style="animation-delay:2s">${boat==='漁船'?'先到 🗺️ 釣點清單修復老漁人的漁船':boat?'先到 🗺️ 釣點清單購買'+boat:'尚未開放'}</p><button class="go" data-c="close" style="animation-delay:2.4s">知道了</button>`;
  cin.innerHTML=`<div class="ct" style="animation-delay:.6s">${ch.vol?'遠航篇':ch.side?'支線':ch.hidden?'隱藏章節':'新章節'}</div><h2 style="animation-delay:1s">${ch.name.replace(/^.*　/,'')}</h2><div class="ct" style="animation-delay:1.2s;letter-spacing:1px">${ch.name.split('　')[0]}・${placeName(ch.spot)}</div><p style="animation-delay:1.6s;font-size:15px">${ch.intro.split('\n')[0]}</p><div class="tn" style="animation-delay:2s">${ch.tasks.length} 個任務，詳情在 📜 手記</div>`+act;
  cin.classList.remove('hidden'); document.body.classList.add('cine'); if(st.seen.indexOf(ch.id)<0){ st.seen.push(ch.id); c.persist(); } }
cin.addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if(!b) return; const a=b.dataset.c;
  if(a==='end') endIntro(); else { window.AnglerVoice?.stop('chapter'); cin.classList.add('hidden'); document.body.classList.remove('cine'); cinOn=false; if(c.pan) c.pan(false); cardAt=performance.now()+1500; if(a==='go'){ st.track=b.dataset.v; const ch=byId(b.dataset.v); if(window.__GUIDE) window.__GUIDE.story(ch.id,Math.max(0,ch.tasks.findIndex((t,k)=>prog(ch)[k]<t.n))); else c.goSpot(SPOT_IDS.indexOf(ch.spot)); } } });
let cardAt=performance.now()+3000;   // 用真實時間計時，不受每幀時間差上限影響
function tryCard(){ if(!playing||cinOn||c.practice?.())return;
  if(!st.intro){if(!c.idle||c.idle())showIntro();return;}
  const now=performance.now(); if(now<cardAt) return; cardAt=now+2000;
  if(!box.classList.contains('hidden')||!document.getElementById('endBox').classList.contains('hidden')) return;
  if(c.idle&&!c.idle()) return; const ch=active().find(x=>st.seen.indexOf(x.id)<0); if(ch) showCard(ch); }
let moonClock=0; function tick(dt){ tryCard(); moonClock-=dt; if(moonClock>0) return; moonClock=2; voyageTick(); if(S.moon&&S.moon.done) bump(t=>t.t==='moon'?1:0);bump(t=>t.t==='scene'&&t.id!=='lantern'&&(S.scenes?.[t.id]||0)>0?1:0); }
const sb=document.getElementById('startBtn'); if(sb)sb.addEventListener('click',()=>{playing=true;cardAt=performance.now()+1800;},{once:true});
/* 手記面板 */
const btn=document.createElement('button'); btn.className='chip sm'; btn.id='storyBtn'; btn.setAttribute('aria-label','老漁人的手記'); btn.textContent='📜';
document.getElementById('top3')?.appendChild(btn);
btn.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h15v18H5zM8 3v18M3 6h3M3 12h3M3 18h3M11 8h6M11 12h5"/></svg>'+'手記';
const box=document.createElement('div'); box.id='storyBox'; box.className='hidden'; document.body.appendChild(box);
const css=document.createElement('style'); css.textContent=`
#storyBox{position:fixed;inset:0;z-index:9;background:rgba(4,8,7,.66);display:flex;align-items:flex-end;justify-content:center;padding:calc(env(safe-area-inset-top,0px) + 40px) 10px calc(env(safe-area-inset-bottom,0px) + 10px)}#storyBox.hidden{display:none}
#storyBox .pn{width:100%;max-width:520px;max-height:100%;overflow:auto;background:linear-gradient(180deg,#2a2216,#1a150e);border:1px solid rgba(230,200,140,.35);border-radius:18px;padding:16px 16px 18px;color:#f1e6cc;box-shadow:0 10px 40px rgba(0,0,0,.5)}
#storyBox h3{margin:0 0 4px;font-size:19px;color:#ffe3a3}#storyBox .x{float:right;width:44px;height:44px;margin:-9px -10px 0 0;background:none;border:0;color:#f1e6cc;font-size:22px}
#storyBox .intro{white-space:pre-line;font-size:14px;line-height:1.7;color:#e6d8b8;margin:6px 0 10px}#storyBox .tk{display:flex;gap:8px;align-items:center;padding:8px 10px;margin:6px 0;border-radius:10px;background:rgba(255,255,255,.05);font-size:14px}
#storyBox .tk.ok{color:#9ee6a0}#storyBox .tk b{margin-left:auto;font-variant-numeric:tabular-nums}#storyBox .sec{margin:14px 0 6px;font-size:13px;color:#d9c08a;font-weight:800}
#storyBox .ch{padding:8px 10px;margin:5px 0;border-radius:10px;border:1px solid rgba(230,200,140,.18);font-size:14px;display:flex;justify-content:space-between;gap:8px}#storyBox .ch small{color:#bfae88}#storyBox .ch{align-items:center}#storyBox .ch button{min-height:40px;min-width:60px;background:#ffd56a;color:#2a1a00;border:0;border-radius:12px;padding:3px 12px;font-weight:800;flex:none}
#storyBox .tk button{margin-left:8px;min-height:42px;min-width:62px;padding:4px 14px;border-radius:21px;border:0;background:#ffd56a;color:#2a1a00;font-weight:800;font-size:13.5px;white-space:nowrap;flex:none}#storyBox .sec{display:flex;align-items:center;justify-content:space-between;gap:10px}#storyBox .bx{flex:none;width:17px;height:17px;border-radius:50%;border:1.6px solid #c8a26099;box-sizing:border-box}#storyBox .ok .bx{border-color:#8fdc93;background:#8fdc93 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23172a18' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12.500 4.800 4.700L19 7.500'/%3E%3C/svg%3E") center/13px no-repeat}#storyBox .pin{min-height:40px;padding:3px 14px;border-radius:20px;border:1px solid #c8a26066;background:transparent;color:#e8cf98;font-size:12.5px}#storyBox .pin.on{border-color:#ffd56a;color:#ffd56a}
#storyBox .reels{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#storyBox .reels button{min-height:40px;padding:7px 12px;border-radius:10px;border:1px solid #c8a26066;text-align:left;font-size:14px;background:linear-gradient(135deg,#453523,#302414);color:#ffe2ad}
#storyBox .reels button:active{background:#60452a}
#storyBox .page{white-space:pre-line;font-size:15px;line-height:1.85;padding:14px;border-radius:12px;background:#efe2c4;color:#3a2b14;font-family:serif;box-shadow:inset 0 0 30px rgba(120,80,30,.25)}#storyBox .rw{margin-top:10px;font-size:13px;color:#ffe3a3}`;
document.head.appendChild(css);
function render(){ const act=active(); let h='<div class="pn"><button class="x" data-s="close">✕</button><h3>📜 老漁人的手記</h3>';
  if(st.intro){
    window.AnglerVoice?.warm(['intro-0','intro-1']);
    h+='<div class="reels"><button data-s="intro">▶ 重看序幕</button>';
    if(isDone('c7'))h+='<button data-s="tide">▶ 月潮</button>';
    if(isDone('e5'))h+='<button data-s="invite">▶ 霜汐的邀請</button>';
    h+='</div>';
  }
  if(!act.length&&isDone('e5')) h+='<div class="intro">所有章節和後日談都完成了。霜汐常常在月光灣的水道口等你。</div>'; else if(!act.length&&isDone('c7')) h+='<div class="intro">所有章節都完成了。月潮回到了湖裡，你成了守湖人。</div>';
  for(const ch of act){ const p=prog(ch); h+=`<div class="sec">${ch.vol?'遠航篇・海圖殘頁':ch.side?'支線':ch.hidden?'隱藏章節':'目前章節'}${act.length>1?`<button class="pin${next()?.ch===ch.id?' on':''}" data-s="track" data-v="${ch.id}">${next()?.ch===ch.id?'追蹤中':'改追這章'}</button>`:''}</div><h3 style="font-size:17px">${ch.name}</h3><div class="intro">${ch.intro}</div>`;
    h+=ch.tasks.map((t,i)=>`<div class="tk${p[i]>=t.n?' ok':''}"><i class="bx"></i><span>${t.txt}</span><b>${Math.min(p[i],t.n)}/${t.n}</b>${p[i]>=t.n?'':`<button data-s="goto" data-v="${ch.id}:${i}">前往</button>`}</div>`).join('');
    h+=`<div class="rw">完成獎勵：經驗 ${ch.xp.toLocaleString()}、金幣 ${ch.coins.toLocaleString()}，開放 ${ch.unlock}</div>`; }
  const nxt=CH.filter(ch=>!isDone(ch.id)&&!avail(ch));
  if(nxt.length){ h+='<div class="sec">尚未開放</div>'+nxt.map(ch=>`<div class="ch"><span>🔒 ${ch.name}</span><small>需要：${why(ch).join('、')}</small></div>`).join(''); }
  const dn=CH.filter(ch=>isDone(ch.id)); if(dn.length) h+='<div class="sec">已收集的手記</div>'+dn.map(ch=>`<div class="ch"><span>📖 ${ch.name}</span><button data-s="read" data-v="${ch.id}">閱讀</button></div>`).join('');
  box.innerHTML=h+'</div>'; }
/* 終章結局：全螢幕，文字逐段淡入 */
const END=['滄淵沉回了深淵。','那一夜大潮，河口的堤防在浪裡裂開一道縫。','月光順著海水流進河口，流過倒木、流過浮萍，一路回到碼頭前。','霜汐在浪頭上回頭看了你一眼，然後游向大海。','你翻開手記最後一頁，在老漁人的字跡下面寫——','「月潮回來了。換我守著這片湖。」'];
const ed=document.createElement('div'); ed.id='endBox'; ed.className='hidden'; document.body.appendChild(ed);
const ecss=document.createElement('style'); ecss.textContent=`#endBox{position:fixed;inset:0;z-index:27;background:radial-gradient(ellipse at 50% 30%,#1b2c4a,#05080f 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px 26px;text-align:center;color:#e9f0ff}#endBox.hidden{display:none}
#endBox p{margin:9px 0;font-size:17px;line-height:1.7;font-family:serif;opacity:0;animation:endIn 1.6s ease forwards}#endBox p.last{font-size:20px;color:#ffe3a3;margin-top:18px}
#endBox .tt{opacity:0;animation:endIn 1.4s ease forwards;margin-top:26px;font-size:15px;color:#ffd56a}#endBox button{opacity:0;animation:endIn 1s ease forwards;margin-top:22px;padding:10px 26px;border-radius:999px;border:0;background:#ffd56a;color:#2a1a00;font-weight:800;font-size:15px}
#endBox#endBox#endBox{visibility:visible!important}
@keyframes endIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`; document.head.appendChild(ecss);
// 終章結局：播放結局動畫〈月潮〉（z.js）；播完或略過後顯示稱號與獎勵。沒有 3D 結局可播時才退回逐段文字
function showEnding(ch){ st.ending=1; if(st.read.indexOf(ch.id)<0) st.read.push(ch.id); c.persist(); dot();
  const reward=()=>{ ed.innerHTML=`<p class="last" style="animation-delay:.2s">「月潮回來了。換我守著這片湖。」</p><div class="tt" style="animation-delay:1s">🏆 獲得稱號「守湖人」<br><small>經驗 ${ch.xp.toLocaleString()}・金幣 ${ch.coins.toLocaleString()}</small><br><small style="opacity:.75">之後的滿月夜，湖面會亮起月潮；碼頭盡頭留著老漁人的椅子和燈。<br>想再看一次結局：📖 手記 →「終章」→ 閱讀</small></div><button data-e="ok" style="animation-delay:2s">回到碼頭</button>`; ed.classList.remove('hidden'); };
  if(window.__playEnding){ try{ window.__playEnding(reward); return; }catch(e){ console.warn('ending',e); } }
  const step=2.4; ed.innerHTML=END.map((t,i)=>`<p class="${i===END.length-1?'last':''}" style="animation-delay:${(i*step).toFixed(1)}s">${t}</p>`).join('')+`<button data-e="ok" style="animation-delay:${(END.length*step+1).toFixed(1)}s">回到碼頭</button>`; ed.classList.remove('hidden'); }
ed.addEventListener('click',e=>{ if(e.target.closest('[data-e=ok]')) ed.classList.add('hidden'); });
function showPage(ch,isNew){ window.SceneSound?.play('leaf'); box.innerHTML=`<div class="pn"><button class="x" data-s="back">✕</button><h3>${isNew?'📖 找回了一頁手記':'📖 '+ch.name}</h3>${window.AnglerVoice?.button('page-'+ch.id)||''}<div class="page">${ch.page}</div>${isNew?`<div class="rw">獲得經驗 ${ch.xp.toLocaleString()}、金幣 ${ch.coins.toLocaleString()}<br>開放：${ch.unlock}</div>`:''}</div>`;
  box.classList.remove('hidden'); if(st.read.indexOf(ch.id)<0){ st.read.push(ch.id); c.persist(); } dot(); }
box.addEventListener('click',e=>{ const b=e.target.closest('[data-s]');
  if(b||e.target===box)window.AnglerVoice?.stop('page'); if(!b){ if(e.target===box) box.classList.add('hidden'); return; }
  const a=b.dataset.s;
  if(a==='track'){st.track=b.dataset.v;c.persist();render();return;}
  if(a==='goto'){const [id,i]=b.dataset.v.split(':');st.track=id;c.persist();box.classList.add('hidden');window.__GUIDE?.story(id,+i);return;}
  if(a==='back')window.SceneSound?.play('leaf');
  if(a==='close')window.SceneSound?.play('shut');
  if(['intro','tide','invite'].includes(a)){
    if(!st.intro||cinOn||window.__END?.busy()||(a==='tide'&&!isDone('c7'))||(a==='invite'&&!isDone('e5')))return;
    box.classList.add('hidden');
    if(c.idle&&!c.idle()){box.classList.remove('hidden');c.toast?.('先停船、收好釣竿，再重看劇情。');return;}
    if(a==='intro')showIntro();
    if(a==='tide')window.__playEnding();
    if(a==='invite')window.__playMermaidInvite();
    return;
  }
  if(a==='close') box.classList.add('hidden'); else if(a==='back') render(); else if(a==='read'){ const ch=byId(b.dataset.v); if(ch.id==='c7'){ box.classList.add('hidden'); showEnding(ch); } else if(ch.reward==='mermaid'&&window.__mermaidReward){ box.classList.add('hidden'); window.__mermaidReward(ch,null,true); } else showPage(ch,false); } });
btn.addEventListener('click',()=>{ window.SceneSound?.play('journal');window.SceneSound?.warm('leaf1','leaf2','leaf3','shut');render(); box.classList.remove('hidden'); });
function dot(){ btn.classList.toggle('dotn',st.done.some(id=>st.read.indexOf(id)<0)||active().some(ch=>!st.prog[ch.id])); }
dot();
function freePage(t,h){ window.SceneSound?.play('leaf');box.innerHTML=`<div class="pn"><button class="x" data-s="close">✕</button><h3>📖 ${t}</h3><div class="page">${h}</div></div>`; box.classList.remove('hidden'); }
return {next,task:(id,i)=>byId(id)?.tasks[i],talkOf,onTour,onChest,onAncient,progOf:id=>{ const ch=byId(id); return ch?prog(ch).slice():null; },isActive:id=>active().some(ch=>ch.id===id),page:freePage,intro:showIntro,needs,boost,onMeet,wants:id=>active().some(ch=>ch.tasks.some((t,i)=>t.t==='item'&&t.id===id&&prog(ch)[i]<t.n)),showEnding:()=>showEnding(byId('c7')),lock,onCatch,onPerfect,onItem,onScene,onBoss,tick,done:isDone};
}
