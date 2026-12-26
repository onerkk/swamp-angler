/* ===== 結局演出系統：在真實的湖與海場景裡運鏡，電影黑邊、字幕、配樂、略過、片尾名單 ===== */
function createEnding(W,c){
'use strict';
const T=THREE;
let cast=null,on=false, shots=[], si=0, st=0, cur=null, onDone=null, hidden=[], frameHook=null;
const camP=new T.Vector3(), camL=new T.Vector3(), tA=new T.Vector3(), tB=new T.Vector3(), mtx=new T.Matrix4(), q=new T.Quaternion();
// 畫面層：上下黑邊、字幕、全黑轉場、略過鈕、片尾名單
const css=document.createElement('style');
css.textContent=`#endFX{position:fixed;inset:0;z-index:40;pointer-events:none;font-family:'Noto Serif TC','Songti TC',serif;color:#f2ecdf}
#endFX.hidden{display:none}
#endFX .bar{position:absolute;left:0;right:0;height:clamp(26px,5vh,75px);background:#000;transition:transform 1.6s ease}
#endFX .bt{top:0;transform:translateY(-100%)}#endFX .bb{bottom:0;transform:translateY(100%)}
#endFX.in .bt,#endFX.in .bb{transform:none}
#endFX .blk{position:absolute;inset:0;background:#000;opacity:0;transition:opacity 1.2s ease}
#endFX .sub{position:absolute;left:5%;right:5%;bottom:calc(6.3vh + env(safe-area-inset-bottom));text-align:center;font-weight:500;font-size:clamp(15px,4.15vw,24px);line-height:1.58;text-wrap:balance;text-shadow:0 2px 12px #000,0 0 3px #000;opacity:0;transition:opacity .16s linear;white-space:pre-line}
#endFX .sub.show{opacity:1}
#endFX .sub:not([data-actor=""])::before{display:block;content:attr(data-actor);font-size:.72em;color:#ffdc98;letter-spacing:.25em;margin-bottom:4px}
#endFX .sub::after{content:"";position:absolute;z-index:-1;inset:-6em -6vw -10vh;background:linear-gradient(transparent,rgba(0,5,10,.68) 55%,#000)}
#endFX .sub.q{color:#fff4df}#endFX .sub.big{font-size:clamp(16px,4.6vw,26px);letter-spacing:.08em}
#endFX .skip{position:absolute;right:14px;top:max(12px,env(safe-area-inset-top));pointer-events:auto;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.25);color:#ddd;border-radius:999px;padding:6px 14px;font-size:13px;font-family:sans-serif}
#endFX .roll{position:absolute;left:0;right:0;top:100%;padding-inline:6vw;text-align:center;line-height:2.1;font-size:16px;text-shadow:0 2px 10px #000}
#endFX .roll{z-index:0}#endFX .bar{z-index:1}#endFX .sub,#endFX .skip{z-index:2}
#endFX .roll h2{font-size:30px;letter-spacing:.25em;margin:0 0 6px;color:#ffe3a3}#endFX .roll .r{opacity:.9;color:#f5c582;font-size:13px;letter-spacing:.2em;margin-top:26px}
#endFX .roll .n{font-size:18px}#endFX .roll .last{margin-top:60px;font-size:19px;color:#ffe7b0}
body.ending>*:not(#endFX):not(canvas):not(#toast){visibility:hidden!important}
#endFX>*{visibility:visible!important}`;
document.head.appendChild(css);
const fx=document.createElement('div'); fx.id='endFX'; fx.className='hidden';
fx.innerHTML='<div class="blk"></div><div class="bar bt"></div><div class="bar bb"></div><div class="sub"></div><div class="roll"></div><button class="skip">略過 ›</button>';
document.body.appendChild(fx);
const blk=fx.querySelector('.blk'), sub=fx.querySelector('.sub'), roll=fx.querySelector('.roll'), skipB=fx.querySelector('.skip');
let skipArm=0;
skipB.addEventListener('click',()=>{ if(!skipArm){ skipArm=performance.now(); skipB.textContent='再按一次略過'; return; } finish(true); });
// 章節與結局共用遊戲已解鎖的 AudioContext。音樂與視覺共用分鏡時鐘。
function cue(){window.MoonScore?.sync(shots.length===5?'invite':'ending',si,st);}
let stage=null;
// 每句按分鏡的時間點切換。停頓與標點也會送給角色控制器。
let subT=0, savedFov=0, closing=false, creditsAt=0, creditHeight=0;
function say(txt,cls,d){
  const line=txt.match(/^(霜汐|滄淵|林秋月|秋月|她)：[「]?([\s\S]+?)[」]?$/);
  sub.dataset.actor=line?line[1]:'';
  sub.textContent=line?line[2]:txt;
  sub.className='sub show '+(cls||'');
  subT=d||4.2;
  window.AnglerVoice?.say(window.VoiceScript?.lookup(txt),'film',subT);
}
function updSub(dt){
  if(subT>0&&(subT-=dt)<=0) sub.classList.remove('show');
  if(creditsAt) roll.style.transform='translateY('+(-creditHeight*Math.min(1,st/creditsAt))+'px)';
}
// 焦段與主體距離配合。保留海堤與船身全景，人物說話時讓眼睛在畫面中上部。
const portrait=[54,40,28,49,61,57,56,33,28,21,42,36,51,57,50,34,40,48,44,54,55,51,44,58];
const inviteLens=[52,45,31,24,41];
const transition=i=>shots.length===5 ? (i===1?.82:0) :
  ([1,4,7,8,11,14,18,20,21,23,24].includes(i)?.72:0);
function lens(k){
  const invite=shots.length===5;
  const base=(invite?inviteLens:portrait)[si]||52;
  const move=invite?[0,3,4,2,0][si]:[1,7,8,9,11,14,15,16,22].includes(si)?3:0;
  const aspect=W.camera.aspect;
  const a=(base-move*k)*Math.min(1.15,Math.max(.82,Math.sqrt(.48/aspect)));
  if(Math.abs(W.camera.fov-a)>.001){ W.camera.fov=a; W.camera.updateProjectionMatrix(); }
}
// 鏡頭：每個鏡位有起點與終點（位置、看向的點），用緩動曲線慢慢推移；也可以每格自訂
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
// 演出時把第一人稱的釣竿、雙手、頭燈都藏起來（釣竿在場景裡跟著鏡頭，不在頭部底下，所以另外列）
function hideRig(h){ if(h){ hidden=[]; [...W.head.children,...((c.rig&&c.rig())||[])].forEach(o=>{ if(o&&o!==W.camera&&o.visible){ o.visible=false; hidden.push(o); } }); } else { hidden.forEach(o=>o.visible=true); hidden=[]; } }
function place(p,l){ W.player.position.copy(p); W.player.rotation.set(0,0,0); W.head.rotation.set(0,0,0); W.camera.rotation.set(0,0,0); W.camera.position.set(0,0,0);
  mtx.lookAt(p,l,W.camera.up); q.setFromRotationMatrix(mtx); W.player.quaternion.copy(q); W.player.updateMatrixWorld(true); W.syncOutdoorCamera?.(); }
function startShot(i){ si=i; st=0; cur=shots[i]; if(!cur){ finish(false); return; }
  sub.classList.remove('show'); subT=0;
  const nextLines=shots.slice(i,i+2).flatMap(s=>(s.subs||[]).map(x=>window.VoiceScript?.lookup(x[1])));
  if(shots.length>5&&(i===19||i===20))nextLines.push('letter-old','letter-player');
  window.AnglerVoice?.warm(nextLines);
  window.SceneSound?.shot(cur.sea,cur.hour,shots.length>5&&i>=11&&i<=13);
  if(cur.sea!=null) c.setSea(cur.sea); if(cur.hour!=null) c.setHour(cur.hour);
  cue(); cur.subI=0;
  if(cur.enter) try{ cur.enter(); }catch(e){ console.warn('ending enter',e); }
  if(i>0) blk.style.opacity=transition(si)>0?1:0; }
function tick(dt){ if(!on) return; st+=dt; const s=cur; if(!s) return; const k=ease(st/s.d); lens(k); cue();
  if(si>0){
    const open=transition(si), close=s.fadeOut===false?0:transition(si+1);
    blk.style.opacity=Math.max(open?1-ease(st/open):0,close?1-ease((s.d-st)/close):0);
  }
  // 字幕依鏡頭時間觸發（畫面卡頓時字幕和畫面仍然對得上）
  const sl=s.subs||[]; while(s.subI<sl.length&&st>=sl[s.subI][0]){ const x=sl[s.subI++], until=sl[s.subI]?.[0]??s.d;
    const duration=Math.max(.1,Math.min(x[3]||4.2,until-st-.18));
    say(x[1],x[2],duration); { const gc=window.__girlCtlE; if(gc&&gc.isVis&&gc.isVis()&&/^林秋月/.test(x[1])){ gc.talk(duration*.9,sub.textContent); gc.expr(/謝謝|喜歡|回家|好開心|笑/.test(x[1])?4:/對不起|怕|等|冷|一個人/.test(x[1])?5:-1); } }   /* 生前的小女孩：說話、開心時笑、難過時想哭 */
  { const oc=window.__oldCtlE; if(oc&&oc.isVis&&oc.isVis()){ oc.expr(4); } }
  { const lc=window.__linCtlE; if(lc&&/^林秋月|^秋月|^她：/.test(x[1])){ lc.talk(duration*.9,sub.textContent); } if(lc&&/謝謝|笑|燈火|天亮|放下/.test(x[1])){ lc.ghost(0); lc.expr(4); } }   /* 結局她被放下執念時，臉慢慢變回生前的樣子並微笑 */
  { const kc=window.__kingCtlE; if(kc&&/^滄淵/.test(x[1])){ kc.talk(duration*.9,sub.textContent); if(/不好|對不起|四十年|錯/.test(x[1])) kc.sad((x[3]||3)+1); if(/還給我|滾|誰准/.test(x[1])) kc.roar(1.6); if(/好|謝|回來|原諒/.test(x[1])) kc.smile((x[3]||3)+1); } }   /* 滄淵說話時鬍子下的嘴巴跟著動 */
  { const mc=window.__merCtlE; if(mc&&/^霜汐/.test(x[1])){ mc.talk(duration*.9,sub.textContent); if(/謝謝|喜歡|回來|很好|燈/.test(x[1])) mc.smile((x[3]||3)+1); if(/再見|保重|下次|走了/.test(x[1])) mc.wave(); } } }   /* 霜汐說話時嘴巴跟著動，溫暖的話會微笑、道別會揮手 */
  tA.fromArray(s.from[0]).lerp(tB.fromArray(s.to[0]),k); camP.copy(tA); camL.fromArray(s.from[1]).lerp(tB.fromArray(s.to[1]),k);
  if(frameHook) frameHook(st,si,dt,false);
  let hold=false; if(s.tick) try{ hold=s.tick(st,k,camP,camL)==='hold'; }catch(e){ console.warn('ending tick',e); }
  if(frameHook) frameHook(st,si,dt,true,camL);
  if(hold) st=Math.min(st,s.d-1.4);
  place(camP,camL); stage?.update(si,st,dt,camP,camL,k,cast); if(s.hour!=null&&s.hourTo!=null) c.setHour(s.hour+(s.hourTo-s.hour)*k);

  if(st+1e-7>=s.d){ const remainder=Math.max(0,st-s.d); if(s.exit) try{ s.exit(); }catch(e){} startShot(si+1); st=remainder; } }
function frame(dt){ if(on){ updSub(dt); if(skipArm&&performance.now()-skipArm>3000){ skipArm=0; skipB.textContent='略過 ›'; } } }
function play(list,done){ if(on||closing) return; window.AnglerVoice?.stop();savedFov=W.camera.fov; creditsAt=0; shots=list; onDone=done; on=true; subT=0; skipArm=0; skipB.textContent='略過 ›';
  document.body.classList.add('ending'); fx.classList.remove('hidden'); roll.style.transition='none'; roll.style.transform='none'; roll.innerHTML='';
  blk.style.transition='none'; blk.style.opacity=1;  hideRig(true); c.begin&&c.begin();
  stage=W.storyStage?.(shots.length===5?'invite':'ending');
  fx.classList.add('in'); startShot(0); }
function finish(skipped){ if(!on) return; on=false; closing=true; window.AnglerVoice?.stop('film');window.SceneSound?.endFilm();window.MoonScore?.stop(); stage?.dispose(); stage=null; cast=null; frameHook=null; W.camera.fov=savedFov; W.camera.updateProjectionMatrix(); const cb=onDone; onDone=null; shots.forEach(s=>{ if(s.cleanup) try{ s.cleanup(); }catch(e){} });
  shots=[]; cur=null; roll.innerHTML=''; fx.classList.remove('in'); sub.classList.remove('show'); blk.style.opacity=1; hideRig(false);
  setTimeout(()=>{ closing=false; fx.classList.add('hidden'); document.body.classList.remove('ending'); blk.style.opacity=0; c.end&&c.end(); if(cb) cb(skipped); },1300); }
// 片尾名單：由下往上慢慢捲動
function credits(lines,dur){ roll.innerHTML=lines; roll.style.transition='none'; roll.style.transform='translateY(0)'; void roll.offsetWidth;
  creditHeight=roll.offsetHeight+window.innerHeight; creditsAt=dur; }
// 結局裡的片名、手記等畫面元素要放進演出層，才不會被「演出時隱藏其他介面」的規則一起藏掉
return {layer:()=>fx,setCast:value=>{cast=value;},setFrameHook:f=>{ frameHook=f; },play,tick,frame,on:()=>on,busy:()=>on||closing,say,credits,fade:v=>{ blk.style.opacity=v; },finish};
}
const ENDING_CREDITS=`<h2>濕地垂釣</h2><div>Swamp Angler</div>
<div class="r">製作</div><div class="n">歐那</div>
<div class="r">故事</div><div class="n">老漁人的手記</div>
<div class="r">原創配樂</div><div class="n">《潮汐的信》</div><div>鋼琴・弦樂・木管</div>
<div class="r">鋼琴單音取樣</div><div>Centurion_of_war（CC0）</div>
<div class="r">3D 模型與貼圖</div><div class="n">Poly Haven・ambientCG（CC0）</div><div class="n">NASA 月球影像（公有領域）</div>
<div class="r">人物</div><div class="n">Female Head Textured — Dessen（CC BY 4.0）</div><div class="n">MakeHuman（CC0）・Microsoft Rocketbox（MIT）</div><div class="r">手寫字體</div><div class="n">霞鶩文楷 LXGW WenKai（SIL OFL）</div>
<div class="r">角色與旁白</div><div class="n">國語合成配音 · Qwen3-TTS（Apache 2.0）</div><div class="n">真人反應聲 · Freesound</div>
<div class="r">音效</div><div class="n">Kenney・OpenGameArt・Freesound（CC0）</div><div>其餘作者與授權全文見「設定」最下方的素材來源</div>
<div class="r">特別感謝</div><div class="n">每一個在碼頭上等過魚的人</div>
<div class="last">謝謝你，陪老漁人走完這一段。</div>`;
/* ===== 角色自動綁骨：AI 生成的角色模型本身沒有骨架，載入時依身高比例自動建立脊椎鏈（尾巴、臀、腰、胸、頸、頭），
   每個頂點依高度平滑分配權重，轉成 SkinnedMesh。人魚與滄淵多一條往下的尾巴鏈；人形多一節裙擺 ===== */
function autoRig(root,kind){ const T=THREE; root.updateMatrixWorld(true);
  const UP=kind==='tail'?[['hips',.5],['waist',.6],['chest',.7],['neck',.82],['head',.88]]:[['hips',.5],['waist',.6],['chest',.7],['neck',.83],['head',.89]];
  const DOWN=kind==='tail'?[['t1',.38],['t2',.26],['t3',.15],['t4',.06]]:[['skirt',.3],['hem',.12]];
  const rig={bones:{},meshes:[]}; const meshes=[]; root.traverse(m=>{ if(m.isMesh&&!m.isSkinnedMesh) meshes.push(m); });
  // 全身高度範圍（在 root 座標裡量）
  const inv=new T.Matrix4().copy(root.matrixWorld).invert(), box=new T.Box3();
  meshes.forEach(m=>{ const g=m.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)); g.computeBoundingBox(); box.union(g.boundingBox); });
  const y0=box.min.y, H=box.max.y-box.min.y, cx=(box.min.x+box.max.x)/2, cz=(box.min.z+box.max.z)/2;
  meshes.forEach(m=>{ const parent=m.parent; const g=m.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));
    // 骨頭：臀部為根，往上一條、往下一條；位置都是相對父骨的差
    const mk=(arr,parentB,ph)=>{ let pb=parentB, py=ph; return arr.map(([n,f])=>{ const b=new T.Bone(); b.name=n; b.position.set(0,(y0+f*H)-py,0); pb.add(b); pb=b; py=y0+f*H; return {n,b,y:y0+f*H}; }); };
    const hips=new T.Bone(); hips.name='hips'; hips.position.set(cx,y0+UP[0][1]*H,cz);
    const up=[{n:'hips',b:hips,y:y0+UP[0][1]*H},...mk(UP.slice(1),hips,y0+UP[0][1]*H)], dn=mk(DOWN,hips,y0+UP[0][1]*H);
    const all=[...up,...dn], idx=new Map(all.map((q,i)=>[q.b,i]));
    const P=g.attributes.position, n=P.count, si=new Uint16Array(n*4), sw=new Float32Array(n*4), band=.035*H;
    for(let i=0;i<n;i++){ const y=P.getY(i); let a,b2,w;
      if(y>=up[0].y){ let k=0; while(k<up.length-1&&y>=up[k+1].y) k++; a=up[k]; const nx=up[k+1]; const d=y-a.y; // 接近關節時與父骨混合
        if(k>0&&d<band){ b2=up[k-1]; w=.5+.5*d/band; } else { b2=a; w=1; } }
      else {
        // 往下的鏈：頂點跟著它上方最近的那根骨頭轉
        let j=-1; for(let q=0;q<dn.length;q++) if(y<dn[q].y) j=q; a=j<0?up[0]:dn[j]; const pa=j<=0?up[0]:dn[j-1]; const d=pa.y-y; if(j>=0&&d<band){ b2=pa; w=.5+.5*d/band; } else { b2=a; w=1; } }
      si[i*4]=idx.get(a.b); si[i*4+1]=idx.get(b2.b); sw[i*4]=w; sw[i*4+1]=1-w; }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const mats=(Array.isArray(m.material)?m.material:[m.material]).map(x=>{ x.skinning=true; x.needsUpdate=true; return x; });   // 沿用原本的材質（呼叫端可能留著材質參照來調透明度）
    const sm=new T.SkinnedMesh(g,mats.length>1?mats:mats[0]); sm.frustumCulled=false; sm.add(hips); root.add(sm); sm.updateMatrixWorld(true); sm.bind(new T.Skeleton(all.map(q=>q.b)));
    if(parent) parent.remove(m); all.forEach(q=>{ (rig.bones[q.n]=rig.bones[q.n]||[]).push(q.b); }); rig.meshes.push(sm); });
  // 動作：呼吸、轉頭、點頭、尾巴擺動、裙擺飄動；每格呼叫 rig.pose({...})
  const R=(n,x,y,z)=>(rig.bones[n]||[]).forEach(b=>b.rotation.set(x||0,y||0,z||0));
  rig.pose=o=>{ const t=o.t||0, br=Math.sin(t*1.6)*(o.breathe==null?.012:o.breathe);
    R('chest',br+(o.arch||0)*.5,0,0); R('waist',(o.bow||0)*.5+(o.arch||0)*.5,(o.headYaw||0)*.15,0); R('neck',(o.headPitch||0)*.4,(o.headYaw||0)*.35,(o.headRoll||0)*.5); R('head',(o.headPitch||0)*.6,(o.headYaw||0)*.5,(o.headRoll||0)*.5);
    R('hips',0,0,(o.sway||0)*Math.sin(t*1.1)*.03);
    const ta=o.tail==null?.12:o.tail, tf=o.tailF||1.6; ['t1','t2','t3','t4'].forEach((n,i)=>{ const a2=Math.sin(t*tf-i*.7)*ta*(.4+.3*i)+(o.tailBend||0)*(.5+.25*i); if(o.tailX) R(n,a2,0,0); else R(n,0,0,a2); });
    const sk=o.skirt==null?.02:o.skirt; R('skirt',Math.sin(t*.9)*sk,0,Math.sin(t*1.3)*sk*.6); R('hem',Math.sin(t*1.2+1)*sk*1.4,0,Math.sin(t*1.5)*sk); };
  return rig; }
// 木板中心 0.80–0.81 m，厚 0.055 m。兩版提燈的模型原點均在燈中央。
// 數值來自實際 GLB，不能以掛燈中心的高度當作落在木板的高度。
const memorialDeck=.833, lampBase=1.00319;
// 掃描件的玻璃與外框共用一張不透明貼圖，限定燈芯周圍透光，保留外框的鐵鏽。
function lanternGlass(mat){
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 lampPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlampPos=position;');
    shader.fragmentShader='varying vec3 lampPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec3 qLamp=lampPos+vec3(.015,.235,.025);
      float mantle=(1.-smoothstep(.17,.39,abs(qLamp.y)))*(1.-smoothstep(.33,.43,length(qLamp.xz)));
      totalEmissiveRadiance+=emissive*mantle*(.18+1.81*diffuseColor.r);
    `);
  };
  mat.customProgramCacheKey=()=>'story-lantern-1';
}
function restMemorialProps(lamp,pin,t){
  const u=Math.max(0,Math.min(1,t/2.6)), k=u*u*(3-2*u);
  lamp.position.set(-.085,1.35+(memorialDeck+lampBase*.26-1.35)*k,-2.5-.25*k);
  lamp.rotation.z=(1-u)*Math.sin(t*3)*.06;
  // 椅面距椅腳 .428 公尺。讓簪尾和簪頭都靠在木板，長軸沿座面。
  pin.position.set(.42,memorialDeck+.428+.0335,-2.70);
  pin.rotation.set(-.16,1.08,0,'YXZ');
}

function makeMemorial(load){ const T=THREE, g=new T.Group();
  const chair=new T.Group(); load('models/home/Rockingchair_01.glb',m=>{ const o=m.scene.clone(true); o.traverse(x=>{ x.frustumCulled=false; }); chair.add(o); });
  chair.position.set(.42,memorialDeck-.10164,-2.55); chair.rotation.y=Math.PI; g.add(chair);
  /* 爺爺的竹竿：真的竹子一節一節，越往竿尖節越長、越細；節上有一圈凸起的竹環，舊了的竹皮黃中帶褐、靠節處較深，竿柄纏著手汗磨黑的棉繩 */
  const pole=new T.Group();
  { const L=3.2,N=17,prof=[],tint=[];const rad=y=>.0135*Math.pow(1-y/L,.85)+.0022;let y=0;
    const put=(h,r,c)=>{prof.push(new T.Vector2(r,h));tint.push(c);};put(0,0,.55);put(0,rad(0),.6);
    for(let k=0;k<N;k++){const len=L*(.6+.8*k/(N-1))/N,e=Math.min(L,y+len),q=.86+.2*Math.abs(Math.sin(k*2.7));put(y+.012,rad(y)*.985,q*.82);put(y+len*.5,rad(y+len*.5)*.965,q);put(e-.012,rad(e)*.99,q*.86);
      if(k<N-1){put(e-.004,rad(e)*1.02,.62);put(e,rad(e)*1.2+.0004,.7);put(e+.003,rad(e)*1.12,.5);put(e+.007,rad(e)*.98,.72);}y=e;}
    const geo=new T.LatheGeometry(prof,12),n=prof.length,col=new Float32Array(geo.attributes.position.count*3),base=new T.Color(0xa98448),dark=new T.Color(0x5d4322),c=new T.Color();
    for(let v=0;v<col.length/3;v++){const seg=Math.floor(v/n),t=tint[v%n]*(.93+.07*Math.sin(seg*2.1+v%n));c.copy(dark).lerp(base,Math.min(1,Math.max(0,(t-.42)/.5)));c.toArray(col,v*3);}
    geo.setAttribute('color',new T.BufferAttribute(col,3));
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:0,envMapIntensity:.6}));m.castShadow=true;pole.add(m);
    const wrap=new T.Mesh(new T.CylinderGeometry(.0158,.0162,.34,14,34),new T.MeshStandardMaterial({color:0x3a2c1e,roughness:.95}));
    {const a=wrap.geometry.attributes.position;for(let v=0;v<a.count;v++){const h=a.getY(v),k=1+.05*Math.sin(h*2*Math.PI/.0201);a.setX(v,a.getX(v)*k);a.setZ(v,a.getZ(v)*k);}wrap.geometry.computeVertexNormals();}
    wrap.position.y=.24;pole.add(wrap); }
  pole.position.set(.82,.83,-2.45); pole.rotation.set(-.32,0,.12); g.add(pole);
  return {g,chair,pole}; }
/* ===== 結局之後的湖：碼頭盡頭常駐老漁人的椅子、竹竿與月光色的燈；滿月前後的夜晚，湖面亮起月潮 ===== */
function createEndingWorld(W,c){
  const T=THREE, S=W.scene, GL=new T.GLTFLoader(), load=(u,f)=>GL.load(u,f,undefined,()=>console.warn('afterglow model',u));
  const tide=W.U.uMoonTide;
  let built=false, mem=null, lamp=null, lampL=null, lampMat=null, lampK=1, t=0;
  // 平常釣魚時椅子往碼頭右側挪一點，不要擋在正前方的拋竿視線上
  function build(){ built=true; mem=makeMemorial(load); mem.g.position.x=.45; S.add(mem.g);
    lamp=new T.Group(); lampL=new T.PointLight(0xcfe0ff,1.6,7,1.6); lampL.position.y=.22; lamp.add(lampL); lamp.position.set(-.085,memorialDeck,-2.75); mem.g.add(lamp);
    load('models/lantern.glb',g=>{ const o=g.scene.clone(true); o.scale.setScalar(.2); o.position.y=lampBase*.2;   /* 燈的原點在正中央：往上抬半個燈高，底部剛好坐在木板上（原本沉進木板裡） */ o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; const mt=m.material; if(mt&&mt.map){ m.material=mt.clone(); m.material.emissive=new T.Color(0xcfe0ff); m.material.emissiveMap=mt.map; m.material.emissiveIntensity=.75; lampMat=m.material; lanternGlass(m.material); } } }); lamp.add(o); });
  }
  function update(dt){ const done=c.done(); if(!done&&!built) return; if(!built) build(); t+=dt;
    const show=done&&c.lake()&&!c.ending(); mem.g.visible=show; if(W.deckMemory)W.deckMemory.value=show?1:0;
    const hour=c.hour()%24, h=hour<0?hour+24:hour, night=h>=19.8||h<4.8, moon=window.__MOONPH?window.__MOONPH.illum():0;
    // 霜汐浮出來時把燈火收小，臉才不會被照成一片白；湖裡那個她靠近時，燈會自己暗下去、一閃一閃
    const near=window.__G?.merShow?.24:window.__GHOST?.active?.()&&night?.20+.34*Math.max(0,Math.sin(t*11.3)*Math.sin(t*3.1+.7)*Math.sin(t*17.9)):1; lampK+=(near-lampK)*(1-Math.exp(-dt*(near<lampK?2.6:1.1)));
    lampL.intensity=show?(night?1.8:.6)*(1+.08*Math.sin(t*5))*lampK:0; if(lampMat) lampMat.emissiveIntensity=.75*(.25+.75*lampK);
    // 月潮只改湖水著色，離開湖面或進入分鏡時不可帶著餘光。
    if(!show){ tide.value=0; return; }
    const want=night&&moon>.85 ? .55 : 0;
    tide.value+=(want-tide.value)*(-Math.expm1(-dt*.5));
    if(!want&&tide.value<.001) tide.value=0;
  }
  return {update};
}
/* ===== 結局分鏡（依劇本 src/ENDING.md 分段製作；已完成：演出系統、片尾名單、序幕、第一幕、第二幕、第三幕、第四幕） ===== */
function endingShots(E,c){
  const T=THREE, W=c.W, S=W.scene, GL=new T.GLTFLoader(), cache={}, made=[];
  // 角色骨架：每格依各角色的姿勢參數擺動（呼吸、轉頭、點頭、尾巴、裙擺）
  const smooth01=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const rigs=[], RP={mer:{},heng:{},ghost:{},king:{},old:{}}; let rt=0, frameDt=0, disposed=false;
  E.setFrameHook((t,i,dt,pose,camTarget)=>{
    if(!pose){
      frameDt=dt;rt+=dt;
      if(c.mode!=='mermaid'&&i!==3)flow.w=0;
      return;
    }
    if(c.mode!=='mermaid'){
      window.__merCtlE?.offerScale?.(i===16?smooth01(t/1.49)*(1-smooth01((t-2.35)/2.5)):0);
      if(i===8||i===9){
        RP.mer.headYaw=Math.sin(t*.71)*.105;
        RP.mer.headPitch=i===9?.18*smooth01((t-7)/3)+.035*Math.sin(t*1.3):.035*Math.sin(t*1.9);
      }
      if(i===14&&t>9) RP.mer.headYaw=.38;
      if(i===11||i===12||i===13){
        const light=flash.style.opacity*1;
        moonL.intensity=.62+light*4.5; fillL.intensity=.27+light;
      }else if((i>=8&&i<=10)||i===14||i===16){
        moonL.intensity=.79;fillL.intensity=.38;
      }else if(i>=14){moonL.intensity=i>=18?.15:1.18;fillL.intensity=i>=18?.14:.46;}
    }
    for(const r of rigs){
      const ctrl=r.control;
      if(ctrl&&!ctrl.mesh.parent?.parent)continue;
      r.rig.pose({...RP[r.k],t:rt});
      if(ctrl===window.__girlCtlE&&ctrl){
        ctrl.now('row',i===12||i===13?1:0);ctrl.now('stroke',t*3.5);
      }
      ctrl?.advance(dt);
    }
    if(c.mode!=='mermaid'&&i===12)strokeOar(t);
    if(c.mode!=='mermaid'&&i===14)RP.ghost.reach=.38*smooth01(t/3);
    if(c.mode!=='mermaid'&&i===16&&moonScale.visible){
      const hand=window.__merCtlE?.bones?.ipR1;
      const u=smooth01((t-1.65)/3.38);
      if(hand)hand.getWorldPosition(scaleOrigin);
      else scaleOrigin.set(BAY.x+.25,.62,BAY.z+.13);
      scaleOrigin.y+=.012;
      scaleEnd.copy(lampG.position);scaleEnd.y+=.093;
      moonScale.position.lerpVectors(scaleOrigin,scaleEnd,u);
      moonScale.position.y+=.31*Math.sin(u*Math.PI);
      jewel.rotation.set(-.21+.23*Math.cos(t*4),.5+u*5.2,.29*Math.sin(t*3));
      aura.material.opacity=.17+.15*Math.sin(u*Math.PI);
      if(t>1.73&&t<6.15){
        const follow=smooth01((t-1.73)/.31);
        camTarget.lerp(moonScale.position,follow*.965);
      }
    }
    if(c.mode!=='mermaid'&&i===22)window.__CAST?.join?.(window.__oldCtlE,window.__girlCtlE,t);
    if(c.mode!=='mermaid'&&lamp2.parent===S&&lamp2.visible&&hAlive.children[0]?.visible&&i!==12&&i!==13)window.__girlCtlE?.carry?.(lamp2,t,i===11||i===22?'L':'R',i===11?smooth01((t-3.2)/1.6):0);
  });
  let pending=0; const load=(u,f)=>{ if(cache[u]) return f(cache[u]); pending++; GL.load(u,g=>{ pending--; if(disposed)return; cache[u]=g; f(g); },undefined,()=>{ pending--; console.warn('ending model',u); }); };
  /* 灰岩掃描：片中用自己的一份材質（主場景那份會把水下的部分交給水面繪製） */
  let ownRocks=null;const rocks=f=>{ pending++; loadRocks(T,'lake',s=>{ pending--; if(!disposed)f(ownRocks||(ownRocks={stones:s.stones,material:rockSkin(s.material.clone(),'lake')})); },()=>{ pending--; }); };
  const keep=o=>{ S.add(o); made.push(o); return o; };
  // 角色穿過水面的部分要真的在水裡：水面以下交給水下層（越深越暗、被水面折射與反光蓋住），水線附近加上濕潤反光。必須在骨架綁好之後才掛，綁骨會換掉網格
  const wetActors=new Set();
  const wade=o=>{ wetActors.add(o); if(W.optics) W.optics.add(o); if(W.submerged) W.submerged.add(o,{solid:true}); };
  const drop=()=>{
    if(disposed)return;
    disposed=true;flow.set(0,0,0,0);
    for(const o of wetActors){ W.optics?.remove?.(o); W.submerged?.remove?.(o); }
    wetActors.clear();
    for(const name of ['king','mer','old','lin','girl']) window['__'+name+'CtlE']=null;
    rigs.length=0;
    const released=new Set(), release=v=>{ if(v?.dispose&&!released.has(v)){released.add(v); v.dispose();} };
    made.splice(0).forEach(o=>{ S.remove(o); o.traverse&&o.traverse(m=>{ release(m.skeleton);release(m.geometry);
      if(m.material){for(const a of [].concat(m.material)){if(a.map?.isCanvasTexture)release(a.map); release(a);}} }); }); };
  const sw=(x,z,t)=>W.swell?W.swell(x,z,t):0;
  function hangAtBow(){
    const boat=c.yacht;
    if(!boat)return;
    const height=boat.userData.hull?1.37:2.47;
    lampG.position.set(0,height,-2.47).applyQuaternion(boat.quaternion).add(boat.position);
    lampG.quaternion.copy(boat.quaternion);
  }
  // 老漁人的提燈：掛在漁船船頭，暖黃色的燈火（之後幾幕也會用到）
  const lampG=new T.Group(), lampL=new T.PointLight(0xffb866,0,9,1.6); lampG.add(lampL);
  load('models/lantern.glb',g=>{ const o=T.SkeletonUtils?T.SkeletonUtils.clone(g.scene):g.scene.clone(true); o.scale.setScalar(.26); o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; const mt=m.material; if(mt&&mt.map){ m.material=mt.clone(); m.material.emissive=new T.Color(0xffc070); m.material.emissiveMap=mt.map; m.material.emissiveIntensity=.75; lanternGlass(m.material); } } }); lampG.add(o); });
  // 滄淵：深淵之王的模型（約 9 公尺高），面向漁船
  const king=new T.Group(); // 滄淵模型有骨架（SkinnedMesh），要用 SkeletonUtils 複製，骨頭才會跟著搬到新位置
  load(window.__MER?'models/king_v2.glb':'models/seaking.glb',g=>{ const o=T.SkeletonUtils?T.SkeletonUtils.clone(g.scene):g.scene; o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; if(m.material){ m.material=m.material.clone(); m.material.emissive=new T.Color(0x000000); m.material.color.setScalar(.82); } } }); o.scale.setScalar(5); king.add(o); king.updateMatrixWorld(true);
    if(window.__MER){ const ctl=window.__MER.king(o); window.__kingCtlE=ctl; rigs.push({control:ctl,k:'king',rig:{pose:p=>{ ctl.swim(Math.min(.7,(p.tail||.1)*2)); ctl.head(p.headYaw||0,p.headPitch||0); }}}); }   /* 滄淵：依新設定圖重做的模型，完整骨架與表情 */
    else rigs.push({k:'king',rig:autoRig(o,'tail')}); wade(o); });
  const kingEye=new T.PointLight(0x9fe8ff,0,14,2); kingEye.position.set(0,4.2,1.2); king.add(kingEye);
  const flow=W.U.uStoryFlow.value, md=new T.Vector3();

  // 堤防：三道穿透石砌堤身的鐵閘。中孔的閘葉、承重墩、橋面與欄杆分開受力。
  const DY={x:12,z:-99,len:34}, dyke=new T.Group();
  const breach=c.mode==='mermaid'?null:(()=>{
    const fixed=new T.Group(), parts=[], seams=[], textures=[], rubble=[];
    dyke.add(fixed);
    dyke.position.set(DY.x,0,DY.z);
    dyke.rotation.y=-Math.atan2(DY.x,-DY.z);
    let seed=5423;
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    const clamp01=x=>Math.max(0,Math.min(1,x));
    const loader=new T.TextureLoader();
    function surface(tag){
      const tex=loader.load('models/home/castle_brick_07_'+tag+'.jpg');
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
      if(tag==='Diffuse')tex.encoding=T.sRGBEncoding;
      textures.push(tex);return tex;
    }
    const stone=new T.MeshStandardMaterial({map:surface('Diffuse'),normalMap:surface('nor_gl'),roughness:.94});
    // 在照片的明暗與凹凸上疊加鹽霜、長期浸水的藻痕與不規則濕線。
    stone.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vDyke;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDyke=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 vDyke;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float pat=(sin(vDyke.x*5.1)+sin(vDyke.z*8.8+vDyke.x*19.4))*.04;
        float wet=smoothstep(.1,.94,vDyke.y+pat);
        float lum=dot(diffuseColor.rgb,vec3(.23,.67,.10));
        vec3 ash=mix(vec3(lum),diffuseColor.rgb,.12);
        diffuseColor.rgb=ash*mix(vec3(.24,.37,.33),vec3(.90,1.,1.06),wet);
        diffuseColor.rgb+=vec3(.023,.034,.042)*(1.-smoothstep(.0,.16,abs(vDyke.y+.48*pat-.64)));
      `);
    };
    // 鐵鏽沉積、表層斑駁與接縫下緣的水痕。表面起伏跟著閘葉一起移動。
    const patina=loader.load('models/home/burned_ground_01_Diffuse.jpg');
    patina.encoding=T.sRGBEncoding;patina.wrapS=patina.wrapT=T.RepeatWrapping;textures.push(patina);
    const steel=new T.MeshStandardMaterial({map:patina,metalness:.43,roughness:.72});
    steel.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float wear=dot(diffuseColor.rgb,vec3(.3,.57,.13));
        float height=vUv.y+.042*sin(vUv.x*38.)+.05*sin(vUv.x*94.);
        float rust=smoothstep(.17,.32,wear+.08*(1.-smoothstep(.06,.34,height)));
        vec3 base=vec3(.045,.079,.084)*(.55+min(1.,wear*4.));
        diffuseColor.rgb=mix(base,vec3(.16,.058,.025),rust)*(.37+.62*smoothstep(.03,.44,height));
      `);
    };
    const edges=new T.MeshStandardMaterial({color:0x253636,metalness:.49,roughness:.54});
    const bronze=new T.MeshStandardMaterial({color:0x68402a,metalness:.43,roughness:.61});
    const coping=new T.MeshStandardMaterial({map:patina,color:0x707877,roughness:.96,normalMap:stone.normalMap});
    // 湖面反射鏡頭位於水下。排除入水的構件，避免水下的梁柱倒映到水面上。
    for(const material of [stone,steel,edges,bronze,coping]){
      const apply=material.onBeforeCompile;
      material.customProgramCacheKey=()=> 'dyke-'+(material===steel?'steel':material===stone?'stone':'solid');
      material.onBeforeCompile=(shader,renderer)=>{
        apply.call(material,shader,renderer);
        shader.vertexShader='varying float vPierHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 pointOnPier=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            pointOnPier=instanceMatrix*pointOnPier;
          #endif
          vPierHeight=(modelMatrix*pointOnPier).y;
        `);
        shader.fragmentShader='varying float vPierHeight;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(vPierHeight<-.055)discard;
        `);
      };
    }
    const fracture=new T.MeshBasicMaterial({color:0xd7ecff,transparent:true,depthWrite:false});
    function mesh(parent,geo,mat,x=0,y=0,z=0){
      const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
    }
    function box(parent,mat,x,y,z,w,h,d,angle=0){
      const geo=new T.BoxGeometry(w,h,d);
      if(mat===stone||mat===coping)stoneUV(geo,x,y);
      const m=mesh(parent,geo,mat,x,y,z);m.rotation.z=angle;return m;
    }
    function stoneUV(geo,x,y){
      const {position:p,normal:n,uv}=geo.attributes;
      for(let i=0;i<p.count;i++){
        const u=Math.abs(n.getX(i))>.7?p.getZ(i):p.getX(i)+x;
        const v=Math.abs(n.getY(i))>.7?p.getZ(i):p.getY(i)+y;
        uv.setXY(i,u*.23,v*.23);
      }
    }
    // 每一道斷面共用同一組凹凸頂點，閉合時不透光。
    function slab(parent,poly,z,depth,mat){
      const s=new T.Shape(poly.map(p=>new T.Vector2(...p)));
      const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,steps:1});
      geo.translate(0,0,z-depth*.5);stoneUV(geo,0,0);mesh(parent,geo,mat);
    }
    function rail(g,x0,x1){
      const n=Math.ceil(Math.abs(x1-x0)/1.6);
      for(let i=0;i<=n;i++){
        const x=x0+(x1-x0)*(i+.06)/(n+.12);
        box(g,edges,x,4.04,.98,.054,.91,.054);
        box(g,bronze,x,3.65,.98,.15,.1,.15);
      }
      for(const y of [3.98,4.5])box(g,edges,(x0+x1)*.5,y,.98,Math.abs(x1-x0),.045,.055);
    }
    function combine(g){
      const merged=mergeMeshesByMaterial(T,g.children,g);
      for(const m of g.children)m.geometry.dispose();
      g.clear();g.add(...merged);
    }
    // 將橋欄、螺栓、補強肋烘進各自的母件，每組只繞自己的支點轉動。
    function release(g,x,y,z,at,roll,push,twist){
      combine(g);
      for(const m of g.children)m.geometry.translate(-x,-y,-z);
      g.position.set(x,y,z);dyke.add(g);
      parts.push({g,rest:g.position.clone(),at,roll,push,twist});
    }
    function gate(x,side,half,central){
      const g=central?new T.Group():fixed;
      const centre=x+side*half*.5, width=half-.022;
      box(g,steel,centre,1.22,.87,width,3.42,.27);
      for(const dx of [-.45,.45])box(g,edges,centre+dx*width,1.32,1.06,.094,3.14,.11);
      for(const y of [.2,1.52,2.84])box(g,edges,centre,y,1.07,width,.13,.14);
      for(const j of [-1,1]){
        const y=1.52+j*.66,span=width*.82;
        box(g,edges,centre,y,1.035,Math.hypot(1.26,span),.1,.09,Math.atan2(j*side*1.26,span));
        for(const dx of [-.45,.45])for(const dy of [-.4,0,.4]){
          mesh(g,new T.CylinderGeometry(.038,.038,.04,6),bronze,centre+dx*width,y+dy,1.132).rotation.x=Math.PI/2;
        }
        box(g,bronze,x+side*(half-.17),y,1.155,.46,.17,.075);
        mesh(g,new T.CylinderGeometry(.093,.093,.37,10),edges,x+side*half,y,1.17);
      }
      if(central)release(g,x+side*half,.02,1.05,8.44+(side>0?.21:0),1.31,2.7,side*.19);
    }
    for(const s of [-1,1]){
      gate(0,s,2.1,true);
      const x=s*10;
      for(const leaf of [-1,1])gate(x,leaf,1.53,false);
      for(const [l,r] of [[3.42,8.47],[11.53,DY.len*.5]]){
        const mid=s*(l+r)*.5;
        box(fixed,stone,mid,1.06,0,r-l,4.52,3.12);
        box(fixed,stone,mid,-.14,.14,r-l,1.24,3.33);
        for(const edge of [l+.27,r-.27]){
          const a=s*edge;
          box(fixed,stone,a,1.14,1.59,.55,4.34,.61);
          box(fixed,coping,a,3.19,1.6,.79,.22,.79);
        }
      }
      box(fixed,stone,x,3.12,0,3.06,.4,3.12);
      box(fixed,coping,s*10.21,3.46,0,13.58,.28,3.58);
      rail(fixed,s*3.42,s*17);
      // 消波塊與基礎碎石：灰岩掃描，載入後擺上
      for(let j=0;j<21;j++){
        rubble.push({r:.29+random()*.47,x:s*(3.46+random()*4.5),z:1.77+random()*.75,k:.6+random()*.55,rx:random(),ry:random()*3,rz:random()});
      }
      // 立墩先從水線附近剪裂，沿斜裂口向上擴展。
      const path=(y,a)=>Array.from({length:12},(_,j)=>{
        const tilt=a*(.14+.078*s), rough=j>0&&j<11?(random()-.5)*.28:0;
        return [s*(2.1+j*.12),y+tilt*j/11+Math.abs(a)*rough];
      });
      const levels=[path(-1.3,0),path(.21,1),path(1.11+s*.14,-1),path(1.94-s*.1,1),path(2.72+s*.07,-1),path(3.32,0)];
      for(let j=0;j<5;j++){
        const g=j?new T.Group():fixed;
        slab(g,[...levels[j],...levels[j+1].slice().reverse()],0,3.32,stone);
        if(j){
          const h=levels[j][0][1];
          release(g,2.76*s,h+.38,0,8.7+.14*j+(s>0?.18:0),.49+random()*.58,1.6+random(),s*(random()-.67)*.72);
          const points=levels[j].map(([x,y])=>new T.Vector3(x,y,1.67));
          const crack=new T.Line(new T.BufferGeometry().setFromPoints(points),fracture);
          dyke.add(crack);
          seams.push({crack,at:2.4+j*.86+(s>0?.73:0)});
        }
      }
    }
    combine(fixed);
    rocks(own=>{
      rubble.forEach((p,i)=>dyke.add(placeRock(T,own,i,[p.x,-.06,p.z],[p.r*2.5,p.r*2.5*(.7+p.k*.5),p.r*2.5],p.ry*2,p.rx*.4,p.rz*.4)));});
    const cuts=[-3.42,-2.1,-.72,.69,2.1,3.42];
    for(let i=0;i<5;i++){
      const l=cuts[i],r=cuts[i+1],mid=(l+r)*.5, g=new T.Group();
      if(i>0&&i<4)box(g,stone,mid,3.12,0,r-l,.4,3.12);
      box(g,coping,mid,3.46,0,r-l,.28,3.58);
      rail(g,l,r);
      if(i===1||i===3){
        box(g,steel,mid,3.86,0,.47,.53,.54);
        mesh(g,new T.CylinderGeometry(.19,.19,.72,12),bronze,mid,4.16,0).rotation.z=Math.PI/2;
        mesh(g,new T.TorusGeometry(.27,.034,6,18),edges,mid,4.16,.31);
        for(let j=0;j<3;j++)box(g,edges,mid,4.16,.31,.53,.028,.03,j*Math.PI/3);
      }
      release(g,mid,3.37,0,9.08+Math.abs(i-2)*.16+i*.056,.8+random()*.6,1.35+random(),(2-i)*.64);
    }
    // 小石屑共用一份幾何，按時間直接計算彈道，不受更新頻率影響。
    const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),coping,72);
    const sample=new T.Object3D(),seeds=[];
    chips.frustumCulled=false;dyke.add(chips);
    for(let i=0;i<72;i++){
      const s=i%2?1:-1;
      seeds.push({x:s*(2.15+random()),y:.7+random()*2.66,at:7.84+random()*1.8,vx:random()*3-1.5,vy:random()*3,vz:1+random()*2,r:.035+.135*random()});
    }
    const cv=document.createElement('canvas');cv.width=cv.height=64;
    const ctx=cv.getContext('2d'),rad=ctx.createRadialGradient(32,32,0,32,32,32);
    rad.addColorStop(0,'rgba(255,255,255,.82)');rad.addColorStop(.39,'rgba(255,255,255,.4)');rad.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=rad;ctx.fillRect(0,0,64,64);
    const soft=new T.CanvasTexture(cv);
    function plume(n,size){
      const g=new T.BufferGeometry(), p=new T.Float32BufferAttribute(new Float32Array(3*n),3);
      g.setAttribute('position',p);
      const m=new T.PointsMaterial({color:0xbad2e2,transparent:true,map:soft,size,depthWrite:false});
      const cloud=new T.Points(g,m);cloud.frustumCulled=false;cloud.renderOrder=5;dyke.add(cloud);
      const spray=Array.from({length:n},()=>[random(),random()-.5,random(),random(),random()]);
      return (t,k)=>{
        cloud.visible=k>0;if(!k)return;
        m.opacity=k*(size>.25?.29:.83);
        for(let i=0;i<n;i++){
          const [phase,lateral,distance,rise,velocity]=spray[i], a=(t*(.66+velocity*.63)+phase)%1;
          const y=.11+a*(1-a)*(.46+rise*rise*(1.42+(size>.25?5.4:9.4)*k));
          p.setXYZ(i,lateral*(4.05+2.36*a),y,1.24+distance*1.2+a*(.93+velocity*2.61));
        }
        p.needsUpdate=true;
      };
    }
    const spray=plume(425,.12),mist=plume(136,1.08);
    const hit=new T.Vector3(),impacts=[2.8,5.5,7.49,8.7,9.21,9.62,10.06,10.52,11.26,12.8];
    let last=-1;
    dyke.addEventListener('removed',()=>{chips.dispose?.();textures.forEach(tex=>tex.dispose());});
    return t=>{
      const elapsed=t-8.44;
      const pressure=clamp01((t-2)/6);
      fracture.opacity=.12+pressure*.51;
      for(const {crack,at} of seams){
        crack.visible=t>at&&elapsed<.34;
        if(crack.visible)crack.geometry.setDrawRange(0,Math.ceil(clamp01((t-at)/1.42)*12));
      }
      for(const q of parts){
        const a=Math.max(0,t-q.at), gate=q.at<8.7;
        q.g.visible=a<1.56;if(!q.g.visible)continue;
        q.g.position.copy(q.rest);
        const turn=gate?clamp01(a/.82):Math.min(a,1.21);
        q.g.rotation.set(q.roll*turn,q.twist*turn*.35,q.twist*turn);
        q.g.position.z+=q.push*(gate?Math.max(0,a-.42):a);
        if(gate)q.g.position.z+=pressure*pressure*(.08+.019*Math.sin(t*18));
        const fall=gate?Math.max(0,a-.45):a;
        q.g.position.y-=4.905*fall*fall;
      }
      chips.visible=t>7.84&&t<11.3;
      if(chips.visible){
        let count=0;
        for(const q of seeds){
          const a=t-q.at, y=q.y+q.vy*a-4.905*a*a;
          if(a<0||y<-.18)continue;
          sample.position.set(q.x+q.vx*a,y,1.78+q.vz*a);sample.scale.set(q.r,q.r*.62,q.r*.79);
          sample.rotation.set(4*a,3*a,q.x);sample.updateMatrix();chips.setMatrixAt(count++,sample.matrix);
        }
        chips.count=count;chips.instanceMatrix.needsUpdate=true;
      }
      const intensity=clamp01((t-7.09)*.25+clamp01(elapsed*2.5))*(1-.69*clamp01((elapsed-2.6)/2.6));
      spray(t,intensity);mist(t,intensity);
      if(t<last)last=-1;
      for(const at of impacts){
        if(last>=at||t<at)continue;
        const heavy=at>8.6;
        dyke.localToWorld(hit.set(Math.sin(at*4)*2.2,0,heavy?3.4:1.32));
        spl(hit.x,hit.z,heavy?22:10,heavy?2.5:1.1);
        W.addRipple?.(hit.x,hit.z,heavy?6:2);
      }
      last=t;
    };
  })();
  // 堤防崩塌和波前共用同一個強度，透過水面著色器呈現。
  const floodM={set opacity(k){flow.y=k;}};
  const fromD=new T.Vector3(DY.x,0,DY.z), toD=new T.Vector3(0,0,-6);
  function setFlood(k){flow.x=fromD.distanceTo(toD)*k;return fromD.clone().lerp(toD,k);}
  const spl=(x,z,n,s)=>{ if(c.P&&c.P.splash) c.P.splash(x,0,z,n,s); };
  const sc={};
  // 結局專用月光：冷藍色的平行光，讓夜景裡的石堤、滄淵、船看得清楚
  const moonL=keep(new T.DirectionalLight(0x92b9ed,1.21)), fillL=keep(new T.HemisphereLight(0x7798ba,0x1a2531,.46)); moonL.position.set(-60,45,-20); moonL.target.position.set(0,0,-30); keep(moonL.target);
  // 螢火蟲：岸邊與浮萍間一閃一閃、慢慢飄
  const FN=115, ffP=new Float32Array(FN*3), ffB=[]; for(let i=0;i<FN;i++){ const a=Math.random()*6.283, r=10+Math.random()*26; ffB.push([-10+Math.cos(a)*r,.6+Math.random()*2.2,-22+Math.sin(a)*r*.8,Math.random()*6]); }
  const ffG=new T.BufferGeometry(); ffG.setAttribute('position',new T.BufferAttribute(ffP,3));
  const ffTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(16,16,0,16,16,16); rg.addColorStop(0,'rgba(255,255,210,1)'); rg.addColorStop(.3,'rgba(220,255,150,.6)'); rg.addColorStop(1,'rgba(200,255,120,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
  const ffM=new T.PointsMaterial({map:ffTex,size:.084,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,color:0xe8ffb0,fog:false}), ff=new T.Points(ffG,ffM); ff.frustumCulled=false;
  function ffTick(t){ for(let i=0;i<FN;i++){ const b=ffB[i]; ffP[i*3]=b[0]+Math.sin(t*.3+b[3])*.8; ffP[i*3+1]=b[1]+Math.sin(t*.7+b[3]*2)*.25*(Math.sin(t*2.3+b[3])>.2?1:.2); ffP[i*3+2]=b[2]+Math.cos(t*.25+b[3])*.8; } ffG.attributes.position.needsUpdate=true; }
  // 魚群躍出水面：用遊戲裡的真實魚模型，拋物線跳起、落水濺起水花
  const JF=['models/bluegill.glb','models/lmbass.glb','models/fish_golden.glb','models/crappie.glb'], jumps=[];
  JF.forEach(u=>load(u,()=>{}));
  function jump(x,z){ const u=JF[Math.floor(Math.random()*JF.length)], g=cache[u]; if(!g) return; const o=g.scene.clone(true); o.traverse(m=>{ m.frustumCulled=false; });
    const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); if(u==='models/lmbass.glb')o.rotation.y=Math.PI/2; o.scale.setScalar(.45/Math.max(sz.x,sz.y,sz.z)); const w=new T.Group(); w.add(o); keep(w);
    const dir=Math.random()*6.283; jumps.push({w,x,z,dx:Math.cos(dir),dz:Math.sin(dir),t:0,h:.8+Math.random()*.7}); spl(x,z,8,1); W.addRipple&&W.addRipple(x,z,2); }
  function updJumps(dt){ for(let i=jumps.length-1;i>=0;i--){ const j=jumps[i]; j.t+=dt; const u=j.t/1.1;
    j.w.position.set(j.x+j.dx*u*1.6,.2+j.h*4*u*(1-u),j.z+j.dz*u*1.6); j.w.rotation.set(0,-Math.atan2(j.dz,j.dx),(.5-u)*2.2);
    if(u>=1){ spl(j.w.position.x,j.w.position.z,10,1.1); W.addRipple&&W.addRipple(j.w.position.x,j.w.position.z,2.5); S.remove(j.w); jumps.splice(i,1); } } }
  // 林秋月（生前的模樣）與她提的燈；只有完成隱藏章節「湖裡還有人等燈」的玩家才會看到她
  const met=!!(c.save&&c.save.story&&c.save.story.done&&c.save.story.done.indexOf('lantern')>=0);
  // 林秋月：鬼魂模樣（和湖邊遇見的是同一個）與生前模樣（十歲、白洋裝）兩個模型疊在同一處，用透明度交錯，月光照到她時慢慢變回生前的樣子
  const heng=new T.Group(), hGhost=new T.Group(), hAlive=new T.Group(); heng.add(hGhost); heng.add(hAlive);
  const setOp=(o,a)=>o.traverse(m=>{ if(m.isMesh&&m.material){ const blend=a<.997||!!m.userData.soft; if(m.material.transparent!==blend){m.material.transparent=blend;m.material.needsUpdate=true;} m.material.opacity=a; m.visible=a>.01; } });
  /* 真人比例的演員：動作捕捉＋即時對嘴、眨眼；提燈、划槳、牽手時手真的握在東西上 */
  function actor(name,dst,key,o,ready){ pending++; window.__CAST.load(name,g=>{ pending--; if(!g||disposed) return; const hc=createFolk(T,g,o); dst.add(hc.root); dst.updateMatrixWorld(true); window['__'+key+'CtlE']=hc;
    hc.isVis=()=>{ for(let q=dst;q;q=q.parent) if(!q.visible) return false; return true; };
    rigs.push({control:hc,k:key==='girl'?'heng':'old',rig:{pose:p=>{ hc.set('hy',p.headYaw||0); hc.set('hp',(p.headPitch||0)*1.2); hc.set('hr',p.headRoll||0); hc.set('walk',p.walk||0); hc.set('lean',p.lean||0); }}}); ready?.(hc); wade(hc.root); }); }
  /* 結局的她：和湖邊遇見的是同一個人，神情哀傷 */
  pending++; window.__WRAITH.load(g=>{ pending--; if(!g||disposed) return; const hc=createWraith(T,g,{water:()=>0}); hGhost.add(hc.root); hGhost.updateMatrixWorld(true); window.__linCtlE=hc; hc.expr(5); hc.settle();
    rigs.push({control:hc,k:'ghost',rig:{pose:p=>{ hc.set('hy',p.headYaw||0); hc.set('hp',(p.headPitch||0)*1.4); hc.set('hr',p.headRoll||0); hc.set('reach',p.reach||0); hc.set('walk',(p.walk||0)*.62); }}}); wade(hc.root); });
  actor('lin',hAlive,'girl',{height:1.36,role:'girl'});   // 生前的林秋月：十歲的小女孩
  // 老漁人：只在最後的晨光裡出現，戴著他的舊漁夫帽
  const oldG=new T.Group(); actor('lao',oldG,'old',{height:1.67,role:'old'},hc=>load('models/village/fishermans_hat.glb',g=>{ const hat=g.scene.clone(true),bx=new T.Box3().setFromObject(hat),sz=bx.getSize(new T.Vector3()),ct=bx.getCenter(new T.Vector3()),w=new T.Group(),k=.335/Math.max(sz.x,sz.z);
    hat.position.set(-ct.x,-bx.min.y,-ct.z); w.add(hat); w.scale.setScalar(k); const hd=hc.bones.Head; hc.root.updateMatrixWorld(true); const c0=hd.getWorldPosition(new T.Vector3()),iq=hd.getWorldQuaternion(new T.Quaternion()).invert(),sc=hd.getWorldScale(new T.Vector3()).x; hd.add(w); w.scale.multiplyScalar(1/sc); w.quaternion.copy(iq); w.position.set(0,.118,.012).applyQuaternion(iq).divideScalar(sc); void c0; }));
  // 林秋月的舊髮簪：天亮時留在老漁人的椅子上
  const pin=new T.Group(); load('item_hairpin.glb',g=>{ const o=g.scene.clone(true); o.traverse(m=>{ m.frustumCulled=false; }); const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()); o.scale.setScalar(.2/Math.max(sz.x,sz.y,sz.z,1e-6)); pin.add(o); });
  const hengLook=(x,z)=>Math.atan2(x-heng.position.x,z-heng.position.z);
  const lamp2=new T.Group(), lamp2L=new T.PointLight(0xffb866,0,8,1.6); lamp2.add(lamp2L);
  load('models/lantern.glb',g=>{ const o=g.scene.clone(true); o.scale.setScalar(.15);   /* 小女孩提的燈：約 30 公分（原本快半公尺） */ o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; const mt=m.material; if(mt&&mt.map){ m.material=mt.clone(); m.material.emissive=new T.Color(0xffc070); m.material.emissiveMap=mt.map; m.material.emissiveIntensity=.75; lanternGlass(m.material); } } }); lamp2.add(o); });
  // 木槳（單葉）：上手握住槳頭的橫把，下手握桿，槳葉在右舷。位置由兩手決定，槳葉過水線才留下波紋。
  const oar=new T.Group(),wood=new T.MeshStandardMaterial({color:0xffffff,roughness:.62,map:(()=>{ const n=64,q=new Uint8Array(n*256*4); for(let y=0;y<256;y++) for(let x=0;x<n;x++){ const g=.62+.16*Math.sin(x*.55+2.1*Math.sin(y*.021+x*.05))+.10*Math.sin(x*2.3+y*.013)+.10*(Math.random()-.5),k=(y*n+x)*4; q[k]=Math.min(255,g*143);q[k+1]=Math.min(255,g*97);q[k+2]=Math.min(255,g*59);q[k+3]=255; } const t=new T.DataTexture(q,n,256,T.RGBAFormat); t.encoding=T.sRGBEncoding; t.wrapS=t.wrapT=T.RepeatWrapping; t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.magFilter=T.LinearFilter; t.needsUpdate=true; return t; })()});
  { const shaft=new T.Mesh(new T.CylinderGeometry(.0135,.0145,.75,12),wood); shaft.rotation.z=Math.PI*.5; shaft.position.x=.315; oar.add(shaft);
    const knob=new T.Mesh(new T.CylinderGeometry(.0125,.0125,.105,10),wood); knob.position.x=-.055; oar.add(knob);
    const sh=new T.Shape(); sh.moveTo(0,-.014); sh.bezierCurveTo(.05,-.03,.09,-.072,.17,-.076); sh.lineTo(.40,-.080); sh.bezierCurveTo(.47,-.078,.49,-.05,.49,0); sh.bezierCurveTo(.49,.05,.47,.078,.40,.080); sh.lineTo(.17,.076); sh.bezierCurveTo(.09,.072,.05,.03,0,.014);
    const bg=new T.ExtrudeGeometry(sh,{depth:.007,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:8}); bg.translate(0,0,-.0035); const uvs=bg.attributes.uv; for(let n=0;n<uvs.count;n++) uvs.setXY(n,uvs.getY(n)*4,uvs.getX(n)*2); const blade=new T.Mesh(bg,wood); blade.position.x=.67; blade.scale.set(.86,.90,1); oar.add(blade); oar.traverse(m=>{ m.castShadow=!!m.isMesh; }); }
  const left=new T.Vector3(),right=new T.Vector3(),axis=new T.Vector3(),tip=new T.Vector3(),oarN=new T.Vector3(),oarY=new T.Vector3(),oarM=new T.Matrix4();
  function strokeOar(t){
    const ctl=window.__girlCtlE;if(!ctl)return;
    ctl.grip('L',left);ctl.grip('R',right);
    oar.position.copy(left);axis.subVectors(right,left).normalize();
    // 槳面要正對前進方向，水才吃得住
    oarN.set(0,0,1).applyQuaternion(heng.quaternion);oarN.addScaledVector(axis,-oarN.dot(axis)).normalize();oarY.crossVectors(oarN,axis);
    oar.quaternion.setFromRotationMatrix(oarM.makeBasis(axis,oarY,oarN));
    tip.copy(oar.position).addScaledVector(axis,1.0);
    const wet=tip.y<sw(tip.x,tip.z,rt)+.03;
    if(wet&&!sc.wet){window.SceneSound?.play('paddle',.85,-.35);spl(tip.x,tip.z,6,.36);W.addRipple(tip.x,tip.z,.23);}
    if(!wet&&sc.wet)spl(tip.x,tip.z,4,.22);
    sc.wet=wet;
  }
  // 第三幕：月光灣的岩石與霜汐（玩家設定圖生成的 3D 模型），夜裡用自己的貼圖微微發光
  const BAY=new T.Vector3(-12,0,-44), merG=new T.Group(), merW=new T.Group(); merG.add(merW); merG.position.copy(BAY);
  // 只取石組裡的一顆石頭，半露出水面放在她身後，不要整組散在鏡頭前
  rocks(own=>{
    for(const [i,x,y,z,w,ry] of [[4,-1.05,.02,-.95,1.75,.6],[1,.35,-.16,-1.45,1.25,2.2],[5,-2.05,-.14,-.25,.85,4.0]]){const m=placeRock(T,own,i,[x,y,z],w,ry);m.frustumCulled=false;merG.add(m);}});
  pending++; window.__SIREN?.make({water:()=>sw(merW.getWorldPosition(new T.Vector3()).x,merG.position.z,rt)},ctl=>{ pending--; if(!ctl||disposed)return;
    ctl.group.position.y=.571; merW.add(ctl.group); merW.updateMatrixWorld(true); window.__merCtlE=ctl;                       // 頭頂離水面 1.52 公尺，鏡頭照這個高度取景
    rigs.push({control:ctl,k:'mer',rig:{pose:p=>{ ctl.swim(Math.min(.9,(p.tail||.1)*1.5)); ctl.head(p.headYaw||0,p.headPitch||0); }}}); wade(ctl.group); });   // 結局的霜汐：真人動作、完整表情，魚尾沒在淺水裡
  const merL=new T.PointLight(0xcfe0ff,0,7,1.5); merL.position.set(-1.35,1.5,.65); merG.add(merL);
  E.setCast?.({king,merG,merW,heng,lampG,lamp2});
  // 最亮的那片月鱗：從霜汐手上飄進提燈，燈火由暖黃變成月光色
  const scaleTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), rg=g.createRadialGradient(32,32,0,32,32,32); rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(.25,'rgba(210,230,255,.85)'); rg.addColorStop(1,'rgba(160,200,255,0)'); g.fillStyle=rg; g.fillRect(0,0,64,64); return new T.CanvasTexture(cv); })();
  // 接觸陰影只存在於碼頭分鏡，沿著簪頭和簪身分開投影。
  const seatedShadow=new T.Group();
  for(const [x,z,w,d,angle] of [[.486,-2.666,.147,.118,1.08],[.387,-2.718,.025,.157,1.08]]){
    const shade=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:scaleTex,color:0x090604,transparent:true,opacity:.78,depthWrite:false}));
    shade.rotation.set(-Math.PI/2,angle,0,'YXZ');
    shade.position.set(x,memorialDeck+.429,z);
    seatedShadow.add(shade);
  }
  // The loose scale is a cupped piece of nacre with individually modelled growth lines.
  const scaleOrigin=new T.Vector3(),scaleEnd=new T.Vector3();
  const moonScale=new T.Group(),jewel=new T.Group();moonScale.add(jewel);
  const nacre=new T.MeshPhysicalMaterial({color:0x5498b4,roughness:.26,metalness:.51,
    clearcoat:.7,emissive:0x254272,emissiveIntensity:.59,side:T.DoubleSide});
  const shellGeo=new T.SphereGeometry(1,24,16),shellPos=shellGeo.attributes.position;
  for(let j=0;j<shellPos.count;j++){
    const x=shellPos.getX(j),y=shellPos.getY(j),z=shellPos.getZ(j);
    shellPos.setXYZ(j,.026*x*(1+.27*y),.038*y,.0032*z+.006*(x*x+.36*y*y));
  }
  shellGeo.computeVertexNormals();jewel.add(new T.Mesh(shellGeo,nacre));
  const ribbon=new T.MeshStandardMaterial({color:0xabdaff,emissive:0x537baa,metalness:.54,roughness:.23});
  for(let j=0;j<5;j++){
    const y=.014-j*.0065;
    const arc=new T.QuadraticBezierCurve3(new T.Vector3(-.019,y+.005,.007),new T.Vector3(0,y-.012,.003),new T.Vector3(.019,y+.005,.007));
    jewel.add(new T.Mesh(new T.TubeGeometry(arc,12,.00071,4,false),ribbon));
  }
  const aura=new T.Sprite(new T.SpriteMaterial({map:scaleTex,color:0x9de0ff,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  aura.scale.set(.17,.19,1);moonScale.add(aura);
  const silverC=new T.Color(0xcfe0ff), warmC=new T.Color(0xffb866);
  // 霜汐游走時留下的銀光尾跡
  const trail=[]; function trailDot(x,y,z){ const sp=new T.Sprite(new T.SpriteMaterial({map:scaleTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,opacity:.9})); const size=.035+.062*Math.random(); sp.scale.set(size,size,1); sp.position.set(x,y,z); keep(sp); trail.push({sp,t:0}); }
  function updTrail(dt){ for(let i=trail.length-1;i>=0;i--){ const d=trail[i]; d.t+=dt; d.sp.material.opacity=Math.max(0,.64-d.t*.52); d.sp.position.y+=dt*.08; if(d.t>1.25){ S.remove(d.sp); trail.splice(i,1); } } }
  const merFace=()=>Math.atan2(CAMB.x-BAY.x,CAMB.z-BAY.z), CAMB=new T.Vector3(-10,1.45,-37.2);
  // 第四幕：碼頭盡頭（碼頭木板高 0.8 公尺、湖那一端在 z=-3.2）老漁人的舊椅子（Poly Haven WoodenChair_01）與靠在椅邊的竹竿
  // 老漁人的椅子：和小屋裡同款的舊搖椅（Poly Haven Rockingchair_01），面向湖
  const memo=makeMemorial(load), chair=memo.chair, pole=memo.pole;
  // 手記：真實紙張貼圖（ambientCG Paper001，CC0），老漁人的字一個字一個字浮現；最後一行是你自己的字
  const fl=document.createElement('link'); fl.rel='stylesheet'; fl.dataset.optionalAsset='';   /* 字型抓不到就用手機內建的楷體，不要跳錯誤 */ fl.href='https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC&display=swap';
  const LETTER=['孩子：','如果你讀到這一頁，代表月潮回來了。','我這輩子沒能把秋月帶回家，','所以想讓另一個孩子回家。','秋月，那天是妳的生日。我答應過要早點回家。','這件事我做了四十年，最後還是交給了你。','對不起，也謝謝你。','湖就交給你了。記得——','湖會告訴你很多事，只要你願意等。'];
  const MINE='月潮回來了。換我守著這片湖。';
  /* 信紙：直向一欄；手機橫放時攤成兩欄，整封信都在畫面裡，不會往上下長出去 */
  if(!document.getElementById('endPageCss')){ const st2=document.createElement('style'); st2.id='endPageCss'; st2.textContent=`
.endPage{position:fixed;left:50%;top:50%;transform:translate(-50%,-52%) rotate(-1.2deg);width:min(330px,84vw);min-height:min(58vh,520px);max-height:86vh;padding:30px 26px 26px;z-index:41;pointer-events:none;opacity:0;transition:opacity 1.4s ease;background:linear-gradient(rgba(214,180,120,.42),rgba(150,110,60,.32)),url(end_paper.jpg) center/cover;box-sizing:border-box;box-shadow:0 18px 50px rgba(0,0,0,.65),inset 0 0 60px rgba(90,60,20,.45);border-radius:3px;font-family:'LXGW WenKai TC','Kaiti TC','STKaiti','BiauKai',serif;color:#2c1e0e;font-size:clamp(15.500px,2.15vh,18px);line-height:2.05;letter-spacing:.04em}
.endPage .mine{margin-top:14px;color:#1d3150;font-size:1.06em;border-top:1px dashed rgba(60,40,20,.35);padding-top:10px;break-inside:avoid}
@media (orientation:landscape) and (max-height:560px){.endPage{width:min(680px,80vw);min-height:0;height:min(76vh,360px);padding:20px 30px 16px;font-size:clamp(13px,3.75vh,17px);line-height:1.78;transform:translate(-50%,-50%) rotate(-.7deg)}.endPage>.in{height:100%;column-count:2;column-gap:40px;column-fill:auto;column-rule:1px solid rgba(80,54,24,.16)}.endPage .mine{margin-top:10px;padding-top:7px}}`.replace('15.500px','15.5px'); document.head.appendChild(st2); }
  const page=document.createElement('div'); page.className='endPage';
  const pageIn=document.createElement('div'), pageTxt=document.createElement('div'), pageMine=document.createElement('div'); pageIn.className='in'; pageMine.className='mine';
  pageIn.append(pageTxt,pageMine); page.appendChild(pageIn);
  const FULL=LETTER.join('\n'); let pn=0, pm=0;
  function writePage(dt){
    if(dt>0&&pn===0)window.AnglerVoice?.say('letter-old','film',16.7);
    if(dt>0&&pn>=FULL.length&&pm===0)window.AnglerVoice?.say('letter-player','film',5);
    if(pn<FULL.length){ pn=Math.min(FULL.length,pn+dt*7.5); } else if(pm<MINE.length){ pm=Math.min(MINE.length,pm+dt*5); }
    const a=FULL.slice(0,Math.floor(pn)); pageTxt.innerHTML=a.replace(/\n/g,'<br>')+(pn<FULL.length?'<span style="opacity:.35">▍</span>':'');
    pageMine.textContent=pn>=FULL.length?MINE.slice(0,Math.floor(pm)):''; pageMine.style.display=pn>=FULL.length?'block':'none'; return pn>=FULL.length&&pm>=MINE.length; }
  // 回憶：三十年前的颱風夜。畫面褪色、暴雨、閃電；浮萍灣的小木棧橋、林秋月划出去的小船
  const fbCan=W.renderer.domElement, fbFilter=on=>{ fbCan.style.filter=on?'saturate(.75) contrast(1.05) brightness(.9)':'';
    window.__wxOverride=on?{r:.9,f:.29,c:1}:{c:.08,r:0,f:.055}; };
  const flash=document.createElement('div'); flash.style.cssText='position:absolute;inset:0;background:#dfe8ff;opacity:0;pointer-events:none;transition:opacity .08s';
  const RN=2330, rainP=new Float32Array(RN*6), rainG=new T.BufferGeometry(); rainG.setAttribute('position',new T.BufferAttribute(rainP,3));
  const rainS=[]; for(let i=0;i<RN;i++) rainS.push([(Math.random()-.5)*24,Math.random()*14,(Math.random()-.5)*24]);
  const rain=new T.LineSegments(rainG,new T.LineBasicMaterial({color:0xc7dcef,transparent:true,opacity:.34,depthWrite:false})); rain.frustumCulled=false;
  function rainTick(P,dt){ for(let i=0;i<RN;i++){ const r=rainS[i]; r[1]-=dt*16; r[0]+=dt*(3.3+2.1*Math.sin(rt*1.5)); if(r[1]<-1){ r[1]=13; r[0]=(Math.random()-.5)*24; r[2]=(Math.random()-.5)*24; }
      const near=i<740?.57:1,x=P.x+r[0]*near, y=r[1]*near, z=P.z+r[2]*near; const j=i*6, dy=.13+.19*(i%7)/6;
      rainP[j]=x; rainP[j+1]=y; rainP[j+2]=z;
      rainP[j+3]=x-dy*(.21+.13*Math.sin(rt*1.5)); rainP[j+4]=y+dy;rainP[j+5]=z; } rainG.attributes.position.needsUpdate=true; if(Math.random()<dt*14) W.addRipple&&W.addRipple(P.x+(Math.random()-.5)*10,P.z-3-Math.random()*8,.24); }
  const pier=new T.Group(); { const tex=new T.TextureLoader(),map=tex.load('models/home/dark_wood_diff.jpg');
    map.encoding=T.sRGBEncoding;
    const wm=new T.MeshStandardMaterial({map,normalMap:tex.load('models/home/dark_wood_nor.jpg'),roughnessMap:tex.load('models/home/dark_wood_rough.jpg'),roughness:.63});
    for(let i=0;i<9;i++){ const b=new T.Mesh(new T.BoxGeometry(1.3,.05,.22),wm); b.position.set(0,.55,-i*.25); b.rotation.y=(Math.random()-.5)*.04; pier.add(b); }
    for(const x of [-.6,.6]) for(const z of [0,-1.9]){ const p2=new T.Mesh(new T.CylinderGeometry(.06,.07,1.4,8),wm); p2.position.set(x,.1,z); pier.add(p2); } }
  pier.position.set(-5.4,0,-12.4);
  const boat=new T.Group(); load('models/canoe.glb',g=>{ const o=g.scene.clone(true); o.traverse(m=>{ m.frustumCulled=false; }); const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3());
    const L=Math.max(sz.x,sz.z); o.scale.setScalar(2.8/L); if(sz.x>sz.z) o.rotation.y=Math.PI/2; const b2=new T.Box3().setFromObject(o), c2=b2.getCenter(new T.Vector3()); o.position.set(-c2.x,-b2.min.y-.12,-c2.z); boat.add(o); });
  const title=document.createElement('div'); title.style.cssText='position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:41;pointer-events:none;color:#f2ecdf;font-family:serif;opacity:0;transition:opacity 1.6s ease';
  title.innerHTML='<div style="font-size:13px;letter-spacing:.6em;opacity:.7">終章之後</div><div style="font-size:34px;letter-spacing:.5em;margin-top:14px;color:#ffe3a3">月潮</div>';
  // 後日談終幕〈霜汐的邀請〉：同一套真實場景與角色，月光灣滿月夜，霜汐浮出水面說話，轉身鴨式潛水、魚尾翻出水面拍下，鏡頭跟著貼近水面後轉黑，接玩家的真人美人魚影片
  if(c.mode==='mermaid'){
    const ttl=document.createElement('div'); ttl.style.cssText=title.style.cssText;
    ttl.innerHTML='<div style="font-size:13px;letter-spacing:.6em;opacity:.7">後日談・終幕</div><div style="font-size:30px;letter-spacing:.45em;margin-top:14px;color:#f6d9e4">霜汐的邀請</div>';
    const smooth=x=>{ x=Math.min(1,Math.max(0,x)); return x*x*(3-2*x); };
    // 構圖：月亮在霜汐正後方——鏡頭、霜汐、月亮排成一直線，月光在水面鋪成一條路通到她身邊
    const HOUR=22.4, A=BAY.clone(), F=new T.Vector3(0,0,-1), R=new T.Vector3(1,0,0);
    const P3=(a,b,h)=>[A.x+F.x*a+R.x*b, h, A.z+F.z*a+R.z*b];
    const faceCam=()=>Math.atan2(-F.x,-F.z);
    /* 月亮在她背後，臉會整個暗掉：從鏡頭旁邊補一盞很柔的冷光，像水面反射上來的月色 */
    const fkH=new T.Vector3(),fkC=new T.Vector3(),faceKey=P=>{ const ctl=window.__merCtlE; if(!ctl?.eyes) return; ctl.eyes(fkH); fkC.copy(P); ctl.gaze?.(fkC.clone()); fkC.sub(fkH).normalize(); merL.color.setRGB(.80,.88,1); merL.position.copy(fkH).addScaledVector(fkC,1.0).sub(merG.position); merL.position.x+=fkC.z*.55; merL.position.z-=fkC.x*.55; merL.position.y+=.28; };
    const shots=[
      {d:5,hour:HOUR,sea:false,from:[[0,0,0],[0,0,0]],to:[[0,0,0],[0,0,0]],
        enter:()=>{ window.__wxOverride={c:.06,r:0,f:.04}; if(window.__MOONPH&&window.__MOONPH.fix) window.__MOONPH.fix(.5); // 用遊戲算月亮位置的同一個函式，依這一幕的時間算出月亮方向（不能用上一幀的值，那時時間還沒切到深夜）
          if(window.__MOONPH&&window.__MOONPH.dir) window.__MOONPH.dir(HOUR,md); else md.copy(W.U.uMoonDir.value); F.set(md.x,0,md.z); if(F.lengthSq()<1e-6) F.set(0,0,-1); F.normalize(); R.set(-F.z,0,F.x);
          // 依月亮方向把後面每一鏡的機位算出來
          shots[1].from=[P3(-15,1.6,1.7),P3(40,1.2,14)]; shots[1].to=[P3(-12,1.0,1.5),P3(30,.6,6.5)];
          shots[2].from=[P3(-6.2,.9,1.3),P3(0,0,.1)]; shots[2].to=[P3(-5,.7,1.2),P3(0,0,.45)];
          shots[3].from=[P3(-2.4,.4,.95),P3(0,0,.6)]; shots[3].to=[P3(-2.05,.32,.92),P3(0,0,.62)];
          shots[4].from=[P3(-5.2,1.1,1.4),P3(0,0,.3)]; shots[4].to=[P3(-3.2,.6,.38),P3(2.2,0,.05)];
          shots[0].from=shots[0].to=[P3(-15,1.6,1.7),P3(40,1.2,14)];
          E.layer().appendChild(ttl); E.fade(1); setTimeout(()=>ttl.style.opacity=1,300); sc.wait=0; },
        tick:(t)=>{ E.fade(1); if(t>3.6&&pending>0&&sc.wait<8){ sc.wait+=frameDt; return 'hold'; } if(t>3.6) ttl.style.opacity=0; },
        exit:()=>ttl.remove(), cleanup:()=>{ drop(); ttl.remove(); window.__wxOverride=null; if(window.__MOONPH&&window.__MOONPH.fix) window.__MOONPH.fix(null); merG.children.forEach(o=>o.visible=true); merW.traverse(m=>{ if(m.isMesh&&m.userData.emi0!=null){ m.material.emissiveIntensity=m.userData.emi0; delete m.userData.emi0; } }); }},
      // 一：滿月在灣上，鏡頭從月亮慢慢往下帶到水面；月光鋪成一條碎銀路；遠處水面輕輕一動
      {d:10.5,hour:HOUR,sea:false,from:null,to:null,
        enter:()=>{ keep(merG); merG.children.forEach(o=>{ if(o!==merW&&o!==merL) o.visible=false; });
          // 原本的結局裡她半身坐在岩石邊、自身微微發光；這裡她泡在水中，水面下的魚尾不能自己發亮，否則看起來像浮在水上
          merW.traverse(m=>{ if(m.isMesh&&m.material&&m.material.emissiveIntensity!=null){ if(m.userData.emi0==null) m.userData.emi0=m.material.emissiveIntensity; m.material.emissiveIntensity=.05; } }); merG.position.copy(A); merW.rotation.set(0,faceCam(),0); merW.position.set(0,-3,0); merG.visible=false; merL.intensity=0; sc.rp=0; },
        tick:(t,k,P,L)=>{ const up=1-smooth((t-2.5)/6); L.set(P.x+md.x*100,P.y+Math.max(4,md.y*100)*up+(1-up)*-1.5,P.z+md.z*100); if(t>6.6&&t<10){ sc.rp-=frameDt; if(sc.rp<=0){ sc.rp=.55; W.addRipple(A.x+(Math.random()-.5)*.6,A.z+(Math.random()-.5)*.6,.35); } } },
        subs:[[1.4,'滿月的夜晚，月光灣的水面亮了起來。','',4.8],[6.7,'遠處的水面，輕輕動了一下。','',3.2]]},
      // 二：霜汐從月光裡浮上來，看著你
      {d:10,hour:HOUR,sea:false,from:null,to:null,
        enter:()=>{ merG.visible=true; merW.rotation.set(0,faceCam(),0); merW.position.set(0,-2.6,0); merL.intensity=0; RP.mer.tail=.15; RP.mer.headYaw=0; sc.s1=0; sc.s2=0; },
        tick:(t,k,P)=>{ const r=smooth(t/3.2); merW.position.y=-2.6+1.93*r+Math.sin(t*.9)*.015*r; merW.rotation.x=(1-r)*.35; merL.intensity=.62*smooth((t-1.6)/1.6); faceKey(P);
          if(t>.25&&!sc.s1){ sc.s1=1; spl(A.x,A.z,26,.9); W.addRipple(A.x,A.z,.7); } if(t>2.2&&!sc.s2){ sc.s2=1; spl(A.x+.3,A.z+.2,10,.5); W.addRipple(A.x,A.z,.45); }
          RP.mer.headYaw=Math.sin(t*.5)*.08; RP.mer.headPitch=.08*Math.sin(t*2.1); },
        subs:[[4.0,'霜汐：「你替我們守住了這片湖。」','q',4.6]]},
      // 三：近景，她邀請你
      {d:8.5,hour:HOUR,sea:false,from:null,to:null,
        enter:()=>{ merW.rotation.set(0,faceCam(),0); merW.position.set(0,-.67,0); merL.intensity=.62; RP.mer.tail=.18; window.__merCtlE?.smile?.(9); },
        tick:(t,k,P)=>{ faceKey(P); merW.position.y=-.67+Math.sin(t*.9)*.015; RP.mer.headYaw=-.3*smooth((t-6)/2)+Math.sin(t*.4)*.06; RP.mer.headPitch=-.06+.085*Math.sin(t*1.8); },
        subs:[[1.0,'霜汐：「跟我來。」','q',3],[4.2,'霜汐：「這次，換我帶你看月光。」','q',3.8]]},
      // 四：轉身朝月亮、鴨式潛水，魚尾翻出水面拍下，鏡頭貼近水面後轉黑
      {d:6.8,hour:HOUR,sea:false,fadeOut:false,from:null,to:null,
        enter:()=>{ merW.rotation.order='YXZ'; merW.rotation.set(0,faceCam(),0); merW.position.set(0,-.67,0); sc.d1=0; sc.d2=0; sc.d3=0; },
        tick:(t)=>{ const ctl=window.__merCtlE, D=ctl?.duck?.(t)||{f:0,y:0,turn:0};
          merW.rotation.y=faceCam()+Math.PI*D.turn; merW.position.set(F.x*D.f,-.67+D.y,F.z*D.f);
          RP.mer.tail=t>1?.28:.14; RP.mer.headPitch=0; RP.mer.headYaw=0;
          const wp=merW.getWorldPosition(new T.Vector3());
          if(t>1.55&&!sc.d1){ sc.d1=1; spl(wp.x,wp.z,30,1.1); W.addRipple(wp.x,wp.z,.8); }
          if(t>2.95&&!sc.d2){ sc.d2=1; spl(wp.x,wp.z,30,1.0); W.addRipple(wp.x,wp.z,1.1); c.Snd&&c.Snd.splash&&c.Snd.splash(1.2); }
          if(t>3.5&&!sc.d3){ sc.d3=1; W.addRipple(wp.x,wp.z,.6); }
          if(t>4.8) E.fade(Math.min(1,(t-4.8)/1.4)); },
        exit:()=>{ window.__merCtlE?.level?.(); merW.rotation.order='XYZ'; merW.rotation.set(0,merFace(),0); merW.position.set(0,0,0); merG.position.copy(BAY); merG.visible=true; }}
    ];
    return shots;
  }
  return [
    // 開場：黑底片名〈月潮〉；同時等模型載完（最多 12 秒），避免主角還沒出現就開演
    {d:6,hour:20.4,sea:true,fadeOut:true,from:[[3.2,1.5,-3.5],[0,3.2,-28]],to:[[3.2,1.5,-3.5],[0,3.2,-28]],
      enter:()=>{ E.layer().appendChild(title); E.fade(1); setTimeout(()=>title.style.opacity=1,300); sc.wait=0; },
      tick:(t)=>{ E.fade(1); if(t>4.2&&pending>0&&sc.wait<8){ sc.wait+=frameDt; return 'hold'; } if(t>4.2) title.style.opacity=0; },
      exit:()=>{ title.remove(); }, cleanup:()=>title.remove()},
    // 序幕一：滄淵沉向深淵，沉到一半停住，抬頭看船頭的燈
    {d:13,hour:20.4,sea:true,from:[[2.4,1.7,-6.5],[0,2.42,-22]],to:[[1.3,1.45,-9.5],[0,1.52,-22]],
      enter:()=>{ keep(lampG); lampG.position.set(0,1.37,-2.58); lampL.intensity=.52; keep(king); king.position.set(0,-.78,-22); king.rotation.set(0,0,0); kingEye.intensity=1.2; sc.rip=0; },
      tick:(t)=>{ const sink=t<7?-.78-1.82*smooth01(t/7):t<9?-2.6+.3*Math.sin((t-7)/2*Math.PI/2):-2.3; king.position.y=sink+sw(0,-22,t)*.5; king.rotation.x=0; RP.king.headPitch=t>7?-.45*Math.min(1,(t-7)/2):0; RP.king.tail=.18;
        hangAtBow();
        sc.rip-=frameDt; if(sc.rip<=0&&t<7.5){ sc.rip=.6; W.addRipple&&W.addRipple((Math.random()-.5)*5,-22+(Math.random()-.5)*4,3+Math.random()*3); if(Math.random()<.5) spl((Math.random()-.5)*4,-20.5,8,1.4); } },
      subs:[[2.2,'滄淵沉回深淵之前，停了下來。','',4.2],[8,'他認出了船頭那盞舊提燈。','',4.6]]},
    // 序幕二：反打——從滄淵身後看向漁船上的燈
    {d:11,hour:20.45,sea:true,from:[[-5.2,5.4,-32.5],[0,1.5,-2.8]],to:[[-4,4.8,-30.5],[0,1.35,-2.8]],
      tick:(t,k,P,L)=>{
        hangAtBow();
        // Cut from the wide to the recognisable wick. A low camera leaves the boat behind the flame.
        if(t>5.48){const a=smooth01((t-5.48)/5.52);
          P.set(-1.34+.32*a,-.08+.24*a,-2.64+.63*a).add(lampG.position);L.copy(lampG.position);L.y-=.047;
        }
        king.position.y=-2.3+sw(0,-22,t)*.4+Math.sin(t*.6)*.08; lampL.intensity=.52+Math.sin(t*7)*.036; },
      subs:[[1,'他一直以為，是人偷走了月潮。','',4.4],[6,'他口中的「月潮」，\n是他的女兒——霜汐。','q big',4.8]]},
    // 第一幕一：月亮從雲後出來，月光在海面鋪成一條路
    {d:12,hour:20.5,sea:true,from:[[0,3.4,-1],[0,2.2,-60]],to:[[0,3.6,-1],[0,0,0]],
      enter:()=>{ flow.set(0,0,0,0); S.remove(king); S.remove(lampG); },
      tick:(t,k,P,L)=>{ L.set(P.x-24.6,P.y+21.5-25.5*smooth01((t-2.1)/8),P.z-100);
        flow.w=Math.min(.88,t/6); },
      subs:[[1.5,'那一夜，月亮從雲後出來。','',4.2],[6.4,'海面湧起銀色的大潮，\n一路往河口推過去。','',4.6]]},
    // 第一幕二：河口的老石堤，在浪裡一道一道裂開，中間崩出缺口
    {d:15,hour:21.2,sea:false,from:[[2.2,4.25,-79],[12,1.81,-98]],to:[[7.6,2.36,-84.4],[12,1.43,-97.6]],
      enter:()=>{ S.remove(lampG); S.remove(king);
        window.SceneSound?.warm('timber','thunder','surge1','surge2');sc.crack=0;
        keep(dyke);breach(0);floodM.opacity=0;
      },
      tick:(t,k,P,L)=>{
        breach(t);
        if(t>5.9&&sc.crack===0){window.SceneSound?.play('timber',1.2,.24);sc.crack=1;}
        const strike=t-8.61;
        if(strike>0&&sc.crack===1){sc.crack=2;window.SceneSound?.play('thunder',1.36);window.SceneSound?.play('surge',1.6,-.22);}
        if(strike>0){
          const impact=Math.exp(-1.67*strike);
          P.y+=.051*impact*Math.sin(38*strike);L.x+=.066*impact*Math.sin(26*strike);
          floodM.opacity=Math.min(.7,strike*.56);setFlood(Math.min(.35,strike*.06),t);
        }
      },
      subs:[[1,'河口的堤防，在浪裡一道一道裂開。','',4.4],[9.6,'四十年來關住的門，終於開了。','q',4.6]]},
    // 第一幕三：銀色的月潮順著窄灣灌進湖裡（接第二幕）
    {d:11,hour:21.3,sea:false,from:[[4,8.5,-78],[8,0,-62]],to:[[2,7.5,-38],[0,0,-12]],
      tick:(t,k)=>{ const head=setFlood(.35+.65*k,t); floodM.opacity=.7; if(Math.random()<frameDt*13) spl(head.x+(Math.random()-.5)*6,head.z,6,1); },
      subs:[[1.5,'月光順著河道流進湖裡。','',4.5]]},
    // 第二幕一：月潮流過倒木區與深水中央，魚群躍出水面、岸邊螢火飛起
    {d:13,hour:21.5,sea:false,from:[[-31,3.2,-33],[-22,.4,-17]],to:[[-12,2.6,-26],[2,.3,-12]],
      enter:()=>{ S.remove(dyke); flow.set(0,0,0,0); keep(ff); ffM.opacity=0; sc.jt=0; },
      tick:(t,k,P)=>{ flow.z=Math.min(.9,t/3); ffM.opacity=Math.min(.95,t/4); ffTick(t);
        sc.jt-=frameDt; if(sc.jt<=0){ sc.jt=.9+Math.random()*1.2; jump(P.x+(Math.random()-.4)*14,P.z-8-Math.random()*14); } updJumps(frameDt); },
      subs:[[1.2,'銀光流過倒木區，流過深水中央。','',4.4],[6.6,'沉在湖底四十年的月光，\n回來了。','',4.8]]},
    // 第二幕二：浮萍灣——不論有沒有完成隱藏章節，林秋月都會出現。完成過的玩家看到她提著燈、是生前的模樣；沒完成的玩家看到的是白衣的鬼魂
    {d:16,hour:21.7,sea:false,from:[[-1.6,1.7,-8.5],[-7,.94,-17.5]],to:[[-3.4,1.45,-11.2],[-7,.98,-17.5]],
      enter:()=>{ flow.z=.55; keep(heng); heng.position.set(-7.35,.12,-17.9); heng.rotation.set(0,hengLook(-1.6,-8.5),0); setOp(hGhost,0); setOp(hAlive,0);
        if(met){ keep(lamp2); lamp2.position.set(-7.1,1.05,-17.4); lamp2L.intensity=1.4; } },
      tick:(t,k,P,L)=>{
        if(t>4.1&&t<9.36){
          const x=smooth01((t-4.1)/5.26);
          P.set(-5.81+.37*x,1.392,-15.08-.28*x);L.set(-7.35,met?1.06:1.26,-17.9);
          if(!met){
            P.lerp(L,.32+.075*x);
            P.y=1.53;
            L.y=1.448;
          }
        }
        RP.ghost.headRoll=.08*Math.sin(t*.64); RP.ghost.lean=.13*smooth01(t/4);
        RP.ghost.reach=.26*Math.sin(Math.PI*smooth01((t-3.6)/5));
        ffTick(t+20); updJumps(frameDt); flow.z=.55*(1-smooth01((t-9)/6)); const a=t<2.5?t/2.5:t<11?1:Math.max(0,1-(t-11)/3);
        setOp(met?hAlive:hGhost,a); heng.position.y=.12+Math.sin(t*1.2)*.02; const rk=met?'heng':'ghost'; RP[rk].headPitch=t>4.5&&t<7?.32*Math.sin((t-4.5)/2.5*Math.PI):0; RP[rk].headYaw=t>8&&t<10?-.5*Math.sin((t-8)/2*Math.PI):0; RP[rk].skirt=.03;
        // 她轉身，朝月光灣的方向走去
        if(t>8){ RP[rk].walk=smooth01((t-9.35)/.7); heng.rotation.y=hengLook(-1.6,-8.5)+Math.min(1,(t-8)/2)*2.4; heng.position.z=-17.9-Math.max(0,t-9.5)*.35; }
        if(met){ lamp2.position.set(heng.position.x+.24,.46+heng.position.y,heng.position.z+.12); lamp2L.intensity=1.4*a; lamp2.visible=a>.02; } },
      subs:met?[[1,'浮萍灣的水面上，站著一個提燈的女孩。','',4.4],[6.4,'她朝你點點頭，提著燈，\n往月光灣的方向走去。','',4.8]]
              :[[1,'浮萍灣的水面上，站著一個白衣女孩。','',4.4],[6.2,'三十年來，她一直在這裡，\n等一盞燈。','',4.6],[11.2,'她轉過身，往月光灣的方向走去。','',4]]},
    // 第三幕一：月光灣——霜汐坐在岩石上，等你
    {d:15,hour:22,sea:false,from:[[-6.5,2.3,-31],[-12,.54,-44]],to:[[-9.6,1.6,-36.6],[-12,.58,-44]],
      enter:()=>{ flow.z=0; S.remove(ff); S.remove(heng); S.remove(lamp2); keep(merG); merW.rotation.set(0,merFace(),0); merW.position.set(0,0,0); merL.intensity=.078; keep(lampG); lampG.rotation.set(0,0,0); lampG.position.set(-8.95,.96,-37.75); lampL.intensity=1.4; lampL.color.copy(warmC); },
      tick:(t)=>{ merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022; lampG.rotation.z=Math.sin(t*1.1)*.04; },
      subs:[[1.2,'霜汐：「四十年前，堤防關上的那晚，\n我回不去了。」','q',5],[7.6,'霜汐：「老漁人第一個發現我。他只說，\n『我會想辦法讓妳回家。』」','q',6]]},
    // 第三幕二：近一點——她說起老漁人
    {d:15,hour:22.05,sea:false,from:[[-10.72,1.19,-40.03],[-12,.543,-44]],to:[[-11.94,.79,-41.82],[-12,.61,-44]],
      tick:(t)=>{ merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022; merW.rotation.y=merFace()+Math.sin(t*.4)*.05; },
      subs:[[1,'霜汐：「每個滿月，他都提燈來。後來他走不動了，\n就坐在碼頭上，把燈舉得高高的，讓我看得見。」','q',6.4],[8.6,'霜汐：「他說，他欠一個女孩一盞燈。」','q big',5.4]]},
    // 第三幕二之一：霜汐說出林秋月的事；白衣的女孩沿著月光，從浮萍灣那頭走過水面來到灣裡
    {d:18,hour:22.08,sea:false,from:[[-10.4,1.5,-39.6],[-11.88,.65,-43.9]],to:[[-9.8,1.6,-38.4],[-11.17,.94,-42.9]],
      enter:()=>{ keep(heng); heng.position.set(BAY.x+3.4,.12,BAY.z+5.2); setOp(hGhost,met?0:0); setOp(hAlive,0); if(met){ keep(lamp2); } RP.heng.walk=RP.ghost.walk=0; sc.ha=0; },
      tick:(t)=>{ merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022; const u=Math.min(1,Math.max(0,(t-6)/7)), a=Math.min(1,Math.max(0,(t-6)/2));
        heng.position.set(BAY.x+3.4-2.2*u,.12+Math.sin(t*1.2)*.02,BAY.z+5.2-3.6*u); RP.heng.walk=RP.ghost.walk=Math.sin(u*Math.PI); heng.rotation.y=hengLook(BAY.x,BAY.z); setOp(met?hAlive:hGhost,a);
        if(met){ lamp2.position.set(heng.position.x+.24,.46+heng.position.y,heng.position.z+.12); lamp2L.intensity=1.4*a; }
        merW.rotation.y=merFace()+Math.min(1,Math.max(0,(t-7)/3))*.9; },
      subs:[[1,'霜汐：「那個女孩叫林秋月，是他的女兒。」','q',4.2],[5.4,'霜汐：「三十年前的颱風夜，是她的生日。\n他答應過，那天會早點回家。」','q',5.4],[11.2,'霜汐：「可是那一夜，我被倒下的樹困住了。\n他冒著雨，划來救我……」','q',5.4]]},
    // 回憶一：三十年前，颱風夜。林秋月提著燈站在浮萍灣的小棧橋上，等著湖上的船
    {d:11,hour:18.9,sea:false,from:[[-2.25,1.48,-10.92],[-5.4,1.25,-14.2]],to:[[-2.64,1.32,-12.82],[-5.4,1.34,-14.2]],
      enter:()=>{ S.remove(merG); S.remove(king); S.remove(lampG); fbFilter(true); E.layer().appendChild(flash); keep(rain); keep(pier); keep(heng); keep(lamp2);sc.flash=0;
        heng.position.set(-5.4,.58,-14.2); heng.rotation.set(0,Math.PI*.78,0); setOp(hGhost,0); setOp(hAlive,1); lamp2L.color.copy(warmC); lamp2L.intensity=1.8; RP.heng={}; },
      tick:(t,k,P)=>{ rainTick(P,frameDt); RP.heng.headYaw=.35*Math.sin(t*.5); RP.heng.skirt=.08; lamp2.visible=true; lamp2.position.set(-5.17,1.05,-14.05); lamp2.rotation.z=Math.sin(t*2.3)*.15;
        if(t>6.99&&!sc.flash){sc.flash=1;window.SceneSound?.play('thunder',.79,-.28);}
        flash.style.opacity=(t>6.2&&t<6.35)||(t>6.5&&t<6.6)?.35:0; },
      cleanup:()=>{ fbFilter(false); flash.remove(); },
      subs:[[.6,'三十年前。','big',3],[4.2,'霜汐：「她提著燈，在浮萍灣等。」','q',5]]},
    // 回憶二：天黑了，等不到。她划著小船出去找，浪越來越大
    {d:11,hour:20.2,sea:false,from:[[-3.3,1.49,-14.3],[-6.8,.64,-17.7]],to:[[-3.9,1.13,-19.9],[-6.8,.69,-24.2]],
      enter:()=>{ keep(boat);keep(oar);oar.visible=!!window.__girlCtlE;S.remove(pier);sc.wet=false;sc.flash=0; },
      tick:(t,k,P)=>{ rainTick(P,frameDt); const z=-17.5-t*.6+.037*Math.sin(t*7), roll=Math.sin(t*1.7)*.18+Math.sin(t*3.1)*.08, sw2=Math.sin(t*1.3)*.15;
        boat.position.set(-6.8,sw2,z); boat.rotation.set(Math.sin(t*1.1)*.08,.2,roll);
        if(t>3.54&&!sc.flash){sc.flash=1;window.SceneSound?.play('thunder',.7,.3);}
        if(t>8.61&&sc.flash===1){sc.flash=2;window.SceneSound?.play('thunder',.96,.05);}
        const stroke=t*3.5;
        heng.position.set(.04,-.125,.16).applyQuaternion(boat.quaternion).add(boat.position);
        heng.rotation.set(.03*Math.cos(stroke),Math.PI+.2,roll*.64); RP.heng.lean=.24+.20*Math.cos(stroke);
        lamp2.position.set(.08,.36,-.73).applyQuaternion(boat.quaternion).add(boat.position);
        lamp2.quaternion.copy(boat.quaternion); RP.heng.headYaw=.21*Math.sin(t*.7);RP.heng.headPitch=-.14;
        if(Math.random()<frameDt*5) spl(-6.8+(Math.random()-.5)*2,z,6,1); flash.style.opacity=(t>3&&t<3.12)||(t>8.1&&t<8.2)?.38:0; },
      subs:[[1,'霜汐：「等不到爸爸，她就自己划了出去。」','q',5]]},
    // 回憶三：小船翻覆，燈落進水裡熄滅；水面上只剩漂著的髮簪
    {d:12,hour:20.4,sea:false,from:[[-4.4,1.3,-21.5],[-6.8,.4,-24.5]],to:[[-4.8,1.1,-22.2],[-6.8,.2,-24.6]],
      enter:()=>{ S.remove(oar); keep(pin); pin.position.set(-6.5,.2,-24); pin.visible=false; sc.cap=0; },
      tick:(t,k,P,L)=>{
        if(t>7.85){const a=smooth01((t-7.85)/4);P.set(-5.28-.12*a,.46-.17*a,-22.82-.14*a);L.set(-5.72,.02,-23.38);}
        rainTick(P,frameDt); const z=-24.1, cap=Math.min(1,Math.max(0,(t-2.2)/1.2));
        boat.position.set(-6.8,Math.sin(t*1.5)*.18-cap*.25,z); boat.rotation.set(0,.2,Math.sin(t*1.9)*.25*(1-cap)+cap*2.6);
        const sink=Math.max(0,t-2.6); heng.position.set(-6.8+cap*.7,.15-sink*.55,z+.2); heng.rotation.set(cap*.4,Math.PI+.2,cap*1.1); setOp(hAlive,Math.max(0,1-sink/2.5));
        lamp2.position.set(-6.86+cap*.9,.36+Math.sin(t*1.5)*.18-cap*.27-sink*.12,z-.73); lamp2L.intensity=t<3.4?1.8:Math.max(0,1.8-(t-3.4)*1.2)*(Math.random()>.3?1:.4); lamp2.visible=t<6;
        if(t>2.4&&!sc.cap){ sc.cap=1;window.SceneSound?.play('surge',1.8); spl(-6.6,z,40,2.2); W.addRipple&&W.addRipple(-6.6,z,3); } if(t>6){ pin.visible=true; pin.position.x=-5.72+.053*Math.sin(t);pin.position.z=-23.38+.041*Math.cos(t);
          pin.position.y=sw(pin.position.x,pin.position.z,W.U.uTime?.value??t)+.025+Math.sin(t*1.4)*.013; pin.rotation.set(.09*Math.sin(t),1.67+.09*t,.091*Math.sin(t*2.1)); }
        flash.style.opacity=(t>2.3&&t<2.42)?.42:0; },
      subs:[[4.2,'霜汐：「我聽見她的聲音，\n卻游不過那些倒木。」','q',5.4],[9.6,'燈，熄了。','big',2.4]]},
    // 第三幕二之二：月光照在林秋月身上，她變回生前的樣子；她請你帶一句話給爸爸
    {d:17,hour:22.1,sea:false,from:[[-8.3,1.45,-39.2],[-11.41,.91,-43.3]],to:[[-9.7,1.4,-40.1],[-10.8,1.01,-42.4]],
      enter:()=>{ fbFilter(false); flash.remove();pin.rotation.set(0,0,0); S.remove(rain); S.remove(boat); S.remove(pier); S.remove(pin); keep(merG);
        heng.position.set(BAY.x+1.2,.12,BAY.z+1.6); heng.rotation.set(0,hengLook(BAY.x,BAY.z),0); setOp(met?hAlive:hGhost,1); setOp(met?hGhost:hAlive,0); if(met){ lamp2L.color.copy(warmC); lamp2.position.set(heng.position.x+.25,.9,heng.position.z+.15); } else S.remove(lamp2); sc.tw=0; },
      tick:(t)=>{ merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022; heng.position.y=.12+Math.sin(t*1.2)*.02;
        if(!met){ const k=Math.min(1,Math.max(0,(t-3)/4)); setOp(hGhost,1-smooth01(k*1.45)); setOp(hAlive,smooth01((k-.32)/.68)); }
        heng.rotation.y=hengLook(BAY.x,BAY.z)-Math.PI*smooth01((t-9)/3);
        RP.heng.lean=0; RP.heng.headPitch=RP.ghost.headPitch=t<11?.28:Math.max(-.1,.28-(t-11)*.25); RP.heng.headYaw=RP.ghost.headYaw=t>12?Math.min(.5,(t-12)*.3):0;
        sc.tw-=frameDt; if(sc.tw<=0&&t>2.5&&t<8){ sc.tw=.08; trailDot(heng.position.x+(Math.random()-.5)*.6,.2+Math.random()*1.6,heng.position.z+(Math.random()-.5)*.6); } updTrail(frameDt); },
      subs:[[.8,'霜汐：「我趕到的時候，\n只撈起了她的髮簪。」','q',5.2],[7,'霜汐：「堤防關著，月潮進不來。\n困在湖裡的，不只我一個。」','q',4.8],[12.4,'林秋月：「……幫我跟爸爸說，\n我不怪他。」','q big',4.6]]},
    // 第三幕三：水道口，滄淵浮了起來——眼裡的光不再兇狠
    {d:25,hour:22.1,sea:false,from:[[-9,1.9,-37],[-13,1.31,-58]],to:[[-10.6,1.46,-47.6],[-13.5,1.37,-60]],
      enter:()=>{ keep(king); king.position.set(-14,-6,-62); king.rotation.set(0,Math.atan2(BAY.x+14,BAY.z+62),0); kingEye.intensity=0; kingEye.color.set(0xcfe8ff); },
      tick:(t,k,P,L)=>{
        // 女兒認出父親之後切到反打，留到她說完話才切回滄淵。
        if(t>4.95&&t<14.22){
          const u=smooth01((t-4.95)/9.27);
          P.set(-10.95+.32*u,1.08,-46.45+.57*u); L.set(-12,.535,-44);
        }
        king.position.y=Math.min(-2.2,-6+t*.9)+Math.sin(t*.7)*.08; kingEye.intensity=Math.min(1,Math.max(0,(t-3)/3)); if(t<5&&Math.random()<frameDt*12) spl(-14+(Math.random()-.5)*4,-60,8,1.3); merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022;
        merW.rotation.y=merFace()+.75+smooth01(t/4.8)*1.92;
        RP.mer.headYaw=.12+.085*Math.sin(t*.77); RP.mer.headPitch=-.1+.12*Math.sin(t*.57); RP.king.headPitch=.15; },
      subs:[[5.2,'霜汐：「……爸爸。」','q',3.4],[9,'霜汐：「對不起。我只是想看看人類的燈。」','q',4.8],[14.4,'滄淵：「是我不好。四十年，\n我把整片海都翻了過來……」','q',5],[19.8,'滄淵：「卻沒想過，妳只是在等一盞燈，\n帶妳回家。」','q big',5.4]]},
    // 第三幕四：她把最亮的一片月鱗放進你的燈
    {d:12,hour:22.15,sea:false,from:[[-11.79,1.11,-38.6],[-11.65,.55,-43.9]],to:[[-11.99,1.05,-39.5],[-11.85,.55,-43.6]],
      enter:()=>{ merW.rotation.y=merFace(); RP.mer.headYaw=0; keep(lampG); keep(moonScale); moonScale.visible=false; lampG.position.set(-10.85,.53,-41.56); lampL.intensity=.23; sc.ms=0; },
      tick:(t,k,P,L)=>{ merW.position.y=-.705+sw(BAY.x,BAY.z,rt)+Math.sin(t*1.2)*.022;
        if(t>1.73&&t<6.15){
          const a=smooth01((t-2)/3);
          // Stay on the lake side of the girl throughout the insert.
          P.set(-12.30+.53*a,1.19-.24*a,-42.76+1.92*a);
          L.set(-11.88+1.03*a,.72+.25*Math.sin(a*Math.PI)-.14*a,-43.87+2.31*a);
        }
        moonScale.visible=t>.86&&t<5.03;
        RP.mer.headPitch=t<5?.19*Math.sin(t*Math.PI/5):t<8.5?.19*Math.sin((t-5)/3.5*Math.PI):0;
        const g2=smooth01((t-4.87)/1.2);
        lampL.color.copy(warmC).lerp(silverC,g2); lampL.intensity=.13+.23*g2+.42*Math.exp(-Math.abs(t-5.18)*5);
        lampG.traverse(m=>{ if(m.isMesh&&m.material&&m.material.emissive) m.material.emissive.copy(warmC.clone().lerp(silverC,g2)); }); },
      subs:[[6.2,'霜汐：「謝謝你，替他把路走完。」','q big',5]]},
    // 第三幕五：霜汐滑進水裡，游向水道口，回頭看你一次，和滄淵一起沉回大海
    {d:15,hour:22.2,sea:false,from:[[-9.2,2.4,-36],[-12.5,.5,-50]],to:[[-8.6,2.9,-35],[-13.6,.4,-58]],
      enter:()=>{ S.remove(moonScale); sc.tr=0; },
      tick:(t)=>{ const u=Math.min(1,t/9), path=new T.Vector3(BAY.x,0,BAY.z).lerp(new T.Vector3(-13.6,0,-59),u);
        merW.position.set(path.x-BAY.x,(t<1.5?-.705+.215*t/1.5:-.49-1.65*smooth01((t-9)/2.6))+(t>4.6&&t<6.6?.35*Math.sin((t-4.6)/2*Math.PI):0),path.z-BAY.z);
        merW.rotation.order='YXZ';
        merW.rotation.x=1.23*smooth01(t/2.2)+.65*smooth01((t-8.6)/1.7);
        merW.rotation.y=Math.atan2(-13.6-BAY.x,-59-BAY.z); RP.mer.tail=t>1.5?.35:.12; RP.mer.tailF=t>1.5?3.2:1.6; RP.mer.headYaw=t>4.6&&t<6.6?2.2*Math.sin((t-4.6)/2*Math.PI)*.45:0; RP.heng.headYaw=RP.mer.headYaw;
        sc.tr-=frameDt; if(sc.tr<=0&&t>1&&t<10.5){ sc.tr=.12; const wp=merW.getWorldPosition(new T.Vector3()); trailDot(wp.x+(Math.random()-.5)*.3,.3,wp.z+(Math.random()-.5)*.3); }
        { RP.heng.walk=smooth01(t/1.8); const hp=new T.Vector3(BAY.x+1.2,0,BAY.z+1.6).lerp(new T.Vector3(-13.2,0,-58.4),Math.min(1,Math.max(0,(t-.8)/9))); heng.position.set(hp.x,.12,hp.z); heng.rotation.y=Math.atan2(-13.2-hp.x,-58.4-hp.z);
 const fa=Math.max(0,1-Math.max(0,t-9)/2.2); setOp(hAlive,fa); setOp(hGhost,0); if(met){ lamp2.position.set(hp.x+.25,.9,hp.z+.15); lamp2L.intensity=1.4*fa; } }
        RP.king.headPitch=t<4?.45*Math.sin(Math.min(1,t/1.5)*Math.PI/2):Math.max(0,.45-(t-4)*.3);
        if(t>9){ king.position.y=-2.2-(t-9)*.9; kingEye.intensity=Math.max(0,1-(t-9)/3); } if(t>10&&t<11&&Math.random()<frameDt*14) spl(-13.8,-59.5,12,1.6); updTrail(frameDt); },
      subs:[[.4,'滄淵：「人類……謝謝你。」','q',4.2],[5,'她們回頭看了你一眼。','',3.6],[10.5,'月潮帶著霜汐和林秋月，回到了大海。','',4.4]]},
    // 第四幕一：天快亮了，划回碼頭。碼頭盡頭，老漁人的舊椅子和竹竿
    {d:14,hour:5.3,hourTo:5.8,sea:false,from:[[3.4,2.1,-15],[.3,1.1,-2.4]],to:[[1.6,1.7,-8.5],[.4,1.05,-2.6]],
      enter:()=>{ S.remove(merG); S.remove(king); S.remove(lampG); S.remove(heng); S.remove(lamp2); S.remove(oldG); trail.splice(0).forEach(d=>S.remove(d.sp)); keep(chair); keep(pole); if(!document.querySelector('link[data-lake-font]')&&navigator.onLine){fl.dataset.lakeFont='1'; document.head.appendChild(fl);} },
      subs:[[1.4,'天快亮的時候，你划回了碼頭。','',4.4],[7.2,'碼頭盡頭，老漁人的舊椅子還在。\n椅邊靠著他的竹竿。','',5.4]]},
    // 第四幕二：你把那盞月光色的燈，放在椅子旁邊
    {d:9,hour:5.85,sea:false,from:[[-.41,1.69,-4.14],[-.08,1.2,-2.75]],to:[[.19,1.74,-3.19],[.42,1.295,-2.70]],
      enter:()=>{ keep(lampG); lampL.color.copy(silverC); lampL.intensity=.92; keep(pin); keep(seatedShadow); pin.visible=true; restMemorialProps(lampG,pin,0); },
      tick:t=>restMemorialProps(lampG,pin,t),
      subs:[[1,'你把燈，放在椅子旁邊。','',3.6],[5,'椅子上，多了一支舊髮簪——是林秋月的。','q',4]]},
    // 第四幕三：手記自己翻到最後，出現一頁從沒看過的字
    {d:12,hour:5.95,sea:false,from:[[-.6,1.45,-1.6],[.25,.9,-2.75]],to:[[-.5,1.4,-1.75],[.25,.9,-2.75]],fadeOut:true,
      enter:()=>{ window.SceneSound?.play('leaf');E.layer().appendChild(page); pn=0; pm=0; pageTxt.innerHTML=''; pageMine.textContent=''; setTimeout(()=>page.style.opacity=1,200); sc.pageEnd=0; },
      tick:(t)=>{ if(t<1.2) return; const done=writePage(frameDt); if(!done) return 'hold'; sc.pageEnd+=frameDt; if(sc.pageEnd<4) return 'hold'; page.style.opacity=0; },
      exit:()=>{ page.remove(); }, cleanup:()=>page.remove()},
    // 第四幕四：太陽升起，一條藍鰓太陽魚躍出水面——就是你在這座碼頭釣到的第一種魚
    {d:12,hour:6.25,hourTo:6.9,sea:false,from:[[1.6,1.05,-4.6],[-.4,.9,-2.4]],to:[[2.2,1.25,-5.6],[-1.5,1.2,-1.8]],
      enter:()=>{ sc.jf=0; },
      tick:(t)=>{ if(t>3.2&&!sc.jf){ sc.jf=1; const u='models/bluegill.glb'; if(cache[u]){ const o=cache[u].scene.clone(true); o.traverse(m=>{ m.frustumCulled=false; }); const bb=new T.Box3().setFromObject(o), sz=bb.getSize(new T.Vector3()); o.scale.setScalar(.32/Math.max(sz.x,sz.y,sz.z)); const w=new T.Group(); w.add(o); keep(w); jumps.push({w,x:.2,z:-4.3,dx:-.7,dz:.7,t:0,h:1.1}); spl(.2,-4.3,10,1); } }
        updJumps(frameDt); },
      subs:[[5.6,'陽光照上了碼頭。','',4.2]]},
    // 最後一鏡：晨光裡，碼頭盡頭站著老漁人和林秋月；女兒提著燈牽著父親，一起往光裡走去
    {d:17,hour:6.9,hourTo:7.2,sea:false,from:[[-1.05,1.57,1.31],[-.51,1.64,-3.03]],to:[[-.21,1.54,.22],[-.55,1.83,-4.5]],
      enter:()=>{ keep(oldG); oldG.position.set(-.225,.833,-3.06); oldG.rotation.set(0,Math.PI,0); setOp(oldG,0); keep(heng); heng.position.set(-.81,.833,-3.11); heng.rotation.set(0,Math.PI,0); setOp(hGhost,0); setOp(hAlive,0);
        keep(lamp2); lamp2L.color.copy(silverC); lamp2L.intensity=0; RP.old={}; RP.heng={};
        sc.footlights=window.__CAST?.footlights?.(scaleTex);
        if(sc.footlights)keep(sc.footlights.group); },
      tick:(t,k,P,L)=>{ const a=smooth01(t/2.5)*(1-smooth01((t-12.5)/3)); setOp(oldG,a); setOp(hAlive,a);
        // 秋月先抬頭，父親回望之後才邁步。把牽手的位置留在兩人中間。
        const look=smooth01((t-3.4)/2.1)*(1-smooth01((t-7.6)/1.8));
        const reply=smooth01((t-4.5)/1.75)*(1-smooth01((t-8.4)/1.85));
        RP.heng.headYaw=-.86*look; RP.heng.headPitch=-.29*look;
        RP.old.headYaw=.77*reply; RP.old.headPitch=.26*reply+.11*Math.sin(smooth01((t-7.3)/1.4)*Math.PI);
        const pace=Math.max(0,t-9.5), start=Math.min(1,pace/.75);
        RP.old.walk=RP.heng.walk=start;
        RP.old.lean=.16*start;
        const w=.42*(pace-.375*start*(2-start)), h=.833+Math.max(0,w-.12)*.09;
        oldG.position.set(-.225-.03*start,h,-3.06-w); heng.position.set(-.81+.025*start,h,-3.11-w);
        if(t>=5.35&&t<9.6){
          // 反打停在秋月抬頭說出「爸，我們回家了」的時刻。
          const push=smooth01((t-5.35)/4.25);
          P.set(-1.06+.35*push,1.98,-5.83+.31*push);
          L.set(-.507,2.015+.032*push,-3.075);
        }
        sc.footlights?.update(w,a,t);
        lamp2.position.set(heng.position.x-.22,heng.position.y+.72,heng.position.z+.05); lamp2L.intensity=.73*a; lamp2.visible=a>.02; setOp(lamp2,a); },
      subs:[[2,'晨光裡，碼頭盡頭站著兩個人——\n老漁人，和林秋月。','',4.2],[7,'林秋月：「爸，我們回家了。」','q big',4.6],[12.6,'月潮回來了。','',3.8]]},
    // 片尾名單（第二到第四幕完成後，會插在這之前）
    {d:30,hour:6.6,hourTo:8,sea:false,from:[[-1.5,1.05,-4.7],[1.1,.12,-34]],to:[[-5.1,4.8,-15.1],[.5,2.8,-75]],
      enter:()=>{ drop(); E.credits(ENDING_CREDITS,28); }, cleanup:drop}
  ];
}
/* ===== 破關後：小屋書架上的《月潮》完整故事（紙張貼圖、手寫字體、分章翻頁） ===== */
const STORY_BOOK=[
 ['序　月潮','河口外的海，住著滄淵。\n他只有一個女兒，叫霜汐。母后生下她的那天就走了，滄淵把她看得比整片海還重，從不讓她靠近人類。\n霜汐從小聽海龜說，每年夏天，河口那頭的湖上會漂滿人類放的燈，一盞一盞，像掉進水裡的星星。\n她一直想看一次。'],
 ['一　關上的門','四十年前的一個大潮夜，月亮又圓又低。霜汐偷偷順著月潮，游過河口，第一次看見了湖上的燈。\n她看得太入迷，沒發現鎮上的人正在河口關上新築好的堤防閘門。\n月潮退了。門再也沒有打開。\n霜汐被困在了湖裡。\n滄淵找遍整片海，最後只知道一件事：人類關上了門，他的月潮再也沒有回來。\n從那天起，深藍的海不再平靜。'],
 ['二　提燈的人','三十歲的林老伯（老漁人）在月光灣發現了受傷的霜汐。\n他沒有問她是什麼，只蹲在岸邊說：「我會想辦法讓妳回家。」\n他去鎮上求人打開閘門，沒有人相信一個漁夫說的人魚。\n他能做的，只有每個滿月提著燈划到灣裡，陪她說話，唱歌給她聽，告訴她：海還在等妳。'],
 ['三　小女孩和燈','林老伯有一個女兒，叫林秋月。\n她十歲那年的生日，剛好是滿月。爸爸摸著她的頭說：「今天爸爸早點回來，陪妳吃麵線。」\n那天下午，颱風來了。東岸的林子被吹倒，一棵一棵倒進湖裡，把月光灣的水道堵住，霜汐被困在倒木中間。\n林老伯穿上雨衣，划著船衝進了風雨裡。'],
 ['四　颱風夜','林秋月提著家裡那盞燈，坐在浮萍灣的小木棧橋上等。\n天黑了，雨越下越大，湖上一艘船也沒有。\n她想，爸爸一定是迷路了，看不到燈。\n於是她解開小船，提著燈，自己划了出去。\n霜汐在倒木後面聽見了她的聲音，拚命往那裡游，卻怎麼也游不過去。\n等她趕到的時候，湖面上只剩下一支漂著的髮簪。\n燈，熄了。'],
 ['五　欠一盞燈','林老伯天亮才回到家。\n他再也沒有原諒自己。\n之後的每個滿月，他還是提著燈出門。一盞給霜汐，讓她知道回家的路還在；一盞給林秋月——\n「我欠一個女孩一盞燈。」\n他把這些都寫進了手記裡，寫到字一年比一年淡，寫到再也划不動船。\n最後幾年，他只能坐在碼頭盡頭的舊搖椅上，把燈舉得高高的，讓湖裡的人看得見。'],
 ['六　湖裡的白衣女孩','林秋月沒有離開那座湖。\n她一夜一夜地在浮萍灣等，在湖上找，找每一盞燈、每一艘船，看看是不是爸爸終於來接她了。\n三十年過去，湖上的人換了一批又一批，沒有一個是爸爸。\n她以為，那天晚上爸爸選了別人，不要她了。'],
 ['七　你','後來，碼頭來了一個新的釣客——就是你。\n你撿到了老漁人的手記，一頁一頁把它找回來；你在浮萍灣釣起了那支髮簪；你在滿月的夜裡，提著老漁人的燈，走到了林秋月面前。\n她第一次看見爸爸的燈火。\n你修好了老漁人的船，開出河口，一路到了他一輩子沒能抵達的深藍。'],
 ['八　月潮回來了','滄淵沉回深淵前，看見了你船頭的燈——那正是霜汐小時候一直說想看的，人類的燈。\n那一夜大潮，堤防在浪裡裂開了。月光順著河道流回湖裡。\n霜汐終於見到了爸爸：「對不起，我只是想看看人類的燈。」\n滄淵低下頭：「是我不好。我把整片海都翻過來，卻沒想過，妳只是在等一盞燈帶妳回家。」\n月光照在林秋月身上，她變回了那個十歲的小女孩。\n「幫我跟爸爸說，我不怪他。」'],
 ['終　換我守著這片湖','天亮的時候，你把燈放在老漁人的舊搖椅旁。\n椅子上，多了一支髮簪。\n晨光裡，碼頭盡頭站著兩個人。小女孩提著燈，牽起爸爸的手：「爸，我們回家了。」\n手記的最後一頁，是你寫下的字：\n「月潮回來了。換我守著這片湖。」']
];
function showStoryBook(){ let i=0; const el=document.createElement('div');
  el.style.cssText="position:fixed;inset:0;z-index:60;background:rgba(10,8,6,.82);display:flex;align-items:center;justify-content:center;padding:16px";
  const fl=document.createElement('link'); fl.rel='stylesheet'; fl.dataset.optionalAsset='';   /* 字型抓不到就用手機內建的楷體，不要跳錯誤 */ fl.href='https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC&display=swap'; if(!document.querySelector('link[data-lake-font]')&&navigator.onLine){fl.dataset.lakeFont='1'; document.head.appendChild(fl);}
  const pg=document.createElement('div'); pg.style.cssText="position:relative;width:min(380px,92vw);height:min(640px,82vh);display:flex;flex-direction:column;padding:28px 24px 18px;box-sizing:border-box;border-radius:4px;"+
    "background:linear-gradient(rgba(214,180,120,.42),rgba(150,110,60,.32)),url(end_paper.jpg) center/cover;box-shadow:0 18px 50px rgba(0,0,0,.7),inset 0 0 60px rgba(90,60,20,.45);color:#2c1e0e;font-family:'LXGW WenKai TC','Kaiti TC','STKaiti','BiauKai',serif";
  window.SceneSound?.play('journal');window.SceneSound?.warm('leaf1','leaf2','leaf3','shut');
  el.appendChild(pg); document.body.appendChild(el);
  const draw=()=>{ const [t,b]=STORY_BOOK[i]; pg.innerHTML=`<div style="font-size:12px;letter-spacing:.3em;opacity:.6;text-align:center">月潮・老漁人的手記</div><h3 style="margin:10px 0 12px;text-align:center;font-weight:400;font-size:22px;letter-spacing:.12em">${t}</h3>${window.AnglerVoice?.button('book-'+i)||''}`+
    `<div style="flex:1;overflow:auto;font-size:17px;line-height:2.05;white-space:pre-line">${b}</div>`+
    `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-family:sans-serif"><button data-b="p" style="border:0;background:rgba(60,40,20,.15);padding:8px 14px;border-radius:999px;color:#2c1e0e;${i?'':'visibility:hidden'}">‹ 上一章</button><span style="font-size:12px;opacity:.6">${i+1} / ${STORY_BOOK.length}</span><button data-b="${i<STORY_BOOK.length-1?'n':'x'}" style="border:0;background:rgba(60,40,20,.25);padding:8px 14px;border-radius:999px;color:#2c1e0e">${i<STORY_BOOK.length-1?'下一章 ›':'闔上'}</button></div>`+
    `<button data-b="x" style="position:absolute;right:10px;top:8px;border:0;background:none;font-size:20px;color:#5a4028">✕</button>`; };
  el.addEventListener('click',e=>{ const b=e.target.closest('[data-b]'); if(b||e.target===el)window.AnglerVoice?.stop('page'); if(!b){ if(e.target===el) el.remove(); return; } const a=b.dataset.b; window.SceneSound?.play(a==='x'?'shut':'leaf');if(a==='x') el.remove(); else { i=Math.max(0,Math.min(STORY_BOOK.length-1,i+(a==='n'?1:-1))); draw(); } });
  draw(); }
