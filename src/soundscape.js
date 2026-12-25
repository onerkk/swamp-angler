/* ===== 世界裡該有什麼聲音 =====
   每 .1 秒看一次「人在哪、四周有什麼」，把聲音放到真正發出它的東西上：
   浪拍在最近的岩壁、瀑布在落水點、海鷗跟著畫面上那隻鳥、水滴在洞頂正下方、引擎在船尾。
   發聲、方向、回音都交給 spatial-sound.js。 */
(function(){
'use strict';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const RAYS=24,FAR=320;
/* 各種岸壁被浪打到的聲音：[音檔, 音量, 多平靜時還聽得到] */
const COAST={cave:['slap',.09,.8],grotto:['slap',.24,.8],chalk:['surf',.55,.5],lime:['slap',.42,.65],basalt:['surf',.55,.5],gneiss:['slap',.32,.65],ice:['slap',.38,.65],lava:['surf',.52,.5],sand:['pebble',.50,.75],lake:['lapping',.17,.7],reef:['surf',.50,.5]};
/* 各地的鳥獸：[音檔, 音量, 正常大小的距離, 最短間隔, 最長間隔, 離人多近, 多遠, 高度, 時段] 時段 d白天 w晨昏 n夜 */
const LIFE={
  /* 湖面平靜、岸在一百多公尺外：聲音貼著水面傳得遠，「正常大小」的距離給得比陸地上大 */
  lake:[['song',.34,42,5,15,14,190,7,'wd'],['song',.30,42,8,24,20,230,9,'wd'],['cuckoo',.26,60,26,70,90,300,12,'wd'],['dove',.20,42,24,60,18,190,8,'wd'],['yaffle',.24,60,45,110,30,260,10,'d'],['heron',.26,46,80,190,30,200,2,'w'],
        ['owl',.25,60,18,50,20,260,9,'n'],['bullfrog',.32,34,8,24,8,190,.2,'n'],['bullfrog',.26,34,14,36,12,230,.2,'nw']],
  karst:[['gibbon',.26,40,45,120,90,230,45,'w'],['song',.24,18,9,26,35,100,24,'wd'],['dove',.18,20,16,48,30,90,20,'wd'],['yaffle',.16,24,60,140,60,140,26,'d'],['owl',.24,26,26,70,60,150,26,'n']],
  fjord:[['eagle',.24,34,60,150,90,220,70,'d'],['song',.18,18,16,45,40,110,14,'wd'],['owl',.20,26,40,95,70,150,20,'n']],
  cave:[['dove',.14,16,30,80,20,60,10,'wd'],['song',.16,16,16,44,35,90,14,'wd'],['owl',.2,24,30,80,50,120,14,'n']],
  atoll:[['gull',.20,16,12,34,25,90,9,'wd'],['heron',.16,18,60,150,40,100,1,'w']],
  ice:[['iceboom',.62,60,11,34,60,260,0,'dwn'],['iceboom',.40,60,20,60,150,420,0,'dwn'],['icecrack',.24,9,16,48,6,30,0,'dwn'],['owl',.13,28,70,180,120,220,12,'n']]
};
/* 四周有多空：從 (x,z) 往 24 個方向走，直到撞上岩壁或岸邊。sd(x,z) 是離岸距離，負的就是陸地 */
function probe(x,z,sd,out,n=RAYS,far=FAR){
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,sx=Math.sin(a),sz=-Math.cos(a);let d=0;
    for(let k=0;k<40&&d<far;k++){const v=sd(x+sx*d,z+sz*d);if(v<.35)break;d+=Math.max(.8,Math.min(v*.92,k<10?9:16));}
    out[i]=Math.min(far,d);}
  return out;
}
/* 最近的幾面壁：彼此至少隔 75 度，才會左右各有一處浪 */
function walls(rays,max=3,reach=70){
  const n=rays.length,order=[...rays.keys()].sort((a,b)=>rays[a]-rays[b]),out=[];
  for(const i of order){if(rays[i]>=reach||out.length>=max)break;if(out.every(j=>{const g=Math.abs(i-j);return Math.min(g,n-g)/n*360>=75;}))out.push(i);}
  return out;
}
/* 兩點之間被岩壁擋掉多少（0～1） */
function blocked(ax,az,bx,bz,sd){
  const d=Math.hypot(bx-ax,bz-az),n=Math.min(14,Math.ceil(d/4));let hit=0;for(let i=1;i<n;i++){const k=i/n;if(k*d>d-3)break;if(sd(ax+(bx-ax)*k,az+(bz-az)*k)<-.5)hit++;}
  return clamp(hit*4/14,0,1);
}
function create(c){
  const {SP,W,WON,G}=c,rnd=c.random||Math.random,rand=(a,b)=>a+rnd()*(b-a);
  const rays=new Float32Array(RAYS).fill(FAR),coast=[],perch=[];
  let next=0,scan=0,t=0,place='',home={x:0,z:0},eng={on:false,spd:0,thr:0,k:0,rpm:0},dripAt=0,creakAt=0,batAt=null,whaleAt=0,gullAt=0,penguinAt=0,iceAt=0,calveAt=0,roll=0,rocked=0,live=false,sprayAt=0;
  const eye={x:0,y:0,z:0},at0={x:0,z:0};   // at0：環境以這裡為中心——平常是船，飛行環景時是鏡頭
  /* 碼頭後面那塊陸地（小屋、樹林）離人最近，鳥叫蟲鳴主要從那邊來 */
  const cove=(x,z)=>{const q=c.cove?.();return q&&x>-42&&x<44&&z>-17&&z<66?(q.shoreZ(x)-z)*.7:99;};
  const lakeSd=(x,z)=>Math.min(W.shoreR(Math.atan2(x,-z))-Math.hypot(x,z),cove(x,z));
  const sd=(x,z)=>{const v=WON.sd(x,z);return G.loc==='lake'?(WON.siteAt(x,z)?Math.max(v,lakeSd(x,z)):lakeSd(x,z)):v;};
  const REEF=[[-7,-14,3.4],[5,-21,4],[-11,-29,3.2],[11,-36,4.4]];
  const spotId=()=>c.spot()?.id;
  const allSd=(x,z)=>{let v=sd(x,z);if(spotId()==='reef')for(const q of REEF)v=Math.min(v,Math.hypot(x-q[0],z-q[1])-q[2]);return v;};
  /* 時段：d 白天 w 晨昏 n 夜 */
  const part=()=>{const p=c.period();return p==='day'?'d':p==='night'?'n':'w';};
  function seed(kind){
    perch.length=0;home={x:at0.x,z:at0.z};
    for(const l of LIFE[kind]||[]){const p={l,at:t+rand(1,l[4]*.6)};settle(p,kind);perch.push(p);}
  }
  /* 替一隻動物找位置：樹上的在岸邊，蛙在水邊，冰裂在冰面任何地方 */
  function settle(p,kind){
    const [id,,,,,lo,hi,h]=p.l;let best=null;
    for(let k=0;k<14;k++){const a=rand(0,Math.PI*2),sx=Math.sin(a),sz=-Math.cos(a);let d=rand(lo,hi);
      if(kind!=='ice'&&id!=='gull'){let s=0;for(let i=0;i<30&&s<hi;i++){const v=allSd(at0.x+sx*s,at0.z+sz*s);if(v<.4)break;s+=Math.max(1.5,v*.9);}
        if(s>=hi)continue;d=clamp(s+(id==='bullfrog'?-.8:rand(2,14)),3,hi);if(d<lo&&k<10)continue;}
      best={x:at0.x+sx*d,z:at0.z+sz*d,y:h*rand(.7,1.3)};break;}
    p.pos=best;p.stay=Math.floor(rand(2,6));
  }
  function animals(kind,part,quiet){
    if(kind!==place||Math.hypot(at0.x-home.x,at0.z-home.z)>90){place=kind;seed(kind);}
    for(const p of perch){if(t<p.at)continue;const l=p.l;p.at=t+rand(l[3],l[4]);
      if(!l[8].includes(part)||quiet||!p.pos){settle(p,kind);continue;}
      if(!SP.shot(l[0],{x:p.pos.x,y:p.pos.y,z:p.pos.z,gain:l[1],ref:l[2],max:Math.max(260,l[6]*1.6),echo:.8})){p.at=t+3;continue;}   // 還在下載：三秒後再叫
      if(--p.stay<=0)settle(p,kind);}
  }
  /* 浪打岸壁：找最近的三面，各放一個聲源，位置慢慢跟著走，不會跳 */
  function shoreline(kind,wave,cave){
    const [id,level,calm]=COAST[kind]||COAST.lime,pick=walls(rays,3,kind==='lake'?55:130),used=new Set();
    for(const i of pick){const a=i/RAYS*Math.PI*2,x=at0.x+Math.sin(a)*rays[i],z=at0.z-Math.cos(a)*rays[i];
      let q=null,bd=26;for(const s of coast)if(!used.has(s)){const d=Math.hypot(s.x-x,s.z-z);if(d<bd){bd=d;q=s;}}
      if(!q){q=coast.find(s=>!s.on&&!used.has(s));if(!q){if(coast.length>=5)continue;q={key:'coast'+coast.length};coast.push(q);}q.x=x;q.z=z;}
      used.add(q);q.on=true;q.tx=x;q.tz=z;}
    for(const s of coast){s.on=used.has(s);if(!s.on)continue;s.x+=(s.tx-s.x)*.12;s.z+=(s.tz-s.z)*.12;
      SP.loop(s.key,id,{x:s.x,y:.2,z:s.z,gain:level*(calm+(1-calm)*wave)*(cave?1.15:1),ref:kind==='lake'?6:13,max:kind==='lake'?80:220,echo:cave?.7:.3});}
  }
  function hullSounds(boat,wave,v){
    if(!boat)return;const h=G.head,fx=-Math.sin(h),fz=-Math.cos(h),b=G.base,yacht=boat==='yacht',calm=1-sstep(2.5,8,v);
    // 水拍船殼：船舷下方，浪越大越明顯；開快了換成破浪聲
    SP.loop('hull','hull',{x:b.x+fz*(yacht?-1.3:-.5),y:.1,z:b.z-fx*(yacht?-1.3:-.5),gain:(yacht?.24:.17)*(.45+.9*wave)*(.25+.75*calm)*(eng.on?.6:1),ref:2.2,echo:.25});
    const k=yacht?sstep(1.6,13,v):sstep(1,4,v)*.35;if(k>.01)SP.loop('wake','falls',{x:b.x+fx*(yacht?1.8:1),y:.1,z:b.z+fz*(yacht?1.8:1),gain:.42*k,ref:5,rate:.82+.34*k,echo:.3});
    // 船身吱嘎：搖晃方向改變時才響
    const now=W.swell(b.x+1.2,b.z,t)-W.swell(b.x-1.2,b.z,t);if(roll*now<0)rocked++;roll=now||roll;
    if(rocked>2&&t>creakAt){rocked=0;creakAt=t+rand(yacht?14:9,yacht?40:26);const s=rnd()<.5?-1:1;SP.shot('groan',{x:b.x+fz*s*.8+fx*rand(-1,1.4),y:.4,z:b.z-fx*s*.8+fz*rand(-1,1.4),gain:(yacht?.05:.085)*(.5+wave),ref:2,rate:rand(.9,1.35),echo:.4});}
  }
  /* 引擎：怠速、巡航、全速三段錄音依轉速等功率交疊，聲源在船尾 */
  function motor(){
    const want=eng.on?1:0;eng.k+=(want-eng.k)*.22;if(eng.k<.02){eng.rpm=0;return;}
    const target=.10+.90*Math.max(eng.spd,eng.thr*.62);eng.rpm+=((eng.on?target:.06)-eng.rpm)*.13;const r=eng.rpm,b=G.base,h=G.head,x=b.x+Math.sin(h)*2.6,z=b.z+Math.cos(h)*2.6;
    const a=Math.cos(sstep(.16,.44,r)*Math.PI/2),f=Math.sin(sstep(.52,.88,r)*Math.PI/2),m=Math.sqrt(Math.max(0,1-a*a-f*f)),o={x,y:.4,z,ref:7,echo:.45,tc:.22};
    SP.loop('e0','idle',{...o,gain:.19*a*eng.k,rate:.84+.75*r});SP.loop('e1','cruise',{...o,gain:.25*m*eng.k,rate:.72+.62*r});SP.loop('e2','full',{...o,gain:.36*f*eng.k,rate:.62+.42*r});
  }
  function cavern(kind,sky,shade){
    const deep=clamp(1-sky*1.6,0,1);if(deep<=.02)return;const b=at0;
    SP.loop('tone',kind==='cave'?'cave':'seacave',{flat:1,gain:(kind==='cave'?.24:.22)*deep});
    if(t>dripAt){dripAt=t+rand(.18,1.25)/(.4+deep);for(let k=0;k<6;k++){const a=rand(0,6.283),r=rand(3,26),x=b.x+Math.sin(a)*r,z=b.z+Math.cos(a)*r;if(WON.ceiling(x,z)>50||WON.sd(x,z)<-2)continue;SP.shot('w_drop',{x,y:.1,z,gain:.24*rand(.4,1.1),ref:5,vary:.34,echo:1.3});break;}}
    if(kind==='cave'&&shade<.55){   // 蝙蝠：掛在前方洞頂的一群，走過去才聽得清楚
      if(!batAt||Math.hypot(batAt.x-b.x,batAt.z-b.z)>75){batAt=null;for(let k=0;k<20&&!batAt;k++){const a=rand(0,6.283),r=rand(18,42),x=b.x+Math.sin(a)*r,z=b.z+Math.cos(a)*r,h=WON.ceiling(x,z);if(h>5&&h<40&&WON.openSky(x,z)<.12)batAt={x,z,y:h-1};}}
      if(batAt)SP.loop('bats','bats',{...batAt,gain:.09,ref:8,max:70,echo:1});
    }
  }
  function waterfalls(s){
    const list=(s.falls||[]).map((e,i)=>({i,x:s.w.at[0]+s.dir*e[0],z:s.w.at[1]+s.dir*e[2],w:s.data?.falls?.[i]?.w||3})).map(f=>({...f,d:Math.hypot(f.x-eye.x,f.z-eye.z)})).sort((a,b)=>a.d/a.w-b.d/b.w).slice(0,3);
    for(const f of list)SP.loop('fall'+f.i,f.w>4?'falls':'cascade',{x:f.x,y:3+f.w*.5,z:f.z,gain:.55,ref:15+f.w*4,max:520,echo:.45,rate:clamp(1.18-f.w*.045,.8,1.12)});
  }
  function site(s,kind,wave,wind,part,rain){
    const at=s.w.at,k=sstep(240,40,s.dist),b=at0,id=s.w.id;
    if(s.falls)waterfalls(s);
    if(id==='volcano'&&s.data?.mouths){const m=s.data.mouths,near=[0,1].map(g=>{let best=null;for(let i=g;i<m.length;i+=2){const p=m[i],x=at[0]+s.dir*p[0],z=at[1]+s.dir*p[2],d=Math.hypot(x-eye.x,z-eye.z);if(!best||d<best.d)best={x,z,d};}return best;});
      if(near[0])SP.loop('lava','lava',{x:near[0].x,y:1,z:near[0].z,gain:.62,ref:26,max:420,echo:.3});if(near[1])SP.loop('boil','bubble',{x:near[1].x,y:.4,z:near[1].z,gain:.42,ref:14,max:190,echo:.2,rate:.62});}
    if(id==='berg'){
      SP.loop('field','bergs',{flat:1,gain:.20*k});
      const spots=c.penguins?.();if(spots?.length){if(t>penguinAt||!site.p){penguinAt=t+6;let best=null;for(const p of spots){const x=p[0]+at[0],z=p[2]+at[1],d=Math.hypot(x-b.x,z-b.z);if(!best||d<best.d)best={x,y:p[1]+.5,z,d};}site.p=best;}SP.loop('penguin','w_penguins',{x:site.p.x,y:site.p.y,z:site.p.z,gain:.42,ref:7,max:150,echo:.35});}
      if(t>iceAt){iceAt=t+rand(5,19);const i=Math.floor(rnd()*RAYS);if(rays[i]<FAR){const a=i/RAYS*6.2832,d=rays[i]+rand(1,12);SP.shot(rnd()<.72?'icecrack':'iceboom',{x:b.x+Math.sin(a)*d,y:rand(0,14),z:b.z-Math.cos(a)*d,gain:.34,ref:16,max:260,echo:.9});}}
      if(!calveAt)calveAt=t+rand(20,45);if(t>calveAt&&k>.3){calveAt=t+rand(45,110);const a=rand(0,6.283),d=rand(70,190);SP.shot('w_calve',{x:b.x+Math.sin(a)*d,y:4,z:b.z+Math.cos(a)*d,gain:.85,ref:60,max:500,echo:1.1,vary:.2});}
    }else calveAt=0;
    if(id==='karst'||id==='fjord'||id==='atoll'||id==='cave')SP.loop('leaf',id==='atoll'?'palms':'leaves',{flat:1,gain:(.05+.22*wind)*k*(id==='atoll'?1.35:1)*(1-rain*.4)});
    if(id==='karst'&&part==='d'&&rain<.3){const w=walls(rays,2,120)[0];if(w!=null){const a=w/RAYS*6.2832;SP.loop('cicada','cicada',{x:b.x+Math.sin(a)*(rays[w]+10),y:18,z:b.z-Math.cos(a)*(rays[w]+10),gain:.13,ref:18,max:170,echo:.5,tc:1.2});}}
    if(id==='atoll'){const d=Math.min(...rays);SP.loop('sand','beach',{flat:1,gain:.17*sstep(75,8,d)*(.6+.6*wave)});}
    if((id==='arch'||id==='basalt'||id==='fjord')&&wind>.25)SP.loop('howl','howl',{flat:1,gain:.13*sstep(.25,.9,wind)*k});
  }
  /* 海鷗：叫聲跟著畫面上真正在飛的那一隻 */
  function gulls(list){
    if(t<gullAt)return;gullAt=t+rand(1.8,8.5);if(!list?.length)return;const g=list[Math.floor(rnd()*list.length)],p=g.position||g;SP.shot('gull',{x:p.x,y:p.y,z:p.z,gain:.34,ref:17,max:280,echo:.8,vary:.16});
  }
  function below(sea){   // 水下：槍蝦的劈啪聲不經過悶音濾波（麥克風本來就在水裡）；遠方偶爾有座頭鯨
    if(!sea){SP.loop('under','pond',{flat:1,dry:1,gain:.34});return;}SP.loop('under','reef',{flat:1,dry:1,gain:.30});   // 淡水：池塘底的水下錄音，水草冒氧氣泡、螺刮石頭的細碎聲
    if(!whaleAt)whaleAt=t+rand(5,12);if(t>whaleAt){whaleAt=t+rand(14,40);const a=rand(0,6.283),d=rand(30,90);SP.shot(rnd()<.72?'whale':'whistle',{x:eye.x+Math.sin(a)*d,y:eye.y-6,z:eye.z+Math.cos(a)*d,gain:.42,ref:34,dry:1,vary:.12});}
  }
  function update(dt){
    t+=dt;const cam=W.camera,e=cam.matrixWorld?.elements;if(!e||!SP)return;
    eye.x=e[12];eye.y=e[13];eye.z=e[14];SP.listen(eye.x,eye.y,eye.z,-e[8],-e[9],-e[10],e[4],e[5],e[6]);
    if(t>=next){next=t+.1;step();}
    SP.update();
  }
  function step(){
    const loc=G.loc||'lake',out=G.state!=='home'&&!c.filming?.();live=out;if(!out)return;
    const fly=WON.view;at0.x=fly?fly.x:G.base.x;at0.z=fly?fly.z:G.base.z;
    const sp=c.spot()||{},wx=c.wx(),rain=clamp(wx.r||0,0,1),U=W.U,wind=clamp((U.uWind?.value.z||0),0,1),gust=clamp(c.wind?.()?.s??wind,0,1),p=part(),under=!!c.under();
    const s=loc==='ice'?null:WON.near(),near=s&&s.dist<240?s:null,kind=near&&near.dist<75?near.w.kind:null,sky=loc==='ice'?1:WON.openSky(at0.x,at0.z),cave=sky<.45;
    if(t>=scan){scan=t+.3;if(loc==='ice')rays.fill(150);else if(allSd(at0.x,at0.z)<0)rays.fill(FAR);else probe(at0.x,at0.z,allSd,rays);SP.space({rays,sky});}   // 飛到山頂上空時四周沒有壁
    const v=Math.abs(G.boatV||0),wave=clamp(.18+wind*1.05+(loc==='sea'?.15:0),0,1),boat=sp.yacht?'yacht':sp.kayak?'kayak':null;
    if(under)below(loc==='sea');else whaleAt=0;
    motor();if(loc!=='ice'){hullSounds(boat,wave,v);shoreline(loc==='lake'?(kind==='cave'&&near.dist<8?'cave':'lake'):kind||(spotId()==='reef'?'reef':'lime'),wave,cave);}
    if(cave&&near)cavern(near.w.kind==='cave'?'cave':'sea',sky,WON.shade());
    if(near)site(near,kind,wave,wind,p,rain);
    // 大環境
    if(loc==='sea'){SP.loop('open','sea',{flat:1,gain:(.10+.26*wave)*(.25+.75*sky)*(kind?.6:1)});if(gust>.4)SP.loop('gale','gale',{flat:1,gain:.16*sstep(.4,1,gust)*(.2+.8*sky)});
      gulls(c.gulls?.());if(near?.w.id==='atoll')animals('atoll',p,rain>.5);else if(near&&LIFE[near.w.id]&&near.dist<150)animals(near.w.id,p,rain>.5||cave);
    }else if(loc==='ice'){SP.loop('open','howl',{flat:1,gain:.09+.26*gust});animals('ice',p,false);
    }else{
      const inside=near?.w.id==='cave'&&near.dist<30;
      if(!inside)SP.loop('leaf','leaves',{flat:1,gain:(.045+.22*gust)*(1-rain*.4)});if(gust>.5)SP.loop('gale','gale',{flat:1,gain:.12*sstep(.5,1,gust)*(.2+.8*sky)});
      const w=walls(rays,2,FAR);
      if(p!=='d'&&rain<.75&&!cave){const k=p==='n'?1:.6;
        w.forEach((i,n)=>{const a=i/RAYS*6.2832,d=rays[i]+(n?6:3);SP.loop('night'+n,n?'frogs':'crickets',{x:at0.x+Math.sin(a)*d,y:.6,z:at0.z-Math.cos(a)*d,gain:(n?.20:.19)*k*(1-rain),ref:32,max:320,echo:.2,tc:1.4});});
        if(p==='n')SP.loop('marsh','wetland',{flat:1,gain:.06*(1-rain)});}
      if(p==='d'&&rain<.25&&!cave&&w[0]!=null){const a=w[0]/RAYS*6.2832,d=rays[w[0]]+9;SP.loop('cicada','cicada',{x:at0.x+Math.sin(a)*d,y:7,z:at0.z-Math.cos(a)*d,gain:.085,ref:34,max:320,echo:.3,tc:1.4});}
      animals(near?.w.id==='cave'&&near.dist<60?'cave':'lake',p,rain>.55||cave);
    }
    if(rain>.03&&loc!=='ice'){const shoreNear=sstep(60,8,Math.min(...rays));SP.loop('rain','rainlake',{flat:1,gain:.34*rain*(.12+.88*sky)});if(loc==='lake'||near)SP.loop('rainleaf','rainleaf',{flat:1,gain:.20*rain*shoreNear*(.1+.9*sky)});}
  }
  return{update,
    /* 真錄音接手了沒：接手後，合成的風聲、雨聲、水聲要完全安靜 */
    live:()=>live,rain:()=>SP.has('rainlake'),ready:()=>live&&(SP.has('leaves')||SP.has('sea')||SP.has('howl')),
    engine(on,spd,thr){eng.on=!!on;eng.spd=clamp(spd||0,0,1);eng.thr=clamp(thr||0,0,1);if(on)SP.warm('idle','cruise','full');return SP.has('idle')&&SP.has('cruise');},
    drip(x,z,k){return SP.shot('w_drop',{x,y:.1,z,gain:.20*k,ref:4,vary:.3,echo:1.3});},
    /* 世界裡某個位置發生的一聲。回傳 false＝錄音還沒到 */
    at(id,p,o={}){return SP.shot(id,{x:p.x,y:p.y||0,z:p.z,...o});},
    thunder(delay){const a=rand(0,6.283),d=clamp(delay*343,90,900);return SP.shot(rnd()<.35?'thunder':'roll',{x:eye.x+Math.sin(a)*d,y:d*.5,z:eye.z+Math.cos(a)*d,gain:.95,ref:240,lag:0,echo:.9,vary:.2});},
    rays,state:()=>({place,perch:perch.map(p=>[p.l[0],p.pos&&Math.round(Math.hypot(p.pos.x-at0.x,p.pos.z-at0.z)),+(p.at-t).toFixed(1)]),rpm:+eng.rpm.toFixed(2)})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create,probe,walls,blocked,LIFE,COAST};
if(typeof window!=='undefined')window.createSoundscape=create,window.soundBlocked=blocked;
})();
