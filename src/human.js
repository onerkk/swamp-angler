/* ===== 人形角色（林秋月／女鬼）的骨架與表情 =====
   骨架：臀→腰→胸→頸→頭；左右肩→上臂→前臂→手（寬袖跟著手臂垂掛）；左右大腿→小腿（長裙跟著擺）；長髮 4 節
   表情：活人臉、女鬼臉兩套，各 6 種（平常／閉眼／說話／圓口或尖叫／微笑或詭笑／含淚或哀傷）
   動作：站立呼吸、眨眼、說話、轉頭（可轉到 180 度：反頭）、頭歪、伸手抓、頭髮垂臉、抖動抽搐、僵硬爬行姿勢
   用法：window.__HUMAN.rig(模型根節點,{ghost:true}) → 控制器 */
window.__HUMAN=(()=>{ let T=null, RECT=null; const init=()=>{ if(!T){ T=window.THREE; RECT=new T.Vector4(.1317,.0442,.1695,.1220); } };   // 臉在模型貼圖上的位置
  const tex={}; const faceT=f=>{ init(); if(!tex[f]){ const t=new T.TextureLoader().load(f); t.encoding=T.sRGBEncoding; t.anisotropy=8; tex[f]=t; } return tex[f]; };
  function faceMat(mat,U){ mat.onBeforeCompile=sh=>{ sh.uniforms.tA=U.tA; sh.uniforms.tB=U.tB; sh.uniforms.uMix=U.mix; sh.uniforms.uRect={value:U.rect||RECT}; sh.uniforms.uW1=U.w1; sh.uniforms.uW2=U.w2; sh.uniforms.uPale=U.pale; sh.uniforms.uVeil=U.veil;
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\nuniform sampler2D tA,tB; uniform float uMix,uPale,uVeil; uniform vec4 uRect,uW1,uW2;\nvec3 cellOf(sampler2D t,int i,vec2 f){ float cx=float(i-3*(i/3)), cy=float(i/3); return sRGBToLinear(texture2D(t,vec2((cx+f.x)/3.,1.-(cy+f.y)/2.))).rgb; }\nvec3 faceOf(sampler2D t,vec2 f){ float lips=smoothstep(.46,.62,f.y); vec3 face=mix(cellOf(t,0,f),cellOf(t,5,f),uW2.x); face=mix(face,cellOf(t,4,f),uW1.w); face=mix(face,cellOf(t,1,f),uW1.x*(1.-lips)); face=mix(face,cellOf(t,2,f),uW1.y*lips); return mix(face,cellOf(t,3,f),uW1.z); }')
      .replace('#include <map_fragment>',`#include <map_fragment>
  { vec2 f=(vUv-uRect.xy)/(uRect.zw-uRect.xy); if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){ float m=smoothstep(0.,.2,f.x)*(1.-smoothstep(.8,1.,f.x))*smoothstep(0.,.14,f.y)*(1.-smoothstep(.86,1.,f.y));
      vec3 c=mix(faceOf(tA,f),faceOf(tB,f),uMix); diffuseColor.rgb=mix(diffuseColor.rgb,c,m*.96); } }
  { vec2 f=(vUv-uRect.xy)/(uRect.zw-uRect.xy); if(uVeil>0.&&f.x>-.15&&f.x<1.15&&f.y>-.3&&f.y<1.25){   /* 貞子：濕黑長髮一縷一縷垂在臉前，縫隙間隱約看到眼睛 */
      float s=fract(f.x*17.+sin(f.y*4.+f.x*9.)*.45+sin(f.x*41.)*.08); float sid=floor(f.x*17.+sin(f.y*4.+f.x*9.)*.45); float pick=step(.62,fract(sin(sid*12.9898)*43758.5)); float gap=pick*smoothstep(.7,.82,s)*smoothstep(.99,.88,s)*smoothstep(.2,.42,f.y)*smoothstep(.75,.55,f.y);   /* 只有少數幾縷之間有縫，剛好露出一點眼睛 */
      float edge=smoothstep(-.15,.05,f.x)*smoothstep(1.15,.95,f.x)*smoothstep(-.3,-.05,f.y)*smoothstep(1.22,1.05,f.y+.25*fract(sin(sid*3.3)*77.1));   /* 每一縷髮尾長短不一 */
      vec3 hairC=vec3(.02,.018,.022)*(.8+.4*fract(sin(sid*7.1)*913.7))+vec3(.015)*smoothstep(.4,.5,s)*smoothstep(.6,.5,s);
      diffuseColor.rgb=mix(diffuseColor.rgb,hairC,uVeil*edge*(1.-gap*.85)); } }
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*vec3(.86,.9,.95),uPale);   /* 變成女鬼：全身失去血色、偏青灰 */`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  #ifdef USE_EMISSIVEMAP
  { vec2 f=(vUv-uRect.xy)/(uRect.zw-uRect.xy); if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){ float m=smoothstep(0.,.2,f.x)*(1.-smoothstep(.8,1.,f.x))*smoothstep(0.,.14,f.y)*(1.-smoothstep(.86,1.,f.y));
      totalEmissiveRadiance=mix(totalEmissiveRadiance,mix(faceOf(tA,f),faceOf(tB,f),uMix)*emissive,m*.96); } }
  { vec2 f=(vUv-uRect.xy)/(uRect.zw-uRect.xy); if(uVeil>0.&&f.x>-.15&&f.x<1.15&&f.y>-.3&&f.y<1.25) totalEmissiveRadiance*=1.-uVeil*.85; }   /* 發光圖也換成表情臉，否則烘焙的臉會從發光層透出來 */
  #endif`); };
    mat.customProgramCacheKey=()=>'humanFace'+(U.key||''); mat.needsUpdate=true; }
  // 手記的父女。以實際 GLB 身高為單位，在手肘以下接上有腕骨、掌弓、指節的立體模型。
  // 同一套截面網格用於袖口、髮帶與斗笠，合併同一關節上的小零件，避免每根手指各出一次圖。
  function sections(){
    const p=[],c=[],idx=[];
    function grid(n,m,point,wrap=true){
      const off=p.length/3;
      for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
        const [x,y,z,col,b=1]=point(i/(wrap?n:n-1),j/m,i,j);
        p.push(x,y,z);c.push(col.r*b,col.g*b,col.b*b);
        if(j===m||(!wrap&&i===n-1))continue;
        const a=off+j*n+i,d=off+j*n+(i+1)%n;
        idx.push(a,d,a+n,d,d+n,a+n);
      }
    }
    function ring(rows,col,n=12){
      grid(n,rows.length-1,(u,v,i,j)=>{
        const [x,y,z,rx,rz,angle=0,b=1]=rows[j],w=u*Math.PI*2,dx=Math.cos(w)*rx;
        return [x+Math.cos(angle)*dx,y+Math.sin(angle)*dx,z+Math.sin(w)*rz,col,b];
      });
    }
    function tube(path,col,n=6){
      const V=T.Vector3,axis=new V(),e1=new V(),e2=new V(),m=path.length-1;
      grid(n,m,(u,v,i,j)=>{
        if(!i){
          axis.fromArray(path[Math.min(m,j+1)]).sub(new V().fromArray(path[Math.max(0,j-1)])).normalize();
          e1.set(0,0,1);if(Math.abs(axis.z)>.97)e1.set(0,1,0);
          e1.cross(axis).normalize();e2.crossVectors(axis,e1);
        }
        const [x,y,z,r]=path[j],q=2*Math.PI*u,a=r*Math.cos(q),b=r*Math.sin(q);
        return [x+a*e1.x+b*e2.x,y+a*e1.y+b*e2.y,z+a*e1.z+b*e2.z,col];
      });
    }
    function bake(bone,scale,closed,rough=.7){
      const g=new T.BufferGeometry(),make=v=>new T.Float32BufferAttribute(v,3);
      g.setAttribute('position',make(p));g.setAttribute('color',make(c));g.setIndex(idx);g.computeVertexNormals();
      if(closed){
        const q=new T.BufferGeometry();q.setIndex(idx);q.setAttribute('position',make(closed.p));q.computeVertexNormals();
        g.morphAttributes.position=[q.attributes.position];g.morphAttributes.normal=[q.attributes.normal];
      }
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:rough,side:T.DoubleSide,
        morphTargets:!!closed,morphNormals:!!closed});
      const mesh=new T.Mesh(g,mat);mesh.scale.setScalar(scale);mesh.frustumCulled=false;
      bone.add(mesh);return mesh;
    }
    return {p,grid,ring,tube,bake};
  }
  const color=n=>new T.Color(n).convertSRGBToLinear();
  // 四指依指長展開，握拳時分別繞掌指、近端及遠端指節捲起。拇指由虎口包向掌心。
  function sculptHand(k,closed,skin){
    const g=sections();
    g.ring([
      [0,.017,0,.006,.009,0,.68],[0,.006,0,.012,.018,0,.93],
      [0,-.003,0,.0121,.0174],[0,-.014,0,.0125,.0205],
      [-k*.001,-.03,.0007,.0123,.025],[0,-.042,-.001,.0115,.0255],
      [0,-.049,.001,.0082,.0236,0,.94],[0,-.052,.002,.002,.019,0,.73]
    ],skin,16);
    const lens=[.042,.05,.055,.05],rad=[.005,.0058,.006,.0058];
    const nail=skin.clone().lerp(color(0xffddc6),.27);
    for(let f=0;f<4;f++){
      const rows=[],r=rad[f],l=lens[f],base=(f-1.5)*.012,dip=.125*(3-f);
      let x=0,y=-.044+.004*(f===0),z=base;
      const angles=closed?[.38,1.05,1.63,2.35,2.86,3.13]:[.1,.15+dip*.3,.22+dip*.5,.29+dip,.38+dip,.39+dip];
      const widths=[.91,1,.93,1,.84,.79,.44];
      for(let j=0;j<=6;j++){
        const a=angles[Math.min(j,5)];
        rows.push([x,y,z,r*widths[j],r*widths[j]*.96,-k*a,j===2?.86:j===4?.9:1]);
        if(j===6)break;
        const h=l*[.17,.23,.16,.19,.19,.06][j];
        x-=k*Math.sin(a)*h;y-=Math.cos(a)*h;z+=(f-1.5)*h*(closed?.006:.04);
      }
      const a=angles[5];
      rows.push([x-k*Math.sin(a)*r*.18,y-Math.cos(a)*r*.18,z,.0001,.0001,-k*a]);
      g.ring(rows,skin,9);
      g.grid(5,3,(u,v)=>{
        const dl=r*(.12+v*1.64),arc=Math.sin(Math.PI*u),h=r*(.62+.23*arc);
        return [x+k*(Math.sin(a)*dl+Math.cos(a)*h),y+Math.cos(a)*dl-Math.sin(a)*h,
          z+(u-.5)*1.22*r,nail];
      },false);
    }
    const x=closed?.030:.018;
    g.ring([[0,-.009,.011,.004,.004],[-k*.005,-.018,.017,.0095,.008],
      [-k*.011,-.028,.022,.009,.0084],[-k*x*.66,-.038,.025,.0075,.007,-.24*k],
      [-k*x*.9,-.049,closed?.021:.031,.0066,.0068,-.47*k],
      [-k*x,-.058,closed?.014:.033,.006,.006,-.07*k],[-k*x,-.062,closed?.011:.033,.0002,.0002]],skin,10);
    return g;
  }
  function familyLimbs(sk,B,H,child){
    const hands={},skin=color(child?0xe7b49c:0xbc7d60);
    const vec=()=>new T.Vector3(),q=()=>new T.Quaternion(),down=new T.Vector3(0,-1,0);
    for(const [s,k] of [['L',-1],['R',1]]){
      const up=B['up'+s],fo=B['fo'+s],ha=B['ha'+s],L=fo.position.length(),M=ha.position.length();
      const wristRatio=child?.9:1,arm=sections(),h=M/H,r=child?.019:.026;
      arm.ring([[-.001*k,.020,0,.0002,.0002,0,.76],[0,.017,0,r*.58,r*.58],[0,.012,0,r*.88,r*.9],
        [0,.003,0,r*1.02,r*1.01],[0,-.016,0,r*1.045,r],[0,-.041,0,r*.96,r*.98],
        [0,-.067,0,r*.76,r*.88],[0,-h*.8,0,.013*wristRatio,.018*wristRatio],
        [0,-h*.96,0,.012*wristRatio,.017*wristRatio],[0,-h-.006,0,.011*wristRatio,.015*wristRatio],
        [0,-h-.01,0,.005,.008]],skin,16);
      const fore=arm.bake(fo,H);fore.name='forearm_'+s;
      fore.quaternion.setFromUnitVectors(down,ha.position.clone().normalize());
      const palm=sculptHand(k,false,skin).bake(ha,H*wristRatio,sculptHand(k,true,skin));
      palm.name='hand_'+s;
      const anchor=new T.Object3D();anchor.name='grip_'+s;anchor.position.set(-k*.019,-.051,0);palm.add(anchor);
      for(const m of [fore,palm]){
        m.material.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 vArm;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm=position;');
          shader.fragmentShader='varying vec3 vArm;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            {
              float m=sin(vArm.z*370.+vArm.x*135.+sin(vArm.y*93.))*sin(vArm.y*222.-vArm.z*70.);
              float mottled=sin(vArm.x*117.+vArm.z*249.+vArm.y*101.)*m;
              diffuseColor.rgb*=vec3(1.,.95,.92)*(.94+m*.043+mottled*.068);
            }`);
        };
        m.material.customProgramCacheKey=()=>'hands-v1';
      }
      const a=vec(),d=vec(),elbow=vec(),bend=vec(),goal=vec(),offset=vec(),qb=q(),inv=q();
      const p=fo.position.clone().normalize(),w=ha.position.clone().normalize();
      function aim(b,rest,v){
        b.parent.getWorldQuaternion(inv).invert();
        b.quaternion.setFromUnitVectors(rest,v.normalize().applyQuaternion(inv));
      }
      // 在角色座標中做兩節骨 IK。由肘部朝後的極向量選擇彎曲平面，保持骨長不縮放。
      hands[s]={anchor,pose(x,y,z,orientation,grasp,contact){
        const scale=sk.getWorldScale(offset).y;
        sk.getWorldQuaternion(qb);
        if(contact){
          goal.copy(contact).sub(offset.set(-k*.011,-.046,0).multiplyScalar(scale*H*wristRatio)
            .applyQuaternion(orientation).applyQuaternion(qb));
        }else{
          goal.copy(B.hips.userData.w).add(offset.set(x,.5-y,z).multiplyScalar(H));
          sk.localToWorld(goal);
        }
        up.getWorldPosition(a);
        d.subVectors(goal,a);
        const l=L*scale,m=M*scale,lim=l+m;
        // 接近完全伸直時漸緩，避免肘部餘弦解在直線附近突然彈跳。
        const reach=contact?d.length():Math.min(d.length(),lim*.92)+lim*.067*(-Math.expm1(-Math.max(0,d.length()/lim-.92)/.067));
        const r=Math.min(lim-.0001,Math.max(Math.abs(l-m)+.0001,reach));
        d.normalize();
        bend.set(contact?(child?-k*.68:-k*.16):k*.35,contact?-.97:-.42,-1).applyQuaternion(qb);
        bend.addScaledVector(d,-bend.dot(d)).normalize();
        const u=(l*l-m*m+r*r)/(2*r);
        elbow.copy(d).multiplyScalar(u).addScaledVector(bend,Math.sqrt(Math.max(0,l*l-u*u)));
        goal.copy(d).multiplyScalar(r).sub(elbow);
        aim(up,p,elbow);aim(fo,w,goal);
        ha.quaternion.copy(fo.getWorldQuaternion(inv).invert()).multiply(qb).multiply(orientation);
        palm.morphTargetInfluences[0]=grasp;
      }};
    }
    const dir=q(),e=new T.Euler(),anchor=vec(),axis=vec(),world=q();
    function move(st){
      for(const [s,k] of [['L',-1],['R',1]]){
        const phase=st.stroke*k,drive=k*Math.cos(phase),pull=Math.sin(phase);
        const swing=Math.sin(st.wph)*st.walk*k;
        if(st.row){
          hands[s].pose(k*(.145+drive*.026),.333+.122*pull,.156+.075*drive,
            dir.setFromEuler(e.set(.65+.16*pull,Math.PI*.5,.68*Math.sin(st.stroke),'ZXY')),1);
        }else{
          const breath=.006*Math.sin(st.t*1.28+k*.62);
          hands[s].pose(k*((child?.183:.172)+breath),child?.443:.478,
            .043+breath*1.6+swing*.041,dir.setFromEuler(e.set(-.1-swing*.15,-k*.21,k*.04)),.1+breath*4);
        }
      }
    }
    function grip(s,target){return hands[s].anchor.getWorldPosition(target);}
    function carry(lamp,t,side='R'){
      const k=side==='R'?1:-1;
      const swing=Math.sin(2.75*t+.19*Math.sin(t*1.4))*.075;
      const y=.443+.005*Math.sin(t*3);
      hands[side].pose(k*.184,y,.055+swing*.22,dir.setFromEuler(e.set(-.05,.92*k,.16*k,'YXZ')),1);
      grip(side,anchor);sk.getWorldQuaternion(world);
      lamp.quaternion.copy(world).multiply(dir.setFromEuler(e.set(swing, k*(.92-Math.PI/2),.05*Math.sin(t*2.4),'YXZ')));
      lamp.position.copy(anchor).sub(axis.set(-.004,.141,-.004).applyQuaternion(lamp.quaternion));
      sk.updateMatrixWorld(true);sk.skeleton.update();
    }
    function clasp(contact,side,roll){
      hands[side].pose(0,0,0,dir.setFromEuler(e.set(child?.12:-.12,child?.19:-.12,roll,'YXZ')),child?.54:.73,contact);
      sk.updateMatrixWorld(true);sk.skeleton.update();
    }
    return {move,grip,carry,clasp};
  }
  // 一個世界座標握點，兩人共用。腳步頻率不同，兩隻手仍維持接觸。
  function join(father,daughter,t){
    if(!father?.clasp||!daughter?.clasp)return;
    const a=father.mesh.getWorldPosition(new T.Vector3()),b=daughter.mesh.getWorldPosition(new T.Vector3());
    const pace=Math.min(1,Math.max(0,(t-9.5)*1.4)),swing=pace*Math.sin((t-9.5)*3.5);
    const hand=a.lerp(b,.482);
    hand.y+=.061+.009*Math.sin(t*1.36)+.009*swing;
    hand.z-=.045+.035*swing;
    father.clasp(hand,'R',.04);
    daughter.clasp(hand,'L',-1.12);
  }
  // 近景配件從掃描件的局部座標長出，跟著父親胸口、孩子髮際及腰身，不黏在鏡頭上。
  function wardrobe(B,H,child){
    let seed=child?183:59;
    const rnd=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
    const tau=Math.PI*2,loop=(n,f)=>Array.from({length:n+1},(_,j)=>f(tau*j/n,j/n));
    const straw=color(0xc49359),linen=color(0xefe2cc),cord=color(0x704829);
    const top=sections(),silver=color(0xb4b0a6),dark=color(0x463c3c);
    // 頭髮輪廓以多束不同長度的細股收邊，髮夾與前一鏡留在椅上的白花呼應。
    for(let i=0;i<(child?49:52);i++){
      const a=(rnd()-.5)*3.72,p=i%2?1:-1,w=rnd();
      const hair=child?dark.clone().multiplyScalar(.32+w*.9):silver.clone().multiplyScalar(.28+w*.78);
      const depth=child?.145+rnd()*.019:.106+rnd()*.009;
      top.tube(loop(8,(b,u)=>{
        const f=.02+u*(depth-.02),k=a+p*(.08*Math.sin(u*3.4)+.018*Math.cos(u*5));
        const r=child?.055+.019*Math.pow(u,.55):.055*Math.sqrt(Math.max(0,1-((f-.06)/.064)**2));
        const z=child?.007:.040;
        return [Math.sin(k)*r,(child?.158:.13)-f,z-(child?0:.046)-Math.cos(k)*r*1.05,
          (.00012+.00029*Math.sin(u*Math.PI))*(.7+w*.6)];
      }),hair,4);
    }
    if(child){
      const pearl=color(0xfff0d0),gold=color(0xc3975a);
      for(let i=0;i<5;i++){
        const angle=tau*i/5;
        top.grid(9,7,(u,v)=>{
          const f=v*.017,r=.0055*Math.sin(Math.PI*v);
          return [.036+f*Math.cos(angle)-Math.sin(angle)*r*Math.cos(tau*u),.067+f*Math.sin(angle)+Math.cos(angle)*r*Math.cos(tau*u),
            -.060+f*.23*Math.cos(angle)+.5*r*Math.sin(tau*u)-.005*v,pearl,.72+.25*v];
        });
      }
      top.ring([[.036,.072,-.064,.0001,.0001],[.036,.067,-.064,.005,.004],[.036,.062,-.064,.0001,.0001]],gold);
    }
    const fringe=top.bake(B.head,H,null,.95);
    fringe.name='hairDetail';fringe.material.flatShading=false;
    fringe.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n reflectedLight.directSpecular*=.008; reflectedLight.indirectSpecular*=.03; totalEmissiveRadiance+=vec3(.021,.022,.025);');
    };
    const wear=sections();
    if(!child){
      // 竹編斗笠的立體帽緣、綁繩、放射狀竹篾與交織的壓線。
      const rib=(angle,r,z)=>[r*Math.cos(angle),.043+r*Math.sin(angle),z+.007*Math.sin(angle)];
      for(let i=0;i<32;i++){
        const a=tau*i/32;
        wear.tube(loop(9,(b,u)=>{
          const r=.01+u*.097;
          return [...rib(a+.013*Math.sin(3*b),r,-.146+.76*r),.00062+.0003*rnd()];
        }),i%3===0?cord:straw,4);
      }
      for(const [r,z,w,tone] of [[.014,-.137,.002,cord],[.072,-.091,.001,straw],[.109,-.061,.0018,cord],[.112,-.056,.0019,straw],[.113,-.053,.0012,cord]]){
        wear.tube(loop(88,a=>[...rib(a,r+.0008*Math.sin(17*a),z),w]),tone);
      }
      for(const side of [-1,1]){
        wear.tube([[side*.067,.13,-.062,.003],[side*.082,.135,-.052,.003],
          [side*.092,.117,-.029,.003],[side*.105,.099,-.016,.003]],cord);
      }
      wear.bake(B.chest,H,null,.8).name='bambooRibs';
    }else{
      // 褪色的青緞腰帶、縫邊和蝴蝶結。流蘇有自己的樞紐，晚半拍擺動。
      const blue=color(0x719a9d),light=color(0xb7d3c7);
      const belt=[[.095,.076,.065],[.089,.076,.066],[.077,.078,.066],[.065,.080,.069],[.061,.081,.071]];
      wear.grid(52,4,(u,v,i,j)=>{
        const [y,rx,rz]=belt[j],a=tau*u;
        return [Math.cos(a)*rx*(1+.13*Math.sin(2*a)**2),y+.0016*Math.cos(a*4),.017+Math.sin(a)*rz*(1+.1*Math.sin(2*a)**2),j===0||j===4?light:blue,.83+.11*Math.cos(4*a)];
      });
      for(let side of [-1,1]){
        wear.grid(14,10,(u,v)=>{
          const b=tau*u,r=.014*Math.sin(v*2.46+.45);
          return [side*(.004+v*.052),.077+.012*v+r*Math.cos(b),-.056-.007*Math.sin(4*v)+v*v*.009+r*Math.sin(b)*.56,blue,.65+.34*Math.sin(5*v)];
        });
      }
      wear.ring([[0,.088,-.056,.002,.004],[0,.084,-.056,.011,.009],[0,.071,-.056,.011,.008],[0,.068,-.056,.005,.003]],light);
      wear.bake(B.spine,H,null,.55).name='satinSash';
      const ends=sections();
      for(const k of [-1,1]){
        ends.grid(7,15,(u,v)=>{
          const edge=Math.min(u,1-u),f=(k>0?.112:.093)*v;
          return [k*(.007+.017*Math.sin(18*f)+.021*(u-.5)), -f+.013*Math.abs(u-.5)*v*v,
            -.62*f-.014*Math.sin(v*3.4)+.003*Math.sin(6*u+v*4.2),edge<.1?linen:blue];
        },false);
      }
      const bow=ends.bake(B.spine,H,null,.58);
      bow.position.set(0,.073*H,-.059*H);bow.name='ribbonEnds';
      return st=>bow.rotation.set(.035*Math.sin(st.t*2.9)+.115*st.walk*Math.cos(st.wph-.68),.08*Math.sin(st.t*2.1),.067*Math.sin(st.t*2.86));
    }
  }
  // 原圖把部分手臂投影在衣料側邊。使用模型空間區分布和皮膚，讓衣服在抬手後仍是完整布面。
  function tailor(mat,child,cx,top,cz,H){
    const prior=mat.onBeforeCompile, key=mat.customProgramCacheKey();
    mat.onBeforeCompile=shader=>{
      prior(shader);
      shader.uniforms.familyBounds={value:new T.Vector4(cx,top,cz,H)};
      shader.vertexShader='uniform vec4 familyBounds; varying vec3 vCut;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vCut=(position-familyBounds.xyz)*vec3(1.,-1.,1.)/familyBounds.w;');
      shader.fragmentShader='varying vec3 vCut;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        {
          float f=vCut.y,x=abs(vCut.x),z=vCut.z;
          ${child?`
          // 投影在髮束外側的膚色在轉頭時會形成亮斑，保留耳朵、臉頰和領口。
          float hair=smoothstep(.039,.052,x)*(1.-smoothstep(.078,.09,x))*(1.-smoothstep(.028,.046,z))
            *smoothstep(.129,.144,f)*(1.-smoothstep(.187,.203,f));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015,.011,.011)*(.73+.27*sin(x*1730.+f*72.)),hair);
          float hem=.67+.004*sin(atan(z,vCut.x)*12.);
          float cloth=smoothstep(.193,.225,f)*(1.-smoothstep(hem,hem+.018,f));
          float side=1.-smoothstep(.085,.11,x)*(1.-smoothstep(.372,.405,f));
          float bake=smoothstep(.03,.17,diffuseColor.r-diffuseColor.b)*side*cloth;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.70,.63),bake);
          float band=(1.-smoothstep(.001,.0025,abs(f-hem+.014)))+.48*(1.-smoothstep(.0008,.002,abs(f-hem+.022)));
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.73,.68,.59),vec3(.55,.64,.62),band),cloth);
          `:`
          // 模型頜下有烘入的白色毛巾邊，在頸線轉動後重新給下頜自然陰影。
          float nape=smoothstep(.106,.118,f)*(1.-smoothstep(.147,.16,f))*
            (1.-smoothstep(.045,.053,x))*smoothstep(.001,.011,z)*(1.-smoothstep(.084,.095,z));
          float scarf=smoothstep(.018,.072,diffuseColor.b)*(1.-smoothstep(.05,.18,diffuseColor.r-diffuseColor.b));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.255,.109,.061)*(.94+.06*sin(f*783.)),nape*(.55+.45*scarf));
          float cloth=smoothstep(.16,.23,f)*(1.-smoothstep(.49,.54,f));
          float side=smoothstep(.069,.091,x)*(1.-smoothstep(.117,.13,x))*smoothstep(.28,.334,f)*cloth;
          float bake=smoothstep(.02,.1,diffuseColor.r-diffuseColor.b)*side;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.14,.19)*(.95+.05*sin(f*270.+x*85.)),bake);
          float under=smoothstep(.03,.06,-z)*(1.-smoothstep(.06,.16,length(vec2(x,f-.26))));
          diffuseColor.rgb*=1.-under*.17;
          `}
          float cranial=1.-smoothstep(.16,.22,f);
          diffuseColor.rgb*=1.-cranial*smoothstep(.21,.75,diffuseColor.r)*${child?'.19':'.079'};
          roughnessFactor=mix(roughnessFactor,.71,cranial*.74);
          roughnessFactor=mix(roughnessFactor,.83,cloth);
          vec2 gaze=(vUv-uRect.xy)/(uRect.zw-uRect.xy);
          vec2 delta=vec2(abs(gaze.x-.496)-.25,gaze.y-.313);
          if (dot(delta,delta)<.0018){
            float glint=.21*(1.-smoothstep(.004,.017,length(delta)))*(1.-uW1.x);
            totalEmissiveRadiance+=vec3(glint);
          }
          float weave=sin((x+z)*1890.)*sin(f*1700.);
          diffuseColor.rgb*=1.+.037*cloth*weave*(1.-smoothstep(.001,.004,fwidth(f)));
        }`);
    };
    mat.customProgramCacheKey=()=>key+'-wardrobe';
  }
  // 一小段會散去的月光從碼頭延伸。足下接觸影留在木板上，兩行不同步的足跡留在各自落腳處。
  function footlights(tex){
    const group=new T.Group(),shadows=[],steps=[];
    for(const x of [-.225,-.81]){
      const mat=new T.MeshBasicMaterial({map:tex,color:0x160e08,transparent:true,depthWrite:false});
      const s=new T.Mesh(new T.PlaneGeometry(.67,.53),mat);
      s.rotation.x=-Math.PI/2;s.position.set(x,.84,-3.04);group.add(s);shadows.push(s);
    }
    const mat=new T.SpriteMaterial({map:tex,color:0xffd093,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    for(const [x,span,s] of [[-.255,.37,.122],[-.785,.30,.074]]){
      for(let i=0;i<10;i++){
        const m=steps.length?mat.clone():mat,step=new T.Sprite(m),d=.22+i*span;
        step.position.set(x+(i%2?1:-1)*s,.863+.085*(d-.12),-3.08-d);
        group.add(step);steps.push({step,d});
      }
    }
    const n=150,geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(n*3),3);
    geo.setAttribute('position',p);
    const flecks=new T.Points(geo,new T.PointsMaterial({map:tex,color:0xffdaa2,size:.026,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    flecks.frustumCulled=false;group.add(flecks);
    return {group,update(w,a,t){
      for(const s of shadows)s.material.opacity=a*.76*Math.max(0,1-w*3.8);
      for(const {step,d} of steps){
        const space=w-d,amount=Math.max(0,Math.min(1,(space+.46)*3))*Math.max(0,1-Math.max(0,space-.06)*1.45);
        step.visible=amount>0;step.material.opacity=.87*amount*a;
        step.scale.set(.55+.26*space,.093+.072*amount,1);
      }
      flecks.visible=w>0;flecks.material.opacity=a*.76*Math.min(1,w*3);
      for(let i=0;i<n;i++){
        const u=(t*.72+i*.618034)%1,d=w-u*.52;
        p.setXYZ(i,(i%2?-.25:-.79)+.22*Math.cos(i*4.79)+.045*Math.sin(16*u+i),
          d>0?.872+.09*d+u*u*(.14+.14*Math.sin(i*6.64)):-1,-3.17-d);
      }
      p.needsUpdate=true;
    }};
  }

  function rig(root,opt){ init(); opt=opt||{}; const U={tA:{value:faceT(opt.faceA||'lin_face_alive.jpg')},tB:{value:faceT(opt.faceB||opt.faceA||'lin_face_ghost.jpg')},rect:opt.rect?new T.Vector4(...opt.rect):null,key:opt.faceA||'',mix:{value:opt.ghost?1:0},w1:{value:new T.Vector4()},w2:{value:new T.Vector4()},pale:{value:opt.ghost?.55:0},veil:{value:0}};
    root.updateMatrixWorld(true); let src=null; root.traverse(o=>{ if(o.isMesh&&!src) src=o; }); if(!src) return null;
    const geo=src.geometry.clone(); geo.applyMatrix4(new T.Matrix4().copy(root.matrixWorld).invert().multiply(src.matrixWorld)); geo.computeBoundingBox();
    const child=opt.cast==="girl",family=child||opt.cast==="old";
    const bb=geo.boundingBox, H=bb.max.y-bb.min.y, top=bb.max.y, Y=f=>top-f*H, Wd=(bb.max.x-bb.min.x)/2, cx=(bb.max.x+bb.min.x)/2, cz=(bb.max.z+bb.min.z)/2;
    // 清掉異常拉長的薄面（生成工具偶爾留下一條從手拉到腳的細線）
    if(geo.index){ const I=geo.index.array, P0=geo.attributes.position, a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3(), keep=[];
      for(let k=0;k<I.length;k+=3){ a.fromBufferAttribute(P0,I[k]); b.fromBufferAttribute(P0,I[k+1]); c.fromBufferAttribute(P0,I[k+2]); if(family){
        const y=(top-(a.y+b.y+c.y)/3)/H,x=Math.abs((a.x+b.x+c.x)/3-cx)/H;
        if(y>(child?.369:.376)&&y<.555&&x>(child?.119+.37*(y-.37):.134+.37*(y-.37)))continue;
      }
      if(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))>H*.12) continue; keep.push(I[k],I[k+1],I[k+2]); } geo.setIndex(keep); }
    const B={}, mk=(n,p,x,f,z)=>{ const b=new T.Bone(); b.name=n; b.userData.w=new T.Vector3(cx+x*Wd,Y(f),cz+(z||0)); B[n]=b; if(p) B[p].add(b); return b; };
    mk('root',null,0,.5); mk('hips','root',0,.5); mk('spine','hips',0,.42); mk('chest','spine',0,.3); const CH=opt.chin??.14; mk('neck','chest',0,CH+.04); mk('head','neck',0,CH);   /* 下巴的位置依角色（臉的大小不同） */
    for(const [s,k] of [['L',-1],['R',1]]){ mk('sh'+s,'chest',k*.16,.215); mk('up'+s,'sh'+s,k*.3,.225); mk('fo'+s,'up'+s,k*.6,.35); mk('ha'+s,'fo'+s,k*.86,.47); mk('he'+s,'ha'+s,k*.98,.5);
      mk('th'+s,'hips',k*.11,.52); mk('kn'+s,'th'+s,k*.12,.74); mk('an'+s,'kn'+s,k*.12,.95); }
    mk('hr1','chest',0,.13,-.09);   /* 長髮掛在身體上，不掛在頭上：轉頭、歪頭時背後的頭髮和洋裝不會被甩出去 */ mk('hr2','hr1',0,.25,-.1); mk('hr3','hr2',0,.38,-.09); mk('hr4','hr3',0,.5,-.08);
    if(family){
      // 兩張掃描網格的肩寬、髮線和關節高度不同。以各自實測的身高比例標定。
      const mark=(bone,x,f,z)=>B[bone].userData.w.set(cx+x*H,Y(f),cz+z*H);
      mark('head',0,child?.158:.13,child?0:.058);
      mark('neck',0,child?.184:.156,child?0:.022);
      for(const [s,k] of [['L',-1],['R',1]]){
        mark('up'+s,k*(child?.094:.098),child?.22:.193,child?.002:.013);
        mark('fo'+s,k*(child?.152:.167),child?.347:.342,child?-.003:.009);
        mark('ha'+s,k*(child?.217:.234),child?.459:.458,child?.005:.033);
        mark('th'+s,k*(child?.046:.054),.541,child?.012:.039);
        mark('kn'+s,k*(child?.051:.073),.764,child?-.014:.023);
        mark('an'+s,k*(child?.055:.076),.941,child?-.019:.007);
      }
    }
    const list=Object.values(B); list.forEach(b=>{ const pw=b.parent&&b.parent.isBone?b.parent.userData.w:new T.Vector3(); b.position.copy(b.userData.w).sub(pw); });
    const P=geo.attributes.position, n=P.count, si=new Uint16Array(n*4), sw=new Float32Array(n*4), idx=nm=>list.indexOf(B[nm]), v=new T.Vector3();
    const segD=(p,a,b)=>{ const ab=b.clone().sub(a), t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/ab.lengthSq())); return [a.clone().addScaledVector(ab,t).distanceTo(p),t,a.clone().addScaledVector(ab,t)]; };
    const spineC=['head','neck','chest','spine','hips'];
    for(let i=0;i<n;i++){ v.fromBufferAttribute(P,i); const f=(top-v.y)/H, ax=Math.abs(v.x-cx)/Wd; let out=null;
      if(family){
        const x=Math.abs(v.x-cx)/H, z=(v.z-cz)/H, s=v.x<cx?'L':'R';
        const blend=t=>Math.min(1,Math.max(0,t));
        // 頜骨必須與整個臉一起轉。從耳後沿頸線漸變到衣領，不能橫切嘴唇。
        const chin=child?blend((z-.013)*37):blend((z-.047)*21);
        const nape=child?.21+.02*chin+.011*blend((-z-.008)*22):.136+.058*chin;
        if(f<nape){
          const w=blend((nape-f)/(child?.047:.035))*blend(((child?.109:.096)-x)*34);
          const chest=blend((f-(child?.161:.095))/(child?.046:.066))*(1-w);
          out=[['head',w],['neck',1-w-chest],['chest',chest]];
        }else if(f<.4&&x>(child?(f>.32?.100:.076):(f>.31?.114:.084))&&z>-.045&&f>(child?.2:.165)){
          const amount=blend((x-(child?.073:.084))/.035)*blend((f-(child?.20:.16))/.065);
          const elbow=blend((f-(child?.313:.312))/.05);
          if(f>.325&&x>.115){
            const q=B['fo'+s].userData.w, d=B['ha'+s].userData.w;
            const w=blend((f-(child?.325:.343))/.027), u=(v.y-q.y)/(d.y-q.y);
            const rad=Math.min(.8,w*w*.87);
            v.x=v.x*(1-rad)+rad*(q.x+(d.x-q.x)*u);
            v.z=v.z*(1-rad)+rad*(q.z+(d.z-q.z)*u);
            P.setXYZ(i,v.x,v.y,v.z);
          }
          out=[['up'+s,amount*(1-elbow)],['fo'+s,amount*elbow],['chest',1-amount]];
        }else if(f<.508){
          const split=child?.295:.31;
          if(f<split)out=[['chest',1]];
          else if(f<.417){const u=blend((f-split)/(.417-split));out=[['chest',1-u],['spine',u]];}
          else {const u=blend((f-.417)/.091);out=[['spine',1-u],['hips',u]];}
        }
      }
      // lin_v1 的寬袖與裙襬分離。沿袖子的橫向距離分配關節權重，
      // 讓垂到膝下的布料也連續彎曲。直接切換骨頭會把袖口撕成鋸齒。
      if(!family&&opt.ghost){
        const edge=(a,b,x)=>{const u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u);};
        const sleeve=edge(.249,.415,ax)*edge(.137,.21,f)*(1-edge(.81,.91,f))*
          (1-edge(.289,.39,f-Math.max(0,ax-.34)*2.53));
        if(sleeve>0){
          const s=v.x<cx?'L':'R', lower=edge(.397,.769,ax), palm=edge(.752,.961,ax);
          out=[['chest',1-sleeve],['up'+s,sleeve*(1-lower)],
               ['fo'+s,sleeve*lower*(1-palm)],['ha'+s,sleeve*lower*palm]];
        }
      }else if(!family&&f>.19&&f<.86&&ax>.3){ const s=v.x<cx?'L':'R', ch=['up'+s,'fo'+s,'ha'+s,'he'+s].map(nm=>B[nm].userData.w), dx=Math.abs(v.x-cx);
        let k=0; while(k<2&&dx>Math.abs(ch[k+1].x-cx)) k++; const A=ch[k], Bb=ch[k+1], t=Math.max(0,Math.min(1,(dx-Math.abs(A.x-cx))/Math.max(1e-4,Math.abs(Bb.x-cx)-Math.abs(A.x-cx)))), ly=A.y+(Bb.y-A.y)*t;
        if(v.y<ly+.05*H&&v.y>ly-(ax>.68?Math.max(opt.sleeve??.42,.2):(opt.sleeve??.42))*H){   /* 垂下的袖子長度依角色：短袖的小女孩、老漁人只算手臂附近，不會把裙子或褲子當成袖子 */ const nm=['up'+s,'fo'+s,'ha'+s][k], soft=Math.min(1,Math.max(0,(ax-.3)/.1)), body=f<.5?'chest':'hips';
          out=k===0&&t<.35?[[nm,soft*(.35+t*1.85)],['chest',1-soft*(.35+t*1.85)]]:[[nm,soft],[body,1-soft]]; } }
      // 長髮
      if(!family&&!out&&v.z<B.neck.userData.w.z-.045&&f>.12&&f<(opt.hairMax??.58)&&ax<.24){   /* 頭髮的長度依角色：短髮的小女孩、老漁人不能把背部衣服當成頭髮 */ const k=Math.min(3,Math.max(0,(f-.13)/.12)), a=Math.floor(Math.min(2.999,k)); out=[['hr'+(a+1),1-(k-a)],['hr'+(a+2),k-a]]; if(f>.5){ const g=(f-.5)/.08; out=[[out[0][0],out[0][1]*(1-g)],[out[1][0],out[1][1]*(1-g)],['hips',g]]; } }
      // 下半身：裙子跟著左右腿擺動（越往下越跟腿，中間兩腿混合）
      if(!out&&f>.5){ const s=v.x<cx?'L':'R', o=s==='L'?'R':'L', side=Math.min(1,ax/.18), g=Math.min(1,(f-.5)/.12); if(family){
          const skirt=child&&f<.687, w=skirt?.34*Math.min(1,(f-.50)/.17):g;
          const bias=skirt?Math.min(1,ax/.56):side;
          const intersect=skirt?0:Math.max(0,Math.min(1,(f-.731)/.066));
          if(f<.711)out=[['hips',1-w],['th'+s,w*(.5+.5*bias)],['th'+o,w*(.5-.5*bias)]];
          else if(f<.91)out=[['th'+s,1-intersect],['kn'+s,intersect]];
          else {const u=Math.max(0,Math.min(1,(f-.91)/.05));out=[['an'+s,u],['kn'+s,1-u]];}
        }else{
        const leg=f<.74?'th':(f<.95?'kn':'an');
        const wl=g*(.5+.5*side); out=[['hips',1-g],[leg+s,wl],[leg+o,g-wl]]; }}
      // 頭與兩側垂下的頭髮整塊跟頭走：轉頭、歪頭時臉和頭髮不會被扯開（原本兩側頭髮綁在脖子和胸口，頭一轉就拉出長長的貼圖）
      if(!out&&f<(opt.headMax??.3)){ const hx=Math.abs(v.x-cx)/Wd, chinF=CH;
        if(f<chinF) out=[['head',1]];
        
        else if(f<CH+.05&&hx<.06){ const k=(f-chinF)/.05; out=[['head',1-k],['neck',k]]; }   // 脖子本身：短短一段過渡
        else if(f<CH+.05){ out=[['chest',1]]; } }   /* 脖子以外（領口、肩膀）一律跟身體，轉頭時不會撕開洋裝 */
      if(!out){ const ys=spineC.map(c2=>B[c2].userData.w.y); let a=0; while(a<spineC.length-2&&v.y<ys[a+1]) a++; const t=Math.max(0,Math.min(1,(ys[a]-v.y)/Math.max(1e-4,ys[a]-ys[a+1]))); out=[[spineC[a],1-t],[spineC[a+1],t]]; }
      out.slice(0,4).forEach(([b,w],k)=>{ si[i*4+k]=idx(b); sw[i*4+k]=Math.max(0,w); }); const s2=sw[i*4]+sw[i*4+1]+sw[i*4+2]+sw[i*4+3]||1; for(let k=0;k<4;k++) sw[i*4+k]/=s2; }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4)); geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
    const mat=src.material.clone(); mat.skinning=true; faceMat(mat,U);
    if(opt.debugW){ const col=new Float32Array(n*3); for(let i=0;i<n;i++){ const nm=list[si[i*4]].name; const c=/^(up|fo|ha|he[LR]|sh)/.test(nm)?[1,.1,.1]:/^hr/.test(nm)?[.2,.3,1]:/^(th|kn|an)/.test(nm)?[.1,1,.2]:[1,1,1]; col.set(c,i*3); } geo.setAttribute('color',new T.Float32BufferAttribute(col,3)); mat.vertexColors=true; mat.map=null; mat.emissiveMap=null; mat.onBeforeCompile=()=>{}; }
    const sk=new T.SkinnedMesh(geo,mat); sk.frustumCulled=false; src.parent.remove(src); root.add(sk); sk.add(B.root); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(list));
    const limbs=family?familyLimbs(sk,B,H,child):null;
    const outfit=family?wardrobe(B,H,child):null;
    if(family&&!opt.debugW)tailor(mat,child,cx,top,cz,H);
    const rest={}; list.forEach(b=>rest[b.name]=b.quaternion.clone()); const q=new T.Quaternion(), e=new T.Euler(0,0,0,'YXZ');
    const rot=(b,x,y,z)=>{ e.set(x,y,z,'YXZ'); q.setFromEuler(e); B[b].quaternion.copy(rest[b]).multiply(q); };
    // 狀態：可由劇情設定的姿勢參數（0～1 平滑過渡）
    const st={t:0,last:performance.now(),blink:0,nb:2,talk:0,hy:0,hp:0,hr:0,reach:0,hairFace:0,twitch:0,crawl:0,expr:-1,exprK:0,lean:0,armUp:0,row:0,stroke:0,walk:0,wph:0},
      tg={hy:0,hp:0,hr:0,reach:0,hairFace:0,twitch:0,crawl:0,lean:0,armUp:0,row:0,stroke:0,walk:0};
    const voice=actorSpeech(opt.cast==='old'?'old':'girl');
    const tick=dt=>{ st.t+=dt; const t=st.t;
      for(const k in tg){ const sp=k==='hy'?(opt.snap?40:3):k==='twitch'?20:4; st[k]+=(tg[k]-st[k])*Math.min(1,dt*sp); }
      st.nb-=dt; if(st.nb<=0){ st.blink=.15; st.nb=2+Math.random()*4; } st.blink=Math.max(0,st.blink-dt); const bl=st.blink>0?Math.sin((1-st.blink/.15)*Math.PI):0;
      const v=voice.sample(dt),ah=v.open;
      st.exprK+=((st.expr>=0?1:0)-st.exprK)*Math.min(1,dt*(st.expr===3?14:5));
      const E=[0,0,0,0,0], ek=st.exprK; if(st.expr===3) E[2]=ek; if(st.expr===4) E[3]=ek; if(st.expr===5) E[4]=ek;
      U.w1.value.set(bl*(st.expr===3?0:1),ah*(1-E[2]),E[2],E[3]); U.w2.value.set(E[4],0,0,0);
      const tw=st.twitch, jit=()=>tw*(Math.random()-.5)*.35;   // 抽搐：關節突然一跳一跳
      const gait=st.walk*Math.sin(st.wph);
      const br=Math.sin(t*1.6)*.02+v.open*.015;
      B.hips.position.y=B.hips.userData.w.y-B.root.userData.w.y+st.walk*Math.abs(Math.sin(st.wph))*.016;
      rot('hips',st.crawl*1.35,gait*.055,gait*.025); rot('spine',(st.lean+st.reach*.6)*.25+br*.5+jit(),jit(),jit()); const follow=family?st.hy*(child?.27:.34):0;
      rot('chest',br+st.crawl*-.2+jit(),-.10*gait+follow,jit());
      rot('neck',st.hp*.35+jit(),(st.hy-follow)*.3,st.hr*.35); rot('head',st.hp*.65+Math.sin(t*.5)*.03*(1-tw)+jit(),(st.hy-follow)*.7+jit(),st.hr*.65+jit());
      for(const [s,k] of [['L',-1],['R',1]]){ if(!family){ const relax=(opt.relax||0)*(1-st.reach)*(1-st.armUp);   /* 寬袖和洋裝是連在一起的：手臂只微微放下（女鬼略張的雙手），避免把布料拉開 */
        const sw=(opt.sway??.07)*(1-st.reach)*(1-st.walk*.5); rot('up'+s,-k*gait*.14-st.reach*.25-st.crawl*1.0+sw*Math.sin(t*.85+(k>0?2.2:0))+jit(),0,k*(relax+st.armUp*.9+.035*Math.sin(t*.8+k))+jit());   /* 雙手隨呼吸自然前後輕擺 */   /* 這個模型手臂往下的方向和美人魚相反 */   // 伸手往前抓／爬行時手撐地
        rot('fo'+s,-st.reach*1.1-sw*.6*Math.max(0,Math.sin(t*.85+(k>0?2.2:0)-.6)),-k*(opt.bend??.15),k*st.crawl*.6+jit()); rot('ha'+s,-st.reach*.5,0,k*.1+jit()+k*st.reach*.3*Math.sin(t*14));   /* 手指一抓一抓 */
        if(st.row>0){
          const phase=st.stroke,load=k*Math.sin(phase),drive=k*Math.cos(phase);
          rot('up'+s,-.44-.32*load,-k*.12,k*(-.29+.06*drive));
          rot('fo'+s,-.71-.28*load,-k*(.29+.23*drive),k*.08);
          rot('ha'+s,-.18+.19*drive,-k*.09,0);
        }
        }
        const wl=st.walk*Math.sin(st.wph+(k>0?Math.PI:0)); rot('th'+s,-st.crawl*1.4-wl*.22,0,0); rot('kn'+s,st.crawl*2.0+Math.max(0,k*Math.cos(st.wph))*.38*st.walk,0,0);   /* 走路：兩腿交替跨步 */ rot('an'+s,wl*.12,0,0); }
      if(limbs)limbs.move(st); if(outfit)outfit(st);
      ['hr1','hr2','hr3','hr4'].forEach((nm,i)=>rot(nm,.05+Math.sin(t*.9-i*.6)*.04*(i+1)-st.hairFace*(i===0?2.6:.25),Math.sin(t*.5-i*.4)*.05,0));   /* 頭歪時長髮仍然往下垂，不會跟著頭橫出去 */   // 頭髮垂到臉前
    };
    const clock=actorClock(sk,tick);
    return {mesh:sk,bones:B,grip:limbs?.grip,carry:limbs?.carry,clasp:limbs?.clasp,step:d=>{ st.wph+=d; },set:(k,v2)=>{ tg[k]=v2; },now:(k,v2)=>{ tg[k]=v2; st[k]=v2; },talk:(s,line)=>voice.start(s||2.5,line),expr:i=>{ st.expr=i; },ghost:k=>{ U.mix.value=k; U.pale.value=k*.55; },veil:k=>{ U.veil.value=k; },...clock}; }
  // 其他角色：小女孩（生前的林秋月）、老漁人
  const PRESET={girl:{cast:'girl',faceA:'girl_face.jpg',rect:[.1424,.0638,.1964,.1641],relax:-.6,hairMax:.27,chin:.155,bend:.03,sway:.09,sleeve:.09},old:{cast:'old',faceA:'old_face.jpg',rect:[.1479,.0451,.1937,.1292],relax:-.12,hairMax:.12,chin:.13,bend:.06,sleeve:.07}};
  return {join,footlights,rig,preset:(name,root,o)=>rig(root,Object.assign({},PRESET[name]||{},o||{})),PRESET};
})();
