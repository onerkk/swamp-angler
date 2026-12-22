// 劇情用同一條秒數時間軸。依台詞標點停頓，用字音節奏控制開口與圓唇。
function actorSpeech(){
  let syllables=[],span=0,at=0,weight=0;
  return {
    start(seconds,line){
      if(!line&&seconds<=.35&&at<span-.08)return;
      const chars=Array.from(line||'').filter(x=>!/[「」『』\s]/.test(x));
      if(!chars.length)chars.push(...Array(Math.max(2,Math.round(seconds*3.6))).fill('啊'));
      syllables=chars.map((c,i)=>/[，。、！？…—]/.test(c)?0:/[我過說月光回走不住路]/.test(c)?2:i%4===2?1.4:1);
      at=0;span=seconds;
    },
    sample(dt){
      at+=dt;const f=span?at/span*syllables.length:0,j=Math.floor(f),v=syllables[j]||0;
      const target=v?(.08+.74*Math.sin(Math.PI*(f-j))**2)*Math.min(1,(span-at)*9):0;
      weight+=(target-weight)*(-Math.expm1(-dt*27));
      return {open:weight,round:Math.max(0,v-1)*.74,active:at<span};
    }
  };
}
// 一幀可能有倒影、水下、主畫面多個繪製階段，只能推進一次骨架。
function actorClock(sk,pose){
  let manual=false;
  const time=()=>Number.isFinite(window.__G?.t)?window.__G.t:performance.now()*.001;
  let last=time();
  function step(sec){
    if(!(sec>0&&Number.isFinite(sec)))return;
    const n=Math.ceil(sec*60);
    for(let i=0;i<n;i++)pose(sec/n);
    sk.updateMatrixWorld(true);sk.skeleton.update();
  }
  sk.onBeforeRender=()=>{
    if(manual)return;
    const now=time(),dt=now-last;last=now;step(Math.min(.1,dt));
  };
  return {adv:step,advance:dt=>{manual=true;step(dt);}};
}
/* ===== 美人魚的骨架與表情（依新設定圖生成的模型，載入後在執行時自動加骨架）=====
   骨架：臀→腰→胸→頸→頭；左右肩→上臂→前臂→手；尾巴 6 節＋尾鰭；頭髮 3 節
   表情：臉部那一小塊改用高解析度表情貼圖（平常／閉眼／說話啊／說話喔／微笑／看旁邊）混合，會眨眼、說話嘴巴開合、微笑、偶爾看旁邊
   用法：window.__MER.rig(載入的模型根節點) → 回傳控制器（自己跟著畫面更新；可呼叫 talk(秒)、wave()、smile(秒)、look(秒)、swim(0~1)） */
window.__MER=(()=>{ let T=null, FACE_RECT=null;   /* 3D 引擎（THREE）可能比這段程式晚載好：用到時才取用，不能在載入時就碰 THREE */
  const init=()=>{ if(!T){ T=window.THREE; FACE_RECT=new T.Vector4(.16929,.05296,.20686,.10781); } };   // 臉在模型貼圖上的位置（u0,v0,u1,v1；v 由上往下）
  const faceTexs={}; const faceT=(u)=>{ init(); u=u||'mer_face2.jpg'; if(!faceTexs[u]){ const t=new T.TextureLoader().load(u); t.encoding=T.sRGBEncoding; t.anisotropy=8; faceTexs[u]=t; } return faceTexs[u]; };
  function faceMat(mat,W){
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{tFace:{value:faceT(W.face)},uRect:{value:W.rect||FACE_RECT},uFW:W.a,uFW2:W.b,uFigure:{value:W.figure}});
      sh.vertexShader='uniform vec4 uFigure; varying vec2 vBodyUV;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vBodyUV=vec2((position.x-uFigure.z)*uFigure.w,(uFigure.x-position.y)*uFigure.y);`);
      sh.fragmentShader='varying vec2 vBodyUV;\n'+sh.fragmentShader.replace('#include <map_pars_fragment>',`#include <map_pars_fragment>
        uniform sampler2D tFace;
        uniform vec4 uRect,uFW,uFW2;
        vec3 cellC(int i,vec2 f){
          vec2 tile=vec2(float(i-3*(i/3)),float(i/3));
          return sRGBToLinear(texture2D(tFace,vec2(0.,1.)+(tile+clamp(f,.006,.994))*vec2(1./3.,-.5))).rgb;
        }`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 fMer=(vUv-uRect.xy)/(uRect.zw-uRect.xy);
        float faceMix=0.;
        vec3 portrait=diffuseColor.rgb;
        if(all(greaterThan(fMer,vec2(0.)))&&all(lessThan(fMer,vec2(1.)))){
          vec2 edge=smoothstep(vec2(0.),vec2(.18,.15),min(fMer,1.-fMer));
          faceMix=edge.x*edge.y;
          float lips=smoothstep(.45,.61,fMer.y);
          portrait=mix(cellC(0,fMer),cellC(5,fMer),uFW2.x);
          portrait=mix(portrait,cellC(4,fMer),uFW.w);
          portrait=mix(portrait,cellC(1,fMer),uFW.x*(1.-lips));
          float speech=uFW.y+uFW.z;
          if(speech>.003)portrait=mix(portrait,mix(cellC(2,fMer),cellC(3,fMer),uFW.z/speech),min(1.,speech)*max(lips,uFW2.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,portrait,faceMix);
        }
        float tailSkin=smoothstep(.34,.42,vBodyUV.y)*(1.-smoothstep(.85,.94,vBodyUV.y));
        tailSkin*=max(smoothstep(.43,.48,vBodyUV.y),1.-smoothstep(.25,.45,abs(vBodyUV.x)));
        vec2 row=vBodyUV*vec2(19.,104.);
        float detail=1.-smoothstep(.24,.94,max(fwidth(row.x),fwidth(row.y)));
        row.x+=mod(floor(row.y),2.)*.5;
        vec2 arc=vec2(fract(row.x)-.5,fract(row.y));
        float rim=1.-smoothstep(.02,.16,abs(length(arc*vec2(1.3,.92))-.78));
        float scaleEdge=tailSkin*detail*rim;
        diffuseColor.rgb*=1.+scaleEdge*vec3(.09,.17,.21);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance=mix(totalEmissiveRadiance,portrait*emissive,faceMix);
        #endif
        totalEmissiveRadiance*=1.-tailSkin*.68;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(max(roughnessFactor,.49),.38-.115*scaleEdge,tailSkin);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(min(metalnessFactor,.035),.24+scaleEdge*.16,tailSkin);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float fresnelMer=1.-abs(dot(normal,normalize(vViewPosition)));
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.81,1.04,1.09),vec3(1.11,.94,1.15),fresnelMer),tailSkin);
        normal=normalize(normal+vec3(arc.x,-.45,0.)*scaleEdge*.09);`);
    };
    mat.customProgramCacheKey=()=>'tidePortrait3'+(W.face||'');
    mat.needsUpdate=true;
  }
  function rig(root,opt){ init(); opt=opt||{}; faceT(opt.face); root.updateMatrixWorld(true);   /* 表情貼圖一開始就下載（第一次畫到臉之前要載好，否則那塊會是黑的） */ let src=null; root.traverse(o=>{ if(o.isMesh&&!src) src=o; }); if(!src) return null;
    const geo=src.geometry.clone(); geo.applyMatrix4(new T.Matrix4().copy(root.matrixWorld).invert().multiply(src.matrixWorld)); geo.computeBoundingBox();
    const bb=geo.boundingBox, H=bb.max.y-bb.min.y, top=bb.max.y, Y=f=>top-f*H, Wd=(bb.max.x-bb.min.x)/2, cx=(bb.max.x+bb.min.x)/2, cz=(bb.max.z+bb.min.z)/2;
    if(geo.index){ const I=geo.index.array, P0=geo.attributes.position, a1=new T.Vector3(), b1=new T.Vector3(), c1=new T.Vector3(), keep=[];   /* 清掉生成工具留下的異常拉長薄面（滄淵手到尾巴的那條細線） */
      for(let k=0;k<I.length;k+=3){ a1.fromBufferAttribute(P0,I[k]); b1.fromBufferAttribute(P0,I[k+1]); c1.fromBufferAttribute(P0,I[k+2]); if(Math.max(a1.distanceTo(b1),b1.distanceTo(c1),c1.distanceTo(a1))>H*.12) continue; keep.push(I[k],I[k+1],I[k+2]); } geo.setIndex(keep); }
    // 骨頭（位置用設定圖的身體比例）
    const B={}, mk=(n,p,x,f,z)=>{ const b=new T.Bone(); b.name=n; b.userData.w=new T.Vector3(cx+x*Wd,Y(f),cz+(z||0)); B[n]=b; if(p) B[p].add(b); return b; };
    mk('root',null,0,.36); mk('hips','root',0,.36); mk('spine','hips',0,.29); mk('chest','spine',0,.21); mk('neck','chest',0,.155); mk('head','neck',0,.125);
    for(const [s,k] of [['L',-1],['R',1]]){ mk('sh'+s,'chest',k*.14,.17); mk('up'+s,'sh'+s,k*.27,.18); mk('fo'+s,'up'+s,k*.58,.3); mk('ha'+s,'fo'+s,k*.86,.36); mk('he'+s,'ha'+s,k*1,.38); }
    let pr='hips'; ['t1','t2','t3','t4','t5','t6'].forEach((n,i)=>{ mk(n,pr,0,.44+i*.085); pr=n; }); mk('fin','t6',0,.94);
    mk('hr1','head',0,.14,-.07); mk('hr2','hr1',0,.24,-.08); mk('hr3','hr2',0,.33,-.07); mk('hr4','hr3',0,.42,-.06);
    const list=Object.values(B); list.forEach(b=>{ const pw=b.parent&&b.parent.isBone?b.parent.userData.w:new T.Vector3(); b.position.copy(b.userData.w).sub(pw); });
    // 權重
    const P=geo.attributes.position, n=P.count, si=new Uint16Array(n*4), sw=new Float32Array(n*4), idx=n2=>list.indexOf(B[n2]);
    const segD=(p,a,b)=>{ const ab=b.clone().sub(a), t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/ab.lengthSq())); return [a.clone().addScaledVector(ab,t).distanceTo(p),t]; };
    const v=new T.Vector3(); const chain=['head','neck','chest','spine','hips','t1','t2','t3','t4','t5','t6','fin'];
    for(let i=0;i<n;i++){ v.fromBufferAttribute(P,i); const f=(top-v.y)/H, ax=Math.abs(v.x-cx)/Wd; let out=null;
      // 手臂：A 字張開的手臂離身體中線夠遠
      if(f>.15&&f<.46&&ax>.23){ const s=v.x<cx?'L':'R'; const segs=[['up'+s,'fo'+s],['fo'+s,'ha'+s],['ha'+s,'he'+s]]; let best=9,bi=0,bt=0; segs.forEach((sg,k)=>{ const [d,t]=segD(v,B[sg[0]].userData.w,B[sg[1]].userData.w); if(d<best){ best=d; bi=k; bt=t; } });
        if(best<(ax>.75?.1:.04)*H){   /* 手掌、手指離骨頭線比較遠，也要算進手臂 */ const a=segs[bi][0], b=segs[bi][1]; out=bt>.85&&bi<2?[[a,1-(bt-.85)/.3],[segs[bi+1][0],(bt-.85)/.3]]:bt<.15&&bi>0?[[a,.5+bt/.3],[segs[bi-1][0],.5-bt/.3]]:[[a,1]]; if(bi===0&&bt<.3) out=[['up'+s,.3+bt*2.33],['chest',.7-bt*2.33]]; } }   // 肩膀附近和胸部平滑過渡，舉手時腋下不會拉出一大片
      // 頭髮：頭後面垂下來的長髮
      if(!out&&v.z<cz-(f>.3?.055:.02)&&f>.13&&f<.43&&ax<.24){ const k=Math.min(3,Math.max(0,(f-.14)/.09)), a=Math.floor(Math.min(2.999,k)); out=[['hr'+(a+1),1-(k-a)],['hr'+(a+2),k-a]]; if(f>.37){ const g=(f-.37)/.06; out=[[out[0][0],out[0][1]*(1-g)],[out[1][0],out[1][1]*(1-g)],['hips',g]]; } }   // 長髮到腰，髮尾和腰慢慢過渡
      if(!out){ const ys=chain.map(c2=>B[c2].userData.w.y); let a=0; while(a<chain.length-2&&v.y<ys[a+1]) a++; const t=Math.max(0,Math.min(1,(ys[a]-v.y)/Math.max(1e-4,ys[a]-ys[a+1]))); out=[[chain[a],1-t],[chain[a+1],t]]; }
      out.slice(0,4).forEach(([b,w],k)=>{ si[i*4+k]=idx(b); sw[i*4+k]=Math.max(0,w); }); const s2=sw[i*4]+sw[i*4+1]+sw[i*4+2]+sw[i*4+3]||1; for(let k=0;k<4;k++) sw[i*4+k]/=s2; }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const W={figure:new T.Vector4(top,1/H,cx,1/Wd),a:{value:new T.Vector4()},b:{value:new T.Vector4()},face:opt.face,rect:opt.rect?new T.Vector4(...opt.rect):null}, mat=src.material.clone(); mat.skinning=true; faceMat(mat,W);   /* r128 要明確開啟 skinning */
    const sk=new T.SkinnedMesh(geo,mat); sk.frustumCulled=false; src.parent.remove(src); root.add(sk);   // 幾何已轉到根節點座標，蒙皮網格直接掛在根節點下
    sk.add(B.root); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(list));   // 先放好位置再綁定，綁定姿勢才正確
    // 控制
    const st={t:0,blink:0,nextBlink:2,talk:0,smile:0,look:0,lookT:6,wave:0,swim:.34,power:.34,ph:0,hy:0,hp:0,yaw:0,pitch:0,hz:opt.horiz?.()?1:0}, rest={}; list.forEach(b=>rest[b.name]=b.quaternion.clone());
    const q=new T.Quaternion(), e=new T.Euler(), rot=(b,x,y,z)=>{ e.set(x,y,z); q.setFromEuler(e); B[b].quaternion.copy(rest[b]).multiply(q); };
    const voice=actorSpeech(),tail=['t1','t2','t3','t4','t5','t6','fin'], hair=['hr1','hr2','hr3','hr4'];
    const tick=dt=>{
      st.t+=dt;const t=st.t;
      const hz=opt.horiz?.()?1:0;
      st.hz+=(hz-st.hz)*(-Math.expm1(-dt*4.5));
      const target=opt.uni&&!window.__G?.merShow?.ctl ? Math.min(1,.18+opt.uni.uAmp.value*3):st.swim;
      st.power+=(Math.max(target,.75*hz)-st.power)*(-Math.expm1(-dt*4.8));
      const sw2=st.power,ph=st.ph+=dt*(1.55+sw2*(opt.king?2.5:4.6));
      sk.rotation.set(Math.PI/2*st.hz,Math.PI/2*st.hz,0,'YXZ');
      st.yaw+=(st.hy-st.yaw)*(-Math.expm1(-dt*6));
      st.pitch+=(st.hp-st.pitch)*(-Math.expm1(-dt*6));
      // 眨眼：每 2～5 秒一次，約 0.15 秒
      st.nextBlink-=dt; if(st.nextBlink<=0){ st.blink=.16; st.nextBlink=2+Math.random()*3; } st.blink=Math.max(0,st.blink-dt); const bl=st.blink>0?Math.sin((1-st.blink/.16)*Math.PI):0;
      const v=voice.sample(dt),tk=v.active?1:0,oo=opt.king?0:v.open*v.round,ah=v.open-oo;
      st.roar=Math.max(0,(st.roar||0)-dt); st.sad=Math.max(0,(st.sad||0)-dt); st.rcd=Math.max(0,(st.rcd||0)-dt);
      if(opt.king&&opt.uni&&opt.uni.uAmp.value>.22&&st.rcd<=0){ st.roar=1.5; st.rcd=5+Math.random()*3; }   /* Boss 戰：掙扎得猛時滄淵怒吼 */
      st.smile=Math.max(0,st.smile-dt); if(!opt.king) st.lookT-=dt; if(st.lookT<=0){ st.look=1.6; st.lookT=7+Math.random()*8; } st.look=Math.max(0,st.look-dt); const lk=st.look>0?Math.min(1,Math.min(st.look,1.6-st.look)*3):0;
      const sm=Math.min(1,st.smile*2)*(1-.6*tk);
      const rr=opt.king?Math.min(1,st.roar*3):0, sd=opt.king?Math.min(1,st.sad*2):0;
      W.a.value.set(bl*(1-rr),ah*(1-rr),Math.max(oo,rr),sm*(1-rr));
      W.b.value.set(opt.king?sd*(1-rr):lk*(1-tk),rr,0,0);
      // 推進波由骨盆傳向尾柄，尾鰭在換向時被水阻拖住。
      const A=.066+sw2*.19, breath=Math.sin(t*1.68+.22*Math.sin(t*.73));
      tail.forEach((nm,i)=>rot(nm,Math.sin(ph-i*.74)*A*(.32+i*.16)-(i===6?.09*sw2*Math.cos(ph-4.44):0),0,.022*Math.sin(t*.82-i*.46)));
      rot('hips',Math.sin(ph+1.2)*A*.24,.039*Math.cos(ph*.5),.016*Math.sin(ph));
      rot('spine',Math.sin(ph+1.6)*A*.16-.11*st.hz,st.yaw*.14+.04*Math.sin(t*.4),-.018*Math.cos(ph*.5));
      rot('chest',breath*.024-.13*st.hz-.055*rr,.045*Math.sin(ph*.5+.7),0);
      const eye=(1-Math.min(1,Math.abs(st.yaw)*3))*(1-tk*.85);
      rot('neck',st.pitch*.4-.26*st.hz,Math.sin(t*.37)*.065*eye+st.yaw*.4,0);
      rot('head',.035*Math.sin(t*.92)+st.pitch*.6-.48*st.hz+.11*sd-.16*rr+tk*.03*Math.sin(t*4.1),Math.sin(t*.29)*.08*eye+st.yaw*.46+lk*.08,Math.sin(t*.64)*.03);
      hair.forEach((nm,i)=>rot(nm,.036+Math.sin(ph*.68-1.5-i*.65)*.038*(i+1)-st.pitch*.12,Math.sin(t*.7-i*.5)*.067-st.yaw*.075,Math.sin(ph*.48-i*.6)*.04));
      st.wave=Math.max(0,st.wave-dt); const wv=st.wave>0?Math.min(1,Math.min(st.wave,2.4-st.wave)*2.5):0;
      for(const [s,k] of [['L',-1],['R',1]]){ const paddle=Math.sin(ph*.6+(k>0?0:Math.PI))*(.15+sw2*.25), w=k>0?wv:0;
        const relax=(opt.relax??-.62)*(1-w), stream=Math.max(0,sw2-.55)/.45;   // 手臂從 A 字放下到身體兩側；游得快時手往後收貼著身體
        rot('up'+s,stream*.24-.085-paddle*.19,0,k*(relax-stream*.075+paddle*.35+.04*Math.sin(t*.9+k))+k*w*1.19); rot('fo'+s,-(.18+.12*Math.cos(ph*.6))* (1-stream)*(1-w),-k*(.25+paddle*.25+.1*Math.sin(t*.7))*(1-w)*(opt.bend??1),k*w*(.83+Math.sin(t*6)*.21)+k*.08*Math.sin(t*.6)); rot('ha'+s,0,k*.15*Math.sin(t*1.1+k)*(opt.bend??1),k*(paddle*.3+.15)*(opt.bend??1)); }   // 右手揮手時舉起來左右擺
    };
    const clock=actorClock(sk,tick);
    return {head:(y,p)=>{ st.hy=y; st.hp=p; },...clock,mesh:sk,bones:B,talk:(s,line)=>voice.start(s||2.5,line),smile:s=>{ st.smile=Math.max(st.smile,s||3); },wave:()=>{ st.wave=2.4; },look:()=>{ st.look=1.6; },roar:s=>{ st.roar=s||1.5; },sad:s=>{ st.sad=s||3; },swim:k=>{ st.swim=k; }}; }
  const KING={face:'king_face.jpg',rect:[.1656,.0633,.1999,.1164],relax:-.25,bend:.25,king:1};   /* 滄淵的表情貼圖與臉的位置 */
  return {rig,king:(root,o)=>rig(root,Object.assign({},KING,o||{}))};
})();
