/* Near-surface residents live in world space. The fishing camera can pan past
   them without rotating the whole school around the angler. */
function createSurfaceResidents(W,P,MDL){
  const T=THREE,group=new T.Group(),fish=[],anchor=new T.Vector3();
  const target=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3();
  const lakeIds=['bluegill','crappie','reba','perch','lmbass','smbass'];
  const seaIds=['amber','mahi','grouper2'];
  let loc='',spot,retry=0,initialized=false,lastLand=null;
  W.scene.add(group);
  function release(f){
    W.optics?.remove?.(f.group);W.submerged.remove(f.group);group.remove(f.group);
    f.group.traverse(m=>{
      if(!m.isMesh)return;
      m.geometry.dispose();m.skeleton?.dispose?.();
      for(const mt of(Array.isArray(m.material)?m.material:[m.material]))mt.dispose();
    });
  }
  function clear(){
    for(const f of fish)release(f);
    fish.length=0;initialized=false;retry=0;
  }
  function populate(){
    const sea=loc==='sea',ids=sea?seaIds:lakeIds,count=window.__GFX==='low'?4:6;
    for(let i=fish.length-1;i>=0;i--)if(fish[i].slot>=count)release(fish.splice(i,1)[0]);
    // Models complete in arbitrary order. Reserve positions by slot, not by
    // number loaded, or a delayed model will duplicate another fish forever.
    for(let i=0;i<count;i++){
      if(fish.some(f=>f.slot===i))continue;
      const id=ids[i%ids.length],sp=P.SPECIES.find(s=>s.id===id);
      if(!sp||!MDL.fishReady(id))continue;
      const f=MDL.fish(sp);if(!f)continue;
      const L=sea?.65+(i%3)*.15:.32+(i%3)*.09;
      f.group.scale.setScalar(L);f.group.rotation.order='YZX';group.add(f.group);
      if(W.optics)W.optics.add(f.group);
      W.submerged.add(f.group);
      fish.push({...f,L,slot:i,phase:i*2.399,depth:.34+(i%3)*.16,placed:false,
        alarm:0,avoidX:0,avoidZ:0});
    }
  }
  function update(dt,G){
    group.visible=['idle','charge','cast','wait','bite','lure','fight','retrieve','land','catch','post'].includes(G.state)&&G.loc!=='ice';
    if(!group.visible)return;
    if(loc!==(G.loc||'lake')){clear();loc=G.loc||'lake';}
    const origin=G.angler||G.base;
    if(!initialized||spot!==G.spot||anchor.distanceToSquared(origin)>324){
      anchor.copy(origin);initialized=true;spot=G.spot;lastLand=G.lastLand;
      const heading=G.head+(G.fishingYaw||0);
      forward.set(-Math.sin(heading),0,-Math.cos(heading));
      right.set(Math.cos(heading),0,-Math.sin(heading));
      for(const f of fish){f.placed=false;f.alarm=f.avoidX=f.avoidZ=0;}
    }
    retry-=dt;if(retry<=0){populate();retry=1;}
    const hit=G.lastLand!==lastLand?G.lastLand:null;lastLand=G.lastLand;
    const boat=Math.min(1,Math.abs(G.boatV||0)/4);
    const sea=loc==='sea';
    for(const f of fish){
      const pos=f.group.position,rot=f.group.rotation;
      const phase=G.t*(.21+.017*f.slot)+f.phase;
      const range=(sea?11:5.5)+(1+Math.sin(phase*.55+f.phase))*1.5;
      const side=Math.cos(phase)*2.1;
      target.copy(anchor).addScaledVector(forward,range).addScaledVector(right,side);
      if(f.placed){
        // An impact, a running fish or a passing hull startles only nearby fish.
        const threat=hit||(G.state==='fight'&&G.f?.run&&G.f.pos)||(boat>.05&&origin);
        if(threat){
          const x=pos.x-threat.x,z=pos.z-threat.z,d=Math.hypot(x,z);
          const radius=threat===origin?3+boat*5:3.5;
          if(d<radius){
            f.alarm=Math.max(f.alarm,1-d/radius);
            f.avoidX=d>.001?x/d:Math.cos(f.phase);
            f.avoidZ=d>.001?z/d:Math.sin(f.phase);
          }
        }
        target.x+=f.avoidX*f.alarm*3.2;target.z+=f.avoidZ*f.alarm*3.2;
        // Yield to a neighbour at the same depth. Bound steering so passing
        // fish on different levels can cross without a sudden course reversal.
        for(const other of fish){
          if(other===f||!other.placed)continue;
          const q=other.group.position,x=pos.x-q.x,z=pos.z-q.z,y=(pos.y-q.y)*2;
          const d2=x*x+z*z+y*y,space=.76*(f.L+other.L);
          if(d2<space*space&&d2>1e-6){
            const d=Math.sqrt(d2),push=.67*(space-d)/d;
            target.x+=x*push;target.z+=z*push;
          }
        }
        const dx=target.x-pos.x,dz=target.z-pos.z;
        const step=Math.min(1,dt*(.7+f.L+f.alarm*2.5)/Math.max(.001,Math.hypot(dx,dz)));
        target.x=pos.x+dx*step;target.z=pos.z+dz*step;
      }
      const depth=f.depth+.044*Math.sin(phase*2.3)+f.alarm*1.18+boat*(sea?2.5:.65);
      const top=W.swell(target.x,target.z,G.t);
      target.y=top-depth;
      if(f.placed)target.y=Math.min(top-.22,pos.y+(target.y-pos.y)*(1-Math.exp(-dt*(2.5+f.alarm*5))));
      const safe=f.placed?W.fishingPhysics.move(pos,target,f.L*.3).pos:W.fishingPhysics.resolve(target,f.L*.3);
      const dx=safe.x-pos.x,dz=safe.z-pos.z,travel=Math.hypot(dx,dz);
      const speed=f.placed?Math.min(1,travel/(Math.max(dt,.001)*f.L*3)):0;
      let turn=0;
      if(!f.placed){
        const sign=Math.sin(phase)>0?-1:1;
        rot.y=Math.atan2(-right.z*sign,right.x*sign);rot.z=rot.x=0;
      }else{
        if(travel>.00001){
          const delta=Math.atan2(-dz,dx)-rot.y;
          const yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
          turn=Math.max(-1,Math.min(1,-yaw));
          rot.y+=yaw*(1-Math.exp(-dt*(5+6*f.alarm)));
        }
        const pitch=Math.atan2(safe.y-pos.y,Math.max(.001,travel+dt*.4));
        rot.z+=(Math.max(-.45,Math.min(.35,pitch))-rot.z)*(1-Math.exp(-dt*5));
      }
      rot.x+=(-turn*(.085+.17*speed)-rot.x)*(1-Math.exp(-dt*6));
      const rig=f.group.userData.rig;if(rig)rig.turn=turn;
      pos.set(safe.x,safe.y,safe.z);f.placed=true;
      // Alternate propulsion with a glide. During escape the glide vanishes.
      const drive=.5+.5*Math.sin(G.t*(1.5+.11*f.slot)+f.phase);
      const stroke=1-(1-f.alarm)*.67*drive*drive;
      f.uni.uSwim.value+=dt*((3.6+speed*5)*stroke+f.alarm*6);
      f.uni.uAmp.value=(.023+.043*speed)*stroke+.056*f.alarm;
      f.alarm*=Math.exp(-dt*1.14);
    }
  }
  return{update,clear,group};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSurfaceResidents};
