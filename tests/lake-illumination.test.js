const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const THREE=require('../vendor/three.min.js');

// Run the production photo hook with the real vectors and a synchronous test
// clock. Complete texture requests after registration as a browser would.
function fixture(set='lake',requests=[]){
  const jobs=[];
  class TextureLoader {
    load(url,done){
      requests.push(url);
      const t=new THREE.Texture();
      t.image={height:64,width:256};
      if(done)jobs.push(()=>done(t));
      return t;
    }
  }
  const U=new Proxy({uPanoOffset:{value:new THREE.Vector3()},uPhotoDayDir:{value:new THREE.Vector3()},uPhotoPhase:{value:new THREE.Vector3()}},{
    get(obj,key){return obj[key]??={value:0};}
  });
  let update;
  const W={U,invalidateEnvironment(){},setPhotoActive(){U.uPhoto.value=1;},setPhotoHook(fn){update=fn;}};
  const code=fs.readFileSync(require.resolve('../src/h.js'),'utf8').split('/* ---------- 碼頭')[0];
  const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(256*64*4)})})})};
  vm.runInNewContext(code+'}\ncreateReal(W,null,set)',{W,set,THREE:{...THREE,TextureLoader},document,window:{__effectBudget:{environment:false}}});
  return (h,cloud=0)=>{
    let o=update(h,{rain:0,cloud});
    if(!o){jobs.splice(0).forEach(fn=>fn());o=update(h,{rain:0,cloud});}
    assert.ok(o);
    return {...o,offset:U.uPanoOffset.value.toArray(),dir:o.dir.clone(),phase:U.uPhotoPhase.value.clone(),baked:U.uPhotoDayDir.value.clone(),relief:U.uLakeRelief.value};
  };
}

test('lake sun leaves the photographed sunrise, climbs at midday and sets on the opposite side',()=>{
  const at=fixture(),a=at(6.5),b=at(12.2),c=at(17.9);
  assert.ok(b.dir.y>.86 && b.baked.y<.11);
  assert.ok(a.dir.y<b.dir.y && c.dir.y<b.dir.y && c.dir.dot(a.dir)<-.85);
  assert.equal(b.phase.y,1);
  assert.equal(b.sunVisibility,1);
  assert.ok(at(12,.85).lc[0]<b.lc[0]);
});

test('all night photos extinguish solar glints and preserve usable lake exposure',()=>{
  for(const set of ['lake','ice','sea']){
    const at=fixture(set);
    for(const h of [20.13,23.99,0,4.3]){
      const o=at(h);
      assert.equal(o.sunVisibility,0);
      assert.equal(o.phase.z,1);
      assert.ok(o.exp>.5);
      assert.equal(at(12).phase.x,Number(set==='lake'));
    }
    if(set!=='lake')assert.ok(at(12).dir.distanceTo(at(12).baked)<1e-6);
  }
});

test('solar direction, exposure and photo transitions remain continuous around midnight and dusk',()=>{
  const at=fixture();
  let prev=at(0);
  for(let i=1;i<=1440;i++){
    const cur=at(i/60);
    assert.ok(Math.abs(cur.dir.length()-1)<1e-6);
    assert.ok(cur.dir.angleTo(prev.dir)<.08);
    assert.ok(Math.abs(cur.exp-prev.exp)<.02);
    assert.ok(Math.abs(cur.sunVisibility-prev.sunVisibility)<.09);
    prev=cur;
  }
});


test('midday lake loads only the compact relief image and reuses it at dusk',()=>{
  const requests=[],at=fixture('lake',requests),noon=at(12);
  assert.ok(noon.relief?.image);
  assert.equal(requests.includes('env_dawn_band.jpg'),false);
  assert.equal(at(17.2).relief,noon.relief);
  assert.equal(at(18.4).relief,noon.relief);
  for(const file of ['env_dawn_band.jpg','env_dawn_full.jpg']){
    assert.equal(requests.filter(f=>f===file).length,1);
  }
  for(const set of ['ice','sea']){
    const other=[];
    assert.equal(fixture(set,other)(12).relief,null);
    assert.ok(!other.includes('env_dawn_full.jpg'));
  }
});

test('exposure registration follows the dawn frame through both transition directions',()=>{
  const lake=fixture(), shift=-37/8192;
  assert.deepEqual(lake(7).offset,[shift,0,shift]);
  assert.deepEqual(lake(12).offset,[0,0,shift]);
  assert.deepEqual(lake(17).offset,[0,shift,shift]);
  for(const s of ['sea','ice'])assert.deepEqual(fixture(s)(7).offset,[0,0,0]);
});

test('the photographed solar disc cannot keep lighting water after sunset',()=>{
 for(const set of ['lake','ice','sea']){
   const at=fixture(set);
   for(const hour of [0,5.95,18.41,19+19/60,20+9/60,20+17/60,23.99]){
     assert.equal(at(hour).sunVisibility,0,set+' '+hour);
   }
   assert.equal(at(12).sunVisibility,1);
   let last=1;
   for(let t=18;t<=18.5;t+=1/120){
     const solar=at(t).sunVisibility;
     assert(solar<=last+1e-6&&solar>=0&&last-solar<.055);
     last=solar;
   }
 }
});
