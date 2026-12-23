/* Hull coordinates are metres, +X starboard and -Z towards the bow.
   Positive steering decreases heading. Speeds are signed metres per second. */
function stepBoatMotion(boat,throttle,turn,yacht,dt){
  if(!(dt>0))return boat;
  const thrust=Math.max(-1,Math.min(1,throttle));
  const rudder=Math.max(-1,Math.min(1,turn));
  const maxSpeed=yacht?16.5:2.3,reverse=yacht?3.6:1.45;
  const target=thrust*(thrust<0?reverse:maxSpeed);
  // Decelerate through neutral before applying power in the other direction.
  // Integrate the first-order response analytically, including the zero crossing.
  let v=boat.v,remaining=dt;
  if(v*target<0){
    const brake=yacht?1.35:2.4;
    const stop=Math.log1p(Math.abs(v/target))/brake;
    if(stop>=dt){v=target+(v-target)*Math.exp(-brake*dt);remaining=0;}
    else{v=0;remaining-=stop;}
  }
  const response=thrust===0?(yacht?.72:1.04):yacht?.60:1.06;
  v=target+(v-target)*Math.exp(-response*remaining);
  boat.v=Math.max(-reverse,Math.min(maxSpeed,!thrust&&Math.abs(v)<.012?0:v));
  // A paddle can pivot the boat in place. A swivelling outboard still steers
  // at low speed, but its turning radius grows as the boat planes.
  const speed=Math.abs(boat.v);
  const yaw=yacht?.26+.59*(1-Math.exp(-speed*.72))/(1+.045*speed):1.08-.22*speed/maxSpeed;
  boat.w+=(rudder*yaw-boat.w)*(-Math.expm1(-(yacht?3.6:5.5)*dt));
  if(!rudder&&Math.abs(boat.w)<.001)boat.w=0;
  return boat;
}

// Sweep a tapered hull against the active obstruction bounds. The physics
// registry remains unchanged and available to the fishing line throughout.
function moveBoatHull(physics,base,headBefore,headAfter,nx,nz,yacht,hull,guard=false){
  // Navigation reserves room for wave roll, pitch and the arc between
  // rotation samples. The bare sweep remains usable for exact contact.
  const clearance=guard?(yacht?.20:.10):0;
  const paddle=guard&&!yacht;
  const bow=yacht?(hull?.HZ0??hull?.bow??-3):-2.35;
  // The 4 m scan has a 0.774 m half-beam and the loading skiff reaches
  // 1.80 m aft. Include both profiles while navigating with a safety margin.
  const stern=yacht?(hull?.HZ1??hull?.stern??3):(guard?1.8:1.65);
  const beam=yacht?(hull?.HX??hull?.beam??.93):(guard?.78:.76);
  const reach=Math.hypot(Math.max(-bow,stern),beam)+clearance+.02;
  // A diagonal impact may redirect the rest of a long move beyond the
  // straight-line bounding box. Sliding never adds distance.
  const range=reach+Math.hypot(nx-base.x,nz-base.z);
  const nearby=[];
  function solid(b){
    return b.label!=='船體'&&b.label!=='睡蓮葉'&&
      b.max.y>=(yacht?-.61:-.23)&&b.min.y<=(yacht?1.55:(paddle?1.8:.5));
  }
  function inRange(b,x,z,r){
    return b.frame||(b.min.x<=x+r&&b.max.x>=x-r&&b.min.z<=z+r&&b.max.z>=z-r);
  }
  for(const b of physics.boxes){
    if(inRange(b,base.x,base.z,range)&&solid(b))nearby.push(b);
  }
  if(!nearby.length)return {x:nx,z:nz,head:headAfter,speedScale:1};
  // The outboard's foredeck flares sooner than the pointed wooden bow.
  const broad=yacht&&guard;
  const tip=(broad?.34:.22)*beam,shoulder=bow+(stern-bow)*(broad?.22:.31);
  const len=Math.hypot(shoulder-bow,beam-tip),ax=(shoulder-bow)/len,az=(tip-beam)/len;
  let x=base.x,z=base.z,head=headBefore,hitX=0,hitZ=0,hitT=1;
  let exitAt=0,outX=0,outZ=0;
  // Continuous separating-axis test. Project the hull, box and requested
  // travel onto the two box axes and four distinct hull edge normals.
  // Return current penetration for the rotation test, and the earliest
  // entering time/normal for the translational slide.
  function probe(b,angle,dx,dz){
    // Keep the paddle's swept space local to the rower. Widening the
    // entire hull would block legitimate bow/stern docking manoeuvres.
    const body=probePart(b,angle,dx,dz,false);
    if(!paddle||body>0)return body;
    return probePart(b,angle,dx,dz,true);
  }
  function probePart(b,angle,dx,dz,blade){
    const c=Math.cos(angle),s=Math.sin(angle),frame=b.frame;
    const bx=frame?Math.cos(frame.head):1,bz=frame?-Math.sin(frame.head):0;
    const mx=(b.min.x+b.max.x)*.5,mz=(b.min.z+b.max.z)*.5;
    const cx=(frame?frame.x+bx*mx-bz*mz:mx)-x;
    const cz=(frame?frame.z+bz*mx+bx*mz:mz)-z;
    const hx=(b.max.x-b.min.x)*.5,hz=(b.max.z-b.min.z)*.5;
    let enter=-Infinity,exit=Infinity,depth=Infinity,ex=0,ez=0,px=0,pz=0;
    // Paddle tips at +/-1.46 m, hand translation, forward/back strokes,
    // water pitch and roll. The rectangular crosspiece needs four axes.
    const axes=blade?4:6;
    for(let i=0;i<axes;i++){
      let u,v;
      if(i===0){u=bx;v=bz;}
      else if(i===1){u=-bz;v=bx;}
      else if(i===2){u=c;v=-s;}
      else if(i===3){u=s;v=c;}
      else{const a=i===4?ax:-ax;u=a*c+az*s;v=-a*s+az*c;}
      const side=Math.abs(u*c-v*s),back=u*s+v*c;
      const radius=Math.abs(u*bx+v*bz)*hx+Math.abs(v*bx-u*bz)*hz+clearance;
      const mid=cx*u+cz*v;
      const front=blade?Math.max(-1.52*back,.17*back)+1.60*side:
        Math.max(bow*back+tip*side,shoulder*back+beam*side,stern*back+beam*side);
      const rear=blade?Math.min(-1.52*back,.17*back)-1.60*side:
        Math.min(bow*back-tip*side,shoulder*back-beam*side,stern*back-beam*side);
      const low=mid-radius-front,high=mid+radius-rear;
      if(-low<depth){depth=-low;px=-u;pz=-v;}
      if(high<depth){depth=high;px=u;pz=v;}
      const speed=dx*u+dz*v;
      if(Math.abs(speed)<1e-10){if(low>0||high<0)return 0;continue;}
      const start=(speed>0?low:high)/speed;
      if(start>enter){enter=start;ex=speed>0?-u:u;ez=speed>0?-v:v;}
      exit=Math.min(exit,(speed>0?high:low)/speed);
      if(enter>exit||exit<0||enter>1)return 0;
    }
    // A model can load while already overlapping the hull. Always permit
    // separating or tangential travel, including backing away at the dock.
    if(depth>=0){
      exitAt=exit; outX=px; outZ=pz;
      if(dx*px+dz*pz< -1e-9){hitT=0;hitX=px;hitZ=pz;}
      return depth;
    }
    if(enter>=0&&enter<hitT){hitT=enter;hitX=ex;hitZ=ez;}
    return 0;
  }
  // A teleport, a just-loaded obstruction, or a larger replacement hull can
  // start INSIDE several bounds. Rejecting the next move cannot repair an
  // idle boat. Follow each candidate ray to the end of the connected run
  // of overlapping intervals. Each box/part pair is exited at most once per ray.
  // Check the full registry here: the escape may end outside the swept area.
  if(guard){
    for(const b of nearby){
      if(probe(b,head,0,0)<=1e-7)continue;
      const normalX=outX,normalZ=outZ;
      let best=Infinity,bestX=x,bestZ=z;
      for(let i=-1;i<32;i++){
        const dx=i<0?normalX:Math.cos(i*Math.PI/16);
        const dz=i<0?normalZ:Math.sin(i*Math.PI/16);
        let d=0;
        while(d<best){
          x=base.x+d*dx; z=base.z+d*dz;
          let advance=0;
          for(const other of physics.boxes){
            if(!inRange(other,x,z,reach)||!solid(other))continue;
            if(probe(other,head,dx,dz)>1e-7)advance=Math.max(advance,exitAt);
          }
          if(advance<=0){ best=d; bestX=x; bestZ=z; break; }
          d+=advance+.002;
        }
      }
      return {x:bestX,z:bestZ,head,speedScale:0,recovered:true};
    }
  }
  const yaw=Math.atan2(Math.sin(headAfter-headBefore),Math.cos(headAfter-headBefore));
  const steps=Math.max(1,Math.ceil(Math.abs(yaw)*reach/.045));
  const sx=(nx-x)/steps,sz=(nz-z)/steps;
  let speedScale=1;
  for(let k=0;k<steps;k++){
    // Limit the tip arc independently from translation. A blocked turn
    // must not prevent the helmsman from moving away from the obstacle.
    if(yaw){
      const requested=head+yaw/steps;
      let clear=true;
      for(const b of nearby){
        const depth=probe(b,requested,0,0);
        if(depth>0&&depth>probe(b,head,0,0)+1e-8){clear=false;break;}
      }
      if(clear)head=requested;
    }
    let dx=sx,dz=sz;
    for(let pass=0;pass<3&&(Math.abs(dx)+Math.abs(dz)>1e-9);pass++){
      hitT=1;
      for(const b of nearby)probe(b,head,dx,dz);
      if(hitT>=1){x+=dx;z+=dz;break;}
      const dist=Math.hypot(dx,dz),t=Math.max(0,hitT-.002/dist);
      x+=dx*t;z+=dz*t;
      const along=dx*hitX+dz*hitZ;
      speedScale=Math.min(speedScale,Math.max(0,1-(along/dist)**2));
      dx=(dx-hitX*along)*(1-t);dz=(dz-hitZ*along)*(1-t);
    }
  }
  return {x,z,head,speedScale};
}
if(typeof module!=='undefined'&&module.exports)module.exports={stepBoatMotion,moveBoatHull};
