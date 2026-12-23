// 劇情用同一條秒數時間軸。依台詞標點停頓，用字音節奏控制開口與圓唇。
function actorSpeech(role){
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
      const level=role&&typeof window!=='undefined'?window.AnglerVoice?.mouth(role):null;
      const target=level!=null?level:v?(.08+.74*Math.sin(Math.PI*(f-j))**2)*Math.min(1,(span-at)*9):0;
      weight+=(target-weight)*(-Math.expm1(-dt*27));
      return {open:weight,round:Math.max(0,v-1)*.74,active:level!=null?level>.035:at<span};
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
   骨架：臀→腰→胸→頸→頭；左右肩→上臂→前臂→手腕→五指各兩節；尾巴 6 節＋尾鰭；頭髮 4 節
   表情：臉部那一小塊改用高解析度表情貼圖（平常／閉眼／說話啊／說話喔／微笑／看旁邊）混合，會眨眼、說話嘴巴開合、微笑、偶爾看旁邊
   用法：window.__MER.rig(載入的模型根節點) → 回傳控制器（自己跟著畫面更新；可呼叫 talk(秒)、wave()、smile(秒)、look(秒)、swim(0~1)） */
window.__MER=(()=>{ let T=null, FACE_RECT=null;   /* 3D 引擎（THREE）可能比這段程式晚載好：用到時才取用，不能在載入時就碰 THREE */
  const init=()=>{ if(!T){ T=window.THREE; FACE_RECT=new T.Vector4(.16929,.05296,.20686,.10781); } };   // 臉在模型貼圖上的位置（u0,v0,u1,v1；v 由上往下）
  // The portrait may not be ready when the GLB appears. Share one
  // readiness uniform across actors and hall materials, even after compile.
  const faceTexs={},faceFlags={};
  function faceT(url='mer_face2.jpg'){
    init();
    if(!faceTexs[url]){
      const flag=faceFlags[url]={value:0};
      const t=new T.TextureLoader().load(url,()=>{flag.value=1;},undefined,()=>{flag.value=0;});
      t.encoding=T.sRGBEncoding;t.anisotropy=8;faceTexs[url]=t;
    }
    return faceTexs[url];
  }
  function faceMat(mat,W){
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{tFace:{value:faceT(W.face)},uFaceLoaded:faceFlags[W.face||'mer_face2.jpg'],uRect:{value:W.rect||FACE_RECT},uFW:W.a,uFW2:W.b,uFigure:{value:W.figure},uBack:{value:W.cz}});
      sh.vertexShader='attribute vec4 castDetail; varying vec4 vCast; uniform float uBack; uniform vec4 uFigure,uFW; varying vec2 vBodyUV;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vCast=castDetail;vBodyUV=vec2((position.x-uFigure.z)*uFigure.w,(uFigure.x-position.y)*uFigure.y);
        // Mouth and chin follow the syllable envelope in bind space. Use
        // position, never the face UV rectangle, to keep seam vertices joined.
        float jawDepth=(position.z-uBack)*uFigure.y;
        float jaw=smoothstep(.028,.046,jawDepth)*(1.-smoothstep(.037,.115,abs(vBodyUV.x)));
        float level=vBodyUV.y-${W.face?'.011':'.0'};
        jaw*=smoothstep(.087,.099,level)*(1.-smoothstep(.105,.141,level));
        transformed.y-=(uFW.y+uFW.z)*.00265*jaw/uFigure.y;`);
      sh.fragmentShader='varying vec4 vCast; varying vec2 vBodyUV;\n'+sh.fragmentShader.replace('#include <map_pars_fragment>',`#include <map_pars_fragment>
        uniform sampler2D tFace;
        uniform float uFaceLoaded;
        uniform vec4 uRect,uFW,uFW2;
        vec3 cellC(int i,vec2 f){
          vec2 tile=vec2(float(i-3*(i/3)),float(i/3));
          return sRGBToLinear(texture2D(tFace,vec2(0.,1.)+(tile+clamp(f,.006,.994))*vec2(1./3.,-.5))).rgb;
        }`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 fMer=(vUv-uRect.xy)/(uRect.zw-uRect.xy);
        float faceMix=0.;
        vec3 portrait=diffuseColor.rgb;
        if(uFaceLoaded>.5&&all(greaterThan(fMer,vec2(0.)))&&all(lessThan(fMer,vec2(1.)))){
          vec2 edge=smoothstep(vec2(0.),vec2(.18,.15),min(fMer,1.-fMer));
          faceMix=edge.x*edge.y;
          float lips=smoothstep(.45,.61,fMer.y);
          portrait=mix(cellC(0,fMer),cellC(5,fMer),uFW2.x);
          portrait=mix(portrait,cellC(4,fMer),uFW.w);
          portrait=mix(portrait,cellC(1,fMer),uFW.x*(1.-lips));
          float speech=uFW.y+uFW.z;
          if(speech>.003)portrait=mix(portrait,mix(cellC(2,fMer),cellC(3,fMer),uFW.z/speech),min(1.,speech)*max(lips,uFW2.y));
          vec2 iris=fMer-${W.face?'vec2(.265,.319)':'vec2(.238,.265)'};
          if(fMer.x>.5)iris.x-=${W.face?'.481':'.562'};
          float sparkle=1.-smoothstep(.007,.018,length((iris+vec2(.005,.007))*vec2(1.,1.47)));
          portrait+=vec3(.42,.53,.62)*sparkle*(1.-uFW.x)*(1.-uFW2.x);
          diffuseColor.rgb=mix(diffuseColor.rgb,portrait,faceMix);
        }
        float tailSkin=smoothstep(.34,.42,vBodyUV.y)*(1.-smoothstep(.85,.94,vBodyUV.y));
        tailSkin*=max(smoothstep(.43,.48,vBodyUV.y),1.-smoothstep(.25,.45,abs(vBodyUV.x)));
        // The lower unused strip of the original portrait atlas now stores
        // fitted armour, folded stabilizers and separately ribbed caudal fans.
        float inlay = 0., membrane = 0.;
        #ifdef USE_MAP
          float remesh=step(.744,vUv.y);
          inlay=remesh*(1.-step(.39,vBodyUV.y));
          membrane=remesh*step(.39,vBodyUV.y)*(1.-step(.445,vUv.x));
        #endif
        vec2 row=vBodyUV*vec2(19.,104.);
        float detail=1.-smoothstep(.24,.94,max(fwidth(row.x),fwidth(row.y)));
        row.x+=mod(floor(row.y),2.)*.5;
        vec2 arc=vec2(fract(row.x)-.5,fract(row.y));
        float rim=1.-smoothstep(.02,.16,abs(length(arc*vec2(1.3,.92))-.78));
        float scaleEdge=tailSkin*detail*rim*(1.-membrane);
        diffuseColor.rgb*=1.+scaleEdge*vec3(.09,.17,.21);
        ${W.face?'':`
        // Neutralize the silver cast the hair left on the forearm albedo.
        float forearm=smoothstep(.30,.49,abs(vBodyUV.x))*smoothstep(.16,.24,vBodyUV.y)*(1.-smoothstep(.30,.326,vBodyUV.y));
        float chalk=1.-smoothstep(.01,.17,diffuseColor.r-diffuseColor.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.794,.574,.494),forearm*(.26+.52*chalk));`}
        float metalCast=0.;
        // Suppress the old arm colour correction on the side of the cuirass.
        if(inlay>.5)diffuseColor.rgb=portrait;
        if(vCast.w>.5){
          tailSkin=0.; scaleEdge=0.;
          diffuseColor.rgb=vCast.rgb;
          metalCast=step(1.5,vCast.w)*(1.-step(3.5,vCast.w));
        }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance=mix(totalEmissiveRadiance,portrait*emissive,faceMix);
        #endif
        totalEmissiveRadiance*=1.-tailSkin*.68;
        if(vCast.w>.5)totalEmissiveRadiance=emissive*diffuseColor.rgb+secondaryCast;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(max(roughnessFactor,.49),.38-.115*scaleEdge,tailSkin),.265,metalCast);
        roughnessFactor=mix(roughnessFactor,.399,inlay);
        roughnessFactor=mix(roughnessFactor,.335,membrane);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(mix(min(metalnessFactor,.035),.24+scaleEdge*.16,tailSkin),.61,metalCast);
        metalnessFactor=mix(metalnessFactor,.22,inlay);
        metalnessFactor=mix(metalnessFactor,.083,membrane);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 secondaryCast=vec3(0.);
        float fresnelMer=1.-abs(dot(normal,normalize(vViewPosition)));
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.81,1.04,1.09),vec3(1.11,.94,1.15),fresnelMer),tailSkin);
        diffuseColor.rgb*=1.+vec3(.29,.17,.23)*membrane*fresnelMer*fresnelMer;
        if(vCast.w>.5&&vCast.w<1.5){
          // Warm backscatter at the thinner edges of the fingers. Scale it
          // with ambient illumination so the hands do not glow in darkness.
          vec3 fill=max(vec3(0.),ambientLightColor);
          #if NUM_HEMI_LIGHTS > 0
            fill+=.62*hemisphereLights[0].skyColor;
          #endif
          secondaryCast+=min(fill,vec3(.8))*vec3(.159,.081,.059)*vCast.rgb*(.75+fresnelMer);
          diffuseColor.rgb*=vec3(1.064,1.012,.991);
        }
        if(vCast.w>2.5&&vCast.w<3.5){
          float facet=max(0.,dot(normal,vec3(-.46,.51,.725)));
          diffuseColor.rgb*=.72+fresnelMer*2.8;
          secondaryCast+=vec3(.71,.92,1.)*pow(facet,45.)*.69+vCast.rgb*.18;
        }
        normal=normalize(normal+vec3(arc.x,-.45,0.)*scaleEdge*.09);`);
    };
    mat.customProgramCacheKey=()=>'tidePortrait5'+(W.face||'');
    mat.needsUpdate=true;
  }
  // castDetail.xyz is linear albedo. The final component selects scan (0),
  // skin (1), metal (2), gemstone (3), or hair (4) in the material above.
  // The two scans end in fused fingertips, and a stray triangle on the king
  // connects a fingertip to the tail. Use the measured wrist as a cutting plane.
  // All dimensions below are in thousandths of character height, positive y down.
  function sculpt(geo,king,B,H,top,cx,cz){
    const P=geo.attributes.position,I=geo.index?.array||Array.from({length:P.count},(_,i)=>i);
    const ix=[],p=[],uv=[],faces=[],skin=[],weights=[],colour=[];
    const sides=[['L',-1],['R',1]],ids=Object.fromEntries(Object.keys(B).map((s,i)=>[s,i]));
    const pos=(x,y,z)=>new T.Vector3(cx+x*H*.001,top-y*H*.001,cz+z*H*.001);
    const wristCentre=B.haR.userData.w;
    const end=[(wristCentre.x-cx)*1000/H,(top-wristCentre.y)*1000/H];
    const reject=new Uint8Array(P.count);
    for(let j=0;j<P.count;j++){
      const x=Math.abs(P.getX(j)-cx)*1000/H, y=(top-P.getY(j))*1000/H;
      reject[j]=y<470&&x>146&&.656*(x-end[0])+.755*(y-end[1])>1;
    }
    for(let j=0;j<I.length;j+=3){
      const a=I[j],b=I[j+1],c=I[j+2];
      if(!reject[a]&&!reject[b]&&!reject[c])ix.push(a,b,c);
    }
    const handAxes={},digits=[];
    // Loft successive elliptical profiles. The same vertex stream carries the
    // scan and all additions, so they share skinning, water clipping and shadows.
    const extra=(point,bones,rgb,kind)=>{
      p.push(...point.toArray());uv.push(0,0);colour.push(...rgb,kind);
      for(let j=0;j<4;j++){skin.push(bones[j]?ids[bones[j][0]]:0);weights.push(bones[j]?.[1]||0);}
    };
    function bands(profiles,n,sign,palm=false,chevron=false){
      const start=p.length/3;
      let prev=-1;
      for(const [centre,u,v,bones,rgb,kind] of profiles){
        const row=p.length/3;
        for(let j=0;j<n;j++){
          const a=j*Math.PI*2/n;
          let x=Math.cos(a),z=Math.sin(a),tone=rgb;
          if(palm){
            // Rounded rectangular palm. A ridge runs from each knuckle into
            // the back of the hand, softer and closer together near the wrist.
            const distal=smooth(1,6,(row-start)/n);
            const ridge=Math.cos(x*12.57);
            z=Math.sign(z)*Math.abs(z)**(1-distal*.46);
            z*=1-distal*.079*ridge;
            const f=1-distal*ridge*.073-.18*x*x;
            tone=[rgb[0]*(.91+.09*f),rgb[1]*f,rgb[2]*f];
          }
          const point=centre.clone().addScaledVector(u,x).addScaledVector(v,z);
          if(chevron){
            point.y+=H*.001*(8.3*Math.abs(x)+3*x);
            tone=shade(rgb,1-.36*Math.abs(x)+.19*Math.sin(x*18));
          }
          extra(point,bones,tone,kind);
          if(prev>=0){
            const next=(j+1)%n, a=prev+j,b=prev+next,c=row+j,d=row+next;
            if(sign>0)faces.push(a,c,b,b,c,d);else faces.push(a,b,c,b,d,c);
          }
        }
        prev=row;
      }
    }
    const metal=king?[.65,.357,.108]:[.69,.49,.31],pale=king?[.93,.71,.32]:[.95,.81,.63];
    const aqua=king?[.019,.18,.39]:[.108,.52,.61];
    const shade=(rgb,f)=>rgb.map(c=>c*f);
    const smooth=(lo,hi,x)=>{const u=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return u*u*(3-2*u);};
    for(const [s,k]of sides){
      const wrist=B['ha'+s].userData.w;
      if(king){
        // Both old hands are also painted directly on the flanks of the tail.
        // Overlapping lamellar tassets follow the same pelvis-to-tail weights.
        // Each plate is arched against the flank and bordered in worn gold.
        const steel=[.089,.183,.328],rim=[.69,.455,.186];
        for(let j=4;j>=0;j--){
          const z=13-j*.25,w=30-j*.86;
          const plate=(q,b,r,tone)=>{
            const y=327+j*14.2+q, f=Math.max(0,(y-360)/80);
            return [pos(k*(71+j*.42),y,z),new T.Vector3(0,0,H*.001*w*b),
              new T.Vector3(k*r*H*.000984,0,0),[['hips',1-f],['t1',f]],tone,2];
          };
          bands([plate(-6,.5,4,shade(steel,.45)),plate(2,.95,10,steel),
            plate(6,1,14,shade(rim,.72)),plate(7,1.02,14.2,pale),
            plate(9,.99,14.7,shade(steel,.58)),plate(14,.94,14.2,steel),
            plate(18,.92,13.7,shade(steel,1.6)),plate(19,.89,13.9,pale),
            plate(22,.69,13,rim),plate(26,.22,11.6,shade(rim,.65)),
            plate(27,.015,.1,shade(rim,.35))],24,k,false,true);
        }
      }
      const D=new T.Vector3(k*.656,-.755,0).normalize();
      const radial=new T.Vector3(k*.755,.656,0).normalize();
      const W=new T.Vector3(0,0,.685).addScaledVector(radial,-.7286).normalize();
      const N=new T.Vector3(0,0,.7286).addScaledVector(radial,.685).normalize();
      handAxes[s]={D};
      const unit=H*.001*(king?1.14:1),vec=(v,x)=>v.clone().multiplyScalar(unit*x);
      const point=(d,w,n)=>wrist.clone().addScaledVector(D,d*unit).addScaledVector(W,w*unit).addScaledVector(N,n*unit);
      const hand='ha'+s,fore='fo'+s,dorsal=king?[.649,.476,.403]:[.812,.601,.534];
      const mix=(a,b,r)=>[[a,1-r],[b,r]];
      const trunk=(rows,kind,sides=16)=>{
        bands(rows.map(([d,b,h,col,w=0,n=0])=>[point(d,w,n),vec(W,b),vec(N,h),
          mix(fore,hand,smooth(-4,12,d)),col,kind]),sides,k,kind===1);
      };
      // Thenar and hypothenar swell, narrow wrist, arched knuckle line.
      trunk([[-14,9,8,shade(dorsal,.68)],[-3,king?14:11.2,king?12:9.4,dorsal],[6,12,8.1,shade(dorsal,.72)],
        [11,12.6,8.3,shade(dorsal,.86)],[17,14.7,8.4,dorsal,.28,-.6],[26,16.2,8.2,shade(dorsal,.9),.5,-1],
        [32,17.4,7.6,dorsal,.3,-1.2],[37,17.3,6.8,dorsal,0,-1.2],
        [41,16.2,5.04,shade(dorsal,.94),.6,-1.7],[44,11.9,3.5,shade(dorsal,.82),1,-2],
        [46,.4,.5,shade(dorsal,.52),1,-2]],1,32);
      const c=king?15.5:11.8;
      trunk([[-13,c*.76,c*.76,shade(metal,.55)],[-10,c+2,c+1,pale],[-8,c+1,c,metal],
        [-7,c+.7,c-.3,shade(metal,.4)],[-6,c+.4,c-.6,pale],[-4,c,c-1,metal],
        [-1,c-.27,c-1.3,shade(metal,.6)],[.6,c,c-.5,pale],[2,c-1,c-1.6,metal],[2.1,c-5,c-5,metal]],2,20);
      // Five digits have individually weighted knuckles and distal joints.
      for(let j=0;j<5;j++){
        const thumb=j===4,width=[4.97,5.14,4.84,4.26,6.65][j];
        const widthAtRoot=[11.68,3.86,-3.67,-10.81,8][j],splay=[2.3,.76,-1.47,-3.84,11.7][j];
        const root=[37,39,38,35,13][j],length=[33.8,37.6,34.6,29,32.3][j],curl=[3.5,5.4,8.2,9.2,11.1][j];
        const base='kn'+s+j,tip='ip'+s+j;
        const frame=t=>[root+t*length,widthAtRoot+splay*(thumb?1-(1-t)**2:t),-1.4-curl*(thumb?t:t*t)-.004*widthAtRoot**2];
        B[base].userData.w.copy(point(...frame(0)));B[tip].userData.w.copy(point(...frame(.51)));
        digits.push({k,j,base,tip,axis:W});
        const profile=(t,size,dep,color,back=0)=>{
          const xyz=frame(t);
          return [point(xyz[0],xyz[1],xyz[2]+back),vec(W,width*size),vec(N,width*dep),
            t<.27?mix(hand,base,smooth(-.14,.27,t)):mix(base,tip,smooth(.35,.69,t)),color,1];
        };
        const nail=king?[.612,.381,.34]:[.876,.59,.551];
        const outline=[[-.31,.25,.27,.61],[-.146,.86,1.05,.7],[0,1.09,1.23,.98],
          [.12,1.056,1.17,.94],[.22,.95,1,.81],[.36,.86,.91,.91],
          [.47,.93,.96,1],[.52,.88,.9,.83],[.58,.87,.86,.98],[.73,.74,.77,.95],[.8,.74,.8,1],
          [.94,.65,.61,.94],[.99,.37,.35,.9],[1.01,.04,.04,.89]];
        bands(outline.map(([t,size,dep,r])=>profile(t,size,dep,[dorsal[0]*(.45+.55*r),dorsal[1]*r,dorsal[2]*r])),10,k);
        bands([[.787,.07,.03,.77],[.82,.43,.06,.75],[.925,.52,.075,.65],[.984,.34,.044,.49],[.991,.04,.03,.42]]
          .map(([t,size,dep,n])=>profile(t,size,dep,nail,n*width)),8,k);
      }
    }
    // Sculpted crown settings, wet tresses and pearl drops use the same basis as
    // the body. The lock tips trail the head on the existing four hair joints.
    const H1=H*.001,head=[['head',1]],strand=(y)=>{
      const f=(y-28)/112;
      if(f<=0)return head;
      if(f<1)return [['head',1-f],['hr1',f]];
      const r=Math.min(3.999,1+(y-140)/90),j=Math.floor(r);
      return [['hr'+j,1-(r-j)],['hr'+(j+1),r-j]];
    };
    const front=new T.Vector3(0,0,1);
    function thread(coords,width,colour,kind,attach,steps=14,round=5){
      const path=new T.CatmullRomCurve3(coords.map(q=>pos(...q)));
      const rows=[];
      for(let i=0;i<=steps;i++){
        const f=i/steps,c=path.getPoint(f),d=path.getTangent(f);
        const w=d.clone().cross(front).normalize(),n=w.clone().cross(d);
        const r=H1*width*(kind===4?(.14+.86*Math.sin(Math.PI*f)**.58)*(1-.61*f):1);
        const rgb=shade(colour,kind===4?.83+.17*Math.sin(f*16+coords[0][0]):1);
        rows.push([c,w.multiplyScalar(r),n.multiplyScalar(kind===4?r*.57:r),
          attach((top-c.y)/H1),rgb,kind]);
      }
      bands(rows,round,1);
    }
    function bead(x,y,z,w,h,d,rgb,kind,bones=head,n=9){
      const rows=[[-1,.015],[-.66,.735],[-.24,.96],[.25,.98],[.76,.67],[1,.02]];
      bands(rows.map(([dy,r])=>[pos(x,y+h*dy,z),new T.Vector3(H1*w*r,0,0),
        new T.Vector3(0,0,H1*d*r),bones,shade(rgb,1-.16*dy),kind]),n,-1);
    }
    const pearl=[.81,.861,.83],frost=[.473,.469,.481],ice=[.752,.77,.81];
    const cy=king?46:19,czTop=king?59:55;
    bead(0,cy,czTop,king?7.7:5.6,king?10.6:7,2.4,pale,2);
    bead(0,cy,czTop+1.7,king?6.6:4.6,king?9.3:5.8,3.6,aqua,3);
    for(const [,k] of sides){
      if(!king){
        thread([[k*34,85,29],[k*39,95,23],[k*39.4,101,23]],.6,metal,2,()=>head,5);
        bead(k*39,96,24,1.25,1.28,1.46,pale,2);
        bead(k*39.1,102,23,1.95,4.1,2,pearl,3);
        bead(k*39.6,108,23,1,1.1,1,aqua,3);
        thread([[k*3,20,54],[k*16,21,49],[k*29,26,40],[k*40,35,29]],.75,pale,2,()=>head);
        for(let j=1;j<=6;j++){
          const x=5+j*4.45;
          bead(k*x,21+10*(x/36)**2,56-.016*x*x,1.18,1.42,1.12,pearl,3);
        }
        // A pendant hangs under the moon-scale setting.
        thread([[k*1,23,55],[k*.9,30,56],[0,39,56]],.43,pale,2,()=>head,6);
        if(k>0)bead(0,39,56,1.69,2.77,1.35,pearl,3);
      }else{
        bead(k*18,47,51,3.2,3.7,2.5,metal,2);
        bead(k*18,47,53,2.5,2.7,1.55,aqua,3);

        // Beard strands follow the jaw and sternum.
        for(let j=0;j<6;j++){
          const x=j*3.75+1.31;
          thread([[k*(x+2),109,62-x*.36],[k*(x+4),129,71-x*.4],
            [k*(x+1),149,78-x*.28],[k*(x*1.13),163,82-x*.25],
            [k*(x*.62+4),189-x*.79,85-x*.23],[k*(x*.6-1),203-x*.78,84-x*.18]],
            j%3===0?.88:.67,j%2?ice:frost,4,y=>{
              const r=smooth(122,198,y);return [['head',1-r],['chest',r]];
            },12);
        }
      }
      for(let j=0;j<8;j++){
        const v=(j+1)*.125,dx=Math.sin(j*1.37+k)*3.2,tall=241+37*v+4*dx;
        const locks=king?
          [[k*(33+dx),65,27],[k*(44+dx),82,24+dx],[k*(53+dx),102,13+dx],
           [k*(58+13*v),130,13-dx],[k*(70+dx),164,-12-12*v],
           [k*(68+dx),202,-37],[k*(54+dx),225,-51],[k*(51+dx),tall,-65]]:
          [[k*(16+4*v),13,39],[k*(36+dx*.5),39,38],[k*(37.5+dx),57,31+dx],
           [k*(34+4*v+dx),77,29+dx],[k*(43+dx),105,9+dx],[k*(45+dx),133,1-14*v],
           [k*(56+dx),175,-33-12*v],[k*(54+dx),212,-53],[k*(47+dx),tall,-62]];
        if(j<3&&!king)locks.splice(5,4,[k*(39+dx),127,11+dx],[k*(47+dx),140,16+dx],[k*(51+dx),163+dx,24+dx]);
        thread(locks,j%3===0?1.35:.73,j%3===1?frost:ice,4,strand,32,5);
      }
    }

    const add=new T.BufferGeometry();
    add.setAttribute('position',new T.Float32BufferAttribute(p,3));add.setIndex(faces);add.computeVertexNormals();
    function append(key,values,columns,Type=Float32Array){
      const base=geo.getAttribute(key),start=P.count*columns,attr=new Type(start+values.length);
      if(base)attr.set(base.array);
      attr.set(values,start);
      geo.setAttribute(key,new T.BufferAttribute(attr,columns));
    }
    append('position',p,3);append('normal',add.attributes.normal.array,3);append('uv',uv,2);
    append('skinIndex',skin,4,Uint16Array);append('skinWeight',weights,4);append('castDetail',colour,4);
    for(const i of faces)ix.push(i+P.count);
    geo.setIndex(ix);geo.computeBoundingSphere();add.dispose();
    return {handAxes,digits};
  }
  function rig(root,opt){ init(); opt=opt||{}; faceT(opt.face); root.updateMatrixWorld(true);   /* 表情貼圖一開始就下載（第一次畫到臉之前要載好，否則那塊會是黑的） */ let src=null; root.traverse(o=>{ if(o.isMesh&&!src) src=o; }); if(!src) return null;
    const geo=src.geometry.clone(); geo.applyMatrix4(new T.Matrix4().copy(root.matrixWorld).invert().multiply(src.matrixWorld)); geo.computeBoundingBox();
    const bb=geo.boundingBox, H=bb.max.y-bb.min.y, top=bb.max.y, Y=f=>top-f*H, Wd=(bb.max.x-bb.min.x)/2, cx=(bb.max.x+bb.min.x)/2, cz=(bb.max.z+bb.min.z)/2;
    if(geo.index){ const I=geo.index.array, P0=geo.attributes.position, a1=new T.Vector3(), b1=new T.Vector3(), c1=new T.Vector3(), keep=[];   /* 清掉生成工具留下的異常拉長薄面（滄淵手到尾巴的那條細線） */
      for(let k=0;k<I.length;k+=3){ a1.fromBufferAttribute(P0,I[k]); b1.fromBufferAttribute(P0,I[k+1]); c1.fromBufferAttribute(P0,I[k+2]); if(Math.max(a1.distanceTo(b1),b1.distanceTo(c1),c1.distanceTo(a1))>H*.12) continue; keep.push(I[k],I[k+1],I[k+2]); } geo.setIndex(keep); }
    // 骨頭（位置用設定圖的身體比例）
    const B={}, mk=(n,p,x,f,z)=>{ const b=new T.Bone(); b.name=n; b.userData.w=new T.Vector3(cx+x*Wd,Y(f),cz+(z||0)); B[n]=b; if(p) B[p].add(b); return b; };
    mk('root',null,0,.36); mk('hips','root',0,.36); mk('spine','hips',0,.29); mk('chest','spine',0,.21); mk('neck','chest',0,.155); mk('head','neck',0,.125);
    // Joint centres from the narrow wrist and elbow cross sections of each mesh.
    const king=!!opt.king;
    for(const [s,k] of [['L',-1],['R',1]]){
      const arm=(n,parent,x,y,z)=>mk(n+s,parent,k*x*H*.001/Wd,y*.001,z*H*.001);
      arm('sh','chest',40,151,0);
      arm('up','sh'+s,...(king?[101,177,-1]:[73,170,-10]));
      arm('fo','up'+s,...(king?[141,250,2]:[137,254,-7]));
      arm('ha','fo'+s,...(king?[191,310,4]:[184,308,-2]));
      for(let j=0;j<5;j++){mk('kn'+s+j,'ha'+s,0,.3);mk('ip'+s+j,'kn'+s+j,0,.3);}
    }
    let pr='hips'; ['t1','t2','t3','t4','t5','t6'].forEach((n,i)=>{ mk(n,pr,0,.44+i*.085); pr=n; }); mk('fin','t6',0,.94);
    mk('hr1','head',0,.14,-.07); mk('hr2','hr1',0,.24,-.08); mk('hr3','hr2',0,.33,-.07); mk('hr4','hr3',0,.42,-.06);
    // Pelvic fins and the two fork tips feather independently. Use bones
    // here so shadow, reflection and colour passes see the same moving edges.
    for(const [side,k] of [['L',-1],['R',1]]){
      mk('fan'+side,'t1',k*.045*H/Wd,.467,.008*H);
      mk('fluke'+side,'fin',k*.071*H/Wd,.869,-.022*H);
    }
    const list=Object.values(B);
    // Weight only the original mesh first, then append the reconstructed hands.
    // Every duplicate on a UV seam receives exactly the same blend.
    const P=geo.attributes.position, n=P.count, si=new Uint16Array(n*4), sw=new Float32Array(n*4), idx=n2=>list.indexOf(B[n2]);
    const ramp=(l,h,v)=>{const r=Math.max(0,Math.min(1,(v-l)/(h-l)));return r*r*(3-2*r);};
    const chain=['head','neck','chest','spine','hips','t1','t2','t3','t4','t5','t6','fin'];
    const ys=chain.map(b=>B[b].userData.w.y),indices=chain.map(idx);
    const uv=geo.attributes.uv;
    for(let i=0;i<n;i++){
      const vy=P.getY(i),dx=(P.getX(i)-cx)/H,ax=Math.abs(dx),z=(P.getZ(i)-cz)/H,f=(top-vy)/H;
      let c=0;
      while(c<chain.length-2&&vy<ys[c+1])c++;
      const w=Math.max(0,Math.min(1,(ys[c]-vy)/(ys[c]-ys[c+1])));
      let a=indices[c],b=indices[c+1],t=w;
      const side=dx<0?'L':'R';
      if(uv&&uv.getY(i)>.744){
        if(f<.39){
          // The armour stays with the chest, not with hair or upper arms.
          si[4*i]=c===0?b:a;si[4*i+1]=b;sw[4*i]=1-t;sw[4*i+1]=t;
          continue;
        }
        if(uv.getX(i)<.445){
          const pelvic=f<.69;
          const bend=pelvic ? ramp(.80,.96,uv.getY(i))*.88 :
            ramp(.846,.988,f)*ramp(.024,.098,ax);
          si[4*i]=a;si[4*i+1]=b;si[4*i+2]=idx((pelvic?'fan':'fluke')+side);
          sw[4*i]=(1-bend)*(1-t);sw[4*i+1]=(1-bend)*t;sw[4*i+2]=bend;
          continue;
        }
      }
      const cut=king?.069+.046*ramp(.197,.29,f):.051+.039*ramp(.19,.272,f);
      const arm=ramp(cut,cut+.030,ax)*ramp(.131,.19,f)*(1-ramp(.365,.44,f))*
        ramp(king?-.048:-.046,king?-.023:-.027,z);
      if(arm<1&&z<-.013&&f>.12&&f<.44){
        const hair=ramp(.012,.048,-z)*ramp(.12,.155,f)*(1-ramp(.343,.445,f));
        if(hair>.01){
          const k=Math.min(2.999,Math.max(0,(f-.14)/.09)), q=Math.floor(k);
          // Back tresses blend progressively back into the torso at the ends.
          if(arm<.01){
            si[4*i+2]=idx('hr'+(q+1));si[4*i+3]=idx('hr'+(q+2));
            sw[4*i+2]=hair*(1-k+q);sw[4*i+3]=hair*(k-q);
            si[4*i]=a;si[4*i+1]=b;sw[4*i]=(1-hair)*(1-t);sw[4*i+1]=(1-hair)*t;
            continue;
          }
        }
      }
      si[4*i]=a;si[4*i+1]=b;sw[4*i]=(1-arm)*(1-t);sw[4*i+1]=(1-arm)*t;
      if(arm>0){
        const e=king?.141:.137,u=king?.25:.254;
        const dist=(ax-e)*.595+(f-u)*.804;
        const bend=ramp(-.025,.026,dist);
        si[4*i+2]=idx('up'+side);si[4*i+3]=idx('fo'+side);
        sw[4*i+2]=arm*(1-bend);sw[4*i+3]=arm*bend;
      }
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const anatomy=sculpt(geo,king,B,H,top,cx,cz);
    list.forEach(b=>{const parent=b.parent?.isBone?b.parent.userData.w:new T.Vector3();b.position.copy(b.userData.w).sub(parent);});
    const W={cz,figure:new T.Vector4(top,1/H,cx,1/Wd),a:{value:new T.Vector4()},b:{value:new T.Vector4()},face:opt.face,rect:opt.rect?new T.Vector4(...opt.rect):null}, mat=src.material.clone(); mat.skinning=true; faceMat(mat,W);   /* r128 要明確開啟 skinning */
    const sk=new T.SkinnedMesh(geo,mat); sk.frustumCulled=false; src.parent.remove(src); root.add(sk);   // 幾何已轉到根節點座標，蒙皮網格直接掛在根節點下
    sk.add(B.root); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(list));   // 先放好位置再綁定，綁定姿勢才正確
    // 控制
    const st={t:0,blink:0,nextBlink:2,talk:0,smile:0,look:0,lookT:6,wave:0,swim:.34,power:.34,ph:0,hy:0,hp:0,yaw:0,pitch:0,hz:opt.horiz?.()?1:0}, rest={}; list.forEach(b=>rest[b.name]=b.quaternion.clone());
    const q=new T.Quaternion(), e=new T.Euler(), rot=(b,x,y,z)=>{ e.set(x,y,z); q.setFromEuler(e); B[b].quaternion.copy(rest[b]).multiply(q); };
    const voice=actorSpeech(opt.king?'king':'mermaid'),tail=['t1','t2','t3','t4','t5','t6','fin'], hair=['hr1','hr2','hr3','hr4'];
    // Shoulder-to-wrist targets in chest space. Compute the elbow from both
    // bone lengths, then transfer forearm rotation to the hand without shear.
    const V=()=>new T.Vector3();
    const motions=['L','R'].map((s,i)=>{
      const k=i?1:-1,upp=B['up'+s],low=B['fo'+s],hand=B['ha'+s];
      return {k,upp,low,hand,A:upp.userData.w,
        upDir:low.position.clone().normalize(),loDir:hand.position.clone().normalize(),
        lu:low.position.length(),ll:hand.position.length(),...anatomy.handAxes[s]};
    });
    const dir=V(),pole=V(),elbow=V(),target=V(),dest=V(),fwd=V(),upQ=new T.Quaternion(),loQ=upQ.clone(),haQ=upQ.clone(),twist=upQ.clone();
    let speech=0,stream=0,offer=0,inviting=false,gift=0;
    const desired=new T.Quaternion();
    function follow(bone,q,dt){
      const angle=bone.quaternion.angleTo(q);
      if(angle>1e-6)bone.quaternion.slerp(q,Math.min(-Math.expm1(-dt*12),4.65*dt/angle));
    }
    function poseArms(t,dt,ph,power,wave,talking,roar,grief){
      speech+=(talking-speech)*(-Math.expm1(-dt*2.6));
      stream+=(Math.max(0,(power-.59)/.41)-stream)*(-Math.expm1(-dt*3.2));
      offer+=((inviting?1:0)-offer)*(-Math.expm1(-dt*3.4));
      const glide=stream;
      for(const o of motions){
        const {k,A,lu,ll}=o, beat=Math.sin(ph*.58+k*1.52);
        const gesture=Math.max(k>0?gift:0,speech*(k>0?.875+.12*Math.sin(t*1.78):.085+.08*Math.sin(t*.95)))*(1-glide);
        const waveSide=k>0?wave:0;
        const aim=(x,y,z,weight)=>{
          dest.set(cx+k*x*H*.001,top-y*H*.001,cz+z*H*.001);
          target.lerp(dest,weight);
        };
        aim((king?133:105)+11*beat,(king?320:314)-8*beat,19+13*Math.sin(t*.72+k),1);
        aim(king?125:44,king?201:146,king?129:102,gesture);
        aim((king?148:121)+beat*19,(king?237:216)-beat*15,king?130:136,(k>0?Math.max(gift,offer):offer)*gesture);
        aim(198,245,122,roar);
        aim(112,266,119,grief);
        aim((king?185:149)+9*beat,171-4*Math.sin(t*5.7),82,waveSide);
        aim((king?140:111)+beat*25,300,-50+beat*20,glide);
        dir.copy(target).sub(A);
        const d=Math.max(Math.abs(lu-ll)+1e-5,Math.min(dir.length(),(lu+ll)*.988));
        dir.normalize();
        pole.set(k*(.13+gesture*.43),-.94,-1.23+.65*waveSide).addScaledVector(dir,-pole.dot(dir)).normalize();
        const reach=(lu*lu-ll*ll+d*d)/(2*d);
        elbow.copy(dir).multiplyScalar(reach).addScaledVector(pole,Math.sqrt(Math.max(0,lu*lu-reach*reach)));
        upQ.setFromUnitVectors(o.upDir,dest.copy(elbow).normalize());
        fwd.copy(dir).multiplyScalar(d).sub(elbow).normalize();
        loQ.setFromUnitVectors(o.loDir,fwd);
        follow(o.upp,upQ,dt);
        follow(o.low,desired.copy(upQ).invert().multiply(loQ),dt);
        dest.set(k*(.11+.065*beat),-1,.27+.07*beat);
        dest.lerp(target.set(k*(king?-.58:-.82),king?.39:.45,.35),gesture);
        dest.lerp(target.set(k*.27,.32,.78),(k>0?Math.max(gift,offer):offer)*gesture);
        dest.lerp(target.set(k*.37,.13,.72),roar);
        dest.lerp(target.set(k*(.12+.32*Math.sin(t*6)),1,.22),waveSide);
        dest.lerp(target.set(0,-1,-.28),glide).normalize();
        haQ.setFromUnitVectors(o.D,dest);
        twist.setFromAxisAngle(dest,k*(-.2+.27*beat-.52*gesture+1.22*waveSide-.3*glide-.78*offer*gesture));
        follow(o.hand,desired.copy(loQ).invert().multiply(twist).multiply(haQ),dt);
      }
      for(const {k,j,base,tip,axis} of anatomy.digits){
        const open=(k>0?wave:0)*.68+(k>0?.22:.08)*speech+.17*glide;
        const flex=((j===4?.033:.198+j*.076)+.092*Math.sin(ph*.87+j*.78+k)+roar*.31)*(1-open);
        B[base].quaternion.setFromAxisAngle(axis,-k*flex);
        B[tip].quaternion.setFromAxisAngle(axis,-k*flex*1.34);
      }
    }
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
      for(const side of ['L','R']){
        const k=side==='L'?-1:1;
        // Drag peaks at a reversal, with a small asymmetry when steering.
        const yawBias=.27*k*st.yaw;
        const fan=Math.sin(ph-1.36+k*.23);
        rot('fan'+side,.048*fan,k*(.081+.14*fan+yawBias),k*(.035+.052*fan-.088*sw2));
        rot('fluke'+side,-.45*A*Math.cos(ph-4.57),k*(.87*A*Math.sin(ph-5.49)+yawBias),k*.055*Math.sin(ph-5.18));
      }
      rot('hips',Math.sin(ph+1.2)*A*.24,.039*Math.cos(ph*.5),.016*Math.sin(ph));
      rot('spine',Math.sin(ph+1.6)*A*.16-.11*st.hz,st.yaw*.14+.04*Math.sin(t*.4),-.018*Math.cos(ph*.5));
      rot('chest',breath*.024-.13*st.hz-.055*rr,.045*Math.sin(ph*.5+.7),0);
      const eye=(1-Math.min(1,Math.abs(st.yaw)*3))*(1-tk*.85);
      rot('neck',st.pitch*.4-.26*st.hz,Math.sin(t*.37)*.065*eye+st.yaw*.4,0);
      rot('head',.035*Math.sin(t*.92)+st.pitch*.6-.48*st.hz+.11*sd-.16*rr+tk*.03*Math.sin(t*4.1),Math.sin(t*.29)*.08*eye+st.yaw*.46+lk*.08,Math.sin(t*.64)*.03);
      hair.forEach((nm,i)=>rot(nm,.036+Math.sin(ph*.68-1.5-i*.65)*.038*(i+1)-st.pitch*.12,Math.sin(t*.7-i*.5)*.067-st.yaw*.075,Math.sin(ph*.48-i*.6)*.04));
      st.wave=Math.max(0,st.wave-dt); const wv=st.wave>0?Math.min(1,Math.min(st.wave,2.4-st.wave)*2.5):0;
      poseArms(t,dt,ph,sw2,wv,tk,rr,sd);
    };
    const clock=actorClock(sk,tick);
    return {head:(y,p)=>{ st.hy=y; st.hp=p; },...clock,mesh:sk,bones:B,offerScale:v=>{gift=v;},talk:(s,line)=>{
      inviting=!!line&&/回家|那晚|燈|看見|你|妳|爸爸|父親|原諒/.test(line);
      voice.start(s||2.5,line);
    },smile:s=>{ st.smile=Math.max(st.smile,s||3); },wave:()=>{ st.wave=2.4; },look:()=>{ st.look=1.6; },roar:s=>{ st.roar=s||1.5; },sad:s=>{ st.sad=s||3; },swim:k=>{ st.swim=k; }}; }
  const KING={face:'king_face.jpg',rect:[.1656,.0633,.1999,.1164],relax:-.25,bend:.25,king:1};   /* 滄淵的表情貼圖與臉的位置 */
  // The hall asks for an ordinary Mesh. Pose the repaired fingers, hair
  // and tail once and bake the drawn vertices only. Do not start a clock
  // on the exhibit or leave a skeleton registered on the game scene.
  const displays=new WeakMap();
  function exhibit(root,king){
    init();
    const source=root.children.find(o=>o.isMesh);
    if(!source)return;
    const map=source.material.map;
    let ready=map&&displays.get(map);
    if(!ready){
      const dummy=new T.Group();
      dummy.add(new T.Mesh(source.geometry,source.material));
      const ctl=rig(dummy,king?KING:{});
      ctl.swim(.12);ctl.advance(.38);
      const sk=ctl.mesh,g=sk.geometry;
      const {position:p,normal:n,skinIndex:si,skinWeight:sw,uv,castDetail}=g.attributes;
      const mats=sk.skeleton.boneMatrices;
      // Rig is bound in normalised display coordinates. Interpolate its
      // rigid transforms for normals too, keeping the smooth UV seam.
      const remap=new Int32Array(p.count).fill(-1);
      const indices=g.index.array.slice();
      let size=0;
      for(let i=0;i<indices.length;i++){
        const k=indices[i];
        if(remap[k]<0)remap[k]=size++;
        indices[i]=remap[k];
      }
      const baked=new T.BufferGeometry();
      baked.setIndex(new T.BufferAttribute(indices,1));
      const pos=new Float32Array(size*3),norm=new Float32Array(size*3);
      const st=new Float32Array(size*2),detail=new Float32Array(size*4);
      for(let i=0;i<remap.length;i++){
        const j=remap[i];
        if(j<0)continue;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=n.getX(i),b=n.getY(i),c=n.getZ(i);
        st[j*2]=uv.getX(i);st[j*2+1]=uv.getY(i);
        for(let l=0;l<4;l++){
          const k=i*4+l,w=sw.array[k];
          detail[j*4+l]=castDetail.array[k];
          if(!w)continue;
          const m=16*si.array[k];
          for(let row=0;row<3;row++){
            const q=m+row,xx=mats[q],yy=mats[q+4],zz=mats[q+8];
            pos[j*3+row]+=w*(xx*x+yy*y+zz*z+mats[q+12]);
            norm[j*3+row]+=w*(xx*a+yy*b+zz*c);
          }
        }
      }
      baked.setAttribute('position',new T.BufferAttribute(pos,3));
      baked.setAttribute('normal',new T.BufferAttribute(norm,3));
      baked.setAttribute('uv',new T.BufferAttribute(st,2));
      baked.setAttribute('castDetail',new T.BufferAttribute(detail,4));
      baked.normalizeNormals();baked.computeBoundingBox();baked.computeBoundingSphere();
      ready={geometry:baked,compile:sk.material.onBeforeCompile,key:sk.material.customProgramCacheKey};
      if(map)displays.set(map,ready);
      sk.skeleton.dispose?.();
      g.dispose();sk.material.dispose();
    }
    source.geometry.dispose();
    source.geometry=ready.geometry.clone();
    source.material.skinning=false;
    source.material.onBeforeCompile=ready.compile;
    source.material.customProgramCacheKey=ready.key;
    source.material.needsUpdate=true;
  }
  return {rig,exhibit,faceReady:king=>faceFlags[king?KING.face:'mer_face2.jpg']?.value===1,king:(root,o)=>rig(root,Object.assign({},KING,o||{}))};
})();
