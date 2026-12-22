// Only opt in leaf meshes with known shader motion. A view through the lake
// uses an oblique clip plane, so compute its visibility separately from the eye.
// Neither game state nor the full instance list is replaced across frames.
function createDrawVisibility(T) {
  const items=[], changes=[], clip=new T.Matrix4(), view=new T.Matrix4();
  const frustum=new T.Frustum(), m=new T.Matrix4(), point=new T.Vector3();
  const chunk=3*128;
  let busy=false;
  function add(o,margin=0,active=null) {
    if (!o.isInstancedMesh || o.children.length ||
        Object.values(o.geometry.attributes).some(a=>a.isInstancedBufferAttribute || a.data?.isInstancedInterleavedBuffer)) return;
    items.push({o,margin,active,boxes:[],version:-1,packed:false});
  }
  // Dedicated, immutable shoreline geometry. Trim invisible runs of triangles
  // at either end without changing the index buffer, material, or draw count.
  function shore(o,margin=0) {
    const g=o.geometry;
    if(!g.index || g.groups.length || g.drawRange.start || isFinite(g.drawRange.count))return;
    const boxes=[], p=g.attributes.position, idx=g.index;
    for(let j=0;j<idx.count;j+=chunk){
      const b=new T.Box3(), end=Math.min(j+chunk,idx.count);
      for(let i=j;i<end;i++)b.expandByPoint(point.fromBufferAttribute(p,idx.getX(i)));
      boxes.push(b.expandByScalar(margin+.01));
    }
    items.push({o,boxes,shore:g});
  }
  function trim(e) {
    const {boxes,o,shore:g}=e;
    if(o.geometry!==g||g.drawRange.start||isFinite(g.drawRange.count))return;
    let lo=0,hi=boxes.length;
    while(lo<hi&&!frustum.intersectsBox(boxes[lo]))lo++;
    while(hi>lo&&!frustum.intersectsBox(boxes[hi-1]))hi--;
    if(lo===0&&hi===boxes.length)return;
    changes.push(e);
    if(lo===hi)o.visible=false;
    else g.setDrawRange(lo*chunk, Math.min(hi*chunk,g.index.count)-lo*chunk);
  }
  function pack(e) {
    const {o,boxes}=e, n=o.count, a=o.instanceMatrix, c=o.instanceColor, g=o.geometry;
    if(!n || a.count<n || c&&c.count<n)return;
    if(e.geo!==g || e.version!==a.version || e.n!==n) {
      e.geo=g;e.version=a.version;e.n=n;
      if(!g.boundingBox)g.computeBoundingBox();
      for(let i=0;i<n;i++){
        const b=boxes[i]||(boxes[i]=new T.Box3());
        o.getMatrixAt(i,m);
        b.copy(g.boundingBox).applyMatrix4(m).expandByScalar(e.margin+.01);
      }
    }
    let k=0;
    for(let i=0;i<n;i++){
      if(!frustum.intersectsBox(boxes[i]))continue;
      if(i!==k){
        if(!e.packed){
          if(!e.mat||e.mat.length!==a.array.length)e.mat=a.array.slice();
          else e.mat.set(a.array);
          if(c){
            if(!e.rgb||e.rgb.length!==c.array.length)e.rgb=c.array.slice();
            else e.rgb.set(c.array);
          }
          e.packed=true;
        }
        a.array.copyWithin(16*k,16*i,16*i+16);
        if(c)c.array.copyWithin(3*k,3*i,3*i+3);
      }
      k++;
    }
    if(k===n)return;
    changes.push(e);
    if(e.packed){a.needsUpdate=true;if(c)c.needsUpdate=true;}
    if(!k)o.visible=false;
    o.count=k;
  }
  function draw(camera,render) {
    if(busy || camera.isArrayCamera)return render();
    busy=true;
    try{
      camera.updateWorldMatrix(true,false);
      view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      for(const e of items) {
        const o=e.o;
        // A caster behind the viewer may still cast onto visible water.
        if(!o.visible || (e.active&&!e.active()) || o.castShadow || !o.parent || !camera.layers.test(o.layers))continue;
        o.updateWorldMatrix(true,false);
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(view,o.matrixWorld));
        if(e.shore)trim(e);else pack(e);
      }
      return render();
    } finally {
      for(const e of changes){
        const {o}=e;
        o.visible=true;
        if(e.shore){e.shore.setDrawRange(0,Infinity);continue;}
        o.count=e.n;
        if(!e.packed)continue;
        const a=o.instanceMatrix,c=o.instanceColor;
        a.array.set(e.mat);a.needsUpdate=true;
        e.version=a.version;e.packed=false;
        if(c){c.array.set(e.rgb);c.needsUpdate=true;}
      }
      changes.length=0;
      busy=false;
    }
  }
  return {add,shore,draw};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createDrawVisibility};

// A sun-depth pass may include objects outside both eye and reflection
// frusta. Compare casters in traversal order. Animated/deformed casters
// always retain the original turn-triggered refresh.
function createShadowView(T){
  const light=new T.Vector3(), eye=new T.Vector3(), look=new T.Vector3(), v=new T.Vector3();
  const casters=[];
  let n=0,dirty=false,recording=false,mask=0;
  function different(a,b,scale){
    return Math.round(a.x*scale)!==Math.round(b.x*scale)||
      Math.round(a.y*scale)!==Math.round(b.y*scale)||
      Math.round(a.z*scale)!==Math.round(b.z*scale);
  }
  function visit(o){
    if(dirty || !o.castShadow || !(o.layers.mask&mask) || !o.geometry)return;
    const g=o.geometry;
    if(!recording && (o.isSkinnedMesh||o.morphTargetInfluences?.length||o.customDepthMaterial)){
      dirty=true;return;
    }
    const i=n++, pos=g.attributes.position?.version, inst=o.instanceMatrix?.version;
    if(recording){
      const r=casters[i]||(casters[i]={matrix:new T.Matrix4()});
      r.id=o.id;r.geo=g.id;r.pos=pos;r.inst=inst;r.count=o.count;
      r.matrix.copy(o.matrixWorld);
    }else{
      const r=casters[i];
      dirty=!r||r.id!==o.id||r.geo!==g.id||r.pos!==pos||r.inst!==inst||
            r.count!==o.count||!r.matrix.equals(o.matrixWorld);
    }
  }
  function scan(camera,scene,record){
    n=0;dirty=false;recording=record;mask=camera.layers.mask;
    scene.traverseVisible(visit);
    if(record)casters.length=n;
    return dirty||n!==casters.length;
  }
  function capture(camera,dir,scene){
    light.copy(dir);camera.getWorldPosition(eye);camera.getWorldDirection(look);
    scan(camera,scene,true);
  }
  function changed(camera,dir,scene,stage){
    if(different(dir,light,300)||different(camera.getWorldPosition(v),eye,5))return true;
    if(!different(camera.getWorldDirection(v),look,30))return false;
    return stage||scan(camera,scene,false);
  }
  return {capture,changed};
}
if(typeof module!=='undefined'&&module.exports)module.exports.createShadowView=createShadowView;
