const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const voice=require('../src/catch-voice.js');
const source=fs.readFileSync(require.resolve('../src/c.js'),'utf8');
const index=source.indexOf('const SPECIES=');
const species=vm.runInNewContext(source.slice(source.indexOf('const RAR='),source.indexOf('\n];',index)+3)+'\nSPECIES');
const fish=id=>({sp:species.find(sp=>sp.id===id)});
const normal=fish('carp');
const group=(fd=normal,ctx={})=>voice.create(()=>0).pick(fd,ctx).id.split('-')[1];

test('catch recordings have stable unique keys, one short spoken line each, and the same browser API',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/catch-voice.js'),'utf8'),{window});
  assert.equal(JSON.stringify(window.CatchVoice.lines),JSON.stringify(voice.lines));
  assert.equal(window.CatchVoice.pick(normal,{total:1}).id,'fish-first-1');
  assert.equal(new Set(voice.lines.map(l=>l.id)).size,voice.lines.length);
  assert.equal(new Set(voice.lines.map(l=>l.text)).size,voice.lines.length);
  for(const l of voice.lines){
    assert.match(l.id,/^fish-[a-z]+-\d+$/);
    assert.equal(l.role,'player');
    assert.ok(l.seconds>0&&l.seconds<=3.4);
    assert.ok(l.text.length<=14&&l.text.length>1);
    assert.doesNotMatch(l.text,/[<>\[\]0-9]/);
  }
});

test('card flags, not inferred size, drive first catch, record, collection, boss and task dialogue',()=>{
  assert.equal(group(fish('bluegill'),{total:1,isNew:true,quest:true}),'first');
  assert.equal(group(normal,{total:593,isNew:true}),'fresh');
  assert.equal(group({...normal,w:225},{isRec:false}),'catch');
  assert.equal(group(normal,{isRec:true,perfect:true}),'record');
  assert.equal(group(normal,{quest:true,story:true}),'quest');
  assert.equal(group(normal,{story:true}),'story');
  assert.equal(group(normal,{variant:true}),'variant');
  assert.equal(group({...normal,vr:'albino'}),'variant');
  assert.equal(group({...fish('gar'),boss:{id:'gar'}},{quest:true}),'boss');
  assert.equal(group({...fish('seaking'),boss:{id:'king'}},{isRec:true}),'king');
  assert.equal(group(fish('seahorse')),'protected');
  assert.equal(group(fish('moonkoi')),'fantasy');
  assert.equal(group(fish('trout')),'rare');
});

test('ice, fight, size and fish-specific cues only apply to matching catches',()=>{
  assert.equal(group(normal,{loc:'ice'}),'ice');
  assert.equal(group(normal,{combo:3}),'streak');
  assert.equal(group(normal,{runs:3}),'runs');
  assert.equal(group(normal,{ft:30}),'long');
  assert.equal(group(normal,{perfect:true}),'hook');
  assert.equal(group({...normal,L:1.01}),'metre');
  assert.equal(group({...normal,L:1},{runs:2,ft:29,combo:2,loc:'sea'}),'catch');
  assert.equal(group({...normal,L:Infinity}),'catch');
  assert.equal(group(fish('tilapia')),'tilapia');
  assert.equal(group(fish('prawn')),'prawn');
  assert.equal(group(fish('yellowfin')),'tuna');
  assert.equal(group(fish('gwhite')),'shark');
  assert.equal(group(fish('sail')),'marlin');
  assert.equal(group(fish('lobster')),'lobster');
});

test('ordinary dialogue never takes over a treasure or a mermaid scene, even on a new record',()=>{
  const player=voice.create();
  for(const fd of [null,{}, {item:{id:'hairpin'},sp:normal.sp},{sp:{id:'item'}},fish('mermaid'),{sp:{id:'test',special:'mermaid'}}]){
    assert.equal(player.pick(fd,{isRec:true}),null);
    assert.equal(player.release(fd),null);
  }
  assert.equal(player.release(fish('seaking')),null);
});

test('every rod catch can speak, even after five recent lines and repeated releases',()=>{
  assert.ok(species.length>=90);
  const player=voice.create(()=>0);
  const recent=[],releases=[];
  const seen=new Set();
  function hear(fd,ctx){
    const line=player.pick(fd,ctx);
    assert.ok(voice.lines.includes(line),fd.sp.id);
    assert.ok(!recent.includes(line.id),line.id);
    recent.unshift(line.id);recent.splice(5);
    seen.add(line.id);
  }
  for(const sp of species){
    if(sp.loc==='tide'||sp.id==='mermaid')continue;
    const fd=Object.freeze({sp});
    for(let k=0;k<12;k++){
      hear(fd,{});
      const release=player.release(fd);
      if(!release)continue;
      assert.match(release.id,/^fish-release-/);
      assert.ok(!releases.includes(release.id));
      releases.unshift(release.id);releases.splice(3);
      seen.add(release.id);
      assert.equal(player.release(fd),null);
    }
  }
  for(const ctx of [{total:1},{isNew:true},{story:true},{quest:true},{isRec:true},{variant:true},
    {loc:'ice'},{combo:3},{perfect:true},{runs:3},{ft:30}])
    for(let k=0;k<6;k++)hear(normal,ctx);
  for(let k=0;k<6;k++)hear({...fish('gar'),boss:{id:'gar'}},{});
  hear({...normal,L:1.2},{});
  assert.deepEqual(voice.lines.filter(l=>!seen.has(l.id)),[]);
});
