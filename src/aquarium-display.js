/* The aquarium is a close-up exhibit: keep texture detail and reduce repeated draw calls. */
function aquariumGraphicsProfile(profile,scope,cap){
 if(scope!=='home-aquarium'||profile.mode!=='auto')return profile;
 return{...profile,pr:Math.min(cap,Math.max(Math.min(1.15,.65+profile.level*.12),profile.pr))};
}
// A single front-facing shell covers both glass and water. Project a reflection
// ray onto the real cabin window instead of rendering the entire room again.
// The camera inside the tank sees neither this shell nor a fake reflection.
function aquariumGlass(T,spec,sea,windowCenter,windowSize){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{
   tankSize:{value:new T.Vector3(spec.w,spec.h,spec.d)},
   windowCenter:{value:windowCenter},
   halfWindow:{value:new T.Vector2(windowSize.w*.5,windowSize.h*.5)},
   daylight:{value:0},waterTint:{value:sea?new T.Vector3(.016,.12,.21):new T.Vector3(.012,.106,.093)}
  },
  vertexShader:`
   varying vec3 normalW,pointW,local;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    pointW=w.xyz;normalW=mat3(modelMatrix)*normal;local=position;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   varying vec3 normalW,pointW,local;
   uniform vec3 tankSize,windowCenter,waterTint;
   uniform vec2 halfWindow;
   uniform float daylight;
   void main(){
    vec3 viewRay=normalize(pointW-cameraPosition);
    vec3 ray=reflect(viewRay,normalW);
    float grazing=1.-clamp(dot(normalW,-viewRay),0.,1.);
    float fresnel=.035+.54*grazing*grazing*grazing*grazing*grazing;
    float depth=tankSize.y*.5-local.y;
    float below=smoothstep(.065,.074,depth);
    float edge=1.-smoothstep(.0,.012,abs(depth-.07));
    float reach=(windowCenter.x-pointW.x)/min(-.001,ray.x);
    vec2 pane=abs(pointW.zy+reach*ray.zy-windowCenter.zy);
    vec2 border=halfWindow-pane;
    float glint=step(ray.x,-.001)*smoothstep(-.08,.055,min(border.x,border.y))*
                smoothstep(.0,.043,min(pane.x,pane.y))*daylight;
    vec3 reflection=mix(vec3(.047,.038,.028),vec3(.29,.29,.25),smoothstep(-.13,.95,ray.y));
    reflection+=glint*vec3(.72,.9,1.);
    float mixWater=below*(.042+.075*depth/tankSize.y);
    float surface=fresnel+.128*glint;
    vec3 rgb=(reflection*surface+waterTint*mixWater)/(surface+mixWater);
    gl_FragColor=vec4(mix(rgb,vec3(.49,.76,.78),edge),surface+mixWater+.24*edge);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
   }`
 });
 return material;
}

// Looking through the front, the side panes reflect the submerged volume at
// grazing angles. Use the backing and the actual substrate textures as a
// low-frequency reflection source. The far wall should not read as dry wood.
function aquariumSurface(T,spec,back,sand){
 const dims=new T.Vector3(spec.w-.028,spec.h-.07,spec.d-.028);
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{back:{value:back},gravel:{value:sand},dims:{value:dims},seconds:{value:0}},
  vertexShader:`
   varying vec3 p,n,v;
   void main(){
    p=position;n=normal;
    vec4 w=modelMatrix*vec4(p,1.);
    v=w.xyz-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   varying vec3 p,n,v;
   uniform vec3 dims;
   uniform float seconds;
   uniform sampler2D back,gravel;
   void main(){
    vec3 incident=normalize(v);
    vec2 swell=sin(p.zx*vec2(9.,14.)+p.xz*vec2(-4.,8.)+seconds*vec2(.62,-.43));
    vec2 q=p.xz+swell*vec2(.061,.033);
    float ripple=.45*sin(dot(q,vec2(36.,27.))+seconds*1.4)+.33*sin(dot(q,vec2(-19.,64.))+seconds*2.)+.22*sin(dot(q,vec2(86.,-42.))-seconds);
    if(n.y>.5){
     float streak=smoothstep(.68,.99,ripple);
     vec3 surface=mix(vec3(.075,.27,.24),vec3(.54,.76,.8),.4+.31*ripple+.17*streak);
     gl_FragColor=vec4(surface,.36+.22*streak+.26*(1.-abs(incident.y)));
    }else{
     if(gl_FrontFacing)discard;
     vec3 reflected=reflect(incident,n);
     float farZ=(p.z+dims.z*.5)/max(.001,-reflected.z);
     vec3 hit=p+reflected*farZ;
     vec2 bUV=vec2(fract(hit.x/dims.x+.5),clamp(hit.y/dims.y+.5+.006*ripple,.02,.98));
     vec3 under=pow(texture2D(back,bUV).rgb,vec3(2.2));
     float floorHit=1.-smoothstep(.08,.2,hit.y+.5*dims.y);
     vec2 stoneUV=p.xz+reflected.xz*(p.y+.5*dims.y-.08)/max(.02,-reflected.y);
     vec3 bottom=pow(texture2D(gravel,stoneUV).rgb,vec3(2.2))*vec3(.36,.47,.44);
     vec3 bounce=mix(under,bottom,floorHit)+vec3(.003,.013,.015);
     float internal=1.-smoothstep(.62,.70,abs(incident.x));
     gl_FragColor=vec4(bounce,mix(.09,.96,internal));
    }
    #include <tonemapping_fragment>
    #include <encodings_fragment>
   }`
 });
 // Only the two side walls and the ceiling of the water are needed.
 const geo=new T.BoxGeometry(dims.x,dims.y,dims.z);
 geo.setDrawRange(0,18);geo.clearGroups();
 const mesh=new T.Mesh(geo,mat);mesh.renderOrder=2;
 return mesh;
}

// Keep all the moulding profiles and edge geometry. Never batch the glass
// target itself, as room raycasts must still identify the selected tank.
function batchAquariumTrim(T,parent,materials,merge){
 const meshes=parent.children.filter(m=>m.isMesh&&materials.has(m.material));
 if(!meshes.length)return;
 const merged=merge(T,meshes,parent);
 for(const m of meshes){parent.remove(m);m.geometry.dispose();}
 for(const m of merged)parent.add(m);
}
// Each beam keeps its own position, tilt, width and phase. The entire tank
// uses one additive draw, with animation evaluated only on its four corners.
function aquariumBeams(T,spec,map,sea,clock){
 const count=Math.max(1,Math.round(spec.w*2.2)),phase=new Float32Array(count);
 const plane=new T.PlaneGeometry(1,spec.h-.1),pose=new T.Object3D();
 const material=new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,color:sea?0xbfe6ff:0xdaf5e6});
 const mesh=new T.InstancedMesh(plane,material,count);
 for(let i=0;i<count;i++){
  pose.scale.x=.12+Math.random()*.12;
  pose.position.set((spec.w-.3)*(Math.random()-.5),spec.h*.5,spec.d*.4*(Math.random()-.5));
  pose.rotation.set(0,Math.random()*.6-.3,(Math.random()-.5)*.25);
  pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);phase[i]=Math.random()*6;
 }
 plane.setAttribute('beamPhase',new T.InstancedBufferAttribute(phase,1));
 material.onBeforeCompile=s=>{
  s.uniforms.beamTime=clock;
  s.vertexShader='attribute float beamPhase;uniform float beamTime;varying float beamGain;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbeamGain=.05+.035*sin(beamTime*.35+beamPhase);');
  s.fragmentShader='varying float beamGain;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=beamGain;');
 };
 material.customProgramCacheKey=()=>'aquarium-beams-1';
 mesh.renderOrder=3;mesh.frustumCulled=false;
 return mesh;
}
function createAquariumPlantBatch(T,parent,plants){
 const batches=[],matrix=new T.Matrix4();let entries=[],disposed=false;
 // A GLB arrives as one cohort. Adding ferns must not dispose and upload
 // every grass and stem buffer again. Sources remain owned by the model cache.
 function append(list){
  if(disposed)return;
  const groups=new Map(),templates=new Map();
  for(const p of list){
   const root=p.template||p.o;
   if(root===p.o)root.visible=true;
   if(!templates.has(root)){
    const parts=[];root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert();root.traverse(m=>{
     if(!m.isMesh||m.isSkinnedMesh||!m.geometry)return;for(let a=m;a&&a!==root;a=a.parent)if(!a.visible)return;
     const mats=Array.isArray(m.material)?m.material:[m.material],key=m.geometry.uuid+':'+mats.map(x=>x.uuid).join(',');if(!groups.has(key))groups.set(key,{geometry:m.geometry,material:m.material,items:[]});
     parts.push({batch:groups.get(key),local:new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)});
    });templates.set(root,parts);
   }
   for(const {batch,local} of templates.get(root))batch.items.push({root:p.o,local});
   p.o.visible=false;entries.push(p.o);
  }
  for(const g of groups.values()){const mesh=new T.InstancedMesh(g.geometry,g.material,g.items.length);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);batches.push({mesh,items:g.items,geometry:g.geometry});}detail='';
  update();
 }
 function rebuild(){
  for(const b of batches){parent.remove(b.mesh);if(b.mesh.dispose)b.mesh.dispose();}batches.length=0;entries=[];
  append(plants);
 }
 // 從房間看水族箱時水草用 35% 面數的版本（每組水草 12～14 份，原檔加起來幾十萬面），進到缸內近看才換回原檔
 let detail='';
 function setDetail(){const want=typeof document!=='undefined'&&document.body&&document.body.classList.contains('tankview')?'full':'mid';const L=typeof window!=='undefined'&&window.__GEOLOD;if(want===detail||!L||!L.variant)return;detail=want;for(const b of batches)b.mesh.geometry=L.variant(b.geometry,want);}
 function update(){if(disposed)return;setDetail();for(const root of entries)root.updateMatrix();for(const b of batches){b.items.forEach((item,i)=>{matrix.multiplyMatrices(item.root.matrix,item.local);b.mesh.setMatrixAt(i,matrix);});b.mesh.instanceMatrix.needsUpdate=true;}}
 function dispose(){for(const b of batches){parent.remove(b.mesh);if(b.mesh.dispose)b.mesh.dispose();}batches.length=0;disposed=true;}
 return{rebuild,append,update,dispose,batches};
}
function aquariumCameraPosition(T,tk,fromWorld,toWorld){
 const r=.105,s=tk.spec,lo=new T.Vector3(-s.w/2+r,tk.y+r,-s.d/2+r),hi=new T.Vector3(s.w/2-r,tk.y+s.h-r,s.d/2-r),offset=new T.Vector3(tk.x||0,0,tk.z||0);
 const q=new T.Vector3(),next=new T.Vector3();
 const clamp=p=>{
  p.clamp(lo,hi);
  if(tk.hAt){
   const a=p.x-r,b=p.x+r,c=p.z-r,d=p.z+r;
   const floor=Math.max(0,tk.hAt(a,c),tk.hAt(a,d),tk.hAt(b,c),tk.hAt(b,d));
   p.y=Math.max(p.y,tk.y+floor+r);
  }
  return p;
 };
 const touches=(p,b)=>p.distanceToSquared(q.copy(p).clamp(b.min,b.max))<=r*r;
 const safe=p=>{
  if(p.y>hi.y)return false;
  if(tk.motion?.obstacles)for(const b of tk.motion.obstacles)if(touches(p,b))return false;
  if(tk.fish)for(const f of tk.fish)if(touches(p,f.box||tk.motion.shape(f)))return false;
  return true;
 };
 let from=clamp(fromWorld.clone().sub(offset)),target=clamp(toWorld.clone().sub(offset));
 if(!safe(from)){
  let best=null,distance=Infinity;
  for(let ring=1;ring<=12&&!best;ring++)for(let y=-1;y<=1;y++)for(let i=0;i<16;i++){
   const a=i*Math.PI/8,p=clamp(next.set(Math.cos(a)*r*ring,y*r*ring,Math.sin(a)*r*ring).add(from));
   const d=p.distanceToSquared(from);if(d<distance&&safe(p)){best=(best||new T.Vector3()).copy(p);distance=d;}
  }
  if(best)from=best;else return from.add(offset);
 }
 const delta=target.clone().sub(from),n=Math.max(1,Math.ceil(delta.length()/.035)),step=delta.multiplyScalar(1/n);
 for(let i=0;i<n;i++){
  clamp(next.copy(from).add(step));
  if(safe(next)){from.copy(next);continue;}
  for(const axis of['x','z','y']){
   next.copy(from);next[axis]+=step[axis];clamp(next);if(safe(next))from.copy(next);
  }
 }
 return from.add(offset);
}
if(typeof module!=='undefined'&&module.exports)module.exports={aquariumGraphicsProfile,createAquariumPlantBatch,aquariumCameraPosition,batchAquariumTrim,aquariumGlass,aquariumSurface,aquariumBeams};
/* Cabin auto quality varies pixels, without recompiling every resident's materials. */
function stableCabinGraphicsProfile(profile,scope,mobile){
 if(!mobile||profile.mode!=='auto'||!String(scope).startsWith('home'))return profile;
 return{...profile,effectLevel:1,effect:'low',shadow:'low',reflection:0,geometry:'low'};
}
if(typeof module!=='undefined'&&module.exports)module.exports.stableCabinGraphicsProfile=stableCabinGraphicsProfile;
