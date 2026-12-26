/* Material assignments follow the yacht asset's named parts, not average pixel color. */
const MARINE_PARTS={
 material_3:'teak',material_5:'navy',material_40:'navy',material_1:'gelcoat',material_33:'gelcoat',material_42:'steel',material_7:'steel',material_2:'steel',material_4:'steel',material_35:'steel',material_17:'fabric',material_8:'leather'
};
function marinePart(name){return MARINE_PARTS[name]||'original';}
function createMarineMaterials(T){
 const tl=new T.TextureLoader(),texture=(f,color)=>{const t=tl.load(f);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(color)t.encoding=T.sRGBEncoding;return t;};
 const n=128,data=new Uint8Array(n*n*4),height=(x,y)=>.045*Math.sin(x*1.71+y*2.13)+.025*Math.cos(x*4.13-y*3.79);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(height((x+1)%n,y)-height((x+n-1)%n,y))*.5,dy=(height(x,(y+1)%n)-height(x,(y+n-1)%n))*.5,v=new T.Vector3(-dx,-dy,1).normalize(),i=(y*n+x)*4;data[i]=Math.round((v.x*.5+.5)*255);data[i+1]=Math.round((v.y*.5+.5)*255);data[i+2]=Math.round((v.z*.5+.5)*255);data[i+3]=255;}
 const micro=new T.DataTexture(data,n,n,T.RGBAFormat);micro.wrapS=micro.wrapT=T.RepeatWrapping;micro.repeat.set(9,9);micro.generateMipmaps=true;micro.minFilter=T.LinearMipmapLinearFilter;micro.magFilter=T.LinearFilter;micro.needsUpdate=true;
 const teak=new T.MeshStandardMaterial({color:new T.Color('#bda47d').convertSRGBToLinear(),map:texture('dock_diff.jpg',true),normalMap:texture('dock_nor.jpg'),roughnessMap:texture('dock_rough.jpg'),normalScale:new T.Vector2(.55,.55),roughness:.87,envMapIntensity:.5});teak.name='Marine teak with caulk';
 teak.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float boardU=fract(vUv.x/.13);
   float caulk=1.0-smoothstep(.0012,.0038,min(boardU,1.0-boardU)*.13);
   float endJoint=1.0-smoothstep(.001,.003,min(fract((vUv.y+floor(vUv.x/.13)*.47)/2.1),1.0-fract((vUv.y+floor(vUv.x/.13)*.47)/2.1))*2.1);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.015,.014),max(caulk,endJoint)*.86);`);};teak.customProgramCacheKey=()=> 'marine-teak-caulk-v1';
 const color=h=>new T.Color(h).convertSRGBToLinear();
 const gelcoat=new T.MeshPhysicalMaterial({color:color('#e7e6df'),roughness:.28,metalness:0,clearcoat:1,clearcoatRoughness:.15,normalMap:micro,normalScale:new T.Vector2(.12,.12)});gelcoat.name='Marine fiberglass gelcoat';
 const navy=new T.MeshPhysicalMaterial({color:color('#203d50'),roughness:.25,metalness:0,clearcoat:1,clearcoatRoughness:.12,normalMap:micro,normalScale:new T.Vector2(.1,.1)});navy.name='Marine navy enamel';
 const steel=new T.MeshStandardMaterial({color:color('#bfc7ca'),metalness:1,roughness:.23,normalMap:micro,normalScale:new T.Vector2(.04,.04)});steel.name='Marine brushed stainless steel';
 const fabric=new T.MeshStandardMaterial({color:color('#bdb9ae'),roughness:.92,normalMap:micro,normalScale:new T.Vector2(.7,.7)});
 const leather=new T.MeshStandardMaterial({color:color('#4e3224'),roughness:.64,normalMap:micro,normalScale:new T.Vector2(.35,.35)});
 return{teak,gelcoat,navy,steel,fabric,leather};
}
function dressYacht(T,object,materials){
 object.updateWorldMatrix(true,true);const inverse=new T.Matrix4().copy(object.parent.matrixWorld).invert(),v=new T.Vector3();
 object.traverse(m=>{if(!m.isMesh)return;
  const source=Array.isArray(m.material)?m.material:[m.material],parts=source.map(mt=>marinePart(mt.name));
  if(parts.every(p=>p==='teak')){
   m.geometry=m.geometry.clone();const positions=m.geometry.attributes.position,uv=new Float32Array(positions.count*2),transform=new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld);
   for(let i=0;i<positions.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(transform);uv[i*2]=v.x;uv[i*2+1]=v.z;}m.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  const selected=source.map((mt,i)=>{const out=materials[parts[i]]||mt;return out;});m.material=Array.isArray(m.material)?selected:selected[0];m.castShadow=true;m.receiveShadow=true;
 });
}
/* ===== 實物掃描道具（Poly Haven，CC0；models/home/*.glb，尺寸就是真實公尺）=====
   realProp：同一個模型只下載一次，每次使用給一份複製品；seatProp：把道具擺到 (x,z)，底部貼齊 y，可以先放倒（rx）再轉向（ry） */
const REALPROP={};
function realProp(T,name,cb){ if(!T.GLTFLoader) return; const use=g=>{ try{ const o=g.scene.clone(true); o.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true; if(m.material&&m.material.map) m.material.map.anisotropy=4; } }); cb(o); }catch(e){ console.warn('prop',name,e); } };
  (REALPROP[name]||(REALPROP[name]=new Promise(ok=>new T.GLTFLoader().load('models/home/'+name+'.glb',ok,undefined,()=>console.warn('prop load',name))))).then(use); }
function seatProp(T,o,x,y,z,ry,rx){ const inner=o, g=new T.Group(); inner.rotation.x=rx||0; g.add(inner); g.rotation.y=ry||0; g.updateMatrixWorld(true); const b=new T.Box3().setFromObject(g); g.position.set(x-(b.min.x+b.max.x)/2,y-b.min.y,z-(b.min.z+b.max.z)/2); return g; }
/* 遊艇上的真實道具：每一件都從上方往下找到甲板真正的表面再放上去（跟甲板五金同一個做法），會跟著船身一起動。
   船頭在 −z、船尾在 +z：釣位在前甲板（z≈−0.5 右舷），駕駛座在上層甲板駕駛艙前（z≈2.4） */
function addMarineProps(T,wrap,fittings){ const props=new T.Group(); props.name='Marine deck props'; wrap.add(props); const rc=new T.Raycaster(), down=new T.Vector3(0,-1,0), inv=new T.Matrix4();
  const deckY=(x,z)=>{ wrap.updateMatrixWorld(true); rc.set(new T.Vector3(x,9,z).applyMatrix4(wrap.matrixWorld),down); inv.copy(wrap.matrixWorld).invert();
    for(const h of rc.intersectObject(wrap,true)){ let skip=false; for(let p=h.object;p;p=p.parent) if(p===fittings||p===props){ skip=true; break; } if(!skip) return h.point.clone().applyMatrix4(inv).y; } return null; };
  const put=(name,x,z,ry,rx)=>realProp(T,name,o=>{ const y=deckY(x,z); if(y==null) return; props.add(seatProp(T,o,x,y,z,ry,rx)); });
  put('plastic_crate_01',-.9,-1.4,.25); put('metal_toolbox',-.9,.1,-.3); put('wooden_bucket_01',-.45,-2.0,0); }   /* 都放在左舷側，不擋在釣位（右舷 x≈.25）的腳邊 */   // 前甲板釣位旁：魚箱、工具箱、水桶（船上本來就有救生圈與小艇）
function addMarineHardware(T,wrap,deck,materials){
 // Dimensions and fittings are in metres, measured after the hull is normalized.
 const fittings=new T.Group();fittings.name='Marine deck fittings';wrap.add(fittings);
 function screw(x,y,z){const head=new T.Mesh(new T.CylinderGeometry(.009,.009,.003,12),materials.steel);head.position.set(x,y,z);fittings.add(head);const slot=new T.Mesh(new T.BoxGeometry(.011,.0015,.002),new T.MeshStandardMaterial({color:0x262b2e,roughness:.6}));slot.position.set(x,y+.002,z);fittings.add(slot);}
 const rc=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 for(const [x,z]of[[-.7,-3.0],[.7,-3.0]]){
  wrap.updateMatrixWorld(true);rc.set(new T.Vector3(x,deck+3,z),down);const hit=rc.intersectObject(wrap,true)[0],y=hit?hit.point.y:deck;
  const frame=new T.Mesh(new T.BoxGeometry(.24,.007,.19),materials.steel);frame.position.set(x,y+.006,z);fittings.add(frame);
  const grill=new T.Mesh(new T.BoxGeometry(.20,.007,.15),new T.MeshStandardMaterial({color:0x20272a,roughness:.8}));grill.position.set(x,y+.01,z);fittings.add(grill);
  for(let n=0;n<7;n++){const rib=new T.Mesh(new T.BoxGeometry(.18,.004,.007),materials.steel);rib.position.set(x,y+.016,z-.065+n*.0215);fittings.add(rib);}
  for(const sx of[-1,1])for(const sz of[-1,1])screw(x+sx*.106,y+.013,z+sz*.08);
 }
 // Add flush latch and hinges only when the source hatch is actually under this point.
 wrap.updateMatrixWorld(true);rc.set(new T.Vector3(0,deck+3,-1.6),down);const hatch=rc.intersectObject(wrap,true).find(h=>h.object.material===materials.gelcoat);
 if(hatch){const y=hatch.point.y,z=hatch.point.z,base=new T.Mesh(new T.BoxGeometry(.15,.004,.095),materials.steel);base.position.set(0,y+.003,z);fittings.add(base);
  const recess=new T.Mesh(new T.BoxGeometry(.116,.005,.065),new T.MeshStandardMaterial({color:0x172226,roughness:.8}));recess.position.set(0,y+.006,z);fittings.add(recess);
  const pull=new T.Mesh(new T.TorusGeometry(.025,.003,8,32),materials.steel);pull.rotation.x=-Math.PI/2;pull.position.set(0,y+.01,z);fittings.add(pull);
  for(const x of[-.36,.36]){rc.set(new T.Vector3(x,deck+3,z-.29),down);const h=rc.intersectObject(wrap,true).find(h=>h.object.material===materials.gelcoat);if(!h)continue;const hinge=new T.Mesh(new T.BoxGeometry(.1,.013,.055),materials.steel);hinge.position.set(x,h.point.y+.008,z-.29);fittings.add(hinge);screw(x-.033,h.point.y+.018,z-.29);screw(x+.033,h.point.y+.018,z-.29);}
 }
 fittings.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return fittings;
}
if(typeof module!=='undefined'&&module.exports)module.exports={MARINE_PARTS,marinePart,dressYacht};

// Distances in metres, time in seconds. A dolphin's centre of mass follows a
// free arc above the water. The underwater recovery joins both its height
// and its slope at the endpoints, even if the caller skips a frame.
function dolphinStroke(state,time,period,speed,air){
  const duration=air||Math.min(1.11,period*.53),recovery=period-duration;
  const t=time%period;
  if(t<duration){
    state.height=4.905*t*(duration-t);
    state.vy=4.905*(duration-2*t);
  }else{
    const phase=(t-duration)/recovery*Math.PI;
    state.height=-4.905*duration*recovery/Math.PI*Math.sin(phase);
    state.vy=-4.905*duration*Math.cos(phase);
  }
  state.pitch=-Math.atan2(state.vy,speed);
  return state;
}

/* ---------- 海豚群 ----------
   真正趕路的海豚群：同一個方向、三三兩兩一小隊幾乎同時出水，弧線又低又平（離水只有半公尺上下），
   一半以上只是露出背和背鰭換氣，偶爾才有一隻高高躍起。kind：roll＝換氣、leap＝低跳、high＝高躍 */
function podLayout(n,rnd=Math.random){
  const out=[],r=(a,b)=>a+rnd()*(b-a);let i=0,row=0;
  while(i<n){
    const size=Math.min(n-i,2+Math.floor(rnd()*3)),gf=-row*3.1+r(-.9,.9),ga=(row%2?1:-1)*r(.8,3.6),cyc=r(1.75,2.35),t0=r(0,cyc);
    for(let k=0;k<size;k++){
      const roll=rnd(),kind=roll<.50?'roll':roll<.94?'leap':'high',air=kind==='high'?r(.98,1.12):r(.50,.72);
      out.push({front:gf+r(-.55,.55),across:ga+(k-(size-1)/2)*r(1.05,1.5),cyc:kind==='high'?air*2.3:cyc,air,kind,t:t0+r(-.13,.13)*cyc+cyc,depth:r(.72,1.0),group:row});i++;
    }
    row++;
  }
  return out;
}
/* 質量中心離水面的高度與上升速度。roll 只讓背脊出水，leap／high 是真正的拋物線 */
function podHeight(o,t){
  if(o.kind!=='roll'){const s=dolphinStroke({},((t%o.cyc)+o.cyc)%o.cyc,o.cyc,6,o.air);return[s.height,s.vy];}
  const w=2*Math.PI/o.cyc,top=-.10,mid=top-o.depth*.5,a=o.depth*.5;return[mid+a*Math.cos(w*t),-a*w*Math.sin(w*t)];
}
/* 身體沿著自己走過的弧線彎：身長方向 z 公尺處（頭在前＝正）的切線角度，相對於身體中心。背會拱起來，不是一根棍子在轉 */
function podBend(o,t,z,speed,gain=1.25){const at=q=>Math.atan2(podHeight(o,q)[1],speed);return gain*(at(t+z/speed)-at(t));}
const DOLPHIN_SPINE=[['spine.001_01',.45,1],['spine.002_02',.68,1],['spine.003_03',.90,1],['jaw_04',1.12,1],['tail_015',-.09,-1],['tail_01_016',-.33,-1],['tail_02_017',-.57,-1],['tail_03_018',-.80,-1],['tail_04_019',-1.0,-1]];
/* 游泳動畫之外再疊一層彎曲。每格先還原，動畫混合器才不會越疊越多 */
function spineFlex(T,body){
  const list=DOLPHIN_SPINE.map(([name,z,sign])=>({b:body.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),z,sign,q:null})).filter(e=>e.b),rot=new T.Quaternion(),X=new T.Vector3(1,0,0);if(!list.length)return null;
  for(const e of list)e.q=e.b.quaternion.clone();
  return{reset(){for(const e of list)e.b.quaternion.copy(e.q);},
    set(angle){let head=0,tail=0;for(const e of list){e.q.copy(e.b.quaternion);const a=angle(e.z),d=e.sign>0?a-head:a-tail;if(e.sign>0)head=a;else tail=a;e.b.quaternion.multiply(rot.setFromAxisAngle(X,e.sign*d));}}};
}

// The whole whale pitches down. Keep the base of the flukes at the free
// surface as the nose sinks, then bring the trailing edge under as well.
function soundWhale(out,time,height,top){
  const ease=q=>{q=Math.min(1,Math.max(0,q));return q*q*(3-2*q);};
  const lift=ease((time-24.2)/3.1),sink=ease((time-27.1)/4.2);
  out.pitch=1.11*lift+.32*sink;
  out.level=-top+height*.25-(1-ease((time-21.8)/1.8))*2.6-1.35*lift-6.4*sink;
  out.distance=14.6+1.01*(time-22)-2.4*sink;
  return out;
}

function predatorGape(t,hit){
  const ease=q=>{q=Math.min(1,Math.max(0,q));return q*q*(3-2*q);};
  return ease((t-hit+.32)/.23)*(1-ease((t-hit+.018)/.095));
}

// The supplied white shark has a zero-length "Bite" clip. Use its actual
// snout and mandible joints, relative to the swimming pose. Restore the
// unmodified pose before advancing the mixer to prevent accumulated twist.
function sharkMandible(T,body){
  const snout=body.getObjectByName('Bone008_Armature_14');
  const jaw=body.getObjectByName('Bone028_Armature_16');
  if(!snout||!jaw)return null;
  const upper=snout.quaternion.clone(),lower=jaw.quaternion.clone(),rot=new T.Quaternion();
  const axis=new T.Vector3(1,0,0);
  return {
    reset(){snout.quaternion.copy(upper);jaw.quaternion.copy(lower);},
    set(a){
      upper.copy(snout.quaternion);lower.copy(jaw.quaternion);
      snout.quaternion.premultiply(rot.setFromAxisAngle(axis,.32*a));
      jaw.quaternion.premultiply(rot.setFromAxisAngle(axis,-.50*a));
    }
  };
}

// Body colours stay attached to the bind pose as the bones flex. This
// shares a single buffer across the entire pod and both shark encounters.
function animalFinish(T,root,key,box){
  const swimming=['gwhite','dolphin','whale','flyfish','gator'].includes(key);
  const p=new T.Vector3(),height=Math.max(.001,box.max.y-box.min.y);
  root.traverse(o=>{
    o.frustumCulled=false;
    if(!o.isMesh||!o.material)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m.isMeshStandardMaterial||m.userData.wildFinish)continue;
      m.userData.wildFinish=true;
      const eye=/eye/i.test(m.name);
      m.metalness=0;
      m.envMapIntensity=swimming?.86:.56;
      m.roughness=eye?.14:swimming?(key==='gator'?.75:.47):.79;
      if(!swimming||eye||m.transparent)continue;
      const geo=o.geometry,positions=geo.attributes.position;
      if(!geo.attributes.color){
        const colors=new Float32Array(3*positions.count);
        for(let i=0;i<positions.count;i++){
          if(o.isSkinnedMesh)o.boneTransform(i,p);else p.fromBufferAttribute(positions,i);
          p.applyMatrix4(o.matrixWorld);
          const y=(p.y-box.min.y)/height;
          let k=Math.max(0,Math.min(1,(y-.26)*2.2));k=k*k*(3-2*k);
          const rgb=key==='dolphin'?[1.34-.62*k,1.38-.56*k,1.40-.42*k]:
            key==='gator'?[.57-.2*k,.66-.21*k,.49-.19*k]:
            key==='flyfish'?[.88-.59*k,1.14-.54*k,1.88-.42*k]:
            [1-.33*k,1-.23*k,1.02-.12*k];
          colors.set(rgb,3*i);
        }
        geo.setAttribute('color',new T.BufferAttribute(colors,3));
      }
      m.vertexColors=true;
    }
  });
}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{podLayout,podHeight,podBend,spineFlex,DOLPHIN_SPINE,dolphinStroke,soundWhale,predatorGape,sharkMandible,animalFinish});
