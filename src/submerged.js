/* Above-water fragments and underwater radiance are rendered separately. The water
   shader transmits the underwater target, then applies its reflection on top. */
function createSubmergedVisibility(T){
  const banks=new Map(),fish=new Set(),changed=[],hidden=[];
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3(),part=new T.Box3();
  // waterSample's maximum lake strength is .45 + 1.8 * 1. Allow another
  // 2.5 cm for transform / interpolation roundoff. No sea meshes opt in.
  const crest=typeof WATER_WAVES==='undefined'?Infinity:
    WATER_WAVES.lake.reduce((sum,w)=>sum+Math.abs(w[1])*(.45+1.8),.025);
  let wet=new Uint8Array(0),indices=new Uint32Array(0);
  function add(o,staticLake){
    if(staticLake&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!banks.has(o))
      banks.set(o,{o,material:o.material,variants:new Map()});
    if(o.isSkinnedMesh&&o.parent?.userData.rig?.grp===o.parent)fish.add(o);
  }
  function remove(o){
    fish.delete(o);
    const entry=banks.get(o);
    if(entry)for(const item of entry.variants.values())item.release();
    banks.delete(o);
  }
  // Only rigid scans opt in. Each LOD keeps its exact vertex attributes,
  // winding and triangle order. Drop a face only if all three vertices are
  // permanently above the highest possible fragment clipping plane.
  function prepare(o,g,variants){
    const p=g.attributes.position,idx=g.index.array,e=o.matrixWorld.elements;
    if(wet.length<p.count)wet=new Uint8Array(p.count);
    if(indices.length<idx.length)indices=new Uint32Array(idx.length);
    for(let i=0;i<p.count;i++)
      wet[i]=e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13]<=crest;
    let n=0;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if(wet[a]||wet[b]||wet[c]){indices[n++]=a;indices[n++]=b;indices[n++]=c;}
    }
    let view=g;
    if(n===0)view=null;
    else if(n<idx.length){
      view=new T.BufferGeometry();view.attributes=g.attributes;
      view.boundingBox=g.boundingBox;view.boundingSphere=g.boundingSphere;
      const Index=p.count<65535?Uint16Array:Uint32Array;
      view.setIndex(new T.BufferAttribute(new Index(indices.subarray(0,n)),1));
    }
    function release(){
      g.removeEventListener('dispose',release);
      variants.delete(g);
      // r128 deletes all attribute buffers on geometry disposal. The view
      // owns just the index, so detach the shared attributes first.
      if(view&&view!==g){view.attributes={};view.dispose();}
    }
    g.addEventListener('dispose',release);
    const item={view,release,world:o.matrixWorld.clone(),p,version:p.version,index:g.index,iv:g.index.version};
    variants.set(g,item);
    return item;
  }
  // rigFish uses nonnegative normalised weights. Its skinned vertices lie
  // inside the union's enclosing box, even when the tail crosses the frustum.
  // Attached binding cancels matrixWorld against bindMatrixInverse.
  function outside(o){
    const g=o.geometry,s=o.skeleton;
    if(!s?.bones.length||o.bindMode!=='attached'||o.morphTargetInfluences?.length||
       !o.material.skinning||o.material.displacementMap||o.parent?.userData.rig?.grp!==o.parent)return false;
    if(!g.boundingBox)g.computeBoundingBox();
    bounds.makeEmpty();
    for(let i=0;i<s.bones.length;i++){
      matrix.multiplyMatrices(s.bones[i].matrixWorld,s.boneInverses[i]).multiply(o.bindMatrix);
      bounds.union(part.copy(g.boundingBox).applyMatrix4(matrix));
    }
    return !frustum.intersectsBox(bounds.expandByScalar(.05));
  }
  function active(o,mask){
    if(!(o.layers.mask&mask))return false;
    for(let p=o;p;p=p.parent)if(!p.visible)return false;
    return true;
  }
  function hide(o,mask){hidden.push(o,o.layers.mask);o.layers.mask&=~mask;}
  function restore(start){
    for(let i=start;i<hidden.length;i+=2)hidden[i].layers.mask=hidden[i+1];
    hidden.length=start;
  }
  function cullFish(cam,shadows){
    const mask=cam.layers.mask;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(const o of fish){
      // The shadow camera may still see a fish behind the viewing camera.
      if(shadows&&o.castShadow)continue;
      if(active(o,mask)&&outside(o))hide(o,mask);
    }
  }
  function drawFish(cam,shadows,draw){
    const start=hidden.length;
    try{cullFish(cam,shadows);return draw();}finally{restore(start);}
  }
  function begin(cam,U){
    cullFish(cam,false);
    if(U.uSea.value!==0||!(U.uWind.value.z>=0&&U.uWind.value.z<=1)||!isFinite(crest))return;
    // Amortise first use and LOD changes. Unprepared scans draw in full.
    let built=false;
    for(const entry of banks.values()){
      const o=entry.o;
      const g=o.geometry,m=o.material;
      if(!active(o,2)||m!==entry.material||Array.isArray(m)||m.displacementMap||
        !g.index||g.groups.length||g.drawRange.start||isFinite(g.drawRange.count)||
        g.attributes.position.normalized||o.morphTargetInfluences?.length)continue;
      let item=entry.variants.get(g);
      if(!item){
        if(built||(o.frustumCulled&&!frustum.intersectsObject(o)))continue;
        item=prepare(o,g,entry.variants);built=true;
      }
      if(item.p!==g.attributes.position||item.version!==item.p.version||
         item.index!==g.index||item.iv!==g.index.version||!item.world.equals(o.matrixWorld))continue;
      if(!item.view)hide(o,2);
      else if(item.view!==g){changed.push(o,g);o.geometry=item.view;}
    }
  }
  function end(){
    for(let i=0;i<changed.length;i+=2)changed[i].geometry=changed[i+1];
    changed.length=0;restore(0);
  }
  return {add,remove,begin,end,drawFish};
}

function createSubmergedRenderer({renderer:R,scene,camera,U,WU}){
  const T=THREE,roots=new Set(),patched=new WeakSet(),pass={value:0},solidMats=new Map();
  const visibility=createSubmergedVisibility(T);
  // 跟螢幕一樣用 sRGB 編碼：倒影、水下、主畫面三個階段的輸出編碼一致，每個材質就不會每幀在兩種著色器設定之間來回切換（那會讓 three.js 每幀重算程式鍵值、製造大量垃圾）
  const rt=new T.WebGLRenderTarget(4,4,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:true,encoding:T.sRGBEncoding});
  let lightScanAt=-Infinity,lastPass=-Infinity,lastWidth=0,lastHeight=0;
  const clearColor=new T.Color(),cam=new T.PerspectiveCamera(),size=new T.Vector2();cam.layers.set(1);cam.matrixAutoUpdate=false;
  WU.uSubmerged={value:rt.texture};WU.uSubmergedSize={value:new T.Vector2(1,1)};WU.uSubmergedOn={value:0};
  // solid：人形角色這類不透明的模型保留深度寫入，否則頭髮、手臂、身體前後次序會錯亂；水下那一層改把顏色預先乘上透明度（不透明材質不做混色，直接寫進去）
  function patch(mat,solid){
    if(patched.has(mat))return;patched.add(mat);
    const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey.bind(mat);
    solid=!!solid;const solidU={value:solid?1:0};if(solid){
      solidMats.set(mat,solidU);
      mat.addEventListener('dispose',function detach(){
        solidMats.delete(mat);mat.removeEventListener('dispose',detach);
      });
    }
    if(!solid){mat.transparent=true;mat.depthWrite=false;}
    mat.onBeforeCompile=(s,r)=>{
      if(prev)prev(s,r);
      Object.assign(s.uniforms,{uSubSolid:solidU,uSubPass:pass,uSubTime:U.uTime,uSubWind:U.uWind,uSubSea:U.uSea});
      // Both layers use the same animated world point. When optics is present
      // sample once, even on flat/low-detail settings where only immersion needs it.
      const shared=s.vertexShader.includes('#define SWAMP_WATER_OPTICS')&&
        s.fragmentShader.includes('#ifdef SWAMP_SHARE_OPTICS_WAVE')&&
        s.uniforms.uOptTime===U.uTime&&s.uniforms.uOptWind===U.uWind&&s.uniforms.uOptSea===U.uSea;
      if(!shared)s.vertexShader='varying vec3 vSubWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 subVertex=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
        subVertex=instanceMatrix*subVertex;
        #endif
        vSubWorld=(modelMatrix*subVertex).xyz;`);
      const header=shared?'#define SWAMP_SHARE_OPTICS_WAVE\n':'varying vec3 vSubWorld;\n'+waterWaveGLSL();
      const depth=shared?'subWave-vOptWorld.y':'waterSample(vSubWorld.xz,uSubTime,uSubWind,uSubSea).y-vSubWorld.y';
      s.fragmentShader=header+'\nuniform float uSubPass,uSubTime,uSubSea,uSubSolid;\nuniform vec3 uSubWind;\n'+s.fragmentShader.replace(/}\s*$/,`
        float subDepth=${depth};
        if(uSubPass==0.0){if(subDepth>0.0)discard;}
        else if(uSubPass>.5){
          if(subDepth<=0.0)discard;
          float waterFade=exp(-subDepth*mix(1.05,.5,uSubSea));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.025,.09,.075),1.0-exp(-subDepth*.55));
          gl_FragColor.a*=waterFade;
          if(uSubSolid>.5)gl_FragColor.rgb*=gl_FragColor.a;
        }
      }`);
    };
    mat.customProgramCacheKey=()=>key()+(solid?'|submerged-v2s':'|submerged-v2');mat.needsUpdate=true;
  }
  function add(root,opt){
    if(!root)return;roots.add(root);const solid=!!(opt&&opt.solid);root.traverse(o=>{
      if(!o.isMesh)return;o.layers.enable(1);visibility.add(o,opt?.staticLake);
      for(const mat of(Array.isArray(o.material)?o.material:[o.material]))if(mat)patch(mat,solid);
    });
  }
  function remove(root){if(roots.delete(root))root.traverse(visibility.remove);}
  function render(){
    if(!roots.size){WU.uSubmergedOn.value=0;return;}
    R.getDrawingBufferSize(size);// 手機上水下那一層最長邊 ≤1024：透過水面看到的東西本來就被折射模糊，全解析度只是多畫一倍像素
const mobile=!!window.__resourcePolicy?.mobile,cap=mobile?(window.__gfxStatus&&window.__gfxStatus.level>=6?1024:window.__GFX==='low'?640:768):(window.__gfxStatus&&window.__gfxStatus.level===7?1536:window.__GFX==='low'?768:1024),scale=Math.min(window.__waterQuality??(window.__GFX==='low'?.5:.85),cap/Math.max(size.x,size.y)),w=Math.max(64,Math.round(size.x*scale)),h=Math.max(64,Math.round(size.y*scale));
    const resized=rt.width!==w||rt.height!==h;
    if(!resized&&lastWidth===w&&lastHeight===h&&U.uTime.value-lastPass+1e-6<1/(window.__effectBudget?.transmissionHz||120)){WU.uSubmergedOn.value=1;return;}
    WU.uSubmergedOn.value=0;if(resized)rt.setSize(w,h);WU.uSubmergedSize.value.copy(size);
    camera.updateWorldMatrix(true,false);
    cam.matrix.copy(camera.matrixWorld);cam.matrixWorld.copy(camera.matrixWorld);cam.matrixWorldInverse.copy(camera.matrixWorldInverse);
    cam.projectionMatrix.copy(camera.projectionMatrix);cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    cam.near=camera.near;cam.far=camera.far;
    if(U.uTime.value>=lightScanAt){scene.traverse(o=>{if(o.isLight)o.layers.enable(1);});lightScanAt=U.uTime.value+1;}
    const target=R.getRenderTarget(),color=R.getClearColor(clearColor),alpha=R.getClearAlpha(),background=scene.background,exposure=R.toneMappingExposure,shadows=R.shadowMap.autoUpdate,shadowRequest=R.shadowMap.needsUpdate;
    try{
      R.shadowMap.needsUpdate=false;pass.value=1;scene.background=null;R.toneMappingExposure=-1;R.shadowMap.autoUpdate=false;
      // 實心模式的材質：當下不透明（不混色）才需要自己把顏色乘上透明度；正在淡入淡出的透明狀態交給混色處理
      for(const [m,u] of solidMats)u.value=m.transparent?0:1;
      // b.js freezes the freshly updated world transforms for ordinary frames.
      // Skip culling during staged scenes that move actors between renders.
      if(scene.autoUpdate===false&&!R.xr?.isPresenting)visibility.begin(cam,U);
      R.setRenderTarget(rt);R.setClearColor(0,0);
      if(!R.autoClear||!R.autoClearColor||!R.autoClearDepth)R.clear();
      R.render(scene,cam);lastWidth=w;lastHeight=h;lastPass=U.uTime.value;WU.uSubmergedOn.value=1;
    }finally{
      visibility.end();
      pass.value=0;R.setRenderTarget(target);R.setClearColor(color,alpha);scene.background=background;R.toneMappingExposure=exposure;R.shadowMap.autoUpdate=shadows;R.shadowMap.needsUpdate=shadowRequest;
    }
  }
  function drawFish(view,draw){
    if(scene.autoUpdate!==false||R.xr?.isPresenting||view.isArrayCamera)return draw();
    return visibility.drawFish(view,R.shadowMap.needsUpdate||R.shadowMap.autoUpdate,draw);
  }
  return{add,remove,render,drawFish,pass,target:rt};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSubmergedRenderer};
