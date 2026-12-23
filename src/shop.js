/* 靜月之光。照片編號沿用原始檔名，文案只描述照片，商品以賣場為準。 */
const SHOP_BRAND={
  name:'靜月之光', url:'https://tw.shp.ee/BcamsN2F', web:'https://shopee.tw/shop/1505773854',
  windows:[4,5,1],
  photos:[
    [5,'湖水藍','手鍊','順著光看，淡藍珠底浮著一圈細細的白霧。'],
    [1,'暮紫金絲','手鍊','紫色圓珠旁，金紅色的細絲在透明珠裡交錯。'],
    [4,'星夜彩光','手鍊','深藍、紫與金色交替，銀色小珠串起一圈亮點。'],
    [7,'晨霧微光','手鍊','近乎透明的珠子，迎光時透出一抹藍。'],
    [9,'朱紅玫瑰','手鍊','一朵小玫瑰搭著紅白圓珠，尾端垂著銀色小飾。'],
    [8,'青花墨藍','手鍊','白色紋路繞過墨藍珠面，每一顆的深淺都不同。'],
    [3,'流金光影','手排','長方形的珠片並排，金色細紋順著光線展開。'],
    [2,'晴空水藍','手鍊','藍色深淺相間，透過圓珠還看得見裡頭的串線。'],
    [6,'銀光浮雕','墜飾','黑色底襯托出墜飾的輪廓，細看能看見蜿蜒的刻紋。']
  ].map(([id,title,kind,detail])=>({id,title,kind,detail,src:'shop'+id+'.jpg'}))
};
const JY_PITCH=.79;
function jingYuePhotoAt(root,hit){
  const p=root.worldToLocal(hit.clone());
  return SHOP_BRAND.windows[p.y<.81||p.y>2.06?1:p.x<-JY_PITCH/2?0:p.x>JY_PITCH/2?2:1];
}

// Draw the backlit velvet and brass inlay once. Separate the three photo maps
// so that a late/offline image never invalidates the whole cabinet texture.
function jyInlay(T,w,h,paint){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  paint(cv.getContext('2d'),w,h);
  const map=new T.CanvasTexture(cv);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  return new T.MeshBasicMaterial({map,toneMapped:false});
}
function jyVelvet(g,w,h){
  // 1 canvas unit = 1mm. Wall spans 2.48m, from 0.78 to 2.70.
  g.scale(w/2480,h/1920);g.translate(1240,0);
  const gradient=g.createLinearGradient(0,0,0,1920);
  ['#081617','#133539','#102a2d','#061b20','#091514'].forEach((c,i)=>gradient.addColorStop(i/4,c));
  g.fillStyle=gradient;g.fillRect(-1240,0,2480,1920);
  function glow(x,y,rx,ry,stops){
    g.save();g.translate(x,y);g.scale(rx,ry);
    const l=g.createRadialGradient(0,0,0,0,0,1);
    stops.forEach((c,i)=>l.addColorStop(i/(stops.length-1),c));
    g.fillStyle=l;g.fillRect(-1,-1,2,2);g.restore();
  }

  function star(x,y,r,c){
    g.save();g.translate(x,y);g.beginPath();
    for(let i=0;i<4;i++){g.moveTo(0,-1.4*r);g.quadraticCurveTo(.1*r,-.1*r,r,0);g.lineTo(0,0);g.fillStyle=c;g.fill();g.rotate(Math.PI/2);}
    g.restore();
  }
  let seed=229;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<740;i++){
    const x=rnd()*2400-1200,y=60+rnd()*1760;
    if(Math.abs(x)<520&&y<550)continue;
    g.fillStyle='rgba(255,224,166,'+(.1+.6*rnd())+')';g.beginPath();g.arc(x,y,rnd()*2.8,0,2*Math.PI);g.fill();
  }
  for(const sign of [-1,1]){
    g.save();g.scale(sign,1);
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(466,264+i*21);g.bezierCurveTo(835,260+i*78,894,175+i*92,1210,150+i*25);
      g.lineWidth=i===1?3:1.5;g.strokeStyle=i===1?'#d2b377':'#887951';g.stroke();
    }
    for(const [x,y,r] of [[671,165,18],[920,297,29],[1113,106,11],[449,586,16],[1083,562,12]]){
      glow(x,y,4*r,4*r,['#f3cb8180','#f3cb8100']);star(x,y,r,'#ffe4aa');
    }
    g.restore();
  }
  glow(0,0,940,700,['#ffdea258','#ffdda414','#ffce9500']);
  const gold=g.createLinearGradient(0,144,0,360);
  ['#c8964c','#ffe9af','#fff6d8','#eaca89','#d89f54'].forEach((c,i)=>gold.addColorStop(i/4,c));
  g.save();g.translate(0,-25);g.scale(1.13,1.13);g.shadowColor='#070e10';g.shadowBlur=8;g.shadowOffsetY=5;
  // A crescent holding a four-point star.
  g.fillStyle=gold;g.beginPath();g.arc(-332,254,91,-1.35,6.36,true);
  g.bezierCurveTo(-356,310,-387,206,-312,165);g.fill();
  star(-301,222,41,'#fff0bf');star(-246,179,14,'#e6b873');
  g.textAlign='center';g.font='bold 136px "Noto Serif CJK TC","Songti TC",serif';
  Array.from(SHOP_BRAND.name).forEach((ch,i)=>g.fillText(ch,-127+157*i,315));
  g.restore();


  for(const x of [-790,0,790]){
    g.save();g.translate(x,0);
    for(const [r,col,l] of [[360,'#a08a5799',3],[342,'#d8bd7d',5],[324,'#856e45',2]]){
      g.beginPath();g.moveTo(-r,1840);g.lineTo(-r,890);g.arc(0,890,r,Math.PI,2*Math.PI);g.lineTo(r,1840);
      if(r===342){g.fillStyle='#031515a6';g.fill();}
      g.lineWidth=l;g.strokeStyle=col;g.stroke();
    }
    glow(0,658,320,570,['#ffdda1bb','#ddc79430','#f5de8f00']);
    glow(0,1350,342,598,['#43848e9a','#24707940','#13363900']);
    glow(0,1064,351,374,['#040910','#03070afc','#00000000']);
    glow(0,1740,330,187,['#01070a','#00000000']);
    if(x!==0)star(0,618,34,'#fff4be');
    g.restore();
  }
}
function jyPlaque(g,w,h){
  g.scale(w/1024,h/192);
  const enamel=g.createLinearGradient(0,0,0,192);
  enamel.addColorStop(0,'#ff744c');enamel.addColorStop(.42,'#ee4d2d');enamel.addColorStop(1,'#b33017');
  g.fillStyle=enamel;g.fillRect(0,0,1024,192);
  g.strokeStyle='#ffd5a2';g.lineWidth=3;g.strokeRect(11,11,1002,170);
  g.fillStyle=g.strokeStyle='#fff9ec';g.lineWidth=6;g.lineJoin='round';
  g.beginPath();g.moveTo(124,71);g.lineTo(198,71);g.lineTo(203,136);g.lineTo(119,136);g.closePath();g.stroke();
  g.beginPath();g.arc(161,69,20,Math.PI,2*Math.PI);g.stroke();
  g.font='bold 46px Georgia,serif';g.textAlign='center';g.fillText('S',161,120);
  g.font='bold 89px sans-serif';g.fillText('看實拍・逛蝦皮',526,129);
  g.beginPath();g.moveTo(864,71);g.lineTo(891,97);g.lineTo(864,124);g.stroke();
}

// Glass display samples. Compute highlights from the view normal so that the
// strip lights roll over the beads as the player walks past, without a cube pass.
function jyBeadFinish(T){
  return new T.ShaderMaterial({
    vertexColors:true, toneMapped:false,
    vertexShader:`
      varying vec3 tint, n, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz; n=normalMatrix*normal; tint=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint, n, eye;
      void main(){
        vec3 N=normalize(n),V=normalize(eye),R=reflect(-V,N);
        float facing=clamp(dot(N,V),0.,1.);
        float edge=pow(1.-facing,3.);
        float caustic=smoothstep(.1,.76,-N.y)*(1.-edge);
        float depth=1.-abs(dot(N,V));
        float thread=1.-smoothstep(.02,.075,abs(N.y+.37*N.x-.1));
        float facets=sin(N.x*22.+N.y*14.)*sin(N.y*27.-N.z*12.);
        float shade=.12+.42*facing+.18*N.y+.35*depth*depth+.07*facets;
        float glint=pow(max(0.,dot(R,normalize(vec3(-.27,-.79,.52)))),8.);
        float stripe=smoothstep(.945,.998,dot(R,normalize(vec3(-.4,.79,.52))));
        float pin=smoothstep(.975,.999,dot(R,normalize(vec3(.52,.73,.43))));
        vec3 c=tint*shade+sqrt(tint)*(.48*caustic+glint*.6+thread*.06);
        c+=vec3(1.,.89,.73)*stripe+vec3(.72,.92,1.)*(pin+.36*edge);
        gl_FragColor=vec4(c,1.);
        #include <encodings_fragment>
      }`
  });
}
function createJingYueCabinet(T,scene,room,wood,joinStatic){
  const root=new T.Group(),parts=[];
  root.name='JingYueCabinet';root.userData.homeAction='shop';
  root.rotation.y=Math.PI;root.position.set(0,0,room.zf-.095);scene.add(root);
  const walnut=wood(1,1,0,0x71452c);
  walnut.normalScale.setScalar(.55);
  const brass=new T.MeshStandardMaterial({color:0xb97b2f,metalness:.76,roughness:.29,emissive:0x180a02});
  // The showroom is small. Bake the long luminaire and contact darkening
  // into shared materials rather than adding shadow-casting lights.
  brass.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 jyP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n jyP=position;');
    sh.fragmentShader='varying vec3 jyP;\n'+sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight',`
      float band=.5+.5*cos(9.*jyP.x+3.*jyP.y+normal.x*4.);
      float flare=pow(band,8.);
      outgoingLight*=.35+.77*band;
      outgoingLight+=vec3(.63,.4,.13)*flare;
      gl_FragColor = vec4( outgoingLight`);
  };
  brass.customProgramCacheKey=()=>'jing-brass';

  const pad=new T.MeshStandardMaterial({color:0x031213,roughness:.91,envMapIntensity:.32});
  pad.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 jyP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n jyP=position;');
    sh.fragmentShader='varying vec3 jyP;\n'+sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight',`
      vec3 p=vec3(mod(jyP.x+.395,.79)-.395,jyP.y-1.145,jyP.z-.226);
      float dist=length(vec2(p.x,p.y*.935-p.z*.352));
      float arc=smoothstep(.93,1.,jyP.y)*(1.-smoothstep(1.32,1.37,jyP.y));
      float drop=1.-.87*arc*(1.-smoothstep(.009,.055,abs(dist-.17)));
      float occlusion=smoothstep(.134,.289,length(vec2(p.x,p.z*1.52)));
      float sheen=.6+.4*cos(7.955*jyP.x);
      outgoingLight*=drop*(.4+.5*sheen)*mix(.24+.76*occlusion,1.,smoothstep(.885,.94,jyP.y));
      outgoingLight+=vec3(.005,.018,.019)*arc*max(0.,p.y*5.+.35)*drop;
      gl_FragColor = vec4( outgoingLight`);
  };
  pad.customProgramCacheKey=()=>'jing-velvet';
  const light=new T.MeshBasicMaterial({color:0xffe8aa,toneMapped:false});
  const beads=jyBeadFinish(T);
  function add(geo,m,x,y,z){
    const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);
    obj.receiveShadow=obj.castShadow=m===walnut;
    root.add(obj);parts.push(obj);return obj;
  }
  const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
  const disc=(x,y,z,r,d,m)=>add(new T.CylinderGeometry(r,r,d,64),m,x,y,z).rotateX(Math.PI/2);
  // Stepped crown, real cabinet depth, rail lighting and fluted uprights.
  box(0,1.74,-.009,2.55,1.98,.084,walnut);
  add(new T.PlaneGeometry(2.48,1.92),jyInlay(T,1600,1248,jyVelvet),0,1.74,.036);
  box(0,2.735,.131,2.648,.092,.404,walnut);
  box(0,2.777,.144,2.686,.017,.439,brass);
  box(0,2.69,.137,2.61,.023,.372,brass);
  box(0,2.674,.236,2.46,.012,.027,light);
  for(const s of [-1,1]){
    box(s*1.265,1.72,.104,.092,1.97,.327,walnut);
    for(const d of [-.039,0,.039])box(s*1.265+d,1.72,.268,.009,1.96,.011,brass);
    box(s*1.217,1.72,.123,.009,1.946,.018,light);
  }
  box(0,.36,.178,2.529,.62,.435,walnut);
  box(0,.06,.166,2.43,.12,.405,pad);
  box(0,.119,.181,2.558,.016,.442,brass);
  box(0,.784,.175,2.651,.068,.472,walnut);
  box(0,.825,.188,2.632,.019,.458,brass);
  box(0,.851,.182,2.58,.034,.421,pad);
  box(0,.665,.195,2.575,.18,.454,pad);
  for(const y of [.568,.754])box(0,y,.203,2.594,.012,.45,brass);
  for(const x of [-.838,0,.838]){
    box(x,.344,.411,.823,.411,.038,walnut);
    for(const s of [-1,1]){
      box(x+s*.366,.344,.431,.005,.318,.005,brass);
      box(x,.344+s*.16,.431,.737,.005,.005,brass);
      box(x+s*.066,.398,.456,.012,.013,.058,brass);
    }
    box(x,.398,.483,.17,.018,.017,brass);
  }
  box(0,2.191,.074,.952,.198,.074,brass);
  add(new T.PlaneGeometry(.934,.177),jyInlay(T,1024,192,jyPlaque),0,2.191,.113);
  const signature=jyInlay(T,1024,96,(g,w,h)=>{
    const ink=g.createLinearGradient(0,0,w,0);
    ['#091d1d','#1a3839','#091d1d'].forEach((c,i)=>ink.addColorStop(i/2,c));
    g.fillStyle=ink;g.fillRect(0,0,w,h);
    g.fillStyle='#eacc93';g.textAlign='center';g.font='51px Georgia,serif';
    g.fillText('J I N G    Y U E',512,66);
    for(const side of [-1,1]){
      g.fillRect(512+side*214,47,side*230,2);
      g.save();g.translate(512+side*199,48);g.rotate(Math.PI/4);g.fillRect(-6,-6,12,12);g.restore();
    }
  });
  add(new T.PlaneGeometry(1.582,.148),signature,0,.662,.424);
  const palettes=[[0x817590,0xb6976f,0x356a9b,0x8b5790,0xcb9f59,0x474042],
    [0x749fc5,0x8db6d1,0x7396be,0x668fbe],[0xb481bc,0xb49281,0xd4a184,0xcab4a3,0x766e6b]];
  SHOP_BRAND.windows.forEach((id,i)=>{
    const x=JY_PITCH*(i-1);
    // Separate brass bezel, silk mount and photographic insert. Keep a
    // deliberate dark inlay until the original photo has decoded.
    disc(x,1.67,.091,.324,.099,pad);
    disc(x,1.67,.142,.319,.016,brass);
    disc(x,1.67,.152,.308,.009,pad);
    add(new T.TorusGeometry(.301,.005,8,72),brass,x,1.67,.162);
    const face=new T.MeshBasicMaterial({color:0x172b29,toneMapped:false});
    add(new T.CircleGeometry(.296,80),face,x,1.67,.16);
    new T.TextureLoader().load('shop'+id+'.jpg',tx=>{
      tx.encoding=T.sRGBEncoding;tx.anisotropy=4;face.map=tx;face.color.setHex(0xffffff);face.needsUpdate=true;
    },undefined,()=>{});
    // Sloped velvet roll with a bead strand, on its own stepped foot.
    const base=(r,y,h,m)=>{const o=add(new T.CylinderGeometry(r*.95,r,h,40),m,x,y,.218);o.scale.z=.56;};
    base(.248,.883,.03,brass);base(.231,.918,.044,pad);base(.229,.946,.012,brass);base(.219,.954,.006,pad);
    const tilt=-.36,cy=1.145,cz=.226,rad=.166;
    for(const [r,d,z,m] of [[.199,.075,0,pad],[.187,.009,.039,brass],[.18,.015,.047,pad]]){
      const o=disc(x,cy-z*Math.sin(tilt),cz+z*Math.cos(tilt),r,d,m);
      o.rotation.x+=tilt;
    }
    const count=[24,17,19][i], palette=palettes[i];
    for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count,dy=rad*Math.cos(a),dz=.054+rad*Math.sin(Math.PI/count);
      const r=rad*Math.sin(Math.PI/count)*.98;
      const geo=new T.SphereGeometry(r,16,12),n=geo.attributes.position.count;
      const tint=new T.Color(palette[j%palette.length]).convertSRGBToLinear(),colors=new Float32Array(n*3);
      for(let k=0;k<n;k++)tint.toArray(colors,k*3);
      geo.setAttribute('color',new T.BufferAttribute(colors,3));
      add(geo,beads,x+rad*Math.sin(a),cy+dy*Math.cos(tilt)-dz*Math.sin(tilt),cz+dy*Math.sin(tilt)+dz*Math.cos(tilt));
    }
  });
  joinStatic(parts,root);
  return root;
}

// One viewer for the wall, cabin navigation and settings. Nothing is mounted
// or downloaded for the full gallery until the first explicit visit.
function createJingYueShop(ui){
  const {photos,name,url,web}=SHOP_BRAND;
  const icon=(d,size=22)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const brand='<svg viewBox="0 0 48 48" class="jy-logo" fill="currentColor" aria-hidden="true"><path d="M28 4A20 20 0 1 0 44 27 16.8 16.8 0 0 1 28 4"/><path d="M30 7Q31 16 39 17Q31 18 30 27Q29 18 21 17Q29 16 30 7M41 2Q41 7 46 8Q41 8 41 13Q40 8 36 8Q40 7 41 2"/></svg>';
  const expand=icon('M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',16);
  const shrink=icon('M10 4v6H4m16 0h-6V4M4 14h6v6m4 0v-6h6',16);
  const shopBag=icon('M4 7h16l1 14H3L4 7Zm4 0V6a4 4 0 0 1 8 0v1m-1.7 4c-2.7-1.6-5.8.2-3.9 1.9.9.7 3.9.9 3.9 2.8 0 2.1-2.9 2.5-5 .9',24);
  const copyLabel=icon('M9 9h11v12H9zM5 15H3V3h11v2',16)+'複製賣場連結';
  const q=s=>ui.querySelector('.shop-'+s);
  let current=0,box,hero,photo,thumbs,returnTo,zoom=false,drag,dx=0,dy=0,ignoreClick=false,copyVersion=0,pressedInside=false;
  const number=i=>String(i).padStart(2,'0');
  function mount(){
    ui.innerHTML=`
    <section class="box" role="dialog" aria-modal="true" aria-labelledby="jy-title">
      <header class="shop-head">${brand}<div><h2 id="jy-title">${name}</h2><span>JING YUE</span></div>
        <small class="shop-maker">歐那的水晶小店</small>
        <button class="shop-close" aria-label="關閉水晶小店">${icon('M6 6l12 12M18 6 6 18')}</button>
      </header>
      <div class="shop-stage">
        <button class="shop-hero" aria-pressed="false" aria-label="放大實拍">
          <img draggable="false" alt="">
          <span class="shop-error" hidden>實拍暫時無法載入，請稍後再試</span>
          <span class="shop-zoom"></span>
        </button>
        <div class="shop-index"></div>
        <button class="shop-prev" aria-label="上一張實拍">${icon('M15 5l-7 7 7 7')}</button>
        <button class="shop-next" aria-label="下一張實拍">${icon('M9 5l7 7-7 7')}</button>
      </div>
      <div class="shop-caption" aria-live="polite" aria-atomic="true">
        <div><h3 class="shop-title"></h3><span class="shop-type"></span></div>
        <p class="shop-detail"></p>
        <p class="shop-stock">價格與現貨請見蝦皮賣場</p>
      </div>
      <div class="shop-rail" role="group" aria-label="挑選實拍照片">
        ${photos.map(f=>`<button class="shop-thumb" data-photo="${f.id}" aria-label="${f.title}・${f.kind}"><img src="${f.src}" alt="" draggable="false"></button>`).join('')}
      </div>
      <footer class="shop-footer">
        <a class="go" href="${url}" rel="noopener noreferrer" target="_blank">${shopBag}到蝦皮逛靜月之光${icon('M6 18 18 6M7 6h11v11',20)}</a>
        <button class="shop-copy" aria-live="polite">${copyLabel}</button>
        <a class="shop-link" href="${web}" target="_blank" rel="noopener noreferrer" hidden>${web}</a>
      </footer>
    </section>`;
    box=ui.querySelector('.box');hero=q('hero');photo=hero.querySelector('img');
    thumbs=[...box.querySelectorAll('.shop-thumb')];
    photo.onerror=()=>{photo.hidden=true;q('error').hidden=false;q('zoom').hidden=true;setZoom(false);};
    photo.onload=()=>{photo.hidden=false;q('error').hidden=true;q('zoom').hidden=false;};
    for(const t of thumbs){
      t.onclick=()=>show(+t.dataset.photo);
      const img=t.querySelector('img');
      const fail=()=>{img.hidden=true;t.textContent=photos.find(f=>f.id===+t.dataset.photo).title;};
      img.onerror=fail;
      if(img.complete&&!img.naturalWidth)fail();
    }
    q('close').onclick=close;
    q('next').onclick=()=>move(1);
    q('prev').onclick=()=>move(-1);
    q('copy').onclick=async()=>{
      const v=++copyVersion;
      try{
        await navigator.clipboard.writeText(web);
        if(v===copyVersion)q('copy').textContent='已複製賣場連結';
      }catch(_){
        // Read-only fields or clipboard permissions are not required to shop.
        if(v!==copyVersion)return;
        q('copy').hidden=true;q('link').hidden=false;q('link').focus({preventScroll:true});
      }
    };
    // The cabin opens on pointerup. On touchscreens the browser may deliver
    // the following synthetic click to the newly revealed photo or outbound link.
    ui.addEventListener('pointerdown',()=>{pressedInside=true;},true);
    ui.addEventListener('click',e=>{
      if(e.detail&&!pressedInside){e.preventDefault();e.stopImmediatePropagation();}
      pressedInside=false;
    },true);
    ui.addEventListener('click',e=>{if(e.target===ui)close();});
    hero.addEventListener('click',e=>{
      if((e.detail&&ignoreClick)||photo.hidden)return;
      setZoom(!zoom,e.detail?e.clientX:null,e.detail?e.clientY:null);
    });
    hero.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      ignoreClick=false;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx,dy};
      hero.setPointerCapture(e.pointerId);
    });
    hero.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(Math.abs(x)+Math.abs(y)>9)ignoreClick=true;
      if(zoom&&ignoreClick)pan(drag.dx+x,drag.dy+y);
    });
    hero.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;drag=null;
      if(Math.abs(x)+Math.abs(y)>9)ignoreClick=true;
      if(!zoom&&Math.abs(x)>Math.max(36,Math.abs(y)*1.15))move(x<0?1:-1);
    });
    hero.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null;});
    window.addEventListener('resize',()=>{
      if(ui.classList.contains('hidden'))return;
      if(zoom)pan(dx,dy);
      revealThumb();
    });
  }
  function pan(x,y){
    const lim=zoom?hero.clientWidth/2:0;
    dx=Math.max(-lim,Math.min(lim,x));dy=Math.max(-lim,Math.min(lim,y));
    photo.style.transform=zoom?'translate('+dx+'px,'+dy+'px) scale(2)':'';
  }
  function setZoom(on,x=null,y=null){
    const r=x===null?null:hero.getBoundingClientRect();
    zoom=on;drag=null;
    hero.setAttribute('aria-pressed',String(zoom));
    hero.setAttribute('aria-label',on?'縮小實拍':'放大實拍');
    q('zoom').innerHTML=on?shrink+'縮小':expand+'放大';
    pan(x===null?0:r.left+r.width/2-x,y===null?0:r.top+r.height/2-y);
  }
  function move(step){show(photos[(current+step+photos.length)%photos.length].id);}
  function show(id){
    const i=photos.findIndex(f=>f.id===id);
    current=i<0?0:i;
    const f=photos[current];
    setZoom(false);
    photo.alt=f.title+f.kind+'實拍';photo.src=f.src;
    q('title').textContent=f.title;q('type').textContent=f.kind;
    q('detail').textContent=f.detail;
    q('index').textContent='實拍  '+number(current+1)+' / '+number(photos.length);
    thumbs.forEach((t,n)=>t.setAttribute('aria-pressed',String(n===current)));
    revealThumb();
  }
  function revealThumb(){
    const rail=q('rail'),t=thumbs[current];
    rail.scrollLeft+=t.getBoundingClientRect().left+t.offsetWidth/2-rail.getBoundingClientRect().left-rail.clientWidth/2;
  }
  function key(e){
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();if(zoom)setZoom(false);else close();return;}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(e.key==='ArrowLeft'?-1:1);
      if(thumbs.includes(document.activeElement))thumbs[current].focus({preventScroll:true});
    }
    if(e.key==='Tab'){
      const items=[...box.querySelectorAll('button:not([hidden]),a:not([hidden])')];
      const n=items.indexOf(document.activeElement),step=e.shiftKey?-1:1;
      e.preventDefault();items[(n+items.length+step)%items.length].focus();
    }
  }
  function close(){
    ui.classList.add('hidden');copyVersion++;zoom=false;drag=null;
    window.removeEventListener('keydown',key,true);
    if(returnTo?.isConnected)returnTo.focus({preventScroll:true});
    returnTo=null;
  }
  return function open(id=5){
    if(!box)mount();
    if(ui.classList.contains('hidden'))returnTo=document.activeElement;
    pressedInside=false;ui.classList.remove('hidden');ignoreClick=false;copyVersion++;
    q('link').hidden=true;q('copy').hidden=false;q('copy').innerHTML=copyLabel;
    show(id);q('close').focus({preventScroll:true});
    window.addEventListener('keydown',key,true);
  };
}
