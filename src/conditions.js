/* Outdoor motion in metres and seconds. +X is starboard when yaw = 0.
   All consumers get the same gust. Only the normalized shader value saturates. */
function localWindSpeed(gust,openSea){
  return Math.max(0,gust)*(openSea?1.6:1);
}
function windRelativeToView(x,z,forwardX,forwardZ){
  // Relative to the horizontal view, 0° is blowing away from the player.
  return Math.atan2(z*forwardX-x*forwardZ,x*forwardX+z*forwardZ)*180/Math.PI;
}

// Sample the water under both ends and both rails. A long hull bridges short chop.
// The reusable result holds filtered attitude, plus a separate short impact envelope.
function hullMotion(out,swell,x,z,yaw,t,dt,fast,small){
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
  const l=small?1.22:2.12,r=small?.37:.93;
  const h=swell(x,z,t), bow=swell(x+l*fx,z+l*fz,t), stern=swell(x-l*fx,z-l*fz,t);
  const right=swell(x+r*rx,z+r*rz,t),left=swell(x-r*rx,z-r*rz,t);
  const fresh=!out.ready||Math.abs(x-out.x)+Math.abs(z-out.z)>5;
  const a=fresh?1:1-Math.exp(-(small?11:7)*dt);
  const y=.38*h+.19*(bow+stern)+.12*(right+left);
  const pitch=Math.atan2(bow-stern,2*l),roll=Math.atan2(right-left,2*r);
  const follow=(old,v)=>fresh?v:old+(v-old)*a;
  out.y=follow(out.y,y);
  out.pitch=follow(out.pitch,Math.max(-.18,Math.min(.18,pitch)));
  out.roll=follow(out.roll,Math.max(-.22,Math.min(.22,roll)));
  // Favour a rising wave at the bow. Flat water and a stationary hull cannot slam.
  const rise=fresh||dt<=0?0:(bow-out.bow)/dt;
  out.impact=fast>0&&!fresh?Math.max(out.impact*Math.exp(-dt*10),
    Math.min(1,Math.max(0,(rise-.28)*.52))*fast):0;
  out.x=x;out.z=z;out.bow=bow;out.ready=true;
  return out;
}
function outdoorMix(loc,wind,per,rain,cloud,submerged,dock){
  const insects=loc==='lake'&&!submerged,air=submerged?.07:1;
  return {
    wind:wind*air,
    lap:loc==='ice'?0:submerged?.12:loc==='sea'?.75+wind*1.15:dock?.7:.35,
    cic:insects&&per==='day'&&rain<.2&&cloud<.7?1:0,
    crk:insects&&(per==='night'||per==='dusk')&&rain<.3?1:0,
    underwater:submerged
  };
}
if(typeof module!=='undefined'&&module.exports)module.exports={localWindSpeed,windRelativeToView,hullMotion,outdoorMix};
