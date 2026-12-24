/* Chase camera. The origin is the hull, not the driver's eyes. Boat coordinates
   use metres, +X starboard, -Z bow. A drag or pinch only changes the camera. */
function createBoatCamera(T,camera,physics){
  const clamp=(x,min,max)=>Math.min(max,Math.max(x,min));
  const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
  const origin=new T.Vector3(),eye=new T.Vector3(),rot=new T.Quaternion();
  const worldRotation=new T.Euler(0,0,0,'YXZ');
  const fingers=new Map();
  const clear=b=>b.label!=='船體'&&b.label!=='睡蓮葉';
  let dragging=false,span=0,startZoom=1;
  let yaw=0,tilt=0,zoom=1,heading=0,arm=0,above=0,lift=0;
  let azimuth=0,elevation=0,requestedZoom=1,active=false,squeeze=1;
  const limits={};
  // Fit the projected near and far corners independently. The minimum
  // distance varies substantially between stern-on and beam-on in portrait.
  function fit(x,y,z){
    const side=x*limits.cos-z*limits.sin,along=x*limits.sin+z*limits.cos;
    const up=y*limits.cp-along*limits.sp,near=y*limits.sp+along*limits.cp;
    limits.distance=Math.max(limits.distance,
      (Math.abs(side)/limits.width+near)/limits.ca,
      (up+limits.top*near)/(limits.top*limits.ca+limits.sa),
      (limits.bottom*near-up)/(limits.bottom*limits.ca-limits.sa));
  }
  function band(x,y,z){fit(x,y,z);fit(-x,y,z);}
  function layout(yacht,h,delta,pitch,lead,speed){
    const v=Math.tan(camera.fov*Math.PI/360),wide=camera.aspect>=1;
    limits.sin=Math.sin(delta);limits.cos=Math.cos(delta);
    limits.cp=Math.cos(pitch);limits.sp=Math.sin(pitch);
    limits.ca=Math.cos(lead);limits.sa=Math.sin(lead);
    limits.width=v*camera.aspect*(wide?.72:.83);
    limits.top=v*(wide?.60:.66);limits.bottom=v*(wide?.67:.58);
    limits.distance=(yacht?6.3:4.15)*(1+.085*speed);
    if(yacht){
      const len=(h.HZ1-h.HZ0)/2,beam=h.HX;
      const tall=len>3.6?2.65:1.1;
      for(const s of [-1,1]){
        const w=s>0?beam:beam*.36;
        band(w,-.63,len*s);band(w,tall-.63,len*s);
        band(beam,-.63,len*s*.72);band(beam,tall-.63,len*s*.72);
      }
      band(.46,len>3.6?2.95:1.55,.7-(h.HZ1+h.HZ0)/2);
    }else{
      for(const s of [-1,1]){
        band(.19,-.39,s*2);band(.72,-.37,s*1.35);band(.71,.08,s*1.55);
        band(1.36,.48,s*.54);band(1.36,-.28,s*.54);
      }
      // The wooden skiff has a transom, not a second pointed bow.
      band(.64,-.37,2);band(.67,.10,2);band(.41,1.02,.7);
    }
    return limits.distance;
  }
  function rebase(){
    if(fingers.size===2){
      const [a,b]=fingers.values();
      span=Math.max(8,Math.hypot(a.x-b.x,a.y-b.y));startZoom=requestedZoom;
    }
  }
  function down(id,x,y){
    if(fingers.size>=2)return;
    fingers.set(id,{x,y});rebase();
  }
  function move(id,x,y,width,height){
    const f=fingers.get(id);if(!f)return;
    const dx=x-f.x,dy=y-f.y;f.x=x;f.y=y;
    if(fingers.size===2){
      const [a,b]=fingers.values();
      requestedZoom=clamp(startZoom*span/Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),1,1.85);
    }else{
      azimuth=wrap(azimuth-dx*4.1/Math.max(290,width));
      elevation=clamp(elevation+dy*1.55/Math.max(300,height),-.26,.59);
    }
    dragging=true;
  }
  function up(id){fingers.delete(id);}
  function center(){fingers.clear();azimuth=elevation=0;requestedZoom=1;dragging=false;}
  function reset(){
    center();yaw=tilt=arm=lift=0;zoom=1;
    if(!active)return;
    active=false;camera.position.set(0,0,0);camera.quaternion.identity();
    camera.updateWorldMatrix(true,false);
  }
  function update(dt,base,head,v,yacht,hull,waterHeight){
    const smooth=k=>1-Math.exp(-k*dt);
    heading=active?heading+wrap(head-heading)*smooth(5.7):head;
    yaw=wrap(yaw+wrap(azimuth-yaw)*smooth(13));
    tilt+=(elevation-tilt)*smooth(12);zoom+=(requestedZoom-zoom)*smooth(11);
    const speed=clamp(Math.abs(v)/(yacht?16.5:2.3),0,1);
    const theta=heading+yaw+(yacht?.29:-.385),c=Math.cos(theta),s=Math.sin(theta);
    const cz=yacht?(hull.HZ1+hull.HZ0)*.5:-.35;
    above=active?above+(waterHeight-above)*smooth(3.7):waterHeight;
    origin.set(base.x+Math.sin(head)*cz,above+(yacht?.63:.39),base.z+Math.cos(head)*cz);
    const lead=(camera.aspect<1?.095:.038)+.016*speed;
    // Dampen heave, keep the horizon level and look over dock posts and logs.
    const baseAngle=(camera.aspect<1?.407:.295)+tilt;
    let angle=baseAngle;
    for(let i=0;i<4;i++){
      const distance=layout(yacht,hull,theta-head,angle-lead,lead,speed)*zoom;
      const radius=Math.cos(angle)*distance;
      eye.set(origin.x+radius*s,origin.y+distance*Math.sin(angle),origin.z+radius*c);
      if(!physics||!physics.hit(origin,eye,.17,clear))break;
      angle=Math.min(1.23,angle+.245);
    }
    const avoid=angle-baseAngle;
    lift=avoid>lift?avoid:lift+(avoid-lift)*smooth(2.7);
    angle=Math.min(1.24,baseAngle+lift);
    const need=layout(yacht,hull,theta-head,angle-lead,lead,speed)*zoom;
    arm=need>=arm?need:arm+(need-arm)*smooth(5.5);
    const radius=Math.cos(angle)*arm;
    eye.set(origin.x+radius*s,origin.y+arm*Math.sin(angle),origin.z+radius*c);
    // Sea caves and cliffs: shorten the arm at the rock instead of tilting over it.
    const room=physics?.reach?physics.reach(origin,eye):1;
    squeeze=Math.min(room,active?squeeze+(1-squeeze)*smooth(1.8):1);
    if(squeeze<.999)eye.lerpVectors(origin,eye,squeeze);
    // Keep the game player and angler where the physics simulation put them.
    // Only the camera travels. Resolve the final parent transform each frame.
    camera.parent.updateWorldMatrix(true,false);
    camera.parent.worldToLocal(camera.position.copy(eye));
    camera.parent.getWorldQuaternion(rot).invert();
    camera.quaternion.setFromEuler(worldRotation.set(lead-angle,theta,0)).premultiply(rot);
    camera.updateWorldMatrix(true,false);
    active=true;
  }
  return {down,move,up,center,reset,update,cancel:()=>fingers.clear(),free:()=>dragging,
    rotate:step=>{azimuth=wrap(azimuth-step);dragging=true;},
    wheel:step=>{requestedZoom=clamp(requestedZoom+step*.001,1,1.85);dragging=true;}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createBoatCamera};
