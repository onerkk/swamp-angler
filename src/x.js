/* ===== 湖裡還有人等燈：林秋月（夜裡偶爾出現的驚嚇事件，之後接隱藏章節） ===== */
function createGhost(W,c){
'use strict';
const T=THREE, S=c.save, GL=T.GLTFLoader?new T.GLTFLoader():null;
let model=null, loading=false, mats=[], ev=null, lastTry=0, sessionStart=performance.now();
let alive=null, aliveLoading=false, fin=null, calm=null, calmTry=0;
// 老漁人的提燈：髮簪與三次相遇完成後的夜裡提在手邊，結局時林秋月看的就是它
let lamp=null, lampLoading=false; const lampL=new T.PointLight(0xffb866,0,7,1.4); W.scene.add(lampL);
function loadLamp(fn){ if(lamp) return fn(lamp); if(lampLoading||!GL) return; lampLoading=true;
  GL.load('models/lantern.glb',g=>{ const o=g.scene; o.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; const mt=m.material; if(mt&&mt.map){ mt.emissive=new T.Color(0xffc070); mt.emissiveMap=mt.map; mt.emissiveIntensity=.35; } } });
    o.updateMatrixWorld(true); const b=new T.Box3().setFromObject(o), sz=b.getSize(new T.Vector3()), sc=.32/Math.max(sz.y,1e-6); o.scale.setScalar(sc); o.updateMatrixWorld(true);
    const b2=new T.Box3().setFromObject(o), c2=b2.getCenter(new T.Vector3()); o.position.set(-c2.x,-b2.min.y,-c2.z); lamp=new T.Group(); lamp.add(o); lamp.visible=false; W.scene.add(lamp); lampLoading=false; fn(lamp); },undefined,()=>{ lampLoading=false; }); }
function lampWanted(){ if(fin) return true; if(!c.storyActive||!c.storyActive('lantern')||!c.progOf) return false; const p=c.progOf('lantern'); return !!p&&p[0]>=1&&p[1]>=3&&c.period()==='night'&&c.loc()==='lake'; }
let lampNeed='', lampNeedT=-99;
function updLamp(dt,t){ const want=lampWanted(); if(want&&!lamp){ loadLamp(()=>{}); }
  if(!lamp){ lampL.intensity=0; return; } lamp.visible=want; if(!want){ lampL.intensity=0; return; }
  const calm=!window.__SENSE||window.__SENSE.quiet()&&window.__SENSE.sky()>.55;
  if(!fin&&calm&&!S.lampHint&&c.toast){ S.lampHint=1; c.persist(); c.toast('🏮 老漁人的燈在你手邊亮了起來。滿月的夜晚（或掛上月光餌），提著它到浮萍灣。','good',5200); }
  const h=c.head(), fw=new T.Vector3(-Math.sin(h),0,-Math.cos(h)), rt=new T.Vector3(Math.cos(h),0,-Math.sin(h)), cp=W.camera.getWorldPosition(new T.Vector3());
  lamp.position.copy(cp).addScaledVector(fw,.75).addScaledVector(rt,.42); lamp.position.y=cp.y-.62+Math.sin(t*1.7)*.015;   /* 右手邊、視線下方 */ lamp.rotation.y=h+Math.sin(t*.9)*.06; lamp.rotation.z=Math.sin(t*1.3)*.04;
  if(!fin&&calm&&c.storyActive&&c.storyActive('lantern')&&c.toast){ const atLily=c.zone&&c.zone()==='lily', moonOk=c.moon()>.85||(S.bait==='moon'&&S.baits&&S.baits.moon>0), need=!atLily?'lily':!moonOk?'moon':'';
    if(need&&need!==lampNeed&&t-lampNeedT>8){ lampNeed=need; lampNeedT=t; c.toast(need==='lily'?'🏮 燈在手邊亮著——划到「浮萍灣」，她在那裡等。':'🏮 已經到浮萍灣了。今晚不是滿月：在魚餌裡換上「月光餌」，她就會來。','warn',5200); } if(!need) lampNeed=''; }
  lampL.position.copy(lamp.position); lampL.position.y+=.18; lampL.intensity=1.6+Math.sin(t*11)*.15+Math.random()*.1; }
/* ===== 濕透的女鬼 =====
   剛從湖裡爬出來：越往下越濕（裙襬、袖口濕得發暗發亮），頭髮整片濕黏；表面有水一道道往下流的反光；露出的皮膚灰白發青 */
/* 水滴：身上一直往下滴，掉進湖裡起一圈小漣漪 */
const DRIPN=60, dripPos=new Float32Array(DRIPN*3), dripV=new Float32Array(DRIPN), dripG=new T.BufferGeometry(); dripG.setAttribute('position',new T.BufferAttribute(dripPos,3));
const dripMap=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(16,13,1,16,16,14); rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(.35,'rgba(210,226,236,.55)'); rg.addColorStop(1,'rgba(190,210,224,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
const drips=new T.Points(dripG,new T.PointsMaterial({map:dripMap,color:0x9fb6c2,size:.016,transparent:true,opacity:.55,depthWrite:false})); drips.frustumCulled=false; drips.visible=false; W.scene.add(drips);
for(let i=0;i<DRIPN;i++){ dripPos[i*3+1]=-99; }
function dripTick(dt,m){ if(!m||!m.visible){ drips.visible=false; return; } drips.visible=true;
  for(let i=0;i<DRIPN;i++){ let y=dripPos[i*3+1];
    if(y<-50){ if(Math.random()<dt*9){ const a=Math.random()*6.28, r=.12+Math.random()*.16, h=.55+Math.random()*.95; dripPos[i*3]=m.position.x+Math.cos(a)*r; dripPos[i*3+1]=m.position.y+h; dripPos[i*3+2]=m.position.z+Math.sin(a)*r; dripV[i]=0; } continue; }
    dripV[i]-=9.8*dt; y+=dripV[i]*dt; if(y<=0){ if(y>-1&&Math.random()<.25&&W.addRipple) W.addRipple(dripPos[i*3],dripPos[i*3+2],.05); y=-99; } dripPos[i*3+1]=y; }
  dripG.attributes.position.needsUpdate=true; }
let tt=0;
const ov=document.getElementById('scare');
// 條件：第六章（月潮）完成後、夜晚、湖區、沒關閉驚嚇效果、正在閒置或等魚
// 測試模式：網址加上 ghost 測試參數，不看章節、時段、次數，閒置或等魚約 5 秒出現、間隔 30 秒（只影響開這一頁的人）
const TEST=/[?&]ghost=(1|glide|peek|behind|jump|grab|creep|bow|stalk)/.test(location.search), TEST_MODE=(location.search.match(/[?&]ghost=(glide|peek|behind|jump|grab|creep|bow|stalk)/)||[])[1]; let testLast=0;
function eligible(){ const E=window.__SENSE;if(E&&!TEST&&(!E.fishing()||E.sky()<.55||window.__GUIDE?.active()))return false;   /* 村裡、洞裡、說話、開船時不出現 */ if(TEST){ const st=c.state(); return (st==='idle'||st==='wait')&&!ev&&performance.now()-testLast>4000&&performance.now()-sessionStart>5000; }   /* 測試：上一段結束 4 秒後就再出現 */
  if(c.storyDone&&c.storyDone('lantern')) return false; const hp0=c.storyActive&&c.storyActive('lantern')&&c.progOf?c.progOf('lantern'):null;
  if(S.noScare&&!(hp0&&hp0[1]<3)) return false;   /* 關了驚嚇也要能完成隱藏章節：那時只用不嚇人的出現方式（遠處飄過、水裡露頭） */
  if(c.period()!=='night'||c.loc()!=='lake') return false; const st=c.state(); if(st!=='idle'&&st!=='wait') return false;
  // 隱藏章節進行中：還沒遇滿 3 次時她出現得更勤（任務才過得了）；遇滿 3 次後就不再嚇人
  const hp=c.storyActive&&c.storyActive('lantern')&&c.progOf?c.progOf('lantern'):null, hunt=!!hp&&hp[1]<3;
  if(hp&&hp[1]>=3) return false;
  if(performance.now()-sessionStart<(hunt?20*1000:10*60*1000)) return false;
  const g=S.ghost=S.ghost||{}; const day=new Date().toDateString(); if(g.day!==day){ g.day=day; g.n=0; }
  if(g.n>=(hunt?10:2)) return false; if(g.last&&Date.now()-g.last<(hunt?2:60)*60*1000) return false; return true; }
let hc=null; window.__GHOSTDBG=()=>({ev:ev&&{mode:ev.mode,phase:ev.phase,t:+ev.t.toFixed(1)},vis:!!(model&&model.visible),pos:model&&model.position.toArray().map(v=>+v.toFixed(2)),hc:!!hc,kids:model&&model.children.length,sk:hc&&hc.mesh.visible});   // 新的女鬼骨架控制器（表情、反頭、伸手、抽搐）
const waiting=[];
function load(fn){ if(model) return fn(model); waiting.push(fn); if(loading||!GL) return; loading=true;
  window.__WRAITH.load(g=>{ if(!g){ loading=false; waiting.length=0; return; } hc=createWraith(T,g,{water:()=>0}); const o=hc.root;
    /* 水面以下交給水下層：沉下去時身體越深越暗、被水面反光蓋住，不是一刀切掉 */
    if(W.optics) W.optics.add(o); if(W.submerged) W.submerged.add(o,{solid:true});
    model=new T.Group(); model.add(o); model.visible=false; W.scene.add(model); loading=false; for(const f of waiting.splice(0)) f(model); }); }
// 真人尖叫與哀鳴（OpenGameArt CC0）
const tv=new T.Vector3();
const SFX={}; function sfx(name,vol){ try{ let a=SFX[name]; if(!a){ a=new Audio(name+'.mp3'); a.preload='auto'; SFX[name]=a; } a.volume=Math.max(0,Math.min(1,vol==null?1:vol)); a.currentTime=0; a.play().catch(()=>{}); return a; }catch(e){ return null; } }
['scream_main','scream_b','wail','gasp'].forEach(n=>{ try{ const a=new Audio(n+'.mp3'); a.preload='auto'; SFX[n]=a; }catch(e){} });
// 喉嚨的「呃呃呃」：低頻鋸齒波＋一頓一頓的音量（咒怨伽椰子的聲音），脖子的喀喀聲，嚇人前把環境音壓到幾乎無聲
let AC=null; const actx=()=>{ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} return AC; };
// 咒怨式的喉音：不規則的聲門摩擦聲（一顆一顆的短促氣音、間隔忽快忽慢），經過喉嚨共鳴，加上低沉的嗡鳴
let rattle=null;
function croak(on){ const a=actx(); if(!a) return; if(rattle){ rattle.stop=true; const r=rattle; try{ r.g.gain.setTargetAtTime(0,a.currentTime,.08); }catch(e){} setTimeout(()=>{ try{ r.drone.stop(); }catch(e){} },500); rattle=null; } if(!on) return;
  const g=a.createGain(); g.gain.value=.08; const f1=a.createBiquadFilter(); f1.type='bandpass'; f1.frequency.value=650; f1.Q.value=4; const f2=a.createBiquadFilter(); f2.type='bandpass'; f2.frequency.value=1500; f2.Q.value=6;
  const mix=a.createGain(); mix.gain.value=1; f1.connect(mix); f2.connect(mix); mix.connect(g); g.connect(a.destination);
  const drone=a.createOscillator(), dg=a.createGain(); drone.type='sine'; drone.frequency.value=38; dg.gain.value=.18; drone.connect(dg); dg.connect(g); drone.start();
  const nb=a.createBuffer(1,Math.floor(a.sampleRate*.012),a.sampleRate), d=nb.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.5);
  const R={g,drone,stop:false}; rattle=R; let tNext=a.currentTime+.05, phase=0;
  const pump=()=>{ if(R.stop) return; while(tNext<a.currentTime+.25){ phase+=1; const gap=(Math.sin(phase*.31)>.2?.022:.045)+Math.random()*.03;   // 一串密、一串疏，像卡在喉嚨的氣
      const s=a.createBufferSource(), sg=a.createGain(); s.buffer=nb; s.playbackRate.value=.7+Math.random()*.5; sg.gain.value=.6+Math.random()*.6; s.connect(sg); sg.connect(f1); sg.connect(f2); s.start(tNext); tNext+=gap;
      if(Math.random()<.04) tNext+=.25+Math.random()*.35; }   // 偶爾停一下，像在吸氣
    setTimeout(pump,120); }; pump(); }
function croakVol(v){ try{ if(rattle&&AC) rattle.g.gain.setTargetAtTime(Math.min(1,v*1.6),AC.currentTime,.2); }catch(e){} }
function crack(){ const a=actx(); if(!a) return; const b=a.createBuffer(1,a.sampleRate*.06,a.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,6);
  const s=a.createBufferSource(), f=a.createBiquadFilter(), g=a.createGain(); f.type='highpass'; f.frequency.value=1800; g.gain.value=.9; s.buffer=b; s.connect(f); f.connect(g); g.connect(a.destination); s.start(); }
function stopAudio(){croak(false);for(const a of Object.values(SFX))try{a.pause();a.currentTime=0;}catch(_){} }
function muteAll(on){ try{ if(c.mute) c.mute(on); }catch(e){} }
const MODES=['glide','peek','behind','jump','grab','creep','bow','stalk']; let testIdx=0;
function pickMode(){ if(TEST){ if(TEST_MODE) return TEST_MODE; const m=MODES[testIdx%MODES.length]; testIdx++; return m; }
  const st=c.state(), c5=S.story&&S.story.done&&S.story.done.includes('c5');
  const w={glide:40,peek:st==='wait'?30:0,behind:18,jump:c5?22:6,grab:hc?(c5?16:6):0,creep:hc?12:0,bow:hc?12:0,stalk:hc?12:0};
  if(S.noScare){ for(const k in w) if(k!=='glide'&&k!=='peek') w[k]=0; if(!w.peek) w.glide=1; }   /* 關了驚嚇：只遠處飄過或水裡露頭 */ let tot=0; for(const k in w) tot+=w[k]; let r=Math.random()*tot; for(const k in w){ r-=w[k]; if(r<=0) return k; } return 'glide'; }
/* 站位都以鏡頭看出去的方向為準（從身後看時，鏡頭和人不在同一個地方） */
const fwC=new T.Vector3(),rtC=new T.Vector3(),wp=new T.Vector3();
function view(){ W.camera.getWorldPosition(cp); W.camera.getWorldDirection(fwC); fwC.y=0; fwC.normalize(); rtC.set(-fwC.z,0,fwC.x); return cp; }
const onDock=()=>c.zone&&c.zone()==='dock'&&!W.townPose;
/* 腳下：碼頭上踩木板，其餘地方在水裡或水面上 */
function footing(x,z,wet){ if(onDock()){ const f=window.__TOWN?.floorAt?.(x,z); if(f>.25) return f; } return wet; }
function stand(m,dt,wet){ const f=onDock()?window.__TOWN?.floorAt?.(m.position.x,m.position.z)||0:0, up=f>.25, y=up?f:wet; m.position.y+=Math.max(-dt*1.4,Math.min(dt*(up?.95:1.4),y-m.position.y)); ev.dry=up; ev.cl=up&&m.position.y<f-.06; const cr=ev.cl||up&&ev.mode==='creep'; if(cr!==!!ev.cr){ ev.cr=cr; hc.crouch(cr); if(cr) hc.set('hp',-.4); } return up; }
function placeRel(m,fw,rt,wet,fromBase){ view(); const o=fromBase?c.base():cp; wp.set(o.x,0,o.z).addScaledVector(fwC,fw).addScaledVector(rtC,rt); m.position.set(wp.x,footing(wp.x,wp.z,wet),wp.z); hc?.settle?.(); return wp.clone(); }
/* 從身後看的時候，畫面上有釣客擋著：她要站在看得到的那一側，也要在水裡，不能從木板裡冒出來 */
const third=()=>{ view(); const o=c.base(); return Math.hypot(o.x-cp.x,o.z-cp.z)>1.5; };
function seenAngle(spread){ const t3=third(), o=c.base(), dx=o.x-cp.x, dz=o.z-cp.z, hf=Math.atan(Math.tan(W.camera.fov*Math.PI/360)*W.camera.aspect); if(!t3) return (Math.random()-.5)*2*Math.min(hf*.55,spread||.22);
  const a=Math.atan2(dx*rtC.x+dz*rtC.z,dx*fwC.x+dz*fwC.z), s=a<=.02?1:-1; return Math.max(-hf*.74,Math.min(hf*.74,a+s*(.135+Math.random()*.05))); }
function placeSeen(m,D,y,ang){ if(ang==null) ang=seenAngle(); view(); const o=c.base(), off=Math.hypot(o.x-cp.x,o.z-cp.z); for(let k=0;k<14;k++){ const r=off+D+k*.5; wp.copy(cp).setY(0).addScaledVector(fwC,Math.cos(ang)*r).addScaledVector(rtC,Math.sin(ang)*r); if(!onDock()||!(window.__TOWN?.floorAt?.(wp.x,wp.z)>.12)) break; } m.position.set(wp.x,y,wp.z); hc?.settle?.(); return wp.clone(); }
/* 走向你：從身後看時走到釣客身邊（看得到的那一側），第一人稱就走到你面前 */
function toMe(m){ const t3=third(), o=c.base(), a=t3?Math.atan2((o.x-cp.x)*rtC.x+(o.z-cp.z)*rtC.z,(o.x-cp.x)*fwC.x+(o.z-cp.z)*fwC.z):0, s=a<=.02?1:-1; tv.set((t3?o.x+rtC.x*s*1.0+fwC.x*.25:cp.x)-m.position.x,0,(t3?o.z+rtC.z*s*1.0+fwC.z*.25:cp.z)-m.position.z); return tv.length()+(t3?1.35:0); }
function faceMe(m,k){ view(); const w=Math.atan2(cp.x-m.position.x,cp.z-m.position.z); if(k==null){ m.rotation.y=w; return; } let d=w-m.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d)); m.rotation.y+=d*Math.min(1,k); }
function lookingAt(p,tol){ view(); wp.set(p.x-cp.x,0,p.z-cp.z).normalize(); return Math.acos(Math.max(-1,Math.min(1,wp.dot(fwC))))<(tol||.45); }
const toCam=m=>{ view(); tv.set(cp.x-m.position.x,0,cp.z-m.position.z); return tv.length(); };
function meet(){ if(TEST) return; const g=S.ghost=S.ghost||{}; g.last=Date.now(); g.n=(g.n||0)+1; g.met=(g.met||0)+1; c.persist(); if(c.onMeet) c.onMeet(g.met); }
// 四種出現方式：遠處飄過、水裡露頭、身後、撲臉
function trigger(force){ if(ev) return false; if(!force&&!eligible()) return false; let mode=pickMode(); if(/^(behind|grab)$/.test(mode)&&!onDock()) mode=Math.random()<.5?'peek':'glide';   // 身後那兩種要有地方站
  load(m=>{ if(ev||!force&&!eligible()) return; ev={t:0,mode}; meet(); const side=Math.random()<.5?-1:1; hc.expr(-1); for(const k of['hy','hp','hr','reach','walk','twitch','hover','bare']) hc.now(k,0);
    if(mode==='jump'){ ev.p=placeSeen(m,2.2,-1.9); faceMe(m); ev.phase='under'; c.drip&&c.drip(); m.visible=true; }
    else if(mode==='glide'){ const ga=seenAngle(.3); ev.p=placeSeen(m,7+Math.random()*2.5,-1.9,ga); const gs=ga>=0?1:-1; view(); ev.dir=rtC.clone().multiplyScalar(third()?gs*.25:-gs).addScaledVector(fwC,.30).normalize(); m.rotation.y=Math.atan2(ev.dir.x,ev.dir.z); m.visible=true; ev.stare=0; ev.phase='rise'; hc.now('hp',.34); hc.now('hover',1); ev.wail=sfx('wail',.30); }
    else if(mode==='peek'){ const to=c.state()==='wait'&&c.to?c.to():null; if(to){ view(); const sd=side*1.3; m.position.set(to.x+fwC.x*1.0+rtC.x*sd,-1.95,to.z+fwC.z*1.0+rtC.z*sd); hc.settle(); } else placeSeen(m,third()&&onDock()?7.8:5.4,-1.95); ev.p=m.position.clone(); faceMe(m); m.visible=true; ev.phase='rise'; ev.st0=c.state(); }
    else if(mode==='creep'){ ev.p=placeSeen(m,third()&&onDock()?8.4:7,-.90); faceMe(m); m.visible=true; ev.phase='creep'; ev.away=0; ev.jumps=0; hc.now('hp',-.12); hc.now('hr',.3*side); croak(true); croakVol(.08); }   /* 一二三木頭人：你看她時她不動，轉開視線她就更近一步 */
    else if(mode==='stalk'){ ev.p=placeSeen(m,8.5,-.66); faceMe(m); m.visible=true; ev.phase='walk'; ev.burst=0; ev.hold=.6; hc.now('hp',.35); hc.now('hr',.35*side); croak(true); croakVol(.05); }   /* 跛著腳走過來：走幾步、停一下，頭突然歪到另一邊 */
    else if(mode==='bow'){ ev.p=placeSeen(m,5.5,.05); faceMe(m); m.visible=true; ev.phase='bow'; hc.now('hp',.70); hc.now('hover',1); muteAll(true); }   /* 低著頭、濕髮垂到胸前，慢慢靠近 */
    else if(mode==='grab'){ const t3=third(); ev.t3=t3; ev.p=placeRel(m,t3?-1.0:-1.15,t3?.42:.10,.6,true); view(); m.rotation.y=t3?Math.atan2(fwC.x,fwC.z):Math.atan2(-fwC.x,-fwC.z); m.visible=true; ev.phase='silence'; muteAll(true); }   /* 一片死寂，她背對著你站在身後 */
    else { ev.p=placeRel(m,third()?1.5:1.05,side*(third()?.62:.46),.6); view(); m.rotation.y=Math.atan2(fwC.x,fwC.z); m.visible=true; ev.phase='wait'; ev.side=side; hc.now('hp',.22); muteAll(true); sfx('breath',.5); c.vib&&c.vib([15,60,15]); } });   /* 她就站在你和鏡頭之間，背對著你 */
  return true; }
// 入水／出水：水花、泡泡、擴散的水紋與水聲
// 她自己的水面效果（依人的尺度，不借用魚的小水花）：水線泡沫環、移動時的尾跡水紋、出入水的水花與大水圈
const ringGeo=new T.PlaneGeometry(2.3,2.3).rotateX(-Math.PI/2), ringTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=128; const g=cv.getContext('2d'), rg=g.createRadialGradient(64,64,0,64,64,64); for(const [q,a] of [[0,0],[.60,0],[.74,.16],[.835,.62],[.875,.80],[.91,.34],[1,0]]) rg.addColorStop(q,'rgba(255,255,255,'+a+')'); g.fillStyle=rg; g.fillRect(0,0,128,128); return new T.CanvasTexture(cv); })();
const glow=()=>.10+.55*Math.min(1,(W.info?W.info.light:1)*1.3);
const rings=[]; for(let i=0;i<18;i++){ const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({map:ringTex,color:0xdfe9ee,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})); m.visible=false; m.renderOrder=11; W.scene.add(m); rings.push({m,t:0,life:1,r0:.3,r1:1.5,a:.5}); }
const dropTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), rg=g.createRadialGradient(16,16,1,16,16,15); rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(.5,'rgba(230,240,248,.7)'); rg.addColorStop(1,'rgba(230,240,248,0)'); g.fillStyle=rg; g.fillRect(0,0,32,32); return new T.CanvasTexture(cv); })();
const drops=[]; for(let i=0;i<70;i++){ const s=new T.Sprite(new T.SpriteMaterial({map:dropTex,transparent:true,depthWrite:false,opacity:0})); s.visible=false; W.scene.add(s); drops.push({s,v:new T.Vector3(),t:0,life:1}); }
const foam=new T.Mesh(new T.PlaneGeometry(.92,.92).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:ringTex,color:0xe8f0f4,transparent:true,opacity:0,depthWrite:false})); foam.renderOrder=11; foam.visible=false; W.scene.add(foam);
function ring(p,r0,r1,life,a){ const R=rings.find(q=>!q.m.visible)||rings[0]; Object.assign(R,{t:0,life,r0,r1,a}); R.m.position.set(p.x,.035,p.z); R.m.visible=true; }
function burst(p,n,pow){ for(let i=0;i<n;i++){ const D=drops.find(q=>!q.s.visible); if(!D) break; const a=Math.random()*6.283, r=Math.random()*.35;
    D.s.position.set(p.x+Math.cos(a)*r,.05,p.z+Math.sin(a)*r); D.v.set(Math.cos(a)*(.4+Math.random())*pow,(1.6+Math.random()*2.2)*pow,Math.sin(a)*(.4+Math.random())*pow); D.t=0; D.life=.7+Math.random()*.6; const sc=.05+Math.random()*.09; D.s.scale.set(sc,sc,1); D.s.visible=true; } }
function waterFx(p,big){ if(!p) return; burst(p,big?46:22,big?1.15:.7); ring(p,.3,big?3.2:2,1.8,.7); setTimeout(()=>ring(p,.25,big?2.4:1.5,1.6,.55),220); setTimeout(()=>ring(p,.2,big?1.6:1.1,1.4,.45),480);
  c.splash&&c.splash(p.x,p.z,big?26:12,big?.9:.5); c.splashSnd&&c.splashSnd(big?1:.5); }
let bubT=0; function bubbles(p,dt,rate){ bubT-=dt; if(bubT<=0){ bubT=rate; burst(new T.Vector3(p.x+(Math.random()-.5)*.5,0,p.z+(Math.random()-.5)*.5),3,.25); ring({x:p.x+(Math.random()-.5)*.4,z:p.z+(Math.random()-.5)*.4},.08,.8,1.2,1.3); c.ripple&&c.ripple(p.x,p.z,.3); } }
let wakeT=0;
function fxTick(dt){
  rings.forEach(R=>{ if(!R.m.visible) return; R.t+=dt; const k=R.t/R.life; if(k>=1){ R.m.visible=false; return; } const r=R.r0+(R.r1-R.r0)*(1-Math.pow(1-k,2)); R.m.scale.set(r,1,r); R.m.material.opacity=R.a*(1-k)*glow(); });
  drops.forEach(D=>{ if(!D.s.visible) return; D.t+=dt; if(D.t>=D.life||D.s.position.y<0){ if(D.s.position.y<0&&D.t<D.life) ring(D.s.position,.03,.25,.6,.35); D.s.visible=false; return; } D.v.y-=9.8*dt; D.s.position.addScaledVector(D.v,dt); D.s.material.opacity=.9*(1-D.t/D.life)*(.25+glow()); });
  // 水線泡沫環：她的身體穿過水面的地方
  const m=model; const inWater=m&&m.visible&&m.position.y<-.05&&m.position.y>-1.75&&!(ev&&ev.dry);
  foam.visible=!!inWater; if(inWater){ foam.position.set(m.position.x,.03,m.position.z); const f=.35+.12*Math.sin(performance.now()*.006); foam.material.opacity=f*glow()*1.2; foam.scale.setScalar(1+.06*Math.sin(performance.now()*.004));
    wakeT-=dt; if(wakeT<=0){ wakeT=.45; ring(m.position,.35,1.8,2.2,.4); } } }
/* 冷冷的一小圈光，只照到臉和肩膀，偶爾像快熄掉一樣暗一下 */
const cp=new T.Vector3(),cd=new T.Vector3(),ey=new T.Vector3(),hv=new T.Vector3();let near=0;
function haunt(dt){
  if(!model||!model.visible||!hc?.update){ near=0; return; }
  W.camera.getWorldPosition(cp); hc.look(cp); const w=WL_wind(); hc.wind.set(w.x*w.s*5,0,w.z*w.s*5); if(ev&&ev.lunge) lunge(dt); hc.update(dt);
  hc.eyes(ey); const d=ey.distanceTo(cp),dark=1-Math.min(1,(W.info?W.info.light:1)*1.4),k=ev&&ev.scr?.58:.52,t=performance.now()*.001,n=Math.sin(t*7.3)*Math.sin(t*2.9+1.3)*Math.sin(t*13.1);
  hc.glint.value+=((d>2.2?.55:.12)*dark-hc.glint.value)*Math.min(1,dt*4);
  if(!lamp||!lamp.visible){ cd.subVectors(cp,ey).normalize(); const fk=Math.max(0,Math.min(1,(d-2.2)/2.4)); lampL.color.setRGB(.62,.80,1); lampL.distance=5+fk*2; lampL.position.copy(ey).addScaledVector(cd,Math.min(.75,d*.55)*(1-fk)+1.05*fk); lampL.position.y+=-.34*(1-fk)+.62*fk; lampL.position.x+=.7*fk; lampL.intensity=(k*(1-fk)+1.5*fk)*dark*(n>.5?.35:1); }
}
const WL_wind=()=>c.wind?.()||{x:0,z:0,s:0};
/* 撲到鏡頭前：把她的眼睛送到你眼前三十幾公分，不是跳出一張圖 */
function lunge(dt){ const L=ev.lunge; L.t+=dt; W.camera.getWorldDirection(cd); hc.eyes(ey); const q=Math.min(1,L.t/.22), dist=L.from+(.37-L.from)*q*q+.02*Math.sin(L.t*37); hv.copy(cp).addScaledVector(cd,dist); hv.y-=.015; hv.x+=Math.sin(L.t*53)*.006; hv.y+=Math.cos(L.t*47)*.006;
  model.position.add(hv.sub(ey).multiplyScalar(1-Math.exp(-26*dt))); const want=Math.atan2(-cd.x,-cd.z); let dd=want-model.rotation.y; dd=Math.atan2(Math.sin(dd),Math.cos(dd)); model.rotation.y+=dd*(1-Math.exp(-20*dt)); hc.set('hp',-Math.asin(Math.max(-.8,Math.min(.8,-cd.y)))*1.05-.04); if(L.t>.16&&!L.set){ L.set=1; hc.settle(); } hc.set('bare',L.t>.10?1:0); }
function scream(from){ if(ev.lunge) return; ev.scr=1; ev.lunge={t:0,from:from||1.2}; hc.crouch(false); hc.set('hover',0); hc.settle(); muteAll(false); croak(false); hc.now('hp',0); hc.set('hr',.12); hc.set('hy',0); hc.expr(3); hc.set('reach',1); hc.set('twitch',.8); sfx('scream_main',1); if(ov){ ov.classList.remove('on'); void ov.offsetWidth; ov.classList.add('on'); } c.vib&&c.vib([120,40,160,40,320]); c.shake&&c.shake(3.2); }
function endEv(){ if(hc&&hc.update){ for(const k of['hy','hp','hr','reach','walk','twitch','hover','bare']) hc.now(k,0); hc.expr(-1); hc.crouch(false); hc.settle(); lampL.intensity=0; lampL.color.setHex(0xffb866); lampL.distance=7; }
 if(hc&&hc.veil) hc.veil(0); if(TEST) testLast=performance.now(); croak(false); muteAll(false); if(model) model.visible=false; if(ev&&ev.wail){ try{ ev.wail.pause(); }catch(e){} } ev=null; }
// 跟著環境亮度：越暗越只剩月光般的微光；腳下（水面交界）有一圈水紋
let ripT=0;
function blend(dt){ dripTick(dt,model); haunt(dt); if(!model||!model.visible) return; const lt=W.info?W.info.light:1; mats.forEach(m=>{ if(m.emissiveIntensity!==undefined) m.emissiveIntensity=.1+Math.max(0,.5-lt)*.7; });
  ripT-=dt; if(ripT<=0&&model.position.y>-1.9){ ripT=.9+Math.random()*.6; if(W.addRipple) W.addRipple(model.position.x,model.position.z,.35); } }
function update(dt){ blend(dt);
  if(!ev){ lastTry+=dt; if(lastTry>1){ lastTry=0;
      if(!model&&!loading&&(TEST||!S.noScare&&c.period()==='night'&&c.loc()==='lake')) load(()=>{});
      // 每秒擲一次：平常約 40 分鐘可出現的時間才遇到一次；隱藏章節要遇見她時約半分鐘（兩次之間至少隔 2 分鐘），一個晚上就能遇滿 3 次（使用者回報原本太少、任務過不了）
      const hp=c.storyActive&&c.storyActive('lantern')&&c.progOf?c.progOf('lantern'):null, hunt=!!hp&&hp[1]<3;
      if(eligible()&&(TEST||Math.random()<(hunt?1/30:1/2400))){ if(TEST) testLast=performance.now(); trigger(TEST); } } return; }
  ev.t+=dt; const t=ev.t, m=model; if(!m||!hc) return; const wave=W.swell?W.swell(m.position.x,m.position.z,window.__G?.t||0):0, dock=onDock()&&m.position.y>.25;
  const steps=()=>{ if(!dock&&(ev.rp=(ev.rp||0)-dt)<0){ ev.rp=.42; c.ripple&&c.ripple(m.position.x,m.position.z,.22); ring(m.position,.12,.8,1.3,.35); } };
  /* 尖叫撲臉之後：一片黑，她已經不見了 */
  if(ev.lunge){ if(ev.lunge.t>1.15){ waterFx({x:ev.p.x,z:ev.p.z},false); endEv(); } return; }
  if(ev.mode==='jump'){ bubbles(ev.p,dt,.10); faceMe(m); if(t>1.5&&!ev.up){ ev.up=1; waterFx(m.position,true); } if(ev.up){ m.position.y+=dt*9; hc.set('reach',1); if(m.position.y>-.5) scream(2.2); } return; }
  if(ev.mode==='glide'){
    if(ev.phase==='rise'){ m.position.y=Math.min(.10,m.position.y+dt*.46); if(m.position.y>=.099) ev.phase='glide'; } ev.dry=m.position.y>-.02;
    if(ev.phase==='rise'||ev.phase==='glide'){ m.position.addScaledVector(ev.dir,dt*(ev.phase==='glide'?.26:.05)); steps(); if(ev.phase==='glide') m.position.y=.10+wave*.3+.025*Math.sin(t*1.1);
      if(ev.wail) ev.wail.volume=Math.max(0,.30*(1-t/18)); if(lookingAt(m.position,.42)) ev.stare+=dt; else ev.stare=Math.max(0,ev.stare-dt*.5);
      if(ev.stare>3.4&&ev.phase==='glide'){ ev.phase='turn'; ev.t2=0; ev.hy=0; ev.st=0; hc.set('walk',0); hc.set('hp',0); } if(t>22) ev.phase='sink'; }
    /* 發現你在看：身體不動，頭一格一格轉過來 */
    if(ev.phase==='turn'){ ev.t2+=dt; toCam(m); let w=Math.atan2(tv.x,tv.z)-m.rotation.y; w=Math.max(-2.7,Math.min(2.7,Math.atan2(Math.sin(w),Math.cos(w)))); if((ev.st-=dt)<0&&Math.abs(w-ev.hy)>.05){ ev.st=.34+Math.random()*.3; ev.hy+=Math.sign(w-ev.hy)*Math.min(.62,Math.abs(w-ev.hy)); hc.set('hy',ev.hy); hc.now('twitch',.8); setTimeout(()=>hc&&hc.set('twitch',0),120); crack(); c.vib&&c.vib(14); ev.t2=0; } if(ev.t2>2.6) ev.phase='sink'; }
    if(ev.phase==='sink'){ if(!ev.sk) ev.sk=0; ev.sk+=dt; hc.set('hp',-.15); m.position.y-=dt*(.20+ev.sk*.22); steps(); if(m.position.y<-1.75){ ring(m.position,.2,1.6,2,.4); endEv(); } } return; }
  if(ev.mode==='peek'){ faceMe(m,dt*2);
    if(ev.phase==='rise'){ m.position.y=Math.min(-1.375+wave,m.position.y+dt*.22); hc.set('hp',-.10); if((ev.rp=(ev.rp||0)-dt)<0){ ev.rp=.9; ring(m.position,.1,.9,2.2,.3); } if(m.position.y>=-1.376+wave) ev.phase='stare'; }
    else if(ev.phase==='stare'){ m.position.y=-1.375+wave+Math.sin(t*1.1)*.006; hc.set('hr',.22*Math.sin(t*.35)); if(c.state()!==ev.st0||t>13||!lookingAt(m.position,1.1)&&t>7){ ev.phase='down'; ev.fast=c.state()!==ev.st0; if(ev.fast){ sfx('gasp',.6); c.vib&&c.vib(40); waterFx(m.position,true); } } }
    else { m.position.y-=dt*(ev.fast?2.4:.30); if(m.position.y<-2){ ring(m.position,.1,1.1,2,.35); endEv(); } } return; }
  if(ev.mode==='creep'){ const dist=toMe(m); stand(m,dt,-.90+wave*.8); faceMe(m,dt*6); const look=lookingAt(m.position,.52);
    if(look){ ev.away=0; ev.act=(ev.act??2.2)-dt; if(ev.act<=0&&dist>2.6){ ev.act=1.6+Math.random()*1.9; const r=Math.random();   // 你一直盯著，她也不會乾等：每隔一兩秒有一個令人發毛的小動作
        if(r<.5){ hc.now('hr',(Math.random()<.5?-1:1)*(.5+Math.random()*.7)); hc.now('twitch',1); setTimeout(()=>hc&&hc.set('twitch',0),150); crack(); c.vib&&c.vib(20); }
        else if(r<.78){ hc.set('reach',.5); hc.talk(1.8); setTimeout(()=>hc&&ev&&!ev.lunge&&hc.set('reach',0),1700); }
        else { hc.expr(4); setTimeout(()=>hc&&ev&&!ev.lunge&&hc.expr(-1),1300); } } }
    else ev.away+=dt;
    if(ev.away>.55&&dist>2.2){ ev.away=0; ev.jumps++; const st2=Math.min(dist-1.9,2.3+Math.random()*1.5); m.position.addScaledVector(tv.normalize(),st2); hc.settle(); hc.now('hr',(Math.random()-.5)*1.3); hc.now('hp',-.45+Math.random()*.3); hc.expr(ev.jumps>3?4:-1); crack(); croakVol(Math.min(.6,.1+ev.jumps*.1)); c.vib&&c.vib(18); ring(m.position,.2,1.6,1.6,.5); }   // 轉開視線再轉回來：她更近了
    if(dist<2.5&&look){ ev.tf=(ev.tf||0)+dt; if(ev.tf>.7) scream(dist); } if(t>50){ croak(false); ev.mode='peek'; ev.phase='down'; ev.fast=false; hc.crouch(false); } return; }
  if(ev.mode==='stalk'){ const dist=toMe(m); faceMe(m,dt*4); stand(m,dt,-.66+wave*.8);
    if(ev.phase==='walk'){ if(ev.hold>0){ ev.hold-=dt; hc.set('walk',0); if(ev.hold<=0){ ev.burst=.9+Math.random()*1.5; } }   // 停住：一動也不動
      else { ev.burst-=dt; hc.set('walk',ev.dry?.82:.6); if(!ev.cl) m.position.addScaledVector(tv.normalize(),dt*(ev.dry?.86:.62)); steps(); if(ev.burst<0){ ev.hold=.5+Math.random()*1.1; hc.now('hr',(Math.random()<.5?-1:1)*(.45+Math.random()*.8)); hc.now('hp',.05+Math.random()*.4); hc.now('twitch',1); setTimeout(()=>hc&&hc.set('twitch',0),140); crack(); c.vib&&c.vib(16); } }
      croakVol(Math.min(.55,.05+(14-dist)*.045)); if(dist<2.5){ ev.phase='tilt'; ev.tt=0; hc.set('walk',0); croak(false); muteAll(true); hc.now('hp',0); hc.set('hr',1.25); hc.expr(4); sfx('breath',.4); } if(t>60){ croak(false); ev.mode='peek'; ev.phase='down'; ev.fast=false; } }
    else { ev.tt+=dt; if(ev.tt>2.3) scream(dist); } return; }   // 到你面前：一片死寂，頭慢慢歪下去、咧開嘴
  if(ev.mode==='bow'){ const dist=toMe(m); faceMe(m,dt*3); { const f=onDock()?window.__TOWN?.floorAt?.(m.position.x,m.position.z)||0:0, y=(f>.25?f:0)+.05+wave*.3; m.position.y+=(y-m.position.y)*Math.min(1,dt*3); ev.dry=true; }
    if(ev.phase==='bow'){ if(dist>2.3) m.position.addScaledVector(tv.normalize(),dt*.52); steps(); if(Math.random()<dt*.9){ hc.now('twitch',.7); setTimeout(()=>hc&&hc.set('twitch',0),110); } if(dist<2.35||t>14){ ev.phase='hold'; ev.tu=0; hc.set('walk',0); sfx('breath',.55); } }
    else { ev.tu+=dt; if(ev.tu>1.5&&!ev.up){ ev.up=1; hc.now('hp',-.05); crack(); } if(ev.tu>1.85) scream(dist); } return; }   // 站住、一口氣，猛然抬頭
  if(ev.mode==='grab'){ const p2=ev.phase;
    if(p2==='silence'&&t>1.4){ ev.phase='grab'; ev.tg=0; c.vib&&c.vib([200]); c.shake&&c.shake(1.4); sfx('gasp',.9); if(!ev.t3&&window.__FACE) window.__FACE(new T.Vector3(m.position.x,m.position.y+1.42,m.position.z),{dur:10,pitch:.02}); }
    if(p2==='grab'){ ev.tg+=dt; if(ev.tg>1.5){ ev.phase='turn'; ev.hy=0; ev.st=0; croak(true); croakVol(.3); } }
    if(p2==='turn'){ if((ev.st-=dt)<=0){ ev.st=.30+Math.random()*.28; ev.hy=Math.min(2.95,ev.hy+.34+Math.random()*.16); hc.set('hy',ev.hy); hc.now('twitch',.9); setTimeout(()=>hc&&hc.set('twitch',0),110); crack(); c.vib&&c.vib(25); } if(ev.hy>=2.94){ ev.phase='stare'; ev.ts=0; hc.expr(4); } }   // 頭一格一格地轉到背後
    if(p2==='stare'){ ev.ts+=dt; if(ev.ts>1.5) scream(toCam(m)); } return; }
  if(ev.mode==='behind'){ if(ev.phase==='wait'){ hc.set('hr',.10*Math.sin(t*.5)); if(!ev.yaw0) ev.yaw0=Math.atan2(fwC.x,fwC.z); view(); let d=Math.atan2(fwC.x,fwC.z)-ev.yaw0; d=Math.abs(Math.atan2(Math.sin(d),Math.cos(d))); if(t>3.2||d>.5&&t>1){ ev.phase='turn'; ev.hy=0; ev.st=.1; } }
    else if(ev.phase==='turn'){ if((ev.st-=dt)<=0){ ev.st=.22+Math.random()*.2; ev.hy+=.55+Math.random()*.2; const want=2.75; hc.set('hy',-ev.side*Math.min(want,ev.hy)); hc.set('hp',0); hc.now('twitch',.8); setTimeout(()=>hc&&hc.set('twitch',0),100); crack(); c.vib&&c.vib(22); if(ev.hy>=want){ ev.phase='stare'; ev.ts=0; hc.expr(Math.random()<.5?4:-1); } } }
    else { ev.ts+=dt; if(ev.ts>1.1){ if(!ev.pick) ev.pick=Math.random()<.6?1:2; if(ev.pick===1) scream(1); else { if(ov){ ov.classList.remove('on'); ov.classList.add('blink'); setTimeout(()=>ov.classList.remove('blink'),420); } muteAll(false); sfx('gasp',.7); endEv(); } } } return; }
}
// 拍到她：遠處飄過時按 📷，手記多一頁
function photoTarget(){return !!(ev&&ev.mode==='glide'&&ev.phase!=='sink');}
function onPhoto(eligible=photoTarget()){ if(!eligible) return false; const g=S.ghost=S.ghost||{}; if(!g.photo){ g.photo=1; c.persist(); if(window.__STORY&&window.__STORY.page) setTimeout(()=>window.__STORY.page('手記・夾頁：拍到了什麼','那晚我在灣裡拍湖面，回家洗出來，水上多了一個人影。<br><br>白衣，長髮，背對著我。放大看，她的腳不在水裡——她是浮著的。<br><br>我沒有刪掉那張照片。'),900); }
  return true; }
// 生前模樣（結局與之後的安靜出現）：和結局動畫同一個女孩，真人動作捕捉
let aliveCtl=null; const aliveEye=new T.Vector3();
function loadAlive(fn){ if(alive) return fn(alive); if(aliveLoading||!window.__CAST) return; aliveLoading=true;
  window.__CAST.load('lin',g=>{ aliveLoading=false; if(!g) return; aliveCtl=createFolk(T,g,{height:1.36,role:'girl'}); alive=aliveCtl.root; alive.visible=false; W.scene.add(alive); if(W.reflHide) W.reflHide(alive,false);
    for(const mt of aliveCtl.mats){ mt.userData.at=mt.alphaTest; if(mt.map){ mt.emissive=new T.Color(0xc8d6ff); mt.emissiveMap=mt.map; mt.emissiveIntensity=.085; } }   /* 月光照在她身上的一點微光，不是整個人在發亮 */
    fn(alive); }); }
function aliveTick(dt){ if(!aliveCtl||!alive.visible) return; W.camera.getWorldPosition(aliveEye); const dx=aliveEye.x-alive.position.x, dz=aliveEye.z-alive.position.z; let d=Math.atan2(dx,dz)-alive.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d)); aliveCtl.set('hy',Math.max(-.7,Math.min(.7,d))); aliveCtl.set('hp',-Math.atan2(aliveEye.y-alive.position.y-1.25,Math.hypot(dx,dz))); aliveCtl.update(dt); }
function placeAhead(m,dist,side){ const b=c.base(), h=c.head(), fw=new T.Vector3(-Math.sin(h),0,-Math.cos(h)), rt=new T.Vector3(Math.cos(h),0,-Math.sin(h));
  const p=new T.Vector3(b.x,0,b.z).addScaledVector(fw,dist).addScaledVector(rt,side||0); m.position.set(p.x,0,p.z); m.rotation.y=Math.atan2(b.x-p.x,b.z-p.z); return p; }
const setOpacity=(m,a)=>m.traverse(o=>{ if(!o.isMesh||!o.material) return; const mt=o.material, on=a<.997; if(mt.transparent!==on){ mt.transparent=on; mt.needsUpdate=true; } mt.opacity=a; if(mt.userData.at) mt.alphaTest=mt.userData.at*Math.max(.02,a); });
// 結局：髮簪與三次相遇都完成後，滿月夜在浮萍灣提燈，她以生前的樣子出現
function finaleReady(){ if(!c.storyActive||!c.storyActive('lantern')||!c.progOf) return false; const p=c.progOf('lantern'); if(!p) return false;
  return p[0]>=1&&p[1]>=3&&p[2]<1&&c.period()==='night'&&c.zone&&c.zone()==='lily'&&(c.moon()>.85||(window.__G&&window.__G.baitUsed&&window.__G.baitUsed.id==='moon')||(S.bait==='moon'&&S.baits&&S.baits.moon>0))&&(c.state()==='idle'||c.state()==='wait'); }
const LINES=['……燈。','是爸爸的燈。','我等了好久……好久。','謝謝你，把燈提到這裡來。','替我跟他說——我要回家了。'];
function startFinale(){ window.AnglerVoice?.warm(LINES.map(s=>window.VoiceScript?.lookup(s)));loadAlive(m=>{ placeAhead(m,5.5,0); m.position.y=-.3; m.visible=true; setOpacity(m,0); fin={t:0,li:0}; c.drip&&c.drip(); }); }
function updFinale(dt){ fin.t+=dt; const t=fin.t; if(!alive) return; aliveTick(dt);
  if(t<3){ setOpacity(alive,Math.min(1,t/3)); alive.position.y=-.3+Math.min(1,t/3)*.3; }
  const li=Math.floor((t-3)/3.4); if(t>3&&li<LINES.length&&li>=fin.li){ fin.li=li+1; window.AnglerVoice?.say(window.VoiceScript?.lookup(LINES[li]),'lantern',3.36);aliveCtl?.talk(3.1,LINES[li]); c.say&&c.say(LINES[li]); }
  if(t>3+LINES.length*3.4+1&&t<3+LINES.length*3.4+5){ const k=1-(t-(3+LINES.length*3.4+1))/4; setOpacity(alive,Math.max(0,k)); alive.position.y+=dt*.25; }
  if(t>3+LINES.length*3.4+5){ alive.visible=false; fin=null; const g=S.ghost=S.ghost||{}; g.freed=1; c.persist(); if(c.scene) c.scene('lantern'); } }
// 章節完成後：夜裡偶爾在遠處水面安靜地站著看燈，不嚇人
function updCalm(dt){ if(calm){ calm.t+=dt; if(alive){ aliveTick(dt); if(calm.t<2) setOpacity(alive,Math.min(.85,calm.t/2*.85)); if(calm.t>9) setOpacity(alive,Math.max(0,.85*(1-(calm.t-9)/2))); if(calm.t>11){ alive.visible=false; calm=null; } } return; }
  calmTry+=dt; if(calmTry<60) return; calmTry=0; if(c.period()!=='night'||c.loc()!=='lake'||Math.random()>.08) return;
  loadAlive(m=>{ placeAhead(m,12,(Math.random()-.5)*8); m.visible=true; setOpacity(m,0); calm={t:0}; }); }
function update2(dt){ tt+=dt; fxTick(dt); updLamp(dt,tt); if(fin){ updFinale(dt); return; }
  if(!TEST&&c.storyDone&&c.storyDone('lantern')){ updCalm(dt); return; }
  if(!ev&&finaleReady()&&!aliveLoading){ startFinale(); return; }
  update(dt); }
return {dbg:()=>({ev:ev&&{mode:ev.mode,phase:ev.phase,t:+ev.t.toFixed(1)},pos:model&&model.visible?[+model.position.x.toFixed(2),+model.position.y.toFixed(2),+model.position.z.toFixed(2)]:null,base:[+c.base().x.toFixed(2),+c.base().z.toFixed(2)],head:+c.head().toFixed(2),yaw:+(c.yaw?c.yaw():0).toFixed(2)}),update:update2,stopAudio,trigger,onPhoto,photoTarget,finale:()=>{ startFinale(); },active:()=>!!ev||!!fin};
}
