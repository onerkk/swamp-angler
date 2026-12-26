/* ===== 彩虹 =====
   位置和顏色都照光學算：水滴的折射率隨波長變，紅光從背陽點張開 42.3 度、紫光 40.6 度；外圈的霓反射兩次，顏色顛倒、暗一半；
   兩道之間沒有光，天空比較暗；彩虹內側比外側亮。
   太陽比 42 度高時整道彩虹都在地平線以下，天空裡看不到——中午不會有彩虹。以前沒管這件事，中午的彩虹就畫到海面上了。 */
const BOW_MAX=36;                                        // 太陽仰角高過這個度數，天上只剩貼著地平線的一小段，不出現
function sunAltitude(y){return Math.asin(Math.max(-1,Math.min(1,y)))*57.29578;}
function bowShows(sunY){const a=sunAltitude(sunY);return a>1.2&&a<BOW_MAX;}
function bowAngles(nm){const n=1.3245+3046/(nm*nm),d=57.29578,i1=Math.acos(Math.sqrt((n*n-1)/3)),i2=Math.acos(Math.sqrt((n*n-1)/8));return[(4*Math.asin(Math.sin(i1)/n)-2*i1)*d,180+2*i2*d-6*Math.asin(Math.sin(i2)/n)*d];}
/* 每個角度的顏色：各波長的亮度疊起來（太陽有半度寬、水滴有大小，邊緣都是糊的），再換成螢幕的紅綠藍 */
function bowSpectrum(N=256,lo=34,hi=58){
  const g=(x,m,a,b)=>{const t=(x-m)*(x<m?a:b);return Math.exp(-.5*t*t);},out=new Float32Array(N*3);
  const xyz=l=>[1.056*g(l,599.8,.0264,.0323)+.362*g(l,442,.0624,.0374)-.065*g(l,501.1,.0490,.0382),.821*g(l,568.8,.0213,.0247)+.286*g(l,530.9,.0613,.0322),1.217*g(l,437,.0845,.0278)+.681*g(l,459,.0385,.0725)];
  const soft=.34,lobe=(x)=>{                              // x＝離彩虹角多少度（往有光的那側為正）；邊緣亮、往內慢慢淡
    let s=0,w=0;for(let j=-6;j<=6;j++){const q=x+j*soft/3.2,k=Math.exp(-.5*(j/2.6)**2);w+=k;if(q>.02)s+=k*(1/Math.sqrt(q+.16)*Math.exp(-q*.42)+.10*Math.exp(-q*.05));}return s/w;};
  for(let l=395;l<=700;l+=5){
    const [a1,a2]=bowAngles(l),c=xyz(l);
    for(let i=0;i<N;i++){const t=lo+(hi-lo)*(i+.5)/N,p=lobe(a1-t)+.43*lobe((t-a2)*.62);
      out[i*3]+=p*(3.2406*c[0]-1.5372*c[1]-.4986*c[2]);out[i*3+1]+=p*(-.9689*c[0]+1.8758*c[1]+.0415*c[2]);out[i*3+2]+=p*(.0557*c[0]-.2040*c[1]+1.0570*c[2]);}
  }
  let top=0;for(let i=0;i<N;i++){const m=Math.min(0,out[i*3],out[i*3+1],out[i*3+2]);for(let k=0;k<3;k++)out[i*3+k]-=m*.72;top=Math.max(top,out[i*3+1]);}
  for(let i=0;i<out.length;i++)out[i]=Math.max(0,out[i]/top);
  return out;
}
function createRainbow(T,W){
  const N=256,lo=34,hi=58,sp=bowSpectrum(N,lo,hi),px=new Uint8Array(N*4);
  for(let i=0;i<N;i++){for(let k=0;k<3;k++)px[i*4+k]=Math.min(255,Math.round(255*Math.sqrt(Math.min(1,sp[i*3+k]/1.25))));px[i*4+3]=255;}
  const tex=new T.DataTexture(px,N,1,T.RGBAFormat);tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  /* 以背陽點為中心、張開 60 度的球殼 */
  const pos=[0,0,1],idx=[],R=14,S=72;for(let r=1;r<=R;r++){const a=r/R*60/57.29578;for(let s=0;s<S;s++){const b=s/S*6.2831853;pos.push(Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),Math.cos(a));}}
  for(let s=0;s<S;s++)idx.push(0,1+s,1+(s+1)%S);for(let r=1;r<R;r++)for(let s=0;s<S;s++){const a=1+(r-1)*S+s,b=1+(r-1)*S+(s+1)%S,c=a+S,d=b+S;idx.push(a,c,b,b,c,d);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);
  const anti=new T.Vector3(),z=new T.Vector3(0,0,1),mat=new T.ShaderMaterial({uniforms:{uBow:{value:tex},uAnti:{value:anti},uA:{value:0},uVeil:{value:new T.Vector3(.5,.54,.6)},uT:W.U.uTime},transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:'varying vec3 vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vD=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform sampler2D uBow;uniform vec3 uAnti,uVeil;uniform float uA,uT;varying vec3 vD;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
      void main(){vec3 d=normalize(vD);float t=acos(clamp(dot(d,uAnti),-1.,1.))*57.29578,air=smoothstep(.0004,.014,d.y);
        vec2 az=d.xz/max(.05,length(d.xz));   // 用圓周上的座標，正後方才不會有接縫
        // 雨幕：一片片往下掛的淡灰，彩虹只在有雨的地方亮
        float rain=.56+.44*smoothstep(.22,.76,n(az*2.7+vec2(uT*.006,d.y*1.3))*.68+n(az*7.1-vec2(d.y*2.2,uT*.011))*.32),shaft=n(az*9.+d.y*vec2(2.6,-1.9)+uT*.01)*.6+n(az*21.+d.y*vec2(5.,-3.))*.4;
        vec3 c=texture2D(uBow,vec2((t-${lo}.)/${hi-lo}.,.5)).rgb;c*=c;c*=step(${lo}.,t)+(1.-step(${lo}.,t))*1.;
        float leg=mix(.60,1.,smoothstep(.42,.04,d.y)),edge=1.-smoothstep(53.,58.,t);
        float gap=smoothstep(42.3,43.6,t)*(1.-smoothstep(49.2,50.8,t))*.11,veil=(.13+.075*shaft)*rain*(1.-smoothstep(.03,.46,d.y))*(1.-smoothstep(38.,58.,t));
        float a=(gap*rain+veil)*uA*air;vec3 glow=c*rain*leg*edge*uA*air;
        gl_FragColor=vec4(glow*vec3(.40,.37,.42)+uVeil*veil*uA*air,a);}`});
  const mesh=new T.Mesh(geo,mat);mesh.name='rainbow';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4;mesh.scale.setScalar(690);W.scene.add(mesh);W.reflHide?.(mesh);
  const eye=new T.Vector3();
  return{mesh,
    update(k){const sun=W.U.uSunDisk.value,on=k>.002&&bowShows(sun.y);mesh.visible=on;if(!on)return false;
      W.camera.getWorldPosition(eye);mesh.position.copy(eye);anti.copy(sun).multiplyScalar(-1).normalize();mesh.quaternion.setFromUnitVectors(z,anti);
      const a=sunAltitude(sun.y),h=W.U.uHorizon.value;mat.uniforms.uA.value=k*Math.min(1,(a-1.2)/3)*Math.min(1,(BOW_MAX-a)/5);mat.uniforms.uVeil.value.set(h.x*.5+.16,h.y*.5+.18,h.z*.5+.21);return true;},
    /* 彩虹在玩家的哪一邊：要背對太陽才看得到 */
    side(){const s=W.U.uSunDisk.value;W.camera.getWorldDirection(eye);const a=Math.atan2(-s.x,s.z)-Math.atan2(eye.x,-eye.z),d=Math.atan2(Math.sin(a),Math.cos(a));return Math.abs(d)<.6?'正前方':Math.abs(d)>2.4?'背後':d>0?(d>1.5?'右後方':'右手邊'):(d<-1.5?'左後方':'左手邊');}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={bowShows,bowAngles,bowSpectrum,sunAltitude,BOW_MAX};
