/* ===== 岸上的草地 =====
   真的一叢一叢長出來的草，不是貼在地上的圖：葉片有寬窄、彎垂、枯黃，根部暗、葉尖透光，會隨風倒、被腳踩開。
   依地面決定長什麼：路和步道踩實了不長；樹蔭下稀疏、落葉多；岸邊潮濕處高一點；牆腳和籬笆下最茂密。
   切成 6 公尺一格，每格的草先打亂順序，遠的格子只畫前面一部分，看起來均勻變疏。 */
function createMeadow(T,o){
'use strict';
const {root,groundY,laneDist,trail,inSolid,deckAt,glowAt,trees,lit,U,wx,shoreZ,low}=o,CELL=6,X0=-27,Z0=-12.5,NX=10,NZ=10;
let seed=771;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const h2=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);},vn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v)+(h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v;};
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
/* 一叢：n 片葉子，每片三段、往外彎 */
function tuft(n,h,w,bend,rad){
  const P=[],C=[],N=[],I=[];
  for(let i=0;i<n;i++){const a=i*2.39996+rnd()*.8,r=Math.sqrt((i+.5)/n)*rad,H=h*(.55+.6*rnd()),W=w*(.7+.6*rnd()),b=bend*(.3+rnd()),dx=Math.cos(a),dz=Math.sin(a),t=rnd(),dry=rnd()<.13?1:0,q=P.length/3;
    for(let k=0;k<3;k++){const y=[0,.52,1][k],bow=b*y*y,hw=W*[1,.78,0][k];for(const s of k<2?[-1,1]:[0]){P.push(dx*(r+bow)-dz*hw*s,H*y*(1-.18*bow/Math.max(b,1e-4)*b*3)-.015,dz*(r+bow)+dx*hw*s);
      const L=(.20+.80*Math.pow(y,.8))*(.80+.40*t);C.push(L*(dry?.27:.060+.060*y),L*(dry?.21:.118+.040*y),L*(dry?.075:.020));N.push(dx*.35,1,dz*.35);}}
    I.push(q,q+1,q+2,q+2,q+1,q+3,q+2,q+3,q+4);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);return g;
}
const me={value:new T.Vector4(0,0,0,0)};
function grassMat(key){
  const m=lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,side:T.DoubleSide,envMapIntensity:.55}),key),prev=m.onBeforeCompile;
  m.onBeforeCompile=(sh,r)=>{prev(sh,r);Object.assign(sh.uniforms,{uTm:U.time,uWv:wx.uWind,uMe:me,uSunD:wx.uSunDir,uSunV:wx.uSunVis});
    sh.vertexShader='uniform float uTm;uniform vec3 uWv;uniform vec4 uMe;varying float vTip;varying vec3 vWp;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      {vec2 rt=instanceMatrix[3].xz;float y2=position.y*position.y*22.;vec2 wd=normalize(uWv.xy+vec2(.001,.002));float gust=sin(uTm*1.9+dot(rt,wd)*.9+sin(rt.x*.7+rt.y*.4))*.6+sin(uTm*4.3+rt.x*2.1+rt.y*1.7)*.25;
       vec2 bend=wd*(.10+.55*uWv.z)*(.55+gust)*.16*y2;vec2 aw=rt-uMe.xy;float d=length(aw);if(uMe.w>.5&&d<.62){float k=1.-smoothstep(.18,.62,d);bend+=normalize(aw+1e-4)*k*.75*position.y;transformed.y*=1.-.62*k;}
       vec2 ax=instanceMatrix[0].xz,az=instanceMatrix[2].xz;float s2=max(dot(ax,ax),1e-5);transformed.xz+=vec2(dot(ax,bend),dot(az,bend))/s2;vTip=clamp(position.y*7.,0.,1.);}`).replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWp=transformed;\n#endif');
    // 逆光時葉尖透光
    sh.fragmentShader='uniform vec3 uSunD;uniform float uSunV;varying float vTip;varying vec3 vWp;\n'+sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float bk=pow(max(0.,dot(normalize(vWp-cameraPosition),uSunD)),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(2.6,2.7,.7)*bk*uSunV*vTip*1.3;}');};
  const pk=m.customProgramCacheKey;m.customProgramCacheKey=()=>'meadow-'+pk.call(m);return m;
}
const kinds=[tuft(low?7:13,.105,.0040,.060,.125),tuft(low?6:10,.24,.0046,.12,.080)],mat=grassMat('grass'),q=new T.Object3D(),cells=[];
const shadeAt=(x,z)=>{let s=0;for(const t of trees)if(!t[4]){const d=Math.hypot(t[0]-x,t[2]-z),R=t[3]*.42;if(d<R)s=Math.max(s,1-d/R);}return s;};
/* 這裡長不長草：0 不長～1 茂密 */
function density(x,z){
  const y=groundY(x,z);if(y<.16)return 0;const d=laneDist(x,z),tr=trail(x,z);if(d<.06||inSolid(x,z,.02)||deckAt(x,z)!==null||Math.abs(x)<1.5&&z<6.8)return 0;
  const patch=vn(x*.42+3,z*.42+9)*.62+vn(x*1.35,z*1.35)*.38,edge=clamp(d/.9,.25,1)*clamp((tr-.35)/1.1,0,1),wall=inSolid(x,z,.5)?.55:0,sh=shadeAt(x,z);
  return clamp(clamp((patch-.24)*2.3,.10,1)*edge*(1-.55*sh)+wall*edge,0,1);
}
const PER=(low?5:24),glow4=(x,z)=>{const g=glowAt(x,z);return[g[0]/2,g[1]/2,g[2]/2,1];};
for(let cx=0;cx<NX;cx++)for(let cz=0;cz<NZ;cz++){
  const list=[[],[]],n=Math.round(PER*CELL*CELL);
  for(let i=0;i<n;i++){const x=X0+(cx+rnd())*CELL,z=Z0+(cz+rnd())*CELL,k=density(x,z);if(rnd()>k)continue;const wet=clamp(1-(z-shoreZ(x))/3.4,0,1),tall=rnd()<.035+.22*wet+(inSolid(x,z,.5)?.18:0)?1:0;list[tall].push([x,z,(.62+.75*rnd())*(.72+.45*k)*(1+.35*wet)]);}
  list.forEach((L,t)=>{if(!L.length)return;for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]];}
    const g=new T.BufferGeometry(),src=kinds[t];for(const a in src.attributes)g.setAttribute(a,src.attributes[a]);g.setIndex(src.index);const im=new T.InstancedMesh(g,mat,L.length),gl=new Float32Array(L.length*4),bb=new T.Box3(),v=new T.Vector3(),c=new T.Color();
    L.forEach(([x,z,s],i)=>{const y=groundY(x,z);q.position.set(x,y,z);q.rotation.set((rnd()-.5)*.25,rnd()*6.283,(rnd()-.5)*.25);q.scale.set(s,s*(.85+.3*rnd()),s);q.updateMatrix();im.setMatrixAt(i,q.matrix);gl.set(glow4(x,z),i*4);bb.expandByPoint(v.set(x,y,z));const hue=vn(x*.23+40,z*.23+11),sh=1-.45*shadeAt(x,z);im.setColorAt(i,c.setRGB((.86+.42*hue)*sh,(1.02-.10*hue)*sh,(.92-.22*hue)*sh));});
    g.setAttribute('_glow',new T.InstancedBufferAttribute(gl,4));bb.expandByScalar(.5);g.boundingBox=bb;g.boundingSphere=bb.getBoundingSphere(new T.Sphere());im.name='meadow';im.frustumCulled=true;   /* 實例網格預設不做視錐裁切，要自己打開：不然背後的草也一直在畫 */ im.receiveShadow=true;im.castShadow=false;im.matrixAutoUpdate=false;im.renderOrder=-1.7;root.add(im);cells.push({im,n:L.length,c:g.boundingSphere.center,t});});
}
/* 落葉與小枝：樹下最多，步道邊也有 */
let leaves=null;
if(!low){
  const g=new T.PlaneGeometry(1,1,2,2);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,.16*(p.getX(i)**2+p.getZ(i)**2)*(1+.6*Math.sin(p.getX(i)*5)));g.computeVertexNormals();
  const cv=document.createElement('canvas');cv.width=cv.height=64;const k=cv.getContext('2d');k.translate(32,32);k.fillStyle='#fff';k.beginPath();k.moveTo(0,-30);k.bezierCurveTo(20,-18,20,12,0,28);k.bezierCurveTo(-20,12,-20,-18,0,-30);k.fill();k.strokeStyle='rgba(120,90,60,.8)';k.lineWidth=2;k.beginPath();k.moveTo(0,-26);k.lineTo(0,31);k.stroke();k.lineWidth=1;for(let i=-3;i<4;i++)for(const s of[-1,1]){k.beginPath();k.moveTo(0,i*7+3);k.lineTo(s*12,i*7-5);k.stroke();}
  const tx=new T.CanvasTexture(cv);tx.anisotropy=4;const L=[];for(let i=0;i<9000&&L.length<1500;i++){const x=X0+rnd()*NX*CELL,z=Z0+rnd()*NZ*CELL,y=groundY(x,z);if(y<.2||inSolid(x,z,.03)||deckAt(x,z)!==null||Math.abs(x)<1.4&&z<6.6)continue;if(rnd()>.05+.95*shadeAt(x,z))continue;L.push([x,z,laneDist(x,z)<0?y+.05:y+.012]);}
  const m=lit(new T.MeshStandardMaterial({map:tx,alphaTest:.5,side:T.DoubleSide,roughness:.8,envMapIntensity:.5}),'leaf'),im=new T.InstancedMesh(g,m,L.length),gl=new Float32Array(L.length*4),c=new T.Color();
  L.forEach(([x,z,y],i)=>{q.position.set(x,y,z);q.rotation.set((rnd()-.5)*.5,rnd()*6.283,(rnd()-.5)*.5);const s=.035+.045*rnd();q.scale.set(s*.72,s,s);q.updateMatrix();im.setMatrixAt(i,q.matrix);gl.set(glow4(x,z),i*4);const t=rnd();im.setColorAt(i,t<.45?c.setRGB(.26+.1*rnd(),.13+.05*rnd(),.045):t<.8?c.setRGB(.42,.27+.08*rnd(),.07):c.setRGB(.20,.23,.06));});
  g.setAttribute('_glow',new T.InstancedBufferAttribute(gl,4));im.name='fallen-leaves';im.receiveShadow=true;im.frustumCulled=false;im.renderOrder=-1.75;root.add(leaves=im);
}
/* 依距離與目前的畫質檔決定每格畫幾叢；腳踩到的地方草往外倒 */
function update(cam,mx,mz,walking){
  const lv=window.__gfxStatus?.level??7,full=low?6:lv>=6?8:lv>=4?6:4,end=low?18:lv>=6?32:lv>=4?25:17,k0=lv>=6?1:lv>=4?.75:.5;me.value.set(mx,mz,0,walking?1:0);
  for(const k of cells){const d=Math.max(0,Math.hypot(k.c.x-cam.x,k.c.z-cam.z)-CELL*.45),f=(d<full?1:Math.pow(clamp(1-(d-full)/(end-full),0,1),1.9)*.62)*k0;k.im.visible=f>.02;k.im.count=Math.max(1,Math.round(k.n*f));}
  if(leaves)leaves.visible=cam.z>-26;
}
return{update,cells,density};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createMeadow};
