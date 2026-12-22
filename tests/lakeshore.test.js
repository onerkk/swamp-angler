const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {lakeCove,coveSedges}=require('../src/lakeshore.js');

const cove=lakeCove(T);
const {geometry:g,surface,shoreZ}=cove;
const p=g.attributes.position;

test('bank triangles face up and no exposed edge reaches the visible waterline',()=>{
  // Cancel reversed edges in the index buffer. A gap in the middle of the
  // bank leaves unmatched edges too, even when the outer rectangle is buried.
  const open=new Set(),idx=g.index.array;
  assert(idx.length>0&&idx.length%3===0);
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const ny=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-
      (p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
    assert(ny>0,'degenerate or downward-facing bank');
    for(let j=0;j<3;j++){
      const u=idx[i+j],v=idx[i+(j+1)%3];
      if(!open.delete(v*p.count+u))open.add(u*p.count+v);
    }
  }
  assert(open.size>0);
  for(const key of open){
    const a=Math.floor(key/p.count),b=key%p.count;
    assert(Math.max(p.getY(a),p.getY(b))<-.45,'bank ends above the low-water line');
  }
});

test('planting height agrees with a vertical ray on both sides of the mesh diagonal',()=>{
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial());
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const top=g.boundingBox.max.y+1;
  for(const x of [-35.47,-18.13,-10.78,-8.7,-4.37,.19,5.22,9.73,12.71,19.45,37.66]){
    const z=shoreZ(x);
    assert(Math.abs(surface(x,z))<.12,'nominal shoreline must meet the lake');
    for(const dz of [-.31,.14,.93,2.11]){
      ray.ray.origin.set(x,top,z+dz);
      const [hit]=ray.intersectObject(mesh);
      assert(hit,'missing bank triangle near the shoreline');
      assert(Math.abs(hit.point.y-surface(x,z+dz))<1e-5,'root height differs from rendered soil');
    }
  }
  for(const x of [g.boundingBox.min.x-1,g.boundingBox.max.x+1])
    assert(surface(x,0)<-.5,'out-of-range samples must stay submerged');
});

test('pier joins the path at the back and the fishing end remains over water',()=>{
  // The planks in src/c.js run from z=-3.2 to z=6.025, with a little
  // randomized width and a minimum underside elevation of .7725 metres.
  for(const x of [-1.31,-1,0,1,1.31]){
    assert(surface(x,-3.2)<-.5);
    for(let z=-3.2;z<=6.12;z+=.05)assert(surface(x,z)<.7725,'ground intersects a plank');
    assert(surface(x,6.025)>.70,'landward end of bridge floats above path');
  }
});

test('water shader samples the matching height texels and no bank tint leaks off the grid',()=>{
  const {tex,uvMap}=cove;
  const {data,width,height}=tex.image;
  assert.equal(width*height,p.count);
  assert.equal(tex.flipY,false);
  assert.equal(tex.wrapS,T.ClampToEdgeWrapping);
  assert.equal(tex.wrapT,T.ClampToEdgeWrapping);
  let shallow=0;
  for(let i=0;i<p.count;i++){
    const row=Math.floor(i/width),col=i%width;
    // Mirror the world-space UV and height decode in SH.waterFS.
    const u=(p.getX(i)+uvMap.x)*uvMap.z,v=(p.getZ(i)+uvMap.y)*uvMap.w;
    assert(Math.abs(u*width-.5-col)<1e-4&&Math.abs(v*height-.5-row)<1e-4);
    const y=p.getY(i),h=(data[4*i]/255-.5)*2.5,weight=data[4*i+1];
    assert(Math.abs(h-T.MathUtils.clamp(y,-1.25,1.25))<.005);
    if(!col||!row||col===width-1||row===height-1)
      assert.equal(weight,0,'clamped outer texels darken the open lake');
    if(Math.abs(y)<.05){
      assert(weight>128,'bank tint missing at waterline');
      shallow++;
    }
  }
  assert(shallow>0);
});

test('every sedge blade has its root below the local slope and the pier path stays clear',()=>{
  const sedges=coveSedges(T,cove,{uTime:{value:0},uWind:{value:new T.Vector3()}});
  assert(sedges.isInstancedMesh&&sedges.count>0);
  const mat=new T.Matrix4(),v=new T.Vector3(),blades=sedges.geometry.attributes.position;
  const roots=[];
  for(let j=0;j<blades.count;j++)if(blades.getY(j)===0)roots.push(j);
  assert(roots.length>0);
  for(let i=0;i<sedges.count;i++){
    sedges.getMatrixAt(i,mat);
    v.setFromMatrixPosition(mat);
    assert(surface(v.x,v.z)-v.y<.16,'tuft buried below the bank');
    // A planted centre alone cannot prevent downhill roots floating in air.
    for(const j of roots){
      v.fromBufferAttribute(blades,j).applyMatrix4(mat);
      assert(Math.abs(v.x)>1.35,'sedge intrudes on the pier');
      assert(v.y<=surface(v.x,v.z)+1e-5,'blade starts above the soil');
    }
  }
});

test('local contact shade only darkens terrain within the requested radius',()=>{
  const {geometry,shade}=lakeCove(T);
  const {position,color}=geometry.attributes,original=color.array.slice(),before=color.version;
  shade(4,6,1.8,.42);
  let changed=0;
  for(let i=0;i<position.count;i++){
    const d=Math.hypot(position.getX(i)-4,position.getZ(i)-6);
    const ratio=color.getX(i)/original[3*i];
    if(d>=1.8)assert.equal(ratio,1);
    else if(ratio<1)changed++;
    assert(ratio>=.5799&&ratio<=1);
  }
  assert(changed>0&&color.version>before);
});
