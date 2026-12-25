/* Landing is measured from the reachable rail, never from the boat's centre. */
function fishingLanding(physics,base,fish,length,boat,dock=false){
 const radius=Math.max(.12,length*.22);
 if(!boat){
  const d=Math.hypot(fish.x-base.x,fish.z-base.z);if(!dock)return{near:d<2.6,boat:false,gap:Infinity};
  // 碼頭：魚貼到木板邊緣，人走兩步就能撈到；大魚身體粗，貼著邊緣時中心點離得比較遠
  const gap=Math.hypot(fish.x-Math.max(-1.35,Math.min(1.35,fish.x)),fish.z-Math.max(-3.36,Math.min(6.2,fish.z)));
  return{near:d<4||gap<=radius+.55&&d<5.4,boat:false,gap:Infinity};
 }
 const hull=physics.boxes.find(b=>b.label==='船體');
 if(!hull)return{near:false,boat:true,gap:Infinity};
 const p=FishingPhysics.local(fish,hull),q={x:Math.max(hull.min.x,Math.min(hull.max.x,p.x)),y:fish.y,z:Math.max(hull.min.z,Math.min(hull.max.z,p.z))};
 const edge=FishingPhysics.world(q,hull),gap=Math.hypot(p.x-q.x,p.z-q.z),reach=Math.hypot(edge.x-base.x,edge.z-base.z);
 // The bow and nearby side rails are reachable; do not scoop across the whole yacht.
 return{near:gap<=radius+.85&&reach<=5.8,boat:true,gap,reach,edge};
}
function fishingLandingTarget(physics,base,fish,length){
 const hull=physics.boxes.find(b=>b.label==='船體');
 if(!hull){ // 岸邊或碼頭：把魚帶到離人最近、又不在木板底下的水面
  const r=Math.max(.12,length*.22)+.12,dock=physics.boxes.some(b=>b.label==='碼頭底下');
  if(!dock){const d=Math.max(.01,Math.hypot(fish.x-base.x,fish.z-base.z)),k=Math.min(1,2.2/d);return{x:base.x+(fish.x-base.x)*k,y:fish.y,z:base.z+(fish.z-base.z)*k};}
  const z=Math.max(-3.2,Math.min(.6,fish.z)),edges=[{x:-1.35-r,y:fish.y,z},{x:1.35+r,y:fish.y,z},{x:Math.max(-1.2,Math.min(1.2,fish.x)),y:fish.y,z:-3.36-r}];
  return edges.sort((a,b)=>Math.hypot(a.x-fish.x,a.z-fish.z)-Math.hypot(b.x-fish.x,b.z-fish.z))[0];
 }
 const p=FishingPhysics.local(fish,hull),r=Math.max(.12,length*.22)+.2;
 let q={x:Math.max(hull.min.x,Math.min(hull.max.x,p.x)),y:fish.y,z:Math.max(hull.min.z,Math.min(hull.max.z,p.z))};
 const choices=[{x:hull.min.x-r,y:fish.y,z:q.z},{x:hull.max.x+r,y:fish.y,z:q.z},{x:q.x,y:fish.y,z:hull.min.z-r},{x:q.x,y:fish.y,z:hull.max.z+r}];
 const reachable=choices.filter(v=>{const w=FishingPhysics.world(v,hull);return Math.hypot(w.x-base.x,w.z-base.z)<6.5;});
 if(!reachable.length)reachable.push({x:p.x<0?hull.min.x-r:hull.max.x+r,y:fish.y,z:Math.max(hull.min.z,Math.min(0,p.z))});
 reachable.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 return physics.resolve(FishingPhysics.world(reachable[0],hull),Math.max(.12,length*.22));
}
if(typeof module!=='undefined'&&module.exports)module.exports={fishingLanding,fishingLandingTarget};

function retrieveTravelBudget(path,node,position,elapsed,seconds){let distance=0,from=position;for(let i=node;i<path.length;i++){const to=path[i];distance+=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);from=to;}return distance*Math.min(1,Math.max(0,seconds)/Math.max(.001,2.8-elapsed));}
if(typeof module!=='undefined'&&module.exports)module.exports.retrieveTravelBudget=retrieveTravelBudget;
