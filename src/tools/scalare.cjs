// Original Pterophyllum scalare mesh and colour atlas, generated offline.
// Run node src/tools/scalare.cjs with Node 22.2+. Geometry faces -X as in RFISH.
// Morphology reference: FishBase field guide, Pterophyllum scalare (adult).
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const T=require('../../vendor/three.min.js');
const {sin,cos,PI,exp,abs,pow}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const bell=(x,s)=>exp(-x*x/(s*s));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
let seed=39821;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function bands(x,y){
 const warp=x+.009*sin(23*y+8*x)+.003*sin(77*y+33*x);
 const a=bell(warp-.128-.21*y,.028);
 const b=bell(warp-.334+.055*y,.037);
 const c=bell(warp-.537+.24*y*y,.042);
 const d=bell(warp-.698,.022);
 return clamp(Math.max(a,b,c,d)*1.33);
}
// UV space has one continuous cheek and flank region, a fin-ray fan,
// and an uncoloured patch for the eyes and fine appendages.
function texel(u,v){
 const x=u-.018,y=.36-v;
 if(v>.744)return [255,255,255];
 const noise=rand()-.5;
 if(u>.79){
  const k=(u-.806)/.18, t=(v-.022)/.685;
  const ray=pow(.5+.5*cos(2*PI*k*21),5);
  const freckles=sin(133*t+2.2*cos(k*32))*.5+.5;
  const val=143+ray*76+noise*6-49*freckles*freckles*smooth(.08,.72,t);
  return [val*.94,val*.99,val];
 }
 const light=clamp(.53-y*1.6),head=bell(x-.126,.142);
 let b=bands(x,y)*(.95-.15*head);
 const arch=y+.03*pow((x-.36)*3,2);
 const row=arch*51, col=x*37+.50*Math.floor(row);
 const edge=(row-Math.floor(row))-.26*cos(2*PI*col);
 const scale=(20*bell(edge-.26,.155)-23*bell(edge-.12,.075)+6*cos(col*PI*2))*smooth(.19,.28,x);
 const operculum=x-(.245-.13*pow((y+.04)*6,2));
 const gill=(24*bell(operculum-.01,.008)-60*bell(operculum,.003))*bell(y+.022,.103);
 const line=bell(y-(.107-.37*pow(x-.34,2)),.002)*smooth(.24,.28,x)*smooth(.6,.45,x);
 const val=156+60*light+scale+gill+noise*6-22*line+7*sin(56*x+53*y)*sin(17*x-97*y);
 const crown=(head*.6+.4)*smooth(-.055,.24,y),blue=bell(y+.04,.093);
 return [mix(val+20*crown-17*blue,21+7*light,b),
         mix(val+5*blue-15*crown,26+6*light,b),
         mix(val+12*blue-58*crown,32+5*light,b)];
}
const N=1024,pixels=Buffer.alloc(N*(1+3*N));
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const rgb=texel((i+.5)/N,(j+.5)/N);
 for(let k=0;k<3;k++)pixels[j*(3*N+1)+1+3*i+k]=Math.round(clamp(rgb[k]/255)*255);
}
const word=(n,le=false)=>{const b=Buffer.alloc(4);le?b.writeUInt32LE(n):b.writeUInt32BE(n);return b};
function chunk(name,data){const bytes=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([word(data.length),bytes,word(zlib.crc32(bytes))]);}
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
 chunk('IHDR',Buffer.concat([word(N),word(N),Buffer.from([8,2,0,0,0])])),
 chunk('IDAT',zlib.deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0))]);
const pos=[],rgb=[],uv=[],ix=[];
const white=[1,1,1],blank=[.5,.9];
function point(x,y,z,c=white,st=blank){pos.push(x-.5,y,z);uv.push(...st);rgb.push(...c);}
function surface(nx,ny,fn,close=false){
 const start=pos.length/3,stride=ny+(close?0:1);
 for(let i=0;i<=nx;i++)for(let j=0;j<stride;j++)fn(i/nx,j/ny);
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
  const a=start+stride*i+j,b=start+stride*i+(j+1)%stride;
  ix.push(a,a+stride,b,b,a+stride,b+stride);
 }
}
// Smooth slices through the head, compressed disc and caudal peduncle.
const sections=[[0,.014,-.009,.009],[.048,.059,-.04,.033],[.14,.151,-.148,.069],
 [.215,.24,-.221,.083],[.29,.282,-.267,.086],[.368,.286,-.263,.08],
 [.475,.242,-.213,.064],[.586,.145,-.125,.041],[.665,.064,-.057,.023],
 [.705,.046,-.04,.018],[.751,.042,-.04,.009],[.76,.003,-.003,.001]];
function spline(x,k){
 let i=1;while(i<sections.length-1&&sections[i][0]<x)i++;
 const a=sections[Math.max(0,i-2)],b=sections[i-1],c=sections[i],d=sections[Math.min(i+1,sections.length-1)];
 const width=c[0]-b[0],u=(x-b[0])/width;
 return mix(b[k],c[k],smooth(0,1,u))+u*(1-u)*width*((1-u)*(c[k]-a[k])/(c[0]-a[0])-u*(d[k]-b[k])/(d[0]-b[0]));
}
surface(105,52,(t,k)=>{
 const x=.76*t,a=k*2*PI,up=spline(x,1),lo=spline(x,2);
 const y=mix(lo,up,.5+.5*cos(a)),z=spline(x,3)*sin(a)*(1-.17*Math.abs(cos(a)));
 point(x,y,z,white,[.018+x,.36-y]);
},true);
// Dorsal and anal rays rise to a long tip then sweep back towards the tail.
function fan(base,edge,tint,bulge=0){
 surface(84,12,(t,s)=>{
  const [a,b,z=0]=base(t),[c,d,Z=0]=edge(t),x=mix(a,c,s),y=mix(b,d,s);
  const rib=cos(42*PI*t),height=mix(z,Z,s)+(.0016*rib+bulge)*sin(s*PI);
  const dark=tint(t,s,x,y);
  point(x,y,height,dark,[.806+.18*t,.022+.685*s]);
 });
}
for(const sign of [-1,1]){
 fan(t=>{const x=mix(sign>0?.217:.30,.69,t);return[x,spline(x,sign>0?1:2)*.88];},
 t=>{
  const k=clamp((t-.32)/.68),peak=sign>0?.656:.573;
  return [t<.32?mix(sign>0?.225:.315,sign>0?.58:.62,t/.32):mix(sign>0?.58:.62,.724,pow(k,.72)),
    sign*(t<.32?mix(.245,peak,pow(t/.32,1.25)):.046+(peak-.046)*pow(1-k,2.4))];
 },(t,s,x,y)=>{
  const bar=bell(t-.57,.085)+.52*bell(t-.18,.09);
  const shade=clamp(.99-.82*mix(bands(x,y),bar,smooth(0,.38,s))-.44*bell(t,.24));
  return [shade*.73,shade*.84,shade*.92];
 });
 // Paired pectorals and streamers. Match the silver and the band behind each fin.
 fan(t=>[.245,-.025-.064*t,.076*sign],t=>[.456+.026*sin(PI*t)-.102*t*t,-.024-.130*t,sign*(.133+.018*sin(PI*t))],
  (t,s,x,y)=>{
    const sheet=.89-.46*bands(x,y)-.14*bell(t,.09)-.1*s;
    return [sheet*.91,sheet,sheet*1.04];
  },.009*sign);
 surface(42,7,(t,k)=>{
  const r=.0065*(1-.96*t);
  point(.222+.10*t+.115*t*t+r*cos(2*PI*k),-.176-.49*t,sign*(.043+.041*sin(t*2.4))+.6*r*sin(2*PI*k),[.87,.86,.72]);
 },true);
 // Raised iris, pupil and corneal glint.
 function oval(x,y,z,rx,ry,rz,color){
  surface(12,20,(a,b)=>{
   const th=(.001+.998*a)*PI;
   point(x+rx*sin(th)*cos(b*PI*2),y+ry*sin(th)*sin(b*PI*2),sign*(z+rz*cos(th)),color);
  },true);
 }
 oval(.123,.033,.060,.048,.049,.021,[.024,.025,.018]);
 oval(.123,.033,.065,.042,.042,.019,[.64,.117,.027]);
 oval(.122,.032,.075,.031,.031,.011,[.89,.48,.124]);
 oval(.121,.032,.079,.026,.027,.012,[.004,.006,.009]);
 oval(.112,.043,.089,.005,.005,.002,[.95,.98,1]);
}
fan(t=>[.71,.048*(1-2*t)],t=>[.958+.042*pow(abs(2*t-1),3),(.5-t)*(.32+.118*pow(abs(2*t-1),16))],
 (t,s)=>{const v=.72-.48*bell(s-.12,.097)-.35*bell(abs(2*t-1)-1,.12);return [v*.86,v*.98,v];});
for(const side of [-1,1])surface(16,9,(t,k)=>{
 const q=2*t-1;
 point(.001+.049*q*q+.006*cos(2*PI*k),.012+side*.009+.006*sin(2*PI*k)-.021*q*q,.028*q,[.51,.33,.205]);
},true);
const geo=new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ix);geo.computeVertexNormals();
geo.computeBoundingBox();
const bin=[],bufferViews=[],accessors=[];
let length=0;
function store(b){
 const id=bufferViews.push({buffer:0,byteOffset:length,byteLength:b.byteLength})-1;
 const padding=(4-b.byteLength%4)%4;
 bin.push(b,Buffer.alloc(padding));length+=b.byteLength+padding;return id;
}
function attr(array,w){
 const a=w===1?new Uint16Array(array):new Float32Array(array);
 return accessors.push({bufferView:store(Buffer.from(a.buffer)),componentType:w===1?5123:5126,count:a.length/w,type:w===1?'SCALAR':'VEC'+w})-1;
}
const attributes={POSITION:attr(pos,3),NORMAL:attr(geo.attributes.normal.array,3),TEXCOORD_0:attr(uv,2),COLOR_0:attr(rgb.map(clamp),3)};
accessors[0].min=geo.boundingBox.min.toArray();accessors[0].max=geo.boundingBox.max.toArray();
const doc={asset:{version:'2.0',generator:'Swamp Angler / scalare.cjs'},scene:0,scenes:[{nodes:[0]}],
 nodes:[{mesh:0,name:'Pterophyllum scalare'}],meshes:[{primitives:[{attributes,indices:attr(ix,1),material:0}]}],
 materials:[{name:'Silver angelfish',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.58}}],
 textures:[{source:0}],images:[{bufferView:store(png),mimeType:'image/png'}],accessors,bufferViews,buffers:[{byteLength:length}]};
const meta=Buffer.from(JSON.stringify(doc)),text=Buffer.concat([meta,Buffer.alloc((4-meta.length%4)%4,32)]);
const chunks=Buffer.concat([word(text.length,true),Buffer.from('JSON'),text,word(length,true),Buffer.from('BIN\0'),...bin]);
fs.writeFileSync(path.join(__dirname,'../../models/fish_angelfish.glb'),Buffer.concat([Buffer.from('glTF'),word(2,true),word(12+chunks.length,true),chunks]));
console.log(pos.length/3,'vertices',ix.length/3,'triangles',chunks.length+12,'bytes');
