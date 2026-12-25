const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../vendor/three.min.js');global.THREE=T;
const uw=require('../src/underwater.js'),{assetLane}=require('../src/asset-net.js'),{createTextureVariants}=require('../src/resource-budget.js');
const src=f=>fs.readFileSync(require.resolve('../src/'+f+'.js'),'utf8'),root=path.join(__dirname,'..');
const listIds=(text,from)=>{const body=text.slice(text.indexOf(from));return [...body.slice(0,body.indexOf('\n];')).matchAll(/^\s*\{\s*id:'(\w+)'/gm)].map(m=>m[1]);};

test('every spot and every wonder dives into its own kind of water',()=>{
  const ids=[...listIds(src('f'),'const SPOTS=['),...listIds(src('wonders'),'const WONDERS=[')];
  assert(ids.length>=15,'found '+ids.length);
  for(const id of ids){const place=uw.uwPlaceOf(id);assert(place&&uw.UW_PLACES[place],id+' has no water');}
  for(const [from,to] of Object.entries(uw.UW_LIKE))assert(uw.UW_PLACES[to],from);
});
test('red light goes first in every water, and the water keeps a colour of its own',()=>{
  for(const [id,p] of Object.entries(uw.UW_PLACES)){
    assert(p.ext[0]>p.ext[1]&&p.ext[0]>p.ext[2],id+' absorbs red fastest');
    assert(p.scat[1]>p.scat[0],id+' is not brown');
    assert(p.bed===null?p.deep>20:p.deep<6,id+' either shows its bed or is open ocean');
    assert(p.fish.length,id);
  }
  assert(uw.UW_PLACES.lake.scat[1]>uw.UW_PLACES.lake.scat[2]&&uw.UW_PLACES.blue.scat[2]>uw.UW_PLACES.blue.scat[1],'lakes are green, the open sea is blue');
});
test('the reflection map is written in the encoding the lighting reads (dusk fish once turned black)',()=>{
  const code=src('underwater'),f=code.slice(code.indexOf('function reflectWater()'),code.indexOf('/* ---------- 魚 ---------- */'));
  assert.match(f,/encodings_fragment/);
  assert.match(code,/webglcontextrestored/,'a lost graphics context rebuilds it');
});
test('the underwater view leaves the surface exposure and shadow settings as it found them',()=>{
  const code=src('underwater');
  assert.match(code,/finally\{R\.asyncShaders=false;R\.toneMappingExposure=ex;\}/);
  assert.match(code,/if\(sets\.size<2\)break/,'only the last two places stay in memory');
});
test('close coral has two finer levels than the ones seen from the boat',()=>{
  const levels=f=>{const b=fs.readFileSync(path.join(root,'models/wonders',f)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));
    return Object.fromEntries(j.meshes.map(m=>[m.name,j.accessors[m.primitives[0].indices].count/3]));};
  const faces=levels('coral_near.glb'),boat=levels('coral.glb');
  const kinds=[...new Set(Object.keys(faces).map(k=>k.slice(0,-1)))];assert.equal(kinds.length,5);
  for(const k of kinds){assert(faces[k+0]<=21000,k+' '+faces[k+0]);assert(faces[k+1]<faces[k+0]*.6&&faces[k+1]>boat[k+0]*1.2,k);}
  assert(fs.statSync(path.join(root,'models/wonders/coral_near.glb')).size<600000);
  assert(fs.statSync(path.join(root,'models/underwater/weeds.webp')).size<400000);
});
test('underwater files wait behind what is on screen, and lakes do not wait for coral',()=>{
  const lake={loc:'lake'},sea={loc:'sea',site:'atoll'};
  assert(assetLane('models/underwater/weeds.webp',lake)>assetLane('models/canoe.glb',lake));
  assert(assetLane('models/underwater/weeds.webp',lake)<assetLane('models/underwater/weeds.webp',sea));
  assert(assetLane('models/wonders/coral_near.glb',sea)>assetLane('models/yacht.glb',sea));
  assert(assetLane('models/wonders/coral_near.glb',lake)>assetLane('models/fish_trout.glb',lake));
});
test('one photograph laid out several ways reaches every copy when it arrives late',()=>{
  let arrive;const image={width:4,height:4},make=createTextureVariants(T,{load(f,ok){const t=new T.Texture();arrive=()=>{t.image=image;ok(t);};return t;}});
  const a=make('dock_diff.jpg',.4,1.6),b=make('dock_diff.jpg',1.6,.5);assert.notEqual(a,b);arrive();
  assert.equal(a.image,image);assert.equal(b.image,image);
  assert.doesNotMatch(src('h'),/dDiff\.clone\(\)|dNor\.clone\(\)/,'dock posts must not copy a texture that has not loaded');
});
