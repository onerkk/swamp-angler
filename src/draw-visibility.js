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
  // Dedicated, immutable shoreline geometry. A single draw spans trees on
  // opposite shores, so clipping only the first and last run wastes most
  // of the vertices. Use the generator's exact strip / tree boundaries.
  function shore(o,margin=0) {
    const g=o.geometry;
    if(!g.index || g.groups.length || g.drawRange.start || isFinite(g.drawRange.count))return;
    const boxes=[], p=g.attributes.position, idx=g.index;
    const ends=g.userData.shoreEnds;
    if(ends&&ends[ends.length-1]!==idx.count)return;
    for(let j=0;j<idx.count;){
      const b=new T.Box3(), end=ends?ends[boxes.length]:Math.min(j+chunk,idx.count);
      if(!(end>j&&end<=idx.count&&end%3===0))return;
      for(let i=j;i<end;i++)b.expandByPoint(point.fromBufferAttribute(p,idx.getX(i)));
      boxes.push(b.expandByScalar(margin+.01));
      j=end;
    }
    const views=new Map();
    if(ends)g.addEventListener('dispose',()=>{
      for(const {geo} of views.values()){
        // Only the index belongs to this view. Preserve shared GL buffers.
        geo.attributes={};geo.dispose();
      }
      views.clear();
    });
    items.push({o,boxes,shore:g,ends,views,idx,p,iv:idx.version,pv:p.version});
  }
  function trimRuns(e,camera){
    const {o,boxes,shore:g,ends,views}=e;
    let view=views.get(camera);
    if(!view){
      // The lake has just two stable cameras. Never accumulate temporary
      // camera resources when an extra photo / cutscene view is supplied.
      if(views.size>=2)return;
      const geo=new T.BufferGeometry();
      geo.attributes=g.attributes;geo.boundingBox=g.boundingBox;geo.boundingSphere=g.boundingSphere;
      const idx=new T.BufferAttribute(new g.index.array.constructor(g.index.count),1);
      idx.setUsage(T.DynamicDrawUsage);geo.setIndex(idx);geo.setDrawRange(0,0);
      view={geo,shown:new Uint8Array(boxes.length)};
      views.set(camera,view);
    }
    const {geo,shown}=view;
    let dirty=false;
    for(let i=0;i<boxes.length;i++){
      const visible=frustum.intersectsBox(boxes[i])?1:0;
      if(shown[i]!==visible){shown[i]=visible;dirty=true;}
    }
    if(dirty){
      const src=g.index.array,out=geo.index.array;
      let n=0;
      for(let i=0;i<ends.length;i++){
        if(!shown[i])continue;
        for(let j=i?ends[i-1]:0;j<ends[i];j++)out[n++]=src[j];
      }
      if(n){geo.index.updateRange.count=n;geo.index.needsUpdate=true;}
      geo.setDrawRange(0,n);
    }
    changes.push(e);
    if(!geo.drawRange.count)o.visible=false;
    else o.geometry=geo;
  }
  function trim(e,camera) {
    const {boxes,o,shore:g}=e;
    if(o.geometry!==g||g.drawRange.start||isFinite(g.drawRange.count)||
        g.index!==e.idx||e.idx.version!==e.iv||g.attributes.position!==e.p||e.p.version!==e.pv)return;
    if(e.ends)return trimRuns(e,camera);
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
  // The displaced surface is a polar mesh centred under the final lens.
  // Only references to visible triangles are packed. Never decimate or
  // reorder the original triangles (the water doesn't write depth).
  function water(o,uniforms) { items.push({o,uniforms,water:true}); }
  function prepareGrid(e,g){
    const {rings,segments}=g.userData.polarGrid, p=g.attributes.position;
    const blocks=[], span=10, bands=8;
    for(let start=1;start<rings;start+=bands){
      const end=Math.min(rings,start+bands), cells=[];
      for(let col=0;col<segments;col+=span){
        const stop=Math.min(segments,col+span), b=new T.Box3();
        // Include the adjoining ring and wraparound seam at 2 pi.
        for(let r=start;r<=end;r++)for(let i=col;i<=stop;i++)
          b.expandByPoint(point.fromBufferAttribute(p,1+(r-1)*segments+i%segments));
        b.expandByScalar(.03);
        cells.push({b,col,stop,shown:null});
      }
      blocks.push({start,end,cells});
    }
    const packed=new T.BufferGeometry();
    packed.setAttribute('position',p);
    const index=new T.BufferAttribute(new g.index.array.constructor(g.index.count),1);
    index.setUsage(T.DynamicDrawUsage);
    packed.setIndex(index);
    g.addEventListener('dispose',function release(){
      g.removeEventListener('dispose',release);
      packed.deleteAttribute("position");
      packed.dispose();
      if(e.source===g)e.source=e.packed=e.blocks=null;
    });
    e.blocks=blocks;e.source=g;e.packed=packed;
  }
  function trimWater(e) {
    const {o,uniforms}=e,g=o.geometry;
    if(!g.userData.polarGrid||g.drawRange.start||isFinite(g.drawRange.count))return;
    if(e.source!==g)prepareGrid(e,g);
    const {segments,lakeAmplitude,seaAmplitude}=g.userData.polarGrid;
    const z=uniforms.uWind.value.z;
    const height=.03+Math.abs(uniforms.uSea.value>.5?
      seaAmplitude*(.55+1.3*z+1.5*Math.max(0,z-.6)):lakeAmplitude*(.45+1.8*z));
    let changed=false;
    for(const block of e.blocks)for(const cell of block.cells){
      cell.b.min.y=-height;cell.b.max.y=height;
      const shown=frustum.intersectsBox(cell.b);
      if(shown!==cell.shown){cell.shown=shown;changed=true;}
    }
    if(changed){
      const index=e.packed.index, out=index.array, src=g.index.array;
      let n=segments*3;
      for(let i=0;i<n;i++)out[i]=src[i];
      for(const {start,end,cells} of e.blocks){
        for(let r=start;r<end;r++){
          const base=segments*(3+6*(r-1));
          for(const cell of cells){
            if(!cell.shown)continue;
            const until=base+cell.stop*6;
            for(let j=base+cell.col*6;j<until;j++)out[n++]=src[j];
          }
        }
      }
      index.updateRange.count=n;
      index.needsUpdate=true;
      e.packed.setDrawRange(0,n);
    }
    changes.push(e);
    o.geometry=e.packed;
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
        if(e.water)trimWater(e);else if(e.shore)trim(e,camera);else pack(e);
      }
      return render();
    } finally {
      for(const e of changes){
        const {o}=e;
        if(e.water){o.geometry=e.source;continue;}
        o.visible=true;
        if(e.shore){if(e.ends)o.geometry=e.shore;else e.shore.setDrawRange(0,Infinity);continue;}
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
  return {add,shore,water,draw};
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
