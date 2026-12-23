/** Rebuild only when the six source scans or their diffuse map change.
 *  From the game root, with jpeg-js available to Node, run
 *  node tools/bake-moon-stones.cjs and replace the packed array in src/p.js.
 *  The game never needs jpeg-js at runtime. Also check the collision boxes.
 */
const T=require(process.cwd()+'/vendor/three.min.js');
const {staticGLB}=require(process.cwd()+'/tests/native-glb.cjs');
const fs=require('node:fs'),jpeg=require('jpeg-js');
const source='rock_moss_set_01.glb',bytes=fs.readFileSync(source);
const len=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+len));
const texture=doc.materials[0].pbrMetallicRoughness.baseColorTexture.index;
const image=doc.images[doc.textures[texture].source],view=doc.bufferViews[image.bufferView];
const first=28+len+(view.byteOffset||0);
const {width,height,data}=jpeg.decode(bytes.subarray(first,first+view.byteLength));
const alphabet='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
function encode(i){
  if(!alphabet[i])throw new Error('Source outside encoding range');
  return alphabet[i];
}
function colour(uv){
  // Average a 9×9 patch of the red (strongest) channel of this mossy brown stone.
  const x=Math.floor(uv.x*width)+width,y=Math.floor(uv.y*height)+height;
  let sum=0;
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)
    sum+=data[4*(((y+j)%height)*width+(x+i)%width)];
  return Math.round(Math.round(sum/81)/3);
}
function bake(mesh){
  const bounds=new T.Box3().setFromObject(mesh),center=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3()).multiplyScalar(.5);
  const ray=new T.Raycaster(),axis=new T.Vector3(),origin=new T.Vector3();
  let packed='';
  for(let j=0;j<=10;j++)for(let i=0;i<((j===0||j===10)?1:18);i++){
    const a=2*Math.PI*i/18,t=Math.PI*j/10;
    axis.set(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)).multiply(size);
    ray.set(origin.copy(center).addScaledVector(axis,2),axis.clone().normalize().negate());
    const hit=ray.intersectObject(mesh)[0];
    if(!hit)throw new Error('Scan missed by ray at '+i+','+j);
    packed+=encode(Math.round((2-hit.distance/axis.length())*40))+encode(colour(hit.uv));
  }
  return packed;
}
(async()=>{
  const scene=await staticGLB(source),packed=[];
  scene.traverse(o=>{if(o.isMesh)packed.push(bake(o));});
  if(packed.length!==6)throw new Error('Unexpected stone count');
  console.log('  const packed=[\n'+packed.map(s=>"    '"+s+"'").join(',\n')+'\n  ];');
})();
