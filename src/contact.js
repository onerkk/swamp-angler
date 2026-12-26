/* ===== 接觸陰影 =====
   樹蔭下、陰天、夜裡沒有太陽的影子，人和東西腳下少了那一圈暗，看起來就像飄著。
   每隻腳、每張凳子底下各鋪一片柔邊的暗，全部合成一次繪製。 */
function createContactShadows(T,parent,{max=220,far=36}={}){
  const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);const K=new T.InstancedBufferAttribute(new Float32Array(max),1);K.setUsage(T.DynamicDrawUsage);g.setAttribute('aK',K);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:`attribute float aK;varying vec2 vU;varying float vK;void main(){vU=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vK=aK*smoothstep(${far.toFixed(1)},${(far*.6).toFixed(1)},-p.z);gl_Position=projectionMatrix*p;}`,
    fragmentShader:'varying vec2 vU;varying float vK;void main(){float r=dot(vU,vU);if(r>1.||vK<.004)discard;float a=1.-r;gl_FragColor=vec4(.010,.012,.016,a*a*vK);}'});
  const mesh=new T.InstancedMesh(g,m,max);mesh.name='contact-shadows';mesh.frustumCulled=false;mesh.renderOrder=1;mesh.castShadow=mesh.receiveShadow=false;mesh.count=0;parent.add(mesh);
  const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();let used=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  function put(i,x,y,z,w,d,ry,k){if(i<0||i>=max)return;E.set(0,ry||0,0);M.compose(P.set(x,y+.008,z),Q.setFromEuler(E),S.set(w,1,d));M.toArray(mesh.instanceMatrix.array,i*16);K.array[i]=k;mesh.instanceMatrix.needsUpdate=K.needsUpdate=true;}
  /* 要一段連續的位子；不夠就回傳 -1（呼叫的人照樣能用，只是沒有影子） */
  function reserve(n){if(used+n>max)return -1;const i=used;used+=n;mesh.count=used;for(let k=0;k<n;k++)K.array[i+k]=0;K.needsUpdate=true;return i;}
  const fixed=(x,y,z,w,d,ry,k)=>put(reserve(1),x,y,z,w,d,ry,k);
  const a=new T.Vector3(),b=new T.Vector3();
  /* 一個人：兩隻腳各一片、身體一片。腳離地愈高影子愈淡；坐著、蹲著的身體影子重一點 */
  function person(i,B,floorAt,o){
    if(i<0||!B||!B.LFoot)return;const k=o&&o.k!=null?o.k:1;let y=0;
    ['L','R'].forEach((s,n)=>{const f=B[s+'Foot'],t=B[s+'Toe0'];if(!f||!t)return;f.getWorldPosition(a);t.getWorldPosition(b);const x=(a.x+b.x)/2,z=(a.z+b.z)/2,h=floorAt(x,z),up=Math.max(0,Math.min(a.y-.10,b.y)-h);y+=h/2;put(i+n,x+(b.x-a.x)*.12,h,z+(b.z-a.z)*.12,.20,.40,Math.atan2(b.x-a.x,b.z-a.z),k*.74*Math.max(0,1-up/.20));});
    const p=B.Pelvis||B.LThigh;if(p){p.getWorldPosition(a);const low=Math.max(0,Math.min(1,(1.0-(a.y-y))/.6));put(i+2,a.x,y,a.z,.86+.2*low,.86+.2*low,0,k*(.26+.26*low));}
  }
  const hide=(i,n)=>{if(i<0)return;for(let k=0;k<n;k++)K.array[i+k]=0;K.needsUpdate=true;};
  return{mesh,put,reserve,fixed,person,hide,used:()=>used};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createContactShadows};
