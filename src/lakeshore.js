/* The cove is a height field in world metres. The same samples drive its
   triangles, root placement and the shallow colour seen through the water. */
function lakeCove(T){
  const x0=-46,z0=-18,nx=150,nz=144,step=.625,width=nx+1;
  const sat=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
  // Follow the old inlet and pier. Sample distance to the curve itself:
  // dividing by the local slope made long troughs at each steep corner.
  const curve=x=>{
    const side=Math.abs(x-1.05);
    return Math.max(-12.4,2.85-15.25*Math.pow(side/11.55,6))+
      (.73*Math.sin(.53*x)+.36*Math.sin(1.17*x+1)+.13*Math.sin(2.44*x))*smooth(1,7,side);
  };
  const edge=Array.from({length:2*nx+1},(_,i)=>curve(x0+i*step*.5));
  function shoreZ(x){
    const u=Math.max(0,Math.min(2*nx,(x-x0)*2/step)),j=Math.min(Math.floor(u),2*nx-1);
    return edge[j]+(edge[j+1]-edge[j])*(u-j);
  }
  function distance(x,z){
    const outside=z<shoreZ(x);
    const outer=Math.min(x+43+.64*Math.sin(z*.42),45-x+.82*Math.sin(z*.34),69-z+.95*Math.sin(x*.41));
    if(z>=15)return Math.min(outer,12);
    let d2=144;
    // A segment farther than the current nearest point cannot improve the bound.
    const mid=(x-x0)*2/step;
    for(let s=0;s<2*nx && (s*step*.5)**2<=d2;s++){
      for(let k=0;k<2;k++){
        const j=k?mid-s-1:mid+s;
        if(j<0||j>=2*nx)continue;
        const dx=step*.5,dz=edge[j+1]-edge[j],a=(mid-j)*dx,b=z-edge[j];
        const f=sat((dx*a+dz*b)/(dx*dx+dz*dz));
        d2=Math.min(d2,(a-f*dx)**2+(b-f*dz)**2);
      }
    }
    return Math.min(outer,(outside?-1:1)*Math.sqrt(d2));
  }
  const g=new T.PlaneGeometry(nx*step,nz*step,nx,nz);
  const p=g.attributes.position,uv=g.attributes.uv;
  const colors=new Float32Array(p.count*3),field=new Uint8Array(p.count*4);
  for(let i=0;i<p.count;i++){
    const x=x0+i%width*step,z=z0+Math.floor(i/width)*step;
    const d=distance(x,z);
    const pier=1-smooth(1.35,4.2,Math.abs(x));
    const hummock=.42*Math.sin(x*.41+z*.16)+.33*Math.sin(z*.55-x*.17)+.25*Math.cos(x*.75+z*.73);
    const grain=.57*Math.sin(x*1.72-z*.61)+.43*Math.sin(z*2.7+x*2.95);
    const hill=1.32+.54*Math.sin(x*.27+z*.1)+.32*Math.sin(x*.085-z*.39);
    const rise=(.58+.32*hummock)*smooth(0,3.6,d)+hill*smooth(.5,12,d)+1.5*smooth(10,30,z)*smooth(0,9,d);
    const lip=.16*Math.min(1.4,Math.max(-1.4,d));
    let y=lip+rise+(.14*hummock+.058*grain)*smooth(0,1.6,d);
    // Seat the path below the back of the planks, with open space for the chair.
    y+=(.73*smooth(0,3,d)+.012*d-y)*pier*smooth(0,1,d)*(1-smooth(6.4,13,z));
    y-=1.12*smooth(0,3,-d);
    p.setXYZ(i,x,y,z);
    uv.setXY(i,(x+.32*Math.sin(z*.74)+.25*hummock)/3.35,(z+.35*Math.sin(x*.64))/3.05);
    const shore=smooth(-.12,.38,y),ground=smooth(.18,.94,hummock*.68+grain*.27+.44);
    const tint=(.55+.24*hummock+.11*grain)*(.32+.68*shore);
    colors.set([tint*(.88-.38*ground),tint*(.87+.17*ground),tint*(.76-.18*ground)],i*3);
    field[i*4]=Math.round(255*sat(.5+y/2.5));
    field[i*4+1]=Math.round(255*sat(1+d/5)*smooth(0,1.6,Math.min(x-x0,z-z0,x0+nx*step-x,z0+nz*step-z)));
    field[i*4+2]=Math.round(255*sat(.5+.5*hummock));
    field[i*4+3]=255;
  }
  // PlaneGeometry rows now run towards +Z and its normal points up.
  const idx=g.index.array,tri=[],shoreEnds=[];
  for(let i=0;i<idx.length;i+=3){
    if(Math.max(p.getY(idx[i]),p.getY(idx[i+1]),p.getY(idx[i+2]))>-.55)tri.push(idx[i],idx[i+1],idx[i+2]);
    // Ten strips per row, preserving the exact order of the terrain faces.
    if((i+3)%(6*15)===0&&tri.length>(shoreEnds[shoreEnds.length-1]||0))shoreEnds.push(tri.length);
  }
  g.setIndex(tri);
  g.userData.shoreEnds=shoreEnds;
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingBox();
  function surface(x,z){
    const u=(x-x0)/step,v=(z-z0)/step;
    if(u<0||v<0||u>=nx||v>=nz)return -1.35;
    const a=Math.floor(u),b=Math.floor(v),i=a+width*b;
    const fx=u-a,fz=v-b;
    // Match the lower-left / upper-right diagonal in PlaneGeometry.
    return fx+fz<=1?p.getY(i)*(1-fx-fz)+p.getY(i+1)*fx+p.getY(i+width)*fz:
      p.getY(i+width+1)*(fx+fz-1)+p.getY(i+1)*(1-fz)+p.getY(i+width)*(1-fx);
  }
  const tex=new T.DataTexture(field,width,nz+1,T.RGBAFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const uvMap=new T.Vector4(-x0+step*.5,-z0+step*.5,1/(width*step),1/((nz+1)*step));
  // Attenuate the skylight under rocks, shrubs and canopies once, even
  // on devices without real-time shadow maps.
  function shade(x,z,r,k){
    const col=g.attributes.color;
    const a=Math.floor((x-x0)/step),b=Math.floor((z-z0)/step),n=Math.ceil(r/step);
    for(let j=Math.max(0,b-n);j<=Math.min(nz,b+n);j++){
      for(let i=Math.max(0,a-n);i<=Math.min(nx,a+n);i++){
        const h=i+width*j,dist=((x-p.getX(h))**2+(z-p.getZ(h))**2)/(r*r);
        if(dist>=1)continue;
        const light=1-k*(1-dist)**2;
        col.setXYZ(h,col.getX(h)*light,col.getY(h)*light,col.getZ(h)*light);
      }
    }
    col.needsUpdate=true;
  }
  return {geometry:g,tex,uvMap,surface,shoreZ,shade};
}
if(typeof module!=='undefined'&&module.exports)module.exports={lakeCove,coveSedges};

// One batched fringe of curved sedges. Roots follow the triangulated bank.
// The water depth test hides the submerged part of the lowest blades.
function coveSedges(T,cove,U){
  let seed=179;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const vertices=[],tints=[],indices=[];
  const geo=new T.BufferGeometry();
  const point=(x,y,z,c,k)=>{vertices.push(x,y,z);tints.push(c[0]*k,c[1]*k,c[2]*k);};
  for(let i=0;i<14;i++){
    const a=i*2.4,b=.14+rnd()*.38,h=.35+rnd()*.74,r=.022+rnd()*.081;
    const dx=Math.cos(a),dz=Math.sin(a),w=.024+rnd()*.026;
    const c=rnd()<.25?[.36,.24,.086]:[.13+rnd()*.16,.23+rnd()*.12,.045];
    for(let j=0;j<=3;j++){
      const t=j/3,k=(1-.97*t)*w,reach=r+b*t*t,idx=vertices.length/3;
      for(const side of [-1,1])point(dx*reach+side*k*dz,h*t-.24*b*t*t,dz*reach-side*k*dx,c,.17+t*.89);
      if(j)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide,envMapIntensity:.58});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.bankClock=U.uTime;sh.uniforms.bankWind=U.uWind;
    sh.vertexShader='uniform float bankClock;uniform vec3 bankWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 root=instanceMatrix[3].xz;
        float gust=sin(dot(root,vec2(.6,.94))+bankClock*(1.35+bankWind.z));
        // Transform a shared world breeze into each tuft's local orientation.
        vec2 dir=vec2(dot(instanceMatrix[0].xz,bankWind.xy),dot(instanceMatrix[2].xz,bankWind.xy));
        transformed.xz+=dir*(.08+.06*gust)*bankWind.z*position.y*position.y;
      #endif`);
  };
  const mats=[],tmp=new T.Object3D();
  for(let i=0;i<63;i++){
    const x=-39+81*rnd(),z=cove.shoreZ(x)+rnd()*1.94-.2;
    if(Math.abs(x)<2.2)continue;
    const size=.42+rnd()*.94;
    for(let j=0;j<8;j++){
      const xx=x+(rnd()-.5)*3.3,zz=z+(rnd()-.5)*1.48,y=cove.surface(xx,zz);
      if(y<-.1||y>1.18||Math.abs(xx)<1.85)continue;
      tmp.position.set(xx,y-.084,zz);tmp.rotation.y=rnd()*6.28;
      tmp.scale.setScalar(size*(.58+.59*rnd()));tmp.updateMatrix();mats.push(tmp.matrix.clone());
    }
  }
  const sedges=new T.InstancedMesh(geo,mat,mats.length);
  sedges.name='CoveSedges';sedges.frustumCulled=false;sedges.receiveShadow=true;
  sedges.userData.lake=true;sedges.renderOrder=-2;
  mats.forEach((m,i)=>sedges.setMatrixAt(i,m));return sedges;
}

// A cluster of fine branchlets is shared by the trees, not a flat image of
// a tree. Each crown grows on a different set of 3D forks. Coverage in
// distant mip levels is preserved by testing before lighting the leaf.
function coveGrove(T,cove,U,farBank){
  let seed=3894;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const brush=cv.getContext('2d');
  // Draw from a common stem near the bottom, with backlit tips.
  function twig(x,y,dir,len,n){
    const a=x+Math.sin(dir)*len,b=y-Math.cos(dir)*len;
    brush.strokeStyle='#68523e';brush.lineWidth=.6+n*.74;
    brush.beginPath();brush.moveTo(x,y);brush.lineTo(a,b);brush.stroke();
    if(n){
      for(let i=-1;i<=1;i++)twig(a,b,dir+.59*i+(rand()-.5)*.72,len*(.54+rand()*.25),n-1);
    }else{
      for(let i=0;i<17;i++){
        const v=rand()*6.283,r=Math.sqrt(rand())*(13+rand()*11);
        const light=(.45+rand()*.82)*(.69+.57*(1-b/256));
        brush.fillStyle='rgb('+Math.round(light*108)+','+Math.round(light*126)+','+Math.round(light*69)+')';
        brush.beginPath();brush.ellipse(a+r*Math.cos(v),b+r*Math.sin(v),1.2+rand()*1.6,2+rand()*5,v*.6,0,6.29);brush.fill();
      }
    }
  }
  for(let i=-1;i<=1;i++)twig(128,250,i*.52,54,4);
  // Keep a broken outline even at the outermost tips of the spray.
  brush.globalCompositeOperation='destination-in';
  const vignette=brush.createRadialGradient(128,140,83,128,140,126);
  vignette.addColorStop(0,'#fff');vignette.addColorStop(1,'rgba(255,255,255,0)');
  brush.fillStyle=vignette;brush.fillRect(0,0,256,256);
  const tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;
  const barkP=[],barkC=[],barkI=[],leafP=[],leafC=[],leafUV=[],leafI=[];
  const barkEnds=[],leafEnds=[];
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function limb(a,b,r,s){
    const axis=b.clone().sub(a).normalize();
    const x=V(1,0,0).cross(axis).normalize(),z=axis.clone().cross(x);
    const base=barkP.length/3;
    for(let i=0;i<5;i++){
      const theta=i*Math.PI*.4,offset=x.clone().multiplyScalar(Math.cos(theta)).addScaledVector(z,Math.sin(theta));
      const k=.38+rand()*.5;
      for(const [v,t] of [[a,r],[b,s]]){
        barkP.push(v.x+t*offset.x,v.y+t*offset.y,v.z+t*offset.z);
        barkC.push(.183*k,.119*k,.074*k);
      }
      const curr=base+2*i,next=base+2*((i+1)%5);
      barkI.push(curr,next,curr+1,next,next+1,curr+1);
    }
  }
  function spray(root,angle,reach,hue){
    const dx=Math.cos(angle),dz=Math.sin(angle),r=reach*(.51+.39*rand());
    const extension=.24+rand()*.92;
    const tip=root.clone().add(V(dx*reach*extension,reach*(.36+rand()*.72),dz*reach*extension));
    const start=leafP.length/3;
    for(const t of [0,1]){
      const p=t?tip:root,l=hue*(t?1.28:.47);
      for(const side of [-1,1]){
        leafP.push(p.x+side*dz*r,p.y,p.z-side*dx*r);
        leafC.push(1.12*l,l,1.46*l);leafUV.push((side+1)*.5,t);
      }
    }
    leafI.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  function tree(x,z,h,shrub){
    const y=cove.surface(x,z);
    if(y<.07||Math.abs(x)<2.4&&z<12)return;
    const base=V(x,y-.05*h,z);
    const fork=base.clone().add(V((rand()-.5)*h*.25,h*(shrub?.14:.38),(rand()-.5)*h*.12));
    const size=h*(shrub?.034:.012);
    limb(base,fork,size*1.53,size);
    cove.shade(x,z,h*.5,.53);
    const a=rand()*6.28,hue=.64+rand()*.63;
    for(let i=0;i<(shrub?4:7);i++){
      const angle=a+2.4*i+rand()*.78;
      const dx=Math.cos(angle),dz=Math.sin(angle),t=i/7;
      const d=h*(shrub?.38:.26)*(.63+rand()*.65)*(1-.68*t);
      const start=base.clone().lerp(fork,.49+rand()*.51);
      const knuckle=start.clone().add(V(dx*d*.62,h*(.03+rand()*.27),dz*d*(.36+rand()*.53)));
      const tip=fork.clone().add(V(dx*d,h*(.18+rand()*.17+t*.21),dz*d));
      limb(start,knuckle,size*.54,size*.32);limb(knuckle,tip,size*.32,size*.1);
      for(let j=0;j<(shrub?5:8);j++){
        const root=knuckle.clone().lerp(tip,j<3?.16+rand()*.4:.91);
        spray(root,angle+j*2.4+rand(),h*(shrub?.61:.268)*(.68+rand()*.47),hue*(.72+t*.46));
      }
    }
    // Preserve each complete tree as an independently cullable index run.
    barkEnds.push(barkI.length);leafEnds.push(leafI.length);
  }
  // Crown clumps are irregular in both depth and height. Keep sight lines
  // down the pier, and leave small coves of exposed wet soil in between.
  for(let i=0;i<84;i++){
    const x=-40+rand()*81;
    tree(x,i<38?cove.shoreZ(x)+4.4+rand()*10:9+rand()*29,4.2+rand()*8.9,false);
  }
  for(let i=0;i<128;i++){
    const x=-40+rand()*81;
    tree(x,cove.shoreZ(x)+1+rand()*6,.52+rand()*2.42,true);
  }
  // The far bank shares this same draw and wind. At distance the thickets
  // only need a few interlocking sprays, with their roots buried in the ridge.
  for(const [x,y,z,size] of farBank){
    const a=rand()*6.28,k=.43+.38*rand();
    for(let j=0;j<6;j++)spray(V(x,y-.28*size,z),a+j*2.4,size*(.7+.45*rand()),k);
    leafEnds.push(leafI.length);
  }
  function mesh(name,coords,colors,indices,uv){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    geo.userData.shoreEnds=uv?leafEnds:barkEnds;
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    if(uv){
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mat.map=tex;mat.alphaTest=.28;
    }
    // Ambient sky reaches both sides of fine foliage. Let the distant
    // canopy scatter the same haze as the lake, even on low detail.
    mat.onBeforeCompile=sh=>{
      sh.uniforms.bankClock=U.uTime;sh.uniforms.bankWind=U.uWind;
      sh.uniforms.bankLight=U.uLightK;sh.uniforms.bankSky=U.uHorizon;
      sh.vertexShader='uniform float bankClock;uniform vec3 bankWind;varying float bankDist;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_MAP
          float gust=sin(dot(position.xz,vec2(.6,.94))+bankClock*(1.35+bankWind.z));
          transformed.xz+=bankWind.xy*(.08+.065*gust)*bankWind.z*uv.y;
        #endif
        bankDist=distance(cameraPosition,position);`);
      sh.fragmentShader='uniform float bankLight;uniform vec3 bankSky;varying float bankDist;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',`
        #ifdef USE_MAP
          gl_FragColor.rgb=gl_FragColor.rgb*.82+bankLight*diffuseColor.rgb*vec3(.33,.36,.42);
        #endif
        vec3 scatter=(vec3(.041,.069,.092)+bankSky*.18)*bankLight;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,scatter,smoothstep(4.,105.,bankDist)*.59);
        #include <tonemapping_fragment>`);
    };
    const obj=new T.Mesh(geo,mat);obj.name=name;obj.renderOrder=-2;obj.userData.lake=true;
    return obj;
  }
  return [mesh('CoveTrunks',barkP,barkC,barkI),mesh('CoveCanopy',leafP,leafC,leafI,leafUV)];
}

// Narrow ridges on the wooded side of the lake break up the ruler-straight
// intersection of the infinite photographic backdrop and the water plane.
// Keep all relief beyond the playable boundary. Both ends taper underwater.
function distantShore(T,radius,soil,farBank){
  const geom=new T.BufferGeometry(),points=[],uv=[],colors=[],indices=[];
  const n=560,sections=[-1.2,1.45,3.6,8,14,27,38],w=sections.length;
  for(let i=0;i<=n;i++){
    const a=1.26+i/n*3.93,b=Math.atan2(Math.sin(a),Math.cos(a));
    // Smooth the catchment across the wrapped -pi/pi heading.
    const t=Math.max(0,Math.min(1,(a-3.04)/.21));
    const r=radius(a)*(1-t)+radius(a-Math.PI*2)*t;
    const fringe=Math.min(1,i/35,(n-i)/53);
    const dune=3.4+1.22*Math.sin(a*12)+.94*Math.sin(a*21)+.72*Math.cos(a*39);
    for(let j=0;j<w;j++){
      const scatter=Math.sin(a*67+j*.81)*.46+Math.sin(a*139+j)*.24+Math.sin(i*4.41+j*.9)*.28;
      const dist=r+5+sections[j]+scatter*1.2;
      const h=[-1.35,.35,1.16,dune*.62,dune,dune*.75,-1.35][j];
      const y=h+(j<=1?.28:1.3)*scatter-(1-fringe)*12;
      const x=Math.sin(b)*dist,z=-Math.cos(b)*dist;
      points.push(x,y,z);
      if((j===4||j===2&&i%2===0)&&y>.29){
        const size=(j===4?6.9:3.3)*(1+.42*scatter+.19*Math.sin(a*17));
        farBank.push([x,y,z,size*fringe]);
      }
      uv.push(i*.3+scatter*.07,j*.74);
      const k=(.39+.16*scatter)*(j<=1?.48:1);
      colors.push((j>2?.64:.84)*k,k,(j>2?.82:.87)*k);
      const m=i*w+j;
      if(i&&j)indices.push(m-w-1,m-1,m,m-w-1,m,m-w);
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(indices);geom.computeVertexNormals();
  const shore=new T.Mesh(geom,soil);shore.userData.lake=true;
  shore.name='FarBank';shore.renderOrder=-3;
  return shore;
}
