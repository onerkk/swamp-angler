/* Above-water fragments and underwater radiance are rendered separately. The water
   shader transmits the underwater target, then applies its reflection on top. */
function createSubmergedVisibility(T){
  const banks=new Map(),fish=new Map(),changed=[],hidden=[];
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3(),part=new T.Box3();
  // waterSample's maximum lake strength is .45 + 1.8 * 1. Allow another
  // 2.5 cm for transform / interpolation roundoff. No sea meshes opt in.
  const amplitude=typeof WATER_WAVES==='undefined'?Infinity:
    WATER_WAVES.lake.reduce((sum,w)=>sum+Math.abs(w[1]),0);
  const crest=amplitude*(.45+1.8)+.025;
  let sides=new Uint8Array(0),wet=new Uint32Array(0),dry=new Uint32Array(0);
  function add(o,staticLake){
    if(staticLake&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!banks.has(o))
      banks.set(o,{o,material:o.material,variants:new Map()});
    if(o.isSkinnedMesh&&o.parent?.userData.rig?.grp===o.parent)fish.set(o,o.material);
  }
  function remove(o){
    fish.delete(o);
    const entry=banks.get(o);
    if(entry)for(const item of entry.variants.values())item.release();
    banks.delete(o);
  }
  // Only rigid scans opt in. Each LOD keeps its exact vertex attributes,
  // winding and triangle order. Triangles touching any possible waterline
  // are in BOTH lists. The original, uncut geometry still casts shadows.
  function prepare(o,g,variants){
    const p=g.attributes.position,idx=g.index.array,e=o.matrixWorld.elements;
    if(sides.length<p.count)sides=new Uint8Array(p.count);
    if(wet.length<idx.length){wet=new Uint32Array(idx.length);dry=new Uint32Array(idx.length);}
    for(let i=0;i<p.count;i++){
      const y=e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13];
      sides[i]=y>crest?2:y< -crest?1:3;
    }
    let n=0,d=0;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      const mask=sides[a]|sides[b]|sides[c];
      if(mask&1){wet[n++]=a;wet[n++]=b;wet[n++]=c;}
      if(mask&2){dry[d++]=a;dry[d++]=b;dry[d++]=c;}
    }
    function subset(indices,count){
      if(count===0)return null;
      if(count===idx.length)return g;
      const view=new T.BufferGeometry();view.attributes=g.attributes;
      view.boundingBox=g.boundingBox;view.boundingSphere=g.boundingSphere;
      const Index=p.count<65535?Uint16Array:Uint32Array;
      view.setIndex(new T.BufferAttribute(new Index(indices.subarray(0,count)),1));
      return view;
    }
    const below=subset(wet,n),above=subset(dry,d);
    function release(){
      g.removeEventListener('dispose',release);
      variants.delete(g);
      // r128 deletes all attribute buffers on geometry disposal. The view
      // owns just the index, so detach the shared attributes first.
      for(const view of [below,above])if(view&&view!==g){view.attributes={};view.dispose();}
    }
    g.addEventListener('dispose',release);
    const item={below,above,release,world:o.matrixWorld.clone(),p,version:p.version,index:g.index,iv:g.index.version};
    variants.set(g,item);
    return item;
  }
  // rigFish uses nonnegative normalised weights. Its skinned vertices lie
  // inside the union's enclosing box, even when the tail crosses the frustum.
  // Attached binding cancels matrixWorld against bindMatrixInverse.
  function outside(o,trough){
    const g=o.geometry,s=o.skeleton;
    if(!s?.bones.length||o.bindMode!=='attached'||o.morphTargetInfluences?.length||
       !o.material.skinning||o.material.displacementMap||o.parent?.userData.rig?.grp!==o.parent)return false;
    if(!g.boundingBox)g.computeBoundingBox();
    bounds.makeEmpty();
    for(let i=0;i<s.bones.length;i++){
      matrix.multiplyMatrices(s.bones[i].matrixWorld,s.boneInverses[i]).multiply(o.bindMatrix);
      bounds.union(part.copy(g.boundingBox).applyMatrix4(matrix));
    }
    bounds.expandByScalar(.05);
    return bounds.max.y<trough||!frustum.intersectsBox(bounds);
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
  function cullFish(cam,shadows,trough=-Infinity){
    const mask=cam.layers.mask;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(const [o,material] of fish){
      // The shadow camera may still see a fish behind the viewing camera.
      if(shadows&&o.castShadow)continue;
      if(active(o,mask)&&outside(o,o.material===material?trough:-Infinity))hide(o,mask);
    }
  }
  function boundedLake(U){
    const z=U.uWind.value.z;
    return U.uSea.value===0&&z>=0&&z<=1&&isFinite(crest);
  }
  function cullScans(below,shadows){
    // Amortise first use and LOD changes. Build at most one pair per
    // transmission pass. Reflections can use a different, unprepared LOD.
    let built=false;
    for(const entry of banks.values()){
      const o=entry.o;
      const g=o.geometry,m=o.material;
      if((shadows&&o.castShadow)||!active(o,below?2:1)||m!==entry.material||Array.isArray(m)||m.displacementMap||
        !g.index||g.groups.length||g.drawRange.start||isFinite(g.drawRange.count)||
        g.attributes.position.normalized||o.morphTargetInfluences?.length)continue;
      let item=entry.variants.get(g);
      if(!item){
        if(!below||built||(o.frustumCulled&&!frustum.intersectsObject(o)))continue;
        item=prepare(o,g,entry.variants);built=true;
      }
      if(item.p!==g.attributes.position||item.version!==item.p.version||
         item.index!==g.index||item.iv!==g.index.version||!item.world.equals(o.matrixWorld))continue;
      const view=below?item.below:item.above;
      if(!view)hide(o,below?2:1);
      else if(view!==g){changed.push(o,g);o.geometry=view;}
    }
  }
  function begin(cam,U){
    cullFish(cam,false);
    if(boundedLake(U))cullScans(true,false);
  }
  function end(){
    for(let i=0;i<changed.length;i+=2)changed[i].geometry=changed[i+1];
    changed.length=0;restore(0);
  }
  function drawFish(cam,U,R,draw){
    if(cam.layers.mask!==1||hidden.length||changed.length)return draw();
    const sm=R.shadowMap,shadows=sm.needsUpdate||sm.autoUpdate,render=sm.render;
    // In r128 projectObject builds the eye list (including each geometry)
    // BEFORE shadowMap.render traverses the scene independently. Restore the
    // complete meshes at that boundary. On other revisions keep all casters.
    const split=shadows&&T.REVISION==='128'&&R.renderLists&&typeof render==='function';
    const keep=shadows&&!split,lake=boundedLake(U);
    try{
      cullFish(cam,keep,lake?-(amplitude*(.45+1.8*U.uWind.value.z)+.025):-Infinity);
      if(lake)cullScans(false,keep);
      if(split&&(hidden.length||changed.length)){
        sm.render=function(lights,scene,camera){
          // projectObject also uploads the current pose. A fish removed from
          // the eye list must still cast its animated, not last frame's, shape.
          for(let i=0;i<hidden.length;i+=2){
            const o=hidden[i];
            if(o.castShadow&&o.isSkinnedMesh)o.skeleton.update();
          }
          end();
          sm.render=render;
          return render.call(this,lights,scene,camera);
        };
      }
      return draw();
    }finally{
      if(split)sm.render=render;
      end();
    }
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
    const clear=!!mat.userData.clearWater;   // 熱帶礁盤的水很清：珊瑚不能像湖底的東西那樣兩公尺就看不見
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
          float waterFade=exp(-subDepth*${clear?'.13':'mix(1.05,.5,uSubSea)'});
          gl_FragColor.rgb=mix(gl_FragColor.rgb,${clear?'vec3(.03,.20,.19)':'vec3(.025,.09,.075)'},1.0-exp(-subDepth*${clear?'.15':'.55'}));
          gl_FragColor.a*=waterFade;
          if(uSubSolid>.5)gl_FragColor.rgb*=gl_FragColor.a;
        }
      }`);
    };
    mat.customProgramCacheKey=()=>key()+(solid?'|submerged-v2s':'|submerged-v2')+(clear?'c':'');mat.needsUpdate=true;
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
    if(scene.autoUpdate!==false||scene.overrideMaterial||R.xr?.isPresenting||view.isArrayCamera||pass.value!==0)return draw();
    return visibility.drawFish(view,U,R,draw);
  }
  return{add,remove,render,drawFish,pass,target:rt};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSubmergedRenderer};
