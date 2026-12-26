/* ===== 臉：說話、眨眼、視線 =====
   人物只留五根臉部骨頭（下巴、兩片上眼皮、兩顆眼球），都沒有動作軌，由這裡控制。
   軸向在載入時從站姿量出來（人物的左右方向與上下方向），換人物不用再調。主角和村民共用。 */
function createFace(T,B){
'use strict';
const LID=.62,JAW=.135,q=new T.Quaternion(),clamp=(x,a,b)=>x<a?a:x>b?b:x,ease=(k,dt)=>1-Math.exp(-k*dt);
const of=n=>{const b=B[n];if(!b)return null;const inv=b.getWorldQuaternion(new T.Quaternion()).invert();return{b,q:b.quaternion.clone(),x:new T.Vector3(1,0,0).applyQuaternion(inv),y:new T.Vector3(0,1,0).applyQuaternion(inv)};};
const jaw=of('MJaw'),lids=[of('REyeBlinkTop'),of('LEyeBlinkTop')].filter(Boolean),eyes=[of('REye'),of('LEye')].filter(Boolean);
const f={open:0,blink:0,next:1+Math.random()*4,ex:0,ey:0,dart:0,tx:0,ty:0};
/* speak：0～1 的嘴巴開度；gaze：眼球要看的左右、上下角度（頭沒轉到的那一段）；near：正在看人，眼神比較穩 */
function step(dt,speak,gazeX,gazeY,near){
  f.open+=(speak-f.open)*ease(speak>f.open?26:15,dt);if(jaw)jaw.b.quaternion.copy(jaw.q).multiply(q.setFromAxisAngle(jaw.x,f.open*JAW));
  // 眨眼：平均四秒一次，偶爾連眨兩下
  f.next-=dt;if(f.next<0){f.blink=1;f.next=Math.random()<.16?.28:2.2+Math.random()*4.2;}
  f.blink=Math.max(0,f.blink-dt*6.4);const lid=Math.sin(Math.min(1,f.blink)*Math.PI);for(const l of lids)l.b.quaternion.copy(l.q).multiply(q.setFromAxisAngle(l.x,lid*LID));
  // 眼睛先到、頭再轉：平常每隔幾秒掃視一下
  f.dart-=dt;if(f.dart<0){f.dart=.7+Math.random()*2.6;const k=near?.05:.22;f.tx=(Math.random()-.5)*k*2;f.ty=(Math.random()-.5)*k;}
  f.ex+=(clamp(gazeX+f.tx,-.45,.45)-f.ex)*ease(24,dt);f.ey+=(clamp(gazeY+f.ty,-.3,.3)-f.ey)*ease(24,dt);
  for(const e of eyes)e.b.quaternion.copy(e.q).multiply(q.setFromAxisAngle(e.y,f.ex)).multiply(q.setFromAxisAngle(e.x,f.ey));
}
return{step,state:f,bones:{jaw,lids,eyes}};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createFace;
