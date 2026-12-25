/* The cove is a height field in world metres. The same samples drive its
   triangles, root placement and the shallow colour seen through the water. */
/* 碼頭後面的漁村：一塊整平的地，邊緣融回原本的山坡。tools/village/build.py 的 ground() 用同一條高度曲線，兩邊要一起改 */
const hamletZone={
  y:z=>{const s=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};return .80+.75*s(7,15,z)+.75*s(26.5,31.5,z);},
  at:(x,z)=>{const u=(x-1)/20,v=(z-23)/20,r=Math.pow(u*u*u*u+v*v*v*v,.25),t=Math.max(0,Math.min(1,(r-.8)/.2));return 1-t*t*(3-2*t);}
};
/* 湖岸步道：從漁村往兩側走到伸進湖裡的岬角。步道上和岬角前端不長樹、不放大石頭，人走得過去、也有地方拋竿 */
const lakeTrails={
  lines:[[-1,9.4,-7.6,9.0],[-7.6,9.0,-13.4,7.4],[-13.4,7.4,-15.2,.6],[-15.2,.6,-14.2,-7.2],[1.2,9.2,8.8,9.2],[8.8,9.2,15.4,7.6],[15.4,7.6,17.8,.8],[17.8,.8,16.6,-7.0]],
  capes:[[-13.9,-8.2,4.4],[16.4,-8.0,4.4]],
  dist(x,z){let d=1e9;for(const [a,b,c,e] of this.lines){const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2)));d=Math.min(d,Math.hypot(x-a-(c-a)*t,z-b-(e-b)*t));}return d;},
  open(x,z,r){if(this.dist(x,z)<r)return true;for(const [a,b,c] of this.capes)if(Math.hypot(x-a,z-b)<c*Math.min(1,r/1.6))return true;return false;}
};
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
    const town=hamletZone.at(x,z)*smooth(0,3.2,d)*(1-pier*(1-smooth(6.15,8.4,z)));y+=(hamletZone.y(z)+.022*grain-y)*town;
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
if(typeof module!=='undefined'&&module.exports)module.exports={lakeCove,coveSedges,coveTrees};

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

// 碼頭後方樹林的位置：樹形本身是實物掃描（grove.js），這裡只決定種在哪、多高，並把樹下的泥地染暗。
// 回傳 [x, 地面高度, z, 高度, 是否為灌木]
function coveTrees(cove){
  let seed=3894;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),out=[];
  const plant=(x,z,h,bush)=>{const y=cove.surface(x,z);if(lakeTrails.open(x,z,bush?1.25:2.3))return;if(y<.07||Math.abs(x)<2.4&&z<12||hamletZone.at(x,z)>(bush?.35:.02)&&z>(bush?9:7.4))return;cove.shade(x,z,h*.5,.53);out.push([x,y,z,h,bush?1:0]);};
  // 樹叢疏密不一；棧橋正後方留出視線，岸邊幾處小灣露出濕泥
  for(let i=0;i<84;i++){const x=-40+rand()*81;plant(x,i<38?cove.shoreZ(x)+4.4+rand()*10:9+rand()*29,5.2+rand()*7.6,false);}
  for(let i=0;i<128;i++){const x=-40+rand()*81;plant(x,cove.shoreZ(x)+1+rand()*6,.7+rand()*1.9,true);}
  // 漁村外圍手種的樹：樹冠互相搭著，從廣場看出去四面都有遮蔭
  for(const [x,z,h] of [[-17.8,13.6,8.4],[-19.3,19.4,9.6],[-18.4,26.2,8.8],[-14.6,31.6,10.2],[-9.6,36.4,8.6],[-6.2,41.5,10.5],[.6,43.5,9.2],[7.8,41.2,10.8],[13.6,36.6,9.4],[18.4,31.2,10.4],[20.8,24.4,8.6],[20.2,17.2,9.8],[17.6,11.6,7.4],[-5.6,33.4,6.2],[8.9,32.6,6.8],[-4.2,28.9,5.6]]){
    const y=cove.surface(x,z);if(y<.1)continue;cove.shade(x,z,h*.42,.42);out.push([x,y,z,h,0]);}
  return out;
}
